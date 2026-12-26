/**
 * Living Japanese 2-Tier Intelligent Language Grader & Adaptive Threshold Engine.
 *
 * Tier 1 (0ms local):
 *   - Exact & authored-variant match via `evaluateLine()`
 *   - Conversational Japanese filler/opener & pragmatic ending normalization
 *     (`えっと`, `じゃあ`, `すみません`, `お願いします`, `ください`, `よ`, `ね`, `かな`, etc.)
 *   - Lexicon-backed kana tokenization & content/branch similarity scorer (offline fallback!)
 *
 * Tier 2 (Live Gemini Semantic Grader — `POST /api/living/evaluate`):
 *   - Evaluates ANY creative, natural, or partial Japanese sentence against the live conversation,
 *     speaker, register (`Friends` vs `Polite`), and goal.
 *   - Returns an honest 0–100 accuracy score, 4 diagnostic axes (`meaning`, `grammar`,
 *     `naturalness`, `register`), back-translation of what the learner actually said, a native
 *     alternative with playable `Ui` audio, and an in-character AI.RI kuudere reaction + VoiSona preset!
 *
 * Adaptive Passing Threshold (`computeAdaptiveLivingThreshold`):
 *   - Beginners & early Daily Life routes: forgiving threshold (60–68%) so real communication passes
 *     while AI.RI still coaches polish toward 90%+.
 *   - Social Fluency / Intermediate routes: balanced threshold (72–79%).
 *   - Polite Register / Keigo & Spaced Recall (`return`): sharper threshold (82–88%).
 */

import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { allRoutes as routes, senses, type Route } from '../data/livingPlans';
import type { PlayerSaveData } from '../types/kanji';
import { katakanaToHiragana } from '../utils/japanese';
import type { AiriVoiceEmotion } from './airiVoiceDirector';
import { evaluateLine, prompt, skill, type Step } from './livingJapanese';
import {
  sanitizeTextForVoiSonaTalk,
  type BuiltinVoiSonaPresetId,
} from './voisonaPresets';

export type AxisRating = 'pass' | 'partial' | 'miss';
export type LivingScoreBand = 'native' | 'understood' | 'almost' | 'off_target';

export interface LivingAdaptiveThreshold {
  threshold: number;
  tierLabel: string;
  explanation: string;
  exploredRoutes: number;
}

export interface LivingSmartEvalResult {
  verdict: 'match' | 'miss' | 'uncertain';
  source: 'exact' | 'offline_smart' | 'gemini_live';
  score: number;
  threshold: number;
  thresholdLabel: string;
  band: LivingScoreBand;
  example: string;
  nativeAlternative?: string;
  whatYouSaid?: string;
  note: string;
  airiJpLead: string;
  airiPresetId: BuiltinVoiSonaPresetId;
  airiEmotion: AiriVoiceEmotion;
  detectedBranch?: 0 | 1;
  checks: {
    meaning: AxisRating;
    grammar: AxisRating;
    naturalness: AxisRating;
    register: AxisRating;
  };
  needsGeminiUpgrade: boolean;
  modelLabel?: string;
  latencyMs?: number;
}

/**
 * Smart Adaptive Passing Threshold Formula:
 * Scales smoothly from forgiving beginner onboarding (60–68%) up to strict polite-register
 * and 18h spaced-recall consolidation (82–88%), clamped strictly within [60, 88].
 */
export function computeAdaptiveLivingThreshold(
  route: Route,
  step: Step,
  save?: PlayerSaveData
): LivingAdaptiveThreshold {
  const exploredRoutes = save
    ? routes.filter((r) => skill(save, r, 'transfer')?.complete).length
    : 0;

  // 1. Difficulty base strictly tracks CURRICULUM BAND first so Tier 1 Foundation stays Beginner Grace
  //    even when introducing polite endings like 「ですか」 (fixes the 81% spike on Lesson 02!).
  const arc = route.world?.arc ?? 0;
  let base = 64;
  let bandName = 'Beginner Grace';
  if (route.band === 'Foundation') {
    base = 64;
    bandName = 'Beginner Grace';
  } else if (route.band === 'Daily life' || arc === 1) {
    base = 69;
    bandName = 'Daily Life';
  } else if (route.band === 'Social fluency' || route.band === 'Media' || arc === 2) {
    base = 74;
    bandName = 'Everyday Fluency';
  } else if (route.register === 'Polite' || route.register === 'Formal' || route.band === 'Register' || route.band === 'Advanced nuance' || arc === 3) {
    base = 79;
    bandName = 'Polite Register';
  }

  // 2. Step progression adjustment (gentle ramp across one lesson; Foundation caps at 68%)
  const stepDelta =
    step === 'change' ? -3 : step === 'reply' ? 0 : step === 'transfer' ? 2 : step === 'return' ? 4 : 0;

  // 3. Learner proficiency scaling (forgiving early, sharper once 12+ routes explored)
  const learnerDelta = exploredRoutes < 4 ? -3 : exploredRoutes >= 12 ? 3 : 0;

  const rawThreshold = base + stepDelta + learnerDelta;
  const maxForBand = route.band === 'Foundation' ? 68 : 85;
  const threshold = Math.max(60, Math.min(maxForBand, rawThreshold));

  const tierLabel =
    threshold <= 68
      ? 'Beginner Grace'
      : threshold <= 75
        ? bandName
        : threshold <= 81
          ? 'Fluency Standard'
          : 'Native Register';

  const explanation =
    threshold <= 68
      ? `Beginner-forgiving pass bar (${threshold}%): clear meaning passes while AI.RI polishes phrasing.`
      : threshold <= 78
        ? `Adaptive fluency bar (${threshold}%): meaning and core grammar must land cleanly.`
        : `Higher precision bar (${threshold}%): natural grammar and ${route.register.toLowerCase()} register matter here.`;

  return {
    threshold,
    tierLabel,
    explanation,
    exploredRoutes,
  };
}

export function classifyLivingScoreBand(
  score: number,
  threshold: number
): LivingScoreBand {
  if (score >= 90) return 'native';
  if (score >= threshold) return 'understood';
  if (score >= 45) return 'almost';
  return 'off_target';
}

export function pickAiriVoiceForLivingEval(params: {
  score: number;
  threshold: number;
  registerRating: AxisRating;
  isCreativePass?: boolean;
}): {
  airiPresetId: BuiltinVoiSonaPresetId;
  airiEmotion: AiriVoiceEmotion;
  defaultJpLead: string;
  faithfulEnLine: string;
} {
  const band = classifyLivingScoreBand(params.score, params.threshold);
  if (band === 'native') {
    if (params.isCreativePass) {
      return {
        airiPresetId: 'rare_praise',
        airiEmotion: 'happy',
        defaultJpLead: '見事。教科書通りじゃないのに、すごく自然な日本語だったよ。',
        faithfulEnLine:
          'Impressive. You didn’t stick to the textbook line, yet that came out remarkably natural.',
      };
    }
    return {
      airiPresetId: 'calm_correct',
      airiEmotion: 'happy',
      defaultJpLead: '正解。予想通りの結果。ちゃんと自然に通じるよ。',
      faithfulEnLine:
        'Correct. Just the result I expected. That comes across naturally and clearly.',
    };
  }
  if (band === 'understood') {
    if (params.registerRating !== 'pass') {
      return {
        airiPresetId: 'deadpan_tease',
        airiEmotion: 'normal',
        defaultJpLead: '確認済み。意味はちゃんと通じるよ。ただ、相手との距離感だけ少し整えようか。',
        faithfulEnLine:
          'Checked. Your meaning gets across cleanly. We just need to adjust the distance and politeness for who you’re talking to.',
      };
    }
    return {
      airiPresetId: 'calm_correct',
      airiEmotion: 'happy',
      defaultJpLead: '確認済み。ちゃんと通じる日本語だよ。もう少し滑らかな言い方も、下に置いておくね。',
      faithfulEnLine:
        'Checked. That Japanese comes across just fine. I left an even smoother phrasing right below for comparison.',
    };
  }
  if (band === 'almost') {
    return {
      airiPresetId: 'calm_miss',
      airiEmotion: 'normal',
      defaultJpLead: '惜しいね。言いたいことは分かっているよ。少しだけ形を整えれば、きっと通る。',
      faithfulEnLine:
        'Close. I can tell what you’re trying to say. Tighten the phrasing just a little and it will land cleanly.',
    };
  }
  return {
    airiPresetId: 'gentle_care',
    airiEmotion: 'normal',
    defaultJpLead: '少し意味がズレてしまったみたい。問題ないよ、落ち着いてもう一度組み立てよう。',
    faithfulEnLine:
      'It looks like the meaning drifted a bit. No problem; take a breath and let’s rebuild it together.',
  };
}

// =============================================================================
// TIER 1: CONVERSATIONAL NORMALIZATION & LEXICON-AWARE OFFLINE SIMILARITY
// =============================================================================

const normJp = (s: string) =>
  katakanaToHiragana(
    s
      .normalize('NFKC')
      .replace(/[\s、。,.!?！？「」『』〜～…・]/gu, '')
  );

// Natural spoken Japanese fillers/openers that should NEVER cause a valid reply to fail
const CONVERSATIONAL_PREFIX_RE =
  /^(えっと|えーと|えーっと|あのう|あの|じゃあ|じゃ|すみません|すいません|ごめん|ごめんね|あ|ああ|うん|はい|うーん|そうですね|ちなみに|もしもし|ちょっと|わたしは|ぼくは|おれは)+/;

// Natural pragmatic softeners & polite request tails
const CONVERSATIONAL_SUFFIX_RE =
  /(でお願いします|でおねがいします|をお願いします|をおねがいします|お願いします|おねがいします|をください|ください|でいいです|でいいよ|でいい|がいいです|がいいな|がいいよ|がいい|かな|かも|けどね|けれど|けど|んですが|んだけど|んです|のです|よね|よ|ね|な|なぁ|わ)+$/;

// Lazy kanji->kana lookup backed by Living senses + Kurogane's 13,562-entry lexicon
let cachedKanaPairs: Array<[string, string]> | null = null;
function getKanaPairs(): Array<[string, string]> {
  if (cachedKanaPairs) return cachedKanaPairs;
  const map = new Map<string, string>();
  for (const [word, reading] of Object.values(senses)) {
    const w = normJp(word);
    const r = normJp(reading);
    if (w && r && w !== r) map.set(w, r);
  }
  for (const entry of ALL_LEXICON_ENTRIES) {
    if (!entry.word || !entry.reading) continue;
    const w = normJp(entry.word);
    const r = normJp(entry.reading);
    if (w && r && w !== r && !map.has(w)) {
      map.set(w, r);
    }
  }
  // Sort longest first so multi-kanji compounds convert cleanly before single kanji
  cachedKanaPairs = [...map.entries()].sort((a, b) => b[0].length - a[0].length);
  return cachedKanaPairs;
}

function toApproxKana(raw: string): string {
  let s = normJp(raw);
  if (!/[\u4e00-\u9faf]/.test(s)) return s;
  for (const [word, reading] of getKanaPairs()) {
    if (s.includes(word)) {
      s = s.replaceAll(word, reading);
      if (!/[\u4e00-\u9faf]/.test(s)) break;
    }
  }
  return s;
}

function charBigrams(s: string): Set<string> {
  const set = new Set<string>();
  if (s.length <= 1) {
    if (s) set.add(s);
    return set;
  }
  for (let i = 0; i < s.length - 1; i++) {
    set.add(s.slice(i, i + 2));
  }
  return set;
}

function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const setA = charBigrams(a);
  const setB = charBigrams(b);
  let overlap = 0;
  for (const g of setA) {
    if (setB.has(g)) overlap += 1;
  }
  return (2 * overlap) / (setA.size + setB.size);
}

function hasPoliteMarker(s: string): boolean {
  return /(です|ます|ません|ました|ください|お願い|おねがい|でしょうか|いかが|よろしい|すみません)/.test(
    s
  );
}

/**
 * Runs Tier 1 local linguistic evaluation (0ms, 100% offline-capable).
 * Returns `needsGeminiUpgrade: true` when the input is creative/novel and should be
 * semantically evaluated by Tier 2 Gemini (`POST /api/living/evaluate`) if available.
 */
export function evaluateLivingTier1(
  route: Route,
  step: Step,
  input: string,
  save?: PlayerSaveData
): LivingSmartEvalResult {
  const adaptive = computeAdaptiveLivingThreshold(route, step, save);
  const base = evaluateLine(route, step, input, save);
  const rawTrimmed = input.trim();

  // 1. Exact authored match (0ms, 100%, zero Gemini call needed!)
  if (base.verdict === 'match') {
    const split = route.world?.branchSplit ?? 2;
    const alternatives = step === 'build' || step === 'listen' ? [base.example] : prompt(route, step, save).slice(2);
    const detectedBranch: 0 | 1 | undefined =
      route.world && step === 'change'
        ? base.example === alternatives[split]
          ? 1
          : 0
        : undefined;
    const voice = pickAiriVoiceForLivingEval({
      score: 100,
      threshold: adaptive.threshold,
      registerRating: 'pass',
      isCreativePass: false,
    });
    return {
      verdict: 'match',
      source: 'exact',
      score: 100,
      threshold: adaptive.threshold,
      thresholdLabel: adaptive.tierLabel,
      band: 'native',
      example: base.example,
      note:
        step === 'listen' || step === 'build'
          ? base.note
          : `${voice.faithfulEnLine}${base.note && base.note !== 'Correct. Just the result I expected. That comes across naturally and clearly.' ? ` ${base.note}` : ''}`,
      airiJpLead: voice.defaultJpLead,
      airiPresetId: voice.airiPresetId,
      airiEmotion: voice.airiEmotion,
      detectedBranch,
      checks: { meaning: 'pass', grammar: 'pass', naturalness: 'pass', register: 'pass' },
      needsGeminiUpgrade: false,
    };
  }

  // 2. Build/Listen steps remain deterministic (no free-text AI grading needed)
  if (step === 'build' || step === 'listen') {
    return {
      verdict: 'miss',
      source: 'exact',
      score: 25,
      threshold: adaptive.threshold,
      thresholdLabel: adaptive.tierLabel,
      band: 'off_target',
      example: base.example,
      note: `Not quite right. No problem, let’s calmly double-check the order and sound. ${base.note}`,
      airiJpLead: '不正解。問題ない。もう一度、順番と音を落ち着いて確認しよう。',
      airiPresetId: 'calm_miss',
      airiEmotion: 'normal',
      checks: { meaning: 'miss', grammar: 'miss', naturalness: 'partial', register: 'pass' },
      needsGeminiUpgrade: false,
    };
  }

  // 3. Known targeted grammar contrast miss (e.g. をにする, wrong sender, opposite branch!)
  if (base.verdict === 'miss') {
    return {
      verdict: 'miss',
      source: 'offline_smart',
      score: 52,
      threshold: adaptive.threshold,
      thresholdLabel: adaptive.tierLabel,
      band: 'almost',
      example: base.example,
      nativeAlternative: base.example,
      note: `Close. The direction you meant is right, only the form needs adjusting. ${base.note}`,
      airiJpLead: '惜しいね。言いたい方向は合っているよ。形だけ、少し整え直そう。',
      airiPresetId: 'calm_miss',
      airiEmotion: 'normal',
      checks: { meaning: 'partial', grammar: 'miss', naturalness: 'partial', register: 'pass' },
      needsGeminiUpgrade: false,
    };
  }

  // 4. Smart Filler / Softener Stripping — catches valid natural wrappers at 0ms!
  const alternatives = prompt(route, step, save).slice(2);
  const split = route.world?.branchSplit ?? 2;
  const strippedNorm = normJp(rawTrimmed)
    .replace(CONVERSATIONAL_PREFIX_RE, '')
    .replace(CONVERSATIONAL_SUFFIX_RE, '');

  if (strippedNorm.length >= 2) {
    const strippedMatch = evaluateLine(route, step, strippedNorm, save);
    if (strippedMatch.verdict === 'match') {
      const wantsPolite = route.register === 'Polite';
      const userPolite = hasPoliteMarker(rawTrimmed);
      const registerOk: AxisRating = wantsPolite ? (userPolite ? 'pass' : 'partial') : 'pass';
      const score = registerOk === 'pass' ? 92 : 82;
      const passed = score >= adaptive.threshold;
      const detectedBranch: 0 | 1 | undefined =
        route.world && step === 'change'
          ? strippedMatch.example === alternatives[split]
            ? 1
            : 0
          : undefined;
      const voice = pickAiriVoiceForLivingEval({
        score,
        threshold: adaptive.threshold,
        registerRating: registerOk,
        isCreativePass: true,
      });
      return {
        verdict: passed ? 'match' : 'miss',
        source: 'offline_smart',
        score,
        threshold: adaptive.threshold,
        thresholdLabel: adaptive.tierLabel,
        band: classifyLivingScoreBand(score, adaptive.threshold),
        example: strippedMatch.example,
        nativeAlternative: strippedMatch.example,
        note:
          registerOk === 'pass'
            ? `${voice.faithfulEnLine} Another common way to phrase it is 「${strippedMatch.example}」.`
            : `${voice.faithfulEnLine} This situation expects polite Japanese (${route.register}), like 「${strippedMatch.example}」.`,
        airiJpLead: voice.defaultJpLead,
        airiPresetId: voice.airiPresetId,
        airiEmotion: voice.airiEmotion,
        detectedBranch,
        checks: {
          meaning: 'pass',
          grammar: 'pass',
          naturalness: 'pass',
          register: registerOk,
        },
        // Still allow Gemini only if register didn't pass threshold; otherwise instant 0ms pass!
        needsGeminiUpgrade: !passed,
      };
    }
  }

  // 5. Lexicon-backed Kana & Bigram Similarity Fallback (smart offline baseline + triggers Tier 2 Gemini!)
  const userKana = toApproxKana(rawTrimmed);
  const strippedUserKana = toApproxKana(strippedNorm || rawTrimmed);
  let bestSim = 0;
  let bestAltIndex = 0;
  for (let i = 0; i < alternatives.length; i++) {
    const altKana = toApproxKana(alternatives[i]);
    const sim = Math.max(diceSimilarity(userKana, altKana), diceSimilarity(strippedUserKana, altKana));
    if (sim > bestSim) {
      bestSim = sim;
      bestAltIndex = i;
    }
  }

  const bestAlt = alternatives[bestAltIndex] ?? base.example;
  const detectedBranch: 0 | 1 | undefined =
    route.world && step === 'change' ? (bestAltIndex >= split ? 1 : 0) : undefined;

  const hasJpScript = /[\u3040-\u30ff\u4e00-\u9faf]/.test(rawTrimmed);
  const wantsPolite = route.register === 'Polite';
  const userPolite = hasPoliteMarker(rawTrimmed);
  const registerRating: AxisRating = wantsPolite
    ? userPolite
      ? 'pass'
      : 'partial'
    : userPolite
      ? 'partial'
      : 'pass';

  const rawScore = !hasJpScript
    ? 10
    : Math.max(
        18,
        Math.min(
          89,
          Math.round(bestSim * 96) - (wantsPolite && !userPolite ? 8 : 0)
        )
      );

  const passedOffline = hasJpScript && rawScore >= adaptive.threshold && bestSim >= 0.72;
  const band = classifyLivingScoreBand(rawScore, adaptive.threshold);
  const voice = pickAiriVoiceForLivingEval({
    score: rawScore,
    threshold: adaptive.threshold,
    registerRating,
    isCreativePass: passedOffline,
  });

  return {
    verdict: passedOffline ? 'match' : 'miss',
    source: 'offline_smart',
    score: rawScore,
    threshold: adaptive.threshold,
    thresholdLabel: adaptive.tierLabel,
    band,
    example: bestAlt,
    nativeAlternative: bestAlt,
    note: !hasJpScript
      ? 'Type your reply in Japanese (hiragana, katakana, or kanji) so I can evaluate it accurately.'
      : passedOffline
        ? `${voice.faithfulEnLine} (${rawScore}% offline estimate; target phrasing: 「${bestAlt}」.)`
        : rawScore >= 45
          ? `${voice.faithfulEnLine} (${rawScore}% offline estimate, need ${adaptive.threshold}%.) Compare against 「${bestAlt}」 or adjust the particle/ending.`
          : `${voice.faithfulEnLine} (${rawScore}% offline estimate.) Re-read the cue and try answering directly in Japanese.`,
    airiJpLead: voice.defaultJpLead,
    airiPresetId: voice.airiPresetId,
    airiEmotion: voice.airiEmotion,
    detectedBranch,
    checks: {
      meaning: rawScore >= 72 ? 'pass' : rawScore >= 45 ? 'partial' : 'miss',
      grammar: rawScore >= 78 ? 'pass' : rawScore >= 50 ? 'partial' : 'miss',
      naturalness: rawScore >= 82 ? 'pass' : rawScore >= 52 ? 'partial' : 'miss',
      register: registerRating,
    },
    needsGeminiUpgrade: hasJpScript,
  };
}

/**
 * Calls Tier 2 Live Gemini Semantic Japanese Grader (`POST /api/living/evaluate`).
 * Falls back cleanly to the already-computed Tier 1 linguistic result if offline or timed out.
 */
export async function evaluateLivingWithSmartGrader(params: {
  route: Route;
  step: Step;
  input: string;
  save?: PlayerSaveData;
  previousReply?: string;
  signal?: AbortSignal;
}): Promise<LivingSmartEvalResult> {
  const tier1 = evaluateLivingTier1(params.route, params.step, params.input, params.save);
  if (!tier1.needsGeminiUpgrade) {
    return tier1;
  }

  const [incoming, goal, ...alternatives] = prompt(params.route, params.step, params.save);
  const split = params.route.world?.branchSplit ?? 2;

  try {
    const res = await fetch('/api/living/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        routeId: params.route.id,
        routeTitle: params.route.title,
        who: params.route.who,
        register: params.route.register,
        band: params.route.band,
        step: params.step,
        incoming,
        goal,
        previousReply: params.previousReply,
        userInput: params.input.trim().slice(0, 180),
        sampleAnswers: alternatives.slice(0, 10),
        branchSplit: params.route.world && params.step === 'change' ? split : undefined,
        threshold: tier1.threshold,
        thresholdLabel: tier1.thresholdLabel,
        tip: params.route.tip,
      }),
    });
    if (!res.ok) return tier1;

    const data = (await res.json()) as {
      ok?: boolean;
      fallback?: boolean;
      score?: number;
      verdict?: 'match' | 'miss';
      checks?: LivingSmartEvalResult['checks'];
      detectedBranch?: 0 | 1;
      whatYouSaid?: string;
      nativeAlternative?: string;
      note?: string;
      airiJpLead?: string;
      airiPresetId?: BuiltinVoiSonaPresetId;
      airiEmotion?: AiriVoiceEmotion;
      modelLabel?: string;
      latencyMs?: number;
    };

    if (!data?.ok || data.fallback || typeof data.score !== 'number') {
      return tier1;
    }

    const score = Math.max(0, Math.min(100, Math.round(data.score)));
    const passed = score >= tier1.threshold;
    const band = classifyLivingScoreBand(score, tier1.threshold);
    const checks: LivingSmartEvalResult['checks'] = {
      meaning: data.checks?.meaning ?? tier1.checks.meaning,
      grammar: data.checks?.grammar ?? tier1.checks.grammar,
      naturalness: data.checks?.naturalness ?? tier1.checks.naturalness,
      register: data.checks?.register ?? tier1.checks.register,
    };
    const voiceFallback = pickAiriVoiceForLivingEval({
      score,
      threshold: tier1.threshold,
      registerRating: checks.register,
      isCreativePass: passed,
    });

    const detectedBranch =
      params.route.world && params.step === 'change'
        ? data.detectedBranch === 1
          ? 1
          : 0
        : undefined;
    const branchExample =
      detectedBranch === 1 && alternatives[split]
        ? alternatives[split]
        : alternatives[0] ?? tier1.example;

    return {
      verdict: passed ? 'match' : 'miss',
      source: 'gemini_live',
      score,
      threshold: tier1.threshold,
      thresholdLabel: tier1.thresholdLabel,
      band,
      example: branchExample,
      nativeAlternative: data.nativeAlternative?.trim() || branchExample,
      whatYouSaid: data.whatYouSaid?.trim() || undefined,
      note: data.note?.trim() || tier1.note,
      airiJpLead: data.airiJpLead
        ? sanitizeTextForVoiSonaTalk(data.airiJpLead, 'sentence')
        : voiceFallback.defaultJpLead,
      airiPresetId: data.airiPresetId ?? voiceFallback.airiPresetId,
      airiEmotion: data.airiEmotion ?? voiceFallback.airiEmotion,
      detectedBranch,
      checks,
      needsGeminiUpgrade: false,
      modelLabel: data.modelLabel,
      latencyMs: data.latencyMs,
    };
  } catch {
    return tier1;
  }
}
