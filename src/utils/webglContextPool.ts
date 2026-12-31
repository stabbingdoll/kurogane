// =============================================================================
// UNIFIED AURA WEBGL2 CONTEXT POOL
// Chromium enforces a hard ~16 WebGL context ceiling per tab (and does NOT free
// unmounted canvases immediately unless WEBGL_lose_context.loseContext() is
// called explicitly). Without unified coordination across Solaris, Singularity,
// and Mercury, rapid Aura/tier switching or stacking in the Studio can cross 16
// contexts and trigger Chromium FIFO eviction (solid white [x] broken canvas).
//
// This pool caps total simultaneous Aura WebGL2 contexts at 12 (leaving 4 slots
// of headroom for Hub/background shaders), prioritizes Hero > Normal > Compact
// cards, and synchronously evicts lower-priority compact slots cleanly before
// Chromium ever forces a context loss.
// =============================================================================

export type WebglSlotTag = 'solaris' | 'singularity' | 'mercury' | 'aether' | 'kintsugi';
export type WebglSlotPriority = 'hero' | 'normal' | 'compact';

const PRIORITY_RANK: Record<WebglSlotPriority, number> = {
  compact: 1,
  normal: 2,
  hero: 3,
};

/** Safe ceiling under Chromium's 16-context limit (reserves 4 slots for Hub/WarpCarousel). */
export const MAX_AURA_WEBGL_CONTEXTS = 12;

interface ActiveSlot {
  id: number;
  tag: WebglSlotTag;
  priority: WebglSlotPriority;
  createdAt: number;
  evict: () => void;
}

const activeSlots = new Map<number, ActiveSlot>();
let nextSlotId = 1;

export function getActiveAuraWebglCount(): number {
  return activeSlots.size;
}

/**
 * Acquires a WebGL2 slot from the unified global budget.
 * Returns an idempotent `release()` function, or `null` if the pool is full
 * with equal-or-higher-priority slots (caller should render its clean fallback).
 */
export function acquireAuraWebglSlot(
  tag: WebglSlotTag,
  priority: WebglSlotPriority,
  evict: () => void
): (() => void) | null {
  if (activeSlots.size >= MAX_AURA_WEBGL_CONTEXTS) {
    const myRank = PRIORITY_RANK[priority];
    let victim: ActiveSlot | null = null;
    for (const slot of activeSlots.values()) {
      const rank = PRIORITY_RANK[slot.priority];
      // Higher-priority requests (e.g. Studio Hero) can evict lower-priority compact tiles;
      // Hero can also evict oldest non-hero slot so the primary preview NEVER goes blank.
      if (rank < myRank) {
        if (
          !victim ||
          rank < PRIORITY_RANK[victim.priority] ||
          (rank === PRIORITY_RANK[victim.priority] && slot.createdAt < victim.createdAt)
        ) {
          victim = slot;
        }
      }
    }
    if (!victim) {
      return null;
    }
    // Remove first so re-entrant release() inside victim.evict() is a safe no-op
    activeSlots.delete(victim.id);
    try {
      victim.evict();
    } catch {
      // ignore cleanup errors on evicted victim
    }
  }

  const id = nextSlotId++;
  activeSlots.set(id, {
    id,
    tag,
    priority,
    createdAt: Date.now(),
    evict,
  });

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeSlots.delete(id);
  };
}

/**
 * Immediately frees a WebGL2 context back to Chromium instead of waiting for GC,
 * preventing zombie context pile-up across rapid Aura/tier switches.
 */
export function releaseWebgl2ContextImmediately(gl: WebGL2RenderingContext | null): void {
  if (!gl) return;
  try {
    if (!gl.isContextLost()) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    // ignore if browser already tore down the context
  }
}
