import React, { useMemo, useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Move,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AETHER_MAX_FLARES,
  AETHER_MAX_SHARDS,
  AETHER_NONE_SPOT,
  type AetherShardSpec,
  type AetherStarFlare,
  type AuraTierKey,
  cloneAetherFlare,
  cloneAetherFlares,
  cloneAetherShard,
  cloneAetherShards,
  DEFAULT_AETHER_STATIC_SHARDS,
} from '../../engine/globalAuraConfigStore';
import { playSound } from '../../engine/soundEngine';
import { FluxVolumeSlider } from './FluxVolumeSlider';

// =============================================================================
// AETHER CRYSTAL SHAPE EDITOR
// Provides direct on-card SVG manipulation (drag vertices, drag whole shard,
// drag apex flare) plus a precision right-panel inspector for quantity, shape
// type (triangle/quad), position, size, rotation, layer order, and optics.
// =============================================================================

const CARD_ASPECT_X = 264;
const CARD_ASPECT_Y = 348;

function clampCoord(v: number): number {
  return Math.max(-0.5, Math.min(1.5, Number.isFinite(v) ? v : 0.5));
}

function getCentroid(verts: ReadonlyArray<readonly [number, number]>): [number, number] {
  if (verts.length === 0) return [0.5, 0.5];
  let sx = 0;
  let sy = 0;
  for (const [x, y] of verts) {
    sx += x;
    sy += y;
  }
  return [sx / verts.length, sy / verts.length];
}

function translateShard(shard: AetherShardSpec, dx: number, dy: number): AetherShardSpec {
  const shiftSpot = (
    sp: readonly [number, number, number, number]
  ): readonly [number, number, number, number] =>
    sp[3] > 0.01 ? [clampCoord(sp[0] + dx), clampCoord(sp[1] + dy), sp[2], sp[3]] : sp;
  return {
    ...shard,
    verts: shard.verts.map(([x, y]) => [clampCoord(x + dx), clampCoord(y + dy)] as const),
    spots: [shiftSpot(shard.spots[0]), shiftSpot(shard.spots[1])],
    apex: shiftSpot(shard.apex),
    secondaryApex: shiftSpot(shard.secondaryApex),
  };
}

function transformShardAroundCentroid(
  base: AetherShardSpec,
  scaleFactor: number,
  angleDeg: number
): AetherShardSpec {
  const [cx, cy] = getCentroid(base.verts);
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const transformPt = (x: number, y: number): readonly [number, number] => {
    const px = (x - cx) * CARD_ASPECT_X * scaleFactor;
    const py = (y - cy) * CARD_ASPECT_Y * scaleFactor;
    const rx = px * cos - py * sin;
    const ry = px * sin + py * cos;
    return [clampCoord(cx + rx / CARD_ASPECT_X), clampCoord(cy + ry / CARD_ASPECT_Y)];
  };

  const transformSpot = (
    sp: readonly [number, number, number, number]
  ): readonly [number, number, number, number] => {
    if (sp[3] <= 0.01) return sp;
    const [nx, ny] = transformPt(sp[0], sp[1]);
    return [nx, ny, Math.max(0.008, Math.min(0.5, sp[2] * scaleFactor)), sp[3]];
  };

  const ldx = base.lightDir[0] * cos - base.lightDir[1] * sin;
  const ldy = base.lightDir[0] * sin + base.lightDir[1] * cos;
  const lLen = Math.hypot(ldx, ldy) || 1;
  const bsx = base.backShift[0] * cos - base.backShift[1] * sin;
  const bsy = base.backShift[0] * sin + base.backShift[1] * cos;

  return {
    ...base,
    verts: base.verts.map(([x, y]) => transformPt(x, y)),
    spots: [transformSpot(base.spots[0]), transformSpot(base.spots[1])],
    apex: transformSpot(base.apex),
    secondaryApex: transformSpot(base.secondaryApex),
    lightDir: [ldx / lLen, ldy / lLen],
    backShift: [Math.max(-12, Math.min(12, bsx)), Math.max(-12, Math.min(12, bsy))],
  };
}

function getBoundingSizeNorm(verts: ReadonlyArray<readonly [number, number]>): number {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of verts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const w = (maxX - minX) * CARD_ASPECT_X;
  const h = (maxY - minY) * CARD_ASPECT_Y;
  return Math.max(12, Math.hypot(w, h));
}

function createNewTriangleShard(existingCount: number): AetherShardSpec {
  const offset = (existingCount % 4) * 0.04;
  return {
    verts: [
      [clampCoord(0.18 + offset), clampCoord(0.16 + offset)],
      [clampCoord(0.84 + offset * 0.4), clampCoord(0.08 + offset)],
      [clampCoord(0.46 + offset * 0.5), clampCoord(0.32 + offset)],
    ],
    backShift: [2.8, 3.8],
    lightDir: [0.55, -0.83],
    bodyOpacity: 0.11,
    edgeBoost: 1.12,
    spots: [
      [clampCoord(0.46 + offset * 0.5), clampCoord(0.22 + offset), 0.15, 1.15],
      AETHER_NONE_SPOT,
    ],
    apex: [clampCoord(0.84 + offset * 0.4), clampCoord(0.08 + offset), 0.048, 1.15],
    secondaryApex: AETHER_NONE_SPOT,
    dispBias: 0.42,
  };
}

function createNewQuadShard(existingCount: number): AetherShardSpec {
  const offset = (existingCount % 4) * 0.04;
  return {
    verts: [
      [clampCoord(0.08 + offset), clampCoord(0.72 - offset)],
      [clampCoord(0.76 + offset * 0.3), clampCoord(0.62 - offset)],
      [clampCoord(0.92 + offset * 0.2), clampCoord(0.86 - offset)],
      [clampCoord(0.22 + offset), clampCoord(0.92 - offset)],
    ],
    backShift: [-2.8, -3.6],
    lightDir: [-0.45, 0.89],
    bodyOpacity: 0.11,
    edgeBoost: 1.1,
    spots: [
      [clampCoord(0.54 + offset * 0.3), clampCoord(0.78 - offset), 0.16, 1.2],
      AETHER_NONE_SPOT,
    ],
    apex: [clampCoord(0.92 + offset * 0.2), clampCoord(0.86 - offset), 0.052, 1.2],
    secondaryApex: AETHER_NONE_SPOT,
    dispBias: 0.55,
  };
}

function toggleShardVertCount(shard: AetherShardSpec): AetherShardSpec {
  if (shard.verts.length === 3) {
    // Insert midpoint on longest edge to turn Triangle -> Quad cleanly
    let bestI = 0;
    let bestLen = -1;
    for (let i = 0; i < 3; i++) {
      const a = shard.verts[i];
      const b = shard.verts[(i + 1) % 3];
      const len = Math.hypot((b[0] - a[0]) * CARD_ASPECT_X, (b[1] - a[1]) * CARD_ASPECT_Y);
      if (len > bestLen) {
        bestLen = len;
        bestI = i;
      }
    }
    const a = shard.verts[bestI];
    const b = shard.verts[(bestI + 1) % 3];
    const mid: readonly [number, number] = [
      clampCoord((a[0] + b[0]) * 0.5),
      clampCoord((a[1] + b[1]) * 0.5),
    ];
    const nextVerts = [
      ...shard.verts.slice(0, bestI + 1),
      mid,
      ...shard.verts.slice(bestI + 1),
    ];
    return { ...shard, verts: nextVerts };
  }
  return { ...shard, verts: shard.verts.slice(0, 3) };
}

// =============================================================================
// ON-CARD INTERACTIVE SVG OVERLAY (DRAG VERTICES, MOVE SHARD, DRAG APEX FLARE)
// =============================================================================

type DragState =
  | { kind: 'vertex'; shardIdx: number; vertIdx: number }
  | {
      kind: 'move';
      shardIdx: number;
      startX: number;
      startY: number;
      originShard: AetherShardSpec;
    }
  | { kind: 'apex'; shardIdx: number }
  | { kind: 'flare'; flareIdx: number };

function flareWarmthColor(w: number): string {
  if (w < 0.35) return '#38bdf8';
  if (w < 0.65) return '#e0f2fe';
  return '#fbbf24';
}

function createDefaultStarFlare(x: number, y: number): AetherStarFlare {
  return {
    x: Math.max(-0.15, Math.min(1.15, x)),
    y: Math.max(-0.15, Math.min(1.15, y)),
    size: 0.056,
    strength: 1.35,
    streak: 1.0,
    angleDeg: 0,
    warmth: 0.78,
  };
}

export interface AetherShapeOverlayProps {
  width: number;
  height: number;
  shards: ReadonlyArray<AetherShardSpec>;
  selectedIdx: number;
  onSelect: (idx: number) => void;
  onChangeShards: (next: AetherShardSpec[]) => void;
  editTarget?: 'shapes' | 'flares';
  flares?: ReadonlyArray<AetherStarFlare>;
  selectedFlareIdx?: number;
  onSelectFlare?: (idx: number) => void;
  onChangeFlares?: (next: AetherStarFlare[]) => void;
}

export const AetherShapeOverlay: React.FC<AetherShapeOverlayProps> = ({
  width,
  height,
  shards,
  selectedIdx,
  onSelect,
  onChangeShards,
  editTarget = 'shapes',
  flares = [],
  selectedFlareIdx = 0,
  onSelectFlare,
  onChangeFlares,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const clientToNorm = (clientX: number, clientY: number): [number, number] => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return [0.5, 0.5];
    return [
      clampCoord((clientX - rect.left) / rect.width),
      clampCoord((clientY - rect.top) / rect.height),
    ];
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const [nx, ny] = clientToNorm(e.clientX, e.clientY);

    if (d.kind === 'flare') {
      if (!onChangeFlares) return;
      const nextFlares = cloneAetherFlares(flares);
      if (!nextFlares[d.flareIdx]) return;
      nextFlares[d.flareIdx] = {
        ...nextFlares[d.flareIdx],
        x: Math.max(-0.2, Math.min(1.2, nx)),
        y: Math.max(-0.2, Math.min(1.2, ny)),
      };
      onChangeFlares(nextFlares);
      return;
    }

    const next = cloneAetherShards(shards);
    const target = next[d.shardIdx];
    if (!target) return;

    if (d.kind === 'vertex') {
      const nextVerts = target.verts.map((v, i) =>
        i === d.vertIdx ? ([nx, ny] as const) : v
      );
      next[d.shardIdx] = { ...target, verts: nextVerts };
      onChangeShards(next);
    } else if (d.kind === 'move') {
      const dx = nx - d.startX;
      const dy = ny - d.startY;
      next[d.shardIdx] = translateShard(d.originShard, dx, dy);
      onChangeShards(next);
    } else if (d.kind === 'apex') {
      next[d.shardIdx] = {
        ...target,
        apex: [nx, ny, target.apex[2], target.apex[3]],
      };
      onChangeShards(next);
    }
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
  };

  const beginDrag = (e: React.PointerEvent<SVGElement>, state: DragState) => {
    e.stopPropagation();
    e.preventDefault();
    if (state.kind === 'flare') {
      onSelectFlare?.(state.flareIdx);
    } else {
      onSelect(state.shardIdx);
    }
    dragRef.current = state;
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture issues
    }
  };

  // In Flares mode, clicking empty space on the card drops a brand-new starflare!
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (editTarget !== 'flares' || !onChangeFlares) return;
    if (flares.length >= AETHER_MAX_FLARES) return;
    e.stopPropagation();
    const [nx, ny] = clientToNorm(e.clientX, e.clientY);
    playSound('uiClick');
    const nextFlares = [...cloneAetherFlares(flares), createDefaultStarFlare(nx, ny)];
    onChangeFlares(nextFlares);
    onSelectFlare?.(nextFlares.length - 1);
  };

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      data-testid="aether-shape-overlay"
      onPointerDown={handleSvgPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        position: 'absolute',
        inset: 0,
        width,
        height,
        overflow: 'visible',
        zIndex: 30,
        touchAction: 'none',
        cursor: editTarget === 'flares' && flares.length < AETHER_MAX_FLARES ? 'crosshair' : 'default',
      }}
    >
      {/* Card edge guide */}
      <rect
        x={0.5}
        y={0.5}
        width={width - 1}
        height={height - 1}
        rx={14}
        fill="none"
        stroke={editTarget === 'flares' ? 'rgba(251,191,36,0.34)' : 'rgba(56,189,248,0.28)'}
        strokeWidth={1}
        strokeDasharray="4 4"
        pointerEvents="none"
      />

      {/* Shard outlines (interactive in Shapes mode, subtle guide in Flares mode) */}
      {shards.map((sh, idx) => {
        if (editTarget === 'shapes' && idx === selectedIdx) return null;
        const pts = sh.verts.map(([x, y]) => `${(x * width).toFixed(1)},${(y * height).toFixed(1)}`).join(' ');
        return (
          <polygon
            key={`u-${idx}`}
            points={pts}
            fill={editTarget === 'shapes' ? 'rgba(56,189,248,0.03)' : 'none'}
            stroke={editTarget === 'shapes' ? 'rgba(148,163,184,0.45)' : 'rgba(148,163,184,0.22)'}
            strokeWidth={editTarget === 'shapes' ? 1.1 : 0.8}
            strokeDasharray="3 3"
            pointerEvents={editTarget === 'shapes' ? 'auto' : 'none'}
            style={{ cursor: editTarget === 'shapes' ? 'pointer' : 'default' }}
            onPointerDown={(e) => {
              if (editTarget !== 'shapes') return;
              e.stopPropagation();
              playSound('uiClick');
              onSelect(idx);
            }}
          />
        );
      })}

      {/* Active selected shard + interactive handles (Shapes mode only) */}
      {editTarget === 'shapes' && shards[selectedIdx] && (() => {
        const sh = shards[selectedIdx];
        const pts = sh.verts.map(([x, y]) => `${(x * width).toFixed(1)},${(y * height).toFixed(1)}`).join(' ');
        const [cx, cy] = getCentroid(sh.verts);
        const mx = Math.max(-0.08, Math.min(1.08, cx)) * width;
        const my = Math.max(-0.08, Math.min(1.08, cy)) * height;
        const hasApex = sh.apex[3] > 0.01;
        const ax = sh.apex[0] * width;
        const ay = sh.apex[1] * height;

        return (
          <g>
            {/* Draggable polygon body (ultra-transparent for precise alignment) */}
            <polygon
              points={pts}
              fill="rgba(56,189,248,0.02)"
              stroke="rgba(56,189,248,0.72)"
              strokeWidth={0.95}
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => {
                const [sx, sy] = clientToNorm(e.clientX, e.clientY);
                beginDrag(e, {
                  kind: 'move',
                  shardIdx: selectedIdx,
                  startX: sx,
                  startY: sy,
                  originShard: cloneAetherShard(sh),
                });
              }}
            />

            {/* Center move crosshair handle (hollow transparent) */}
            <g
              transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)})`}
              style={{ cursor: 'move' }}
              onPointerDown={(e) => {
                const [sx, sy] = clientToNorm(e.clientX, e.clientY);
                beginDrag(e, {
                  kind: 'move',
                  shardIdx: selectedIdx,
                  startX: sx,
                  startY: sy,
                  originShard: cloneAetherShard(sh),
                });
              }}
            >
              <circle r={11} fill="transparent" />
              <circle r={7.5} fill="rgba(2,6,23,0.14)" stroke="rgba(56,189,248,0.72)" strokeWidth={1} />
              <path d="M-3.5 0H3.5M0 -3.5V3.5" stroke="rgba(224,242,254,0.85)" strokeWidth={0.95} strokeLinecap="round" />
            </g>

            {/* Primary apex flare draggable gold diamond handle (hollow see-through) */}
            {hasApex && (
              <g
                transform={`translate(${ax.toFixed(1)}, ${ay.toFixed(1)})`}
                style={{ cursor: 'grab' }}
                onPointerDown={(e) =>
                  beginDrag(e, { kind: 'apex', shardIdx: selectedIdx })
                }
              >
                <circle r={11} fill="transparent" />
                <rect
                  x={-5.5}
                  y={-5.5}
                  width={11}
                  height={11}
                  transform="rotate(45)"
                  fill="rgba(251,191,36,0.14)"
                  stroke="rgba(251,191,36,0.9)"
                  strokeWidth={1}
                />
                <circle r={1.1} fill="#fef3c7" />
              </g>
            )}

            {/* Draggable corner vertices (hollow crosshair ring + offset label) */}
            {sh.verts.map(([vx, vy], vi) => {
              const px = vx * width;
              const py = vy * height;
              const dx = px - mx;
              const dy = py - my;
              const dLen = Math.hypot(dx, dy) || 1;
              const lx = (dx / dLen) * 14;
              const ly = (dy / dLen) * 14 + 3;
              return (
                <g
                  key={`v-${vi}`}
                  transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)})`}
                  style={{ cursor: 'crosshair' }}
                  onPointerDown={(e) =>
                    beginDrag(e, { kind: 'vertex', shardIdx: selectedIdx, vertIdx: vi })
                  }
                >
                  <circle r={11} fill="transparent" />
                  <circle r={6.5} fill="rgba(2,6,23,0.12)" stroke="rgba(224,242,254,0.82)" strokeWidth={1.05} />
                  <circle r={1.2} fill="#38bdf8" />
                  <text
                    x={lx.toFixed(1)}
                    y={ly.toFixed(1)}
                    textAnchor="middle"
                    fill="rgba(125,211,252,0.95)"
                    fontSize={8.5}
                    fontWeight={700}
                    fontFamily="ui-monospace, monospace"
                    pointerEvents="none"
                    style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,0.65)', strokeWidth: 2.2 }}
                  >
                    {vi + 1}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* Draggable custom starflare handles (transparent precision outlines) */}
      {flares.map((fl, fi) => {
        const fx = fl.x * width;
        const fy = fl.y * height;
        const isSel = editTarget === 'flares' && fi === selectedFlareIdx;
        const col = flareWarmthColor(fl.warmth);
        return (
          <g
            key={`fl-${fi}`}
            data-testid={`aether-flare-handle-${fi}`}
            transform={`translate(${fx.toFixed(1)}, ${fy.toFixed(1)})`}
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => beginDrag(e, { kind: 'flare', flareIdx: fi })}
          >
            <circle r={12} fill="transparent" />
            {isSel && (
              <circle r={12} fill="none" stroke={col} strokeWidth={0.9} strokeDasharray="3 2" opacity={0.8} />
            )}
            <path
              d="M0,-8.5 L2.1,-2.1 L8.5,0 L2.1,2.1 L0,8.5 L-2.1,2.1 L-8.5,0 L-2.1,-2.1 Z"
              fill={col}
              fillOpacity={editTarget === 'flares' ? 0.14 : 0.08}
              stroke={col}
              strokeWidth={1}
              strokeOpacity={editTarget === 'flares' ? 0.9 : 0.55}
            />
            <circle r={1.1} fill={col} opacity={0.9} />
            {editTarget === 'flares' && (
              <text
                y={-12}
                textAnchor="middle"
                fill={col}
                fontSize={8.5}
                fontWeight={700}
                fontFamily="ui-monospace, monospace"
                pointerEvents="none"
                style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,0.65)', strokeWidth: 2.2 }}
              >
                {fi + 1}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

// =============================================================================
// RIGHT-PANEL PRECISION INSPECTOR
// =============================================================================

export interface AetherShapeInspectorProps {
  tier: AuraTierKey;
  shards: ReadonlyArray<AetherShardSpec>;
  isCustom: boolean;
  selectedIdx: number;
  editOverlay: boolean;
  onToggleEditOverlay: () => void;
  onSelect: (idx: number) => void;
  onChangeShards: (next: AetherShardSpec[]) => void;
  onResetShardsToDefault: () => void;
}

export const AetherShapeInspector: React.FC<AetherShapeInspectorProps> = ({
  tier,
  shards,
  isCustom,
  selectedIdx,
  editOverlay,
  onToggleEditOverlay,
  onSelect,
  onChangeShards,
  onResetShardsToDefault,
}) => {
  const safeIdx = Math.max(0, Math.min(shards.length - 1, selectedIdx));
  const activeShard = shards.length > 0 ? shards[safeIdx] : null;

  // Baseline snapshot for smooth relative Scale & Rotation sliders on the selected shard
  const transformBaseRef = useRef<{
    tier: AuraTierKey;
    idx: number;
    base: AetherShardSpec;
    scale: number;
    angle: number;
  } | null>(null);

  const shardCentroid = useMemo(
    () => (activeShard ? getCentroid(activeShard.verts) : [0.5, 0.5]),
    [activeShard]
  );

  const shardDiagPx = useMemo(
    () => (activeShard ? Math.round(getBoundingSizeNorm(activeShard.verts)) : 0),
    [activeShard]
  );

  const lightAngleDeg = useMemo(() => {
    if (!activeShard) return 0;
    return Math.round((Math.atan2(activeShard.lightDir[1], activeShard.lightDir[0]) * 180) / Math.PI);
  }, [activeShard]);

  const commitShard = (idx: number, updated: AetherShardSpec) => {
    const next = cloneAetherShards(shards);
    next[idx] = updated;
    onChangeShards(next);
  };

  const resetTransformBaseline = () => {
    transformBaseRef.current = null;
  };

  const handleAdd = (kind: 'tri' | 'quad') => {
    if (shards.length >= AETHER_MAX_SHARDS) return;
    playSound('uiClick');
    const next = cloneAetherShards(shards);
    next.push(
      kind === 'tri'
        ? createNewTriangleShard(next.length)
        : createNewQuadShard(next.length)
    );
    resetTransformBaseline();
    onChangeShards(next);
    onSelect(next.length - 1);
  };

  const handleDuplicate = () => {
    if (!activeShard || shards.length >= AETHER_MAX_SHARDS) return;
    playSound('uiClick');
    const next = cloneAetherShards(shards);
    const copy = translateShard(cloneAetherShard(activeShard), 0.04, 0.04);
    next.splice(safeIdx + 1, 0, copy);
    resetTransformBaseline();
    onChangeShards(next);
    onSelect(safeIdx + 1);
  };

  const handleDelete = () => {
    if (!activeShard) return;
    playSound('uiClick');
    const next = cloneAetherShards(shards);
    next.splice(safeIdx, 1);
    resetTransformBaseline();
    onChangeShards(next);
    onSelect(Math.max(0, Math.min(next.length - 1, safeIdx)));
  };

  const handleReorder = (dir: -1 | 1) => {
    const target = safeIdx + dir;
    if (target < 0 || target >= shards.length) return;
    playSound('uiClick');
    const next = cloneAetherShards(shards);
    const [item] = next.splice(safeIdx, 1);
    next.splice(target, 0, item);
    resetTransformBaseline();
    onChangeShards(next);
    onSelect(target);
  };

  const applyRelativeTransform = (nextScale: number, nextAngle: number) => {
    if (!activeShard) return;
    if (
      !transformBaseRef.current ||
      transformBaseRef.current.tier !== tier ||
      transformBaseRef.current.idx !== safeIdx
    ) {
      transformBaseRef.current = {
        tier,
        idx: safeIdx,
        base: cloneAetherShard(activeShard),
        scale: 1,
        angle: 0,
      };
    }
    transformBaseRef.current.scale = nextScale;
    transformBaseRef.current.angle = nextAngle;
    commitShard(safeIdx, transformShardAroundCentroid(transformBaseRef.current.base, nextScale, nextAngle));
  };

  const curScalePct =
    transformBaseRef.current?.tier === tier && transformBaseRef.current?.idx === safeIdx
      ? Math.round(transformBaseRef.current.scale * 100)
      : 100;

  const curRotDeg =
    transformBaseRef.current?.tier === tier && transformBaseRef.current?.idx === safeIdx
      ? Math.round(transformBaseRef.current.angle)
      : 0;

  const hasApex = activeShard ? activeShard.apex[3] > 0.01 : false;

  return (
    <div className="space-y-3" data-testid="aether-shape-editor">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-[#040406] border border-white/[0.09]">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-sky-300">
            T{tier} Cut Shards ({shards.length} / {AETHER_MAX_SHARDS})
          </div>
          <div className="text-[9.5px] text-[#7c869b]">
            {isCustom ? 'Custom layout saved per tier' : 'Using built-in reference layout'}
          </div>
        </div>
        <button
          type="button"
          data-testid="aether-overlay-toggle"
          onClick={() => {
            playSound('uiClick');
            onToggleEditOverlay();
          }}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[10px] font-mono cursor-pointer transition-colors ${
            editOverlay
              ? 'bg-sky-500/25 border-sky-400/60 text-sky-100 font-semibold'
              : 'bg-white/[0.04] border-white/[0.12] text-[#cbd5e1] hover:border-sky-300/40'
          }`}
        >
          <Move className="w-3 h-3" />
          <span>{editOverlay ? 'Exit Edit Mode' : 'Edit on Card'}</span>
        </button>
      </div>

      {/* Quantity Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="aether-add-tri-btn"
          disabled={shards.length >= AETHER_MAX_SHARDS}
          onClick={() => handleAdd('tri')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-sky-400/35 bg-sky-500/12 hover:bg-sky-500/22 disabled:opacity-40 text-[10px] font-mono text-sky-100 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Triangle
        </button>
        <button
          type="button"
          data-testid="aether-add-quad-btn"
          disabled={shards.length >= AETHER_MAX_SHARDS}
          onClick={() => handleAdd('quad')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-sky-400/35 bg-sky-500/12 hover:bg-sky-500/22 disabled:opacity-40 text-[10px] font-mono text-sky-100 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Quad
        </button>
        <button
          type="button"
          data-testid="aether-clear-shards-btn"
          disabled={shards.length === 0}
          onClick={() => {
            playSound('uiClick');
            resetTransformBaseline();
            onChangeShards([]);
          }}
          className="px-2 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-rose-500/15 hover:border-rose-400/35 disabled:opacity-40 text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
        >
          Clear
        </button>
        <button
          type="button"
          data-testid="aether-reset-shards-btn"
          onClick={() => {
            playSound('uiClick');
            resetTransformBaseline();
            onResetShardsToDefault();
          }}
          className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-white/[0.08] text-[10px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
          title={`Restore default ${DEFAULT_AETHER_STATIC_SHARDS[tier].length}-shard reference layout for T${tier}`}
        >
          <RotateCcw className="w-3 h-3" />
          Reset Shapes
        </button>
      </div>

      {/* Layer Stack Selector (Back -> Front refraction order) */}
      {shards.length > 0 ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#7c869b]">
            <span>Layers (Back → Front Refraction)</span>
            <span>Click to edit</span>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5">
            {shards.map((sh, idx) => {
              const selected = idx === safeIdx;
              const sizePx = Math.round(getBoundingSizeNorm(sh.verts));
              return (
                <button
                  key={`layer-${idx}`}
                  type="button"
                  data-testid={`aether-shard-layer-${idx}`}
                  onClick={() => {
                    playSound('uiClick');
                    resetTransformBaseline();
                    onSelect(idx);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[10px] font-mono cursor-pointer transition-colors ${
                    selected
                      ? 'bg-sky-500/20 border-sky-400/55 text-white font-semibold'
                      : 'bg-[#040406] border-white/[0.08] text-[#9aa5ba] hover:border-white/[0.2] hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="text-sky-300">#{idx + 1}</span>
                    <span>{sh.verts.length === 3 ? 'TRI' : 'QUAD'}</span>
                    {sh.apex[3] > 0.01 && <Sparkles className="w-2.5 h-2.5 text-amber-300" />}
                  </span>
                  <span className="text-[9.5px] text-[#7c869b]">
                    {sizePx}px · op {(sh.bodyOpacity * 100).toFixed(0)}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-lg border border-dashed border-white/[0.15] text-center text-[10.5px] font-mono text-[#7c869b]">
          No shards in T{tier}. Click <span className="text-sky-300">+ Triangle</span> or{' '}
          <span className="text-sky-300">+ Quad</span> to start sculpting.
        </div>
      )}

      {/* Selected Shard Controls */}
      {activeShard && (
        <div className="pt-2 border-t border-white/[0.08] space-y-3">
          {/* Selected Shard Header Actions */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-white">
              Shard #{safeIdx + 1} ({activeShard.verts.length === 3 ? 'Triangle' : 'Quad'} · {shardDiagPx}px)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Send Backward (deeper layer)"
                disabled={safeIdx === 0}
                onClick={() => handleReorder(-1)}
                className="p-1 rounded border border-white/[0.12] bg-[#040406] hover:bg-white/[0.08] disabled:opacity-30 text-[#cbd5e1] cursor-pointer"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Bring Forward (front layer)"
                disabled={safeIdx === shards.length - 1}
                onClick={() => handleReorder(1)}
                className="p-1 rounded border border-white/[0.12] bg-[#040406] hover:bg-white/[0.08] disabled:opacity-30 text-[#cbd5e1] cursor-pointer"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="aether-dup-shard-btn"
                title="Duplicate Shard"
                disabled={shards.length >= AETHER_MAX_SHARDS}
                onClick={handleDuplicate}
                className="p-1 rounded border border-white/[0.12] bg-[#040406] hover:bg-white/[0.08] disabled:opacity-30 text-[#cbd5e1] cursor-pointer"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="aether-del-shard-btn"
                title="Delete Shard"
                onClick={handleDelete}
                className="p-1 rounded border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Shape Type Toggle: Triangle (3-pt) <-> Quad (4-pt) */}
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-[#040406] border border-white/[0.09]">
            <button
              type="button"
              data-testid="aether-type-tri-btn"
              onClick={() => {
                if (activeShard.verts.length === 3) return;
                playSound('uiClick');
                resetTransformBaseline();
                commitShard(safeIdx, toggleShardVertCount(activeShard));
              }}
              className={`py-1 rounded text-[10px] font-mono cursor-pointer transition-colors ${
                activeShard.verts.length === 3
                  ? 'bg-sky-500/25 text-sky-100 font-semibold'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              Triangle (3 pts)
            </button>
            <button
              type="button"
              data-testid="aether-type-quad-btn"
              onClick={() => {
                if (activeShard.verts.length === 4) return;
                playSound('uiClick');
                resetTransformBaseline();
                commitShard(safeIdx, toggleShardVertCount(activeShard));
              }}
              className={`py-1 rounded text-[10px] font-mono cursor-pointer transition-colors ${
                activeShard.verts.length === 4
                  ? 'bg-sky-500/25 text-sky-100 font-semibold'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              Quad (4 pts)
            </button>
          </div>

          {/* Position, Size & Rotation */}
          <FluxVolumeSlider
            label={`Shard #${safeIdx + 1} · Position X`}
            value={Math.round(shardCentroid[0] * 100)}
            min={-20}
            max={120}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => {
              resetTransformBaseline();
              commitShard(safeIdx, translateShard(activeShard, v / 100 - shardCentroid[0], 0));
            }}
          />
          <FluxVolumeSlider
            label={`Shard #${safeIdx + 1} · Position Y`}
            value={Math.round(shardCentroid[1] * 100)}
            min={-20}
            max={120}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => {
              resetTransformBaseline();
              commitShard(safeIdx, translateShard(activeShard, 0, v / 100 - shardCentroid[1]));
            }}
          />
          <FluxVolumeSlider
            label={`Shard #${safeIdx + 1} · Size / Scale`}
            value={curScalePct}
            min={25}
            max={220}
            step={2}
            size="xs"
            showScale={false}
            formatValue={(v) => `${(v / 100).toFixed(2)}×`}
            onChange={(v) => applyRelativeTransform(v / 100, curRotDeg)}
          />
          <FluxVolumeSlider
            label={`Shard #${safeIdx + 1} · Rotation`}
            value={curRotDeg}
            min={-180}
            max={180}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v > 0 ? '+' : ''}${v}°`}
            onChange={(v) => applyRelativeTransform(curScalePct / 100, v)}
          />

          {/* Per-Shard Material & Lighting */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            <FluxVolumeSlider
              label={`Shard #${safeIdx + 1} · Glass Opacity`}
              value={Math.round(activeShard.bodyOpacity * 100)}
              min={0}
              max={40}
              step={1}
              size="xs"
              showScale={false}
              formatValue={(v) => `${v}%`}
              onChange={(v) => commitShard(safeIdx, { ...activeShard, bodyOpacity: v / 100 })}
            />
            <FluxVolumeSlider
              label={`Shard #${safeIdx + 1} · Edge Brightness`}
              value={Math.round(activeShard.edgeBoost * 100)}
              min={0}
              max={220}
              step={4}
              size="xs"
              showScale={false}
              formatValue={(v) => `${(v / 100).toFixed(2)}×`}
              onChange={(v) => commitShard(safeIdx, { ...activeShard, edgeBoost: v / 100 })}
            />
            <FluxVolumeSlider
              label={`Shard #${safeIdx + 1} · Dispersion Warmth`}
              value={Math.round(activeShard.dispBias * 100)}
              min={0}
              max={100}
              step={2}
              size="xs"
              showScale={false}
              formatValue={(v) => (v < 35 ? 'Sapphire' : v > 65 ? 'Gold' : 'Balanced')}
              onChange={(v) => commitShard(safeIdx, { ...activeShard, dispBias: v / 100 })}
            />
            <FluxVolumeSlider
              label={`Shard #${safeIdx + 1} · Light Angle`}
              value={lightAngleDeg}
              min={-180}
              max={180}
              step={2}
              size="xs"
              showScale={false}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v}°`}
              onChange={(v) => {
                const rad = (v * Math.PI) / 180;
                commitShard(safeIdx, {
                  ...activeShard,
                  lightDir: [Math.cos(rad), Math.sin(rad)],
                });
              }}
            />
          </div>

          {/* Primary Apex Flare Controls */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-amber-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Apex Starburst Flare
              </span>
              <button
                type="button"
                onClick={() => {
                  playSound('uiClick');
                  const nextApex: readonly [number, number, number, number] = hasApex
                    ? AETHER_NONE_SPOT
                    : [
                        activeShard.verts[activeShard.verts.length - 1][0],
                        activeShard.verts[activeShard.verts.length - 1][1],
                        0.052,
                        1.25,
                      ];
                  commitShard(safeIdx, { ...activeShard, apex: nextApex });
                }}
                className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                  hasApex
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-100'
                    : 'bg-[#040406] border-white/[0.12] text-[#8994a9]'
                }`}
              >
                {hasApex ? 'ON' : 'OFF'}
              </button>
            </div>
            {hasApex && (
              <>
                <FluxVolumeSlider
                  label="Flare Strength"
                  value={Math.round(activeShard.apex[3] * 100)}
                  min={10}
                  max={220}
                  step={5}
                  size="xs"
                  showScale={false}
                  formatValue={(v) => `${v}%`}
                  onChange={(v) =>
                    commitShard(safeIdx, {
                      ...activeShard,
                      apex: [activeShard.apex[0], activeShard.apex[1], activeShard.apex[2], v / 100],
                    })
                  }
                />
                <FluxVolumeSlider
                  label="Flare Size"
                  value={Math.round(activeShard.apex[2] * 1000)}
                  min={15}
                  max={140}
                  step={2}
                  size="xs"
                  showScale={false}
                  formatValue={(v) => `${(v / 10).toFixed(1)}%`}
                  onChange={(v) =>
                    commitShard(safeIdx, {
                      ...activeShard,
                      apex: [activeShard.apex[0], activeShard.apex[1], v / 1000, activeShard.apex[3]],
                    })
                  }
                />
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[9.5px] font-mono text-[#7c869b] mr-1">Snap to:</span>
                  {activeShard.verts.map((pt, vi) => (
                    <button
                      key={`snap-${vi}`}
                      type="button"
                      onClick={() => {
                        playSound('uiClick');
                        commitShard(safeIdx, {
                          ...activeShard,
                          apex: [pt[0], pt[1], activeShard.apex[2], activeShard.apex[3]],
                        });
                      }}
                      className="px-1.5 py-0.5 rounded border border-white/[0.1] bg-[#040406] hover:border-amber-300/45 text-[9.5px] font-mono text-[#cbd5e1] cursor-pointer"
                    >
                      V{vi + 1}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Fine Vertex Coordinates */}
          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
            <div className="text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#7c869b]">
              Vertex Coordinates (X% / Y%)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {activeShard.verts.map(([vx, vy], vi) => (
                <div
                  key={`coord-${vi}`}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-[#040406] border border-white/[0.08] text-[10px] font-mono"
                >
                  <span className="text-sky-300 w-5 shrink-0">V{vi + 1}</span>
                  <input
                    type="number"
                    aria-label={`Vertex ${vi + 1} X percent`}
                    value={Math.round(vx * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      resetTransformBaseline();
                      const nextVerts = activeShard.verts.map((pt, i) =>
                        i === vi ? ([clampCoord(val / 100), pt[1]] as const) : pt
                      );
                      commitShard(safeIdx, { ...activeShard, verts: nextVerts });
                    }}
                    className="w-full bg-transparent text-white text-right outline-none"
                  />
                  <span className="text-[#525d73]">,</span>
                  <input
                    type="number"
                    aria-label={`Vertex ${vi + 1} Y percent`}
                    value={Math.round(vy * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      resetTransformBaseline();
                      const nextVerts = activeShard.verts.map((pt, i) =>
                        i === vi ? ([pt[0], clampCoord(val / 100)] as const) : pt
                      );
                      commitShard(safeIdx, { ...activeShard, verts: nextVerts });
                    }}
                    className="w-full bg-transparent text-white text-right outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// STARFLARES INSPECTOR (UP TO 16 EXTRA INDEPENDENT DIAMOND STARFLARES PER TIER)
// =============================================================================

export interface AetherFlareInspectorProps {
  tier: AuraTierKey;
  flares: ReadonlyArray<AetherStarFlare>;
  selectedIdx: number;
  editOverlay: boolean;
  onToggleEditOverlay: () => void;
  onSelect: (idx: number) => void;
  onChangeFlares: (next: AetherStarFlare[]) => void;
}

export const AetherFlareInspector: React.FC<AetherFlareInspectorProps> = ({
  tier,
  flares,
  selectedIdx,
  editOverlay,
  onToggleEditOverlay,
  onSelect,
  onChangeFlares,
}) => {
  const safeIdx = Math.max(0, Math.min(flares.length - 1, selectedIdx));
  const activeFlare = flares.length > 0 ? flares[safeIdx] : null;

  const commitFlare = (idx: number, updated: AetherStarFlare) => {
    const next = cloneAetherFlares(flares);
    next[idx] = updated;
    onChangeFlares(next);
  };

  const handleAdd = () => {
    if (flares.length >= AETHER_MAX_FLARES) return;
    playSound('uiClick');
    const step = flares.length;
    const presetSpots: ReadonlyArray<readonly [number, number]> = [
      [0.86, 0.14],
      [0.14, 0.86],
      [0.14, 0.22],
      [0.86, 0.78],
      [0.52, 0.12],
      [0.48, 0.88],
    ];
    const spot = presetSpots[step % presetSpots.length];
    const jitter = Math.floor(step / presetSpots.length) * 0.04;
    const next = [
      ...cloneAetherFlares(flares),
      createDefaultStarFlare(spot[0] + jitter, spot[1] + jitter),
    ];
    onChangeFlares(next);
    onSelect(next.length - 1);
  };

  const handleDuplicate = () => {
    if (!activeFlare || flares.length >= AETHER_MAX_FLARES) return;
    playSound('uiClick');
    const next = cloneAetherFlares(flares);
    const copy: AetherStarFlare = {
      ...cloneAetherFlare(activeFlare),
      x: Math.max(-0.15, Math.min(1.15, activeFlare.x + 0.05)),
      y: Math.max(-0.15, Math.min(1.15, activeFlare.y + 0.05)),
    };
    next.splice(safeIdx + 1, 0, copy);
    onChangeFlares(next);
    onSelect(safeIdx + 1);
  };

  const handleDelete = () => {
    if (!activeFlare) return;
    playSound('uiClick');
    const next = cloneAetherFlares(flares);
    next.splice(safeIdx, 1);
    onChangeFlares(next);
    onSelect(Math.max(0, Math.min(next.length - 1, safeIdx)));
  };

  return (
    <div className="space-y-3" data-testid="aether-flare-editor">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-[#040406] border border-amber-400/20">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300">
            T{tier} Extra Starflares ({flares.length} / {AETHER_MAX_FLARES})
          </div>
          <div className="text-[9.5px] text-[#7c869b]">
            Click anywhere on the card to drop a new starflare
          </div>
        </div>
        <button
          type="button"
          data-testid="aether-flare-overlay-toggle"
          onClick={() => {
            playSound('uiClick');
            onToggleEditOverlay();
          }}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[10px] font-mono cursor-pointer transition-colors ${
            editOverlay
              ? 'bg-amber-500/25 border-amber-400/60 text-amber-100 font-semibold'
              : 'bg-white/[0.04] border-white/[0.12] text-[#cbd5e1] hover:border-amber-300/40'
          }`}
        >
          <Sparkles className="w-3 h-3" />
          <span>{editOverlay ? 'Exit Edit Mode' : 'Place on Card'}</span>
        </button>
      </div>

      {/* Quantity Actions */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="aether-add-flare-btn"
          disabled={flares.length >= AETHER_MAX_FLARES}
          onClick={handleAdd}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-[10px] font-mono text-amber-100 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Add Starflare
        </button>
        <button
          type="button"
          data-testid="aether-clear-flares-btn"
          disabled={flares.length === 0}
          onClick={() => {
            playSound('uiClick');
            onChangeFlares([]);
          }}
          className="px-2 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-rose-500/15 hover:border-rose-400/35 disabled:opacity-40 text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
        >
          Clear All
        </button>
      </div>

      {/* Flare List */}
      {flares.length > 0 ? (
        <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5">
          {flares.map((fl, idx) => {
            const selected = idx === safeIdx;
            const dotCol = flareWarmthColor(fl.warmth);
            return (
              <button
                key={`flare-row-${idx}`}
                type="button"
                data-testid={`aether-flare-layer-${idx}`}
                onClick={() => {
                  playSound('uiClick');
                  onSelect(idx);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[10px] font-mono cursor-pointer transition-colors ${
                  selected
                    ? 'bg-amber-500/18 border-amber-400/55 text-white font-semibold'
                    : 'bg-[#040406] border-white/[0.08] text-[#9aa5ba] hover:border-white/[0.2] hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full border border-black/40"
                    style={{ backgroundColor: dotCol }}
                  />
                  <span>Flare #{idx + 1}</span>
                </span>
                <span className="text-[9.5px] text-[#7c869b]">
                  ({Math.round(fl.x * 100)}%, {Math.round(fl.y * 100)}%) · {Math.round(fl.strength * 100)}%
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="p-3 rounded-lg border border-dashed border-amber-400/25 text-center text-[10.5px] font-mono text-[#9aa5ba]">
          No extra starflares on T{tier} yet. Click <span className="text-amber-300">+ Add Starflare</span> or click directly on the card.
        </div>
      )}

      {/* Selected Flare Controls */}
      {activeFlare && (
        <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-white">
              Starflare #{safeIdx + 1}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="aether-dup-flare-btn"
                title="Duplicate Starflare"
                disabled={flares.length >= AETHER_MAX_FLARES}
                onClick={handleDuplicate}
                className="p-1 rounded border border-white/[0.12] bg-[#040406] hover:bg-white/[0.08] disabled:opacity-30 text-[#cbd5e1] cursor-pointer"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="aether-del-flare-btn"
                title="Delete Starflare"
                onClick={handleDelete}
                className="p-1 rounded border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          <FluxVolumeSlider
            label={`Flare #${safeIdx + 1} · Position X`}
            value={Math.round(activeFlare.x * 100)}
            min={-15}
            max={115}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => commitFlare(safeIdx, { ...activeFlare, x: v / 100 })}
          />
          <FluxVolumeSlider
            label={`Flare #${safeIdx + 1} · Position Y`}
            value={Math.round(activeFlare.y * 100)}
            min={-15}
            max={115}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => commitFlare(safeIdx, { ...activeFlare, y: v / 100 })}
          />
          <FluxVolumeSlider
            label={`Flare #${safeIdx + 1} · Size`}
            value={Math.round(activeFlare.size * 1000)}
            min={15}
            max={160}
            step={2}
            size="xs"
            showScale={false}
            formatValue={(v) => `${(v / 10).toFixed(1)}%`}
            onChange={(v) => commitFlare(safeIdx, { ...activeFlare, size: v / 1000 })}
          />
          <FluxVolumeSlider
            label={`Flare #${safeIdx + 1} · Strength`}
            value={Math.round(activeFlare.strength * 100)}
            min={10}
            max={250}
            step={5}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => commitFlare(safeIdx, { ...activeFlare, strength: v / 100 })}
          />
          <FluxVolumeSlider
            label={`Flare #${safeIdx + 1} · Streak Length`}
            value={Math.round(activeFlare.streak * 100)}
            min={0}
            max={250}
            step={5}
            size="xs"
            showScale={false}
            formatValue={(v) => (v === 0 ? 'Off' : `${(v / 100).toFixed(2)}×`)}
            onChange={(v) => commitFlare(safeIdx, { ...activeFlare, streak: v / 100 })}
          />
          <FluxVolumeSlider
            label={`Flare #${safeIdx + 1} · Rotation Angle`}
            value={Math.round(activeFlare.angleDeg)}
            min={-180}
            max={180}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v > 0 ? '+' : ''}${v}°`}
            onChange={(v) => commitFlare(safeIdx, { ...activeFlare, angleDeg: v })}
          />
          <FluxVolumeSlider
            label={`Flare #${safeIdx + 1} · Color Warmth`}
            value={Math.round(activeFlare.warmth * 100)}
            min={0}
            max={100}
            step={2}
            size="xs"
            showScale={false}
            formatValue={(v) => (v < 35 ? 'Sapphire' : v > 65 ? 'Gold' : 'Diamond')}
            onChange={(v) => commitFlare(safeIdx, { ...activeFlare, warmth: v / 100 })}
          />

          {/* Quick Color Warmth Swatches */}
          <div className="flex items-center gap-1.5">
            <span className="text-[9.5px] font-mono text-[#7c869b]">Preset:</span>
            {[
              { label: 'Sapphire', warmth: 0.08, col: '#38bdf8' },
              { label: 'Diamond', warmth: 0.5, col: '#e0f2fe' },
              { label: 'Champagne', warmth: 0.85, col: '#fbbf24' },
            ].map((sw) => (
              <button
                key={sw.label}
                type="button"
                onClick={() => {
                  playSound('uiClick');
                  commitFlare(safeIdx, { ...activeFlare, warmth: sw.warmth });
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-white/[0.1] bg-[#040406] hover:border-white/30 text-[9.5px] font-mono text-[#cbd5e1] cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sw.col }} />
                {sw.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
