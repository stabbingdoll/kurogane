/**
 * KUROGANE · Living Japanese 2.0 Sense Engine
 *
 * Pure TypeScript query, curriculum telemetry, and contextual micro-check
 * builder for `LIVING_SENSE_LEXICON` and `LIVING_ROUTE_CONTEXT_2`.
 * ZERO .css imports so Node ESM regression tests stay completely clean.
 */

import {
  LIVING_SENSE_BY_ID,
  LIVING_SENSE_LEXICON,
  LIVING_SENSES_BY_LEMMA,
  type LivingFrequencyBand,
  type LivingSenseEntry,
  type LivingUsageMedium,
  type LivingUsageRegister,
} from '../data/livingSenseLexicon';
import {
  LIVING_ROUTE_CONTEXT_2,
  type LivingRouteContext2,
} from '../data/livingRouteContext2';
import type { PlayerSaveData } from '../types/kanji';
import { katakanaToHiragana } from '../utils/japanese';

export type SenseCheckMode =
  | 'context_register'
  | 'collocation_particle'
  | 'contrast_trap';

export interface SenseCheckOption {
  id: string;
  jp: string;
  /** Pure Japanese option text with inline English parenthetical context glosses stripped for JP-only rounds */
  jpOnly: string;
  reading: string;
  sublabel: string;
  isCorrect: boolean;
  /** Optional peer senseId for honest confusion diagnostics */
  distractorSenseId?: string;
}

/**
 * Removes inline English parenthetical context glosses such as
 * `(formal apology to client).` or `(when you want to borrow it)` from
 * Sense Drill answer options while preserving authentic Japanese loanwords
 * (e.g. Wi-Fi) outside English gloss parentheses.
 */
export function stripInlineEnglishOptionGloss(text: string): string {
  const cleaned = text
    .replace(/\s*[(\（][^)\）]*[A-Za-z]{2,}[^)\）]*[)\）]\s*\.?/g, '')
    .replace(/\s+([。！？!?])/g, '$1')
    .trim();
  return cleaned || text.trim();
}

export interface SenseCheckQuestion {
  senseId: string;
  mode: SenseCheckMode;
  prompt: string;
  /** Native Japanese-only prompt for JP-only rounds (no English leak) */
  promptJp: string;
  hint: string;
  options: SenseCheckOption[];
  explanation: string;
}

export function getSenseById(senseId: string): LivingSenseEntry | undefined {
  return LIVING_SENSE_BY_ID[senseId];
}

export function getSensesForSurface(surface: string): LivingSenseEntry[] {
  const clean = surface.trim();
  if (!clean) return [];
  const direct = LIVING_SENSES_BY_LEMMA.get(clean);
  if (direct && direct.length > 0) return direct;
  // Strip trailing polite particle punctuation or leading tilde
  const stripped = clean.replace(/^[〜~]/, '').replace(/[。、？！?!.]+$/g, '');
  if (stripped && stripped !== clean) {
    return LIVING_SENSES_BY_LEMMA.get(stripped) ?? LIVING_SENSES_BY_LEMMA.get(`〜${stripped}`) ?? [];
  }
  return [];
}

export function getMultiSenseLemmas(): ReadonlySet<string> {
  const counts = new Map<string, number>();
  for (const entry of LIVING_SENSE_LEXICON) {
    counts.set(entry.lemma, (counts.get(entry.lemma) ?? 0) + 1);
  }
  const out = new Set<string>();
  for (const [lemma, c] of counts) {
    if (c >= 2) out.add(lemma);
  }
  return out;
}

export const MULTI_SENSE_LEMMAS: ReadonlySet<string> = getMultiSenseLemmas();

export function getSensesForRoute(routeId: string): LivingSenseEntry[] {
  const ctx = LIVING_ROUTE_CONTEXT_2[routeId];
  const fromCtx = (ctx?.featuredSenseIds ?? [])
    .map((id) => LIVING_SENSE_BY_ID[id])
    .filter((x): x is LivingSenseEntry => Boolean(x));
  if (fromCtx.length > 0) return fromCtx;
  return LIVING_SENSE_LEXICON.filter((s) => s.routeIds.includes(routeId));
}

export function getRouteContext2(routeId: string): LivingRouteContext2 | undefined {
  return LIVING_ROUTE_CONTEXT_2[routeId];
}

export function getKanaOnlySenses(): LivingSenseEntry[] {
  return LIVING_SENSE_LEXICON.filter((s) => s.isKanaOnly || s.kanaPreferred);
}

export function getSensesForGrammarTag(tag: string): LivingSenseEntry[] {
  return LIVING_SENSE_LEXICON.filter((s) => s.grammarTags.includes(tag));
}

export function searchSenseLexicon(opts: {
  query?: string;
  medium?: LivingUsageMedium | 'all';
  register?: LivingUsageRegister | 'all';
  frequencyBand?: LivingFrequencyBand | 'all';
  kanaOnly?: boolean;
  multiSenseOnly?: boolean;
} = {}): LivingSenseEntry[] {
  const q = katakanaToHiragana((opts.query ?? '').trim().toLowerCase());
  return LIVING_SENSE_LEXICON.filter((entry) => {
    if (opts.kanaOnly && !entry.isKanaOnly && !entry.kanaPreferred) return false;
    if (opts.multiSenseOnly && !MULTI_SENSE_LEMMAS.has(entry.lemma)) return false;
    if (opts.frequencyBand && opts.frequencyBand !== 'all' && entry.frequencyBand !== opts.frequencyBand) {
      return false;
    }
    if (opts.medium && opts.medium !== 'all') {
      if (!entry.contexts.some((c) => c.medium === opts.medium)) return false;
    }
    if (opts.register && opts.register !== 'all') {
      if (!entry.contexts.some((c) => c.register === opts.register)) return false;
    }
    if (!q) return true;
    const hay = katakanaToHiragana(
      [
        entry.lemma,
        entry.reading,
        entry.senseLabel,
        entry.coreMeaning,
        entry.nuanceNote,
        ...entry.writtenVariants,
        ...entry.collocations.map((c) => `${c.jp} ${c.reading} ${c.en}`),
        ...entry.grammarTags,
      ]
        .join(' ')
        .toLowerCase()
    );
    return hay.includes(q);
  });
}

function deterministicRotate<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.abs((seed * (i + 7) + 13) % (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds an honest 3-choice contextual sense drill directly from authored
 * contexts, anti-examples, collocations, and contrast pairs.
 */
export function buildSenseCheckQuestion(
  sense: LivingSenseEntry,
  mode: SenseCheckMode,
  seed = 1
): SenseCheckQuestion {
  const peers = LIVING_SENSE_LEXICON.filter((s) => s.senseId !== sense.senseId);

  if (mode === 'context_register') {
    const ctx = sense.contexts[0];
    const anti = sense.antiExamples[0];
    const peer =
      peers.find((p) => p.lemma === sense.lemma) ??
      peers.find((p) => p.grammarTags.some((t) => sense.grammarTags.includes(t))) ??
      peers[0];

    const correctJp = ctx?.naturalExample.jp ?? sense.collocations[0]?.jp ?? sense.lemma;
    const antiJp = anti?.wrongJp ?? peer.antiExamples[0]?.wrongJp ?? `${sense.lemma}ですか。`;
    const peerJp = peer.contexts[0]?.naturalExample.jp ?? peer.collocations[0]?.jp ?? peer.lemma;
    const opts: SenseCheckOption[] = [
      {
        id: 'correct',
        jp: correctJp,
        jpOnly: stripInlineEnglishOptionGloss(correctJp),
        reading: ctx?.naturalExample.reading ?? sense.collocations[0]?.reading ?? sense.reading,
        sublabel: `${ctx?.register ?? 'natural'} · fits situation`,
        isCorrect: true,
      },
      {
        id: 'anti',
        jp: antiJp,
        jpOnly: stripInlineEnglishOptionGloss(antiJp),
        reading: '',
        sublabel: anti ? 'mismatched tone / grammar' : 'unnatural usage',
        isCorrect: false,
        distractorSenseId: peer.senseId,
      },
      {
        id: 'peer',
        jp: peerJp,
        jpOnly: stripInlineEnglishOptionGloss(peerJp),
        reading: peer.contexts[0]?.naturalExample.reading ?? peer.reading,
        sublabel: `different sense (${peer.senseLabel})`,
        isCorrect: false,
        distractorSenseId: peer.senseId,
      },
    ];

    return {
      senseId: sense.senseId,
      mode,
      prompt: `Pick the most natural response for: ${ctx?.socialRelation ?? sense.senseLabel} (${sense.coreMeaning})`,
      promptJp: `${ctx?.register === 'formal' ? '丁寧な場面' : '日常の場面'}で、「${sense.lemma}」を使った最も自然な表現を選んでください。`,
      hint: ctx?.whenToUse ?? sense.nuanceNote,
      options: deterministicRotate(opts, seed + sense.senseId.length),
      explanation: anti
        ? `${anti.whyAvoid} Natural form: ${anti.betterJp}`
        : sense.nuanceNote,
    };
  }

  if (mode === 'collocation_particle') {
    const coll = sense.collocations[0];
    const anti = sense.antiExamples[0];
    const otherPeer =
      peers.find((p) => p.inflectionClass === sense.inflectionClass && p.collocations.length > 0) ??
      peers[1] ??
      peers[0];
    const altWrong = otherPeer.collocations[0];

    const correctJp = coll?.jp ?? sense.particleFrames[0]?.frame ?? sense.lemma;
    const antiJp = anti?.wrongJp ?? altWrong?.jp ?? `${sense.lemma}を`;
    const otherJp = altWrong?.jp ?? otherPeer.lemma;
    const opts: SenseCheckOption[] = [
      {
        id: 'correct',
        jp: correctJp,
        jpOnly: stripInlineEnglishOptionGloss(correctJp),
        reading: coll?.reading ?? sense.reading,
        sublabel: coll?.en ?? sense.coreMeaning,
        isCorrect: true,
      },
      {
        id: 'anti',
        jp: antiJp,
        jpOnly: stripInlineEnglishOptionGloss(antiJp),
        reading: '',
        sublabel: 'wrong particle or pairing',
        isCorrect: false,
        distractorSenseId: otherPeer.senseId,
      },
      {
        id: 'other',
        jp: otherJp,
        jpOnly: stripInlineEnglishOptionGloss(otherJp),
        reading: altWrong?.reading ?? otherPeer.reading,
        sublabel: `${otherPeer.lemma} (${otherPeer.senseLabel})`,
        isCorrect: false,
        distractorSenseId: otherPeer.senseId,
      },
    ];

    return {
      senseId: sense.senseId,
      mode,
      prompt: `Which natural collocation / particle frame expresses "${coll?.en ?? sense.coreMeaning}"?`,
      promptJp: `「${sense.lemma}（${sense.reading}）」と自然に結びつく表現・助詞を選んでください。`,
      hint: sense.particleFrames[0]?.frame ?? sense.nuanceNote,
      options: deterministicRotate(opts, seed + 3),
      explanation: sense.particleFrames[0]
        ? `Frame: ${sense.particleFrames[0].frame} (${sense.particleFrames[0].gloss})`
        : sense.nuanceNote,
    };
  }

  // contrast_trap
  const contrast = sense.contrasts[0];
  const fallbackPeer = peers[2] ?? peers[0];
  const thirdPeer =
    peers.find(
      (p) => p.senseId !== contrast?.otherSenseId && p.lemma !== contrast?.otherLemma
    ) ?? peers[3] ?? fallbackPeer;

  const correctJp = contrast?.pairExampleA.jp ?? sense.contexts[0]?.naturalExample.jp ?? sense.lemma;
  const contrastJp = contrast?.pairExampleB.jp ?? fallbackPeer.contexts[0]?.naturalExample.jp ?? fallbackPeer.lemma;
  const thirdJp = thirdPeer.contexts[0]?.naturalExample.jp ?? thirdPeer.collocations[0]?.jp ?? thirdPeer.lemma;
  const opts: SenseCheckOption[] = [
    {
      id: 'correct',
      jp: correctJp,
      jpOnly: stripInlineEnglishOptionGloss(correctJp),
      reading: contrast?.pairExampleA.reading ?? sense.reading,
      sublabel: contrast?.pairExampleA.en ?? sense.coreMeaning,
      isCorrect: true,
    },
    {
      id: 'contrast',
      jp: contrastJp,
      jpOnly: stripInlineEnglishOptionGloss(contrastJp),
      reading: contrast?.pairExampleB.reading ?? fallbackPeer.reading,
      sublabel: contrast
        ? `actually ${contrast.otherLemma}`
        : fallbackPeer.senseLabel,
      isCorrect: false,
      distractorSenseId: contrast?.otherSenseId ?? fallbackPeer.senseId,
    },
    {
      id: 'third',
      jp: thirdJp,
      jpOnly: stripInlineEnglishOptionGloss(thirdJp),
      reading: thirdPeer.contexts[0]?.naturalExample.reading ?? thirdPeer.reading,
      sublabel: `unrelated (${thirdPeer.senseLabel})`,
      isCorrect: false,
      distractorSenseId: thirdPeer.senseId,
    },
  ];

  return {
    senseId: sense.senseId,
    mode,
    prompt: contrast
      ? `Choose the sentence using ${sense.lemma} (${sense.senseLabel}), NOT ${contrast.otherLemma}:`
      : `Choose the sentence that accurately demonstrates ${sense.lemma} (${sense.senseLabel}):`,
    promptJp: contrast
      ? `「${contrast.otherLemma}」ではなく、「${sense.lemma}」の使い方に合う自然な文を選んでください。`
      : `「${sense.lemma}」を文脈に合わせて正しく使った文を選んでください。`,
    hint: contrast?.difference ?? sense.nuanceNote,
    options: deterministicRotate(opts, seed + 11),
    explanation: contrast?.difference ?? sense.nuanceNote,
  };
}

export interface SenseCurriculumStats {
  totalCurated: number;
  encountered: number;
  verifiedClean: number;
  consolidated: number;
  kanaOnlyTotal: number;
  kanaOnlyVerified: number;
  multiSenseTotal: number;
  byBand: Array<{
    band: LivingFrequencyBand;
    total: number;
    encountered: number;
    verified: number;
  }>;
  byMedium: Array<{
    medium: LivingUsageMedium;
    total: number;
    verified: number;
  }>;
}

export function computeSenseCurriculumStats(save: PlayerSaveData): SenseCurriculumStats {
  const learned = save.living?.learnedSenses ?? {};
  const bands: LivingFrequencyBand[] = ['core_500', 'daily_1500', 'social_3500', 'nuance_6000'];
  const mediums: LivingUsageMedium[] = [
    'casual_spoken',
    'line_texting',
    'polite_service',
    'workplace',
    'media_news',
  ];

  const bandMap = new Map<LivingFrequencyBand, { total: number; encountered: number; verified: number }>();
  for (const b of bands) bandMap.set(b, { total: 0, encountered: 0, verified: 0 });
  const medMap = new Map<LivingUsageMedium, { total: number; verified: number }>();
  for (const m of mediums) medMap.set(m, { total: 0, verified: 0 });

  let encountered = 0;
  let verifiedClean = 0;
  let consolidated = 0;
  let kanaOnlyTotal = 0;
  let kanaOnlyVerified = 0;
  let multiSenseTotal = 0;

  for (const entry of LIVING_SENSE_LEXICON) {
    const rec = learned[entry.senseId];
    const isSeen = Boolean(rec && (rec.lastSeen > 0 || rec.attempts > 0));
    const isVerified = Boolean(rec && rec.cleanPasses >= 1);
    const isConsol = Boolean(rec && rec.cleanPasses >= 2);

    if (isSeen) encountered += 1;
    if (isVerified) verifiedClean += 1;
    if (isConsol) consolidated += 1;

    if (entry.isKanaOnly || entry.kanaPreferred) {
      kanaOnlyTotal += 1;
      if (isVerified) kanaOnlyVerified += 1;
    }
    if (MULTI_SENSE_LEMMAS.has(entry.lemma)) multiSenseTotal += 1;

    const bm = bandMap.get(entry.frequencyBand)!;
    bm.total += 1;
    if (isSeen) bm.encountered += 1;
    if (isVerified) bm.verified += 1;

    const seenMeds = new Set<LivingUsageMedium>();
    for (const ctx of entry.contexts) {
      if (seenMeds.has(ctx.medium)) continue;
      seenMeds.add(ctx.medium);
      const mm = medMap.get(ctx.medium)!;
      mm.total += 1;
      if (isVerified) mm.verified += 1;
    }
  }

  return {
    totalCurated: LIVING_SENSE_LEXICON.length,
    encountered,
    verifiedClean,
    consolidated,
    kanaOnlyTotal,
    kanaOnlyVerified,
    multiSenseTotal,
    byBand: bands.map((band) => ({ band, ...bandMap.get(band)! })),
    byMedium: mediums.map((medium) => ({ medium, ...medMap.get(medium)! })),
  };
}
