import React, { useEffect, useRef, useState } from 'react';
import {
  hexToHsv,
  hsvToHex,
  normalizeHex,
  SOLARIS_FLARE_PRESET_SWATCHES,
} from '../../engine/solarisFlareStore';
import { FluxVolumeSlider } from './FluxVolumeSlider';

export interface SolarisColorWheelProps {
  hex: string;
  onChange: (hex: string) => void;
  size?: number;
}

export const SolarisColorWheel: React.FC<SolarisColorWheelProps> = ({
  hex,
  onChange,
  size = 152,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const hsv = hexToHsv(hex);
  const [hexDraft, setHexDraft] = useState(normalizeHex(hex));

  useEffect(() => {
    setHexDraft(normalizeHex(hex));
  }, [hex]);

  // Render smooth HSV radial disc matching current brightness (value)
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxSize = Math.round(size * dpr);
    cv.width = pxSize;
    cv.height = pxSize;
    const img = ctx.createImageData(pxSize, pxSize);
    const data = img.data;
    const half = pxSize / 2;
    const maxR = half - 1.5;
    const val = Math.max(0.18, hsv.v);

    for (let y = 0; y < pxSize; y++) {
      const dy = y - half + 0.5;
      for (let x = 0; x < pxSize; x++) {
        const dx = x - half + 0.5;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR + 1) continue;
        const sat = Math.min(1, dist / maxR);
        let hue = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (hue < 0) hue += 360;

        const c = val * sat;
        const xComp = c * (1 - Math.abs(((hue / 60) % 2) - 1));
        const m = val - c;
        let r = 0;
        let g = 0;
        let b = 0;
        if (hue < 60) {
          r = c;
          g = xComp;
        } else if (hue < 120) {
          r = xComp;
          g = c;
        } else if (hue < 180) {
          g = c;
          b = xComp;
        } else if (hue < 240) {
          g = xComp;
          b = c;
        } else if (hue < 300) {
          r = xComp;
          b = c;
        } else {
          r = c;
          b = xComp;
        }
        const aa = dist > maxR ? Math.max(0, 1 - (dist - maxR)) : 1;
        const o = (y * pxSize + x) * 4;
        data[o] = Math.round((r + m) * 255);
        data[o + 1] = Math.round((g + m) * 255);
        data[o + 2] = Math.round((b + m) * 255);
        data[o + 3] = Math.round(aa * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [size, hsv.v]);

  const pickAt = (clientX: number, clientY: number) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const sat = Math.min(1, Math.hypot(dx, dy) / Math.max(1, maxR));
    let hue = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (hue < 0) hue += 360;
    onChange(hsvToHex(hue, sat, Math.max(0.18, hsv.v)));
  };

  const angleRad = (hsv.h * Math.PI) / 180;
  const maxCssR = size / 2 - 2;
  const reticleX = size / 2 + Math.cos(angleRad) * hsv.s * maxCssR;
  const reticleY = size / 2 + Math.sin(angleRad) * hsv.s * maxCssR;

  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4" data-testid="solaris-color-wheel">
      {/* Interactive Radial Color Wheel */}
      <div
        className="relative shrink-0 select-none touch-none cursor-crosshair rounded-full border border-white/[0.14] shadow-[0_0_24px_rgba(0,0,0,0.75)]"
        style={{ width: size, height: size }}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          pickAt(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          pickAt(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: size, height: size, borderRadius: '9999px', display: 'block' }}
        />
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: reticleX,
            top: reticleY,
            width: 14,
            height: 14,
            borderRadius: '9999px',
            transform: 'translate(-50%, -50%)',
            backgroundColor: normalizeHex(hex),
            border: '2px solid #ffffff',
            boxShadow: '0 0 0 1.5px rgba(0,0,0,0.8), 0 0 8px rgba(0,0,0,0.9)',
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* Right Column: Active Swatch + Hex Input + Brightness + Quick Presets */}
      <div className="flex-1 min-w-0 w-full space-y-3">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-lg border border-white/25 shrink-0"
            style={{
              backgroundColor: normalizeHex(hex),
              boxShadow: `0 0 18px ${normalizeHex(hex)}66`,
            }}
          />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
              Active Flare Tint
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <input
                type="text"
                data-testid="solaris-color-hex-input"
                value={hexDraft}
                maxLength={7}
                aria-label="Flare tint hex color"
                onChange={(e) => {
                  const val = e.target.value;
                  setHexDraft(val);
                  if (/^#?[0-9a-fA-F]{6}$/.test(val.trim())) {
                    onChange(normalizeHex(val));
                  }
                }}
                onBlur={() => setHexDraft(normalizeHex(hex))}
                className="w-24 px-2 py-0.5 rounded bg-[#040406] border border-white/[0.15] font-mono text-xs text-white outline-none focus:border-amber-400"
              />
              <span className="text-[10px] font-mono text-[#7c869b]">
                H{Math.round(hsv.h)}° S{Math.round(hsv.s * 100)}% V{Math.round(hsv.v * 100)}%
              </span>
            </div>
          </div>
        </div>

        <FluxVolumeSlider
          label="Brightness"
          value={Math.round(hsv.v * 100)}
          min={20}
          max={100}
          step={1}
          size="xs"
          showScale={false}
          formatValue={(v) => `${v}%`}
          onChange={(v) => onChange(hsvToHex(hsv.h, hsv.s, v / 100))}
        />

        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7c869b] mb-1.5">
            Quick Presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SOLARIS_FLARE_PRESET_SWATCHES.map((sw) => {
              const active = normalizeHex(hex) === normalizeHex(sw.hex);
              return (
                <button
                  key={sw.hex}
                  type="button"
                  data-testid={`solaris-swatch-${sw.label.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => onChange(sw.hex)}
                  className={`inline-flex items-center gap-1.5 px-1.5 py-1 rounded border text-[10px] font-mono cursor-pointer transition-colors ${
                    active
                      ? 'bg-white/[0.14] border-white/50 text-white font-semibold'
                      : 'bg-[#040406] border-white/[0.1] text-[#9aa5ba] hover:border-white/[0.25]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span className="truncate">{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
