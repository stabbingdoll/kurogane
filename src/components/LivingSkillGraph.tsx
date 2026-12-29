import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Compass,
  FolderKanban,
  Layers,
  Lock,
  Network,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { allRoutes as defaultAllRoutes, type Route } from '../data/livingPlans';
import { getRouteKanjiReadiness } from '../engine/livingBridge';
import { getRouteDifficultyTier } from '../engine/livingBuildDrills';
import {
  formatRecallInterval,
  getGrammarCoachingCue,
  interval,
  labels,
  modelText,
  progressFor,
  recommend,
  skill,
  steps,
  type Step,
} from '../engine/livingJapanese';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import {
  Audio,
  Scene,
  formatArcDisplay,
  formatPartnerRole,
  sanitizeLivingCopy,
} from './LivingCompanion';
import { GlassFolderCard, type ArtPreset, type FolderFile } from './ui/GlassFolderCard';
import {
  OdometerCounter,
  RetentionSemicircleGauge,
  SegmentedPillTabs,
} from './ui/LivingBentoWidgets';
import { PeakMasteryChart, type PeakMasterySeries } from './ui/PeakMasteryChart';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';

export interface LivingSkillGraphProps {
  save: PlayerSaveData;
  now?: number;
  /** Primary route launcher matching LivingJapanese.tsx `choose(route, replayRecall?)`. */
  choose?: (route: Route, replayRecall?: boolean) => void;
  /** Optional alias for `choose`. */
  onLaunchRoute?: (route: Route, replayRecall?: boolean) => void;
  /** Optional route catalog override (defaults to all 60 Living Japanese routes). */
  allRoutes?: Route[];
  /** Optional AI.RI recommendation override (defaults to `recommend(save, now)`). */
  recommendedRoute?: Route;
  /** Optional controlled selected route. */
  selectedRoute?: Route;
  /** Fires whenever a route node or chip is selected. */
  onSelectRoute?: (route: Route) => void;
  /** Optional alias for `onSelectRoute`. */
  onInspectRoute?: (route: Route) => void;
  /** Optional Japanese TTS handler (defaults to `speakAiriVoice`). */
  onSpeak?: (text: string) => void;
}

type GraphViewMode = 'constellation' | 'dossiers';
type RouteFilterMode = 'all' | 'ready' | 'progress' | 'due' | 'mastered';
type NodeStatusKind = 'mastered' | 'due' | 'progress' | 'ready' | 'locked';

interface TierVisualMeta {
  tier: 1 | 2 | 3 | 4;
  shortCode: string;
  swimlaneTitle: string;
  swimlaneSub: string;
  folderLabel: string;
  folderKicker: string;
  art: ArtPreset;
  accent: string;
}

const TIER_META: readonly TierVisualMeta[] = [
  {
    tier: 1,
    shortCode: 'T1',
    swimlaneTitle: 'T1 Core',
    swimlaneSub: 'Survival Basics',
    folderLabel: 'Tier 1 · Core Survival',
    folderKicker: 'TIER 1 · 基本会話',
    art: 'glacier',
    accent: '#7dd3fc',
  },
  {
    tier: 2,
    shortCode: 'T2',
    swimlaneTitle: 'T2 Daily',
    swimlaneSub: 'Café & Errands',
    folderLabel: 'Tier 2 · Café & Errands',
    folderKicker: 'TIER 2 · 街歩き',
    art: 'ember',
    accent: '#ebc06a',
  },
  {
    tier: 3,
    shortCode: 'T3',
    swimlaneTitle: 'T3 Fluency',
    swimlaneSub: 'Everyday & Media',
    folderLabel: 'Tier 3 · Everyday Life',
    folderKicker: 'TIER 3 · 日常会話',
    art: 'dusk',
    accent: '#a78bfa',
  },
  {
    tier: 4,
    shortCode: 'T4',
    swimlaneTitle: 'T4 Nuance & Pro',
    swimlaneSub: 'Transit & Polite',
    folderLabel: 'Tier 4 · Transit & Polite',
    folderKicker: 'TIER 4 · 移動と敬語',
    art: 'verdant',
    accent: '#34d399',
  },
] as const;

const SVG_W = 900;
const SVG_H = 540;
const RAIL_W = 122;
const RING_R = 20.5;

const TIER_BANDS: ReadonlyArray<{ tier: 1 | 2 | 3 | 4; y0: number; y1: number; rows: number[] }> = [
  { tier: 1, y0: 0, y1: 104, rows: [54] },
  { tier: 2, y0: 104, y1: 204, rows: [154] },
  { tier: 3, y0: 204, y1: 372, rows: [250, 324] },
  { tier: 4, y0: 372, y1: 540, rows: [418, 492] },
];

// Precompute 6 crisp radial arc segments around (0, 0) for every node's 6-stage mastery ring.
const RING_SEGMENTS: readonly string[] = Array.from({ length: 6 }, (_, i) => {
  const startDeg = -90 + i * 60 + 6;
  const endDeg = startDeg + 48;
  const a1 = (startDeg * Math.PI) / 180;
  const a2 = (endDeg * Math.PI) / 180;
  const x1 = RING_R * Math.cos(a1);
  const y1 = RING_R * Math.sin(a1);
  const x2 = RING_R * Math.cos(a2);
  const y2 = RING_R * Math.sin(a2);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${RING_R} ${RING_R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
});

function formatStamp(at: number): string {
  return new Date(at).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function classifyRouteStatus(
  st: ReturnType<typeof progressFor>
): NodeStatusKind {
  if (st.done >= 6) return 'mastered';
  if (st.next === 'return' && st.ready) return 'due';
  if (st.started) return 'progress';
  if (st.missing.length === 0) return 'ready';
  return 'locked';
}

function statusBadgeMeta(kind: NodeStatusKind): { label: string; color: string; bg: string } {
  switch (kind) {
    case 'mastered':
      return {
        label: 'Mastered',
        color: '#34d399',
        bg: 'rgba(52, 211, 153, 0.14)',
      };
    case 'due':
      return {
        label: 'Recall Due',
        color: '#f59e0b',
        bg: 'rgba(245, 158, 11, 0.16)',
      };
    case 'progress':
      return {
        label: 'In Progress',
        color: '#7dd3fc',
        bg: 'rgba(125, 211, 252, 0.14)',
      };
    case 'ready':
      return {
        label: 'Ready Next',
        color: '#e4e4e7',
        bg: 'rgba(255, 255, 255, 0.08)',
      };
    case 'locked':
      return {
        label: 'Prereqs Pending',
        color: '#a1a1aa',
        bg: 'rgba(255, 255, 255, 0.05)',
      };
  }
}

function buildEdgePath(x1: number, y1: number, x2: number, y2: number): string {
  if (Math.abs(y2 - y1) < 12) {
    const midX = (x1 + x2) / 2;
    const archY = y1 - 28;
    return `M ${x1} ${y1} Q ${midX} ${archY} ${x2} ${y2}`;
  }
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${midY} ${x2} ${midY} ${x2} ${y2}`;
}

function computeConstellationPositions(routeList: Route[]): Map<string, [number, number]> {
  const pos = new Map<string, [number, number]>();
  for (const band of TIER_BANDS) {
    const tierRoutes = routeList.filter((r) => getRouteDifficultyTier(r).tier === band.tier);
    const subRows = band.rows.length;
    const perRow = Math.ceil(tierRoutes.length / subRows);
    for (let sr = 0; sr < subRows; sr++) {
      const slice = tierRoutes.slice(sr * perRow, (sr + 1) * perRow);
      const count = Math.max(1, slice.length);
      const minX = subRows === 2 && sr === 1 ? 188 : count <= 8 ? 168 : 156;
      const maxX = subRows === 2 && sr === 1 ? 826 : count <= 8 ? 848 : 860;
      const y = band.rows[sr];
      slice.forEach((r, idx) => {
        const x =
          count === 1
            ? Math.round((minX + maxX) / 2)
            : Math.round(minX + (idx / (count - 1)) * (maxX - minX));
        pos.set(r.id, [x, y]);
      });
    }
  }
  return pos;
}

const GRAPH_SCOPED_CSS = `
.lj-sg-root {
  --sg-pitch: var(--lj-pitch-bg, #050506);
  --sg-s1: var(--lj-surface-1, #0a0a0c);
  --sg-s2: var(--lj-surface-2, #111114);
  --sg-s3: var(--lj-surface-3, #17171b);
  --sg-line: var(--lj-hairline, rgba(255, 255, 255, 0.08));
  --sg-line-strong: var(--lj-hairline-strong, rgba(255, 255, 255, 0.16));
  --sg-fg: var(--fg, #f4f4f5);
  --sg-sub: var(--sub, #a1a1aa);
  --sg-accent: var(--mint, #7dd3fc);
  --sg-emerald: #34d399;
  --sg-amber: #f59e0b;
  --sg-violet: #a78bfa;
  --sg-radius: var(--lj-radius, 16px);
  --sg-band-a: rgba(255, 255, 255, 0.012);
  --sg-band-b: rgba(255, 255, 255, 0.028);
  --sg-divider: rgba(255, 255, 255, 0.07);
  --sg-edge-dim: rgba(255, 255, 255, 0.06);
  --sg-ring-empty: rgba(255, 255, 255, 0.11);
  --sg-node-ready-bg: #141418;
  --sg-node-locked-bg: #0b0b0e;
  --sg-node-progress-bg: #10171d;
  --sg-node-mastered-bg: #0c1c16;
  --sg-node-due-bg: #201608;
  --sg-node-selected-bg: #f4f4f5;
  --sg-node-selected-fg: #050506;
  --sg-node-ready-stroke: rgba(255, 255, 255, 0.28);
  --sg-node-locked-stroke: rgba(255, 255, 255, 0.12);
  --sg-node-ready-fg: #f4f4f5;
  --sg-node-locked-fg: #71717a;
  display: grid;
  gap: 16px;
  color: var(--sg-fg);
}

[data-theme="light"] .lj-sg-root {
  --sg-pitch: #eef3f8;
  --sg-s1: #ffffff;
  --sg-s2: #f4f7fb;
  --sg-s3: #e8eff7;
  --sg-line: rgba(19, 40, 62, 0.12);
  --sg-line-strong: rgba(19, 40, 62, 0.22);
  --sg-fg: #13283e;
  --sg-sub: #465d72;
  --sg-accent: #0284c7;
  --sg-emerald: #059669;
  --sg-amber: #b45309;
  --sg-violet: #7c3aed;
  --sg-band-a: rgba(19, 40, 62, 0.015);
  --sg-band-b: rgba(19, 40, 62, 0.04);
  --sg-divider: rgba(19, 40, 62, 0.12);
  --sg-edge-dim: rgba(19, 40, 62, 0.14);
  --sg-ring-empty: rgba(19, 40, 62, 0.16);
  --sg-node-ready-bg: #ffffff;
  --sg-node-locked-bg: #e4ecf4;
  --sg-node-progress-bg: #e0f2fe;
  --sg-node-mastered-bg: #d1fae5;
  --sg-node-due-bg: #fef3c7;
  --sg-node-selected-bg: #13283e;
  --sg-node-selected-fg: #ffffff;
  --sg-node-ready-stroke: rgba(19, 40, 62, 0.3);
  --sg-node-locked-stroke: rgba(19, 40, 62, 0.16);
  --sg-node-ready-fg: #13283e;
  --sg-node-locked-fg: #64748b;
}

.lj-sg-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 18px;
}

.lj-sg-title-wrap h2 {
  margin: 2px 0 4px !important;
  font-size: clamp(22px, 2.2vw, 30px) !important;
  letter-spacing: -0.03em;
  color: var(--sg-fg);
}

.lj-sg-title-wrap p {
  margin: 0 !important;
  font-size: 13.5px;
  color: var(--sg-sub);
}

.lj-sg-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.lj-sg-kpi-card {
  background: var(--sg-s1);
  border: 1px solid var(--sg-line);
  border-radius: var(--sg-radius);
  padding: 13px 15px;
  display: grid;
  gap: 4px;
  transition: border-color 180ms ease, background-color 180ms ease;
}

.lj-sg-kpi-card:hover {
  border-color: var(--sg-line-strong);
  background: var(--sg-s2);
}

.lj-sg-kpi-label {
  font: 700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--sg-sub);
}

.lj-sg-kpi-val {
  font-size: clamp(21px, 2vw, 27px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.15;
  color: var(--sg-fg);
}

.lj-sg-kpi-sub {
  font-size: 11.5px;
  color: var(--sg-sub);
}

.lj-sg-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  padding: 10px 12px;
  border-radius: var(--sg-radius);
  background: var(--sg-s1);
  border: 1px solid var(--sg-line);
}

.lj-sg-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 220px;
  flex: 1 1 240px;
  max-width: 340px;
}

.lj-sg-search-icon {
  position: absolute;
  left: 11px;
  color: var(--sg-sub);
  pointer-events: none;
}

.lj-screen .lj-sg-root input.lj-sg-search-input {
  width: 100%;
  margin: 0 !important;
  padding: 8px 32px 8px 34px !important;
  border-radius: 11px !important;
  background: var(--sg-pitch) !important;
  border: 1px solid var(--sg-line) !important;
  color: var(--sg-fg) !important;
  font-size: 13px !important;
  line-height: 1.4;
}

.lj-screen .lj-sg-root input.lj-sg-search-input:focus {
  outline: none;
  border-color: var(--sg-accent) !important;
}

.lj-screen .lj-sg-root button.lj-sg-clear-btn {
  position: absolute;
  right: 6px;
  min-height: 0 !important;
  padding: 4px !important;
  border: none !important;
  background: transparent !important;
  color: var(--sg-sub) !important;
  border-radius: 6px !important;
}

.lj-screen .lj-sg-root button.lj-sg-clear-btn:hover {
  color: var(--sg-fg) !important;
  background: var(--sg-s3) !important;
}

.lj-sg-main-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.38fr) minmax(350px, 0.92fr);
  gap: 16px;
  align-items: start;
}

.lj-sg-left-col {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.lj-sg-stage-card {
  background: var(--sg-s1) !important;
  border-color: var(--sg-line) !important;
}

.lj-sg-stage-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  margin-bottom: 12px;
}

.lj-sg-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  font-size: 11.5px;
  color: var(--sg-sub);
}

.lj-sg-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.lj-sg-legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.lj-sg-canvas-wrap {
  position: relative;
  width: 100%;
  border-radius: 14px;
  background: var(--sg-pitch);
  border: 1px solid var(--sg-line);
  overflow: hidden;
}

.lj-sg-svg {
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
}

.lj-sg-node-g {
  cursor: pointer;
  outline: none;
  transition: opacity 180ms ease;
}

.lj-sg-node-g:focus-visible .lj-sg-node-core {
  stroke: var(--sg-accent);
  stroke-width: 2.6;
}

@keyframes lj-sg-airi-pulse {
  0%, 100% {
    opacity: 0.95;
    transform: scale(1);
  }
  50% {
    opacity: 0.35;
    transform: scale(1.13);
  }
}

.lj-sg-airi-orbit {
  transform-box: fill-box;
  transform-origin: center;
  animation: lj-sg-airi-pulse 2.4s ease-in-out infinite;
}

.lj-sg-tooltip {
  position: absolute;
  z-index: 12;
  pointer-events: none;
  width: 236px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--sg-s1);
  border: 1px solid var(--sg-line-strong);
  box-shadow: 0 18px 36px -12px rgba(0, 0, 0, 0.85);
  display: grid;
  gap: 4px;
}

[data-theme="light"] .lj-sg-tooltip {
  box-shadow: 0 14px 30px -12px rgba(19, 40, 62, 0.25);
}

.lj-sg-tooltip-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font: 700 10px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--sg-sub);
}

.lj-sg-tooltip-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--sg-fg);
  line-height: 1.25;
}

.lj-sg-tooltip-jp {
  font-size: 12.5px;
  color: var(--sg-accent);
  line-height: 1.4;
}

.lj-sg-tooltip-meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--sg-sub);
  padding-top: 4px;
  border-top: 1px solid var(--sg-line);
}

.lj-sg-lineage-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 11px;
  border-radius: 11px;
  background: var(--sg-s2);
  border: 1px solid var(--sg-line);
  font-size: 12px;
  color: var(--sg-sub);
}

.lj-sg-quick-rail {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
  gap: 7px;
  max-height: 220px;
  overflow-y: auto;
  padding-right: 4px;
}

.lj-screen .lj-sg-root button.lj-sg-rail-btn {
  display: flex !important;
  align-items: center;
  justify-content: space-between;
  gap: 9px;
  width: 100%;
  min-height: 0 !important;
  padding: 8px 10px !important;
  border-radius: 11px !important;
  background: var(--sg-s2) !important;
  border: 1px solid var(--sg-line) !important;
  color: var(--sg-fg) !important;
  text-align: left;
  font-weight: 600 !important;
  font-size: 12.5px !important;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.lj-screen .lj-sg-root button.lj-sg-rail-btn:hover {
  border-color: var(--sg-line-strong) !important;
  background: var(--sg-s3) !important;
  color: var(--sg-fg) !important;
}

.lj-screen .lj-sg-root button.lj-sg-rail-btn[data-selected="true"] {
  border-color: var(--sg-accent) !important;
  background: color-mix(in srgb, var(--sg-accent) 11%, var(--sg-s2)) !important;
  color: var(--sg-fg) !important;
}

.lj-sg-rail-num {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font: 700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--sg-pitch);
  border: 1px solid var(--sg-line);
  color: var(--sg-accent);
}

.lj-sg-rail-mid {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 1px;
}

.lj-sg-rail-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12.5px;
  color: var(--sg-fg);
}

.lj-sg-rail-sub {
  font-size: 10.5px;
  color: var(--sg-sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lj-sg-pips {
  display: inline-flex;
  gap: 2.5px;
  align-items: center;
  flex-shrink: 0;
}

.lj-sg-pip {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--sg-line-strong);
}

/* Tier Dossiers GlassFolder View */
.lj-sg-folder-intro {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.lj-sg-folder-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 28px 18px;
  padding-top: 76px;
  padding-bottom: 12px;
}

.lj-sg-tier-list-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--sg-line);
}

/* Telemetry Footer (Retention Gauge + Peak Mastery Chart) */
.lj-sg-telemetry-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
  gap: 14px;
  align-items: stretch;
}

/* Right Sticky Route Command Dossier */
.lj-sg-dossier-sticky {
  position: sticky;
  top: 12px;
  display: grid;
  gap: 14px;
  min-width: 0;
}

.lj-sg-dossier-card {
  background: var(--sg-s1) !important;
  border-color: var(--sg-line) !important;
}

.lj-sg-dossier-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.lj-sg-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font: 700 11px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  border: 1px solid var(--sg-line);
}

.lj-sg-sentence-box {
  margin: 12px 0;
  padding: 13px 14px;
  border-radius: 13px;
  background: var(--sg-pitch);
  border: 1px solid var(--sg-line);
  display: grid;
  gap: 6px;
}

.lj-sg-sentence-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.lj-sg-jp-line {
  font-size: clamp(18px, 1.65vw, 22px);
  font-weight: 600;
  line-height: 1.55;
  color: var(--sg-fg);
  margin: 0 !important;
  cursor: pointer;
}

.lj-sg-gloss {
  font-size: 13.5px;
  color: var(--sg-fg);
  margin: 0 !important;
}

.lj-sg-tip {
  font-size: 12.5px;
  color: var(--sg-sub);
  margin: 0 !important;
  line-height: 1.5;
}

.lj-sg-kanji-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  margin-top: 2px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  background: var(--sg-s2);
  border: 1px solid var(--sg-line);
  color: var(--sg-sub);
}

.lj-sg-cta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 12px 0;
}

.lj-screen .lj-sg-root button.lj-sg-launch-btn {
  flex: 1 1 180px;
  min-height: 44px !important;
  padding: 10px 16px !important;
  border-radius: 12px !important;
  background: var(--sg-fg) !important;
  color: var(--sg-pitch) !important;
  border: 1px solid transparent !important;
  font-weight: 700 !important;
  font-size: 14px !important;
}

.lj-screen .lj-sg-root button.lj-sg-launch-btn:hover {
  opacity: 0.92;
  color: var(--sg-pitch) !important;
  background: var(--sg-fg) !important;
}

.lj-screen .lj-sg-root button.lj-sg-secondary-btn {
  min-height: 44px !important;
  padding: 9px 13px !important;
  border-radius: 12px !important;
  background: var(--sg-s2) !important;
  border: 1px solid var(--sg-line-strong) !important;
  color: var(--sg-fg) !important;
  font-size: 13px !important;
}

.lj-screen .lj-sg-root button.lj-sg-secondary-btn:hover {
  border-color: var(--sg-accent) !important;
  color: var(--sg-accent) !important;
}

.lj-sg-matrix {
  display: grid;
  gap: 6px;
  margin: 12px 0;
}

.lj-sg-section-label {
  font: 700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--sg-sub);
  margin-bottom: 4px;
}

.lj-screen .lj-sg-root button.lj-sg-stage-row {
  display: grid !important;
  grid-template-columns: 24px 1fr auto auto;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 0 !important;
  padding: 8px 11px !important;
  border-radius: 10px !important;
  background: var(--sg-s2) !important;
  border: 1px solid var(--sg-line) !important;
  color: var(--sg-fg) !important;
  text-align: left;
  font-size: 12.5px !important;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.lj-screen .lj-sg-root button.lj-sg-stage-row:hover {
  border-color: var(--sg-accent) !important;
  background: var(--sg-s3) !important;
  color: var(--sg-fg) !important;
}

.lj-sg-stage-idx {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  font: 700 11px ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--sg-pitch);
  border: 1px solid var(--sg-line);
  color: var(--sg-sub);
}

.lj-sg-stage-pill {
  padding: 2px 8px;
  border-radius: 999px;
  font: 700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.04em;
}

.lj-sg-deps-block {
  display: grid;
  gap: 10px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--sg-line);
}

.lj-sg-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lj-screen .lj-sg-root button.lj-sg-dep-chip {
  display: inline-flex !important;
  align-items: center;
  gap: 6px;
  min-height: 0 !important;
  padding: 5px 10px !important;
  border-radius: 999px !important;
  background: var(--sg-s2) !important;
  border: 1px solid var(--sg-line) !important;
  color: var(--sg-fg) !important;
  font-size: 12px !important;
  font-weight: 600 !important;
}

.lj-screen .lj-sg-root button.lj-sg-dep-chip:hover {
  border-color: var(--sg-accent) !important;
  background: color-mix(in srgb, var(--sg-accent) 10%, var(--sg-s2)) !important;
  color: var(--sg-accent) !important;
}

/* AI.RI Strategic Path Advisor */
.lj-sg-airi-card {
  background: var(--sg-s1);
  border: 1px solid var(--sg-line-strong);
  border-radius: var(--sg-radius);
  padding: 14px 16px;
  display: grid;
  gap: 9px;
}

.lj-sg-airi-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lj-sg-airi-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--sg-accent);
}

.lj-sg-airi-jp {
  font-size: 13px;
  color: var(--sg-fg);
  margin: 0 !important;
  font-weight: 600;
}

.lj-sg-airi-body {
  font-size: 12.5px;
  color: var(--sg-sub);
  margin: 0 !important;
  line-height: 1.5;
}

.lj-sg-airi-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lj-screen .lj-sg-root button.lj-sg-airi-jump {
  min-height: 0 !important;
  padding: 7px 12px !important;
  border-radius: 10px !important;
  background: color-mix(in srgb, var(--sg-accent) 14%, var(--sg-s2)) !important;
  border: 1px solid color-mix(in srgb, var(--sg-accent) 45%, var(--sg-line)) !important;
  color: var(--sg-accent) !important;
  font-size: 12.5px !important;
  font-weight: 700 !important;
}

.lj-screen .lj-sg-root button.lj-sg-airi-jump:hover {
  background: color-mix(in srgb, var(--sg-accent) 22%, var(--sg-s2)) !important;
}

.lj-screen .lj-sg-root button.lj-sg-airi-voice {
  min-height: 0 !important;
  padding: 6px 9px !important;
  border-radius: 9px !important;
  background: var(--sg-s2) !important;
  border: 1px solid var(--sg-line) !important;
  color: var(--sg-sub) !important;
  font-size: 11.5px !important;
}

.lj-screen .lj-sg-root button.lj-sg-airi-voice:hover {
  color: var(--sg-accent) !important;
  border-color: var(--sg-accent) !important;
}

@media (min-width: 2000px) {
  .lj-sg-main-grid {
    grid-template-columns: minmax(0, 1.55fr) minmax(440px, 0.85fr);
    gap: 22px;
  }
  .lj-sg-folder-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding-top: 84px;
  }
}

@media (max-width: 1120px) {
  .lj-sg-main-grid {
    grid-template-columns: 1fr;
  }
  .lj-sg-dossier-sticky {
    position: static;
  }
  .lj-sg-telemetry-row {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .lj-sg-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .lj-sg-folder-grid {
    grid-template-columns: 1fr;
    padding-top: 64px;
  }
}
`;

export function LivingSkillGraph({
  save,
  now: nowProp,
  choose,
  onLaunchRoute,
  allRoutes: routesProp,
  recommendedRoute,
  selectedRoute,
  onSelectRoute,
  onInspectRoute,
  onSpeak,
}: LivingSkillGraphProps) {
  const routes = routesProp ?? defaultAllRoutes;
  const effectiveNow = nowProp ?? Date.now();
  const aiPick = useMemo(
    () => recommendedRoute ?? recommend(save, effectiveNow),
    [recommendedRoute, save, effectiveNow]
  );

  const [internalSelectedId, setInternalSelectedId] = useState<string>(() => aiPick.id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<GraphViewMode>('constellation');
  const [statusFilter, setStatusFilter] = useState<RouteFilterMode>('all');
  const [activeTierTab, setActiveTierTab] = useState<1 | 2 | 3 | 4>(() =>
    getRouteDifficultyTier(aiPick).tier
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (selectedRoute) {
      setInternalSelectedId(selectedRoute.id);
    }
  }, [selectedRoute]);

  const routeById = useMemo(() => {
    const map = new Map<string, Route>();
    routes.forEach((r) => map.set(r.id, r));
    return map;
  }, [routes]);

  const routeIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    routes.forEach((r, idx) => map.set(r.id, idx + 1));
    return map;
  }, [routes]);

  const formatOrder = useCallback(
    (route: Route) => String(routeIndexMap.get(route.id) ?? 1).padStart(2, '0'),
    [routeIndexMap]
  );

  const selected = useMemo(() => {
    const targetId = selectedRoute?.id ?? internalSelectedId;
    return routeById.get(targetId) ?? aiPick ?? routes[0];
  }, [selectedRoute, internalSelectedId, routeById, aiPick, routes]);

  const selectRoute = useCallback(
    (route: Route) => {
      setInternalSelectedId(route.id);
      setActiveTierTab(getRouteDifficultyTier(route).tier);
      onSelectRoute?.(route);
      onInspectRoute?.(route);
    },
    [onSelectRoute, onInspectRoute]
  );

  const launchRoute = useCallback(
    (route: Route, replayRecall?: boolean) => {
      if (onLaunchRoute) onLaunchRoute(route, replayRecall);
      else choose?.(route, replayRecall);
    },
    [onLaunchRoute, choose]
  );

  const speakJapanese = useCallback(
    (text: string) => {
      if (onSpeak) {
        onSpeak(text);
        return;
      }
      speakAiriVoice(text, {
        force: true,
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'sentence',
      });
    },
    [onSpeak]
  );

  // Precompute constellation layout coordinates
  const nodePositions = useMemo(() => computeConstellationPositions(routes), [routes]);

  // Reverse dependency index: routeId -> routes that directly require routeId
  const dependentsMap = useMemo(() => {
    const map = new Map<string, Route[]>();
    routes.forEach((r) => map.set(r.id, []));
    routes.forEach((r) => {
      r.requires.forEach((reqId) => {
        const list = map.get(reqId);
        if (list) list.push(r);
      });
    });
    return map;
  }, [routes]);

  // Per-route progress snapshot
  const progressMap = useMemo(() => {
    const map = new Map<
      string,
      {
        status: ReturnType<typeof progressFor>;
        kind: NodeStatusKind;
        tier: 1 | 2 | 3 | 4;
        model: string;
      }
    >();
    for (const r of routes) {
      const st = progressFor(save, r, effectiveNow);
      map.set(r.id, {
        status: st,
        kind: classifyRouteStatus(st),
        tier: getRouteDifficultyTier(r).tier,
        model: modelText(r),
      });
    }
    return map;
  }, [routes, save, effectiveNow]);

  // Constellation-wide KPI metrics
  const metrics = useMemo(() => {
    let masteredCount = 0;
    let readyCount = 0;
    let progressCount = 0;
    let dueCount = 0;
    let totalDoneStages = 0;
    let totalUnaidedStages = 0;
    const totalStages = routes.length * 6;

    for (const r of routes) {
      const entry = progressMap.get(r.id);
      if (!entry) continue;
      totalDoneStages += entry.status.done;
      totalUnaidedStages += entry.status.independent;
      if (entry.kind === 'mastered') masteredCount++;
      else if (entry.kind === 'due') dueCount++;
      else if (entry.kind === 'progress') progressCount++;
      else if (entry.kind === 'ready') readyCount++;
    }

    const overallClearPct =
      totalStages > 0 ? Math.round((totalDoneStages / totalStages) * 100) : 0;
    const overallUnaidedPct =
      totalDoneStages > 0 ? Math.round((totalUnaidedStages / totalDoneStages) * 100) : 0;

    return {
      totalRoutes: routes.length,
      masteredCount,
      readyCount,
      progressCount,
      dueCount,
      totalDoneStages,
      totalUnaidedStages,
      totalStages,
      overallClearPct,
      overallUnaidedPct,
    };
  }, [routes, progressMap]);

  // Filter & search matching set
  const filteredRouteIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = new Set<string>();
    for (const r of routes) {
      const entry = progressMap.get(r.id);
      if (!entry) continue;
      if (statusFilter === 'ready' && entry.kind !== 'ready' && entry.kind !== 'due') continue;
      if (statusFilter === 'progress' && entry.kind !== 'progress') continue;
      if (statusFilter === 'due' && entry.kind !== 'due') continue;
      if (statusFilter === 'mastered' && entry.kind !== 'mastered') continue;

      if (q) {
        const orderStr = formatOrder(r);
        const stageText = steps.map((s) => labels[s]).join(' ');
        const haystack = [
          orderStr,
          r.id,
          r.title,
          r.band,
          r.register,
          formatPartnerRole(r),
          entry.model,
          r.gloss,
          r.tip,
          stageText,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) continue;
      }
      matched.add(r.id);
    }
    return matched;
  }, [routes, progressMap, statusFilter, searchQuery, formatOrder]);

  const filteredRoutes = useMemo(
    () => routes.filter((r) => filteredRouteIds.has(r.id)),
    [routes, filteredRouteIds]
  );

  // Active focal node for lineage illumination (hovered takes priority over selected)
  const focalId = hoveredId ?? selected.id;

  const lineage = useMemo(() => {
    const directUp = new Set<string>();
    const transUp = new Set<string>();
    const directDown = new Set<string>();
    const transDown = new Set<string>();
    const upEdges = new Set<string>();
    const downEdges = new Set<string>();

    const focal = routeById.get(focalId);
    if (!focal) {
      return { directUp, transUp, directDown, transDown, upEdges, downEdges };
    }

    // BFS upstream (prerequisites)
    const upQueue: Array<{ id: string; depth: number }> = [];
    for (const reqId of focal.requires) {
      directUp.add(reqId);
      upEdges.add(`${reqId}->${focal.id}`);
      upQueue.push({ id: reqId, depth: 1 });
    }
    const visitedUp = new Set<string>([focal.id, ...focal.requires]);
    while (upQueue.length > 0) {
      const cur = upQueue.shift()!;
      const node = routeById.get(cur.id);
      if (!node) continue;
      for (const reqId of node.requires) {
        upEdges.add(`${reqId}->${node.id}`);
        if (!visitedUp.has(reqId)) {
          visitedUp.add(reqId);
          transUp.add(reqId);
          upQueue.push({ id: reqId, depth: cur.depth + 1 });
        }
      }
    }

    // BFS downstream (unlocks)
    const downQueue: Array<{ id: string; depth: number }> = [];
    const directChildren = dependentsMap.get(focal.id) ?? [];
    for (const child of directChildren) {
      directDown.add(child.id);
      downEdges.add(`${focal.id}->${child.id}`);
      downQueue.push({ id: child.id, depth: 1 });
    }
    const visitedDown = new Set<string>([focal.id, ...directChildren.map((c) => c.id)]);
    while (downQueue.length > 0) {
      const cur = downQueue.shift()!;
      const children = dependentsMap.get(cur.id) ?? [];
      for (const child of children) {
        downEdges.add(`${cur.id}->${child.id}`);
        if (!visitedDown.has(child.id)) {
          visitedDown.add(child.id);
          transDown.add(child.id);
          downQueue.push({ id: child.id, depth: cur.depth + 1 });
        }
      }
    }

    return { directUp, transUp, directDown, transDown, upEdges, downEdges };
  }, [focalId, routeById, dependentsMap]);

  // All dependency edges
  const edges = useMemo(() => {
    const out: Array<{
      key: string;
      fromId: string;
      toId: string;
      path: string;
    }> = [];
    for (const r of routes) {
      const toPos = nodePositions.get(r.id);
      if (!toPos) continue;
      for (const reqId of r.requires) {
        const fromPos = nodePositions.get(reqId);
        if (!fromPos) continue;
        out.push({
          key: `${reqId}->${r.id}`,
          fromId: reqId,
          toId: r.id,
          path: buildEdgePath(fromPos[0], fromPos[1], toPos[0], toPos[1]),
        });
      }
    }
    return out;
  }, [routes, nodePositions]);

  // Tier summaries for swimlanes, GlassFolderCards, and PeakMasteryChart
  const tierStats = useMemo(() => {
    return TIER_META.map((meta) => {
      const tierRoutes = routes.filter((r) => getRouteDifficultyTier(r).tier === meta.tier);
      const stagesTotal = tierRoutes.length * 6;
      let stagesDone = 0;
      let unaided = 0;
      let cleared = 0;
      let due = 0;
      for (const r of tierRoutes) {
        const entry = progressMap.get(r.id);
        if (!entry) continue;
        stagesDone += entry.status.done;
        unaided += entry.status.independent;
        if (entry.kind === 'mastered') cleared++;
        if (entry.kind === 'due') due++;
      }
      const pct = stagesTotal > 0 ? Math.round((stagesDone / stagesTotal) * 100) : 0;

      // Pick top 5 most actionable routes to fan out as GlassFolderCard preview sheets
      const prioritized = [...tierRoutes].sort((a, b) => {
        const rank = (k: NodeStatusKind) =>
          k === 'due' ? 0 : k === 'progress' ? 1 : k === 'ready' ? 2 : k === 'mastered' ? 3 : 4;
        const ka = progressMap.get(a.id)?.kind ?? 'locked';
        const kb = progressMap.get(b.id)?.kind ?? 'locked';
        return rank(ka) - rank(kb);
      });

      const files: FolderFile[] = prioritized.slice(0, 5).map((r) => {
        const entry = progressMap.get(r.id)!;
        return {
          id: r.id,
          name: `${formatOrder(r)} · ${r.title}`,
          jp: entry.model,
          meta: entry.kind === 'due' ? 'Due' : `${entry.status.done}/6`,
          status:
            entry.kind === 'mastered'
              ? 'done'
              : entry.kind === 'progress' || entry.kind === 'due'
                ? 'active'
                : 'new',
        };
      });

      return {
        ...meta,
        routes: tierRoutes,
        cleared,
        due,
        stagesDone,
        stagesTotal,
        unaided,
        pct,
        files,
      };
    });
  }, [routes, progressMap, formatOrder]);

  // PeakMasteryChart series (real tier trajectory & 6-stage mastery trajectory from save)
  const chartSeriesByPeriod = useMemo<Record<string, PeakMasterySeries>>(() => {
    const tierData = tierStats.map((t) => t.pct);
    const tierLabels = tierStats.map((t) => `${t.shortCode} (${t.stagesDone}/${t.stagesTotal})`);
    const stageData = steps.map((st) => {
      const doneCount = routes.filter((r) => Boolean(skill(save, r, st)?.complete)).length;
      return routes.length > 0 ? Math.round((doneCount / routes.length) * 100) : 0;
    });
    const stageLabels = steps.map((st) => labels[st]);

    return {
      Tiers: {
        data: tierData,
        labels: tierLabels,
        value: metrics.overallClearPct,
        valueSuffix: '%',
        caption: `${metrics.totalDoneStages}/${metrics.totalStages} stages across Tiers 1 to 4`,
      },
      Stages: {
        data: stageData,
        labels: stageLabels,
        value: metrics.overallUnaidedPct,
        valueSuffix: '%',
        caption: `${metrics.totalUnaidedStages} unaided stages across 6 skill axes`,
      },
    };
  }, [tierStats, routes, save, metrics]);

  // Selected route details
  const selectedEntry = progressMap.get(selected.id)!;
  const selectedStatus = selectedEntry.status;
  const selectedKind = selectedEntry.kind;
  const selectedBadge = statusBadgeMeta(selectedKind);
  const selectedKanji = useMemo(
    () => getRouteKanjiReadiness(save, selected),
    [save, selected]
  );
  const selectedUnlocks = dependentsMap.get(selected.id) ?? [];
  const selectedMasteryPct = Math.round((selectedStatus.done / 6) * 100);
  const selectedUnaidedPct =
    selectedStatus.done > 0
      ? Math.round((selectedStatus.independent / selectedStatus.done) * 100)
      : selectedKanji.readinessPct;

  // AI.RI Strategic Path Advisor reasoning
  const aiPickEntry = progressMap.get(aiPick.id);
  const aiPickKanji = useMemo(() => getRouteKanjiReadiness(save, aiPick), [save, aiPick]);
  const aiPickTrap = useMemo(
    () => getGrammarCoachingCue(save, aiPick, effectiveNow),
    [save, aiPick, effectiveNow]
  );

  const aiAdvisor = useMemo(() => {
    const st = aiPickEntry?.status ?? progressFor(save, aiPick, effectiveNow);
    if (st.next === 'return' && st.ready) {
      return {
        jpLead: '記憶の定着チェックが来てるよ。今がベストタイミング。',
        reason: `Route ${formatOrder(aiPick)} (${aiPick.title}) has a due FSRS recall check. Completing it unaided expands your stability interval cleanly.`,
        tag: 'FSRS Recall Priority',
      };
    }
    if (aiPickTrap) {
      return {
        jpLead: '弱点パターンを補強するルートを選んだよ。',
        reason: `Route ${formatOrder(aiPick)} (${aiPick.title}) directly reinforces your active grammar focus (${aiPickTrap.label}) with ${aiPickKanji.readinessPct}% kanji readiness.`,
        tag: 'Grammar Reinforcement',
      };
    }
    if (st.started && st.next) {
      return {
        jpLead: '途中のルートを仕上げよう。あと少しだよ。',
        reason: `Route ${formatOrder(aiPick)} (${aiPick.title}) is already ${st.done}/6 stages complete. Finish ${labels[st.next]} next to unlock downstream Can-Do nodes.`,
        tag: 'Active Continuity',
      };
    }
    return {
      jpLead: '前提条件クリア済み。次はこのルートが自然だよ。',
      reason: `Route ${formatOrder(aiPick)} (${aiPick.title}) has all prerequisites met and ${aiPickKanji.summaryLabel.toLowerCase()}.`,
      tag: 'Optimal Next Unlock',
    };
  }, [aiPick, aiPickEntry, aiPickKanji, aiPickTrap, effectiveNow, formatOrder, save]);

  const hoveredRoute = hoveredId ? routeById.get(hoveredId) ?? null : null;
  const hoveredPos = hoveredId ? nodePositions.get(hoveredId) ?? null : null;
  const hoveredEntry = hoveredId ? progressMap.get(hoveredId) ?? null : null;

  // Tooltip anchoring inside SVG percentage space so it never clips
  const tooltipStyle = useMemo<CSSProperties | undefined>(() => {
    if (!hoveredPos) return undefined;
    const [hx, hy] = hoveredPos;
    const xPct = (hx / SVG_W) * 100;
    const yPct = (hy / SVG_H) * 100;
    const alignRight = xPct > 68;
    const flipAbove = yPct > 64;
    return {
      left: alignRight ? undefined : `${Math.min(72, Math.max(4, xPct + 2.4))}%`,
      right: alignRight ? `${Math.max(3, 100 - xPct + 2.4)}%` : undefined,
      top: flipAbove ? undefined : `${Math.min(74, Math.max(4, yPct + 4))}%`,
      bottom: flipAbove ? `${Math.max(4, 100 - yPct + 5)}%` : undefined,
    };
  }, [hoveredPos]);

  const activeTierData = tierStats.find((t) => t.tier === activeTierTab) ?? tierStats[0];

  const primaryCtaLabel =
    selectedKind === 'due'
      ? 'Run Recall Check'
      : selectedStatus.ready && selectedStatus.next
        ? selectedStatus.started
          ? `Continue · ${labels[selectedStatus.next]}`
          : 'Start Route'
        : 'Practice Again';

  const hasActiveFilter = statusFilter !== 'all' || searchQuery.trim().length > 0;

  return (
    <div className="lj-sg-root" data-testid="living-skill-graph">
      <style>{GRAPH_SCOPED_CSS}</style>

      {/* Header + View Switcher */}
      <div className="lj-sg-header">
        <div className="lj-sg-title-wrap">
          <div className="lj-kicker">60 Can-Do Routes · Dependency Constellation</div>
          <h2>Skill Graph & Route Command</h2>
          <p>
            Trace prerequisite chains from Tier 1 Core Survival to Tier 4 Nuance, inspect 6-stage mastery rings, or browse smoked-obsidian Tier Dossiers.
          </p>
        </div>

        <SegmentedPillTabs<GraphViewMode>
          value={viewMode}
          onChange={setViewMode}
          ariaLabel="Skill Graph view mode"
          size="md"
          variant="glass"
          data-testid="sg-view-tabs"
          items={[
            {
              id: 'constellation',
              label: 'Constellation',
              icon: <Network size={14} />,
              badge: routes.length,
              testId: 'sg-view-constellation',
            },
            {
              id: 'dossiers',
              label: 'Tier Dossiers',
              icon: <FolderKanban size={14} />,
              badge: 4,
              testId: 'sg-view-dossiers',
            },
          ]}
        />
      </div>

      {/* Top Telemetry KPI Bar */}
      <div className="lj-sg-kpis" data-testid="sg-telemetry-kpis">
        <div className="lj-sg-kpi-card">
          <span className="lj-sg-kpi-label">Routes Cleared</span>
          <div className="lj-sg-kpi-val">
            <OdometerCounter value={metrics.masteredCount} suffix={` / ${metrics.totalRoutes}`} />
          </div>
          <span className="lj-sg-kpi-sub">{metrics.overallClearPct}% total stage clearance</span>
        </div>

        <div className="lj-sg-kpi-card">
          <span className="lj-sg-kpi-label">Unaided Stages</span>
          <div className="lj-sg-kpi-val" style={{ color: 'var(--sg-emerald)' }}>
            <OdometerCounter value={metrics.totalUnaidedStages} suffix={` / ${metrics.totalStages}`} />
          </div>
          <span className="lj-sg-kpi-sub">
            {metrics.totalDoneStages > 0
              ? `${metrics.overallUnaidedPct}% solo accuracy`
              : 'Complete stages unaided'}
          </span>
        </div>

        <div className="lj-sg-kpi-card">
          <span className="lj-sg-kpi-label">Ready Next</span>
          <div className="lj-sg-kpi-val" style={{ color: 'var(--sg-accent)' }}>
            <OdometerCounter value={metrics.readyCount + metrics.progressCount} />
          </div>
          <span className="lj-sg-kpi-sub">
            {metrics.progressCount} active · {metrics.readyCount} unlocked
          </span>
        </div>

        <div className="lj-sg-kpi-card">
          <span className="lj-sg-kpi-label">Recall Due</span>
          <div
            className="lj-sg-kpi-val"
            style={{ color: metrics.dueCount > 0 ? 'var(--sg-amber)' : 'var(--sg-fg)' }}
          >
            <OdometerCounter value={metrics.dueCount} />
          </div>
          <span className="lj-sg-kpi-sub">
            {metrics.dueCount > 0 ? 'FSRS delayed checks ready' : 'All recalls on schedule'}
          </span>
        </div>
      </div>

      {/* Filter Strip + Search Box */}
      <div className="lj-sg-toolbar">
        <SegmentedPillTabs<RouteFilterMode>
          value={statusFilter}
          onChange={setStatusFilter}
          ariaLabel="Filter routes by mastery status"
          size="sm"
          variant="subtle"
          data-testid="sg-status-tabs"
          items={[
            { id: 'all', label: `All (${routes.length})`, testId: 'sg-filter-all' },
            {
              id: 'ready',
              label: 'Ready Next',
              badge: metrics.readyCount + metrics.dueCount,
              testId: 'sg-filter-ready',
            },
            {
              id: 'progress',
              label: 'In Progress',
              badge: metrics.progressCount,
              testId: 'sg-filter-progress',
            },
            {
              id: 'due',
              label: 'Recall Due',
              badge: metrics.dueCount,
              testId: 'sg-filter-due',
            },
            {
              id: 'mastered',
              label: 'Mastered',
              badge: metrics.masteredCount,
              testId: 'sg-filter-mastered',
            },
          ]}
        />

        <div className="lj-sg-search-wrap">
          <Search size={14} className="lj-sg-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="lj-sg-search-input"
            data-testid="sg-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Locate route, Japanese phrase, or stage..."
            aria-label="Search 60 Can-Do routes"
          />
          {searchQuery && (
            <button
              type="button"
              className="lj-sg-clear-btn"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Main Split Stage: Left Constellation / Tier Dossiers + Right Command Dossier */}
      <div className="lj-sg-main-grid">
        <div className="lj-sg-left-col">
          <SpotlightGlowCard
            glowColor="blue"
            intensity="subtle"
            padding="md"
            className="lj-sg-stage-card"
            data-testid="sg-stage-panel"
          >
            {viewMode === 'constellation' ? (
              <>
                <div className="lj-sg-stage-head">
                  <div>
                    <div className="lj-kicker">Tier-Banded Mastery Constellation</div>
                    <ProgressiveFluxBar
                      progress={metrics.overallClearPct}
                      label="60-Route Constellation Clearance"
                      sublabel={`${metrics.masteredCount}/60 cleared · ${metrics.totalDoneStages}/360 stages`}
                      size="sm"
                      tone="flux"
                      data-testid="sg-overall-flux"
                    />
                  </div>
                  <div className="lj-sg-legend" aria-label="Node status legend">
                    <span className="lj-sg-legend-item">
                      <i className="lj-sg-legend-dot" style={{ background: '#34d399' }} />
                      Mastered
                    </span>
                    <span className="lj-sg-legend-item">
                      <i className="lj-sg-legend-dot" style={{ background: '#7dd3fc' }} />
                      In Progress / Prereqs
                    </span>
                    <span className="lj-sg-legend-item">
                      <i className="lj-sg-legend-dot" style={{ background: '#f59e0b' }} />
                      Recall Due
                    </span>
                    <span className="lj-sg-legend-item">
                      <i className="lj-sg-legend-dot" style={{ background: '#a78bfa' }} />
                      Downstream Unlock
                    </span>
                  </div>
                </div>

                {/* Tier-Banded Interactive SVG Constellation */}
                <div
                  className="lj-sg-canvas-wrap"
                  data-testid="sg-constellation-canvas"
                  onPointerLeave={() => setHoveredId(null)}
                >
                  <svg
                    className="lj-sg-svg"
                    viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                    role="group"
                    aria-label="60 Can-Do Routes Dependency Constellation"
                  >
                    <defs>
                      <marker
                        id="sg-arrow-up"
                        viewBox="0 0 8 8"
                        refX="7"
                        refY="4"
                        markerWidth="5"
                        markerHeight="5"
                        orient="auto"
                      >
                        <path d="M 0 1 L 7 4 L 0 7 z" fill="#7dd3fc" />
                      </marker>
                      <marker
                        id="sg-arrow-down"
                        viewBox="0 0 8 8"
                        refX="7"
                        refY="4"
                        markerWidth="5"
                        markerHeight="5"
                        orient="auto"
                      >
                        <path d="M 0 1 L 7 4 L 0 7 z" fill="#34d399" />
                      </marker>
                    </defs>

                    {/* Tier Swimlane Bands */}
                    {TIER_BANDS.map((band, idx) => {
                      const tStat = tierStats[idx];
                      const midY = (band.y0 + band.y1) / 2;
                      return (
                        <g key={band.tier}>
                          <rect
                            x={0}
                            y={band.y0}
                            width={SVG_W}
                            height={band.y1 - band.y0}
                            fill={idx % 2 === 0 ? 'var(--sg-band-a)' : 'var(--sg-band-b)'}
                          />
                          {idx > 0 && (
                            <line
                              x1={0}
                              y1={band.y0}
                              x2={SVG_W}
                              y2={band.y0}
                              stroke="var(--sg-divider)"
                              strokeWidth={1}
                            />
                          )}
                          {/* Left Swimlane Rail Label */}
                          <line
                            x1={RAIL_W}
                            y1={band.y0}
                            x2={RAIL_W}
                            y2={band.y1}
                            stroke="var(--sg-divider)"
                            strokeWidth={1}
                          />
                          <rect
                            x={10}
                            y={midY - 22}
                            width={3}
                            height={44}
                            rx={1.5}
                            fill={tStat.accent}
                            opacity={0.78}
                          />
                          <text
                            x={20}
                            y={midY - 6}
                            fill="var(--sg-fg)"
                            fontSize={11.5}
                            fontWeight={700}
                            letterSpacing="0.03em"
                          >
                            {tStat.swimlaneTitle}
                          </text>
                          <text
                            x={20}
                            y={midY + 9}
                            fill="var(--sg-sub)"
                            fontSize={9.5}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            {tStat.swimlaneSub}
                          </text>
                          <text
                            x={20}
                            y={midY + 23}
                            fill={tStat.accent}
                            fontSize={9.5}
                            fontWeight={700}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            {tStat.cleared}/{tStat.routes.length} · {tStat.pct}%
                          </text>
                        </g>
                      );
                    })}

                    {/* Dependency Bezier Edges (dim unrelated, illuminate upstream cyan & downstream emerald/violet) */}
                    <g aria-hidden="true">
                      {edges.map((edge) => {
                        const isDirectUp =
                          edge.toId === focalId && lineage.directUp.has(edge.fromId);
                        const isTransUp = !isDirectUp && lineage.upEdges.has(edge.key);
                        const isDirectDown =
                          edge.fromId === focalId && lineage.directDown.has(edge.toId);
                        const isTransDown = !isDirectDown && lineage.downEdges.has(edge.key);

                        let stroke = 'var(--sg-edge-dim)';
                        let strokeWidth = 1.1;
                        let dash: string | undefined;
                        let markerEnd: string | undefined;

                        if (isDirectUp) {
                          stroke = '#7dd3fc';
                          strokeWidth = 2.2;
                          markerEnd = 'url(#sg-arrow-up)';
                        } else if (isTransUp) {
                          stroke = 'rgba(125, 211, 252, 0.45)';
                          strokeWidth = 1.45;
                          dash = '4 3';
                        } else if (isDirectDown) {
                          stroke = '#34d399';
                          strokeWidth = 2.2;
                          markerEnd = 'url(#sg-arrow-down)';
                        } else if (isTransDown) {
                          stroke = 'rgba(167, 139, 250, 0.46)';
                          strokeWidth = 1.45;
                          dash = '4 3';
                        }

                        return (
                          <path
                            key={edge.key}
                            d={edge.path}
                            fill="none"
                            stroke={stroke}
                            strokeWidth={strokeWidth}
                            strokeDasharray={dash}
                            markerEnd={markerEnd}
                            style={{ transition: 'stroke 160ms ease, stroke-width 160ms ease' }}
                          />
                        );
                      })}
                    </g>

                    {/* 60 Interactive Route Nodes with 6-Segment Radial Mastery Rings */}
                    {routes.map((r) => {
                      const pos = nodePositions.get(r.id);
                      const entry = progressMap.get(r.id);
                      if (!pos || !entry) return null;
                      const [x, y] = pos;
                      const isSelected = r.id === selected.id;
                      const isHovered = r.id === hoveredId;
                      const isAiPick = r.id === aiPick.id;
                      const isInFilter = filteredRouteIds.has(r.id);
                      const isDirectUp = lineage.directUp.has(r.id);
                      const isDirectDown = lineage.directDown.has(r.id);
                      const isLineageMember =
                        isSelected ||
                        isHovered ||
                        isDirectUp ||
                        isDirectDown ||
                        lineage.transUp.has(r.id) ||
                        lineage.transDown.has(r.id);

                      const nodeOpacity = !isInFilter
                        ? 0.2
                        : hoveredId && !isLineageMember
                          ? 0.42
                          : entry.kind === 'locked' && !isLineageMember
                            ? 0.62
                            : 1;

                      const coreFill =
                        isSelected
                          ? 'var(--sg-node-selected-bg)'
                          : entry.kind === 'mastered'
                            ? 'var(--sg-node-mastered-bg)'
                            : entry.kind === 'due'
                              ? 'var(--sg-node-due-bg)'
                              : entry.kind === 'progress'
                                ? 'var(--sg-node-progress-bg)'
                                : entry.kind === 'ready'
                                  ? 'var(--sg-node-ready-bg)'
                                  : 'var(--sg-node-locked-bg)';

                      const coreStroke =
                        isSelected
                          ? 'var(--sg-accent)'
                          : isDirectUp
                            ? 'var(--sg-accent)'
                            : isDirectDown
                              ? 'var(--sg-emerald)'
                              : entry.kind === 'mastered'
                                ? 'var(--sg-emerald)'
                                : entry.kind === 'due'
                                  ? 'var(--sg-amber)'
                                  : entry.kind === 'progress'
                                    ? 'var(--sg-accent)'
                                    : entry.kind === 'ready'
                                      ? 'var(--sg-node-ready-stroke)'
                                      : 'var(--sg-node-locked-stroke)';

                      const numFill = isSelected
                        ? 'var(--sg-node-selected-fg)'
                        : entry.kind === 'mastered'
                          ? 'var(--sg-emerald)'
                          : entry.kind === 'due'
                            ? 'var(--sg-amber)'
                            : entry.kind === 'progress'
                              ? 'var(--sg-accent)'
                              : entry.kind === 'ready'
                                ? 'var(--sg-node-ready-fg)'
                                : 'var(--sg-node-locked-fg)';

                      return (
                        <g
                          key={r.id}
                          className="lj-sg-node-g"
                          transform={`translate(${x}, ${y})`}
                          opacity={nodeOpacity}
                          role="button"
                          tabIndex={0}
                          aria-label={`Inspect Can-Do ${formatOrder(r)} ${r.title}, ${entry.status.done} of 6 stages complete`}
                          aria-pressed={isSelected}
                          data-testid={`sg-node-${r.id}`}
                          data-status={entry.kind}
                          onMouseEnter={() => setHoveredId(r.id)}
                          onFocus={() => setHoveredId(r.id)}
                          onBlur={() => setHoveredId((prev) => (prev === r.id ? null : prev))}
                          onClick={() => selectRoute(r)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              selectRoute(r);
                            }
                          }}
                        >
                          {/* AI.RI Recommended Pulsing Orbital Ring */}
                          {isAiPick && (
                            <circle
                              className="lj-sg-airi-orbit"
                              cx={0}
                              cy={0}
                              r={25.5}
                              fill="none"
                              stroke="#7dd3fc"
                              strokeWidth={1.6}
                              strokeDasharray="5 4"
                            />
                          )}

                          {/* Active Selection Halo */}
                          {(isSelected || isHovered) && (
                            <circle
                              cx={0}
                              cy={0}
                              r={24.5}
                              fill="none"
                              stroke={isSelected ? 'var(--sg-fg)' : 'var(--sg-accent)'}
                              strokeWidth={isSelected ? 1.6 : 1.1}
                              opacity={isSelected ? 0.72 : 0.55}
                            />
                          )}

                          {/* 6-Segment Radial Mastery Ring */}
                          {RING_SEGMENTS.map((arcPath, segIdx) => {
                            const stKey = steps[segIdx];
                            const rec = skill(save, r, stKey);
                            let segStroke = 'var(--sg-ring-empty)';
                            if (rec?.complete) {
                              segStroke = rec.lastIndependent > 0 ? '#34d399' : '#7dd3fc';
                            } else if (stKey === 'return' && entry.kind === 'due') {
                              segStroke = '#f59e0b';
                            }
                            return (
                              <path
                                key={stKey}
                                d={arcPath}
                                fill="none"
                                stroke={segStroke}
                                strokeWidth={2.7}
                                strokeLinecap="round"
                              />
                            );
                          })}

                          {/* Node Obsidian Core */}
                          <circle
                            className="lj-sg-node-core"
                            cx={0}
                            cy={0}
                            r={15.5}
                            fill={coreFill}
                            stroke={coreStroke}
                            strokeWidth={isSelected || isDirectUp || isDirectDown ? 1.9 : 1.2}
                          />

                          {/* Route Number */}
                          <text
                            x={0}
                            y={4}
                            textAnchor="middle"
                            fill={numFill}
                            fontSize={10.5}
                            fontWeight={700}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            {formatOrder(r)}
                          </text>

                          {/* AI.RI Pick Beacon Dot */}
                          {isAiPick && (
                            <circle
                              cx={14}
                              cy={-14}
                              r={4}
                              fill="#7dd3fc"
                              stroke="#050506"
                              strokeWidth={1.4}
                            />
                          )}

                          {/* Recall Due Amber Beacon */}
                          {entry.kind === 'due' && !isAiPick && (
                            <circle
                              cx={14}
                              cy={-14}
                              r={3.8}
                              fill="#f59e0b"
                              stroke="#050506"
                              strokeWidth={1.3}
                            />
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Floating Hover Tooltip */}
                  {hoveredRoute && hoveredEntry && tooltipStyle && (
                    <div
                      className="lj-sg-tooltip"
                      style={tooltipStyle}
                      data-testid="sg-hover-tooltip"
                    >
                      <div className="lj-sg-tooltip-top">
                        <span>
                          #{formatOrder(hoveredRoute)} · T{hoveredEntry.tier}
                          {hoveredRoute.id === aiPick.id ? ' · AI.RI PICK' : ''}
                        </span>
                        <span style={{ color: statusBadgeMeta(hoveredEntry.kind).color }}>
                          {statusBadgeMeta(hoveredEntry.kind).label}
                        </span>
                      </div>
                      <div className="lj-sg-tooltip-title">{hoveredRoute.title}</div>
                      <div className="lj-sg-tooltip-jp" lang="ja">
                        {hoveredEntry.model}
                      </div>
                      <div className="lj-sg-tooltip-meta">
                        <span>
                          {hoveredEntry.status.done}/6 stages · {hoveredEntry.status.independent} unaided
                        </span>
                        <span>
                          {hoveredRoute.requires.length} req · {(dependentsMap.get(hoveredRoute.id) ?? []).length} unlocks
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Lineage Readout Bar */}
                <div className="lj-sg-lineage-bar">
                  <span>
                    Focused:{' '}
                    <strong style={{ color: 'var(--sg-fg)' }}>
                      #{formatOrder(routeById.get(focalId) ?? selected)} {(routeById.get(focalId) ?? selected).title}
                    </strong>
                  </span>
                  <span>
                    <strong style={{ color: 'var(--sg-accent)' }}>
                      {lineage.directUp.size} direct prereq{lineage.directUp.size === 1 ? '' : 's'}
                    </strong>
                    {' · '}
                    <strong style={{ color: 'var(--sg-emerald)' }}>
                      {lineage.directDown.size} direct unlock{lineage.directDown.size === 1 ? '' : 's'}
                    </strong>
                    {hasActiveFilter ? ` · Showing ${filteredRoutes.length}/${routes.length}` : ''}
                  </span>
                </div>

                {/* Compact Quick-Scan Route Rail */}
                <div className="lj-sg-quick-rail" data-testid="sg-quick-rail">
                  {filteredRoutes.length === 0 ? (
                    <div style={{ padding: '12px 6px', fontSize: 13, color: 'var(--sg-sub)' }}>
                      No routes match the current filter. Clear search or switch status tab.
                    </div>
                  ) : (
                    filteredRoutes.map((r) => {
                      const entry = progressMap.get(r.id)!;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          className="lj-sg-rail-btn"
                          data-selected={r.id === selected.id ? 'true' : undefined}
                          onMouseEnter={() => setHoveredId(r.id)}
                          onMouseLeave={() => setHoveredId((p) => (p === r.id ? null : p))}
                          onClick={() => selectRoute(r)}
                        >
                          <span className="lj-sg-rail-num">{formatOrder(r)}</span>
                          <span className="lj-sg-rail-mid">
                            <span className="lj-sg-rail-title">{r.title}</span>
                            <span className="lj-sg-rail-sub">
                              T{entry.tier} · {entry.kind === 'due' ? 'Recall Due' : `${entry.status.done}/6 stages`}
                            </span>
                          </span>
                          <span className="lj-sg-pips" aria-hidden="true">
                            {steps.map((st) => {
                              const rec = skill(save, r, st);
                              const bg = rec?.complete
                                ? rec.lastIndependent > 0
                                  ? '#34d399'
                                  : '#7dd3fc'
                                : st === 'return' && entry.kind === 'due'
                                  ? '#f59e0b'
                                  : undefined;
                              return (
                                <span
                                  key={st}
                                  className="lj-sg-pip"
                                  style={bg ? { background: bg } : undefined}
                                />
                              );
                            })}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              /* Tier Dossiers View with Smoked-Obsidian GlassFolderCards */
              <div data-testid="sg-tier-dossiers-view">
                <div className="lj-sg-folder-intro">
                  <div>
                    <div className="lj-kicker">Smoked-Obsidian Tier Dossiers</div>
                    <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--sg-sub)' }}>
                      Hover any tier folder to fan preview routes upward. Click a sheet to inspect its command dossier, or click a folder to filter its route roster below.
                    </p>
                  </div>
                </div>

                <div className="lj-sg-folder-grid" data-testid="sg-tier-folder-grid">
                  {tierStats.map((tStat) => (
                    <GlassFolderCard
                      key={tStat.tier}
                      data-testid={`sg-tier-folder-${tStat.tier}`}
                      label={tStat.folderLabel}
                      kicker={tStat.folderKicker}
                      meta={`${tStat.cleared}/${tStat.routes.length} cleared · ${tStat.stagesDone}/${tStat.stagesTotal} stages`}
                      badge={tStat.due > 0 ? `${tStat.due} due` : `${tStat.pct}%`}
                      progress={tStat.pct}
                      accentColor={tStat.accent}
                      active={activeTierTab === tStat.tier}
                      tone="dark"
                      art={tStat.art}
                      seed={tStat.tier * 41 + 7}
                      files={tStat.files}
                      action="none"
                      onPrimaryClick={() => setActiveTierTab(tStat.tier)}
                      onFileSelect={(file) => {
                        setActiveTierTab(tStat.tier);
                        const match = file.id ? routeById.get(file.id) : undefined;
                        if (match) selectRoute(match);
                      }}
                    />
                  ))}
                </div>

                {/* Selected Tier Roster below folders */}
                <div className="lj-sg-tier-list-head">
                  <div>
                    <div className="lj-kicker">
                      {formatArcDisplay(activeTierData.tier - 1).tierLabel} · {activeTierData.routes.length} Routes
                    </div>
                    <strong style={{ fontSize: 15, color: 'var(--sg-fg)' }}>
                      {activeTierData.folderLabel}
                    </strong>
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--sg-sub)' }}>
                    {activeTierData.stagesDone}/{activeTierData.stagesTotal} stages · {activeTierData.unaided} unaided
                  </span>
                </div>

                <div className="lj-sg-quick-rail" style={{ maxHeight: 280 }}>
                  {activeTierData.routes
                    .filter((r) => !hasActiveFilter || filteredRouteIds.has(r.id))
                    .map((r) => {
                      const entry = progressMap.get(r.id)!;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          className="lj-sg-rail-btn"
                          data-selected={r.id === selected.id ? 'true' : undefined}
                          onClick={() => selectRoute(r)}
                        >
                          <span className="lj-sg-rail-num">{formatOrder(r)}</span>
                          <span className="lj-sg-rail-mid">
                            <span className="lj-sg-rail-title">{r.title}</span>
                            <span className="lj-sg-rail-sub" lang="ja">
                              {entry.model}
                            </span>
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: statusBadgeMeta(entry.kind).color,
                            }}
                          >
                            {entry.kind === 'due' ? 'Due' : `${entry.status.done}/6`}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </SpotlightGlowCard>

          {/* Constellation Telemetry Footer: RetentionSemicircleGauge + PeakMasteryChart */}
          <div className="lj-sg-telemetry-row" data-testid="sg-telemetry-footer">
            <RetentionSemicircleGauge
              data-testid="sg-retention-gauge"
              kicker="READINESS"
              title="Unaided Mastery Ratio"
              subtitle={`Route #${formatOrder(selected)} vs full 60-route constellation`}
              value={selectedUnaidedPct}
              accentColor="#7dd3fc"
              accentColorEnd="#34d399"
              modes={[
                {
                  id: 'selected',
                  label: `Route #${formatOrder(selected)}`,
                  value: selectedUnaidedPct,
                  footnote:
                    selectedStatus.done > 0
                      ? `${selectedStatus.independent}/${selectedStatus.done} stages unaided · ${selectedKanji.readinessPct}% kanji ready`
                      : `${selectedKanji.summaryLabel}`,
                },
                {
                  id: 'constellation',
                  label: 'All 60',
                  value: metrics.overallUnaidedPct,
                  footnote: `${metrics.totalUnaidedStages}/${metrics.totalDoneStages || metrics.totalStages} stages unaided · ${metrics.masteredCount}/60 routes cleared`,
                },
              ]}
            />

            <PeakMasteryChart
              data-testid="sg-peak-mastery-chart"
              title="Tier Mastery Trajectory"
              updatedText="Live Save"
              seriesByPeriod={chartSeriesByPeriod}
              periods={['Tiers', 'Stages']}
              defaultPeriod="Tiers"
              accent="#7dd3fc"
              aspect="balanced"
              maxWidth={520}
            />
          </div>
        </div>

        {/* Right Sticky Route Command Dossier + AI.RI Strategic Path Advisor */}
        <div className="lj-sg-dossier-sticky">
          <SpotlightGlowCard
            glowColor={selectedKind === 'mastered' ? 'emerald' : selectedKind === 'due' ? 'amber' : 'blue'}
            intensity="subtle"
            padding="md"
            className="lj-sg-dossier-card"
            data-testid="sg-route-dossier"
          >
            <div className="lj-sg-dossier-top">
              <div className="lj-kicker">
                {selected.id === aiPick.id ? "AI.RI's Pick · " : ''}Can-Do {formatOrder(selected)} · Tier {selectedEntry.tier}
              </div>
              <span
                className="lj-sg-status-pill"
                style={{ color: selectedBadge.color, background: selectedBadge.bg }}
              >
                {selectedKind === 'mastered' ? (
                  <CheckCircle2 size={12} />
                ) : selectedKind === 'due' ? (
                  <Clock3 size={12} />
                ) : selectedKind === 'locked' ? (
                  <Lock size={12} />
                ) : (
                  <Compass size={12} />
                )}
                {selectedBadge.label}
              </span>
            </div>

            <Scene
              routeId={selected.id}
              title={selected.title}
              register={`${formatPartnerRole(selected)} · ${selected.register}`}
            />

            {/* Target Japanese Sentence + Click-to-Speak AI.RI Audio */}
            <div className="lj-sg-sentence-box">
              <div className="lj-sg-sentence-row">
                <p
                  className="lj-sg-jp-line"
                  lang="ja"
                  title="Click to hear AI.RI speak this sentence"
                  onClick={() => speakJapanese(selectedEntry.model)}
                >
                  {selectedEntry.model}
                </p>
                <Audio text={selectedEntry.model} label="Speak target sentence" compact />
              </div>
              <p className="lj-sg-gloss">{selected.gloss}</p>
              {selected.literalGloss && (
                <p className="lj-sg-tip" style={{ fontStyle: 'italic' }}>
                  Literal order: {selected.literalGloss}
                </p>
              )}
              <p className="lj-sg-tip">{sanitizeLivingCopy(selected.tip)}</p>
              <span className="lj-sg-kanji-pill">
                <Layers size={12} />
                {selectedKanji.summaryLabel}
              </span>
            </div>

            {/* Selected Route Mastery Flux Bar */}
            <ProgressiveFluxBar
              progress={selectedMasteryPct}
              label="Route Mastery"
              sublabel={`${selectedStatus.done}/6 stages · ${selectedStatus.independent} unaided`}
              size="sm"
              tone={selectedKind === 'mastered' ? 'emerald' : selectedKind === 'due' ? 'amber' : 'flux'}
              data-testid="sg-route-flux"
            />

            {/* Primary Launch CTA + Recall Revisit */}
            <div className="lj-sg-cta-row">
              <button
                type="button"
                className="lj-sg-launch-btn"
                data-testid="sg-launch-route-btn"
                onClick={() => launchRoute(selected)}
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight size={15} />
              </button>

              {!selectedStatus.next && (
                <button
                  type="button"
                  className="lj-sg-secondary-btn"
                  data-testid="sg-revisit-recall-btn"
                  onClick={() => launchRoute(selected, true)}
                >
                  <RotateCcw size={14} />
                  <span>Revisit Recall</span>
                </button>
              )}
            </div>

            {!selectedStatus.next && (
              <p className="lj-sg-tip" style={{ marginBottom: 8 }}>
                Same situation.{' '}
                {effectiveNow < selectedStatus.lastPractice + interval
                  ? `Unaided practice counts again after ${formatStamp(selectedStatus.lastPractice + interval)}.`
                  : 'An unaided answer can update your practice record.'}
              </p>
            )}
            {!selectedStatus.ready && selectedStatus.due > 0 && (
              <p className="lj-sg-tip" style={{ marginBottom: 8 }}>
                Repeating this route resets the {formatRecallInterval(selectedStatus.scheduledInterval)} recall check (scheduled {formatStamp(selectedStatus.due)}).
              </p>
            )}

            {/* Interactive 6-Stage Readiness Matrix */}
            <div className="lj-sg-matrix" data-testid="sg-stage-matrix">
              <div className="lj-sg-section-label">6-Stage Readiness Matrix</div>
              {steps.map((step: Step, idx: number) => {
                const item = skill(save, selected, step);
                const isUnaided = Boolean(item?.complete && item.lastIndependent > 0);
                const isAssisted = Boolean(item?.complete && !isUnaided);
                const isDueReturn = step === 'return' && selectedStatus.due > 0;

                let pillText = 'Unseen';
                let pillColor = 'var(--sg-sub)';
                let pillBg = 'rgba(255,255,255,0.05)';

                if (isUnaided) {
                  pillText = 'Independent';
                  pillColor = '#34d399';
                  pillBg = 'rgba(52, 211, 153, 0.14)';
                } else if (isAssisted) {
                  pillText = item?.outcome === 'assisted' ? 'Assisted' : item?.outcome ?? 'Completed';
                  pillColor = '#7dd3fc';
                  pillBg = 'rgba(125, 211, 252, 0.14)';
                } else if (item) {
                  pillText = item.outcome;
                  pillColor = '#f59e0b';
                  pillBg = 'rgba(245, 158, 11, 0.14)';
                } else if (isDueReturn) {
                  pillText = selectedStatus.ready ? 'Ready' : formatStamp(selectedStatus.due);
                  pillColor = selectedStatus.ready ? '#f59e0b' : 'var(--sg-sub)';
                  pillBg = selectedStatus.ready ? 'rgba(245, 158, 11, 0.16)' : 'rgba(255,255,255,0.05)';
                }

                const triesText = item
                  ? `${item.attempts} ${item.attempts === 1 ? 'try' : 'tries'}`
                  : selectedStatus.next === step
                    ? 'Next up'
                    : '';

                return (
                  <button
                    key={step}
                    type="button"
                    className="lj-sg-stage-row"
                    data-testid={`sg-stage-row-${step}`}
                    title={`Launch ${selected.title} (${labels[step]})`}
                    onClick={() => launchRoute(selected, step === 'return' && !selectedStatus.next)}
                  >
                    <span
                      className="lj-sg-stage-idx"
                      style={
                        isUnaided
                          ? { color: '#34d399', borderColor: 'rgba(52,211,153,0.4)' }
                          : isAssisted
                            ? { color: '#7dd3fc', borderColor: 'rgba(125,211,252,0.4)' }
                            : undefined
                      }
                    >
                      {item?.complete ? <Check size={12} /> : idx + 1}
                    </span>
                    <span style={{ fontWeight: 600 }}>{labels[step]}</span>
                    <span style={{ fontSize: 11.5, color: 'var(--sg-sub)' }}>{triesText}</span>
                    <span
                      className="lj-sg-stage-pill"
                      style={{ color: pillColor, background: pillBg }}
                    >
                      {pillText}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Clickable Prerequisites & Downstream Unlocks */}
            <div className="lj-sg-deps-block">
              <div>
                <div className="lj-sg-section-label">Builds On (Prerequisites)</div>
                {selected.requires.length === 0 ? (
                  <p className="lj-sg-tip">Entry node: no prerequisites required. Start anytime.</p>
                ) : (
                  <div className="lj-sg-chip-row">
                    {selected.requires.map((reqId) => {
                      const reqRoute = routeById.get(reqId);
                      if (!reqRoute) return null;
                      const isMissing = selectedStatus.missing.includes(reqId);
                      return (
                        <button
                          key={reqId}
                          type="button"
                          className="lj-sg-dep-chip"
                          data-testid={`sg-prereq-chip-${reqId}`}
                          onClick={() => selectRoute(reqRoute)}
                        >
                          <span style={{ color: isMissing ? 'var(--sg-sub)' : '#34d399' }}>
                            {isMissing ? '○' : '✓'}
                          </span>
                          <span>
                            {formatOrder(reqRoute)} · {reqRoute.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="lj-sg-section-label">Unlocks Next (Downstream)</div>
                {selectedUnlocks.length === 0 ? (
                  <p className="lj-sg-tip">Capstone Can-Do route at the outer rim of the constellation.</p>
                ) : (
                  <div className="lj-sg-chip-row">
                    {selectedUnlocks.map((child) => {
                      const childEntry = progressMap.get(child.id);
                      const childColor = childEntry
                        ? statusBadgeMeta(childEntry.kind).color
                        : 'var(--sg-sub)';
                      return (
                        <button
                          key={child.id}
                          type="button"
                          className="lj-sg-dep-chip"
                          data-testid={`sg-unlock-chip-${child.id}`}
                          onClick={() => selectRoute(child)}
                        >
                          <span style={{ color: childColor }}>→</span>
                          <span>
                            {formatOrder(child)} · {child.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {(() => {
                const listenDone = Boolean(save.living?.items[`${selected.id}/listen`]?.lastIndependent);
                const immQClean = Object.values(save.living?.immersionQuestions ?? {}).filter((q) => q.cleanPasses >= 1).length;
                const conj = save.living?.grammar?.conjugation;
                return (
                  <div
                    data-testid="sg-academy-readiness"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                      paddingTop: 6,
                    }}
                  >
                    <span
                      className="lj-sg-dep-chip"
                      style={{
                        cursor: 'default',
                        color: listenDone ? '#a5f3fc' : 'var(--sg-sub)',
                        borderColor: listenDone ? 'rgba(34,211,238,0.4)' : undefined,
                      }}
                    >
                      響 Listening: {listenDone ? 'Unaided' : 'Pending'}
                    </span>
                    <span className="lj-sg-dep-chip" style={{ cursor: 'default' }}>
                      JP Qs: {immQClean} clean
                    </span>
                    <span className="lj-sg-dep-chip" style={{ cursor: 'default' }}>
                      Forge: {conj?.formCleanPasses ?? 0} forms · {(conj?.sentenceSolvedIds.length ?? 0) + (conj?.surgerySolvedIds.length ?? 0)} drills
                    </span>
                  </div>
                );
              })()}
            </div>
          </SpotlightGlowCard>

          {/* AI.RI Strategic Path Advisor */}
          <section
            className="lj-sg-airi-card"
            aria-label="AI.RI Strategic Path Advisor"
            data-testid="sg-airi-advisor"
          >
            <div className="lj-sg-airi-head">
              <span className="lj-sg-airi-badge">
                <Sparkles size={13} />
                AI.RI · Strategic Path
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  color: 'var(--sg-sub)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                {aiAdvisor.tag}
              </span>
            </div>

            <p className="lj-sg-airi-jp" lang="ja">
              「{aiAdvisor.jpLead}」
            </p>
            <p className="lj-sg-airi-body">{aiAdvisor.reason}</p>

            <div className="lj-sg-airi-actions">
              <button
                type="button"
                className="lj-sg-airi-jump"
                data-testid="sg-airi-jump-btn"
                onClick={() => {
                  if (selected.id === aiPick.id) {
                    launchRoute(aiPick);
                  } else {
                    selectRoute(aiPick);
                  }
                }}
              >
                <span>
                  {selected.id === aiPick.id
                    ? `Launch AI.RI's Pick (#${formatOrder(aiPick)})`
                    : `Jump to AI.RI's Pick (#${formatOrder(aiPick)})`}
                </span>
                <ArrowRight size={13} />
              </button>

              <button
                type="button"
                className="lj-sg-airi-voice"
                data-sfx="custom"
                aria-label="Hear AI.RI strategic voice cue"
                onClick={() => speakJapanese(aiAdvisor.jpLead)}
              >
                <Volume2 size={13} />
                <span>Voice</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default LivingSkillGraph;
