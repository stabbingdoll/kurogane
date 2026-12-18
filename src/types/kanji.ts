export type StageNumber = 1 | 2 | 3 | 4;

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type KanjiCategory =
  | 'Daily Life'
  | 'Anime & Action'
  | 'Nature & Time'
  | 'People & Body'
  | 'Emotion & Mind'
  | 'Society & World'
  | 'Motion & Craft'
  | 'Fantasy & Sci-Fi';

export type GameMode = 'mode1' | 'mode2' | 'mode2_5' | 'mode3' | 'specialized';

export type AuraType =
  | 'sparkle'
  | 'crystal'
  | 'flame'
  | 'tempered'
  | 'reflex'
  | 'blossom'
  | 'eclipse'
  | 'kiwami'
  | 'scribe';

export type AuraTier = 1 | 2 | 3 | 4 | 5;

export interface ActiveAura {
  type: AuraType;
  tier: AuraTier;
  tierName: string;
  romanTier: string;
  label: string;
  shortLabel: string;
  accentHex: string;
  secondaryHex: string;
  reason: string;
  nextTierHint: string | null;
  progressPct: number;
}

export interface AuraFusion {
  id: string;
  title: string;
  subtitle: string;
  symbol: string;
  primaryHex: string;
  secondaryHex: string;
  components: AuraType[];
}

export interface KanjiAuraProfile {
  auras: ActiveAura[];
  highestTier: AuraTier | 0;
  primaryAura: ActiveAura | null;
  fusion: AuraFusion | null;
  badgeTitle: string;
  badgeSymbol: string;
  isEvolved: boolean;
}

export type LexiconDomain = 'daily' | 'shinto' | 'anime';

export interface LexiconEntry {
  id: string;
  word: string;
  reading: string;
  romaji: string;
  meaning: string;
  domain: LexiconDomain;
  kanjiChars: string[];
}

export interface KanjiWordExample {
  /** Japanese word containing the target kanji (e.g. "花火") */
  word: string;
  /** Full hiragana reading of the word (e.g. "はなび") */
  reading: string;
  /** Concise natural English gloss (e.g. "fireworks") */
  english: string;
  /** Which reading type this word demonstrates */
  readingType: 'kun' | 'on' | 'mixed';
  /** The specific hiragana pronunciation of the target kanji inside this word */
  targetPronunciation: string;
}

export interface KanjiEntry {
  id: number;
  char: string;
  meaning: string;
  altMeanings: string[];
  /** Deduplicated full spectrum of valid English senses (primary + alt + enriched nuances) */
  allMeanings: string[];
  kun: string[];
  on: string[];
  strokes: number;
  stage: StageNumber;
  jlpt: JlptLevel;
  category: KanjiCategory;
  freqRank: number;
  examples: [KanjiWordExample, KanjiWordExample];
}

export type Mode1QuestionVariant = 'single' | 'select-all';

export interface Mode1Question {
  kanji: KanjiEntry;
  variant: Mode1QuestionVariant;
  /** 1 target meaning for 'single' (dynamically rotated), 2–3 valid meanings for 'select-all' */
  targetMeanings: string[];
  choices: string[];
}

export interface SentenceToken {
  /** Surface Japanese text (hiragana, katakana, non-focused kanji, or blank marker) */
  text: string;
  /** Hiragana/katakana reading for romaji generation (empty for punctuation) */
  reading: string;
  /** True if this token is the missing target kanji slot */
  isBlank?: boolean;
  /** True if this token contains non-focused kanji */
  isKanji?: boolean;
  /** True if punctuation */
  isPunct?: boolean;
}

export interface ContextSentence {
  id: string;
  kanjiChar: string;
  /** Tokens with the target kanji replaced by a blank token */
  tokens: SentenceToken[];
  /** Complete Japanese sentence with target kanji filled in */
  fullJapanese: string;
  /** Full hiragana reading of the complete sentence */
  fullHiragana: string;
  /** Full Hepburn romaji of the complete sentence */
  fullRomaji: string;
  /** Natural English translation */
  english: string;
  /** Target kanji pronunciation inside this specific sentence */
  targetReading: string;
  /** Helpful contextual hint without revealing the kanji */
  hint: string;
  /** Example word featured in this sentence */
  featuredWord: string;
  featuredWordEnglish: string;
}

export interface MasteryXpBreakdown {
  totalXp: number;
  recognitionXp: number;
  noveltyXp: number;
  selectAllXp: number;
  forgeXp: number;
  spacedBonusXp: number;
  streakBonusXp: number;
  repeatDecayApplied: boolean;
  notes: string[];
}

export interface MasteryRankInfo {
  rankIndex: number;
  title: string;
  japaneseTitle: string;
  currentXp: number;
  rankFloorXp: number;
  nextRankXp: number;
  progressPct: number;
  accentHex: string;
}

export interface KanjiProgress {
  char: string;
  /** Mode 1 stats */
  seenCount: number;
  correctCount: number;
  wrongCount: number;
  skipCount: number;
  hintUsedCount: number;
  totalScore: number;
  bestScore: number;
  recentScores: number[];
  streak: number;
  lastSeenAt: number;
  /** Mode 2 & 2.5 stats */
  mode2Attempts: number;
  mode2Correct: number;
  mode2TotalScore: number;
  mode2BestScore: number;
  /** Distinct sentence IDs solved in Mode 2 / 2.5 */
  solvedSentenceIds: string[];
  /** Mode 3 Mastery stats */
  mode3Attempts: number;
  mode3BestScore: number;
  mastered: boolean;
  masteredAt: number | null;
  /** Struggle-pattern detection & specialized lesson telemetry */
  consecutiveFailures: number;
  historicalStrugglePeak: number;
  specializedCompletions: number;
  fastSolveCount: number;
  noAidCleanCount: number;
  lastStruggleClearedAt: number;
  /** v3 Active Recall Forge, Multi-Meaning & Mastery XP telemetry */
  kanjiXp: number;
  masteredMeanings: string[];
  typedReadings: string[];
  typedWordIds: string[];
  forgeTriggerCount: number;
  forgePerfectEntries: number;
  lastForgeRound: number;
  lastForgeAt: number;
  sameDayRepeatCount: number;
  lastRepeatDate: string;
}

export interface SessionRecord {
  id: string;
  timestamp: number;
  stage: StageNumber;
  mode: GameMode;
  rounds: number;
  averageScore: number;
  perfectCount: number;
  totalPoints: number;
  xpEarned?: number;
}

export interface PlayerSaveData {
  version: number;
  progress: Record<string, KanjiProgress>;
  sessions: SessionRecord[];
  totalSessionsCompleted: number;
  lastPlayedStage: StageNumber;
  /** v3 Global Mastery XP, Streak & Lexicon Discovery */
  totalXp: number;
  dailyStreak: number;
  lastActiveDate: string;
  discoveredWordIds: string[];
  roundCounter: number;
}

export interface StageMetadata {
  stage: StageNumber;
  title: string;
  japaneseTitle: string;
  subtitle: string;
  strokeProfile: string;
  defaultRounds: number;
  mode1ChoiceCount: number;
  mode2OptionCount: number;
  mode25SentenceCount: number;
  accentHex: string;
}

export interface RoundResultItem {
  kanji: KanjiEntry;
  score: number;
  maxScore: number;
  ratingLabel: string;
  wrongAttempts: number;
  hintsUsed: number;
  skipped: boolean;
  detailNote?: string;
  xpEarned?: number;
  xpBreakdown?: MasteryXpBreakdown;
  forgeWordsDiscovered?: string[];
  forgeReadingsLogged?: string[];
  forgeXpEarned?: number;
  forgeEntriesCount?: number;
  questionVariant?: Mode1QuestionVariant;
  testedMeanings?: string[];
  evolvedBadge?: string | null;
}
