/**
 * Single source of truth for Ai.ri's live Gemini vs. Offline engine metadata,
 * display labels, and user mode preference persistence.
 *
 * Shared by `server.ts`, `Mode1Arena.tsx`, and `AiriCompanion.tsx` so model IDs
 * and UI labels can never drift out of sync.
 */

export const DEFAULT_AIRI_GEMINI_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_AIRI_DEEP_FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const;
export const DEFAULT_AIRI_FALLBACK_MODELS = DEFAULT_AIRI_DEEP_FALLBACK_MODELS;
export const DEFAULT_AIRI_PRIMARY_TIMEOUT_MS = 8500;
export const DEFAULT_AIRI_FALLBACK_TIMEOUT_MS = 10000;
export const AIRI_RESPONSE_MODE_STORAGE_KEY = 'kurogane_airi_response_mode';

export type AiriResponseMode = 'gemini' | 'offline';
export type AiriThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'NONE';

export interface AiriEngineMeta {
  /** Whether the user's server has GEMINI_API_KEY configured */
  serverConfigured: boolean;
  /** Whether the server probe is still running, ready, or unreachable */
  serverStatus: 'checking' | 'ready' | 'unavailable';
  /** Currently active mode for the latest/next response */
  mode: AiriResponseMode;
  /** Primary configured model ID from server (.env AIRI_GEMINI_MODEL) */
  primaryModel: string;
  /** Exact model ID that served the most recent live reply (equals primaryModel unless fallback triggered) */
  activeModel: string;
  /** Configured thinking level on the server (e.g. LOW, MEDIUM, HIGH) */
  thinkingLevel: AiriThinkingLevel;
  /** Configured fallback cascade from server */
  fallbackModels: string[];
  /** True only if the most recent live reply fell back from primaryModel to a fallback model */
  usedFallbackModel: boolean;
  /** Human/diagnostic reason for current state or fallback */
  reason: string;
  /** Most recent live server latency in milliseconds (0 if cached or offline) */
  lastLatencyMs?: number;
  /** True if the most recent live reply was served from server cache */
  cached?: boolean;
  /** Active per-model cooldowns reported by the server circuit-breaker */
  cooldowns?: Array<{
    model: string;
    reason: string;
    remainingSec: number;
  }>;
}

export interface AiriThinkingState {
  active: boolean;
  event: string;
  /** Short deadpan Japanese micro-cue shown in Ai.ri's floating thinking bubble */
  bubbleJp: string;
  /** Short composed Japanese line inside the speech box */
  leadJp: string;
  /** Quiet tag in the speech header */
  tag: string;
  /** Single-line calm English status cue (ZERO em-dashes!) */
  cueEn: string;
  /** If a coaching hint step is loading, its step number & label for the Coaching Notes skeleton */
  pendingStep?: number;
  pendingStepLabel?: string;
}

const MODEL_DISPLAY_NAMES: Record<string, string> = {
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-3.7-flash': 'Gemini 3.7 Flash',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'gemini-3-flash-preview': 'Gemini 3 Flash',
  'gemini-3.5-flash': 'Gemini 3.5 Flash',
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
  'gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite',
};

/**
 * Formats any Gemini model ID cleanly and consistently across the app.
 */
export function formatAiriModelLabel(modelId: string | undefined | null): string {
  const raw = (modelId ?? '').trim();
  if (!raw) return 'Gemini Live';
  const mapped = MODEL_DISPLAY_NAMES[raw.toLowerCase()];
  if (mapped) return mapped;
  return raw
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function loadAiriResponseMode(): AiriResponseMode {
  if (typeof window === 'undefined') return 'offline';
  try {
    const saved = window.localStorage.getItem(AIRI_RESPONSE_MODE_STORAGE_KEY);
    if (saved === 'offline' || saved === 'gemini') return saved;
  } catch {
    // Ignore storage quota / private mode errors
  }
  // Offline compositional engine is now the fast instant default;
  // Upgraded Deep-Thinking Gemini is triggered explicitly as a premium hint & Ask-Ai.ri option!
  return 'offline';
}

export function saveAiriResponseMode(mode: AiriResponseMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AIRI_RESPONSE_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / private mode errors
  }
}
