import React, { useEffect, useRef, useState } from 'react';
import type { EvolutionTier } from '../../engine/auraEssencePrototype';
import type {
  MercuryFontParams,
  MercuryMaterialMode,
} from '../../engine/globalAuraConfigStore';
import { getGlyphSdf } from '../../utils/glyphSdf';
import {
  acquireAuraWebglSlot,
  releaseWebgl2ContextImmediately,
} from '../../utils/webglContextPool';

// =============================================================================
// MERCURY UNIFIED WEBGL2 METALLIC MATERIAL ENGINE (PLATE + BEVEL + KANJI FONT)
// Single WebGL2 context per card driving BOTH:
//   Pass 1 (FONT_FRAG -> blitted to zIndex:4 transparent 2D canvas):
//     Exact same 3D studio reflection dome, 3D tilt rotation matrix, calculated
//     3D bevel normals (via exact subpixel Euclidean SDF finite differences),
//     anisotropic roughness diffusion, analytic fwidth(d) edge AA up to 4x DPR,
//     linear HDR conductor lighting + gamma correction, stacked-Aura spatial
//     color fusion, and physical SDF drop shadow.
//   Pass 2 (PLATE_FRAG -> displayed in WebGL2 canvas at zIndex:1 or zIndex:2):
//     Three selectable modes:
//       - 'anodized' (default / After): Metallic material modifier over uBaseTex
//       - 'bevel_only' (Frame Only): CNC-machined bevel frame around perimeter
//       - 'legacy_overlay' (Before): Previous silver screen-blended overlay
// =============================================================================

const VIEW_DISTANCE = 900;
export const CANVAS_PAD = 4; // 4px transparent bleed pad prevents hard GPU clipping even at max AA

export const VERT_SRC = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

// Shared GLSL material core used identically by BOTH Plate/Bevel and Kanji Font shaders!
const SHARED_MATERIAL_GLSL = `
const float VIEW = ${VIEW_DISTANCE.toFixed(1)};
const vec2 SWEEP = vec2(0.54, 0.84);

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy) * 2.0 - 1.0;
}

vec3 gradientNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = hash2(i);
  vec2 gb = hash2(i + vec2(1.0, 0.0));
  vec2 gc = hash2(i + vec2(0.0, 1.0));
  vec2 gd = hash2(i + vec2(1.0, 1.0));
  float va = dot(ga, f);
  float vb = dot(gb, f - vec2(1.0, 0.0));
  float vc = dot(gc, f - vec2(0.0, 1.0));
  float vd = dot(gd, f - vec2(1.0, 1.0));
  float k = va - vb - vc + vd;
  float value = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k;
  vec2 slope = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2(vb, vc) - va);
  return vec3(value, slope);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float erfApprox(float x) {
  float x2 = x * x;
  return sign(x) * sqrt(1.0 - exp(-x2 * (1.2732395 + 0.147 * x2) / (1.0 + 0.147 * x2)));
}

float band(float x, float halfWidth, float sigma) {
  float s = 1.4142136 * max(sigma, 0.0005);
  return 0.5 * (erfApprox((x + halfWidth) / s) - erfApprox((x - halfWidth) / s));
}

float strip(vec2 q, vec2 center, vec2 dir, float halfWidth, vec2 sigma) {
  vec2 normal = vec2(-dir.y, dir.x);
  return band(dot(q - center, normal), halfWidth, length(sigma * normal));
}

// Tier-aware physically-motivated studio dome shared by Plate, Bevel, and Kanji Font.
vec3 sampleMetallicStudioDome(vec2 q, vec2 sigma, float drift, float tNorm) {
  vec2 dirMain = normalize(SWEEP);
  vec2 dirCross = normalize(vec2(-0.72, 0.69));
  float shiftA = sin(drift * 0.45) * 0.085;
  float shiftB = cos(drift * 0.34) * 0.07;

  float horizonTrough = band(q.y - 0.03 + shiftB * 0.35, 0.065, sigma.y + 0.04);
  float baseRoom = mix(0.28, 0.045, smoothstep(-0.58, 0.46, q.y)) * (1.0 - 0.70 * horizonTrough);

  float primaryPanel = strip(q, vec2(-0.18 + shiftA, -0.14), dirMain, 0.068, sigma + 0.014);
  float spineSharp = strip(q, vec2(-0.18 + shiftA, -0.14), dirMain, 0.013, sigma + 0.0025);
  float ribbon2 = strip(q, vec2(0.25 - shiftA * 0.75, 0.17), dirMain, 0.044, sigma + 0.012);
  float ribbon3 = strip(q, vec2(-0.04, 0.28 + shiftB), dirCross, 0.032, sigma + 0.011);
  float skylight = band(q.y + 0.47, 0.085, sigma.y + 0.020) * band(q.x + shiftA * 0.5, 0.52, sigma.x + 0.035);
  float sideWindow = band(q.x - 0.43, 0.048, sigma.x + 0.014) * band(q.y + 0.05, 0.38, sigma.y + 0.032);
  float darkFlag = strip(q, vec2(0.05 + shiftA * 0.45, 0.02), dirMain, 0.072, sigma + 0.014);

  float louver = 0.5 + 0.5 * cos(q.x * 18.0 - q.y * 10.0 + drift * 0.55);
  float sb = length(sigma) * 15.0;
  float louverVis = exp(-(sb * sb)) * smoothstep(0.35, 1.0, tNorm);
  float detailMod = mix(0.68, 0.42 + 0.58 * louver, louverVis);

  float tier2 = smoothstep(0.08, 0.38, tNorm);
  float tier3 = smoothstep(0.32, 0.68, tNorm);
  float tier4 = smoothstep(0.60, 0.95, tNorm);

  float specLuma = baseRoom;
  specLuma += primaryPanel * (0.58 + 0.22 * detailMod);
  specLuma += ribbon2 * (0.28 + 0.26 * tier2);
  specLuma += ribbon3 * (0.14 + 0.28 * tier3);
  specLuma += skylight * (0.34 + 0.36 * tier3) * detailMod;
  specLuma += sideWindow * (0.22 + 0.26 * tier2);
  specLuma *= (1.0 - (0.48 + 0.26 * tier3) * darkFlag);

  float crispCore =
    spineSharp * (0.28 + 0.85 * tier2) +
    skylight * louver * 0.35 * tier4 +
    strip(q, vec2(0.25 - shiftA * 0.75, 0.17), dirMain, 0.009, sigma + 0.003) * 0.42 * tier4;

  float diffuseEnv = mix(0.55, 0.95, smoothstep(0.55, -0.55, q.y));
  return vec3(diffuseEnv, max(specLuma, 0.0), max(crispCore, 0.0));
}

float softboxShine(vec2 q, vec2 sigma, float drift) {
  float s = sin(drift * 0.62) * 0.11;
  float key = strip(q, vec2(-0.08 + s, -0.10), normalize(SWEEP), 0.028, sigma + 0.010);
  float top = band(q.y + 0.52, 0.085, sigma.y + 0.028);
  float side = band(q.x - 0.44, 0.045, sigma.x + 0.024);
  return key * 1.15 + top * 0.75 + side * 0.45;
}

vec3 tonemapAndGamma(vec3 rawColor, float gray, float shoulder, vec2 fragCoord) {
  float lumaOut = dot(rawColor, vec3(0.2126, 0.7152, 0.0722));
  vec3 color = mix(rawColor, vec3(lumaOut), clamp(gray, 0.0, 1.0));
  color = max(color, vec3(0.0));
  float head = max(0.05, 1.0 - shoulder);
  color = min(color, shoulder) + head * (1.0 - exp(-max(color - shoulder, 0.0) / head));
  color = pow(max(clamp(color, 0.0, 1.0), vec3(1e-6)), vec3(1.0 / 2.2));
  color += (hash(fragCoord) - 0.5) / 255.0;
  return clamp(color, 0.0, 1.0);
}
`;

const PLATE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBaseTex;
uniform float uHasBaseTex;     // 0 = Mercury solo (silver), 1 = stacked Aura spatial palette
uniform float uMaterialMode;   // 0 = legacy overlay, 1 = anodized modifier, 2 = bevel frame only
uniform float uTier;           // 1.0 .. 5.0

uniform vec2 uSize;            // Logical card size (width, height)
uniform vec2 uCanvasSize;      // Canvas logical size (width + 2*PAD, height + 2*PAD)
uniform float uRadius;
uniform float uScale;
uniform mat3 uRotate;
uniform float uBlur;
uniform float uRough;
uniform float uMetal;
uniform vec3 uTint;
uniform float uGray;
uniform float uWarp;
uniform float uWarpScale;
uniform float uShine;
uniform float uBevel;
uniform float uGlare;
uniform float uAntialias;      // 0.5 .. 4.0 SDF edge & bevel AA multiplier
uniform vec2 uPointer;
uniform float uTierScale;
uniform float uIntensity;
uniform float uDrift;
uniform float uBlendMode;      // Used only in legacy mode: 0 = opaque solo, 1 = screen overlay

${SHARED_MATERIAL_GLSL}

// Legacy chromatic studio dome (used for Before mode)
vec3 sampleLegacyStudioEnv(vec2 q, vec2 sigma, float drift) {
  vec2 dirMain = normalize(SWEEP);
  vec2 dirCross = normalize(vec2(-0.74, 0.67));
  float shiftA = sin(drift * 0.48) * 0.08;
  float shiftB = cos(drift * 0.37) * 0.07;

  float horizon = band(q.y - 0.04 + shiftB * 0.4, 0.06, sigma.y + 0.045);
  vec3 roomBase = mix(vec3(0.055, 0.072, 0.108), vec3(0.012, 0.013, 0.018), smoothstep(-0.55, 0.42, q.y));
  roomBase *= (1.0 - 0.65 * horizon);

  float ribbon1 = strip(q, vec2(-0.18 + shiftA, -0.14), dirMain, 0.055, sigma + 0.008);
  float ribbon1Core = strip(q, vec2(-0.18 + shiftA, -0.14), dirMain, 0.014, sigma + 0.003);
  float ribbon2 = strip(q, vec2(0.24 - shiftA * 0.8, 0.16), dirMain, 0.042, sigma + 0.012);
  float ribbon3 = strip(q, vec2(-0.04, 0.28 + shiftB), dirCross, 0.036, sigma + 0.014);
  float skylight = band(q.y + 0.46, 0.09, sigma.y + 0.025) * band(q.x + shiftA * 0.5, 0.48, sigma.x + 0.04);
  float sideWindow = band(q.x - 0.42, 0.055, sigma.x + 0.018) * band(q.y + 0.06, 0.36, sigma.y + 0.04);
  float darkFlag = strip(q, vec2(0.04 + shiftA * 0.5, 0.02), dirMain, 0.075, sigma + 0.016);

  float louver = 0.5 + 0.5 * cos(q.x * 16.0 - q.y * 9.0 + drift * 0.6);
  float sb = length(sigma) * 14.0;
  float louverBlur = exp(-(sb * sb));
  float crispDetail = mix(0.5, louver, louverBlur);

  vec3 env = roomBase;
  env += vec3(0.56, 0.74, 1.00) * ribbon1 * (0.48 + 0.22 * crispDetail);
  env += vec3(0.96, 0.98, 1.00) * ribbon1Core * 0.68;
  env += vec3(0.95, 0.76, 0.62) * ribbon2 * 0.42;
  env += vec3(0.62, 0.56, 0.96) * ribbon3 * 0.36;
  env += vec3(0.76, 0.86, 1.00) * skylight * (0.52 + 0.28 * crispDetail);
  env += vec3(0.92, 0.84, 0.78) * sideWindow * 0.44;
  env *= (1.0 - 0.62 * darkFlag);
  return max(env, vec3(0.0));
}

void main() {
  vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * uCanvasSize;
  vec2 cardUv = vec2(p.x / uSize.x + 0.5, 0.5 - p.y / uSize.y);

  vec2 halfSize = uSize * 0.5;
  float r = clamp(uRadius, 0.0, min(halfSize.x, halfSize.y));
  vec2 corner = abs(p) - halfSize + r;
  vec2 side = vec2(p.x >= 0.0 ? 1.0 : -1.0, p.y >= 0.0 ? 1.0 : -1.0);
  float d;
  vec2 outward;
  if (corner.x > 0.0 && corner.y > 0.0) {
    float cl = length(corner);
    d = cl - r;
    outward = (corner / max(cl, 1e-5)) * side;
  } else if (corner.x > corner.y) {
    d = corner.x - r;
    outward = vec2(side.x, 0.0);
  } else {
    d = corner.y - r;
    outward = vec2(0.0, side.y);
  }

  float aaMult = clamp(uAntialias, 0.5, 4.0);
  float edgeAa = max(fwidth(d) * (0.75 * aaMult), (0.65 * aaMult) / max(uScale, 1.0));
  float coverage = 1.0 - smoothstep(-edgeAa, edgeAa, d);

  float innerDist = max(0.0, -d);
  float maxChamfer = min(halfSize.x, halfSize.y) * 0.42;
  float chamferWidth = min(uBevel, maxChamfer);
  float smoothCornerR = clamp(max(r, chamferWidth * (0.45 + 0.35 * aaMult * 0.25)), 0.0, min(halfSize.x, halfSize.y));
  vec2 sCorner = abs(p) - halfSize + smoothCornerR;
  vec2 sOut;
  if (sCorner.x > 0.0 && sCorner.y > 0.0) {
    float scl = length(sCorner);
    sOut = (sCorner / max(scl, 1e-5)) * side;
  } else {
    float blend = clamp((sCorner.x - sCorner.y) / max(smoothCornerR * 0.5, 0.001) * 0.5 + 0.5, 0.0, 1.0);
    sOut = normalize(mix(vec2(0.0, side.y), vec2(side.x, 0.0), blend));
  }
  outward = normalize(mix(outward, sOut, 0.58));

  float chamfer = chamferWidth > 0.05 ? 1.0 - smoothstep(0.0, chamferWidth, innerDist) : 0.0;
  float chamferCurve = pow(chamfer, 1.35);

  float lipSoft = 0.25 * aaMult;
  float outerLip = (1.0 - smoothstep(0.25, 1.35 + lipSoft, innerDist)) * smoothstep(0.0, 0.2, chamferWidth);
  float innerGroovePos = max(0.8, chamferWidth - 0.85);
  float grooveSigma = 0.72 + 0.18 * (aaMult - 1.0);
  float innerGroove =
    chamferWidth > 1.8
      ? exp(-pow((innerDist - innerGroovePos) / grooveSigma, 2.0))
      : 0.0;

  vec2 wp = p / (115.0 * max(0.2, uWarpScale));
  vec3 w1 = gradientNoise(wp + vec2(uDrift * 0.14, -uDrift * 0.09));
  vec3 w2 = gradientNoise(wp * 2.07 + vec2(13.7 - uDrift * 0.11, 7.3 + uDrift * 0.12));
  vec2 ripple = (w1.yz + w2.yz * 0.55) * uWarp;

  float grainFine =
    valueNoise(vec2(p.x * 0.014, p.y * 0.85)) * 0.50 +
    valueNoise(vec2(p.x * 0.032 + 3.7, p.y * 0.36)) * 0.32 +
    valueNoise(vec2(p.x * 0.008 + 9.2, p.y * 0.14)) * 0.18;
  float grainBead = valueNoise(p * 0.42) * 0.6 + valueNoise(p * 0.91 + 5.1) * 0.4;

  // ===========================================================================
  // BRANCH C: BEVEL FRAME ONLY (uMaterialMode > 1.5)
  // ===========================================================================
  if (uMaterialMode > 1.5) {
    float frameWidth = max(1.2, chamferWidth);
    float innerEdgeAa = max(edgeAa, 0.65 * aaMult);
    float innerCut = smoothstep(frameWidth + innerEdgeAa * 0.7, max(0.0, frameWidth - innerEdgeAa * 0.9), innerDist);
    float frameAlpha = coverage * innerCut;

    float tNorm = clamp((uTier - 1.0) / 4.0, 0.0, 1.0);
    float effRough = clamp(uRough + mix(0.28, 0.0, pow(tNorm, 0.78)) * (1.0 - uRough * 0.7), 0.0, 1.0);

    float tChamfer = clamp(1.0 - innerDist / frameWidth, 0.0, 1.0);
    float archSlope = sin(tChamfer * 1.5707963);
    vec2 slope = outward * (archSlope * mix(0.85, 1.65, tNorm) + outerLip * 0.65) + ripple * 0.22;
    slope += (grainFine - 0.5) * effRough * 0.12;

    vec3 normal = uRotate * normalize(vec3(slope, 1.0));
    vec3 position = uRotate * vec3(p, 0.0);
    vec3 view = normalize(position - vec3(0.0, 0.0, VIEW));
    vec3 bounce = reflect(view, normal);
    vec2 q = bounce.xy / max(bounce.z, 0.18);

    float ndotv = clamp(dot(normal, -view), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.2);

    vec2 footprint = fwidth(q);
    float blurSigma = (uBlur / 40.0) * 0.22 + mix(0.055, 0.0, pow(tNorm, 0.85));
    vec2 sigma = sqrt(vec2(blurSigma * blurSigma) + footprint * footprint * 0.35);
    sigma += vec2(0.012, 0.075) * effRough;

    vec3 dome = sampleMetallicStudioDome(q, sigma, uDrift, tNorm);
    float brushTex = 1.0 + (grainFine - 0.5) * (0.10 + effRough * 0.44);

    vec2 lightVec = uPointer + vec2(-halfSize.x * 0.28, -halfSize.y * 0.38);
    vec2 lightDir = lightVec / max(length(lightVec), 0.001);
    float sideSpec = pow(max(0.0, dot(outward, lightDir)), mix(2.2, 4.0, tNorm));
    float oppSpec = pow(max(0.0, dot(outward, -lightDir)), 2.8) * mix(0.28, 0.62, tNorm);
    float shineVal = softboxShine(q, sigma, uDrift) * uShine * mix(0.55, 1.25, tNorm);
    vec2 toPointer = (uPointer - p) / (72.0 + uBlur * 2.2);
    float glareVal = exp(-dot(toPointer, toPointer) * 1.35) * uGlare * mix(0.65, 1.2, tNorm);

    float baseMetal = (0.045 + 0.055 * (1.0 - uMetal)) * brushTex;
    float specBand = (dome.y * 0.62 + dome.z * 0.85) * brushTex * uMetal;
    float cornerHighlight = (sideSpec * 0.72 + oppSpec * 0.42) * mix(0.45, 1.15, tNorm) * uMetal;
    float rimLipBoost = outerLip * (0.48 + 0.65 * sideSpec + 0.38 * oppSpec) * mix(0.65, 1.25, tNorm) * (0.45 + 0.55 * uMetal);
    float bevelLight = (baseMetal + specBand + cornerHighlight + shineVal * 0.45 + glareVal * 0.72 + rimLipBoost + fresnel * 0.32 * uMetal);

    float grooveShade = 1.0 - innerGroove * mix(0.45, 0.78, uMetal);
    float innerLipPos = max(0.3, chamferWidth - 1.55);
    float innerLip = chamferWidth > 2.8 ? exp(-pow((innerDist - innerLipPos) / 0.55, 2.0)) * 0.24 * mix(0.3, 1.0, tNorm) : 0.0;

    vec3 edgeColor = vec3(0.88, 0.91, 0.96);
    if (uHasBaseTex > 0.5) {
      vec3 baseSrgb = texture(uBaseTex, clamp(cardUv, vec2(0.004), vec2(0.996))).rgb;
      vec3 baseLin = pow(max(baseSrgb, vec3(0.002)), vec3(2.2));
      float bLum = dot(baseLin, vec3(0.2126, 0.7152, 0.0722));
      vec3 safeHue = clamp(baseLin / max(bLum, 0.025), vec3(0.0), vec3(2.4));
      float hueMix = smoothstep(0.015, 0.09, bLum) * 0.28 * (1.0 - clamp(uGray, 0.0, 1.0));
      edgeColor = mix(edgeColor, mix(edgeColor, safeHue, 0.75), hueMix);
    }

    vec3 rawFrame = (edgeColor * (bevelLight + innerLip) * grooveShade) * uTint * uIntensity;
    vec3 colF = tonemapAndGamma(rawFrame, uGray, 0.80, gl_FragCoord.xy);

    float innerFade = smoothstep(frameWidth + innerEdgeAa * 0.65, max(0.0, frameWidth - 1.8), innerDist);
    float outAlpha = frameAlpha * mix(0.92, 1.0, max(outerLip, innerGroove)) * clamp(innerFade * 1.15, 0.0, 1.0);
    fragColor = vec4(colF * outAlpha, outAlpha);
    return;
  }

  // ===========================================================================
  // BRANCH A: BEFORE (LEGACY SILVER OVERLAY — preserved for A/B comparison)
  // ===========================================================================
  if (uMaterialMode < 0.5) {
    vec2 slope = outward * chamferCurve * 0.95 + ripple * 0.24;
    float brush = uRough * uRough;
    slope.y += (grainFine - 0.5) * uRough * 0.14;
    slope.x += (grainFine - 0.5) * brush * 0.035;

    vec3 normal = uRotate * normalize(vec3(slope, 1.0));
    vec3 position = uRotate * vec3(p, 0.0);
    vec3 view = normalize(position - vec3(0.0, 0.0, VIEW));
    vec3 bounce = reflect(view, normal);
    vec2 q = bounce.xy / max(bounce.z, 0.18);

    vec2 footprint = fwidth(q);
    float blurSigma = (uBlur / 40.0) * 0.26;
    vec2 sigma = sqrt(vec2(blurSigma * blurSigma) + footprint * footprint * 0.5);
    sigma += vec2(0.012, 0.11) * uRough;

    vec3 envCol = sampleLegacyStudioEnv(q, sigma, uDrift);
    envCol *= 1.0 + (grainFine - 0.5) * uRough * 0.58;

    float brushedDiffuse = 0.038 + 0.032 * smoothstep(0.6, -0.6, p.y / max(1.0, halfSize.y));
    vec3 mattePlate = vec3(brushedDiffuse) * (1.0 + (grainFine - 0.5) * uRough * 0.35);
    vec3 reflectedPlate = mix(mattePlate, envCol * 0.72, uMetal);

    float shineVal = softboxShine(q, sigma, uDrift) * uShine;

    vec2 toPointer = (uPointer - p) / (86.0 + uBlur * 2.8);
    vec2 spread = toPointer * vec2(1.0, 1.0 / (1.0 + 2.4 * uRough));
    float reach = dot(spread, spread);
    float glint = max(1.0 + 2.2 * dot(slope, toPointer), 0.15);
    float glareVal =
      (exp(-reach * 1.45) + exp(-reach * 0.32) * 0.22) *
      glint *
      uGlare *
      (1.0 + 0.45 * (grainFine - 0.5) * uRough);

    vec2 lightVec = uPointer + vec2(-halfSize.x * 0.35, -halfSize.y * 0.45);
    vec2 lightDir = lightVec / max(length(lightVec), 0.001);
    float rimDir = 0.32 + 0.68 * max(0.0, dot(outward, lightDir));
    float rimOpp = 0.22 * max(0.0, dot(outward, -lightDir));
    float bevelGlow = (chamferCurve * 0.85 + outerLip * 0.65) * (rimDir + rimOpp) * (0.28 + 0.72 * uMetal);

    float specEnergy = (shineVal * 0.42 + glareVal * 0.78) * mix(0.35, 1.0, uMetal);
    vec3 rawColor = (reflectedPlate + vec3(specEnergy) + vec3(bevelGlow * 0.52)) * uTierScale * uIntensity;
    rawColor *= uTint;
    rawColor += mix(vec3(0.008, 0.009, 0.012), vec3(0.0), uBlendMode);

    vec3 color = tonemapAndGamma(rawColor, uGray, 0.76, gl_FragCoord.xy);
    if (uBlendMode > 0.5) {
      float a = max(color.r, max(color.g, color.b)) * coverage;
      fragColor = vec4(color * coverage, a);
    } else {
      fragColor = vec4(color * coverage, coverage);
    }
    return;
  }

  // ===========================================================================
  // BRANCH B: AFTER (METALLIC MATERIAL MODIFIER — ANODIZED & SILVER EVOLUTION)
  // ===========================================================================
  float tNorm = clamp((uTier - 1.0) / 4.0, 0.0, 1.0);

  float tierRoughFloor = mix(0.36, 0.0, pow(tNorm, 0.75));
  float effRough = clamp(uRough + tierRoughFloor * (1.0 - uRough * 0.72), 0.0, 1.0);
  float beadWeight = (1.0 - smoothstep(0.0, 0.32, tNorm)) * 0.65;
  float linearBrushBoost = smoothstep(0.08, 0.32, tNorm) * (1.0 - 0.48 * smoothstep(0.55, 1.0, tNorm));
  float grainMix = mix(grainFine, grainBead, beadWeight);

  float bevelNormalStrength = mix(0.62, 1.25, tNorm);
  vec2 slope = outward * (chamferCurve * bevelNormalStrength + outerLip * 0.55) + ripple * 0.24;
  float grainSlopeScale = (0.045 + effRough * 0.14) * (1.0 + 0.45 * linearBrushBoost);
  slope.y += (grainMix - 0.5) * grainSlopeScale;
  slope.x += (grainFine - 0.5) * effRough * effRough * 0.04;

  vec3 normal = uRotate * normalize(vec3(slope, 1.0));
  vec3 position = uRotate * vec3(p, 0.0);
  vec3 view = normalize(position - vec3(0.0, 0.0, VIEW));
  vec3 bounce = reflect(view, normal);
  vec2 q = bounce.xy / max(bounce.z, 0.18);

  float ndotv = clamp(dot(normal, -view), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 4.0);

  vec2 footprint = fwidth(q);
  float blurSigma = (uBlur / 40.0) * 0.25 + mix(0.075, 0.0, pow(tNorm, 0.8));
  vec2 sigma = sqrt(vec2(blurSigma * blurSigma) + footprint * footprint * 0.5);
  sigma += vec2(0.010, 0.105) * effRough;

  vec3 dome = sampleMetallicStudioDome(q, sigma, uDrift, tNorm);
  float diffuseEnv = dome.x;
  float envSpecLuma = dome.y;
  float envCrispCore = dome.z;

  float brushTex = 1.0 + (grainMix - 0.5) * (0.14 + effRough * 0.52 + linearBrushBoost * 0.24);
  envSpecLuma *= brushTex;

  float shineVal = softboxShine(q, sigma, uDrift) * uShine * mix(0.55, 1.15, tNorm);
  vec2 toPointer = (uPointer - p) / (84.0 + uBlur * 2.6 + (1.0 - tNorm) * 24.0);
  vec2 spread = toPointer * vec2(1.0, 1.0 / (1.0 + 2.6 * effRough));
  float reach = dot(spread, spread);
  float glint = max(1.0 + 2.2 * dot(slope, toPointer), 0.15);
  float glareSharpness = mix(1.05, 1.75, tNorm);
  float glareVal =
    (exp(-reach * glareSharpness) + exp(-reach * 0.34) * 0.20) *
    glint *
    uGlare *
    mix(0.60, 1.12, tNorm) *
    (1.0 + 0.38 * (grainMix - 0.5) * effRough);

  vec2 lightVec = uPointer + vec2(-halfSize.x * 0.35, -halfSize.y * 0.45);
  vec2 lightDir = lightVec / max(length(lightVec), 0.001);
  float rimDir = 0.26 + 0.74 * max(0.0, dot(outward, lightDir));
  float rimOpp = mix(0.14, 0.42, tNorm) * max(0.0, dot(outward, -lightDir));
  float bevelGlow =
    (chamferCurve * 0.82 + outerLip * 0.85) *
    (rimDir + rimOpp) *
    mix(0.45, 1.15, tNorm) *
    (0.32 + 0.68 * uMetal);
  float grooveShade = 1.0 - innerGroove * 0.32 * uMetal;

  vec2 normPos = p / max(halfSize, vec2(1.0));
  float edgeVignette = mix(1.0, 0.80, smoothstep(0.45, 1.15, length(normPos)));
  float centerCalm = 1.0 - 0.10 * (1.0 - smoothstep(0.0, 0.52, length(normPos)));

  vec3 rawColor;

  if (uHasBaseTex > 0.5) {
    vec2 baseUv = clamp(
      cardUv + slope * vec2(0.016, -0.016) * (0.35 + 0.65 * uMetal),
      vec2(0.004),
      vec2(0.996)
    );
    vec3 baseSrgb = texture(uBaseTex, baseUv).rgb;
    vec3 baseLin = pow(max(baseSrgb, vec3(0.002)), vec3(2.2));

    float baseLuma = dot(baseLin, vec3(0.2126, 0.7152, 0.0722));
    vec3 safeHue = baseLin / max(baseLuma, 0.018);
    float chromaTrust = smoothstep(0.005, 0.055, baseLuma);
    vec3 normHue = mix(vec3(0.75, 0.79, 0.86), clamp(safeHue, vec3(0.0), vec3(3.2)), chromaTrust);
    float f0Lum = mix(0.14, 0.94, pow(clamp(baseLuma, 0.0, 1.0), 0.55));
    vec3 conductorF0 = clamp(normHue * f0Lum, vec3(0.015), vec3(1.15));

    vec3 bodyColor =
      baseLin *
      mix(0.62, 0.28, uMetal * mix(0.55, 0.92, tNorm)) *
      diffuseEnv *
      brushTex;

    vec3 fresnelColor = mix(
      conductorF0,
      mix(conductorF0 * 1.25 + vec3(0.14), vec3(0.96, 0.98, 1.0), 0.42),
      fresnel * mix(0.22, 0.62, tNorm) * uMetal
    );

    float reflectStrength = mix(0.58, 1.24, tNorm) * uMetal;
    vec3 metalReflect = fresnelColor * envSpecLuma * reflectStrength;

    vec3 coreTint = mix(conductorF0 * 1.35 + vec3(0.14), vec3(1.0), mix(0.22, 0.52, tNorm));
    vec3 crispSpec = coreTint * envCrispCore * uMetal * mix(0.32, 0.82, tNorm);

    vec3 highlightTint = mix(conductorF0 * 1.3 + vec3(0.12), vec3(0.98, 0.99, 1.0), 0.28 + fresnel * 0.35);
    vec3 specHighlights = highlightTint * (shineVal * 0.38 + glareVal * 0.68) * mix(0.35, 1.0, uMetal);

    float filmShift = smoothstep(0.55, 1.0, tNorm) * chamferCurve * uMetal;
    vec3 edgeIridescence = vec3(
      0.5 + 0.5 * cos(6.2831 * (dot(outward, vec2(0.7, 0.7)) * 0.25 + uDrift * 0.08 + 0.00)),
      0.5 + 0.5 * cos(6.2831 * (dot(outward, vec2(0.7, 0.7)) * 0.25 + uDrift * 0.08 + 0.33)),
      0.5 + 0.5 * cos(6.2831 * (dot(outward, vec2(0.7, 0.7)) * 0.25 + uDrift * 0.08 + 0.67))
    );
    vec3 bevelTint = mix(conductorF0 * 1.35 + vec3(0.08), vec3(0.96, 0.98, 1.0), mix(0.22, 0.48, tNorm));
    bevelTint = mix(bevelTint, bevelTint * (0.78 + 0.45 * edgeIridescence), filmShift * 0.45);
    vec3 bevelCol = bevelTint * bevelGlow * 0.58;

    rawColor = (bodyColor + metalReflect + crispSpec + specHighlights + bevelCol) * grooveShade * edgeVignette * centerCalm;
    rawColor *= uTint;
    rawColor *= uIntensity;
  } else {
    vec3 silverF0 = vec3(0.74, 0.78, 0.84);
    vec3 soloEnvTint = mix(
      vec3(0.84, 0.90, 1.00),
      vec3(1.00, 0.94, 0.88),
      smoothstep(-0.35, 0.45, q.x)
    );
    vec3 matteSilver = vec3(0.036, 0.040, 0.048) * diffuseEnv * brushTex;
    vec3 metalSilver = silverF0 * soloEnvTint * envSpecLuma * mix(0.46, 0.98, tNorm);
    vec3 plateBody = mix(matteSilver, metalSilver, uMetal);

    vec3 crispCoreCol = vec3(0.95, 0.97, 1.00) * envCrispCore * uMetal * mix(0.26, 0.82, tNorm);
    vec3 specCol = vec3(0.94, 0.96, 1.00) * (shineVal * 0.40 + glareVal * 0.72) * mix(0.35, 1.0, uMetal);

    float filmShift = smoothstep(0.55, 1.0, tNorm) * chamferCurve * uMetal;
    vec3 soloIrid = mix(
      vec3(0.92, 0.95, 1.00),
      vec3(0.82, 0.92, 1.00) + 0.14 * vec3(sin(uDrift + p.x * 0.02), cos(uDrift + p.y * 0.02), 0.5),
      filmShift * 0.55
    );
    vec3 bevelCol = soloIrid * bevelGlow * 0.54;

    rawColor = (plateBody + crispCoreCol + specCol + bevelCol) * grooveShade * edgeVignette * centerCalm;
    rawColor *= uTint;
    rawColor *= uIntensity;
    rawColor += vec3(0.008, 0.009, 0.012);
  }

  vec3 color = tonemapAndGamma(rawColor, uGray, 0.78, gl_FragCoord.xy);
  fragColor = vec4(color * coverage, coverage);
}`;

// =============================================================================
// PASS 1: UNIFIED KANJI FONT MATERIAL SHADER (EXACT SAME ENGINE AS PLATE/BEVEL)
// =============================================================================
const FONT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBaseTex;
uniform sampler2D uGlyphSdfTex;
uniform vec2 uSdfSize;
uniform float uSdfIsU8;
uniform float uSdfMaxRange;

uniform float uHasBaseTex;
uniform float uHasSolarisFuse;
uniform float uCelestialAmt;
uniform vec3 uAccentLin;
uniform vec3 uSecondaryLin;
uniform vec3 uSolarisLin;
uniform vec3 uRb1Lin;
uniform vec3 uRb2Lin;
uniform vec3 uRb3Lin;
uniform float uAuraBlend;
uniform float uShadowDepth;
uniform float uKanjiAlpha;

uniform float uTier;
uniform vec2 uSize;
uniform vec2 uCanvasSize;
uniform float uRadius;
uniform float uScale;
uniform mat3 uRotate;
uniform float uBlur;
uniform float uRough;
uniform float uMetal;
uniform vec3 uTint;
uniform float uGray;
uniform float uWarp;
uniform float uWarpScale;
uniform float uShine;
uniform float uBevel;
uniform float uGlare;
uniform float uAntialias;
uniform vec2 uPointer;
uniform vec2 uPointerNorm;
uniform float uIntensity;
uniform float uDrift;

${SHARED_MATERIAL_GLSL}

float sampleGlyphSdf(vec2 uv) {
  vec2 clamped = clamp(uv, vec2(0.0), vec2(1.0));
  float raw = texture(uGlyphSdfTex, clamped).r;
  float d = uSdfIsU8 > 0.5 ? (raw - 0.5) * 2.0 * uSdfMaxRange : raw;
  vec2 oob = max(vec2(0.0), max(-uv, uv - vec2(1.0))) * uSize;
  return d + length(oob);
}

void main() {
  vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * uCanvasSize;
  vec2 cardUv = vec2(p.x / uSize.x + 0.5, 0.5 - p.y / uSize.y);
  // uGlyphSdfTex is uploaded top-down (UNPACK_FLIP_Y_WEBGL = 0), so v=0 is top (-p.y), v=1 is bottom (+p.y)
  vec2 sdfUv = vec2(cardUv.x, 1.0 - cardUv.y);

  // Card rounded-rect mask so drop shadow never bleeds outside the card boundary
  vec2 halfSize = uSize * 0.5;
  float r = clamp(uRadius, 0.0, min(halfSize.x, halfSize.y));
  vec2 cCorner = abs(p) - halfSize + r;
  float dCard = length(max(cCorner, 0.0)) + min(max(cCorner.x, cCorner.y), 0.0) - r;
  float cardCov = 1.0 - smoothstep(-0.75, 0.75, dCard);

  // Exact subpixel Euclidean signed distance in logical card pixels (< 0 inside stroke, > 0 outside)
  float d = sampleGlyphSdf(sdfUv);

  // Analytic fwidth(d) SDF edge anti-aliasing up to 4x DPR (UNCONDITIONAL before any branches!)
  float aaMult = clamp(uAntialias, 0.5, 4.0);
  float edgeAa = max(fwidth(d) * (0.65 * aaMult), (0.55 * aaMult) / max(uScale, 1.0));
  float coverage = (1.0 - smoothstep(-edgeAa, edgeAa, d)) * cardCov * clamp(uKanjiAlpha, 0.0, 1.0);

  // True 3D bevel surface normals via 4-tap central finite differences on the Euclidean SDF
  vec2 texelStep = 1.15 / max(uSdfSize, vec2(1.0));
  float dR = sampleGlyphSdf(sdfUv + vec2(texelStep.x, 0.0));
  float dL = sampleGlyphSdf(sdfUv - vec2(texelStep.x, 0.0));
  float dD = sampleGlyphSdf(sdfUv + vec2(0.0, texelStep.y));
  float dU = sampleGlyphSdf(sdfUv - vec2(0.0, texelStep.y));
  vec2 grad = vec2(dR - dL, dD - dU);
  float gradLen = length(grad);
  float texelCardPx = 1.15 * (uSize.x / max(uSdfSize.x, 1.0));
  // Smoothly flatten normal across stroke centerlines to form a jewel-like domed crest with zero ridge pinch
  float ridgeFade = smoothstep(0.0, texelCardPx * 0.95, gradLen);
  vec2 outward = (grad / max(gradLen, 1e-4)) * ridgeFade;

  float tNorm = clamp((uTier - 1.0) / 4.0, 0.0, 1.0);
  float strokeScale = clamp(uSize.x / 264.0, 0.36, 1.5);
  float innerDist = max(0.0, -d);
  float chamferWidth = max(0.0, uBevel * 0.62 * strokeScale);
  float chamfer = chamferWidth > 0.05 ? 1.0 - smoothstep(0.0, chamferWidth, innerDist) : 0.0;
  float chamferCurve = pow(chamfer, 1.32);

  float lipSoft = 0.22 * aaMult * strokeScale;
  float outerLip =
    (1.0 - smoothstep(0.20 * strokeScale, (1.15 + lipSoft) * strokeScale, innerDist)) *
    smoothstep(0.0, 0.25, chamferWidth);
  float innerGroovePos = max(0.7 * strokeScale, chamferWidth - 0.7 * strokeScale);
  float innerGroove =
    chamferWidth > 2.2 * strokeScale
      ? exp(-pow((innerDist - innerGroovePos) / (0.65 * strokeScale), 2.0))
      : 0.0;

  // Identical liquid-mercury gradient-noise warp & multi-scale brushed grain
  vec2 wp = p / (95.0 * max(0.2, uWarpScale));
  vec3 w1 = gradientNoise(wp + vec2(uDrift * 0.14, -uDrift * 0.09));
  vec3 w2 = gradientNoise(wp * 2.07 + vec2(13.7 - uDrift * 0.11, 7.3 + uDrift * 0.12));
  vec2 ripple = (w1.yz + w2.yz * 0.55) * uWarp;

  float grainFine =
    valueNoise(vec2(p.x * 0.016, p.y * 0.90)) * 0.50 +
    valueNoise(vec2(p.x * 0.036 + 3.7, p.y * 0.40)) * 0.32 +
    valueNoise(vec2(p.x * 0.010 + 9.2, p.y * 0.16)) * 0.18;
  float grainBead = valueNoise(p * 0.45) * 0.6 + valueNoise(p * 0.95 + 5.1) * 0.4;

  float tierRoughFloor = mix(0.24, 0.0, pow(tNorm, 0.78));
  float effRough = clamp(uRough + tierRoughFloor * (1.0 - uRough * 0.75), 0.0, 1.0);
  float beadWeight = (1.0 - smoothstep(0.0, 0.32, tNorm)) * 0.55;
  float linearBrushBoost = smoothstep(0.08, 0.32, tNorm) * (1.0 - 0.45 * smoothstep(0.55, 1.0, tNorm));
  float grainMix = mix(grainFine, grainBead, beadWeight);

  float bevelNormalStrength = mix(0.78, 1.48, tNorm);
  vec2 slope = outward * (chamferCurve * bevelNormalStrength + outerLip * 0.58) + ripple * 0.24;
  float grainSlopeScale = (0.04 + effRough * 0.14) * (1.0 + 0.45 * linearBrushBoost);
  slope.y += (grainMix - 0.5) * grainSlopeScale;
  slope.x += (grainFine - 0.5) * effRough * effRough * 0.04;

  // Identical 3D tilt-aware reflection ray & Fresnel
  vec3 normal = uRotate * normalize(vec3(slope, 1.0));
  vec3 position = uRotate * vec3(p, 0.0);
  vec3 view = normalize(position - vec3(0.0, 0.0, VIEW));
  vec3 bounce = reflect(view, normal);
  vec2 q = bounce.xy / max(bounce.z, 0.18);

  float ndotv = clamp(dot(normal, -view), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 3.6);

  // Identical roughness -> reflection diffusion sigma (UNCONDITIONAL fwidth(q)!)
  vec2 footprint = fwidth(q);
  float blurSigma = (uBlur / 40.0) * 0.25 + mix(0.055, 0.0, pow(tNorm, 0.8));
  vec2 sigma = sqrt(vec2(blurSigma * blurSigma) + footprint * footprint * 0.45);
  sigma += vec2(0.010, 0.105) * effRough;

  vec3 dome = sampleMetallicStudioDome(q, sigma, uDrift, tNorm);
  float diffuseEnv = dome.x;
  float brushTex = 1.0 + (grainMix - 0.5) * (0.12 + effRough * 0.48 + linearBrushBoost * 0.22);
  float envSpecLuma = dome.y * brushTex;
  float envCrispCore = dome.z;

  float shineVal = softboxShine(q, sigma, uDrift) * uShine * mix(0.60, 1.20, tNorm);
  vec2 toPointer = (uPointer - p) / (76.0 + uBlur * 2.4 + (1.0 - tNorm) * 20.0);
  vec2 spread = toPointer * vec2(1.0, 1.0 / (1.0 + 2.5 * effRough));
  float reach = dot(spread, spread);
  float glint = max(1.0 + 2.4 * dot(slope, toPointer), 0.18);
  float glareSharpness = mix(1.05, 1.75, tNorm);
  float glareVal =
    (exp(-reach * glareSharpness) + exp(-reach * 0.34) * 0.22) *
    glint *
    uGlare *
    mix(0.65, 1.15, tNorm) *
    (1.0 + 0.36 * (grainMix - 0.5) * effRough);

  vec2 lightVec = uPointer + vec2(-halfSize.x * 0.35, -halfSize.y * 0.45);
  vec2 lightDir = lightVec / max(length(lightVec), 0.001);
  float rimDir = 0.28 + 0.72 * max(0.0, dot(outward, lightDir));
  float rimOpp = mix(0.16, 0.46, tNorm) * max(0.0, dot(outward, -lightDir));
  float bevelGlow =
    (chamferCurve * 0.86 + outerLip * 0.92) *
    (rimDir + rimOpp) *
    mix(0.55, 1.22, tNorm) *
    (0.32 + 0.68 * uMetal);
  float grooveShade = 1.0 - innerGroove * 0.22 * uMetal;

  // ===========================================================================
  // LINEAR HDR CONDUCTOR MATERIAL + STACKED AURA SPATIAL COLOR FUSION
  // ===========================================================================
  vec3 silverF0 = vec3(0.78, 0.82, 0.88);
  float hasAuraSource = (uCelestialAmt > 0.01 || uHasSolarisFuse > 0.5 || uHasBaseTex > 0.5) ? 1.0 : 0.0;
  float effAuraBlend = clamp(uAuraBlend, 0.0, 1.0) * hasAuraSource;

  vec3 auraF0 = silverF0;
  if (effAuraBlend > 0.005) {
    if (uCelestialAmt > 0.01) {
      float diag = clamp(
        0.5 + (p.x / max(uSize.x * 0.75, 1.0)) * 0.65 + (p.y / max(uSize.y * 0.75, 1.0)) * 0.45 + uPointerNorm.x * 0.25,
        0.0,
        1.0
      );
      vec3 rbCol = diag < 0.5
        ? mix(uRb1Lin, uRb2Lin, diag * 2.0)
        : mix(uRb2Lin, uRb3Lin, (diag - 0.5) * 2.0);
      auraF0 = mix(silverF0, clamp(rbCol * 1.12, vec3(0.08), vec3(1.18)), clamp(uCelestialAmt, 0.0, 1.0));
    } else if (uHasSolarisFuse > 0.5) {
      float sLuma = dot(uSolarisLin, vec3(0.2126, 0.7152, 0.0722));
      vec3 sHue = clamp(uSolarisLin / max(sLuma, 0.03), vec3(0.0), vec3(2.8));
      auraF0 = clamp(sHue * mix(0.45, 0.96, pow(clamp(sLuma, 0.0, 1.0), 0.45)), vec3(0.08), vec3(1.18));
    } else if (uHasBaseTex > 0.5) {
      vec2 baseUv = clamp(
        cardUv + slope * vec2(0.015, -0.015) * (0.35 + 0.65 * uMetal),
        vec2(0.004),
        vec2(0.996)
      );
      vec3 baseSrgb = texture(uBaseTex, baseUv).rgb;
      vec3 baseLin = pow(max(baseSrgb, vec3(0.002)), vec3(2.2));
      float baseLuma = dot(baseLin, vec3(0.2126, 0.7152, 0.0722));

      // Diagonal fallback hue from active stacked Aura palette so dark-center Auras
      // (Starlight, Singularity, Eclipse) still produce vivid luminous anodized chrome!
      float diag = clamp(0.5 + (p.x / max(uSize.x, 1.0)) * 0.7 + (p.y / max(uSize.y, 1.0)) * 0.6, 0.0, 1.0);
      vec3 paletteLin = mix(uSecondaryLin, uAccentLin, diag);
      float palLuma = dot(paletteLin, vec3(0.2126, 0.7152, 0.0722));
      vec3 palHue = clamp(paletteLin / max(palLuma, 0.03), vec3(0.0), vec3(2.8));

      vec3 spatialHue = clamp(baseLin / max(baseLuma, 0.02), vec3(0.0), vec3(3.0));
      float spatialTrust = smoothstep(0.012, 0.085, baseLuma);
      vec3 mergedHue = mix(palHue, mix(palHue, spatialHue, 0.72), spatialTrust);
      float f0Lum = mix(0.46, 0.96, pow(clamp(max(baseLuma, palLuma * 0.55), 0.0, 1.0), 0.45));
      auraF0 = clamp(mergedHue * f0Lum, vec3(0.06), vec3(1.18));
    }
  }

  vec3 conductorF0 = mix(silverF0, auraF0, effAuraBlend);

  vec3 soloEnvTint = mix(
    vec3(0.86, 0.91, 1.00),
    vec3(1.00, 0.95, 0.89),
    smoothstep(-0.35, 0.45, q.x)
  );
  // Keep studio reflection neutral white when fused with Aura colors so hues stay 100% pure!
  vec3 envTint = mix(soloEnvTint, vec3(1.0), effAuraBlend * 0.85);

  // Matte-to-conductor transition (uMetal = 0: satin anodized ceramic/ivory; uMetal = 1: liquid chrome)
  vec3 matteDiffuse = mix(vec3(0.68, 0.70, 0.75), conductorF0 * 0.88 + vec3(0.06), effAuraBlend) * diffuseEnv * brushTex;
  vec3 metalBody = conductorF0 * mix(0.28, 0.16, tNorm) * diffuseEnv * brushTex;
  vec3 bodyColor = mix(matteDiffuse, metalBody, uMetal);

  vec3 fresnelColor = mix(
    conductorF0,
    mix(conductorF0 * 1.25 + vec3(0.16), vec3(0.98, 0.99, 1.0), 0.45),
    fresnel * mix(0.25, 0.64, tNorm) * uMetal
  );

  float reflectStrength = mix(0.72, 1.36, tNorm) * uMetal;
  vec3 metalReflect = fresnelColor * envTint * envSpecLuma * reflectStrength;

  vec3 coreTint = mix(conductorF0 * 1.35 + vec3(0.15), vec3(1.0), mix(0.26, 0.56, tNorm));
  vec3 crispSpec = coreTint * envCrispCore * uMetal * mix(0.36, 0.90, tNorm);

  vec3 highlightTint = mix(conductorF0 * 1.30 + vec3(0.12), vec3(0.98, 0.99, 1.0), 0.30 + fresnel * 0.36);
  vec3 specHighlights = highlightTint * (shineVal * 0.42 + glareVal * 0.76) * mix(0.35, 1.0, uMetal);

  // T4-T5 thin-film bevel iridescence matching the card bezel
  float filmShift = smoothstep(0.55, 1.0, tNorm) * chamferCurve * uMetal;
  vec3 edgeIridescence = vec3(
    0.5 + 0.5 * cos(6.2831 * (dot(outward, vec2(0.7, 0.7)) * 0.25 + uDrift * 0.08 + 0.00)),
    0.5 + 0.5 * cos(6.2831 * (dot(outward, vec2(0.7, 0.7)) * 0.25 + uDrift * 0.08 + 0.33)),
    0.5 + 0.5 * cos(6.2831 * (dot(outward, vec2(0.7, 0.7)) * 0.25 + uDrift * 0.08 + 0.67))
  );
  vec3 bevelTint = mix(conductorF0 * 1.35 + vec3(0.10), vec3(0.97, 0.98, 1.0), mix(0.26, 0.52, tNorm));
  bevelTint = mix(bevelTint, bevelTint * (0.80 + 0.42 * edgeIridescence), filmShift * 0.42);
  vec3 bevelCol = bevelTint * bevelGlow * 0.60;

  vec3 rawColor = (bodyColor + metalReflect + crispSpec + specHighlights + bevelCol) * grooveShade;
  rawColor *= uTint;
  rawColor *= uIntensity;

  vec3 color = tonemapAndGamma(rawColor, uGray, 0.80, gl_FragCoord.xy);

  // Physical SDF drop shadow evaluated opposite pointer light direction
  float shAlpha = 0.0;
  if (uShadowDepth > 0.01) {
    vec2 shOffPx = vec2(1.6 - uPointerNorm.x * 1.9, 2.5 - uPointerNorm.y * 1.7) * uShadowDepth * strokeScale;
    float dSh = sampleGlyphSdf(sdfUv - shOffPx / max(uSize, vec2(1.0)));
    float shBlur = (2.8 + uShadowDepth * 3.8) * strokeScale;
    shAlpha =
      (1.0 - smoothstep(-shBlur * 0.35, shBlur, dSh)) *
      clamp(0.44 + uShadowDepth * 0.24, 0.0, 0.86) *
      cardCov *
      clamp(uKanjiAlpha, 0.0, 1.0);
  }

  float outAlpha = coverage + shAlpha * (1.0 - coverage);
  vec3 outPremul = color * coverage + vec3(0.005, 0.006, 0.012) * shAlpha * (1.0 - coverage);
  fragColor = vec4(outPremul, outAlpha);
}`;

// =============================================================================
// VARIANT 2: REACT BITS `ReflectiveCard` STROKE-FOLLOWING KANJI ENGINE
// Loyal to @react-bits/ReflectiveCard-TS-CSS (saved in src/vendor/react-bits/
// ReflectiveCard.reference.tsx): exact 2-pass anisotropic Gaussian blur (BLUR),
// Catmull-Rom cubic B-spline sampleEnv(), SWEEP=(0.5,0.86) softbox(), room(),
// gradientNoise warp, 3-octave brushed grain, pointer glare, and 0.7 shoulder,
// upgraded to follow every Kanji brushstroke via exact subpixel Euclidean SDF!
// =============================================================================
export const RC_CAPTURE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBaseTex;
uniform float uHasBaseTex;
uniform float uHasSolarisFuse;
uniform float uCelestialAmt;
uniform vec3 uSolarisSrgb;
uniform vec3 uRb1Srgb;
uniform vec3 uRb2Srgb;
uniform vec3 uRb3Srgb;
uniform vec3 uAccentSrgb;
uniform vec3 uSecondarySrgb;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 sampleSource(vec2 uv) {
  if (uCelestialAmt > 0.01) {
    float diag = clamp(uv.x * 0.65 + (1.0 - uv.y) * 0.55, 0.0, 1.0);
    vec3 rb = diag < 0.5
      ? mix(uRb1Srgb, uRb2Srgb, diag * 2.0)
      : mix(uRb2Srgb, uRb3Srgb, (diag - 0.5) * 2.0);
    if (uHasBaseTex > 0.5) {
      vec3 base = texture(uBaseTex, clamp(uv, vec2(0.01), vec2(0.99))).rgb;
      return mix(base, rb, clamp(uCelestialAmt, 0.0, 1.0));
    }
    return rb;
  }
  if (uHasSolarisFuse > 0.5) {
    float g = smoothstep(0.0, 1.0, uv.y * 0.7 + uv.x * 0.3);
    return mix(uSolarisSrgb * 0.55, min(vec3(1.0), uSolarisSrgb * 1.15), g);
  }
  if (uHasBaseTex > 0.5) {
    vec3 base = texture(uBaseTex, clamp(uv, vec2(0.01), vec2(0.99))).rgb;
    float lum = dot(base, LUMA);
    // Gentle floor from active stacked Aura palette so dark-center Auras still reflect rich color
    vec3 pal = mix(uSecondarySrgb, uAccentSrgb, clamp(uv.x * 0.6 + (1.0 - uv.y) * 0.5, 0.0, 1.0));
    return mix(pal * 0.45, base, smoothstep(0.04, 0.22, lum));
  }
  return vec3(0.0);
}

void main() {
  // Overscan UV centered around card [0..1]
  vec2 uv = (vUv - 0.5) * 1.2 + 0.5;
  vec3 col = sampleSource(uv);
  // 5-tap scene mean brightness matching React Bits CAPTURE auto-exposure channel
  vec3 m =
    pow(max(sampleSource(vec2(0.5, 0.5)), vec3(0.001)), vec3(2.2)) * 0.32 +
    pow(max(sampleSource(vec2(0.25, 0.25)), vec3(0.001)), vec3(2.2)) * 0.17 +
    pow(max(sampleSource(vec2(0.75, 0.25)), vec3(0.001)), vec3(2.2)) * 0.17 +
    pow(max(sampleSource(vec2(0.25, 0.75)), vec3(0.001)), vec3(2.2)) * 0.17 +
    pow(max(sampleSource(vec2(0.75, 0.75)), vec3(0.001)), vec3(2.2)) * 0.17;
  float mean = clamp(pow(max(dot(m, LUMA), 0.02), 1.0 / 2.2), 0.22, 0.92);
  fragColor = vec4(col, mean);
}`;

export const RC_BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
uniform vec2 uStep;
uniform float uSigma;
void main() {
  vec4 sum = texture(uTexture, vUv);
  if (uSigma < 0.35) {
    fragColor = sum;
    return;
  }
  float falloff = -0.5 / (uSigma * uSigma);
  int radius = int(min(ceil(uSigma * 2.8), 40.0));
  float total = 1.0;
  for (int i = 1; i <= 40; i++) {
    if (i > radius) break;
    float offset = float(i);
    float weight = exp(offset * offset * falloff);
    sum += (texture(uTexture, vUv + uStep * offset) + texture(uTexture, vUv - uStep * offset)) * weight;
    total += 2.0 * weight;
  }
  fragColor = sum / total;
}`;

export const REFLECTIVE_FONT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uEnv;
uniform vec2 uEnvSize;
uniform sampler2D uGlyphSdfTex;
uniform vec2 uSdfSize;
uniform float uSdfIsU8;
uniform float uSdfMaxRange;

uniform vec2 uSize;
uniform vec2 uCanvasSize;
uniform float uRadius;
uniform float uScale;
uniform mat3 uRotate;
uniform float uCapture;
uniform float uBlur;
uniform float uRough;
uniform float uMetal;
uniform vec3 uTint;
uniform float uGray;
uniform float uWarp;
uniform float uWarpScale;
uniform float uShine;
uniform float uBevel;
uniform float uGlare;
uniform float uAntialias;
uniform vec2 uPointer;
uniform vec2 uPointerNorm;
uniform float uTheme;
uniform float uIntensity;
uniform float uDrift;
uniform float uDriftActive;
uniform float uShadowDepth;
uniform float uKanjiAlpha;

const float VIEW = ${VIEW_DISTANCE.toFixed(1)};
const float OVERSCAN = 1.20;
const float CONTENT = 46.0;
const vec2 RC_SWEEP = vec2(0.5, 0.86);
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy) * 2.0 - 1.0;
}

vec3 gradientNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = hash2(i);
  vec2 gb = hash2(i + vec2(1.0, 0.0));
  vec2 gc = hash2(i + vec2(0.0, 1.0));
  vec2 gd = hash2(i + vec2(1.0, 1.0));
  float va = dot(ga, f);
  float vb = dot(gb, f - vec2(1.0, 0.0));
  float vc = dot(gc, f - vec2(0.0, 1.0));
  float vd = dot(gd, f - vec2(1.0, 1.0));
  float k = va - vb - vc + vd;
  float value = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k;
  vec2 slope = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2(vb, vc) - va);
  return vec3(value, slope);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float erfApprox(float x) {
  float x2 = x * x;
  return sign(x) * sqrt(1.0 - exp(-x2 * (1.2732395 + 0.147 * x2) / (1.0 + 0.147 * x2)));
}

float band(float x, float halfWidth, float sigma) {
  float s = 1.4142136 * max(sigma, 0.0001);
  return 0.5 * (erfApprox((x + halfWidth) / s) - erfApprox((x - halfWidth) / s));
}

float strip(vec2 q, vec2 center, vec2 dir, float halfWidth, vec2 sigma) {
  vec2 normal = vec2(-dir.y, dir.x);
  return band(dot(q - center, normal), halfWidth, length(sigma * normal));
}

float softbox(vec2 q, vec2 sigma) {
  float key = strip(q, vec2(-0.1, -0.16), normalize(RC_SWEEP), 0.022, sigma + 0.018);
  float top = band(q.y + 0.6, 0.12, sigma.y + 0.05);
  float side = band(q.x - 0.46, 0.05, sigma.x + 0.05);
  return key + top * 0.8 + side * 0.35;
}

float room(vec2 q, vec2 sigma) {
  float fall = smoothstep(-0.55, 0.5, q.y);
  float flag = strip(q, vec2(0.24, -0.02), normalize(RC_SWEEP), 0.09, sigma + 0.08);
  return mix(0.85, 0.12, fall) * (1.0 - 0.6 * flag);
}

// Verbatim React Bits 4x4 cubic B-spline environment sampler
vec4 sampleEnv(vec2 uv) {
  vec2 st = uv * uEnvSize - 0.5;
  vec2 i = floor(st);
  vec2 f = st - i;
  vec2 f2 = f * f;
  vec2 f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1;
  vec2 g1 = w2 + w3;
  vec2 c0 = (i + 0.5 + w1 / g0 - 1.0) / uEnvSize;
  vec2 c1 = (i + 0.5 + w3 / g1 + 1.0) / uEnvSize;
  vec4 a = texture(uEnv, c0) * g0.x + texture(uEnv, vec2(c1.x, c0.y)) * g1.x;
  vec4 b = texture(uEnv, vec2(c0.x, c1.y)) * g0.x + texture(uEnv, c1) * g1.x;
  return a * g0.y + b * g1.y;
}

vec3 toLinear(vec3 c) {
  return pow(max(c, 0.0), vec3(2.2));
}

float sampleGlyphSdf(vec2 uv) {
  vec2 clamped = clamp(uv, vec2(0.0), vec2(1.0));
  float raw = texture(uGlyphSdfTex, clamped).r;
  float d = uSdfIsU8 > 0.5 ? (raw - 0.5) * 2.0 * uSdfMaxRange : raw;
  vec2 oob = max(vec2(0.0), max(-uv, uv - vec2(1.0))) * uSize;
  return d + length(oob);
}

void main() {
  vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * uCanvasSize;
  vec2 cardUv = vec2(p.x / uSize.x + 0.5, 0.5 - p.y / uSize.y);
  vec2 sdfUv = vec2(cardUv.x, 1.0 - cardUv.y);

  // Card rounded-rect mask so drop shadow never bleeds past the frame
  vec2 halfSize = uSize * 0.5;
  float r = clamp(uRadius, 0.0, min(halfSize.x, halfSize.y));
  vec2 cCorner = abs(p) - halfSize + r;
  float dCard = length(max(cCorner, 0.0)) + min(max(cCorner.x, cCorner.y), 0.0) - r;
  float cardCov = 1.0 - smoothstep(-0.75, 0.75, dCard);

  // Kanji stroke signed distance (negative inside strokes, 0 on contour, positive outside)
  float d = sampleGlyphSdf(sdfUv);

  // Analytic fwidth(d) SDF edge smoothing (upgraded over raw 0.5 - d * uScale)
  float aaMult = clamp(uAntialias, 0.5, 4.0);
  float edgeAa = max(fwidth(d) * (0.65 * aaMult), (0.55 * aaMult) / max(uScale, 1.0));
  float coverage = (1.0 - smoothstep(-edgeAa, edgeAa, d)) * cardCov * clamp(uKanjiAlpha, 0.0, 1.0);

  // Stroke-following 3D normal via 4-tap central finite differences on Euclidean SDF
  vec2 texelStep = 1.15 / max(uSdfSize, vec2(1.0));
  float dR = sampleGlyphSdf(sdfUv + vec2(texelStep.x, 0.0));
  float dL = sampleGlyphSdf(sdfUv - vec2(texelStep.x, 0.0));
  float dD = sampleGlyphSdf(sdfUv + vec2(0.0, texelStep.y));
  float dU = sampleGlyphSdf(sdfUv - vec2(0.0, texelStep.y));
  vec2 grad = vec2(dR - dL, dD - dU);
  float gradLen = length(grad);
  float texelCardPx = 1.15 * (uSize.x / max(uSdfSize.x, 1.0));
  // Smooth centerline dome across thin calligraphic strokes (zero ridge pinch)
  float ridgeFade = smoothstep(0.0, texelCardPx * 0.95, gradLen);
  vec2 outward = (grad / max(gradLen, 1e-4)) * ridgeFade;

  // Loyal React Bits chamfer formula following every kanji brushstroke
  float strokeScale = clamp(uSize.x / 264.0, 0.36, 1.5);
  float innerDist = max(0.0, -d);
  float chamferWidth = max(0.0, uBevel * 0.62 * strokeScale);
  float chamfer = chamferWidth > 0.01 ? 1.0 - smoothstep(0.0, chamferWidth, innerDist) : 0.0;
  // Crisp outer machined lip translating React Bits .reflective-card__rim onto kanji strokes
  float outerLip =
    (1.0 - smoothstep(0.18 * strokeScale, (1.15 + 0.22 * aaMult) * strokeScale, innerDist)) *
    smoothstep(0.0, 0.2, chamferWidth);
  vec2 slope = outward * (chamfer * 1.18 + outerLip * 0.34);

  // Loyal React Bits liquid gradient-noise warp (with optional gentle ambient drift)
  vec2 wp = p / (220.0 * max(0.2, uWarpScale));
  vec2 driftOff = vec2(uDrift * 0.09, -uDrift * 0.06) * uDriftActive;
  vec3 w1 = gradientNoise(wp + driftOff);
  vec3 w2 = gradientNoise(wp * 2.07 + 13.7 - driftOff * 0.7);
  vec2 ripple = (w1.yz + w2.yz * 0.5) * uWarp;
  slope += ripple * 0.022;

  // Loyal React Bits 3-octave anisotropic horizontal brushed grain
  float grain =
    valueNoise(vec2(p.x * 0.008, p.y * 0.55)) * 0.45 +
    valueNoise(vec2(p.x * 0.019 + 3.7, p.y * 0.23)) * 0.35 +
    valueNoise(vec2(p.x * 0.004 + 9.2, p.y * 0.09)) * 0.2;
  float brush = uRough * uRough;
  slope.y += (grain - 0.5) * brush * 0.016;

  // Loyal React Bits 3D tilt-aware reflection ray
  vec3 normal = uRotate * normalize(vec3(slope, 1.0));
  vec3 position = uRotate * vec3(p, 0.0);
  vec3 view = normalize(position - vec3(0.0, 0.0, VIEW));
  vec3 bounce = reflect(view, normal);
  vec2 q = bounce.xy / max(bounce.z, 0.2);

  // Loyal React Bits analytic reflection footprint & roughness sigma
  vec2 footprint = fwidth(q);
  vec2 sigma = sqrt(vec2(uBlur / VIEW) * vec2(uBlur / VIEW) + footprint * footprint * 0.5);
  sigma += vec2(0.004, 0.05) * uRough;

  // Loyal React Bits bicubic blurred environment capture (reflects stacked Auras!)
  vec2 shift = clamp((q - p / VIEW) * CONTENT + ripple * 10.0, -uSize, uSize);
  vec2 cp = (p + shift) / (uSize * OVERSCAN);
  vec4 reflected = uCapture > 0.005 ? sampleEnv(vec2(0.5 + cp.x, 0.5 - cp.y)) : vec4(0.0, 0.0, 0.0, 1.0);
  vec3 captured = toLinear(reflected.rgb) * (0.5 / max(pow(reflected.a, 2.2), 0.04));
  captured = mix(vec3(dot(captured, LUMA)), captured, 1.0 - clamp(uGray, 0.0, 1.0));
  captured = pow(max(captured * 1.2, 0.0), vec3(mix(2.0, 1.5, uTheme)));

  vec2 qSweep = q + vec2(sin(uDrift * 0.55) * 0.08, cos(uDrift * 0.42) * 0.05) * uDriftActive;
  vec3 scene = mix(vec3(room(qSweep, sigma)), captured, clamp(uCapture, 0.0, 1.0) * (1.0 - chamfer * 0.62) * mix(1.0, 0.6, uTheme));
  scene *= 1.0 + (grain - 0.5) * brush * 0.3;

  // Loyal React Bits pointer-tracked specular glare + diagonal SWEEP softbox
  vec2 toPointer = (uPointer - p) / (120.0 + uBlur * 4.0);
  vec2 spread = toPointer * vec2(1.0, 1.0 / (1.0 + 2.5 * uRough));
  float reach = dot(spread, spread);
  float glint = max(1.0 + 3.0 * dot(slope, toPointer), 0.0);
  float glare = (exp(-reach * 1.6) + exp(-reach * 0.35) * 0.15) * glint * uGlare * (1.0 + 0.8 * (grain - 0.5) * brush);
  float highlight = (softbox(qSweep, sigma) * uShine + glare) * mix(0.4, 1.0, uMetal);

  // Stroke-following machined specular rim (faithful .reflective-card__rim on kanji geometry!)
  vec2 lightVec = uPointer + vec2(-halfSize.x * 0.30, -halfSize.y * 0.40);
  vec2 lightDir = lightVec / max(length(lightVec), 0.001);
  float rimDir = 0.28 + 0.72 * max(0.0, dot(outward, lightDir));
  float rimOpp = 0.26 * max(0.0, dot(outward, -lightDir));
  float strokeRim = (outerLip * (0.28 + 0.34 * rimDir + 0.18 * rimOpp) + chamfer * chamfer * 0.18 * (rimDir + rimOpp)) * mix(0.35, 1.0, uMetal);

  // Loyal React Bits dark & light material equations + Kanji stroke legibility
  vec3 dark = vec3(0.012, 0.012, 0.016) + uTint * (scene * 0.14 * uMetal + highlight * 0.42 + strokeRim);
  vec3 light = uTint * (vec3(0.83, 0.83, 0.85) * (1.0 - 0.45 * uMetal * (1.0 - clamp(scene, 0.0, 1.0))) + highlight * 0.35 + outerLip * 0.10 * rimDir);
  vec3 color = mix(dark, light, uTheme) * uIntensity;

  // Apply Grayscale consistently when tint or reflected Aura color is present
  float lumaC = dot(color, LUMA);
  color = mix(color, vec3(lumaC), clamp(uGray, 0.0, 1.0));

  // Verbatim React Bits 0.7 filmic shoulder + 1/2.2 gamma + 1/255 dither!
  color = max(color, vec3(0.0));
  color = min(color, 0.7) + 0.3 * (1.0 - exp(-max(color - 0.7, 0.0) / 0.3));
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  color = clamp(color, 0.0, 1.0);

  // Physical SDF drop shadow evaluated beneath the smoked titanium strokes
  float shAlpha = 0.0;
  if (uShadowDepth > 0.01) {
    vec2 shOffPx = vec2(1.6 - uPointerNorm.x * 1.9, 2.5 - uPointerNorm.y * 1.7) * uShadowDepth * strokeScale;
    float dSh = sampleGlyphSdf(sdfUv - shOffPx / max(uSize, vec2(1.0)));
    float shBlur = (2.8 + uShadowDepth * 3.8) * strokeScale;
    shAlpha =
      (1.0 - smoothstep(-shBlur * 0.35, shBlur, dSh)) *
      clamp(0.44 + uShadowDepth * 0.24, 0.0, 0.86) *
      cardCov *
      clamp(uKanjiAlpha, 0.0, 1.0);
  }

  float outAlpha = coverage + shAlpha * (1.0 - coverage);
  vec3 outPremul = color * coverage + vec3(0.005, 0.006, 0.012) * shAlpha * (1.0 - coverage);
  fragColor = vec4(outPremul, outAlpha);
}`;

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

export interface MercuryReflectivePlateCanvasProps {
  width: number;
  height: number;
  borderRadius: number;
  tier: EvolutionTier;
  char?: string;
  fontParams?: MercuryFontParams | null;
  celestialTier?: number;
  rainbowSpeed?: number;
  solarisFuseColor?: readonly [number, number, number] | null;
  accentColor?: readonly [number, number, number];
  secondaryColor?: readonly [number, number, number];
  materialMode?: MercuryMaterialMode; // 'anodized' | 'bevel_only' | 'legacy_overlay'
  baseColorCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  baseColorVersionRef?: React.MutableRefObject<number>;
  hasBaseColor?: boolean;
  intensity?: number; // 0..3.0
  speed?: number; // 0..3.0 (ambient glint drift)
  tintColor?: readonly [number, number, number]; // sRGB 0..1
  metalness?: number; // 0..1
  roughness?: number; // 0..1
  blurStrength?: number; // 0..40
  grayscale?: number; // 0..1
  warp?: number; // 0..2
  warpScale?: number; // 0.2..4
  shine?: number; // 0..3
  bevel?: number; // 0..16
  glare?: number; // 0..1
  antialiasing?: number; // 0.5..4.0 (SDF edge & corner bevel AA multiplier)
  tiltStrengthDeg?: number; // global 0..25 deg
  stacked?: boolean; // true when layered with another Aura (used by legacy_overlay mode)
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  compact?: boolean;
  bypassPoolLimit?: boolean;
  plateZIndex?: number;
  fontZIndex?: number;
  plateCanvasElRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  onAvailabilityChange?: (available: boolean) => void;
}

export const MercuryReflectivePlateCanvas: React.FC<MercuryReflectivePlateCanvasProps> = ({
  width,
  height,
  borderRadius,
  tier,
  char = '極',
  fontParams = null,
  celestialTier = 0,
  rainbowSpeed = 1.0,
  solarisFuseColor = null,
  accentColor = [0.78, 0.84, 0.94],
  secondaryColor = [0.58, 0.68, 0.82],
  materialMode = 'anodized',
  baseColorCanvasRef,
  baseColorVersionRef,
  hasBaseColor = false,
  intensity = 1.0,
  speed = 1.0,
  tintColor = [1, 1, 1],
  metalness = 1.0,
  roughness = 0.22,
  blurStrength = 6,
  grayscale = 0.0,
  warp = 0.45,
  warpScale = 1.8,
  shine = 1.15,
  bevel = 9.5,
  glare = 0.55,
  antialiasing = 2.0,
  tiltStrengthDeg = 12,
  stacked = false,
  pointerRef,
  compact = false,
  bypassPoolLimit = false,
  plateZIndex,
  fontZIndex,
  plateCanvasElRef,
  onAvailabilityChange,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const fontOutCanvasRef = useRef<HTMLCanvasElement>(null);
  const fontEpochRef = useRef(0);
  const onAvailabilityRef = useRef(onAvailabilityChange);
  onAvailabilityRef.current = onAvailabilityChange;

  const propsRef = useRef({
    borderRadius,
    tier,
    char,
    fontParams,
    celestialTier,
    rainbowSpeed,
    solarisFuseColor,
    accentColor,
    secondaryColor,
    materialMode,
    hasBaseColor,
    intensity,
    speed,
    tintColor,
    metalness,
    roughness,
    blurStrength,
    grayscale,
    warp,
    warpScale,
    shine,
    bevel,
    glare,
    antialiasing,
    tiltStrengthDeg,
    stacked,
  });
  propsRef.current = {
    borderRadius,
    tier,
    char,
    fontParams,
    celestialTier,
    rainbowSpeed,
    solarisFuseColor,
    accentColor,
    secondaryColor,
    materialMode,
    hasBaseColor,
    intensity,
    speed,
    tintColor,
    metalness,
    roughness,
    blurStrength,
    grayscale,
    warp,
    warpScale,
    shine,
    bevel,
    glare,
    antialiasing,
    tiltStrengthDeg,
    stacked,
  };

  const [unavailable, setUnavailable] = useState(false);

  // Refresh glyph SDF automatically once Shippori Mincho / Noto Serif JP finishes loading
  useEffect(() => {
    let cancelled = false;
    if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) {
          fontEpochRef.current += 1;
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const canvasW = width + CANVAS_PAD * 2;
  const canvasH = height + CANVAS_PAD * 2;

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
      if (plateCanvasElRef) plateCanvasElRef.current = null;
      if (fontOutCanvasRef.current) {
        const fCtx = fontOutCanvasRef.current.getContext('2d');
        fCtx?.clearRect(0, 0, fontOutCanvasRef.current.width, fontOutCanvasRef.current.height);
      }
      releaseSlot?.();
      releaseSlot = null;
      if (triggerFallback) {
        setUnavailable(true);
        onAvailabilityRef.current?.(false);
      }
    };

    const priority = !compact && bypassPoolLimit ? 'hero' : compact ? 'compact' : 'normal';
    releaseSlot = acquireAuraWebglSlot('mercury', priority, () => teardown(true));
    if (!releaseSlot) {
      setUnavailable(true);
      onAvailabilityRef.current?.(false);
      return;
    }

    cv = document.createElement('canvas');
    cv.style.width = '100%';
    cv.style.height = '100%';
    cv.style.display = 'block';
    cv.style.pointerEvents = 'none';
    cv.addEventListener('webglcontextlost', onContextLost, false);
    host.replaceChildren(cv);
    if (plateCanvasElRef) plateCanvasElRef.current = cv;

    gl = cv.getContext('webgl2', {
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

    setUnavailable(false);
    onAvailabilityRef.current?.(true);

    // Supersampled backing resolution (3x-4x hero, 2x-3x compact) shared identically by Bezel AND Kanji!
    const baseDpr = window.devicePixelRatio || 1;
    const dpr = Math.min(compact ? 3.0 : 4.0, Math.max(compact ? 2.0 : 3.0, baseDpr * 2.0));
    const bw = Math.max(4, Math.round(canvasW * dpr));
    const bh = Math.max(4, Math.round(canvasH * dpr));
    cv.width = bw;
    cv.height = bh;

    const fontOutCv = fontOutCanvasRef.current;
    const fontCtx = fontOutCv ? fontOutCv.getContext('2d') : null;
    if (fontOutCv) {
      fontOutCv.width = bw;
      fontOutCv.height = bh;
    }

    let plateProg: WebGLProgram;
    let fontProg: WebGLProgram;
    let rcCaptureProg: WebGLProgram;
    let rcBlurProg: WebGLProgram;
    let rcFontProg: WebGLProgram;
    try {
      plateProg = linkProgram(gl, PLATE_FRAG);
      fontProg = linkProgram(gl, FONT_FRAG);
      rcCaptureProg = linkProgram(gl, RC_CAPTURE_FRAG);
      rcBlurProg = linkProgram(gl, RC_BLUR_FRAG);
      rcFontProg = linkProgram(gl, REFLECTIVE_FONT_FRAG);
    } catch (err) {
      console.warn('[MercuryReflectivePlateCanvas] shader init failed:', err);
      teardown(true);
      return;
    }

    // Lightweight FBO helper for React Bits 2-pass anisotropic Gaussian blur (allocated lazily!)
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

    // Texture unit 1: Exact subpixel Euclidean Signed Distance Field for the active kanji glyph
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

    const uPlate = {
      baseTex: gl.getUniformLocation(plateProg, 'uBaseTex'),
      hasBaseTex: gl.getUniformLocation(plateProg, 'uHasBaseTex'),
      materialMode: gl.getUniformLocation(plateProg, 'uMaterialMode'),
      tier: gl.getUniformLocation(plateProg, 'uTier'),
      size: gl.getUniformLocation(plateProg, 'uSize'),
      canvasSize: gl.getUniformLocation(plateProg, 'uCanvasSize'),
      radius: gl.getUniformLocation(plateProg, 'uRadius'),
      scale: gl.getUniformLocation(plateProg, 'uScale'),
      rotate: gl.getUniformLocation(plateProg, 'uRotate'),
      blur: gl.getUniformLocation(plateProg, 'uBlur'),
      rough: gl.getUniformLocation(plateProg, 'uRough'),
      metal: gl.getUniformLocation(plateProg, 'uMetal'),
      tint: gl.getUniformLocation(plateProg, 'uTint'),
      gray: gl.getUniformLocation(plateProg, 'uGray'),
      warp: gl.getUniformLocation(plateProg, 'uWarp'),
      warpScale: gl.getUniformLocation(plateProg, 'uWarpScale'),
      shine: gl.getUniformLocation(plateProg, 'uShine'),
      bevel: gl.getUniformLocation(plateProg, 'uBevel'),
      glare: gl.getUniformLocation(plateProg, 'uGlare'),
      antialias: gl.getUniformLocation(plateProg, 'uAntialias'),
      pointer: gl.getUniformLocation(plateProg, 'uPointer'),
      tierScale: gl.getUniformLocation(plateProg, 'uTierScale'),
      intensity: gl.getUniformLocation(plateProg, 'uIntensity'),
      drift: gl.getUniformLocation(plateProg, 'uDrift'),
      blendMode: gl.getUniformLocation(plateProg, 'uBlendMode'),
    };

    const uFont = {
      baseTex: gl.getUniformLocation(fontProg, 'uBaseTex'),
      glyphSdfTex: gl.getUniformLocation(fontProg, 'uGlyphSdfTex'),
      sdfSize: gl.getUniformLocation(fontProg, 'uSdfSize'),
      sdfIsU8: gl.getUniformLocation(fontProg, 'uSdfIsU8'),
      sdfMaxRange: gl.getUniformLocation(fontProg, 'uSdfMaxRange'),
      hasBaseTex: gl.getUniformLocation(fontProg, 'uHasBaseTex'),
      hasSolarisFuse: gl.getUniformLocation(fontProg, 'uHasSolarisFuse'),
      celestialAmt: gl.getUniformLocation(fontProg, 'uCelestialAmt'),
      accentLin: gl.getUniformLocation(fontProg, 'uAccentLin'),
      secondaryLin: gl.getUniformLocation(fontProg, 'uSecondaryLin'),
      solarisLin: gl.getUniformLocation(fontProg, 'uSolarisLin'),
      rb1Lin: gl.getUniformLocation(fontProg, 'uRb1Lin'),
      rb2Lin: gl.getUniformLocation(fontProg, 'uRb2Lin'),
      rb3Lin: gl.getUniformLocation(fontProg, 'uRb3Lin'),
      auraBlend: gl.getUniformLocation(fontProg, 'uAuraBlend'),
      shadowDepth: gl.getUniformLocation(fontProg, 'uShadowDepth'),
      kanjiAlpha: gl.getUniformLocation(fontProg, 'uKanjiAlpha'),
      tier: gl.getUniformLocation(fontProg, 'uTier'),
      size: gl.getUniformLocation(fontProg, 'uSize'),
      canvasSize: gl.getUniformLocation(fontProg, 'uCanvasSize'),
      radius: gl.getUniformLocation(fontProg, 'uRadius'),
      scale: gl.getUniformLocation(fontProg, 'uScale'),
      rotate: gl.getUniformLocation(fontProg, 'uRotate'),
      blur: gl.getUniformLocation(fontProg, 'uBlur'),
      rough: gl.getUniformLocation(fontProg, 'uRough'),
      metal: gl.getUniformLocation(fontProg, 'uMetal'),
      tint: gl.getUniformLocation(fontProg, 'uTint'),
      gray: gl.getUniformLocation(fontProg, 'uGray'),
      warp: gl.getUniformLocation(fontProg, 'uWarp'),
      warpScale: gl.getUniformLocation(fontProg, 'uWarpScale'),
      shine: gl.getUniformLocation(fontProg, 'uShine'),
      bevel: gl.getUniformLocation(fontProg, 'uBevel'),
      glare: gl.getUniformLocation(fontProg, 'uGlare'),
      antialias: gl.getUniformLocation(fontProg, 'uAntialias'),
      pointer: gl.getUniformLocation(fontProg, 'uPointer'),
      pointerNorm: gl.getUniformLocation(fontProg, 'uPointerNorm'),
      intensity: gl.getUniformLocation(fontProg, 'uIntensity'),
      drift: gl.getUniformLocation(fontProg, 'uDrift'),
    };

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
    let drift = 0;
    let fontDrift = 0;
    let celestialPhase = 0;
    let uploadedBaseVer = -1;
    let hasUploadedBase = false;
    let uploadedGlyphKey = '';
    let rcEnvCacheKey = '';
    let sdfW = 1;
    let sdfH = 1;
    let sdfIsU8 = 1.0;
    let sdfMaxRange = 28.0;
    let fontWasDrawn = false;
    const FRAME_INTERVAL = compact ? 45 : 16;

    const uploadGlyphSdf = (charStr: string, epoch: number) => {
      if (!gl || gl.isContextLost()) return;
      const sdf = getGlyphSdf(charStr, width, height, epoch);
      sdfW = sdf.width;
      sdfH = sdf.height;
      sdfMaxRange = sdf.maxRangePx;

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, glyphSdfTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

      // Clear any previous GL error before testing core WebGL2 R16F float upload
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
      uploadedGlyphKey = `${charStr}|${epoch}`;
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
      gl.deleteProgram(plateProg);
      gl.deleteProgram(fontProg);
      gl.deleteProgram(rcCaptureProg);
      gl.deleteProgram(rcBlurProg);
      gl.deleteProgram(rcFontProg);
    };

    const tick = (now: number) => {
      if (disposed || !gl || !cv || gl.isContextLost()) return;
      rafId = requestAnimationFrame(tick);
      if (now - lastDraw < FRAME_INTERVAL) return;
      const dt = Math.min(0.05, Math.max(0.0, (now - lastTs) / 1000));
      lastTs = now;
      lastDraw = now;

      const p = propsRef.current;
      const modeVal =
        p.materialMode === 'bevel_only' ? 2.0 : p.materialMode === 'anodized' ? 1.0 : 0.0;
      const fp = p.fontParams;
      const fontActive = Boolean(fp && fp.enabled && fp.intensity > 0.01 && fontCtx);

      // Upload spatial stacked-Aura mesh canvas whenever its version advances
      const needsBaseTex =
        p.hasBaseColor &&
        baseColorCanvasRef?.current &&
        (modeVal > 0.5 || (fontActive && (fp?.auraBlend ?? 0.75) > 0.01));
      if (needsBaseTex && baseColorCanvasRef?.current) {
        const curVer = baseColorVersionRef?.current ?? 0;
        if (curVer !== uploadedBaseVer || !hasUploadedBase) {
          const srcCv = baseColorCanvasRef.current;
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

      drift += dt * Math.max(0, p.speed) * 0.65;
      fontDrift += dt * Math.max(0, fp ? fp.speed : p.speed) * 0.65;
      celestialPhase += dt * 1.15;

      const ptr = pointerRef.current;
      const tx = ptr.active ? ptr.x : Math.sin(drift * 0.72) * 0.45;
      const ty = ptr.active ? ptr.y : Math.cos(drift * 0.51) * 0.36;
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
      const clampedTier = Math.max(1, Math.min(5, p.tier));
      const ptrX = curX * width * 0.5;
      const ptrY = curY * height * 0.5;

      gl.viewport(0, 0, bw, bh);
      gl.bindVertexArray(vao);

      // =======================================================================
      // PASS 1: WEBGL2 METALLIC KANJI FONT
      //   - 'neon_metal' (default): Unified studio chrome engine (FONT_FRAG)
      //   - 'reflective_card': Loyal React Bits ReflectiveCard stroke engine
      //     (RC_CAPTURE_FRAG -> 2-pass RC_BLUR_FRAG -> REFLECTIVE_FONT_FRAG)
      // Blitted synchronously to zIndex:4 display canvas (ZERO extra WebGL2 ctx)
      // =======================================================================
      if (fontActive && fp && fontCtx) {
        const wantGlyphKey = `${p.char || '極'}|${fontEpochRef.current}`;
        if (uploadedGlyphKey !== wantGlyphKey) {
          uploadGlyphSdf(p.char || '極', fontEpochRef.current);
        }

        const rawFontTint = hexToLinearRgb(fp.tintHex);
        const fTintStr = Math.max(0, Math.min(1, fp.tintStrength));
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

        const isReflectiveCardEngine = fp.fontEngine === 'reflective_card';

        if (isReflectiveCardEngine) {
          const sol = p.solarisFuseColor;
          const hasCaptureSource =
            celAmt > 0.01 || Boolean(sol) || (p.hasBaseColor && hasUploadedBase);
          const captureAmt = hasCaptureSource ? Math.max(0, Math.min(1, fp.auraBlend ?? 0.75)) : 0;

          if (captureAmt > 0.005) {
            // Exact React Bits envScale & 2-pass anisotropic Gaussian blur (cached when static!)
            const envScale = Math.max(0.12, Math.min(scaleRatio, 2.5 / Math.max(fp.blurStrength, 0.01)));
            const envW = Math.max(8, Math.ceil(width * 1.2 * envScale));
            const envH = Math.max(8, Math.ceil(height * 1.2 * envScale));
            const nextEnvKey = `${envW}x${envH}|${fp.blurStrength.toFixed(1)}|${fp.roughness.toFixed(2)}|${uploadedBaseVer}|${sol ? sol.join(',') : ''}|${celAmt > 0.01 ? Math.round(rbHue / 4) : 0}`;

            if (rcEnvCacheKey !== nextEnvKey) {
              allocateRcTarget(rcCaptureTgt, envW, envH);
              allocateRcTarget(rcBlurXTgt, envW, envH);
              allocateRcTarget(rcBlurYTgt, envW, envH);

              const toSrgb = (lin: number) => Math.pow(Math.max(0, lin), 1 / 2.2);

              // Sub-pass 1a: Capture stacked Aura / Celestial / Solaris environment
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

              // Sub-pass 1b: Horizontal Gaussian blur (exact React Bits uSigma = blur * envScale)
              gl.bindFramebuffer(gl.FRAMEBUFFER, rcBlurXTgt.fb);
              gl.viewport(0, 0, envW, envH);
              gl.useProgram(rcBlurProg);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, rcCaptureTgt.tex);
              gl.uniform1i(uRcBlur.texture, 0);
              gl.uniform2f(uRcBlur.step, 1 / envW, 0);
              gl.uniform1f(uRcBlur.sigma, fp.blurStrength * envScale);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);

              // Sub-pass 1c: Vertical anisotropic brushed blur (exact React Bits formula!)
              gl.bindFramebuffer(gl.FRAMEBUFFER, rcBlurYTgt.fb);
              gl.viewport(0, 0, envW, envH);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, rcBlurXTgt.tex);
              gl.uniform1i(uRcBlur.texture, 0);
              gl.uniform2f(uRcBlur.step, 0, 1 / envH);
              gl.uniform1f(
                uRcBlur.sigma,
                (fp.blurStrength * (1 + 1.5 * fp.roughness) + 10 * fp.roughness) * envScale
              );
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);

              gl.bindFramebuffer(gl.FRAMEBUFFER, null);
              rcEnvCacheKey = nextEnvKey;
            }
          }

          // Sub-pass 1d: Render loyal React Bits ReflectiveCard shader along Kanji SDF strokes!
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
          gl.uniform2f(uRcFont.size, width, height);
          gl.uniform2f(uRcFont.canvasSize, canvasW, canvasH);
          gl.uniform1f(uRcFont.radius, p.borderRadius);
          gl.uniform1f(uRcFont.scale, scaleRatio);
          gl.uniformMatrix3fv(uRcFont.rotate, false, rot);
          gl.uniform1f(uRcFont.capture, captureAmt);
          gl.uniform1f(uRcFont.blur, fp.blurStrength);
          gl.uniform1f(uRcFont.rough, fp.roughness);
          gl.uniform1f(uRcFont.metal, fp.metalness);
          gl.uniform3f(uRcFont.tint, fTintR, fTintG, fTintB);
          gl.uniform1f(uRcFont.gray, fp.grayscale);
          gl.uniform1f(uRcFont.warp, fp.warp);
          gl.uniform1f(uRcFont.warpScale, fp.warpScale);
          gl.uniform1f(uRcFont.shine, fp.shine);
          gl.uniform1f(uRcFont.bevel, fp.bevel);
          gl.uniform1f(uRcFont.glare, fp.glare * lightP);
          gl.uniform1f(uRcFont.antialias, fp.antialiasing);
          gl.uniform2f(uRcFont.pointer, ptrX, ptrY);
          gl.uniform2f(uRcFont.pointerNorm, curX, curY);
          gl.uniform1f(uRcFont.theme, fp.reflectiveTheme === 'light' ? 1.0 : 0.0);
          gl.uniform1f(uRcFont.intensity, fp.intensity);
          gl.uniform1f(uRcFont.drift, fontDrift);
          gl.uniform1f(uRcFont.driftActive, fp.speed > 0.01 ? 1.0 : 0.0);
          gl.uniform1f(uRcFont.shadowDepth, fp.shadowDepth ?? 0.6);
          gl.uniform1f(uRcFont.kanjiAlpha, 1.0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
        } else {
          // Variant 1: "Neon Metal" (existing unified WebGL2 studio engine — completely preserved!)
          const accLinR = Math.pow(Math.max(0, p.accentColor[0]), 2.2);
          const accLinG = Math.pow(Math.max(0, p.accentColor[1]), 2.2);
          const accLinB = Math.pow(Math.max(0, p.accentColor[2]), 2.2);
          const secLinR = Math.pow(Math.max(0, p.secondaryColor[0]), 2.2);
          const secLinG = Math.pow(Math.max(0, p.secondaryColor[1]), 2.2);
          const secLinB = Math.pow(Math.max(0, p.secondaryColor[2]), 2.2);

          const sol = p.solarisFuseColor;
          const solLinR = sol ? Math.pow(Math.max(0, sol[0]), 2.2) : 1;
          const solLinG = sol ? Math.pow(Math.max(0, sol[1]), 2.2) : 0.7;
          const solLinB = sol ? Math.pow(Math.max(0, sol[2]), 2.2) : 0.2;

          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(fontProg);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, baseTex);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, glyphSdfTex);

          gl.uniform1i(uFont.baseTex, 0);
          gl.uniform1i(uFont.glyphSdfTex, 1);
          gl.uniform2f(uFont.sdfSize, sdfW, sdfH);
          gl.uniform1f(uFont.sdfIsU8, sdfIsU8);
          gl.uniform1f(uFont.sdfMaxRange, sdfMaxRange);
          gl.uniform1f(uFont.hasBaseTex, p.hasBaseColor && hasUploadedBase ? 1.0 : 0.0);
          gl.uniform1f(uFont.hasSolarisFuse, sol ? 1.0 : 0.0);
          gl.uniform1f(uFont.celestialAmt, celAmt);
          gl.uniform3f(uFont.accentLin, accLinR, accLinG, accLinB);
          gl.uniform3f(uFont.secondaryLin, secLinR, secLinG, secLinB);
          gl.uniform3f(uFont.solarisLin, solLinR, solLinG, solLinB);
          gl.uniform3f(uFont.rb1Lin, rb1[0], rb1[1], rb1[2]);
          gl.uniform3f(uFont.rb2Lin, rb2[0], rb2[1], rb2[2]);
          gl.uniform3f(uFont.rb3Lin, rb3[0], rb3[1], rb3[2]);
          gl.uniform1f(uFont.auraBlend, fp.auraBlend ?? 0.75);
          gl.uniform1f(uFont.shadowDepth, fp.shadowDepth ?? 0.6);
          gl.uniform1f(uFont.kanjiAlpha, 1.0);
          gl.uniform1f(uFont.tier, clampedTier);
          gl.uniform2f(uFont.size, width, height);
          gl.uniform2f(uFont.canvasSize, canvasW, canvasH);
          gl.uniform1f(uFont.radius, p.borderRadius);
          gl.uniform1f(uFont.scale, scaleRatio);
          gl.uniformMatrix3fv(uFont.rotate, false, rot);
          gl.uniform1f(uFont.blur, fp.blurStrength);
          gl.uniform1f(uFont.rough, fp.roughness);
          gl.uniform1f(uFont.metal, fp.metalness);
          gl.uniform3f(uFont.tint, fTintR, fTintG, fTintB);
          gl.uniform1f(uFont.gray, fp.grayscale);
          gl.uniform1f(uFont.warp, fp.warp);
          gl.uniform1f(uFont.warpScale, fp.warpScale);
          gl.uniform1f(uFont.shine, fp.shine);
          gl.uniform1f(uFont.bevel, fp.bevel);
          gl.uniform1f(uFont.glare, fp.glare * lightP);
          gl.uniform1f(uFont.antialias, fp.antialiasing);
          gl.uniform2f(uFont.pointer, ptrX, ptrY);
          gl.uniform2f(uFont.pointerNorm, curX, curY);
          gl.uniform1f(uFont.intensity, fp.intensity);
          gl.uniform1f(uFont.drift, fontDrift);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
        }

        // Synchronous GPU-to-canvas blit into zIndex:4 layer before Pass 2 overwrites backbuffer
        fontCtx.clearRect(0, 0, bw, bh);
        fontCtx.drawImage(cv, 0, 0);
        fontWasDrawn = true;
      } else if (fontWasDrawn && fontCtx) {
        fontCtx.clearRect(0, 0, bw, bh);
        fontWasDrawn = false;
      }

      // =======================================================================
      // PASS 2: WEBGL2 REFLECTIVE PLATE & BEVEL (displayed in WebGL2 canvas)
      // =======================================================================
      const tierScale = [0, 0.55, 0.72, 0.88, 1.04, 1.22][p.tier] ?? 1.0;
      const linR = Math.pow(Math.max(0, p.tintColor[0]), 2.2);
      const linG = Math.pow(Math.max(0, p.tintColor[1]), 2.2);
      const linB = Math.pow(Math.max(0, p.tintColor[2]), 2.2);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(plateProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, baseTex);
      gl.uniform1i(uPlate.baseTex, 0);
      gl.uniform1f(uPlate.hasBaseTex, modeVal > 0.5 && p.hasBaseColor && hasUploadedBase ? 1.0 : 0.0);
      gl.uniform1f(uPlate.materialMode, modeVal);
      gl.uniform1f(uPlate.tier, clampedTier);
      gl.uniform2f(uPlate.size, width, height);
      gl.uniform2f(uPlate.canvasSize, canvasW, canvasH);
      gl.uniform1f(uPlate.radius, p.borderRadius);
      gl.uniform1f(uPlate.scale, scaleRatio);
      gl.uniformMatrix3fv(uPlate.rotate, false, rot);
      gl.uniform1f(uPlate.blur, p.blurStrength);
      gl.uniform1f(uPlate.rough, p.roughness);
      gl.uniform1f(uPlate.metal, p.metalness);
      gl.uniform3f(uPlate.tint, linR, linG, linB);
      gl.uniform1f(uPlate.gray, p.grayscale);
      gl.uniform1f(uPlate.warp, p.warp);
      gl.uniform1f(uPlate.warpScale, p.warpScale);
      gl.uniform1f(uPlate.shine, p.shine);
      gl.uniform1f(uPlate.bevel, p.bevel);
      gl.uniform1f(uPlate.glare, p.glare * lightP);
      gl.uniform1f(uPlate.antialias, p.antialiasing);
      gl.uniform2f(uPlate.pointer, ptrX, ptrY);
      gl.uniform1f(uPlate.tierScale, tierScale);
      gl.uniform1f(uPlate.intensity, p.intensity);
      gl.uniform1f(uPlate.drift, drift);
      gl.uniform1f(uPlate.blendMode, modeVal < 0.5 && p.stacked ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      teardown(false);
    };
  }, [
    width,
    height,
    canvasW,
    canvasH,
    compact,
    pointerRef,
    baseColorCanvasRef,
    baseColorVersionRef,
    bypassPoolLimit,
  ]);

  if (unavailable) return null;

  const useScreenBlend = materialMode === 'legacy_overlay' && stacked;

  return (
    <>
      {/* Pass 2 output: WebGL2 Plate & Bevel */}
      <div
        ref={hostRef}
        aria-hidden="true"
        data-aura-layer="mercury"
        data-layer-z={plateZIndex ?? (materialMode === 'bevel_only' ? 2 : 1)}
        style={{
          position: 'absolute',
          left: -CANVAS_PAD,
          top: -CANVAS_PAD,
          width: canvasW,
          height: canvasH,
          pointerEvents: 'none',
          mixBlendMode: useScreenBlend ? 'screen' : 'normal',
          zIndex: plateZIndex ?? (materialMode === 'bevel_only' ? 2 : 1),
        }}
      />
      {/* Pass 1 output: Unified WebGL2 Kanji Font blitted cleanly above particles & back-glow */}
      <canvas
        ref={fontOutCanvasRef}
        aria-hidden="true"
        data-aura-layer="mercury-font"
        data-layer-z={fontZIndex ?? 4}
        style={{
          position: 'absolute',
          left: -CANVAS_PAD,
          top: -CANVAS_PAD,
          width: canvasW,
          height: canvasH,
          pointerEvents: 'none',
          zIndex: fontZIndex ?? 4,
        }}
      />
    </>
  );
};
