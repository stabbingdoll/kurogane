import React, { useState } from 'react';
import { ArrowRight, Search, ShieldAlert } from 'lucide-react';
import {
  PORTFOLIO_FACET_IDS,
  type ActiveLaunchTarget,
  type AnalystFocusPacket,
  type ObservatoryStudioId,
} from '../../types/lifelongProfile';
import type { ObservatoryFullSnapshot } from '../../engine/observatoryAnalytics';
import { PORTFOLIO_FACET_META } from '../../engine/portfolioEngine';
import { ScatterPlotSvg, WilsonBarList } from './ObservatoryCharts';

interface StudiosEtoHProps {
  studio: Extract<ObservatoryStudioId, 'E' | 'F' | 'G' | 'H'>;
  snapshot: ObservatoryFullSnapshot;
  selectedFocusId: string | null;
  onFocus: (packet: AnalystFocusPacket) => void;
  onOpenDossier: (uri: string, label: string) => void;
  onLaunch: (target: ActiveLaunchTarget) => void;
}

export const ObservatoryStudiosEtoH: React.FC<StudiosEtoHProps> = ({
  studio,
  snapshot,
  selectedFocusId,
  onFocus,
  onOpenDossier,
  onLaunch,
}) => {
  const [dossierQuery, setDossierQuery] = useState('');

  const cardClass = (id: string, span2 = false) =>
    `obs-card is-clickable ${span2 ? 'obs-span-2' : ''} ${selectedFocusId === id ? 'is-selected' : ''}`;

  // =========================================================================
  // STUDIO E · GRAMMAR & NATURAL SENTENCE PRODUCTION (E1-E7)
  // =========================================================================
  if (studio === 'E') {
    const e = snapshot.studioE;
    return (
      <div className="obs-studio-grid" data-testid="observatory-studio-E">
        {/* E1: Grammar Construction & 18-Particle Contrast Mastery Matrix */}
        <article
          className={cardClass('E1', true)}
          onClick={() =>
            onFocus({
              focusId: 'E1',
              studio: 'E',
              vizId: 'E1',
              title: 'Grammar Construction & 18-Particle Contrast Matrix',
              summaryMetrics: {
                ParticlesSolved: `${e.particleMatrix.filter((p) => p.solved).length}/${e.particleMatrix.length}`,
                ActiveTraps: e.recurringTraps.filter((t) => !t.remediated).length,
              },
              sampleSize: e.particleMatrix.length,
              provenance: 'recorded',
              recommendedAction: {
                label: 'Open Grammar & Sentence Studio',
                reason: 'Targeted particle drills resolve recurring slot errors.',
                target: { kind: 'living', tab: 'grammar' },
              },
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">E1 · 18-Particle Contrast Mastery Matrix</h3>
              <p className="text-[11px] obs-muted">Mastered particle quizzes vs active confusion misses</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {e.particleMatrix.map((pm) => (
              <div
                key={pm.particle}
                className={`rounded-xl border p-2.5 text-center ${
                  pm.solved
                    ? 'bg-emerald-500/12 border-emerald-500/35'
                    : pm.misses > 0
                      ? 'bg-rose-500/12 border-rose-500/35'
                      : 'bg-white/[0.03] border-white/[0.08]'
                }`}
              >
                <div className="font-[var(--font-jp)] text-base font-bold" lang="ja">{pm.particle}</div>
                <div className="text-[10px] obs-muted truncate">{pm.role}</div>
                <div className="text-[9px] font-mono mt-0.5">
                  {pm.solved ? 'Verified' : pm.misses > 0 ? `${pm.misses} miss` : 'Unseen'}
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* E2: Recurring Mistakes & Verified Remediation Tracker */}
        <article
          className={cardClass('E2')}
          onClick={() =>
            onFocus({
              focusId: 'E2',
              studio: 'E',
              vizId: 'E2',
              title: 'Recurring Grammar Traps & Verified Remediation',
              summaryMetrics: {
                LoggedTraps: e.recurringTraps.length,
                Remediated: e.recurringTraps.filter((t) => t.remediated).length,
              },
              sampleSize: e.recurringTraps.reduce((s, t) => s + t.misses + t.recoveries, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">E2 · Grammar Remediation Tracker</h3>
              <p className="text-[11px] obs-muted">Requires ≥ 2 verified unaided recoveries per trap tag</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          {e.recurringTraps.length === 0 ? (
            <p className="text-xs obs-muted py-4">No active grammar traps recorded yet.</p>
          ) : (
            <div className="space-y-1.5">
              {e.recurringTraps.map((t) => (
                <div key={t.tag} className="flex items-center justify-between text-xs font-mono rounded-lg bg-white/[0.03] px-3 py-1.5">
                  <span>{t.tag}</span>
                  <span className={t.remediated ? 'text-emerald-300' : 'text-amber-300'}>
                    {t.recoveries} rec / {t.misses} miss {t.remediated ? '✓' : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* E3: Conjugation Accuracy Matrix */}
        <article
          className={cardClass('E3')}
          onClick={() =>
            onFocus({
              focusId: 'E3',
              studio: 'E',
              vizId: 'E3',
              title: 'Conjugation Accuracy Matrix (Word Class × Target Form)',
              summaryMetrics: { PopulatedCells: e.conjugationMatrix.length },
              sampleSize: e.conjugationMatrix.reduce((s, c) => s + c.total, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">E3 · Conjugation Accuracy Matrix</h3>
              <p className="text-[11px] obs-muted">Godan / Ichidan / Irregular / Adj × target forms (n &lt; 3 dimmed)</p>
            </div>
            <span className="obs-viz-badge tier-m2">M2</span>
          </div>
          {e.conjugationMatrix.length === 0 ? (
            <p className="text-xs obs-muted py-4">Complete Living Conjugation Lab or Verb contrasts to populate exact cells.</p>
          ) : (
            <div className="space-y-1.5">
              {e.conjugationMatrix.slice(0, 8).map((c) => (
                <div
                  key={`${c.wordClass}_${c.form}`}
                  className={`flex justify-between text-xs font-mono px-2.5 py-1.5 rounded-lg bg-white/[0.03] ${c.total < 3 ? 'opacity-60' : ''}`}
                >
                  <span>{c.wordClass} × {c.form}</span>
                  <span>{Math.round((c.passed / Math.max(1, c.total)) * 100)}% (n={c.total})</span>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* E4: Assisted vs Independent Production Trend */}
        <article
          className={cardClass('E4')}
          onClick={() =>
            onFocus({
              focusId: 'E4',
              studio: 'E',
              vizId: 'E4',
              title: 'Assisted (E1) vs Independent (E3/E5) Sentence Production',
              summaryMetrics: {
                Independent14d: e.assistedVsIndependent.reduce((s, d) => s + d.independent, 0),
                Assisted14d: e.assistedVsIndependent.reduce((s, d) => s + d.assisted, 0),
              },
              sampleSize: e.assistedVsIndependent.reduce((s, d) => s + d.independent + d.assisted, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">E4 · Scaffolding Weaning Trend</h3>
              <p className="text-[11px] obs-muted">14-day independent production (emerald) vs scaffolded drills (amber)</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="flex items-end gap-1.5 h-24 pt-2">
            {e.assistedVsIndependent.map((d) => {
              const tot = Math.max(1, d.independent + d.assisted);
              return (
                <div key={d.day} className="flex-1 flex flex-col justify-end h-full gap-0.5" title={`${d.day}: ${d.independent} solo, ${d.assisted} assisted`}>
                  <div className="rounded-t bg-[#34d399]" style={{ height: `${(d.independent / tot) * 80}%`, minHeight: d.independent > 0 ? 4 : 0 }} />
                  <div className="rounded-b bg-[#f59e0b]/75" style={{ height: `${(d.assisted / tot) * 80}%`, minHeight: d.assisted > 0 ? 3 : 0 }} />
                </div>
              );
            })}
          </div>
        </article>

        {/* E5: Complexity & Productive Diversity (M2 + M3 Gate) */}
        <article
          className={cardClass('E5')}
          onClick={() =>
            onFocus({
              focusId: 'E5',
              studio: 'E',
              vizId: 'E5',
              title: 'Sentence Complexity & Productive Lexical Diversity',
              summaryMetrics: {
                MeanTokens: e.complexity.meanTokenCount,
                MultiClause: e.complexity.multiClauseCount,
                OpenFreeform: `${e.complexity.openFreeformCount}/20`,
              },
              sampleSize: e.complexity.openFreeformCount,
              provenance: e.complexity.freeformUnlocked ? 'recorded' : 'm3_locked',
              confidenceNote: 'Open-ended MTLD/TTR diversity unlocks strictly at n >= 20 free_response compositions.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">E5 · Clause Complexity &amp; Diversity</h3>
              <p className="text-[11px] obs-muted">Separates Kumi tile assembly from spontaneous typed freeform</p>
            </div>
            <span className={`obs-viz-badge ${e.complexity.freeformUnlocked ? 'tier-m2' : 'tier-m3'}`}>
              {e.complexity.freeformUnlocked ? 'M2 Active' : 'M3 · Freeform Gate'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-center text-xs mb-2">
            <div className="rounded-lg bg-white/[0.03] p-2.5">
              <div className="text-lg font-bold">{e.complexity.meanTokenCount}</div>
              <div className="text-[9px] obs-muted">MEAN TOKENS</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] p-2.5">
              <div className="text-lg font-bold">{e.complexity.multiClauseCount}</div>
              <div className="text-[9px] obs-muted">MULTI-CLAUSE</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] p-2.5">
              <div className="text-lg font-bold">{e.complexity.openFreeformCount}/20</div>
              <div className="text-[9px] obs-muted">OPEN OUTPUT</div>
            </div>
          </div>
          {!e.complexity.freeformUnlocked && (
            <p className="text-[11px] text-amber-300/90">[M3] Spontaneous lexical richness unlocks once 20+ open typed responses are recorded.</p>
          )}
        </article>

        {/* E6 & E7: Register Coverage + Familiar vs Unseen Transfer Gap */}
        <article
          className={cardClass('E6_E7', true)}
          onClick={() =>
            onFocus({
              focusId: 'E6_E7',
              studio: 'E',
              vizId: 'E6 / E7',
              title: 'Register Coverage & Familiar vs Unseen Transfer Gap',
              summaryMetrics: {
                FamiliarRate: `${Math.round(e.familiarVsUnseen.familiarPassRate.rate * 100)}%`,
                UnseenTransfer: `${Math.round(e.familiarVsUnseen.unseenTransferRate.rate * 100)}%`,
              },
              sampleSize: e.familiarVsUnseen.familiarPassRate.total + e.familiarVsUnseen.unseenTransferRate.total,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">E6 · Register Coverage &amp; E7 · Familiar vs Unseen Transfer</h3>
              <p className="text-[11px] obs-muted">Polite / Casual / Formal coverage + novel-scenario generalization</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              {e.registerCoverage.map((r) => (
                <div key={r.register} className="flex justify-between text-xs font-mono bg-white/[0.03] px-3 py-1.5 rounded-lg">
                  <span>{r.register}</span>
                  <span className="text-[#34d399]">{r.completed} / {r.total} unaided</span>
                </div>
              ))}
            </div>
            <WilsonBarList
              rows={[
                { label: 'Familiar Route Drills', wilson: e.familiarVsUnseen.familiarPassRate, accentHex: '#38bdf8' },
                { label: 'Unseen New-Scene Transfer (E5)', wilson: e.familiarVsUnseen.unseenTransferRate, accentHex: '#fb7185' },
              ]}
            />
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // STUDIO F · READING, IMMERSION & COMPREHENSION (F1-F6)
  // =========================================================================
  if (studio === 'F') {
    const f = snapshot.studioF;
    return (
      <div className="obs-studio-grid" data-testid="observatory-studio-F">
        {/* F1: Comprehension by Channel (with K=3 33% Chance Baseline) */}
        <article
          className={cardClass('F1', true)}
          onClick={() =>
            onFocus({
              focusId: 'F1',
              studio: 'F',
              vizId: 'F1',
              title: 'Immersion Comprehension Accuracy by Media Channel',
              summaryMetrics: Object.fromEntries(
                f.byChannel.map((c) => [c.channel, `${c.unaided}/${c.completed} unaided (total ${c.total})`])
              ),
              sampleSize: f.unaidedVsAssisted.totalRead,
              provenance: 'recorded',
              confidenceNote: 'K=3 Immersion checks carry a 33% chance floor, marked explicitly.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">F1 · Comprehension by Channel (X / LINE / News / Anime)</h3>
              <p className="text-[11px] obs-muted">Unaided pass rate with Wilson 90% CI · K=3 guessing floor = 33%</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {f.byChannel.map((ch) => (
              <div key={ch.channel} className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold">
                    <span className="font-[var(--font-jp)] text-[#7dd3fc] mr-1.5" lang="ja">{ch.jpLabel}</span>
                    {ch.channel}
                  </span>
                  <span className="font-mono text-[11px] obs-muted">{ch.completed}/{ch.total} read</span>
                </div>
                <WilsonBarList rows={[{ label: 'Unaided Rate', wilson: ch.wilson, accentHex: '#34d399' }]} />
              </div>
            ))}
          </div>
        </article>

        {/* F2: Reading Pace vs Accuracy Scatter */}
        <article
          className={cardClass('F2')}
          onClick={() =>
            onFocus({
              focusId: 'F2',
              studio: 'F',
              vizId: 'F2',
              title: 'Reading Pace (Chars/Min) vs Comprehension Accuracy',
              summaryMetrics: {
                MeasuredReads: f.paceVsAccuracy.length,
                UnmeasuredHistorical: f.unmeasuredPaceReadsCount,
              },
              sampleSize: f.paceVsAccuracy.length,
              provenance: 'recorded',
              confidenceNote:
                f.paceVsAccuracy.length === 0
                  ? 'No timed immersion readings recorded yet. Historical reads without timing are not fabricated.'
                  : 'Derived from real foreground immersion reading durations (>= 0.5s).',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">F2 · Reading Pace vs Accuracy</h3>
              <p className="text-[11px] obs-muted">Engaged foreground chars/min vs comprehension outcome</p>
            </div>
            <span className="obs-viz-badge tier-m2">M2</span>
          </div>
          {f.paceVsAccuracy.length > 0 ? (
            <ScatterPlotSvg
              points={f.paceVsAccuracy.map((p) => ({
                x: p.charsPerMin,
                y: p.accuracyPct,
                label: p.label,
                color: p.accuracyPct >= 80 ? '#34d399' : p.assisted ? '#f59e0b' : '#fb7185',
              }))}
              xLabel="Chars / Engaged Min"
              yLabel="Acc %"
              xMax={600}
              yMax={100}
              midX={220}
              midY={70}
            />
          ) : (
            <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 text-xs obs-muted">
              No timed reading telemetry recorded yet. Complete an Immersion encounter to plot real chars/min vs comprehension.
            </div>
          )}
          {f.unmeasuredPaceReadsCount > 0 && (
            <p className="text-[10px] font-mono obs-muted mt-2">
              {f.unmeasuredPaceReadsCount} prior read{f.unmeasuredPaceReadsCount === 1 ? '' : 's'} lacked timing diagnostics (excluded, not estimated).
            </p>
          )}
        </article>

        {/* F3 & F4: i+1 Density Curve + Japanese-Only vs Assisted Trend */}
        <article
          className={cardClass('F3_F4')}
          onClick={() =>
            onFocus({
              focusId: 'F3_F4',
              studio: 'F',
              vizId: 'F3 / F4',
              title: 'i+1 Unknown Density Curve & Japanese-Only Independence',
              summaryMetrics: {
                UnaidedReads: f.unaidedVsAssisted.unaided,
                AssistedReads: f.unaidedVsAssisted.assisted,
                MeasuredLookups: f.lookupSampleCount > 0 ? f.totalMeasuredLookups : 'No data',
              },
              sampleSize: f.unaidedVsAssisted.totalRead,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">F3 · i+1 Density &amp; F4 · Unaided Ratio</h3>
              <p className="text-[11px] obs-muted">Accuracy by unknown kanji % + tap-lookup density + Japanese-only ratio</p>
            </div>
            <span className="obs-viz-badge tier-m2">M1 + M2</span>
          </div>
          <div className="space-y-2 text-xs font-mono">
            {f.iPlusOneCurve.map((b) => (
              <div key={b.unknownBand} className="flex justify-between gap-2 bg-white/[0.03] px-3 py-1.5 rounded-lg">
                <span>{b.unknownBand}</span>
                {b.count === 0 ? (
                  <span className="obs-muted">No data (n=0)</span>
                ) : (
                  <span>
                    {b.accuracyPct !== null ? `${b.accuracyPct}% unaided` : 'No data'} ·{' '}
                    {b.lookupsPer100 !== null ? `${b.lookupsPer100} lookups/100c` : 'lookups unrecorded'} (n={b.count})
                  </span>
                )}
              </div>
            ))}
            {f.unmeasuredDensityCount > 0 && (
              <div className="text-[10px] obs-muted px-1">
                {f.unmeasuredDensityCount} read{f.unmeasuredDensityCount === 1 ? '' : 's'} without kanji-density telemetry (not guessed).
              </div>
            )}
            <div className="pt-2 border-t border-white/[0.07] flex justify-between">
              <span className="text-emerald-300">Japanese-Only: {f.unaidedVsAssisted.unaided}</span>
              <span className="text-amber-300">Furigana / EN Assisted: {f.unaidedVsAssisted.assisted}</span>
            </div>
          </div>
        </article>

        {/* F5: Inference, Discourse Cohesion & Author Intent [M3 Honesty Gate] */}
        <article
          className={cardClass('F5')}
          onClick={() =>
            onFocus({
              focusId: 'F5',
              studio: 'F',
              vizId: 'F5',
              title: 'Inference, Discourse Cohesion & Author-Intent Subskills',
              summaryMetrics: { Unlocked: f.f5Subskills.unlocked ? 'Yes' : 'Withheld [M3]' },
              sampleSize: f.f5Subskills.subskills.reduce((s, x) => s + x.wilson.total, 0),
              provenance: f.f5Subskills.unlocked ? 'recorded' : 'm3_locked',
              confidenceNote: f.f5Subskills.note,
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">F5 · Inference &amp; Discourse Subskills</h3>
              <p className="text-[11px] obs-muted">Implicit stance, irony, argument structure &amp; cohesion</p>
            </div>
            <span className="obs-viz-badge tier-m3">M3 Gate</span>
          </div>
          {f.f5Subskills.unlocked ? (
            <WilsonBarList rows={f.f5Subskills.subskills.map((s) => ({ label: s.name, wilson: s.wilson, accentHex: '#c084fc' }))} />
          ) : (
            <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 p-3 text-xs text-amber-200/90 space-y-1">
              <div className="font-semibold flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5" /> Scientific Honesty Gate Active</div>
              <p className="text-[11px] opacity-90">{f.f5Subskills.note}</p>
            </div>
          )}
        </article>

        {/* F6: Long-Form Reading Endurance [M3 Honesty Gate] */}
        <article
          className={cardClass('F6')}
          onClick={() =>
            onFocus({
              focusId: 'F6',
              studio: 'F',
              vizId: 'F6',
              title: 'Long-Form Reading Endurance (600-2,500+ Chars)',
              summaryMetrics: { LongPassagesRead: f.f6Endurance.longPassagesCount },
              sampleSize: f.f6Endurance.longPassagesCount,
              provenance: f.f6Endurance.unlocked ? 'recorded' : 'm3_locked',
              confidenceNote: f.f6Endurance.note,
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">F6 · Long-Form Reading Endurance</h3>
              <p className="text-[11px] obs-muted">Paragraph-level stamina curves for ≥ 600-character passages</p>
            </div>
            <span className="obs-viz-badge tier-m3">M3 Gate</span>
          </div>
          <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 p-3 text-xs text-amber-200/90 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              {f.f6Endurance.unlocked ? `${f.f6Endurance.longPassagesCount} Long Passages Recorded` : 'Awaiting ≥ 600-Char Long-Form Passages'}
            </div>
            <p className="text-[11px] opacity-90">{f.f6Endurance.note}</p>
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // STUDIO G · LEARNING HABITS, AUTOMATICITY & COGNITIVE LOAD (G1-G7)
  // =========================================================================
  if (studio === 'G') {
    const g = snapshot.studioG;
    const maxMin = Math.max(1, ...g.activeTimeByDiscipline.map((d) => d.minutes));
    return (
      <div className="obs-studio-grid" data-testid="observatory-studio-G">
        {/* G1: Engaged Active Study Time by Discipline */}
        <article
          className={cardClass('G1')}
          onClick={() =>
            onFocus({
              focusId: 'G1',
              studio: 'G',
              vizId: 'G1',
              title: 'Foreground Engaged Active Study Time by Discipline',
              summaryMetrics: Object.fromEntries(g.activeTimeByDiscipline.map((d) => [d.label, `${d.minutes}m`])),
              sampleSize: snapshot.activeEventCount,
              provenance: 'recorded',
              confidenceNote: 'Heartbeat-verified foreground time only; backgrounded tabs contribute 0 ms.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">G1 · Engaged Study Time by Studio</h3>
              <p className="text-[11px] obs-muted">Foreground-verified minutes across active AI.RI-led studios</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="space-y-2.5">
            {g.activeTimeByDiscipline.map((d) => (
              <div key={d.arena} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span>{d.label}</span>
                  <span>{d.minutes} min</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${(d.minutes / maxMin) * 100}%`, backgroundColor: d.accentHex }} />
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* G2: Median Response Time & IQR (P25-P75) */}
        <article
          className={cardClass('G2')}
          onClick={() =>
            onFocus({
              focusId: 'G2',
              studio: 'G',
              vizId: 'G2',
              title: 'Median Response Latency & Interquartile Range (P25-P75)',
              summaryMetrics: {
                P25: `${(g.responseTimeQuartiles.p25Ms / 1000).toFixed(2)}s`,
                Median: `${(g.responseTimeQuartiles.medianMs / 1000).toFixed(2)}s`,
                P75: `${(g.responseTimeQuartiles.p75Ms / 1000).toFixed(2)}s`,
              },
              sampleSize: g.responseTimeQuartiles.sampleSize,
              provenance: 'recorded',
              confidenceNote: 'Computed strictly over measured_fg events.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">G2 · Response Time Quartiles (IQR)</h3>
              <p className="text-[11px] obs-muted">Strict measured_fg foreground response times (n={g.responseTimeQuartiles.sampleSize})</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 font-mono text-center pt-2">
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
              <div className="text-[10px] obs-muted">P25 FAST</div>
              <div className="text-xl font-bold text-[#34d399]">{(g.responseTimeQuartiles.p25Ms / 1000).toFixed(2)}s</div>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
              <div className="text-[10px] obs-muted">MEDIAN</div>
              <div className="text-xl font-bold text-[#38bdf8]">{(g.responseTimeQuartiles.medianMs / 1000).toFixed(2)}s</div>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
              <div className="text-[10px] obs-muted">P75 SLOW</div>
              <div className="text-xl font-bold text-[#f59e0b]">{(g.responseTimeQuartiles.p75Ms / 1000).toFixed(2)}s</div>
            </div>
          </div>
        </article>

        {/* G3: Automaticity Phase Portrait */}
        <article
          className={cardClass('G3')}
          onClick={() =>
            onFocus({
              focusId: 'G3',
              studio: 'G',
              vizId: 'G3',
              title: 'Automaticity Phase Portrait (Accuracy vs Par Pace)',
              summaryMetrics: {
                Automaticized: g.automaticityScatter.filter((p) => p.quadrant === 'automaticized').length,
                Effortful: g.automaticityScatter.filter((p) => p.quadrant === 'effortful').length,
                ImpulsiveSlips: g.automaticityScatter.filter((p) => p.quadrant === 'impulsive').length,
                Fragile: g.automaticityScatter.filter((p) => p.quadrant === 'fragile').length,
              },
              sampleSize: g.automaticityScatter.length,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">G3 · Automaticity Phase Portrait</h3>
              <p className="text-[11px] obs-muted">Top-left = Automaticized · Top-right = Effortful · Bottom-left = Impulsive</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <ScatterPlotSvg
            points={g.automaticityScatter.map((p) => ({
              x: p.paceRatio,
              y: p.accuracyPct,
              label: p.label,
              color:
                p.quadrant === 'automaticized'
                  ? '#34d399'
                  : p.quadrant === 'effortful'
                    ? '#38bdf8'
                    : p.quadrant === 'impulsive'
                      ? '#f59e0b'
                      : '#fb7185',
            }))}
            xLabel="Pace Ratio (rt / par)"
            yLabel="Acc %"
            xMax={2.2}
            yMax={100}
            midX={1.05}
            midY={75}
          />
        </article>

        {/* G4: Intra-Session Fatigue Curve */}
        <article
          className={cardClass('G4')}
          onClick={() =>
            onFocus({
              focusId: 'G4',
              studio: 'G',
              vizId: 'G4',
              title: 'Intra-Session Fatigue & Accuracy Slope',
              summaryMetrics: Object.fromEntries(g.intraSessionFatigue.map((b) => [b.positionBand, `${Math.round(b.wilson.rate * 100)}%`])),
              sampleSize: g.intraSessionFatigue.reduce((s, b) => s + b.wilson.total, 0),
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">G4 · Intra-Session Fatigue Curve</h3>
              <p className="text-[11px] obs-muted">Clean accuracy across session depth (#1-10 vs #26+)</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <WilsonBarList
            rows={g.intraSessionFatigue.map((b) => ({
              label: `${b.positionBand} (${(b.medianMs / 1000).toFixed(1)}s med)`,
              wilson: b.wilson,
              accentHex: '#38bdf8',
            }))}
          />
        </article>

        {/* G5: Ritual & Rest Seal History */}
        <article
          className={cardClass('G5')}
          onClick={() =>
            onFocus({
              focusId: 'G5',
              studio: 'G',
              vizId: 'G5',
              title: '14-Day Daily Commission & Rest Seal History',
              summaryMetrics: {
                SealedDays14d: g.ritualHistory.filter((r) => r.sealed).length,
                RestSealsUsed14d: g.ritualHistory.filter((r) => r.restSeal).length,
              },
              sampleSize: g.ritualHistory.filter(r => r.activeMin > 0 || r.completedCount || r.restSeal || r.sealed).length,
              provenance: 'recorded',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">G5 · 14-Day Ritual &amp; Rest Seal Log</h3>
              <p className="text-[11px] obs-muted">Emerald = Sealed (3/4+) · Violet = Rest Seal (休)</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-[10px]">
            {g.ritualHistory.map((d) => (
              <div
                key={d.day}
                className={`rounded-lg border p-1.5 ${
                  d.sealed
                    ? 'bg-emerald-500/18 border-emerald-500/40 text-emerald-200'
                    : d.restSeal
                      ? 'bg-purple-500/18 border-purple-500/40 text-purple-200'
                      : d.activeMin > 0
                        ? 'bg-sky-500/12 border-sky-500/30 text-sky-200'
                        : 'bg-white/[0.02] border-white/[0.07] obs-muted'
                }`}
              >
                <div>{d.day}</div>
                <div className="font-bold mt-0.5">{d.sealed ? '印' : d.restSeal ? '休' : `${Math.round(d.activeMin)}m`}</div>
              </div>
            ))}
          </div>
        </article>

        {/* G6: Circadian Performance Profile */}
        <article
          className={cardClass('G6')}
          onClick={() =>
            onFocus({
              focusId: 'G6',
              studio: 'G',
              vizId: 'G6',
              title: 'Time-of-Day Circadian Performance Profile',
              summaryMetrics: Object.fromEntries(g.circadianProfile.map((c) => [c.windowLabel, `n=${c.wilson.total}`])),
              sampleSize: g.circadianProfile.reduce((s, c) => s + c.wilson.total, 0),
              provenance: 'recorded',
              confidenceNote: 'Windows with n < 20 are suppressed to prevent small-sample circadian myths.',
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">G6 · Circadian Performance Windows</h3>
              <p className="text-[11px] obs-muted">4-hour local bands (claims suppressed where n &lt; 20)</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <WilsonBarList
            rows={g.circadianProfile.map((c) => ({
              label: `${c.windowLabel}h`,
              wilson: c.wilson,
              suppressed: c.suppressed,
              accentHex: '#c084fc',
            }))}
          />
        </article>

        {/* G7: Review Burden & Post-Remediation Trajectories */}
        <article
          className={cardClass('G7', true)}
          onClick={() =>
            onFocus({
              focusId: 'G7',
              studio: 'G',
              vizId: 'G7',
              title: 'Maintenance vs Acquisition Burden & Post-Remediation Change',
              summaryMetrics: {
                MaintenanceShare: `${g.burdenAndRemediation.maintenanceSharePct}%`,
                AcquisitionShare: `${g.burdenAndRemediation.acquisitionSharePct}%`,
                RemediatedItems: g.burdenAndRemediation.remediatedItemsCount,
              },
              sampleSize: g.burdenAndRemediation.postRemediationPassRate.total,
              provenance: 'recorded',
              confidenceNote: g.burdenAndRemediation.honestCaveat,
            })
          }
        >
          <div className="obs-viz-header">
            <div>
              <h3 className="text-sm font-semibold">G7 · Review Burden &amp; Observed Post-Remediation Change</h3>
              <p className="text-[11px] obs-muted">{g.burdenAndRemediation.honestCaveat}</p>
            </div>
            <span className="obs-viz-badge tier-m1">M1</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <span>Maintenance ({g.burdenAndRemediation.maintenanceSharePct}%)</span>
                <span>New Acquisition ({g.burdenAndRemediation.acquisitionSharePct}%)</span>
              </div>
              <div className="h-3 rounded-full bg-white/[0.08] overflow-hidden flex">
                <div style={{ width: `${g.burdenAndRemediation.maintenanceSharePct}%`, background: '#38bdf8' }} />
                <div style={{ width: `${g.burdenAndRemediation.acquisitionSharePct}%`, background: '#34d399' }} />
              </div>
            </div>
            <WilsonBarList
              rows={[{ label: 'Observed Post-Remediation Pass Rate', wilson: g.burdenAndRemediation.postRemediationPassRate, accentHex: '#f5d076' }]}
            />
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // STUDIO H · PERSONALIZED DIAGNOSTICS & FORENSIC DOSSIERS (H1-H5)
  // =========================================================================
  const h = snapshot.studioH;
  const filteredUris = h.searchableUris.filter(
    (u) => !dossierQuery.trim() || u.label.toLowerCase().includes(dossierQuery.toLowerCase()) || u.uri.includes(dossierQuery)
  );

  return (
    <div className="obs-studio-grid" data-testid="observatory-studio-H">
      {/* H1: Ranked Learning Gaps Queue with Cited Evidence & 1-Click Launch */}
      <article
        className={cardClass('H1', true)}
        onClick={() =>
          onFocus({
            focusId: 'H1',
            studio: 'H',
            vizId: 'H1',
            title: 'Ranked Learning Gaps Queue',
            summaryMetrics: { ActiveGaps: h.rankedGaps.length },
            sampleSize: h.rankedGaps.reduce((s, g) => s + g.sampleSize, 0),
            provenance: 'recorded',
            recommendedAction: h.rankedGaps[0]
              ? { label: h.rankedGaps[0].launchLabel, reason: h.rankedGaps[0].evidenceCitation, target: h.rankedGaps[0].launchTarget }
              : undefined,
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">H1 · Ranked Learning Gaps Queue (1-Click Actionable)</h3>
            <p className="text-[11px] obs-muted">Ordered by severity × evidence confidence · Routes strictly to active AI.RI-led studios</p>
          </div>
          <span className="obs-viz-badge tier-m1">M1</span>
        </div>
        {h.rankedGaps.length === 0 ? (
          <p className="text-xs obs-muted py-3">{snapshot.activeEventCount ? 'No gaps ranked for the current evidence.' : 'No active evidence yet. Complete a prompt to start the diagnostic record.'}</p>
        ) : (
          <div className="space-y-2.5">
            {h.rankedGaps.map((gap) => (
              <div
                key={gap.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/[0.08] px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[11px] font-mono text-rose-200">
                      {gap.severity}
                    </span>
                    <span className="font-[var(--font-jp)] text-xs px-1.5 py-0.5 rounded bg-white/[0.06]" lang="ja">
                      {gap.jpChip}
                    </span>
                    <span className="text-xs font-semibold truncate">{gap.title}</span>
                  </div>
                  <p className="text-[11px] obs-muted mt-1">{gap.evidenceCitation}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLaunch(gap.launchTarget);
                  }}
                  className="obs-pill-tab is-active !text-[11px]"
                >
                  {gap.launchLabel} <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </article>

      {/* H2: Stage x Facet Mastery Asymmetry Heatmap */}
      <article
        className={cardClass('H2', true)}
        onClick={() =>
          onFocus({
            focusId: 'H2',
            studio: 'H',
            vizId: 'H2',
            title: 'Stage × Seven-Facet Mastery Asymmetry Heatmap',
            summaryMetrics: { Stages: 7, Facets: 7 },
            sampleSize: snapshot.activeEventCount,
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">H2 · Stage × Facet Asymmetry Heatmap</h3>
            <p className="text-[11px] obs-muted">Percentage coverage across all 7 Kanji Stages × 7 Portfolio Facets</p>
          </div>
          <span className="obs-viz-badge tier-m1">M1</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] font-mono">
            <thead>
              <tr className="obs-muted border-b border-white/[0.08]">
                <th className="py-1.5 text-left">Stage</th>
                {PORTFOLIO_FACET_IDS.map((f) => (
                  <th key={f} className="py-1.5 text-center">{PORTFOLIO_FACET_META[f].kanji}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {h.stageFacetHeatmap.map((row) => (
                <tr key={row.stage} className="border-b border-white/[0.04]">
                  <td className="py-1.5 font-semibold">{row.shortCode}</td>
                  {PORTFOLIO_FACET_IDS.map((f) => {
                    const v = row.cells[f];
                    return (
                      <td key={f} className="py-1.5 text-center">
                        <span
                          className="inline-block w-10 py-0.5 rounded"
                          style={{
                            backgroundColor: `rgba(56, 189, 248, ${Math.max(0.05, Math.min(0.65, v / 100))})`,
                          }}
                        >
                          {v}%
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {/* H3: Prerequisite & Skill Dependency DAG */}
      <article
        className={cardClass('H3')}
        onClick={() =>
          onFocus({
            focusId: 'H3',
            studio: 'H',
            vizId: 'H3',
            title: 'Prerequisite & Skill Dependency DAG',
            summaryMetrics: {
              SolidNodes: h.skillDependencyDag.filter((n) => n.status === 'solid').length,
              Bottlenecks: h.skillDependencyDag.filter((n) => n.status === 'bottleneck').length,
            },
            sampleSize: h.skillDependencyDag.length,
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">H3 · Skill Dependency DAG</h3>
            <p className="text-[11px] obs-muted">Click any Living node to launch directly</p>
          </div>
          <span className="obs-viz-badge tier-m1">M1</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {h.skillDependencyDag.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLaunch({ kind: 'living', routeId: n.id });
              }}
              className={`rounded-xl border px-2.5 py-2 text-left text-xs cursor-pointer ${
                n.status === 'solid'
                  ? 'bg-emerald-500/12 border-emerald-500/35'
                  : n.status === 'bottleneck'
                    ? 'bg-rose-500/12 border-rose-500/35'
                    : n.status === 'in_progress'
                      ? 'bg-sky-500/12 border-sky-500/35'
                      : 'bg-white/[0.02] border-white/[0.08]'
              }`}
            >
              <div className="font-medium truncate">{n.label}</div>
              <div className="text-[10px] font-mono obs-muted">T{n.tier} · {n.status}</div>
            </button>
          ))}
        </div>
      </article>

      {/* H4 & H5: Cross-Arena Transfer Comparison + Universal Forensic Dossier Search */}
      <article
        className={cardClass('H4_H5')}
        onClick={() =>
          onFocus({
            focusId: 'H4_H5',
            studio: 'H',
            vizId: 'H4 / H5',
            title: 'Cross-Arena Transfer & Universal Forensic Item Dossiers',
            summaryMetrics: {
              ConsolidatedTransferN: h.crossArenaTransfer.consolidatedFirstEncounter.total,
              UnseenKanjiTransferN: h.crossArenaTransfer.unseenKanjiFirstEncounter.total,
              IndexedDossiers: h.searchableUris.length,
            },
            sampleSize:
              h.crossArenaTransfer.consolidatedFirstEncounter.total +
              h.crossArenaTransfer.unseenKanjiFirstEncounter.total,
            provenance: 'recorded',
          })
        }
      >
        <div className="obs-viz-header">
          <div>
            <h3 className="text-sm font-semibold">H4 · Cross-Arena Transfer &amp; H5 · Forensic Dossiers</h3>
            <p className="text-[11px] obs-muted">Search any kanji, Field Archive specimen, or Living route</p>
          </div>
          <span className="obs-viz-badge tier-m1">M1</span>
        </div>
        <WilsonBarList
          rows={[
            { label: 'Living Encounter (Mode 1 Consolidated Kanji)', wilson: h.crossArenaTransfer.consolidatedFirstEncounter, accentHex: '#34d399' },
            { label: 'Living Encounter (Unseen Kanji)', wilson: h.crossArenaTransfer.unseenKanjiFirstEncounter, accentHex: '#f59e0b' },
          ]}
        />
        <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 obs-muted" />
            <input
              type="text"
              value={dossierQuery}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setDossierQuery(e.target.value)}
              placeholder="Search kanji, word, or route dossier..."
              className="w-full rounded-lg bg-white/[0.04] border border-white/[0.12] pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1">
            {filteredUris.slice(0, 12).map((item) => (
              <button
                key={item.uri}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDossier(item.uri, item.label);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] text-xs cursor-pointer"
              >
                <span className="truncate font-medium">{item.label}</span>
                <span className="font-mono text-[10px] text-[#7dd3fc] shrink-0 ml-2">{item.sublabel}</span>
              </button>
            ))}
          </div>
        </div>
      </article>
    </div>
  );
};
