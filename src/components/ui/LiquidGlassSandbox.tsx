import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Droplets,
  MousePointer2,
  Move,
  Pin,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { playSound } from '../../engine/soundEngine';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import {
  getLiquidGlassClipPath,
  LiquidGlass,
  type LiquidGlassMode,
  type LiquidGlassShape,
} from './LiquidGlass';

// =============================================================================
// LIQUID GLASS REFRACT SANDBOX (Dev Only Vault test tab)
// Live playground for glass-refract.txt with cursor-following lens, draggable
// mode, static glass surfaces, hover specular tilt, presets, and full sliders.
// =============================================================================

type BgId = 'kanji' | 'aurora' | 'solar' | 'stripes';
type InteractionMode = 'follow' | 'drag' | 'pin';
type ShapeId =
  | 'pill'
  | 'card'
  | 'loupe'
  | 'bar'
  | 'triangle'
  | 'inverted_triangle'
  | 'shard_triangle'
  | 'diamond'
  | 'prism_hex'
  | 'star_4'
  | 'octagon';

interface GlassParams {
  shape: LiquidGlassShape;
  rotationDeg: number;
  radius: number;
  bevelDepth: number;
  scale: number;
  aberration: number;
  frost: number;
  tint: number;
  gain: number;
  postBlur: number;
  saturate: number;
  brightness: number;
  lensWidth: number;
  lensHeight: number;
}

const DEFAULT_PARAMS: GlassParams = {
  shape: 'rounded',
  rotationDeg: 0,
  radius: 999,
  bevelDepth: 14,
  scale: 48,
  aberration: 4,
  frost: 0.4,
  tint: 0.12,
  gain: 1.35,
  postBlur: 0.5,
  saturate: 1.85,
  brightness: 1.02,
  lensWidth: 260,
  lensHeight: 96,
};

const PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  params: Partial<GlassParams>;
}> = [
  {
    id: 'default',
    label: 'Original Default',
    params: { ...DEFAULT_PARAMS },
  },
  {
    id: 'loupe',
    label: 'Crystal Loupe',
    params: {
      radius: 999,
      bevelDepth: 34,
      scale: 82,
      aberration: 9,
      frost: 0.1,
      tint: 0.06,
      gain: 1.75,
      postBlur: 0,
      saturate: 2.0,
      brightness: 1.06,
      lensWidth: 168,
      lensHeight: 168,
    },
  },
  {
    id: 'prism',
    label: 'Heavy Prism',
    params: {
      radius: 28,
      bevelDepth: 28,
      scale: 96,
      aberration: 16,
      frost: 0.2,
      tint: 0.08,
      gain: 1.8,
      postBlur: 0.2,
      saturate: 2.2,
      brightness: 1.08,
      lensWidth: 240,
      lensHeight: 160,
    },
  },
  {
    id: 'frosted',
    label: 'Frosted Sheet',
    params: {
      radius: 24,
      bevelDepth: 18,
      scale: 32,
      aberration: 2,
      frost: 4.5,
      tint: 0.22,
      gain: 1.0,
      postBlur: 1.5,
      saturate: 1.6,
      brightness: 1.05,
      lensWidth: 280,
      lensHeight: 120,
    },
  },
  {
    id: 'subtle',
    label: 'Subtle Rim',
    params: {
      radius: 999,
      bevelDepth: 10,
      scale: 24,
      aberration: 2,
      frost: 0.2,
      tint: 0.07,
      gain: 1.15,
      postBlur: 0.2,
      saturate: 1.55,
      brightness: 1.02,
      lensWidth: 260,
      lensHeight: 80,
    },
  },
  {
    id: 'ultra',
    label: 'Ultra Dispersion',
    params: {
      radius: 40,
      bevelDepth: 42,
      scale: 112,
      aberration: 22,
      frost: 0,
      tint: 0.05,
      gain: 2.1,
      postBlur: 0,
      saturate: 2.4,
      brightness: 1.1,
      lensWidth: 240,
      lensHeight: 150,
    },
  },
];

const SHAPES: ReadonlyArray<{
  id: ShapeId;
  shape: LiquidGlassShape;
  label: string;
  w: number;
  h: number;
  r: number;
  rot?: number;
}> = [
  { id: 'pill', shape: 'rounded', label: 'Pill', w: 260, h: 96, r: 999, rot: 0 },
  { id: 'card', shape: 'rounded', label: 'Card', w: 230, h: 168, r: 28, rot: 0 },
  { id: 'loupe', shape: 'rounded', label: 'Loupe', w: 168, h: 168, r: 999, rot: 0 },
  { id: 'bar', shape: 'rounded', label: 'Wide Bar', w: 360, h: 72, r: 24, rot: 0 },
  { id: 'triangle', shape: 'triangle', label: '▲ Triangle', w: 224, h: 204, r: 0, rot: 0 },
  { id: 'inverted_triangle', shape: 'inverted_triangle', label: '▼ Delta', w: 224, h: 204, r: 0, rot: 0 },
  { id: 'shard_triangle', shape: 'shard_triangle', label: '◬ Sharp Shard', w: 176, h: 244, r: 0, rot: -10 },
  { id: 'diamond', shape: 'diamond', label: '◆ Diamond', w: 196, h: 244, r: 0, rot: 0 },
  { id: 'prism_hex', shape: 'prism_hex', label: '⬡ Hex Prism', w: 196, h: 240, r: 0, rot: 0 },
  { id: 'star_4', shape: 'star_4', label: '✦ 4-Pt Star', w: 232, h: 232, r: 0, rot: 0 },
  { id: 'octagon', shape: 'octagon', label: '⬢ Octagon', w: 212, h: 212, r: 0, rot: 0 },
];

const BACKGROUNDS: ReadonlyArray<{ id: BgId; label: string }> = [
  { id: 'kanji', label: 'Kanji Grid' },
  { id: 'aurora', label: 'Aurora Mesh' },
  { id: 'solar', label: 'Solar Indigo' },
  { id: 'stripes', label: 'Optical Stripes' },
];

const STAGE_KANJI = [
  { char: '蒼', label: 'AETHER', color: '#38bdf8' },
  { char: '桜', label: 'SAKURA', color: '#f472b6' },
  { char: '炎', label: 'SOLARIS', color: '#fb923c' },
  { char: '極', label: 'APEX', color: '#e879f9' },
  { char: '響', label: 'HIBIKI', color: '#22d3ee' },
  { char: '墨', label: 'SUMI', color: '#f59e0b' },
  { char: '星', label: 'STAR', color: '#818cf8' },
  { char: '鉄', label: 'IRON', color: '#cbd5e1' },
];

export const LiquidGlassSandbox: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [params, setParams] = useState<GlassParams>(() => ({ ...DEFAULT_PARAMS }));
  const [bg, setBg] = useState<BgId>('kanji');
  const [interaction, setInteraction] = useState<InteractionMode>('follow');
  const [hoverSpecular, setHoverSpecular] = useState(true);
  const [hoverTilt, setHoverTilt] = useState(true);
  const [showStaticSamples, setShowStaticSamples] = useState(true);
  const [copied, setCopied] = useState(false);

  // Lens position in normalized stage percentages (50, 50 = center)
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 50, y: 48 });
  const [pointer, setPointer] = useState<{ nx: number; ny: number; inside: boolean }>({
    nx: 0,
    ny: -0.2,
    inside: false,
  });
  const [engineStatus, setEngineStatus] = useState<{
    mode: LiquidGlassMode;
    refracting: boolean;
  }>({ mode: 'pending', refracting: false });

  const updateParam = <K extends keyof GlassParams>(key: K, val: GlassParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const applyPreset = (p: Partial<GlassParams>) => {
    playSound('uiClick');
    setParams((prev) => {
      const next = { ...prev, ...p };
      // Preserve sharp polygon points & dimensions when switching presets on triangles/shards/stars
      if (prev.shape !== 'rounded') {
        next.shape = prev.shape;
        next.radius = 0;
        next.lensWidth = prev.lensWidth;
        next.lensHeight = prev.lensHeight;
      }
      return next;
    });
  };

  const [activeShapeId, setActiveShapeId] = useState<ShapeId>('pill');

  const applyShape = (s: (typeof SHAPES)[number]) => {
    playSound('uiClick');
    setActiveShapeId(s.id);
    setParams((prev) => ({
      ...prev,
      shape: s.shape,
      lensWidth: s.w,
      lensHeight: s.h,
      radius: s.r,
      rotationDeg: s.rot ?? 0,
    }));
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    setPointer({
      nx: px * 2 - 1,
      ny: py * 2 - 1,
      inside: true,
    });

    if (interaction === 'follow') {
      setPos({
        x: Math.max(12, Math.min(88, px * 100)),
        y: Math.max(14, Math.min(86, py * 100)),
      });
    } else if (interaction === 'drag' && draggingRef.current) {
      const dxPct = ((e.clientX - draggingRef.current.startX) / Math.max(1, rect.width)) * 100;
      const dyPct = ((e.clientY - draggingRef.current.startY) / Math.max(1, rect.height)) * 100;
      setPos({
        x: Math.max(10, Math.min(90, draggingRef.current.origX + dxPct)),
        y: Math.max(12, Math.min(88, draggingRef.current.origY + dyPct)),
      });
    }
  };

  const handleStagePointerLeave = () => {
    draggingRef.current = null;
    setPointer((prev) => ({ ...prev, inside: false, nx: 0, ny: -0.2 }));
    if (interaction === 'follow') {
      setPos({ x: 50, y: 48 });
    }
  };

  const handleLensPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (interaction !== 'drag') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handleLensPointerUp = () => {
    draggingRef.current = null;
  };

  const jsxSnippet = useMemo(
    () =>
      `<LiquidGlass\n  shape="${params.shape}"\n  radius={${params.radius}}\n  bevelDepth={${params.bevelDepth}}\n  scale={${params.scale}}\n  aberration={${params.aberration}}\n  frost={${params.frost.toFixed(1)}}\n  tint={${params.tint.toFixed(2)}}\n  gain={${params.gain.toFixed(2)}}\n  postBlur={${params.postBlur.toFixed(1)}}\n  saturate={${params.saturate.toFixed(2)}}\n  brightness={${params.brightness.toFixed(2)}}\n/>`,
    [params]
  );

  const handleCopySnippet = async () => {
    playSound('uiClick');
    try {
      await navigator.clipboard.writeText(jsxSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const specX = hoverSpecular && pointer.inside ? 50 + pointer.nx * 44 : 30;
  const specY = hoverSpecular && pointer.inside ? 50 + pointer.ny * 44 : 18;
  const rotCss = Math.abs(params.rotationDeg) > 0.1 ? ` rotateZ(${params.rotationDeg}deg)` : '';
  const tiltTransform =
    hoverTilt && pointer.inside
      ? `translate(-50%, -50%) perspective(900px) rotateX(${(-pointer.ny * 8).toFixed(2)}deg) rotateY(${(pointer.nx * 8).toFixed(2)}deg)${rotCss}`
      : `translate(-50%, -50%)${rotCss}`;

  const statusLabel =
    engineStatus.mode === 'opaque'
      ? 'Opaque (Reduced Transparency)'
      : engineStatus.mode === 'simple'
        ? 'Frosted Fallback (Non-Chromium)'
        : engineStatus.refracting
          ? 'Live SVG Snell Refraction'
          : 'Initializing Filter...';

  return (
    <div
      data-testid="glass-refract-sandbox"
      className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start"
    >
      {/* LEFT: INTERACTIVE HOVER REFRACTION STAGE */}
      <div className="rounded-[12px] border border-white/[0.09] bg-[#060609] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/35 flex items-center justify-center">
              <Droplets className="w-3.5 h-3.5 text-sky-300" />
            </span>
            <div>
              <div className="text-xs font-semibold tracking-tight text-white">
                Liquid Glass Refract Lab (glass-refract.txt)
              </div>
              <div className="text-[10.5px] font-mono text-[#8994a9]">
                Move mouse over stage to bend light, split RGB channels &amp; inspect specular rim
              </div>
            </div>
          </div>

          <span
            data-testid="glass-refract-status"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono ${
              engineStatus.refracting
                ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                : 'bg-amber-500/12 border-amber-400/35 text-amber-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                engineStatus.refracting ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {statusLabel}
          </span>
        </div>

        {/* Stage Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1">
            {BACKGROUNDS.map((b) => (
              <button
                key={b.id}
                type="button"
                data-testid={`glass-bg-${b.id}`}
                onClick={() => {
                  playSound('uiClick');
                  setBg(b.id);
                }}
                className={`px-2.5 py-1 rounded-md border text-[10.5px] font-mono cursor-pointer transition-colors ${
                  bg === b.id
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-black border-white/[0.1] text-[#9aa5ba] hover:text-white hover:border-white/25'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'follow', label: 'Follow Mouse', Icon: MousePointer2 },
                { id: 'drag', label: 'Drag Lens', Icon: Move },
                { id: 'pin', label: 'Pinned', Icon: Pin },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                data-testid={`glass-mode-${id}`}
                onClick={() => {
                  playSound('uiClick');
                  setInteraction(id);
                  if (id === 'pin') setPos({ x: 50, y: 48 });
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[10.5px] font-mono cursor-pointer transition-colors ${
                  interaction === id
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-100 font-semibold'
                    : 'bg-black border-white/[0.1] text-[#9aa5ba] hover:text-white'
                }`}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Shape Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7c869b] mr-1">
              Lens Shape
            </span>
            {SHAPES.map((s) => (
              <button
                key={s.id}
                type="button"
                data-testid={`glass-shape-${s.id}`}
                onClick={() => applyShape(s)}
                className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer transition-colors ${
                  activeShapeId === s.id
                    ? 'bg-sky-400/20 border-sky-300/60 text-sky-100 font-semibold'
                    : 'border-white/[0.12] bg-white/[0.03] hover:bg-white/[0.1] text-[#cbd5e1]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playSound('uiClick');
                setHoverSpecular((v) => !v);
              }}
              className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                hoverSpecular
                  ? 'bg-sky-500/18 border-sky-400/45 text-sky-100'
                  : 'bg-black border-white/[0.1] text-[#8994a9]'
              }`}
            >
              Hover Specular: {hoverSpecular ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('uiClick');
                setHoverTilt((v) => !v);
              }}
              className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                hoverTilt
                  ? 'bg-sky-500/18 border-sky-400/45 text-sky-100'
                  : 'bg-black border-white/[0.1] text-[#8994a9]'
              }`}
            >
              Hover Tilt: {hoverTilt ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('uiClick');
                setShowStaticSamples((v) => !v);
              }}
              className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                showStaticSamples
                  ? 'bg-white/12 border-white/30 text-white'
                  : 'bg-black border-white/[0.1] text-[#8994a9]'
              }`}
            >
              Static UI Samples: {showStaticSamples ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* LIVE REFRACTION STAGE */}
        <div
          ref={stageRef}
          data-testid="glass-refract-stage"
          onPointerMove={handleStagePointerMove}
          onPointerLeave={handleStagePointerLeave}
          className={`relative w-full h-[500px] sm:h-[540px] rounded-[12px] border border-white/[0.1] overflow-hidden select-none ${
            interaction === 'follow' ? 'cursor-crosshair' : 'cursor-default'
          }`}
        >
          {/* Rich underlying scene to bend & disperse */}
          {bg === 'kanji' && (
            <div className="absolute inset-0 bg-[#040508]">
              <div
                className="absolute inset-0 opacity-85"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 20% 25%, rgba(56,189,248,0.42), transparent 44%), radial-gradient(circle at 80% 30%, rgba(244,114,182,0.38), transparent 42%), radial-gradient(circle at 52% 82%, rgba(251,146,60,0.34), transparent 45%), radial-gradient(circle at 18% 82%, rgba(168,85,247,0.35), transparent 40%)',
                }}
              />
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.22) 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
              />
              <div className="relative z-0 h-full grid grid-cols-4 grid-rows-2 gap-4 p-7 items-center justify-items-center">
                {STAGE_KANJI.map((k) => (
                  <div
                    key={k.char}
                    className="w-full h-full rounded-xl border border-white/[0.12] bg-black/35 flex flex-col items-center justify-center gap-1"
                  >
                    <span
                      className="text-5xl sm:text-6xl font-semibold leading-none"
                      style={{
                        color: k.color,
                        fontFamily: '"Shippori Mincho", "Noto Serif JP", serif',
                        textShadow: `0 0 28px ${k.color}88`,
                      }}
                    >
                      {k.char}
                    </span>
                    <span className="text-[10px] font-mono tracking-[0.2em] text-white/75">
                      {k.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {bg === 'aurora' && (
            <div className="absolute inset-0 bg-[#05060c]">
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    'conic-gradient(from 190deg at 35% 42%, #0ea5e9, #a855f7, #ec4899, #f59e0b, #10b981, #0ea5e9)',
                  filter: 'blur(38px) saturate(1.5)',
                  opacity: 0.72,
                }}
              />
              <div className="relative z-0 h-full flex flex-col items-center justify-center gap-3 px-8 text-center">
                <div className="text-[11px] font-mono uppercase tracking-[0.34em] text-white/80">
                  KUROGANE · OPTICAL REFRACTION TEST
                </div>
                <div
                  className="text-6xl sm:text-7xl font-bold text-white tracking-wider"
                  style={{ fontFamily: '"Shippori Mincho", "Noto Serif JP", serif' }}
                >
                  蒼晶水銀極
                </div>
                <div className="flex items-center gap-3 mt-2">
                  <span className="px-3 py-1 rounded-full bg-white text-black text-xs font-bold tracking-wide">
                    HIGH CONTRAST
                  </span>
                  <span className="px-3 py-1 rounded-full bg-black text-white border border-white/50 text-xs font-mono">
                    Snell n = 1.50
                  </span>
                  <span className="px-3 py-1 rounded-full bg-cyan-300 text-black text-xs font-mono font-bold">
                    RGB SPLIT
                  </span>
                </div>
              </div>
            </div>
          )}

          {bg === 'solar' && (
            <div className="absolute inset-0 bg-[#080510]">
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 28% 50%, #ff8f29 0%, #c026d3 36%, #1e1b4b 72%, #05050a 100%)',
                }}
              />
              <div
                className="absolute inset-0 opacity-30"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(125deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 2px, transparent 2px, transparent 28px)',
                }}
              />
              <div className="relative z-0 h-full flex flex-col justify-between p-8">
                <div className="flex items-center justify-between text-white font-mono text-xs tracking-[0.2em]">
                  <span>01 / REFRACTION</span>
                  <span>IOR 1.50 · SQUIRCLE</span>
                </div>
                <div className="text-5xl sm:text-7xl font-black text-white leading-[0.95] tracking-tight">
                  LIQUID
                  <br />
                  GLASS
                  <br />
                  <span className="text-amber-200">OPTICS</span>
                </div>
                <div className="h-3 rounded-full bg-gradient-to-r from-amber-300 via-rose-400 to-indigo-400" />
              </div>
            </div>
          )}

          {bg === 'stripes' && (
            <div className="absolute inset-0 bg-black">
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, #ffffff 0px, #ffffff 10px, #0a0a0d 10px, #0a0a0d 24px)',
                }}
              />
              <div
                className="absolute inset-0 opacity-75"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(56,189,248,0.65) 0px, rgba(56,189,248,0.65) 6px, transparent 6px, transparent 40px)',
                }}
              />
              <div className="relative z-0 h-full flex items-center justify-center">
                <div className="px-6 py-3 rounded-xl bg-black/85 border border-white/40 text-white font-mono text-lg font-bold tracking-[0.22em]">
                  DISPERSION CALIBRATION
                </div>
              </div>
            </div>
          )}

          {/* Optional static glass UI samples on stage to evaluate buttons/bars/badges */}
          {showStaticSamples && (
            <div className="pointer-events-auto relative z-10 h-full flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-3">
                <LiquidGlass
                  radius={999}
                  bevelDepth={params.bevelDepth}
                  scale={params.scale}
                  aberration={params.aberration}
                  frost={params.frost}
                  tint={params.tint}
                  gain={params.gain}
                  postBlur={params.postBlur}
                  saturate={params.saturate}
                  brightness={params.brightness}
                  className="px-4 py-2 border border-white/25 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.65)] transition-transform duration-150 hover:scale-[1.03]"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-white">
                    <Sparkles className="w-3.5 h-3.5 text-sky-200" />
                    <span>Glass Pill Button</span>
                  </div>
                </LiquidGlass>

                <LiquidGlass
                  radius={20}
                  bevelDepth={params.bevelDepth}
                  scale={params.scale}
                  aberration={params.aberration}
                  frost={params.frost}
                  tint={params.tint}
                  gain={params.gain}
                  postBlur={params.postBlur}
                  saturate={params.saturate}
                  brightness={params.brightness}
                  className="px-3.5 py-1.5 border border-white/20 shadow-[0_8px_22px_-8px_rgba(0,0,0,0.65)]"
                >
                  <span className="text-[10.5px] font-mono text-white/95">
                    bevel {params.bevelDepth} · scale {params.scale} · rgb {params.aberration}
                  </span>
                </LiquidGlass>
              </div>

              <div className="flex items-end justify-center">
                <LiquidGlass
                  radius={999}
                  bevelDepth={params.bevelDepth}
                  scale={params.scale}
                  aberration={params.aberration}
                  frost={params.frost}
                  tint={params.tint}
                  gain={params.gain}
                  postBlur={params.postBlur}
                  saturate={params.saturate}
                  brightness={params.brightness}
                  className="px-6 py-2.5 border border-white/25 shadow-[0_16px_38px_-12px_rgba(0,0,0,0.75)] flex items-center gap-5 text-xs font-medium text-white/95"
                >
                  <span>Home</span>
                  <span>Observe</span>
                  <span>Living</span>
                  <span>Archive</span>
                </LiquidGlass>
              </div>
            </div>
          )}

          {/* MAIN HOVERING / DRAGGABLE LIQUID GLASS LENS */}
          <div
            data-testid="glass-refract-lens-wrap"
            onPointerDown={handleLensPointerDown}
            onPointerUp={handleLensPointerUp}
            style={{
              position: 'absolute',
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              width: params.lensWidth,
              height: params.lensHeight,
              transform: tiltTransform,
              transition:
                interaction === 'follow'
                  ? 'transform 110ms ease-out'
                  : interaction === 'drag'
                    ? 'transform 120ms ease-out'
                    : 'left 260ms ease, top 260ms ease, transform 160ms ease-out',
              zIndex: 20,
              cursor: interaction === 'drag' ? 'grab' : interaction === 'follow' ? 'none' : 'default',
              pointerEvents: interaction === 'follow' ? 'none' : 'auto',
            }}
          >
            <LiquidGlass
              shape={params.shape}
              radius={params.radius}
              bevelDepth={params.bevelDepth}
              scale={params.scale}
              aberration={params.aberration}
              frost={params.frost}
              tint={params.tint}
              gain={params.gain}
              postBlur={params.postBlur}
              saturate={params.saturate}
              brightness={params.brightness}
              light={
                hoverSpecular && pointer.inside
                  ? { x: pointer.nx * 0.9, y: pointer.ny * 0.9 }
                  : { x: -0.55, y: -0.85 }
              }
              onEngineStatus={setEngineStatus}
              className={`w-full h-full flex flex-col items-center justify-center ${
                params.shape === 'rounded'
                  ? 'border border-white/25 shadow-[0_24px_56px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1px_0_rgba(255,255,255,0.12)]'
                  : ''
              }`}
            >
              {/* Hover-reactive specular glass sheen clipped strictly to the polygon child */}
              {hoverSpecular && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    clipPath: getLiquidGlassClipPath(params.shape),
                    WebkitClipPath: getLiquidGlassClipPath(params.shape),
                    background: `radial-gradient(circle at ${specX}% ${specY}%, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.08) 32%, transparent 65%)`,
                  }}
                />
              )}
              <div
                className="relative z-10 text-center px-4"
                style={{
                  transform:
                    params.shape === 'triangle'
                      ? 'translateY(18%)'
                      : params.shape === 'inverted_triangle'
                        ? 'translateY(-18%)'
                        : undefined,
                }}
              >
                <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
                  {params.shape === 'rounded' ? 'Liquid Glass' : 'Crystal Lens'}
                </div>
                <div className="text-[10px] font-mono text-white/70 mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                  {interaction === 'follow'
                    ? 'Hovering lens'
                    : interaction === 'drag'
                      ? 'Drag me anywhere'
                      : 'Pinned'}
                </div>
              </div>
            </LiquidGlass>
          </div>
        </div>
      </div>

      {/* RIGHT: PRESETS & FULL SLIDERS */}
      <div className="rounded-[12px] border border-white/[0.09] bg-[#08080b] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-white font-semibold">
            Optics &amp; Geometry
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopySnippet}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy JSX'}
            </button>
            <button
              type="button"
              data-testid="glass-reset-btn"
              onClick={() => {
                setActiveShapeId('pill');
                applyPreset(DEFAULT_PARAMS);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Presets */}
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c869b] mb-1.5">
            Presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`glass-preset-${preset.id}`}
                onClick={() => applyPreset(preset.params)}
                className="px-2.5 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-white/[0.1] hover:border-sky-300/40 text-[10px] font-mono text-[#e2e8f0] cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Core glass-refract.txt sliders */}
        <div className="space-y-3 pt-2 border-t border-white/[0.08]">
          {params.shape === 'rounded' && (
            <FluxVolumeSlider
              label="Corner Radius"
              value={Math.min(200, params.radius)}
              min={0}
              max={200}
              step={2}
              size="xs"
              showScale={false}
              formatValue={() => (params.radius >= 900 ? 'Pill (999)' : `${params.radius}px`)}
              onChange={(v) => updateParam('radius', v >= 200 ? 999 : v)}
            />
          )}
          <FluxVolumeSlider
            label="Lens Rotation"
            value={params.rotationDeg}
            min={-180}
            max={180}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v > 0 ? '+' : ''}${v}°`}
            onChange={(v) => updateParam('rotationDeg', v)}
          />
          <FluxVolumeSlider
            label="Bevel Depth"
            value={params.bevelDepth}
            min={1}
            max={60}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}px`}
            onChange={(v) => updateParam('bevelDepth', v)}
          />
          <FluxVolumeSlider
            label="Refraction Scale"
            value={params.scale}
            min={0}
            max={140}
            step={2}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}px`}
            onChange={(v) => updateParam('scale', v)}
          />
          <FluxVolumeSlider
            label="Chromatic Aberration"
            value={params.aberration}
            min={0}
            max={28}
            step={0.5}
            size="xs"
            showScale={false}
            formatValue={(v) => (v === 0 ? 'Off' : `${v.toFixed(1)}px`)}
            onChange={(v) => updateParam('aberration', v)}
          />
          <FluxVolumeSlider
            label="Frost Blur"
            value={params.frost}
            min={0}
            max={12}
            step={0.1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v.toFixed(1)}px`}
            onChange={(v) => updateParam('frost', v)}
          />
          <FluxVolumeSlider
            label="Body Tint"
            value={Math.round(params.tint * 100)}
            min={0}
            max={60}
            step={1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => updateParam('tint', v / 100)}
          />
        </div>

        {/* Advanced Snell & Filter Controls */}
        <div className="space-y-3 pt-2 border-t border-white/[0.08]">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c869b]">
            Advanced Optics &amp; Size
          </div>
          <FluxVolumeSlider
            label="Slope Gain"
            value={params.gain}
            min={0.3}
            max={2.5}
            step={0.05}
            size="xs"
            showScale={false}
            formatValue={(v) => v.toFixed(2)}
            onChange={(v) => updateParam('gain', v)}
          />
          <FluxVolumeSlider
            label="Post-Refract Blur"
            value={params.postBlur}
            min={0}
            max={4}
            step={0.1}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v.toFixed(1)}px`}
            onChange={(v) => updateParam('postBlur', v)}
          />
          <FluxVolumeSlider
            label="Backdrop Saturate"
            value={Math.round(params.saturate * 100)}
            min={100}
            max={260}
            step={5}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => updateParam('saturate', v / 100)}
          />
          <FluxVolumeSlider
            label="Backdrop Brightness"
            value={Math.round(params.brightness * 100)}
            min={80}
            max={140}
            step={2}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}%`}
            onChange={(v) => updateParam('brightness', v / 100)}
          />
          <FluxVolumeSlider
            label="Lens Width"
            value={params.lensWidth}
            min={110}
            max={440}
            step={4}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}px`}
            onChange={(v) => updateParam('lensWidth', v)}
          />
          <FluxVolumeSlider
            label="Lens Height"
            value={params.lensHeight}
            min={56}
            max={280}
            step={4}
            size="xs"
            showScale={false}
            formatValue={(v) => `${v}px`}
            onChange={(v) => updateParam('lensHeight', v)}
          />
        </div>

        {/* Live JSX snippet preview */}
        <pre className="p-2.5 rounded-lg bg-black border border-white/[0.08] text-[10px] font-mono text-sky-200/90 overflow-x-auto leading-relaxed">
          {jsxSnippet}
        </pre>
      </div>
    </div>
  );
};

export default LiquidGlassSandbox;
