import React, { useEffect, useRef } from 'react';

interface ShaderAnimationProps {
  className?: string;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Exact saved GLSL fragment shader (chromatic rippling rings)
const FRAGMENT_SHADER = `
  #define TWO_PI 6.2831853072
  #define PI 3.14159265359

  precision highp float;
  uniform vec2 resolution;
  uniform float time;

  void main(void) {
    vec2 uv = (gl_FragCoord.xy * 2.0 - resolution.xy) / min(resolution.x, resolution.y);
    float t = time * 0.05;
    float lineWidth = 0.002;

    vec3 color = vec3(0.0);
    for (int j = 0; j < 3; j++) {
      for (int i = 0; i < 5; i++) {
        color[j] += lineWidth * float(i * i) / abs(fract(t - 0.01 * float(j) + float(i) * 0.01) * 5.0 - length(uv) + mod(uv.x + uv.y, 0.2));
      }
    }

    gl_FragColor = vec4(color[0], color[1], color[2], 1.0);
  }
`;

/**
 * Saved Chromatic Ripple Shader Animation.
 * Runs the exact GLSL fragment shader natively via WebGL (zero Three.js bundle overhead)
 * and automatically adapts to any container size (fullscreen or inside a button).
 */
export function ShaderAnimation({ className = 'w-full h-full' }: ShaderAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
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
    let timeVal = 1.0;

    const animate = () => {
      if (!document.hidden) {
        timeVal += 0.05;
        gl.uniform2f(resLoc, canvas.width, canvas.height);
        gl.uniform1f(timeLoc, timeVal);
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
}

/**
 * Interactive glass-rimmed button powered by the live ShaderAnimation inside it.
 */
export function ShaderButton({
  children,
  className = '',
  type = 'button',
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
        <ShaderAnimation className="w-full h-full" />
      </span>

      {/* Subtle Translucent Violet-Dark Glass Scrim for Razor-Sharp Text Contrast */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#160836]/45 via-[#09031c]/40 to-[#240b52]/55 group-hover:opacity-75 transition-opacity"
      />

      {/* Glossy Top Edge Specular Rim */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[48%] bg-gradient-to-b from-white/20 to-transparent"
      />

      {/* Foreground Label */}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
        {children}
      </span>
    </button>
  );
}
