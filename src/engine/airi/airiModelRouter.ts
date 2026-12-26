/**
 * Smart Per-Model Quota Circuit-Breaker & Fallback Router for AI.RI's Live Gemini Calls.
 *
 * When a model (e.g., `gemini-4-hydrogen`) hits quota exhaustion (`429 RESOURCE_EXHAUSTED`),
 * high demand (`503 UNAVAILABLE`), timeout, or `404 NOT_FOUND`, this router immediately
 * places ONLY that model on cooldown so subsequent hints skip straight to the next
 * healthy model in the cascade (`gemini-3.8-flash` MEDIUM -> `gemini-3.5-flash` MEDIUM ->
 * `gemini-3.5-flash-lite`) in 0ms without wasting 10-20s re-hitting an exhausted quota.
 *
 * Cooldowns expire automatically so Hydrogen resumes cleanly once quota refreshes.
 */

import { AiriThinkingLevel } from './airiModelMeta';

export type AiriModelFailureKind =
  | 'rate_limited_429'
  | 'high_demand_503'
  | 'timeout'
  | 'model_unavailable_404'
  | 'api_error';

export interface AiriModelCooldownEntry {
  model: string;
  reason: AiriModelFailureKind;
  cooledAt: number;
  until: number;
}

export interface AiriModelCooldownSnapshot {
  model: string;
  reason: AiriModelFailureKind;
  remainingSec: number;
  until: number;
}

export interface AiriActiveModelPlan {
  /** Priority-ordered models to try right now (cooled-down models skipped in 0ms) */
  orderedModels: string[];
  /** First model that will be attempted right now */
  effectiveModel: string;
  /** True when the configured primary model is currently bypassed due to cooldown */
  primaryBypassed: boolean;
  /** Reason the primary model is bypassed, if any */
  primaryBypassReason?: AiriModelFailureKind;
  /** Active cooldowns snapshot for /api/airi/status & UI telemetry */
  cooldowns: AiriModelCooldownSnapshot[];
}

export const AIRI_MODEL_COOLDOWN_MS: Record<AiriModelFailureKind, number> = {
  rate_limited_429: 15 * 60 * 1000, // 15 min: quota exhausted -> go straight to Flash Medium
  high_demand_503: 3 * 60 * 1000, // 3 min: backend overload -> bypass temporarily
  timeout: 2 * 60 * 1000, // 2 min: hung/sluggish model -> bypass temporarily
  model_unavailable_404: 60 * 60 * 1000, // 60 min: missing/retired model ID
  api_error: 45 * 1000, // 45s: transient network/transport error
};

/**
 * Determines whether a Gemini model supports `thinkingConfig.thinkingLevel`.
 */
export function modelSupportsThinkingConfig(modelId: string): boolean {
  const m = modelId.trim().toLowerCase();
  if (!m || m.includes('lite')) return false;
  return (
    m.startsWith('gemini-4') ||
    m.startsWith('gemini-3.8') ||
    m.startsWith('gemini-3.7') ||
    m.startsWith('gemini-3.6') ||
    m.startsWith('gemini-3-flash') ||
    m.startsWith('gemini-3.5-flash')
  );
}

/**
 * Resolves the exact thinking level for a candidate model on attempt 0 or retry attempt 1.
 * - Flash 3.8 / Flash 3.5 / Hydrogen run at MEDIUM (or configured HIGH) on attempt 0 for top quality.
 * - Validation retries (attempt >= 1) drop to LOW so correction finishes in ~2s instead of 10-12s.
 * - Flash-Lite runs at NONE (~400-800ms emergency live safety net).
 */
export function resolveCandidateThinkingLevel(params: {
  candidateModel: string;
  primaryModel: string;
  configuredLevel: AiriThinkingLevel;
  isDeepTurn: boolean;
  attemptIndex: number;
}): AiriThinkingLevel {
  if (!modelSupportsThinkingConfig(params.candidateModel)) {
    return 'NONE';
  }
  if (params.attemptIndex > 0) {
    return 'LOW';
  }
  if (params.isDeepTurn) {
    return params.configuredLevel === 'HIGH' ? 'HIGH' : 'MEDIUM';
  }
  if (params.candidateModel !== params.primaryModel) {
    return 'MEDIUM';
  }
  return params.configuredLevel === 'NONE' ? 'MEDIUM' : params.configuredLevel;
}

/**
 * Resolves per-attempt timeout in ms:
 * - Primary model gets `primaryTimeoutMs` (fast failover if stalled).
 * - Thinking fallbacks (Flash 3.8 / 3.5 MEDIUM) get `fallbackTimeoutMs`.
 * - Flash-Lite safety net gets at most 8000ms.
 * - Validation retries (attempt >= 1, LOW thinking) get at most 8000ms.
 */
export function resolveCandidateTimeoutMs(params: {
  candidateModel: string;
  primaryModel: string;
  primaryTimeoutMs: number;
  fallbackTimeoutMs: number;
  attemptIndex: number;
}): number {
  const isLite = params.candidateModel.toLowerCase().includes('lite');
  if (isLite) {
    return Math.min(8000, params.fallbackTimeoutMs);
  }
  const base =
    params.candidateModel === params.primaryModel
      ? params.primaryTimeoutMs
      : params.fallbackTimeoutMs;
  if (params.attemptIndex > 0) {
    return Math.min(8500, base);
  }
  return base;
}

/**
 * Classifies a Gemini SDK/HTTP error into a deterministic circuit-breaker failure kind.
 */
export function classifyGeminiError(err: unknown): AiriModelFailureKind {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const combined = `${name} ${msg}`.toLowerCase();

  if (
    combined.includes('429') ||
    combined.includes('resource_exhausted') ||
    combined.includes('quota') ||
    combined.includes('rate limit') ||
    combined.includes('too many requests')
  ) {
    return 'rate_limited_429';
  }
  if (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    combined.includes('aborted') ||
    combined.includes('timed out') ||
    combined.includes('timeout')
  ) {
    return 'timeout';
  }
  if (
    combined.includes('503') ||
    combined.includes('unavailable') ||
    combined.includes('overloaded') ||
    combined.includes('high demand') ||
    combined.includes('500') ||
    combined.includes('internal')
  ) {
    return 'high_demand_503';
  }
  if (
    combined.includes('404') ||
    combined.includes('not_found') ||
    combined.includes('not found') ||
    combined.includes('deprecated') ||
    combined.includes('is not supported')
  ) {
    return 'model_unavailable_404';
  }
  return 'api_error';
}

/**
 * Stateful in-memory per-model cooldown registry (easily instantiable for isolated unit tests).
 */
export class AiriModelCooldownRouter {
  private readonly cooldowns = new Map<string, AiriModelCooldownEntry>();

  markFailure(
    modelId: string,
    kind: AiriModelFailureKind,
    now = Date.now(),
    customTtlMs?: number
  ): AiriModelCooldownEntry {
    const key = modelId.trim();
    const ttl = customTtlMs ?? AIRI_MODEL_COOLDOWN_MS[kind];
    const entry: AiriModelCooldownEntry = {
      model: key,
      reason: kind,
      cooledAt: now,
      until: now + ttl,
    };
    this.cooldowns.set(key, entry);
    return entry;
  }

  markSuccess(modelId: string): void {
    this.cooldowns.delete(modelId.trim());
  }

  getCooldown(modelId: string, now = Date.now()): AiriModelCooldownEntry | null {
    const key = modelId.trim();
    const entry = this.cooldowns.get(key);
    if (!entry) return null;
    if (now >= entry.until) {
      this.cooldowns.delete(key);
      return null;
    }
    return entry;
  }

  clear(): void {
    this.cooldowns.clear();
  }

  getSnapshot(now = Date.now()): AiriModelCooldownSnapshot[] {
    const out: AiriModelCooldownSnapshot[] = [];
    for (const [key, entry] of this.cooldowns.entries()) {
      if (now >= entry.until) {
        this.cooldowns.delete(key);
        continue;
      }
      out.push({
        model: entry.model,
        reason: entry.reason,
        remainingSec: Math.max(1, Math.ceil((entry.until - now) / 1000)),
        until: entry.until,
      });
    }
    return out;
  }

  /**
   * Computes the ordered list of models to try for the next request:
   * - Skips any cooled-down models in 0ms.
   * - Preserves priority order: Primary -> Flash 3.8 MEDIUM -> Flash 3.5 MEDIUM -> Flash-Lite.
   * - If EVERY model is currently cooled down, picks the single model whose cooldown expires
   *   soonest (preferring non-404 models) so the router never deadlocks.
   */
  resolvePlan(
    primaryModel: string,
    fallbackModels: readonly string[],
    now = Date.now()
  ): AiriActiveModelPlan {
    const uniqueChain = Array.from(
      new Set([primaryModel, ...fallbackModels].map((m) => m.trim()).filter(Boolean))
    );

    const available: string[] = [];
    const blocked: AiriModelCooldownEntry[] = [];

    for (const model of uniqueChain) {
      const cd = this.getCooldown(model, now);
      if (cd) {
        blocked.push(cd);
      } else {
        available.push(model);
      }
    }

    const primaryCd = this.getCooldown(primaryModel, now);
    const snapshot = this.getSnapshot(now);

    if (available.length > 0) {
      return {
        orderedModels: available,
        effectiveModel: available[0],
        primaryBypassed: Boolean(primaryCd),
        primaryBypassReason: primaryCd?.reason,
        cooldowns: snapshot,
      };
    }

    // All models cooled down -> try the single model whose cooldown expires soonest (avoiding 404s)
    const sortedBlocked = [...blocked].sort((a, b) => {
      const a404 = a.reason === 'model_unavailable_404' ? 1 : 0;
      const b404 = b.reason === 'model_unavailable_404' ? 1 : 0;
      if (a404 !== b404) return a404 - b404;
      return a.until - b.until;
    });
    const probeModel = sortedBlocked[0]?.model ?? primaryModel;
    return {
      orderedModels: [probeModel],
      effectiveModel: probeModel,
      primaryBypassed: probeModel !== primaryModel,
      primaryBypassReason: primaryCd?.reason,
      cooldowns: snapshot,
    };
  }
}
