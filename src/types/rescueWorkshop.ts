/**
 * KUROGANE · Rescue Mode Core Overhaul Types & 5-Level Difficulty Rubric
 *
 * Defines the locked Pre-Blitz Sentence Workshop recipe, lifelong personal
 * sentence variants (with revisions & feedback), constituent kanji readings,
 * and Blitz format descriptors. Zero em-dashes, zero Mode 2 coupling.
 */

export type RescueWorkshopDifficulty = 1 | 2 | 3 | 4 | 5;

export type RescueSentenceLength = 'short' | 'medium' | 'long';

export type RescueSentenceRegister =
  | 'unrestricted'
  | 'casual'
  | 'polite'
  | 'formal'
  | 'literary';

export type RescueBlitzFormat =
  | 'format1_cloze'
  | 'format2_transfer'
  | 'reading_challenge';

export type KanjiReadingKind = 'on' | 'kun' | 'irregular';

export interface ConstituentKanjiReading {
  char: string;
  /** Pure hiragana reading of this specific kanji inside the word (or whole word for jukujikun) */
  reading: string;
  /** Accurate classification inside this exact word */
  readingType: KanjiReadingKind;
  /** True when morphologically confirmed against catalog/compound readings */
  verifiedInWord?: boolean;
  /** True when the reading belongs to the entire multi-kanji compound (jukujikun), NOT each kanji separately */
  isWholeWordIrregular?: boolean;
}

export interface RescueSentenceRecipe {
  /** Target kanji character, or null when isKanaOnly === true */
  targetKanji: string | null;
  /** Exact surface vocabulary form to include in the sentence */
  vocabSurface: string;
  /** Pure hiragana reading of vocabSurface */
  vocabReading: string;
  /** Intended word sense/meaning (disambiguates polysemous vocabulary) */
  intendedMeaning: string;
  /** Normalized slug of intendedMeaning for grouping variants per sense */
  meaningKey: string;
  /** True for hiragana/katakana-only vocabulary items */
  isKanaOnly: boolean;
  /** Natural length preference (guidance only, never distorts Japanese) */
  length: RescueSentenceLength;
  /** 1-5 linguistic difficulty rubric */
  difficulty: RescueWorkshopDifficulty;
  /** Register preference ('unrestricted' lets Gemini choose naturally) */
  register: RescueSentenceRegister;
  /** Empty string = unrestricted organic context (default) */
  optionalContext: string;
}

export interface RescueBatchTarget {
  /** Target kanji character, or null when isKanaOnly === true */
  targetKanji: string | null;
  /** Exact surface vocabulary form to include in the sentence */
  vocabSurface: string;
  /** Pure hiragana reading of vocabSurface */
  vocabReading: string;
  /** Intended word sense/meaning (disambiguates polysemous vocabulary) */
  intendedMeaning: string;
  /** Normalized slug of intendedMeaning for grouping variants per sense */
  meaningKey: string;
  /** True for hiragana/katakana-only vocabulary items */
  isKanaOnly: boolean;
}

export interface RescueSentenceRevision {
  editedAt: number;
  field: 'jp' | 'en' | 'both';
  prevJapanese: string;
  prevHiragana: string;
  prevEnglish: string;
  note?: string;
}

export type RescueNaturalnessRating = 'natural' | 'slightly_stiff' | 'unnatural';
export type RescueTranslationAccuracyRating = 'accurate' | 'minor_nuance' | 'inaccurate';

export interface RescueSentenceFeedback {
  perceivedDifficulty?: RescueWorkshopDifficulty;
  naturalness?: RescueNaturalnessRating;
  translationAccuracy?: RescueTranslationAccuracyRating;
  comment?: string;
  updatedAt: number;
}

export interface RescueSentenceRecallStats {
  /** Strictly clean first-attempt (0 wrong taps) cloze passes */
  clozePasses: number;
  clozeFails: number;
  /** Strictly clean first-attempt (0 wrong taps) transfer passes */
  transferPasses: number;
  transferFails: number;
  /** Strictly clean first-attempt (0 wrong taps) reading challenge passes */
  readingPasses: number;
  readingFails: number;
  /** Wrong tap followed by right tap (NOT clean independent recall; never triggers unlocks) */
  recoveredPasses?: number;
  lastIndependentlyRecalledAt?: number;
}

export interface SavedRescueSentenceV1 {
  id: string;
  /** `${targetKanji ?? 'kana'}::${vocabSurface}::${meaningKey}` */
  senseKey: string;
  targetKanji: string | null;
  vocabSurface: string;
  vocabReading: string;
  isKanaOnly: boolean;
  intendedMeaning: string;
  meaningKey: string;
  difficulty: RescueWorkshopDifficulty;
  recipe: RescueSentenceRecipe;
  sentenceJp: string;
  fullHiragana: string;
  english: string;
  /** Short organic note explaining where/when this expression naturally occurs */
  contextNote: string;
  /** Conditional labels (slang/formality/specialized) ONLY when genuinely applicable */
  usageLabels: string[];
  /** Per-kanji contextual reading breakdown inside vocabSurface */
  constituentReadings: ConstituentKanjiReading[];
  /** Plausible contextual furigana distractors for Advanced Reading Challenge */
  distractorReadings: string[];
  grammarNote?: string;
  /** Set when produced by Make simpler / Make harder without mutating locked recipe */
  refinementApplied?: 'simpler' | 'harder';
  modelLabel?: string;
  revisions: RescueSentenceRevision[];
  feedback?: RescueSentenceFeedback;
  recallStats: RescueSentenceRecallStats;
  createdAt: number;
  updatedAt: number;
  /** Soft tombstone for safe multi-device CRDT merge */
  deletedAt?: number;
}

export interface RescueSentenceCollectionV1 {
  schema: 1;
  items: SavedRescueSentenceV1[];
}

export interface RescueFeedbackSummaryForGemini {
  sampleCount: number;
  avgPerceivedDifficulty?: number;
  perceivedBias?: 'easier_than_requested' | 'about_right' | 'harder_than_requested';
  naturalnessIssues: string[];
  translationNotes: string[];
  playerComments: string[];
  advisoryOnly: true;
}

export interface RescueWorkshopDifficultySpec {
  level: RescueWorkshopDifficulty;
  shortLabel: string;
  jpTag: string;
  accentHex: string;
  summary: string;
  grammarDirective: string;
}

export const RESCUE_WORKSHOP_DIFFICULTY_SPECS: Record<
  RescueWorkshopDifficulty,
  RescueWorkshopDifficultySpec
> = {
  1: {
    level: 1,
    shortLabel: 'Kana-Light',
    jpTag: 'やさしい',
    accentHex: '#34d399',
    summary: 'One short clause with a basic predicate and kana around the target word.',
    grammarDirective:
      'Lv.1: Very accessible, short, memorable Japanese. Prefer one simple thought with elementary grammar, familiar particles and kana around the exact target word. Use ordinary katakana for loanwords. Let the target word be the focus.',
  },
  2: {
    level: 2,
    shortLabel: 'Everyday',
    jpTag: '日常',
    accentHex: '#38bdf8',
    summary: 'Natural everyday spoken Japanese with common supporting kanji and simple grammar.',
    grammarDirective:
      'Lv.2: Natural everyday spoken Japanese with familiar vocabulary, common supporting kanji and straightforward grammar.',
  },
  3: {
    level: 3,
    shortLabel: 'Conversational',
    jpTag: '会話',
    accentHex: '#a78bfa',
    summary:
      'Authentic conversational Japanese with natural contractions, particles, and casual phrasing where appropriate.',
    grammarDirective:
      'Lv.3: Authentic everyday conversational Japanese with broader vocabulary, more varied grammar and casual phrasing or contractions when they naturally fit the word and register.',
  },
  4: {
    level: 4,
    shortLabel: 'Multi-Clause',
    jpTag: '応用',
    accentHex: '#f59e0b',
    summary: 'Richer multi-clause Japanese, varied constructions and contexts.',
    grammarDirective:
      'Lv.4: Richer Japanese in varied real-world contexts, including conversations, work, media and written communication. Develop ideas with more nuanced vocabulary and grammar, including multiple clauses when they serve the meaning.',
  },
  5: {
    level: 5,
    shortLabel: 'Native Dense',
    jpTag: '本格',
    accentHex: '#fb7185',
    summary:
      'Complex native Japanese with nuanced meanings, sophisticated syntax, and greater kanji density where natural.',
    grammarDirective:
      'Lv.5: Sophisticated, authentic native Japanese with nuanced meanings, idiomatic phrasing and advanced vocabulary or syntax when appropriate. Higher kanji density is welcome when natural, never an end in itself.',
  },
};

export const RESCUE_LENGTH_OPTIONS: readonly {
  id: RescueSentenceLength;
  label: string;
  hint: string;
}[] = [
  { id: 'short', label: 'Short', hint: 'Tight & crisp' },
  { id: 'medium', label: 'Medium', hint: 'Balanced clause' },
  { id: 'long', label: 'Long', hint: 'Extended nuance' },
] as const;

export const RESCUE_REGISTER_OPTIONS: readonly {
  id: RescueSentenceRegister;
  label: string;
  jp: string;
}[] = [
  { id: 'unrestricted', label: 'Unrestricted', jp: '自由' },
  { id: 'casual', label: 'Casual', jp: 'タメ口' },
  { id: 'polite', label: 'Polite', jp: '丁寧' },
  { id: 'formal', label: 'Formal', jp: '硬め' },
  { id: 'literary', label: 'Literary', jp: '文語・描写' },
] as const;

export const KANJI_READING_KIND_META: Record<
  KanjiReadingKind,
  { label: string; jp: string; colorHex: string; bgRgba: string; borderRgba: string }
> = {
  on: {
    label: "On'yomi",
    jp: '音読み',
    colorHex: '#a78bfa',
    bgRgba: 'rgba(167, 139, 250, 0.14)',
    borderRgba: 'rgba(167, 139, 250, 0.45)',
  },
  kun: {
    label: "Kun'yomi",
    jp: '訓読み',
    colorHex: '#34d399',
    bgRgba: 'rgba(52, 211, 153, 0.14)',
    borderRgba: 'rgba(52, 211, 153, 0.45)',
  },
  irregular: {
    label: 'Irregular / Context',
    jp: '熟字訓・特殊',
    colorHex: '#fbbf24',
    bgRgba: 'rgba(251, 191, 36, 0.14)',
    borderRgba: 'rgba(251, 191, 36, 0.48)',
  },
};

export type RescuePracticeAnswerScript = 'kanji' | 'kana';
export type RescuePracticeInputMode = 'select' | 'type';
export type RescuePracticeBlankScope = 'kanji_only' | 'full_word';

export interface RescuePracticeConfig {
  answerScript: RescuePracticeAnswerScript;
  inputMode: RescuePracticeInputMode;
  blankScope: RescuePracticeBlankScope;
  highlightReadings: boolean;
}

export const DEFAULT_RESCUE_PRACTICE_CONFIG: RescuePracticeConfig = {
  answerScript: 'kanji',
  inputMode: 'select',
  blankScope: 'kanji_only',
  highlightReadings: true,
};
