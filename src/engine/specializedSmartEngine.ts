import { BETA_MODE2_CARDS, BetaMode2Card } from '../data/betaMode2Mock';
import { ALL_KANJI } from '../data/kanjiCatalog';
import {
  ALL_STARTER_WORDS,
  buildCharacterWordMode2Card,
} from '../data/characterWorlds/characterWorlds';
import {
  DEFAULT_SCENE_FALLBACK_GRADIENT,
  getSceneAsset,
} from '../data/characterWorlds/sceneAssetRegistry';
import { buildSimpleSpecializedSentence } from '../data/sentenceEngine';
import {
  ContextSentence,
  KanjiCategory,
  KanjiEntry,
  KanjiProgress,
  SentenceToken,
} from '../types/kanji';
import { cleanReading, kanaToRomaji, katakanaToHiragana } from '../utils/japanese';
import { evaluateMode1KanjiPsychometrics } from './mode1SmartEngine';
import { evaluateKanjiPsychometrics, MODE2_PSYCHOMETRIC_CONFIG } from './mode2Psychometrics';
import { shuffleArray } from './scheduler';

export type SpecializedDifficulty = 'guided' | 'adaptive' | 'blitz';
export type SpecializedGridSize = 10 | 12;

export interface SpecializedSessionConfig {
  batchSize: number; // 5 | 8 | 10
  difficulty: SpecializedDifficulty;
  gridSize: SpecializedGridSize;
  includeSituationPhase: boolean;
  showRomaji: boolean;
}

export const DEFAULT_SPECIALIZED_CONFIG: SpecializedSessionConfig = {
  batchSize: 8,
  difficulty: 'adaptive',
  gridSize: 10,
  includeSituationPhase: true,
  showRomaji: true,
};

const SPECIALIZED_PREFS_KEY = 'kurogane_specialized_prefs_v2';

export function loadSpecializedPrefs(): SpecializedSessionConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_SPECIALIZED_CONFIG;
    }
    const raw = window.localStorage.getItem(SPECIALIZED_PREFS_KEY);
    if (!raw) return DEFAULT_SPECIALIZED_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SpecializedSessionConfig>;
    const batchSize =
      parsed.batchSize === 5 || parsed.batchSize === 8 || parsed.batchSize === 10
        ? parsed.batchSize
        : DEFAULT_SPECIALIZED_CONFIG.batchSize;
    const difficulty: SpecializedDifficulty =
      parsed.difficulty === 'guided' ||
      parsed.difficulty === 'adaptive' ||
      parsed.difficulty === 'blitz'
        ? parsed.difficulty
        : DEFAULT_SPECIALIZED_CONFIG.difficulty;
    const gridSize: SpecializedGridSize = parsed.gridSize === 12 ? 12 : 10;
    return {
      batchSize,
      difficulty,
      gridSize,
      includeSituationPhase:
        typeof parsed.includeSituationPhase === 'boolean' ? parsed.includeSituationPhase : true,
      showRomaji: typeof parsed.showRomaji === 'boolean' ? parsed.showRomaji : true,
    };
  } catch {
    return DEFAULT_SPECIALIZED_CONFIG;
  }
}

export function saveSpecializedPrefs(cfg: SpecializedSessionConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SPECIALIZED_PREFS_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

export function getSpecializedDurationSec(difficulty: SpecializedDifficulty): number {
  if (difficulty === 'guided') return 16;
  if (difficulty === 'blitz') return 9;
  return 12;
}

export function getSpecializedMaxAttempts(difficulty: SpecializedDifficulty): number {
  return difficulty === 'blitz' ? 2 : 3;
}

export interface SpecializedSituationAnchor {
  /** Whether sourced directly from a Mode 2 curated card, Mode 2 world word, or missing-scene fallback */
  sourceTier: 'mode2_curated' | 'mode2_world' | 'mode2_missing';
  sourceBadge: string;
  /** True ONLY when an actual matching Mode 2 R2 scene artwork card exists for this kanji */
  hasRealScene: boolean;
  /** Real Cloudflare R2 scene artwork URL when matched, or null when no matching scene exists yet */
  sceneImageUrl: string | null;
  /** Clear explanation shown whenever this struggling kanji has no matching Mode 2 scene yet */
  missingSceneReason: string | null;
  /** Real Mode 2 situational setting title (stripped of character names/banter) */
  situationTitle: string;
  /** Atmospheric mood */
  atmosphere: 'fireflies' | 'rain' | 'fireworks' | 'steam' | 'lantern';
  /** Ambient fallback gradient */
  ambientGradient: string;
  accentHex: string;
  /** Featured compound word & gloss */
  featuredWord: string;
  featuredReading: string;
  featuredMeaning: string;
  /** Concise situational context note */
  situationalCue: string;
  /** ContextSentence ready for JapaneseSentenceView in both Phase 1 (revealed) and Phase 2 (blanked!) */
  sentence: ContextSentence;
}

interface SettingTemplate {
  title: string;
  atmosphere: SpecializedSituationAnchor['atmosphere'];
  gradient: string;
  accentHex: string;
  cue: string;
}

const CATEGORY_MODE2_SETTINGS: Record<KanjiCategory, SettingTemplate[]> = {
  'Daily Life': [
    {
      title: 'Late-Night Ramen Counter',
      atmosphere: 'steam',
      gradient: 'linear-gradient(135deg, #1d1510 0%, #2e2017 55%, #161d2b 100%)',
      accentHex: '#fbbf24',
      cue: 'Everyday Japanese counter & neighborhood conversation.',
    },
    {
      title: 'Midnight Konbini Glow',
      atmosphere: 'lantern',
      gradient: 'linear-gradient(135deg, #161c2a 0%, #2b211b 55%, #131926 100%)',
      accentHex: '#38bdf8',
      cue: 'Everyday signage, packaging, and late-night errands.',
    },
    {
      title: 'Morning Tea Window Seat',
      atmosphere: 'steam',
      gradient: 'linear-gradient(135deg, #2b1d15 0%, #442b1d 55%, #1a1e29 100%)',
      accentHex: '#f59e0b',
      cue: 'Warm morning café routine and tactile daily objects.',
    },
  ],
  'Nature & Time': [
    {
      title: 'Twilight Shinto Shrine Steps',
      atmosphere: 'fireflies',
      gradient: 'linear-gradient(135deg, #131c33 0%, #24192a 55%, #3a2318 100%)',
      accentHex: '#f5d076',
      cue: 'Seasonal light, natural elements, and passing hours.',
    },
    {
      title: 'Rainy Window Blinds at Dusk',
      atmosphere: 'rain',
      gradient: 'linear-gradient(135deg, #0b1222 0%, #17253d 55%, #29231a 100%)',
      accentHex: '#7dd3fc',
      cue: 'Weather, water, sky, and quiet seasonal transitions.',
    },
    {
      title: 'Summer River Fireworks',
      atmosphere: 'fireworks',
      gradient: 'linear-gradient(135deg, #0d1630 0%, #1d2242 55%, #3d2424 100%)',
      accentHex: '#fb7185',
      cue: 'Night sky, illumination, and vivid natural motion.',
    },
  ],
  'People & Body': [
    {
      title: 'After-School Sunset Classroom',
      atmosphere: 'lantern',
      gradient: 'linear-gradient(135deg, #2b1a2e 0%, #522a2a 55%, #7a4526 100%)',
      accentHex: '#fb923c',
      cue: 'Human actions, expressions, and shared school-day scenes.',
    },
    {
      title: 'Sunset Station Platform',
      atmosphere: 'lantern',
      gradient: 'linear-gradient(135deg, #3d2119 0%, #663520 55%, #222638 100%)',
      accentHex: '#fbbf24',
      cue: 'Commuters, meetings, and everyday human gestures.',
    },
  ],
  'Emotion & Mind': [
    {
      title: 'Quiet Rooftop Stargazing',
      atmosphere: 'fireflies',
      gradient: 'linear-gradient(135deg, #0b1124 0%, #172342 55%, #1a1932 100%)',
      accentHex: '#a78bfa',
      cue: 'Inner thought, memory, intention, and emotional clarity.',
    },
    {
      title: 'Rainy Kissaten Velvet Booth',
      atmosphere: 'rain',
      gradient: 'linear-gradient(135deg, #1b1424 0%, #2c1d32 55%, #151a28 100%)',
      accentHex: '#f472b6',
      cue: 'Reflective dialogue, mood, and honest nuance.',
    },
  ],
  'Society & World': [
    {
      title: 'Shibuya Dusk Crossing',
      atmosphere: 'lantern',
      gradient: 'linear-gradient(135deg, #18233a 0%, #3a243d 55%, #1a2130 100%)',
      accentHex: '#38bdf8',
      cue: 'City transit, public places, and social rules.',
    },
    {
      title: 'Library Stack & Chalkboard',
      atmosphere: 'steam',
      gradient: 'linear-gradient(135deg, #241b16 0%, #3d2c20 55%, #19212a 100%)',
      accentHex: '#34d399',
      cue: 'Study, systems, records, and structured knowledge.',
    },
  ],
  'Motion & Craft': [
    {
      title: 'Midnight Desk Hardware Forge',
      atmosphere: 'steam',
      gradient: 'linear-gradient(135deg, #0c1220 0%, #17243d 55%, #121521 100%)',
      accentHex: '#22d3ee',
      cue: 'Precision action, building, moving, and shaping.',
    },
    {
      title: 'Seaside Express Train Ride',
      atmosphere: 'lantern',
      gradient: 'linear-gradient(135deg, #12374f 0%, #1f4c45 55%, #3d2a24 100%)',
      accentHex: '#34d399',
      cue: 'Movement, direction, momentum, and travel.',
    },
  ],
  'Anime & Action': [
    {
      title: 'Akihabara Neon Arcade',
      atmosphere: 'fireworks',
      gradient: 'linear-gradient(135deg, #191233 0%, #331947 55%, #13223b 100%)',
      accentHex: '#e879f9',
      cue: 'High-impact drama, rivalry, speed, and decisive action.',
    },
    {
      title: 'Summer Festival Lantern Path',
      atmosphere: 'fireworks',
      gradient: 'linear-gradient(135deg, #121836 0%, #3d2140 55%, #5e2c22 100%)',
      accentHex: '#fb7185',
      cue: 'Vivid anime dialogue and energetic narrative scenes.',
    },
  ],
  'Fantasy & Sci-Fi': [
    {
      title: '2 AM Dual-Monitor Terminal',
      atmosphere: 'fireflies',
      gradient: 'linear-gradient(135deg, #0b1120 0%, #162238 55%, #1d1533 100%)',
      accentHex: '#c084fc',
      cue: 'Lore, systems, cosmic scale, and arcane phenomena.',
    },
    {
      title: 'Snowy Lantern Shrine Precinct',
      atmosphere: 'fireflies',
      gradient: 'linear-gradient(135deg, #162038 0%, #263452 55%, #2f2524 100%)',
      accentHex: '#7dd3fc',
      cue: 'Mythic imagery, contrast, and atmospheric storytelling.',
    },
  ],
};

function stripHeroineNames(label: string): string {
  return label
    .replace(/\b(Kuroha|Hina|Shiori)(?:'s)?\b/gi, '')
    .replace(/[·•]\s*$/g, '')
    .replace(/^\s*[·•]\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

let kanjiLookupCache: Map<string, KanjiEntry> | null = null;
function getKanjiLookup(): Map<string, KanjiEntry> {
  if (!kanjiLookupCache) {
    kanjiLookupCache = new Map(ALL_KANJI.map((k) => [k.char, k]));
  }
  return kanjiLookupCache;
}

/**
 * Splits a multi-character compound token (e.g. `専門用語` / `せんもんようご`)
 * into per-character readings by greedily aligning each character against the
 * compound's hiragana reading, falling back cleanly to each kanji's catalog reading.
 */
function inferCompoundCharReadings(chars: string[], fullHiragana: string): string[] {
  const hira = katakanaToHiragana(fullHiragana || '').trim();
  const lookup = getKanjiLookup();
  const readings = new Array<string>(chars.length).fill('');
  let cursor = 0;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    // Kana characters map directly to themselves
    if (/^[\u3040-\u30ffー]$/.test(ch)) {
      const chHira = katakanaToHiragana(ch);
      readings[i] = chHira;
      if (hira.startsWith(chHira, cursor)) {
        cursor += chHira.length;
      }
      continue;
    }

    const entry = lookup.get(ch);
    const candidates = entry
      ? [...entry.on, ...entry.kun]
          .map((r) => katakanaToHiragana(cleanReading(r)).replace(/\..*$/, '').replace(/-.*$/, ''))
          .filter((r) => r.length > 0)
      : [];

    // Try matching at exact cursor first (including rendaku/sokuon variants like っ/濁点)
    let matched = '';
    const remaining = hira.slice(cursor);
    const sorted = [...new Set(candidates)].sort((a, b) => b.length - a.length);
    for (const cand of sorted) {
      if (remaining.startsWith(cand)) {
        matched = cand;
        cursor += cand.length;
        break;
      }
    }

    // If not matched at exact cursor, try matching anywhere in the remaining slice near cursor
    if (!matched && remaining.length > 0) {
      for (const cand of sorted) {
        const pos = remaining.indexOf(cand);
        if (pos >= 0 && pos <= 2) {
          matched = remaining.slice(0, pos + cand.length);
          cursor += pos + cand.length;
          break;
        }
      }
    }

    // Final single-char fallback: if last char, take remaining hiragana slice; otherwise catalog primary reading
    if (!matched) {
      if (i === chars.length - 1 && cursor < hira.length) {
        matched = hira.slice(cursor);
        cursor = hira.length;
      } else if (sorted.length > 0) {
        matched = sorted[0];
      }
    }

    readings[i] = matched;
  }

  return readings;
}

function convertBetaCardToContextSentence(
  card: BetaMode2Card,
  kanji: KanjiEntry
): ContextSentence {
  const variant = card.variants.casual ?? card.variants.polite;
  const tokens: SentenceToken[] = [];
  let blanked = false;

  for (const tok of variant.tokens) {
    if (card.targetChar === kanji.char && tok.isBlank) {
      tokens.push({
        text: tok.kanjiForm,
        reading: tok.hiragana,
        romaji: tok.romaji,
        isBlank: true,
        isKanji: false,
        isPunct: false,
      });
      blanked = true;
      continue;
    }

    // If rescuing another kanji inside the featured word (e.g. 門 inside 専門用語), split and blank ONLY kanji.char
    // while preserving real contextual readings for every sibling kanji!
    if (!blanked && tok.kanjiForm.includes(kanji.char)) {
      const chars = Array.from(tok.kanjiForm);
      if (chars.length === 1) {
        tokens.push({
          text: tok.kanjiForm,
          reading: tok.hiragana,
          romaji: tok.romaji,
          isBlank: true,
          isKanji: false,
          isPunct: false,
        });
      } else {
        const charReadings = inferCompoundCharReadings(chars, tok.hiragana);
        for (let ci = 0; ci < chars.length; ci++) {
          const ch = chars[ci];
          const charReading = charReadings[ci] || '';
          if (!blanked && ch === kanji.char) {
            tokens.push({
              text: ch,
              reading: charReading || cleanReading(kanji.on[0] || kanji.kun[0] || tok.hiragana),
              isBlank: true,
              isKanji: false,
              isPunct: false,
            });
            blanked = true;
          } else {
            tokens.push({
              text: ch,
              reading: charReading,
              isBlank: false,
              isKanji: /[\u4e00-\u9faf]/.test(ch),
              isPunct: false,
            });
          }
        }
      }
      blanked = true;
      continue;
    }

    tokens.push({
      text: tok.kanjiForm,
      reading: tok.hiragana,
      romaji: tok.romaji,
      isBlank: false,
      isKanji: !tok.isPunct && /[\u4e00-\u9faf]/.test(tok.kanjiForm),
      isPunct: Boolean(tok.isPunct),
    });
  }

  if (!blanked) {
    return buildSimpleSpecializedSentence(kanji);
  }

  const spacedFullRomaji = variant.tokens
    .filter((t) => !t.isPunct)
    .map((t) => (t.romaji && t.romaji.trim()) || kanaToRomaji(t.hiragana))
    .filter(Boolean)
    .join(' ');

  return {
    id: `spec_m2_${card.id}_${kanji.char}`,
    kanjiChar: kanji.char,
    tokens,
    fullJapanese: variant.fullNative,
    fullHiragana: variant.fullHiragana,
    fullRomaji: spacedFullRomaji || kanaToRomaji(variant.fullHiragana),
    english: variant.english,
    targetReading: card.targetChar === kanji.char ? card.targetReading : kanji.kun[0] || kanji.on[0] || '',
    featuredWord: card.featuredWord,
    featuredWordEnglish: card.featuredWordMeaning,
    hint: `${card.featuredWord} (${card.featuredWordReading}) — ${card.featuredWordMeaning}`,
  };
}

// Fast lookup maps built once lazily (checks BOTH exact targetChar AND featuredWord contains kanji)
let curatedByCharCache: Map<string, BetaMode2Card> | null = null;
function getCuratedCardForKanji(char: string): BetaMode2Card | null {
  if (!curatedByCharCache) {
    curatedByCharCache = new Map();
    // Pass 1: exact targetChar with real scene image
    for (const c of BETA_MODE2_CARDS) {
      if (!curatedByCharCache.has(c.targetChar) && (c.r2ImageUrl || getSceneAsset(c.sceneKey)?.image)) {
        curatedByCharCache.set(c.targetChar, c);
      }
    }
    // Pass 2: featuredWord contains char with real scene image
    for (const c of BETA_MODE2_CARDS) {
      if (!(c.r2ImageUrl || getSceneAsset(c.sceneKey)?.image)) continue;
      for (const ch of Array.from(c.featuredWord)) {
        if (!curatedByCharCache.has(ch) && /[\u4e00-\u9faf]/.test(ch)) {
          curatedByCharCache.set(ch, c);
        }
      }
    }
  }
  return curatedByCharCache.get(char) ?? null;
}

/** Fast check used to prioritize struggling kanji that already have a real matching Mode 2 picture! */
const hasRealSceneCache = new Map<string, boolean>();
export function kanjiHasRealMode2Scene(kanji: KanjiEntry): boolean {
  const cached = hasRealSceneCache.get(kanji.char);
  if (cached !== undefined) return cached;
  const anchor = buildSpecializedSituationAnchor(kanji);
  hasRealSceneCache.set(kanji.char, anchor.hasRealScene);
  return anchor.hasRealScene;
}

/**
 * Ties a failing kanji to a real Mode 2 Japanese situation & scene card (no girl chibi/dialogue).
 * Explicitly reports `hasRealScene: false` + `missingSceneReason` whenever no matching scene card exists yet!
 */
export function buildSpecializedSituationAnchor(kanji: KanjiEntry): SpecializedSituationAnchor {
  // Tier 1: Exact match in Mode 2's 152 curated situational cards
  const curated = getCuratedCardForKanji(kanji.char);
  if (curated) {
    const asset = getSceneAsset(curated.sceneKey);
    const sceneImageUrl = curated.r2ImageUrl || asset?.image || null;
    const cleanTitle = stripHeroineNames(curated.sceneLabel) || 'Mode 2 Situational Scene';
    const sentence = convertBetaCardToContextSentence(curated, kanji);
    return {
      sourceTier: 'mode2_curated',
      sourceBadge: sceneImageUrl ? 'Mode 2 Scene Card' : 'Mode 2 Text Context (No Scene Art)',
      hasRealScene: Boolean(sceneImageUrl),
      sceneImageUrl,
      missingSceneReason: sceneImageUrl
        ? null
        : `Mode 2 card exists for 「${kanji.char}」, but no scene artwork is linked yet.`,
      situationTitle: cleanTitle,
      atmosphere: curated.atmosphere,
      ambientGradient: asset?.fallbackGradient ?? DEFAULT_SCENE_FALLBACK_GRADIENT,
      accentHex: '#38bdf8',
      featuredWord: curated.featuredWord,
      featuredReading: curated.featuredWordReading,
      featuredMeaning: curated.featuredWordMeaning,
      situationalCue:
        curated.variants.casual?.nuanceNote ||
        `Anchor 「${kanji.char}」 inside "${curated.featuredWord}" (${curated.featuredWordMeaning}) from this Mode 2 situation.`,
      sentence,
    };
  }

  // Tier 2: Match in Mode 2's 1,500-word Starter Worlds — prefer entries WITH a real R2 scene image!
  const worldCandidates = ALL_STARTER_WORDS.filter((w) => w.kanjiChars.includes(kanji.char));
  let bestWithScene: { built: BetaMode2Card; imageUrl: string; gradient: string } | null = null;
  let bestNoScene: { built: BetaMode2Card; gradient: string } | null = null;

  // Prefer words where kanji.char is primary first, then any compound containing kanji.char that has a real picture!
  const sortedWorldCandidates = [...worldCandidates].sort(
    (a, b) => (a.kanjiChars[0] === kanji.char ? -1 : 1) - (b.kanjiChars[0] === kanji.char ? -1 : 1)
  );

  for (const w of sortedWorldCandidates) {
    const built = buildCharacterWordMode2Card(w, 0);
    const asset = getSceneAsset(built.sceneKey);
    const imageUrl = built.r2ImageUrl || asset?.image || null;
    const gradient = asset?.fallbackGradient ?? DEFAULT_SCENE_FALLBACK_GRADIENT;
    if (imageUrl) {
      bestWithScene = { built, imageUrl, gradient };
      break;
    }
    if (!bestNoScene) {
      bestNoScene = { built, gradient };
    }
  }

  if (bestWithScene) {
    const { built, imageUrl, gradient } = bestWithScene;
    const cleanTitle = stripHeroineNames(built.sceneLabel) || 'Mode 2 World Scene';
    const sentence = convertBetaCardToContextSentence(built, kanji);
    return {
      sourceTier: 'mode2_world',
      sourceBadge: 'Mode 2 Scene Card',
      hasRealScene: true,
      sceneImageUrl: imageUrl,
      missingSceneReason: null,
      situationTitle: cleanTitle,
      atmosphere: built.atmosphere,
      ambientGradient: gradient,
      accentHex: '#a78bfa',
      featuredWord: built.featuredWord,
      featuredReading: built.featuredWordReading,
      featuredMeaning: built.featuredWordMeaning,
      situationalCue: `Real Mode 2 situational word: ${built.featuredWord} (${built.featuredWordReading}) — "${built.featuredWordMeaning}".`,
      sentence,
    };
  }

  if (bestNoScene) {
    const { built, gradient } = bestNoScene;
    const cleanTitle = stripHeroineNames(built.sceneLabel) || 'Mode 2 Text Context';
    const sentence = convertBetaCardToContextSentence(built, kanji);
    return {
      sourceTier: 'mode2_world',
      sourceBadge: 'No Scene Card Yet · Text Context',
      hasRealScene: false,
      sceneImageUrl: null,
      missingSceneReason: `「${kanji.char}」 (${built.featuredWord}) has a Mode 2 word sentence, but no matching scene card image exists yet.`,
      situationTitle: cleanTitle,
      atmosphere: built.atmosphere,
      ambientGradient: gradient,
      accentHex: '#fbbf24',
      featuredWord: built.featuredWord,
      featuredReading: built.featuredWordReading,
      featuredMeaning: built.featuredWordMeaning,
      situationalCue: `Mode 2 word context (no scene art yet): ${built.featuredWord} (${built.featuredWordReading}) — "${built.featuredWordMeaning}".`,
      sentence,
    };
  }

  // Tier 3: Honest fallback when NO Mode 2 word or scene exists yet for this kanji
  const list = CATEGORY_MODE2_SETTINGS[kanji.category] ?? CATEGORY_MODE2_SETTINGS['Daily Life'];
  const setting = list[kanji.id % list.length];
  const sentence = buildSimpleSpecializedSentence(kanji);

  return {
    sourceTier: 'mode2_missing',
    sourceBadge: 'No Matching Mode 2 Scene Yet',
    hasRealScene: false,
    sceneImageUrl: null,
    missingSceneReason: `No Mode 2 scenario or scene card exists yet for 「${kanji.char}」 (${kanji.meaning}). Using sentence context fallback.`,
    situationTitle: `${setting.title} (No Scene Art Yet)`,
    atmosphere: setting.atmosphere,
    ambientGradient: setting.gradient,
    accentHex: '#fb7185',
    featuredWord: sentence.featuredWord,
    featuredReading: kanji.examples[0]?.reading || sentence.targetReading,
    featuredMeaning: sentence.featuredWordEnglish,
    situationalCue: `No Mode 2 scene exists yet for 「${kanji.char}」 — anchor it via 「${sentence.featuredWord}」 (${sentence.featuredWordEnglish}).`,
    sentence,
  };
}

/**
 * Builds a 10-tile or 12-tile unrelated high-contrast Kanji grid for Specialized Sprint.
 */
export function buildSpecializedGridScaled(
  target: KanjiEntry,
  allKanji: KanjiEntry[],
  gridSize: SpecializedGridSize = 10,
  rng: () => number = Math.random
): KanjiEntry[] {
  const neededDistractors = Math.max(5, gridSize - 1);
  const targetWords = new Set(
    [target.meaning, ...target.altMeanings]
      .join(' ')
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2)
  );
  const targetReadings = new Set(
    [...target.kun, ...target.on].map((r) => katakanaToHiragana(cleanReading(r)))
  );

  const unrelatedPool = shuffleArray(
    allKanji.filter((k) => {
      if (k.char === target.char) return false;
      if (k.category === target.category) return false;
      const candWords = [k.meaning, ...k.altMeanings]
        .join(' ')
        .toLowerCase()
        .split(/[^a-z]+/);
      if (candWords.some((w) => targetWords.has(w))) return false;
      const candReadings = [...k.kun, ...k.on].map((r) => katakanaToHiragana(cleanReading(r)));
      if (candReadings.some((r) => r && targetReadings.has(r))) return false;
      return true;
    }),
    rng
  );

  const chosen: KanjiEntry[] = [];
  const usedChars = new Set<string>([target.char]);
  const usedCategories = new Map<string, number>();

  for (const cand of unrelatedPool) {
    if (chosen.length >= neededDistractors) break;
    const catCount = usedCategories.get(cand.category) ?? 0;
    if (catCount < 2) {
      chosen.push(cand);
      usedChars.add(cand.char);
      usedCategories.set(cand.category, catCount + 1);
    }
  }

  if (chosen.length < neededDistractors) {
    for (const cand of shuffleArray(allKanji, rng)) {
      if (chosen.length >= neededDistractors) break;
      if (!usedChars.has(cand.char)) {
        chosen.push(cand);
        usedChars.add(cand.char);
      }
    }
  }

  return shuffleArray([target, ...chosen.slice(0, neededDistractors)], rng);
}

export interface SpecializedPsychometricEval {
  baseScore: number; // 0..100 (0 on timeout/loss)
  speedBonus: number; // 0..25 (ONLY on 1st-try clean locks)
  totalScore: number; // baseScore + speedBonus
  maxScore: number; // 125
  xpEarned: number;
  lost: boolean;
  timedOut: boolean;
  isFastSolve: boolean;
  label: string;
  tier: 'perfect' | 'great' | 'good' | 'recover' | 'skipped';
}

export function evaluateSpecializedPsychometricRound(params: {
  remainingSec: number;
  totalSec: number;
  wrongTaps: number;
  timedOut: boolean;
  difficulty: SpecializedDifficulty;
  gridSize: SpecializedGridSize;
  dailyStreak: number;
}): SpecializedPsychometricEval {
  const maxAttempts = getSpecializedMaxAttempts(params.difficulty);
  const lost = params.timedOut || params.wrongTaps >= maxAttempts;

  if (lost) {
    return {
      baseScore: 0,
      speedBonus: 0,
      totalScore: 0,
      maxScore: 125,
      xpEarned: 0,
      lost: true,
      timedOut: params.timedOut,
      isFastSolve: false,
      label: params.timedOut ? 'Time Expired · 0 pts' : `Lost · ${maxAttempts} Misses`,
      tier: 'skipped',
    };
  }

  const ratio =
    params.totalSec > 0 ? Math.max(0, Math.min(1, params.remainingSec / params.totalSec)) : 0;
  const baseScore =
    maxAttempts === 2
      ? params.wrongTaps === 0
        ? 100
        : 65
      : params.wrongTaps === 0
        ? 100
        : params.wrongTaps === 1
          ? 70
          : 42;

  const speedBonus = params.wrongTaps === 0 ? Math.round(ratio * 25) : 0;
  const isFastSolve = params.wrongTaps === 0 && ratio >= 0.52;
  const totalScore = baseScore + speedBonus;

  const gridMult = params.gridSize === 12 ? 1.2 : 1.0;
  const diffMult = params.difficulty === 'blitz' ? 1.35 : params.difficulty === 'guided' ? 0.92 : 1.0;
  const streakMult =
    params.dailyStreak >= 2 ? 1 + Math.min(0.35, (params.dailyStreak - 1) * 0.05) : 1;
  const rawXp = (Math.round((baseScore / 100) * 46) + (isFastSolve ? 16 : 0)) * gridMult * diffMult * streakMult;
  const xpEarned = Math.max(10, Math.round(rawXp));

  let label = params.wrongTaps === 1 ? 'Recovered Lock' : 'Clutch Rescue';
  let tier: SpecializedPsychometricEval['tier'] = params.wrongTaps === 1 ? 'good' : 'recover';

  if (params.wrongTaps === 0) {
    if (ratio >= 0.68) {
      label = 'Lightning Redemption';
      tier = 'perfect';
    } else if (ratio >= 0.42) {
      label = 'Swift Lock-In';
      tier = 'perfect';
    } else {
      label = 'Clean Rescue';
      tier = 'great';
    }
  }

  return {
    baseScore,
    speedBonus,
    totalScore,
    maxScore: 125,
    xpEarned,
    lost: false,
    timedOut: false,
    isFastSolve,
    label,
    tier,
  };
}

/** Unified failure diagnostic pill text for any struggling kanji (pulls worst of Mode 1 & Mode 2). */
export function getUnifiedFailureDiagnostic(progress?: KanjiProgress): {
  recallPct: number;
  ewmaMisses: number;
  stabilityDays: number;
  sourceLabel: string;
  accentHex: string;
} {
  const m1 = evaluateMode1KanjiPsychometrics(progress);
  const m2 = evaluateKanjiPsychometrics(progress);

  if (!progress || (progress.seenCount === 0 && progress.mode2Attempts === 0)) {
    return {
      recallPct: 50,
      ewmaMisses: 0,
      stabilityDays: MODE2_PSYCHOMETRIC_CONFIG.initialStabilityDays,
      sourceLabel: 'Focus Kanji',
      accentHex: '#f59e0b',
    };
  }

  const useM2 = progress.mode2Attempts > 0 && (progress.seenCount === 0 || m2.posteriorRecall < m1.posteriorRecall);
  const active = useM2 ? m2 : m1;
  return {
    recallPct: active.recallPct,
    ewmaMisses: active.ewmaMisses,
    stabilityDays: active.stabilityDays,
    sourceLabel: useM2 ? 'Mode 2 Flagged' : 'Mode 1 Flagged',
    accentHex: active.status === 'failing' ? '#fb7185' : '#fbbf24',
  };
}
