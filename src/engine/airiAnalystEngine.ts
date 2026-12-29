/**
 * KUROGANE · AI.RI Resident Intelligence Analyst Engine (主任解析官アイリ)
 *
 * Pure deterministic offline analyst (0 ms, zero API usage) plus strict citation-locked
 * payload sanitizer for optional user-triggered Gemini Deep Analysis.
 *
 * Persona Contract (Non-Negotiable):
 *  - Canonical AI.RI (白神 アイリ) kuudere voice: calm, observant, substantive, zero em-dashes (—),
 *    zero hollow cheerleader filler, zero JLPT certification claims.
 *  - Every factual claim cites exact observed counts, sample sizes, and uncertainty/prior status.
 *  - Natural Japanese punctuation (、 。 ？) tuned for VoiSona 雨衣 (Ui) prosody.
 */

import type {
  AiriAnalystBriefing,
  AnalystFocusPacket,
  ItemForensicDossierV1,
  LedgerEventV2,
} from '../types/lifelongProfile';
import type { PlayerSaveData } from '../types/kanji';
import type { DossierAura3Summary } from './observatoryQueries';
import { CONDENSED_ESSENCES, type EssenceId } from './auraEssencePrototype';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import { addStudyDays, clampRolloverHour, computeStudyDayKey, DEFAULT_ROLLOVER_HOUR, getLocalTzOffsetMin } from './hlcClock';
import { isDeprecatedLegacyArena } from './learningLedger';
import type { ObservatoryFullSnapshot } from './observatoryAnalytics';

function stripEmDashes(text: string): string {
  return text.replace(/—/g, ', ').replace(/\s{2,}/g, ' ').trim();
}

export type BriefingHorizon = 'daily' | 'weekly' | 'monthly' | 'lifetime';

/**
 * Generates an always-available Daily, Weekly, Monthly, or Lifetime AI.RI Intelligence Briefing
 * strictly grounded in canonical ledger rollups and active portfolio metrics.
 */
export function buildAiriPeriodBriefing(
  horizon: BriefingHorizon,
  save: PlayerSaveData,
  snapshot: ObservatoryFullSnapshot,
  nowMs: number = Date.now()
): AiriAnalystBriefing {
  const rollups = save.ledger?.rollups ?? {};
  const rolloverHour = clampRolloverHour(save.profileMeta?.rolloverHour ?? DEFAULT_ROLLOVER_HOUR);
  const today = computeStudyDayKey(nowMs, getLocalTzOffsetMin(nowMs), rolloverHour);

  const windowDays =
    horizon === 'daily' ? 1 : horizon === 'weekly' ? 7 : horizon === 'monthly' ? 30 : 3650;
  const allKeys =
    horizon === 'lifetime'
      ? Object.keys(rollups).sort()
      : Array.from({ length: windowDays }, (_, i) => addStudyDays(today, -i));

  let prompts = 0;
  let activeSec = 0;
  let clean = 0;
  let failed = 0;
  let activeDays = 0;
  let recordedDays = 0;
  let backfilledDays = 0;
  let delayedPass = 0;
  let delayedTotal = 0;

  for (const k of allKeys) {
    const r = rollups[k];
    if (!r) continue;
    if (r.promptsTotal > 0 || r.activeSec > 0) {
      activeDays += 1;
      if (r.provenance === 'backfilled_estimate') backfilledDays += 1;
      else recordedDays += 1;
    }
    prompts += r.promptsTotal;
    activeSec += r.activeSec;
    clean += r.outcomes[0];
    failed += r.outcomes[2];
    delayedPass += r.delayedRecalls[0] + r.delayedRecalls[1] + r.delayedRecalls[2] + r.delayedRecalls[3];
    delayedTotal += r.delayedAttempts[0] + r.delayedAttempts[1] + r.delayedAttempts[2] + r.delayedAttempts[3];
  }

  const duration = activeSec < 60 ? `${activeSec}s` : `${Math.round(activeSec / 60)} min`;
  const promptCount = `${prompts} prompt${prompts === 1 ? '' : 's'}`;
  const cleanPct = prompts > 0 ? Math.round((clean / prompts) * 100) : 0;
  const topGap = snapshot.studioH.rankedGaps[0];
  const cal = snapshot.validation;

  const periodLabel =
    horizon === 'daily'
      ? 'Today'
      : horizon === 'weekly'
        ? 'Past 7 Days'
        : horizon === 'monthly'
          ? 'Past 30 Days'
          : 'Lifetime Archive';

  const jpLead =
    prompts === 0
      ? '記録はまだ空白。最初の一次データを、ここから刻もう。'
      : cleanPct >= 82 && delayedPass >= 3
        ? '推移は安定している。間隔を空けた再現も、きちんと残っている。'
        : failed > clean
          ? '負荷が少し高いみたい。焦らず、崩れた項目から順に立て直そう。'
          : '記録を確認した。数値は正直。次に効く一点へ、静かに集中しよう。';

  const enMeaning =
    prompts === 0
      ? `${periodLabel}: 0 recorded study interactions so far. Start with any active studio and every clean recall, slip, and recovery will populate this briefing automatically.`
      : `${periodLabel} · ${activeDays} active day${activeDays === 1 ? '' : 's'}, ${duration} engaged, ${promptCount} (${cleanPct}% clean unaided, ${failed} ${failed === 1 ? 'miss' : 'misses'}). ` +
        (delayedTotal ? `Delayed recall after at least 18 hours succeeded ${delayedPass}/${delayedTotal} times.` : 'No delayed recalls yet.');

  const uncertaintyParts: string[] = [];
  if (backfilledDays > 0) {
    uncertaintyParts.push(`${backfilledDays} day${backfilledDays > 1 ? 's' : ''} are legacy backfilled estimates (${recordedDays} recorded natively).`);
  }
  if (cal.status === 'unvalidated_prior') {
    uncertaintyParts.push(cal.statusReason);
  } else {
    uncertaintyParts.push(`Forgetting model calibrated (n=${cal.sampleSize}, BSS=${cal.brierSkillScore?.toFixed(2)}).`);
  }
  if (snapshot.legacyEventCount > 0) {
    uncertaintyParts.push(`${snapshot.legacyEventCount} deprecated legacy Mode 2 events remain archived separately from active proficiency.`);
  }

  // Real Aura 3.0 portfolio summary (zero fabricated stats)
  let evolvedKanjiCount = 0;
  let rustyKanjiCount = 0;
  let hibikiCount = 0;
  let eclipseCount = 0;
  for (const [ch, prog] of Object.entries(save.progress)) {
    if (!prog) continue;
    const ev3 = evaluateLiveKanjiAura3(ch, prog);
    if (ev3.activeAuraCount > 0) evolvedKanjiCount += 1;
    if (ev3.rustyAuraIds.length > 0) rustyKanjiCount += 1;
    if (ev3.tiers.hibiki > 0) hibikiCount += 1;
    if (ev3.tiers.eclipse > 0) eclipseCount += 1;
  }
  const auraSummaryClause =
    evolvedKanjiCount > 0
      ? ` Aura 3.0: ${evolvedKanjiCount} kanji evolved, Hibiki listening on ${hibikiCount}, Eclipse recovery on ${eclipseCount}${rustyKanjiCount > 0 ? `, ${rustyKanjiCount} with rusty readiness` : ''}.`
      : '';

  const mood: AiriAnalystBriefing['mood'] =
    prompts === 0
      ? 'idle_deadpan'
      : cleanPct >= 82 && delayedPass >= 3
        ? 'quiet_approve'
        : failed > clean
          ? 'gentle_care'
          : 'explain_holo';

  const voisonaPresetId: AiriAnalystBriefing['voisonaPresetId'] =
    mood === 'quiet_approve'
      ? 'calm_correct'
      : mood === 'gentle_care'
        ? 'gentle_care'
        : 'default_deadpan';

  return {
    focusId: `period_${horizon}`,
    mood,
    voisonaPresetId,
    jpLead,
    enMeaning: stripEmDashes(enMeaning + auraSummaryClause),
    enUncertainty: stripEmDashes(uncertaintyParts.join(' ')),
    evidenceChips: [
      `${activeDays} active d`,
      duration,
      promptCount,
      delayedTotal ? `Delayed ${delayedPass}/${delayedTotal}` : 'Delayed recall pending',
      ...(evolvedKanjiCount > 0 ? [`${evolvedKanjiCount} Aura kanji`, `Hibiki ${hibikiCount}`] : []),
    ],
    recommendedAction: topGap
      ? {
          label: topGap.launchLabel,
          reason: topGap.evidenceCitation,
          target: topGap.launchTarget,
        }
      : {
          label: 'Start Mode 1 Forge',
          reason: 'Build fresh active recall evidence for your ledger.',
          target: { kind: 'mode1', stage: save.lastPlayedStage },
        },
    source: 'offline_deterministic',
  };
}

/**
 * Deterministic selection-reactive AI.RI interpretation for any selected graph, radar vertex,
 * calendar day, confusion edge, or forensic item dossier.
 */
export function synthesizeAiriAnalystBriefing(
  packet: AnalystFocusPacket,
  snapshot: ObservatoryFullSnapshot
): AiriAnalystBriefing {
  const metricList = Object.entries(packet.summaryMetrics)
    .slice(0, 5)
    .map(([k, v]) => `${k}: ${v}`);

  const hasEvidence = packet.sampleSize > 0 && (packet.provenance !== 'recorded' || snapshot.activeEventCount > 0);
  const isSparse = packet.sampleSize < 10;
  const isM3 = packet.provenance === 'm3_locked';
  const isPrior = packet.provenance === 'unvalidated_prior';

  let jpLead = '選択した項目の記録を確認した。';
  let mood: AiriAnalystBriefing['mood'] = 'explain_holo';
  let voisonaPresetId: AiriAnalystBriefing['voisonaPresetId'] = 'default_deadpan';

  if (isM3) {
    jpLead = 'この指標は、対応する長文や自由作文のデータが揃ってから解放する。推測では埋めない。';
    mood = 'thinking_scan';
    voisonaPresetId = 'dictionary_crisp';
  } else if (!hasEvidence) {
    jpLead = 'この領域には、まだ有効な記録がない。一度でも解けば、解析が始まる。';
    mood = 'idle_deadpan';
    voisonaPresetId = 'default_deadpan';
  } else if (packet.studio === 'B' && isPrior) {
    jpLead = '予測帯を表示しているけれど、十分な遅延データが集まるまでは仮の基準値。過信は禁物。';
    mood = 'thinking_scan';
    voisonaPresetId = 'default_deadpan';
  } else if (packet.studio === 'H' || packet.focusId.includes('gap') || packet.focusId.includes('leech')) {
    jpLead = 'ここに明確な詰まりがある。回り道せず、直接ここを叩こう。';
    mood = 'explain_holo';
    voisonaPresetId = 'dictionary_crisp';
  } else if (packet.studio === 'portfolio' || packet.focusId.includes('waymark')) {
    jpLead = '積み上げた実力が、形になっている。偶然ではなく、再現性のある前進。';
    mood = 'reluctant_praise';
    voisonaPresetId = 'rare_praise';
  }

  const metricSummaryText =
    metricList.length > 0 ? `Observed metrics (${metricList.join(' | ')}).` : 'No numeric observations yet.';

  const enMeaning = isM3
    ? `${packet.title} is intentionally withheld under Kurogane's scientific honesty contract. ${packet.confidenceNote ?? ''}`
    : !hasEvidence ? `${packet.title} has no recorded observations to assess yet.`
    : `${packet.title}: ${metricSummaryText} Based on n=${packet.sampleSize} active observations.`;

  const uncertaintyLine = isM3
    ? 'Status: [M3] Requires future curriculum/assessment modality before scoring.'
    : !hasEvidence ? 'There is not enough evidence to estimate a trend.'
    : isPrior
      ? `Uncertainty: ${packet.confidenceNote ?? snapshot.validation.statusReason}`
      : isSparse
        ? `Sample caution: n=${packet.sampleSize} is still small, so wide confidence intervals apply.`
        : packet.confidenceNote ?? `Provenance: ${packet.provenance.replace(/_/g, ' ')} (n=${packet.sampleSize}).`;

  return {
    focusId: packet.focusId,
    mood,
    voisonaPresetId,
    jpLead,
    enMeaning: stripEmDashes(enMeaning),
    enUncertainty: stripEmDashes(uncertaintyLine),
    evidenceChips: [
      packet.vizId ? `Viz ${packet.vizId}` : packet.studio.toUpperCase(),
      `n=${hasEvidence ? packet.sampleSize : 0}`,
      packet.provenance.replace(/_/g, ' '),
    ],
    recommendedAction: packet.recommendedAction,
    source: 'offline_deterministic',
  };
}

/**
 * Builds an AnalystFocusPacket directly from a Forensic Item Dossier (H5) so clicking any
 * kanji, Field Archive word, or Living route briefs AI.RI immediately.
 */
export function buildFocusPacketFromDossier(
  dossier: ItemForensicDossierV1 & { aura3Summary?: DossierAura3Summary },
  label: string
): AnalystFocusPacket {
  const isKanji = dossier.canonicalUri.startsWith('kanji:');
  const isFa = dossier.canonicalUri.startsWith('fa:');
  const target: AnalystFocusPacket['recommendedAction'] = isKanji
    ? {
        label: `Drill ${dossier.canonicalUri.slice(6)} in Mode 1`,
        reason: 'Direct active recall strengthens weak facets without touching unrelated items.',
        target: { kind: 'mode1', focusChars: [dossier.canonicalUri.slice(6)] },
      }
    : isFa
      ? {
          label: 'Review in Field Archive',
          reason: 'Spaced FSRS review locks harvested words into durable stability.',
          target: { kind: 'field_archive', tab: 'study' },
        }
      : {
          label: 'Practice Route in Living Studio',
          reason: 'Transferring expressions in context confirms durable production.',
          target: { kind: 'living', routeId: dossier.canonicalUri.replace('living:route:', '') },
        };

  const summaryMetrics: Record<string, string | number> = {
    ActiveAttempts: dossier.totalAttempts,
    Clean: dossier.cleanCount,
    Assisted: dossier.assistedCount,
    Failed: dossier.failedCount,
  };
  if (dossier.stability90Days !== null) {
    summaryMetrics.S90 = `${dossier.stability90Days}d`;
    summaryMetrics.HalfLife50 = `${dossier.halfLife50Days}d`;
  }
  if (dossier.currentRetrievability !== null) {
    summaryMetrics.EstRecall = `${Math.round(dossier.currentRetrievability * 100)}%`;
  }
  if (dossier.aura3Summary) {
    summaryMetrics.Auras = `${dossier.aura3Summary.activeAuraCount}/14`;
    summaryMetrics.Readiness = `${dossier.aura3Summary.overallReadinessPct}% (${dossier.aura3Summary.overallReadinessState})`;
    if (dossier.aura3Summary.hibikiCleanCount > 0) {
      summaryMetrics.Hibiki = `${dossier.aura3Summary.hibikiCleanCount} listen cleans`;
    }
    if (dossier.aura3Summary.rustyAuraIds.length > 0) {
      summaryMetrics.Rusty = dossier.aura3Summary.rustyAuraIds
        .map((id) => CONDENSED_ESSENCES[id as EssenceId]?.name ?? id)
        .slice(0, 3)
        .join(', ');
    }
  }

  const caveats: string[] = [];
  if (dossier.aura3Summary?.eclipseStory) {
    caveats.push(`Eclipse recovery: ${dossier.aura3Summary.eclipseStory}.`);
  }
  if (dossier.aura3Summary?.nextMilestoneLabel) {
    caveats.push(`Next milestone: ${dossier.aura3Summary.nextMilestoneLabel}.`);
  }
  if (dossier.hasKnownSequenceGaps) {
    caveats.push('Device sync sequence gaps exist, so older pre-gap events may be missing.');
  }
  if (dossier.legacyArchiveSummary) {
    caveats.push(
      `${dossier.legacyArchiveSummary.mode2Attempts} deprecated Legacy Mode 2 attempts preserved in archive (excluded from active readiness).`
    );
  }

  return {
    focusId: `dossier_${dossier.canonicalUri}`,
    studio: 'dossier',
    vizId: 'H5',
    title: `Forensic Dossier · ${label}`,
    summaryMetrics,
    sampleSize: dossier.totalAttempts,
    provenance: dossier.stability90Days !== null ? 'recorded' : 'unvalidated_prior',
    confidenceNote: caveats.join(' ') || 'Derived strictly from active modality-matched events.',
    skillUris: [dossier.canonicalUri],
    recommendedAction: target,
  };
}

/**
 * Validates and sanitizes an optional Gemini Deep Analysis response so it obeys AI.RI's
 * kuudere persona, zero em-dashes, and zero JLPT certification claims.
 */
export function sanitizeGeminiAnalystResponse(
  raw: { jpLead?: string; enMeaning?: string; enUncertainty?: string },
  fallback: AiriAnalystBriefing
): AiriAnalystBriefing {
  const banJlpt = (s: string) =>
    s.replace(/\b(JLPT\s*N[1-5]\s*(ready|certified|guaranteed|pass))\b/gi, 'advancing comprehension');
  const jpLead = typeof raw.jpLead === 'string' && raw.jpLead.trim().length > 2
    ? stripEmDashes(raw.jpLead).slice(0, 140)
    : fallback.jpLead;
  const enMeaning = typeof raw.enMeaning === 'string' && raw.enMeaning.trim().length > 10
    ? banJlpt(stripEmDashes(raw.enMeaning)).slice(0, 420)
    : fallback.enMeaning;
  const enUncertainty = typeof raw.enUncertainty === 'string' && raw.enUncertainty.trim().length > 6
    ? banJlpt(stripEmDashes(raw.enUncertainty)).slice(0, 260)
    : fallback.enUncertainty;

  return {
    ...fallback,
    jpLead,
    enMeaning,
    enUncertainty,
    source: 'gemini_deep',
  };
}

export function getActiveLedgerEventsOnly(events: readonly LedgerEventV2[]): LedgerEventV2[] {
  return events.filter((e) => !isDeprecatedLegacyArena(e.arena));
}
