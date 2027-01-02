/**
 * KUROGANE · Common-Anchor Total-Order Multi-Device Merge Engine & Transactional Save Mutator
 *
 * Guarantees (Architecture v2.2 §2.2 & §2.5):
 *  1. Cross-Profile Mismatch Guard: never merges differing `profileId` lineages without explicit opt-in.
 *  2. Zero Double-Counting: atomic `LedgerEventV2` sets merge strictly by `eventUid` union.
 *  3. Commutative, Associative, Idempotent Multi-Device Convergence:
 *     Diverged items (modified offline on multiple devices) replay the sorted union of all
 *     post-anchor `LedgerEventV2`s in strict lexicographic `(hlc, eventUid)` total order from
 *     their immutable `MigrationItemAnchorV1` baseline — guaranteeing all 6 permutations of a
 *     3-device offline merge produce bit-identical FSRS stabilities, Viterbi states, and rollups.
 *  4. Monotonic Set Union on achievements, Heritage Crests, AI.RI notes, discovered words,
 *     and Field Archive entries (respecting LWW `deletedAt` tombstones); LWW `(updatedAtHlc, key)`
 *     on all 26 preference keys.
 *  5. `commitSaveMutation()` bridges pure synchronous arena reducers into serialized ACID
 *     `LifelongVault.commitProfileCommand()` transactions with zero lost multi-tab updates.
 */

import type { KanjiProgress, PlayerSaveData, SavedAiriNote } from '../types/kanji';
import type { SavedRescueSentenceV1 } from '../types/rescueWorkshop';
import {
  LIFELONG_ARCHIVE_FORMAT,
  MIN_COMPATIBLE_READER_VERSION,
  type CommitReceipt,
  type DailyLedgerRollupV2,
  type KuroganeProfileArchiveV1,
  type LedgerEventV2,
  type MigrationItemAnchorV1,
  type MonthlyObservatorySnapshotV1,
  type PreferenceArchiveEntry,
} from '../types/lifelongProfile';
import type { FieldArchiveEntry } from './fieldArchiveEngine';
import { fsrsIntervalForRetention, stepFsrs45 } from './fsrs45';
import { compareHlc, computeStudyDayKey, getLocalTzOffsetMin, studyDayToMonthKey } from './hlcClock';
import {
  buildMonthlyObservatorySnapshot,
  captureMigrationAnchors,
  consumeAttachedLedgerDrafts,
  consumeOverflowAiriNotes,
  createEmptyLedgerState,
  ingestLedgerEvent,
  isDeprecatedLegacyArena,
  materializeLedgerEvent,
  partitionHotAndOverflowAiriNotes,
} from './learningLedger';
import {
  fnv1a32Hex,
  mergeSyncVectors,
  type LifelongVault,
} from './lifelongIdb';
import { boundedStability, recordClock } from './retrieval';
import { syncRitualMilestones } from './ritualEngine';
import { createEmptyKanjiProgress, normalizeAiriConversations, normalizeKanaProgressState } from './storage';
import { resolveCanonicalSkillUri } from './skillUriRegistry';
import type { CognitiveObservation } from './viterbiCognitiveEngine';
import {
  createEmptyAura3Evidence,
  mergeAura3Evidence,
  recordAura3FieldArchiveEvidence,
  recordAura3ForgeEvidence,
  recordAura3FudeEvidence,
  recordAura3KiwamiEvidence,
  recordAura3ListeningEvidence,
  recordAura3LivingEvidence,
  recordAura3Mode1Evidence,
  recordAura3RescueEvidence,
} from './aura3Evidence';

export class CrossProfileMismatchError extends Error {
  readonly code = 'CROSS_PROFILE_MISMATCH' as const;
  readonly localProfileId: string;
  readonly incomingProfileId: string;
  constructor(localProfileId: string, incomingProfileId: string) {
    super(
      `Refusing automatic merge across different profiles (${localProfileId} vs ${incomingProfileId}).`
    );
    this.localProfileId = localProfileId;
    this.incomingProfileId = incomingProfileId;
  }
}

function compareEventsTotalOrder(a: LedgerEventV2, b: LedgerEventV2): number {
  const c = compareHlc(a.hlc, b.hlc);
  if (c !== 0) return c;
  return a.eventUid < b.eventUid ? -1 : a.eventUid > b.eventUid ? 1 : 0;
}

function sortUniqueEvents(
  a: readonly LedgerEventV2[],
  b: readonly LedgerEventV2[]
): LedgerEventV2[] {
  const map = new Map<string, LedgerEventV2>();
  for (const ev of a) map.set(ev.eventUid, ev);
  for (const ev of b) {
    if (!map.has(ev.eventUid)) map.set(ev.eventUid, ev);
  }
  return Array.from(map.values()).sort(compareEventsTotalOrder);
}

/**
 * Deterministically replays sorted post-anchor `LedgerEventV2` records for a single kanji
 * starting from its immutable `MigrationItemAnchorV1` base so concurrent offline reviews
 * across devices converge identically regardless of merge order!
 *
 * CP-0.9 Guarantees:
 *  - Maintains independent per-facet active stabilities (`meaning`, `reading`, `context`) so
 *    answering one modality never contaminates an untested facet clock.
 *  - Excludes deprecated `mode2_story` events from mutating active `mode1FsrsStabilityDays`,
 *    active `retrievalV1`, or active Viterbi competence trajectories while preserving all
 *    historical Mode 2 save fields losslessly in their archival slots.
 */
function replayKanjiFromCommonAnchor(
  char: string,
  anchor: MigrationItemAnchorV1['kanji'][string] | undefined,
  localState: KanjiProgress | undefined,
  remoteState: KanjiProgress | undefined,
  charEvents: readonly LedgerEventV2[]
): KanjiProgress {
  const base = createEmptyKanjiProgress(char);
  // Start strictly from active pre-divergence anchor (never legacy Mode 2)
  let curMeaningS = anchor?.retrievalV1?.meaning?.stability ?? (anchor?.hasActiveEvidence !== false ? anchor?.s ?? 1.0 : 1.0);
  let curReadingS = anchor?.retrievalV1?.reading?.stability ?? 1.0;
  let curContextS = anchor?.retrievalV1?.context?.stability ?? 1.0;
  let curD = anchor?.d ?? 5.0;
  let lastSeenAt = anchor?.lastSeenAt ?? 0;
  let lastMeaningAt = anchor?.retrievalV1?.meaning?.tested ?? anchor?.lastSeenAt ?? 0;
  let lastReadingAt = anchor?.retrievalV1?.reading?.tested ?? 0;
  let lastContextAt = anchor?.retrievalV1?.context?.tested ?? 0;
  let reps = anchor?.reps ?? 0;
  let lapses = anchor?.lapses ?? 0;
  let retrievalV1: KanjiProgress['retrievalV1'] = anchor?.retrievalV1
    ? JSON.parse(JSON.stringify(anchor.retrievalV1))
    : undefined;
  let fudeBlindPasses = anchor?.fudeBlindGraduated ? 1 : 0;
  let mastered = Boolean(anchor?.mastered || localState?.mastered || remoteState?.mastered);

  const replayedViterbi: CognitiveObservation[] = [];
  let replayedAura3 = createEmptyAura3Evidence();

  for (const ev of charEvents) {
    // Historical Mode 2 events remain preserved in archives.ledgerEvents, but NEVER mutate active kanji proficiency!
    if (isDeprecatedLegacyArena(ev.arena)) continue;

    const isPass = ev.outcome === 'clean' || ev.outcome === 'recovered';
    const isAssisted = ev.tier === 'E0_EXPOSURE' || ev.tier === 'E1_SCAFFOLDED';
    const isReadingFacet = ev.facets.some((f) => f.facet === 'reading');
    const isListeningFacet = Boolean(ev.listeningDiagnostics);
    const isOrthographyFacet = ev.arena === 'mode4_fude' || ev.facets.every((f) => f.facet === 'orthography');
    const isContextFacet =
      ev.arena.startsWith('living_') ||
      ev.arena === 'field_archive' ||
      ev.arena === 'new_sekai' ||
      ev.facets.some((f) => f.facet === 'grammar' || f.facet === 'transfer' || f.facet === 'comprehension');

    const paceRatio = ev.parMs && ev.parMs > 0 ? Number((ev.elapsedMs / ev.parMs).toFixed(2)) : undefined;
    const isCleanOutcome = ev.outcome === 'clean';
    const isFailedOutcome = ev.outcome === 'failed';
    const isTyped = ev.modality === 'typed_kana' || ev.modality === 'typed_kanji_jp' || ev.modality === 'free_response';

    // P.S. #4: Replay active non-exposure events into Aura 3.0 evidence in total (hlc, eventUid) order.
    if (ev.tier !== 'E0_EXPOSURE') {
      if (ev.arena === 'mode1_forge') {
        replayedAura3 = recordAura3Mode1Evidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          promptType: isReadingFacet ? 'hiragana' : 'english',
          clean: isCleanOutcome,
          usedHint: isAssisted,
          lost: isFailedOutcome,
          wrongAttempts: ev.wrongAttempts,
          choiceCount: ev.choiceSpace?.k,
          isHardCrucible: Boolean(ev.errorDiagnostics?.trapTag?.includes('crucible')),
          isConfuserTrap: ev.errorDiagnostics?.confusionKind === 'visual_twin',
          paceRatio,
        });
      } else if (ev.arena === 'mode1_golden_recall') {
        replayedAura3 = recordAura3ForgeEvidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          clean: isCleanOutcome,
          targetKey: ev.primaryUri,
          paceRatio,
        });
      } else if (ev.arena === 'specialized_rescue') {
        const ctxId = ev.rescueDiagnostics?.sentenceId;
        const wordKey = ev.rescueDiagnostics?.featuredWord;
        const isNovelCtx = Boolean(ctxId && !replayedAura3.context.contextIds.includes(ctxId));
        const isNovelWord = Boolean(wordKey && !replayedAura3.context.wordKeys.includes(wordKey));
        const isTransfer = ev.rescueDiagnostics?.clueType === 'transfer_cloze';
        const isReadCh = ev.rescueDiagnostics?.clueType === 'reading_challenge';
        replayedAura3 = recordAura3RescueEvidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          clean: isCleanOutcome,
          usedHint: isAssisted,
          lost: isFailedOutcome,
          wrongAttempts: ev.wrongAttempts,
          contextId: ctxId,
          wordKey,
          senseKey: ev.rescueDiagnostics?.meaningKey,
          readingTestedKeys: isReadCh && ev.rescueDiagnostics?.vocabReading ? [ev.rescueDiagnostics.vocabReading] : undefined,
          isHardReading: isReadCh,
          isConfuserTrap: ev.errorDiagnostics?.confusionKind === 'visual_twin',
          isUnfamiliar: (isTransfer || isReadCh) && (isNovelCtx || isNovelWord),
          typedTargetKey: isTyped ? wordKey ?? char : undefined,
          paceRatio,
        });
      } else if (ev.arena.startsWith('living_') && ev.listeningDiagnostics) {
        replayedAura3 = recordAura3ListeningEvidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          level: ev.listeningDiagnostics.level,
          clean: isCleanOutcome,
          heardAudio: ev.listeningDiagnostics.heardAudio,
          transcriptRevealedBeforeAnswer: ev.listeningDiagnostics.transcriptRevealedBeforeAnswer,
          usedHint: isAssisted,
          contextId: ev.listeningDiagnostics.contextId,
          isUnfamiliar: ev.listeningDiagnostics.isUnfamiliar,
          paceRatio,
        });
      } else if (ev.arena.startsWith('living_')) {
        const ctxId = ev.primaryUri;
        const isNovelCtx = Boolean(ctxId && !replayedAura3.context.contextIds.includes(ctxId));
        replayedAura3 = recordAura3LivingEvidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          clean: isCleanOutcome,
          usedHint: isAssisted,
          contextId: ctxId,
          typedTargetKey: isTyped ? ev.primaryUri : undefined,
          isJpOnly: ev.tier === 'E3_PRODUCTION' || ev.tier === 'E5_FAR_TRANSFER' || ev.facets.some((f) => f.facet === 'comprehension'),
          isSentence: Boolean(ev.readingDiagnostics),
          isNuance: ev.readingDiagnostics?.comprehensionSubskill === 'implicit_stance' || ev.readingDiagnostics?.comprehensionSubskill === 'irony_nuance',
          isUnfamiliar: ev.tier === 'E5_FAR_TRANSFER' && isNovelCtx,
          paceRatio,
        });
      } else if (ev.arena === 'field_archive') {
        replayedAura3 = recordAura3FieldArchiveEvidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          clean: isCleanOutcome,
          contextId: ev.primaryUri,
          readingKey: isReadingFacet ? ev.primaryUri : undefined,
          isUnfamiliar: ev.tier === 'E5_FAR_TRANSFER',
        });
      } else if (ev.arena === 'mode4_fude') {
        replayedAura3 = recordAura3FudeEvidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          isBlindExam: ev.strokeDiagnostics?.strictness === 'blind',
          passed: isCleanOutcome,
          flawless:
            ev.strokeDiagnostics?.strictness === 'blind' &&
            isCleanOutcome &&
            ev.wrongAttempts === 0 &&
            (ev.strokeDiagnostics?.meanGeometricAccuracy ?? 0) >= 86,
          accuracyPct: ev.strokeDiagnostics?.meanGeometricAccuracy,
        });
      } else if (ev.arena === 'mode3_kiwami') {
        replayedAura3 = recordAura3KiwamiEvidence(replayedAura3, {
          timestamp: ev.ts,
          tzMin: ev.tzMin,
          score: isCleanOutcome ? 90 : isPass ? 78 : 40,
          passed: isPass,
          mastered: isCleanOutcome,
        });
      }
    }

    let facetStabilityAfter = curMeaningS;

    if (!isAssisted) {
      if (isPass) {
        reps += 1;
        curD = Number(Math.max(1, curD - 0.15).toFixed(2));
      } else if (ev.outcome === 'failed') {
        lapses += 1;
        curD = Number(Math.min(10, curD + 0.8).toFixed(2));
      }

      if (!isOrthographyFacet) {
        const facetKey: 'meaning' | 'reading' | 'context' | 'listening' = isListeningFacet
          ? 'listening'
          : isReadingFacet
            ? 'reading'
            : isContextFacet
              ? 'context'
              : 'meaning';
        const prevFacetS =
          facetKey === 'listening'
            ? retrievalV1?.listening?.stability ?? 1.0
            : facetKey === 'reading'
              ? curReadingS
              : facetKey === 'context'
                ? curContextS
                : curMeaningS;
        const prevFacetAt =
          facetKey === 'listening'
            ? retrievalV1?.listening?.tested ?? 0
            : facetKey === 'reading'
              ? lastReadingAt
              : facetKey === 'context'
                ? lastContextAt
                : lastMeaningAt;
        const elapsedDays = prevFacetAt > 0 ? Math.max(0, (ev.ts - prevFacetAt) / 86_400_000) : 0;

        let nextFacetS = prevFacetS;
        if (isPass) {
          const proposed = prevFacetS * 1.65 + 0.5;
          nextFacetS = Number(boundedStability(prevFacetS, proposed, elapsedDays, ev.outcome === 'clean').toFixed(2));
        } else if (ev.outcome === 'failed') {
          nextFacetS = Number(Math.max(0.25, prevFacetS * 0.45).toFixed(2));
        }

        if (facetKey === 'reading') {
          curReadingS = nextFacetS;
          lastReadingAt = Math.max(lastReadingAt, ev.ts);
        } else if (facetKey === 'context') {
          curContextS = nextFacetS;
          lastContextAt = Math.max(lastContextAt, ev.ts);
        } else if (facetKey === 'meaning') {
          curMeaningS = nextFacetS;
          lastMeaningAt = Math.max(lastMeaningAt, ev.ts);
        }
        facetStabilityAfter = nextFacetS;

        const tempProg: KanjiProgress = { ...base, retrievalV1 };
        retrievalV1 = recordClock(tempProg, facetKey, ev.ts, nextFacetS, ev.outcome === 'clean');
      }
    }

    if (ev.strokeDiagnostics?.strictness === 'blind' && ev.outcome === 'clean') {
      fudeBlindPasses += 1;
    }
    if (ev.arena === 'mode3_kiwami' && ev.outcome === 'clean') {
      mastered = true;
    }

    replayedViterbi.push({
      timestamp: ev.ts,
      mode:
        ev.arena === 'mode4_fude'
          ? 'writing'
          : ev.arena === 'mode3_kiwami'
            ? 'kiwami'
            : ev.arena === 'mode1_golden_recall'
              ? 'typebar'
              : ev.arena === 'specialized_rescue'
                ? 'rescue'
                : isListeningFacet
                  ? 'listening'
                  : ev.arena.startsWith('living_') || ev.arena === 'field_archive' || ev.arena === 'new_sekai'
                    ? 'living'
                    : 'mode1',
      responseModality: ev.modality,
      correct: isPass,
      wrongAttempts: ev.wrongAttempts,
      lost: ev.outcome === 'failed',
      usedHint: isAssisted,
      paceRatio: ev.parMs && ev.parMs > 0 ? Number((ev.elapsedMs / ev.parMs).toFixed(2)) : 1.0,
      choiceCount: ev.choiceSpace?.k ?? 8,
      ...(ev.choiceSpace?.m ? { targetSelectionCount: ev.choiceSpace.m } : {}),
      ...(ev.tier === 'E0_EXPOSURE' ? { isPassiveExposure: true } : {}),
      stabilityDaysSnapshot: facetStabilityAfter,
    });

    lastSeenAt = Math.max(lastSeenAt, ev.ts);
  }

  // Merge monotonic sets cleanly from both branches (commutative set union)
  const unionStrings = (a?: string[], b?: string[]) =>
    Array.from(new Set([...(a ?? []), ...(b ?? [])])).sort();
  const maxNum = (a?: number, b?: number) => Math.max(a ?? 0, b ?? 0);
  const extMerged =
    localState?.unknownExtensions || remoteState?.unknownExtensions
      ? { ...(localState?.unknownExtensions ?? {}), ...(remoteState?.unknownExtensions ?? {}) }
      : undefined;

  // Preserve historical Mode 2 archival metrics commutatively without blending with active stability
  const legacyMode2Attempts = maxNum(localState?.mode2Attempts, remoteState?.mode2Attempts);
  const legacyMode2S =
    legacyMode2Attempts > 0
      ? Math.max(
          localState?.mode2FsrsStabilityDays ?? 0,
          remoteState?.mode2FsrsStabilityDays ?? 0,
          anchor?.legacyMode2?.s ?? 0
        ) || base.mode2FsrsStabilityDays
      : base.mode2FsrsStabilityDays;
  const legacyMode2D =
    legacyMode2Attempts > 0
      ? Math.min(
          localState?.mode2FsrsDifficulty ?? 10,
          remoteState?.mode2FsrsDifficulty ?? 10
        )
      : base.mode2FsrsDifficulty;

  return {
    ...base,
    seenCount: Math.max(reps + lapses, maxNum(localState?.seenCount, remoteState?.seenCount)),
    correctCount: Math.max(reps, maxNum(localState?.correctCount, remoteState?.correctCount)),
    wrongCount: Math.max(lapses, maxNum(localState?.wrongCount, remoteState?.wrongCount)),
    bestScore: maxNum(localState?.bestScore, remoteState?.bestScore),
    streak: Math.max(localState?.streak ?? 0, remoteState?.streak ?? 0),
    lastSeenAt: Math.max(lastSeenAt, maxNum(localState?.lastSeenAt, remoteState?.lastSeenAt)),
    mastered,
    masteredAt:
      mastered
        ? Math.min(
            localState?.masteredAt ?? Number.MAX_SAFE_INTEGER,
            remoteState?.masteredAt ?? Number.MAX_SAFE_INTEGER
          ) === Number.MAX_SAFE_INTEGER
          ? lastSeenAt
          : Math.min(
              localState?.masteredAt ?? Number.MAX_SAFE_INTEGER,
              remoteState?.masteredAt ?? Number.MAX_SAFE_INTEGER
            )
        : null,
    kanjiXp: maxNum(localState?.kanjiXp, remoteState?.kanjiXp),
    masteredMeanings: unionStrings(localState?.masteredMeanings, remoteState?.masteredMeanings),
    typedReadings: unionStrings(localState?.typedReadings, remoteState?.typedReadings),
    typedWordIds: unionStrings(localState?.typedWordIds, remoteState?.typedWordIds),
    masteredReadings: unionStrings(localState?.masteredReadings, remoteState?.masteredReadings),
    masteredHiraganaWords: unionStrings(
      localState?.masteredHiraganaWords,
      remoteState?.masteredHiraganaWords
    ),
    solvedSentenceIds: unionStrings(localState?.solvedSentenceIds, remoteState?.solvedSentenceIds),
    writingBlindExamPasses: Math.max(
      fudeBlindPasses,
      maxNum(localState?.writingBlindExamPasses, remoteState?.writingBlindExamPasses)
    ),
    writingSeenCount: maxNum(localState?.writingSeenCount, remoteState?.writingSeenCount),
    livingRoutesCompleted: maxNum(localState?.livingRoutesCompleted, remoteState?.livingRoutesCompleted),
    livingImmersionReads: maxNum(localState?.livingImmersionReads, remoteState?.livingImmersionReads),
    livingVocabIndependent: maxNum(localState?.livingVocabIndependent, remoteState?.livingVocabIndependent),
    mode1FsrsStabilityDays: curMeaningS,
    mode1FsrsDifficulty: curD,
    // Preserved legacy archival fields (never written from active Mode 1 / Living curS)
    mode2Attempts: legacyMode2Attempts,
    mode2Correct: maxNum(localState?.mode2Correct, remoteState?.mode2Correct),
    mode2TotalScore: maxNum(localState?.mode2TotalScore, remoteState?.mode2TotalScore),
    mode2BestScore: maxNum(localState?.mode2BestScore, remoteState?.mode2BestScore),
    mode2StageXp: maxNum(localState?.mode2StageXp, remoteState?.mode2StageXp),
    mode25Attempts: maxNum(localState?.mode25Attempts, remoteState?.mode25Attempts),
    mode25CleanSolves: maxNum(localState?.mode25CleanSolves, remoteState?.mode25CleanSolves),
    mode2MasteredWords: unionStrings(localState?.mode2MasteredWords, remoteState?.mode2MasteredWords),
    mode2AcquaintedWords: unionStrings(localState?.mode2AcquaintedWords, remoteState?.mode2AcquaintedWords),
    mode2HeroinesPracticed: unionStrings(localState?.mode2HeroinesPracticed, remoteState?.mode2HeroinesPracticed),
    mode2FsrsStabilityDays: legacyMode2S,
    mode2FsrsDifficulty: legacyMode2D,
    retrievalV1,
    aura3: mergeAura3Evidence(
      replayedAura3,
      mergeAura3Evidence(localState?.aura3, remoteState?.aura3)
    ),
    viterbiHistory: replayedViterbi.slice(-32),
    ...(extMerged ? { unknownExtensions: extMerged } : {}),
  };
}

/**
 * Deterministically replays Field Archive FSRS events from Common Anchor in total `(hlc, eventUid)` order.
 */
function replayFieldArchiveEntry(
  entryA: FieldArchiveEntry | undefined,
  entryB: FieldArchiveEntry | undefined,
  anchor: MigrationItemAnchorV1['fieldArchive'][string] | undefined,
  entryEvents: readonly LedgerEventV2[],
  desiredRetention: number
): FieldArchiveEntry {
  // Deterministic LWW pick for metadata fields (note, enrichment, deletedAt tombstone)
  const pickMetadata = (a?: FieldArchiveEntry, b?: FieldArchiveEntry): FieldArchiveEntry => {
    if (!a) return b!;
    if (!b) return a;
    const tA = a.updatedAt ?? a.addedAt;
    const tB = b.updatedAt ?? b.addedAt;
    if (tA !== tB) return tA > tB ? a : b;
    return a.id <= b.id ? a : b;
  };
  const chosen = pickMetadata(entryA, entryB);
  const deletedAt =
    entryA?.deletedAt || entryB?.deletedAt
      ? Math.max(entryA?.deletedAt ?? 0, entryB?.deletedAt ?? 0)
      : undefined;

  if (entryEvents.length === 0) {
    // No post-anchor events on either branch -> deterministic pick by highest reps / latest timestamp
    const srs =
      entryA && entryB
        ? entryA.srs.lastReviewedAt !== entryB.srs.lastReviewedAt
          ? entryA.srs.lastReviewedAt > entryB.srs.lastReviewedAt
            ? entryA.srs
            : entryB.srs
          : entryA.srs.reps >= entryB.srs.reps
            ? entryA.srs
            : entryB.srs
        : chosen.srs;
    return { ...chosen, ...(deletedAt ? { deletedAt } : {}), srs };
  }

  let srs = anchor
    ? { ...anchor }
    : {
        state: 'new' as const,
        stabilityDays: 0.5,
        difficulty: 5.0,
        reps: 0,
        lapses: 0,
        dueAt: chosen.addedAt,
        lastReviewedAt: 0,
      };

  for (const ev of entryEvents) {
    if (ev.arena !== 'field_archive' || !ev.fsrsRating) continue;
    srs = stepFsrs45(srs, ev.fsrsRating, ev.ts, desiredRetention).next;
  }

  // Recompute dueAt cleanly from deterministic final stability
  if (srs.lastReviewedAt > 0 && srs.state !== 'learning') {
    const ivl = fsrsIntervalForRetention(srs.stabilityDays, desiredRetention, 1825);
    srs = { ...srs, dueAt: srs.lastReviewedAt + Math.round(ivl * 86_400_000) };
  }

  return {
    ...chosen,
    ...(deletedAt ? { deletedAt } : {}),
    srs,
  };
}

function mergePreferencesLww(
  a: Record<string, PreferenceArchiveEntry>,
  b: Record<string, PreferenceArchiveEntry>
): Record<string, PreferenceArchiveEntry> {
  const out: Record<string, PreferenceArchiveEntry> = {};
  const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).sort();
  for (const k of keys) {
    const pA = a[k];
    const pB = b[k];
    if (!pA) {
      out[k] = pB;
      continue;
    }
    if (!pB) {
      out[k] = pA;
      continue;
    }
    const hlcA = pA.updatedAtHlc ?? '';
    const hlcB = pB.updatedAtHlc ?? '';
    if (hlcA !== hlcB) {
      out[k] = compareHlc(hlcA, hlcB) >= 0 ? pA : pB;
    } else {
      // Deterministic lexicographic tie-breaker guarantees commutativity: merge(A,B) === merge(B,A)
      out[k] = pA.rawValue >= pB.rawValue ? pA : pB;
    }
  }
  return out;
}

function mergeBackfilledRollup(
  a?: DailyLedgerRollupV2,
  b?: DailyLedgerRollupV2
): DailyLedgerRollupV2 | undefined {
  const isBackfill = (r?: DailyLedgerRollupV2) => r && r.provenance === 'backfilled_estimate';
  if (!isBackfill(a) && !isBackfill(b)) return undefined;
  if (isBackfill(a) && !isBackfill(b)) return JSON.parse(JSON.stringify(a));
  if (!isBackfill(a) && isBackfill(b)) return JSON.parse(JSON.stringify(b));
  const rA = a!;
  const rB = b!;
  return {
    ...rA,
    activeSec: Math.max(rA.activeSec, rB.activeSec),
    sessionsCount: Math.max(rA.sessionsCount, rB.sessionsCount),
    promptsTotal: Math.max(rA.promptsTotal, rB.promptsTotal),
    arenasMask: rA.arenasMask | rB.arenasMask,
    byTier: [
      Math.max(rA.byTier[0], rB.byTier[0]),
      Math.max(rA.byTier[1], rB.byTier[1]),
      Math.max(rA.byTier[2], rB.byTier[2]),
      Math.max(rA.byTier[3], rB.byTier[3]),
      Math.max(rA.byTier[4], rB.byTier[4]),
      Math.max(rA.byTier[5], rB.byTier[5]),
    ],
    outcomes: [
      Math.max(rA.outcomes[0], rB.outcomes[0]),
      Math.max(rA.outcomes[1], rB.outcomes[1]),
      Math.max(rA.outcomes[2], rB.outcomes[2]),
      Math.max(rA.outcomes[3], rB.outcomes[3]),
    ],
  };
}

/**
 * Deterministic, Commutative, Associative & Idempotent Multi-Device Merge Reducer.
 * Merging `(A + B) + C` in ANY of the 6 permutations produces bit-identical output!
 */
export function mergeProfileArchives(
  localArchive: KuroganeProfileArchiveV1,
  remoteArchive: KuroganeProfileArchiveV1,
  options?: { allowCrossProfileMerge?: boolean }
): {
  mergedArchive: KuroganeProfileArchiveV1;
  addedEventsCount: number;
  divergedItemsReplayed: number;
} {
  const localId = localArchive.playerSave.profileMeta?.profileId ?? localArchive.manifest.profileId;
  const remoteId = remoteArchive.playerSave.profileMeta?.profileId ?? remoteArchive.manifest.profileId;

  if (localId && remoteId && localId !== remoteId && !options?.allowCrossProfileMerge) {
    throw new CrossProfileMismatchError(localId, remoteId);
  }

  const localSave = localArchive.playerSave;
  const remoteSave = remoteArchive.playerSave;

  // 1. Canonical Event Union sorted in strict (hlc, eventUid) total order
  const localUids = new Set(localArchive.archives.ledgerEvents.map((e) => e.eventUid));
  const mergedEvents = sortUniqueEvents(
    localArchive.archives.ledgerEvents,
    remoteArchive.archives.ledgerEvents
  );
  const addedEventsCount = mergedEvents.filter((e) => !localUids.has(e.eventUid)).length;

  // 2. Common Base Anchor: use pre-v6 migration anchor when present, or empty genesis anchor
  // for native v6 profiles (NEVER capture post-divergence localSave state as the common anchor!)
  const anchorA = localSave.ledger?.migrationAnchors;
  const anchorB = remoteSave.ledger?.migrationAnchors;
  const emptyGenesisAnchor: MigrationItemAnchorV1 = {
    schema: 1,
    capturedAt: Math.min(
      localSave.profileMeta?.createdAt ?? 0,
      remoteSave.profileMeta?.createdAt ?? 0
    ),
    anchorSyncVector: {},
    kanji: {},
    living: {},
    fieldArchive: {},
  };
  const commonAnchor: MigrationItemAnchorV1 =
    anchorA && anchorB
      ? anchorA.capturedAt <= anchorB.capturedAt
        ? anchorA
        : anchorB
      : anchorA ?? anchorB ?? emptyGenesisAnchor;

  // 3. Index merged events by canonical URI for fast O(N) replay
  const eventsByUri = new Map<string, LedgerEventV2[]>();
  for (const ev of mergedEvents) {
    for (const rawUri of ev.skillUris) {
      const uri = resolveCanonicalSkillUri(rawUri);
      const list = eventsByUri.get(uri);
      if (list) list.push(ev);
      else eventsByUri.set(uri, [ev]);
    }
  }

  // 4. Reconcile KanjiProgress via Common-Anchor Total-Order Replay whenever events exist
  let divergedItemsReplayed = 0;
  const allKanjiChars = Array.from(
    new Set([
      ...Object.keys(localSave.progress ?? {}),
      ...Object.keys(remoteSave.progress ?? {}),
      ...Object.keys(commonAnchor.kanji ?? {}),
    ])
  ).sort();
  const mergedProgress: Record<string, KanjiProgress> = {};
  for (const ch of allKanjiChars) {
    const pA = localSave.progress[ch];
    const pB = remoteSave.progress[ch];
    const charEvents = eventsByUri.get(`kanji:${ch}`) ?? [];
    if (charEvents.length > 0) {
      divergedItemsReplayed += 1;
      mergedProgress[ch] = replayKanjiFromCommonAnchor(
        ch,
        commonAnchor.kanji[ch],
        pA,
        pB,
        charEvents
      );
    } else if (pA && !pB) {
      mergedProgress[ch] = pA;
    } else if (!pA && pB) {
      mergedProgress[ch] = pB;
    } else if (pA && pB) {
      const winner =
        pA.lastSeenAt !== pB.lastSeenAt
          ? pA.lastSeenAt > pB.lastSeenAt
            ? pA
            : pB
          : pA.seenCount >= pB.seenCount
            ? pA
            : pB;
      const mergedAura3 =
        pA.aura3 || pB.aura3 ? mergeAura3Evidence(pA.aura3, pB.aura3) : undefined;
      const mergedListeningClock =
        pA.retrievalV1?.listening || pB.retrievalV1?.listening
          ? (pA.retrievalV1?.listening?.tested ?? 0) >= (pB.retrievalV1?.listening?.tested ?? 0)
            ? pA.retrievalV1?.listening
            : pB.retrievalV1?.listening
          : undefined;
      mergedProgress[ch] = {
        ...winner,
        ...(mergedAura3 ? { aura3: mergedAura3 } : {}),
        ...(mergedListeningClock
          ? {
              retrievalV1: {
                ...(winner.retrievalV1 ?? {}),
                listening: mergedListeningClock,
              },
            }
          : {}),
      };
    }
  }

  // 5. Reconcile Field Archive entries via Common-Anchor Replay + LWW Tombstones
  const desiredRetention =
    remoteSave.fieldArchive?.desiredRetention ?? localSave.fieldArchive?.desiredRetention ?? 0.9;
  const faMapA = new Map((localSave.fieldArchive?.entries ?? []).map((e) => [e.id, e]));
  const faMapB = new Map((remoteSave.fieldArchive?.entries ?? []).map((e) => [e.id, e]));
  const allFaIds = Array.from(new Set([...faMapA.keys(), ...faMapB.keys()])).sort();
  const mergedFaEntries: FieldArchiveEntry[] = allFaIds.map((id) => {
    const evs = eventsByUri.get(`fa:${id}`) ?? [];
    if (evs.length > 0) divergedItemsReplayed += 1;
    return replayFieldArchiveEntry(
      faMapA.get(id),
      faMapB.get(id),
      commonAnchor.fieldArchive[id],
      evs,
      desiredRetention
    );
  });

  // 6. Reconcile Living Record items deterministically
  const allLivingIds = Array.from(
    new Set([
      ...Object.keys(localSave.living?.items ?? {}),
      ...Object.keys(remoteSave.living?.items ?? {}),
    ])
  ).sort();
  const mergedLivingItems: NonNullable<PlayerSaveData['living']>['items'] = {};
  for (const id of allLivingIds) {
    const iA = localSave.living?.items[id];
    const iB = remoteSave.living?.items[id];
    if (!iA) mergedLivingItems[id] = iB!;
    else if (!iB) mergedLivingItems[id] = iA;
    else {
      mergedLivingItems[id] = {
        ...(iA.lastSeen >= iB.lastSeen ? iA : iB),
        attempts: Math.max(iA.attempts, iB.attempts),
        lastSeen: Math.max(iA.lastSeen, iB.lastSeen),
        lastIndependent: Math.max(iA.lastIndependent, iB.lastIndependent),
        complete: iA.complete || iB.complete,
        xp: Math.max(iA.xp, iB.xp),
        ...(Math.max(iA.independentReturns ?? 0, iB.independentReturns ?? 0) > 0
          ? { independentReturns: Math.max(iA.independentReturns ?? 0, iB.independentReturns ?? 0) }
          : {}),
      };
    }
  }

  // 7. Monotonic Set Unions (AI.RI Notes uncapped, Career History uncapped, Badges, Words, Extensions)
  const noteMap = new Map<string, SavedAiriNote>();
  for (const n of [
    ...(localSave.savedAiriNotes ?? []),
    ...(localArchive.archives.airiMemoriesOverflow ?? []),
    ...(remoteSave.savedAiriNotes ?? []),
    ...(remoteArchive.archives.airiMemoriesOverflow ?? []),
  ]) {
    if (!noteMap.has(n.id)) noteMap.set(n.id, n);
  }
  const allMergedNotes = Array.from(noteMap.values()).sort((a, b) =>
    b.savedAt !== a.savedAt ? b.savedAt - a.savedAt : a.id.localeCompare(b.id)
  );
  const { hot: hotNotes, overflow: overflowNotes } = partitionHotAndOverflowAiriNotes(allMergedNotes);

  const milestoneMap = new Map<string, NonNullable<PlayerSaveData['career']>['history'][number]>();
  for (const m of [...(localSave.career?.history ?? []), ...(remoteSave.career?.history ?? [])]) {
    const key = `${m.rank}:${m.at}:${m.char ?? ''}`;
    if (!milestoneMap.has(key)) milestoneMap.set(key, m);
  }
  const mergedCareerHistory = Array.from(milestoneMap.values()).sort((a, b) =>
    a.at !== b.at ? a.at - b.at : a.rank - b.rank
  );

  const mergedDiscoveredWords = Array.from(
    new Set([...(localSave.discoveredWordIds ?? []), ...(remoteSave.discoveredWordIds ?? [])])
  ).sort();
  const mergedBadges = Array.from(
    new Set([...(localSave.crucibleBadges ?? []), ...(remoteSave.crucibleBadges ?? [])])
  ).sort();

  // Preserve deprecated Legacy Mode 2 word memories commutatively (archival compatibility only)
  const mergedMode2WordMemory: NonNullable<PlayerSaveData['mode2WordMemory']> = {};
  const m2Keys = Array.from(
    new Set([
      ...Object.keys(localSave.mode2WordMemory ?? {}),
      ...Object.keys(remoteSave.mode2WordMemory ?? {}),
    ])
  ).sort();
  for (const key of m2Keys) {
    const wA = localSave.mode2WordMemory?.[key];
    const wB = remoteSave.mode2WordMemory?.[key];
    if (!wA) mergedMode2WordMemory[key] = wB!;
    else if (!wB) mergedMode2WordMemory[key] = wA;
    else {
      const newer = wA.lastPlayedAt !== wB.lastPlayedAt ? (wA.lastPlayedAt > wB.lastPlayedAt ? wA : wB) : wA.attempts >= wB.attempts ? wA : wB;
      mergedMode2WordMemory[key] = {
        ...newer,
        attempts: Math.max(wA.attempts, wB.attempts),
        correctCount: Math.max(wA.correctCount, wB.correctCount),
        cleanSolves: Math.max(wA.cleanSolves, wB.cleanSolves),
        wrongCount: Math.max(wA.wrongCount, wB.wrongCount),
        hintUsedCount: Math.max(wA.hintUsedCount, wB.hintUsedCount),
        lastPlayedAt: Math.max(wA.lastPlayedAt, wB.lastPlayedAt),
        earnedForMode25: wA.earnedForMode25 || wB.earnedForMode25,
        registersSolved: Array.from(new Set([...wA.registersSolved, ...wB.registersSolved])).sort() as Array<'casual' | 'polite'>,
      };
    }
  }

  // Stage 3: Commutative merge of RitualStateV1, WaymarkStateV1, and ObservatoryPrefsV1
  const rA = localSave.rituals;
  const rB = remoteSave.rituals;
  const mergedRituals: PlayerSaveData['rituals'] =
    rA || rB
      ? {
          schema: 1,
          workloadTier:
            compareHlc(localSave.profileMeta?.lastHlc ?? '', remoteSave.profileMeta?.lastHlc ?? '') >= 0
              ? (rA?.workloadTier ?? rB?.workloadTier ?? 'standard')
              : (rB?.workloadTier ?? rA?.workloadTier ?? 'standard'),
          restSeals: Math.min(3, Math.max(rA?.restSeals ?? 0, rB?.restSeals ?? 0)),
          restSealDays: Array.from(new Set([...(rA?.restSealDays ?? []), ...(rB?.restSealDays ?? [])])).sort(),
          restSealAwardedWeeks: Array.from(
            new Set([...(rA?.restSealAwardedWeeks ?? []), ...(rB?.restSealAwardedWeeks ?? [])])
          ).sort(),
          sealedDays: Array.from(new Set([...(rA?.sealedDays ?? []), ...(rB?.sealedDays ?? [])])).sort(),
          dailyHistory: (() => {
            const out: NonNullable<PlayerSaveData['rituals']>['dailyHistory'] = {};
            const days = Array.from(
              new Set([...Object.keys(rA?.dailyHistory ?? {}), ...Object.keys(rB?.dailyHistory ?? {})])
            ).sort();
            for (const d of days) {
              const hA = rA?.dailyHistory[d];
              const hB = rB?.dailyHistory[d];
              if (!hA) out[d] = hB!;
              else if (!hB) out[d] = hA;
              else {
                const completedIds = Array.from(new Set([...hA.completedIds, ...hB.completedIds])).sort() as typeof hA.completedIds;
                const dailyGoalCompleted = Boolean(hA.dailyGoalCompleted || hB.dailyGoalCompleted);
                const lockedTarget =
                  hA.dailyGoalCompleted && hA.dailyExpTarget
                    ? hA.dailyExpTarget
                    : hB.dailyGoalCompleted && hB.dailyExpTarget
                      ? hB.dailyExpTarget
                      : (hA.dailyExpTarget ?? hB.dailyExpTarget);
                const maxSubunits = Math.max(hA.dailyExpSubunits ?? 0, hB.dailyExpSubunits ?? 0);
                out[d] = {
                  day: d,
                  tier: hA.dailyGoalCompleted ? hA.tier : hB.dailyGoalCompleted ? hB.tier : hA.tier,
                  completedIds,
                  sealed: hA.sealed || hB.sealed || dailyGoalCompleted,
                  ...((hA.sealedAt || hB.sealedAt)
                    ? { sealedAt: Math.min(hA.sealedAt ?? Number.MAX_SAFE_INTEGER, hB.sealedAt ?? Number.MAX_SAFE_INTEGER) }
                    : {}),
                  ...(typeof lockedTarget === 'number' ? { dailyExpTarget: lockedTarget } : {}),
                  ...(maxSubunits > 0 ? { dailyExpSubunits: maxSubunits } : {}),
                  ...(dailyGoalCompleted
                    ? {
                        dailyGoalCompleted: true,
                        dailyGoalCompletedAt: Math.min(
                          hA.dailyGoalCompletedAt ?? Number.MAX_SAFE_INTEGER,
                          hB.dailyGoalCompletedAt ?? Number.MAX_SAFE_INTEGER
                        ),
                      }
                    : {}),
                  ...(hA.legacyCommissionSealed || hB.legacyCommissionSealed ? { legacyCommissionSealed: true } : {}),
                };
              }
            }
            return out;
          })(),
          weeklySynthesis: {
            ...(rA?.weeklySynthesis ?? {}),
            ...(rB?.weeklySynthesis ?? {}),
          },
          weeklyBonusAwardedWeeks: Array.from(
            new Set([...(rA?.weeklyBonusAwardedWeeks ?? []), ...(rB?.weeklyBonusAwardedWeeks ?? [])])
          ).sort(),
          weeklyBonusRecords: (() => {
            const out: NonNullable<NonNullable<PlayerSaveData['rituals']>['weeklyBonusRecords']> = {};
            const wks = Array.from(
              new Set([
                ...Object.keys(rA?.weeklyBonusRecords ?? {}),
                ...Object.keys(rB?.weeklyBonusRecords ?? {}),
              ])
            ).sort();
            for (const wk of wks) {
              const recA = rA?.weeklyBonusRecords?.[wk];
              const recB = rB?.weeklyBonusRecords?.[wk];
              if (!recA) out[wk] = recB!;
              else if (!recB) out[wk] = recA;
              else out[wk] = recA.awardedAt <= recB.awardedAt ? recA : recB;
            }
            return out;
          })(),
        }
      : undefined;

  const wA = localSave.waymarks;
  const wB = remoteSave.waymarks;
  const mergedWaymarks: PlayerSaveData['waymarks'] =
    wA || wB
      ? {
          schema: 1,
          claimed: (() => {
            const out: NonNullable<PlayerSaveData['waymarks']>['claimed'] = {};
            const ids = Array.from(new Set([...Object.keys(wA?.claimed ?? {}), ...Object.keys(wB?.claimed ?? {})])).sort();
            for (const id of ids) {
              const cA = wA?.claimed[id];
              const cB = wB?.claimed[id];
              if (!cA) out[id] = cB!;
              else if (!cB) out[id] = cA;
              else out[id] = cA.claimedAt <= cB.claimedAt ? cA : cB;
            }
            return out;
          })(),
          breakthroughMemories: (() => {
            const m = new Map<string, NonNullable<PlayerSaveData['waymarks']>['breakthroughMemories'][number]>();
            for (const item of [...(wA?.breakthroughMemories ?? []), ...(wB?.breakthroughMemories ?? [])]) {
              if (!m.has(item.id)) m.set(item.id, item);
            }
            return Array.from(m.values()).sort((a, b) =>
              b.createdAt !== a.createdAt ? b.createdAt - a.createdAt : a.id.localeCompare(b.id)
            );
          })(),
          ...(wA?.equippedHeritageCrestRank ?? wB?.equippedHeritageCrestRank
            ? {
                equippedHeritageCrestRank:
                  compareHlc(localSave.profileMeta?.lastHlc ?? '', remoteSave.profileMeta?.lastHlc ?? '') >= 0
                    ? (wA?.equippedHeritageCrestRank ?? wB?.equippedHeritageCrestRank)
                    : (wB?.equippedHeritageCrestRank ?? wA?.equippedHeritageCrestRank),
              }
            : {}),
        }
      : undefined;

  const mergedObservatory: PlayerSaveData['observatory'] =
    compareHlc(localSave.profileMeta?.lastHlc ?? '', remoteSave.profileMeta?.lastHlc ?? '') >= 0
      ? (localSave.observatory ?? remoteSave.observatory)
      : (remoteSave.observatory ?? localSave.observatory);

  const mergedUnknownExtensions =
    localSave.unknownExtensions || remoteSave.unknownExtensions
      ? {
          ...(localSave.unknownExtensions ?? {}),
          ...(remoteSave.unknownExtensions ?? {}),
        }
      : undefined;

  // 8. Rebuild DailyLedgerRollups from Merged Backfilled Base + Exact Sorted Event Union
  const mergedSyncVector = mergeSyncVectors(
    localSave.profileMeta?.syncVector,
    remoteSave.profileMeta?.syncVector
  );
  const lastHlc =
    compareHlc(localSave.profileMeta?.lastHlc ?? '', remoteSave.profileMeta?.lastHlc ?? '') >= 0
      ? localSave.profileMeta?.lastHlc ?? ''
      : remoteSave.profileMeta?.lastHlc ?? '';

  const baseLedger = createEmptyLedgerState();
  baseLedger.migrationAnchors = commonAnchor;
  const eventDaySet = new Set(mergedEvents.map((e) => e.studyDay));
  const backfillDays = Array.from(
    new Set([
      ...Object.keys(localSave.ledger?.rollups ?? {}),
      ...Object.keys(remoteSave.ledger?.rollups ?? {}),
    ])
  ).sort();
  for (const day of backfillDays) {
    const rA = localSave.ledger?.rollups[day];
    const rB = remoteSave.ledger?.rollups[day];
    const bf = mergeBackfilledRollup(rA, rB);
    if (bf) {
      baseLedger.rollups[day] = bf;
    } else if (!eventDaySet.has(day)) {
      const exactA = rA?.dailyExpVersion === 1 ? rA : undefined;
      const exactB = rB?.dailyExpVersion === 1 ? rB : undefined;
      if (exactA && !exactB) baseLedger.rollups[day] = JSON.parse(JSON.stringify(exactA));
      else if (exactB && !exactA) baseLedger.rollups[day] = JSON.parse(JSON.stringify(exactB));
      else if (exactA && exactB) {
        baseLedger.rollups[day] = JSON.parse(
          JSON.stringify((exactA.dailyExpSubunits ?? 0) >= (exactB.dailyExpSubunits ?? 0) ? exactA : exactB)
        );
      }
    }
  }

  // Merge monthly snapshots deterministically
  const snapMap = new Map<string, MonthlyObservatorySnapshotV1>();
  for (const s of [
    ...(localArchive.archives.monthlySnapshots ?? []),
    ...(remoteArchive.archives.monthlySnapshots ?? []),
  ]) {
    const prev = snapMap.get(s.month);
    if (!prev || s.capturedAt >= prev.capturedAt) snapMap.set(s.month, s);
  }
  const mergedSnapshots = Array.from(snapMap.values()).sort((a, b) => a.month.localeCompare(b.month));
  baseLedger.monthlySnapshots = mergedSnapshots;

  // Assemble merged base save BEFORE re-ingesting sorted events so rollups are 100% exact & order-independent
  const latestMeta =
    compareHlc(localSave.profileMeta?.lastHlc ?? '', remoteSave.profileMeta?.lastHlc ?? '') >= 0
      ? localSave.profileMeta!
      : remoteSave.profileMeta!;

  let assembledSave: PlayerSaveData = {
    ...(compareHlc(localSave.profileMeta?.lastHlc ?? '', remoteSave.profileMeta?.lastHlc ?? '') >= 0
      ? localSave
      : remoteSave),
    version: Math.max(localSave.version, remoteSave.version),
    minCompatibleReaderVersion: Math.max(
      localSave.minCompatibleReaderVersion ?? MIN_COMPATIBLE_READER_VERSION,
      remoteSave.minCompatibleReaderVersion ?? MIN_COMPATIBLE_READER_VERSION
    ),
    profileMeta: {
      schema: 1,
      profileId: localId,
      createdAt: Math.min(
        localSave.profileMeta?.createdAt ?? Number.MAX_SAFE_INTEGER,
        remoteSave.profileMeta?.createdAt ?? Number.MAX_SAFE_INTEGER
      ),
      saveRevision: Math.max(
        localSave.profileMeta?.saveRevision ?? 1,
        remoteSave.profileMeta?.saveRevision ?? 1
      ),
      lastHlc,
      // Start syncVector empty during exact event re-fold, then union with mergedSyncVector
      syncVector: {},
      rolloverHour: latestMeta.rolloverHour,
      ...(Math.max(
        localSave.profileMeta?.lastExternalBackupAt ?? 0,
        remoteSave.profileMeta?.lastExternalBackupAt ?? 0
      ) > 0
        ? {
            lastExternalBackupAt: Math.max(
              localSave.profileMeta?.lastExternalBackupAt ?? 0,
              remoteSave.profileMeta?.lastExternalBackupAt ?? 0
            ),
          }
        : {}),
      ...(localSave.profileMeta?.heritageSnapshot ?? remoteSave.profileMeta?.heritageSnapshot
        ? {
            heritageSnapshot: {
              highestLegacyRank: Math.max(
                localSave.profileMeta?.heritageSnapshot?.highestLegacyRank ?? 1,
                remoteSave.profileMeta?.heritageSnapshot?.highestLegacyRank ?? 1
              ),
              highestCareerRank: Math.max(
                localSave.profileMeta?.heritageSnapshot?.highestCareerRank ?? 1,
                remoteSave.profileMeta?.heritageSnapshot?.highestCareerRank ?? 1
              ),
              capturedAt: Math.min(
                localSave.profileMeta?.heritageSnapshot?.capturedAt ?? Date.now(),
                remoteSave.profileMeta?.heritageSnapshot?.capturedAt ?? Date.now()
              ),
            },
          }
        : {}),
    },
    ledger: baseLedger,
    progress: mergedProgress,
    discoveredWordIds: mergedDiscoveredWords,
    mode2WordMemory: mergedMode2WordMemory,
    crucibleBadges: mergedBadges,
    savedAiriNotes: hotNotes,
    ...(localSave.kanaProgress || remoteSave.kanaProgress
      ? {
          kanaProgress: (() => {
            const kA = normalizeKanaProgressState(localSave.kanaProgress);
            const kB = normalizeKanaProgressState(remoteSave.kanaProgress);
            const mergeScriptBucket = (
              bA: typeof kA.hiragana,
              bB: typeof kB.hiragana,
              script: 'hiragana' | 'katakana'
            ) => {
              const out: typeof kA.hiragana = {};
              const syms = Array.from(new Set([...Object.keys(bA), ...Object.keys(bB)])).sort();
              for (const sym of syms) {
                const a = bA[sym];
                const b = bB[sym];
                if (!a) out[sym] = { ...b! };
                else if (!b) out[sym] = { ...a };
                else {
                  const confused: Record<string, number> = {};
                  const cKeys = Array.from(
                    new Set([...Object.keys(a.confusedWith ?? {}), ...Object.keys(b.confusedWith ?? {})])
                  ).sort();
                  for (const ck of cKeys) {
                    const v = Math.max(a.confusedWith?.[ck] ?? 0, b.confusedWith?.[ck] ?? 0);
                    if (v > 0) confused[ck] = v;
                  }
                  out[sym] = {
                    symbol: sym,
                    script,
                    seenCount: Math.max(a.seenCount, b.seenCount),
                    correctCount: Math.max(a.correctCount, b.correctCount),
                    wrongCount: Math.max(a.wrongCount, b.wrongCount),
                    cleanCount: Math.max(a.cleanCount, b.cleanCount),
                    typedCleanCount: Math.max(a.typedCleanCount, b.typedCleanCount),
                    streak:
                      a.lastSeenAt > b.lastSeenAt
                        ? a.streak
                        : b.lastSeenAt > a.lastSeenAt
                          ? b.streak
                          : Math.max(a.streak, b.streak),
                    lastSeenAt: Math.max(a.lastSeenAt, b.lastSeenAt),
                    ...(Object.keys(confused).length > 0 ? { confusedWith: confused } : {}),
                  };
                }
              }
              return out;
            };
            return {
              schema: 1 as const,
              hiragana: mergeScriptBucket(kA.hiragana, kB.hiragana, 'hiragana'),
              katakana: mergeScriptBucket(kA.katakana, kB.katakana, 'katakana'),
              sentencesCompleted: Math.max(kA.sentencesCompleted, kB.sentencesCompleted),
              sessionsCompleted: Math.max(kA.sessionsCompleted, kB.sessionsCompleted),
              lastPracticedAt: Math.max(kA.lastPracticedAt, kB.lastPracticedAt),
            };
          })(),
        }
      : {}),
    ...(localSave.airiConversations || remoteSave.airiConversations
      ? {
          airiConversations: (() => {
            const byId = new Map<string, NonNullable<PlayerSaveData['airiConversations']>[number]>();
            for (const rec of [
              ...normalizeAiriConversations(localSave.airiConversations),
              ...normalizeAiriConversations(remoteSave.airiConversations),
            ]) {
              const prev = byId.get(rec.id);
              if (!prev || rec.createdAt > prev.createdAt || (rec.createdAt === prev.createdAt && rec.totalTurnCount > prev.totalTurnCount)) {
                byId.set(rec.id, rec);
              }
            }
            return Array.from(byId.values())
              .sort((a, b) => (b.createdAt !== a.createdAt ? b.createdAt - a.createdAt : a.id.localeCompare(b.id)))
              .slice(0, 25);
          })(),
        }
      : {}),
    totalXp: Math.max(localSave.totalXp, remoteSave.totalXp),
    totalSessionsCompleted: Math.max(localSave.totalSessionsCompleted, remoteSave.totalSessionsCompleted),
    ...(localSave.career || remoteSave.career
      ? {
          career: {
            ...(localSave.career && remoteSave.career
              ? localSave.career.rank >= remoteSave.career.rank
                ? localSave.career
                : remoteSave.career
              : (localSave.career ?? remoteSave.career)!),
            rank: Math.max(localSave.career?.rank ?? 1, remoteSave.career?.rank ?? 1),
            legacy: Math.max(localSave.career?.legacy ?? 1, remoteSave.career?.legacy ?? 1),
            history: mergedCareerHistory,
          },
        }
      : {}),
    ...(localSave.living || remoteSave.living
      ? {
          living: (() => {
            const lA = localSave.living as (NonNullable<PlayerSaveData['living']> & {
              immersionQuestions?: Record<string, { attempts: number; cleanPasses: number; lastSeen: number; lastCleanAt?: number; jpOnly?: boolean; audioFirst?: boolean }>;
              immersionTransfers?: Record<string, { attempts: number; cleanPasses: number; lastSeen: number }>;
              grammar?: { conjugation?: { formAttempts?: number; formCleanPasses?: number; sentenceSolvedIds?: string[]; surgerySolvedIds?: string[]; practicedClasses?: string[]; practicedForms?: string[]; completedModules?: string[]; lastPracticedAt?: number } } & Record<string, unknown>;
            }) | undefined;
            const lB = remoteSave.living as typeof lA;
            const pickA = (lA?.serial ?? 0) >= (lB?.serial ?? 0);
            const baseLiving = (pickA ? lA ?? lB : lB ?? lA)!;

            const outcomeRank = (o?: string): number =>
              o === 'clean' ? 5 : o === 'recovered' ? 4 : o === 'practice' ? 3 : o === 'assisted' ? 2 : o === 'failed' ? 1 : 0;
            const mergeLastOutcome = <T extends string | undefined>(
              aSeen: number,
              aOut: T,
              bSeen: number,
              bOut: T
            ): T | undefined => {
              if (aSeen > bSeen) return aOut ?? bOut;
              if (bSeen > aSeen) return bOut ?? aOut;
              return outcomeRank(aOut) >= outcomeRank(bOut) ? aOut : bOut;
            };

            // Commutative merge of immersionQuestions
            const iqA = lA?.immersionQuestions;
            const iqB = lB?.immersionQuestions;
            let mergedIq: typeof iqA;
            if (iqA || iqB) {
              mergedIq = {};
              const keys = Array.from(new Set([...Object.keys(iqA ?? {}), ...Object.keys(iqB ?? {})])).sort();
              for (const k of keys) {
                const a = iqA?.[k];
                const b = iqB?.[k];
                if (!a) mergedIq[k] = { ...b! };
                else if (!b) mergedIq[k] = { ...a };
                else {
                  const latestClean = Math.max(a.lastCleanAt ?? 0, b.lastCleanAt ?? 0);
                  const latestFailed = Math.max(a.lastFailedAt ?? 0, b.lastFailedAt ?? 0);
                  const indepReviews = Math.max(
                    a.independentReviews ?? a.cleanPasses ?? 0,
                    b.independentReviews ?? b.cleanPasses ?? 0
                  );
                  const lastOutcome = mergeLastOutcome(a.lastSeen, a.lastOutcome, b.lastSeen, b.lastOutcome);
                  mergedIq[k] = {
                    attempts: Math.max(a.attempts, b.attempts),
                    cleanPasses: Math.min(1, Math.max(a.cleanPasses, b.cleanPasses)),
                    ...(indepReviews > 0 ? { independentReviews: indepReviews } : {}),
                    ...(Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) > 0
                      ? { recoveredPasses: Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) }
                      : {}),
                    ...(Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) > 0
                      ? { practiceRepeats: Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) }
                      : {}),
                    ...(a.hasFailed || b.hasFailed ? { hasFailed: true } : {}),
                    ...(latestFailed > 0 ? { lastFailedAt: latestFailed } : {}),
                    lastSeen: Math.max(a.lastSeen, b.lastSeen),
                    ...(latestClean > 0 ? { lastCleanAt: latestClean } : {}),
                    ...(lastOutcome ? { lastOutcome } : {}),
                    ...(a.jpOnly || b.jpOnly ? { jpOnly: true } : {}),
                    ...(a.audioFirst || b.audioFirst ? { audioFirst: true } : {}),
                  };
                }
              }
            }

            // Commutative merge of immersionTransfers
            const itA = lA?.immersionTransfers;
            const itB = lB?.immersionTransfers;
            let mergedIt: typeof itA;
            if (itA || itB) {
              mergedIt = {};
              const keys = Array.from(new Set([...Object.keys(itA ?? {}), ...Object.keys(itB ?? {})])).sort();
              for (const k of keys) {
                const a = itA?.[k];
                const b = itB?.[k];
                if (!a) mergedIt[k] = { ...b! };
                else if (!b) mergedIt[k] = { ...a };
                else {
                  const latestClean = Math.max(a.lastCleanAt ?? 0, b.lastCleanAt ?? 0);
                  const latestFailed = Math.max(a.lastFailedAt ?? 0, b.lastFailedAt ?? 0);
                  const indepReviews = Math.max(
                    a.independentReviews ?? a.cleanPasses ?? 0,
                    b.independentReviews ?? b.cleanPasses ?? 0
                  );
                  const lastOutcome = mergeLastOutcome(a.lastSeen, a.lastOutcome, b.lastSeen, b.lastOutcome);
                  mergedIt[k] = {
                    attempts: Math.max(a.attempts, b.attempts),
                    cleanPasses: Math.min(1, Math.max(a.cleanPasses, b.cleanPasses)),
                    ...(indepReviews > 0 ? { independentReviews: indepReviews } : {}),
                    ...(Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) > 0
                      ? { recoveredPasses: Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) }
                      : {}),
                    ...(Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) > 0
                      ? { practiceRepeats: Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) }
                      : {}),
                    ...(a.hasFailed || b.hasFailed ? { hasFailed: true } : {}),
                    ...(latestFailed > 0 ? { lastFailedAt: latestFailed } : {}),
                    lastSeen: Math.max(a.lastSeen, b.lastSeen),
                    ...(latestClean > 0 ? { lastCleanAt: latestClean } : {}),
                    ...(lastOutcome ? { lastOutcome } : {}),
                  };
                }
              }
            }

            // Commutative merge of grammar.quizzes, grammar.puzzles, lastTrapRemediation, and grammar.conjugation
            const gA = lA?.grammar;
            const gB = lB?.grammar;
            const cA = gA?.conjugation;
            const cB = gB?.conjugation;
            let mergedGrammar: typeof gA;
            if (gA || gB) {
              const unionArr = (x?: string[], y?: string[]) =>
                Array.from(new Set([...(x ?? []), ...(y ?? [])])).sort();
              const mergeNumRec = (
                x?: Record<string, number>,
                y?: Record<string, number>
              ): Record<string, number> => {
                const out: Record<string, number> = {};
                const keys = Array.from(
                  new Set([...Object.keys(x ?? {}), ...Object.keys(y ?? {})])
                ).sort();
                for (const k of keys) {
                  const xv = x?.[k];
                  const yv = y?.[k];
                  if (typeof xv === 'number' && typeof yv === 'number') {
                    out[k] = Math.max(xv, yv);
                  } else if (typeof xv === 'number') {
                    out[k] = xv;
                  } else if (typeof yv === 'number') {
                    out[k] = yv;
                  }
                }
                return out;
              };
              const mergedTraps =
                gA?.lastTrapRemediation || gB?.lastTrapRemediation
                  ? mergeNumRec(gA?.lastTrapRemediation, gB?.lastTrapRemediation)
                  : undefined;
              const mergedCleanIds = unionArr(cA?.cleanItemIds, cB?.cleanItemIds);
              const mergedRecoveredIds = unionArr(cA?.recoveredItemIds, cB?.recoveredItemIds);
              const mergedFailedIds = unionArr(cA?.failedItemIds, cB?.failedItemIds);
              const mergedRepeats = Math.max(cA?.practiceRepeats ?? 0, cB?.practiceRepeats ?? 0);
              const isA = cA?.itemStates;
              const isB = cB?.itemStates;
              let mergedItemStates: typeof isA;
              if (isA || isB) {
                mergedItemStates = {};
                const itemKeys = Array.from(new Set([...Object.keys(isA ?? {}), ...Object.keys(isB ?? {})])).sort();
                for (const ik of itemKeys) {
                  const a = isA?.[ik];
                  const b = isB?.[ik];
                  if (!a) mergedItemStates[ik] = { ...b! };
                  else if (!b) mergedItemStates[ik] = { ...a };
                  else {
                    const latestClean = Math.max(a.lastCleanAt ?? 0, b.lastCleanAt ?? 0);
                    const latestFailed = Math.max(a.lastFailedAt ?? 0, b.lastFailedAt ?? 0);
                    const indepReviews = Math.max(
                      a.independentReviews ?? a.cleanPasses ?? 0,
                      b.independentReviews ?? b.cleanPasses ?? 0
                    );
                    const lastOutcome = mergeLastOutcome(a.lastSeen, a.lastOutcome, b.lastSeen, b.lastOutcome);
                    mergedItemStates[ik] = {
                      attempts: Math.max(a.attempts, b.attempts),
                      cleanPasses: Math.min(1, Math.max(a.cleanPasses, b.cleanPasses)),
                      ...(indepReviews > 0 ? { independentReviews: indepReviews } : {}),
                      ...(Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) > 0
                        ? { recoveredPasses: Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) }
                        : {}),
                      ...(Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) > 0
                        ? { practiceRepeats: Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) }
                        : {}),
                      ...(a.hasFailed || b.hasFailed ? { hasFailed: true } : {}),
                      ...(latestFailed > 0 ? { lastFailedAt: latestFailed } : {}),
                      lastSeen: Math.max(a.lastSeen, b.lastSeen),
                      ...(latestClean > 0 ? { lastCleanAt: latestClean } : {}),
                      ...(lastOutcome ? { lastOutcome } : {}),
                    };
                  }
                }
              }
              const mergedRecentIds = unionArr(gA?.recentAttemptIds, gB?.recentAttemptIds).slice(-120);
              mergedGrammar = {
                quizzes: mergeNumRec(gA?.quizzes, gB?.quizzes),
                puzzles: mergeNumRec(gA?.puzzles, gB?.puzzles),
                ...(mergedTraps ? { lastTrapRemediation: mergedTraps } : {}),
                ...(mergedRecentIds.length ? { recentAttemptIds: mergedRecentIds } : {}),
                ...(cA || cB
                  ? {
                      conjugation: {
                        formAttempts: Math.max(cA?.formAttempts ?? 0, cB?.formAttempts ?? 0),
                        formCleanPasses: Math.max(cA?.formCleanPasses ?? 0, cB?.formCleanPasses ?? 0),
                        sentenceSolvedIds: unionArr(cA?.sentenceSolvedIds, cB?.sentenceSolvedIds),
                        surgerySolvedIds: unionArr(cA?.surgerySolvedIds, cB?.surgerySolvedIds),
                        practicedClasses: unionArr(cA?.practicedClasses, cB?.practicedClasses),
                        practicedForms: unionArr(cA?.practicedForms, cB?.practicedForms),
                        completedModules: unionArr(cA?.completedModules, cB?.completedModules),
                        ...(mergedCleanIds.length ? { cleanItemIds: mergedCleanIds } : {}),
                        ...(mergedRecoveredIds.length ? { recoveredItemIds: mergedRecoveredIds } : {}),
                        ...(mergedFailedIds.length ? { failedItemIds: mergedFailedIds } : {}),
                        ...(mergedRepeats > 0 ? { practiceRepeats: mergedRepeats } : {}),
                        ...(mergedItemStates && Object.keys(mergedItemStates).length
                          ? { itemStates: mergedItemStates }
                          : {}),
                        ...(Math.max(cA?.lastPracticedAt ?? 0, cB?.lastPracticedAt ?? 0) > 0
                          ? { lastPracticedAt: Math.max(cA?.lastPracticedAt ?? 0, cB?.lastPracticedAt ?? 0) }
                          : {}),
                      },
                    }
                  : {}),
              };
            }

            // Commutative merge of learnedWords, learnedSenses & grammarWeaknesses
            const lwA = lA?.learnedWords;
            const lwB = lB?.learnedWords;
            let mergedLearnedWords: typeof lwA;
            if (lwA || lwB) {
              mergedLearnedWords = {};
              for (const k of Array.from(new Set([...Object.keys(lwA ?? {}), ...Object.keys(lwB ?? {})])).sort()) {
                mergedLearnedWords[k] = Math.max(lwA?.[k] ?? 0, lwB?.[k] ?? 0);
              }
            }

            const lsA = lA?.learnedSenses;
            const lsB = lB?.learnedSenses;
            let mergedLearnedSenses: typeof lsA;
            if (lsA || lsB) {
              mergedLearnedSenses = {};
              for (const k of Array.from(new Set([...Object.keys(lsA ?? {}), ...Object.keys(lsB ?? {})])).sort()) {
                const a = lsA?.[k];
                const b = lsB?.[k];
                if (!a) mergedLearnedSenses[k] = { ...b! };
                else if (!b) mergedLearnedSenses[k] = { ...a };
                else {
                  const latestClean = Math.max(a.lastCleanAt ?? 0, b.lastCleanAt ?? 0);
                  const latestFailed = Math.max(a.lastFailedAt ?? 0, b.lastFailedAt ?? 0);
                  const lastOutcome = mergeLastOutcome(a.lastSeen, a.lastOutcome, b.lastSeen, b.lastOutcome);
                  const latestId = a.lastSeen >= b.lastSeen ? (a.lastAttemptId ?? b.lastAttemptId) : (b.lastAttemptId ?? a.lastAttemptId);
                  mergedLearnedSenses[k] = {
                    attempts: Math.max(a.attempts, b.attempts),
                    cleanPasses: Math.max(a.cleanPasses, b.cleanPasses),
                    lastSeen: Math.max(a.lastSeen, b.lastSeen),
                    ...(latestClean > 0 ? { lastCleanAt: latestClean } : {}),
                    ...(Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) > 0
                      ? { recoveredPasses: Math.max(a.recoveredPasses ?? 0, b.recoveredPasses ?? 0) }
                      : {}),
                    ...(Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) > 0
                      ? { practiceRepeats: Math.max(a.practiceRepeats ?? 0, b.practiceRepeats ?? 0) }
                      : {}),
                    ...(a.hasFailed || b.hasFailed ? { hasFailed: true } : {}),
                    ...(latestFailed > 0 ? { lastFailedAt: latestFailed } : {}),
                    ...(lastOutcome ? { lastOutcome } : {}),
                    ...(latestId ? { lastAttemptId: latestId } : {}),
                  };
                }
              }
            }

            const gwA = lA?.grammarWeaknesses;
            const gwB = lB?.grammarWeaknesses;
            let mergedGrammarWeaknesses: typeof gwA;
            if (gwA || gwB) {
              mergedGrammarWeaknesses = {};
              for (const k of Array.from(new Set([...Object.keys(gwA ?? {}), ...Object.keys(gwB ?? {})])).sort()) {
                const a = gwA?.[k];
                const b = gwB?.[k];
                if (!a) mergedGrammarWeaknesses[k] = { ...b! };
                else if (!b) mergedGrammarWeaknesses[k] = { ...a };
                else {
                  const newer = a.lastSeen >= b.lastSeen ? a : b;
                  mergedGrammarWeaknesses[k] = {
                    ...newer,
                    misses: Math.max(a.misses, b.misses),
                    recoveries: Math.max(a.recoveries, b.recoveries),
                    lastSeen: Math.max(a.lastSeen, b.lastSeen),
                  };
                }
              }
            }

            return {
              ...baseLiving,
              serial: Math.max(localSave.living?.serial ?? 0, remoteSave.living?.serial ?? 0),
              items: mergedLivingItems,
              ...(mergedLearnedWords ? { learnedWords: mergedLearnedWords } : {}),
              ...(mergedLearnedSenses ? { learnedSenses: mergedLearnedSenses } : {}),
              ...(mergedGrammarWeaknesses ? { grammarWeaknesses: mergedGrammarWeaknesses } : {}),
              ...(mergedIq ? { immersionQuestions: mergedIq } : {}),
              ...(mergedIt ? { immersionTransfers: mergedIt } : {}),
              ...(mergedGrammar ? { grammar: mergedGrammar } : {}),
            } as NonNullable<PlayerSaveData['living']>;
          })(),
        }
      : {}),
    ...(mergedFaEntries.length > 0 || localSave.fieldArchive || remoteSave.fieldArchive
      ? {
          fieldArchive: {
            version: 1,
            entries: mergedFaEntries,
            totalReviews: Math.max(
              localSave.fieldArchive?.totalReviews ?? 0,
              remoteSave.fieldArchive?.totalReviews ?? 0,
              mergedEvents.filter((e) => e.arena === 'field_archive').length
            ),
            desiredRetention,
          },
        }
      : {}),
    ...(localSave.rescueHistory || remoteSave.rescueHistory
      ? {
          rescueHistory: (() => {
            const out: NonNullable<PlayerSaveData['rescueHistory']> = {};
            const allChars = new Set([
              ...Object.keys(localSave.rescueHistory ?? {}),
              ...Object.keys(remoteSave.rescueHistory ?? {}),
            ]);
            for (const ch of allChars) {
              const a = localSave.rescueHistory?.[ch];
              const b = remoteSave.rescueHistory?.[ch];
              if (!a) {
                if (b) out[ch] = { ...b };
                continue;
              }
              if (!b) {
                out[ch] = { ...a };
                continue;
              }
              const mergeNumMap = <K extends string>(
                m1?: Partial<Record<K, number>>,
                m2?: Partial<Record<K, number>>
              ): Partial<Record<K, number>> => {
                const res: Partial<Record<K, number>> = {};
                const keys = new Set<K>([
                  ...((Object.keys(m1 ?? {}) as K[])),
                  ...((Object.keys(m2 ?? {}) as K[])),
                ]);
                for (const k of keys) {
                  const v = Math.max(m1?.[k] ?? 0, m2?.[k] ?? 0);
                  if (v > 0) res[k] = v;
                }
                return res;
              };
              const latest = a.lastRescuedAt >= b.lastRescuedAt ? a : b;
              const older = latest === a ? b : a;
              out[ch] = {
                char: ch,
                rescuedMeaningKeys: Array.from(
                  new Set([...a.rescuedMeaningKeys, ...b.rescuedMeaningKeys])
                ).sort(),
                genresPassed: mergeNumMap(a.genresPassed, b.genresPassed),
                cluesPassed: mergeNumMap(a.cluesPassed, b.cluesPassed),
                seenSentenceIds: Array.from(
                  new Set([...older.seenSentenceIds, ...latest.seenSentenceIds])
                ).slice(-12),
                ...(a.independentlyRecalledSentenceIds || b.independentlyRecalledSentenceIds
                  ? {
                      independentlyRecalledSentenceIds: Array.from(
                        new Set([
                          ...(a.independentlyRecalledSentenceIds ?? []),
                          ...(b.independentlyRecalledSentenceIds ?? []),
                        ])
                      ).sort(),
                    }
                  : {}),
                ...(a.transferWordsPassed || b.transferWordsPassed
                  ? {
                      transferWordsPassed: Array.from(
                        new Set([
                          ...(a.transferWordsPassed ?? []),
                          ...(b.transferWordsPassed ?? []),
                        ])
                      ).sort(),
                    }
                  : {}),
                ...(Math.max(a.readingChallengesPassed ?? 0, b.readingChallengesPassed ?? 0) > 0
                  ? {
                      readingChallengesPassed: Math.max(
                        a.readingChallengesPassed ?? 0,
                        b.readingChallengesPassed ?? 0
                      ),
                    }
                  : {}),
                ...(Math.max(a.readingChallengesFailed ?? 0, b.readingChallengesFailed ?? 0) > 0
                  ? {
                      readingChallengesFailed: Math.max(
                        a.readingChallengesFailed ?? 0,
                        b.readingChallengesFailed ?? 0
                      ),
                    }
                  : {}),
                ...(Math.max(a.recoveredRescues ?? 0, b.recoveredRescues ?? 0) > 0
                  ? {
                      recoveredRescues: Math.max(
                        a.recoveredRescues ?? 0,
                        b.recoveredRescues ?? 0
                      ),
                    }
                  : {}),
                confusionCounts: mergeNumMap(a.confusionCounts, b.confusionCounts) as Record<
                  string,
                  number
                >,
                independentRescues: Math.max(a.independentRescues, b.independentRescues),
                assistedRescues: Math.max(a.assistedRescues, b.assistedRescues),
                lapsesAfterRescue: Math.max(a.lapsesAfterRescue, b.lapsesAfterRescue),
                lastRescuedAt: Math.max(a.lastRescuedAt, b.lastRescuedAt),
                ...(latest.lastSentenceGenre
                  ? { lastSentenceGenre: latest.lastSentenceGenre }
                  : {}),
              };
            }
            return out;
          })(),
        }
      : {}),
    ...(localSave.rescueSentences || remoteSave.rescueSentences
      ? {
          rescueSentences: (() => {
            const byId = new Map<string, SavedRescueSentenceV1>();
            const listA = localSave.rescueSentences?.items ?? [];
            const listB = remoteSave.rescueSentences?.items ?? [];
            const mapA = new Map(listA.map((x) => [x.id, x]));
            const mapB = new Map(listB.map((x) => [x.id, x]));
            const allIds = Array.from(new Set([...mapA.keys(), ...mapB.keys()])).sort();
            for (const id of allIds) {
              const a = mapA.get(id);
              const b = mapB.get(id);
              if (!a) {
                if (b) byId.set(id, b);
                continue;
              }
              if (!b) {
                byId.set(id, a);
                continue;
              }
              const winner =
                a.updatedAt !== b.updatedAt
                  ? a.updatedAt > b.updatedAt
                    ? a
                    : b
                  : a.id >= b.id
                    ? a
                    : b;
              const revMap = new Map<string, SavedRescueSentenceV1['revisions'][number]>();
              for (const rev of [...a.revisions, ...b.revisions]) {
                revMap.set(`${rev.editedAt}:${rev.field}:${rev.prevJapanese}`, rev);
              }
              const mergedRevs = Array.from(revMap.values())
                .sort((x, y) => x.editedAt - y.editedAt)
                .slice(-30);
              const mergedFeedback =
                a.feedback && b.feedback
                  ? a.feedback.updatedAt >= b.feedback.updatedAt
                    ? a.feedback
                    : b.feedback
                  : a.feedback ?? b.feedback;
              const lastRecalled = Math.max(
                a.recallStats.lastIndependentlyRecalledAt ?? 0,
                b.recallStats.lastIndependentlyRecalledAt ?? 0
              );
              const deletedAt =
                a.deletedAt && b.deletedAt
                  ? Math.max(a.deletedAt, b.deletedAt)
                  : winner.deletedAt;
              byId.set(id, {
                ...winner,
                revisions: mergedRevs,
                ...(mergedFeedback ? { feedback: mergedFeedback } : {}),
                recallStats: {
                  clozePasses: Math.max(a.recallStats.clozePasses, b.recallStats.clozePasses),
                  clozeFails: Math.max(a.recallStats.clozeFails, b.recallStats.clozeFails),
                  transferPasses: Math.max(a.recallStats.transferPasses, b.recallStats.transferPasses),
                  transferFails: Math.max(a.recallStats.transferFails, b.recallStats.transferFails),
                  readingPasses: Math.max(a.recallStats.readingPasses, b.recallStats.readingPasses),
                  readingFails: Math.max(a.recallStats.readingFails, b.recallStats.readingFails),
                  ...(Math.max(a.recallStats.recoveredPasses ?? 0, b.recallStats.recoveredPasses ?? 0) > 0
                    ? {
                        recoveredPasses: Math.max(
                          a.recallStats.recoveredPasses ?? 0,
                          b.recallStats.recoveredPasses ?? 0
                        ),
                      }
                    : {}),
                  ...(lastRecalled > 0 ? { lastIndependentlyRecalledAt: lastRecalled } : {}),
                },
                ...(deletedAt ? { deletedAt } : {}),
              });
            }
            const items = Array.from(byId.values()).sort((x, y) =>
              y.createdAt !== x.createdAt ? y.createdAt - x.createdAt : x.id.localeCompare(y.id)
            );
            return { schema: 1 as const, items };
          })(),
        }
      : {}),
    ...(mergedRituals ? { rituals: mergedRituals } : {}),
    ...(mergedWaymarks ? { waymarks: mergedWaymarks } : {}),
    ...(mergedObservatory ? { observatory: mergedObservatory } : {}),
    ...(mergedUnknownExtensions ? { unknownExtensions: mergedUnknownExtensions } : {}),
  };

  for (const ev of mergedEvents) {
    assembledSave = ingestLedgerEvent(assembledSave, ev).save;
  }

  // Re-union gap-aware syncVector (preserves any known gaps beyond mergedEvents cleanly)
  assembledSave = {
    ...assembledSave,
    profileMeta: {
      ...assembledSave.profileMeta!,
      syncVector: mergeSyncVectors(assembledSave.profileMeta!.syncVector, mergedSyncVector),
      lastHlc:
        compareHlc(assembledSave.profileMeta!.lastHlc, lastHlc) >= 0
          ? assembledSave.profileMeta!.lastHlc
          : lastHlc,
    },
  };

  const mergedPrefs = mergePreferencesLww(localArchive.preferences, remoteArchive.preferences);
  const allDays = Object.keys(assembledSave.ledger?.rollups ?? {}).sort();

  const mergedArchive: KuroganeProfileArchiveV1 = {
    format: LIFELONG_ARCHIVE_FORMAT,
    archiveVersion: 1,
    manifest: {
      exportedAt: Math.max(localArchive.manifest.exportedAt, remoteArchive.manifest.exportedAt),
      profileId: localId,
      sourceDeviceId: localArchive.manifest.sourceDeviceId,
      schemaVersion: assembledSave.version,
      minCompatibleReaderVersion:
        assembledSave.minCompatibleReaderVersion ?? MIN_COMPATIBLE_READER_VERSION,
      syncVector: assembledSave.profileMeta!.syncVector,
      ledgerEventCount: mergedEvents.length,
      airiNoteCount: allMergedNotes.length,
      monthlySnapshotCount: mergedSnapshots.length,
      earliestStudyDay: allDays[0] ?? null,
      latestStudyDay: allDays[allDays.length - 1] ?? null,
      integrity: { algorithm: 'fnv1a32', fnv1a32: fnv1a32Hex(lastHlc) },
    },
    playerSave: assembledSave,
    preferences: mergedPrefs,
    archives: {
      ledgerEvents: mergedEvents,
      airiMemoriesOverflow: overflowNotes,
      monthlySnapshots: mergedSnapshots,
    },
  };

  return { mergedArchive, addedEventsCount, divergedItemsReplayed };
}

// =============================================================================
// HIGH-LEVEL TRANSACTIONAL MUTATION RUNNER (BRIDGES PURE REDUCERS -> ACID IDB)
// =============================================================================

/**
 * Executes any pure `PlayerSaveData` mutation `(currentSave) => nextSave` inside
 * `vault.commitProfileCommand()` so simultaneous tabs ALWAYS execute against the latest
 * authoritative IDB state, allocate strictly unique `deviceSeq`s, commit `LedgerEventV2[]`
 * atomically on `tx.oncomplete`, and never drop unarchived raw events.
 */
export async function commitSaveMutation(
  vault: LifelongVault,
  mutator: (current: PlayerSaveData) => PlayerSaveData,
  fallbackBaseSave: PlayerSaveData
): Promise<{ save: PlayerSaveData; events: LedgerEventV2[]; receipt: CommitReceipt }> {
  // Capture any pre-attached WeakMap drafts/overflow notes before vault deep-clones fallbackBaseSave
  const preAttachedDrafts = consumeAttachedLedgerDrafts(fallbackBaseSave);
  const preAttachedOverflow = consumeOverflowAiriNotes(fallbackBaseSave);

  return vault.commitProfileCommand((currentSave, ctx) => {
    const base = currentSave ?? fallbackBaseSave;
    const rawNext = mutator(base);
    const drafts = [...preAttachedDrafts, ...consumeAttachedLedgerDrafts(rawNext)];
    const overflowNotes = [...preAttachedOverflow, ...consumeOverflowAiriNotes(rawNext)];

    let working = rawNext;
    const finalizedEvents: LedgerEventV2[] = [];
    for (const draft of drafts) {
      // Reject a replay before it consumes a device sequence or advances HLC.
      if (draft.dedupNonce && working.ledger?.recentDedupNonces.includes(draft.dedupNonce)) continue;
      const ev = materializeLedgerEvent(working, draft, ctx);
      const res = ingestLedgerEvent(working, ev);
      if (res.accepted) {
        working = res.save;
        finalizedEvents.push(ev);
      }
    }

    // Advance HLC even on non-event profile mutations (e.g. preference/rollover/outfit edit)
    if (finalizedEvents.length === 0) {
      ctx.advanceHlc(Date.now());
    } else {
      const syncNow = finalizedEvents[finalizedEvents.length - 1]?.ts ?? Date.now();
      working = syncRitualMilestones(working, [], syncNow);
    }

    // Auto-capture MonthlyObservatorySnapshotV1 when crossing a month boundary
    let monthlySnapshot: MonthlyObservatorySnapshotV1 | undefined;
    const nowMs = finalizedEvents[finalizedEvents.length - 1]?.ts ?? Date.now();
    const curMonth = studyDayToMonthKey(
      computeStudyDayKey(nowMs, getLocalTzOffsetMin(nowMs), working.profileMeta?.rolloverHour ?? 4)
    );
    if (working.ledger && working.ledger.lastSnapshotMonth !== curMonth) {
      monthlySnapshot = buildMonthlyObservatorySnapshot(working, curMonth, nowMs);
      const prevSnaps = working.ledger.monthlySnapshots.filter((s) => s.month !== curMonth);
      working = {
        ...working,
        ledger: {
          ...working.ledger,
          lastSnapshotMonth: curMonth,
          monthlySnapshots: [...prevSnaps, monthlySnapshot].sort((a, b) =>
            a.month.localeCompare(b.month)
          ),
        },
      };
    }

    return {
      nextSave: working,
      events: finalizedEvents,
      ...(overflowNotes.length > 0 ? { overflowNotes } : {}),
      ...(monthlySnapshot ? { monthlySnapshot } : {}),
    };
  }, fallbackBaseSave);
}
