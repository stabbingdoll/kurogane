import {
  BETA_MODE2_CARDS,
  BetaChoiceOption,
  BetaMode2Card,
  BetaTone,
} from '../data/betaMode2Mock';
import {
  ALL_STARTER_WORDS,
  buildCharacterWordMode2Card,
  CharacterWordEntry,
  getWordEntryByKey,
  STARTER_CHARACTER_WORLDS,
} from '../data/characterWorlds/characterWorlds';
import { EXPANSION_KANJI_LIST, getUnifiedKanjiSummary } from '../data/expansionKanji';
import { getBishoujoSceneHint } from '../data/hints/mode2BishoujoHints';
import { ALL_KANJI, KANJI_BY_CHAR, KANJI_BY_STAGE } from '../data/kanjiCatalog';
import { getLexiconForKanji } from '../data/lexiconIndex';
import { StarterCharacterId } from '../data/characterWorlds/sceneManifest';
import {
  KanjiAuraProfile,
  KanjiCategory,
  KanjiEntry,
  KanjiProgress,
  Mode2HintLockState,
  Mode2WordMemory,
  PlayerSaveData,
  StageNumber,
} from '../types/kanji';
import { extractKanjiChars, kanaToRomaji } from '../utils/japanese';
import { evaluateKanjiAuras } from './auras';
import { type Aura2KanjiEvaluation, evaluateLiveKanjiAura2 } from './aura2Engine';
import { CONDENSED_ESSENCES, getMaxTier } from './auraEssencePrototype';
import { COGNITIVE_STATES } from './viterbiCognitiveEngine';
import { evaluateKanjiPsychometrics } from './mode2Psychometrics';
import { isKanjiAcquainted } from './scoring';
import { reversePromotionCard } from './promotionContext';

export type KanjiKnowledgeTier = 'unseen' | 'acquainted' | 'forged' | 'mastered' | 'evolved';

export type HeroineWordSortKey =
  | 'smart_priority'
  | 'acquainted_first'
  | 'mastered_first'
  | 'aura_tier'
  | 'forged_first'
  | 'cross_character'
  | 'understanding_depth'
  | 'pillar_order';

export const HEROINE_SORT_OPTIONS: Array<{
  key: HeroineWordSortKey;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: 'smart_priority',
    label: 'Smart Study Priority',
    shortLabel: 'Smart Priority',
    description: 'Known-kanji words you have not mastered yet come first',
  },
  {
    key: 'acquainted_first',
    label: 'Acquainted Kanji First',
    shortLabel: 'Known Kanji',
    description: 'Highest ratio of kanji you already recognize from Mode 1',
  },
  {
    key: 'mastered_first',
    label: 'Mastered Kanji First',
    shortLabel: 'Mastered',
    description: 'Words anchored by Mode 3 Kiwami-mastered kanji',
  },
  {
    key: 'aura_tier',
    label: 'Highest Aura & Evolution',
    shortLabel: 'Top Auras',
    description: 'Showcases your highest Living Kanji Aura tiers & Mode-2 exclusives',
  },
  {
    key: 'forged_first',
    label: 'Golden Forge Typed First',
    shortLabel: 'Forge Typed',
    description: 'Words and kanji you actively typed in the Mode 1 Golden Typing Bar',
  },
  {
    key: 'cross_character',
    label: 'Cross-Bishoujo Overlap',
    shortLabel: 'Cross-Bishoujo',
    description: 'Kanji shared across 2 or all 3 bishoujo (ideal for Black Hole Aura)',
  },
  {
    key: 'understanding_depth',
    label: 'Deepest Understanding',
    shortLabel: 'Understanding',
    description: 'Ranked by your internal algorithmic Mode 2 & 2.5 Understanding Level',
  },
  {
    key: 'pillar_order',
    label: 'Original Catalog Order',
    shortLabel: 'Default Order',
    description: 'Curated bishoujo pillar sequence',
  },
];

export interface KanjiUnderstandingSummary {
  level: number; // 1..10
  score: number; // 0..100
  label: string;
  distinctWordsAcquainted: number;
  distinctWordsMastered: number;
  accuracyPct: number;
  heroineBreadth: number;
  avgResponseMs: number | null;
}

const UNDERSTANDING_LABELS = [
  'Uncharted',
  'First Spark',
  'Recognized',
  'Emerging',
  'Familiar',
  'Grounded',
  'Fluent Context',
  'Deep Mastery',
  'Cross-World Sage',
  'Transcendent',
];

/**
 * Algorithmic Kanji Understanding Leveler (Levels 1..10, 0..100 score).
 * More distinct words mastered + stronger accuracy + faster reading + cross-heroine breadth
 * produces a deeper internal understanding level per kanji.
 */
export function computeKanjiUnderstanding(progress?: KanjiProgress): KanjiUnderstandingSummary {
  if (!progress) {
    return {
      level: 1,
      score: 0,
      label: UNDERSTANDING_LABELS[0],
      distinctWordsAcquainted: 0,
      distinctWordsMastered: 0,
      accuracyPct: 0,
      heroineBreadth: 0,
      avgResponseMs: null,
    };
  }

  const acqWords = progress.mode2AcquaintedWords?.length ?? 0;
  const masteredWords = progress.mode2MasteredWords?.length ?? 0;
  const heroines = progress.mode2HeroinesPracticed?.length ?? 0;
  const m25Clean = progress.mode25CleanSolves ?? 0;
  const typedWords = progress.typedWordIds?.length ?? 0;

  const totalAttempts = progress.mode2Attempts + (progress.mode25Attempts ?? 0);
  const totalCorrect = progress.mode2Correct + m25Clean;
  const accuracyPct =
    totalAttempts > 0
      ? Math.round((totalCorrect / totalAttempts) * 100)
      : progress.seenCount > 0
        ? Math.round((progress.correctCount / progress.seenCount) * 100)
        : 0;

  const avgResponseMs =
    (progress.mode2TimedSolves ?? 0) > 0 && (progress.mode2TotalResponseMs ?? 0) > 0
      ? Math.round((progress.mode2TotalResponseMs ?? 0) / (progress.mode2TimedSolves ?? 1))
      : null;

  // 40% distinct words acquainted & mastered
  const wordScore = Math.min(40, acqWords * 5 + masteredWords * 7);
  // 25% accuracy & Mode 1/2 foundation
  const accScore = Math.min(25, Math.round((accuracyPct / 100) * 20) + (progress.mastered ? 5 : 0));
  // 20% hintless fluency, speed & Mode 2.5 synthesis
  const speedBonus = avgResponseMs !== null && avgResponseMs <= 4500 ? 6 : avgResponseMs !== null && avgResponseMs <= 7000 ? 3 : 0;
  const fluencyScore = Math.min(
    20,
    (progress.mode2HintlessFirstSolves ?? 0) * 3 + m25Clean * 4 + speedBonus
  );
  // 15% cross-character breadth & Golden Forge active typing
  const breadthScore = Math.min(15, heroines * 4 + Math.min(3, typedWords) * 2);

  const rawScore = Math.min(100, Math.round(wordScore + accScore + fluencyScore + breadthScore));
  const level = Math.max(1, Math.min(10, Math.floor(rawScore / 10) + 1));

  return {
    level,
    score: rawScore,
    label: UNDERSTANDING_LABELS[level - 1] ?? 'Transcendent',
    distinctWordsAcquainted: acqWords,
    distinctWordsMastered: masteredWords,
    accuracyPct,
    heroineBreadth: heroines,
    avgResponseMs,
  };
}

export interface KanjiVisualStatus {
  char: string;
  tier: KanjiKnowledgeTier;
  isKnown: boolean;
  isAcquainted: boolean;
  isMastered: boolean;
  isForged: boolean;
  auraProfile: KanjiAuraProfile;
  aura2: Aura2KanjiEvaluation;
  understanding: KanjiUnderstandingSummary;
  statusLabel: string;
  accentHex: string;
}

/** Evaluates a single kanji's real Mode 1 + Mode 2 + Viterbi × Aura 2.0 visual highlight status. */
export function getKanjiVisualStatus(char: string, save: PlayerSaveData): KanjiVisualStatus {
  const p = save.progress[char];
  const auraProfile = evaluateKanjiAuras(p);
  const aura2 = evaluateLiveKanjiAura2(char, p);
  const domEssence = aura2.dominantAuraId ? CONDENSED_ESSENCES[aura2.dominantAuraId] : null;
  const peakTier = getMaxTier(aura2.tiers);
  const vState = COGNITIVE_STATES[aura2.viterbi.currentState];
  const understanding = computeKanjiUnderstanding(p);

  if (!p) {
    return {
      char,
      tier: 'unseen',
      isKnown: false,
      isAcquainted: false,
      isMastered: false,
      isForged: false,
      auraProfile,
      aura2,
      understanding,
      statusLabel: 'New',
      accentHex: '#94a3b8',
    };
  }

  const isMastered = Boolean(p.mastered);
  const isForged = (p.typedWordIds?.length ?? 0) > 0 || (p.typedReadings?.length ?? 0) > 0;
  const isAcquainted = isKanjiAcquainted(p) || p.correctCount >= 1 || p.mode2Correct >= 1;
  const isKnown = isMastered || isForged || isAcquainted || p.seenCount >= 2;

  if (isMastered) {
    return {
      char,
      tier: 'mastered',
      isKnown: true,
      isAcquainted: true,
      isMastered: true,
      isForged,
      auraProfile,
      aura2,
      understanding,
      statusLabel: domEssence ? `${domEssence.name} T${peakTier} · 「極」` : 'Mastered 「極」',
      accentHex: domEssence?.primaryHex ?? '#f5d076',
    };
  }

  if (aura2.activeAuraCount > 0 && domEssence) {
    return {
      char,
      tier: 'evolved',
      isKnown: true,
      isAcquainted: true,
      isMastered: false,
      isForged,
      auraProfile,
      aura2,
      understanding,
      statusLabel: `${domEssence.name} T${peakTier} · ${vState.code}`,
      accentHex: domEssence.primaryHex,
    };
  }

  if (isForged) {
    return {
      char,
      tier: 'forged',
      isKnown: true,
      isAcquainted: true,
      isMastered: false,
      isForged: true,
      auraProfile,
      aura2,
      understanding,
      statusLabel: `Forged · ${vState.code}`,
      accentHex: '#f5d076',
    };
  }

  if (isKnown) {
    return {
      char,
      tier: 'acquainted',
      isKnown: true,
      isAcquainted: true,
      isMastered: false,
      isForged: false,
      auraProfile,
      aura2,
      understanding,
      statusLabel: `Known · ${vState.code}`,
      accentHex: '#68e6b0',
    };
  }

  return {
    char,
    tier: 'unseen',
    isKnown: false,
    isAcquainted: false,
    isMastered: false,
    isForged: false,
    auraProfile,
    aura2,
    understanding,
    statusLabel: 'Seen',
    accentHex: '#94a3b8',
  };
}

/** Checks if the user has explicitly typed this exact word in the Mode 1 Golden Typing Bar. */
export function hasTypedWordInMode1Forge(word: string, targetChar: string, save: PlayerSaveData): boolean {
  const lowerWord = word.trim();
  const discovered = save.discoveredWordIds ?? [];
  if (discovered.some((id) => id === lowerWord || id.includes(lowerWord))) return true;
  const p = save.progress[targetChar];
  if (p?.typedWordIds?.some((id) => id === lowerWord || id.includes(lowerWord))) return true;
  return false;
}

export function makeMode2WordKey(characterId: StarterCharacterId, word: string): string {
  return `${characterId}:${word}`;
}

export function resolveCardCharacterId(card: BetaMode2Card): StarterCharacterId {
  const lower = card.speakerName.toLowerCase();
  if (lower.includes('kuroha')) return 'kuroha';
  if (lower.includes('hina')) return 'hina';
  return 'shiori';
}

export interface Mode2KnowledgeNote {
  kind: 'known_forged' | 'known_new_word' | 'mastered_new_context' | 'brand_new';
  headline: string;
  detail: string;
  accentHex: string;
  grantsFreeHint: boolean;
  /** True ONLY for brand-new unpracticed words; seen/forged words only show this note when hint is triggered */
  showAutomatically: boolean;
  /** True once the learner has cleanly solved this word repeatedly so onboarding notes retire gracefully */
  retired: boolean;
}

/**
 * Generates the vague, non-spoiling Mode 1 -> Mode 2 assimilation note.
 * Never reveals the answer kanji or the full compound word.
 * Auto-displays ONLY on brand-new words; on seen words, only shows when Hint is triggered,
 * and retires completely once the learner has proven mastery on this word.
 */
export function buildMode2KnowledgeNote(
  card: BetaMode2Card,
  save: PlayerSaveData
): Mode2KnowledgeNote {
  const status = getKanjiVisualStatus(card.targetChar, save);
  const typedInForge = hasTypedWordInMode1Forge(card.featuredWord, card.targetChar, save);
  const charId = resolveCardCharacterId(card);
  const wordKey = makeMode2WordKey(charId, card.featuredWord);
  const mem = save.mode2WordMemory?.[wordKey];
  const alreadyLearnedWord = (mem?.cleanSolves ?? 0) >= 1;
  const retired = (mem?.cleanSolves ?? 0) >= 2;
  const isBrandNewInMode2 = !mem && !typedInForge && !alreadyLearnedWord;

  if (status.isKnown && typedInForge) {
    return {
      kind: 'known_forged',
      headline: 'Mode 1 → 2 Bridge · Previously Forged',
      detail: 'You have typed this expression before in the Mode 1 Golden Bar — trust your recall.',
      accentHex: '#f5d076',
      grantsFreeHint: false,
      showAutomatically: false,
      retired,
    };
  }

  if (status.isMastered && !alreadyLearnedWord) {
    return {
      kind: 'mastered_new_context',
      headline: 'Mode 1 → 2 Bridge · Fresh Context',
      detail: 'You already know the missing character from earlier study, though this word is new here — free clue ready.',
      accentHex: '#68e6b0',
      grantsFreeHint: true,
      showAutomatically: isBrandNewInMode2,
      retired: false,
    };
  }

  if (status.isKnown && !alreadyLearnedWord) {
    return {
      kind: 'known_new_word',
      headline: 'Mode 1 → 2 Bridge · New Compound',
      detail: 'You have met the missing character in Mode 1 before, though this full word is brand new — free clue available.',
      accentHex: '#7dd3fc',
      grantsFreeHint: true,
      showAutomatically: isBrandNewInMode2,
      retired: false,
    };
  }

  if (status.isKnown && alreadyLearnedWord) {
    return {
      kind: 'known_forged',
      headline: `Familiar Context · Lv.${status.understanding.level} Understanding`,
      detail: 'You have encountered this compound in Mode 2 before — let the surrounding phrasing guide you.',
      accentHex: status.accentHex,
      grantsFreeHint: false,
      showAutomatically: false,
      retired,
    };
  }

  return {
    kind: 'brand_new',
    headline: 'Brand-New Word · First Encounter',
    detail: 'First time seeing this expression in context — a free whole-word clue is ready with zero point deduction.',
    accentHex: '#c4b5fd',
    grantsFreeHint: true,
    showAutomatically: isBrandNewInMode2,
    retired,
  };
}

export interface WordHintEligibility {
  canUseHint: boolean;
  isFree: boolean;
  state: Mode2HintLockState;
  label: string;
  helperText: string;
}

/**
 * Adaptive Word-Level Free-Hint State Machine:
 * - Brand-new word / Known kanji + untyped word -> Free hint (0 point deduction).
 * - If solved cleanly WITHOUT using hint -> hint locks (disabled) next time this exact word appears.
 * - If user fails this exact word once while hint is disabled -> hint re-enables automatically.
 */
export function resolveWordHintEligibility(
  card: BetaMode2Card,
  save: PlayerSaveData
): WordHintEligibility {
  const charId = resolveCardCharacterId(card);
  const wordKey = makeMode2WordKey(charId, card.featuredWord);
  const mem = save.mode2WordMemory?.[wordKey];
  const note = buildMode2KnowledgeNote(card, save);

  if (!mem) {
    return {
      canUseHint: true,
      isFree: true,
      state: 'unlocked_free',
      label: 'Free Word Hint',
      helperText: note.grantsFreeHint
        ? '0 pt deduction · brand-new word clue'
        : '0 pt deduction · whole-word clue',
    };
  }

  if (mem.hintState === 'graduated_locked') {
    return {
      canUseHint: false,
      isFree: false,
      state: 'graduated_locked',
      label: 'Hint Graduated',
      helperText: 'You nailed this word hint-free before! Re-enables automatically if you ever miss it.',
    };
  }

  if (mem.hintState === 'reenabled_after_miss') {
    return {
      canUseHint: true,
      isFree: true,
      state: 'reenabled_after_miss',
      label: 'Hint Restored (Free)',
      helperText: 'Re-enabled after a miss — 0 pt deduction',
    };
  }

  return {
    canUseHint: true,
    isFree: true,
    state: 'unlocked_free',
    label: 'Free Word Hint',
    helperText: '0 pt deduction · whole-word clue',
  };
}

/**
 * Whole-word descriptive clue (describes the WHOLE WORD conceptually, never just the kanji)
 * wrapped in each heroine's peculiar personal slang & speech register!
 */
const CURATED_WHOLE_WORD_CLUES: Record<string, string> = {
  神社: 'a peaceful sacred place with vermilion torii gates where you toss a coin and make a wish',
  花火: 'colorful bursts of fire blooming across the summer night sky over the river',
  食べる: 'what you do when a steaming bowl of hot ramen is sitting right in front of you',
  写真: 'a captured snapshot you take on your phone to remember a moment or show off a dessert',
  電池: 'the power source inside your phone that makes you panic when it drops to single digits',
  確率: 'the mathematical odds or drop-rate percentage of something actually happening',
  古本: 'a secondhand volume you hunt down in dusty bargain aisles for a fraction of retail price',
  保存: 'what you desperately need to do to your game file right before walking into a boss room',
  絶版: 'a rare old title that publishers stopped printing years ago so collectors hunt it down',
  紅茶: 'aromatic steeped tea leaves poured piping hot into a porcelain cup at teatime',
  手紙: 'a handwritten message sealed in an envelope and sent to someone you care about',
  紅葉: 'crimson and amber autumn leaves glowing along park bridges in late fall',
  日傘: 'something graceful you hold open over your head to shield yourself from bright sunlight',
  傘: 'something you hold open over your head to cover yourself from the rain',
  黒猫: 'a sleek midnight-furred feline with glowing eyes strolling quietly down a back alley',
  改札: 'the station gate where you tap your IC card to walk onto the train platform',
  乾杯: 'raising your glasses together and clinking them to celebrate a good time with friends',
  苺: 'a sweet bright-red berry piled onto Harajuku crepes and seasonal parfaits',
  観覧車: 'a giant slowly rotating wheel with glass gondolas high above the sunset bay',
  水族館: 'an indoor ocean hall where glowing jellyfish and sea creatures drift behind blue glass',
  夜景: 'sparkling city lights and winter illuminations glittering across the night skyline',
  証明: 'a step-by-step logical demonstration proving a theorem is undeniably true',
  深夜: 'the dead-quiet hours past 2 AM when almost everyone else is fast asleep',
  外出: 'stepping out the front door into the bright outside world instead of staying indoors',
  画面: 'the glowing glass display on your PC monitor or phone that you stare at for hours',
  値札: 'the little sticker or tag telling you how many yen an item costs at the shop',
  物理: 'the branch of science explaining motion, gravity, energy, and how the universe moves',
  会計: 'settling up and paying for your basket of snacks at the store checkout',
  自販機: 'a glowing roadside box where you drop coins in and a chilled drink clunks out',
  深呼吸: 'slowly inhaling and exhaling deeply to calm your nerves when your heart races',
  配線: 'a tangled web of power cords and cables snaking behind a desk or console setup',
  全巻: 'every single volume of a manga series collected together from volume one to the finale',
  角度: 'the geometric tilt or corner measurement between two lines or stars in the sky',
  三分: 'the exact tiny stretch of time you wait while boiling water softens cup noodles',
  褒め言葉: 'kind, flattering words someone gives you that suddenly make your cheeks burn red',
  雨音: 'the steady, cozy tapping sound of raindrops falling outside your window',
  攻略本: 'a thick reference book packed with secret maps, boss tips, and hidden routes for a game',
  計算通り: 'when every move unfolds with 100% precision just like you predicted in your head',
  換気: 'cracking a window open so stale indoor air clears out and fresh night breeze flows in',
  自撮り: 'holding up your phone camera at arm’s length to snap a cute photo of yourself or with friends',
  買い物: 'browsing mall boutiques and heading home with bags full of outfits and treats you bought',
  映画館: 'a big dark theater with glowing lobby posters and caramel popcorn where you watch movies on a huge screen',
  誕生日: 'the special day once a year when friends light candles on a cake to celebrate the day you were born',
  桜並木: 'a picturesque spring street or riverside walkway lined on both sides with blooming pink cherry blossom trees',
};

function buildWholeWordConceptDescription(card: BetaMode2Card): string {
  if (CURATED_WHOLE_WORD_CLUES[card.featuredWord]) {
    return CURATED_WHOLE_WORD_CLUES[card.featuredWord];
  }
  const meaning = card.featuredWordMeaning.trim();
  const reading = card.featuredWordReading.trim();
  const lower = meaning.toLowerCase();
  // Frame conceptually around the whole word (not just the isolated kanji)
  if (lower.startsWith('to ')) {
    return `an everyday action meaning "${meaning}" — you'd say it as "${reading}" in conversation`;
  }
  if (card.featuredWord.length >= 2) {
    return `a full ${card.featuredWord.length}-character expression read "${reading}" referring to "${meaning}" as a complete idea`;
  }
  return `a single-word concept read "${reading}" referring to "${meaning}" in this scene`;
}

export interface PersonalityHintPayload {
  characterId: StarterCharacterId;
  jpIntro: string;
  clueEn: string;
  slangTag: string;
}

function stableHashIndex(seed: string, length: number): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % Math.max(1, length);
}

function buildDynamicFallbackHint(
  card: BetaMode2Card,
  characterId: StarterCharacterId
): PersonalityHintPayload {
  const meaning = card.featuredWordMeaning.trim();
  const reading = card.featuredWordReading.trim();
  const scene = card.sceneLabel.trim();
  const seed = `${card.id}:${card.featuredWord}:${card.targetChar}`;

  if (characterId === 'kuroha') {
    const jpPool = [
      'ふふ、こちらの情景にぴったりな言葉ですわよ♪',
      'まあ、目の前の光景をそっとご覧になってみてくださいまし。',
      'よろしくてよ、その響きと品のある意味から辿ってみましょうか♪',
      '焦らずに…この場面の主役となる言葉を思い浮かべてみてですわ。',
    ];
    const enPool = [
      `Picture "${scene}"—the graceful word read "${reading}" refers to "${meaning}", quite unmistakable, desu wa.`,
      `Let the atmosphere of "${scene}" guide you: we are looking for the expression read "${reading}" meaning "${meaning}", desu wa♪`,
      `Notice the centerpiece of "${scene}"—say "${reading}" softly and think of "${meaning}", desu wa.`,
    ];
    return {
      characterId,
      jpIntro: jpPool[stableHashIndex(seed, jpPool.length)],
      clueEn: enPool[stableHashIndex(seed + ':en', enPool.length)],
      slangTag: `Kuroha · ${scene}`,
    };
  }

  if (characterId === 'hina') {
    const jpPool = [
      'おっ、このシーンめっちゃ分かりやすいやつじゃん！聞いて聞いて〜♪',
      'ヒントいくよ〜☆ 目の前のモノをそのままイメージしてみて！',
      'やばっ、これ言ったら一発でピンとくるやつだよ〜♪',
      'リラックスして☆ このシチュエーションの主役ワードだよ〜！',
    ];
    const enPool = [
      `Vibe with "${scene}" for a sec—the word read "${reading}" means "${meaning}"! Totally clicks right away, jan?`,
      `Look straight at "${scene}"! You say it "${reading}" when talking about "${meaning}"—easy grab☆`,
      `Think of what pops out in "${scene}": read "${reading}", meaning "${meaning}"—you’ve totally got this♪`,
    ];
    return {
      characterId,
      jpIntro: jpPool[stableHashIndex(seed, jpPool.length)],
      clueEn: enPool[stableHashIndex(seed + ':en', enPool.length)],
      slangTag: `Hina · ${scene}`,
    };
  }

  const jpPool = [
    'え、えっと…この場面の文脈から絞ると、論理的にその言葉になるんだよ…',
    '落ち着いて情景を観察すれば一択だよ…えっと、読みから辿ってみて。',
    'べ、別に特別じゃないけど…その場面のキーワードを整理しておくね。',
    'メモによると…このシチュエーションに一致する語はこれのはずだよ。',
  ];
  const enPool = [
    `Cross-referencing "${scene}"—the term read "${reading}" points directly to "${meaning}". Clean match, logically.`,
    `U-um, look at the key detail inside "${scene}": read "${reading}", referring to "${meaning}"... should click right away.`,
    `Parsing "${scene}" step by step—you want the expression read "${reading}" meaning "${meaning}". Probably obvious once you hear it.`,
  ];
  return {
    characterId,
    jpIntro: jpPool[stableHashIndex(seed, jpPool.length)],
    clueEn: enPool[stableHashIndex(seed + ':en', enPool.length)],
    slangTag: `Shiori · ${scene}`,
  };
}

export function buildPersonalityWholeWordHint(
  card: BetaMode2Card,
  characterId: StarterCharacterId
): PersonalityHintPayload {
  const bespoke = getBishoujoSceneHint(card.id);
  if (bespoke) {
    return {
      characterId,
      jpIntro: bespoke.jpIntro,
      clueEn: bespoke.clueEn,
      slangTag: bespoke.sceneTag,
    };
  }
  return buildDynamicFallbackHint(card, characterId);
}

/**
 * Mode 2.5 Hint #1: Combines personalized player-history telemetry WITH a bespoke
 * scene/object memory cue spoken in the heroine's voice right after her entrance!
 */
export function buildMode25HistoryHint1(
  memory: Mode2WordMemory,
  progress: KanjiProgress | undefined,
  characterId: StarterCharacterId,
  targetCard?: BetaMode2Card
): { jpLine: string; enLine: string; statPill: string } {
  const attempts = memory.attempts;
  const wrongs = memory.wrongCount + (progress?.wrongCount ?? 0);
  const fastest = memory.fastestMs;
  const accuracy = attempts > 0 ? Math.round((memory.correctCount / attempts) * 100) : 100;

  let telemetryEn: string;
  let statPill: string;

  if (fastest !== null && fastest <= 3200 && memory.cleanSolves >= 2) {
    const sec = (fastest / 1000).toFixed(1);
    telemetryEn = `(You nailed it in ${sec}s before with ${accuracy}% accuracy!)`;
    statPill = `Fast Record · ${sec}s · ${accuracy}% acc`;
  } else if (wrongs >= 2) {
    telemetryEn = `(Comeback word—${wrongs} past misses, and you beat it!)`;
    statPill = `Comeback Word · ${attempts}× seen · ${wrongs} past misses`;
  } else if (attempts >= 4 && accuracy >= 85) {
    telemetryEn = `(${attempts}× practiced at ${accuracy}%—one of your strongest!)`;
    statPill = `High Mastery · ${attempts}× practiced · ${accuracy}% acc`;
  } else if (attempts <= 2) {
    telemetryEn = `(Rare one—only ${attempts}× seen so far, trust the scene vibe!)`;
    statPill = `Lightly Practiced · ${attempts}× seen`;
  } else {
    telemetryEn = `(${attempts}× practiced, ${accuracy}% accuracy—steady memory!)`;
    statPill = `Steady · ${attempts}× seen · ${accuracy}% acc`;
  }

  const cardId = targetCard?.id;
  const bespoke = cardId ? getBishoujoSceneHint(cardId) : null;

  if (bespoke) {
    return {
      jpLine: bespoke.mode25SceneCueJp,
      enLine: `${bespoke.mode25SceneCueEn} ${telemetryEn}`,
      statPill: `${bespoke.sceneTag} · ${statPill}`,
    };
  }

  const sceneLabel = targetCard?.sceneLabel ?? 'our earlier scene';
  if (characterId === 'kuroha') {
    return {
      jpLine: `ふふ、${sceneLabel}でのひとときを覚えていらして？✨`,
      enLine: `Picture our moment in "${sceneLabel}"—the matching sentence will shimmer right back to you, desu wa. ${telemetryEn}`,
      statPill,
    };
  }
  if (characterId === 'hina') {
    return {
      jpLine: `じゃーん☆ 「${sceneLabel}」のときの思い出だよ〜！✨`,
      enLine: `Flashback to "${sceneLabel}"! Picture the vibe from that hangout and you’ll spot it fast☆ ${telemetryEn}`,
      statPill,
    };
  }
  return {
    jpLine: `えっと、ログ照合完了…「${sceneLabel}」の記憶と一致するはずだよ…✨`,
    enLine: `Cross-checking my memory log... this kanji belongs to "${sceneLabel}". ${telemetryEn}`,
    statPill,
  };
}

// Precompute how many heroines share each kanji (1, 2, or 3) for Cross-Character Overlap sorting
const HEROINE_KANJI_COUNTS: Map<string, number> = (() => {
  const byChar = new Map<string, Set<StarterCharacterId>>();
  for (const w of ALL_STARTER_WORDS) {
    for (const ch of w.kanjiChars) {
      let set = byChar.get(ch);
      if (!set) {
        set = new Set();
        byChar.set(ch, set);
      }
      set.add(w.characterId);
    }
  }
  const counts = new Map<string, number>();
  for (const [ch, set] of byChar.entries()) counts.set(ch, set.size);
  return counts;
})();

export function getCrossCharacterCount(char: string): number {
  return HEROINE_KANJI_COUNTS.get(char) ?? 1;
}

export interface WordMatchupMetrics {
  knownCount: number;
  masteredCount: number;
  forgedCount: number;
  maxAuraTier: number;
  maxUnderstandingScore: number;
  maxCrossCharacter: number;
  wordAlreadyMastered: boolean;
  smartPriorityScore: number;
}

export function computeWordMatchupMetrics(
  entry: CharacterWordEntry,
  save: PlayerSaveData
): WordMatchupMetrics {
  let knownCount = 0;
  let masteredCount = 0;
  let forgedCount = 0;
  let maxAuraTier = 0;
  let maxUnderstandingScore = 0;
  let maxCrossCharacter = 1;

  for (const ch of entry.kanjiChars) {
    const st = getKanjiVisualStatus(ch, save);
    if (st.isKnown) knownCount += 1;
    if (st.isMastered) masteredCount += 1;
    if (st.isForged) forgedCount += 1;
    if (st.auraProfile.highestTier > maxAuraTier) maxAuraTier = st.auraProfile.highestTier;
    if (st.understanding.score > maxUnderstandingScore) {
      maxUnderstandingScore = st.understanding.score;
    }
    const cross = getCrossCharacterCount(ch);
    if (cross > maxCrossCharacter) maxCrossCharacter = cross;
  }

  const wordKey = makeMode2WordKey(entry.characterId, entry.word);
  const mem = save.mode2WordMemory?.[wordKey];
  const wordAlreadyMastered = (mem?.cleanSolves ?? 0) >= 2;
  const wordForged = entry.kanjiChars.some((ch) => hasTypedWordInMode1Forge(entry.word, ch, save));

  // Smart priority: Failing / lapsed kanji surface first for redemption,
  // followed by known-kanji words NOT yet mastered in Mode 2!
  const knownRatio = entry.kanjiChars.length > 0 ? knownCount / entry.kanjiChars.length : 0;
  let failingBoost = 0;
  for (const ch of entry.kanjiChars) {
    const psycho = evaluateKanjiPsychometrics(save.progress[ch]);
    if (psycho.status === 'failing') failingBoost = Math.max(failingBoost, 50);
    else if (psycho.status === 'shaky' && psycho.lossCount > 0) failingBoost = Math.max(failingBoost, 25);
  }
  let smartPriorityScore = failingBoost;
  if (knownCount > 0 && !wordAlreadyMastered) {
    smartPriorityScore += 100 + Math.round(knownRatio * 40);
    if (wordForged) smartPriorityScore += 25;
    if (masteredCount > 0) smartPriorityScore += 12;
  } else if (knownCount > 0 && wordAlreadyMastered) {
    smartPriorityScore += 55 + Math.round(knownRatio * 20);
  } else {
    smartPriorityScore += entry.tier === 'U' ? 20 : entry.tier === 'C' ? 10 : 0;
  }

  return {
    knownCount,
    masteredCount,
    forgedCount: forgedCount + (wordForged ? 1 : 0),
    maxAuraTier,
    maxUnderstandingScore,
    maxCrossCharacter,
    wordAlreadyMastered,
    smartPriorityScore,
  };
}

/** Sorts a heroine's words according to any of the 8 Sort By modes. */
export function sortHeroineWords(
  words: CharacterWordEntry[],
  sortBy: HeroineWordSortKey,
  save: PlayerSaveData
): CharacterWordEntry[] {
  if (sortBy === 'pillar_order') return words;
  const decorated = words.map((entry, idx) => ({
    entry,
    idx,
    m: computeWordMatchupMetrics(entry, save),
  }));

  decorated.sort((a, b) => {
    switch (sortBy) {
      case 'smart_priority':
        if (b.m.smartPriorityScore !== a.m.smartPriorityScore) {
          return b.m.smartPriorityScore - a.m.smartPriorityScore;
        }
        return a.idx - b.idx;
      case 'acquainted_first':
        if (b.m.knownCount !== a.m.knownCount) return b.m.knownCount - a.m.knownCount;
        return a.idx - b.idx;
      case 'mastered_first':
        if (b.m.masteredCount !== a.m.masteredCount) return b.m.masteredCount - a.m.masteredCount;
        if (b.m.knownCount !== a.m.knownCount) return b.m.knownCount - a.m.knownCount;
        return a.idx - b.idx;
      case 'aura_tier':
        if (b.m.maxAuraTier !== a.m.maxAuraTier) return b.m.maxAuraTier - a.m.maxAuraTier;
        if (b.m.knownCount !== a.m.knownCount) return b.m.knownCount - a.m.knownCount;
        return a.idx - b.idx;
      case 'forged_first':
        if (b.m.forgedCount !== a.m.forgedCount) return b.m.forgedCount - a.m.forgedCount;
        if (b.m.knownCount !== a.m.knownCount) return b.m.knownCount - a.m.knownCount;
        return a.idx - b.idx;
      case 'cross_character':
        if (b.m.maxCrossCharacter !== a.m.maxCrossCharacter) {
          return b.m.maxCrossCharacter - a.m.maxCrossCharacter;
        }
        if (b.m.knownCount !== a.m.knownCount) return b.m.knownCount - a.m.knownCount;
        return a.idx - b.idx;
      case 'understanding_depth':
        if (b.m.maxUnderstandingScore !== a.m.maxUnderstandingScore) {
          return b.m.maxUnderstandingScore - a.m.maxUnderstandingScore;
        }
        return a.idx - b.idx;
      default:
        return a.idx - b.idx;
    }
  });

  return decorated.map((d) => d.entry);
}

/**
 * Prioritizes curated Mode 2 cards so sentences whose target kanji the user ALREADY knows
 * from Mode 1 appear FIRST!
 */
export function getSmartOrderedCuratedCards(save: PlayerSaveData): BetaMode2Card[] {
  const decorated = BETA_MODE2_CARDS.map((card, idx) => {
    const status = getKanjiVisualStatus(card.targetChar, save);
    const charId = resolveCardCharacterId(card);
    const mem = save.mode2WordMemory?.[makeMode2WordKey(charId, card.featuredWord)];
    const typed = hasTypedWordInMode1Forge(card.featuredWord, card.targetChar, save);

    let priority = 0;
    const psycho = evaluateKanjiPsychometrics(save.progress[card.targetChar]);
    if (psycho.status === 'failing') {
      priority = 165;
    } else if (psycho.status === 'shaky' && psycho.lossCount > 0) {
      priority = 148;
    } else if (status.isKnown && !(mem && mem.cleanSolves >= 2)) {
      priority = typed ? 140 : 120;
      if (status.isMastered) priority += 10;
    } else if (status.isKnown) {
      priority = 70;
    } else {
      priority = 10;
    }
    return { card, idx, priority };
  });

  decorated.sort((a, b) => (b.priority !== a.priority ? b.priority - a.priority : a.idx - b.idx));
  return decorated.map((d) => d.card);
}

/**
 * Returns Mode 2 words/sentences earned with good accuracy & understanding for the merged Mode 2.5 Reverse Match!
 */
export function getEligibleMode25Memories(save: PlayerSaveData): Mode2WordMemory[] {
  const map = save.mode2WordMemory ?? {};
  return Object.values(map)
    .filter((m) => m.earnedForMode25 && m.correctCount >= 1)
    .sort((a, b) => {
      const accA = a.attempts > 0 ? a.correctCount / a.attempts : 0;
      const accB = b.attempts > 0 ? b.correctCount / b.attempts : 0;
      // Prioritize well-understood earned sentences with slight variety by recency
      const scoreA = a.cleanSolves * 10 + accA * 20;
      const scoreB = b.cleanSolves * 10 + accB * 20;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.lastPlayedAt - a.lastPlayedAt;
    });
}

/**
 * Builds a stable, non-repeating Mode 2.5 session queue covering every earned memory once per cycle.
 * Orders least-recently-played memories first so the user rotates cleanly through all learned kanji,
 * and guarantees (when ≥2 earned memories exist) that the first card never repeats the just-finished
 * word or target kanji.
 */
export function buildMode25SessionQueue(
  earned: Mode2WordMemory[],
  lastWordKey?: string | null,
  lastTargetChar?: string | null
): Mode2WordMemory[] {
  if (earned.length <= 1) return [...earned];

  // Rotate least-recently-played first so Mode 2.5 never gets stuck repeating the latest solved word
  const ordered = [...earned].sort((a, b) => {
    if (a.lastPlayedAt !== b.lastPlayedAt) return a.lastPlayedAt - b.lastPlayedAt;
    if (a.cleanSolves !== b.cleanSolves) return a.cleanSolves - b.cleanSolves;
    return a.wordKey.localeCompare(b.wordKey);
  });

  if (lastWordKey && ordered[0].wordKey === lastWordKey) {
    const swapIdx =
      ordered.findIndex(
        (m) => m.wordKey !== lastWordKey && (!lastTargetChar || m.targetChar !== lastTargetChar)
      ) >= 0
        ? ordered.findIndex(
            (m) =>
              m.wordKey !== lastWordKey && (!lastTargetChar || m.targetChar !== lastTargetChar)
          )
        : ordered.findIndex((m) => m.wordKey !== lastWordKey);

    if (swapIdx > 0) {
      const [picked] = ordered.splice(swapIdx, 1);
      ordered.unshift(picked);
    }
  } else if (lastTargetChar && ordered[0].targetChar === lastTargetChar) {
    const swapIdx = ordered.findIndex((m) => m.targetChar !== lastTargetChar);
    if (swapIdx > 0) {
      const [picked] = ordered.splice(swapIdx, 1);
      ordered.unshift(picked);
    }
  }

  return ordered;
}

export interface Mode25SentenceOption {
  id: string;
  wordKey: string;
  word: string;
  reading: string;
  meaning: string;
  targetChar: string;
  characterId: StarterCharacterId;
  characterName: string;
  characterJp: string;
  characterAccent: string;
  card: BetaMode2Card;
  isTarget: boolean;
}

export interface Mode25RoundPayload {
  targetMemory: Mode2WordMemory;
  targetCard: BetaMode2Card;
  options: Mode25SentenceOption[];
}

function resolveCardForMemory(
  memory: Mode2WordMemory,
  r2LiveKeys?: ReadonlySet<string>
): BetaMode2Card {
  if (memory.sourceCardId?.startsWith('lookup-v1:')) {
    const k = KANJI_BY_CHAR[memory.targetChar];
    const original = k && reversePromotionCard(k, memory, STARTER_CHARACTER_WORLDS[memory.characterId]);
    if (original) return original;
  }
  // Check curated cards first (ensuring the blanked targetChar matches memory.targetChar!)
  const curated = BETA_MODE2_CARDS.find(
    (c) =>
      c.targetChar === memory.targetChar &&
      (c.id === memory.sourceCardId ||
        (resolveCardCharacterId(c) === memory.characterId && c.featuredWord === memory.word))
  );
  if (curated) return curated;

  // Otherwise build from character word bank in O(1) (forcing targetChar so Mode 2.5 matches!)
  const entry = getWordEntryByKey(memory.characterId, memory.word);
  if (entry) {
    return buildCharacterWordMode2Card(
      { ...entry, forcedTargetChar: memory.targetChar },
      1,
      r2LiveKeys
    );
  }

  // Fallback synthesis for Full Jōyō Mode 2 memories (covers all 2,227 kanji seamlessly!)
  const wordKanji = extractKanjiChars(memory.word);
  const synthetic: CharacterWordEntry = {
    id: `m25-${memory.wordKey}`,
    characterId: memory.characterId,
    word: memory.word,
    reading: memory.reading,
    romaji: kanaToRomaji(memory.reading),
    meaning: memory.meaning,
    pillar: memory.pillar || 'daily',
    tier: 'C',
    kanjiChars: wordKanji.length > 0 ? wordKanji : [memory.targetChar],
    baseKanjiCount: 1,
    expansionKanjiCount: 0,
    forcedTargetChar: memory.targetChar,
  };
  return buildCharacterWordMode2Card(synthetic, 1, r2LiveKeys);
}

/**
 * Builds a Mode 2.5 Reverse Match round:
 * Shows the standalone target kanji + 4 distinct sentence choices (1 earned correct sentence + 3 distractors).
 */
export function buildMode25Round(
  targetMemory: Mode2WordMemory,
  allEarned: Mode2WordMemory[],
  seed: number,
  r2LiveKeys?: ReadonlySet<string>,
  optionCount: number = 4,
  rng?: () => number
): Mode25RoundPayload {
  const desiredOptions = Math.max(4, Math.min(6, Math.round(optionCount || 4)));
  const targetCard = resolveCardForMemory(targetMemory, r2LiveKeys);
  const targetWorld = STARTER_CHARACTER_WORLDS[targetMemory.characterId];

  const options: Mode25SentenceOption[] = [
    {
      id: `opt-${targetMemory.wordKey}`,
      wordKey: targetMemory.wordKey,
      word: targetMemory.word,
      reading: targetMemory.reading,
      meaning: targetMemory.meaning,
      targetChar: targetMemory.targetChar,
      characterId: targetMemory.characterId,
      characterName: targetWorld.name,
      characterJp: targetWorld.jpName,
      characterAccent: targetWorld.accentHex,
      card: targetCard,
      isTarget: true,
    },
  ];

  const usedWords = new Set<string>([targetMemory.word]);
  const usedTargetChars = new Set<string>([targetMemory.targetChar]);

  // 1. Prefer other earned Mode 2.5 memories with different kanji as distractors
  const earnedPool = rng ? fisherYatesShuffle(allEarned, rng) : allEarned;
  for (const cand of earnedPool) {
    if (options.length >= desiredOptions) break;
    if (usedWords.has(cand.word) || usedTargetChars.has(cand.targetChar)) continue;
    usedWords.add(cand.word);
    usedTargetChars.add(cand.targetChar);
    const cCard = resolveCardForMemory(cand, r2LiveKeys);
    const wProfile = STARTER_CHARACTER_WORLDS[cand.characterId];
    options.push({
      id: `opt-${cand.wordKey}`,
      wordKey: cand.wordKey,
      word: cand.word,
      reading: cand.reading,
      meaning: cand.meaning,
      targetChar: cand.targetChar,
      characterId: cand.characterId,
      characterName: wProfile.name,
      characterJp: wProfile.jpName,
      characterAccent: wProfile.accentHex,
      card: cCard,
      isTarget: false,
    });
  }

  // 2. Fill any remaining distractor slots from curated Mode 2 cards with distinct target kanji
  let cursor = Math.abs(seed * 7 + targetMemory.targetChar.charCodeAt(0)) % BETA_MODE2_CARDS.length;
  let guard = 0;
  while (options.length < desiredOptions && guard < BETA_MODE2_CARDS.length * 2) {
    guard += 1;
    const c = BETA_MODE2_CARDS[cursor % BETA_MODE2_CARDS.length];
    cursor += 3;
    if (usedWords.has(c.featuredWord) || usedTargetChars.has(c.targetChar)) continue;
    usedWords.add(c.featuredWord);
    usedTargetChars.add(c.targetChar);
    const cid = resolveCardCharacterId(c);
    const wProfile = STARTER_CHARACTER_WORLDS[cid];
    options.push({
      id: `opt-curated-${c.id}`,
      wordKey: makeMode2WordKey(cid, c.featuredWord),
      word: c.featuredWord,
      reading: c.featuredWordReading,
      meaning: c.featuredWordMeaning,
      targetChar: c.targetChar,
      characterId: cid,
      characterName: wProfile.name,
      characterJp: wProfile.jpName,
      characterAccent: wProfile.accentHex,
      card: c,
      isTarget: false,
    });
  }

  // Shuffle (true Fisher-Yates when rng provided; deterministic otherwise)
  if (rng) {
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
  } else {
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.abs(seed * 19 + i * 13 + targetMemory.targetChar.charCodeAt(0)) % (i + 1);
      [options[i], options[j]] = [options[j], options[i]];
    }
  }

  return {
    targetMemory,
    targetCard,
    options,
  };
}

/**
 * Builds a contained Mode 2.5 session queue of length `roundCount` filtered by Bishoujo,
 * prioritizing failing/shaky kanji and least-recently-played sentences without immediate repeats.
 */
export function buildMode25ContainedQueue(
  save: PlayerSaveData,
  roundCount: number,
  bishoujoFilter: Mode2HeroineFilter = 'all',
  rng: () => number = Math.random
): Mode2WordMemory[] {
  const earned = getEligibleMode25Memories(save).filter((m) =>
    bishoujoFilter === 'all' || bishoujoFilter === 'full_joyo'
      ? true
      : m.characterId === bishoujoFilter
  );
  if (earned.length === 0) return [];

  const desired = Math.max(1, Math.round(roundCount));
  // Prioritize failing/shaky kanji first, then least-recently played
  const ordered = [...earned].sort((a, b) => {
    const pA = evaluateKanjiPsychometrics(save.progress[a.targetChar]);
    const pB = evaluateKanjiPsychometrics(save.progress[b.targetChar]);
    const urgA = pA.status === 'failing' ? 2 : pA.status === 'shaky' ? 1 : 0;
    const urgB = pB.status === 'failing' ? 2 : pB.status === 'shaky' ? 1 : 0;
    if (urgB !== urgA) return urgB - urgA;
    return a.lastPlayedAt - b.lastPlayedAt;
  });

  if (desired <= ordered.length) {
    const windowSize = Math.min(ordered.length, Math.max(desired + 3, Math.round(desired * 1.5)));
    return fisherYatesShuffle(ordered.slice(0, windowSize), rng).slice(0, desired);
  }

  // If desired > earned.length, cycle cleanly without back-to-back repeats
  const out: Mode2WordMemory[] = [];
  let lastKey: string | null = null;
  while (out.length < desired) {
    const cycle = fisherYatesShuffle(ordered, rng);
    if (lastKey && cycle.length > 1 && cycle[0].wordKey === lastKey) {
      [cycle[0], cycle[1]] = [cycle[1], cycle[0]];
    }
    for (const item of cycle) {
      if (out.length >= desired) break;
      out.push(item);
      lastKey = item.wordKey;
    }
  }
  return out;
}

// =============================================================================
// MODE 2.0 CUSTOMIZABLE SESSIONS, RANDOMIZED DOUBLED CHOICES & GRADING
// =============================================================================

export type Mode2SessionDifficulty = 'guided' | 'adaptive' | 'hard';
export type Mode2HeroineFilter = 'all' | StarterCharacterId | 'full_joyo';
export type Mode2OptionCount = 12 | 18;

export interface Mode2SessionConfig {
  roundCount: number;
  difficulty: Mode2SessionDifficulty;
  optionCount: Mode2OptionCount;
  heroineFilter: Mode2HeroineFilter;
  /** Optional Stage I–V filter used when heroineFilter === 'full_joyo' (0 = All Stages) */
  joyoStageFilter?: StageNumber | 0;
  tone: BetaTone;
  autoHiragana: boolean;
  smartChunking: boolean;
  showRomaji: boolean;
}

export type Mode2SessionGradeLetter = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface Mode2SessionRoundResult {
  cardId: string;
  targetChar: string;
  featuredWord: string;
  reading: string;
  meaning: string;
  characterId: StarterCharacterId;
  /** Base accuracy points (0 on loss, 35..100 on win) */
  baseScore: number;
  /** Hick-Hyman choice-leveled speed bonus (0..20, 1st-try clean only) */
  speedBonus: number;
  /** Total points = baseScore + speedBonus (0 on loss) */
  score: number;
  xpEarned: number;
  wrongAttempts: number;
  lost: boolean;
  gaveUp?: boolean;
  usedHint: boolean;
  usedRomaji: boolean;
  enhancedChallenge: boolean;
  optionCount: number;
  parMs: number;
  paceRatio: number;
  elapsedMs: number;
  ratingLabel: string;
  auraEvolvedLabel?: string | null;
}

export interface Mode2SessionGradeSummary {
  grade: Mode2SessionGradeLetter;
  title: string;
  accentHex: string;
  failedSession: boolean;
  totalRounds: number;
  totalBasePoints: number;
  totalSpeedBonus: number;
  totalPoints: number;
  maxPoints: number;
  /** Honest base accuracy average (0..100, losses = 0, un-inflated by speed bonus) */
  averageScore: number;
  totalXpEarned: number;
  cleanCount: number;
  recoveredCount: number;
  lostCount: number;
  lossRatePct: number;
  /** First-try clean rate (0..100) */
  accuracyPct: number;
  avgMissesPerRound: number;
  avgPaceRatio: number;
  bestStreak: number;
  aurasEvolvedCount: number;
  lostKanjiChars: string[];
}

export const DEFAULT_MODE2_SESSION_CONFIG: Mode2SessionConfig = {
  roundCount: 10,
  difficulty: 'adaptive',
  optionCount: 12,
  heroineFilter: 'all',
  joyoStageFilter: 0,
  tone: 'casual',
  autoHiragana: false,
  smartChunking: false,
  showRomaji: true,
};

function mapKanjiCategoryToHostHeroine(category: KanjiCategory): {
  characterId: StarterCharacterId;
  pillar: string;
} {
  switch (category) {
    case 'Nature & Time':
      return { characterId: 'kuroha', pillar: 'seasons' };
    case 'Society & World':
      return { characterId: 'kuroha', pillar: 'etiquette' };
    case 'People & Body':
    case 'Emotion & Mind':
      return { characterId: 'hina', pillar: 'school' };
    case 'Anime & Action':
      return { characterId: 'shiori', pillar: 'retro' };
    case 'Fantasy & Sci-Fi':
      return { characterId: 'shiori', pillar: 'stem' };
    case 'Motion & Craft':
      return { characterId: 'hina', pillar: 'city' };
    case 'Daily Life':
    default:
      return { characterId: 'kuroha', pillar: 'daily' };
  }
}

/**
 * Builds up to `maxEntries` authentic Mode 2 `CharacterWordEntry` cards for ANY of the
 * 2,227 kanji in Kurogane (using existing heroine words first, then verified catalog
 * examples and the 7,101-word Lexicon index). Guarantees EVERY Jōyō & Frontier kanji can
 * be trained in Mode 2, graduate to Mode 2.5, unlock Mode 3 Kiwami, and evolve Aura 2.0
 * Sakura, Quasar T3–T5, Singularity, and Celestial Secret-Rare Holo!
 */
export function buildJoyoWordEntriesForKanji(
  char: string,
  maxEntries: number = 2
): CharacterWordEntry[] {
  const kanji = KANJI_BY_CHAR[char];
  if (!kanji) return [];

  const out: CharacterWordEntry[] = [];
  const seenWords = new Set<string>();

  // 1. Prefer existing curated heroine word entries that contain this kanji
  const starterMatches = ALL_STARTER_WORDS.filter((w) => w.kanjiChars.includes(char));
  for (const w of starterMatches) {
    if (out.length >= maxEntries) break;
    if (seenWords.has(w.word)) continue;
    seenWords.add(w.word);
    out.push({ ...w, forcedTargetChar: char });
  }

  // 2. Synthesize authentic Mode 2 entries from the kanji's verified examples + Lexicon
  const host = mapKanjiCategoryToHostHeroine(kanji.category);
  const candidates: Array<{ word: string; reading: string; meaning: string }> = [
    ...kanji.examples.map((ex) => ({
      word: ex.word,
      reading: ex.reading,
      meaning: ex.english,
    })),
    ...getLexiconForKanji(char).map((lx) => ({
      word: lx.word,
      reading: lx.reading,
      meaning: lx.meaning,
    })),
  ];

  for (let i = 0; i < candidates.length && out.length < maxEntries; i++) {
    const c = candidates[i];
    if (!c.word || !c.word.includes(char) || !c.reading || seenWords.has(c.word)) continue;
    seenWords.add(c.word);
    const kChars = extractKanjiChars(c.word);
    out.push({
      id: `joyo_m2_${kanji.id}_${i}_${c.word}`,
      characterId: host.characterId,
      word: c.word,
      reading: c.reading,
      romaji: kanaToRomaji(c.reading),
      meaning: c.meaning,
      pillar: host.pillar,
      tier: kanji.stage <= 2 ? 'U' : kanji.stage <= 4 ? 'C' : 'S',
      kanjiChars: kChars.length > 0 ? kChars : [char],
      baseKanjiCount: kanji.isJoyo !== false ? 1 : 0,
      expansionKanjiCount: kanji.stage === 7 ? 1 : 0,
      forcedTargetChar: char,
    });
  }

  return out;
}

/**
 * Builds a smart-prioritized Mode 2.0 session queue drawn from ALL 2,227 Jōyō & Frontier kanji
 * (optionally filtered to Stage I–V). Prioritizes:
 *   1. Failing / shaky kanji needing contextual redemption,
 *   2. Mode-1 Acquainted & Known kanji that still need Mode 2 solves to unlock Mode 3 Kiwami,
 *   3. Mode-1 Seen kanji ready for contextual anchoring,
 *   4. Fresh kanji from the chosen Stage / full Jōyō catalog.
 */
export function buildMode2FullJoyoQueue(
  save: PlayerSaveData,
  roundCount: number,
  stageFilter: StageNumber | 0 = 0,
  rng: () => number = Math.random
): CharacterWordEntry[] {
  const pool: KanjiEntry[] =
    stageFilter && stageFilter >= 1 && stageFilter <= 7
      ? KANJI_BY_STAGE[stageFilter]
      : ALL_KANJI;
  if (pool.length === 0) return [];

  const desired = Math.max(1, Math.min(roundCount, pool.length * 2));
  const scored = pool.map((k) => {
    const p = save.progress[k.char];
    const psycho = evaluateKanjiPsychometrics(p);
    const known = isKanjiAcquainted(p);
    const m2Solved = p?.solvedSentenceIds?.length ?? 0;

    let priority = 10;
    if (psycho.status === 'failing') {
      priority = 180;
    } else if (psycho.status === 'shaky' && psycho.lossCount > 0) {
      priority = 155;
    } else if (known && m2Solved < 2) {
      // Top progression priority: Mode-1-acquainted kanji needing 2 Mode 2 clears for Mode 3 Kiwami!
      priority = 140 + (m2Solved === 1 ? 10 : 0);
    } else if (p && p.seenCount > 0 && m2Solved === 0) {
      priority = 110;
    } else if (known && m2Solved >= 2) {
      priority = 65;
    } else {
      // Light natural frequency preference when starting fresh
      priority = 20 + Math.max(0, 15 - k.stage * 2);
    }

    // Small random jitter so consecutive runs stay varied
    return { kanji: k, priority: priority + rng() * 14 };
  });

  scored.sort((a, b) => b.priority - a.priority);

  const out: CharacterWordEntry[] = [];
  const usedWords = new Set<string>();
  const windowSize = Math.min(scored.length, Math.max(desired + 8, Math.round(desired * 1.8)));
  const candidates = fisherYatesShuffle(scored.slice(0, windowSize), rng);

  for (const item of candidates) {
    if (out.length >= desired) break;
    const entries = buildJoyoWordEntriesForKanji(item.kanji.char, 2);
    // Prefer an entry whose word hasn't been mastered in Mode 2 yet
    const picked =
      entries.find((e) => {
        if (usedWords.has(e.word)) return false;
        const mem = save.mode2WordMemory?.[makeMode2WordKey(e.characterId, e.word)];
        return !mem || mem.cleanSolves < 2;
      }) ?? entries.find((e) => !usedWords.has(e.word));

    if (picked) {
      usedWords.add(picked.word);
      out.push(picked);
    }
  }

  return out;
}

let cachedUnifiedChoicePool: BetaChoiceOption[] | null = null;

function getUnifiedMode2ChoicePool(): BetaChoiceOption[] {
  if (!cachedUnifiedChoicePool) {
    const byChar = new Map<string, BetaChoiceOption>();
    for (const k of ALL_KANJI) {
      if (!byChar.has(k.char)) {
        byChar.set(k.char, {
          char: k.char,
          meaning: k.meaning,
          reading: [...k.kun, ...k.on].slice(0, 2).join('・'),
        });
      }
    }
    for (const e of EXPANSION_KANJI_LIST) {
      if (!byChar.has(e.char)) {
        byChar.set(e.char, {
          char: e.char,
          meaning: e.meaning,
          reading: e.reading,
        });
      }
    }
    cachedUnifiedChoicePool = [...byChar.values()];
  }
  return cachedUnifiedChoicePool;
}

function fisherYatesShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds an expanded (default 12 = 2× original 6, or 18 = 3×) and properly
 * Fisher-Yates randomized set of kanji choices for any Mode 2.0 card.
 *
 * Fixes the curated-card index-0 bias (where all 152 curated cards placed
 * targetChar at index 0) and avoids picking other kanji already visibly
 * printed inside `card.featuredWord` as distractors.
 */
export function buildRandomizedMode2Choices(
  card: BetaMode2Card,
  optionCount: number = 12,
  rng: () => number = Math.random
): BetaChoiceOption[] {
  const desiredCount = Math.max(6, Math.min(24, Math.floor(optionCount)));
  const picked = new Map<string, BetaChoiceOption>();

  const existingTarget = card.choices.find((c) => c.char === card.targetChar);
  const unifiedTarget = getUnifiedKanjiSummary(card.targetChar);
  picked.set(
    card.targetChar,
    existingTarget ?? {
      char: card.targetChar,
      meaning: card.targetMeaning || unifiedTarget?.meaning || 'kanji',
      reading: card.targetReading || unifiedTarget?.reading || '',
    }
  );

  // Avoid using the visible partner kanji from the same featuredWord as a distractor
  const visibleWordPartners = new Set(
    Array.from(card.featuredWord).filter((ch) => ch !== card.targetChar)
  );

  // 1. Preserve curated thematic distractors from the card first (excluding target & visible partners)
  const curatedDistractors = fisherYatesShuffle(
    card.choices.filter(
      (c) => c.char !== card.targetChar && !visibleWordPartners.has(c.char)
    ),
    rng
  );
  for (const cand of curatedDistractors) {
    if (picked.size >= desiredCount) break;
    if (!picked.has(cand.char)) {
      picked.set(cand.char, cand);
    }
  }

  // 2. Fill remaining slots up to desiredCount with randomly sampled distinct kanji from the 2,227+ pool
  const pool = getUnifiedMode2ChoicePool();
  const maxAttempts = pool.length * 2;
  let attempts = 0;
  while (picked.size < desiredCount && attempts < maxAttempts) {
    attempts += 1;
    const cand = pool[Math.floor(rng() * pool.length)];
    if (!cand) break;
    if (picked.has(cand.char) || visibleWordPartners.has(cand.char)) continue;
    picked.set(cand.char, cand);
  }

  // 3. True Fisher-Yates shuffle so targetChar is uniformly distributed across all positions
  return fisherYatesShuffle([...picked.values()], rng);
}

/**
 * Builds a contained Mode 2.0 curated session queue of length `roundCount`,
 * filtered by heroine and smart-prioritized (known-but-unmastered Mode 1 kanji first),
 * with gentle within-tier randomization so consecutive sessions feel fresh.
 */
export function buildMode2CuratedSessionQueue(
  save: PlayerSaveData,
  roundCount: number,
  heroineFilter: Mode2HeroineFilter = 'all',
  rng: () => number = Math.random
): BetaMode2Card[] {
  const smartOrdered = getSmartOrderedCuratedCards(save).filter((card) =>
    heroineFilter === 'all' ? true : resolveCardCharacterId(card) === heroineFilter
  );
  if (smartOrdered.length === 0) return [];

  const clampedCount = Math.max(1, Math.min(roundCount, smartOrdered.length));
  // Draw from a slightly wider smart top window (up to 2× roundCount) then shuffle
  // so high-priority known kanji stay up front without repeating identical runs back-to-back.
  const windowSize = Math.min(smartOrdered.length, Math.max(clampedCount + 6, Math.round(clampedCount * 1.8)));
  const topWindow = fisherYatesShuffle(smartOrdered.slice(0, windowSize), rng);
  return topWindow.slice(0, clampedCount);
}

/**
 * Computes an honest, statistically grounded Mode 2.0 session grade (S / A / B / C / D / F)
 * from base accuracy score (losses = 0 pts, speed bonus tracked separately so fast answers
 * reward mastery without masking losses), loss rate, average misses/round, and choice-leveled pace.
 */
export function computeMode2SessionGrade(
  results: Mode2SessionRoundResult[]
): Mode2SessionGradeSummary {
  const totalRounds = results.length;
  const maxPoints = totalRounds * 100;
  const totalBasePoints = results.reduce((sum, r) => sum + (r.lost ? 0 : r.baseScore), 0);
  const totalSpeedBonus = results.reduce((sum, r) => sum + (r.lost ? 0 : r.speedBonus), 0);
  const totalPoints = results.reduce((sum, r) => sum + (r.lost ? 0 : r.score), 0);
  const averageScore = totalRounds > 0 ? Math.round(totalBasePoints / totalRounds) : 0;
  const totalXpEarned = results.reduce((sum, r) => sum + (r.lost ? 0 : r.xpEarned), 0);

  const lostResults = results.filter((r) => r.lost);
  const lostCount = lostResults.length;
  const lossRate = totalRounds > 0 ? lostCount / totalRounds : 0;
  const lossRatePct = Math.round(lossRate * 100);
  const cleanCount = results.filter((r) => !r.lost && r.wrongAttempts === 0).length;
  const recoveredCount = results.filter((r) => !r.lost && r.wrongAttempts > 0).length;
  const accuracyPct = totalRounds > 0 ? Math.round((cleanCount / totalRounds) * 100) : 0;
  const aurasEvolvedCount = results.filter((r) => !r.lost && Boolean(r.auraEvolvedLabel)).length;

  const totalEffectiveMisses = results.reduce((sum, r) => {
    if (r.lost) {
      return sum + (r.gaveUp ? Math.max(2, Math.min(3, r.wrongAttempts + 1)) : 3);
    }
    return sum + r.wrongAttempts;
  }, 0);
  const avgMissesPerRound =
    totalRounds > 0 ? Number((totalEffectiveMisses / totalRounds).toFixed(2)) : 0;

  const avgPaceRatio =
    totalRounds > 0
      ? Number(
          (
            results.reduce((sum, r) => sum + (r.paceRatio > 0 ? r.paceRatio : 1), 0) /
            totalRounds
          ).toFixed(2)
        )
      : 1.0;

  let bestStreak = 0;
  let running = 0;
  for (const r of results) {
    if (!r.lost && r.wrongAttempts === 0) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  const lostKanjiChars = Array.from(new Set(lostResults.map((r) => r.targetChar)));

  let grade: Mode2SessionGradeLetter = 'F';
  let title = 'Trial Failed — Forge Again';
  let accentHex = '#f06464';

  if (totalRounds === 0) {
    grade = 'C';
    title = 'Session Incomplete';
    accentHex = '#94a3b8';
  } else if (averageScore < 50 || lossRate >= 0.5) {
    grade = 'F';
    title = 'Session Failed — Review Weak Kanji';
    accentHex = '#f06464';
  } else if (averageScore >= 95 && lostCount === 0 && accuracyPct >= 90) {
    grade = 'S';
    title = 'Kiwami Context Flow';
    accentHex = '#f5d076';
  } else if (averageScore >= 85 && lossRate <= 0.1) {
    grade = 'A';
    title = 'Sharp Context Recall';
    accentHex = '#68e6b0';
  } else if (averageScore >= 75) {
    grade = 'B';
    title = 'Steady Context Mastery';
    accentHex = '#7dd3fc';
  } else if (averageScore >= 65) {
    grade = 'C';
    title = 'Developing Recall';
    accentHex = '#c4b5fd';
  } else {
    grade = 'D';
    title = 'Shaky Recall — Reinforce Now';
    accentHex = '#fb923c';
  }

  return {
    grade,
    title,
    accentHex,
    failedSession: grade === 'F',
    totalRounds,
    totalBasePoints,
    totalSpeedBonus,
    totalPoints,
    maxPoints,
    averageScore,
    totalXpEarned,
    cleanCount,
    recoveredCount,
    lostCount,
    lossRatePct,
    accuracyPct,
    avgMissesPerRound,
    avgPaceRatio,
    bestStreak,
    aurasEvolvedCount,
    lostKanjiChars,
  };
}
