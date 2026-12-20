import React, { useEffect, useRef } from 'react';

export interface ShaderTuningParams {
  /** UV zoom multiplier (lower = HUGE zoomed-in cells, higher = smaller cells) */
  zoom: number;
  /** Diagonal cell spacing in mod(uv.x + uv.y, cellSize) */
  cellSize: number;
  /** Shockwave expansion speed */
  speed: number;
  /** Overall brightness / exposure */
  brightness: number;
  /** Ring line thickness & explosion glow */
  lineWidth: number;
  /** RGB chromatic channel separation (0 = monochrome silver/white, higher = vivid rainbow) */
  chromaSplit: number;
  /** Contrast curve */
  contrast: number;
  /** Layer transparency (0.1 -> 1.0) */
  opacity: number;
  /** One-shot burst duration in ms when not looping */
  durationMs: number;
  /** Keep looping continuously on selected stage */
  continuousLoop: boolean;
  /** Blend mode over dark card */
  blendMode: 'screen' | 'normal';
}

export const DEFAULT_SHADER_TUNING: ShaderTuningParams = {
  zoom: 0.95,
  cellSize: 0.44,
  speed: 0.65,
  brightness: 1.5,
  lineWidth: 0.0085,
  chromaSplit: 0.028,
  contrast: 1.05,
  opacity: 1.0,
  durationMs: 2200,
  continuousLoop: false,
  blendMode: 'screen',
};

export const SHADER_TUNING_PRESETS: Record<string, { label: string; params: ShaderTuningParams }> = {
  explosive: {
    label: 'Mega Explosive',
    params: {
      zoom: 0.72,
      cellSize: 0.52,
      speed: 0.85,
      brightness: 1.85,
      lineWidth: 0.012,
      chromaSplit: 0.036,
      contrast: 1.15,
      opacity: 1.0,
      durationMs: 2200,
      continuousLoop: false,
      blendMode: 'screen',
    },
  },
  original: {
    label: 'Original 21st.dev',
    params: {
      zoom: 1.65,
      cellSize: 0.2,
      speed: 0.28,
      brightness: 1.0,
      lineWidth: 0.003,
      chromaSplit: 0.01,
      contrast: 1.0,
      opacity: 0.95,
      durationMs: 3200,
      continuousLoop: false,
      blendMode: 'normal',
    },
  },
  chrome: {
    label: 'Chrome Silver',
    params: {
      zoom: 0.85,
      cellSize: 0.48,
      speed: 0.75,
      brightness: 1.45,
      lineWidth: 0.009,
      chromaSplit: 0.003,
      contrast: 1.25,
      opacity: 0.92,
      durationMs: 2000,
      continuousLoop: false,
      blendMode: 'screen',
    },
  },
  hyperNeon: {
    label: 'Hyper Prism',
    params: {
      zoom: 0.55,
      cellSize: 0.62,
      speed: 1.15,
      brightness: 2.2,
      lineWidth: 0.015,
      chromaSplit: 0.055,
      contrast: 1.2,
      opacity: 1.0,
      durationMs: 2000,
      continuousLoop: false,
      blendMode: 'screen',
    },
  },
};

interface ShaderAnimationProps {
  className?: string;
  variant?: 'default' | 'explosive';
  tuning?: Partial<ShaderTuningParams>;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Unified parametric GLSL fragment shader — updates all parameters live at 60/120fps with zero recompile!
const FRAGMENT_SHADER_PARAMETRIC = `
  #define TWO_PI 6.2831853072
  #define PI 3.14159265359

  precision highp float;
  uniform vec2 resolution;
  uniform float time;
  uniform float u_zoom;
  uniform float u_cellSize;
  uniform float u_lineWidth;
  uniform float u_chromaSplit;
  uniform float u_brightness;
  uniform float u_contrast;

  void main(void) {
    float scale = mix(min(resolution.x, resolution.y), max(resolution.x, resolution.y), 0.72);
    vec2 uv = (gl_FragCoord.xy * 2.0 - resolution.xy) / scale;
    uv *= u_zoom;

    vec3 color = vec3(0.0);
    for (int j = 0; j < 3; j++) {
      for (int i = 1; i <= 5; i++) {
        float wave = fract(time - u_chromaSplit * float(j) + float(i) * 0.022) * 3.8;
        float cells = mod(uv.x + uv.y, max(0.05, u_cellSize));
        float d = max(0.01, abs(wave - length(uv) + cells));
        color[j] += (u_lineWidth * float(i * i)) / d;
      }
    }

    // Apply brightness & contrast curve cleanly
    color = max(color, 0.0) * u_brightness;
    color = color / (1.0 + color * 0.32);
    color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / max(0.25, u_contrast)));

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

/**
 * Saved Chromatic Ripple Shader Animation.
 * Supports real-time uniform tuning (zoom, cell size, speed, brightness, line width,
 * RGB split, contrast) with zero WebGL re-initialization while dragging sliders!
 */
export function ShaderAnimation({
  className = 'w-full h-full',
  variant = 'explosive',
  tuning,
}: ShaderAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const resolved: ShaderTuningParams = {
    ...(variant === 'default' ? SHADER_TUNING_PRESETS.original.params : DEFAULT_SHADER_TUNING),
    ...tuning,
  };

  // Keep latest tuning in a ref so the 60/120fps render loop reads updates live without resetting WebGL
  const tuningRef = useRef<ShaderTuningParams>(resolved);
  tuningRef.current = resolved;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;

    const compileShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_PARAMETRIC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    const resLoc = gl.getUniformLocation(program, 'resolution');
    const timeLoc = gl.getUniformLocation(program, 'time');
    const zoomLoc = gl.getUniformLocation(program, 'u_zoom');
    const cellSizeLoc = gl.getUniformLocation(program, 'u_cellSize');
    const lineWidthLoc = gl.getUniformLocation(program, 'u_lineWidth');
    const chromaLoc = gl.getUniformLocation(program, 'u_chromaSplit');
    const brightLoc = gl.getUniformLocation(program, 'u_brightness');
    const contrastLoc = gl.getUniformLocation(program, 'u_contrast');

    gl.useProgram(program);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    let rafId = 0;
    let lastMs = performance.now();
    let accumTime = 0.04;

    const animate = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastMs) * 0.001));
      lastMs = now;

      if (!document.hidden) {
        const p = tuningRef.current;
        accumTime += dt * p.speed;
        gl.uniform2f(resLoc, canvas.width, canvas.height);
        gl.uniform1f(timeLoc, accumTime);
        gl.uniform1f(zoomLoc, p.zoom);
        gl.uniform1f(cellSizeLoc, p.cellSize);
        gl.uniform1f(lineWidthLoc, p.lineWidth);
        gl.uniform1f(chromaLoc, p.chromaSplit);
        gl.uniform1f(brightLoc, p.brightness);
        gl.uniform1f(contrastLoc, p.contrast);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`block pointer-events-none ${className}`}
      style={{ background: '#000' }}
    />
  );
}

export interface ShaderButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  shaderVariant?: 'default' | 'explosive';
  tuning?: Partial<ShaderTuningParams>;
}

/**
 * Interactive glass-rimmed button powered by the live ShaderAnimation inside it.
 */
export function ShaderButton({
  children,
  className = '',
  type = 'button',
  shaderVariant = 'explosive',
  tuning,
  ...rest
}: ShaderButtonProps) {
  return (
    <button
      type={type}
      data-testid="shader-animation-button"
      className={`group relative isolate overflow-hidden rounded-[12px] px-5 py-2.5 text-sm font-semibold text-white border border-[#cfb8ff]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_0_24px_-6px_rgba(148,101,255,0.6)] transition-all duration-200 hover:scale-[1.03] hover:border-[#e9d5ff]/80 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_0_32px_-4px_rgba(186,156,255,0.8)] active:scale-[0.96] cursor-pointer inline-flex items-center justify-center gap-2 ${className}`}
      {...rest}
    >
      {/* Live Chromatic Ripple Shader Layer */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20">
        <ShaderAnimation variant={shaderVariant} tuning={tuning} className="w-full h-full" />
      </span>

      {/* Subtle Readability Edge Vignette */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-black/25 group-hover:bg-black/15 transition-colors"
      />

      {/* Glossy Top Edge Specular Rim */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[48%] bg-gradient-to-b from-white/20 to-transparent"
      />

      {/* Foreground Label */}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
        {children}
      </span>
    </button>
  );
}
