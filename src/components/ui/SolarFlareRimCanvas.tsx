import React, { useEffect, useRef } from 'react';
import { BLUE_NOISE_SIZE, blueNoiseBytes } from '../../vendor/nextjs-flare/blue-noise-128';
import type { EvolutionTier } from '../../engine/auraEssencePrototype';
import {
  acquireAuraWebglSlot,
  releaseWebgl2ContextImmediately,
} from '../../utils/webglContextPool';

// =============================================================================
// VGPU `nextjs-flare` — CLEAN RESET WEBGL2 CARD-BEZEL PORT
// Faithful 4-pass GLSL ES 3.00 port of Vercel Labs' official WGSL pipeline
// in `src/vendor/nextjs-flare/`, aligned 1:1 with the card's exact corner
// radius (14px hero / 11px compact) and mounted inside the SAME 3D transform
// layer so the outline never drifts or detaches during hover tilt.
// =============================================================================

const BLUR_CENTER_WEIGHT = 0.0799404796215474;
const BLUR_TAPS: ReadonlyArray<[number, number]> = [
  [1.48500449838059, 0.15215191554518462],
  [3.4650570548417856, 0.12482060361420404],
  [5.445220764892785, 0.08739756064091182],
  [7.42555748318834, 0.052228984400379486],
  [9.406126897065857, 0.026638884372877224],
  [11.386985823860664, 0.011595876612829572],
  [13.368187582263898, 0.004307876491458321],
  [15.0, 0.0008880585113811997],
];

const PULSE_TRANSITION_SECONDS = 2;
const PULSE_FLOOR = 0.2;

function pulseHash(index: number): number {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function lightPulse(timeSeconds: number): number {
  let remaining = Math.max(timeSeconds, 0);
  let index = 0;
  let on = true;
  for (let guard = 0; guard < 200; guard++) {
    const hold = index === 0 ? 6 : 3 + pulseHash(index) * 3;
    if (remaining < hold) return on ? 1 : PULSE_FLOOR;
    remaining -= hold;
    if (remaining < PULSE_TRANSITION_SECONDS) {
      const p = remaining / PULSE_TRANSITION_SECONDS;
      const eased = p * p * (3 - 2 * p);
      const raw = on ? 1 - eased : eased;
      return PULSE_FLOOR + (1 - PULSE_FLOOR) * raw;
    }
    remaining -= PULSE_TRANSITION_SECONDS;
    on = !on;
    index += 1;
  }
  return 1;
}

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Pass 1: Crisp rounded-rect bezel stroke aligned dead-on the card silhouette
const MASK_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uCanvasSize;
uniform vec2 uCardSize;
uniform float uRadius;
uniform float uStrokeWidth;
uniform float uEdgeBoost;

float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 px = (vUv - 0.5) * uCanvasSize;
  // Tiny 0.5px inward seat hugs the card border tightly with zero gap
  vec2 halfSize = max(vec2(1.0), uCardSize * 0.5 - vec2(0.5));
  float d = sdRoundRect(px, halfSize, max(2.0, uRadius));
  float sigma = max(0.7, uStrokeWidth * 0.5);
  float rim = exp(-(d * d) / (2.0 * sigma * sigma));
  float luma = mix(0.45, 1.0, smoothstep(-0.35, 0.55, (px.y / max(halfSize.y, 1.0)) * 0.6 + (px.x / max(halfSize.x, 1.0)) * 0.4));
  float mask = rim * luma;
  mask = clamp((mask + pow(mask, 3.0) * 0.6) * uEdgeBoost, 0.0, 1.0);
  outColor = vec4(vec3(mask), 1.0);
}`;

// Pass 2: Official VGPU `rim.wgsl`
const RIM_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSceneTex;
uniform vec2 uLight;
uniform vec2 uSceneTexel;
uniform vec2 uAspect;
uniform float uSpotReach;
uniform float uSpotStroke;

void main() {
  float sharp = 0.0;
  float radius = max(0.5, uSpotStroke);
  for (int j = -3; j <= 3; j++) {
    for (int i = -3; i <= 3; i++) {
      vec2 offset = vec2(float(i), float(j)) * (radius / 3.0);
      if (length(offset) <= radius + 0.001) {
        vec2 suv = clamp(vUv + offset * uSceneTexel, vec2(0.0), vec2(1.0));
        sharp = max(sharp, texture(uSceneTex, suv).r);
      }
    }
  }
  float present = smoothstep(0.0015, 0.02, sharp);
  float distanceToLight = length((uLight - vUv) * uAspect);
  float falloff = mix(9.0, 0.4, uSpotReach);
  float lit = (sharp * sharp) * present / (1.0 + distanceToLight * distanceToLight * falloff);
  outColor = vec4(vec3(lit), 1.0);
}`;

// Pass 3: Official VGPU `blur.wgsl` (17-tap separable Gaussian with scalable spread)
const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSourceTex;
uniform vec2 uDirection;
uniform vec2 uTexelSize;
uniform float uCenterWeight;
uniform float uSpread;
uniform vec2 uTaps[8];

vec3 sampleClamped(vec2 uv) {
  vec2 halfTexel = uTexelSize * 0.5;
  return texture(uSourceTex, clamp(uv, halfTexel, vec2(1.0) - halfTexel)).rgb;
}

void main() {
  vec3 color = sampleClamped(vUv) * uCenterWeight;
  for (int i = 0; i < 8; i++) {
    vec2 tap = uTaps[i];
    float offset = tap.x * max(0.25, uSpread);
    color += sampleClamped(vUv + uDirection * offset) * tap.y;
    color += sampleClamped(vUv - uDirection * offset) * tap.y;
  }
  outColor = vec4(color, 1.0);
}`;

// Pass 4: Official VGPU `composite.wgsl` (48-step blue-noise ray walk)
const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSceneTex;
uniform sampler2D uRimTex;
uniform sampler2D uRimBlurTex;
uniform sampler2D uBlueNoiseTex;
uniform vec2 uTexSize;
uniform vec2 uCanvasSize;
uniform vec2 uCardSize;
uniform float uCardRadius;
uniform vec2 uLight;
uniform vec2 uAspect;
uniform vec2 uCenter;
uniform vec3 uFlareColor;
uniform float uRimIntensity;
uniform float uExtension;
uniform float uBeamIntensity;
uniform float uFilmGrain;
uniform float uSmoothness;
uniform float uLogoOpacity;
uniform uint uFrameIndex;
uniform float uSpotFocus;
uniform float uScatter;
uniform float uRimFill;
uniform float uBleedPx;
uniform float uCenterClear;

float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec3 resolveDarkColor(vec3 radiance) {
  return max(vec3(0.0), vec3(1.0) - exp(-radiance * 1.3));
}

void main() {
  float scene = texture(uSceneTex, vUv).r;
  float rimSample = texture(uRimTex, vUv).r;
  float rimBlur = texture(uRimBlurTex, vUv).r;

  vec2 direction = vUv - uLight;
  float decay = mix(0.85, 0.975, uExtension);
  float density = mix(0.35, 1.15, uExtension);
  vec2 delta = direction * (density / 48.0);

  ivec2 pixel = ivec2(clamp(vUv * uTexSize, vec2(0.0), uTexSize - vec2(1.0)));
  uvec2 offset = uvec2(uFrameIndex * 73u, uFrameIndex * 23u);
  ivec2 noisePixel = ivec2((uvec2(pixel) + offset) & uvec2(127u));
  float blueNoise = texelFetch(uBlueNoiseTex, noisePixel, 0).r;
  float jitter = fract(blueNoise + float(uFrameIndex) * 0.61803398875);

  vec2 coordinate = vUv - delta * jitter * uSmoothness;
  float illumination = 1.0;
  float illuminationSum = 0.0;
  float rimRays = 0.0;
  for (int i = 0; i < 48; i++) {
    coordinate -= delta;
    vec2 sc = clamp(coordinate, vec2(0.0), vec2(1.0));
    float sharpRay = texture(uRimTex, sc).r;
    float blurredRay = texture(uRimBlurTex, sc).r;
    rimRays += mix(sharpRay, blurredRay, uSmoothness) * illumination;
    illuminationSum += illumination;
    illumination *= decay;
  }
  // Exact VGPU energy preservation constant
  rimRays = rimRays / max(illuminationSum, 0.001) * 4.102966;

  vec2 haloDelta = (vUv - uLight) * uAspect;
  float haloRadius = mix(0.05, 0.6, uSpotFocus);
  float halo = exp(-dot(haloDelta, haloDelta) / (haloRadius * haloRadius));
  float lineCoverage = max(scene, rimBlur * 0.65);
  float haloLine = halo * lineCoverage * uRimIntensity * 1.1;
  float spot = max(rimSample, rimBlur * 0.85 * uRimFill) * (1.0 + halo * 1.5);
  float scatterSignal = rimRays * uBeamIntensity * uScatter;

  vec3 radiance = uFlareColor * haloLine;
  radiance += vec3(scene) * uLogoOpacity * 0.22;
  radiance += mix(vec3(1.0), uFlareColor, 0.5) * spot * uRimIntensity;
  radiance += uFlareColor * spot * 0.4 * uRimIntensity;
  radiance += uFlareColor * scatterSignal;

  float radialMask = smoothstep(1.35, 0.25, length((vUv - uCenter) * uAspect));

  // Keep inner kanji clean without clipping the crisp outer bezel
  vec2 px = (vUv - 0.5) * uCanvasSize;
  float cardSdf = sdRoundRect(px, max(vec2(1.0), uCardSize * 0.5 - vec2(0.5)), max(2.0, uCardRadius));
  float insideCard = 1.0 - smoothstep(-22.0, 2.0, cardSdf);
  float minHalf = max(1.0, min(uCardSize.x, uCardSize.y) * 0.5);
  float distInside = max(0.0, -cardSdf) / minHalf;
  float kanjiShield = 1.0 - insideCard * uCenterClear * smoothstep(0.08, 0.68, distInside);
  float rimProtect = smoothstep(0.04, 0.32, max(scene, rimSample));
  float finalMask = radialMask * max(kanjiShield, rimProtect);

  vec3 color = resolveDarkColor(radiance * finalMask);
  float beamSignal = scatterSignal * finalMask;

  // Smooth rounded-contour fade to zero before the bleed canvas boundary
  float outerNorm = clamp(max(0.0, cardSdf) / max(uBleedPx * 0.94, 1.0), 0.0, 1.0);
  float edgeMask = 1.0 - outerNorm * outerNorm * outerNorm * (outerNorm * (outerNorm * 6.0 - 15.0) + 10.0);
  vec3 composed = color * edgeMask;

  // Decorrelated blue-noise film grain strictly in dim/mid scattering
  uvec2 grainOffset = uvec2(uFrameIndex * 37u + 53u, uFrameIndex * 109u + 17u);
  ivec2 grainPixel = ivec2((uvec2(pixel) * uvec2(3u, 5u) + grainOffset) & uvec2(127u));
  float grainSample = texelFetch(uBlueNoiseTex, grainPixel, 0).r;
  float grain = (fract(grainSample + float(uFrameIndex) * 0.61803398875 + 0.38196601125) - 0.5) * 2.0;
  float beamGate = smoothstep(0.003, 0.05, beamSignal) * (1.0 - smoothstep(0.4, 1.0, beamSignal));
  float logoCoverage = max(scene, max(rimSample, rimBlur));
  float grainMask = beamGate * (1.0 - smoothstep(0.02, 0.3, logoCoverage)) * edgeMask;
  vec3 grained = clamp(composed + vec3(grain * uFilmGrain * grainMask), vec3(0.0), vec3(1.0));
  // Premultiplied luminance alpha:
  //   - Zero flare -> vec4(0, 0, 0, 0) = 100% transparent across ANY stacking context (no black box!)
  //   - Soft haze / bright peaks -> srcRGB + dstRGB * (1 - max(r,g,b)) = exact screen-like glow!
  float alpha = max(grained.r, max(grained.g, grained.b));
  outColor = vec4(grained, alpha);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('Failed to create shader');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader compile error: ${log}`);
  }
  return s;
}

function createProgram(gl: WebGL2RenderingContext, fragSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const p = gl.createProgram();
  if (!p) throw new Error('Failed to create program');
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`Program link error: ${log}`);
  }
  return p;
}

function createTarget(gl: WebGL2RenderingContext, w: number, h: number) {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, w, h };
}

// Safe module-level WebGL2 context pool so galleries with many Solaris cards
// never exhaust Chromium's ~16-context limit.
export interface SolarFlareRimCanvasProps {
  width: number;
  height: number;
  borderRadius: number;
  tier: EvolutionTier;
  intensity: number; // 0..3.0
  spread?: number; // 0..2.0 (1.0 = default VGPU spread)
  speed?: number; // 0..3.0 (1.0 = default natural orbit speed; 0 = paused)
  flareColor: readonly [number, number, number];
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  compact?: boolean;
  centerClear?: number;
  bleed?: number;
  fallbackHex?: string; // Optional CSS fallback glow when context pool is full
  bypassPoolLimit?: boolean; // True in the dedicated Solaris Flare Studio editor
  zIndex?: number;
}

export const SolarFlareRimCanvas: React.FC<SolarFlareRimCanvasProps> = ({
  width,
  height,
  borderRadius,
  tier,
  intensity,
  spread = 1.0,
  speed = 1.0,
  flareColor,
  pointerRef,
  compact = false,
  centerClear = 0.65,
  bleed,
  fallbackHex,
  bypassPoolLimit = false,
  zIndex,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef({ tier, intensity, spread, speed, flareColor, centerClear, borderRadius });
  propsRef.current = { tier, intensity, spread, speed, flareColor, centerClear, borderRadius };
  const [fallbackActive, setFallbackActive] = React.useState(false);

  const padPx = bleed ?? (compact ? 22 : 128);
  const totalW = width + padPx * 2;
  const totalH = height + padPx * 2;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId = 0;
    let cv: HTMLCanvasElement | null = null;
    let gl: WebGL2RenderingContext | null = null;
    let releaseSlot: (() => void) | null = null;
    let deleteResources: (() => void) | null = null;

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      teardown(true);
    };

    const teardown = (triggerFallback: boolean) => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      if (cv) {
        cv.removeEventListener('webglcontextlost', onContextLost);
      }
      try {
        if (gl && !gl.isContextLost()) {
          deleteResources?.();
        }
      } catch {
        // ignore GL cleanup errors on lost context
      }
      releaseWebgl2ContextImmediately(gl);
      gl = null;
      if (cv) {
        cv.remove();
        cv = null;
      }
      releaseSlot?.();
      releaseSlot = null;
      if (triggerFallback) {
        setFallbackActive(true);
      }
    };

    const priority = !compact && bypassPoolLimit ? 'hero' : compact ? 'compact' : 'normal';
    releaseSlot = acquireAuraWebglSlot('solaris', priority, () => teardown(true));
    if (!releaseSlot) {
      setFallbackActive(true);
      return;
    }

    cv = document.createElement('canvas');
    cv.style.width = '100%';
    cv.style.height = '100%';
    cv.style.display = 'block';
    cv.style.pointerEvents = 'none';
    cv.addEventListener('webglcontextlost', onContextLost, false);
    host.replaceChildren(cv);

    gl = cv.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      teardown(true);
      return;
    }
    setFallbackActive(false);

    const dpr = Math.min(compact ? 1.5 : 2.0, window.devicePixelRatio || 1);
    const bw = Math.max(2, Math.floor(totalW * dpr));
    const bh = Math.max(2, Math.floor(totalH * dpr));
    cv.width = bw;
    cv.height = bh;

    let maskProg: WebGLProgram;
    let rimProg: WebGLProgram;
    let blurProg: WebGLProgram;
    let compProg: WebGLProgram;
    try {
      maskProg = createProgram(gl, MASK_FRAG);
      rimProg = createProgram(gl, RIM_FRAG);
      blurProg = createProgram(gl, BLUR_FRAG);
      compProg = createProgram(gl, COMPOSITE_FRAG);
    } catch (err) {
      console.warn('[SolarFlareRimCanvas] shader init failed:', err);
      teardown(true);
      return;
    }

    const quadBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const noiseTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, noiseTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      BLUE_NOISE_SIZE,
      BLUE_NOISE_SIZE,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      blueNoiseBytes()
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

    const sceneTgt = createTarget(gl, bw, bh);
    const rimTgt = createTarget(gl, bw, bh);
    const rimATgt = createTarget(gl, bw, bh);
    const rimBTgt = createTarget(gl, bw, bh);

    const maskU = {
      canvasSize: gl.getUniformLocation(maskProg, 'uCanvasSize'),
      cardSize: gl.getUniformLocation(maskProg, 'uCardSize'),
      radius: gl.getUniformLocation(maskProg, 'uRadius'),
      strokeWidth: gl.getUniformLocation(maskProg, 'uStrokeWidth'),
      edgeBoost: gl.getUniformLocation(maskProg, 'uEdgeBoost'),
    };
    const rimU = {
      sceneTex: gl.getUniformLocation(rimProg, 'uSceneTex'),
      light: gl.getUniformLocation(rimProg, 'uLight'),
      sceneTexel: gl.getUniformLocation(rimProg, 'uSceneTexel'),
      aspect: gl.getUniformLocation(rimProg, 'uAspect'),
      spotReach: gl.getUniformLocation(rimProg, 'uSpotReach'),
      spotStroke: gl.getUniformLocation(rimProg, 'uSpotStroke'),
    };
    const blurU = {
      sourceTex: gl.getUniformLocation(blurProg, 'uSourceTex'),
      direction: gl.getUniformLocation(blurProg, 'uDirection'),
      texelSize: gl.getUniformLocation(blurProg, 'uTexelSize'),
      centerWeight: gl.getUniformLocation(blurProg, 'uCenterWeight'),
      spread: gl.getUniformLocation(blurProg, 'uSpread'),
      taps: gl.getUniformLocation(blurProg, 'uTaps'),
    };
    const compU = {
      sceneTex: gl.getUniformLocation(compProg, 'uSceneTex'),
      rimTex: gl.getUniformLocation(compProg, 'uRimTex'),
      rimBlurTex: gl.getUniformLocation(compProg, 'uRimBlurTex'),
      blueNoiseTex: gl.getUniformLocation(compProg, 'uBlueNoiseTex'),
      texSize: gl.getUniformLocation(compProg, 'uTexSize'),
      canvasSize: gl.getUniformLocation(compProg, 'uCanvasSize'),
      cardSize: gl.getUniformLocation(compProg, 'uCardSize'),
      cardRadius: gl.getUniformLocation(compProg, 'uCardRadius'),
      light: gl.getUniformLocation(compProg, 'uLight'),
      aspect: gl.getUniformLocation(compProg, 'uAspect'),
      center: gl.getUniformLocation(compProg, 'uCenter'),
      flareColor: gl.getUniformLocation(compProg, 'uFlareColor'),
      rimIntensity: gl.getUniformLocation(compProg, 'uRimIntensity'),
      extension: gl.getUniformLocation(compProg, 'uExtension'),
      beamIntensity: gl.getUniformLocation(compProg, 'uBeamIntensity'),
      filmGrain: gl.getUniformLocation(compProg, 'uFilmGrain'),
      smoothness: gl.getUniformLocation(compProg, 'uSmoothness'),
      logoOpacity: gl.getUniformLocation(compProg, 'uLogoOpacity'),
      frameIndex: gl.getUniformLocation(compProg, 'uFrameIndex'),
      spotFocus: gl.getUniformLocation(compProg, 'uSpotFocus'),
      scatter: gl.getUniformLocation(compProg, 'uScatter'),
      rimFill: gl.getUniformLocation(compProg, 'uRimFill'),
      bleedPx: gl.getUniformLocation(compProg, 'uBleedPx'),
      centerClear: gl.getUniformLocation(compProg, 'uCenterClear'),
    };

    const flatTaps = new Float32Array(BLUR_TAPS.flatMap(([o, w]) => [o, w]));
    const refDim = Math.min(bw, bh);
    const aspect: [number, number] = [bw / refDim, bh / refDim];
    const cardW = width * dpr;
    const cardH = height * dpr;
    const cardHalfUvX = (width * 0.5) / totalW;
    const cardHalfUvY = (height * 0.5) / totalH;

    let lastRender = -Infinity;
    let lastTime = 0;
    let orbitPhase = 0;
    let frameIndex = 0;
    let lightX = 0.5;
    let lightY = 0.5;
    let pulseHold = 0;
    let lastMaskTier = -1;
    let lastMaskRadius = -1;

    const FRAME_INTERVAL_MS = compact ? 50 : 33;

    const drawMask = (curTier: EvolutionTier, curRadius: number) => {
      if (!gl) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTgt.fbo);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(maskProg);
      const strokePx = (compact ? 1.1 : 1.55) * dpr;
      gl.uniform2f(maskU.canvasSize, bw, bh);
      gl.uniform2f(maskU.cardSize, cardW, cardH);
      gl.uniform1f(maskU.radius, Math.max(4, (curRadius - 0.5) * dpr));
      gl.uniform1f(maskU.strokeWidth, strokePx);
      gl.uniform1f(maskU.edgeBoost, 0.8 + curTier * 0.06);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      lastMaskTier = curTier;
      lastMaskRadius = curRadius;
    };

    deleteResources = () => {
      if (!gl) return;
      [sceneTgt, rimTgt, rimATgt, rimBTgt].forEach((tg) => {
        gl!.deleteFramebuffer(tg.fbo);
        gl!.deleteTexture(tg.tex);
      });
      gl.deleteTexture(noiseTex);
      gl.deleteBuffer(quadBuf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(maskProg);
      gl.deleteProgram(rimProg);
      gl.deleteProgram(blurProg);
      gl.deleteProgram(compProg);
    };

    const tick = (now: number) => {
      if (disposed || !gl || gl.isContextLost()) return;
      rafId = requestAnimationFrame(tick);
      if (now - lastRender < FRAME_INTERVAL_MS) return;
      lastRender = now;

      const {
        tier: t,
        intensity: amt,
        spread: spr,
        speed: spd,
        flareColor: fc,
        centerClear: cc,
        borderRadius: curRadius,
      } = propsRef.current;
      if (t <= 0 || amt <= 0.01) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, bw, bh);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }

      const time = now / 1000;
      const dt = Math.min(Math.max(time - lastTime, 0), 0.05);
      lastTime = time;

      // Integrate phase smoothly so dragging the Speed slider never teleports the flare!
      orbitPhase += dt * 0.32 * Math.max(0, spd);

      const ptr = pointerRef.current;
      const orbitR = 0.68 + 0.14 * Math.sin(orbitPhase * 0.83);
      const autoX = 0.5 + Math.cos(orbitPhase) * cardHalfUvX * orbitR * 1.1;
      const autoY = 0.5 + Math.sin(orbitPhase) * cardHalfUvY * orbitR * 0.85;
      const tgtX = ptr.active ? 0.5 + ptr.x * cardHalfUvX : autoX;
      const tgtY = ptr.active ? 0.5 - ptr.y * cardHalfUvY : autoY;

      const alpha = 1 - Math.exp(-dt / 0.3);
      lightX += (tgtX - lightX) * alpha;
      lightY += (tgtY - lightY) * alpha;
      pulseHold += ((ptr.active ? 1 : 0) - pulseHold) * (1 - Math.exp(-dt / 0.35));

      const pulse = Math.max(0.45, lightPulse(time));
      const attenuation = (pulse + (1 - pulse) * pulseHold) * amt;

      gl.bindVertexArray(vao);

      if (lastMaskTier !== t || Math.abs(lastMaskRadius - curRadius) > 0.05) {
        drawMask(t, curRadius);
      }

      const spreadClamped = Math.max(0.1, spr);
      const spotReachVal = Math.min(1.0, 0.5 * (0.65 + spreadClamped * 0.35));

      // Pass 2: rim.wgsl
      gl.bindFramebuffer(gl.FRAMEBUFFER, rimTgt.fbo);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(rimProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTgt.tex);
      gl.uniform1i(rimU.sceneTex, 0);
      gl.uniform2f(rimU.light, lightX, lightY);
      gl.uniform2f(rimU.sceneTexel, 1 / bw, 1 / bh);
      gl.uniform2f(rimU.aspect, aspect[0], aspect[1]);
      gl.uniform1f(rimU.spotReach, spotReachVal);
      gl.uniform1f(rimU.spotStroke, compact ? 0.8 : 0.9);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 3A: blur H
      gl.bindFramebuffer(gl.FRAMEBUFFER, rimATgt.fbo);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(blurProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rimTgt.tex);
      gl.uniform1i(blurU.sourceTex, 0);
      gl.uniform2f(blurU.direction, 1 / bw, 0);
      gl.uniform2f(blurU.texelSize, 1 / bw, 1 / bh);
      gl.uniform1f(blurU.centerWeight, BLUR_CENTER_WEIGHT);
      gl.uniform1f(blurU.spread, spreadClamped);
      gl.uniform2fv(blurU.taps, flatTaps);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 3B: blur V
      gl.bindFramebuffer(gl.FRAMEBUFFER, rimBTgt.fbo);
      gl.viewport(0, 0, bw, bh);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rimATgt.tex);
      gl.uniform1i(blurU.sourceTex, 0);
      gl.uniform2f(blurU.direction, 0, 1 / bh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 4: composite.wgsl
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTgt.tex);
      gl.uniform1i(compU.sceneTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, rimTgt.tex);
      gl.uniform1i(compU.rimTex, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, rimBTgt.tex);
      gl.uniform1i(compU.rimBlurTex, 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, noiseTex);
      gl.uniform1i(compU.blueNoiseTex, 3);

      const tierScale = [0, 0.55, 0.72, 0.88, 1.0, 1.15][t] ?? 1.0;
      gl.uniform2f(compU.texSize, bw, bh);
      gl.uniform2f(compU.canvasSize, bw, bh);
      gl.uniform2f(compU.cardSize, cardW, cardH);
      gl.uniform1f(compU.cardRadius, Math.max(4, (curRadius - 0.5) * dpr));
      gl.uniform2f(compU.light, lightX, lightY);
      gl.uniform2f(compU.aspect, aspect[0], aspect[1]);
      gl.uniform2f(compU.center, 0.5, 0.5);
      gl.uniform3f(compU.flareColor, fc[0], fc[1], fc[2]);
      gl.uniform1f(compU.rimIntensity, attenuation * tierScale);
      const baseExt = [0, 0.4, 0.48, 0.56, 0.6, 0.68][t] ?? 0.6;
      const effectiveBleedPx = padPx * dpr * Math.min(1.0, Math.max(0.24, spr * 0.42 + 0.16));
      gl.uniform1f(compU.extension, Math.min(1.0, baseExt * (0.45 + spr * 0.55)));
      gl.uniform1f(compU.beamIntensity, attenuation * ([0, 0.45, 0.6, 0.72, 0.8, 0.95][t] ?? 0.8));
      gl.uniform1f(compU.filmGrain, compact ? 0.02 : 0.03);
      gl.uniform1f(compU.smoothness, 1.0);
      gl.uniform1f(compU.logoOpacity, 0.3 + t * 0.05);
      gl.uniform1ui(compU.frameIndex, frameIndex >>> 0);
      gl.uniform1f(compU.spotFocus, Math.min(1.0, 0.08 * (0.5 + spr * 0.5)));
      gl.uniform1f(compU.scatter, 1.0);
      gl.uniform1f(compU.rimFill, 1.0);
      gl.uniform1f(compU.bleedPx, effectiveBleedPx);
      gl.uniform1f(compU.centerClear, cc);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      frameIndex += 1;
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      teardown(false);
    };
  }, [width, height, totalW, totalH, padPx, compact, pointerRef, bypassPoolLimit]);

  if (fallbackActive) {
    const hex = fallbackHex ?? `rgb(${Math.round(flareColor[0] * 255)}, ${Math.round(flareColor[1] * 255)}, ${Math.round(flareColor[2] * 255)})`;
    const glowPx = Math.round((8 + spread * 14) * Math.min(1.8, intensity * 0.65));
    return (
      <div
        aria-hidden="true"
        data-aura-layer="solaris"
        data-layer-z={zIndex ?? 6}
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius,
          border: `1.5px solid ${hex}`,
          boxShadow: `0 0 ${glowPx}px ${hex}88, inset 0 0 ${Math.round(glowPx * 0.45)}px ${hex}44`,
          pointerEvents: 'none',
          zIndex: zIndex ?? 6,
          opacity: Math.min(1, 0.35 + intensity * 0.3),
        }}
      />
    );
  }

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-aura-layer="solaris"
      data-layer-z={zIndex ?? 6}
      style={{
        position: 'absolute',
        left: -padPx,
        top: -padPx,
        width: totalW,
        height: totalH,
        pointerEvents: 'none',
        mixBlendMode: 'screen',
        zIndex: zIndex ?? 6,
      }}
    />
  );
};
