import {
  describeExactActiveMeaning,
  describeLockedMeaningEngraving,
  getCuratedMeaningClue,
  getMode2SceneForKanji,
  buildPersonalizedWordStory,
} from '../../data/airiKanjiPersonaDb';
import { buildReadingMatchedExamples } from '../mode1ActiveRecall';
import { getKanjiByChar } from '../../data/kanjiCatalog';
import {
  AiriArchetypeId,
  AiriDebriefSnapshot,
  AiriMemoryProfile,
  AiriMoodId,
  AiriOutfitId,
  GameMode,
  KanjiEntry,
  SessionResultItem,
  SessionRecord,
  StageNumber,
} from '../../types/kanji';
import {
  buildBroadHiraganaHook,
  buildEnglishRemainingUsageNote,
  buildMaskedCompoundClue,
  buildPhoneticShapeClue,
  cleanGlossForHint,
} from '../kanjiFacetTracker';
import {
  selectAiriExpression,
  type AiriExpressionSignals,
} from './airiChibiController';
import {
  buildAiriGroundTruthContext,
  type AiriGroundTruthContext,
  type BoardDistractorAnalysis,
  type BuildGroundTruthParams,
  pickWordLinkForTarget,
} from './airiGroundTruthContext';
import {
  formatRelativeRecency,
  normalizeBehaviorProfile,
  type SharedCastEncounter,
} from './airiMemoryProfile';
import { enforceAiriVoice } from './airiVoiceValidator';

export type AiriCoachingStepNumber = 1 | 2 | 3 | 4;
export const AIRI_MAX_COACHING_STEPS = 4;

export type AiriContextClass =
  | 'session_start'
  | 'late_night_ops'
  | 'mode2_word_seen'
  | 'recurring_leech'
  | 'fsrs_decay_return'
  | 'fast_slip_repeat'
  | 'select_all_remaining'
  | 'partial_meaning_expand'
  | 'unseen_first_contact'
  | 'steady_climb';

export interface AiriNextTileCue {
  label: string;
  relationBadge: string;
  text: string;
}

export interface AiriSpeechPacket {
  mood: AiriMoodId;
  archetype: AiriArchetypeId;
  jpLead: string;
  enBody: string;
  tag: string;
  contextClass: AiriContextClass;
  suggestHint?: boolean;
  compoundChip?: { word: string; reading: string };
  /** Cleanly separated next-meaning guidance block for multi-meaning rounds (zero inline cramming!) */
  nextTileCue?: AiriNextTileCue;
  /** Semantic outcome accent so right/wrong/partial reactions visibly pulse in the UI */
  reactionOutcome?: 'correct' | 'partial' | 'wrong' | 'hint' | 'neutral';
  /** True when the turn reached final attempt and AI.RI deployed her standout Last Attempt push */
  isLastAttemptStandout?: boolean;
  /** True when this speech carries a rare earned smile rather than default deadpan */
  earnedSmile?: boolean;
}

export interface AiriCoachingStepResult {
  step: AiriCoachingStepNumber;
  shortLabel: string;
  speech: AiriSpeechPacket;
  hintText: string;
  newlyEliminatedChoices?: string[];
}

export interface AiriEliminationResult {
  eliminatedChoices: string[];
  explanations: Array<{ choice: string; reason: string }>;
  speech: AiriSpeechPacket;
}

// =============================================================================
// 1. COMPOSABLE 5-ARCHETYPE JP LEXICAL ELEMENTS (PURE HONNE, ZERO ROBOTIC FLUFF)
// =============================================================================

const JP_REGISTERS = {
  origami: {
    sessionOpen: ['「記録照合、開始。」', '「確認済み。」', '「観測を開始する。」'],
    firstContact: ['「初観測。」', '「新規記録。」', '「未登録フレーム。」'],
    decayReturn: ['「再検証。」', '「間隔経過を確認。」', '「記憶の再照合。」'],
    trapAlert: ['「視覚的トラップを確認。」', '「視線誘導に注意。」', '「類似構造を検出。」'],
    partialLock: ['「一件、確認済み。」', '「照合完了。次へ。」', '「一つ確保。」'],
    wrongCheck: ['「誤差の範囲。」', '「焦点修正。」', '「再検証。」'],
    eliminate: ['「ノイズを除外。」', '「不要候補を除去。」', '「視線誘導。」'],
    cleanSolve: ['「計算通り。」', '「確認済み。」', '「記録完了。」', '「異常なし。」'],
    wordStep: ['「語彙照合。」', '「用例を確認。」', '「実例から引く。」'],
  },
  tsukiko: {
    sharedCast: [
      '……別の人のところで見ましたよね？',
      '……覚えてますよ、その履歴。',
      '……前にも見ましたよね、これ。',
    ],
    fastSlip: [
      '……指が滑っただけですよね？',
      '……今の、わざとですか？',
      '急ぎすぎですよ。',
      '油断しすぎです。',
    ],
    repeatHabit: [
      '変なところで迷いますね。',
      'そういうところですよ。',
      '……落ち着いて見てください。',
    ],
    reluctantPraise: [
      '……ちょっとだけ、見直しました。',
      '予想外ですね。……いい意味で。',
      'まあ、いいですけど。……悪くないです。',
    ],
    partialMulti: [
      'まだ終わりじゃないですよ。',
      '……もう一つ、残っています。',
      '油断しないでください。次があります。',
    ],
  },
  kanade: {
    hardIntro: ['……焦らなくていい。', '……ちゃんと見てる。', '……無理しないで。'],
    hesitation: ['……迷ってる？', '……焦らなくていい。', '……ヒント、出せるよ。'],
    wrongCalm: ['……そっちじゃない。', '……次、落ち着いて。', '……まだ大丈夫。'],
    lossCare: ['……無理しないで。', '……大丈夫。次で取り戻せる。', '……ちゃんと残しておく。'],
    lateNight: ['……まだ起きてるの？', '……休んでもいいのに。', '……深夜だね。'],
    partialCredit: ['……半分は掴んでる。', '……悪くない。', '……それで十分、次へ繋ごう。'],
  },
  rei: {
    lastAttempt: ['……深呼吸して。', '迷わなくていい。', '……静かに見て。'],
    skipReveal: ['……わかった。', '記録は私が守る。', '……消えないよ。'],
    steadySolve: ['……よかった。', '……それでいい。', 'ここにある。'],
    sessionClose: ['……終わったね。', '記録は私が守る。', '……お疲れさま。'],
  },
  mashiro: {
    sceneHint: ['……形、よく見て。', '……場面を浮かべて。', '……こっち。'],
    contrastHint: ['……似てるけど、違う。', '……比べてみて。', '……色が違う。'],
    milestone: ['……きれい。', '見抜いたね。', '……すごい。'],
    forge: ['……音も、描いてみて。', '……言葉にすると、残るよ。'],
  },
};

function pickFresh(pool: string[], seed: number, recentPhrases?: string[]): string {
  if (pool.length === 0) return '';
  const recentSet = new Set(recentPhrases ?? []);
  const fresh = pool.filter((item) => !recentSet.has(item));
  const candidates = fresh.length > 0 ? fresh : pool;
  return candidates[Math.abs(seed) % candidates.length];
}

function finalizePacket(
  raw: {
    mood: AiriMoodId;
    archetype: AiriArchetypeId;
    jpLead: string;
    enBody: string;
    tag: string;
    contextClass: AiriContextClass;
    suggestHint?: boolean;
    compoundChip?: { word: string; reading: string };
    nextTileCue?: AiriNextTileCue;
    reactionOutcome?: 'correct' | 'partial' | 'wrong' | 'hint' | 'neutral';
    isLastAttemptStandout?: boolean;
    earnedSmile?: boolean;
  },
  opts: {
    allowSpoilers?: boolean;
    ctx?: AiriGroundTruthContext;
    fallbackEnBody?: string;
  } = {}
): AiriSpeechPacket {
  const validated = enforceAiriVoice(
    { jpLead: raw.jpLead, enBody: raw.enBody, tag: raw.tag },
    {
      allowSpoilers: opts.allowSpoilers,
      spoilerFilter: opts.ctx?.spoilerFilter,
      fallbackEnBody: opts.fallbackEnBody,
    }
  );
  let cleanNextCue = raw.nextTileCue;
  if (cleanNextCue) {
    const validatedCue = enforceAiriVoice(
      { jpLead: cleanNextCue.label, enBody: cleanNextCue.text, tag: cleanNextCue.relationBadge },
      {
        allowSpoilers: opts.allowSpoilers,
        spoilerFilter: opts.ctx?.spoilerFilter,
      }
    );
    cleanNextCue = {
      label: validatedCue.jpLead,
      relationBadge: validatedCue.tag,
      text: validatedCue.enBody,
    };
  }
  return {
    ...raw,
    jpLead: validated.jpLead,
    enBody: validated.enBody,
    tag: validated.tag,
    ...(cleanNextCue ? { nextTileCue: cleanNextCue } : {}),
  };
}

// =============================================================================
// 2. SHARED-CAST MEMORY PHRASING (KUROHA, SHIORI, HINA WITH AIRI'S HONNE TOUCH)
// =============================================================================

function composeSharedCastRemark(
  shared: SharedCastEncounter,
  kanji: KanjiEntry,
  spoilerFilter: AiriGroundTruthContext['spoilerFilter'],
  allowSpoilers: boolean,
  nowMs = Date.now()
): { sentence: string; chip?: { word: string; reading: string } } {
  const bestWord = shared.words[0];
  const recency = shared.lastSeenAt > 0 ? formatRelativeRecency(shared.lastSeenAt, nowMs) : 'before';

  if (bestWord) {
    const canShowGloss = allowSpoilers || !spoilerFilter.hasLeak(bestWord.meaning);
    const glossPart = canShowGloss && bestWord.meaning ? `, meaning "${bestWord.meaning}",` : '';
    const chip = { word: bestWord.word, reading: bestWord.reading };

    if (shared.heroineId === 'shiori') {
      const remark = shared.overallClean
        ? `You saw 「${kanji.char}」 with Shiori ${recency} inside 「${bestWord.word}」 (${bestWord.reading})${glossPart}. You read it cleanly in her archive, so keep that same quiet thread here.`
        : `Shiori showed you 「${bestWord.word}」 (${bestWord.reading})${glossPart} ${recency}, though it tripped you once. I kept the note so you do not have to start from zero.`;
      return { sentence: remark, chip };
    }
    if (shared.heroineId === 'kuroha') {
      const remark = shared.overallClean
        ? `You already worked through 「${bestWord.word}」 (${bestWord.reading})${glossPart} with Kuroha ${recency}. You moved faster when she was watching, so trust what you already stored.`
        : `You ran into 「${bestWord.word}」 (${bestWord.reading})${glossPart} during Kuroha's set ${recency}. It caught you once back then; read this board calmly and settle it now.`;
      return { sentence: remark, chip };
    }
    // Hina
    const remark = shared.overallClean
      ? `Hina walked you through 「${bestWord.word}」 (${bestWord.reading})${glossPart} ${recency}. Pull that exact everyday scene back into focus here.`
      : `You practiced 「${bestWord.word}」 (${bestWord.reading})${glossPart} with Hina ${recency}, and it slipped once. Take an extra second to anchor the core sense now.`;
    return { sentence: remark, chip };
  }

  return {
    sentence: `You already encountered 「${kanji.char}」 with ${shared.heroineName} in Mode 2 ${recency}. I logged it under your cross-mode record, even if you forgot.`,
  };
}

function describeHiraganaTargetComposition(ctx: AiriGroundTruthContext): string {
  const targets = ctx.remainingTargets.length > 0 ? ctx.remainingTargets : ctx.activeTargets;
  const meta = ctx.hiraganaChoiceMeta ?? {};
  let kun = 0;
  let on = 0;
  let words = 0;
  for (const t of targets) {
    const kind = meta[t]?.kind;
    if (kind === 'kun') kun++;
    else if (kind === 'on') on++;
    else if (kind === 'word') words++;
  }
  const bits: string[] = [];
  if (kun > 0) bits.push(`${kun} native kun'yomi ${kun === 1 ? 'word' : 'words'}`);
  if (on > 0) bits.push(`${on} on'yomi compound ${on === 1 ? 'reading' : 'readings'}`);
  if (words > 0) bits.push(`${words} vocabulary ${words === 1 ? 'word' : 'words'}`);
  return bits.join(' and ');
}

function describeHiraganaSingleTargetClue(
  ctx: AiriGroundTruthContext,
  targetHira: string,
  includeMoraAndWord: boolean
): string {
  const meta = ctx.hiraganaChoiceMeta?.[targetHira];
  const moraCount = targetHira.length;
  const moraText = `${moraCount} hiragana character${moraCount === 1 ? '' : 's'}`;

  if (!meta) {
    return includeMoraAndWord
      ? `Think of how 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}") sounds in natural Japanese (${moraText}).`
      : `Picture how 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}") is pronounced in everyday speech.`;
  }

  if (meta.kind === 'word') {
    const gloss = meta.meaningGloss || ctx.kanji.meaning;
    return includeMoraAndWord
      ? `Look for the real Japanese word meaning "${gloss}" (${moraText}), written with 「${ctx.kanji.char}」${meta.nativeWord ? ` as 「${meta.nativeWord}」` : ''}.`
      : `One valid tile is a real Japanese word built with 「${ctx.kanji.char}」 that means "${gloss}".`;
  }

  if (meta.kind === 'kun') {
    const gloss = meta.meaningGloss || ctx.kanji.meaning;
    const isOkuri = Boolean(meta.annotatedReading?.includes('.'));
    const shapeHint = isOkuri
      ? 'a standalone kun\'yomi verb or adjective form'
      : 'a standalone native Japanese kun\'yomi word';
    return includeMoraAndWord
      ? `Target ${shapeHint} meaning "${gloss}" (${moraText}). Say the everyday Japanese word for "${gloss}" quietly to yourself.`
      : `Target ${shapeHint} carrying the meaning "${gloss}".`;
  }

  // On'yomi compound reading
  const exWord = meta.exampleWord;
  const exEn = meta.exampleEnglish;
  if (exWord && exEn) {
    return includeMoraAndWord
      ? `Target the on'yomi compound sound (${moraText}) you hear inside 「${exWord}」 ("${exEn}").`
      : `Target the compound on'yomi reading used inside 「${exWord}」 ("${exEn}").`;
  }
  return includeMoraAndWord
    ? `Target the compound on'yomi reading of 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}"), ${moraText} long.`
    : `Target the compound on'yomi reading of 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}").`;
}

function composeFacetBlindspotOpening(ctx: AiriGroundTruthContext): string | null {
  const f = ctx.facetProfile;
  if (!f.hasVersionGap) return null;

  if (ctx.promptType === 'hiragana') {
    if (f.blindspotKind === 'english_only' && f.knownMeanings.length > 0) {
      return `You already proved "${f.knownMeanings[0]}" in English, yet none of the Japanese readings of 「${ctx.kanji.char}」 are verified yet. Close that gap here.`;
    }
    if (f.knownReadings.length > 0 && f.missingReadings.length > 0) {
      // Only cite a known reading if it is NOT an unchosen target on this board!
      const safeKnown = f.knownReadings.find((r) => !ctx.remainingTargets.includes(r));
      if (safeKnown) {
        return `You already know 「${safeKnown}」 for 「${ctx.kanji.char}」, while ${f.missingReadings.length} other Japanese version${f.missingReadings.length === 1 ? '' : 's'} remain unverified.`;
      }
      return `You know ${f.knownReadings.length} of ${f.canonicalReadings.length} Japanese versions of 「${ctx.kanji.char}」. Let us test whether the missing reading clicks today.`;
    }
    return null;
  }

  // English board blindspot callouts
  if (f.blindspotKind === 'hiragana_only' && f.knownReadings.length > 0) {
    return `You already proved the Japanese reading 「${f.knownReadings[0]}」 for 「${ctx.kanji.char}」, yet its English meaning side is still unverified. Anchor it here.`;
  }
  if (
    (f.blindspotKind === 'missing_other_meanings' || f.blindspotKind === 'missing_both_versions') &&
    f.knownMeanings.length > 0 &&
    f.missingMeanings.length > 0
  ) {
    const safeKnown = f.knownMeanings.find((m) => !ctx.spoilerFilter.hasLeak(m));
    if (safeKnown) {
      return `You already locked "${safeKnown}" for 「${ctx.kanji.char}」, while ${f.missingMeanings.length} other sense${f.missingMeanings.length === 1 ? '' : 's'} remain open.`;
    }
  }
  return null;
}

function describeMultiMeaningScope(ctx: AiriGroundTruthContext): string {
  const rem = ctx.remainingTargets.length;
  if (!ctx.isMultiMeaning || rem <= 1) return '';
  if (ctx.promptType === 'hiragana') {
    const comp = describeHiraganaTargetComposition(ctx);
    return comp
      ? `There are ${rem} valid Japanese tiles for 「${ctx.kanji.char}」 on this board (${comp}). Pick one choice at a time.`
      : `There are ${rem} valid Japanese hiragana readings for 「${ctx.kanji.char}」 on this board. Pick one choice at a time.`;
  }
  if (ctx.targetRelation === 'close_nuances') {
    return `There are ${rem} valid answers for 「${ctx.kanji.char}」 on this board, and they are near-synonyms sharing the same core idea. Pick one choice at a time.`;
  }
  if (ctx.targetRelation === 'related_meanings') {
    return `There are ${rem} valid meanings of 「${ctx.kanji.char}」 on this board, connected around a shared core sense. Pick one choice at a time.`;
  }
  return `There are ${rem} valid meanings of 「${ctx.kanji.char}」 on this board, and they genuinely branch into different senses of the character. Pick one choice at a time.`;
}

function describeBehaviorOpeningNote(ctx: AiriGroundTruthContext): string | null {
  const b = ctx.behavior;
  if (b.totalCardsAnswered < 4) return null;
  if (b.dominantStyle === 'impulsive_sprinter' || b.impulsivenessIndex >= 0.44) {
    return 'Your recent clicks have been running ahead of your eyes. Pause half a beat before choosing.';
  }
  if (b.dominantStyle === 'careful_analyst' && b.hintRelianceIndex >= 0.5) {
    return 'You usually verify everything carefully before committing. Trust your own first read if it matches a real word you know.';
  }
  if (b.dominantStyle === 'calm_precision' && b.totalCorrectFirstTry >= 6) {
    const rate = Math.round((b.totalCorrectFirstTry / Math.max(1, b.totalCardsAnswered)) * 100);
    return `Your recent first-try accuracy sits around ${rate}%. Keep that steady pace.`;
  }
  return null;
}

// =============================================================================
// 3. SESSION START & CARD OPENING (FULL LIFECYCLE AWARENESS)
// =============================================================================

export function composeSessionStartSpeech(params: {
  ctx: AiriGroundTruthContext;
  stage: StageNumber;
  difficulty: 'discovery' | 'guided' | 'adaptive' | 'hard';
  roundCount: number;
  recentSessions?: SessionRecord[];
  airiMemory?: AiriMemoryProfile;
}): AiriSpeechPacket {
  const { ctx, stage, difficulty, roundCount, recentSessions, airiMemory } = params;
  const recent = airiMemory?.recentPhrases;
  const seed = ctx.kanji.id + roundCount * 7 + (recentSessions?.length ?? 0);

  const expr = selectAiriExpression('session_start', {
    cardIndex: 0,
    hasVisualTrap: Boolean(ctx.liveBoardTrap),
    isHardKanji: ctx.kanji.jlpt === 'N1' || ctx.kanji.jlpt === 'N2',
  });

  const parts: string[] = [];
  const lastSession = recentSessions?.[0];

  if (lastSession) {
    const deltaNote =
      lastSession.lostCount && lastSession.lostCount > 0
        ? `Your last run ended at ${lastSession.averageScore} pts with ${lastSession.lostCount} lapse${lastSession.lostCount === 1 ? '' : 's'}.`
        : `Your last run closed at ${lastSession.averageScore} pts (Grade ${lastSession.grade ?? 'B'}).`;
    parts.push(`${deltaNote} Stage ${stage}, ${roundCount} cards loaded.`);
  } else {
    parts.push(`Stage ${stage} session initialized with ${roundCount} cards. I will watch each choice as you make it.`);
  }

  if (difficulty === 'hard') {
    parts.push('Hard Crucible rules are active, so hints stay locked and you have 2 attempts per card.');
  } else if (difficulty === 'discovery') {
    parts.push('Discovery Learn First is active: take your time with unfamiliar kanji, use Study First whenever needed, and build early familiarity with zero miss penalties.');
  }

  const behaviorNote = describeBehaviorOpeningNote(ctx);
  if (behaviorNote) {
    parts.push(behaviorNote);
  }

  // Cross-mode continuous memory: acknowledge recent Living Japanese Studio progress
  const living = airiMemory?.livingSummary;
  if (living && (living.routesCompleted > 0 || living.immersionReads > 0 || living.recentRoutes.length > 0)) {
    const lastLiving = living.recentRoutes[0];
    const progressBits: string[] = [];
    if (living.routesCompleted > 0) {
      progressBits.push(`${living.routesCompleted} Living route${living.routesCompleted === 1 ? '' : 's'}`);
    }
    if (living.immersionReads > 0) {
      progressBits.push(`${living.immersionReads} i+1 read${living.immersionReads === 1 ? '' : 's'}`);
    }
    const lastCue = lastLiving ? ` (last: ${lastLiving.title})` : '';
    const trapCue = living.topWeaknessTag ? ` Keep an eye on ${living.topWeaknessTag}.` : '';
    if (progressBits.length > 0) {
      parts.push(`From Living Studio: ${progressBits.join(' and ')} logged${lastCue}.${trapCue}`);
    } else if (lastLiving) {
      parts.push(`From Living Studio: picked up ${lastLiving.title} recently.${trapCue}`);
    }
  }

  // Ground directly into Card 1's actual state and interaction format!
  if (ctx.questionVariant === 'active-recall' && ctx.activeRecallTarget) {
    const t = ctx.activeRecallTarget;
    if (t.openRecallMode) {
      const bonusClause = t.bonusTarget ? ` ${t.bonusTarget.airiHint}` : '';
      parts.push(
        `Card 1 is a Typing Bar 2.0 round on 「${ctx.kanji.char}」. Type any valid Japanese reading or word from memory (hiragana, romaji, or kanji) to clear it.${bonusClause}`
      );
    } else if (t.kind === 'reading') {
      parts.push(
        `Card 1 is an Active Recall typing check on 「${ctx.kanji.char}」. Type its ${t.readingKind === 'on' ? "on'yomi" : "kun'yomi"} reading in hiragana or romaji from memory; hints stay paused on recall turns.`
      );
    } else {
      parts.push(
        `Card 1 is an Active Recall word check for 「${ctx.kanji.char}」. Type the matching Japanese word from memory in kanji, hiragana, or romaji.`
      );
    }
  } else if (ctx.encounter.topSharedCast) {
    const shared = composeSharedCastRemark(
      ctx.encounter.topSharedCast,
      ctx.kanji,
      ctx.spoilerFilter,
      false
    );
    parts.push(shared.sentence);
  } else if (ctx.isMultiMeaning) {
    parts.push(describeMultiMeaningScope(ctx));
  } else if (ctx.liveBoardTrap) {
    parts.push(
      `Watch the first board carefully: a decoy meaning from look-alike 「${ctx.liveBoardTrap.twinChar}」 is sitting right beside the real answer for 「${ctx.kanji.char}」.`
    );
  } else if (ctx.readiness.predictedOutcome === 'unseen_stretch') {
    parts.push(
      ctx.shopLocked || difficulty === 'hard'
        ? `Card 1 is 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}), unseen so far. Study the frame carefully and make your cleanest call.`
        : `Card 1 is 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}), unseen so far. Ask me for an image clue if you want to ground it before guessing.`
    );
  } else {
    parts.push(
      ctx.promptType === 'hiragana'
        ? `Starting with 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Read the Japanese hiragana choices one at a time and pick the reading that fits.`
        : `Starting with 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Read the options one at a time and pick the meaning that fits.`
    );
  }

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: expr.archetype,
      jpLead: pickFresh(JP_REGISTERS.origami.sessionOpen, seed, recent),
      enBody: parts.join(' '),
      tag:
        ctx.questionVariant === 'active-recall'
          ? `Active Recall · Card 1/${roundCount}`
          : `Session Start · Card 1/${roundCount}`,
      contextClass: 'session_start',
      suggestHint:
        !ctx.shopLocked &&
        difficulty !== 'hard' &&
        ctx.questionVariant !== 'active-recall' &&
        ctx.readiness.predictedOutcome === 'unseen_stretch',
      earnedSmile: expr.earnedSmile,
    },
    {
      ctx,
      fallbackEnBody:
        ctx.questionVariant === 'active-recall'
          ? `Stage ${stage} session open with ${roundCount} cards. Active Recall on 「${ctx.kanji.char}」: type your answer cleanly from memory.`
          : `Stage ${stage} session open with ${roundCount} cards. Starting with 「${ctx.kanji.char}」. Take one calm choice at a time.`,
    }
  );
}

export function composeCardOpeningSpeech(
  ctx: AiriGroundTruthContext,
  airiMemory?: AiriMemoryProfile
): AiriSpeechPacket {
  const recent = airiMemory?.recentPhrases;
  const seed = ctx.kanji.id * 13 + ctx.cardIndex * 19;
  const isHardKanji = ctx.kanji.jlpt === 'N1' || ctx.kanji.jlpt === 'N2' || ctx.kanji.stage >= 3;
  const isLeech = ctx.readiness.predictedOutcome === 'likely_struggle';
  const hasShared = Boolean(ctx.encounter.topSharedCast);
  const repeatedFastSlips = ctx.behavior.impulsivenessIndex >= 0.42;

  const expr = selectAiriExpression('card_open', {
    cardIndex: ctx.cardIndex,
    isLateNight: ctx.isLateNight,
    hasVisualTrap: Boolean(ctx.liveBoardTrap),
    isLeech,
    hasSharedCastHistory: hasShared,
    repeatedFastSlips,
    isHardKanji,
  });

  // 0. Format-aware Round-First Typing Bar 2.0 branch (open Japanese recall + optional non-spoilering bonus hint!)
  if (ctx.questionVariant === 'active-recall' && ctx.activeRecallTarget) {
    const t = ctx.activeRecallTarget;
    if (t.openRecallMode) {
      const bonusNote = t.bonusTarget
        ? ` ${t.bonusTarget.airiHint}`
        : ' Any valid reading or Japanese word built with this kanji clears the round.';
      const en = `Open Japanese recall on 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Type any valid reading or Japanese word in hiragana, romaji, or kanji.${bonusNote}`;
      return finalizePacket(
        {
          mood: expr.mood,
          archetype: 'origami',
          jpLead: pickFresh(JP_REGISTERS.origami.firstContact, seed, recent),
          enBody: en,
          tag: t.bonusTarget ? 'Typing Bar 2.0 · Bonus Available' : 'Typing Bar 2.0 · Open Recall',
          contextClass: 'steady_climb',
          suggestHint: false,
          earnedSmile: expr.earnedSmile,
        },
        {
          ctx,
          fallbackEnBody: `Open Japanese recall on 「${ctx.kanji.char}」. Type any valid Japanese reading or word from memory.`,
        }
      );
    }
    const isReading = t.kind === 'reading';
    const tag = isReading
      ? t.readingKind === 'on'
        ? "Active Recall · On'yomi"
        : "Active Recall · Kun'yomi"
      : 'Active Recall · Word';
    const en = isReading
      ? t.readingKind === 'on'
        ? `Active Recall on 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Type how 「${ctx.kanji.char}」 is read inside the shown cue using hiragana or romaji. Hints stay paused so this proves real recall.`
        : `Active Recall on 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Produce the full kun'yomi reading from memory in hiragana or romaji, not kanji. Hints stay paused on recall turns.`
      : `Active Recall word production for 「${ctx.kanji.char}」. Type the Japanese word matching the meaning prompt in kanji, hiragana, or romaji from memory.`;
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.origami.firstContact, seed, recent),
        enBody: en,
        tag,
        contextClass: 'steady_climb',
        suggestHint: false,
        earnedSmile: expr.earnedSmile,
      },
      {
        ctx,
        fallbackEnBody: `Active Recall on 「${ctx.kanji.char}」. Type your Japanese answer cleanly from memory.`,
      }
    );
  }

  // 1. Visual twin trap sitting right on this live board
  if (ctx.liveBoardTrap) {
    const scope = ctx.isMultiMeaning ? ` ${describeMultiMeaningScope(ctx)}` : '';
    const en = `Careful on 「${ctx.kanji.char}」: its look-alike 「${ctx.liveBoardTrap.twinChar}」 has a decoy meaning on this board right now. Check the exact shape before clicking.${scope}`;
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.origami.trapAlert, seed, recent),
        enBody: en,
        tag: 'Visual Twin on Board',
        contextClass: 'recurring_leech',
        earnedSmile: expr.earnedSmile,
      },
      { ctx }
    );
  }

  // 2. Shared-cast encounter with Kuroha, Shiori, or Hina!
  if (ctx.encounter.topSharedCast) {
    const shared = composeSharedCastRemark(
      ctx.encounter.topSharedCast,
      ctx.kanji,
      ctx.spoilerFilter,
      false
    );
    const scope = ctx.isMultiMeaning ? ` ${describeMultiMeaningScope(ctx)}` : '';
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'tsukiko',
        jpLead: pickFresh(JP_REGISTERS.tsukiko.sharedCast, seed, recent),
        enBody: `${shared.sentence}${scope}`,
        tag: `Seen with ${ctx.encounter.topSharedCast.heroineName}`,
        contextClass: 'mode2_word_seen',
        compoundChip: shared.chip,
        earnedSmile: expr.earnedSmile,
      },
      { ctx }
    );
  }

  // 3. Past confusion / leech alert
  if (ctx.encounter.pastConfusions.length > 0 || isLeech) {
    const topConf = ctx.encounter.pastConfusions[0];
    const confPart = topConf
      ? `Earlier you mixed 「${ctx.kanji.char}」 up with "${topConf.confusedWith}" (${topConf.count} time${topConf.count === 1 ? '' : 's'}). Do not let that same reflex pull you off course.`
      : ctx.shopLocked
        ? `「${ctx.kanji.char}」 gave you trouble in an earlier run. Ignore the clock and inspect the frame carefully before locking your choice.`
        : `「${ctx.kanji.char}」 gave you trouble in an earlier run. Ignore the clock and ask me to walk through the active meaning if it still looks blurry.`;
    const scope = ctx.isMultiMeaning ? ` ${describeMultiMeaningScope(ctx)}` : '';
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'kanade',
        jpLead: pickFresh(JP_REGISTERS.kanade.hardIntro, seed, recent),
        enBody: `${confPart}${scope}`,
        tag: 'Focus Watch',
        contextClass: 'recurring_leech',
        suggestHint: !ctx.shopLocked,
        earnedSmile: expr.earnedSmile,
      },
      { ctx }
    );
  }

  // 3B. Granular Single-Version / Reading-vs-Meaning Blindspot Callout!
  const blindspotLine = composeFacetBlindspotOpening(ctx);
  if (blindspotLine) {
    const scope = ctx.isMultiMeaning ? ` ${describeMultiMeaningScope(ctx)}` : '';
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.origami.trapAlert, seed, recent),
        enBody: `${blindspotLine}${scope}`,
        tag: ctx.promptType === 'hiragana' ? 'かな Blindspot' : 'Version Blindspot',
        contextClass: 'select_all_remaining',
        earnedSmile: expr.earnedSmile,
      },
      {
        ctx,
        fallbackEnBody: `You know one side of 「${ctx.kanji.char}」, while another version remains open. Verify the active board calmly.`,
      }
    );
  }

  // 4. Multi-meaning / Multi-reading board explicit briefing
  if (ctx.isMultiMeaning) {
    if (ctx.promptType === 'hiragana') {
      return finalizePacket(
        {
          mood: expr.mood,
          archetype: 'origami',
          jpLead: pickFresh(JP_REGISTERS.tsukiko.partialMulti, seed, recent),
          enBody: `${describeMultiMeaningScope(ctx)} Match 「${ctx.kanji.char}」 directly to its Japanese readings without translating first.`,
          tag: `${ctx.activeTargets.length} かな Targets`,
          contextClass: 'select_all_remaining',
          earnedSmile: expr.earnedSmile,
        },
        { ctx }
      );
    }
    const knownCount = ctx.progress?.masteredMeanings?.length ?? 0;
    const familiarityNote =
      knownCount > 0
        ? `You already know ${knownCount} of its meanings, so test whether the remaining sense clicks too.`
        : `Click one valid meaning at a time; I will lock each match and react immediately.`;
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.tsukiko.partialMulti, seed, recent),
        enBody: `${describeMultiMeaningScope(ctx)} ${familiarityNote}`,
        tag: `${ctx.activeTargets.length} Valid Meanings`,
        contextClass: 'select_all_remaining',
        earnedSmile: expr.earnedSmile,
      },
      { ctx }
    );
  }

  // 5. Session cross-link (related to an earlier kanji in THIS session!)
  if (ctx.sessionCrossLink) {
    const link = ctx.sessionCrossLink;
    const linkText =
      link.relation === 'twin'
        ? `You just saw 「${link.earlierChar}」 earlier in this same session. 「${ctx.kanji.char}」 shares its frame, so separate the two cleanly before clicking.`
        : `「${ctx.kanji.char}」 pairs directly with 「${link.earlierChar}」 from earlier in this session inside 「${link.sharedWord}」. Use that connection to narrow the sense.`;
    return finalizePacket(
      {
        mood: 'curious_tilt',
        archetype: 'mashiro',
        jpLead: pickFresh(JP_REGISTERS.mashiro.contrastHint, seed, recent),
        enBody: linkText,
        tag: `Linked to 「${link.earlierChar}」`,
        contextClass: 'steady_climb',
        earnedSmile: false,
      },
      { ctx }
    );
  }

  // 6. Decay return after days away
  if (ctx.readiness.predictedOutcome === 'decay_risk' && ctx.encounter.daysSinceLastSeen) {
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.origami.decayReturn, seed, recent),
        enBody: `It has been ${ctx.encounter.daysSinceLastSeen} days since you last saw 「${ctx.kanji.char}」. Let your eyes settle on the choices and verify whether the trace is still sharp.`,
        tag: `Return · ${ctx.encounter.daysSinceLastSeen}d`,
        contextClass: 'fsrs_decay_return',
        earnedSmile: expr.earnedSmile,
      },
      { ctx }
    );
  }

  // 7. Brand new kanji (especially intimidating N2/N1 frames)
  if (!ctx.encounter.hasAnyHistory) {
    const en =
      ctx.promptType === 'hiragana'
        ? ctx.shopLocked
          ? `First Japanese reading pass on 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Scan the hiragana tiles calmly and pick the reading that fits.`
          : `First Japanese reading pass on 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Scan the hiragana tiles calmly, or ask me for its meaning cue if the reading does not surface yet.`
        : isHardKanji
          ? ctx.shopLocked
            ? `First time meeting 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Do not let a dense frame intimidate you; check its components carefully before choosing.`
            : `First time meeting 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Do not let a dense frame intimidate you. If nothing clicks immediately, ask me for a scene clue and we will build the meaning properly.`
          : ctx.shopLocked
            ? `First encounter with 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Scan the choices without rushing and trust the radical components.`
            : `First encounter with 「${ctx.kanji.char}」 (${ctx.kanji.jlpt}). Scan the choices without rushing, or ask me for an image anchor if you want to learn it from scratch.`;
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: isHardKanji ? 'kanade' : 'origami',
        jpLead: pickFresh(
          isHardKanji ? JP_REGISTERS.kanade.hardIntro : JP_REGISTERS.origami.firstContact,
          seed,
          recent
        ),
        enBody: en,
        tag: isHardKanji ? `First Contact · ${ctx.kanji.jlpt}` : 'First Contact',
        contextClass: 'unseen_first_contact',
        suggestHint: !ctx.shopLocked && isHardKanji,
        earnedSmile: expr.earnedSmile,
      },
      { ctx }
    );
  }

  // 8. Late-night quiet check (only after cardIndex >= 2)
  if (ctx.isLateNight && ctx.cardIndex >= 2 && expr.mood === 'midnight_coffee') {
    return finalizePacket(
      {
        mood: 'midnight_coffee',
        archetype: 'kanade',
        jpLead: pickFresh(JP_REGISTERS.kanade.lateNight, seed, recent),
        enBody: `It is late. Drink water between sets if your focus drifts. 「${ctx.kanji.char}」 is back on the board; take it at an unhurried pace.`,
        tag: 'Late Night',
        contextClass: 'late_night_ops',
        earnedSmile: true,
      },
      { ctx }
    );
  }

  // 8.5. Living Japanese Studio cross-mode continuity!
  if (ctx.encounter.livingEncounter) {
    const lv = ctx.encounter.livingEncounter;
    const contextDesc =
      lv.routesCompleted > 0
        ? `spoke 「${ctx.kanji.char}」 inside Living Studio (${lv.routesCompleted} ${lv.routesCompleted === 1 ? 'route' : 'routes'})`
        : lv.immersionReads > 0
          ? `read 「${ctx.kanji.char}」 in an i+1 immersion feed`
          : `recalled 「${ctx.kanji.char}」 in Living word practice`;
    const recentHint =
      lv.recentRouteTitles.length > 0
        ? ` Recently practiced: ${lv.recentRouteTitles[0]}.`
        : '';
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.origami.wordStep, seed, recent),
        enBody: `You already ${contextDesc}.${recentHint} Pull that real-world Japanese context forward and confirm the kanji cleanly.`,
        tag: 'Living Sync',
        contextClass: 'steady_climb',
        earnedSmile: expr.earnedSmile,
      },
      { ctx }
    );
  }

  // 9. Steady return grounded in real encounter stats & behavioral profile
  const habitNote = describeBehaviorOpeningNote(ctx);
  const en = habitNote
    ? `「${ctx.kanji.char}」 (${ctx.kanji.jlpt}) is back after ${ctx.encounter.mode1SeenCount} prior sight${ctx.encounter.mode1SeenCount === 1 ? '' : 's'}. ${habitNote}`
    : `「${ctx.kanji.char}」 (${ctx.kanji.jlpt}) returns to the board; you have cleared it ${ctx.encounter.mode1CorrectCount} time${ctx.encounter.mode1CorrectCount === 1 ? '' : 's'} before. Confirm the active meaning cleanly.`;

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: expr.archetype,
      jpLead: pickFresh(JP_REGISTERS.origami.cleanSolve, seed, recent),
      enBody: en,
      tag: ctx.liveCombo >= 3 ? `Streak ${ctx.liveCombo}×` : `${ctx.kanji.jlpt} · Card ${ctx.cardIndex + 1}`,
      contextClass: 'steady_climb',
      earnedSmile: expr.earnedSmile,
    },
    { ctx }
  );
}

// =============================================================================
// 4. PER-CHOICE REACTIONS (STRICT SINGLE-CHOICE FLOW!)
//    A. Partial Correct Lock (on Multi-Meaning Boards)
//    B. Wrong Choice Reaction (explains WHY + standout LAST ATTEMPT push!)
// =============================================================================

export function composeSingleChoicePartialCorrect(
  ctx: AiriGroundTruthContext,
  clickedChoice: string,
  airiMemory?: AiriMemoryProfile
): AiriSpeechPacket {
  const recent = airiMemory?.recentPhrases;
  const seed = ctx.kanji.id + clickedChoice.length * 11 + ctx.lockedTargets.length * 7;
  const remainingCount = ctx.remainingTargets.length;
  const expr = selectAiriExpression('choice_partial_correct', {
    cardIndex: ctx.cardIndex,
    liveCombo: ctx.liveCombo,
  });

  // HIRAGANA BOARD PARTIAL LOCK: reveal the locked reading's Kun/On/Word meaning and cue the next version!
  if (ctx.promptType === 'hiragana') {
    const lockedMeta = ctx.hiraganaChoiceMeta?.[clickedChoice];
    const kindName =
      lockedMeta?.kind === 'kun'
        ? 'native kun\'yomi'
        : lockedMeta?.kind === 'on'
          ? 'on\'yomi compound reading'
          : 'Japanese word';
    const cleanLockedGloss = cleanGlossForHint(lockedMeta?.meaningGloss, ctx.kanji.meaning);
    const glossPart = cleanLockedGloss ? ` ("${cleanLockedGloss}")` : '';
    const wordPart =
      lockedMeta?.kind === 'word' && lockedMeta.nativeWord
        ? ` for 「${lockedMeta.nativeWord}」`
        : lockedMeta?.exampleWord
          ? ` as in 「${lockedMeta.exampleWord}」`
          : '';
    const enBody = `Locked 「${clickedChoice}」, the ${kindName}${wordPart}${glossPart}.`;

    const nextUnchosen = ctx.remainingTargets[0];
    const nextMeta = nextUnchosen ? ctx.hiraganaChoiceMeta?.[nextUnchosen] : undefined;
    const relationBadge =
      nextMeta?.kind === 'kun'
        ? 'Kun\'yomi Word'
        : nextMeta?.kind === 'on'
          ? 'On\'yomi Reading'
          : 'Kanji Word';
    const nextTileCue: AiriNextTileCue | undefined = nextUnchosen
      ? {
          label: `Next Japanese Version (${remainingCount} left)`,
          relationBadge,
          text: nextMeta
            ? buildMaskedCompoundClue(ctx.kanji, nextMeta, ctx.spoilerFilter.hasLeak)
            : describeHiraganaSingleTargetClue(ctx, nextUnchosen, false),
        }
      : undefined;

    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(
          remainingCount === 1 ? JP_REGISTERS.tsukiko.partialMulti : JP_REGISTERS.origami.partialLock,
          seed,
          recent
        ),
        enBody,
        nextTileCue,
        reactionOutcome: 'partial',
        tag: `${ctx.lockedTargets.length}/${ctx.activeTargets.length} かな Locked`,
        contextClass: 'select_all_remaining',
        suggestHint: remainingCount > 0,
        earnedSmile: expr.earnedSmile,
      },
      {
        ctx,
        fallbackEnBody: `Locked 「${clickedChoice}」 for 「${ctx.kanji.char}」. ${remainingCount} Japanese version${remainingCount === 1 ? '' : 's'} left.`,
      }
    );
  }

  // Engrave the exact meaning the user just locked (strictly guarding remaining unchosen meanings!)
  const engraving = describeLockedMeaningEngraving(
    ctx.kanji,
    clickedChoice,
    ctx.compoundLinks,
    ctx.spoilerFilter.hasLeak
  );

  // Build a cleanly separated, evenly aligned `nextTileCue` block so multi-meaning feedback
  // never jams "For the next tile:" into a cramped wall of text!
  const nextUnchosen = ctx.remainingTargets[0];
  const relationBadge =
    ctx.targetRelation === 'close_nuances'
      ? 'Near-Synonym'
      : ctx.targetRelation === 'related_meanings'
        ? 'Related Sense'
        : 'Different Sense';

  const relationLine =
    ctx.targetRelation === 'close_nuances'
      ? `${remainingCount} valid tile${remainingCount === 1 ? '' : 's'} left. Look for a near-synonym carrying the same core idea as "${clickedChoice}".`
      : ctx.targetRelation === 'related_meanings'
        ? `${remainingCount} valid tile${remainingCount === 1 ? '' : 's'} left, connected to the same core idea as "${clickedChoice}".`
        : `${remainingCount} valid tile${remainingCount === 1 ? '' : 's'} left, branching into a separate sense from "${clickedChoice}".`;

  let nextTileCue: AiriNextTileCue | undefined;
  if (nextUnchosen) {
    const nextDesc = describeExactActiveMeaning(
      ctx.kanji,
      nextUnchosen,
      ctx.spoilerFilter.hasLeak,
      seed + 3
    );
    const cueBody =
      nextDesc.text && !ctx.spoilerFilter.hasLeak(nextDesc.text)
        ? `${relationLine} ${nextDesc.text}`
        : relationLine;
    nextTileCue = {
      label: `Next Remaining Meaning (${remainingCount} left)`,
      relationBadge,
      text: cueBody,
    };
  }

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: ctx.targetRelation === 'distinct_meanings' ? 'mashiro' : 'origami',
      jpLead: pickFresh(
        remainingCount === 1 ? JP_REGISTERS.tsukiko.partialMulti : JP_REGISTERS.origami.partialLock,
        seed,
        recent
      ),
      enBody: engraving,
      nextTileCue,
      reactionOutcome: 'partial',
      tag: `${ctx.lockedTargets.length}/${ctx.activeTargets.length} Locked`,
      contextClass: 'select_all_remaining',
      suggestHint: remainingCount > 0,
      earnedSmile: expr.earnedSmile,
    },
    {
      ctx,
      fallbackEnBody: `Locked "${clickedChoice}" for 「${ctx.kanji.char}」.`,
    }
  );
}

export function composeSingleChoiceWrongReaction(
  ctx: AiriGroundTruthContext,
  params: {
    clickedChoice: string;
    elapsedSinceCardMs: number;
    wasFastSlip: boolean;
  },
  airiMemory?: AiriMemoryProfile
): AiriSpeechPacket {
  const { clickedChoice, elapsedSinceCardMs, wasFastSlip } = params;
  const recent = airiMemory?.recentPhrases;
  const seed = ctx.kanji.id + clickedChoice.length * 17 + ctx.wrongChoicesClicked.length * 29;
  const distractorInfo: BoardDistractorAnalysis | undefined = ctx.distractorLookup[clickedChoice];
  const isLastAttempt = ctx.attemptsLeft === 1;

  // 1. STANDOUT "LAST ATTEMPT" RESPONSE — mesmerizingly clear, calm focus push!
  if (isLastAttempt) {
    const expr = selectAiriExpression('choice_wrong_last_attempt', {
      cardIndex: ctx.cardIndex,
    });
    const whyNot = distractorInfo
      ? distractorInfo.whyNotReason
      : `"${clickedChoice}" does not belong to 「${ctx.kanji.char}」.`;
    const primaryRemaining = ctx.remainingTargets[0] ?? ctx.activeTargets[0] ?? ctx.kanji.meaning;

    if (ctx.promptType === 'hiragana') {
      const targetMeta = ctx.hiraganaChoiceMeta?.[primaryRemaining];
      const bridgeClue = targetMeta
        ? buildMaskedCompoundClue(ctx.kanji, targetMeta, ctx.spoilerFilter.hasLeak)
        : describeHiraganaSingleTargetClue(ctx, primaryRemaining, true);
      const shapeClue = targetMeta
        ? buildPhoneticShapeClue(ctx.kanji, targetMeta, ctx.spoilerFilter.hasLeak)
        : '';
      const enBody = [
        whyNot,
        'Last attempt. Pause and check the sound cleanly:',
        bridgeClue,
        shapeClue,
        ctx.remainingTargets.length > 1
          ? `You still need ${ctx.remainingTargets.length} Japanese tiles (${describeHiraganaTargetComposition(ctx)}).`
          : 'Match that exact shape against the surviving hiragana tiles before committing.',
      ]
        .filter(Boolean)
        .join(' ');
      return finalizePacket(
        {
          mood: expr.mood,
          archetype: 'rei',
          jpLead: pickFresh(JP_REGISTERS.rei.lastAttempt, seed, recent),
          enBody,
          reactionOutcome: 'wrong',
          tag: 'Last Attempt · かな Focus',
          contextClass: 'recurring_leech',
          suggestHint: true,
          isLastAttemptStandout: true,
          earnedSmile: false,
        },
        {
          ctx,
          fallbackEnBody: `${whyNot} Last attempt. Match 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}") to its true Japanese reading calmly.`,
        }
      );
    }

    const sharpImage = describeExactActiveMeaning(
      ctx.kanji,
      primaryRemaining,
      ctx.spoilerFilter.hasLeak,
      seed + 5
    );
    const wordStory = buildPersonalizedWordStory({
      kanji: ctx.kanji,
      seed: seed + 9,
      hasLeak: ctx.spoilerFilter.hasLeak,
      spokenKana: ctx.spokenKana,
      spokenRomaji: ctx.spokenRomaji,
      targetMeaning: primaryRemaining,
      sharedCast: ctx.encounter.topSharedCast,
    });

    const multiNote =
      ctx.remainingTargets.length > 1
        ? ` You still need ${ctx.remainingTargets.length} tiles (${ctx.targetRelation === 'close_nuances' ? 'near-synonyms' : ctx.targetRelation === 'related_meanings' ? 'related senses' : 'separate senses'}).`
        : '';

    const enBody = [
      whyNot,
      `Last attempt. Stop rushing and verify calmly:`,
      sharpImage.text,
      wordStory.text,
      `Check the surviving tiles against that exact picture before you commit.${multiNote}`,
    ].join(' ');

    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'rei',
        jpLead: pickFresh(JP_REGISTERS.rei.lastAttempt, seed, recent),
        enBody,
        reactionOutcome: 'wrong',
        tag: 'Last Attempt · Clarity Focus',
        contextClass: 'recurring_leech',
        suggestHint: true,
        compoundChip: wordStory.compoundChip,
        isLastAttemptStandout: true,
        earnedSmile: false,
      },
      {
        ctx,
        fallbackEnBody: `${whyNot} Last attempt. Hold still, check how 「${ctx.kanji.char}」 is used in real speech, and verify the surviving options calmly.`,
      }
    );
  }

  // 2. Visual twin decoy trap clicked
  if (distractorInfo?.isVisualTwinTrap && distractorInfo.ownerKanji) {
    const expr = selectAiriExpression('choice_wrong_trap', { cardIndex: ctx.cardIndex });
    const nextHintTarget = ctx.remainingTargets[0] ?? ctx.activeTargets[0];
    const gentlePointer = nextHintTarget
      ? describeExactActiveMeaning(ctx.kanji, nextHintTarget, ctx.spoilerFilter.hasLeak, seed + 1).text
      : '';
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.origami.trapAlert, seed, recent),
        enBody: `${distractorInfo.whyNotReason} Look closely at 「${ctx.kanji.char}」 instead of 「${distractorInfo.ownerKanji.char}」. ${gentlePointer} ${ctx.attemptsLeft} attempts left.`,
        reactionOutcome: 'wrong',
        tag: `Twin Trap · ${ctx.attemptsLeft} Left`,
        contextClass: 'recurring_leech',
        suggestHint: true,
        earnedSmile: false,
      },
      {
        ctx,
        fallbackEnBody: `${distractorInfo.whyNotReason} Separate 「${ctx.kanji.char}」 from 「${distractorInfo.ownerKanji.char}」 before picking again. ${ctx.attemptsLeft} attempts left.`,
      }
    );
  }

  // 3. Fast impulsive slip (< 1.3s)
  if (wasFastSlip) {
    const expr = selectAiriExpression('choice_wrong_fast_slip', {
      cardIndex: ctx.cardIndex,
      repeatedFastSlips: ctx.behavior.impulsivenessIndex >= 0.4,
    });
    const secs = (elapsedSinceCardMs / 1000).toFixed(1);
    const whyNot = distractorInfo
      ? distractorInfo.whyNotReason
      : `"${clickedChoice}" does not fit 「${ctx.kanji.char}」.`;
    const habitRemark =
      ctx.behavior.impulsivenessIndex >= 0.35
        ? 'Your thumb keeps arriving before your eyes do.'
        : 'That tap was faster than a full read of the frame.';
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'tsukiko',
        jpLead: pickFresh(JP_REGISTERS.tsukiko.fastSlip, seed, recent),
        enBody: `${secs}s. ${habitRemark} ${whyNot} Take a breath and read the surviving choices; ${ctx.attemptsLeft} attempts remain.`,
        reactionOutcome: 'wrong',
        tag: `Fast Slip (${secs}s)`,
        contextClass: 'fast_slip_repeat',
        suggestHint: true,
        earnedSmile: false,
      },
      {
        ctx,
        fallbackEnBody: `${secs}s. Your thumb outran your eyes. ${whyNot} ${ctx.attemptsLeft} attempts left.`,
      }
    );
  }

  // 4. Calm specific wrong-choice explanation (always explains WHY!)
  const expr = selectAiriExpression('choice_wrong_calm', { cardIndex: ctx.cardIndex });
  const whyNot = distractorInfo
    ? distractorInfo.whyNotReason
    : `"${clickedChoice}" does not match how 「${ctx.kanji.char}」 is used.`;
  const steer =
    ctx.remainingTargets.length > 1
      ? `You still have ${ctx.remainingTargets.length} valid tiles left (${ctx.targetRelation === 'close_nuances' ? 'near-synonyms' : ctx.targetRelation === 'related_meanings' ? 'related senses' : 'separate senses'}). Ask me for a clue if you want to reason through the next one.`
      : `Ask me for a deductive clue if 「${ctx.kanji.char}」 still feels opaque. ${ctx.attemptsLeft} attempts left.`;

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: 'kanade',
      jpLead: pickFresh(JP_REGISTERS.kanade.wrongCalm, seed, recent),
      enBody: `${whyNot} ${steer}`,
      reactionOutcome: 'wrong',
      tag: `${ctx.attemptsLeft} Attempts Left`,
      contextClass: ctx.isMultiMeaning ? 'select_all_remaining' : 'steady_climb',
      suggestHint: true,
      earnedSmile: false,
    },
    {
      ctx,
      fallbackEnBody: `${whyNot} ${ctx.attemptsLeft} attempts remaining.`,
    }
  );
}

// =============================================================================
// 5. ADAPTIVE TEACHING-FIRST COACHING STEPS (1 -> 4)
//    100% Grounded in EXACT Remaining Unchosen Active Targets!
//    NEVER crosses out words by default; teaches meanings, words & contrasts!
// =============================================================================

export function getNextCoachingPromptLabel(
  hintsRevealed: number,
  isMultiMeaning: boolean,
  lockedCount: number,
  targetCount: number,
  attemptsLeft?: number
): string {
  const remaining = Math.max(1, targetCount - lockedCount);
  if (attemptsLeft === 1 && hintsRevealed < AIRI_MAX_COACHING_STEPS) {
    return 'Last-Attempt Focus Clue';
  }
  if (hintsRevealed === 0) {
    return isMultiMeaning && remaining > 1
      ? `Explain Remaining Meanings`
      : 'Picture This Meaning';
  }
  if (hintsRevealed === 1) return 'Link a Real Word & Sound';
  if (hintsRevealed === 2) {
    return isMultiMeaning && remaining >= 2
      ? 'Unpack the Other Meaning'
      : 'Contrast Against Decoys';
  }
  if (hintsRevealed === 3) return 'Final Verification Push';
  return 'All Coaching Open';
}

export function composeAiriCoachingStep(
  ctx: AiriGroundTruthContext,
  step: AiriCoachingStepNumber,
  airiMemory?: AiriMemoryProfile
): AiriCoachingStepResult {
  const recent = airiMemory?.recentPhrases;
  const seed = ctx.kanji.id * 11 + step * 37 + ctx.cardIndex * 5;
  const remaining = ctx.remainingTargets.length > 0 ? ctx.remainingTargets : ctx.activeTargets;
  const focusTarget = remaining[0] ?? ctx.kanji.meaning;
  const secondTarget = remaining.length >= 2 ? remaining[1] : null;

  // ===========================================================================
  // HIRAGANA BOARD COACHING STEPS (1 -> 4) — SMART PEDAGOGY, ZERO DISTRACTOR NOISE!
  //   Step 1: Broad Meaning & Missing-Version Hook (what you know vs. what's missing!)
  //   Step 2: Masked Everyday Compound Bridge (「休日」 -> 「[ ? ] + じつ」!)
  //   Step 3: Phonetic Sound Shape (row, first-mora & verb/vowel ending — or 2nd missing reading!)
  //   Step 4: Final Sound + Compound Synthesis Push
  // ===========================================================================
  if (ctx.promptType === 'hiragana') {
    const metaMap = ctx.hiraganaChoiceMeta ?? {};
    const focusMeta = metaMap[focusTarget];
    const secondMeta = secondTarget ? metaMap[secondTarget] : undefined;

    if (step === 1) {
      const expr = selectAiriExpression('hint_scene', { cardIndex: ctx.cardIndex });
      const hookBody = buildBroadHiraganaHook({
        kanji: ctx.kanji,
        facet: ctx.facetProfile,
        lockedTargets: ctx.lockedTargets,
        remainingTargets: remaining,
        metaMap,
        hasLeak: ctx.spoilerFilter.hasLeak,
      });
      const speech = finalizePacket(
        {
          mood: expr.mood,
          archetype: 'mashiro',
          jpLead: pickFresh(JP_REGISTERS.mashiro.sceneHint, seed, recent),
          enBody: hookBody,
          reactionOutcome: 'hint',
          tag: '1 · Meaning Hook',
          contextClass: ctx.isMultiMeaning ? 'select_all_remaining' : 'unseen_first_contact',
          suggestHint: true,
          earnedSmile: false,
        },
        {
          ctx,
          fallbackEnBody: `「${ctx.kanji.char}」 means "${ctx.kanji.allMeanings.slice(0, 3).join(', ')}". Match that meaning to its spoken Japanese reading on the board.`,
        }
      );
      return { step: 1, shortLabel: 'Meaning', speech, hintText: speech.enBody };
    }

    if (step === 2) {
      const expr = selectAiriExpression('hint_word', { cardIndex: ctx.cardIndex });
      const bridgeText = focusMeta
        ? buildMaskedCompoundClue(ctx.kanji, focusMeta, ctx.spoilerFilter.hasLeak)
        : describeHiraganaSingleTargetClue(ctx, focusTarget, true);
      const speech = finalizePacket(
        {
          mood: expr.mood,
          archetype: 'origami',
          jpLead: pickFresh(JP_REGISTERS.origami.wordStep, seed, recent),
          enBody: bridgeText,
          reactionOutcome: 'hint',
          tag: '2 · Word Bridge',
          contextClass: 'steady_climb',
          suggestHint: true,
          earnedSmile: false,
        },
        {
          ctx,
          fallbackEnBody: `Think of an everyday Japanese compound using 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}") and listen for its ${focusTarget.length}-hiragana sound.`,
        }
      );
      return { step: 2, shortLabel: 'Bridge', speech, hintText: speech.enBody };
    }

    if (step === 3) {
      const expr = selectAiriExpression('hint_contrast', { cardIndex: ctx.cardIndex });
      let enBody = '';
      if (secondTarget && secondMeta) {
        const secondBridge = buildMaskedCompoundClue(ctx.kanji, secondMeta, ctx.spoilerFilter.hasLeak);
        const secondShape = buildPhoneticShapeClue(ctx.kanji, secondMeta, ctx.spoilerFilter.hasLeak);
        enBody = `For the other missing Japanese version: ${secondBridge} Sound shape: ${secondShape}`;
      } else if (focusMeta) {
        enBody = `Sound shape for 「${ctx.kanji.char}」: ${buildPhoneticShapeClue(ctx.kanji, focusMeta, ctx.spoilerFilter.hasLeak)}`;
      } else {
        enBody = `Focus on the ${focusTarget.length}-hiragana reading of 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}") and tune out unrelated kana.`;
      }
      const speech = finalizePacket(
        {
          mood: expr.mood,
          archetype: secondTarget ? 'mashiro' : 'origami',
          jpLead: pickFresh(JP_REGISTERS.mashiro.contrastHint, seed, recent),
          enBody,
          reactionOutcome: 'hint',
          tag: secondTarget ? '3 · Other Version' : '3 · Sound Shape',
          contextClass: 'select_all_remaining',
          suggestHint: true,
          earnedSmile: false,
        },
        {
          ctx,
          fallbackEnBody: `Narrow by sound length (${focusTarget.length} hiragana) and match 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}") to its true Japanese reading.`,
        }
      );
      return { step: 3, shortLabel: secondTarget ? '2nd Read' : 'Sound', speech, hintText: speech.enBody };
    }

    const expr = selectAiriExpression('hint_last_stand', { cardIndex: ctx.cardIndex });
    const bridgeClue = focusMeta
      ? buildMaskedCompoundClue(ctx.kanji, focusMeta, ctx.spoilerFilter.hasLeak)
      : describeHiraganaSingleTargetClue(ctx, focusTarget, true);
    const shapeClue = focusMeta
      ? buildPhoneticShapeClue(ctx.kanji, focusMeta, ctx.spoilerFilter.hasLeak)
      : '';
    const speech = finalizePacket(
      {
        mood: expr.mood,
        archetype: 'rei',
        jpLead: pickFresh(JP_REGISTERS.rei.lastAttempt, seed, recent),
        enBody: [bridgeClue, shapeClue, 'Verify the surviving hiragana tiles calmly.'].filter(Boolean).join(' '),
        reactionOutcome: 'hint',
        tag: '4 · Final かな Verify',
        contextClass: 'recurring_leech',
        suggestHint: false,
        isLastAttemptStandout: true,
        earnedSmile: false,
      },
      {
        ctx,
        fallbackEnBody: `Core meanings of 「${ctx.kanji.char}」: ${ctx.kanji.allMeanings.slice(0, 3).join(', ')}. Match that exact concept to its true Japanese reading on the board.`,
      }
    );
    return { step: 4, shortLabel: 'Verify', speech, hintText: speech.enBody };
  }

  // STEP 1: Concrete Imagery / Action / Object Clue Strictly Tied to Active Remaining Target(s)
  if (step === 1) {
    const expr = selectAiriExpression('hint_scene', { cardIndex: ctx.cardIndex });
    const desc = describeExactActiveMeaning(
      ctx.kanji,
      focusTarget,
      ctx.spoilerFilter.hasLeak,
      seed
    );

    const parts: string[] = [];
    if (remaining.length >= 2) {
      parts.push(
        ctx.targetRelation === 'close_nuances'
          ? `There are ${remaining.length} valid answers left on this board, and they are near-synonyms sharing the same core idea.`
          : ctx.targetRelation === 'related_meanings'
            ? `There are ${remaining.length} valid answers left on this board, connected around the same core sense of 「${ctx.kanji.char}」.`
            : `There are ${remaining.length} valid answers left on this board, branching into genuinely separate senses of 「${ctx.kanji.char}」.`
      );
      parts.push(`Start here: ${desc.text}`);
    } else if (ctx.lockedTargets.length > 0) {
      const usageNote = buildEnglishRemainingUsageNote({
        kanji: ctx.kanji,
        focusMeaning: focusTarget,
        lockedMeanings: ctx.lockedTargets,
        hasLeak: ctx.spoilerFilter.hasLeak,
      });
      parts.push(
        ctx.targetRelation === 'close_nuances'
          ? `With "${ctx.lockedTargets[0]}" locked, the remaining tile is a near-synonym in the same vein: ${desc.text} ${usageNote.summarySentence}`
          : ctx.targetRelation === 'related_meanings'
            ? `With "${ctx.lockedTargets[0]}" locked, the remaining tile stays tied to that core idea: ${desc.text} ${usageNote.summarySentence}`
            : `With "${ctx.lockedTargets[0]}" locked, the remaining tile shifts to a different side of 「${ctx.kanji.char}」: ${desc.text} ${usageNote.summarySentence}`
      );
    } else {
      parts.push(desc.text);
    }

    const hintText = parts.join(' ');
    const speech = finalizePacket(
      {
        mood: expr.mood,
        archetype: 'mashiro',
        jpLead: pickFresh(JP_REGISTERS.mashiro.sceneHint, seed, recent),
        enBody: hintText,
        reactionOutcome: 'hint',
        tag: `1 · ${desc.sourceTag}`,
        contextClass: ctx.isMultiMeaning ? 'select_all_remaining' : 'unseen_first_contact',
        suggestHint: true,
        earnedSmile: false,
      },
      {
        ctx,
        fallbackEnBody: `Picture the concrete role 「${ctx.kanji.char}」 plays in real Japanese life, then match it against the choices on this board.`,
      }
    );

    return {
      step: 1,
      shortLabel: 'Meaning',
      speech,
      hintText: speech.enBody,
    };
  }

  // STEP 2: Real Word, Reading & Shared-Cast Bridge (Kanji -> Meaning -> Real Words)
  if (step === 2) {
    const expr = selectAiriExpression('hint_word', {
      cardIndex: ctx.cardIndex,
      hasSharedCastHistory: Boolean(ctx.encounter.topSharedCast),
    });

    const wordStory = buildPersonalizedWordStory({
      kanji: ctx.kanji,
      seed,
      hasLeak: ctx.spoilerFilter.hasLeak,
      spokenKana: ctx.spokenKana,
      spokenRomaji: ctx.spokenRomaji,
      targetMeaning: focusTarget,
      sharedCast: ctx.encounter.topSharedCast,
    });

    const parts: string[] = [wordStory.text];
    if (ctx.encounter.topSharedCast && !wordStory.mentionedHeroine) {
      const shared = composeSharedCastRemark(
        ctx.encounter.topSharedCast,
        ctx.kanji,
        ctx.spoilerFilter,
        false
      );
      parts.push(shared.sentence);
    }

    const speech = finalizePacket(
      {
        mood: expr.mood,
        archetype: expr.archetype,
        jpLead: pickFresh(
          ctx.encounter.topSharedCast
            ? JP_REGISTERS.tsukiko.sharedCast
            : JP_REGISTERS.origami.wordStep,
          seed,
          recent
        ),
        enBody: parts.join(' '),
        tag: '2 · Word & Sound',
        contextClass: ctx.encounter.topSharedCast ? 'mode2_word_seen' : 'steady_climb',
        suggestHint: true,
        compoundChip: wordStory.compoundChip,
        earnedSmile: false,
      },
      {
        ctx,
        fallbackEnBody: ctx.spokenKana
          ? `Read 「${ctx.kanji.char}」 aloud as 「${ctx.spokenKana}」 (${ctx.spokenRomaji}) and check which choice fits the real vocabulary you have heard.`
          : `Connect 「${ctx.kanji.char}」 to a real Japanese compound you recognize rather than guessing blindly.`,
      }
    );

    return {
      step: 2,
      shortLabel: 'Word',
      speech,
      hintText: speech.enBody,
    };
  }

  // STEP 3: Unpack Second Remaining Meaning (Multi-Meaning) OR Contrast Against Live Board Decoys
  if (step === 3) {
    const expr = selectAiriExpression('hint_contrast', { cardIndex: ctx.cardIndex });

    if (secondTarget) {
      const desc2 = describeExactActiveMeaning(
        ctx.kanji,
        secondTarget,
        ctx.spoilerFilter.hasLeak,
        seed + 13
      );
      const relationHeader =
        ctx.targetRelation === 'close_nuances'
          ? `The other valid tile is a near-synonym carrying the same core idea:`
          : ctx.targetRelation === 'related_meanings'
            ? `The other valid tile stays tied to the same root sense:`
            : `For the other valid tile, shift perspective completely, because 「${ctx.kanji.char}」 branches into a separate sense:`;
      const enBody = `${relationHeader} ${desc2.text}`;

      const speech = finalizePacket(
        {
          mood: expr.mood,
          archetype: 'mashiro',
          jpLead: pickFresh(JP_REGISTERS.mashiro.contrastHint, seed, recent),
          enBody,
          tag: '3 · Second Meaning',
          contextClass: 'select_all_remaining',
          suggestHint: true,
          earnedSmile: false,
        },
        {
          ctx,
          fallbackEnBody: `There is still another valid tile for 「${ctx.kanji.char}」 here. Test the surviving options against how 「${ctx.kanji.char}」 works in real vocabulary.`,
        }
      );

      return {
        step: 3,
        shortLabel: '2nd Sense',
        speech,
        hintText: speech.enBody,
      };
    }

    // Single remaining target: calmly explain why 1-2 live distractors on the board DO NOT fit
    // (without auto-crossing them out, so the learner thinks actively!)
    const sampleDecoys = ctx.activeWrongPool
      .map((w) => ctx.distractorLookup[w])
      .filter((d): d is BoardDistractorAnalysis => Boolean(d))
      .sort((a, b) => Number(b.isVisualTwinTrap) - Number(a.isVisualTwinTrap))
      .slice(0, 2);

    const contrastSentences: string[] = [];
    if (sampleDecoys.length > 0) {
      for (const d of sampleDecoys) {
        if (!ctx.spoilerFilter.hasLeak(d.whyNotReason)) {
          contrastSentences.push(d.whyNotReason);
        }
      }
    }
    if (contrastSentences.length === 0) {
      contrastSentences.push(
        `Several options on this board belong to unrelated domains. Strip away anything that clashes with the scene from Step 1.`
      );
    }

    const mode2Scene = getMode2SceneForKanji(ctx.kanji.char);
    if (mode2Scene && !ctx.spoilerFilter.hasLeak(mode2Scene.clueEn)) {
      contrastSentences.push(
        `In Story Mode (${mode2Scene.heroine}'s scene for 「${mode2Scene.word}」): ${mode2Scene.clueEn}`
      );
    }

    const speech = finalizePacket(
      {
        mood: expr.mood,
        archetype: 'origami',
        jpLead: pickFresh(JP_REGISTERS.mashiro.contrastHint, seed, recent),
        enBody: contrastSentences.join(' '),
        tag: '3 · Board Contrast',
        contextClass: 'steady_climb',
        suggestHint: true,
        earnedSmile: false,
      },
      {
        ctx,
        fallbackEnBody: `Compare the remaining options calmly. Eliminate any choice that clearly belongs to a different domain than the image in Step 1.`,
      }
    );

    return {
      step: 3,
      shortLabel: 'Contrast',
      speech,
      hintText: speech.enBody,
    };
  }

  // STEP 4: Final Clarity Verification Push (Mesmerizingly focused, calm, non-spoiling synthesis!)
  const expr = selectAiriExpression('hint_last_stand', { cardIndex: ctx.cardIndex });
  const curatedDirect = getCuratedMeaningClue(ctx.kanji.char, focusTarget);
  const exactDesc =
    curatedDirect && !ctx.spoilerFilter.hasLeak(curatedDirect)
      ? curatedDirect
      : describeExactActiveMeaning(ctx.kanji, focusTarget, ctx.spoilerFilter.hasLeak, seed + 23)
          .text;

  const altLink = pickWordLinkForTarget(ctx.compoundLinks, focusTarget, ctx.spoilerFilter, true);
  const readingAnchor =
    ctx.spokenKana && ctx.spokenRomaji && !ctx.spoilerFilter.hasLeak(ctx.spokenRomaji)
      ? `Spoken reading: 「${ctx.spokenKana}」 (${ctx.spokenRomaji}).`
      : ctx.spokenKana
        ? `Spoken reading: 「${ctx.spokenKana}」.`
        : '';

  const wordAnchor =
    altLink && !ctx.spoilerFilter.hasLeak(altLink.meaning)
      ? `Think of 「${altLink.word}」 (${altLink.reading}, "${altLink.meaning}").`
      : altLink
        ? `Keep 「${altLink.word}」 (${altLink.reading}) in view.`
        : '';

  const remainingSummary =
    remaining.length > 1
      ? `Verify all ${remaining.length} remaining tiles one at a time, and trust the image over guesswork.`
      : `Match that exact picture against the surviving tiles. One option fits cleanly.`;

  const enBody = [exactDesc, wordAnchor, readingAnchor, remainingSummary]
    .filter(Boolean)
    .join(' ');

  const speech = finalizePacket(
    {
      mood: expr.mood,
      archetype: 'rei',
      jpLead: pickFresh(JP_REGISTERS.rei.lastAttempt, seed, recent),
      enBody,
      tag: '4 · Final Clarity',
      contextClass: 'recurring_leech',
      suggestHint: false,
      isLastAttemptStandout: true,
      compoundChip: altLink ? { word: altLink.word, reading: altLink.reading } : undefined,
      earnedSmile: false,
    },
    {
      ctx,
      fallbackEnBody: `${readingAnchor} Keep the real Japanese usage of 「${ctx.kanji.char}」 steady and verify the single tile that fits cleanly.`,
    }
  );

  return {
    step: 4,
    shortLabel: 'Verify',
    speech,
    hintText: speech.enBody,
  };
}

// =============================================================================
// 6. SELECTIVE WRONG-OPTION ELIMINATION (WITH CALM EXPLANATIONS OF *WHY*)
//    Only runs when explicitly requested via "Rule out noise" OR severe last-attempt struggle!
// =============================================================================

export function composeSelectiveElimination(
  ctx: AiriGroundTruthContext,
  maxRemove = 2,
  airiMemory?: AiriMemoryProfile
): AiriEliminationResult | null {
  if (ctx.activeWrongPool.length <= 1) return null;

  // Never eliminate every wrong choice: always leave at least 1 decoy so the learner still verifies!
  const allowedRemove = Math.min(maxRemove, ctx.activeWrongPool.length - 1);
  if (allowedRemove <= 0) return null;

  // Prefer removing distant/noisy wrong choices first (leaving thoughtful close comparisons, or removing a twin trap if on last attempt)
  const ranked = ctx.activeWrongPool
    .map((choice) => ctx.distractorLookup[choice])
    .filter((d): d is BoardDistractorAnalysis => Boolean(d))
    .sort((a, b) => {
      if (ctx.attemptsLeft === 1) {
        return Number(b.isVisualTwinTrap) - Number(a.isVisualTwinTrap);
      }
      return Number(a.sameCategory) - Number(b.sameCategory);
    });

  const picked = ranked.slice(0, allowedRemove);
  if (picked.length === 0) return null;

  const eliminatedChoices = picked.map((p) => p.choice);
  const explanations = picked.map((p) => ({ choice: p.choice, reason: p.whyNotReason }));
  const seed = ctx.kanji.id + eliminatedChoices.length * 19 + ctx.wrongChoicesClicked.length;
  const expr = selectAiriExpression('selective_eliminate', { cardIndex: ctx.cardIndex });

  const reasonsText = explanations
    .map((e) => e.reason)
    .filter((r) => !ctx.spoilerFilter.hasLeak(r))
    .join(' ');

  const remainingChoiceCount =
    ctx.choices.length -
    ctx.wrongChoicesClicked.length -
    ctx.eliminatedChoices.length -
    eliminatedChoices.length -
    ctx.lockedTargets.length;

  const enBody = [
    `I cleared ${eliminatedChoices.map((c) => `"${c}"`).join(' and ')} off the board.`,
    reasonsText,
    `That leaves ${Math.max(1, remainingChoiceCount)} live option${remainingChoiceCount === 1 ? '' : 's'} to verify calmly.`,
  ]
    .filter(Boolean)
    .join(' ');

  const speech = finalizePacket(
    {
      mood: expr.mood,
      archetype: 'origami',
      jpLead: pickFresh(JP_REGISTERS.origami.eliminate, seed, airiMemory?.recentPhrases),
      enBody,
      tag: `Cleared ${eliminatedChoices.length} Decoy${eliminatedChoices.length === 1 ? '' : 's'}`,
      contextClass: 'steady_climb',
      suggestHint: false,
      earnedSmile: false,
    },
    {
      ctx,
      fallbackEnBody: `I removed ${eliminatedChoices.map((c) => `"${c}"`).join(' and ')} because they belong to different kanji. Verify the remaining options cleanly.`,
    }
  );

  return { eliminatedChoices, explanations, speech };
}

// =============================================================================
// 7. HESITATION NUDGE (KANJI-GROUNDED QUIET OBSERVATION, ZERO STATIC BOILERPLATE!)
// =============================================================================

export function composeAiriHesitationNudge(
  ctx: AiriGroundTruthContext,
  airiMemory?: AiriMemoryProfile
): AiriSpeechPacket {
  const seed = ctx.kanji.id + ctx.cardIndex * 23;
  const expr = selectAiriExpression('hesitation', { cardIndex: ctx.cardIndex });
  const focusTarget = ctx.remainingTargets[0] ?? ctx.activeTargets[0] ?? ctx.kanji.meaning;
  const readingCue =
    ctx.spokenKana && !ctx.spoilerFilter.hasLeak(ctx.spokenKana)
      ? `Say 「${ctx.spokenKana}」 quietly to yourself and test whether the sound rings a bell.`
      : '';

  let enBody = '';
  if (ctx.questionVariant === 'active-recall') {
    enBody = `Take your time on 「${ctx.kanji.char}」. Type your best recall from memory, or select I don't know if it has not clicked yet.`;
  } else if (ctx.promptType === 'hiragana') {
    const focusClue = describeHiraganaSingleTargetClue(ctx, focusTarget, false);
    enBody = `Quiet on 「${ctx.kanji.char}」 ("${ctx.kanji.meaning}"). ${focusClue}`;
  } else if (ctx.liveBoardTrap) {
    enBody = `You paused on 「${ctx.kanji.char}」. That makes sense: a look-alike decoy from 「${ctx.liveBoardTrap.twinChar}」 is sitting on this board. Separate the two frames before tapping.`;
  } else if (ctx.encounter.topSharedCast) {
    const sh = ctx.encounter.topSharedCast;
    enBody = `Still weighing 「${ctx.kanji.char}」? You met this one with ${sh.heroineName} before. Pull that context back instead of staring at the isolated tiles.`;
  } else if (ctx.isMultiMeaning && ctx.remainingTargets.length > 1) {
    const relNote =
      ctx.targetRelation === 'close_nuances'
        ? `The ${ctx.remainingTargets.length} valid tiles here are near-synonyms sharing one core idea, so finding one will point straight at the other.`
        : ctx.targetRelation === 'related_meanings'
          ? `Both of the ${ctx.remainingTargets.length} valid tiles connect back to the same root sense of 「${ctx.kanji.char}」.`
          : `The ${ctx.remainingTargets.length} valid tiles branch into separate senses of 「${ctx.kanji.char}」. Lock whichever one you recognize first.`;
    enBody = `Quiet on 「${ctx.kanji.char}」 for a moment. ${relNote}`;
  } else {
    const gentleDeduction = describeExactActiveMeaning(
      ctx.kanji,
      focusTarget,
      ctx.spoilerFilter.hasLeak,
      seed + 7
    );
    enBody =
      readingCue && !ctx.shopLocked
        ? `Still thinking over 「${ctx.kanji.char}」? ${readingCue} If it stays blank, open a deduction step below.`
        : readingCue
          ? `Still thinking over 「${ctx.kanji.char}」? ${readingCue}`
          : `Still weighing 「${ctx.kanji.char}」? ${gentleDeduction.text}`;
  }

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: 'kanade',
      jpLead: pickFresh(JP_REGISTERS.kanade.hesitation, seed, airiMemory?.recentPhrases),
      enBody,
      reactionOutcome: 'neutral',
      tag: 'Quiet Check-In',
      contextClass:
        ctx.readiness.predictedOutcome === 'unseen_stretch'
          ? 'unseen_first_contact'
          : 'steady_climb',
      suggestHint: true,
      earnedSmile: false,
    },
    {
      ctx,
      fallbackEnBody: `Still weighing 「${ctx.kanji.char}」? Open a coaching clue below if nothing on the board stands out yet.`,
    }
  );
}

// =============================================================================
// 8. SPECIALIZED END-OF-CARD REACTIONS (ZERO BOILERPLATE, ZERO RAW TIER SPAM!)
// =============================================================================

export function composeCardResolvedSpeech(
  ctx: AiriGroundTruthContext,
  outcome: {
    lost: boolean;
    gaveUp: boolean;
    partialCredit: boolean;
    matchedMeanings?: string[];
    wrongAttempts: number;
    wrongClickedList?: string[];
    hintsUsed: number;
    speedBonus: number;
    elapsedMs?: number;
    nextCombo: number;
    wasSlumping: boolean;
    isHardDifficulty?: boolean;
    auraMilestone?: { headline: string; newTier: number; isRare: boolean } | null;
    forgeOpened?: boolean;
  },
  airiMemory?: AiriMemoryProfile
): AiriSpeechPacket {
  const recent = airiMemory?.recentPhrases;
  const seed = ctx.kanji.id * 7 + outcome.nextCombo * 13 + ctx.cardIndex * 11;
  const isHardKanji = ctx.kanji.jlpt === 'N1' || ctx.kanji.jlpt === 'N2' || ctx.kanji.stage >= 3;
  const isLeech = ctx.readiness.predictedOutcome === 'likely_struggle';

  // Resolve a reading-matched word example for Hiragana / Active Recall reading rounds
  // so AI.RI NEVER cites an unrelated on'yomi compound like 今回 (こんかい) for まわる!
  let bestWord: { word: string; reading: string; meaning: string } | null = null;
  if (
    ctx.questionVariant === 'active-recall' &&
    ctx.activeRecallTarget &&
    ctx.activeRecallTarget.kind !== 'meaning' &&
    ctx.activeRecallTarget.exampleWord &&
    ctx.activeRecallTarget.exampleReading
  ) {
    bestWord = {
      word: ctx.activeRecallTarget.exampleWord,
      reading: ctx.activeRecallTarget.exampleReading,
      meaning: ctx.activeRecallTarget.exampleEnglish ?? ctx.activeRecallTarget.meaningGloss,
    };
  } else if (ctx.promptType === 'hiragana') {
    const readingMatched = buildReadingMatchedExamples({
      kanji: ctx.kanji,
      lockedTargets: ctx.activeTargets,
      maxCount: 1,
    });
    const matchedFirst = readingMatched[0];
    if (matchedFirst && (matchedFirst.source === 'locked' || matchedFirst.source === 'missed')) {
      bestWord = {
        word: matchedFirst.word,
        reading: matchedFirst.reading,
        meaning: matchedFirst.english,
      };
    }
  } else {
    bestWord =
      ctx.compoundLinks[0] ??
      (ctx.kanji.examples[0]
        ? {
            word: ctx.kanji.examples[0].word,
            reading: ctx.kanji.examples[0].reading,
            meaning: ctx.kanji.examples[0].english,
          }
        : null);
  }
  const wordLine = bestWord
    ? `You see that exact reading live in 「${bestWord.word}」 (${bestWord.reading}, "${bestWord.meaning}").`
    : '';
  const readingNote =
    ctx.questionVariant === 'active-recall' && ctx.activeRecallTarget?.kind === 'reading'
      ? ` (${ctx.activeRecallTarget.expectedCanonical})`
      : ctx.spokenKana
        ? ` (${ctx.spokenKana})`
        : '';
  const activeBoardAnswerList =
    ctx.promptType === 'hiragana'
      ? ctx.activeTargets
          .map((t) => {
            const m = ctx.hiraganaChoiceMeta?.[t];
            if (m?.kind === 'word' && m.nativeWord) return `「${t}」 (${m.nativeWord}: ${m.meaningGloss})`;
            if (m?.kind === 'kun') return `「${t}」 (kun: ${m.meaningGloss})`;
            if (m?.kind === 'on') return `「${t}」 (on)`;
            return `「${t}」`;
          })
          .join(' and ')
      : ctx.activeTargets.map((m) => `"${m}"`).join(' and ');

  // Check whether this solve closed a single-version blindspot or still leaves another version open!
  let blindspotClosingNote = '';
  if (!outcome.lost && !outcome.partialCredit) {
    const f = ctx.facetProfile;
    if (ctx.promptType === 'hiragana') {
      const remainingMissingAfter = f.missingReadings.filter((r) => !ctx.activeTargets.includes(r));
      if (f.missingReadings.length > 0 && remainingMissingAfter.length === 0) {
        blindspotClosingNote = `All ${f.canonicalReadings.length} Japanese readings of 「${ctx.kanji.char}」 are now verified.`;
      } else if (remainingMissingAfter.length > 0) {
        blindspotClosingNote = `Still missing ${remainingMissingAfter.length} other Japanese version (${remainingMissingAfter.map((r) => `「${r}」`).join('・')}) for full coverage.`;
      } else if (f.knownMeanings.length === 0) {
        blindspotClosingNote = `You have the Japanese reading down; English meaning coverage is still unverified.`;
      }
    } else {
      const lockedSetLower = new Set(ctx.activeTargets.map((t) => t.toLowerCase().trim()));
      const remainingMissingMeanings = f.missingMeanings.filter(
        (m) => !lockedSetLower.has(m.toLowerCase().trim())
      );
      if (f.knownReadings.length === 0 && remainingMissingMeanings.length === 0) {
        blindspotClosingNote = `English side is clear; try 「${ctx.kanji.char}」 in Hiragana Track to lock its Japanese readings too.`;
      } else if (remainingMissingMeanings.length > 0 && f.knownMeanings.length > 0) {
        blindspotClosingNote = `${remainingMissingMeanings.length} other English nuance still remains to verify later.`;
      }
    }
  }

  // A. SKIP / GIVE UP OR OUT OF ATTEMPTS (Accurately pairs EVERY board answer to the kanji!)
  if (outcome.lost) {
    const event = outcome.gaveUp ? 'resolve_skipped' : 'resolve_lost';
    const expr = selectAiriExpression(event, {
      cardIndex: ctx.cardIndex,
      lossStreak: ctx.lossStreak + 1,
    });

    const boardAnswerDetails = ctx.activeTargets
      .map((target) => {
        const curated = getCuratedMeaningClue(ctx.kanji.char, target);
        if (curated) return `"${target}": ${curated}`;
        return `"${target}"`;
      })
      .join(' ');

    const header = outcome.gaveUp
      ? `On this board, 「${ctx.kanji.char}」${readingNote} mapped to ${activeBoardAnswerList}.`
      : `Attempts ran out on 「${ctx.kanji.char}」${readingNote}. The active answer${ctx.activeTargets.length === 1 ? ' was' : 's were'} ${activeBoardAnswerList}.`;

    const detailPart =
      ctx.activeTargets.some((t) => Boolean(getCuratedMeaningClue(ctx.kanji.char, t)))
        ? boardAnswerDetails
        : `Core meanings: ${ctx.kanji.allMeanings.slice(0, 4).join(', ')}.`;

    const closing =
      ctx.lossStreak >= 1
        ? 'Pause for two seconds before the next card. I queued 「' + ctx.kanji.char + '」 to return once the sting cools.'
        : 'I marked 「' + ctx.kanji.char + '」 in your spaced queue so we can settle it cleanly next pass.';

    return finalizePacket(
      {
        mood: expr.mood,
        archetype: expr.archetype,
        jpLead: pickFresh(
          outcome.gaveUp ? JP_REGISTERS.rei.skipReveal : JP_REGISTERS.kanade.lossCare,
          seed,
          recent
        ),
        enBody: [header, detailPart, wordLine, closing].filter(Boolean).join(' '),
        reactionOutcome: 'wrong',
        tag: outcome.gaveUp ? 'Answer Verified' : 'Lapse Logged',
        contextClass: 'recurring_leech',
        compoundChip: bestWord ? { word: bestWord.word, reading: bestWord.reading } : undefined,
        earnedSmile: expr.earnedSmile,
      },
      { allowSpoilers: true }
    );
  }

  // B. HONEST PARTIAL CREDIT ON MULTI-MEANING ROUND
  if (outcome.partialCredit) {
    const expr = selectAiriExpression('resolve_partial', { cardIndex: ctx.cardIndex });
    const matched = outcome.matchedMeanings ?? ctx.lockedTargets;
    const missed = ctx.activeTargets.filter((t) => !matched.includes(t));
    const matchedStr = matched.map((m) => `"${m}"`).join(', ');
    const missedStr = missed.map((m) => `"${m}"`).join(' and ');

    const missedCue = missed
      .map((m) => {
        const curated = getCuratedMeaningClue(ctx.kanji.char, m);
        return curated ? `For "${m}": ${curated}` : '';
      })
      .filter(Boolean)
      .join(' ');

    const isHiraganaPartial = ctx.promptType === 'hiragana';
    const partialExamples = isHiraganaPartial
      ? buildReadingMatchedExamples({
          kanji: ctx.kanji,
          missedTargets: missed,
          lockedTargets: matched,
          maxCount: 2,
        })
      : [];
    const missedEx = partialExamples.find((ex) => ex.source === 'missed');
    const partialWordLine = isHiraganaPartial
      ? missedEx
        ? `For the missed reading "${missed[0]}", anchor it with ${missedEx.word} (${missedEx.reading}: ${missedEx.english}).`
        : ''
      : wordLine;
    const partialChip = isHiraganaPartial
      ? missedEx
        ? { word: missedEx.word, reading: missedEx.reading }
        : undefined
      : bestWord
        ? { word: bestWord.word, reading: bestWord.reading }
        : undefined;

    const enBody = [
      `You landed ${matchedStr} for 「${ctx.kanji.char}」${isHiraganaPartial ? '' : readingNote} (${matched.length}/${ctx.activeTargets.length} on this board).`,
      missed.length > 0 ? `The missed tile was ${missedStr}.` : '',
      missedCue,
      partialWordLine,
    ]
      .filter(Boolean)
      .join(' ');

    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'kanade',
        jpLead: pickFresh(JP_REGISTERS.kanade.partialCredit, seed, recent),
        enBody,
        reactionOutcome: 'partial',
        tag: `Partial (${matched.length}/${ctx.activeTargets.length})`,
        contextClass: 'select_all_remaining',
        compoundChip: partialChip,
        earnedSmile: false,
      },
      { allowSpoilers: true }
    );
  }

  // C. SPECIALIZED RIGHT-ANSWER / END-OF-CARD CLOSING REMARK (ZERO BOILERPLATE!)
  const expr = selectAiriExpression('resolve_clean', {
    cardIndex: ctx.cardIndex,
    liveCombo: outcome.nextCombo,
    wasSlumping: outcome.wasSlumping,
    isHardKanji,
    isHardDifficulty: outcome.isHardDifficulty,
    isLeech,
    repeatedFastSlips: ctx.behavior.impulsivenessIndex >= 0.4,
    usedHints: outcome.hintsUsed,
    wrongAttempts: outcome.wrongAttempts,
  });

  const sentences: string[] = [];
  const secs =
    typeof outcome.elapsedMs === 'number' && outcome.elapsedMs > 0
      ? (outcome.elapsedMs / 1000).toFixed(1)
      : null;
  const wrongList = outcome.wrongClickedList ?? ctx.wrongChoicesClicked;

  if (outcome.wasSlumping) {
    sentences.push(
      `Slump stopped on 「${ctx.kanji.char}」${readingNote} (${activeBoardAnswerList}). That took composure.`
    );
  } else if (outcome.nextCombo >= 8 && expr.mood === 'sparkle_surge') {
    sentences.push(
      `${outcome.nextCombo} straight without a slip, finishing 「${ctx.kanji.char}」 (${activeBoardAnswerList}) cleanly. That is genuine command.`
    );
  } else if (outcome.nextCombo >= 5 && outcome.wrongAttempts === 0) {
    sentences.push(
      `${outcome.nextCombo} clean in a row. 「${ctx.kanji.char}」${readingNote} landed squarely on ${activeBoardAnswerList}${secs ? ` in ${secs}s` : ''}.`
    );
  } else if (outcome.wrongAttempts > 0) {
    const firstWrong = wrongList[0];
    const wrongOwner = firstWrong ? ctx.distractorLookup[firstWrong]?.ownerKanji : null;
    if (firstWrong && wrongOwner) {
      sentences.push(
        `You stepped past the "${firstWrong}" decoy (「${wrongOwner.char}」) and locked 「${ctx.kanji.char}」${readingNote} as ${activeBoardAnswerList}.`
      );
    } else if (firstWrong) {
      sentences.push(
        `You shook off "${firstWrong}" and pinned 「${ctx.kanji.char}」${readingNote} cleanly to ${activeBoardAnswerList}.`
      );
    } else {
      sentences.push(
        `You steadied yourself on 「${ctx.kanji.char}」${readingNote} and landed on ${activeBoardAnswerList}.`
      );
    }
  } else if (outcome.hintsUsed > 0) {
    sentences.push(
      `「${ctx.kanji.char}」${readingNote} is ${activeBoardAnswerList}. You reasoned through ${outcome.hintsUsed} clue${outcome.hintsUsed === 1 ? '' : 's'} instead of guessing at random.`
    );
  } else if (ctx.isMultiMeaning) {
    const kindPhrase =
      ctx.targetRelation === 'close_nuances'
        ? `all ${ctx.activeTargets.length} close shades`
        : ctx.targetRelation === 'distinct_meanings'
          ? `all ${ctx.activeTargets.length} distinct senses`
          : `all ${ctx.activeTargets.length} valid senses`;
    sentences.push(
      `Clean sweep on 「${ctx.kanji.char}」${readingNote}: you picked out ${kindPhrase} (${activeBoardAnswerList}) one by one.`
    );
  } else if (ctx.encounter.topSharedCast) {
    sentences.push(
      `「${ctx.kanji.char}」${readingNote} confirmed as ${activeBoardAnswerList}. What you practiced with ${ctx.encounter.topSharedCast.heroineName} clearly stayed intact.`
    );
  } else if (outcome.speedBonus >= 12 && secs) {
    sentences.push(
      `${secs}s on 「${ctx.kanji.char}」${readingNote}: ${activeBoardAnswerList}. Fast, calm, zero hesitation.`
    );
  } else if (!ctx.encounter.hasAnyHistory && isHardKanji) {
    sentences.push(
      `First sight on ${ctx.kanji.jlpt} 「${ctx.kanji.char}」${readingNote} (${activeBoardAnswerList}) and you read it clean. I will note that.`
    );
  } else {
    const cleanVariants = [
      `Right on target: 「${ctx.kanji.char}」${readingNote} means ${activeBoardAnswerList}.`,
      `Clean read on 「${ctx.kanji.char}」${readingNote}: ${activeBoardAnswerList}${secs ? ` (${secs}s)` : ''}.`,
      `Verified: 「${ctx.kanji.char}」${readingNote} carries ${activeBoardAnswerList}.`,
    ];
    sentences.push(cleanVariants[Math.abs(seed) % cleanVariants.length]);
  }

  if (wordLine) {
    sentences.push(wordLine);
  }

  if (blindspotClosingNote) {
    sentences.push(blindspotClosingNote);
  }

  // Naturally weave an Aura tier milestone ONLY as a quiet in-character closing touch (zero mechanical tier spam!)
  if (outcome.auraMilestone) {
    if (outcome.auraMilestone.isRare || outcome.auraMilestone.newTier >= 4) {
      sentences.push(
        `Your recall also pushed 「${ctx.kanji.char}」 into a rare high-tier aura state. That kind of stability lasts.`
      );
    } else if (outcome.auraMilestone.newTier >= 2) {
      sentences.push(
        `「${ctx.kanji.char}」 settled deeper into its aura curve after that solve.`
      );
    }
  }

  // If Golden Active Recall Forge opened, invite calmly inside the SAME reaction instead of overwriting it!
  if (outcome.forgeOpened) {
    sentences.push(
      `The recall bar is open below if you want to type a reading or word for 「${ctx.kanji.char}」.`
    );
  }

  const jpPool =
    expr.mood === 'sparkle_surge'
      ? JP_REGISTERS.mashiro.milestone
      : expr.mood === 'reluctant_praise'
        ? JP_REGISTERS.tsukiko.reluctantPraise
        : outcome.wrongAttempts > 0
          ? JP_REGISTERS.rei.steadySolve
          : JP_REGISTERS.origami.cleanSolve;

  const tag =
    outcome.wasSlumping
      ? 'Slump Broken'
      : outcome.nextCombo >= 5
        ? `Clean Streak ${outcome.nextCombo}×`
        : outcome.wrongAttempts > 0
          ? 'Recovered'
          : ctx.isMultiMeaning
            ? 'All Meanings Verified'
            : 'Correct';

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: expr.archetype,
      jpLead: pickFresh(jpPool, seed, recent),
      enBody: sentences.join(' '),
      reactionOutcome: 'correct',
      tag,
      contextClass: 'steady_climb',
      compoundChip: bestWord ? { word: bestWord.word, reading: bestWord.reading } : undefined,
      earnedSmile: expr.earnedSmile,
    },
    { allowSpoilers: true }
  );
}

// =============================================================================
// 9. AURA EVOLUTION & FORGE REACTIONS (STRICT DEADPAN FOR T1-T3, RARE SMILE T4-T5!)
// =============================================================================

export function composeAuraEvolutionSpeech(params: {
  kanji: KanjiEntry;
  headline: string;
  newTier: number;
  isRare: boolean;
  contextClass?: AiriContextClass;
}): AiriSpeechPacket {
  const expr = selectAiriExpression('aura_evolution', {
    auraNewTier: params.newTier,
    auraIsRare: params.isRare,
  });

  const jpLead = expr.earnedSmile ? '……きれい。共鳴を確認。' : '「記憶定着を確認。」';
  const enBody = expr.earnedSmile
    ? `「${params.kanji.char}」 (${params.kanji.meaning}) crossed into a rare high-tier aura state (${params.headline}). That kind of stability only comes from real recall.`
    : `「${params.kanji.char}」 (${params.kanji.meaning}) settled deeper into your memory curve (${params.headline}).`;

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: expr.archetype,
      jpLead,
      enBody,
      reactionOutcome: 'correct',
      tag: expr.earnedSmile ? 'Rare Milestone' : 'Memory Deepened',
      contextClass: params.contextClass ?? 'steady_climb',
      earnedSmile: expr.earnedSmile,
    },
    { allowSpoilers: true }
  );
}

export function composeForgeReaction(kanji: KanjiEntry, acceptedWord?: string): AiriSpeechPacket {
  const expr = selectAiriExpression(acceptedWord ? 'forge_accept' : 'forge_open', {});
  if (acceptedWord) {
    return finalizePacket(
      {
        mood: expr.mood,
        archetype: 'mashiro',
        jpLead: '「記録完了。」',
        enBody: `「${acceptedWord}」 is logged under 「${kanji.char}」. Active recall binds the reading tighter than passive clicking ever will.`,
        tag: 'Recall Logged',
        contextClass: 'steady_climb',
        earnedSmile: false,
      },
      { allowSpoilers: true }
    );
  }

  return finalizePacket(
    {
      mood: expr.mood,
      archetype: 'origami',
      jpLead: '「鍛錬スロット開放。」',
      enBody: `Clean read on 「${kanji.char}」. Type a reading or compound you remember to turn recognition into active recall.`,
      tag: 'Active Recall Forge',
      contextClass: 'steady_climb',
      earnedSmile: false,
    },
    { allowSpoilers: true }
  );
}

// =============================================================================
// 10. SESSION END BEHAVIORAL DEBRIEF (ZERO BOILERPLATE, REAL TELEMETRY!)
// =============================================================================

export function composeSessionEndDebrief(params: {
  mode: GameMode;
  results: SessionResultItem[];
  grade: string;
  averageScore: number;
  perfectCount: number;
  lostCount: number;
  hintsUsed: number;
  fastSlips: number;
  outfitId: AiriOutfitId;
  prevSessionAvg?: number | null;
  airiMemory?: AiriMemoryProfile;
  nowMs?: number;
}): AiriDebriefSnapshot {
  const now = params.nowMs ?? Date.now();
  const hour = new Date(now).getHours();
  const isLateNight = hour >= 23 || hour < 5;
  const total = params.results.length;
  const behavior = normalizeBehaviorProfile(params.airiMemory?.behaviorProfile);

  const expr = selectAiriExpression('session_end', {
    sessionGrade: params.grade,
    sessionRounds: total,
    sessionLostCount: params.lostCount,
    sessionAvgScore: params.averageScore,
    isLateNight,
  });

  const struggled = params.results
    .filter((r) => r.lost || r.wrongAttempts >= 2)
    .slice(0, 3);
  const struggledChars = struggled.map(r => 'kanaWord' in r
    ? `「${r.kanaWord.surface}」 (${r.kanaWord.meaning})`
    : `「${r.kanji.char}」 (${r.kanji.meaning})`).join(', ');

  const multiRounds = params.results.filter((r) => r.questionVariant === 'select-all');
  const multiClean = multiRounds.filter((r) => !r.lost && r.wrongAttempts === 0).length;

  const delta =
    typeof params.prevSessionAvg === 'number'
      ? params.averageScore - params.prevSessionAvg
      : null;

  const lines: string[] = [];

  // 1. Honest outcome summary grounded in exact numbers
  lines.push(
    `Grade ${params.grade} across ${total} cards (${params.averageScore} avg pts, ${params.perfectCount}/${total} clean).`
  );

  // 2. Delta against prior run
  if (delta !== null && Math.abs(delta) >= 5) {
    lines.push(
      delta > 0
        ? `Up ${delta} points from your previous run.`
        : `Down ${Math.abs(delta)} points from your previous run, which usually reflects harder or fresher kanji.`
    );
  }

  // 3. Specific behavioral observation (fast slips, multi-meaning handling, or hint strategy)
  if (params.fastSlips >= 2) {
    lines.push(
      `I counted ${params.fastSlips} fast impulsive clicks. Slowing down by half a second would have erased most of those misses.`
    );
  } else if (multiRounds.length >= 2) {
    lines.push(
      `On multi-meaning cards you went ${multiClean}/${multiRounds.length} clean.`
    );
  } else if (params.hintsUsed >= Math.max(3, Math.ceil(total * 0.6))) {
    lines.push(
      `You asked for ${params.hintsUsed} coaching steps rather than guessing blind, which builds cleaner memory traces.`
    );
  } else if (behavior.dominantStyle === 'calm_precision' && params.lostCount === 0) {
    lines.push('Your pacing stayed calm from first card to last.');
  }

  // 4. Concrete next-session focus kanji
  if (struggled.length > 0) {
    lines.push(`Keep an eye on ${struggledChars} next time; I have them flagged in your review curve.`);
  } else if (isLateNight) {
    lines.push('It is past midnight. Step away and let sleep consolidate what you just locked in.');
  } else if (params.lostCount === 0 && total >= 4) {
    lines.push('Every card held under pressure. I have archived the full log.');
  }

  const jpLead =
    expr.mood === 'sparkle_surge'
      ? '「記録完了。」……見事。'
      : expr.mood === 'reluctant_praise'
        ? '……ちょっとだけ、見直しました。'
        : expr.mood === 'gentle_care'
          ? '……無理しないで。記録は私が守る。'
          : expr.mood === 'midnight_coffee'
            ? '……まだ起きてるの？ 記録は閉じたよ。'
            : '「セッション記録完了。」';

  const tag =
    params.grade === 'S+'
      ? 'S+ Precision'
      : params.grade === 'S'
        ? 'S Clean Run'
        : params.lostCount >= 3
          ? 'Recovery Queued'
          : isLateNight
            ? 'Midnight Archive'
            : `Grade ${params.grade} Archive`;

  const validated = enforceAiriVoice(
    { jpLead, enBody: lines.join(' '), tag },
    { allowSpoilers: true }
  );

  return {
    mood: expr.mood,
    archetype: expr.archetype,
    jpLead: validated.jpLead,
    enBody: validated.enBody,
    tag: validated.tag,
    outfitId: params.outfitId,
  };
}

export { buildAiriGroundTruthContext, type AiriGroundTruthContext, type BuildGroundTruthParams };
