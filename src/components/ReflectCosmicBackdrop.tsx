import React from 'react';

interface ReflectCosmicBackdropProps {
  /**
   * 'hub': ReflectStageHub renders its own hero-aligned foreground Black Hole,
   *        so the global backdrop supplies the continuous starfield & nebula only.
   * 'arena': Renders the animated .webm Black Hole + rotating orbital rings
   *          fixed behind the upper-center of every in-game screen & modal!
   */
  variant: 'hub' | 'arena';
}

export function ReflectCosmicBackdrop({ variant }: ReflectCosmicBackdropProps) {
  return (
    <div
      data-testid="reflect-global-backdrop"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#030014] select-none"
    >
      {/* Rising Cosmic Starfield */}
      <div
        className="absolute inset-0 overflow-hidden opacity-65"
        style={{
          maskImage:
            'linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.45) 70%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.45) 70%, transparent 100%)',
        }}
      >
        <div className="reflect-rising-stars absolute inset-x-0 -top-10 h-[180vh]" />
      </div>

      {/* Top Radial Violet Nebula Glow */}
      <div className="absolute inset-x-0 top-0 h-[760px] reflect-hero-nebula" />

      {/* Persistent Animated Black Hole + Orbital Rings on ALL Inner Screens (Mode 1, Story Context, Reverse Recall, Worlds, Mode 3, Summary) */}
      {variant === 'arena' && (
        <div
          data-testid="reflect-arena-black-hole"
          className="absolute left-1/2 top-[130px] sm:top-[150px] -translate-x-1/2 -translate-y-1/2 w-[1080px] sm:w-[1340px] max-w-[150vw] aspect-[1316/582]"
        >
          {/* Rotating Concentric Orbital Rings */}
          <div
            className="reflect-orbit-ring w-[820px] h-[820px] !border-[#ba9cff]/22"
            style={{ animationDuration: '100s' }}
          >
            <span className="absolute top-[12%] left-[25%] w-[6px] h-[6px] rounded-full bg-[#ba9cff]/45 border border-[#ba9cff]/65 shadow-[0_0_10px_#ba9cff]" />
            <span className="absolute top-[20%] right-[18%] w-[6px] h-[6px] rounded-full bg-white/80 shadow-[0_0_12px_#fff]" />
          </div>
          <div
            className="reflect-orbit-ring w-[610px] h-[610px] !border-[#ba9cff]/25"
            style={{ animationDuration: '78s', animationDirection: 'reverse' }}
          >
            <span className="absolute top-[16%] right-[28%] w-[6px] h-[6px] rounded-full bg-[#e59cff]/80 shadow-[0_0_12px_#e59cff]" />
          </div>
          <div
            className="reflect-orbit-ring w-[420px] h-[420px] !border-[#cfb8ff]/26"
            style={{ animationDuration: '58s' }}
          />

          {/* Live Looping Copyright-Free Purple Black Hole WebM */}
          <video
            data-testid="reflect-arena-black-hole-video"
            src={`${import.meta.env.BASE_URL}assets/purple_black_hole_full.webm`}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="relative z-10 w-full h-full object-contain mix-blend-screen opacity-90"
            style={{
              maskImage: 'radial-gradient(54% 52% at 50% 50%, #fff 56%, transparent 98%)',
              WebkitMaskImage: 'radial-gradient(54% 52% at 50% 50%, #fff 56%, transparent 98%)',
            }}
          />
        </div>
      )}

      {/* Subtle Bottom Ambient Violet Horizon Glow */}
      <div
        className="absolute inset-x-0 bottom-0 h-[320px]"
        style={{
          background:
            'radial-gradient(55% 80% at 50% 100%, rgba(113, 47, 255, 0.10), rgba(3, 0, 20, 0) 75%)',
        }}
      />
    </div>
  );
}
