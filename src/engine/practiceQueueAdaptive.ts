/**
 * KUROGANE · Pure Adaptive Practice Queue Helpers
 *
 * Guarantees zero duplicate queued items when launching or adaptively
 * steering upcoming rounds across standalone practice arenas.
 */

export function dedupePracticeQueue<T>(
  items: readonly T[],
  getKey: (item: T) => string
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = getKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Adaptively reinforces the next upcoming slot (`currentIndex + 1`) after a
 * miss or assisted struggle WITHOUT ever introducing a duplicate item into
 * the session queue:
 *  1. If `queue[currentIndex + 1]` already matches `matchesFocus`, keep it.
 *  2. If a matching item is already scheduled later in `queue[currentIndex + 2..]`,
 *     swap it forward into `queue[currentIndex + 1]` (zero duplication, zero loss).
 *  3. Otherwise pull a matching item from `candidatePool` that is NOT present
 *     anywhere in `queue` (neither past nor future slots).
 */
export function adaptPracticeQueue<T>(params: {
  queue: readonly T[];
  currentIndex: number;
  candidatePool: readonly T[];
  getKey: (item: T) => string;
  matchesFocus: (candidate: T) => boolean;
  transformReplacement?: (item: T) => T;
}): { queue: T[]; replaced: boolean; replacement?: T } {
  const { queue, currentIndex, candidatePool, getKey, matchesFocus, transformReplacement } = params;
  const nextSlot = currentIndex + 1;
  if (nextSlot < 0 || nextSlot >= queue.length) {
    return { queue: [...queue], replaced: false };
  }

  const currentItem = queue[currentIndex];
  const currentKey = currentItem ? getKey(currentItem) : '';
  const nextItem = queue[nextSlot];
  const nextKey = nextItem ? getKey(nextItem) : '';

  if (nextItem && nextKey !== currentKey && matchesFocus(nextItem)) {
    return { queue: [...queue], replaced: false };
  }

  const copy = [...queue];

  // Step 1: Promote an already-queued matching item from a later slot via swap
  for (let i = nextSlot + 1; i < copy.length; i++) {
    const later = copy[i];
    const laterKey = getKey(later);
    if (laterKey !== currentKey && matchesFocus(later)) {
      const promoted = transformReplacement ? transformReplacement(later) : later;
      copy[i] = copy[nextSlot];
      copy[nextSlot] = promoted;
      return { queue: copy, replaced: true, replacement: promoted };
    }
  }

  // Step 2: Pull an unqueued matching item from candidatePool (never already anywhere in queue)
  const allQueuedKeys = new Set(copy.map(getKey));
  const candidate = candidatePool.find((item) => {
    const key = getKey(item);
    return key !== currentKey && !allQueuedKeys.has(key) && matchesFocus(item);
  });
  if (!candidate) {
    return { queue: copy, replaced: false };
  }

  const finalItem = transformReplacement ? transformReplacement(candidate) : candidate;
  copy[nextSlot] = finalItem;
  return { queue: copy, replaced: true, replacement: finalItem };
}
