export type StageNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type KanjiSubChapter = 1 | 2 | 3 | 4;

export type MextGrade = 1 | 2 | 3 | 4 | 5 | 6 | 8 | null;

export type HeroineId = 'kuroha' | 'hina' | 'shiori';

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

export type GameMode =
  | 'mode1'
  | 'mode2'
  | 'mode2_5'
  | 'mode3'
  | 'specialized'
  | 'fude_dojo'
  | 'conjugation_arena'
  | 'sentence_forge'
  | 'particle_arena'
  | 'sense_arena'
  | 'talking_airi';

export type AuraType =
  | 'sparkle'
  | 'crystal'
  | 'flame'
  | 'tempered'
  | 'reflex'
  | 'blossom'
  | 'eclipse'
  | 'kiwami'
  | 'scribe'
  // Mode 2 & 2.5 Exclusive Auras (8)
  | 'glass'
  | 'black_hole'
  | 'mirror_register'
  | 'phantom_sight'
  | 'phoenix_context'
  | 'velvet_cadence'
  | 'resonance_echo'
  | 'worldweaver';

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
  /** Heroine paths whose curated word banks include this word (ordered kuroha -> hina -> shiori) */
  heroines?: HeroineId[];
  /** Catalog stages (1..7) covered by this word's constituent kanji */
  stages?: StageNumber[];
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
  /** Balanced sub-chapter Act within this stage (1..4 for Stages I–VI; 1..2 for ★ Frontier) */
  subChapter?: KanjiSubChapter;
  jlpt: JlptLevel;
  category: KanjiCategory;
  /** True everyday Japanese corpus frequency rank (#1..#2501; 2502+ for Frontier bonus kanji) */
  freqRank: number;
  /** Official MEXT grade (1..6 Kyōiku elementary, 8 Secondary Jōyō, null Non-Jōyō Frontier) */
  mextGrade?: MextGrade;
  /** True for all 2,136 official MEXT Jōyō kanji; false for the 91 non-Jōyō Frontier bonus kanji */
  isJoyo?: boolean;
  examples: [KanjiWordExample, KanjiWordExample];
}

export type Mode1QuestionVariant = 'single' | 'select-all' | 'active-recall';

export interface Mode1TargetHistoryEntry {
  targetId: string;
  kind: 'meaning' | 'reading' | 'word';
  attempts: number;
  recognitionPasses: number;
  independentRecallPasses: number;
  misses: number;
  lastSeenAt: number;
  lastCleanAt: number;
  ewmaPaceRatio?: number;
}

export interface Mode1OpenRecallBonusTarget {
  targetId: string;
  kind: 'reading' | 'word';
  expectedKana: string;
  expectedSurface?: string;
  readingKind: 'kun' | 'on' | 'word';
  /** Short English meaning / usage cue shown to the learner (NEVER leaks Japanese reading/word!). */
  meaningCue: string;
  /** Concise non-spoilering AI.RI hint pointing toward this optional bonus sense. */
  airiHint: string;
  exampleWord?: string;
  exampleReading?: string;
  /** True when another distinct sense of this kanji shares the exact same Japanese reading. */
  isAmbiguousWithOtherSenses?: boolean;
}

export interface Mode1ActiveRecallTarget {
  targetId: string;
  kanjiChar: string;
  kind: 'reading' | 'word' | 'meaning';
  /** True for Betterment 2.0 Typing Bar 2.0: Japanese-only open recall with optional diversity bonus. */
  openRecallMode?: boolean;
  /** Optional targeted weaker/alternative association awarding extra points when unambiguously recalled. */
  bonusTarget?: Mode1OpenRecallBonusTarget;
  /** Any Japanese text visible in the prompt cue so verbatim copy exploits are always rejected. */
  displayedCueWords?: string[];
  /** Narrow, unambiguous prompt cue shown from the start of the round (never reveals answer!). */
  cuePrimary: string;
  cueSublabel?: string;
  /** Authoritative canonical expected response. */
  expectedCanonical: string;
  /** Exact normalized acceptable alternatives within this single intended target. */
  acceptedExact: string[];
  acceptedKana?: string[];
  acceptedKanji?: string[];
  readingKind?: 'kun' | 'on' | 'word';
  /** Optional bare stem for kun'yomi with okurigana so typing stem alone triggers clear coaching (never clean pass). */
  kunStem?: string;
  /** Optional already-proven English senses excluded when a secondary meaning target asks for another sense. */
  excludedMeanings?: string[];
  meaningGloss: string;
  exampleWord?: string;
  exampleReading?: string;
  exampleEnglish?: string;
  /** 0.1..1.0 explicit target-level intrinsic difficulty prior. */
  intrinsicDifficulty: number;
}

export type Mode1AnswerTrack = 'english' | 'hiragana' | 'dual';

export type Mode1QuestionPromptType = 'english' | 'hiragana';

export type HiraganaTargetKind = 'kun' | 'on' | 'word';

export interface Mode1HiraganaTarget {
  /** Displayed hiragana string on the tile (e.g. "そら", "あがる", "くう", "でんしゃ") */
  hiragana: string;
  /** Canonical normalized key used for mastery tracking */
  canonicalKey: string;
  /** Classification for post-lock reveals, AI.RI coaching & optional Kun/On badge toggle */
  kind: HiraganaTargetKind;
  /** For kun'yomi with okurigana (e.g. "あ.がる"), keeps dot notation for breakdown display */
  annotatedReading?: string;
  /** For lexicon word targets, the native Japanese surface form (e.g. "電車") */
  nativeWord?: string;
  /** Concise English gloss revealed AFTER locking/resolving (never during round) */
  meaningGloss: string;
  /** Optional real Japanese example word demonstrating this reading */
  exampleWord?: string;
  exampleReading?: string;
  exampleEnglish?: string;
}

export interface Mode1Question {
  kanji: KanjiEntry;
  variant: Mode1QuestionVariant;
  /** Whether this card asks for English meanings or Japanese Hiragana readings/words */
  promptType?: Mode1QuestionPromptType;
  /** 1 target for 'single', 2–3 valid targets for 'select-all' (English meanings or Hiragana strings) */
  targetMeanings: string[];
  choices: string[];
  /** Rich metadata for every tile when promptType === 'hiragana' (keyed by tile string) */
  hiraganaChoiceMeta?: Record<string, Mode1HiraganaTarget>;
  /** Populated when variant === 'active-recall' (K1 round-first single targeted typing). */
  activeRecallTarget?: Mode1ActiveRecallTarget;
  /** Stable per-round attempt identifier shared across UI, AI.RI, Aura 3.0 & Ledger. */
  attemptId?: string;
}

export interface SentenceToken {
  /** Surface Japanese text (hiragana, katakana, non-focused kanji, or blank marker) */
  text: string;
  /** Hiragana/katakana reading for romaji generation (empty for punctuation) */
  reading: string;
  /** Optional pre-spaced Hepburn romaji (preserved verbatim for multi-word clauses like "shinchuu ranpu no tsukue de") */
  romaji?: string;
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

export type Mode2AdaptiveTier =
  | 'baseline'
  | 'speed_calibration'
  | 'enhanced_no_aid'
  | 'struggling';

export interface Mode2AttemptSnapshot {
  clean: boolean;
  wrongCount: number;
  usedHint: boolean;
  elapsedMs: number;
  timestamp: number;
  mode: 'mode2' | 'mode2_5';
  lost?: boolean;
  gaveUp?: boolean;
  optionCount?: number;
  paceRatio?: number;
}

export type AuraVisualEffectStyle =
  | 'glass'
  | 'singularity'
  | 'flame'
  | 'blossom'
  | 'starlight'
  | 'eclipse'
  | 'gilt'
  | 'mirror'
  | 'cadence'
  | 'echo';

export type CustomAuraMetric =
  | 'mode2_words'
  | 'mode2_clean'
  | 'mode2_heroines'
  | 'mode25_clean'
  | 'no_aid_clean'
  | 'kanji_xp'
  | 'typed_words';

export interface AuraConfigOverride {
  label?: string;
  jpLabel?: string;
  shortLabel?: string;
  symbol?: string;
  accentHex?: string;
  secondaryHex?: string;
  tagline?: string;
  requirementSummary?: string;
  effectStyle?: AuraVisualEffectStyle;
  /** Per-aura multiplier on Mode 2 point gains when unlocked (0.25..2.0) */
  pointModifier?: number;
  /** Per-aura multiplier on unlock/tier thresholds (0.5..3.0) */
  grindScale?: number;
  /** Explicit 5-tier threshold override [t1, t2, t3, t4, t5] */
  tierThresholds?: [number, number, number, number, number];
  /** Override whether Tiers II–V require Mode 2 Type-Bar Promotion Trials */
  requireTypeBarGate?: boolean;
  /** Minimum Mode 2 mastery stage required before unlocking Tier I (0..4) */
  minPromotionStage?: number;
  /** Glow intensity scalar for live visual rendering (0.4..1.8) */
  glowIntensity?: number;
  enabled?: boolean;
}

export interface CustomAuraDefinition {
  id: string;
  label: string;
  jpLabel: string;
  shortLabel: string;
  symbol: string;
  accentHex: string;
  secondaryHex: string;
  tagline: string;
  requirementSummary: string;
  mode2Exclusive: boolean;
  effectStyle: AuraVisualEffectStyle;
  metric: CustomAuraMetric;
  tierThresholds: [number, number, number, number, number];
  pointModifier: number;
  requireTypeBarGate: boolean;
  minPromotionStage: number;
  glowIntensity: number;
  enabled: boolean;
}

export interface MainframeAuraConfig {
  version: number;
  /** Global Mode 2 XP nerf multiplier (default 0.65) */
  globalMode2PointModifier: number;
  /** Global Mode 2 aura threshold grind multiplier (default 1.5) */
  auraGrindMultiplier: number;
  /** Gate Mode 2 exclusive aura Tiers II–V behind Type-Bar Promotion Trials */
  requireTypeBarForAuraTiers: boolean;
  /** Stage XP caps for Mode 2 Mastery Stages 0->1, 1->2, 2->3, 3->4, 4->5 */
  promotionXpCaps: [number, number, number, number, number];
  /** Minimum clean reps per stage before Promotion Trial unlocks */
  promotionMinCleanReps: [number, number, number, number, number];
  /** Minimum distinct words per stage before Promotion Trial unlocks */
  promotionRequiredWords: [number, number, number, number, number];
  /** Built-in aura overrides keyed by AuraType */
  overrides: Partial<Record<AuraType, AuraConfigOverride>>;
  /** Creator-authored custom auras */
  customAuras: CustomAuraDefinition[];
  updatedAt: number;
}

export interface KanjiProgress {
  /** Versioned skill clocks. General lastSeenAt records exposure only. */
  retrievalV1?: Partial<Record<'meaning' | 'reading' | 'context' | 'reverse' | 'listening', {
    seen: number; tested: number; stability: number;
  }>>;
  mode2CleanReps?: number;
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
  /** v4 Mode 2 & Mode 2.5 exclusive aura & algorithmic understanding telemetry */
  mode2AcquaintedWords?: string[];
  mode2MasteredWords?: string[];
  mode2HeroinesPracticed?: string[];
  mode2HeroinesImproved?: string[];
  mode2RegistersSolved?: Array<'casual' | 'polite'>;
  mode2HintlessFirstSolves?: number;
  mode2RedemptionSolves?: number;
  mode2FastFlowSolves?: number;
  mode25Attempts?: number;
  mode25CleanSolves?: number;
  mode2PillarsMastered?: string[];
  mode2TotalResponseMs?: number;
  mode2TimedSolves?: number;
  /** v5 Mainframe Mode 2 adaptive analytics & Type-Bar Promotion Gate state */
  mode2WrongAttempts?: number;
  mode2HintsUsed?: number;
  mode2FailedAfterHintCount?: number;
  mode2ConsecutiveClean?: number;
  mode2ConsecutiveFailures?: number;
  mode2AvgResponseMs?: number | null;
  mode2RecentHistory?: Mode2AttemptSnapshot[];
  mode2MasteryStage?: number;
  mode2StageXp?: number;
  mode2PromotionReady?: boolean;
  mode2PromotionTestsPassed?: number;
  mode2DynamicAidActive?: boolean;
  mode2SameDayRepeatCount?: number;
  mode2LastRepeatDate?: string;
  /** v6 Mode 2.0 Loss System, Beta–Binomial Bayesian Recall, EWMA & FSRS telemetry */
  mode2LossCount?: number;
  mode2GiveUpCount?: number;
  mode2ConsecutiveLosses?: number;
  mode2FirstTryCorrect?: number;
  mode2BetaAlpha?: number;
  mode2BetaBeta?: number;
  mode2EwmaMisses?: number;
  mode2EwmaPaceRatio?: number;
  mode2FsrsStabilityDays?: number;
  mode2FsrsDifficulty?: number;
  mode2LastLossAt?: number;
  /** v7 Mode 1 Loss System, Beta–Binomial Bayesian Recall, EWMA & FSRS telemetry */
  mode1LossCount?: number;
  mode1GiveUpCount?: number;
  mode1ConsecutiveLosses?: number;
  mode1FirstTryCorrect?: number;
  mode1BetaAlpha?: number;
  mode1BetaBeta?: number;
  mode1EwmaMisses?: number;
  mode1EwmaPaceRatio?: number;
  mode1FsrsStabilityDays?: number;
  mode1FsrsDifficulty?: number;
  mode1LastLossAt?: number;
  /** v8 Viterbi HMM × FSRS chronological observation log (compact last 32 events) */
  viterbiHistory?: import('../engine/viterbiCognitiveEngine').CognitiveObservation[];
  /** v9 Granular Reading-vs-Meaning Facet & Version Blindspot Tracking */
  missedMeanings?: string[];
  masteredReadings?: string[];
  missedReadings?: string[];
  masteredHiraganaWords?: string[];
  readingSeenCount?: number;
  readingCorrectCount?: number;
  readingWrongCount?: number;
  /** v10 KanjiVG Calligraphy Drill & Blind Kanken Exam Graduation telemetry */
  writingSeenCount?: number;
  writingDrillReps?: number;
  writingCleanSolves?: number;
  writingBlindSolves?: number;
  writingBlindExamAttempts?: number;
  writingBlindExamPasses?: number;
  writingBlindFlawlessPasses?: number;
  writingBlindMeaningPasses?: number;
  writingBlindKanaPasses?: number;
  writingBlindBestAccuracy?: number;
  writingBestAccuracy?: number;
  writingMistakeCount?: number;
  writingLastAt?: number;
  /** v11 Living Japanese conversational production & aid-free immersion sync */
  livingRoutesCompleted?: number;
  livingImmersionReads?: number;
  livingVocabIndependent?: number;
  /** Aura 3.0 bounded per-kanji evidence, legacy snapshots, and monotonic peak tiers */
  aura3?: import('./aura3').KanjiAura3EvidenceV1;
  /** K1: Per-target (sense/reading/word) recognition vs independent active-recall history */
  targetHistory?: Record<string, Mode1TargetHistoryEntry>;
  /** Phase 0 v2.2: Per-facet last exposure timestamp & forward-compatible unknown fields */
  lastExposedByFacet?: Record<string, number>;
  unknownExtensions?: Record<string, unknown>;
}

export type Mode2HintLockState = 'unlocked_free' | 'graduated_locked' | 'reenabled_after_miss';

export interface Mode2WordMemory {
  wordKey: string;
  word: string;
  reading: string;
  meaning: string;
  targetChar: string;
  characterId: 'shiori' | 'kuroha' | 'hina';
  pillar: string;
  attempts: number;
  correctCount: number;
  cleanSolves: number;
  wrongCount: number;
  lossCount?: number;
  hintUsedCount: number;
  hintState: Mode2HintLockState;
  fastestMs: number | null;
  lastPlayedAt: number;
  registersSolved: Array<'casual' | 'polite'>;
  /** True once solved accurately enough to graduate into Mode 2.5 */
  earnedForMode25: boolean;
  /** Most recent Mode 2 card snapshot id if curated or world word id */
  sourceCardId?: string;
}

export type AiriOutfitId =
  | 'tactical_operator'
  | 'casual_tech'
  | 'white_dress'
  | 'cyber_academy'
  | 'midnight_lounge'
  | 'shrine_cyber'
  | 'stargazer_coat';

export type AiriMoodId =
  | 'idle_deadpan'
  | 'thinking_scan'
  | 'explain_holo'
  | 'deadpan_tease'
  | 'flustered_sweat'
  | 'tactical_alert'
  | 'quiet_approve'
  | 'reluctant_praise'
  | 'sparkle_surge'
  | 'gentle_care'
  | 'midnight_coffee'
  | 'curious_tilt'
  | 'neural_sync'
  | 'aura_focus'
  | 'shared_memory'
  | 'noise_dismiss'
  | 'quiet_sigh'
  | 'solemn_vow'
  | 'crucible_stance';

export type AiriArchetypeId = 'origami' | 'tsukiko' | 'kanade' | 'rei' | 'mashiro';

export interface AiriDebriefSnapshot {
  mood: AiriMoodId;
  archetype: AiriArchetypeId;
  jpLead: string;
  enBody: string;
  tag?: string;
  outfitId?: AiriOutfitId;
}

export interface AiriSessionKanjiHighlight {
  char: string;
  meaning: string;
  score: number;
  wrongAttempts: number;
  hintsUsed: number;
  lost?: boolean;
}

export interface AiriConfusionRecord {
  char: string;
  confusedWith: string;
  count: number;
  lastAt: number;
}

export type AiriLearnerStyle =
  | 'fresh_observer'
  | 'calm_precision'
  | 'impulsive_sprinter'
  | 'careful_analyst'
  | 'persistent_climber';

export interface AiriUserBehaviorProfile {
  totalCardsAnswered: number;
  totalCorrectFirstTry: number;
  totalWrongClicks: number;
  totalSkips: number;
  totalPartialCredits: number;
  totalMultiMeaningRounds: number;
  totalMultiMeaningPerfect: number;
  avgResponseMs: number;
  recoveryAfterMissCount: number;
  impulsivenessIndex: number;
  deliberationIndex: number;
  hintRelianceIndex: number;
  recoveryGritIndex: number;
  dominantStyle: AiriLearnerStyle;
  updatedAt: number;
}

export interface AiriKanjiEncounterRecord {
  char: string;
  seenCount: number;
  lastSeenAt: number;
  lastMode: GameMode;
  lastOutcome: 'clean' | 'recovered' | 'partial' | 'lost' | 'skipped';
  lastHeroine?: HeroineId;
  missCount: number;
  skipCount: number;
}

export interface AiriLivingMemorySummary {
  sessionsCompleted: number;
  routesCompleted: number;
  immersionReads: number;
  lastPracticedAt: number;
  recentRoutes: Array<{
    routeId: string;
    title: string;
    step: string;
    outcome: string;
    at: number;
  }>;
  topWeaknessTag?: string;
}

export interface AiriMemoryProfile {
  preferredOutfit: AiriOutfitId;
  totalHintsGiven: number;
  totalFastSlips: number;
  totalHesitations: number;
  lateNightSessions: number;
  bestCleanStreak: number;
  recentPhrases: string[];
  recurringConfusions: AiriConfusionRecord[];
  lastGreetingAt: number;
  behaviorProfile?: AiriUserBehaviorProfile;
  kanjiEncounters?: Record<string, AiriKanjiEncounterRecord>;
  livingSummary?: AiriLivingMemorySummary;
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
  lostCount?: number;
  grade?: string;
  avgMisses?: number;
  /** v5 Project AI.RI rich session telemetry & saved debrief */
  durationSec?: number;
  hintsUsed?: number;
  fastSlips?: number;
  partialCreditCount?: number;
  kanjiHighlights?: AiriSessionKanjiHighlight[];
  airiDebrief?: AiriDebriefSnapshot;
  /** v6 Iron Crucible Survival Lives Mode outcome & badges */
  survivalMode?: boolean;
  survivalCleared?: boolean;
  survivalLivesLeft?: number;
  survivalMaxLives?: number;
  crucibleBadgesEarned?: string[];
}

export interface SavedAiriNote {
  id: string;
  char: string;
  meaning: string;
  kind: 'deep_hint' | 'ask_reply' | 'living_note';
  jpLead: string;
  text: string;
  questionAsked?: string;
  modelLabel?: string;
  routeId?: string;
  sourceLabel?: string;
  savedAt: number;
}

export type RescueGenre =
  | 'x_social'
  | 'line_casual'
  | 'news_brief'
  | 'work_polite'
  | 'anime_drama'
  | 'essay_note';

export type RescueClueType =
  | 'sentence_cloze'
  | 'transfer_cloze'
  | 'reading_challenge'
  | 'compound_slot'
  | 'reading_to_kanji'
  | 'meaning_to_kanji';

export interface RescueItemHistoryV1 {
  char: string;
  /** Which kanji meanings/senses have been independently rescued */
  rescuedMeaningKeys: string[];
  /** Which genres have been independently passed (genre -> count) */
  genresPassed: Partial<Record<RescueGenre, number>>;
  /** Which clue formats have been independently passed (clue -> count) */
  cluesPassed: Partial<Record<RescueClueType, number>>;
  /** Rolling window of last 12 sentence IDs shown (prevents repetition) */
  seenSentenceIds: string[];
  /** Distinct saved/cached sentence IDs independently recalled (clean first-attempt only; unlocks Format 2 Transfer) */
  independentlyRecalledSentenceIds?: string[];
  /** Distinct transfer words independently passed in Format 2 */
  transferWordsPassed?: string[];
  /** Independent Reading Challenge outcomes (unlocked separately from Lv.1-5) */
  readingChallengesPassed?: number;
  readingChallengesFailed?: number;
  /** Wrong-then-right recovered passes (kept strictly separate from independentRescues) */
  recoveredRescues?: number;
  /** Exact confusion partners observed during sprints (distractor char -> count) */
  confusionCounts: Record<string, number>;
  /** Independent vs assisted counters (strictly separated for Observatory) */
  independentRescues: number;
  assistedRescues: number;
  lapsesAfterRescue: number;
  lastRescuedAt: number;
  lastSentenceGenre?: RescueGenre;
}

export type KanaScriptKind = 'hiragana' | 'katakana';

export interface KanaItemProgress {
  symbol: string;
  script: KanaScriptKind;
  seenCount: number;
  correctCount: number;
  wrongCount: number;
  cleanCount: number;
  typedCleanCount: number;
  streak: number;
  lastSeenAt: number;
  /** Timestamp of most recent clean mastery pass (guards against immediate repeat XP farming) */
  lastCleanAt?: number;
  /** Distinct confuser symbols mistakenly chosen for this kana */
  confusedWith?: Record<string, number>;
}

export interface KanaProgressStateV1 {
  schema: 1;
  hiragana: Record<string, KanaItemProgress>;
  katakana: Record<string, KanaItemProgress>;
  sentencesCompleted: number;
  sessionsCompleted: number;
  lastPracticedAt: number;
  /** Specific solved kana sentence IDs (e.g. ks_hira_01) for readiness & dedup */
  solvedSentenceIds?: string[];
  /** Recent attempt IDs for strict idempotent recording */
  recentAttemptIds?: string[];
}

export type AiriContributionCategory =
  | 'meaningful_independent'
  | 'assisted'
  | 'partial_learning'
  | 'no_demonstrated_skill';

export type AiriDemonstratedLevel =
  | 'none'
  | 'scaffolded'
  | 'basic_production'
  | 'sustained_transfer';

export interface AiriTurnAssessmentV1 {
  /** Exact ID of the learner's AiriChatTurnRecordV1 in the transcript */
  turnId: string;
  /** Verbatim text from that learner turn */
  quotedUserText: string;
  category: AiriContributionCategory;
  meaningful: boolean;
  contextuallyAppropriate: boolean;
  assisted: boolean;
  /** Explicit per-turn evidence of unassisted multi-clause / adaptive Japanese transfer (never inferred from turn count or 0 corrections). */
  demonstratesTransfer?: boolean;
  reasonEn: string;
}

export interface AiriConversationAssessmentSummaryV1 {
  turnAssessments: AiriTurnAssessmentV1[];
  independentMeaningfulCount: number;
  assistedMeaningfulCount: number;
  partialLearningCount: number;
  noSkillCount: number;
  demonstratedLevel: AiriDemonstratedLevel;
  earnedTier: 'none' | 'E1_SCAFFOLDED' | 'E3_PRODUCTION' | 'E5_FAR_TRANSFER';
  earnedOutcome: 'none' | 'clean' | 'assisted' | 'recovered';
  earnedXp: number;
}

export interface AiriChatTurnRecordV1 {
  id: string;
  role: 'airi' | 'user';
  textJp: string;
  textEn?: string;
  ts: number;
  /** True when the learner purchased an in-session chat hint before sending this turn. */
  assisted?: boolean;
  /** Live transcript-grounded assessment returned by /api/airi/chat-turn for this exact turnId. */
  turnAssessment?: AiriTurnAssessmentV1;
}

export interface AiriChatFeedbackNoteV1 {
  turnId?: string;
  quotedUserText: string;
  kind: 'strength' | 'correction' | 'natural_alternative';
  explanationEn: string;
  suggestedJp?: string;
}

export interface AiriConversationReportV1 {
  id: string;
  createdAt: number;
  mode: 'free' | 'goal';
  level: 'beginner' | 'intermediate' | 'natural';
  goalTitle?: string;
  goalDescription?: string;
  goalStatus?: 'achieved' | 'partial' | 'in_progress' | 'not_applicable';
  goalSummaryEn?: string;
  /** Explicit grading status so unavailable/offline sessions never fabricate success or earn mastery. */
  analysisStatus?: 'completed' | 'unavailable' | 'empty';
  analysisError?: string;
  userTurnCount: number;
  /** Count of assessed learner turns demonstrating meaningful or partial Japanese communication (never raw script presence). */
  validJapaneseTurnCount?: number;
  /** Count of turns where the learner purchased an in-session chat hint. */
  assistedTurnsCount?: number;
  /** Idempotency lock: true once XP & ledger evidence have been committed for this report ID. */
  rewardCommitted?: boolean;
  /** Structured per-turn contribution assessments linked to the learner's actual turn IDs. */
  turnAssessments?: AiriTurnAssessmentV1[];
  /** Aggregate assessment summary governing XP and mastery tier (kept strictly separate from goalStatus). */
  assessmentSummary?: AiriConversationAssessmentSummaryV1;
  totalTurnCount: number;
  provider: 'gemini' | 'offline_fallback';
  modelLabel?: string;
  overallSummaryEn: string;
  airiClosingJp: string;
  airiClosingEn: string;
  /** Grounded strictly in actual user utterances from the transcript */
  quotedStrengths: AiriChatFeedbackNoteV1[];
  corrections: AiriChatFeedbackNoteV1[];
  naturalAlternatives: AiriChatFeedbackNoteV1[];
  vocabularyObserved: string[];
  nextFocusEn: string;
  transcript: AiriChatTurnRecordV1[];
}

export interface PlayerSaveData {
  living?: import('../engine/livingJapanese').LivingRecord;
  /** Personal Field Archive (言葉の採集) collected words, kanji & FSRS review state */
  fieldArchive?: import('../engine/fieldArchiveEngine').FieldArchiveRecord;
  /** @deprecated Legacy passive field; active Lumen is strictly session-only (Section A). */
  lumenWallet?: import('../engine/universalLumenEngine').UniversalLumenWallet;
  /** Independent Hiragana & Katakana mastery state for Mode 1 Kana tracks (strictly separate from Kanji Auras) */
  kanaProgress?: KanaProgressStateV1;
  /** Saved personalized reports from Talking with AI.RI conversations */
  airiConversations?: AiriConversationReportV1[];
  /** Rescue Mode 2.0 per-kanji genre, meaning, clue, anti-repeat & confusion history */
  rescueHistory?: Record<string, RescueItemHistoryV1>;
  /** Lifelong personal Rescue sentence collection (variants, revisions, feedback, recallStats) */
  rescueSentences?: import('./rescueWorkshop').RescueSentenceCollectionV1;
  /** Versioned independently of the existing portable save envelope. */
  career?: import('../engine/masteryCareer').Career;
  version: number;
  /** Phase 0 v2.2: Oldest schema reader that can safely round-trip this save without loss */
  minCompatibleReaderVersion?: number;
  /** Phase 0 v2.2: Immutable lifelong profile identity, HLC, revision & syncVector */
  profileMeta?: import('./lifelongProfile').ProfileMetaV1;
  /** Phase 0 v2.2: Compact daily rollups, snapshots, exposure clocks & migration anchors */
  ledger?: import('./lifelongProfile').LearningLedgerStateV1;
  /** Stage 3: Daily/Weekly adaptive rituals, Rest Seals & Weekly Synthesis state */
  rituals?: import('./lifelongProfile').RitualStateV1;
  /** Stage 3: Capability Waymarks, verified AI.RI breakthrough memories & Heritage Crest display */
  waymarks?: import('./lifelongProfile').WaymarkStateV1;
  /** Stage 3: Unified Intelligence Observatory pinned metrics & axis preferences */
  observatory?: import('./lifelongProfile').ObservatoryPrefsV1;
  /** Phase 0 v2.2: Forward-compatible passthrough bag for future expansion fields (e.g. New Sekai) */
  unknownExtensions?: Record<string, unknown>;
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
  /** v4 Per-word Mode 2 & Mode 2.5 memory & adaptive free-hint states */
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  /** v5 Persistent AI.RI cross-session memory, outfit & player telemetry profile */
  airiMemory?: AiriMemoryProfile;
  /** v6 Iron Crucible Survival Lives Mode earned badges & stats */
  crucibleBadges?: string[];
  survivalRuns?: number;
  survivalClears?: number;
  /** v7 Player-bookmarked standout Gemini Deep Hints & Ask-AI.RI replies reviewable in Codex */
  savedAiriNotes?: SavedAiriNote[];
}

export interface StageMetadata {
  stage: StageNumber;
  shortCode: string;
  title: string;
  japaneseTitle: string;
  subtitle: string;
  strokeProfile: string;
  actCount: number;
  isFrontier?: boolean;
  defaultRounds: number;
  mode1ChoiceCount: number;
  mode2OptionCount: number;
  mode25SentenceCount: number;
  accentHex: string;
}

/** A kana-only Rescue card participates in the session without a synthetic kanji or Aura. */
export type SessionResultItem = RoundResultItem | (Omit<RoundResultItem, 'kanji'> & {
  kanaWord: { surface: string; meaning: string };
});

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
  promptType?: Mode1QuestionPromptType;
  testedMeanings?: string[];
  testedReadings?: string[];
  evolvedBadge?: string | null;
  lost?: boolean;
  gaveUp?: boolean;
  speedBonus?: number;
  paceRatio?: number;
}
