import type { KanjiProgress } from '../types/kanji';

export type Facet = keyof NonNullable<KanjiProgress['retrievalV1']>;
const DAY = 86_400_000;

// Conservative guardrail on the old growth curve, not a fitted scheduler.
// Successful recall cannot add more stability than the interval just observed.
export function boundedStability(previous: number, proposed: number, days: number, clean: boolean) {
  if (proposed <= previous) return proposed;
  return clean && days >= 0.75 ? Math.min(proposed, previous + days) : previous;
}

export function skillClock(p: KanjiProgress | undefined, skill: Facet) {
  return p?.retrievalV1?.[skill];
}

export function recordClock(p: KanjiProgress, facet: Facet, now: number, stable: number, tested: boolean) {
  const old = skillClock(p, facet);
  return { ...p.retrievalV1, [facet]: { seen: now, tested: tested ? now : old?.tested ?? 0, stability: stable } };
}

// Surface the weakest recorded facet. Do not refresh one skill with a different task.
export function facetRecall(p: KanjiProgress, skills: Facet[], now: number, fallback: number) {
  const clocks = skills.flatMap(skill => {
    const clock = skillClock(p, skill);
    if (!clock) return [];
    if (!clock.tested) return [0];
    return [1 / (1 + Math.max(0, now - clock.tested) / (9 * DAY * clock.stability))];
  });
  if (clocks.length) return Number(Math.min(...clocks).toFixed(3));
  const last = p.lastSeenAt;
  return last ? Number((1 / (1 + Math.max(0, now - last) / (9 * DAY * fallback))).toFixed(3)) : 1;
}
