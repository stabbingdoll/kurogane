import { ALL_KANJI, KANJI_BY_STAGE } from '../data/kanjiCatalog';
import { buildJoyoWordEntriesForKanji, makeMode2WordKey } from './mode2SmartEngine';
import { contextCard } from './promotionContext';
import type { ContextSentence, KanjiEntry, PlayerSaveData, StageNumber } from '../types/kanji';
import { careerStatus, observe, MONTH, REVIEW_GAP, WEEK, type Milestone } from './masteryCareer';
import { computeMode1MasteryXp } from './masteryXp';
import { evaluateMode1PsychometricRound } from './mode1SmartEngine';
import { getMode1Average, getMode2Average, isKanjiMode3Eligible } from './scoring';
import { buildMode1Question, buildMode2KanjiOptions, shuffleArray } from './scheduler';
import { applyForgeEntryOutcome, applyMode1Outcome, applyMode2WordOutcome } from './storage';
import { evaluateForgeSubmission, getAcceptedKanjiReadings } from './typingForge';
import { evaluateLiveKanjiAura2 } from './aura2Engine';
import { CONDENSED_ESSENCES } from './auraEssencePrototype';

export type Drill = 'meaning' | 'reading' | 'context' | 'production';
export interface Task { k: KanjiEntry; kind: Drill }
export interface Plan {
  tasks: Task[];
  kiwami?: KanjiEntry;
  line: string;
  waitUntil?: number;
  trial?: number;
}
export function planTraining(save: PlayerSaveData, stage: StageNumber, now: number, practice = false, recallPriority: Record<string, number> = {}): Plan {
  const { c, counts, ready, goals, trial, next } = careerStatus(save);
  const tasks: Task[] = [];
  const gap = (key: string) => goals.some(g => g.key === key && g.current < g.goal);
  const all = [...KANJI_BY_STAGE[stage], ...ALL_KANJI.filter(k => k.stage !== stage)];
  const seen = all.filter(k => c.evidence[k.char]);
  const verified = seen.filter(k => c.evidence[k.char].verified);
  const add = (k: KanjiEntry, kind: Drill) => {
    if (tasks.length < 6 && !tasks.some(t => t.k.char === k.char)) tasks.push({ k, kind });
  };
  if (ready && trial) {
    const kinds: Drill[] = next === 4 ? ['meaning', 'reading'] : ['reading', 'context', 'meaning', 'production'];
    const retry = new Set(c.retry);
    const pool = shuffleArray(verified).sort((a,b) => Number(retry.has(b.char)) - Number(retry.has(a.char)));
    for (let i = 0; i < trial; i++) tasks.push({ k: pool[i], kind: kinds[i % kinds.length] });
    return { tasks, trial: practice ? undefined : next, line: practice
      ? 'A rehearsal. I will keep your answers, and leave the crest where it is.'
      : retry.size ? 'I put the ' + retry.size + ' missed kanji first. The earlier attempt costs you nothing.'
      : 'I drew these from your verified kanji. One attempt per card. The crest can wait if you need another run.' };
  }
  if (ready) return { tasks, line: 'The requirements are complete. I saved the record for your next crest.' };

  if (gap('seals')) {
    const kiwami = verified.find(k => !save.progress[k.char]?.mastered && isKanjiMode3Eligible(save.progress[k.char]));
    if (kiwami) return { tasks, kiwami, line: '「' + kiwami.char + '」 is eligible for Kiwami. Reading, strokes and synthesis. You need 85 for the seal.' };
  }

  let waitUntil = Infinity;
  const urgency = (k: KanjiEntry) => (recallPriority[k.char] ?? 0) + (save.airiMemory?.kanjiEncounters?.[k.char]?.missCount ?? 0)
    + (c.evidence[k.char]?.misses ?? 0) + (save.progress[k.char]?.missedReadings?.length ?? 0);
  seen.sort((a, b) => urgency(b) - urgency(a) || c.evidence[a.char].last - c.evidence[b.char].last);
  for (const k of seen) {
    const e = c.evidence[k.char];
    if (!e.meaning || !e.reading) continue;
    const due = Math.max(e.last + REVIEW_GAP, !e.verified ? 0 :
      !e.week && gap('week') ? e.verified + WEEK :
      !e.month && gap('month') ? e.verified + MONTH : Infinity);
    if (due <= now) add(k, save.progress[k.char]?.missedReadings?.length || (tasks.length % 2 === 0) ? 'reading' : 'meaning');
    else waitUntil = Math.min(waitUntil, due);
  }
  const dueCount = tasks.length;
  for (const k of verified) {
    const p = save.progress[k.char];
    const e = c.evidence[k.char];
    if (gap('seals') && !p?.mastered) {
      if (!p || p.correctCount < 3 || getMode1Average(p) < 85) add(k, 'reading');
      else if (p.mode2Correct < 2 || p.solvedSentenceIds.length < 2 || getMode2Average(p) < 80) add(k, 'context');
    }
    if (gap('production') && !e.production) add(k, 'production');
    if (gap('context') && !e.context) add(k, 'context');
  }
  // Do not keep resetting a learner's spacing clock with premature reviews.
  for (const k of seen) {
    const e = c.evidence[k.char];
    if (!e.meaning || !e.reading) add(k, e.meaning ? 'reading' : 'meaning');
  }
  for (const k of all) {
    if (tasks.length >= 6) break;
    if (!c.evidence[k.char]) add(k, 'meaning');
  }
  if (!tasks.length && c.rank === 12 && counts.verified === all.length) {
    for (const k of shuffleArray(verified).slice(0, 6)) add(k, tasks.length % 2 ? 'production' : 'context');
  }
  const first = tasks[0];
  const e = first && c.evidence[first.k.char];
  const focus = first ? '「' + first.k.char + '」' : '';
  const prior = first && save.airiMemory?.kanjiEncounters?.[first.k.char];
  const line = !first ? 'Your next recall is still settling. I will keep the time for you.'
    : dueCount ? focus + ' has been away for ' + Math.floor((now - e.last) / 3600000) + ' hours. I want to see what you can retrieve without a hint.'
    : first.kind === 'production' ? 'You recognized ' + focus + '. This time, supply a reading or a word yourself.'
    : first.kind === 'context' ? 'I put ' + focus + ' into a sentence. Look at the words around the gap.'
    : prior?.missCount ? 'I counted ' + prior.missCount + ' earlier misses on ' + focus + '. I put it first so we can look again.'
    : e?.meaning ? 'You found the meaning of ' + focus + '. I still need to hear its reading from you.'
    : 'Start with the meanings. I will bring these kanji back for readings, then check what stayed with you.';
  return { tasks, line, waitUntil: Number.isFinite(waitUntil) ? waitUntil : undefined };
}

export interface Exercise extends Task {
  choices: string[];
  solution: string;
  sentence?: ContextSentence;
  contextAttempt?: number;
}

export function makeExercise({ k, kind }: Task, save: PlayerSaveData, index: number): Exercise {
  const p = save.progress[k.char];
  const pool = KANJI_BY_STAGE[k.stage];
  if (kind === 'production') return { k, kind, choices: [], solution: getAcceptedKanjiReadings(k)[0] };
  if (kind === 'context') {
    const a = contextCard(k, 0);
    const b = contextCard(k, 1);
    const sentence = !p?.solvedSentenceIds.includes(a.id) ? a :
      !p.solvedSentenceIds.includes(b.id) || index % 2 ? b : a;
    return { k, kind, sentence, contextAttempt: p?.mode2Attempts ?? 0, solution: k.char, choices: buildMode2KanjiOptions(k, pool, 6, save.progress).map(choice => choice.char) };
  }
  const q = buildMode1Question({ target: k, stagePool: pool, allPool: ALL_KANJI,
    choiceCount: 6, progress: p, questionIndex: index, forceVariant: 'single',
    promptType: kind === 'reading' ? 'hiragana' : 'english' });
  return { k, kind, choices: q.choices, solution: q.targetMeanings[0] };
}

export function scoreExercise(save: PlayerSaveData, card: Exercise, answer: string, elapsedMs: number, now = Date.now()) {
  const { k, kind, solution, sentence } = card;
  const char = k.char;
  const progress = save.progress[char];
  let correct = answer === solution;
  let updated: PlayerSaveData;
  if (kind === 'production') {
    const result = evaluateForgeSubmission({ rawInput: answer, kanji: k, progress,
      sessionReadings: [], sessionWordIds: [], dailyStreak: save.dailyStreak });
    const entry = result.accepted && result.entry?.scriptTier !== 'fuzzy_close' ? result.entry : null;
    correct = !!entry;
    updated = entry ? applyForgeEntryOutcome(save, { char, ...entry, isPerfectScript: true, nowMs: now })
      : { ...save, career: observe(save, char, now, { miss: true }) };
  } else if (sentence) {
    // Each drawn card can contribute at most one observation, even across a reload.
    if (card.contextAttempt !== (progress?.mode2Attempts ?? 0)) {
      return { updated:save, correct:false, upgrades:[], learned:'Review', xp:0,
        reflection:'That attempt is already in the record.', reveal:sentence.fullJapanese };
    }
    const ex = k.examples.find(item => item.word === sentence.featuredWord)!;
    const candidates = buildJoyoWordEntriesForKanji(char, 2);
    const host = candidates.find(item => item.word === ex.word && item.reading === ex.reading);
    const characterId = host?.characterId ?? 'kuroha';
    const key = makeMode2WordKey(characterId, ex.word);
    const existing = save.mode2WordMemory?.[key];
    updated = applyMode2WordOutcome(save, {
      wordKey: existing && existing.reading !== ex.reading ? key + ':' + ex.reading : key,
      word: ex.word, reading: ex.reading, meaning: sentence.featuredWordEnglish,
      characterId, pillar: host?.pillar ?? 'daily', register: 'casual', targetChar: char,
      sourceCardId: sentence.id, optionCount: card.choices.length, elapsedMs, lost: !correct,
      wrongAttempts: correct ? 0 : 1, usedRomaji: false, usedHint: false, nowMs: now,
    });
  } else {
    const input = { char, nowMs: now, wrongAttempts: correct ? 0 : 1, hintsUsed: 0,
      lost: !correct, skipped: !correct, gaveUp: !answer, elapsedMs, choiceCount: card.choices.length,
      testedMeanings: [solution], promptType: kind === 'meaning' ? 'english' as const : 'hiragana' as const };
    const evaluation = evaluateMode1PsychometricRound({ ...input, baselineChoiceCount: 6, difficulty: 'adaptive' });
    const xp = computeMode1MasteryXp({ ...input, score: evaluation.baseScore, kanjiChar: char,
      variant: 'single', prevProgress: progress, dailyStreak: save.dailyStreak });
    updated = applyMode1Outcome(save, { ...input, score: correct ? evaluation.totalScore : 0,
      xpEarned: xp.totalXp, paceRatio: evaluation.paceRatio,
      lockedCorrectTargets: correct ? [solution] : [], missedTargets: correct ? [] : [solution] });
  }
  const before = evaluateLiveKanjiAura2(char, progress, now);
  const after = evaluateLiveKanjiAura2(char, updated.progress[char], now);
  const upgrades = Object.keys(after.tiers).flatMap(id => {
    const key = id as keyof typeof after.tiers;
    return after.tiers[key] > before.tiers[key] ? [CONDENSED_ESSENCES[key].name + ' ' + after.tiers[key]] : [];
  });
  const old = save.career?.evidence[char];
  const e = updated.career?.evidence[char];
  const learned = e?.verified && !old?.verified ? 'Verified' : e?.month && !old?.month ? '30-day recall'
    : e?.week && !old?.week ? '7-day recall' : e?.recovered && !old?.recovered ? 'Recovered'
    : correct ? 'Recorded' : 'Review';
  const focus = '「' + char + '」';
  const gapHours = old ? Math.floor((now - old.last) / 3600000) : 0;
  const example = k.examples.find(ex => ex.word.includes(char) && ex.reading && ex.english);
  const reflection = learned === 'Verified' ? 'You recalled ' + focus + ' after ' + gapHours + ' hours. I recorded both the meaning and the reading.'
    : learned === 'Recovered' ? 'I recorded an earlier miss on ' + focus + '. This time you retrieved it unaided.'
    : learned === '30-day recall' || learned === '7-day recall' ? 'I checked my record. ' + Math.floor((now - e!.verified!) / 86400000) + ' days have passed since verification.'
    : !correct && sentence ? 'The word here is 「' + sentence.featuredWord + '」. Read it as 「' + sentence.hint + '」.'
    : !correct && example ? 'Look at 「' + example.word + '」. It reads 「' + example.reading + '」 and means “' + example.english.replaceAll('—', ',') + '”.'
    : !correct ? 'I recorded the miss on ' + focus + '. It will return for practice.'
    : e?.reading && e.meaning && !e.verified ? 'I have both answers now. Leave ' + focus + ' for at least 18 hours before the recall check.'
    : kind === 'context' ? 'You placed ' + focus + ' in the sentence without help.'
    : kind === 'production' ? 'You supplied that from memory. I recorded the production.'
    : kind === 'meaning' ? 'I have the meaning. I will check the reading separately.'
    : 'I recorded the reading for ' + focus + '.';
  return { updated, correct, upgrades, learned, reflection, xp: updated.totalXp - save.totalXp,
    reveal: sentence?.fullJapanese ?? (correct ? answer : solution) };
}

export function promotionMemory(save: PlayerSaveData, at: number, aura?: string, strongestChar?: string): Milestone {
  const { c, next, counts, recovery } = careerStatus(save);
  const latestVerified = Object.entries(c.evidence).filter(([, p]) => p.verified)
    .sort(([, a], [, b]) => (b.verified ?? 0) - (a.verified ?? 0))[0]?.[0];
  const char = (next === 12 ? strongestChar : latestVerified) ?? c.latest;
  const evolution = char ? evaluateLiveKanjiAura2(char, save.progress[char], at) : undefined;
  const dominant = evolution?.dominantAuraId;
  const strongest = dominant && next === 12
    ? ' Your strongest card is 「' + char + '」. Its ' + CONDENSED_ESSENCES[dominant].name + ' Aura reached tier ' + evolution.tiers[dominant] + '.' : '';
  const focus = char ? '「' + char + '」' : 'your session';
  const seal = c.firstSeal ? ' Your first recorded seal was 「' + c.firstSeal + '」.' : '';
  const returnLine = recovery ? ' You came back for 「' + recovery + '」 after a miss.' : '';
  const lines = [
    '', '', 'I kept the first session. When you come back, we can compare what stayed.',
    'Ten was the threshold. You have verified ' + counts.verified + '. I checked the interval on each one.',
    'You returned to the same characters after the answers had faded from the board. The first trial is yours.',
    'I marked ' + counts.production + ' characters you produced independently. There were no tiles to choose from.',
    'You crossed an Act’s worth of kanji. I also counted ' + counts.context + ' in context.',
    'A week passed before you recalled ' + counts.week + ' of them again.' + returnLine,
    'You supplied ' + counts.production + ' independently. I saved the record beside ' + focus + '.',
    'A full stage’s worth of verified kanji. I remember where the record began.',
    'You carry ' + counts.seals + ' Kiwami seals.' + seal,
    'You retrieved ' + counts.month + ' after a month. I kept the dates.',
    (c.first ? 'My record began with 「' + c.first + '」.' : 'I kept your record.') + returnLine + seal + strongest +
      ' I counted ' + counts.verified + ' verified kanji. I am glad I was here to see it.',
  ];
  return { rank: next, at, char, aura, tiers: evolution?.tiers, line: lines[next] };
}
