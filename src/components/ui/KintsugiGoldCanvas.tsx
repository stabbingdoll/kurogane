import React, { useEffect, useRef } from 'react';
import type { EvolutionTier } from '../../engine/auraEssencePrototype';
import type {
  KintsugiFracturePath,
  KintsugiPatternStyle,
  MercuryReflectiveTheme,
} from '../../engine/globalAuraConfigStore';
import { getKintsugiFractureSdf } from '../../utils/kintsugiSdf';
import {
  acquireAuraWebglSlot,
  releaseWebgl2ContextImmediately,
} from '../../utils/webglContextPool';
import {
  CANVAS_PAD,
  RC_BLUR_FRAG,
  RC_CAPTURE_FRAG,
  REFLECTIVE_FONT_FRAG,
  VERT_SRC,
} from './MercuryReflectivePlateCanvas';

// =============================================================================
// ECLIPSE ALTERNATIVE: GOLD KINTSUGI (EXACT MERCURY REFLECTIVE METAL TWIN)
// Runs the VERBATIM shader pipeline imported directly from
// src/components/ui/MercuryReflectivePlateCanvas.tsx (fontEngine='reflective_card'):
//   RC_CAPTURE_FRAG -> 2-pass anisotropic RC_BLUR_FRAG -> REFLECTIVE_FONT_FRAG
// Zero custom shader edits or light-theme wash. Identical material equations,
// bevel normals, reflection rays, studio lighting, drop shadow, and pointer/tilt
// dynamics — differing only in gold tint and Kintsugi fracture Euclidean SDF!
// =============================================================================

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('shader create failed');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`shader compile error: ${log}`);
  }
  return s;
}

function linkProgram(gl: WebGL2RenderingContext, fragSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const p = gl.createProgram()!;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.bindAttribLocation(p, 0, 'aPosition');
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`program link error: ${log}`);
  }
  return p;
}

function hexToLinearRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [1, 1, 1];
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
}

function hslToLinearRgb(hDeg: number, s: number, l: number): [number, number, number] {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 1 / 6) [r, g, b] = [c, x, 0];
  else if (h < 2 / 6) [r, g, b] = [x, c, 0];
  else if (h < 3 / 6) [r, g, b] = [0, c, x];
  else if (h < 4 / 6) [r, g, b] = [0, x, c];
  else if (h < 5 / 6) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.pow(Math.max(0, r + m), 2.2),
    Math.pow(Math.max(0, g + m), 2.2),
    Math.pow(Math.max(0, b + m), 2.2),
  ];
}

export interface KintsugiGoldCanvasProps {
  width: number;
  height: number;
  borderRadius: number;
  tier: EvolutionTier;
  patternStyle?: KintsugiPatternStyle;
  paths: ReadonlyArray<KintsugiFracturePath>;
  seamWidth: number;
  branching: number;
  jaggedness: number;
  junctionPools: number;
  reflectiveTheme: MercuryReflectiveTheme;
  tintHex: string;
  tintStrength: number;
  intensity: number;
  metalness: number;
  roughness: number;
  blurStrength: number;
  grayscale: number;
  shine: number;
  warp: number;
  warpScale: number;
  bevel: number;
  glare: number;
  antialiasing: number;
  auraBlend: number;
  shadowDepth: number;
  speed: number;
  celestialTier?: number;
  rainbowSpeed?: number;
  solarisFuseColor?: readonly [number, number, number] | null;
  accentColor?: readonly [number, number, number];
  secondaryColor?: readonly [number, number, number];
  baseColorCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  baseColorVersionRef?: React.MutableRefObject<number>;
  hasBaseColor?: boolean;
  tiltStrengthDeg?: number;
  pointerRef?: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  compact?: boolean;
  bypassPoolLimit?: boolean;
  zIndex?: number;
  canvasElRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  onAvailabilityChange?: (live: boolean) => void;
}

export const KintsugiGoldCanvas: React.FC<KintsugiGoldCanvasProps> = ({
  width,
  height,
  borderRadius,
  tier,
  patternStyle = 'obsidian_rivers',
  paths,
  seamWidth,
  branching,
  jaggedness,
  junctionPools,
  reflectiveTheme,
  tintHex,
  tintStrength,
  intensity,
  metalness,
  roughness,
  blurStrength,
  grayscale,
  shine,
  warp,
  warpScale,
  bevel,
  glare,
  antialiasing,
  auraBlend,
  shadowDepth,
  speed,
  celestialTier = 0,
  rainbowSpeed = 1.0,
  solarisFuseColor = null,
  accentColor = [1, 1, 1],
  secondaryColor = [0.65, 0.72, 0.85],
  baseColorCanvasRef,
  baseColorVersionRef,
  hasBaseColor = false,
  tiltStrengthDeg = 10,
  pointerRef,
  compact = false,
  bypassPoolLimit = false,
  zIndex,
  canvasElRef,
  onAvailabilityChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const availCbRef = useRef(onAvailabilityChange);
  availCbRef.current = onAvailabilityChange;

  const fallbackPointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const propsRef = useRef({
    width,
    height,
    borderRadius,
    tier,
    patternStyle,
    paths,
    seamWidth,
    branching,
    jaggedness,
    junctionPools,
    reflectiveTheme,
    tintHex,
    tintStrength,
    intensity,
    metalness,
    roughness,
    blurStrength,
    grayscale,
    shine,
    warp,
    warpScale,
    bevel,
    glare,
    antialiasing,
    auraBlend,
    shadowDepth,
    speed,
    celestialTier,
    rainbowSpeed,
    solarisFuseColor,
    accentColor,
    secondaryColor,
    baseColorCanvasRef,
    baseColorVersionRef,
    hasBaseColor,
    tiltStrengthDeg,
    pointerRef,
  });
  propsRef.current = {
    width,
    height,
    borderRadius,
    tier,
    patternStyle,
    paths,
    seamWidth,
    branching,
    jaggedness,
    junctionPools,
    reflectiveTheme,
    tintHex,
    tintStrength,
    intensity,
    metalness,
    roughness,
    blurStrength,
    grayscale,
    shine,
    warp,
    warpScale,
    bevel,
    glare,
    antialiasing,
    auraBlend,
    shadowDepth,
    speed,
    celestialTier,
    rainbowSpeed,
    solarisFuseColor,
    accentColor,
    secondaryColor,
    baseColorCanvasRef,
    baseColorVersionRef,
    hasBaseColor,
    tiltStrengthDeg,
    pointerRef,
  };

  const canvasW = width + CANVAS_PAD * 2;
  const canvasH = height + CANVAS_PAD * 2;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;
    let releaseSlot: (() => void) | null = null;
    let gl: WebGL2RenderingContext | null = null;
    let deleteResources: (() => void) | null = null;

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      teardown(true);
    };

    const teardown = (triggerFallback: boolean) => {
      if (disposed) return;
      disposed = true;
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      canvas.removeEventListener('webglcontextlost', onContextLost);
      try {
        if (gl && !gl.isContextLost()) {
          deleteResources?.();
        }
      } catch {
        // ignore GL cleanup errors on lost context
      }
      releaseWebgl2ContextImmediately(gl);
      gl = null;
      if (canvasElRef) canvasElRef.current = null;
      releaseSlot?.();
      releaseSlot = null;
      if (triggerFallback) {
        availCbRef.current?.(false);
      }
    };

    const priority = !compact && bypassPoolLimit ? 'hero' : compact ? 'compact' : 'normal';
    releaseSlot = acquireAuraWebglSlot('kintsugi', priority, () => teardown(true));
    if (!releaseSlot) {
      availCbRef.current?.(false);
      return;
    }

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    if (canvasElRef) canvasElRef.current = canvas;

    gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      teardown(true);
      return;
    }

    availCbRef.current?.(true);

    // Exact MercuryReflectivePlateCanvas supersampled backing resolution (3x-4x hero, 2x-3x compact)
    const baseDpr = window.devicePixelRatio || 1;
    const dpr = Math.min(compact ? 3.0 : 4.0, Math.max(compact ? 2.0 : 3.0, baseDpr * 2.0));
    const bw = Math.max(4, Math.round(canvasW * dpr));
    const bh = Math.max(4, Math.round(canvasH * dpr));
    canvas.width = bw;
    canvas.height = bh;

    let rcCaptureProg: WebGLProgram;
    let rcBlurProg: WebGLProgram;
    let rcFontProg: WebGLProgram;
    try {
      rcCaptureProg = linkProgram(gl, RC_CAPTURE_FRAG);
      rcBlurProg = linkProgram(gl, RC_BLUR_FRAG);
      rcFontProg = linkProgram(gl, REFLECTIVE_FONT_FRAG);
    } catch (err) {
      console.warn('[KintsugiGoldCanvas] shader init failed:', err);
      teardown(true);
      return;
    }

    // Identical FBO setup to MercuryReflectivePlateCanvas (gl.MIRRORED_REPEAT!)
    interface RcTarget {
      tex: WebGLTexture;
      fb: WebGLFramebuffer;
      width: number;
      height: number;
    }
    const createRcTarget = (): RcTarget => {
      const tex = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.MIRRORED_REPEAT);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.MIRRORED_REPEAT);
      gl!.texImage2D(
        gl!.TEXTURE_2D,
        0,
        gl!.RGBA,
        1,
        1,
        0,
        gl!.RGBA,
        gl!.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 255])
      );
      const fb = gl!.createFramebuffer()!;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, fb);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, tex, 0);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
      return { tex, fb, width: 1, height: 1 };
    };
    const allocateRcTarget = (t: RcTarget, w: number, h: number) => {
      if (t.width === w && t.height === h) return;
      t.width = w;
      t.height = h;
      gl!.bindTexture(gl!.TEXTURE_2D, t.tex);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    };
    const rcCaptureTgt = createRcTarget();
    const rcBlurXTgt = createRcTarget();
    const rcBlurYTgt = createRcTarget();

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    // Texture unit 0: Live spatial B-spline color distribution of stacked Auras
    const baseTex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, baseTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([16, 18, 24, 255])
    );

    // Texture unit 1: Subpixel Euclidean SDF for Kintsugi fracture geometry
    const glyphSdfTex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glyphSdfTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      1,
      1,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      new Uint8Array([255])
    );

    const uRcCap = {
      baseTex: gl.getUniformLocation(rcCaptureProg, 'uBaseTex'),
      hasBaseTex: gl.getUniformLocation(rcCaptureProg, 'uHasBaseTex'),
      hasSolarisFuse: gl.getUniformLocation(rcCaptureProg, 'uHasSolarisFuse'),
      celestialAmt: gl.getUniformLocation(rcCaptureProg, 'uCelestialAmt'),
      solarisSrgb: gl.getUniformLocation(rcCaptureProg, 'uSolarisSrgb'),
      rb1Srgb: gl.getUniformLocation(rcCaptureProg, 'uRb1Srgb'),
      rb2Srgb: gl.getUniformLocation(rcCaptureProg, 'uRb2Srgb'),
      rb3Srgb: gl.getUniformLocation(rcCaptureProg, 'uRb3Srgb'),
      accentSrgb: gl.getUniformLocation(rcCaptureProg, 'uAccentSrgb'),
      secondarySrgb: gl.getUniformLocation(rcCaptureProg, 'uSecondarySrgb'),
    };

    const uRcBlur = {
      texture: gl.getUniformLocation(rcBlurProg, 'uTexture'),
      step: gl.getUniformLocation(rcBlurProg, 'uStep'),
      sigma: gl.getUniformLocation(rcBlurProg, 'uSigma'),
    };

    const uRcFont = {
      env: gl.getUniformLocation(rcFontProg, 'uEnv'),
      envSize: gl.getUniformLocation(rcFontProg, 'uEnvSize'),
      glyphSdfTex: gl.getUniformLocation(rcFontProg, 'uGlyphSdfTex'),
      sdfSize: gl.getUniformLocation(rcFontProg, 'uSdfSize'),
      sdfIsU8: gl.getUniformLocation(rcFontProg, 'uSdfIsU8'),
      sdfMaxRange: gl.getUniformLocation(rcFontProg, 'uSdfMaxRange'),
      size: gl.getUniformLocation(rcFontProg, 'uSize'),
      canvasSize: gl.getUniformLocation(rcFontProg, 'uCanvasSize'),
      radius: gl.getUniformLocation(rcFontProg, 'uRadius'),
      scale: gl.getUniformLocation(rcFontProg, 'uScale'),
      rotate: gl.getUniformLocation(rcFontProg, 'uRotate'),
      capture: gl.getUniformLocation(rcFontProg, 'uCapture'),
      blur: gl.getUniformLocation(rcFontProg, 'uBlur'),
      rough: gl.getUniformLocation(rcFontProg, 'uRough'),
      metal: gl.getUniformLocation(rcFontProg, 'uMetal'),
      tint: gl.getUniformLocation(rcFontProg, 'uTint'),
      gray: gl.getUniformLocation(rcFontProg, 'uGray'),
      warp: gl.getUniformLocation(rcFontProg, 'uWarp'),
      warpScale: gl.getUniformLocation(rcFontProg, 'uWarpScale'),
      shine: gl.getUniformLocation(rcFontProg, 'uShine'),
      bevel: gl.getUniformLocation(rcFontProg, 'uBevel'),
      glare: gl.getUniformLocation(rcFontProg, 'uGlare'),
      antialias: gl.getUniformLocation(rcFontProg, 'uAntialias'),
      pointer: gl.getUniformLocation(rcFontProg, 'uPointer'),
      pointerNorm: gl.getUniformLocation(rcFontProg, 'uPointerNorm'),
      theme: gl.getUniformLocation(rcFontProg, 'uTheme'),
      intensity: gl.getUniformLocation(rcFontProg, 'uIntensity'),
      drift: gl.getUniformLocation(rcFontProg, 'uDrift'),
      driftActive: gl.getUniformLocation(rcFontProg, 'uDriftActive'),
      shadowDepth: gl.getUniformLocation(rcFontProg, 'uShadowDepth'),
      kanjiAlpha: gl.getUniformLocation(rcFontProg, 'uKanjiAlpha'),
    };

    const rot = new Float32Array(9);
    let lastTs = performance.now();
    let lastDraw = -Infinity;
    let curX = 0;
    let curY = 0;
    let lightP = 0.62;
    let fontDrift = 0;
    let celestialPhase = 0;
    let uploadedBaseVer = -1;
    let hasUploadedBase = false;
    let uploadedSdfKey = '';
    let rcEnvCacheKey = '';
    let sdfW = 1;
    let sdfH = 1;
    let sdfIsU8 = 1.0;
    let sdfMaxRange = 28.0;
    const FRAME_INTERVAL = compact ? 45 : 16;

    const uploadFractureSdf = (p: typeof propsRef.current, key: string) => {
      if (!gl || gl.isContextLost()) return;
      const sdf = getKintsugiFractureSdf({
        patternStyle: p.patternStyle,
        paths: p.paths,
        cardWidth: p.width,
        cardHeight: p.height,
        seamWidth: p.seamWidth,
        branching: p.branching,
        jaggedness: p.jaggedness,
        junctionPools: p.junctionPools,
      });
      sdfW = sdf.width;
      sdfH = sdf.height;
      sdfMaxRange = sdf.maxRangePx;

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, glyphSdfTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

      // Clear any previous GL error before testing core WebGL2 R16F float upload
      // (exact match to MercuryReflectivePlateCanvas.tsx uploadGlyphSdf)
      while (gl.getError() !== gl.NO_ERROR) {
        // drain
      }
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R16F,
        sdf.width,
        sdf.height,
        0,
        gl.RED,
        gl.FLOAT,
        sdf.distances
      );
      if (gl.getError() === gl.NO_ERROR) {
        sdfIsU8 = 0.0;
      } else {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.R8,
          sdf.width,
          sdf.height,
          0,
          gl.RED,
          gl.UNSIGNED_BYTE,
          sdf.u8Fallback
        );
        sdfIsU8 = 1.0;
      }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      uploadedSdfKey = key;
    };

    deleteResources = () => {
      if (!gl) return;
      for (const t of [rcCaptureTgt, rcBlurXTgt, rcBlurYTgt]) {
        gl.deleteFramebuffer(t.fb);
        gl.deleteTexture(t.tex);
      }
      gl.deleteTexture(baseTex);
      gl.deleteTexture(glyphSdfTex);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(rcCaptureProg);
      gl.deleteProgram(rcBlurProg);
      gl.deleteProgram(rcFontProg);
    };

    const tick = (now: number) => {
      if (disposed || !gl || gl.isContextLost()) return;
      rafId = requestAnimationFrame(tick);
      if (now - lastDraw < FRAME_INTERVAL) return;
      const dt = Math.min(0.05, Math.max(0.0, (now - lastTs) / 1000));
      lastTs = now;
      lastDraw = now;

      const p = propsRef.current;

      // Upload spatial stacked-Aura mesh canvas whenever its version advances
      const needsBaseTex =
        p.hasBaseColor &&
        p.baseColorCanvasRef?.current &&
        (p.auraBlend ?? 0.75) > 0.01;
      if (needsBaseTex && p.baseColorCanvasRef?.current) {
        const curVer = p.baseColorVersionRef?.current ?? 0;
        if (curVer !== uploadedBaseVer || !hasUploadedBase) {
          const srcCv = p.baseColorCanvasRef.current;
          if (srcCv.width > 0 && srcCv.height > 0) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, baseTex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCv);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
            uploadedBaseVer = curVer;
            hasUploadedBase = true;
          }
        }
      }

      // Identical drift, pointer easing, idle motion, lightP, and 3D tilt matrix as Mercury!
      fontDrift += dt * Math.max(0, p.speed) * 0.65;
      celestialPhase += dt * 1.15;

      const ptr = (p.pointerRef ?? fallbackPointerRef).current;
      const tx = ptr.active ? ptr.x : Math.sin(fontDrift * 0.72) * 0.45;
      const ty = ptr.active ? ptr.y : Math.cos(fontDrift * 0.51) * 0.36;
      const ease = 1 - Math.exp(-dt / (ptr.active ? 0.08 : 0.34));
      curX += (tx - curX) * ease;
      curY += (ty - curY) * ease;
      const tgtLight = ptr.active ? 1.0 : 0.62;
      lightP += (tgtLight - lightP) * (1 - Math.exp(-dt / 0.2));

      const angle = Math.max(0, Math.min(25, p.tiltStrengthDeg)) * (Math.PI / 180);
      const rx = curY * angle;
      const ry = -curX * angle;
      const cx = Math.cos(rx);
      const sx = Math.sin(rx);
      const cy = Math.cos(ry);
      const sy = Math.sin(ry);
      rot.set([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);

      const scaleRatio = bw / Math.max(1, canvasW);
      const ptrX = curX * p.width * 0.5;
      const ptrY = curY * p.height * 0.5;

      const pathSig = p.paths
        .map(
          (fp) =>
            `${fp.seed}:${fp.widthScale.toFixed(2)}:${fp.branchScale.toFixed(2)}:${fp.taper}:${fp.points
              .map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`)
              .join(';')}`
        )
        .join('|');
      const wantSdfKey = `${p.patternStyle}|${p.width}x${p.height}|${p.seamWidth.toFixed(2)}|${p.branching.toFixed(2)}|${p.jaggedness.toFixed(2)}|${p.junctionPools.toFixed(2)}|${pathSig}`;
      if (uploadedSdfKey !== wantSdfKey) {
        uploadFractureSdf(p, wantSdfKey);
      }

      const rawFontTint = hexToLinearRgb(p.tintHex);
      const fTintStr = Math.max(0, Math.min(1, p.tintStrength));
      const fTintR = 1 + (rawFontTint[0] - 1) * fTintStr;
      const fTintG = 1 + (rawFontTint[1] - 1) * fTintStr;
      const fTintB = 1 + (rawFontTint[2] - 1) * fTintStr;

      const celAmt =
        p.celestialTier >= 1.5 ? Math.min(1, (p.celestialTier - 1.0) / 2.5) : 0;
      const rbHue =
        (celestialPhase * 58 * p.rainbowSpeed + curX * 105 + curY * 55) % 360;
      const rb1 = celAmt > 0.01 ? hslToLinearRgb(rbHue, 0.96, 0.65) : [1, 1, 1];
      const rb2 = celAmt > 0.01 ? hslToLinearRgb(rbHue + 95, 0.96, 0.67) : [1, 1, 1];
      const rb3 = celAmt > 0.01 ? hslToLinearRgb(rbHue + 195, 0.96, 0.65) : [1, 1, 1];

      const sol = p.solarisFuseColor;
      const hasCaptureSource =
        celAmt > 0.01 || Boolean(sol) || (p.hasBaseColor && hasUploadedBase);
      const captureAmt = hasCaptureSource ? Math.max(0, Math.min(1, p.auraBlend ?? 0.75)) : 0;

      gl.bindVertexArray(vao);

      if (captureAmt > 0.005) {
        // Exact React Bits envScale & 2-pass anisotropic Gaussian blur (cached when static!)
        const envScale = Math.max(
          0.12,
          Math.min(scaleRatio, 2.5 / Math.max(p.blurStrength, 0.01))
        );
        const envW = Math.max(8, Math.ceil(p.width * 1.2 * envScale));
        const envH = Math.max(8, Math.ceil(p.height * 1.2 * envScale));
        const nextEnvKey = `${envW}x${envH}|${p.blurStrength.toFixed(1)}|${p.roughness.toFixed(2)}|${uploadedBaseVer}|${sol ? sol.join(',') : ''}|${celAmt > 0.01 ? Math.round(rbHue / 4) : 0}`;

        if (rcEnvCacheKey !== nextEnvKey) {
          allocateRcTarget(rcCaptureTgt, envW, envH);
          allocateRcTarget(rcBlurXTgt, envW, envH);
          allocateRcTarget(rcBlurYTgt, envW, envH);

          const toSrgb = (lin: number) => Math.pow(Math.max(0, lin), 1 / 2.2);

          // Pass 1a: Capture stacked Aura / Celestial / Solaris environment
          gl.bindFramebuffer(gl.FRAMEBUFFER, rcCaptureTgt.fb);
          gl.viewport(0, 0, envW, envH);
          gl.useProgram(rcCaptureProg);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, baseTex);
          gl.uniform1i(uRcCap.baseTex, 0);
          gl.uniform1f(uRcCap.hasBaseTex, p.hasBaseColor && hasUploadedBase ? 1.0 : 0.0);
          gl.uniform1f(uRcCap.hasSolarisFuse, sol ? 1.0 : 0.0);
          gl.uniform1f(uRcCap.celestialAmt, celAmt);
          gl.uniform3f(uRcCap.solarisSrgb, sol ? sol[0] : 1, sol ? sol[1] : 0.7, sol ? sol[2] : 0.2);
          gl.uniform3f(uRcCap.rb1Srgb, toSrgb(rb1[0]), toSrgb(rb1[1]), toSrgb(rb1[2]));
          gl.uniform3f(uRcCap.rb2Srgb, toSrgb(rb2[0]), toSrgb(rb2[1]), toSrgb(rb2[2]));
          gl.uniform3f(uRcCap.rb3Srgb, toSrgb(rb3[0]), toSrgb(rb3[1]), toSrgb(rb3[2]));
          gl.uniform3f(uRcCap.accentSrgb, p.accentColor[0], p.accentColor[1], p.accentColor[2]);
          gl.uniform3f(uRcCap.secondarySrgb, p.secondaryColor[0], p.secondaryColor[1], p.secondaryColor[2]);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);

          // Pass 1b: Horizontal Gaussian blur (exact React Bits uSigma = blur * envScale)
          gl.bindFramebuffer(gl.FRAMEBUFFER, rcBlurXTgt.fb);
          gl.viewport(0, 0, envW, envH);
          gl.useProgram(rcBlurProg);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, rcCaptureTgt.tex);
          gl.uniform1i(uRcBlur.texture, 0);
          gl.uniform2f(uRcBlur.step, 1 / envW, 0);
          gl.uniform1f(uRcBlur.sigma, p.blurStrength * envScale);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);

          // Pass 1c: Vertical anisotropic brushed blur (exact React Bits formula!)
          gl.bindFramebuffer(gl.FRAMEBUFFER, rcBlurYTgt.fb);
          gl.viewport(0, 0, envW, envH);
          gl.useProgram(rcBlurProg);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, rcBlurXTgt.tex);
          gl.uniform1i(uRcBlur.texture, 0);
          gl.uniform2f(uRcBlur.step, 0, 1 / envH);
          gl.uniform1f(
            uRcBlur.sigma,
            (p.blurStrength * (1 + 1.5 * p.roughness) + 10 * p.roughness) * envScale
          );
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);

          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          rcEnvCacheKey = nextEnvKey;
        }
      }

      // Pass 1d: Render verbatim Mercury REFLECTIVE_FONT_FRAG along fracture Euclidean SDF!
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, bw, bh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(rcFontProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rcBlurYTgt.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, glyphSdfTex);

      gl.uniform1i(uRcFont.env, 0);
      gl.uniform2f(uRcFont.envSize, rcBlurYTgt.width, rcBlurYTgt.height);
      gl.uniform1i(uRcFont.glyphSdfTex, 1);
      gl.uniform2f(uRcFont.sdfSize, sdfW, sdfH);
      gl.uniform1f(uRcFont.sdfIsU8, sdfIsU8);
      gl.uniform1f(uRcFont.sdfMaxRange, sdfMaxRange);
      gl.uniform2f(uRcFont.size, p.width, p.height);
      gl.uniform2f(uRcFont.canvasSize, canvasW, canvasH);
      gl.uniform1f(uRcFont.radius, p.borderRadius);
      gl.uniform1f(uRcFont.scale, scaleRatio);
      gl.uniformMatrix3fv(uRcFont.rotate, false, rot);
      gl.uniform1f(uRcFont.capture, captureAmt);
      gl.uniform1f(uRcFont.blur, p.blurStrength);
      gl.uniform1f(uRcFont.rough, p.roughness);
      gl.uniform1f(uRcFont.metal, p.metalness);
      gl.uniform3f(uRcFont.tint, fTintR, fTintG, fTintB);
      gl.uniform1f(uRcFont.gray, p.grayscale);
      gl.uniform1f(uRcFont.warp, p.warp);
      gl.uniform1f(uRcFont.warpScale, p.warpScale);
      gl.uniform1f(uRcFont.shine, p.shine);
      gl.uniform1f(uRcFont.bevel, p.bevel);
      gl.uniform1f(uRcFont.glare, p.glare * lightP);
      gl.uniform1f(uRcFont.antialias, p.antialiasing);
      gl.uniform2f(uRcFont.pointer, ptrX, ptrY);
      gl.uniform2f(uRcFont.pointerNorm, curX, curY);
      gl.uniform1f(uRcFont.theme, p.reflectiveTheme === 'light' ? 1.0 : 0.0);
      gl.uniform1f(uRcFont.intensity, p.intensity);
      gl.uniform1f(uRcFont.drift, fontDrift);
      gl.uniform1f(uRcFont.driftActive, p.speed > 0.01 ? 1.0 : 0.0);
      gl.uniform1f(uRcFont.shadowDepth, p.shadowDepth ?? 0.6);
      gl.uniform1f(uRcFont.kanjiAlpha, 1.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      teardown(false);
    };
  }, [width, height, compact, bypassPoolLimit]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="kintsugi-gold-canvas"
      data-aura-layer="eclipse"
      data-layer-z={zIndex ?? 2}
      style={{
        position: 'absolute',
        left: -CANVAS_PAD,
        top: -CANVAS_PAD,
        width: canvasW,
        height: canvasH,
        pointerEvents: 'none',
        zIndex: zIndex ?? 2,
      }}
    />
  );
};
