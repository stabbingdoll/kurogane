import React, { useRef, useState } from 'react';
import {
  Copy,
  GitBranch,
  Magnet,
  Minus,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
} from 'lucide-react';
import {
  type AuraTierKey,
  cloneKintsugiPath,
  cloneKintsugiPaths,
  getDefaultKintsugiPaths,
  KINTSUGI_MAX_PATHS,
  KINTSUGI_PATTERN_STYLES,
  type KintsugiFracturePath,
  type KintsugiPatternStyle,
  type KintsugiTaperMode,
} from '../../engine/globalAuraConfigStore';
import { playSound } from '../../engine/soundEngine';
import {
  estimatePorcelainPieceCount,
  generateKintsugiPatternPaths,
  isEndpointConnected,
  snapPointToBoundaryOrSeam,
  splitLargestPorcelainFragment,
} from '../../utils/kintsugiPorcelainGraph';
import { FluxVolumeSlider } from './FluxVolumeSlider';

// =============================================================================
// KINTSUGI CONNECTED PORCELAIN SHARD EDITOR
// Hollow/transparent precision SVG overlay on the Hero card (disables hover
// tilt while active) + full right-panel inspector for splitting ceramic pieces,
// re-shattering fresh planar networks, magnetic boundary/junction welding, and
// tuning individual porcelain shard cuts.
// =============================================================================

function clampCoord(v: number): number {
  return Math.max(-0.06, Math.min(1.06, Number.isFinite(v) ? v : 0.5));
}

function getPathCentroid(path: KintsugiFracturePath): [number, number] {
  if (path.points.length === 0) return [0.5, 0.5];
  let sx = 0;
  let sy = 0;
  for (const [x, y] of path.points) {
    sx += x;
    sy += y;
  }
  return [sx / path.points.length, sy / path.points.length];
}

function translatePath(path: KintsugiFracturePath, dx: number, dy: number): KintsugiFracturePath {
  return {
    ...path,
    points: path.points.map(([x, y]) => [clampCoord(x + dx), clampCoord(y + dy)] as const),
  };
}

export interface KintsugiPathOverlayProps {
  width: number;
  height: number;
  paths: ReadonlyArray<KintsugiFracturePath>;
  selectedIdx: number;
  weldAndSnap?: boolean;
  onSelect: (idx: number) => void;
  onChangePaths: (next: KintsugiFracturePath[]) => void;
}

type DragState =
  | {
      kind: 'point';
      pathIdx: number;
      ptIdx: number;
      startX: number;
      startY: number;
      orig: KintsugiFracturePath[];
      weldedPartners: Array<{ pathIdx: number; ptIdx: number }>;
    }
  | {
      kind: 'path';
      pathIdx: number;
      startX: number;
      startY: number;
      orig: KintsugiFracturePath[];
    };

export const KintsugiPathOverlay: React.FC<KintsugiPathOverlayProps> = ({
  width,
  height,
  paths,
  selectedIdx,
  weldAndSnap = true,
  onSelect,
  onChangePaths,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const clientToNorm = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0.5, 0.5];
    const rect = svg.getBoundingClientRect();
    return [
      clampCoord((clientX - rect.left) / Math.max(1, rect.width)),
      clampCoord((clientY - rect.top) / Math.max(1, rect.height)),
    ];
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const [nx, ny] = clientToNorm(e.clientX, e.clientY);
    const dx = nx - d.startX;
    const dy = ny - d.startY;
    const next = cloneKintsugiPaths(d.orig);
    const target = next[d.pathIdx];
    if (!target) return;

    if (d.kind === 'point') {
      const origPt = d.orig[d.pathIdx].points[d.ptIdx];
      let nextX = clampCoord(origPt[0] + dx);
      let nextY = clampCoord(origPt[1] + dy);

      const isTerminal = d.ptIdx === 0 || d.ptIdx === target.points.length - 1;
      if (weldAndSnap && isTerminal && d.weldedPartners.length === 0) {
        const snapped = snapPointToBoundaryOrSeam(
          [nextX, nextY],
          next,
          d.pathIdx,
          0.045,
          0.055
        );
        nextX = snapped.pt[0];
        nextY = snapped.pt[1];
      }

      const nextPts = target.points.map((pt, idx) =>
        idx === d.ptIdx ? ([nextX, nextY] as const) : pt
      );
      next[d.pathIdx] = { ...target, points: nextPts };

      // Move all welded junction partners together so shards stay watertight
      if (weldAndSnap && d.weldedPartners.length > 0) {
        for (const partner of d.weldedPartners) {
          const pp = next[partner.pathIdx];
          if (!pp) continue;
          const pPts = pp.points.map((pt, idx) =>
            idx === partner.ptIdx ? ([nextX, nextY] as const) : pt
          );
          next[partner.pathIdx] = { ...pp, points: pPts };
        }
      }
    } else if (d.kind === 'path') {
      next[d.pathIdx] = translatePath(d.orig[d.pathIdx], dx, dy);
    }
    onChangePaths(next);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const startDrag = (
    e: React.PointerEvent,
    state:
      | { kind: 'point'; pathIdx: number; ptIdx: number }
      | { kind: 'path'; pathIdx: number }
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const [nx, ny] = clientToNorm(e.clientX, e.clientY);
    onSelect(state.pathIdx);

    const orig = cloneKintsugiPaths(paths);
    if (state.kind === 'point') {
      const targetPt = orig[state.pathIdx]?.points[state.ptIdx];
      const weldedPartners: Array<{ pathIdx: number; ptIdx: number }> = [];
      if (targetPt && weldAndSnap) {
        for (let pi = 0; pi < orig.length; pi++) {
          for (let vi = 0; vi < orig[pi].points.length; vi++) {
            if (pi === state.pathIdx && vi === state.ptIdx) continue;
            const vp = orig[pi].points[vi];
            if (Math.hypot(vp[0] - targetPt[0], vp[1] - targetPt[1]) <= 0.025) {
              weldedPartners.push({ pathIdx: pi, ptIdx: vi });
            }
          }
        }
      }
      dragRef.current = {
        ...state,
        startX: nx,
        startY: ny,
        orig,
        weldedPartners,
      };
    } else {
      dragRef.current = {
        ...state,
        startX: nx,
        startY: ny,
        orig,
      };
    }

    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const insertPointAtMidpoint = (e: React.MouseEvent, pathIdx: number, segIdx: number) => {
    e.stopPropagation();
    const path = paths[pathIdx];
    if (!path || path.points.length >= 6) return;
    playSound('uiClick');
    const a = path.points[segIdx];
    const b = path.points[segIdx + 1];
    const mid: readonly [number, number] = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
    const next = cloneKintsugiPaths(paths);
    const pts = [...next[pathIdx].points];
    pts.splice(segIdx + 1, 0, mid);
    next[pathIdx] = { ...next[pathIdx], points: pts };
    onSelect(pathIdx);
    onChangePaths(next);
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      data-testid="kintsugi-path-overlay"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        position: 'absolute',
        inset: 0,
        width,
        height,
        overflow: 'visible',
        zIndex: 30,
        touchAction: 'none',
      }}
    >
      {paths.map((path, pi) => {
        const isSel = pi === selectedIdx;
        const ptsAttr = path.points
          .map(([x, y]) => `${(x * width).toFixed(1)},${(y * height).toFixed(1)}`)
          .join(' ');
        const strokeCol = isSel ? 'rgba(251, 191, 36, 0.92)' : 'rgba(226, 232, 240, 0.42)';

        return (
          <g key={pi}>
            {/* Invisible generous hit zone for dragging entire fracture cut */}
            <polyline
              points={ptsAttr}
              fill="none"
              stroke="transparent"
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ cursor: 'move' }}
              onPointerDown={(e) => startDrag(e, { kind: 'path', pathIdx: pi })}
            />
            {/* Thin crisp vector guide line */}
            <polyline
              points={ptsAttr}
              fill="none"
              stroke={strokeCol}
              strokeWidth={isSel ? 1.35 : 0.9}
              strokeDasharray={isSel ? '4 2.5' : '2 3'}
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />

            {/* Selected path midpoint '+' bend-point insertion handles */}
            {isSel &&
              path.points.length < 6 &&
              path.points.slice(0, -1).map((a, si) => {
                const b = path.points[si + 1];
                const mx = (a[0] + b[0]) * 0.5 * width;
                const my = (a[1] + b[1]) * 0.5 * height;
                return (
                  <g
                    key={`mid-${si}`}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => insertPointAtMidpoint(e, pi, si)}
                  >
                    <circle cx={mx} cy={my} r={10} fill="transparent" />
                    <circle
                      cx={mx}
                      cy={my}
                      r={4.8}
                      fill="rgba(2, 6, 23, 0.14)"
                      stroke="rgba(253, 224, 71, 0.72)"
                      strokeWidth={1}
                    />
                    <line
                      x1={mx - 2.2}
                      y1={my}
                      x2={mx + 2.2}
                      y2={my}
                      stroke="#fef08a"
                      strokeWidth={1}
                      pointerEvents="none"
                    />
                    <line
                      x1={mx}
                      y1={my - 2.2}
                      x2={mx}
                      y2={my + 2.2}
                      stroke="#fef08a"
                      strokeWidth={1}
                      pointerEvents="none"
                    />
                  </g>
                );
              })}

            {/* Hollow diamond anchor handles for connected boundary/junction endpoints,
                hollow circle handles for interior knees */}
            {isSel &&
              path.points.map(([x, y], bi) => {
                const px = x * width;
                const py = y * height;
                const isEnd = bi === 0 || bi === path.points.length - 1;
                const isConnected = isEnd && isEndpointConnected([x, y], paths, pi, 0.035);
                const labelOffsetX = px > width * 0.8 ? -11 : px < width * 0.2 ? 11 : 9;
                const labelOffsetY = py < 16 ? 13 : py > height - 14 ? -10 : -8;
                return (
                  <g
                    key={`pt-${bi}`}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => startDrag(e, { kind: 'point', pathIdx: pi, ptIdx: bi })}
                  >
                    <circle cx={px} cy={py} r={12} fill="transparent" />
                    {isConnected ? (
                      <polygon
                        points={`${px},${py - 6.5} ${px + 6.5},${py} ${px},${py + 6.5} ${px - 6.5},${py}`}
                        fill="rgba(2, 6, 23, 0.14)"
                        stroke="#fde047"
                        strokeWidth={1.25}
                      />
                    ) : (
                      <circle
                        cx={px}
                        cy={py}
                        r={5.3}
                        fill="rgba(2, 6, 23, 0.12)"
                        stroke={isEnd ? '#f59e0b' : '#fde047'}
                        strokeWidth={1.15}
                      />
                    )}
                    <circle cx={px} cy={py} r={1.2} fill="#fef9c3" pointerEvents="none" />
                    <text
                      x={px + labelOffsetX}
                      y={py + labelOffsetY}
                      textAnchor="middle"
                      fontSize={9}
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight={700}
                      fill="#fef08a"
                      stroke="rgba(0,0,0,0.85)"
                      strokeWidth={2.5}
                      paintOrder="stroke"
                      pointerEvents="none"
                    >
                      {bi + 1}
                    </text>
                  </g>
                );
              })}
          </g>
        );
      })}
    </svg>
  );
};

export interface KintsugiPathInspectorProps {
  tier: AuraTierKey;
  patternStyle?: KintsugiPatternStyle;
  paths: ReadonlyArray<KintsugiFracturePath>;
  isCustom: boolean;
  selectedIdx: number;
  editOverlay: boolean;
  weldAndSnap?: boolean;
  onToggleWeldAndSnap?: () => void;
  onToggleEditOverlay: () => void;
  onSelect: (idx: number) => void;
  onChangePaths: (next: KintsugiFracturePath[]) => void;
  onResetPathsToDefault: () => void;
}

export const KintsugiPathInspector: React.FC<KintsugiPathInspectorProps> = ({
  tier,
  patternStyle = 'obsidian_rivers',
  paths,
  isCustom,
  selectedIdx,
  editOverlay,
  weldAndSnap = true,
  onToggleWeldAndSnap,
  onToggleEditOverlay,
  onSelect,
  onChangePaths,
  onResetPathsToDefault,
}) => {
  const [shatterSeed, setShatterSeed] = useState(1);
  const safeIdx = Math.max(0, Math.min(Math.max(0, paths.length - 1), selectedIdx));
  const selected = paths[safeIdx] ?? null;
  const [cx, cy] = selected ? getPathCentroid(selected) : [0.5, 0.5];
  const pieceCount = estimatePorcelainPieceCount(paths);
  const patternMeta =
    KINTSUGI_PATTERN_STYLES.find((m) => m.id === patternStyle) ?? KINTSUGI_PATTERN_STYLES[0];
  const curatedDefaultCount = getDefaultKintsugiPaths(patternStyle, tier).length;

  const updateSelected = (updater: (p: KintsugiFracturePath) => KintsugiFracturePath) => {
    if (!selected) return;
    const next = cloneKintsugiPaths(paths);
    next[safeIdx] = updater(next[safeIdx]);
    onChangePaths(next);
  };

  const handleSplitPiece = () => {
    if (paths.length >= KINTSUGI_MAX_PATHS) return;
    playSound('uiClick');
    const newCut = splitLargestPorcelainFragment(paths, 701 + shatterSeed * 53);
    setShatterSeed((s) => s + 1);
    const next = [...cloneKintsugiPaths(paths), newCut];
    onChangePaths(next);
    onSelect(next.length - 1);
  };

  const handleReshatter = () => {
    playSound('uiClick');
    const nextSeed = shatterSeed + 1;
    setShatterSeed(nextSeed);
    const fresh = generateKintsugiPatternPaths(patternStyle, tier, nextSeed * 131 + tier * 29);
    onChangePaths(fresh);
    onSelect(0);
  };

  const handleDuplicate = () => {
    if (!selected || paths.length >= KINTSUGI_MAX_PATHS) return;
    playSound('uiClick');
    const copy = translatePath(cloneKintsugiPath(selected), 0.04, 0.04);
    copy.seed = ((copy.seed + 53) % 9999) + 1;
    const next = [...cloneKintsugiPaths(paths), copy];
    onChangePaths(next);
    onSelect(next.length - 1);
  };

  const handleDelete = () => {
    if (!selected) return;
    playSound('uiClick');
    const next = cloneKintsugiPaths(paths).filter((_, i) => i !== safeIdx);
    onChangePaths(next);
    onSelect(Math.max(0, Math.min(next.length - 1, safeIdx)));
  };

  const handleAddBendPoint = () => {
    if (!selected || selected.points.length >= 6) return;
    playSound('uiClick');
    updateSelected((p) => {
      const n = p.points.length;
      const a = p.points[n - 2];
      const b = p.points[n - 1];
      const mid: readonly [number, number] = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
      const pts = [...p.points];
      pts.splice(n - 1, 0, mid);
      return { ...p, points: pts };
    });
  };

  const handleRemoveBendPoint = () => {
    if (!selected || selected.points.length <= 2) return;
    playSound('uiClick');
    updateSelected((p) => ({
      ...p,
      points: p.points.filter((_, i) => i !== p.points.length - 2),
    }));
  };

  return (
    <div className="space-y-3" data-testid="kintsugi-path-inspector">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-amber-200">
          <GitBranch className="w-3 h-3" />
          <span>
            T{tier} {patternMeta.shortLabel} · ~{pieceCount} Plates ({paths.length} / {KINTSUGI_MAX_PATHS} Faults)
          </span>
          {isCustom && (
            <span className="px-1 py-0.2 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] text-amber-200">
              Custom
            </span>
          )}
        </div>
        <button
          type="button"
          data-testid="kintsugi-toggle-edit-overlay-btn"
          onClick={() => {
            playSound('uiClick');
            onToggleEditOverlay();
          }}
          className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
            editOverlay
              ? 'bg-amber-400 border-amber-300 font-bold'
              : 'bg-white/[0.05] text-amber-100 border-amber-400/35 hover:bg-amber-400/15'
          }`}
          style={editOverlay ? { color: '#050507' } : undefined}
        >
          {editOverlay ? 'Exit Edit Mode' : 'Edit on Card'}
        </button>
      </div>

      {/* Connected Porcelain Action Row */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="kintsugi-add-path-btn"
          disabled={paths.length >= KINTSUGI_MAX_PATHS}
          onClick={handleSplitPiece}
          title="Insert a connected oblique cut splitting the largest open porcelain fragment"
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-400/40 bg-amber-500/14 hover:bg-amber-500/24 disabled:opacity-40 text-[10px] font-mono text-amber-100 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>Split Piece</span>
        </button>
        <button
          type="button"
          data-testid="kintsugi-reshatter-btn"
          onClick={handleReshatter}
          title="Procedurally shatter this card into fresh irregular connected porcelain shards"
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sky-400/35 bg-sky-500/12 hover:bg-sky-500/22 text-[10px] font-mono text-sky-100 cursor-pointer"
        >
          <Shuffle className="w-3 h-3" />
          <span>Re-Shatter</span>
        </button>
        {onToggleWeldAndSnap && (
          <button
            type="button"
            data-testid="kintsugi-weld-snap-toggle"
            aria-pressed={weldAndSnap}
            onClick={() => {
              playSound('uiClick');
              onToggleWeldAndSnap();
            }}
            title="Keep connected T/Y junctions welded together and snap endpoints to boundaries or seams"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
              weldAndSnap
                ? 'border-emerald-400/45 bg-emerald-500/16 text-emerald-100'
                : 'border-white/[0.12] bg-white/[0.04] text-[#9aa5ba]'
            }`}
          >
            <Magnet className="w-3 h-3" />
            <span>Weld &amp; Snap: {weldAndSnap ? 'ON' : 'OFF'}</span>
          </button>
        )}
        <button
          type="button"
          data-testid="kintsugi-clear-paths-btn"
          disabled={paths.length === 0}
          onClick={() => {
            playSound('uiClick');
            onChangePaths([]);
            onSelect(0);
          }}
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-rose-500/18 hover:border-rose-400/40 disabled:opacity-40 text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          <span>Clear</span>
        </button>
        <button
          type="button"
          data-testid="kintsugi-reset-paths-btn"
          onClick={() => {
            playSound('uiClick');
            onResetPathsToDefault();
            onSelect(0);
          }}
          title={`Restore curated T${tier} ${patternMeta.label} (${curatedDefaultCount} faults)`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Curated</span>
        </button>
      </div>

      {/* Cut chips */}
      {paths.length === 0 ? (
        <div className="p-3 rounded-lg bg-[#040406] border border-dashed border-white/[0.12] text-[11px] font-mono text-[#8994a9] text-center">
          Intact porcelain card on T{tier}. Click &ldquo;Split Piece&rdquo;, &ldquo;Re-Shatter&rdquo;, or &ldquo;Reset Curated&rdquo;.
        </div>
      ) : (
        <div className="flex flex-wrap gap-1">
          {paths.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                playSound('uiClick');
                onSelect(idx);
              }}
              className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                idx === safeIdx
                  ? 'bg-amber-400/20 border-amber-400/70 text-amber-100 font-semibold'
                  : 'bg-[#040406] border-white/[0.1] text-[#9aa5ba] hover:text-white'
              }`}
            >
              Cut {idx + 1} · {p.points.length}pt
            </button>
          ))}
        </div>
      )}

      {/* Selected cut controls */}
      {selected && (
        <div className="rounded-lg border border-white/[0.1] bg-[#040406] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#cbd5e1]">
              Cut {safeIdx + 1} Details
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={paths.length >= KINTSUGI_MAX_PATHS}
                onClick={handleDuplicate}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-40 text-[9.5px] font-mono text-[#cbd5e1] cursor-pointer"
              >
                <Copy className="w-2.5 h-2.5" /> Duplicate
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-rose-400/35 bg-rose-500/12 hover:bg-rose-500/22 text-[9.5px] font-mono text-rose-200 cursor-pointer"
              >
                <Trash2 className="w-2.5 h-2.5" /> Delete
              </button>
            </div>
          </div>

          <FluxVolumeSlider
            label="Position X"
            value={Math.round(cx * 100)}
            min={0}
            max={100}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => {
              const targetX = v / 100;
              updateSelected((p) => translatePath(p, targetX - cx, 0));
            }}
          />
          <FluxVolumeSlider
            label="Position Y"
            value={Math.round(cy * 100)}
            min={0}
            max={100}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => {
              const targetY = v / 100;
              updateSelected((p) => translatePath(p, 0, targetY - cy));
            }}
          />
          <FluxVolumeSlider
            label="Width Scale"
            value={Math.round(selected.widthScale * 100)}
            min={20}
            max={200}
            step={5}
            size="xs"
            showScale={false}
            formatValue={(v) => `${(v / 100).toFixed(2)}×`}
            onChange={(v) => updateSelected((p) => ({ ...p, widthScale: v / 100 }))}
          />
          <FluxVolumeSlider
            label="Edge Chip Scale"
            value={Math.round(selected.branchScale * 100)}
            min={0}
            max={180}
            step={5}
            size="xs"
            showScale={false}
            formatValue={(v) => `${(v / 100).toFixed(2)}×`}
            onChange={(v) => updateSelected((p) => ({ ...p, branchScale: v / 100 }))}
          />
          <FluxVolumeSlider
            label="Cleavage Seed"
            value={selected.seed}
            min={1}
            max={999}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `#${v}`}
            onChange={(v) => updateSelected((p) => ({ ...p, seed: Math.round(v) }))}
          />

          {/* Seam / Taper selector */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[10px] font-mono text-[#9aa5ba]">Seam Profile</span>
            <div className="flex gap-1">
              {(
                [
                  { id: 'none', label: 'Seam' },
                  { id: 'end', label: 'End' },
                  { id: 'both', label: 'Both' },
                ] as ReadonlyArray<{ id: KintsugiTaperMode; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playSound('uiClick');
                    updateSelected((p) => ({ ...p, taper: t.id }));
                  }}
                  className={`px-2 py-0.5 rounded border text-[9.5px] font-mono uppercase cursor-pointer ${
                    selected.taper === t.id
                      ? 'bg-amber-400 border-amber-300 font-bold'
                      : 'bg-white/[0.03] text-[#a9b3c6] border-white/[0.1] hover:text-white'
                  }`}
                  style={selected.taper === t.id ? { color: '#050507' } : undefined}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bend nodes list */}
          <div className="pt-2 border-t border-white/[0.07] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-[#9aa5ba]">
                Nodes ({selected.points.length} / 6 · ◇ = welded/edge)
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={selected.points.length >= 6}
                  onClick={handleAddBendPoint}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-40 text-[9.5px] font-mono text-[#cbd5e1] cursor-pointer"
                >
                  <Plus className="w-2.5 h-2.5" /> Node
                </button>
                <button
                  type="button"
                  disabled={selected.points.length <= 2}
                  onClick={handleRemoveBendPoint}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-40 text-[9.5px] font-mono text-[#cbd5e1] cursor-pointer"
                >
                  <Minus className="w-2.5 h-2.5" /> Node
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {selected.points.map(([x, y], bi) => (
                <div
                  key={bi}
                  className="flex items-center gap-1 px-1.5 py-1 rounded bg-white/[0.03] border border-white/[0.07] text-[9.5px] font-mono"
                >
                  <span className="text-amber-300 font-bold w-3">{bi + 1}</span>
                  <input
                    type="number"
                    min={-6}
                    max={106}
                    value={Math.round(x * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      updateSelected((p) => ({
                        ...p,
                        points: p.points.map((pt, i) =>
                          i === bi ? ([clampCoord(val / 100), pt[1]] as const) : pt
                        ),
                      }));
                    }}
                    className="w-10 bg-black/60 border border-white/[0.1] rounded px-1 py-0.5 text-white text-center"
                    aria-label={`Cut ${safeIdx + 1} node ${bi + 1} X percent`}
                  />
                  <span className="text-[#64748b]">,</span>
                  <input
                    type="number"
                    min={-6}
                    max={106}
                    value={Math.round(y * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      updateSelected((p) => ({
                        ...p,
                        points: p.points.map((pt, i) =>
                          i === bi ? ([pt[0], clampCoord(val / 100)] as const) : pt
                        ),
                      }));
                    }}
                    className="w-10 bg-black/60 border border-white/[0.1] rounded px-1 py-0.5 text-white text-center"
                    aria-label={`Cut ${safeIdx + 1} node ${bi + 1} Y percent`}
                  />
                  <span className="text-[#64748b]">%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
