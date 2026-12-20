import type {
  BetaMode2Card,
  BetaSceneKey,
  BetaSentenceToken,
  BetaStyleReviewItem,
} from '../betaMode2Mock';
import type { SceneAssetRecord } from './sceneAssetRegistry';
import type {
  SceneVisualAuditEntry,
  VisualSeason,
  VisualSetting,
  VisualTimeOfDay,
  VisualWeather,
} from './sceneVisualAudit';
import type { BuiltTokens, SentenceBlueprint } from './sentenceLibrary';
import { R2_CDN_BASE_URL } from './sceneManifest';

export type KurohaExpansionSceneKey =
  | 'kuroha_kissaten_booth'
  | 'kuroha_wagashi_shop'
  | 'kuroha_napkin_fold'
  | 'kuroha_matcha_parlor'
  | 'kuroha_alley_steam'
  | 'kuroha_porcelain_cup'
  | 'kuroha_rain_window'
  | 'kuroha_genkan_bow'
  | 'kuroha_shoes_neat'
  | 'kuroha_train_poise'
  | 'kuroha_umbrella_offer'
  | 'kuroha_gloved_hands'
  | 'kuroha_serene_smile'
  | 'kuroha_tidy_shelf'
  | 'kuroha_ema_plaque'
  | 'kuroha_sakura_path'
  | 'kuroha_hydrangea'
  | 'kuroha_ginkgo_dusk'
  | 'kuroha_moon_canal'
  | 'kuroha_windchime'
  | 'kuroha_winter_lamp'
  | 'kuroha_ribbon_mirror'
  | 'kuroha_bat_brooch'
  | 'kuroha_glove_ring'
  | 'kuroha_antique_shop'
  | 'kuroha_polish_shoes'
  | 'kuroha_old_library'
  | 'kuroha_rose_florist'
  | 'kuroha_clock_tower'
  | 'kuroha_ticket_kiosk'
  | 'kuroha_glove_touch'
  | 'kuroha_timetable'
  | 'kuroha_self_checkout'
  | 'kuroha_vending_flash'
  | 'kuroha_ime_typo'
  | 'kuroha_charger_tangle'
  | 'kuroha_station_desk'
  | 'kuroha_button_win'
  | 'kuroha_grand_station'
  | 'kuroha_calico_alley'
  | 'kuroha_harbor_deck'
  | 'kuroha_grand_piano'
  | 'kuroha_snow_lane'
  | 'kuroha_night_window'
  | 'kuroha_flower_atelier'
  | 'kuroha_sakura_bento'
  | 'kuroha_artisan_bakery'
  | 'kuroha_maple_engawa'
  | 'kuroha_wagashi_bench'
  | 'kuroha_sunset_train'
  | 'kuroha_ramen_origami'
  | 'kuroha_bookshop_aisle'
  | 'kuroha_koi_pond'
  | 'kuroha_rain_matcha'
  | 'kuroha_study_diary'
  | 'kuroha_veranda_roses'
  | 'kuroha_rainy_stone'
  | 'kuroha_music_box';

export interface KurohaChoiceSpec {
  char: string;
  meaning: string;
  reading: string;
}

export interface KurohaCompactLine {
  prefix: Array<[string, string, string, string]>; // [kanjiForm, hiragana, romaji, gloss]
  wordBefore?: [string, string, string]; // [kanjiForm, hiragana, romaji]
  wordTarget: [string, string, string]; // [kanjiForm, hiragana, romaji]
  wordAfter?: [string, string, string]; // [kanjiForm, hiragana, romaji]
  particle?: [string, string, string]; // [kanjiForm, romaji, gloss]
  suffix: Array<[string, string, string, string]>;
  punct?: string;
  english: string;
  nuance: string;
}

export interface KurohaSceneDef {
  key: KurohaExpansionSceneKey;
  sceneIndex: number;
  slug: string;
  sourceR2Num: number;
  title: string;
  pillarLabel: string;
  atmosphere: 'fireflies' | 'fireworks' | 'lantern' | 'rain' | 'steam';
  fallbackGradient: string;
  setting: VisualSetting;
  weather: VisualWeather;
  timeOfDay: VisualTimeOfDay;
  season: VisualSeason;
  mood: string[];
  visibleObjects: string[];
  actions: string[];
  matchKeywordsJp: string[];
  matchKeywordsEn: string[];
  forbiddenKeywordsJp: string[];
  forbiddenKeywordsEn: string[];
  featuredWord: string;
  featuredWordReading: string;
  featuredWordMeaning: string;
  targetChar: string;
  targetReading: string;
  targetMeaning: string;
  isExpansion: boolean;
  hint: string;
  choices: KurohaChoiceSpec[];
  casual: KurohaCompactLine;
  polite: KurohaCompactLine;
  bpCasualLead: [string, string, string, string];
  bpCasualPart: [string, string, string];
  bpCasualTail: [string, string, string, string];
  bpCasualEn: string; // uses {m} placeholder
  bpPoliteLead: [string, string, string, string];
  bpPolitePart: [string, string, string];
  bpPoliteTail: [string, string, string, string];
  bpPoliteEn: string; // uses {m} placeholder
  reviewNote: string;
}

function buildLineVariant(line: KurohaCompactLine, def: KurohaSceneDef) {
  const tokens: BetaSentenceToken[] = [];
  for (const [k, h, r, g] of line.prefix) {
    tokens.push({ kanjiForm: k, hiragana: h, romaji: r, gloss: g, chunk: 0 });
  }
  if (line.wordBefore) {
    tokens.push({
      kanjiForm: line.wordBefore[0],
      hiragana: line.wordBefore[1],
      romaji: line.wordBefore[2],
      gloss: `part of ${def.featuredWord}`,
      chunk: 1,
    });
  }
  tokens.push({
    kanjiForm: line.wordTarget[0],
    hiragana: line.wordTarget[1],
    romaji: line.wordTarget[2],
    gloss: `${def.targetMeaning} (${def.featuredWord} = ${def.featuredWordMeaning})`,
    isBlank: true,
    chunk: 1,
  });
  if (line.wordAfter) {
    tokens.push({
      kanjiForm: line.wordAfter[0],
      hiragana: line.wordAfter[1],
      romaji: line.wordAfter[2],
      gloss: `part of ${def.featuredWord}`,
      chunk: 1,
    });
  }
  if (line.particle) {
    tokens.push({
      kanjiForm: line.particle[0],
      hiragana: line.particle[0],
      romaji: line.particle[1],
      gloss: line.particle[2],
      isParticle: true,
      chunk: 1,
    });
  }
  for (const [k, h, r, g] of line.suffix) {
    tokens.push({ kanjiForm: k, hiragana: h, romaji: r, gloss: g, chunk: 2 });
  }
  tokens.push({
    kanjiForm: line.punct ?? '。',
    hiragana: line.punct ?? '。',
    romaji: '',
    gloss: '',
    isPunct: true,
    chunk: 2,
  });

  return {
    tokens,
    fullNative: tokens.map((t) => t.kanjiForm).join(''),
    fullHiragana: tokens.map((t) => t.hiragana).join(''),
    english: line.english,
    nuanceNote: line.nuance,
  };
}

function cleanNounPhrase(meaning: string): string {
  const clean = meaning.split('/')[0].replace(/\(.*?\)/g, '').trim();
  if (!clean) return 'this';
  if (/^(a |an |the |my |this |some )/i.test(clean)) return clean;
  return `this ${clean}`;
}

export function buildKurohaExpansionBundle(
  defs: KurohaSceneDef[],
  startCardNumber: number,
  startReviewNumber: number,
  startSandboxIndex: number
) {
  const assets = {} as Record<KurohaExpansionSceneKey, SceneAssetRecord>;
  const audits = {} as Record<KurohaExpansionSceneKey, SceneVisualAuditEntry>;
  const blueprints: SentenceBlueprint[] = [];
  const cards: BetaMode2Card[] = [];
  const reviewItems: BetaStyleReviewItem[] = [];

  defs.forEach((def, idx) => {
    const padded = String(def.sceneIndex).padStart(2, '0');
    const r2ObjectKey = `scenes/kuroha/kuroha_${padded}_${def.slug}.webp`;
    const r2ImageUrl = `${R2_CDN_BASE_URL}/${r2ObjectKey}`;
    const cardNum = startCardNumber + idx;

    assets[def.key] = {
      image: r2ImageUrl,
      fallbackGradient: def.fallbackGradient,
    };

    audits[def.key] = {
      sceneKey: def.key as BetaSceneKey,
      characterId: 'kuroha',
      title: def.title,
      setting: def.setting,
      weather: def.weather,
      timeOfDay: def.timeOfDay,
      season: def.season,
      mood: def.mood,
      visibleObjects: def.visibleObjects,
      actions: def.actions,
      matchKeywordsJp: def.matchKeywordsJp,
      matchKeywordsEn: def.matchKeywordsEn,
      forbiddenKeywordsJp: def.forbiddenKeywordsJp,
      forbiddenKeywordsEn: def.forbiddenKeywordsEn,
    };

    const casTokens: BuiltTokens = [
      { k: def.bpCasualLead[0], h: def.bpCasualLead[1], r: def.bpCasualLead[2], g: def.bpCasualLead[3], chunk: 0 },
      { k: '、', punct: true, chunk: 0 },
      { target: 1 },
      { k: def.bpCasualPart[0], h: def.bpCasualPart[0], r: def.bpCasualPart[1], g: def.bpCasualPart[2], p: true, chunk: 1 },
      { k: def.bpCasualTail[0], h: def.bpCasualTail[1], r: def.bpCasualTail[2], g: def.bpCasualTail[3], chunk: 2 },
      { k: '。', punct: true, chunk: 2 },
    ];
    const polTokens: BuiltTokens = [
      { k: def.bpPoliteLead[0], h: def.bpPoliteLead[1], r: def.bpPoliteLead[2], g: def.bpPoliteLead[3], chunk: 0 },
      { k: '、', punct: true, chunk: 0 },
      { target: 1 },
      { k: def.bpPolitePart[0], h: def.bpPolitePart[0], r: def.bpPolitePart[1], g: def.bpPolitePart[2], p: true, chunk: 1 },
      { k: def.bpPoliteTail[0], h: def.bpPoliteTail[1], r: def.bpPoliteTail[2], g: def.bpPoliteTail[3], chunk: 2 },
      { k: '。', punct: true, chunk: 2 },
    ];

    blueprints.push({
      id: `kuroha-scene-${def.slug}`,
      pos: ['noun'],
      scenes: [def.key as BetaSceneKey],
      casual: {
        tokens: casTokens,
        english: (m) => def.bpCasualEn.replace('{m}', cleanNounPhrase(m)),
        nuance: (e) => `${def.title} scene context for ${e.word}.`,
      },
      polite: {
        tokens: polTokens,
        english: (m) => def.bpPoliteEn.replace('{m}', cleanNounPhrase(m)),
        nuance: (e) => `Polite ${def.title.toLowerCase()} context for ${e.word}.`,
      },
    });

    cards.push({
      id: `beta-${cardNum}-${def.key.replace(/_/g, '-')}`,
      sceneKey: def.key as BetaSceneKey,
      r2ImageUrl,
      r2ObjectKey,
      sceneLabel: def.title,
      artStyle: 'Lo-Fi Pixel Art',
      speakerName: 'Kuroha',
      speakerJp: 'クロハ',
      speakerAccent: '#f43f5e',
      atmosphere: def.atmosphere,
      targetChar: def.targetChar,
      targetReading: def.targetReading,
      targetMeaning: def.targetMeaning,
      featuredWord: def.featuredWord,
      featuredWordReading: def.featuredWordReading,
      featuredWordMeaning: def.featuredWordMeaning,
      forgedHookDemo: false,
      hookBannerText: `Kuroha · ${def.pillarLabel} · ${def.isExpansion ? '2.5k+ Expansion Kanji' : 'Core Kanji'}`,
      hint: def.hint,
      choices: def.choices,
      variants: {
        casual: buildLineVariant(def.casual, def),
        polite: buildLineVariant(def.polite, def),
      },
    });

    reviewItems.push({
      id: `style-kuroha-r2-${def.sceneIndex}-${def.slug}`,
      number: startReviewNumber + idx,
      sceneKey: def.key as BetaSceneKey,
      title: def.title,
      character: 'Kuroha',
      characterJp: 'クロハ',
      accent: '#f43f5e',
      note: `${def.reviewNote} (matched to 「${def.featuredWord}」)`,
      sandboxIndex: startSandboxIndex + idx,
    });
  });

  return { assets, audits, blueprints, cards, reviewItems };
}
