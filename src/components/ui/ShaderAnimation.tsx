import React, { useEffect, useRef } from 'react';
import { useColorMode } from '../../engine/colorMode';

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
  /** RGB chromatic channel separation (0 = monochrome, higher = vivid prismatic split) */
  chromaSplit: number;
  /** Custom RGB channel multipliers (0.0 -> 2.0) for full color customization */
  colorR: number;
  colorG: number;
  colorB: number;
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
  zoom: 1.75,
  cellSize: 0.22,
  speed: 2.1,
  brightness: 0.75,
  lineWidth: 0.004,
  chromaSplit: 0.07,
  colorR: 2,
  colorG: 2,
  colorB: 2,
  contrast: 0.6,
  opacity: 1,
  durationMs: 3700,
  continuousLoop: false,
  blendMode: 'normal',
};

export const SHADER_TUNING_PRESETS: Record<string, { label: string; params: ShaderTuningParams }> = {
  explosive: {
    label: 'Mega Explosive',
    params: {
      zoom: 0.72,
      cellSize: 0.52,
      speed: 0.95,
      brightness: 1.85,
      lineWidth: 0.012,
      chromaSplit: 0.036,
      colorR: 1.0,
      colorG: 1.0,
      colorB: 1.0,
      contrast: 1.15,
      opacity: 1.0,
      durationMs: 1800,
      continuousLoop: false,
      blendMode: 'screen',
    },
  },
  original: {
    label: 'Original 21st.dev',
    params: {
      zoom: 1.65,
      cellSize: 0.2,
      speed: 0.45,
      brightness: 1.0,
      lineWidth: 0.003,
      chromaSplit: 0.01,
      colorR: 1.0,
      colorG: 1.0,
      colorB: 1.0,
      contrast: 1.0,
      opacity: 0.95,
      durationMs: 2400,
      continuousLoop: false,
      blendMode: 'normal',
    },
  },
  chrome: {
    label: 'Chrome Silver',
    params: {
      zoom: 0.85,
      cellSize: 0.48,
      speed: 0.85,
      brightness: 1.45,
      lineWidth: 0.009,
      chromaSplit: 0.003,
      colorR: 0.95,
      colorG: 0.97,
      colorB: 1.05,
      contrast: 1.25,
      opacity: 0.92,
      durationMs: 1600,
      continuousLoop: false,
      blendMode: 'screen',
    },
  },
  violetPulse: {
    label: 'Cosmic Violet',
    params: {
      zoom: 0.68,
      cellSize: 0.54,
      speed: 0.95,
      brightness: 1.9,
      lineWidth: 0.013,
      chromaSplit: 0.03,
      colorR: 1.15,
      colorG: 0.55,
      colorB: 1.65,
      contrast: 1.15,
      opacity: 1.0,
      durationMs: 1800,
      continuousLoop: false,
      blendMode: 'screen',
    },
  },
};

interface ShaderAnimationProps {
  className?: string;
  variant?: 'default' | 'explosive';
  tuning?: Partial<ShaderTuningParams>;
  /**
   * When true, plays STRICTLY ONE single expanding wave from center (no fract() wraparound!)
   * and fades cleanly after the single shockwave clears the button.
   */
  oneShot?: boolean;
  /** Override automatic Light/Dark mode detection for pure-light iridescent bursts */
  lightMode?: boolean;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Unified parametric GLSL fragment shader with true one-shot mode & live custom RGB tint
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
  uniform vec3 u_tint;
  uniform float u_oneShot;
  uniform float u_lightMode;

  void main(void) {
    float scale = mix(min(resolution.x, resolution.y), max(resolution.x, resolution.y), 0.72);
    vec2 uv = (gl_FragCoord.xy * 2.0 - resolution.xy) / scale;
    uv *= u_zoom;

    vec3 color = vec3(0.0);
    for (int j = 0; j < 3; j++) {
      for (int i = 1; i <= 5; i++) {
        float phase = time - u_chromaSplit * float(j) + float(i) * 0.022;
        float wave;
        float energy = 1.0;

        if (u_oneShot > 0.5) {
          // STRICT SINGLE BURST: expands ONCE from 0 -> outer edge and fades cleanly without ever repeating!
          if (phase <= 0.0 || phase > 1.15) continue;
          wave = phase * 3.8;
          energy = smoothstep(0.0, 0.06, phase) * (1.0 - smoothstep(0.82, 1.12, phase));
        } else {
          // Continuous loop mode
          wave = fract(phase) * 3.8;
        }

        float cells = mod(uv.x + uv.y, max(0.05, u_cellSize));
        float d = max(0.01, abs(wave - length(uv) + cells));
        color[j] += ((u_lineWidth * float(i * i)) / d) * energy;
      }
    }

    if (u_lightMode > 0.5) {
      // PURE-LIGHT MODE: zero black/dark pixels anywhere!
      // Renders luminous iridescent pastel-prism waves with transparent background over white surfaces.
      vec3 raw = max(color, 0.0) * u_tint * u_brightness;
      vec3 tone = raw / (1.0 + raw * 0.42);
      tone = pow(clamp(tone, 0.0, 1.0), vec3(1.0 / max(0.35, u_contrast)));

      float peak = max(tone.r, max(tone.g, tone.b));
      float alpha = smoothstep(0.06, 0.9, peak) * 0.86;

      // Lift chromatic channels into bright, airy sunlit prism light (min luminance floor ~0.46 -> pure pearl white crests)
      vec3 hue = tone / max(peak, 0.001);
      vec3 pastelPrism = vec3(0.46) + 0.54 * hue;
      vec3 lightColor = mix(pastelPrism, vec3(1.0, 0.995, 1.0), smoothstep(0.58, 1.0, peak) * 0.65);

      gl_FragColor = vec4(lightColor * alpha, alpha);
    } else {
      // DARK MODE: classic glowing chromatic ripple on pitch-black obsidian
      color = max(color, 0.0) * u_tint * u_brightness;
      color = color / (1.0 + color * 0.32);
      color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / max(0.25, u_contrast)));

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }
  }
`;

/**
 * Saved Chromatic Ripple Shader Animation.
 * Supports real-time uniform tuning (zoom, cell size, speed, brightness, line width,
 * RGB split, custom RGB tint, contrast) and strict single-burst oneShot playback.
 */
export function ShaderAnimation({
  className = 'w-full h-full',
  variant = 'explosive',
  tuning,
  oneShot = false,
  lightMode,
}: ShaderAnimationProps) {
  const { resolvedTheme } = useColorMode();
  const isLightMode = lightMode !== undefined ? lightMode : resolvedTheme === 'light';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const resolved: ShaderTuningParams = {
    ...(variant === 'default' ? SHADER_TUNING_PRESETS.original.params : DEFAULT_SHADER_TUNING),
    ...tuning,
  };

  // Keep latest tuning in a ref so the 60/120fps render loop reads updates live without resetting WebGL
  const tuningRef = useRef<ShaderTuningParams>(resolved);
  tuningRef.current = resolved;
  const oneShotRef = useRef<boolean>(oneShot);
  oneShotRef.current = oneShot;
  const lightModeRef = useRef<boolean>(isLightMode);
  lightModeRef.current = isLightMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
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
    const tintLoc = gl.getUniformLocation(program, 'u_tint');
    const oneShotLoc = gl.getUniformLocation(program, 'u_oneShot');
    const lightModeLoc = gl.getUniformLocation(program, 'u_lightMode');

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
    // Start cleanly at 0.0 for strict single burst so wave erupts from center once
    let accumTime = oneShotRef.current ? 0.0 : 0.04;

    const animate = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastMs) * 0.001));
      lastMs = now;

      if (!document.hidden) {
        const p = tuningRef.current;
        const isOneShot = oneShotRef.current;

        if (isOneShot) {
          // Scale single-burst phase cleanly across durationMs (and speed multiplier)
          const secDur = Math.max(0.35, p.durationMs / 1000);
          accumTime += (dt / secDur) * 1.15 * Math.max(0.3, p.speed);
        } else {
          accumTime += dt * p.speed;
        }

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(resLoc, canvas.width, canvas.height);
        gl.uniform1f(timeLoc, accumTime);
        gl.uniform1f(zoomLoc, p.zoom);
        gl.uniform1f(cellSizeLoc, p.cellSize);
        gl.uniform1f(lineWidthLoc, p.lineWidth);
        gl.uniform1f(chromaLoc, p.chromaSplit);
        gl.uniform1f(brightLoc, p.brightness);
        gl.uniform1f(contrastLoc, p.contrast);
        gl.uniform3f(tintLoc, p.colorR, p.colorG, p.colorB);
        gl.uniform1f(oneShotLoc, isOneShot ? 1.0 : 0.0);
        gl.uniform1f(lightModeLoc, lightModeRef.current ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // Stop requesting frames once the single burst has completely exited
        if (isOneShot && accumTime > 1.35) {
          return;
        }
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
      style={{ background: isLightMode ? 'transparent' : '#000' }}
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
