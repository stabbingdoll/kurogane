import { RESCUE_WORKSHOP_DIFFICULTY_SPECS } from '../types/rescueWorkshop';
import type { RescueSentenceRecipe, RescueWorkshopDifficulty } from '../types/rescueWorkshop';

export function getRescueDifficultyGuidance(level: RescueWorkshopDifficulty): string {
  return RESCUE_WORKSHOP_DIFFICULTY_SPECS[level].grammarDirective;
}

export function getRescueRecipeGuidance(
  recipe: Pick<RescueSentenceRecipe, 'difficulty' | 'length' | 'register' | 'optionalContext'>
): string[] {
  const { difficulty, length, register, optionalContext } = recipe;
  return [
    getRescueDifficultyGuidance(difficulty),
    'Treat the chosen difficulty as a learning range, not a required sentence structure. Aim for it naturally; return your best natural sentence even if it is simpler or more complex than intended. Do not pad sentences or force vocabulary, grammar, slang, or formality merely to increase difficulty.',
    'The target word and its intended meaning are fixed; its inherent difficulty is separate from that of the surrounding language. Vary contexts and sentence structure naturally.',
    `Length preference: ${length}.`,
    register === 'unrestricted'
      ? 'Register: choose what naturally fits the word and situation.'
      : `Register preference: ${register}.`,
    optionalContext
      ? `Requested context: ${optionalContext}.`
      : 'Context: unrestricted. Choose any natural situation in which the exact sense would be used.',
    'After composing each final Japanese sentence, read it independently a second time. Compare the complete kana transcription word by word with the exact written sentence, checking contextual kanji readings, compounds, inflected verb and adjective endings, particles, small kana, voiced sounds and long vowels. Correct any discrepancy before returning fullHiragana. Keep vocabReading as the dictionary reading of the selected sense; fullHiragana reflects the actual inflected sentence. Use standard written kana spelling rather than phonetic pronunciation. Make the English translation and usage explanation agree with the finished sentence.',
  ];
}

export interface RescueCalibrationReview<T> {
  value: T;
  complete: boolean;
  feedback: string;
}
