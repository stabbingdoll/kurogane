// =============================================================================
// KUROGANE - CONJUGATION & SENTENCE FORGE ENGINE (PURE TS)
// Zero CSS/DOM imports so Node ESM tests load cleanly.
//
// Provides:
// - Flexible Japanese normalizer (kana/kanji/punctuation/fullwidth variants)
// - Targeted diagnostic grader for Form Forge, Sentence Forge & Sentence Surgery
// - Surgical span-diff highlighter showing exact changed segments
// - Drill session builders across classes, modules, bands, or mixed recall
// - Safe progress summary reading save.living.grammar.conjugation
// =============================================================================

import {
  CONJUGATION_CURRICULUM_MODULES,
  FORM_FORGE_PRESETS,
  SENTENCE_FORGE_CHALLENGES,
  SENTENCE_SURGERY_DRILLS,
  type SentenceForgeChallenge,
  type SentenceSurgeryDrill,
  type SurgeryTransformKind,
} from '../data/livingConjugationCurriculum';
import {
  conjugateLexeme,
  type ConjugationBand,
  type ConjugationFormKey,
  type ConjugationLexeme,
  type ConjugationWordClass,
} from './japaneseConjugator';
import type { PlayerSaveData } from '../types/kanji';
import { katakanaToHiragana } from '../utils/japanese';

export type ForgeVerdict = 'clean' | 'alternate' | 'kana_match' | 'partial' | 'miss';

export interface DiffSpan {
  text: string;
  kind: 'same' | 'removed' | 'added';
}

export interface ForgeGradeResult {
  correct: boolean;
  verdict: ForgeVerdict;
  expectedSurface: string;
  expectedReading: string;
  matchedVariant?: string;
  feedbackJp: string;
  feedbackEn: string;
  tip?: string;
  diffSpans?: DiffSpan[];
}

export interface FormDrillItem {
  id: string;
  lexeme: ConjugationLexeme;
  formKey: ConjugationFormKey;
  clueEn: string;
  kanaChips: string[];
}

export interface ConjugationProgressSummary {
  totalAttempts: number;
  cleanPasses: number;
  accuracyPct: number;
  sentencesSolved: number;
  surgerySolved: number;
  practicedClasses: number;
  practicedForms: number;
  modulesChecked: number;
  moduleTotal: number;
}

/**
 * Normalizes Japanese strings for flexible yet accurate grading:
 * trims whitespace, removes full/half-width spaces and punctuation,
 * converts katakana to hiragana for kana-equivalence checks.
 */
export function normalizeJpForGrading(input: string, foldKatakana = false): string {
  const cleaned = input
    .normalize('NFKC')
    .replace(/[\s\u3000]+/g, '')
    .replace(/[。、？！?!.,・…「」『』()（）\-~〜]/g, '')
    .trim();
  return foldKatakana ? katakanaToHiragana(cleaned) : cleaned;
}

const FORGE_KANJI_DIGITS: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

function forgeKanjiNum(raw: string): number | null {
  if (/^\d+$/.test(raw)) return Number(raw);
  let total = 0;
  let cur = 0;
  for (const ch of raw) {
    if (ch in FORGE_KANJI_DIGITS) cur = FORGE_KANJI_DIGITS[ch];
    else if (ch === '十') {
      total += (cur || 1) * 10;
      cur = 0;
    } else if (ch === '百') {
      total += (cur || 1) * 100;
      cur = 0;
    } else return null;
  }
  return total + cur;
}

/**
 * Canonicalizes natural Japanese orthographic variants (numerals, safe kanji/kana pairs,
 * directional へ/に, and spoken contractions) WITHOUT erasing particles, polarity, or tense.
 */
function canonicalizeSentenceVariant(
  raw: string,
  opts: {
    allowTrailingToneStrip?: boolean;
    allowDirectionalHeNi?: boolean;
    allowContractions?: boolean;
    foldKatakana?: boolean;
  }
): string {
  let s = normalizeJpForGrading(raw, opts.foldKatakana);
  if (!s) return s;

  // Normalize kanji numerals with counter/time units (三時 <-> 3時, 二時間 <-> 2時間)
  s = s.replace(
    /([〇零一二三四五六七八九十百]+)(時間|時|分|冊|階|日|回|度|人|枚|個|円)/g,
    (_, num: string, unit: string) => {
      const n = forgeKanjiNum(num);
      return n !== null ? `${n}${unit}` : `${num}${unit}`;
    }
  );

  // Safe orthographic kanji/kana equivalents (never alters tense, polarity, or particle role)
  s = s
    .replace(/居る/g, 'いる')
    .replace(/良くない/g, 'よくない')
    .replace(/良かった/g, 'よかった')
    .replace(/良ければ/g, 'よければ')
    .replace(/朝ご飯|朝御飯/g, '朝ごはん')
    .replace(/ご飯|御飯/g, 'ごはん')
    .replace(/お店/g, '店')
    .replace(/聴き/g, '聞き')
    .replace(/聴い/g, '聞い')
    .replace(/聴く/g, '聞く')
    .replace(/聴け/g, '聞け')
    .replace(/僕/g, '私')
    .replace(/俺/g, '私');

  if (opts.allowContractions) {
    s = s
      .replace(/ている/g, 'てる')
      .replace(/ていた/g, 'てた')
      .replace(/ていない/g, 'てない')
      .replace(/ておく/g, 'とく')
      .replace(/ておいて/g, 'といて')
      .replace(/てしまう/g, 'ちゃう')
      .replace(/てしまった/g, 'ちゃった');
  }

  // Directional へ <-> に only before motion/arrival stems (never touches で vs に!)
  if (opts.allowDirectionalHeNi) {
    s = s.replace(/へ(?=(?:行|い|来|き|こ|帰|かえ|着|つ|向|む|戻|もど))/g, 'に');
  }

  // Optional trailing tone particles (よ/ね/な/よね/わ) when not testing questions
  if (opts.allowTrailingToneStrip) {
    s = s.replace(/(?:よね|よな|よ|ね|な|わ)+$/, '');
    // Optional plain だ after な-adj/noun ending (e.g. 好きだ <-> 好き)
    if (/(?:好き|嫌い|元気|静か|便利|大変|大丈夫)だ$/.test(s)) {
      s = s.slice(0, -1);
    }
  }

  return s;
}

const OPTIONAL_LEADING_CONTEXT_RX = /^(?:今|いま|私は|わたしは|私たちは|わたしたちは|ここでは|ここは)/;
const SUBORDINATE_MARKER_RX = /(?:たら|ので|のに|のとき|たとき|るとき|いるとき|いたとき|ないとき|の時|た時|る時|いる時|いた時|ない時|なら|れば|えば|けば|げば|せば|てば|めば|べば|ねば|から|けど|けれど|ながら|つつ)/;

function splitSimpleAdjunctSignature(s: string): { prefixChunks: string[]; predicate: string } | null {
  if (!s || SUBORDINATE_MARKER_RX.test(s)) return null;
  const chunks: string[] = [];
  const rx = /[\u4e00-\u9faf\u3040-\u309f\u30a0-\u30ff0-9]+?(?:に|で|へ|を|から|まで|より)/g;
  let lastEnd = 0;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(s)) !== null) {
    if (m.index !== lastEnd) return null;
    chunks.push(m[0]);
    lastEnd = m.index + m[0].length;
  }
  const predicate = s.slice(lastEnd);
  if (chunks.length < 2 || !predicate) return null;
  return { prefixChunks: [...chunks].sort(), predicate };
}

function sentencesMatchEquivalent(
  userRaw: string,
  candidateRaw: string,
  opts: {
    targetSurface: string;
    isQuestion: boolean;
    isPoliteStrict: boolean;
    allowOptionalLeading: boolean;
    foldKatakana?: boolean;
  }
): boolean {
  const allowTrailingToneStrip = !opts.isQuestion;
  const uCanon = canonicalizeSentenceVariant(userRaw, {
    allowTrailingToneStrip,
    allowDirectionalHeNi: true,
    allowContractions: true,
    foldKatakana: opts.foldKatakana,
  });
  const cCanon = canonicalizeSentenceVariant(candidateRaw, {
    allowTrailingToneStrip,
    allowDirectionalHeNi: true,
    allowContractions: true,
    foldKatakana: opts.foldKatakana,
  });
  if (!uCanon || !cCanon) return false;

  // Enforce strict politeness match when polite target is explicitly tested
  if (opts.isPoliteStrict) {
    const cIsPolite = /(?:ます|ました|ません|ませんでした|でした|です|ください|ませんか|でしょうか|でしょう|ございます)(?:よ|ね)?$/.test(cCanon);
    const uIsPolite = /(?:ます|ました|ません|ませんでした|でした|です|ください|ませんか|でしょうか|でしょう|ございます)(?:よ|ね)?$/.test(uCanon);
    if (cIsPolite !== uIsPolite) return false;
  }

  if (uCanon === cCanon) return true;

  // Optional recoverable leading context/subject (e.g. 今 in 今、駅にいるよ。 -> 駅にいる。)
  if (opts.allowOptionalLeading) {
    const targetNorm = normalizeJpForGrading(opts.targetSurface, opts.foldKatakana);
    const leadMatch = cCanon.match(OPTIONAL_LEADING_CONTEXT_RX);
    if (leadMatch && !targetNorm.includes(leadMatch[0])) {
      const cTrimmed = cCanon.slice(leadMatch[0].length);
      if (cTrimmed && uCanon === cTrimmed) return true;
      // Also allow user omitting leading context + matching safe adjunct order
      const uTrimmed = uCanon.replace(OPTIONAL_LEADING_CONTEXT_RX, '');
      if (cTrimmed && uTrimmed === cTrimmed && !targetNorm.includes(uCanon.match(OPTIONAL_LEADING_CONTEXT_RX)?.[0] ?? '§')) {
        return true;
      }
    }
  }

  // Natural word-order equivalence of particle-tagged adjuncts in a simple clause
  // e.g. 三時に駅に着く ≡ 駅に三時に着く
  const uSig = splitSimpleAdjunctSignature(uCanon);
  const cSig = splitSimpleAdjunctSignature(cCanon);
  if (
    uSig &&
    cSig &&
    uSig.predicate === cSig.predicate &&
    uSig.prefixChunks.length === cSig.prefixChunks.length &&
    uSig.prefixChunks.every((ch, i) => ch === cSig.prefixChunks[i])
  ) {
    return true;
  }

  return false;
}

/** Computes a surgical prefix/middle/suffix span diff between two Japanese strings. */
export function computeSpanDiff(source: string, target: string): DiffSpan[] {
  const a = Array.from(source);
  const b = Array.from(target);

  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }

  const spans: DiffSpan[] = [];
  const head = a.slice(0, prefix).join('');
  const midA = a.slice(prefix, a.length - suffix).join('');
  const midB = b.slice(prefix, b.length - suffix).join('');
  const tail = a.slice(a.length - suffix).join('');

  if (head) spans.push({ text: head, kind: 'same' });
  if (midA) spans.push({ text: midA, kind: 'removed' });
  if (midB) spans.push({ text: midB, kind: 'added' });
  if (tail) spans.push({ text: tail, kind: 'same' });

  return spans.length > 0 ? spans : [{ text: target, kind: 'same' }];
}

/** Diagnoses common learner conjugation mistakes with specific explanations. */
function diagnoseCommonFormMistake(
  lexeme: ConjugationLexeme,
  formKey: ConjugationFormKey,
  normInput: string,
  normKana: string,
  expectedSurface: string,
  expectedReading: string
): { jp: string; en: string } | null {
  // 1. 行く exception (行いて / 行いた)
  if (lexeme.exception === 'iku' && (formKey === 'te' || formKey === 'plain_past' || formKey === 'cond_tara')) {
    if (normInput.includes('行い') || normKana.includes('いい')) {
      return {
        jp: `「行く」は例外だよ。「行い」じゃなくて「${expectedSurface}（${expectedReading}）」になるの。`,
        en: `行く is the famous godan exception: always ${expectedSurface} (${expectedReading}) instead of regular く -> い.`,
      };
    }
  }

  // 2. いい -> いくない / いかった / いくて / いければ
  if (lexeme.exception === 'ii_yoi' && (normKana.includes('いく') || normKana.includes('いか') || normKana.includes('いけれ') || normKana.includes('いそう'))) {
    return {
      jp: `「いい」は活用するとき必ず「よ」から始まるよ。正解は「${expectedSurface}」。`,
      en: `いい always switches to historic stem よ when inflecting -> ${expectedSurface} (${expectedReading}).`,
    };
  }

  // 3. 来る reading mistakes (きない / きられる / きさせる / きよう)
  if (lexeme.wordClass === 'kuru' && (formKey === 'plain_neg' || formKey === 'plain_past_neg' || formKey === 'potential' || formKey === 'passive' || formKey === 'causative' || formKey === 'volitional')) {
    if (normKana.startsWith('き') || normKana.includes('きられ') || normKana.includes('きさせ')) {
      return {
        jp: `「来る」はこの形では「き」じゃなくて「こ」と読むよ。「${expectedReading}」だよ。`,
        en: `For this form, 来 shifts reading to こ -> ${expectedSurface} (${expectedReading}).`,
      };
    }
  }

  // 4. ある -> あらない / あらなかった
  if (lexeme.exception === 'aru' && (normKana.includes('あらな') || normKana.includes('あらなか'))) {
    return {
      jp: `「ある」の否定は「あらない」じゃなくて「${expectedSurface}」一語だよ。`,
      en: `Negative of ある is simply ${expectedSurface} (never あらない).`,
    };
  }

  // 5. Godan -eru/-iru treated as ichidan (e.g. 帰ます, 知ない, 走た)
  if (lexeme.wordClass === 'godan' && lexeme.godanEnding === 'る') {
    const rDropStem = lexeme.surface.slice(0, -1);
    if (
      (formKey === 'polite_nonpast' && normInput === `${rDropStem}ます`) ||
      (formKey === 'plain_neg' && normInput === `${rDropStem}ない`) ||
      (formKey === 'plain_past' && normInput === `${rDropStem}た`) ||
      (formKey === 'te' && normInput === `${rDropStem}て`)
    ) {
      return {
        jp: `「${lexeme.surface}」は見た目は一段っぽいけど五段動詞だよ。正解は「${expectedSurface}」。`,
        en: `${lexeme.surface} is a tricky godan る-verb, not ichidan! Inflect る across the r-row -> ${expectedSurface}.`,
      };
    }
  }

  // 6. う-godan negative using あ instead of わ
  if (lexeme.wordClass === 'godan' && lexeme.godanEnding === 'う' && formKey === 'plain_neg') {
    if (normKana.endsWith('あない')) {
      return {
        jp: `う語尾の五段動詞は「あ」じゃなくて「わ」だよ。「${expectedSurface}」だね。`,
        en: `Godan verbs ending in う shift to わ (never あ) before ない -> ${expectedSurface}.`,
      };
    }
  }

  // 7. Voiced ぐ te/ta devoiced to いて/いた
  if (lexeme.wordClass === 'godan' && lexeme.godanEnding === 'ぐ' && (formKey === 'te' || formKey === 'plain_past')) {
    if (normKana.endsWith('いて') || normKana.endsWith('いた')) {
      return {
        jp: `「${lexeme.surface}」は濁点の「ぐ」だから、て形・た形も濁るよ。「${expectedSurface}」。`,
        en: `Voiced ぐ keeps its voicing -> いで / いだ (${expectedSurface}).`,
      };
    }
  }

  // 8. い-adjective polite past いでした mistake or な-adj の before noun
  if (lexeme.wordClass === 'i_adj' && formKey === 'polite_past' && normKana.endsWith('いでした')) {
    return {
      jp: `い形容詞は「いでした」じゃなく「かった＋です」だよ。「${expectedSurface}」。`,
      en: `Never attach でした to い! Inflect to かった first -> ${expectedSurface}.`,
    };
  }
  if (lexeme.wordClass === 'na_adj' && formKey === 'attributive' && normInput === `${lexeme.surface}の`) {
    return {
      jp: `「${lexeme.surface}」はな形容詞だから、名詞の前は「の」じゃなく「な」だよ。`,
      en: `な-adjectives bridge to nouns with な (${expectedSurface}), not の.`,
    };
  }

  return null;
}

/** Grades a Form Forge conjugation attempt. */
export function gradeFormForgeAttempt(
  lexeme: ConjugationLexeme,
  formKey: ConjugationFormKey,
  typedInput: string
): ForgeGradeResult {
  const form = conjugateLexeme(lexeme)[formKey];
  if (!form.applicable) {
    return {
      correct: false,
      verdict: 'miss',
      expectedSurface: 'N/A',
      expectedReading: '',
      feedbackJp: 'この品詞ではその活用形は使わないよ。',
      feedbackEn: form.notes,
    };
  }

  const normIn = normalizeJpForGrading(typedInput);
  const normInKana = normalizeJpForGrading(typedInput, true);
  const normExpected = normalizeJpForGrading(form.surface);
  const normReading = normalizeJpForGrading(form.reading, true);

  if (!normIn) {
    return {
      correct: false,
      verdict: 'miss',
      expectedSurface: form.surface,
      expectedReading: form.reading,
      feedbackJp: 'まずは形を入力かブロックで組んでみよう。',
      feedbackEn: `Try forming ${form.label} for ${lexeme.surface} (${lexeme.reading}).`,
      tip: form.notes,
    };
  }

  if (normIn === normExpected) {
    return {
      correct: true,
      verdict: 'clean',
      expectedSurface: form.surface,
      expectedReading: form.reading,
      feedbackJp: `「${form.surface}」。きれいに出たね。`,
      feedbackEn: `Exact match: ${form.surface} (${form.reading}).`,
      tip: form.notes,
    };
  }

  const altSurfs = form.altSurfaces ?? [];
  const altReads = form.altReadings ?? [];
  for (let i = 0; i < altSurfs.length; i++) {
    if (normIn === normalizeJpForGrading(altSurfs[i])) {
      return {
        correct: true,
        verdict: 'alternate',
        expectedSurface: form.surface,
        expectedReading: form.reading,
        matchedVariant: altSurfs[i],
        feedbackJp: `「${altSurfs[i]}」もすごく自然な形だよ。`,
        feedbackEn: `Valid natural variant! Standard chart form is ${form.surface}.`,
        tip: form.notes,
      };
    }
    if (altReads[i] && normInKana === normalizeJpForGrading(altReads[i], true)) {
      return {
        correct: true,
        verdict: 'kana_match',
        expectedSurface: form.surface,
        expectedReading: form.reading,
        matchedVariant: altSurfs[i],
        feedbackJp: `読み方ばっちり。漢字なら「${altSurfs[i]}」になるよ。`,
        feedbackEn: `Correct reading of a valid alternate (${altSurfs[i]}). Standard form: ${form.surface}.`,
        tip: form.notes,
      };
    }
  }

  if (normInKana === normReading) {
    return {
      correct: true,
      verdict: 'kana_match',
      expectedSurface: form.surface,
      expectedReading: form.reading,
      feedbackJp: `読みは正解だよ。表記だと「${form.surface}」って書くの。`,
      feedbackEn: `Exact reading match! Kanji spelling is ${form.surface}.`,
      tip: form.notes,
    };
  }

  const diagnosis = diagnoseCommonFormMistake(
    lexeme,
    formKey,
    normIn,
    normInKana,
    form.surface,
    form.reading
  );
  if (diagnosis) {
    return {
      correct: false,
      verdict: 'miss',
      expectedSurface: form.surface,
      expectedReading: form.reading,
      feedbackJp: diagnosis.jp,
      feedbackEn: diagnosis.en,
      tip: form.notes,
      diffSpans: computeSpanDiff(typedInput.trim(), form.surface),
    };
  }

  return {
    correct: false,
    verdict: 'miss',
    expectedSurface: form.surface,
    expectedReading: form.reading,
    feedbackJp: `惜しいね。「${form.surface}（${form.reading}）」になるよ。`,
    feedbackEn: `Not quite. Target ${form.label} is ${form.surface} (${form.reading}).`,
    tip: form.notes,
    diffSpans: computeSpanDiff(typedInput.trim(), form.surface),
  };
}

/** Grades a Sentence Forge contextual production challenge. */
export function gradeSentenceForgeAttempt(
  challenge: SentenceForgeChallenge,
  typedInput: string
): ForgeGradeResult {
  const normIn = normalizeJpForGrading(typedInput);
  const normInKana = normalizeJpForGrading(typedInput, true);
  const normSample = normalizeJpForGrading(challenge.sampleJp);
  const normSampleReading = normalizeJpForGrading(challenge.sampleReading, true);
  const normTarget = normalizeJpForGrading(challenge.targetSurface);
  const normTargetKana = normalizeJpForGrading(challenge.targetSurface, true);

  if (!normIn) {
    return {
      correct: false,
      verdict: 'miss',
      expectedSurface: challenge.sampleJp,
      expectedReading: challenge.sampleReading,
      feedbackJp: '文を組み立てるか、直接入力してみてね。',
      feedbackEn: challenge.hint,
    };
  }

  if (normIn === normSample) {
    return {
      correct: true,
      verdict: 'clean',
      expectedSurface: challenge.sampleJp,
      expectedReading: challenge.sampleReading,
      feedbackJp: `完璧。「${challenge.sampleJp}」`,
      feedbackEn: `Clean natural sentence! ${challenge.airiNoteEn}`,
      tip: challenge.airiNoteJp,
    };
  }

  for (const acc of challenge.acceptedJp) {
    const nAcc = normalizeJpForGrading(acc);
    if (normIn === nAcc) {
      return {
        correct: true,
        verdict: 'alternate',
        expectedSurface: challenge.sampleJp,
        expectedReading: challenge.sampleReading,
        matchedVariant: acc,
        feedbackJp: `自然な言い方だね。「${acc}」でバッチリ伝わるよ。`,
        feedbackEn: `Accepted natural variant! Model answer: ${challenge.sampleJp}.`,
        tip: challenge.airiNoteJp,
      };
    }
    if (normInKana === normalizeJpForGrading(acc, true)) {
      return {
        correct: true,
        verdict: 'kana_match',
        expectedSurface: challenge.sampleJp,
        expectedReading: challenge.sampleReading,
        matchedVariant: acc,
        feedbackJp: `音と形は合ってるよ。漢字を交えると「${challenge.sampleJp}」だね。`,
        feedbackEn: `Correct kana reading! Standard kanji phrasing: ${challenge.sampleJp}.`,
        tip: challenge.airiNoteJp,
      };
    }
  }

  if (normInKana === normSampleReading) {
    return {
      correct: true,
      verdict: 'kana_match',
      expectedSurface: challenge.sampleJp,
      expectedReading: challenge.sampleReading,
      feedbackJp: `読みは正確だよ。表記例：「${challenge.sampleJp}」`,
      feedbackEn: `Correct reading! Written form: ${challenge.sampleJp}.`,
      tip: challenge.airiNoteJp,
    };
  }

  // Principled grammatical/contextual equivalence check (optional tone particlesよ/ね/な,
  // recoverable leading context like 今/私は, directional へ/に, numerals, safe adjunct order)
  const isQuestion = /[?？]/.test(challenge.sampleJp) || /(?:か|の)[。?!！？]?$/.test(challenge.sampleJp);
  const isPoliteStrict =
    /\bpolite\b/i.test(challenge.promptEn) ||
    /(?:ます|ました|ません|ませんでした|でした|ください|ませんか|でしょうか)$/.test(
      normalizeJpForGrading(challenge.targetSurface)
    );
  const equivOpts = {
    targetSurface: challenge.targetSurface,
    isQuestion,
    isPoliteStrict,
    allowOptionalLeading: true,
  };
  const candidates = [challenge.sampleJp, ...challenge.acceptedJp];
  if (candidates.some((cand) => sentencesMatchEquivalent(typedInput, cand, equivOpts))) {
    return {
      correct: true,
      verdict: 'alternate',
      expectedSurface: challenge.sampleJp,
      expectedReading: challenge.sampleReading,
      matchedVariant: typedInput.trim(),
      feedbackJp: `「${typedInput.trim()}」も自然で正しい言い方だよ。`,
      feedbackEn: `Grammatically valid natural alternative! Model answer: ${challenge.sampleJp}.`,
      tip: challenge.airiNoteJp,
    };
  }
  const readingCandidates = [challenge.sampleReading, ...challenge.acceptedJp];
  if (
    readingCandidates.some((cand) =>
      sentencesMatchEquivalent(typedInput, cand, { ...equivOpts, foldKatakana: true })
    )
  ) {
    return {
      correct: true,
      verdict: 'kana_match',
      expectedSurface: challenge.sampleJp,
      expectedReading: challenge.sampleReading,
      matchedVariant: typedInput.trim(),
      feedbackJp: `音と形は合ってるよ。漢字を交えると「${challenge.sampleJp}」だね。`,
      feedbackEn: `Valid natural reading! Written form: ${challenge.sampleJp}.`,
      tip: challenge.airiNoteJp,
    };
  }

  const hasTarget = normIn.includes(normTarget) || normInKana.includes(normTargetKana);
  if (hasTarget) {
    return {
      correct: false,
      verdict: 'partial',
      expectedSurface: challenge.sampleJp,
      expectedReading: challenge.sampleReading,
      feedbackJp: `肝心の活用形「${challenge.targetSurface}」は合ってるよ。助詞か語順を少し整えてみよう。`,
      feedbackEn: `You nailed the target inflection (${challenge.targetSurface})! Check surrounding particles or wording vs: ${challenge.sampleJp}.`,
      tip: challenge.hint,
      diffSpans: computeSpanDiff(typedInput.trim(), challenge.sampleJp),
    };
  }

  return {
    correct: false,
    verdict: 'miss',
    expectedSurface: challenge.sampleJp,
    expectedReading: challenge.sampleReading,
    feedbackJp: `目標の形「${challenge.targetSurface}」が入るように組み直してみてね。`,
    feedbackEn: `Target form missing (${challenge.targetSurface}). Hint: ${challenge.hint}`,
    tip: challenge.airiNoteJp,
    diffSpans: computeSpanDiff(typedInput.trim(), challenge.sampleJp),
  };
}

/** Grades a Sentence Surgery transformation drill with surgical span-diff output. */
export function gradeSentenceSurgeryAttempt(
  drill: SentenceSurgeryDrill,
  typedInput: string
): ForgeGradeResult {
  const normIn = normalizeJpForGrading(typedInput);
  const normInKana = normalizeJpForGrading(typedInput, true);
  const normTarget = normalizeJpForGrading(drill.targetJp);
  const normTargetReading = normalizeJpForGrading(drill.targetReading, true);
  const surgicalDiff = computeSpanDiff(drill.sourceJp, drill.targetJp);

  if (!normIn) {
    return {
      correct: false,
      verdict: 'miss',
      expectedSurface: drill.targetJp,
      expectedReading: drill.targetReading,
      feedbackJp: '元の文から必要な部分だけ書き換えてみよう。',
      feedbackEn: drill.instructionEn,
      diffSpans: surgicalDiff,
    };
  }

  if (normIn === normTarget) {
    return {
      correct: true,
      verdict: 'clean',
      expectedSurface: drill.targetJp,
      expectedReading: drill.targetReading,
      feedbackJp: `正確な書き換え。「${drill.changedFocus}」がきれいに変わったね。`,
      feedbackEn: `Surgical match! ${drill.explanationEn}`,
      tip: drill.explanationJp,
      diffSpans: surgicalDiff,
    };
  }

  for (const acc of drill.acceptedJp) {
    if (normIn === normalizeJpForGrading(acc)) {
      return {
        correct: true,
        verdict: 'alternate',
        expectedSurface: drill.targetJp,
        expectedReading: drill.targetReading,
        matchedVariant: acc,
        feedbackJp: `その書き換えも自然だよ。「${acc}」`,
        feedbackEn: `Valid natural transformation! Model answer: ${drill.targetJp}.`,
        tip: drill.explanationJp,
        diffSpans: surgicalDiff,
      };
    }
    if (normInKana === normalizeJpForGrading(acc, true)) {
      return {
        correct: true,
        verdict: 'kana_match',
        expectedSurface: drill.targetJp,
        expectedReading: drill.targetReading,
        matchedVariant: acc,
        feedbackJp: `読みは合ってるよ。漢字だと「${drill.targetJp}」。`,
        feedbackEn: `Correct reading! Standard form: ${drill.targetJp}.`,
        tip: drill.explanationJp,
        diffSpans: surgicalDiff,
      };
    }
  }

  if (normInKana === normTargetReading) {
    return {
      correct: true,
      verdict: 'kana_match',
      expectedSurface: drill.targetJp,
      expectedReading: drill.targetReading,
      feedbackJp: `音はぴったり。表記例：「${drill.targetJp}」`,
      feedbackEn: `Correct reading! Written form: ${drill.targetJp}.`,
      tip: drill.explanationJp,
      diffSpans: surgicalDiff,
    };
  }

  const isQuestion = /[?？]/.test(drill.targetJp) || /(?:か|の)[。?!！？]?$/.test(drill.targetJp);
  const isPoliteStrict =
    /(?:polite|register|formal|casual|plain)/i.test(`${drill.kind} ${drill.goalLabel} ${drill.instructionEn}`) ||
    /(?:ます|ました|ません|ませんでした|でした|ください|ませんか)$/.test(normTarget);
  const surgeryEquivOpts = {
    targetSurface: drill.changedFocus || drill.targetJp,
    isQuestion,
    isPoliteStrict,
    allowOptionalLeading: false,
  };
  const surgeryCandidates = [drill.targetJp, ...drill.acceptedJp];
  if (surgeryCandidates.some((cand) => sentencesMatchEquivalent(typedInput, cand, surgeryEquivOpts))) {
    return {
      correct: true,
      verdict: 'alternate',
      expectedSurface: drill.targetJp,
      expectedReading: drill.targetReading,
      matchedVariant: typedInput.trim(),
      feedbackJp: `「${typedInput.trim()}」も自然な書き換えだよ。`,
      feedbackEn: `Valid natural transformation! Model answer: ${drill.targetJp}.`,
      tip: drill.explanationJp,
      diffSpans: surgicalDiff,
    };
  }
  if (
    [drill.targetReading, ...drill.acceptedJp].some((cand) =>
      sentencesMatchEquivalent(typedInput, cand, { ...surgeryEquivOpts, foldKatakana: true })
    )
  ) {
    return {
      correct: true,
      verdict: 'kana_match',
      expectedSurface: drill.targetJp,
      expectedReading: drill.targetReading,
      matchedVariant: typedInput.trim(),
      feedbackJp: `読みは合ってるよ。漢字だと「${drill.targetJp}」。`,
      feedbackEn: `Correct reading! Standard form: ${drill.targetJp}.`,
      tip: drill.explanationJp,
      diffSpans: surgicalDiff,
    };
  }

  return {
    correct: false,
    verdict: 'miss',
    expectedSurface: drill.targetJp,
    expectedReading: drill.targetReading,
    feedbackJp: `変えるべき場所は「${drill.changedFocus}」だよ。見比べてみよう。`,
    feedbackEn: `Check the surgical change (${drill.changedFocus}): ${drill.explanationEn}`,
    tip: drill.explanationJp,
    diffSpans: computeSpanDiff(typedInput.trim(), drill.targetJp),
  };
}

/** Builds kana/morpheme assembly chips for guided Form Forge input. */
export function buildGuidedMorphemeChips(lexeme: ConjugationLexeme, formKey: ConjugationFormKey): string[] {
  const form = conjugateLexeme(lexeme)[formKey];
  if (!form.applicable) return [];
  const parts = new Set<string>();
  if (form.stem) parts.add(form.stem);
  if (form.changedKana) parts.add(form.changedKana);
  if (form.tail) parts.add(form.tail);
  // Add realistic distractor tails so assembly is active recall, not trivial click-through
  const distractors =
    lexeme.wordClass === 'i_adj'
      ? ['じゃない', 'だった', 'いでした', 'くて', 'くない', 'かった', 'な']
      : lexeme.wordClass === 'na_adj' || lexeme.wordClass === 'noun_copula'
        ? ['くない', 'かった', 'の', 'な', 'で', 'じゃない', 'だった', 'です']
        : ['ます', 'ない', 'た', 'て', 'って', 'いて', 'いで', 'んで', 'して', 'られる', 'れる', 'せる', 'よう', 'たい', 'たら', 'ば'];
  for (const d of distractors) {
    if (parts.size >= 7) break;
    parts.add(d);
  }
  const arr = Array.from(parts);
  // Deterministic shuffle based on lexeme + formKey so order doesn't jump on re-render
  let seed = 0;
  const seedStr = `${lexeme.surface}:${formKey}`;
  for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Builds a Form Forge queue from a preset or open custom selection. */
export function buildFormDrillQueue(
  index: ConjugationLexeme[],
  opts?: {
    presetId?: string;
    wordClass?: ConjugationWordClass | 'all';
    formKey?: ConjugationFormKey | 'mixed';
    customLexeme?: ConjugationLexeme;
  }
): FormDrillItem[] {
  if (opts?.customLexeme) {
    const lex = opts.customLexeme;
    const forms = conjugateLexeme(lex);
    const candidateKeys: ConjugationFormKey[] =
      opts.formKey && opts.formKey !== 'mixed'
        ? [opts.formKey]
        : ['polite_nonpast', 'plain_neg', 'plain_past', 'polite_past', 'te', 'te_iru', 'tai', 'potential', 'volitional', 'cond_tara', 'passive', 'attributive', 'adverbial', 'nominal_no'];
    return candidateKeys
      .filter((k) => forms[k].applicable)
      .map((k) => ({
        id: `ff:${lex.surface}:${k}`,
        lexeme: lex,
        formKey: k,
        clueEn: forms[k].meaningHint,
        kanaChips: buildGuidedMorphemeChips(lex, k),
      }));
  }

  if (opts?.presetId && opts.presetId !== 'mixed') {
    const preset = FORM_FORGE_PRESETS.find((p) => p.id === opts.presetId);
    if (preset) {
      return preset.items.map((it) => {
        const found =
          index.find((x) => x.surface === it.wordSurface && x.wordClass === it.wordClass) ?? {
            id: `preset:${it.wordSurface}:${it.wordClass}`,
            surface: it.wordSurface,
            reading: it.reading,
            meaning: it.clueEn,
            wordClass: it.wordClass,
            godanEnding: it.wordClass === 'godan' ? (it.wordSurface.slice(-1) as ConjugationLexeme['godanEnding']) : undefined,
            exception: it.wordSurface === '行く' ? 'iku' : it.wordSurface === 'ある' ? 'aru' : it.wordSurface === 'いい' ? 'ii_yoi' : it.wordClass === 'suru' ? 'suru_irr' : it.wordClass === 'kuru' ? 'kuru_irr' : it.wordSurface === 'おっしゃる' ? 'ossharu' : it.wordSurface === 'くださる' ? 'kudasaru' : 'none',
            source: 'drill_curated' as const,
            confidence: 'verified' as const,
          };
        return {
          id: `ff:${preset.id}:${it.wordSurface}:${it.formKey}`,
          lexeme: found,
          formKey: it.formKey,
          clueEn: it.clueEn,
          kanaChips: buildGuidedMorphemeChips(found, it.formKey),
        };
      });
    }
  }

  // Mixed open selection across classes
  const pool = index.filter((x) => {
    if (x.source === 'lexicon_auto') return false;
    if (opts?.wordClass && opts.wordClass !== 'all' && x.wordClass !== opts.wordClass) return false;
    return true;
  });
  const baseKeys: ConjugationFormKey[] = ['polite_nonpast', 'plain_neg', 'plain_past', 'te', 'potential', 'cond_tara', 'attributive'];
  const out: FormDrillItem[] = [];
  for (let i = 0; i < Math.min(20, pool.length); i++) {
    const lex = pool[i];
    const forms = conjugateLexeme(lex);
    const chosenKey =
      opts?.formKey && opts.formKey !== 'mixed' && forms[opts.formKey].applicable
        ? opts.formKey
        : baseKeys.filter((k) => forms[k].applicable)[i % Math.max(1, baseKeys.filter((k) => forms[k].applicable).length)] ?? 'plain_past';
    out.push({
      id: `ff:mix:${lex.surface}:${chosenKey}`,
      lexeme: lex,
      formKey: chosenKey,
      clueEn: forms[chosenKey].meaningHint,
      kanaChips: buildGuidedMorphemeChips(lex, chosenKey),
    });
  }
  return out;
}

/** Filters Sentence Forge challenges cleanly. */
export function buildSentenceDrillQueue(opts?: {
  moduleId?: string | 'all';
  band?: ConjugationBand | 'all';
  wordClass?: ConjugationWordClass | 'all';
}): SentenceForgeChallenge[] {
  return SENTENCE_FORGE_CHALLENGES.filter((c) => {
    if (opts?.moduleId && opts.moduleId !== 'all' && c.moduleId !== opts.moduleId) return false;
    if (opts?.band && opts.band !== 'all' && c.band !== opts.band) return false;
    if (opts?.wordClass && opts.wordClass !== 'all' && c.wordClass !== opts.wordClass) return false;
    return true;
  });
}

/** Filters Sentence Surgery transformation drills cleanly. */
export function buildSurgeryDrillQueue(opts?: {
  kind?: SurgeryTransformKind | 'all';
  moduleId?: string | 'all';
  band?: ConjugationBand | 'all';
}): SentenceSurgeryDrill[] {
  return SENTENCE_SURGERY_DRILLS.filter((d) => {
    if (opts?.kind && opts.kind !== 'all' && d.kind !== opts.kind) return false;
    if (opts?.moduleId && opts.moduleId !== 'all' && d.moduleId !== opts.moduleId) return false;
    if (opts?.band && opts.band !== 'all' && d.band !== opts.band) return false;
    return true;
  });
}

/** Computes honest Conjugation Forge progress from save.living.grammar.conjugation. */
export function summarizeConjugationProgress(save?: PlayerSaveData): ConjugationProgressSummary {
  const rec = save?.living?.grammar?.conjugation;
  if (!rec) {
    return {
      totalAttempts: 0,
      cleanPasses: 0,
      accuracyPct: 0,
      sentencesSolved: 0,
      surgerySolved: 0,
      practicedClasses: 0,
      practicedForms: 0,
      modulesChecked: 0,
      moduleTotal: CONJUGATION_CURRICULUM_MODULES.length,
    };
  }
  const totalAttempts = rec.formAttempts ?? 0;
  const cleanPasses = rec.formCleanPasses ?? 0;
  return {
    totalAttempts,
    cleanPasses,
    accuracyPct: totalAttempts > 0 ? Math.round((cleanPasses / totalAttempts) * 100) : 0,
    sentencesSolved: rec.sentenceSolvedIds?.length ?? 0,
    surgerySolved: rec.surgerySolvedIds?.length ?? 0,
    practicedClasses: rec.practicedClasses?.length ?? 0,
    practicedForms: rec.practicedForms?.length ?? 0,
    modulesChecked: CONJUGATION_CURRICULUM_MODULES.filter((m) =>
      rec.completedModules?.includes(m.id)
    ).length,
    moduleTotal: CONJUGATION_CURRICULUM_MODULES.length,
  };
}
