import React from 'react';
import {
  PORTFOLIO_FACET_IDS,
  type CalibrationBin,
  type DualForecastPoint,
  type PortfolioFacetId,
  type RadarFacetSummary,
  type WilsonInterval,
} from '../../types/lifelongProfile';
import { PORTFOLIO_FACET_META } from '../../engine/portfolioEngine';
import { fsrsRetrievability } from '../../engine/fsrs45';

/**
 * A1 / A2: Seven-Facet Dual-Polygon Competency Radar
 * Outer polygon = Historical Demonstrated Reach (normalized cleanly per facet ceiling)
 * Inner polygon = Estimated Current Readiness
 * Optional comparison overlay = Historical Time-Capsule Month snapshot
 */
export const DualPolygonRadarSvg: React.FC<{
  facets: RadarFacetSummary[];
  compareReach?: Record<PortfolioFacetId, number> | null;
  selectedFacet?: PortfolioFacetId | null;
  onSelectFacet?: (facet: PortfolioFacetId) => void;
}> = ({ facets, compareReach, selectedFacet, onSelectFacet }) => {
  const cx = 175;
  const cy = 152;
  const maxR = 104;
  const n = PORTFOLIO_FACET_IDS.length;

  const byFacet = Object.fromEntries(facets.map((f) => [f.facet, f])) as Record<
    PortfolioFacetId,
    RadarFacetSummary
  >;

  // Dynamic visual scale so both new learners and multi-year veterans see real geometric shape
  const maxAcross = Math.max(
    5,
    ...PORTFOLIO_FACET_IDS.map((f) =>
      Math.max(byFacet[f]?.demonstratedReach ?? 0, compareReach?.[f] ?? 0)
    )
  );

  const pt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    const r = Math.max(0.06, Math.min(1, ratio)) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)] as const;
  };

  const toPoints = (ratios: number[]) =>
    ratios.map((r, i) => pt(i, r).map((v) => v.toFixed(1)).join(',')).join(' ');

  const reachRatios = PORTFOLIO_FACET_IDS.map((f) => (byFacet[f]?.demonstratedReach ?? 0) / maxAcross);
  const readyRatios = PORTFOLIO_FACET_IDS.map((f) => (byFacet[f]?.estimatedReadiness ?? 0) / maxAcross);
  const compRatios = compareReach
    ? PORTFOLIO_FACET_IDS.map((f) => (compareReach[f] ?? 0) / maxAcross)
    : null;

  return (
    <svg viewBox="0 0 350 306" className="w-full max-w-[360px] mx-auto select-none">
      {/* Concentric heptagon guide webs */}
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={toPoints(Array(n).fill(ring))}
          fill="none"
          stroke="currentColor"
          strokeOpacity={ring === 1 ? 0.16 : 0.08}
          strokeWidth={1}
        />
      ))}

      {/* Axis spokes */}
      {PORTFOLIO_FACET_IDS.map((f, i) => {
        const [x, y] = pt(i, 1);
        return (
          <line
            key={f}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke="currentColor"
            strokeOpacity={0.1}
            strokeWidth={1}
          />
        );
      })}

      {/* Historical comparison ghost polygon (A2 Time-Capsule) */}
      {compRatios && (
        <polygon
          points={toPoints(compRatios)}
          fill="rgba(245, 208, 118, 0.12)"
          stroke="#f5d076"
          strokeWidth={1.6}
          strokeDasharray="4 3"
        />
      )}

      {/* Outer polygon: Historical Demonstrated Reach */}
      <polygon
        points={toPoints(reachRatios)}
        fill="rgba(56, 189, 248, 0.14)"
        stroke="#38bdf8"
        strokeWidth={2}
      />

      {/* Inner polygon: Estimated Current Readiness */}
      <polygon
        points={toPoints(readyRatios)}
        fill="rgba(52, 211, 153, 0.24)"
        stroke="#34d399"
        strokeWidth={2}
      />

      {/* Clickable Facet Vertices & Labels */}
      {PORTFOLIO_FACET_IDS.map((f, i) => {
        const meta = PORTFOLIO_FACET_META[f];
        const [vx, vy] = pt(i, reachRatios[i]);
        const [lx, ly] = pt(i, 1.24);
        const isSel = selectedFacet === f;
        return (
          <g
            key={f}
            onClick={(e) => {
              e.stopPropagation();
              onSelectFacet?.(f);
            }}
            className="cursor-pointer"
          >
            <circle
              cx={vx}
              cy={vy}
              r={isSel ? 6 : 4}
              fill={meta.accentHex}
              stroke="#050506"
              strokeWidth={1.5}
            />
            <text
              x={lx}
              y={ly - 4}
              textAnchor="middle"
              fill={isSel ? meta.accentHex : 'currentColor'}
              fontSize="12"
              fontWeight="700"
            >
              {meta.kanji}
            </text>
            <text
              x={lx}
              y={ly + 9}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity={0.65}
              fontSize="9"
              fontFamily="monospace"
            >
              {byFacet[f]?.demonstratedReach ?? 0}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/**
 * B1: Individual-Item Hyperbolic Forgetting Curve R(t, S) = (1 + t / (9S))^-1
 */
export const ForgettingCurveSvg: React.FC<{
  stability90: number;
  historyDots?: Array<{ dayOffset: number; passed: boolean; rAtTime: number }>;
}> = ({ stability90, historyDots = [] }) => {
  const w = 360;
  const h = 156;
  const padL = 32;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxDays = Math.max(14, Math.min(365, Math.round(stability90 * 4)));

  const xOf = (d: number) => padL + (Math.max(0, Math.min(maxDays, d)) / maxDays) * plotW;
  const yOf = (r: number) => padT + (1 - Math.max(0, Math.min(1, r))) * plotH;

  const pathPts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const d = (i / 40) * maxDays;
    const r = fsrsRetrievability(d, stability90);
    pathPts.push(`${i === 0 ? 'M' : 'L'} ${xOf(d).toFixed(1)} ${yOf(r).toFixed(1)}`);
  }

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      {[0.5, 0.85, 0.9].map((lvl) => (
        <g key={lvl}>
          <line
            x1={padL}
            y1={yOf(lvl)}
            x2={w - padR}
            y2={yOf(lvl)}
            stroke="currentColor"
            strokeOpacity={lvl === 0.9 ? 0.22 : 0.1}
            strokeDasharray="3 3"
          />
          <text x={padL - 4} y={yOf(lvl) + 3} textAnchor="end" fontSize="9" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
            {Math.round(lvl * 100)}%
          </text>
        </g>
      ))}
      <path d={pathPts.join(' ')} fill="none" stroke="#38bdf8" strokeWidth={2.2} />
      {stability90 <= maxDays && (
        <g>
          <line x1={xOf(stability90)} y1={padT} x2={xOf(stability90)} y2={h - padB} stroke="#34d399" strokeDasharray="3 2" strokeOpacity={0.65} />
          <circle cx={xOf(stability90)} cy={yOf(0.9)} r={4} fill="#34d399" />
          <text x={Math.min(w - 50, xOf(stability90) + 5)} y={padT + 10} fontSize="9" fill="#34d399" fontFamily="monospace">
            S90={stability90}d
          </text>
        </g>
      )}
      {historyDots.map((dot, idx) => (
        <circle
          key={idx}
          cx={xOf(Math.abs(dot.dayOffset))}
          cy={yOf(dot.rAtTime)}
          r={3.5}
          fill={dot.passed ? '#34d399' : '#fb7185'}
          stroke="#050506"
          strokeWidth={1}
        />
      ))}
      <text x={padL} y={h - 6} fontSize="9" fill="currentColor" fillOpacity={0.5} fontFamily="monospace">
        Day 0
      </text>
      <text x={w - padR} y={h - 6} textAnchor="end" fontSize="9" fill="currentColor" fillOpacity={0.5} fontFamily="monospace">
        +{maxDays}d (t50={Math.round(stability90 * 9)}d)
      </text>
    </svg>
  );
};

/**
 * B3: Dual 30-Day Forecast — Threshold-Crossing Due Workload (N_due) vs Expected Recalled Pool (mu_recall) + 90% CI
 */
export const DualForecastChartSvg: React.FC<{
  points: DualForecastPoint[];
}> = ({ points }) => {
  const w = 420;
  const h = 172;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxY = Math.max(
    5,
    ...points.map((p) => Math.max(p.dueCountHigh90, p.expectedRecalledHigh90))
  );
  const xOf = (d: number) => padL + (d / Math.max(1, points.length - 1)) * plotW;
  const yOf = (v: number) => padT + (1 - Math.max(0, v) / maxY) * plotH;

  const upperBand = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.expectedRecalledHigh90).toFixed(1)}`).join(' ');
  const lowerBand = [...points].reverse().map((p, i) => `L ${xOf(points.length - 1 - i).toFixed(1)} ${yOf(p.expectedRecalledLow90).toFixed(1)}`).join(' ');
  const recallLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.expectedRecalled).toFixed(1)}`).join(' ');
  const dueLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.dueCount).toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      {[0, 0.5, 1].map((frac) => (
        <g key={frac}>
          <line x1={padL} y1={yOf(frac * maxY)} x2={w - padR} y2={yOf(frac * maxY)} stroke="currentColor" strokeOpacity={0.1} />
          <text x={padL - 5} y={yOf(frac * maxY) + 3} textAnchor="end" fontSize="9" fill="currentColor" fillOpacity={0.5} fontFamily="monospace">
            {Math.round(frac * maxY)}
          </text>
        </g>
      ))}
      <path d={`${upperBand} ${lowerBand} Z`} fill="rgba(52, 211, 153, 0.14)" />
      <path d={recallLine} fill="none" stroke="#34d399" strokeWidth={2} />
      <path d={dueLine} fill="none" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 2" />
      <text x={padL} y={h - 6} fontSize="9" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
        Today
      </text>
      <text x={padL + plotW / 2} y={h - 6} textAnchor="middle" fontSize="9" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
        +15d
      </text>
      <text x={w - padR} y={h - 6} textAnchor="end" fontSize="9" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
        +30d
      </text>
    </svg>
  );
};

/**
 * B7: Calibration Reliability Diagram (Predicted R vs Observed Recall Rate)
 */
export const CalibrationReliabilitySvg: React.FC<{ bins: CalibrationBin[] }> = ({ bins }) => {
  const size = 180;
  const pad = 26;
  const inner = size - pad * 2;
  const xOf = (v: number) => pad + v * inner;
  const yOf = (v: number) => size - pad - v * inner;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[196px]">
      <rect x={pad} y={pad} width={inner} height={inner} fill="none" stroke="currentColor" strokeOpacity={0.12} />
      <line x1={pad} y1={size - pad} x2={size - pad} y2={pad} stroke="#38bdf8" strokeDasharray="3 3" strokeOpacity={0.5} />
      {bins.length >= 2 && (
        <polyline
          fill="none"
          stroke="#34d399"
          strokeWidth={2}
          points={bins.map((b) => `${xOf(b.meanPredicted).toFixed(1)},${yOf(b.observedRate).toFixed(1)}`).join(' ')}
        />
      )}
      {bins.map((b) => (
        <circle
          key={b.binIndex}
          cx={xOf(b.meanPredicted)}
          cy={yOf(b.observedRate)}
          r={Math.min(6, 2.5 + Math.sqrt(b.count) * 0.6)}
          fill="#34d399"
          stroke="#050506"
          strokeWidth={1}
        />
      ))}
      <text x={size / 2} y={size - 6} textAnchor="middle" fontSize="8.5" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
        Predicted R
      </text>
      <text x={9} y={size / 2} textAnchor="middle" transform={`rotate(-90 9 ${size / 2})`} fontSize="8.5" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
        Observed
      </text>
    </svg>
  );
};

/**
 * B6 / B5 / G6: Multi-Bar Wilson 90% Binomial Interval Chart
 */
export const WilsonBarList: React.FC<{
  rows: Array<{ label: string; wilson: WilsonInterval; accentHex?: string; suppressed?: boolean }>;
}> = ({ rows }) => (
  <div className="space-y-2.5">
    {rows.map((row) => {
      const pct = Math.round(row.wilson.rate * 100);
      const low = Math.round(row.wilson.low90 * 100);
      const high = Math.round(row.wilson.high90 * 100);
      const dim = row.suppressed || !row.wilson.sufficientSample;
      return (
        <div key={row.label} className={`space-y-1 ${dim ? 'opacity-65' : ''}`}>
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="truncate">{row.label}</span>
            <span className="tabular-nums">
              {row.wilson.total === 0
                ? 'n=0'
                : row.suppressed
                  ? `n=${row.wilson.total} (<20 suppressed)`
                  : `${pct}% [${low}-${high}%] · n=${row.wilson.total}`}
            </span>
          </div>
          <div className="relative h-2 rounded-full bg-white/[0.07] overflow-hidden">
            {row.wilson.total > 0 && !row.suppressed && (
              <>
                <div
                  className="absolute top-0 bottom-0 rounded-full opacity-30"
                  style={{
                    left: `${low}%`,
                    width: `${Math.max(2, high - low)}%`,
                    backgroundColor: row.accentHex ?? '#38bdf8',
                  }}
                />
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(2, pct)}%`,
                    backgroundColor: row.accentHex ?? '#38bdf8',
                  }}
                />
              </>
            )}
          </div>
        </div>
      );
    })}
  </div>
);

/**
 * G3 / F2: Interactive Quadrant Scatter Plot SVG
 */
export const ScatterPlotSvg: React.FC<{
  points: Array<{ x: number; y: number; label: string; color: string }>;
  xLabel: string;
  yLabel: string;
  xMax: number;
  yMax: number;
  midX?: number;
  midY?: number;
}> = ({ points, xLabel, yLabel, xMax, yMax, midX, midY }) => {
  const w = 320;
  const h = 156;
  const padL = 30;
  const padR = 12;
  const padT = 12;
  const padB = 24;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const xOf = (v: number) => padL + (Math.max(0, Math.min(xMax, v)) / Math.max(0.01, xMax)) * pw;
  const yOf = (v: number) => padT + (1 - Math.max(0, Math.min(yMax, v)) / Math.max(0.01, yMax)) * ph;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      <rect x={padL} y={padT} width={pw} height={ph} fill="none" stroke="currentColor" strokeOpacity={0.12} />
      {midX !== undefined && (
        <line x1={xOf(midX)} y1={padT} x2={xOf(midX)} y2={padT + ph} stroke="currentColor" strokeOpacity={0.14} strokeDasharray="3 3" />
      )}
      {midY !== undefined && (
        <line x1={padL} y1={yOf(midY)} x2={padL + pw} y2={yOf(midY)} stroke="currentColor" strokeOpacity={0.14} strokeDasharray="3 3" />
      )}
      {points.map((pt, i) => (
        <g key={i}>
          <circle cx={xOf(pt.x)} cy={yOf(pt.y)} r={3.6} fill={pt.color} fillOpacity={0.85} />
          <title>{`${pt.label}: (${pt.x}, ${pt.y})`}</title>
        </g>
      ))}
      <text x={w / 2} y={h - 5} textAnchor="middle" fontSize="8.5" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
        {xLabel}
      </text>
      <text x={10} y={h / 2} textAnchor="middle" transform={`rotate(-90 10 ${h / 2})`} fontSize="8.5" fill="currentColor" fillOpacity={0.55} fontFamily="monospace">
        {yLabel}
      </text>
    </svg>
  );
};

/**
 * C5: Interactive Obsidian Word-Family & Compound Network Graph
 */
export const CompoundNetworkSvg: React.FC<{
  nodes: Array<{ id: string; label: string; kind: 'kanji' | 'word'; readiness: number }>;
  edges: Array<{ from: string; to: string }>;
  onSelectNode?: (uri: string) => void;
}> = ({ nodes, edges, onSelectNode }) => {
  if (nodes.length === 0) {
    return (
      <div className="py-8 text-center text-xs obs-muted">
        Practice kanji in Mode 1 or Field Archive to populate your live compound network.
      </div>
    );
  }
  const w = 360;
  const h = 185;
  const kanjiNodes = nodes.filter((n) => n.kind === 'kanji');
  const wordNodes = nodes.filter((n) => n.kind === 'word');
  const pos = new Map<string, { x: number; y: number }>();

  kanjiNodes.forEach((n, i) => {
    const x = 44 + (i * (w - 88)) / Math.max(1, kanjiNodes.length - 1);
    pos.set(n.id, { x: kanjiNodes.length === 1 ? w / 2 : x, y: 46 });
  });
  wordNodes.forEach((n, i) => {
    const x = 32 + (i * (w - 64)) / Math.max(1, wordNodes.length - 1);
    pos.set(n.id, { x: wordNodes.length === 1 ? w / 2 : x, y: 138 });
  });

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      {edges.map((e, i) => {
        const a = pos.get(e.from);
        const b = pos.get(e.to);
        if (!a || !b) return null;
        return (
          <line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="#38bdf8"
            strokeOpacity={0.28}
            strokeWidth={1.3}
          />
        );
      })}
      {nodes.map((n) => {
        const p = pos.get(n.id);
        if (!p) return null;
        const fill = n.readiness >= 0.85 ? '#34d399' : n.readiness >= 0.65 ? '#38bdf8' : '#f59e0b';
        return (
          <g
            key={n.id}
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onSelectNode?.(n.id);
            }}
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={n.kind === 'kanji' ? 18 : 15}
              fill="#0a0c12"
              stroke={fill}
              strokeWidth={1.8}
            />
            <text
              x={p.x}
              y={p.y + 4}
              textAnchor="middle"
              fill="#ffffff"
              fontSize={n.kind === 'kanji' ? '13' : '9.5'}
              fontWeight="600"
            >
              {n.label.slice(0, 3)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
