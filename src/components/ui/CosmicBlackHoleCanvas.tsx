import React, { useEffect, useRef } from 'react';

interface CosmicBlackHoleCanvasProps {
  className?: string;
}

const VERTEX_SHADER_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

/**
 * Real-time volumetric Reflect-style Violet/White Cosmic Black Hole shader:
 * - Pitch-black singularity void in the center
 * - Blazing white-hot Einstein photon ring with dynamic shimmer
 * - Domain-warped FBM polar accretion plasma swirling & streaming into the horizon
 * - Electric violet / magenta / lavender outer corona dissolving cleanly into #030014
 */
const FRAGMENT_SHADER_SRC = `
  precision highp float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_res;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
    // Slightly widen horizontal feel so the accretion halo stretches like Reflect's portal
    vec2 p = vec2(uv.x * 0.92, uv.y * 1.0);

    float r = length(p);
    float angle = atan(p.y, p.x);

    // Event horizon radius & blazing photon ring radius
    float coreR = 0.215;
    float ringR = 0.245;

    // Differential Keplerian swirl (faster near the event horizon)
    float swirlSpeed = 0.68 / (r + 0.18);
    float theta = angle + u_time * (0.45 + 0.22 * swirlSpeed) - log(r + 0.05) * 2.2;

    // Seamless polar coordinates for domain-warped plasma filaments
    vec2 polarA = vec2(cos(theta), sin(theta)) * (2.6 + r * 3.8) + vec2(u_time * 0.28, -u_time * 0.19);
    float warp = fbm(polarA);

    vec2 polarB = vec2(cos(theta + warp * 1.65), sin(theta + warp * 1.65)) * (3.2 + r * 4.5) - vec2(u_time * 0.34, u_time * 0.22);
    float plasma = fbm(polarB);

    // Radial inward-streaming energy waves
    float wave = 0.5 + 0.5 * sin(r * 26.0 - u_time * 3.1 + warp * 5.0);
    float filaments = smoothstep(0.28, 0.88, plasma * 0.78 + wave * 0.28);

    // 1. Pitch-black event horizon mask
    float outsideCore = smoothstep(coreR - 0.015, coreR + 0.028, r);

    // 2. Incandescent white-hot Einstein photon ring
    float ringDist = abs(r - ringR);
    float photonCore = exp(-ringDist * 46.0) * (1.15 + 0.25 * sin(angle * 3.0 - u_time * 2.2 + warp * 3.5));
    float photonHalo = exp(-ringDist * 13.5) * (0.85 + 0.45 * filaments);

    // 3. Swirling electric violet-magenta accretion disk
    float diskBand = exp(-pow((r - 0.31) / 0.14, 2.0)) * outsideCore;
    float outerCorona = exp(-max(0.0, r - 0.24) * 5.2) * outsideCore;

    // 4. Subtle equatorial relativistic beaming (brighter across the top/sides)
    float flare = exp(-abs(p.y + 0.04) * 14.0) * exp(-r * 2.8) * outsideCore * (0.65 + 0.35 * warp);

    // Reflect color palette: pure incandescent white -> pale orchid -> electric violet -> deep royal purple
    vec3 colDeepViolet = vec3(0.38, 0.12, 0.92);
    vec3 colElectric   = vec3(0.68, 0.42, 1.00);
    vec3 colOrchid     = vec3(0.92, 0.66, 1.00);
    vec3 colWhite      = vec3(1.00, 0.98, 1.00);

    vec3 color = vec3(0.0);
    color += colDeepViolet * outerCorona * (0.85 + 0.75 * plasma);
    color += colElectric   * diskBand * (0.95 + 1.15 * filaments);
    color += colOrchid     * photonHalo * 1.15;
    color += colWhite      * photonCore * 1.65;
    color += colOrchid     * flare * 0.85;

    // Keep the center singularity truly deep obsidian-black
    color *= smoothstep(coreR - 0.012, coreR + 0.018, r);

    // Smooth radial edge fade to transparent so it blends seamlessly over #030014
    float edgeFade = 1.0 - smoothstep(0.36, 0.50, r);
    float alpha = clamp((outerCorona * 1.25 + photonHalo * 1.1 + photonCore * 1.5 + diskBand * 0.95) * edgeFade, 0.0, 1.0);

    // Include opaque obsidian core inside the ring so stars/rings behind the void are occluded
    float coreVoidAlpha = (1.0 - smoothstep(coreR - 0.008, coreR + 0.014, r));
    vec3 finalRgb = mix(color, vec3(0.012, 0.0, 0.055), coreVoidAlpha);
    float finalAlpha = max(alpha, coreVoidAlpha);

    gl_FragColor = vec4(finalRgb, finalAlpha);
  }
`;

export function CosmicBlackHoleCanvas({ className = '' }: CosmicBlackHoleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });

    if (!gl) return;

    const compile = (type: number, source: string) => {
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

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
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

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resLoc = gl.getUniformLocation(program, 'u_res');

    gl.useProgram(program);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    const startMs = performance.now();

    const render = (now: number) => {
      if (!document.hidden) {
        const elapsedSec = (now - startMs) * 0.001;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(timeLoc, elapsedSec);
        gl.uniform2f(resLoc, canvas.width, canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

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
      data-testid="cosmic-black-hole-webgl"
      className={`pointer-events-none block ${className}`}
    />
  );
}
