import type { PlayerSaveData } from '../types/kanji';
import type { RescueBlitzFormat, RescueSentenceRecipe, SavedRescueSentenceV1 } from '../types/rescueWorkshop';
import {
  evaluateFormat2TransferUnlock, evaluateReadingChallengeUnlock, findEligibleBlitzSentences,
  findTransferSavedSentencesForKanji,
} from './rescueCollectionEngine';

// A kanji means every saved recipe *owned* by that target. A word means one
// exact recipe, even when another sense happens to share its spelling.
export type DeckPick = { char: string } | { recipe: RescueSentenceRecipe };
export interface RescueExercise {
  recipe: RescueSentenceRecipe;
  sentence: SavedRescueSentenceV1;
}
export type ExercisePlan = Record<RescueBlitzFormat, RescueExercise[]>;

export function pickId(pick: DeckPick): string {
  if ('char' in pick) return pick.char;
  const r = pick.recipe;
  return JSON.stringify([r.targetKanji, r.isKanaOnly, r.vocabSurface, r.vocabReading, r.meaningKey,
    r.difficulty, r.length, r.register, r.optionalContext.trim().toLowerCase()]);
}

export function addPicks(current: DeckPick[], incoming: DeckPick[]) {
  return Array.from(new Map([...current, ...incoming].map(p => [pickId(p), p])).values());
}

export function movePick(current: DeckPick[], from: number, to: number) {
  if (!current[from] || !current[to] || from === to) return current;
  const next = [...current];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function planRescueDeck(save: PlayerSaveData, selection: DeckPick[]) {
  const all: ExercisePlan = { format1_cloze: [], reading_challenge: [], format2_transfer: [] };
  const seen = new Set<string>();
  const rows = selection.map(pick => {
    const recipes = 'recipe' in pick ? [pick.recipe] : addPicks([], (save.rescueSentences?.items ?? [])
      .filter(s => !s.deletedAt && s.targetKanji === pick.char && !s.isKanaOnly)
      .map(s => ({ recipe: s.recipe }))).flatMap(p => 'recipe' in p ? [p.recipe] : []);
    const cards: ExercisePlan = { format1_cloze: [], reading_challenge: [], format2_transfer: [] };
    const covered = new Set<string>();
    const collect = (format: RescueBlitzFormat, recipe: RescueSentenceRecipe, sentences: SavedRescueSentenceV1[]) => {
      for (const sentence of sentences) {
        const key = JSON.stringify([format, recipe.targetKanji, sentence.id]);
        if (covered.has(key)) continue;
        covered.add(key);
        const exercise = { recipe, sentence };
        cards[format].push(exercise);
        if (!seen.has(key)) all[format].push(exercise);
        seen.add(key);
      }
    };
    for (const recipe of recipes) {
      const { targetKanji, vocabSurface } = recipe;
      const eligible = findEligibleBlitzSentences(save, recipe);
      collect('format1_cloze', recipe, eligible);
      if (evaluateReadingChallengeUnlock(save, targetKanji, vocabSurface).unlocked)
        collect('reading_challenge', recipe, eligible);
      if (targetKanji && evaluateFormat2TransferUnlock(save, targetKanji, vocabSurface, recipe).unlocked)
        collect('format2_transfer', recipe, findTransferSavedSentencesForKanji(save, targetKanji, vocabSurface, recipe));
    }
    return { pick, cards };
  });
  return { rows, all };
}

// Validate against current saves even when switching from a previous practice
// snapshot. Reject a stale plan as a unit instead of silently shortening it.
export function confirmRescueLaunch(save: PlayerSaveData, format: RescueBlitzFormat, requested: RescueExercise[]) {
  const picks = addPicks([], requested.map(c => ({ recipe: c.recipe })));
  const pool = planRescueDeck(save, picks).all[format];
  const key = (c: RescueExercise) => JSON.stringify([pickId({ recipe: c.recipe }), c.sentence.id]);
  const available = new Map(pool.map(c => [key(c), c]));
  const result: RescueExercise[] = [];
  for (const card of requested) {
    const current = available.get(key(card));
    if (!current || current.sentence.sentenceJp !== card.sentence.sentenceJp ||
      current.sentence.vocabReading !== card.sentence.vocabReading || current.sentence.senseKey !== card.sentence.senseKey) return [];
    result.push(current);
    available.delete(key(card));
  }
  return result;
}
