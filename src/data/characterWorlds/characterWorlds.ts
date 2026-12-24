import {
  BETA_MODE2_CARDS,
  BetaMode2Card,
  BetaSentenceToken,
  BetaSceneKey,
} from '../betaMode2Mock';
import {
  EXPANSION_KANJI_BY_CHAR,
  EXPANSION_KANJI_LIST,
  FRONTIER_TARGETS,
  getUnifiedKanjiSummary,
  isBaseCoreKanji,
} from '../expansionKanji';
import { ALL_KANJI, KANJI_BY_CHAR } from '../kanjiCatalog';
import {
  cleanReading,
  extractKanjiChars,
  kanaToRomaji,
  katakanaToHiragana,
  readingStem,
} from '../../utils/japanese';
import { HINA_WORDS_RAW } from './hinaWords';
import { KUROHA_WORDS_RAW } from './kurohaWords';
import {
  ALL_STARTER_SCENES,
  StarterCharacterId,
} from './sceneManifest';
import {
  findVerifiedVisualScene,
  SCENE_VISUAL_AUDIT,
} from './sceneVisualAudit';
import { buildBaselineHeroineSentence } from './baselineSentences';
import {
  buildDiverseHeroineSentence,
  WordPos,
} from './sentenceLibrary';
import { SHIORI_WORDS_RAW } from './shioriWords';

export type UsageTier = 'U' | 'C' | 'S';

export interface CharacterWordEntry {
  id: string;
  characterId: StarterCharacterId;
  word: string;
  reading: string;
  romaji: string;
  meaning: string;
  pillar: string;
  tier: UsageTier;
  kanjiChars: string[];
  baseKanjiCount: number;
  expansionKanjiCount: number;
  /** Optional explicit kanji to blank when synthesizing Full Jōyō Mode 2 / 2.5 cards */
  forcedTargetChar?: string;
}

export interface CharacterPillarSpec {
  id: string;
  label: string;
  jpLabel: string;
  description: string;
}

export interface CharacterWorldProfile {
  id: StarterCharacterId;
  rosterNumber: number;
  name: string;
  jpName: string;
  title: string;
  subculture: string;
  theme: string;
  accentHex: string;
  defaultSceneKey: BetaSceneKey;
  hobbies: string[];
  personalitySummary: string;
  speechRegister: string;
  commonnessLabel: string;
  commonnessScore: number; // 1-5
  plannedSceneCount: number;
  targetWordCount: number;
  pillars: CharacterPillarSpec[];
}

export interface CharacterWorldStats {
  characterId: StarterCharacterId;
  wordCount: number;
  tierCounts: Record<UsageTier, number>;
  uniqueKanjiCount: number;
  base1kKanjiCount: number;
  expansionKanjiCount: number;
  generatedSceneCount: number;
  totalSceneCount: number;
  overlapWith: Record<StarterCharacterId, number>;
  allThreeOverlapCount: number;
}

export const STARTER_CHARACTER_WORLDS: Record<StarterCharacterId, CharacterWorldProfile> = {
  kuroha: {
    id: 'kuroha',
    rosterNumber: 1,
    name: 'Kuroha',
    jpName: 'クロハ',
    title: 'The Refined Gothic Hime',
    subculture: 'Classic Gothic Lolita (EGL) × Yamato Nadeshiko',
    theme: 'Analog everyday dignity, tea rituals, seasonal shrines & polite battles with modern tech',
    accentHex: '#f43f5e',
    defaultSceneKey: 'ramen',
    hobbies: [
      'Brewing loose-leaf Darjeeling & sencha',
      'Visiting neighborhood shrines & seasonal alleys',
      'Fountain-pen correspondence & classic literature',
      'Quietly losing polite battles to IC ticket gates',
    ],
    personalitySummary:
      'Genuinely poised, warm, and impeccably mannered—never haughty or cruel. Treats folding a ramen napkin or brewing afternoon tea with quiet royal intention.',
    speechRegister: 'Polite ojō-sama elegance (丁寧語・敬語) softened into warm everyday poise',
    commonnessLabel: 'Very Common · Everyday & Polite',
    commonnessScore: 5,
    plannedSceneCount: 70,
    targetWordCount: 600,
    pillars: [
      { id: 'tea', label: 'Tea & Dining', jpLabel: '紅茶・食卓', description: 'Tea rituals, kissaten cafés, wagashi & late-night ramen etiquette' },
      { id: 'etiquette', label: 'Etiquette & Speech', jpLabel: '礼儀・敬語', description: 'Honorifics, graceful poise, greetings & considerate phrasing' },
      { id: 'seasons', label: 'Shrines & Seasons', jpLabel: '神社・四季', description: 'Shinto shrines, rain, sakura, snow, twilight alleys & festivals' },
      { id: 'fashion', label: 'EGL Aesthetics', jpLabel: '装い・美学', description: 'Gothic Lolita silhouettes, lace, ribbons, gloves & craftsmanship' },
      { id: 'daily', label: 'Refined Daily Life', jpLabel: '丁寧な日常', description: 'Bookshops, bakeries, paper planners, music & quiet strolls' },
      { id: 'analog', label: 'Analog vs. Tech', jpLabel: '機械との攻防', description: 'Ticket gates, vending machines, touchscreens & cashless struggles' },
    ],
  },
  hina: {
    id: 'hina',
    rosterNumber: 2,
    name: 'Hina',
    jpName: '陽菜',
    title: 'The Popular Normie',
    subculture: 'Mainstream Riajuu (リア充) × Imadoki JK',
    theme: 'Sunlit Shibuya cafés, LINE chats, mall trends, karaoke & effortless city navigation',
    accentHex: '#fb923c',
    defaultSceneKey: 'hina_cafe',
    hobbies: [
      'Hunting seasonal café parfaits & snapping photos',
      'Group karaoke, mall shopping & weekend hangouts',
      'Rapid one-handed LINE texting & keeping everyone included',
      'Breezing through sunset station gates without looking down',
    ],
    personalitySummary:
      'Sun-loving, genuinely warm extrovert with zero niche internet or otaku literacy. Lives on her coral smartphone and drags friends out into bright city streets.',
    speechRegister: 'Natural modern teen casual Japanese (マジで・映える・〜じゃん) + friendly polite',
    commonnessLabel: 'Ultra Common · Modern Real-Life Japan',
    commonnessScore: 5,
    plannedSceneCount: 52,
    targetWordCount: 400,
    pillars: [
      { id: 'social', label: 'Phone & Social', jpLabel: 'スマホ・連絡', description: 'LINE chats, photos, battery panic, trends & lively reactions' },
      { id: 'cafe', label: 'Cafés & Shopping', jpLabel: 'カフェ・買い物', description: 'Shibuya terraces, seasonal sweets, malls, outfits & bill splitting' },
      { id: 'school', label: 'School & Friends', jpLabel: '学校・放課後', description: 'Classrooms, karaoke boxes, movies, festivals & warm friendships' },
      { id: 'city', label: 'City & Transit', jpLabel: '街・改札', description: 'IC gates, train lines, weather apps, meetups & sunny walks' },
    ],
  },
  shiori: {
    id: 'shiori',
    rosterNumber: 3,
    name: 'Shiori',
    jpName: '栞',
    title: 'The True Otaku Tensai',
    subculture: 'Old-School Shut-In Otaku × Secret STEM Genius',
    theme: '2 AM desktop PC & retro VNs, Book-Off hunts, 3 AM konbini runs, secret math proofs & shy outings',
    accentHex: '#a78bfa',
    defaultSceneKey: 'shiori_pc',
    hobbies: [
      'Marathon 2 AM visual novels & retro SNES/PC classics',
      'Hunting out-of-print ¥100–¥300 manga at Book-Off & Mandarake',
      'Secretly solving probability, calculus & physics proofs for fun',
      'Occasional blushing attempts to dress cute outdoors',
    ],
    personalitySummary:
      'Genuinely isolated, unkempt, and unapologetically old-school—despises trendy fake-otaku hype, stammers awkwardly IRL, then switches into rapid-fire logic & collector expertise.',
    speechRegister: 'Stammering awkward IRL (えっと…・あの…) → sharp rapid-fire otaku & STEM precision',
    commonnessLabel: 'Common · Media, Tech & Academic Logic',
    commonnessScore: 4,
    plannedSceneCount: 73,
    targetWordCount: 500,
    pillars: [
      { id: 'pc', label: 'PC & Retro Games', jpLabel: 'PC・ゲーム', description: 'Desktop rigs, monitors, VN routes, save files & classic consoles' },
      { id: 'otaku', label: 'Old-School Otaku', jpLabel: '古本・オタク', description: 'Used bookshops, out-of-print volumes, lore & cynical normie takes' },
      { id: 'tensai', label: 'Secret Genius STEM', jpLabel: '数学・論理', description: 'Probability, proofs, calculus, physics, optimization & analysis' },
      { id: 'shutin', label: '3 AM Shut-In Life', jpLabel: '深夜・在宅', description: 'Insomnia, kuma circles, instant cup noodles & self-checkout relief' },
      { id: 'outing', label: 'Daytime Outings', jpLabel: '外出・照れ', description: 'Blinding sunlight, Style-2 feminine attempts, blushing & errands' },
    ],
  },
};

export const STARTER_CHARACTER_ORDER: StarterCharacterId[] = ['kuroha', 'hina', 'shiori'];

function parseCharacterWords(
  characterId: StarterCharacterId,
  raw: string
): CharacterWordEntry[] {
  const seen = new Set<string>();
  const entries: CharacterWordEntry[] = [];
  let idx = 0;
  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const [word, reading, meaning, pillar, tierRaw] = line.split('|');
    if (!word || seen.has(word)) continue;
    seen.add(word);
    idx += 1;
    const kanjiChars = extractKanjiChars(word);
    let baseKanjiCount = 0;
    let expansionKanjiCount = 0;
    for (const ch of new Set(kanjiChars)) {
      if (isBaseCoreKanji(ch)) baseKanjiCount += 1;
      else expansionKanjiCount += 1;
    }
    entries.push({
      id: `${characterId}-w-${String(idx).padStart(3, '0')}`,
      characterId,
      word: word.trim(),
      reading: reading.trim(),
      romaji: kanaToRomaji(reading.trim()),
      meaning: meaning.trim(),
      pillar: pillar.trim(),
      tier: ((tierRaw?.trim() || 'C') as UsageTier),
      kanjiChars,
      baseKanjiCount,
      expansionKanjiCount,
    });
  }
  return entries;
}

export const CHARACTER_WORD_BANKS: Record<StarterCharacterId, CharacterWordEntry[]> = {
  kuroha: parseCharacterWords('kuroha', KUROHA_WORDS_RAW),
  hina: parseCharacterWords('hina', HINA_WORDS_RAW),
  shiori: parseCharacterWords('shiori', SHIORI_WORDS_RAW),
};

export const ALL_STARTER_WORDS: CharacterWordEntry[] = [
  ...CHARACTER_WORD_BANKS.kuroha,
  ...CHARACTER_WORD_BANKS.hina,
  ...CHARACTER_WORD_BANKS.shiori,
];

/** Pre-indexed O(1) lookup table keyed by `${characterId}:${word}` for Mode 2.5 & Promotion Trials. */
export const WORD_ENTRY_BY_KEY: ReadonlyMap<string, CharacterWordEntry> = new Map(
  ALL_STARTER_WORDS.map((entry) => [`${entry.characterId}:${entry.word}`, entry])
);

export function getWordEntryByKey(
  characterId: StarterCharacterId,
  word: string
): CharacterWordEntry | undefined {
  return WORD_ENTRY_BY_KEY.get(`${characterId}:${word}`);
}

function getKanjiSetForCharacter(id: StarterCharacterId): Set<string> {
  const set = new Set<string>();
  for (const w of CHARACTER_WORD_BANKS[id]) {
    for (const ch of w.kanjiChars) set.add(ch);
  }
  return set;
}

const KANJI_SETS: Record<StarterCharacterId, Set<string>> = {
  kuroha: getKanjiSetForCharacter('kuroha'),
  hina: getKanjiSetForCharacter('hina'),
  shiori: getKanjiSetForCharacter('shiori'),
};

function intersectionCount(a: Set<string>, b: Set<string>): number {
  let count = 0;
  for (const ch of a) if (b.has(ch)) count += 1;
  return count;
}

export function computeCharacterWorldStats(id: StarterCharacterId): CharacterWorldStats {
  const words = CHARACTER_WORD_BANKS[id];
  const scenes = ALL_STARTER_SCENES[id];
  const kSet = KANJI_SETS[id];
  const tierCounts: Record<UsageTier, number> = { U: 0, C: 0, S: 0 };
  for (const w of words) tierCounts[w.tier] += 1;

  let base1kKanjiCount = 0;
  let expansionKanjiCount = 0;
  for (const ch of kSet) {
    if (isBaseCoreKanji(ch)) base1kKanjiCount += 1;
    else expansionKanjiCount += 1;
  }

  let allThreeOverlapCount = 0;
  for (const ch of kSet) {
    if (KANJI_SETS.kuroha.has(ch) && KANJI_SETS.hina.has(ch) && KANJI_SETS.shiori.has(ch)) {
      allThreeOverlapCount += 1;
    }
  }

  return {
    characterId: id,
    wordCount: words.length,
    tierCounts,
    uniqueKanjiCount: kSet.size,
    base1kKanjiCount,
    expansionKanjiCount,
    generatedSceneCount: scenes.filter((s) => s.status === 'generated').length,
    totalSceneCount: scenes.length,
    overlapWith: {
      kuroha: intersectionCount(kSet, KANJI_SETS.kuroha),
      hina: intersectionCount(kSet, KANJI_SETS.hina),
      shiori: intersectionCount(kSet, KANJI_SETS.shiori),
    },
    allThreeOverlapCount,
  };
}

export const STARTER_WORLD_STATS: Record<StarterCharacterId, CharacterWorldStats> = {
  kuroha: computeCharacterWorldStats('kuroha'),
  hina: computeCharacterWorldStats('hina'),
  shiori: computeCharacterWorldStats('shiori'),
};

export function getFrontierCatalogSummary() {
  const starterUnion = new Set<string>([
    ...KANJI_SETS.kuroha,
    ...KANJI_SETS.hina,
    ...KANJI_SETS.shiori,
  ]);
  const baseUsed = [...starterUnion].filter((c) => isBaseCoreKanji(c)).length;
  const expansionUsed = [...starterUnion].filter((c) => !isBaseCoreKanji(c)).length;
  const totalRegisteredKanji = ALL_KANJI.length;
  const joyoCompleteCount = Math.max(
    0,
    ALL_KANJI.length - FRONTIER_TARGETS.baseCoreKanji - EXPANSION_KANJI_LIST.length
  );
  const totalStarterScenes =
    ALL_STARTER_SCENES.shiori.length +
    ALL_STARTER_SCENES.kuroha.length +
    ALL_STARTER_SCENES.hina.length;
  const generatedStarterScenes =
    STARTER_WORLD_STATS.shiori.generatedSceneCount +
    STARTER_WORLD_STATS.kuroha.generatedSceneCount +
    STARTER_WORLD_STATS.hina.generatedSceneCount;

  return {
    baseCoreKanji: FRONTIER_TARGETS.baseCoreKanji,
    registeredExpansionKanji: EXPANSION_KANJI_LIST.length,
    joyoCompleteCount,
    totalRegisteredKanji,
    targetFrontierKanji: FRONTIER_TARGETS.targetFrontierKanji,
    starterUniqueKanjiUnion: starterUnion.size,
    starterBaseKanjiUsed: baseUsed,
    starterExpansionKanjiUsed: expansionUsed,
    totalStarterWords: ALL_STARTER_WORDS.length,
    totalStarterScenes,
    generatedStarterScenes,
    starterCharacters: FRONTIER_TARGETS.starterCharacters,
    targetCharacters: FRONTIER_TARGETS.targetCharacters,
  };
}

// Strict visual scene alignment is handled by findVerifiedVisualScene() in ./sceneVisualAudit.ts
// so unmatched vocabulary words stay cleanly pictureless (sceneKey: null) rather than forcing
// visually contradictory artwork.

/**
 * Deterministically builds 6 kanji choices (1 target + 5 plausible distractors
 * from the unified Base 1,000 + Expansion 2,500+ pool).
 */
function buildChoicesForChar(targetChar: string, seed: number) {
  const targetInfo = getUnifiedKanjiSummary(targetChar);
  const pool = [
    ...ALL_KANJI.map((k) => ({
      char: k.char,
      meaning: k.meaning,
      reading: [...k.kun, ...k.on].slice(0, 2).join('・'),
    })),
    ...EXPANSION_KANJI_LIST.map((e) => ({
      char: e.char,
      meaning: e.meaning,
      reading: e.reading,
    })),
  ];

  const picked = new Map<string, { char: string; meaning: string; reading: string }>();
  picked.set(targetChar, {
    char: targetChar,
    meaning: targetInfo?.meaning || 'kanji',
    reading: targetInfo?.reading || '',
  });

  let cursor = Math.abs(seed * 37 + targetChar.charCodeAt(0) * 13) % pool.length;
  let guard = 0;
  while (picked.size < 6 && guard < 200) {
    guard += 1;
    const cand = pool[cursor];
    cursor = (cursor + 17) % pool.length;
    if (!picked.has(cand.char)) {
      picked.set(cand.char, cand);
    }
  }

  const list = [...picked.values()];
  // Deterministic shuffle based on seed
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.abs(seed * 31 + i * 19 + targetChar.charCodeAt(0)) % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const RENDAKU_INITIAL_MAP: Record<string, string[]> = {
  か: ['が'], き: ['ぎ'], く: ['ぐ'], け: ['げ'], こ: ['ご'],
  さ: ['ざ'], し: ['じ'], す: ['ず'], せ: ['ぜ'], そ: ['ぞ'],
  た: ['だ'], ち: ['じ', 'ぢ'], つ: ['ず', 'づ'], て: ['で'], と: ['ど'],
  は: ['ば', 'ぱ'], ひ: ['び', 'ぴ'], ふ: ['ぶ', 'ぷ'], へ: ['べ', 'ぺ'], ほ: ['ぼ', 'ぽ'],
};

const EUPHONIC_STEM_ALTS: Record<string, string[]> = {
  あめ: ['あま'],
  かぜ: ['かざ'],
  さけ: ['さか'],
  ふね: ['ふな'],
  かみ: ['かん', 'か'],
  き: ['こ'],
  て: ['た'],
  め: ['ま'],
  ひ: ['ほ', 'び', 'ぴ'],
  しろ: ['しら'],
  おお: ['お'],
  ひと: ['ひ'],
  ふた: ['ふ'],
  み: ['みっ'],
  よ: ['よっ'],
  いつ: ['いっ'],
  む: ['むっ'],
  なな: ['なの'],
  や: ['やっ'],
  ここ: ['ここの'],
  とお: ['と'],
};

function isKanaChar(ch: string): boolean {
  return /^[\u3041-\u3096\u30a1-\u30f6ー]$/.test(ch);
}

function expandReadingVariants(rawReading: string): string[] {
  const base = cleanReading(katakanaToHiragana(rawReading)).replace(/[-・、,/]/g, '');
  if (!base) return [];
  const out = new Set<string>([base]);

  const stem = cleanReading(readingStem(katakanaToHiragana(rawReading))).replace(/[-・、,/]/g, '');
  if (stem) out.add(stem);

  // Add euphonic alternates (e.g. あめ->あま, かぜ->かざ)
  for (const val of [...out]) {
    const alts = EUPHONIC_STEM_ALTS[val];
    if (alts) {
      for (const a of alts) out.add(a);
    }
  }

  // Add rendaku initial voicing (e.g. しゃ->じゃ, か->が, は->ば/ぱ)
  for (const val of [...out]) {
    const first = val[0];
    const voiced = RENDAKU_INITIAL_MAP[first];
    if (voiced) {
      for (const v of voiced) out.add(v + val.slice(1));
    }
  }

  // Add sokuon / gemination ending (e.g. まつ->まっ, ふつ->ふっ, いち->いっ, ろく->ろっ)
  for (const val of [...out]) {
    if (val.length >= 2 && /[つくきち]$/.test(val)) {
      out.add(val.slice(0, -1) + 'っ');
    }
  }

  return [...out].filter(Boolean);
}

function getKanjiReadingCandidates(ch: string, prevKanjiCandidates?: string[]): string[] {
  if (isKanaChar(ch)) {
    return [katakanaToHiragana(ch)];
  }
  if (ch === '々' && prevKanjiCandidates && prevKanjiCandidates.length > 0) {
    const out = new Set<string>();
    for (const c of prevKanjiCandidates) {
      for (const v of expandReadingVariants(c)) out.add(v);
    }
    return [...out].sort((a, b) => b.length - a.length);
  }

  const out = new Set<string>();
  const catalogEntry = KANJI_BY_CHAR[ch];
  if (catalogEntry) {
    for (const r of [...catalogEntry.on, ...catalogEntry.kun]) {
      for (const v of expandReadingVariants(r)) out.add(v);
    }
  }
  const expEntry = EXPANSION_KANJI_BY_CHAR[ch];
  if (expEntry) {
    for (const r of expEntry.reading.split(/[・、,/]/)) {
      for (const v of expandReadingVariants(r.trim())) out.add(v);
    }
  }

  // Longest matches first for cleaner compound alignment
  return [...out].sort((a, b) => b.length - a.length);
}

/**
 * Converts a hiragana fragment into Hepburn romaji while properly resolving
 * a trailing sokuon (っ) against the following fragment's initial consonant
 * (e.g. まっ + ちゃ -> "mat" + "cha" = "matcha", ふっ + とう -> "fut" + "tou").
 */
function sliceToRomaji(sliceHira: string, followingHira: string): string {
  if (!sliceHira) return '';
  if (sliceHira.endsWith('っ') && followingHira.length > 0) {
    const prefixRom = kanaToRomaji(sliceHira.slice(0, -1));
    const nextRom = kanaToRomaji(followingHira.slice(0, 2));
    const doubled = nextRom.startsWith('ch') ? 't' : nextRom[0] || '';
    return `${prefixRom}${doubled}`;
  }
  return kanaToRomaji(sliceHira);
}

export interface AlignedCompoundWord {
  beforeHira: string;
  targetHira: string;
  afterHira: string;
  beforeRomaji: string;
  targetRomaji: string;
  afterRomaji: string;
  fullRomaji: string;
}

/**
 * Aligns a Japanese compound word's FULL reading (e.g. 安心 -> あんしん) across
 * [beforeWordPart, targetChar, afterWordPart] so visible fragments ALWAYS display
 * their true reading inside that compound word (e.g. 心 -> しん / "shin") instead of
 * unrelated isolated dictionary readings (e.g. 安い/心 -> やすい こころ).
 */
export function alignCompoundWordReadings(
  word: string,
  fullReading: string,
  targetIndex: number
): AlignedCompoundWord {
  const chars = Array.from(word);
  const fullHira = katakanaToHiragana(fullReading).replace(/[\s・.-]/g, '');
  const safeTargetIdx = Math.max(0, Math.min(chars.length - 1, targetIndex));

  if (chars.length <= 1 || !fullHira) {
    return {
      beforeHira: '',
      targetHira: fullHira,
      afterHira: '',
      beforeRomaji: '',
      targetRomaji: kanaToRomaji(fullHira),
      afterRomaji: '',
      fullRomaji: kanaToRomaji(fullHira),
    };
  }

  const candLists: string[][] = [];
  for (let i = 0; i < chars.length; i++) {
    candLists.push(getKanjiReadingCandidates(chars[i], i > 0 ? candLists[i - 1] : undefined));
  }

  const solveWithMaxWildcards = (maxWildcards: number): string[] | null => {
    const memo = new Set<string>();
    const chosen: string[] = new Array(chars.length).fill('');

    const dfs = (idx: number, pos: number, wildUsed: number): boolean => {
      if (idx === chars.length) {
        return pos === fullHira.length;
      }
      if (pos >= fullHira.length) return false;
      const key = `${idx}:${pos}:${wildUsed}`;
      if (memo.has(key)) return false;

      const remainingChars = chars.length - idx - 1;
      const maxEnd = fullHira.length - remainingChars;
      if (maxEnd <= pos) {
        memo.add(key);
        return false;
      }

      // 1. Try known candidates for this character
      for (const cand of candLists[idx]) {
        if (cand.length > 0 && pos + cand.length <= maxEnd && fullHira.startsWith(cand, pos)) {
          chosen[idx] = cand;
          if (dfs(idx + 1, pos + cand.length, wildUsed)) return true;
        }
      }

      // 2. If wildcard allowed and character is a kanji (never wildcard literal kana!), try 1..4 mora spans
      if (wildUsed < maxWildcards && !isKanaChar(chars[idx])) {
        const minLen = 1;
        const maxLen = Math.min(4, maxEnd - pos);
        // Prefer 2-mora, then 1-mora, then 3-mora, then 4-mora kanji spans
        const order = [2, 1, 3, 4].filter((len) => len >= minLen && len <= maxLen);
        for (const len of order) {
          chosen[idx] = fullHira.slice(pos, pos + len);
          if (dfs(idx + 1, pos + len, wildUsed + 1)) return true;
        }
      }

      memo.add(key);
      return false;
    };

    return dfs(0, 0, 0) ? chosen : null;
  };

  // Pass 1: Strict exact kanji+kana match; Pass 2: 1 unlisted kanji anchored by rest; Pass 3: multi-wildcard with literal kana anchors
  let slices =
    solveWithMaxWildcards(0) ||
    solveWithMaxWildcards(1) ||
    solveWithMaxWildcards(chars.length);

  // Final deterministic proportional fallback for extreme jukujikun edge cases (never isolated dictionary readings!)
  if (!slices) {
    slices = [];
    let cursor = 0;
    for (let i = 0; i < chars.length; i++) {
      const remainingChars = chars.length - i;
      const remainingHira = fullHira.length - cursor;
      const take =
        i === chars.length - 1
          ? remainingHira
          : Math.max(1, Math.round(remainingHira / remainingChars));
      slices.push(fullHira.slice(cursor, cursor + take));
      cursor += take;
    }
  }

  const beforeHira = slices.slice(0, safeTargetIdx).join('');
  const targetHira = slices[safeTargetIdx] ?? '';
  const afterHira = slices.slice(safeTargetIdx + 1).join('');

  return {
    beforeHira,
    targetHira,
    afterHira,
    beforeRomaji: sliceToRomaji(beforeHira, targetHira + afterHira),
    targetRomaji: sliceToRomaji(targetHira, afterHira),
    afterRomaji: sliceToRomaji(afterHira, ''),
    fullRomaji: kanaToRomaji(fullHira),
  };
}

/**
 * Dynamically builds a playable Mode 2 VN Fill-in-the-Blank card for ANY of the
 * 1,500 curated heroine words with:
 * 1. Strict visual-text alignment: only attaches a picture card when that scene's
 *    audited visual elements directly match the vocabulary word without contradiction.
 *    Otherwise leaves the card cleanly pictureless (`sceneKey: null`).
 * 2. Diverse, character-voiced, grammatically natural Japanese sentences (both casual
 *    and polite registers) tailored to the heroine's personality, pillar, POS, and
 *    verified scene context.
 */
export function buildCharacterWordMode2Card(
  entry: CharacterWordEntry,
  seed = 1,
  r2LiveKeys?: ReadonlySet<string>,
  sentenceTier: 1 | 2 = 2
): BetaMode2Card {
  const profile = STARTER_CHARACTER_WORLDS[entry.characterId];
  // Prefer a hand-crafted scene-matched Mode 2 card in Tier 2 (full dialogue) when available
  // (only if it blanks the requested forcedTargetChar when specified)
  const curatedMatch =
    sentenceTier === 2
      ? BETA_MODE2_CARDS.find(
          (c) =>
            c.speakerName.toLowerCase() === profile.name.toLowerCase() &&
            c.featuredWord === entry.word &&
            (!entry.forcedTargetChar || c.targetChar === entry.forcedTargetChar)
        )
      : undefined;
  if (curatedMatch && !r2LiveKeys?.size) {
    const curatedAudit = curatedMatch.sceneKey ? SCENE_VISUAL_AUDIT[curatedMatch.sceneKey] : null;
    return {
      ...curatedMatch,
      visualTags: curatedMatch.visualTags ?? (curatedAudit ? curatedAudit.visibleObjects.slice(0, 4) : []),
      visualAuditSummary:
        curatedMatch.visualAuditSummary ??
        (curatedAudit ? `Verified scene match · ${curatedAudit.title}` : null),
      sentencePatternId: curatedMatch.sentencePatternId ?? `curated:${curatedMatch.id}`,
    };
  }

  const visualMatch = findVerifiedVisualScene(
    entry.characterId,
    entry.word,
    entry.meaning,
    seed,
    r2LiveKeys,
    entry.pillar
  );

  // Choose the target kanji: honor explicit forcedTargetChar first (Full Jōyō Mode 2/2.5),
  // otherwise prefer an expansion kanji if present to highlight the frontier!
  const kanjiChars = entry.kanjiChars;
  const targetChar =
    (entry.forcedTargetChar && entry.word.includes(entry.forcedTargetChar)
      ? entry.forcedTargetChar
      : null) ||
    kanjiChars.find((ch) => Boolean(EXPANSION_KANJI_BY_CHAR[ch])) ||
    kanjiChars[0] ||
    entry.word[0];

  const targetInfo = getUnifiedKanjiSummary(targetChar);
  const wordIndex = Math.max(0, entry.word.indexOf(targetChar));
  const beforeWordPart = wordIndex > 0 ? entry.word.slice(0, wordIndex) : '';
  const afterWordPart = entry.word.slice(wordIndex + 1);

  const aligned = alignCompoundWordReadings(entry.word, entry.reading, wordIndex);

  const wordTokens = (chunkId: number): BetaSentenceToken[] => {
    const out: BetaSentenceToken[] = [];
    if (beforeWordPart) {
      out.push({
        kanjiForm: beforeWordPart,
        hiragana: aligned.beforeHira,
        romaji: aligned.beforeRomaji,
        gloss: 'Visible half of the compound word',
        chunk: chunkId,
      });
    }
    out.push({
      kanjiForm: targetChar,
      hiragana: aligned.targetHira,
      romaji: aligned.targetRomaji,
      gloss: `${targetInfo?.meaning || entry.meaning} (in ${entry.word} = ${entry.meaning})`,
      isBlank: true,
      chunk: chunkId,
    });
    if (afterWordPart) {
      out.push({
        kanjiForm: afterWordPart,
        hiragana: aligned.afterHira,
        romaji: aligned.afterRomaji,
        gloss: 'Visible half of the compound word',
        chunk: chunkId,
      });
    }
    return out;
  };

  const sentenceInput = {
    id: entry.id,
    characterId: entry.characterId,
    word: entry.word,
    reading: entry.reading,
    meaning: entry.meaning,
    pillar: entry.pillar,
  };

  const baselineResult =
    sentenceTier === 1
      ? buildBaselineHeroineSentence({
          entry: sentenceInput,
          wordTokens,
          audit: visualMatch.audit,
          seed,
        })
      : null;

  const builtSentence = baselineResult
    ? {
        casual: baselineResult.casual,
        polite: baselineResult.polite,
        patternId: baselineResult.patternId,
      }
    : buildDiverseHeroineSentence({
        entry: sentenceInput,
        wordTokens,
        audit: visualMatch.audit,
        seed,
      });

  const isExpansion = Boolean(EXPANSION_KANJI_BY_CHAR[targetChar]);
  const pillarSpec = profile.pillars.find((p) => p.id === entry.pillar);
  const pillarLabel = pillarSpec?.label ?? entry.pillar.toUpperCase();
  const hasVerifiedScene = Boolean(
    (visualMatch.sceneKey && visualMatch.matchedScene && visualMatch.audit) ||
      (visualMatch.r2ImageUrl && visualMatch.matchedScene)
  );
  const matchedTitle = visualMatch.audit?.title ?? visualMatch.matchedScene?.title ?? null;

  return {
    id: `world-${entry.id}`,
    sceneKey: visualMatch.sceneKey,
    r2ImageUrl: hasVerifiedScene ? visualMatch.r2ImageUrl : undefined,
    r2ObjectKey: hasVerifiedScene ? visualMatch.matchedScene?.r2ObjectKey : undefined,
    sceneLabel: hasVerifiedScene && matchedTitle
      ? `${matchedTitle} (${pillarLabel})`
      : `${profile.name} · ${pillarLabel} (Text Context)`,
    artStyle: hasVerifiedScene ? 'Lo-Fi Pixel Art' : 'Text-Only Context',
    visualTags: hasVerifiedScene ? visualMatch.matchedTags.slice(0, 5) : [],
    visualAuditSummary: hasVerifiedScene && matchedTitle
      ? `Verified visual match · ${matchedTitle}`
      : null,
    sentencePatternId: builtSentence.patternId,
    speakerName: profile.name,
    speakerJp: profile.jpName,
    speakerAccent: profile.accentHex,
    atmosphere:
      visualMatch.audit?.weather === 'rain'
        ? 'rain'
        : visualMatch.matchedScene?.lighting === 'sunset'
          ? 'fireflies'
          : 'lantern',
    targetChar,
    targetReading: aligned.targetHira || targetInfo?.reading || entry.reading,
    targetMeaning: targetInfo?.meaning || entry.meaning,
    featuredWord: entry.word,
    featuredWordReading: entry.reading,
    featuredWordMeaning: entry.meaning,
    forgedHookDemo: false,
    hookBannerText: `${profile.name} · ${pillarLabel} · ${isExpansion ? 'Frontier Kanji' : 'Core Kanji'}`,
    hint: `Used in ${entry.word} (${entry.reading}) meaning "${entry.meaning}" — ${profile.name}'s ${pillarLabel} vocabulary.`,
    choices: buildChoicesForChar(targetChar, seed),
    variants: {
      casual: builtSentence.casual,
      polite: builtSentence.polite,
    },
  };
}

export interface HeroineSentenceVisualRecord {
  characterId: StarterCharacterId;
  wordId: string;
  word: string;
  reading: string;
  meaning: string;
  pillar: string;
  pos: WordPos | 'curated';
  sceneKey: BetaSceneKey | null;
  sceneTitle: string | null;
  matchedVisualTags: string[];
  sentencePatternId: string;
  casualSentenceJp: string;
  casualSentenceEn: string;
  politeSentenceJp: string;
  politeSentenceEn: string;
}

/**
 * Produces the complete verified mapping database linking each heroine,
 * vocabulary term, diverse voice-tailored sentences (casual & polite),
 * and its strictly verified matching image asset (or `null` when pictureless).
 */
export function getHeroineSentenceVisualMapping(
  characterId?: StarterCharacterId,
  seed = 1
): HeroineSentenceVisualRecord[] {
  const words = characterId ? CHARACTER_WORD_BANKS[characterId] : ALL_STARTER_WORDS;
  return words.map((entry) => {
    const card = buildCharacterWordMode2Card(entry, seed);
    const audit = card.sceneKey ? SCENE_VISUAL_AUDIT[card.sceneKey] : null;
    return {
      characterId: entry.characterId,
      wordId: entry.id,
      word: entry.word,
      reading: entry.reading,
      meaning: entry.meaning,
      pillar: entry.pillar,
      pos: card.sentencePatternId?.startsWith('curated:')
        ? 'curated'
        : (card.sentencePatternId?.includes('-v-')
            ? 'verb'
            : card.sentencePatternId?.includes('-iadj-')
              ? 'i_adj'
              : card.sentencePatternId?.includes('-naadj-')
                ? 'na_adj'
                : card.sentencePatternId?.includes('-time-')
                  ? 'time'
                  : 'noun'),
      sceneKey: card.sceneKey,
      sceneTitle: audit?.title ?? null,
      matchedVisualTags: card.visualTags ?? [],
      sentencePatternId: card.sentencePatternId ?? 'unknown',
      casualSentenceJp: card.variants.casual.fullNative,
      casualSentenceEn: card.variants.casual.english,
      politeSentenceJp: card.variants.polite.fullNative,
      politeSentenceEn: card.variants.polite.english,
    };
  });
}
