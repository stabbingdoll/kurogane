import React, { useState } from 'react';
import { ArrowUpRight, AlertTriangle, Sparkles } from 'lucide-react';
import type {
  ActiveLaunchTarget,
  AnalystFocusPacket,
  ObservatoryStudioId,
  PortfolioFacetId,
} from '../../types/lifelongProfile';
import type { ObservatoryFullSnapshot } from '../../engine/observatoryAnalytics';
import { PORTFOLIO_FACET_META } from '../../engine/portfolioEngine';
import { FluxVolumeSlider } from '../ui/FluxVolumeSlider';
import { PeakMasteryChart } from '../ui/PeakMasteryChart';
import {
  CalibrationReliabilitySvg,
  CompoundNetworkSvg,
  DualForecastChartSvg,
  DualPolygonRadarSvg,
  ForgettingCurveSvg,
  WilsonBarList,
} from './ObservatoryCharts';

interface StudiosAtoDProps {
  studio: Extract<ObservatoryStudioId, 'A' | 'B' | 'C' | 'D'>;
  snapshot: ObservatoryFullSnapshot;
  selectedFocusId: string | null;
  stabilityAxisMode: 's90' | 'half_life_50';
  onChangeStabilityAxis: (mode: 's90' | 'half_life_50') => void;
  onFocus: (packet: AnalystFocusPacket) => void;
  onOpenDossier: (uri: string, label: string) => void;
  onLaunch: (target: ActiveLaunchTarget) => void;
}

export const ObservatoryStudiosAtoD: React.FC<StudiosAtoDProps> = ({
  studio,
  snapshot,
  selectedFocusId,
  stabilityAxisMode,
  onChangeStabilityAxis,
  onFocus,
  onOpenDossier,
  onLaunch,
}) => {
  const [selectedFacet, setSelectedFacet] = useState<PortfolioFacetId | null>(null);
  const [snapshotIdx, setSnapshotIdx] = useState(() => Math.max(0, snapshot.studioA.snapshots.length - 1));
  const [horizon, setHorizon] = useState<'7D' | '30D' | '90D' | '1Y' | 'ALL'>('30D');
  const [selectedItemUri, setSelectedItemUri] = useState<string>(
    () => snapshot.studioB.selectableItems[0]?.uri ?? ''
  );

  const cardClass = (id: string, span2 = false) =>
    `obs-card is-clickable ${span2 ? 'obs-span-2' : ''} ${selectedFocusId === id ? 'is-selected' : ''}`;

  // =========================================================================
  // STUDIO A · LONGITUDINAL DEVELOPMENT (A1-A7)
  // =========================================================================
  if (studio === 'A') {
    const snaps = snapshot.studioA.snapshots;
    const clampedIdx = Math.min(Math.max(0, snapshotIdx), Math.max(0, snaps.length - 1));
    const activeSnap = snaps[clampedIdx];
    const compareSnap = snaps.length > 1 && clampedIdx < snaps.length - 1 ? activeSnap : null;
    const hCurve = snapshot.studioA.horizonCurves[horizon];

    return (
      <div className="obs-studio-grid" data-testid="observatory-studio-A">
        {/* A1: Seven-Facet Dual-Polygon Competency Radar */}
        <article
          className={cardClass('A1')}
          onClick={() =>
            onFocus({
              focusId: 'A1',
              studio: 'A',
              vizId: 'A1',
              title: 'Seven-Facet Dual-Polygon Competency Radar',
              summaryMetrics: Object.fromEntries(
                snapshot.portfolio.facets.map((f) => [f.meta.kanji, `${f.demonstratedReach} reach / ${f.estimatedReadiness} ready`])
              ),
              sampleSize: snapshot.activeEventCount,
              provenance: snapshot.activeEventCount > 0 ? 'recorded' : 'unvalidated_prior',
              confidenceNote: 'Outer polygon shows verified reach; inner polygon shows decay-adjusted readiness.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">A1 · Seven-Facet Dual-Polygon Radar</h3>
              <p className="text-[11px] obs-muted">Demonstrated Reach (blue) vs Estimated Current Readiness (emerald)</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <DualPolygonRadarSvg
            facets={snapshot.portfolio.facets}
            compareReach={compareSnap?.facetReach ?? null}
            selectedFacet={selectedFacet}
            onSelectFacet={(f) => {
              setSelectedFacet(f);
              const entry = snapshot.portfolio.facets.find((x) => x.facet === f)!;
              onFocus({
                focusId: `A1_${f}`,
                studio: 'A',
                vizId: 'A1',
                title: `${entry.meta.label} (${entry.meta.jpLabel})`,
                summaryMetrics: {
                  Tier: entry.tierLabel,
                  Reach: entry.demonstratedReach,
                  Readiness: entry.estimatedReadiness,
                  CI90: `[${entry.readinessLow90}, ${entry.readinessHigh90}]`,
                },
                sampleSize: entry.sampleCount,
                provenance: 'recorded',
                confidenceNote: entry.meta.description,
              });
            }}
          />
        </article>

        {/* A2: Historical Radar Comparison & Time-Capsule Scrubber */}
        <article
          className={cardClass('A2')}
          onClick={() =>
            onFocus({
              focusId: 'A2',
              studio: 'A',
              vizId: 'A2',
              title: 'Time-Capsule Monthly Snapshot Scrubber',
              summaryMetrics: {
                Snapshots: snaps.length,
                SelectedMonth: activeSnap?.month ?? 'Current',
                VerifiedKanji: activeSnap?.verifiedKanji ?? 0,
                ActiveDays: activeSnap?.activeDays ?? 0,
              },
              sampleSize: snaps.length,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">A2 · Historical Time-Capsule Scrubber</h3>
              <p className="text-[11px] obs-muted">Scrub monthly snapshots to overlay past reach onto A1</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="space-y-4 pt-1">
            <FluxVolumeSlider
              label="Snapshot Month"
              sublabel={activeSnap?.month ?? snapshot.studyDay.slice(0, 7)}
              value={clampedIdx}
              min={0}
              max={Math.max(1, snaps.length - 1)}
              step={1}
              size="sm"
              showScale={false}
              fluxFrom="#38bdf8"
              fluxTo="#f5d076"
              formatValue={(v) => snaps[Math.min(snaps.length - 1, Math.round(v))]?.month ?? 'Now'}
              onChange={(v) => setSnapshotIdx(Math.round(v))}
            />
            {activeSnap && (
              <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
                  <div className="text-[10px] obs-muted">ACTIVE DAYS</div>
                  <div className="text-lg font-bold mt-0.5">{activeSnap.activeDays}</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
                  <div className="text-[10px] obs-muted">ENGAGED MIN</div>
                  <div className="text-lg font-bold mt-0.5">{Math.round(activeSnap.totalActiveSec / 60)}m</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
                  <div className="text-[10px] obs-muted">VERIFIED KANJI</div>
                  <div className="text-lg font-bold mt-0.5 text-[#34d399]">{activeSnap.verifiedKanji}</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
                  <div className="text-[10px] obs-muted">TRANSFER ROUTES</div>
                  <div className="text-lg font-bold mt-0.5 text-[#38bdf8]">{activeSnap.transferRoutes}</div>
                </div>
              </div>
            )}
          </div>
        </article>

        {/* A3: Multi-Horizon Progress Curves (Daily / Weekly / Monthly / Yearly / Lifetime) */}
        <article
          className={cardClass('A3', true)}
          onClick={() =>
            onFocus({
              focusId: 'A3',
              studio: 'A',
              vizId: 'A3',
              title: `Multi-Horizon Progress Curves (${horizon})`,
              summaryMetrics: {
                Horizon: horizon,
                TotalPrompts: hCurve.prompts.reduce((s, v) => s + v, 0),
                EngagedMin: Math.round(hCurve.activeMin.reduce((s, v) => s + v, 0)),
                BackfilledDays: hCurve.provenance.filter((p) => p === 'backfilled_estimate').length,
              },
              sampleSize: hCurve.prompts.filter((v) => v > 0).length,
              provenance: hCurve.provenance.includes('backfilled_estimate') ? 'mixed' : 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">A3 · Multi-Horizon Progress Curves</h3>
              <p className="text-[11px] obs-muted">Daily, weekly, monthly, yearly &amp; lifetime cadence separating native vs backfilled days</p>
            </div>
            <div className="flex items-center gap-1.5">
              {(['7D', '30D', '90D', '1Y', 'ALL'] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHorizon(h);
                  }}
                  className={`obs-pill-tab !py-0.5 !px-2 !text-[10px] ${horizon === h ? 'is-active' : ''}`}
                >
                  {h}
                </button>
              ))}
              <span className="obs-viz-badge tier-m1">M1</span>
            </div>
          </div>
          <div className="flex justify-center">
            <PeakMasteryChart
              data={hCurve.prompts.slice(-24)}
              labels={hCurve.labels.slice(-24)}
              value={hCurve.prompts.reduce((s, v) => s + v, 0)}
              valueSuffix=" reps"
              title={`${horizon} Active Study Volume`}
              caption={`${Math.round(hCurve.activeMin.reduce((s, v) => s + v, 0))} engaged minutes · ${hCurve.provenance.filter((p) => p === 'backfilled_estimate').length} legacy backfilled days`}
              updatedText={`Horizon · ${horizon}`}
              accent="#38bdf8"
              maxWidth={680}
            />
          </div>
        </article>

        {/* A4: Competency Acquisition & Milestone Timeline */}
        <article
          className={cardClass('A4')}
          onClick={() =>
            onFocus({
              focusId: 'A4',
              studio: 'A',
              vizId: 'A4',
              title: 'Competency Acquisition & Milestone Timeline',
              summaryMetrics: {
                RecordedMilestones: snapshot.studioA.milestones.length,
                ClaimedWaymarks: snapshot.portfolio.claimedWaymarksCount,
                HeritageRank: snapshot.portfolio.heritage.frozenAtRank,
              },
              sampleSize: snapshot.studioA.milestones.length,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">A4 · Milestone &amp; Breakthrough Timeline</h3>
              <p className="text-[11px] obs-muted">Waymarks, Heritage Crests, Weekly Synthesis &amp; Kintsugi recoveries</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          {snapshot.studioA.milestones.length === 0 ? (
            <p className="text-xs obs-muted py-4">Claim Waymarks or complete Weekly Synthesis to populate your permanent timeline.</p>
          ) : (
            <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
              {snapshot.studioA.milestones.slice(0, 8).map((m, i) => (
                <div key={i} className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{m.title}</span>
                    <span className="font-mono text-[10px] obs-muted">
                      {new Date(m.at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-[11px] obs-muted mt-0.5">{m.detail}</div>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* A5: Curriculum Coverage Matrix by Discipline & Epistemic Depth */}
        <article
          className={cardClass('A5')}
          onClick={() =>
            onFocus({
              focusId: 'A5',
              studio: 'A',
              vizId: 'A5',
              title: 'Curriculum Coverage by Epistemic Depth',
              summaryMetrics: Object.fromEntries(
                snapshot.studioA.curriculumDepth.map((d) => [d.jpLabel, `${d.consolidated}/${d.total} consolidated`])
              ),
              sampleSize: snapshot.studioA.curriculumDepth.reduce((s, d) => s + d.consolidated + d.produced + d.recognized, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">A5 · Epistemic Depth Curriculum Matrix</h3>
              <p className="text-[11px] obs-muted">Exposed · Recognized · Produced · Consolidated (non-compensatory)</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="space-y-3">
            {snapshot.studioA.curriculumDepth.map((d) => {
              const pct = (v: number) => `${(v / Math.max(1, d.total)) * 100}%`;
              return (
                <div key={d.discipline} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      <span className="font-[var(--font-jp)] text-[#7dd3fc] mr-1.5" lang="ja">{d.jpLabel}</span>
                      {d.discipline}
                    </span>
                    <span className="font-mono text-[10px] obs-muted">
                      {d.consolidated} consol · {d.produced} prod / {d.total}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden flex">
                    <div style={{ width: pct(d.consolidated), background: '#34d399' }} />
                    <div style={{ width: pct(d.produced), background: '#38bdf8' }} />
                    <div style={{ width: pct(d.recognized), background: '#a78bfa' }} />
                    <div style={{ width: pct(d.exposed), background: '#71717a' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* A6: Growth Velocity & Consolidation Plateau Indicator */}
        <article
          className={cardClass('A6')}
          onClick={() =>
            onFocus({
              focusId: 'A6',
              studio: 'A',
              vizId: 'A6',
              title: 'Growth Velocity & Consolidation Plateau Detector',
              summaryMetrics: {
                Recent14dPerHr: snapshot.studioA.velocity.hasRate ? snapshot.studioA.velocity.recent14dConsolidationsPerHr : 'Pending',
                Prior14dPerHr: snapshot.studioA.velocity.hasComparison ? snapshot.studioA.velocity.prior14dConsolidationsPerHr : 'Pending',
                DeltaPct: snapshot.studioA.velocity.hasComparison ? `${snapshot.studioA.velocity.deltaPct}%` : 'Pending',
                Plateau: snapshot.studioA.velocity.plateauFlag ? 'Flagged' : 'No conclusion',
              },
              sampleSize: snapshot.studioA.velocity.recentSamples,
              provenance: 'recorded',
              confidenceNote: snapshot.studioA.velocity.plateauNote,
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">A6 · Consolidation Velocity &amp; Plateau</h3>
              <p className="text-[11px] obs-muted">Rolling 14d vs prior 14d E4/E5 consolidations per engaged hour</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="flex items-center gap-4">
            {snapshot.studioA.velocity.hasRate && (
              <div className="text-2xl font-mono">{snapshot.studioA.velocity.recent14dConsolidationsPerHr} / hr</div>
            )}
            <div className="text-xs obs-muted">
              {snapshot.studioA.velocity.hasComparison && <div>Prior 14d · {snapshot.studioA.velocity.prior14dConsolidationsPerHr}/hr ({snapshot.studioA.velocity.deltaPct}%)</div>}
              {snapshot.studioA.velocity.plateauFlag
                ? <span className="text-amber-300 inline-flex gap-2"><AlertTriangle size={14}/>Churn plateau detected</span>
                : !snapshot.studioA.velocity.delayedSamples ? 'Awaiting delayed evidence'
                : snapshot.studioA.velocity.delayedSamples + ' delayed observations'}
            </div>
          </div>
          <p className="text-[11px] obs-muted mt-3">{snapshot.studioA.velocity.plateauNote}</p>
        </article>

        {/* A7: Rolling 28-Day Consistency Wave */}
        <article
          className={cardClass('A7')}
          onClick={() =>
            onFocus({
              focusId: 'A7',
              studio: 'A',
              vizId: 'A7',
              title: 'Rolling 28-Day Consistency Wave',
              summaryMetrics: {
                CurrentWindowActive: snapshot.studioA.rollingConsistency28d.at(-1)?.activeInWindow ?? 0,
                CadenceStreak: `${snapshot.rituals.cadenceStreakDays}d`,
                RestSealsHeld: snapshot.rituals.restSeals,
              },
              sampleSize: snapshot.studioA.rollingConsistency28d.at(-1)?.activeInWindow ?? 0,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">A7 · Rolling 28-Day Consistency Wave</h3>
              <p className="text-[11px] obs-muted">Active study days per rolling 28-day window (forgiving cadence)</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="flex items-end gap-1 h-24 pt-2">
            {snapshot.studioA.rollingConsistency28d.map((pt, idx) => (
              <div
                key={idx}
                title={`${pt.day}: ${pt.activeInWindow}/28 active days`}
                className="flex-1 rounded-t bg-[#38bdf8]/70 hover:bg-[#34d399] transition-colors"
                style={{ height: `${Math.max(6, (pt.activeInWindow / 28) * 100)}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between text-[10px] font-mono obs-muted mt-1.5">
            <span>-28d</span>
            <span>Latest: {snapshot.studioA.rollingConsistency28d.at(-1)?.activeInWindow ?? 0} / 28 active days</span>
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // STUDIO B · MEMORY & RETENTION (B1-B8)
  // =========================================================================
  if (studio === 'B') {
    const activeItem =
      snapshot.studioB.selectableItems.find((i) => i.uri === selectedItemUri) ??
      snapshot.studioB.selectableItems[0];
    const c = snapshot.cohorts.stability90Cohorts;
    const cutoffs =
      stabilityAxisMode === 'half_life_50'
        ? ['<27d t50', '27-126d', '126-270d', '270-810d', '810d+ t50']
        : ['<3d S90', '3-14d', '14-30d', '30-90d', '90d-1825d'];
    const cohortRows = [
      { label: `Fragile (${cutoffs[0]})`, count: c.fragileUnder3d, color: '#fb7185' },
      { label: `Developing (${cutoffs[1]})`, count: c.developing3To14d, color: '#f59e0b' },
      { label: `Consolidated (${cutoffs[2]})`, count: c.consolidated14To30d, color: '#38bdf8' },
      { label: `Durable (${cutoffs[3]})`, count: c.durable30To90d, color: '#34d399' },
      { label: `Deep Archive (${cutoffs[4]})`, count: c.deepArchive90dPlus, color: '#c084fc' },
    ];
    const totalCohort = Math.max(1, cohortRows.reduce((s, r) => s + r.count, 0));

    return (
      <div className="obs-studio-grid" data-testid="observatory-studio-B">
        {/* B1: Individual-Item Forgetting Curves & Recall Density */}
        <article
          className={cardClass('B1')}
          onClick={() =>
            onFocus({
              focusId: 'B1',
              studio: 'B',
              vizId: 'B1',
              title: 'Individual-Item Forgetting Curve & Recall Density',
              summaryMetrics: activeItem
                ? {
                    Item: activeItem.label,
                    S90: `${activeItem.stability90}d`,
                    HalfLife50: `${activeItem.halfLife50}d`,
                    CurrentR: `${Math.round(activeItem.currentR * 100)}%`,
                  }
                : { TrackedItems: 0 },
              sampleSize: snapshot.studioB.selectableItems.length,
              provenance: snapshot.validation.status === 'validated_calibrated' ? 'recorded' : 'unvalidated_prior',
              confidenceNote: 'Exact power-law R(t,S) = (1 + t / (9S))^-1 where t50 = 9 * S90.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B1 · Per-Item Forgetting Curve</h3>
              <p className="text-[11px] obs-muted">Select an active kanji or Field Archive card to inspect decay</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          {activeItem ? (
            <>
              <div className="flex items-center gap-2 mb-2">
                <select
                  aria-label="Inspect forgetting curve item"
                  value={activeItem.uri}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setSelectedItemUri(e.target.value)}
                  className="flex-1 bg-white/[0.04] border border-white/[0.12] rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {snapshot.studioB.selectableItems.map((it) => (
                    <option key={it.uri} value={it.uri} className="bg-[#09090c]">
                      {it.label} (S90={it.stability90}d · R={Math.round(it.currentR * 100)}%)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenDossier(activeItem.uri, activeItem.label);
                  }}
                  className="obs-pill-tab !text-[11px]"
                >
                  Dossier <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
              <ForgettingCurveSvg stability90={activeItem.stability90} historyDots={activeItem.historyDots} />
            </>
          ) : (
            <p className="text-xs obs-muted py-6">Complete a Mode 1 or Field Archive session to generate live forgetting curves.</p>
          )}
          <div className="grid grid-cols-5 gap-1 pt-2 border-t border-white/[0.06] text-center text-[10px] font-mono">
            {snapshot.studioB.recallProbHistogram.map((b) => (
              <div key={b.bucket}>
                <div className="font-bold">{b.count}</div>
                <div className="obs-muted">{b.bucket}</div>
              </div>
            ))}
          </div>
        </article>

        {/* B2: Stability (S90) <-> True Half-Life (t50=9S) Cohort Stream */}
        <article
          className={cardClass('B2')}
          onClick={() =>
            onFocus({
              focusId: 'B2',
              studio: 'B',
              vizId: 'B2',
              title: 'Memory Stability (S90) & Half-Life (t50 = 9S) Cohorts',
              summaryMetrics: Object.fromEntries(cohortRows.map((r) => [r.label, r.count])),
              sampleSize: cohortRows.reduce((s, r) => s + r.count, 0),
              provenance: 'recorded',
              confidenceNote: 'Strictly computed from active non-deprecated facet stabilities.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B2 · Stability Cohorts ({stabilityAxisMode === 's90' ? 'S90' : 't50 = 9S'})</h3>
              <p className="text-[11px] obs-muted">Toggle 90% stability vs true 50% memory half-life axis</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeStabilityAxis(stabilityAxisMode === 's90' ? 'half_life_50' : 's90');
                }}
                className="obs-pill-tab !py-0.5 !px-2 !text-[10px]"
              >
                {stabilityAxisMode === 's90' ? 'Show t50 (9S)' : 'Show S90'}
              </button>
              <span className="obs-viz-badge tier-m1">M1</span>
            </div>
          </div>
          <div className="space-y-2.5 pt-1">
            {cohortRows.map((r) => (
              <div key={r.label} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span>{r.label}</span>
                  <span>{r.count}</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(r.count / totalCohort) * 100}%`, backgroundColor: r.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* B3: Dual 30-Day Forecast (N_due vs mu_recall + 90% Credible Band) */}
        <article
          className={cardClass('B3', true)}
          onClick={() =>
            onFocus({
              focusId: 'B3',
              studio: 'B',
              vizId: 'B3',
              title: 'Dual 30-Day Forecast: Due Workload vs Unreviewed Recall Pool',
              summaryMetrics: {
                DueToday: snapshot.dualForecast30d[0]?.dueCount ?? 0,
                DueDay30: snapshot.dualForecast30d.at(-1)?.dueCount ?? 0,
                ExpectedRecalledDay30: snapshot.dualForecast30d.at(-1)?.expectedRecalled ?? 0,
                Calibration: snapshot.validation.status,
              },
              sampleSize: snapshot.validation.sampleSize,
              provenance: snapshot.validation.status === 'validated_calibrated' ? 'recorded' : 'unvalidated_prior',
              confidenceNote: snapshot.validation.statusReason,
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B3 · Dual 30-Day Forecast (N_due vs μ_recall)</h3>
              <p className="text-[11px] obs-muted">Amber dashed = threshold-crossing due reviews · Emerald band = expected recalled pool (90% cluster-correlated CI)</p>
            </div>
            <span className={`obs-viz-badge ${snapshot.validation.status === 'validated_calibrated' ? 'tier-m1' : 'tier-m3'}`}>
              {snapshot.validation.status === 'validated_calibrated' ? 'Validated' : `Prior · n=${snapshot.validation.sampleSize}/30`}
            </span>
          </div>
          <DualForecastChartSvg points={snapshot.dualForecast30d} />
          <div className="text-[11px] font-mono obs-muted mt-1">{snapshot.validation.statusReason}</div>
        </article>

        {/* B4: Cohort Migration Matrix */}
        <article
          className={cardClass('B4')}
          onClick={() =>
            onFocus({
              focusId: 'B4',
              studio: 'B',
              vizId: 'B4',
              title: 'Stability Cohort Migration Matrix',
              summaryMetrics: snapshot.studioB.cohortMigration,
              sampleSize:
                snapshot.studioB.cohortMigration.promotedCount +
                snapshot.studioB.cohortMigration.stableCount +
                snapshot.studioB.cohortMigration.lapsedCount,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B4 · Cohort Migration Flow</h3>
              <p className="text-[11px] obs-muted">Stability promotions vs lapses across recorded reviews</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
              <div className="text-[10px] text-emerald-300">PROMOTED</div>
              <div className="text-xl font-bold">{snapshot.studioB.cohortMigration.promotedCount}</div>
            </div>
            <div className="rounded-xl bg-sky-500/10 border border-sky-500/25 p-3">
              <div className="text-[10px] text-sky-300">HELD STEADY</div>
              <div className="text-xl font-bold">{snapshot.studioB.cohortMigration.stableCount}</div>
            </div>
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3">
              <div className="text-[10px] text-rose-300">LAPSED</div>
              <div className="text-xl font-bold">{snapshot.studioB.cohortMigration.lapsedCount}</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
              <div className="text-[10px] obs-muted">NEWLY TRACKED</div>
              <div className="text-xl font-bold">{snapshot.studioB.cohortMigration.newlyTrackedCount}</div>
            </div>
          </div>
        </article>

        {/* B5: Post-Lapse Survival & Chronic Leech Detector */}
        <article
          className={cardClass('B5')}
          onClick={() =>
            onFocus({
              focusId: 'B5',
              studio: 'B',
              vizId: 'B5',
              title: 'Post-Lapse Survival & Chronic Leech Detector',
              summaryMetrics: {
                ChronicLeeches: snapshot.studioB.leeches.length,
                FirstLapseSurvival: `${Math.round((snapshot.studioB.postLapseSurvival[0]?.wilson.rate ?? 0) * 100)}%`,
              },
              sampleSize: snapshot.studioB.postLapseSurvival.reduce((s, r) => s + r.wilson.total, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B5 · Post-Lapse Recovery &amp; Leeches</h3>
              <p className="text-[11px] obs-muted">Relearn survival + highest-friction items needing intervention</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <WilsonBarList
            rows={snapshot.studioB.postLapseSurvival.map((r) => ({
              label: r.lapseBucket,
              wilson: r.wilson,
              accentHex: '#f59e0b',
            }))}
          />
          {snapshot.studioB.leeches.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex flex-wrap gap-1.5">
              {snapshot.studioB.leeches.slice(0, 5).map((l) => (
                <button
                  key={l.uri}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLaunch(l.target);
                  }}
                  className="px-2 py-1 rounded-lg bg-rose-500/12 border border-rose-500/30 text-[11px] text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                >
                  {l.label} · {l.lapses}x
                </button>
              ))}
            </div>
          )}
        </article>

        {/* B6: Delayed Survival at 18h / 7d / 30d / 90d+ (Wilson 90% CI) */}
        <article
          className={cardClass('B6')}
          onClick={() =>
            onFocus({
              focusId: 'B6',
              studio: 'B',
              vizId: 'B6',
              title: 'Delayed Retrieval Survival (18h / 7d / 30d / 90d+)',
              summaryMetrics: {
                '18h-7d': `${snapshot.delayedSurvival.h18To7d.passed}/${snapshot.delayedSurvival.h18To7d.total}`,
                '7d-30d': `${snapshot.delayedSurvival.d7To30d.passed}/${snapshot.delayedSurvival.d7To30d.total}`,
                '30d-90d': `${snapshot.delayedSurvival.d30To90d.passed}/${snapshot.delayedSurvival.d30To90d.total}`,
                '90d+': `${snapshot.delayedSurvival.d90Plus.passed}/${snapshot.delayedSurvival.d90Plus.total}`,
              },
              sampleSize:
                snapshot.delayedSurvival.h18To7d.total +
                snapshot.delayedSurvival.d7To30d.total +
                snapshot.delayedSurvival.d30To90d.total +
                snapshot.delayedSurvival.d90Plus.total,
              provenance: 'recorded',
              confidenceNote: 'Includes failed delayed retrievals; bins with n < 5 are dimmed as sparse.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B6 · Delayed Retrieval Survival</h3>
              <p className="text-[11px] obs-muted">Observed pass rates across real elapsed gaps with Wilson 90% CI</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <WilsonBarList
            rows={[
              { label: '18h - 7d', wilson: snapshot.delayedSurvival.h18To7d, accentHex: '#38bdf8' },
              { label: '7d - 30d', wilson: snapshot.delayedSurvival.d7To30d, accentHex: '#34d399' },
              { label: '30d - 90d', wilson: snapshot.delayedSurvival.d30To90d, accentHex: '#c084fc' },
              { label: '90d+ Archive', wilson: snapshot.delayedSurvival.d90Plus, accentHex: '#f5d076' },
            ]}
          />
        </article>

        {/* B7: Predicted vs Observed Recall Calibration Diagram */}
        <article
          className={cardClass('B7')}
          onClick={() =>
            onFocus({
              focusId: 'B7',
              studio: 'B',
              vizId: 'B7',
              title: 'Predicted vs Observed Recall Calibration',
              summaryMetrics: {
                Brier: snapshot.validation.brierScore ?? 'N/A',
                BSS: snapshot.validation.brierSkillScore ?? 'N/A',
                ECE: snapshot.validation.expectedCalibrationError ?? 'N/A',
                CandidateW05Brier: snapshot.validation.candidateW05BrierScore ?? 'N/A',
              },
              sampleSize: snapshot.validation.sampleSize,
              provenance: snapshot.validation.status === 'validated_calibrated' ? 'recorded' : 'unvalidated_prior',
              confidenceNote: snapshot.validation.statusReason,
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B7 · Calibration Reliability Plot</h3>
              <p className="text-[11px] obs-muted">Brier, BSS, Log-Loss, ECE &amp; w=-1.0 vs w=-0.5 test</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="flex items-center gap-4">
            <CalibrationReliabilitySvg bins={snapshot.validation.reliabilityBins} />
            <div className="text-xs font-mono space-y-1.5 flex-1">
              <div>Brier: <strong>{snapshot.validation.brierScore ?? '—'}</strong></div>
              <div>BSS: <strong>{snapshot.validation.brierSkillScore ?? '—'}</strong></div>
              <div>ECE: <strong>{snapshot.validation.expectedCalibrationError ?? '—'}</strong></div>
              <div>w=-0.5 Brier: <strong>{snapshot.validation.candidateW05BrierScore ?? '—'}</strong></div>
              <div className="text-[10px] obs-muted">ρ_day = {snapshot.validation.estimatedClusterRho}</div>
            </div>
          </div>
        </article>

        {/* B8: Kintsugi Genealogies & Spacing Efficiency Frontier */}
        <article
          className={cardClass('B8', true)}
          onClick={() =>
            onFocus({
              focusId: 'B8',
              studio: 'B',
              vizId: 'B8',
              title: 'Kintsugi Mistake-to-Mastery Genealogies & Spacing Frontier',
              summaryMetrics: {
                KintsugiRepaired: snapshot.studioB.kintsugiGenealogies.length,
                SpacingObs: snapshot.studioB.spacingEfficiency.reduce((s, x) => s + x.count, 0),
              },
              sampleSize: snapshot.studioB.kintsugiGenealogies.length,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">B8 · Kintsugi Genealogies &amp; Spacing Efficiency Frontier</h3>
              <p className="text-[11px] obs-muted">Struggling kanji forged into 14d+ durability + empirical ΔS gain across pre-review R bins</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase obs-muted">Kintsugi Repaired Kanji</div>
              {snapshot.studioB.kintsugiGenealogies.length === 0 ? (
                <p className="text-xs obs-muted">Recover previously missed kanji to 14d+ stability to record Kintsugi gold veins.</p>
              ) : (
                snapshot.studioB.kintsugiGenealogies.map((k) => (
                  <button
                    key={k.uri}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDossier(k.uri, k.label);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs hover:bg-amber-500/18 cursor-pointer"
                  >
                    <span className="font-semibold text-amber-200">{k.label}</span>
                    <span className="font-mono text-[11px]">{k.priorMisses} misses → S90 {k.currentS90}d</span>
                  </button>
                ))
              )}
            </div>
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase obs-muted">Empirical ΔS Gain by Pre-Review R</div>
              {snapshot.studioB.spacingEfficiency.map((sp) => (
                <div key={sp.rBin} className="flex items-center justify-between text-xs font-mono">
                  <span>{sp.rBin}</span>
                  <span>+{sp.meanStabilityGain}d avg (n={sp.count})</span>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // STUDIO C · VOCABULARY INTELLIGENCE (C1-C7)
  // =========================================================================
  if (studio === 'C') {
    const f = snapshot.studioC.lexicalFunnel;
    const fMax = Math.max(1, f.encountered);
    return (
      <div className="obs-studio-grid" data-testid="observatory-studio-C">
        {/* C1: 4-Stage Lexical Funnel */}
        <article
          className={cardClass('C1')}
          onClick={() =>
            onFocus({
              focusId: 'C1',
              studio: 'C',
              vizId: 'C1',
              title: 'Four-Stage Lexical Consolidation Funnel',
              summaryMetrics: f,
              sampleSize: f.encountered,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">C1 · Four-Stage Lexical Funnel</h3>
              <p className="text-[11px] obs-muted">Encountered → Recalled → Actively Used → Consolidated</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="space-y-2.5">
            {[
              { label: 'Encountered', val: f.encountered, color: '#94a3b8' },
              { label: 'Recalled', val: f.recalled, color: '#38bdf8' },
              { label: 'Actively Used', val: f.activelyUsed, color: '#a78bfa' },
              { label: 'Consolidated (14d+)', val: f.consolidated, color: '#34d399' },
            ].map((step) => (
              <div key={step.label} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span>{step.label}</span>
                  <span>{step.val}</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${(step.val / fMax) * 100}%`, backgroundColor: step.color }} />
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* C2: Vocab by Domain & Register */}
        <article
          className={cardClass('C2')}
          onClick={() =>
            onFocus({
              focusId: 'C2',
              studio: 'C',
              vizId: 'C2',
              title: 'Vocabulary by Register & Domain',
              summaryMetrics: Object.fromEntries(snapshot.studioC.byDomainAndRegister.map((d) => [d.label, d.count])),
              sampleSize: snapshot.studioC.byDomainAndRegister.reduce((s, d) => s + d.count, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">C2 · Vocabulary by Domain &amp; Register</h3>
              <p className="text-[11px] obs-muted">Distribution across daily, news/formal, media, and Forge compounds</p>
            </div>
            <span className="obs-viz-badge tier-m2">M2</span>
          </div>
          <div className="space-y-2">
            {snapshot.studioC.byDomainAndRegister.map((row) => (
              <div key={row.label} className="flex items-center justify-between text-xs rounded-lg bg-white/[0.03] px-3 py-2">
                <span>{row.label}</span>
                <span className="font-mono text-[#7dd3fc]">{row.count} ({row.consolidated} consol)</span>
              </div>
            ))}
          </div>
        </article>

        {/* C3: Active vs Receptive Vocabulary Gap Matrix */}
        <article
          className={cardClass('C3')}
          onClick={() =>
            onFocus({
              focusId: 'C3',
              studio: 'C',
              vizId: 'C3',
              title: 'Active vs Receptive Vocabulary Gap Matrix',
              summaryMetrics: { ReceptiveOnlySpecimens: snapshot.studioC.activeVsReceptiveGaps.length },
              sampleSize: snapshot.studioC.activeVsReceptiveGaps.length,
              provenance: 'recorded',
              recommendedAction: {
                label: 'Drill Field Archive Production',
                reason: 'Converts passive recognition into active recall.',
                target: { kind: 'field_archive', tab: 'study' },
              },
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">C3 · Active vs Receptive Gap</h3>
              <p className="text-[11px] obs-muted">Collected words still awaiting repeated productive recall</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          {snapshot.studioC.activeVsReceptiveGaps.length === 0 ? (
            <p className="text-xs obs-muted py-4">Zero unpracticed Field Archive backlog right now.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {snapshot.studioC.activeVsReceptiveGaps.map((g) => (
                <button
                  key={g.uri}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenDossier(g.uri, `${g.surface} (${g.meaning})`);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.1] text-xs hover:border-[#38bdf8]/50 cursor-pointer"
                >
                  <span className="font-[var(--font-jp)] font-semibold mr-1.5" lang="ja">{g.surface}</span>
                  <span className="obs-muted">{g.meaning}</span>
                </button>
              ))}
            </div>
          )}
        </article>

        {/* C4: Known-Word & Kanji Coverage Estimator (M1 + M3 Honesty Flag) */}
        <article
          className={cardClass('C4')}
          onClick={() =>
            onFocus({
              focusId: 'C4',
              studio: 'C',
              vizId: 'C4',
              title: 'Known-Kanji Print & Immersion Coverage Estimator',
              summaryMetrics: {
                KanjiPrintCoverage: `${snapshot.studioC.coverageEstimator.kanjiPrintCoveragePct}%`,
                ImmersionCatalogKnown: `${snapshot.studioC.coverageEstimator.immersionCatalogKnownKanjiPct}%`,
                KnownKanji: snapshot.studioC.coverageEstimator.knownKanjiCount,
              },
              sampleSize: snapshot.studioC.coverageEstimator.knownKanjiCount,
              provenance: 'recorded',
              confidenceNote: snapshot.studioC.coverageEstimator.externalCorpusFlag,
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">C4 · Kanji &amp; Immersion Coverage</h3>
              <p className="text-[11px] obs-muted">Zipf-weighted print kanji &amp; Kurogane Immersion coverage</p>
            </div>
            <span className="obs-viz-badge tier-m3">M1 + M3 Flag</span>
          </div>
          <div className="grid grid-cols-2 gap-3 font-mono mb-2.5">
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
              <div className="text-[10px] obs-muted">ZIPF KANJI PRINT</div>
              <div className="text-2xl font-bold text-[#38bdf8]">{snapshot.studioC.coverageEstimator.kanjiPrintCoveragePct}%</div>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
              <div className="text-[10px] obs-muted">IMMERSION CATALOG</div>
              <div className="text-2xl font-bold text-[#34d399]">{snapshot.studioC.coverageEstimator.immersionCatalogKnownKanjiPct}%</div>
            </div>
          </div>
          <div className="rounded-xl bg-white/[0.025] border border-white/[0.08] p-2.5 mb-2.5 space-y-1.5" data-testid="observatory-c4-sense-bands">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] obs-muted">
              <span>Living Sense 2.0 Bands</span>
              <span>{snapshot.studioC.senseCurriculum.verifiedClean}/{snapshot.studioC.senseCurriculum.totalCurated} verified · {snapshot.studioC.senseCurriculum.kanaOnlyVerified}/{snapshot.studioC.senseCurriculum.kanaOnlyTotal} kana-only</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10.5px]">
              {snapshot.studioC.senseCurriculum.byBand.map((b) => (
                <div key={b.band} className="rounded-lg bg-black/50 border border-white/[0.06] px-2 py-1">
                  <div className="text-[9.5px] obs-muted uppercase">{b.band.replace('_', ' ')}</div>
                  <div className="text-white font-semibold">{b.verified}/{b.total}</div>
                </div>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-amber-300/90 leading-relaxed">
            [M3 Honesty] {snapshot.studioC.coverageEstimator.externalCorpusFlag}
          </p>
        </article>

        {/* C5: Word-Family & Compound Network Graph */}
        <article
          className={cardClass('C5')}
          onClick={() =>
            onFocus({
              focusId: 'C5',
              studio: 'C',
              vizId: 'C5',
              title: 'Word-Family & Compound Network Graph',
              summaryMetrics: {
                Nodes: snapshot.studioC.compoundNetwork.nodes.length,
                Edges: snapshot.studioC.compoundNetwork.edges.length,
              },
              sampleSize: snapshot.studioC.compoundNetwork.nodes.length,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">C5 · Compound &amp; Word-Family Graph</h3>
              <p className="text-[11px] obs-muted">Click any kanji node to open its Forensic Dossier</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <CompoundNetworkSvg
            nodes={snapshot.studioC.compoundNetwork.nodes}
            edges={snapshot.studioC.compoundNetwork.edges}
            onSelectNode={(uri) => onOpenDossier(uri, uri)}
          />
        </article>

        {/* C6 & C7: Confused Words + Field Archive Source Survival */}
        <article
          className={cardClass('C6_C7')}
          onClick={() =>
            onFocus({
              focusId: 'C6_C7',
              studio: 'C',
              vizId: 'C6 / C7',
              title: 'Confused Words & Field Archive Source Survival',
              summaryMetrics: {
                ConfusedWordPairs: snapshot.studioC.confusedWords.length,
                FieldArchiveSources: snapshot.studioC.fieldArchiveBySource.length,
              },
              sampleSize: snapshot.studioC.fieldArchiveBySource.reduce((s, r) => s + r.total, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">C6 · Confused Words &amp; C7 · Field Archive Sources</h3>
              <p className="text-[11px] obs-muted">Homophone/synonym pairs + harvest survival by real-world channel</p>
            </div>
            <span className="obs-viz-badge tier-m2">M1 + M2</span>
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase obs-muted">C7 · Field Archive Channels</div>
              {snapshot.studioC.fieldArchiveBySource.length === 0 ? (
                <p className="text-xs obs-muted">Harvest headlines, X posts, or articles in Field Archive to track source survival.</p>
              ) : (
                snapshot.studioC.fieldArchiveBySource.map((s) => (
                  <div key={s.source} className="flex justify-between text-xs font-mono bg-white/[0.03] px-2.5 py-1.5 rounded-lg">
                    <span>{s.source}</span>
                    <span>{s.total} total · {s.consolidated} durable · {s.due} due</span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase obs-muted">C6 · Logged Near-Synonym / Homophone Confusions</div>
              {snapshot.studioC.confusedWords.length === 0 ? (
                <p className="text-xs obs-muted">No lexical confusion pairs logged yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.studioC.confusedWords.map((cw) => (
                    <span key={cw.pair} className="px-2 py-0.5 rounded bg-rose-500/12 border border-rose-500/25 text-[11px] font-mono">
                      {cw.pair} ({cw.count}x)
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // STUDIO D · KANJI INTELLIGENCE (D1-D7)
  // =========================================================================
  return (
    <div className="obs-studio-grid" data-testid="observatory-studio-D">
      {/* D1: Seven-Stage Coverage & Durability Matrix */}
      <article
        className={cardClass('D1', true)}
        onClick={() =>
          onFocus({
            focusId: 'D1',
            studio: 'D',
            vizId: 'D1',
            title: 'Seven-Stage 2,227-Kanji Coverage & Durability Matrix',
            summaryMetrics: Object.fromEntries(
              snapshot.studioD.stageMatrix.map((r) => [r.shortCode, `${r.activeSeen}/${r.total} active`])
            ),
            sampleSize: snapshot.studioD.stageMatrix.reduce((s, r) => s + r.activeSeen, 0),
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">D1 · Seven-Stage Kanji Coverage &amp; Durability Matrix (2,227)</h3>
            <p className="text-[11px] obs-muted">Active seen · Hiragana readings · Blind Fude · 30d+ Durable · Kiwami Sealed</p>
          </div>
          <span className="obs-viz-badge tier-m1">M1</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono">
            <thead>
              <tr className="text-left obs-muted border-b border-white/[0.08]">
                <th className="py-1.5">Stage</th>
                <th className="py-1.5 text-right">Active</th>
                <th className="py-1.5 text-right">Readings</th>
                <th className="py-1.5 text-right">Blind 筆</th>
                <th className="py-1.5 text-right">30d+</th>
                <th className="py-1.5 text-right">Kiwami 極</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.studioD.stageMatrix.map((row) => (
                <tr key={row.stage} className="border-b border-white/[0.04]">
                  <td className="py-2 font-sans font-medium" style={{ color: row.accentHex }}>
                    {row.shortCode} · {row.title}
                  </td>
                  <td className="py-2 text-right">{row.activeSeen}/{row.total}</td>
                  <td className="py-2 text-right text-[#a78bfa]">{row.readingCovered}</td>
                  <td className="py-2 text-right text-[#fb7185]">{row.blindWritten}</td>
                  <td className="py-2 text-right text-[#34d399]">{row.durable30d}</td>
                  <td className="py-2 text-right text-[#f5d076]">{row.kiwamiSealed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {/* D2: Meaning x Reading x Orthography Asymmetry Map */}
      <article
        className={cardClass('D2')}
        onClick={() =>
          onFocus({
            focusId: 'D2',
            studio: 'D',
            vizId: 'D2',
            title: 'Meaning × Reading × Orthography Mastery Asymmetry',
            summaryMetrics: {
              EnglishCrutch: snapshot.studioD.asymmetry.englishCrutchCount,
              ReadOnlyNoFude: snapshot.studioD.asymmetry.readOnlyNoWritingCount,
              NoContext: snapshot.studioD.asymmetry.isolatedNoContextCount,
              Balanced: snapshot.studioD.asymmetry.balancedCount,
            },
            sampleSize:
              snapshot.studioD.asymmetry.englishCrutchCount +
              snapshot.studioD.asymmetry.readOnlyNoWritingCount +
              snapshot.studioD.asymmetry.balancedCount,
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">D2 · Skill Asymmetry Map</h3>
            <p className="text-[11px] obs-muted">Exposes English-crutch &amp; unwritten kanji imbalances</p>
          </div>
          <span className="obs-viz-badge tier-m1">M1</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3">
            <div className="text-[10px] text-amber-300">ENGLISH CRUTCH</div>
            <div className="text-xl font-bold">{snapshot.studioD.asymmetry.englishCrutchCount}</div>
          </div>
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3">
            <div className="text-[10px] text-rose-300">NO BLIND FUDE</div>
            <div className="text-xl font-bold">{snapshot.studioD.asymmetry.readOnlyNoWritingCount}</div>
          </div>
          <div className="rounded-xl bg-sky-500/10 border border-sky-500/25 p-3">
            <div className="text-[10px] text-sky-300">ISOLATED (NO CTX)</div>
            <div className="text-xl font-bold">{snapshot.studioD.asymmetry.isolatedNoContextCount}</div>
          </div>
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
            <div className="text-[10px] text-emerald-300">BALANCED</div>
            <div className="text-xl font-bold">{snapshot.studioD.asymmetry.balancedCount}</div>
          </div>
        </div>
      </article>

      {/* D3 & D4: On'yomi vs Kun'yomi + Stroke Geometry Error Matrix */}
      <article
        className={cardClass('D3_D4')}
        onClick={() =>
          onFocus({
            focusId: 'D3_D4',
            studio: 'D',
            vizId: 'D3 / D4',
            title: "On'yomi vs Kun'yomi Coverage & Fude Stroke Weakness Matrix",
            summaryMetrics: {
              Kun: `${snapshot.studioD.onyomiVsKunyomi.kunProved}/${snapshot.studioD.onyomiVsKunyomi.kunTotal}`,
              On: `${snapshot.studioD.onyomiVsKunyomi.onProved}/${snapshot.studioD.onyomiVsKunyomi.onTotal}`,
              BackwardsStrokes: snapshot.studioD.strokeErrors.backwards,
              WrongOrder: snapshot.studioD.strokeErrors.wrongOrder,
              WrongShape: snapshot.studioD.strokeErrors.wrongShape,
            },
            sampleSize: snapshot.studioD.strokeErrors.totalSessions + snapshot.studioD.onyomiVsKunyomi.kunProved,
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">D3 · On/Kun Readings &amp; D4 · Stroke Errors</h3>
            <p className="text-[11px] obs-muted">Kun/On balance + KanjiVG stroke failure breakdown</p>
          </div>
          <span className="obs-viz-badge tier-m2">M2</span>
        </div>
        <div className="space-y-3 text-xs font-mono">
          <div className="flex justify-between">
            <span>Kun'yomi Proved</span>
            <span className="text-[#a78bfa]">{snapshot.studioD.onyomiVsKunyomi.kunProved} / {snapshot.studioD.onyomiVsKunyomi.kunTotal}</span>
          </div>
          <div className="flex justify-between">
            <span>On'yomi Proved</span>
            <span className="text-[#38bdf8]">{snapshot.studioD.onyomiVsKunyomi.onProved} / {snapshot.studioD.onyomiVsKunyomi.onTotal}</span>
          </div>
          <div className="pt-2 border-t border-white/[0.08] grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-white/[0.03] p-2">
              <div className="text-sm font-bold text-rose-300">{snapshot.studioD.strokeErrors.backwards}</div>
              <div className="text-[9px] obs-muted">BACKWARDS</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] p-2">
              <div className="text-sm font-bold text-amber-300">{snapshot.studioD.strokeErrors.wrongOrder}</div>
              <div className="text-[9px] obs-muted">ORDER</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] p-2">
              <div className="text-sm font-bold text-sky-300">{snapshot.studioD.strokeErrors.wrongShape}</div>
              <div className="text-[9px] obs-muted">SHAPE</div>
            </div>
          </div>
        </div>
      </article>

      {/* D5: Visual-Twin Confusion-Pair Network */}
      <article
        className={cardClass('D5')}
        onClick={() =>
          onFocus({
            focusId: 'D5',
            studio: 'D',
            vizId: 'D5',
            title: 'Kanji Visual-Twin Confusion-Pair Network',
            summaryMetrics: {
              TrackedPairs: snapshot.studioD.visualTwinPairs.length,
              Resolved: snapshot.studioD.visualTwinPairs.filter((t) => t.resolved).length,
            },
            sampleSize: snapshot.studioD.visualTwinPairs.reduce((s, t) => s + t.count, 0),
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">D5 · Visual-Twin Confusion Pairs</h3>
            <p className="text-[11px] obs-muted">Look-alike traps (待↔持, 晴↔清) &amp; recovery status</p>
          </div>
          <span className="obs-viz-badge tier-m2">M2</span>
        </div>
        {snapshot.studioD.visualTwinPairs.length === 0 ? (
          <p className="text-xs obs-muted py-4">No visual-twin confusions logged yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {snapshot.studioD.visualTwinPairs.map((tw) => (
              <button
                key={`${tw.from}_${tw.to}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDossier(`kanji:${tw.from}`, `${tw.from} ↔ ${tw.to}`);
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                  tw.resolved
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/12 border-rose-500/35 text-rose-200'
                }`}
              >
                <span className="font-[var(--font-jp)] text-sm mr-1" lang="ja">{tw.from}↔{tw.to}</span>
                {tw.count}x {tw.resolved ? '✓' : ''}
              </button>
            ))}
          </div>
        )}
      </article>

      {/* D6 & D7: Blind Writing vs Context Trend + Per-Kanji Historical Dossiers */}
      <article
        className={cardClass('D6_D7')}
        onClick={() =>
          onFocus({
            focusId: 'D6_D7',
            studio: 'D',
            vizId: 'D6 / D7',
            title: 'Blind Handwriting vs Context & Per-Kanji Dossiers',
            summaryMetrics: {
              KanjiDossiersReady: snapshot.studioD.topKanjiDossiers.length,
              BlindPasses7d: snapshot.studioD.writingVsContextTrend.reduce((s, d) => s + d.blindPasses, 0),
            },
            sampleSize: snapshot.studioD.topKanjiDossiers.length,
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">D6 · Blind 筆 vs Context &amp; D7 · Kanji Dossiers</h3>
            <p className="text-[11px] obs-muted">Click any kanji tile to open its full chronological audit card</p>
          </div>
          <span className="obs-viz-badge tier-m1">M1</span>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {snapshot.studioD.topKanjiDossiers.length === 0 ? (
            <p className="col-span-6 text-xs obs-muted py-3">Practice kanji in Mode 1 or Fude Dojo to unlock per-kanji dossiers.</p>
          ) : (
            snapshot.studioD.topKanjiDossiers.map((k) => (
              <button
                key={k.char}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDossier(`kanji:${k.char}`, `${k.char} · ${k.meaning}`);
                }}
                className="rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] p-2 text-center cursor-pointer transition-colors"
              >
                <div className="font-[var(--font-kanji)] text-xl font-bold" lang="ja">{k.char}</div>
                <div className="text-[9px] font-mono text-[#7dd3fc]">{k.s90}d</div>
                {k.blind && <Sparkles className="w-2.5 h-2.5 mx-auto text-[#fb7185] mt-0.5" />}
              </button>
            ))
          )}
        </div>
      </article>
    </div>
  );
};
