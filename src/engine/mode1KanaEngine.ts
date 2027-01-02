/**
 * KUROGANE · Mode 1 Hiragana & Katakana Learning Engine (Point 07)
 *
 * Pure TypeScript (zero CSS/DOM imports; Node ESM testable).
 * Runs INSIDE Mode 1's hierarchy & adaptive round structure:
 *  - Stage progression: Basic Gojuon -> Voiced (Dakuten/Handakuten) -> Yoon Combinations
 *    (plus Katakana Extended Loanwords & Long-Vowel ー).
 *  - Adaptive round types:
 *      1. `kana_to_romaji` (MCQ recognition with graduated visual-twin confusers)
 *      2. `sound_to_kana` (MCQ reverse script discrimination)
 *      3. `active_typing` (Round-first typing bar once a kana has >= 2 clean hits or in typing practice)
 *      4. `sentence_make` (Optional level-appropriate sentence-making using tiles OR typing,
 *         with natural alternatives and context-faithful English translations)
 *  - Independent `KanaProgressStateV1` persistence: NEVER alters Kanji progress or awards Kanji Auras.
 */

import {
  KANA_ENTRIES_BY_SCRIPT,
  KANA_SENTENCE_CHALLENGES,
  type KanaCurriculumEntry,
  type KanaSentenceChallenge,
  type KanaTierKey,
} from '../data/kanaCurriculum';
import type {
  KanaItemProgress,
  KanaProgressStateV1,
  KanaScriptKind,
} from '../types/kanji';
import { katakanaToHiragana } from '../utils/japanese';
import { shuffleArray } from './scheduler';

export const KANA_REPEAT_WINDOW_MS = 5 * 60 * 1000;

export type KanaRoundKind =
  | 'kana_to_romaji'
  | 'sound_to_kana'
  | 'active_typing'
  | 'sentence_make';

export type KanaTypingDirection = 'kana_to_romaji' | 'sound_to_kana';

export interface Mode1KanaSessionConfig {
  script: KanaScriptKind;
  tierFilter: 'all' | KanaTierKey;
  roundCount: number;
  includeTyping: boolean;
  includeSentences: boolean;
  /** Explicit learner opt-in for beginner supported sentence previews before required kana are mastered (0 independent mastery credit) */
  allowSupportedSentencePreview?: boolean;
  choiceCount: 6 | 8;
}

export const DEFAULT_MODE1_KANA_CONFIG: Mode1KanaSessionConfig = {
  script: 'hiragana',
  tierFilter: 'basic',
  roundCount: 10,
  includeTyping: true,
  includeSentences: true,
  allowSupportedSentencePreview: false,
  choiceCount: 6,
};

export interface Mode1KanaQuestion {
  id: string;
  script: KanaScriptKind;
  kind: KanaRoundKind;
  /** Explicit direction on active_typing rounds so glyph prompts require pronunciation and sound prompts require exact target script */
  typingDirection?: KanaTypingDirection;
  /** True when sentence_make is launched via explicit beginner Supported Preview (exposure only, 0 independent mastery) */
  isSupportedPreview?: boolean;
  /** Present for character rounds */
  entry?: KanaCurriculumEntry;
  /** Present for sentence-making rounds */
  sentence?: KanaSentenceChallenge;
  promptPrimary: string;
  promptSub: string;
  choices: string[];
  correctAnswer: string;
  acceptedAnswers: string[];
  audioText: string;
  isVisualTwinBoard: boolean;
}

export function getKanaPool(
  script: KanaScriptKind,
  tierFilter: 'all' | KanaTierKey
): KanaCurriculumEntry[] {
  const all = KANA_ENTRIES_BY_SCRIPT[script];
  if (tierFilter === 'all') return all;
  return all.filter((e) => e.tier === tierFilter);
}

export function summarizeKanaScriptMastery(
  script: KanaScriptKind,
  kanaProgress?: KanaProgressStateV1 | null
): {
  total: number;
  seen: number;
  solid: number;
  typedReady: number;
  weakSymbols: string[];
} {
  const entries = KANA_ENTRIES_BY_SCRIPT[script];
  const bucket = kanaProgress?.[script] ?? {};
  let seen = 0;
  let solid = 0;
  let typedReady = 0;
  const weak: Array<{ sym: string; err: number }> = [];

  for (const e of entries) {
    const p = bucket[e.symbol];
    if (!p || p.seenCount === 0) continue;
    seen += 1;
    if (p.cleanCount >= 2 && p.streak >= 2) solid += 1;
    if (p.typedCleanCount >= 1) typedReady += 1;
    if (p.wrongCount > 0 && p.wrongCount >= p.cleanCount) {
      weak.push({ sym: e.symbol, err: p.wrongCount - p.cleanCount });
    }
  }
  weak.sort((a, b) => b.err - a.err);
  return {
    total: entries.length,
    seen,
    solid,
    typedReady,
    weakSymbols: weak.slice(0, 8).map((w) => w.sym),
  };
}

const VALID_KANA_SYMBOL_SETS: Record<KanaScriptKind, ReadonlySet<string>> = {
  hiragana: new Set(KANA_ENTRIES_BY_SCRIPT.hiragana.map((e) => e.symbol)),
  katakana: new Set(KANA_ENTRIES_BY_SCRIPT.katakana.map((e) => e.symbol)),
};

const SMALL_KANA_FALLBACK: Record<string, string> = {
  っ: 'つ',
  ぁ: 'あ',
  ぃ: 'い',
  ぅ: 'う',
  ぇ: 'え',
  ぉ: 'お',
  ゃ: 'や',
  ゅ: 'ゆ',
  ょ: 'よ',
  ッ: 'ツ',
  ァ: 'ア',
  ィ: 'イ',
  ゥ: 'ウ',
  ェ: 'エ',
  ォ: 'オ',
  ャ: 'ヤ',
  ュ: 'ユ',
  ョ: 'ヨ',
};

/**
 * Derives the exact deduplicated list of target-script curriculum kana entries
 * actually used in a sentence's target Japanese text.
 * Matches 2-character yoon/extended entries greedily before 1-character entries,
 * maps small sokuon/glide marks (っ->つ, ッ->ツ) to their base curriculum entries,
 * and ignores non-target-script particles and punctuation.
 */
export function extractRequiredKanaFromSentence(
  script: KanaScriptKind,
  targetJp: string
): string[] {
  const valid = VALID_KANA_SYMBOL_SETS[script];
  const seen = new Set<string>();
  const out: string[] = [];
  const text = targetJp.normalize('NFKC');
  let i = 0;
  while (i < text.length) {
    if (i + 1 < text.length) {
      const pair = text.slice(i, i + 2);
      if (valid.has(pair)) {
        if (!seen.has(pair)) {
          seen.add(pair);
          out.push(pair);
        }
        i += 2;
        continue;
      }
    }
    const ch = text[i];
    if (valid.has(ch)) {
      if (!seen.has(ch)) {
        seen.add(ch);
        out.push(ch);
      }
    } else {
      const mapped = SMALL_KANA_FALLBACK[ch];
      if (mapped && valid.has(mapped) && !seen.has(mapped)) {
        seen.add(mapped);
        out.push(mapped);
      }
    }
    i += 1;
  }
  return out;
}

/**
 * Returns ONLY the kana sentence capstones for which the learner has already
 * demonstrated familiarity with every target-script kana character derived directly
 * from `sent.targetJp` (`cleanCount >= 1`), and gates `developing` tier sentences
 * behind broader script readiness. Fresh profiles receive 0 unlearned capstone ambushes.
 */
export function getEligibleKanaSentences(
  script: KanaScriptKind,
  kanaProgress?: KanaProgressStateV1 | null,
  tierFilter: 'all' | KanaTierKey = 'basic'
): KanaSentenceChallenge[] {
  const bucket = kanaProgress?.[script] ?? {};
  const cleanFamiliarCount = Object.values(bucket).filter((p) => p.cleanCount >= 1).length;
  const allowDeveloping =
    tierFilter !== 'basic' || cleanFamiliarCount >= 15;

  return KANA_SENTENCE_CHALLENGES.filter((sent) => {
    if (sent.script !== script) return false;
    if (sent.tier === 'developing' && !allowDeveloping) return false;
    const derivedReq = extractRequiredKanaFromSentence(sent.script, sent.targetJp);
    if (derivedReq.length === 0) return cleanFamiliarCount >= 5;
    return derivedReq.every((sym) => (bucket[sym]?.cleanCount ?? 0) >= 1);
  });
}

/**
 * Builds an adaptive Mode 1 Kana round queue blending prioritized kana items
 * (weak/confused -> newly introduced in row order -> review) with strictly
 * readiness-gated sentence-making capstones (or explicit beginner supported
 * previews when opted in).
 */
export function buildMode1KanaQueue(
  config: Mode1KanaSessionConfig,
  kanaProgress?: KanaProgressStateV1 | null,
  rng: () => number = Math.random
): Mode1KanaQuestion[] {
  const pool = getKanaPool(config.script, config.tierFilter);
  const allScript = KANA_ENTRIES_BY_SCRIPT[config.script];
  const bucket = kanaProgress?.[config.script] ?? {};

  const eligibleSentences = config.includeSentences
    ? getEligibleKanaSentences(config.script, kanaProgress, config.tierFilter)
    : [];
  const supportedPreviewSentences =
    config.includeSentences &&
    eligibleSentences.length === 0 &&
    Boolean(config.allowSupportedSentencePreview)
      ? KANA_SENTENCE_CHALLENGES.filter(
          (s) => s.script === config.script && s.tier === 'beginner'
        )
      : [];

  const maxSentenceSlots =
    config.includeSentences && config.roundCount >= 5
      ? Math.min(3, Math.max(1, Math.floor(config.roundCount / 4)))
      : 0;
  const activeSentencePool =
    eligibleSentences.length > 0 ? eligibleSentences : supportedPreviewSentences;
  const isPreviewBatch = eligibleSentences.length === 0 && supportedPreviewSentences.length > 0;
  const sentenceSlots = Math.min(maxSentenceSlots, activeSentencePool.length);
  const charSlots = Math.max(1, config.roundCount - sentenceSlots);

  // Score each kana adaptively: struggling/confused first, then next unseen rows, then spaced refresh
  const scored = pool.map((entry) => {
    const p = bucket[entry.symbol];
    let priority = 50;
    if (!p || p.seenCount === 0) {
      // Introduce earlier rows gently first so beginners aren't hit with random combinations immediately
      priority = 92 - Math.min(35, entry.orderIndex * 0.45);
    } else if (p.wrongCount > p.cleanCount || p.streak === 0) {
      priority = 135 + Math.min(25, p.wrongCount * 6);
    } else if (p.cleanCount < 2) {
      priority = 108;
    } else if (p.typedCleanCount === 0 && config.includeTyping) {
      priority = 84;
    } else {
      priority = 42;
    }
    return { entry, priority: priority + (rng() - 0.5) * 10 };
  });

  scored.sort((a, b) => b.priority - a.priority);
  const chosenEntries = scored.slice(0, Math.min(charSlots, scored.length)).map((s) => s.entry);

  // If pool is smaller than charSlots, cycle gently
  while (chosenEntries.length < charSlots && pool.length > 0) {
    chosenEntries.push(pool[chosenEntries.length % pool.length]);
  }

  const questions: Mode1KanaQuestion[] = chosenEntries.map((entry, idx) =>
    buildSingleKanaQuestion(entry, allScript, bucket[entry.symbol], config, idx, rng)
  );

  // Add strictly readiness-gated (or explicit supported preview) sentence rounds near the back half
  if (sentenceSlots > 0) {
    const solvedSet = new Set(kanaProgress?.solvedSentenceIds ?? []);
    const orderedCandidates = [
      ...shuffleArray(activeSentencePool.filter((s) => !solvedSet.has(s.id)), rng),
      ...shuffleArray(activeSentencePool.filter((s) => solvedSet.has(s.id)), rng),
    ];
    const chosenSentences = orderedCandidates.slice(0, sentenceSlots);
    for (let i = 0; i < chosenSentences.length; i++) {
      const sent = chosenSentences[i];
      const q: Mode1KanaQuestion = {
        id: `kana_sent_${sent.id}_${i}`,
        script: config.script,
        kind: 'sentence_make',
        isSupportedPreview: isPreviewBatch,
        sentence: sent,
        promptPrimary: sent.promptEn,
        promptSub: isPreviewBatch
          ? `Supported Sentence Preview · ${sent.contextEn}`
          : sent.contextEn,
        choices: shuffleArray([...sent.tiles, ...sent.distractorTiles], rng),
        correctAnswer: sent.targetJp,
        acceptedAnswers: sent.acceptedAnswers,
        audioText: sent.targetJp,
        isVisualTwinBoard: false,
      };
      const insertIdx = Math.min(questions.length, Math.max(2, questions.length - i));
      questions.splice(insertIdx, 0, q);
    }
  }

  return questions.slice(0, config.roundCount);
}

function buildSingleKanaQuestion(
  entry: KanaCurriculumEntry,
  allScript: KanaCurriculumEntry[],
  progress: KanaItemProgress | undefined,
  config: Mode1KanaSessionConfig,
  roundIdx: number,
  rng: () => number
): Mode1KanaQuestion {
  const cleanCount = progress?.cleanCount ?? 0;
  const readyForTyping =
    config.includeTyping && (cleanCount >= 2 || (roundIdx >= 2 && roundIdx % 3 === 2 && cleanCount >= 1));

  let kind: KanaRoundKind;
  if (readyForTyping) {
    kind = 'active_typing';
  } else if (roundIdx % 2 === 1 && (progress?.seenCount ?? 0) >= 1) {
    kind = 'sound_to_kana';
  } else {
    kind = 'kana_to_romaji';
  }

  const bySymbol = new Map<string, KanaCurriculumEntry>();
  for (const item of allScript) bySymbol.set(item.symbol, item);

  // Gradually introduce visual-twin confusers as learner gains familiarity
  const twinEntries = entry.confusers
    .map((sym) => bySymbol.get(sym))
    .filter((x): x is KanaCurriculumEntry => Boolean(x && x.symbol !== entry.symbol));
  const includeTwins = (progress?.seenCount ?? 0) >= 1 || twinEntries.length > 0;
  const maxTwins = (progress?.cleanCount ?? 0) >= 2 ? 3 : 1;

  const sameTier = allScript.filter(
    (x) => x.tier === entry.tier && x.symbol !== entry.symbol && x.romaji !== entry.romaji
  );
  const fallbackPool = allScript.filter(
    (x) => x.symbol !== entry.symbol && x.romaji !== entry.romaji
  );

  const distractorEntries: KanaCurriculumEntry[] = [];
  const usedSyms = new Set<string>([entry.symbol]);
  const usedRomaji = new Set<string>([entry.romaji]);

  if (includeTwins) {
    for (const tw of shuffleArray(twinEntries, rng).slice(0, maxTwins)) {
      if (!usedSyms.has(tw.symbol) && !usedRomaji.has(tw.romaji)) {
        usedSyms.add(tw.symbol);
        usedRomaji.add(tw.romaji);
        distractorEntries.push(tw);
      }
    }
  }

  const needed = config.choiceCount - 1;
  for (const cand of shuffleArray(sameTier, rng)) {
    if (distractorEntries.length >= needed) break;
    if (!usedSyms.has(cand.symbol) && !usedRomaji.has(cand.romaji)) {
      usedSyms.add(cand.symbol);
      usedRomaji.add(cand.romaji);
      distractorEntries.push(cand);
    }
  }
  for (const cand of shuffleArray(fallbackPool, rng)) {
    if (distractorEntries.length >= needed) break;
    if (!usedSyms.has(cand.symbol) && !usedRomaji.has(cand.romaji)) {
      usedSyms.add(cand.symbol);
      usedRomaji.add(cand.romaji);
      distractorEntries.push(cand);
    }
  }

  const isSoundToKana = kind === 'sound_to_kana';
  const typingDirection: KanaTypingDirection | undefined =
    kind === 'active_typing'
      ? cleanCount >= 3 && roundIdx % 2 === 1
        ? 'sound_to_kana'
        : 'kana_to_romaji'
      : undefined;

  const choices =
    kind === 'active_typing'
      ? []
      : shuffleArray(
          [
            isSoundToKana ? entry.symbol : entry.romaji,
            ...distractorEntries.map((d) => (isSoundToKana ? d.symbol : d.romaji)),
          ],
          rng
        );

  // Enforce prompt/answer direction strictly:
  // - kana_to_romaji shows the glyph -> requires romaji pronunciation (rejects copying visible glyph / cross-script)
  // - sound_to_kana shows romaji/audio -> requires exact target script kana (rejects wrong script / echoing romaji)
  const acceptedAnswers =
    kind === 'active_typing'
      ? typingDirection === 'sound_to_kana'
        ? [entry.symbol]
        : Array.from(new Set([entry.romaji, ...entry.acceptedRomaji]))
      : isSoundToKana
        ? [entry.symbol]
        : Array.from(new Set([entry.romaji, ...entry.acceptedRomaji]));

  const scriptLabel = config.script === 'katakana' ? 'Katakana' : 'Hiragana';
  const promptPrimary =
    kind === 'active_typing'
      ? typingDirection === 'sound_to_kana'
        ? entry.romaji
        : entry.symbol
      : isSoundToKana
        ? entry.romaji
        : entry.symbol;
  const promptSub =
    kind === 'active_typing'
      ? typingDirection === 'sound_to_kana'
        ? `Type the exact ${scriptLabel} character for "${entry.romaji}"`
        : `Type the romaji pronunciation for 「${entry.symbol}」`
      : isSoundToKana
        ? `Select the ${scriptLabel} for "${entry.romaji}"`
        : `Select the sound for this ${scriptLabel}`;
  const correctAnswer =
    kind === 'active_typing'
      ? typingDirection === 'sound_to_kana'
        ? entry.symbol
        : entry.romaji
      : isSoundToKana
        ? entry.symbol
        : entry.romaji;

  return {
    id: `kana_${config.script}_${entry.symbol}_${roundIdx}`,
    script: config.script,
    kind,
    ...(typingDirection ? { typingDirection } : {}),
    entry,
    promptPrimary,
    promptSub,
    choices,
    correctAnswer,
    acceptedAnswers,
    audioText: entry.symbol === 'ー' ? entry.exampleWord.jp : entry.symbol,
    isVisualTwinBoard: distractorEntries.some((d) => entry.confusers.includes(d.symbol)),
  };
}

function normalizeSentenceText(raw: string): string {
  return raw
    .normalize('NFKC')
    .trim()
    .replace(/[\s　。、！？!?・.,]/g, '');
}

const HAS_HIRAGANA_RE = /[\u3040-\u309f]/;
const HAS_KATAKANA_RE = /[\u30a0-\u30ff]/;
const HAS_KATAKANA_LETTER_RE = /[\u30a1-\u30fa\u30fd-\u30ff]/;
const HAS_ASCII_LETTER_RE = /[a-zA-Z]/;
const PURE_ASCII_ROMAJI_RE = /^[a-zA-Z\-']+$/;

/**
 * Grades a Kana typing answer with strict prompt/answer direction and script integrity:
 *  - `kana_to_romaji` (glyph shown): accepts valid Hepburn/Kunrei romaji pronunciations ONLY;
 *    STRICTLY rejects copying the visible glyph or typing cross-script kana.
 *  - `sound_to_kana` (sound/romaji shown, glyph hidden): accepts exact target-script kana ONLY;
 *    STRICTLY rejects wrong script (Katakana for Hiragana or vice versa) and echoing ASCII romaji.
 *  - `sentence_make`: strictly enforces target script fidelity against curated natural alternatives
 *    (rejects Katakana in Pure Hiragana rounds, rejects Hiragana loanwords or all-Katakana grammar
 *    in Katakana rounds, and rejects raw ASCII romaji instead of real kana script).
 */
export function gradeMode1KanaTypedInput(
  question: Mode1KanaQuestion,
  rawInput: string
): { correct: boolean; normalizedInput: string; feedbackEn: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { correct: false, normalizedInput: '', feedbackEn: 'Type an answer before submitting.' };
  }

  if (question.kind === 'sentence_make' && question.sentence) {
    const sent = question.sentence;
    const cleanRaw = normalizeSentenceText(trimmed);

    // Reject raw Latin/romaji on explicitly script-specific sentence rounds
    if (HAS_ASCII_LETTER_RE.test(cleanRaw)) {
      const scriptLabel = question.script === 'katakana' ? 'Katakana + Hiragana' : 'Hiragana';
      return {
        correct: false,
        normalizedInput: trimmed,
        feedbackEn: `This round checks real ${scriptLabel} script. Use a Japanese IME or Word Tiles rather than romaji. Target: ${sent.targetJp} (${sent.promptEn}).`,
      };
    }

    // Pure Hiragana sentence rounds must NEVER accept Katakana characters
    if (question.script === 'hiragana' && HAS_KATAKANA_RE.test(cleanRaw)) {
      return {
        correct: false,
        normalizedInput: trimmed,
        feedbackEn: `This is a Pure Hiragana sentence round. Write it in Hiragana rather than Katakana. Target: ${sent.targetJp} (${sent.promptEn}).`,
      };
    }

    // Exact script-preserving match against curated natural accepted answers
    const exactMatch = sent.acceptedAnswers.some(
      (ans) => cleanRaw === normalizeSentenceText(ans)
    );
    if (exactMatch) {
      return {
        correct: true,
        normalizedInput: trimmed,
        feedbackEn: `Natural Japanese! "${sent.promptEn}": ${sent.grammarNoteEn}`,
      };
    }

    // Targeted script-mismatch diagnostics for Katakana + Hiragana rounds
    if (question.script === 'katakana') {
      const rawAsHira = normalizeSentenceText(katakanaToHiragana(cleanRaw));
      const phoneticMatch = sent.acceptedAnswers.some(
        (ans) => rawAsHira === normalizeSentenceText(katakanaToHiragana(ans))
      );
      if (phoneticMatch) {
        if (!HAS_KATAKANA_LETTER_RE.test(cleanRaw)) {
          return {
            correct: false,
            normalizedInput: trimmed,
            feedbackEn: `Write the loanword(s) in Katakana rather than Hiragana. Target: ${sent.targetJp} (${sent.promptEn}).`,
          };
        }
        if (!HAS_HIRAGANA_RE.test(cleanRaw)) {
          return {
            correct: false,
            normalizedInput: trimmed,
            feedbackEn: `Use Katakana for loanwords and Hiragana for particles and verbs. Target: ${sent.targetJp} (${sent.promptEn}).`,
          };
        }
        return {
          correct: false,
          normalizedInput: trimmed,
          feedbackEn: `Check which parts belong in Katakana vs Hiragana. Target: ${sent.targetJp} (${sent.promptEn}).`,
        };
      }
    }

    return {
      correct: false,
      normalizedInput: trimmed,
      feedbackEn: `Not quite. Natural phrasing: ${sent.targetJp} (${sent.promptEn}). ${sent.grammarNoteEn}`,
    };
  }

  const entry = question.entry;
  const direction: KanaTypingDirection =
    question.typingDirection ??
    (question.kind === 'sound_to_kana' ? 'sound_to_kana' : 'kana_to_romaji');

  if (direction === 'sound_to_kana') {
    const targetScriptName = question.script === 'katakana' ? 'Katakana' : 'Hiragana';
    const otherScriptName = question.script === 'katakana' ? 'Hiragana' : 'Katakana';
    const normalized = trimmed.normalize('NFKC').replace(/\s+/g, '');

    // Reject echoing the visible romaji sound prompt verbatim
    if (PURE_ASCII_ROMAJI_RE.test(normalized)) {
      return {
        correct: false,
        normalizedInput: normalized,
        feedbackEn: `The prompt already shows "${entry?.romaji ?? question.promptPrimary}". Type the ${targetScriptName} character itself using your IME.`,
      };
    }

    // Strictly validate target script (reject cross-script equivalent!)
    const isWrongScript =
      (question.script === 'hiragana' && HAS_KATAKANA_RE.test(normalized)) ||
      (question.script === 'katakana' && HAS_HIRAGANA_RE.test(normalized));
    if (isWrongScript) {
      return {
        correct: false,
        normalizedInput: normalized,
        feedbackEn: `That is ${otherScriptName}. This track asks for ${targetScriptName}: ${entry?.symbol ?? question.correctAnswer}.`,
      };
    }

    const ok = entry ? normalized === entry.symbol : normalized === question.correctAnswer;
    if (ok) {
      const ex = entry?.exampleWord;
      return {
        correct: true,
        normalizedInput: normalized,
        feedbackEn: ex
          ? `Clean ${targetScriptName} production! ${entry!.symbol} (${entry!.romaji}) as in ${ex.jp} (${ex.en}).`
          : `Clean ${targetScriptName} production!`,
      };
    }
    return {
      correct: false,
      normalizedInput: normalized,
      feedbackEn: entry
        ? `"${entry.romaji}" in ${targetScriptName} is ${entry.symbol} (${entry.row}). ${entry.mnemonic}`
        : `Expected ${targetScriptName}: ${question.correctAnswer}.`,
    };
  }

  // direction === 'kana_to_romaji' (glyph is displayed -> MUST type romaji pronunciation, NEVER copy visible glyph or cross-script kana!)
  const normalized = trimmed.normalize('NFKC').replace(/\s+/g, '');
  if (HAS_HIRAGANA_RE.test(normalized) || HAS_KATAKANA_RE.test(normalized)) {
    return {
      correct: false,
      normalizedInput: normalized,
      feedbackEn: entry
        ? `The prompt already displays 「${entry.symbol}」. Type its romaji pronunciation (e.g. "${entry.romaji}"), not a kana character.`
        : 'Type the romaji pronunciation instead of copying the kana glyph.',
    };
  }

  const lower = normalized.toLowerCase();
  const validRomaji = entry
    ? [entry.romaji, ...entry.acceptedRomaji].map((r) => r.toLowerCase())
    : question.acceptedAnswers.map((r) => r.toLowerCase());
  const ok = validRomaji.includes(lower);

  if (ok) {
    const ex = entry?.exampleWord;
    return {
      correct: true,
      normalizedInput: lower,
      feedbackEn: ex
        ? `Clean recall! ${entry!.symbol} (${entry!.romaji}) as in ${ex.jp} (${ex.en}).`
        : 'Clean recall!',
    };
  }

  return {
    correct: false,
    normalizedInput: lower,
    feedbackEn: entry
      ? `${entry.symbol} reads "${entry.romaji}" (${entry.row}). ${entry.mnemonic}`
      : 'Check the pronunciation and try again.',
  };
}

/**
 * Generates tailored Lumen hint content for Mode 1 Kana rounds.
 */
export function buildKanaHintContent(
  hintId: string,
  question: Mode1KanaQuestion
): { title: string; text: string; eliminatedChoices?: string[] } {
  if (question.kind === 'sentence_make' && question.sentence) {
    const s = question.sentence;
    if (hintId === 'kana_row') {
      return {
        title: 'Structure Cue',
        text: s.grammarNoteEn,
      };
    }
    if (hintId === 'kana_mnemonic') {
      return {
        title: 'Opening Chunk',
        text: `Start the sentence with: 「${s.tiles[0]}」`,
      };
    }
    if (hintId === 'kana_word') {
      return {
        title: 'Tile Blueprint',
        text: `Target chunks in order (${s.tiles.length}): ${s.tiles[0]} + ... + ${s.tiles[s.tiles.length - 1]}`,
      };
    }
    return {
      title: 'Decoy Cleared',
      text: 'Removed distractor tiles from the tile bank.',
      eliminatedChoices: s.distractorTiles.slice(0, 2),
    };
  }

  const e = question.entry;
  if (!e) return { title: 'Clue', text: 'Focus on the consonant row and vowel ending.' };

  if (hintId === 'kana_row') {
    return {
      title: 'Row & Vowel Family',
      text: `Belongs to the ${e.row} family with vowel "${e.vowel}".`,
    };
  }
  if (hintId === 'kana_mnemonic') {
    const twinNote =
      e.confusers.length > 0
        ? ` Watch out for look-alikes: ${e.confusers.slice(0, 3).join(' / ')}.`
        : '';
    return {
      title: 'Shape Hook & Twin Guard',
      text: `${e.mnemonic}${twinNote}`,
    };
  }
  if (hintId === 'kana_word') {
    return {
      title: 'Real Word Anchor',
      text: `Appears in 「${e.exampleWord.jp}」 meaning "${e.exampleWord.en}".`,
    };
  }
  // kana_cut2
  const decoys = question.choices.filter((c) => c !== question.correctAnswer).slice(0, 2);
  return {
    title: 'Cut 2 Decoys',
    text: `Removed 2 decoy options from the board.`,
    eliminatedChoices: decoys,
  };
}

export interface KanaRoundRewardClassification {
  isClean: boolean;
  isPracticeRepeat: boolean;
  isRepeatedSentence: boolean;
  isImmediateCharRepeat: boolean;
  isSupportedPreview: boolean;
  points: number;
  reportOutcome: 'clean' | 'assisted' | 'recovered' | 'practice' | 'missed';
  suffixNoteEn?: string;
}

/**
 * Canonical per-round reward & outcome classifier for Mode 1 Kana.
 * Ensures repeated completed sentences and immediate (<5m) character repeats
 * NEVER award fresh clean recall rewards, Lumen, or clean report badges.
 */
export function classifyKanaRoundReward(params: {
  question: Mode1KanaQuestion;
  kanaProgress?: KanaProgressStateV1 | null;
  sessionSolvedSentenceIds?: ReadonlySet<string>;
  correct: boolean;
  wrongPickCount: number;
  usedHintCount: number;
  nowMs?: number;
}): KanaRoundRewardClassification {
  const nowTs = params.nowMs ?? Date.now();
  const q = params.question;
  const isSupportedPreview = Boolean(q.isSupportedPreview);
  const prevKanaItem = q.entry?.symbol
    ? params.kanaProgress?.[q.script]?.[q.entry.symbol]
    : undefined;
  const isImmediateCharRepeat = Boolean(
    !isSupportedPreview &&
      q.kind !== 'sentence_make' &&
      q.entry?.symbol &&
      prevKanaItem?.lastCleanAt &&
      nowTs >= prevKanaItem.lastCleanAt &&
      nowTs - prevKanaItem.lastCleanAt < KANA_REPEAT_WINDOW_MS
  );
  const sentId = q.sentence?.id;
  const isRepeatedSentence = Boolean(
    !isSupportedPreview &&
      q.kind === 'sentence_make' &&
      sentId &&
      (params.kanaProgress?.solvedSentenceIds?.includes(sentId) ||
        params.sessionSolvedSentenceIds?.has(sentId))
  );
  const isPracticeRepeat = isImmediateCharRepeat || isRepeatedSentence;
  const isClean =
    params.correct &&
    params.wrongPickCount === 0 &&
    params.usedHintCount === 0 &&
    !isSupportedPreview &&
    !isPracticeRepeat;

  const points = !params.correct
    ? 0
    : isSupportedPreview
      ? 30
      : isPracticeRepeat
        ? 35
        : isClean
          ? q.kind === 'sentence_make'
            ? 120
            : q.kind === 'active_typing'
              ? 110
              : 95
          : 65;

  const reportOutcome: KanaRoundRewardClassification['reportOutcome'] = !params.correct
    ? 'missed'
    : isPracticeRepeat
      ? 'practice'
      : isClean
        ? 'clean'
        : params.usedHintCount > 0 || isSupportedPreview
          ? 'assisted'
          : 'recovered';

  const suffixNoteEn = isSupportedPreview
    ? 'Supported Preview (exposure only, 0 mastery credit)'
    : isRepeatedSentence
      ? 'Repeated completed sentence (practice mode, no fresh clean recall reward or Lumen)'
      : isImmediateCharRepeat
        ? 'Practice repeat within 5m (no duplicate XP or Lumen)'
        : undefined;

  return {
    isClean,
    isPracticeRepeat,
    isRepeatedSentence,
    isImmediateCharRepeat,
    isSupportedPreview,
    points,
    reportOutcome,
    ...(suffixNoteEn ? { suffixNoteEn } : {}),
  };
}

/**
 * Pure immutable updater for `PlayerSaveData.kanaProgress` (strictly separate from Kanji progress & Auras).
 */
export function recordKanaRoundOutcome(
  prev: KanaProgressStateV1 | undefined | null,
  params: {
    script: KanaScriptKind;
    symbol?: string;
    isSentence?: boolean;
    sentenceId?: string;
    supportedPreview?: boolean;
    correct: boolean;
    clean: boolean;
    wasTyped?: boolean;
    confusedWithSymbol?: string;
    attemptId?: string;
    nowMs?: number;
  }
): KanaProgressStateV1 {
  const now = params.nowMs ?? Date.now();
  const base: KanaProgressStateV1 = prev
    ? {
        schema: 1,
        hiragana: { ...prev.hiragana },
        katakana: { ...prev.katakana },
        sentencesCompleted: prev.sentencesCompleted ?? 0,
        sessionsCompleted: prev.sessionsCompleted ?? 0,
        lastPracticedAt: now,
        ...(prev.solvedSentenceIds?.length ? { solvedSentenceIds: [...prev.solvedSentenceIds] } : {}),
        ...(prev.recentAttemptIds?.length ? { recentAttemptIds: [...prev.recentAttemptIds] } : {}),
      }
    : {
        schema: 1,
        hiragana: {},
        katakana: {},
        sentencesCompleted: 0,
        sessionsCompleted: 0,
        lastPracticedAt: now,
      };

  const attemptId = params.attemptId?.trim() || undefined;
  if (attemptId && base.recentAttemptIds?.includes(attemptId)) {
    return base;
  }
  const nextAttemptIds = attemptId
    ? [...(base.recentAttemptIds ?? []), attemptId].slice(-120)
    : base.recentAttemptIds;

  if (params.isSentence) {
    // Supported beginner sentence previews are exposure only (zero independent mastery inflation)
    if (params.supportedPreview) {
      return {
        ...base,
        ...(nextAttemptIds?.length ? { recentAttemptIds: nextAttemptIds } : {}),
      };
    }
    const cleanSentId = params.sentenceId?.trim() || '';
    const prevSolved = base.solvedSentenceIds ?? [];
    const alreadySolved = Boolean(cleanSentId && prevSolved.includes(cleanSentId));
    const nextSolved =
      params.correct && params.clean && cleanSentId && !alreadySolved
        ? [...prevSolved, cleanSentId]
        : prevSolved;
    const incrementCount = params.correct && params.clean && !alreadySolved ? 1 : 0;
    return {
      ...base,
      sentencesCompleted: base.sentencesCompleted + incrementCount,
      ...(nextSolved.length ? { solvedSentenceIds: nextSolved } : {}),
      ...(nextAttemptIds?.length ? { recentAttemptIds: nextAttemptIds } : {}),
    };
  }

  if (!params.symbol) return base;
  const bucket = { ...base[params.script] };
  const cur: KanaItemProgress = bucket[params.symbol] ?? {
    symbol: params.symbol,
    script: params.script,
    seenCount: 0,
    correctCount: 0,
    wrongCount: 0,
    cleanCount: 0,
    typedCleanCount: 0,
    streak: 0,
    lastSeenAt: 0,
  };

  // Immediate repeat within same 5-minute window counts as practice, NOT duplicate clean mastery
  const isImmediateRepeat =
    Boolean(cur.lastCleanAt) &&
    now >= (cur.lastCleanAt ?? 0) &&
    now - (cur.lastCleanAt ?? 0) < KANA_REPEAT_WINDOW_MS;
  const awardsClean = params.correct && params.clean && !isImmediateRepeat;

  const nextConfused = { ...(cur.confusedWith ?? {}) };
  if (!params.correct && params.confusedWithSymbol && params.confusedWithSymbol !== params.symbol) {
    nextConfused[params.confusedWithSymbol] = (nextConfused[params.confusedWithSymbol] ?? 0) + 1;
  }

  bucket[params.symbol] = {
    ...cur,
    seenCount: cur.seenCount + 1,
    correctCount: cur.correctCount + (params.correct ? 1 : 0),
    wrongCount: cur.wrongCount + (params.correct ? 0 : 1),
    cleanCount: cur.cleanCount + (awardsClean ? 1 : 0),
    typedCleanCount:
      cur.typedCleanCount + (awardsClean && params.wasTyped ? 1 : 0),
    streak: params.correct ? cur.streak + 1 : 0,
    lastSeenAt: now,
    ...(awardsClean
      ? { lastCleanAt: now }
      : cur.lastCleanAt
        ? { lastCleanAt: cur.lastCleanAt }
        : {}),
    ...(Object.keys(nextConfused).length > 0 ? { confusedWith: nextConfused } : {}),
  };

  return {
    ...base,
    [params.script]: bucket,
    ...(nextAttemptIds?.length ? { recentAttemptIds: nextAttemptIds } : {}),
  };
}
