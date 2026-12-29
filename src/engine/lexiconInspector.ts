/**
 * Universal Kurogane Lexicon + Kanji + Live Aura Inspector Engine.
 *
 * Powers interactive hover & click Lexicon cards across BOTH Living Japanese sentences
 * and Mode 1 Kanji sessions, connecting every word in a sentence directly to:
 *   1. Full English translation, reading, romaji & 12-class grammatical taxonomy (zero blank meanings!)
 *   2. Component kanji meanings, JLPT/Stage tags & Mode 1 mastery stats
 *   3. Live Aura 2.0 tiers & signature colors (`evaluateLiveKanjiAura2`)
 *   4. AI.RI contextual study notes & VoiSona Talk spoken reading cues
 */

import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { senses } from '../data/livingPlans';
import { usage as curatedUsage } from '../data/livingWorlds';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  type EssenceId,
} from './auraEssencePrototype';
import type { Aura3ReadinessState } from '../types/aura3';
import { getPrimarySpokenJapaneseReading } from './airiVoiceDirector';
import {
  classifyKumiToken,
  formatKumiRomaji,
  KUMI_CATEGORY_META,
  lookupKumiLexiconEntry,
  type KumiCategory,
  type KumiClassificationContext,
} from './kumiClassifier';
import { getSensesForSurface } from './livingSenseEngine';
import { LIVING_MEDIUM_META } from '../data/livingSenseLexicon';
import type { KanjiEntry, LexiconDomain, LexiconEntry, PlayerSaveData } from '../types/kanji';

export interface InspectedKanjiAuraBadge {
  type: EssenceId;
  name: string;
  tier: number;
  primaryHex: string;
  secondaryHex: string;
  readinessState?: Aura3ReadinessState;
  readinessPct?: number;
  isHistoricalPreserved?: boolean;
}

export interface InspectedKanjiDetail {
  char: string;
  meaning: string;
  allMeanings: string[];
  primaryReading: string;
  jlpt: string;
  stage: number;
  seenInMode1: boolean;
  masteredInMode1: boolean;
  mode1AccuracyPct: number;
  seenCount: number;
  livingRoutesCompleted: number;
  rankLabel: string;
  overallReadinessPct?: number;
  overallReadinessState?: Aura3ReadinessState;
  rustyAuraCount?: number;
  topAuras: InspectedKanjiAuraBadge[];
  spokenJp: string;
}

export interface InspectedSenseCardSummary {
  senseId: string;
  senseLabel: string;
  nuanceNote: string;
  kanaPreferred: boolean;
  isKanaOnly: boolean;
  frequencyBand: string;
  primaryMedium?: string;
  primaryRegister?: string;
  topCollocation?: { jp: string; reading: string; en: string };
  particleFrame?: string;
  contrastHint?: string;
  antiExampleNote?: string;
}

export interface InspectedWordLexicon {
  surface: string;
  reading: string;
  romaji: string;
  meaning: string;
  roleLabel: string;
  grammarCategory: KumiCategory;
  grammarSubcategory: string;
  contextualFunction: string;
  contextNote: string;
  domain?: LexiconDomain | 'grammar' | 'living';
  inLexicon: boolean;
  kanjiDetails: InspectedKanjiDetail[];
  airiNote: string;
  spokenJp: string;
  exampleFrame?: string;
  usagePart?: string;
  usageRegister?: string;
  senseCards?: InspectedSenseCardSummary[];
}

const GRAMMAR_AND_CONVERSATION_DICT: Record<
  string,
  { reading: string; meaning: string; roleLabel: string }
> = {
  いらっしゃいませ: {
    reading: 'いらっしゃいませ',
    meaning: 'welcome (polite greeting used by shop or café staff)',
    roleLabel: 'Shop Greeting',
  },
  お探しですか: {
    reading: 'おさがしですか',
    meaning: 'are you looking for something? (polite)',
    roleLabel: 'Polite Question',
  },
  お探し: {
    reading: 'おさがし',
    meaning: 'looking for (respectful / polite)',
    roleLabel: 'Polite Verb Stem',
  },
  何か: {
    reading: 'なにか',
    meaning: 'something / anything',
    roleLabel: 'Pronoun',
  },
  そちら: {
    reading: 'そちら',
    meaning: 'that one / over by you (polite demonstrative)',
    roleLabel: 'Polite Demonstrative',
  },
  こちら: {
    reading: 'こちら',
    meaning: 'this one / over here (polite demonstrative)',
    roleLabel: 'Polite Demonstrative',
  },
  あちら: {
    reading: 'あちら',
    meaning: 'that one over there (polite demonstrative)',
    roleLabel: 'Polite Demonstrative',
  },
  どちら: {
    reading: 'どちら',
    meaning: 'which one / where (polite)',
    roleLabel: 'Question Word',
  },
  これ: {
    reading: 'これ',
    meaning: 'this one (near the speaker)',
    roleLabel: 'Demonstrative Pronoun',
  },
  それ: {
    reading: 'それ',
    meaning: 'that one (near the listener)',
    roleLabel: 'Demonstrative Pronoun',
  },
  あれ: {
    reading: 'あれ',
    meaning: 'that one over there (away from both)',
    roleLabel: 'Demonstrative Pronoun',
  },
  どれ: {
    reading: 'どれ',
    meaning: 'which one (out of 3 or more)',
    roleLabel: 'Interrogative · Question Word',
  },
  ここ: {
    reading: 'ここ',
    meaning: 'here (near the speaker)',
    roleLabel: 'Locative Pronoun',
  },
  そこ: {
    reading: 'そこ',
    meaning: 'there (near the listener)',
    roleLabel: 'Locative Pronoun',
  },
  あそこ: {
    reading: 'あそこ',
    meaning: 'over there (far from both)',
    roleLabel: 'Locative Pronoun',
  },
  どこ: {
    reading: 'どこ',
    meaning: 'where',
    roleLabel: 'Interrogative · Question Word',
  },
  いくら: {
    reading: 'いくら',
    meaning: 'how much (price)',
    roleLabel: 'Interrogative · Question Word',
  },
  いくらですか: {
    reading: 'いくらですか',
    meaning: 'how much is it? (polite)',
    roleLabel: 'Polite Question Expression',
  },
  どこですか: {
    reading: 'どこですか',
    meaning: 'where is it? (polite)',
    roleLabel: 'Polite Question Expression',
  },
  人気: {
    reading: 'にんき',
    meaning: 'popularity; popular (well-liked by many people)',
    roleLabel: 'Daily · Noun / な-Adj',
  },
  五百円: {
    reading: 'ごひゃくえん',
    meaning: '500 yen',
    roleLabel: 'Price / Counter',
  },
  三百円: {
    reading: 'さんびゃくえん',
    meaning: '300 yen',
    roleLabel: 'Price / Counter',
  },
  千円: {
    reading: 'せんえん',
    meaning: '1,000 yen',
    roleLabel: 'Price / Counter',
  },
  ですよ: {
    reading: 'ですよ',
    meaning: 'polite "is / it is" with friendly emphasis (sharing helpful info)',
    roleLabel: 'Polite Ending',
  },
  ですね: {
    reading: 'ですね',
    meaning: 'polite "is, right?" seeking gentle agreement',
    roleLabel: 'Polite Ending',
  },
  ですか: {
    reading: 'ですか',
    meaning: 'polite question ending ("is it...?")',
    roleLabel: 'Polite Question',
  },
  でした: {
    reading: 'でした',
    meaning: 'polite past copula ("was")',
    roleLabel: 'Polite Past',
  },
  です: {
    reading: 'です',
    meaning: 'polite copula ("is / am / are")',
    roleLabel: 'Polite Copula',
  },
  ますよ: {
    reading: 'ますよ',
    meaning: 'polite verb ending with warm reassurance',
    roleLabel: 'Polite Verb Auxiliary',
  },
  ますか: {
    reading: 'ますか',
    meaning: 'polite verb question ending',
    roleLabel: 'Polite Verb Auxiliary',
  },
  ました: {
    reading: 'ました',
    meaning: 'polite past verb auxiliary',
    roleLabel: 'Past Polite Auxiliary',
  },
  ません: {
    reading: 'ません',
    meaning: 'polite negative verb auxiliary',
    roleLabel: 'Negative Polite Auxiliary',
  },
  ます: {
    reading: 'ます',
    meaning: 'polite non-past verb auxiliary',
    roleLabel: 'Polite Verb Auxiliary',
  },
  ください: {
    reading: 'ください',
    meaning: 'please give me / please do (polite request)',
    roleLabel: 'Polite Request',
  },
  お願いします: {
    reading: 'おねがいします',
    meaning: 'please (polite formal request)',
    roleLabel: 'Polite Request',
  },
  すみません: {
    reading: 'すみません',
    meaning: 'excuse me / sorry (polite)',
    roleLabel: 'Polite Expression',
  },
  ありがとうございます: {
    reading: 'ありがとうございます',
    meaning: 'thank you very much (polite)',
    roleLabel: 'Polite Expression',
  },
  はじめまして: {
    reading: 'はじめまして',
    meaning: 'nice to meet you (first meeting)',
    roleLabel: 'Opening Greeting',
  },
  よろしくお願いします: {
    reading: 'よろしくおねがいします',
    meaning: 'pleased to meet you / looking forward to working with you',
    roleLabel: 'Polite Closing',
  },
  も: {
    reading: 'も',
    meaning: 'also / too (replaces は or が to mean "this one as well")',
    roleLabel: 'Inclusive Particle',
  },
  は: {
    reading: 'わ',
    meaning: 'topic particle ("as for..."; pronounced わ)',
    roleLabel: 'Topic Particle',
  },
  が: {
    reading: 'が',
    meaning: 'subject particle (spotlights the exact subject or new info)',
    roleLabel: 'Subject Particle',
  },
  を: {
    reading: 'お',
    meaning: 'object particle (marks what the verb or request acts on)',
    roleLabel: 'Object Particle',
  },
  に: {
    reading: 'に',
    meaning: 'at / to (pins an exact time, destination, or location of existence)',
    roleLabel: 'Time / Target Particle',
  },
  で: {
    reading: 'で',
    meaning: 'at / by / with (stage of an action, or method/tool)',
    roleLabel: 'Place / Means Particle',
  },
  と: {
    reading: 'と',
    meaning: 'with / and (connects nouns or marks a partner)',
    roleLabel: 'Connector Particle',
  },
  の: {
    reading: 'の',
    meaning: 'of / possessive link (connects two nouns)',
    roleLabel: 'Link Particle',
  },
  か: {
    reading: 'か',
    meaning: 'question marker (?) attached to polite endings',
    roleLabel: 'Question Particle',
  },
  よ: {
    reading: 'よ',
    meaning: 'sentence-final emphasis (telling the listener something helpful)',
    roleLabel: 'Emphasis Particle',
  },
  ね: {
    reading: 'ね',
    meaning: 'sentence-final softening ("right?" / warmth)',
    roleLabel: 'Agreement Particle',
  },
  から: {
    reading: 'から',
    meaning: 'from (start point) / because',
    roleLabel: 'Start / Reason Particle',
  },
  まで: {
    reading: 'まで',
    meaning: 'until / up to (continuous endpoint)',
    roleLabel: 'Endpoint Particle',
  },
  までに: {
    reading: 'までに',
    meaning: 'by (strict deadline)',
    roleLabel: 'Deadline Particle',
  },
  けど: {
    reading: 'けど',
    meaning: 'but / although (casual softener)',
    roleLabel: 'Connector',
  },
  ので: {
    reading: 'ので',
    meaning: 'because / since (polite soft reason)',
    roleLabel: 'Reason Connector',
  },
  大丈夫: {
    reading: 'だいじょうぶ',
    meaning: 'okay / all right / no problem',
    roleLabel: 'Daily · な-Adj',
  },
  大丈夫です: {
    reading: 'だいじょうぶです',
    meaning: 'it is okay / no problem (polite)',
    roleLabel: 'Polite Phrase',
  },
  少し: {
    reading: 'すこし',
    meaning: 'a little / a bit',
    roleLabel: 'Adverb',
  },
  もう: {
    reading: 'もう',
    meaning: 'already / soon / more',
    roleLabel: 'Adverb',
  },
  まだ: {
    reading: 'まだ',
    meaning: 'still / not yet',
    roleLabel: 'Adverb',
  },
  じゃあ: {
    reading: 'じゃあ',
    meaning: 'well then / in that case',
    roleLabel: 'Connector',
  },
  はい: {
    reading: 'はい',
    meaning: 'yes (polite)',
    roleLabel: 'Response',
  },
  いいえ: {
    reading: 'いいえ',
    meaning: 'no (polite)',
    roleLabel: 'Response',
  },
};

let lexByWordMap: Map<string, LexiconEntry> | null = null;
let sensesByWordMap: Map<string, { reading: string; meaning: string }> | null = null;

function getLexiconByWord(): Map<string, LexiconEntry> {
  if (lexByWordMap) return lexByWordMap;
  const map = new Map<string, LexiconEntry>();
  for (const e of ALL_LEXICON_ENTRIES) {
    if (e.word && !map.has(e.word)) {
      map.set(e.word, e);
    }
  }
  lexByWordMap = map;
  return map;
}

function getSensesByWord(): Map<string, { reading: string; meaning: string }> {
  if (sensesByWordMap) return sensesByWordMap;
  const map = new Map<string, { reading: string; meaning: string }>();
  for (const [word, reading, gloss] of Object.values(senses)) {
    if (word && !map.has(word)) {
      map.set(word, { reading: reading || word, meaning: gloss.split('·')[0].trim() });
    }
  }
  sensesByWordMap = map;
  return map;
}

const DOMAIN_BADGE_LABELS: Record<LexiconDomain, string> = {
  daily: 'Daily Lexicon',
  anime: 'Anime & Dialogue',
  shinto: 'Culture & Shrine',
};

function parseKanjiNumber(str: string): number | null {
  const digits: Record<string, number> = {
    零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
  };
  let total = 0;
  let current = 0;
  let matched = false;
  for (const ch of str) {
    if (ch in digits) {
      current = digits[ch];
      matched = true;
    } else if (ch === '十') {
      total += (current || 1) * 10;
      current = 0;
      matched = true;
    } else if (ch === '百') {
      total += (current || 1) * 100;
      current = 0;
      matched = true;
    } else if (ch === '千') {
      total += (current || 1) * 1000;
      current = 0;
      matched = true;
    } else if (ch === '万') {
      total = (total + (current || 1)) * 10000;
      current = 0;
      matched = true;
    } else {
      return null;
    }
  }
  return matched ? total + current : null;
}

function parseNumericCounterGloss(surface: string): { meaning: string; roleLabel: string } | null {
  const m = surface.match(/^([一二三四五六七八九十百千万]+)([円時分名枚人階番個本])$/);
  if (!m) return null;
  const num = parseKanjiNumber(m[1]);
  if (num === null) return null;
  const unit = m[2];
  if (unit === '円') return { meaning: `${num.toLocaleString()} yen`, roleLabel: 'Price / Counter' };
  if (unit === '時') return { meaning: `${num} o'clock`, roleLabel: 'Clock Time' };
  if (unit === '分') return { meaning: `${num} minute${num === 1 ? '' : 's'}`, roleLabel: 'Duration' };
  if (unit === '人' || unit === '名') return { meaning: `${num} ${num === 1 ? 'person' : 'people'}`, roleLabel: 'People Counter' };
  if (unit === '枚') return { meaning: `${num} flat item${num === 1 ? '' : 's'} (tickets/sheets)`, roleLabel: 'Flat Counter' };
  if (unit === '階') return { meaning: `floor ${num}`, roleLabel: 'Floor Counter' };
  if (unit === '番') return { meaning: `number ${num}`, roleLabel: 'Number / Track' };
  if (unit === '個') return { meaning: `${num} item${num === 1 ? '' : 's'}`, roleLabel: 'Item Counter' };
  if (unit === '本') return { meaning: `${num} long item${num === 1 ? '' : 's'}`, roleLabel: 'Counter' };
  return null;
}

function inspectSingleKanji(ch: string, save?: PlayerSaveData): InspectedKanjiDetail | null {
  const k: KanjiEntry | undefined = KANJI_BY_CHAR[ch];
  if (!k) return null;
  const prog = save?.progress?.[ch];
  const seenCount = prog?.seenCount ?? 0;
  const correctCount = prog?.correctCount ?? 0;
  const mode1AccuracyPct =
    seenCount > 0 ? Math.round((correctCount / seenCount) * 100) : 0;
  const primaryReading = getPrimarySpokenJapaneseReading(k);

  const auraEval = evaluateLiveKanjiAura3(ch, prog);
  const topAuras: InspectedKanjiAuraBadge[] = CONDENSED_ESSENCE_ORDER.map((type: EssenceId) => {
    const detail = auraEval.details[type];
    return {
      type,
      name: CONDENSED_ESSENCES[type].name,
      tier: auraEval.tiers[type] ?? 0,
      primaryHex: CONDENSED_ESSENCES[type].primaryHex,
      secondaryHex: CONDENSED_ESSENCES[type].secondaryHex,
      readinessState: detail?.readinessState,
      readinessPct: detail?.readinessPct,
      isHistoricalPreserved: detail?.isHistoricalPreserved,
    };
  })
    .filter((a) => a.tier > 0)
    .sort((a, b) => b.tier - a.tier)
    .slice(0, 3);

  const spokenJp = primaryReading
    ? `${primaryReading}。`
    : `${k.char}。`;

  return {
    char: k.char,
    meaning: k.meaning,
    allMeanings: k.allMeanings.slice(0, 4),
    primaryReading,
    jlpt: k.jlpt,
    stage: k.stage,
    seenInMode1: seenCount > 0,
    masteredInMode1: Boolean(prog?.mastered),
    mode1AccuracyPct,
    seenCount,
    livingRoutesCompleted: prog?.livingRoutesCompleted ?? 0,
    rankLabel: topAuras[0] ? `${topAuras[0].name} T${topAuras[0].tier}` : 'Unawakened',
    overallReadinessPct: auraEval.overallReadinessPct,
    overallReadinessState: auraEval.overallReadinessState,
    rustyAuraCount: auraEval.rustyAuraIds.length,
    topAuras,
    spokenJp,
  };
}

/**
 * Resolves rich Lexicon + Kanji + Live Aura + 12-class Grammatical Taxonomy metadata
 * for ANY Japanese word/particle hovered or clicked inside Living Japanese or Mode 1 sessions.
 */
export function inspectJapaneseWord(
  rawSurface: string,
  readingHint?: string,
  save?: PlayerSaveData,
  context?: KumiClassificationContext
): InspectedWordLexicon {
  const surface = rawSurface.replace(/[「」『』\s。、？！?!]/g, '').trim();
  const lexEntry = getLexiconByWord().get(surface);
  const usageEntry = curatedUsage[surface];
  const senseEntry = getSensesByWord().get(surface);
  const grammarEntry = GRAMMAR_AND_CONVERSATION_DICT[surface];
  const curatedKumi = lookupKumiLexiconEntry(surface);
  const numericEntry = parseNumericCounterGloss(surface);

  const uniqueKanjiChars = [
    ...new Set(Array.from(surface).filter((ch) => /[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch))),
  ];
  const kanjiDetails = uniqueKanjiChars
    .map((ch) => inspectSingleKanji(ch, save))
    .filter((d): d is InspectedKanjiDetail => Boolean(d));

  let reading =
    readingHint?.trim() ||
    curatedKumi?.reading ||
    usageEntry?.reading ||
    lexEntry?.reading ||
    senseEntry?.reading ||
    grammarEntry?.reading ||
    (kanjiDetails.length === 1 && surface.length === 1 ? kanjiDetails[0].primaryReading : '') ||
    surface;
  if (!reading) reading = surface;

  // Pre-seed meaning before classification so context-aware rules can read semantic cues if needed
  const prelimMeaning =
    curatedKumi?.meaning ||
    grammarEntry?.meaning ||
    lexEntry?.meaning ||
    usageEntry?.sense ||
    senseEntry?.meaning ||
    numericEntry?.meaning ||
    '';

  const classification = classifyKumiToken(surface, prelimMeaning, undefined, context);
  const catMeta = KUMI_CATEGORY_META[classification.category];
  const taxonomyRoleLabel = `${catMeta.shortTitle} · ${classification.subcategory}`;

  let meaning = '';
  let roleLabel = taxonomyRoleLabel;
  let domain: InspectedWordLexicon['domain'] = 'living';
  let inLexicon = false;

  // Context-disambiguated meanings take top priority for polyfunctional tokens
  if (surface === 'ください' && context) {
    meaning =
      classification.category === 'copula_aux'
        ? 'please do (polite request auxiliary after 〜て)'
        : 'please give me (standalone polite request verb)';
    roleLabel = taxonomyRoleLabel;
    domain = 'grammar';
    inLexicon = true;
  } else if (surface === 'から' && context) {
    meaning =
      classification.category === 'conjunction'
        ? 'because / since (causal clause connector)'
        : 'from (starting point in time or space)';
    roleLabel = taxonomyRoleLabel;
    domain = 'grammar';
    inLexicon = true;
  } else if (surface === 'か' && classification.subcategory.includes('Alternative')) {
    meaning = 'or (offers a choice between options)';
    roleLabel = taxonomyRoleLabel;
    domain = 'grammar';
    inLexicon = true;
  } else if (surface === 'で' && classification.category === 'copula_aux') {
    meaning = 'is..., and... (copula て-form connecting a な-adjective or noun clause)';
    roleLabel = taxonomyRoleLabel;
    domain = 'grammar';
    inLexicon = true;
  } else if (
    classification.category === 'particle' ||
    classification.category === 'copula_aux' ||
    classification.category === 'conjunction' ||
    classification.category === 'pronoun' ||
    classification.category === 'interrogative'
  ) {
    meaning =
      grammarEntry?.meaning ||
      curatedKumi?.meaning ||
      usageEntry?.sense ||
      lexEntry?.meaning ||
      senseEntry?.meaning ||
      classification.contextualFunction;
    roleLabel = taxonomyRoleLabel;
    domain = 'grammar';
    inLexicon = true;
  } else if (lexEntry) {
    meaning = lexEntry.meaning;
    roleLabel = usageEntry
      ? `${usageEntry.part} · ${usageEntry.register}`
      : (DOMAIN_BADGE_LABELS[lexEntry.domain] ?? taxonomyRoleLabel);
    domain = lexEntry.domain;
    inLexicon = true;
  } else if (usageEntry) {
    meaning = usageEntry.sense;
    roleLabel = `${usageEntry.part} · ${usageEntry.register}`;
    domain = 'living';
    inLexicon = true;
  } else if (curatedKumi) {
    meaning = curatedKumi.meaning;
    roleLabel = curatedKumi.roleLabel ?? taxonomyRoleLabel;
    domain =
      classification.category === 'expression' || classification.category === 'counter'
        ? 'living'
        : 'living';
    inLexicon = true;
  } else if (grammarEntry) {
    meaning = grammarEntry.meaning;
    roleLabel = grammarEntry.roleLabel;
    domain = 'grammar';
    inLexicon = true;
  } else if (senseEntry) {
    meaning = senseEntry.meaning;
    roleLabel = taxonomyRoleLabel;
    domain = 'living';
    inLexicon = true;
  } else if (numericEntry) {
    meaning = numericEntry.meaning;
    roleLabel = numericEntry.roleLabel;
    domain = 'living';
    inLexicon = true;
  } else if (kanjiDetails.length === 1 && surface.length === 1) {
    meaning = kanjiDetails[0].allMeanings.join(', ') || kanjiDetails[0].meaning;
    roleLabel = `Kanji · ${kanjiDetails[0].jlpt}`;
    inLexicon = true;
  } else if (kanjiDetails.length > 0) {
    meaning = kanjiDetails.map((k) => `${k.char} (${k.meaning})`).join(' + ');
    roleLabel = taxonomyRoleLabel;
  } else {
    meaning = classification.contextualFunction;
    roleLabel = taxonomyRoleLabel;
  }

  // Build AI.RI's concise Mode 1 + Aura connection note
  const studiedKanji = kanjiDetails.filter((k) => k.seenInMode1);
  const auraKanji = kanjiDetails.filter((k) => k.topAuras.length > 0);
  let airiNote = '';
  if (studiedKanji.length > 0 && auraKanji.length > 0) {
    const auraHighlight = auraKanji[0].topAuras[0];
    airiNote = `Mode 1 sync: you already practiced ${studiedKanji
      .map((k) => `「${k.char}」 (${k.meaning})`)
      .join(' + ')} with ${auraHighlight.name} T${auraHighlight.tier} active.`;
  } else if (studiedKanji.length > 0) {
    airiNote = `Mode 1 sync: ${studiedKanji
      .map((k) => `「${k.char}」 (${k.meaning}, ${k.mode1AccuracyPct}% acc)`)
      .join(' and ')} are already in your recall set.`;
  } else if (kanjiDetails.length > 0) {
    airiNote = `Contains ${kanjiDetails
      .map((k) => `「${k.char}」 (${k.meaning}, ${k.jlpt})`)
      .join(' + ')}. Tap any kanji chip to hear AI.RI and inspect it.`;
  } else {
    airiNote = `${classification.contextNote}. Tap 「${surface}」 anytime to hear AI.RI pronounce it cleanly.`;
  }

  const romaji = formatKumiRomaji(surface, reading, classification.category).trim();
  const spokenJp = reading && reading !== surface ? reading : surface;
  const matchedSenses = getSensesForSurface(surface);
  const senseCards: InspectedSenseCardSummary[] | undefined =
    matchedSenses.length > 0
      ? matchedSenses.map((ms) => ({
          senseId: ms.senseId,
          senseLabel: ms.senseLabel,
          nuanceNote: ms.nuanceNote,
          kanaPreferred: ms.kanaPreferred,
          isKanaOnly: ms.isKanaOnly,
          frequencyBand: ms.frequencyBand,
          primaryMedium: ms.contexts[0]
            ? LIVING_MEDIUM_META[ms.contexts[0].medium].label
            : undefined,
          primaryRegister: ms.contexts[0]?.register,
          topCollocation: ms.collocations[0]
            ? {
                jp: ms.collocations[0].jp,
                reading: ms.collocations[0].reading,
                en: ms.collocations[0].en,
              }
            : undefined,
          particleFrame: ms.particleFrames[0]?.frame,
          contrastHint: ms.contrasts[0]
            ? `vs ${ms.contrasts[0].otherLemma}: ${ms.contrasts[0].difference}`
            : undefined,
          antiExampleNote: ms.antiExamples[0]
            ? `Avoid 「${ms.antiExamples[0].wrongJp}」 (${ms.antiExamples[0].betterJp})`
            : undefined,
        }))
      : undefined;

  if (matchedSenses.length > 0 && !studiedKanji.length && matchedSenses[0].airiTip) {
    airiNote = matchedSenses[0].airiTip;
  }

  return {
    surface,
    reading,
    romaji,
    meaning,
    roleLabel,
    grammarCategory: classification.category,
    grammarSubcategory: classification.subcategory,
    contextualFunction: classification.contextualFunction,
    contextNote: classification.contextNote,
    domain,
    inLexicon,
    kanjiDetails,
    airiNote,
    spokenJp,
    ...(senseCards ? { senseCards } : {}),
    ...(usageEntry
      ? {
          exampleFrame: usageEntry.frame,
          usagePart: usageEntry.part,
          usageRegister: usageEntry.register,
        }
      : {}),
  };
}
