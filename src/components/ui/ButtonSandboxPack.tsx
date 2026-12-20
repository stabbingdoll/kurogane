import React, { useRef, useState } from 'react';
import { ArrowUpRight, Sparkles, Zap } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import GlowingEffect from './GlowingEffect';

/* ============================================================================
   1. METALLIC CHROME BUTTON (starc007/button-metallic recreation)
   - Continuously drifting liquid-chrome outer border (105deg silver/obsidian)
   - Diagonal specular light sheen sweeping across on hover
   - Crisp inset-[2px] matte core with metallic top/bottom bevel shadow
   ============================================================================ */
export interface MetallicButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md' | 'icon';
  children: React.ReactNode;
}

export function MetallicButton({
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...rest
}: MetallicButtonProps) {
  const [hovered, setHovered] = useState(false);

  const sizeCls =
    size === 'sm'
      ? 'h-8 px-3.5 text-xs gap-1.5 rounded-full'
      : size === 'icon'
        ? 'h-9 w-9 rounded-full'
        : 'h-10 px-5 text-sm gap-2 rounded-full';

  return (
    <button
      type={type}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`group relative isolate inline-flex items-center justify-center overflow-hidden font-medium select-none border-0 bg-transparent text-white shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.94] cursor-pointer ${sizeCls} ${className}`}
      style={{ borderRadius: 9999 }}
      {...rest}
    >
      {/* Drifting Liquid Chrome Metallic Border Layer */}
      <span
        aria-hidden="true"
        className="metallic-border-drift pointer-events-none absolute inset-y-0 left-[-18%] z-0 w-[136%] rounded-[inherit]"
        style={{
          background:
            'linear-gradient(105deg, #111 0%, #737373 14%, #fafafa 26%, #525252 38%, #0a0a0a 50%, #a3a3a3 64%, #fff 75%, #404040 87%, #111 100%)',
        }}
      />

      {/* Diagonal Hover Specular Gleam */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-[-58%] z-[1] w-[52%] -skew-x-12 opacity-60 blur-[3px] mix-blend-screen transition-transform duration-[1400ms] ease-out"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.58) 48%, transparent)',
          transform: hovered ? 'translateX(310%)' : 'translateX(0%)',
        }}
      />

      {/* Matte Inner Core */}
      <span
        aria-hidden="true"
        data-keep-dark="true"
        className="pointer-events-none absolute inset-[2px] z-[2] rounded-[inherit] bg-[#0b0b0e] transition-colors duration-200 group-hover:bg-[#141418]"
      />

      {/* Metallic Inner Bevel Rim */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] z-[3] rounded-[inherit] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.35)]"
      />

      {/* Label */}
      <span data-keep-white="true" className="relative z-10 inline-flex items-center justify-center gap-1.5 text-white">
        {children}
      </span>
    </button>
  );
}

/* ============================================================================
   2. PRIMITIVE SCULPTED BUTTON GROUP (isaiahbjork/primitive-button-group)
   - Dark sculpted recessed housing with top inner-glow & tactile raised active pill
   ============================================================================ */
export interface PrimitiveButtonGroupProps {
  options: string[];
  value: string;
  onChange: (value: string) => void;
}

export function PrimitiveButtonGroup({ options, value, onChange }: PrimitiveButtonGroupProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  return (
    <div
      role="group"
      className="inline-flex gap-1 p-1.5 border"
      style={
        isLight
          ? {
              borderRadius: 18,
              borderColor: 'rgba(15, 23, 42, 0.12)',
              backgroundColor: '#f1f5f9',
              boxShadow: 'inset 0 2px 6px rgba(15, 23, 42, 0.06)',
            }
          : {
              borderRadius: 18,
              borderColor: '#232323',
              backgroundColor: 'rgba(22, 22, 22, 0.92)',
              boxShadow:
                'inset 0 7px 14px rgba(255,255,255,0.035), inset 0 0.5px 0.5px rgba(255,255,255,0.09), 0 14px 20px -6px rgba(0,0,0,0.48)',
            }
      }
    >
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt)}
            style={
              active
                ? isLight
                  ? {
                      borderRadius: 12,
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      border: '1px solid rgba(15, 23, 42, 0.12)',
                      boxShadow: '0 4px 10px -4px rgba(15, 23, 42, 0.16)',
                    }
                  : {
                      borderRadius: 12,
                      backgroundColor: '#222226',
                      color: '#fafafa',
                      border: '1px solid rgba(255,255,255,0.10)',
                      boxShadow:
                        'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(0,0,0,0.45), 0 6px 14px -4px rgba(0,0,0,0.65)',
                    }
                : {
                    borderRadius: 12,
                    backgroundColor: 'transparent',
                    color: isLight ? '#64748b' : '#8e8e93',
                    border: '1px solid transparent',
                  }
            }
            className="h-8 px-3.5 text-xs font-medium transition-all duration-150 cursor-pointer active:scale-[0.97]"
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================================
   3. APPLE TAHOE LIQUID GLASS BUTTON (jahed/apple-tahoe-liquid-glass-button)
   - Magnetic subtle pointer follow + elastic squash-and-stretch press physics
   - Pointer-tracking specular radial light pool (--lg-glow-x / --lg-glow-y)
   - Optical SVG refraction lens (#container-glass) + refractive specular bevel
   ============================================================================ */
export interface TahoeLiquidGlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export function TahoeLiquidGlassButton({
  children,
  className = '',
  onClick,
  ...rest
}: TahoeLiquidGlassButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [hover, setHover] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [pointer, setPointer] = useState({ x: 50, y: 50, dx: 0, dy: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    // Gentle magnetic translation toward pointer (Apple Tahoe glass physics)
    const dx = ((px / rect.width) - 0.5) * 8;
    const dy = ((py / rect.height) - 0.5) * 6;
    setPointer({ x: px, y: py, dx, dy });
  };

  const scaleX = pressed ? 1.04 : hover ? 1.02 : 1;
  const scaleY = pressed ? 0.94 : hover ? 1.02 : 1;

  return (
    <button
      ref={btnRef}
      type="button"
      onPointerEnter={(e) => {
        setHover(true);
        handlePointerMove(e);
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        setHover(false);
        setPressed(false);
        setPointer((p) => ({ ...p, dx: 0, dy: 0 }));
      }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onClick={onClick}
      style={{
        borderRadius: 9999,
        transform: `translate3d(${pointer.dx.toFixed(2)}px, ${pointer.dy.toFixed(2)}px, 0) scale(${scaleX}, ${scaleY})`,
        transition: pressed
          ? 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
        boxShadow: pressed
          ? '0 4px 16px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.65), inset 0 -1px 1px rgba(255,255,255,0.22)'
          : '0 10px 30px -6px rgba(0,0,0,0.55), inset 0 1.5px 1px rgba(255,255,255,0.72), inset 0 -1px 1px rgba(255,255,255,0.28), inset 0 0 12px rgba(255,255,255,0.08)',
      }}
      className={`relative isolate inline-flex items-center justify-center gap-2 h-11 px-6 text-sm font-semibold text-white overflow-hidden select-none cursor-pointer border border-white/30 ${className}`}
      {...rest}
    >
      {/* Layer 1: Optical SVG Refraction Lens */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-30 rounded-[inherit]"
        style={{
          backdropFilter: 'url("#container-glass") blur(3px) saturate(155%) brightness(1.08)',
          WebkitBackdropFilter: 'blur(12px) saturate(160%) brightness(1.08)',
        }}
      />

      {/* Layer 2: Subtle Clear-Dark Apple Tahoe Glass Fill */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 rounded-[inherit]"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.04) 48%, rgba(12,12,18,0.18) 100%)',
        }}
      />

      {/* Layer 3: Interactive Pointer-Tracking Radial Specular Glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] transition-opacity duration-200"
        style={{
          opacity: hover ? (pressed ? 1 : 0.8) : 0,
          backgroundImage: `radial-gradient(120px circle at ${pointer.x.toFixed(1)}px ${pointer.y.toFixed(1)}px, rgba(255,255,255,0.34), transparent 68%)`,
        }}
      />

      {/* Foreground Content */}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
        {children}
      </span>
    </button>
  );
}

/* ============================================================================
   PROFILE 2 BOTTOM BUTTON SANDBOX PANEL
   ============================================================================ */
export function Profile2ButtonSandbox() {
  const [groupVal, setGroupVal] = useState('Week');
  const [roundsVal, setRoundsVal] = useState('10');
  const [lastClicked, setLastClicked] = useState<string>('Hover or click any button below to test it live');

  return (
    <section
      data-testid="profile2-button-sandbox"
      aria-label="Button UI sandbox"
      className="relative mt-6 profile2-outline-box p-5 sm:p-6 space-y-5"
    >
      <GlowingEffect targetId="button-sandbox" targetLabel="Button Sandbox" />
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#a1a1aa]">
            Local Button Sandbox · Testing Lab
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-white mt-0.5">
            21st.dev Button Recreations (Metallic · Primitive Group · Apple Tahoe Glass)
          </h3>
        </div>
        <span className="text-[11px] font-mono text-[#a1a1aa] px-2.5 py-1 bg-white/[0.03] border border-white/[0.08] rounded-[6px]">
          {lastClicked}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Metallic Chrome Buttons */}
        <div className="p-4 bg-[#070709] border border-white/[0.08] rounded-[6px] flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-white">1. Metallic Chrome Button</div>
            <div className="text-[11px] text-[#a1a1aa] mt-0.5">
              Drifting liquid-chrome border + diagonal hover gleam
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 py-2">
            <MetallicButton onClick={() => setLastClicked('Metallic: Continue clicked')}>
              <span>Continue</span>
              <ArrowUpRight className="w-4 h-4" />
            </MetallicButton>
            <MetallicButton size="sm" onClick={() => setLastClicked('Metallic: Generate clicked')}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate</span>
            </MetallicButton>
            <MetallicButton
              size="icon"
              aria-label="Metallic icon"
              onClick={() => setLastClicked('Metallic: Icon clicked')}
            >
              <Sparkles className="w-4 h-4" />
            </MetallicButton>
          </div>
        </div>

        {/* 2. Primitive Sculpted Button Group */}
        <div className="p-4 bg-[#070709] border border-white/[0.08] rounded-[6px] flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-white">2. Primitive Button Group</div>
            <div className="text-[11px] text-[#a1a1aa] mt-0.5">
              Sculpted dark recessed segmented controls
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 py-1">
            <PrimitiveButtonGroup
              options={['Day', 'Week', 'Month']}
              value={groupVal}
              onChange={(v) => {
                setGroupVal(v);
                setLastClicked(`Primitive Group: ${v}`);
              }}
            />
            <PrimitiveButtonGroup
              options={['5', '10', '15', '20']}
              value={roundsVal}
              onChange={(v) => {
                setRoundsVal(v);
                setLastClicked(`Primitive Rounds: ${v}`);
              }}
            />
          </div>
        </div>

        {/* 3. Apple Tahoe Liquid Glass Button (Over High-Contrast Refraction Backdrop!) */}
        <div className="p-4 bg-[#070709] border border-white/[0.08] rounded-[6px] flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-white">3. Apple Tahoe Liquid Glass</div>
            <div className="text-[11px] text-[#a1a1aa] mt-0.5">
              Magnetic hover pull, elastic press squash &amp; SVG refraction
            </div>
          </div>
          <div
            data-keep-dark="true"
            className="relative h-24 w-full overflow-hidden rounded-[6px] border border-white/[0.09] bg-gradient-to-br from-[#1b1035] via-[#090910] to-[#2e1612] flex items-center justify-center gap-3"
          >
            {/* High-Contrast Kanji & Shapes Behind Lens so Refraction is Clearly Visible */}
            <div
              aria-hidden="true"
              data-keep-white="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center gap-5 font-[var(--font-kanji)] text-5xl font-black tracking-widest text-white/25 select-none"
            >
              <span>鉄</span>
              <span>極</span>
              <span>光</span>
            </div>
            <TahoeLiquidGlassButton
              data-keep-white="true"
              onClick={() => setLastClicked('Apple Tahoe: Generate clicked')}
            >
              <span>Generate</span>
              <Zap className="w-4 h-4 fill-white/20" />
            </TahoeLiquidGlassButton>
          </div>
        </div>
      </div>
    </section>
  );
}
