import React, { useEffect, useRef, useState } from 'react';
import type { EvolutionTier } from '../../engine/auraEssencePrototype';
import {
  AETHER_MAX_FLARES,
  type AetherShardSpec,
  type AetherStarFlare,
  DEFAULT_AETHER_STATIC_SHARDS,
} from '../../engine/globalAuraConfigStore';
import {
  acquireAuraWebglSlot,
  releaseWebgl2ContextImmediately,
} from '../../utils/webglContextPool';

// =============================================================================
// AETHER — STATIC PRECISION-CUT OPTICAL CRYSTAL GLASS (glass-refract.txt)
// Implements the exact Snell's-law squircle-dome refraction & 3-channel RGB
// chromatic dispersion physics from glass-refract.txt in a multi-pass WebGL2
// ping-pong FBO pipeline:
//   - 100% STATIC crystal geometry (zero drift, zero bobbing, zero sliding).
//   - Exact `bendFromDepth(x)` squircle dome -> Snell bend vector + 3-channel
//     RGB displacement (`scale + aberration`, `scale`, `scale - aberration`).
//   - Back-to-front ping-pong FBO compositing so front shards refract BOTH
//     deeper crystal shards (even on pure black!) AND live stacked Auras.
//   - Precision-cut thin double-bevel edges, localized sapphire-blue / diamond-
//     white / champagne-gold spectral dispersion, pinpoint apex starbursts, and
//     gossamer clear smoked-glass interiors matching the T1-T5 reference.
// =============================================================================

const CANVAS_PAD = 4;

const VERT_SRC = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

// Pass 0: seed ping-pong FBO from live underlying Aura canvas (RGB, alpha=0 mask)
const SEED_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform vec2 uSize;
uniform vec2 uCanvasSize;

void main() {
  vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * uCanvasSize;
  vec2 cardUv = vec2(p.x / uSize.x + 0.5, 0.5 - p.y / uSize.y);
  vec2 clampedUv = clamp(cardUv, vec2(0.002), vec2(0.998));
  vec3 bg = texture(uTexture, clampedUv).rgb;
  // Store straight RGB in .rgb and crystal coverage mask (0.0 initially) in .a
  fragColor = vec4(bg, 0.0);
}`;

// Passes 1..N: composite ONE static cut-crystal shard using exact glass-refract.txt optics
const SHARD_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPrevFbo;
uniform float uHasUnderlying;   // 0 = solo crystal on pure black, 1 = multi-stack
uniform vec2 uSize;             // Logical card size
uniform vec2 uCanvasSize;       // Logical canvas size (card + 2*PAD)
uniform float uScale;           // Backing pixels per logical px

// Shard polygon in normalized card coords [0..1] (0,0 = top-left, 1,1 = bottom-right)
uniform int uVertCount;         // 3 or 4
uniform vec2 uVerts[4];
uniform vec2 uBackShift;        // Internal back-face slab offset (logical px)
uniform vec2 uLightDir;         // Normalized 2D specular light vector
uniform float uBodyOpacity;     // Base gossamer interior opacity for this shard
uniform float uEdgeBoost;       // Edge luminance multiplier for back vs front shards
uniform vec4 uSpots[2];         // Focal catch points: (xNorm, yNorm, radiusNorm, strength)
uniform vec4 uApex;             // Primary apex flare: (xNorm, yNorm, sizeNorm, strength)
uniform vec4 uSecondaryApex;    // Secondary subtle glint: (xNorm, yNorm, sizeNorm, strength)
uniform float uDispBias;        // 0..1 localized dispersion warmth bias

// glass-refract.txt + Aether Studio parameters
uniform float uBevelPx;         // Rim band that bends light (logical px)
uniform float uRefractScalePx;  // Displacement strength in px
uniform float uAberrationPx;    // RGB chromatic aberration spread in px
uniform float uFrostPx;         // Micro blur after refraction (px)
uniform float uGain;            // Squircle slope gain (default ~1.35)
uniform float uClarity;         // 0.1..1.0 crystal clear transmittance vs smoked tint
uniform float uEdgeGleam;       // 0.0..2.0 bevel gleam & apex flare multiplier
uniform float uDispersion;      // 0.0..1.5 spectral dispersion strength
uniform float uSlabSheen;       // 0.0..2.0 internal glass sheen & thickness visibility
uniform float uIntensity;       // 0.0..3.0 overall optical exposure
uniform vec3 uTint;             // Linear custom tint color
uniform float uTintStrength;    // 0.0..1.0

// Exact polygon SDF (0-offset, razor-sharp apexes, identical to LiquidGlass.tsx sdPolygon)
float sdPolygon(vec2 px, int n, vec2 verts[4]) {
  float dSq = 1e12;
  float s = 1.0;
  for (int i = 0; i < 4; i++) {
    if (i >= n) break;
    int j = (i == 0) ? (n - 1) : (i - 1);
    vec2 a = verts[i];
    vec2 b = verts[j];
    vec2 e = b - a;
    vec2 w = px - a;
    float denom = max(dot(e, e), 1e-6);
    float t = clamp(dot(w, e) / denom, 0.0, 1.0);
    vec2 diff = w - e * t;
    dSq = min(dSq, dot(diff, diff));
    bool c1 = px.y >= a.y;
    bool c2 = px.y < b.y;
    bool c3 = (e.x * w.y) > (e.y * w.x);
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) {
      s = -s;
    }
  }
  return s * sqrt(dSq);
}

// Exact Snell's-law squircle-dome bend curve from glass-refract.txt
float bendFromDepth(float x) {
  float u = 1.0 - clamp(x, 0.0, 1.0);
  float u3 = u * u * u;
  float denom = pow(max(1e-6, 1.0 - u3 * u), 0.75);
  float thetaI = atan(min(u3 / denom, 8.0));
  float sinT = sin(thetaI) / 1.5;
  if (sinT >= 1.0) return sin(thetaI);
  return sin(thetaI - asin(sinT));
}

// Distance to closest edge tangent/normal direction for directional flares & thickness
vec2 edgeGrad(vec2 px, int n, vec2 verts[4], float eps) {
  float dx = sdPolygon(px + vec2(eps, 0.0), n, verts) - sdPolygon(px - vec2(eps, 0.0), n, verts);
  float dy = sdPolygon(px + vec2(0.0, eps), n, verts) - sdPolygon(px - vec2(0.0, eps), n, verts);
  vec2 g = vec2(dx, dy);
  float len = length(g);
  return len > 1e-5 ? (g / len) : vec2(0.0, -1.0);
}

// Sample previous FBO with subtle optional frost micro-blur (matches feGaussianBlur)
vec4 samplePrevFrost(vec2 uv, float frostPx) {
  vec2 cu = clamp(uv, vec2(0.002), vec2(0.998));
  vec4 c0 = texture(uPrevFbo, cu);
  if (frostPx < 0.06) return c0;
  vec2 stepUv = (frostPx / uCanvasSize) * 0.85;
  vec4 s = c0 * 0.40;
  s += texture(uPrevFbo, clamp(cu + vec2( stepUv.x, 0.0), vec2(0.002), vec2(0.998))) * 0.15;
  s += texture(uPrevFbo, clamp(cu + vec2(-stepUv.x, 0.0), vec2(0.002), vec2(0.998))) * 0.15;
  s += texture(uPrevFbo, clamp(cu + vec2(0.0,  stepUv.y), vec2(0.002), vec2(0.998))) * 0.15;
  s += texture(uPrevFbo, clamp(cu + vec2(0.0, -stepUv.y), vec2(0.002), vec2(0.998))) * 0.15;
  return s;
}

// Evaluates pinpoint diamond optical starburst + sleek anamorphic streak at sharp apexes
vec3 evalApexFlare(vec2 pCard, vec2 cardSize, vec4 apex, vec2 edgeTangent, float dispScale) {
  if (apex.w <= 0.01) return vec3(0.0);
  vec2 ap = apex.xy * cardSize;
  vec2 delta = pCard - ap;
  float dist = length(delta);
  float sz = max(2.0, apex.z * cardSize.x * 0.86);

  // Jewel-tight diamond pinpoint core + rich champagne-gold optical halo
  float core = exp(-pow(dist / (sz * 0.16), 2.0));
  float innerGlow = exp(-pow(dist / (sz * 0.46), 2.0));
  float wideHalo = exp(-pow(dist / (sz * 1.32), 1.75));

  // Razor-fine anamorphic horizontal gleam matching reference
  float horizStreak =
    exp(-pow(abs(delta.y) / max(0.70, sz * 0.075), 2.0)) *
    exp(-pow(abs(delta.x) / max(9.0, sz * 2.95), 1.4));

  // Sleek streak aligned along the converging crystal bevel edge
  vec2 edgeNormal = vec2(-edgeTangent.y, edgeTangent.x);
  float edgeStreak =
    exp(-pow(abs(dot(delta, edgeNormal)) / max(0.78, sz * 0.085), 2.0)) *
    exp(-pow(abs(dot(delta, edgeTangent)) / max(10.0, sz * 2.6), 1.4));

  // Tiny crisp vertical diffraction needle
  float vertSpike =
    exp(-pow(abs(delta.x) / max(0.55, sz * 0.06), 2.0)) *
    exp(-pow(abs(delta.y) / max(3.5, sz * 0.78), 1.45));

  vec3 goldBloom = mix(vec3(1.00, 0.78, 0.42), vec3(0.62, 0.86, 1.00), 0.16 * (1.0 - clamp(dispScale, 0.0, 1.0)));
  vec3 col =
    vec3(1.00, 0.99, 0.95) * core * 1.55 +
    vec3(1.00, 0.89, 0.64) * innerGlow * 0.68 +
    goldBloom * wideHalo * 0.28 +
    vec3(1.00, 0.92, 0.72) * horizStreak * 0.56 +
    mix(vec3(1.00, 0.84, 0.54), vec3(0.55, 0.84, 1.00), 0.28) * edgeStreak * 0.42 +
    vec3(1.00, 0.95, 0.86) * vertSpike * 0.22;

  return col * apex.w;
}

void main() {
  vec4 prev = texture(uPrevFbo, vUv);

  // Logical pixel position relative to card center & card top-left [0..uSize]
  vec2 pCenter = vec2(vUv.x - 0.5, 0.5 - vUv.y) * uCanvasSize;
  vec2 pCard = pCenter + uSize * 0.5;

  // Convert normalized polygon vertices to logical card px
  vec2 vertsPx[4];
  vec2 centroidPx = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    if (i < uVertCount) {
      vertsPx[i] = uVerts[i] * uSize;
      centroidPx += vertsPx[i];
    } else {
      vertsPx[i] = vec2(0.0);
    }
  }
  centroidPx /= float(max(uVertCount, 1));

  // Exact polygon SDF (<0 inside, 0 on razor-sharp cut edge, >0 outside)
  float d = sdPolygon(pCard, uVertCount, vertsPx);
  float edgeAa = max(0.55 / max(uScale, 1.0), 0.42);
  float cov = 1.0 - smoothstep(-edgeAa, edgeAa, d);

  // Fast apex bloom spillover just outside shard tip (gives authentic diamond flare halation!)
  vec3 outerFlare = vec3(0.0);
  if (uApex.w > 0.01) {
    float dAp = length(pCard - uApex.xy * uSize);
    float apSz = max(2.0, uApex.z * uSize.x);
    if (dAp < apSz * 4.5) {
      vec2 gAp = edgeGrad(pCard, uVertCount, vertsPx, 0.75);
      vec2 tAp = vec2(-gAp.y, gAp.x);
      outerFlare += evalApexFlare(pCard, uSize, uApex, tAp, uDispersion) * (0.55 + 0.45 * uEdgeGleam * 0.55);
    }
  }
  if (uSecondaryApex.w > 0.01) {
    float dAp2 = length(pCard - uSecondaryApex.xy * uSize);
    float apSz2 = max(2.0, uSecondaryApex.z * uSize.x);
    if (dAp2 < apSz2 * 4.2) {
      vec2 gAp2 = edgeGrad(pCard, uVertCount, vertsPx, 0.75);
      vec2 tAp2 = vec2(-gAp2.y, gAp2.x);
      outerFlare += evalApexFlare(pCard, uSize, uSecondaryApex, tAp2, uDispersion) * (0.50 + 0.40 * uEdgeGleam * 0.55);
    }
  }
  outerFlare *= (0.65 + 0.35 * uIntensity);

  if (cov <= 0.001) {
    float fLum = max(outerFlare.r, max(outerFlare.g, outerFlare.b));
    if (fLum > 0.002) {
      if (uHasUnderlying > 0.5) {
        vec3 flRgb = min(prev.rgb + outerFlare * 0.78, vec3(1.0));
        float flA = max(prev.a, clamp(fLum * 0.85, 0.0, 0.92));
        fragColor = vec4(flRgb, flA);
      } else {
        vec3 flRgb = clamp(prev.rgb + outerFlare * 0.82, vec3(0.0), vec3(1.0));
        float flA = clamp(max(prev.a + fLum * 0.82, max(flRgb.r, max(flRgb.g, flRgb.b))), 0.0, 1.0);
        fragColor = vec4(flRgb, flA);
      }
    } else {
      fragColor = prev;
    }
    return;
  }

  float innerDist = max(0.0, -d);
  vec2 gradD = edgeGrad(pCard, uVertCount, vertsPx, 0.5); // Outward unit normal
  vec2 tangent = vec2(-gradD.y, gradD.x);

  // ===========================================================================
  // 1. EXACT glass-refract.txt SNELL'S-LAW SQUIRCLE REFRACTION & RGB SPLIT
  // ===========================================================================
  float bevelSafe = max(2.0, uBevelPx);
  vec2 dispVec = vec2(0.0);
  float rimFactor = 0.0;
  float specularRim = 0.0;

  if (innerDist <= bevelSafe) {
    float depthFrac = innerDist / bevelSafe;
    float bend = bendFromDepth(depthFrac);
    // Outward gradient points toward rim; bending light inward flips sign along -gradD
    // Matching glass-refract.txt: dx = clamp(dPhiX * gain, -1, 1)
    dispVec = clamp(-gradD * bend * uGain, vec2(-1.0), vec2(1.0));
    rimFactor = 1.0 - depthFrac;

    // Exact glass-refract.txt specular rim channel formula
    float lightDot = dot(gradD, uLightDir);
    specularRim = (max(0.0, lightDot) + max(0.0, -lightDot) * 0.35) * rimFactor;
  }

  // Note: FBO UV y goes bottom->top, while pCard y goes top->bottom -> flip dispVec.y
  vec2 uvDispDir = vec2(dispVec.x, -dispVec.y) / uCanvasSize;
  float scR = uRefractScalePx + uAberrationPx;
  float scG = uRefractScalePx;
  float scB = max(0.0, uRefractScalePx - uAberrationPx);

  vec4 refR = samplePrevFrost(vUv + uvDispDir * scR, uFrostPx);
  vec4 refG = samplePrevFrost(vUv + uvDispDir * scG, uFrostPx);
  vec4 refB = samplePrevFrost(vUv + uvDispDir * scB, uFrostPx);

  vec3 refractedRgb = vec3(refR.r, refG.g, refB.b);
  float refractedA = max(refR.a, max(refG.a, refB.a));

  // Subtle saturation boost inside refracted glass matching glass-refract.txt saturate(1.45-1.85)
  if (uHasUnderlying > 0.5) {
    float luma = dot(refractedRgb, vec3(0.2126, 0.7152, 0.0722));
    refractedRgb = max(vec3(0.0), mix(vec3(luma), refractedRgb, 1.38)) * 1.03;
  } else if (refractedA > 0.01) {
    // Boost chromatic richness when refracting deeper crystal edges on pure black!
    refractedRgb *= 1.08;
  }

  // ===========================================================================
  // 2. GOSSAMER CLEAR SMOKED-GLASS INTERIOR (never milky grey plastic!)
  // ===========================================================================
  float shardSpan = max(uSize.x * 0.55, 1.0);
  float internalSweep = clamp(
    0.5 + dot(pCard - centroidPx, uLightDir) / shardSpan,
    0.0,
    1.0
  );
  // Silky dark-quartz sheen fading rapidly into razor-clear obsidian glass
  float sheenBand = pow(clamp(1.0 - innerDist / (uSize.x * 0.16), 0.0, 1.0), 2.35);
  float faceGradient = mix(0.008, 0.095, internalSweep * 0.45 + sheenBand * 0.55);
  // Subtle diagonal optical reflection streak (restrained so underlying planes stay crystal sharp)
  float reflCoord = dot(pCard - centroidPx, vec2(-0.52, 0.85)) / max(uSize.x * 0.30, 1.0);
  float internalStreak = exp(-pow(reflCoord - 0.14, 2.0) * 8.5) * (0.025 + 0.032 * clamp(uSlabSheen, 0.0, 1.35));

  float sheenClamp = clamp(uSlabSheen, 0.0, 1.35);
  vec3 glassBodyRgb =
    mix(vec3(0.03, 0.045, 0.075), vec3(0.32, 0.40, 0.52), clamp(faceGradient * 2.0 + internalStreak * 2.2, 0.0, 1.0)) *
    mix(1.0, 0.36, uClarity) *
    sheenClamp;

  // ===========================================================================
  // 3. FOCAL CATCH-POINT MODULATION (variable brightness along every cut edge!)
  //    Ensures edges swell brilliantly into diamond-white & gold at intersections
  //    and taper gently into razor-thin smoked crystal elsewhere — zero flat neon!
  // ===========================================================================
  float spotPool = 0.0;
  float spotDispPool = 0.0;
  for (int k = 0; k < 2; k++) {
    vec4 sp = uSpots[k];
    if (sp.w > 0.01) {
      vec2 spPx = sp.xy * uSize;
      float spR = max(6.0, sp.z * uSize.x);
      float ds = length(pCard - spPx) / spR;
      float pool = exp(-ds * ds * 1.75) * sp.w;
      spotPool += pool;
      spotDispPool += exp(-ds * ds * 2.35) * sp.w;
    }
  }
  // Directional lighting factor so shadow edges stay dark & sleek
  float edgeLightDir = clamp(dot(gradD, uLightDir) * 0.5 + 0.5, 0.0, 1.0);
  float variableEdge = clamp(0.14 + edgeLightDir * 0.40 + spotPool * 0.96, 0.08, 1.65) * uEdgeBoost;

  // ===========================================================================
  // 4. THIN PRECISION-CUT DOUBLE-BEVEL EDGE (crystal slab thickness, NOT thick frames!)
  //    Decouple crisp specular bevel width from Snell displacement radius so high
  //    Bevel Depth expands real lens distortion WITHOUT turning edges milky white!
  // ===========================================================================
  float crispScale = clamp(uSize.x / 264.0, 0.45, 1.30);
  // Razor-sharp outer cut lip (~0.9-1.5px logical!)
  float outerLip = exp(-pow(innerDist / max(0.68, 0.95 * crispScale), 2.0));
  // Sleek narrow specular rim feather capped tight (1.8-4.2px max, NEVER a chunky grey stripe!)
  float tightRimWidth = clamp(bevelSafe * 0.19, 1.8 * crispScale, 4.2 * crispScale);
  float rimSheen = exp(-pow(innerDist / tightRimWidth, 1.75)) * (0.22 + 0.78 * specularRim);

  // Subtle internal back-face refracted cut edge showing genuine 3D slab thickness!
  float dBack = sdPolygon(pCard + uBackShift * crispScale, uVertCount, vertsPx);
  float backDist = abs(dBack);
  float backEdgeMask = step(d, 0.0) * smoothstep(0.0, 2.0 * crispScale, innerDist);
  float backHairline = exp(-pow(backDist / max(0.72, 1.02 * crispScale), 2.0)) * backEdgeMask;
  float backGlow = exp(-pow(backDist / max(2.2, 3.6 * crispScale), 1.8)) * backEdgeMask;

  vec3 crispEdgeCol =
    vec3(0.96, 0.98, 1.00) * outerLip * variableEdge * 0.92 +
    vec3(0.72, 0.84, 0.98) * rimSheen * variableEdge * 0.36 +
    vec3(0.66, 0.79, 0.95) * backHairline * (0.16 + 0.30 * variableEdge) * clamp(sheenClamp, 0.3, 1.25) +
    vec3(0.50, 0.65, 0.85) * backGlow * (0.04 + 0.07 * edgeLightDir) * clamp(sheenClamp, 0.3, 1.25);

  // ===========================================================================
  // 5. LOCALIZED SPECTRAL DISPERSION (sapphire-blue -> white -> champagne-gold)
  //    Tightly hugs lit beveled segments & focal intersection spots ONLY!
  // ===========================================================================
  float dispZone = clamp(spotDispPool * 1.18 + pow(rimFactor, 2.6) * edgeLightDir * 0.28, 0.0, 1.65);
  // Crisp physical prism offset tucked tightly inside the bevel cut
  float bandBlue  = exp(-pow((innerDist - 1.0 * crispScale) / max(0.95, 1.55 * crispScale), 2.0));
  float bandWhite = exp(-pow((innerDist - 1.9 * crispScale) / max(0.75, 1.25 * crispScale), 2.0));
  float bandGold  = exp(-pow((innerDist - 3.0 * crispScale) / max(1.05, 1.95 * crispScale), 2.0));

  // Shift warmth softly along the cut segment using focal bias + edge direction
  float warmth = clamp(uDispBias + dot(pCard - centroidPx, tangent) / max(uSize.x * 0.9, 1.0) * 0.35, 0.0, 1.0);
  vec3 colBlue = vec3(0.18, 0.66, 1.00);
  vec3 colGold = vec3(1.00, 0.70, 0.22);
  vec3 spectralEdge =
    mix(colBlue, colGold, warmth * 0.30) * bandBlue * 0.92 +
    vec3(0.98, 0.99, 1.00) * bandWhite * 0.34 +
    mix(colGold, vec3(1.00, 0.80, 0.42), 0.30) * bandGold * (0.76 + 0.36 * warmth);

  // Delicate spectral kiss right along focal spot edge tangents
  vec3 spectralSpot =
    (colBlue * 0.42 + vec3(1.0, 0.82, 0.48) * 0.58) *
    exp(-pow(innerDist / max(2.2, 3.8 * crispScale), 1.65)) *
    spotDispPool * 0.46;

  vec3 dispersionRgb = (spectralEdge * dispZone * 0.68 + spectralSpot) * clamp(uDispersion, 0.0, 1.5) * (0.52 + 0.48 * uEdgeBoost);

  // ===========================================================================
  // 6. COMBINE OPTICAL GLASS + PINPOINT APEX FLARES + OPTIONAL USER TINT
  // ===========================================================================
  float gleam = clamp(uEdgeGleam, 0.0, 2.0);
  vec3 surfaceSpec = (crispEdgeCol + dispersionRgb) * (0.42 + 0.46 * gleam);
  vec3 opticalLight =
    (glassBodyRgb * 0.52 + surfaceSpec) *
    (0.58 + 0.36 * uIntensity) +
    outerFlare;

  // Optional user color-wheel tint
  if (uTintStrength > 0.01) {
    vec3 tintMul = mix(vec3(1.0), uTint * 1.25, 0.78);
    opticalLight = mix(opticalLight, opticalLight * tintMul, uTintStrength * 0.55);
  }

  // Soft filmic shoulder keeps bright diamond apex flares crisp without clipping flat white
  opticalLight = min(opticalLight, 0.86) + 0.14 * (1.0 - exp(-max(opticalLight - 0.86, 0.0) / 0.14));

  // Clear gossamer glass opacity (stays razor transparent on flat interiors!)
  float interiorAlpha =
    uBodyOpacity * mix(0.88, 0.36, uClarity) +
    internalStreak * 0.38;
  float opticalLum = max(opticalLight.r, max(opticalLight.g, opticalLight.b));

  if (uHasUnderlying > 0.5) {
    // Multi-Stack: straight RGB + crystal coverage mask A in FBO
    // Keep refracted Aura vivid & saturated right through the crystal, reserving crisp
    // brightness strictly for bevel cuts, dispersion fire & apex flares!
    float glassTintDim = clamp(interiorAlpha * 0.36, 0.02, 0.16);
    vec3 multiGlassAdd = (glassBodyRgb * 0.24 + surfaceSpec * 0.72) * (0.55 + 0.32 * uIntensity) + outerFlare * 0.82;
    if (uTintStrength > 0.01) {
      vec3 tintMul = mix(vec3(1.0), uTint * 1.25, 0.78);
      multiGlassAdd = mix(multiGlassAdd, multiGlassAdd * tintMul, uTintStrength * 0.55);
    }
    vec3 composedRgb = refractedRgb * (1.0 - glassTintDim) + multiGlassAdd;
    composedRgb = min(composedRgb, 0.86) + 0.14 * (1.0 - exp(-max(composedRgb - 0.86, 0.0) / 0.14));
    // Softly blend over any uncovered background at antialiased shard edges
    float newMask = max(prev.a, cov);
    float w = cov / max(newMask, 0.0001);
    fragColor = vec4(mix(prev.rgb, clamp(composedRgb, 0.0, 1.0), w), newMask);
    return;
  }

  // Solo Crystal on pure black: strict premultiplied RGBA in ping-pong FBO!
  // Front shard refracts deeper crystal shards cleanly through its Snell bevel!
  float shardBodyA = clamp(interiorAlpha + pow(rimFactor, 2.0) * 0.08, 0.015, 0.24);
  float shardTotalA = clamp(max(shardBodyA, opticalLum * 0.94), 0.015, 0.96);
  vec3 shardPremul = min(opticalLight, vec3(shardTotalA));

  // Porter-Duff over refracted background shards (keeps glowing cuts visible right through!)
  vec3 combinedRgb = shardPremul + refractedRgb * (1.0 - shardBodyA * 0.22);
  combinedRgb = min(combinedRgb, 0.92) + 0.08 * (1.0 - exp(-max(combinedRgb - 0.92, 0.0) / 0.08));
  float combinedA = clamp(
    max(max(shardTotalA, refractedA), max(combinedRgb.r, max(combinedRgb.g, combinedRgb.b))),
    0.0,
    1.0
  );
  combinedRgb = min(combinedRgb, vec3(combinedA));

  fragColor = mix(prev, vec4(combinedRgb, combinedA), cov);
}`;

// Final screen pass: mask to rounded card silhouette + refined 1px silver frame
const FINAL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uFbo;
uniform float uHasUnderlying;
uniform vec2 uSize;
uniform vec2 uCanvasSize;
uniform float uRadius;
uniform float uScale;
uniform float uIntensity;
uniform float uEdgeGleam;
uniform int uFlareCount;
uniform vec4 uFlares[${AETHER_MAX_FLARES}];     // (xNorm, yNorm, sizeNorm, strength)
uniform vec4 uFlareMeta[${AETHER_MAX_FLARES}];  // (warmth 0..1, angleRad, streakLen, 0)

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec4 overPremul(vec4 front, vec4 back) {
  return vec4(front.rgb + back.rgb * (1.0 - front.a), front.a + back.a * (1.0 - front.a));
}

vec3 evalExtraStarFlare(vec2 pCard, vec2 cardSize, vec4 fl, vec4 meta) {
  vec2 delta = pCard - fl.xy * cardSize;
  float sz = max(2.0, fl.z * cardSize.x);
  float dist = length(delta);
  if (dist > sz * (3.6 + meta.z * 2.2)) return vec3(0.0);

  float ca = cos(meta.y);
  float sa = sin(meta.y);
  vec2 rd = vec2(delta.x * ca + delta.y * sa, -delta.x * sa + delta.y * ca);

  // Jewel-tight diamond pinpoint core + silky bloom
  float core = exp(-pow(dist / (sz * 0.16), 2.0));
  float innerGlow = exp(-pow(dist / (sz * 0.45), 2.0));
  float wideHalo = exp(-pow(dist / (sz * 1.28), 1.75));

  // Rotatable primary anamorphic streak + delicate perpendicular diffraction needle
  float sLen = max(0.0, meta.z);
  float horizStreak = (sLen > 0.01)
    ? exp(-pow(abs(rd.y) / max(0.70, sz * 0.075), 2.0)) *
      exp(-pow(abs(rd.x) / max(4.0, sz * 2.8 * sLen), 1.38))
    : 0.0;
  float perpSpike = (sLen > 0.01)
    ? exp(-pow(abs(rd.x) / max(0.58, sz * 0.06), 2.0)) *
      exp(-pow(abs(rd.y) / max(3.0, sz * 1.15 * min(1.8, sLen + 0.35)), 1.45))
    : 0.0;

  // Color ramp: 0 = sapphire blue, 0.5 = diamond white, 1.0 = champagne gold
  float w = clamp(meta.x, 0.0, 1.0);
  vec3 coolCol = vec3(0.32, 0.78, 1.00);
  vec3 midCol  = vec3(0.92, 0.97, 1.00);
  vec3 warmCol = vec3(1.00, 0.78, 0.36);
  vec3 tintCol = (w < 0.5)
    ? mix(coolCol, midCol, w * 2.0)
    : mix(midCol, warmCol, (w - 0.5) * 2.0);

  vec3 col =
    vec3(1.00, 0.99, 0.97) * core * 1.65 +
    mix(vec3(1.0), tintCol, 0.55) * innerGlow * 0.74 +
    tintCol * wideHalo * 0.34 +
    mix(vec3(1.0), tintCol, 0.45) * horizStreak * 0.62 +
    mix(vec3(1.0), tintCol, 0.35) * perpSpike * 0.32;

  return col * fl.w;
}

void main() {
  vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * uCanvasSize;
  vec2 pCard = p + uSize * 0.5;
  vec2 halfSize = uSize * 0.5;
  float r = clamp(uRadius, 0.0, min(halfSize.x, halfSize.y));
  vec2 corner = abs(p) - halfSize + r;
  float dCard = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - r;
  float cardAa = max(fwidth(dCard) * 0.85, 0.62 / max(uScale, 1.0));
  float cardCov = 1.0 - smoothstep(-cardAa, cardAa, dCard);

  vec4 res = texture(uFbo, vUv);
  vec4 accum = (uHasUnderlying > 0.5)
    ? vec4(res.rgb * res.a, res.a)
    : vec4(min(res.rgb, vec3(res.a)), res.a);

  // Crisp hairline silver rounded card border matching the T1-T5 reference
  float borderRim = exp(-pow(dCard / max(0.72, cardAa * 1.05), 2.0)) * (uHasUnderlying > 0.5 ? 0.24 : 0.66);
  vec4 borderLayer = vec4(vec3(0.90, 0.93, 0.98) * borderRim, borderRim);
  accum = overPremul(borderLayer, accum);

  // User-placed extra diamond starflares (zero extra FBO passes!)
  if (uFlareCount > 0) {
    vec3 extraFlare = vec3(0.0);
    for (int i = 0; i < ${AETHER_MAX_FLARES}; i++) {
      if (i >= uFlareCount) break;
      extraFlare += evalExtraStarFlare(pCard, uSize, uFlares[i], uFlareMeta[i]);
    }
    extraFlare *= (0.58 + 0.34 * uIntensity) * (0.55 + 0.45 * clamp(uEdgeGleam, 0.0, 2.0) * 0.65);
    extraFlare = min(extraFlare, vec3(0.90)) + vec3(0.10) * (1.0 - exp(-max(extraFlare - 0.90, vec3(0.0)) / 0.10));
    float fLum = clamp(max(extraFlare.r, max(extraFlare.g, extraFlare.b)), 0.0, 0.98);
    if (fLum > 0.002) {
      vec3 nextRgb = clamp(accum.rgb + extraFlare * (1.0 - accum.rgb * 0.38), 0.0, 1.0);
      float nextA = clamp(max(accum.a, fLum), 0.0, 1.0);
      accum = vec4(min(nextRgb, vec3(nextA)), nextA);
    }
  }

  // Subtle dither for silky smooth dark-glass gradients
  float dither = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  vec3 finalRgb = clamp(accum.rgb + dither * accum.a, 0.0, 1.0);
  float finalA = clamp(accum.a, 0.0, 1.0);
  finalRgb = min(finalRgb, vec3(finalA));

  fragColor = vec4(finalRgb * cardCov, finalA * cardCov);
}`;

// Shard definitions are centralized in globalAuraConfigStore.ts so both
// AetherCrystalCanvas and the live Shape Editor share the exact same schema.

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

interface FboTarget {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
}

function createFboTarget(gl: WebGL2RenderingContext, w: number, h: number): FboTarget {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
    throw new Error(`FBO incomplete: ${status}`);
  }
  return { tex, fbo };
}

export interface AetherCrystalCanvasProps {
  width: number;
  height: number;
  borderRadius: number;
  tier: EvolutionTier;
  sourceCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  /** Additional lower-layer canvases ranked strictly below Aether, composited back-to-front before refraction. */
  extraLowerSources?: ReadonlyArray<{
    ref: React.RefObject<HTMLCanvasElement | null>;
    padPx?: number;
  }>;
  /** Serialized ordering key so Aether refreshes its sampled lower composite whenever layer order changes. */
  layerSignature?: string;
  zIndex?: number;
  hasUnderlyingAura?: boolean;
  intensity?: number;
  speed?: number;
  tintColor?: readonly [number, number, number];
  tintStrength?: number;
  facetDepth?: number;
  refraction?: number;
  dispersion?: number;
  crystalClarity?: number;
  edgeGleam?: number;
  parallax?: number;
  customShards?: readonly AetherShardSpec[];
  customFlares?: readonly AetherStarFlare[];
  tiltStrengthDeg?: number;
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  compact?: boolean;
  bypassPoolLimit?: boolean;
  onAvailabilityChange?: (available: boolean) => void;
}

export const AetherCrystalCanvas: React.FC<AetherCrystalCanvasProps> = ({
  width,
  height,
  borderRadius,
  tier,
  sourceCanvasRef,
  extraLowerSources,
  layerSignature = '',
  zIndex,
  hasUnderlyingAura = false,
  intensity = 1.0,
  speed = 1.0,
  tintColor = [0.75, 0.88, 1.0],
  tintStrength = 0.0,
  facetDepth = 0.65,
  refraction = 0.52,
  dispersion = 1.15,
  crystalClarity = 0.90,
  edgeGleam = 1.32,
  parallax = 0.95,
  customShards,
  customFlares,
  compact = false,
  bypassPoolLimit = false,
  onAvailabilityChange,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const onAvailabilityRef = useRef(onAvailabilityChange);
  onAvailabilityRef.current = onAvailabilityChange;
  const renderOnceRef = useRef<(() => void) | null>(null);

  const propsRef = useRef({
    borderRadius,
    tier,
    hasUnderlyingAura,
    intensity,
    speed,
    tintColor,
    tintStrength,
    facetDepth,
    refraction,
    dispersion,
    crystalClarity,
    edgeGleam,
    parallax,
    customShards,
    customFlares,
    extraLowerSources,
  });
  propsRef.current = {
    borderRadius,
    tier,
    hasUnderlyingAura,
    intensity,
    speed,
    tintColor,
    tintStrength,
    facetDepth,
    refraction,
    dispersion,
    crystalClarity,
    edgeGleam,
    parallax,
    customShards,
    customFlares,
    extraLowerSources,
  };

  const [unavailable, setUnavailable] = useState(false);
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
      renderOnceRef.current = null;
      cancelAnimationFrame(rafId);
      if (cv) cv.removeEventListener('webglcontextlost', onContextLost);
      try {
        if (gl && !gl.isContextLost()) deleteResources?.();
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
        setUnavailable(true);
        onAvailabilityRef.current?.(false);
      }
    };

    const priority = !compact && bypassPoolLimit ? 'hero' : compact ? 'compact' : 'normal';
    releaseSlot = acquireAuraWebglSlot('aether', priority, () => teardown(true));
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

    gl = cv.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: false,
      stencil: false,
    });
    if (!gl) {
      teardown(true);
      return;
    }

    setUnavailable(false);
    onAvailabilityRef.current?.(true);

    const baseDpr = window.devicePixelRatio || 1;
    const dpr = compact ? 2.0 : Math.min(3.0, Math.max(2.0, baseDpr * 2.0));
    const bw = Math.max(4, Math.round(canvasW * dpr));
    const bh = Math.max(4, Math.round(canvasH * dpr));
    cv.width = bw;
    cv.height = bh;

    let seedProg: WebGLProgram;
    let shardProg: WebGLProgram;
    let finalProg: WebGLProgram;
    let fboA: FboTarget;
    let fboB: FboTarget;

    try {
      seedProg = linkProgram(gl, SEED_FRAG);
      shardProg = linkProgram(gl, SHARD_FRAG);
      finalProg = linkProgram(gl, FINAL_FRAG);
      fboA = createFboTarget(gl, bw, bh);
      fboB = createFboTarget(gl, bw, bh);
    } catch (err) {
      console.warn('[AetherCrystalCanvas] init failed:', err);
      teardown(true);
      return;
    }

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    const bgTex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bgTex);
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
      new Uint8Array([0, 0, 0, 255])
    );

    const uSeed = {
      texture: gl.getUniformLocation(seedProg, 'uTexture'),
      size: gl.getUniformLocation(seedProg, 'uSize'),
      canvasSize: gl.getUniformLocation(seedProg, 'uCanvasSize'),
    };

    const uShard = {
      prevFbo: gl.getUniformLocation(shardProg, 'uPrevFbo'),
      hasUnderlying: gl.getUniformLocation(shardProg, 'uHasUnderlying'),
      size: gl.getUniformLocation(shardProg, 'uSize'),
      canvasSize: gl.getUniformLocation(shardProg, 'uCanvasSize'),
      scale: gl.getUniformLocation(shardProg, 'uScale'),
      vertCount: gl.getUniformLocation(shardProg, 'uVertCount'),
      verts: [
        gl.getUniformLocation(shardProg, 'uVerts[0]'),
        gl.getUniformLocation(shardProg, 'uVerts[1]'),
        gl.getUniformLocation(shardProg, 'uVerts[2]'),
        gl.getUniformLocation(shardProg, 'uVerts[3]'),
      ],
      backShift: gl.getUniformLocation(shardProg, 'uBackShift'),
      lightDir: gl.getUniformLocation(shardProg, 'uLightDir'),
      bodyOpacity: gl.getUniformLocation(shardProg, 'uBodyOpacity'),
      edgeBoost: gl.getUniformLocation(shardProg, 'uEdgeBoost'),
      spots: [
        gl.getUniformLocation(shardProg, 'uSpots[0]'),
        gl.getUniformLocation(shardProg, 'uSpots[1]'),
      ],
      apex: gl.getUniformLocation(shardProg, 'uApex'),
      secondaryApex: gl.getUniformLocation(shardProg, 'uSecondaryApex'),
      dispBias: gl.getUniformLocation(shardProg, 'uDispBias'),
      bevelPx: gl.getUniformLocation(shardProg, 'uBevelPx'),
      refractScalePx: gl.getUniformLocation(shardProg, 'uRefractScalePx'),
      aberrationPx: gl.getUniformLocation(shardProg, 'uAberrationPx'),
      frostPx: gl.getUniformLocation(shardProg, 'uFrostPx'),
      gain: gl.getUniformLocation(shardProg, 'uGain'),
      clarity: gl.getUniformLocation(shardProg, 'uClarity'),
      edgeGleam: gl.getUniformLocation(shardProg, 'uEdgeGleam'),
      dispersion: gl.getUniformLocation(shardProg, 'uDispersion'),
      slabSheen: gl.getUniformLocation(shardProg, 'uSlabSheen'),
      intensity: gl.getUniformLocation(shardProg, 'uIntensity'),
      tint: gl.getUniformLocation(shardProg, 'uTint'),
      tintStrength: gl.getUniformLocation(shardProg, 'uTintStrength'),
    };

    const glCtx = gl;
    const uFinal = {
      fbo: glCtx.getUniformLocation(finalProg, 'uFbo'),
      hasUnderlying: glCtx.getUniformLocation(finalProg, 'uHasUnderlying'),
      size: glCtx.getUniformLocation(finalProg, 'uSize'),
      canvasSize: glCtx.getUniformLocation(finalProg, 'uCanvasSize'),
      radius: glCtx.getUniformLocation(finalProg, 'uRadius'),
      scale: glCtx.getUniformLocation(finalProg, 'uScale'),
      intensity: glCtx.getUniformLocation(finalProg, 'uIntensity'),
      edgeGleam: glCtx.getUniformLocation(finalProg, 'uEdgeGleam'),
      flareCount: glCtx.getUniformLocation(finalProg, 'uFlareCount'),
      flares: Array.from({ length: AETHER_MAX_FLARES }, (_, i) =>
        glCtx.getUniformLocation(finalProg, `uFlares[${i}]`)
      ),
      flareMeta: Array.from({ length: AETHER_MAX_FLARES }, (_, i) =>
        glCtx.getUniformLocation(finalProg, `uFlareMeta[${i}]`)
      ),
    };

    deleteResources = () => {
      if (!gl) return;
      gl.deleteFramebuffer(fboA.fbo);
      gl.deleteTexture(fboA.tex);
      gl.deleteFramebuffer(fboB.fbo);
      gl.deleteTexture(fboB.tex);
      gl.deleteTexture(bgTex);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(seedProg);
      gl.deleteProgram(shardProg);
      gl.deleteProgram(finalProg);
    };

    let compositeCv: HTMLCanvasElement | null = null;
    let compositeCtx: CanvasRenderingContext2D | null = null;

    const renderFrame = (uploadBg: boolean) => {
      if (disposed || !gl || gl.isContextLost()) return;
      const p = propsRef.current;
      const cardScale = Math.max(0.42, Math.min(1.35, width / 264));

      // Upload live underlying composite strictly from layers ranked BELOW Aether
      if (p.hasUnderlyingAura && uploadBg && sourceCanvasRef?.current) {
        const srcCv = sourceCanvasRef.current;
        const extras = (p.extraLowerSources ?? []).filter(
          (item) => item.ref.current && item.ref.current.width > 0 && item.ref.current.height > 0
        );
        let uploadSource: HTMLCanvasElement | null = null;
        if (extras.length > 0 && srcCv.width > 0 && srcCv.height > 0) {
          if (!compositeCv) {
            compositeCv = document.createElement('canvas');
            compositeCtx = compositeCv.getContext('2d');
          }
          if (compositeCv && compositeCtx) {
            if (compositeCv.width !== srcCv.width || compositeCv.height !== srcCv.height) {
              compositeCv.width = srcCv.width;
              compositeCv.height = srcCv.height;
            }
            compositeCtx.clearRect(0, 0, compositeCv.width, compositeCv.height);
            compositeCtx.drawImage(srcCv, 0, 0, compositeCv.width, compositeCv.height);
            for (const extra of extras) {
              const exCv = extra.ref.current;
              if (!exCv || exCv.width <= 0 || exCv.height <= 0) continue;
              const pad = extra.padPx ?? 0;
              if (pad > 0) {
                const scaleX = compositeCv.width / Math.max(1, width);
                const scaleY = compositeCv.height / Math.max(1, height);
                compositeCtx.drawImage(
                  exCv,
                  -pad * scaleX,
                  -pad * scaleY,
                  (width + pad * 2) * scaleX,
                  (height + pad * 2) * scaleY
                );
              } else {
                compositeCtx.drawImage(exCv, 0, 0, compositeCv.width, compositeCv.height);
              }
            }
            uploadSource = compositeCv;
          }
        } else if (srcCv.width > 0 && srcCv.height > 0) {
          uploadSource = srcCv;
        }
        if (uploadSource) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, bgTex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        }
      }

      gl.viewport(0, 0, bw, bh);
      gl.bindVertexArray(vao);

      // Pass 0: Seed fboA
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboA.fbo);
      if (p.hasUnderlyingAura) {
        gl.useProgram(seedProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, bgTex);
        gl.uniform1i(uSeed.texture, 0);
        gl.uniform2f(uSeed.size, width, height);
        gl.uniform2f(uSeed.canvasSize, canvasW, canvasH);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
      } else {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }

      // Compute glass-refract.txt optical uniforms
      const bevelPx = (6.0 + Math.max(0.1, Math.min(1.0, p.facetDepth)) * 22.0) * cardScale;
      const refractScalePx = Math.max(0, Math.min(1.0, p.refraction)) * 46.0 * cardScale;
      const aberrationPx = Math.max(0, Math.min(1.5, p.dispersion)) * 8.5 * cardScale;
      const frostPx = (1.0 - Math.max(0.1, Math.min(1.0, p.crystalClarity))) * 1.6;
      const linR = Math.pow(Math.max(0, p.tintColor[0]), 2.2);
      const linG = Math.pow(Math.max(0, p.tintColor[1]), 2.2);
      const linB = Math.pow(Math.max(0, p.tintColor[2]), 2.2);

      // Passes 1..N: Static shards back-to-front via ping-pong FBOs
      const clampedTier = Math.max(1, Math.min(5, Math.round(p.tier))) as 1 | 2 | 3 | 4 | 5;
      const shards = p.customShards ?? DEFAULT_AETHER_STATIC_SHARDS[clampedTier];
      let srcTarget = fboA;
      let dstTarget = fboB;

      if (shards.length > 0) {
        gl.useProgram(shardProg);
        gl.uniform1i(uShard.prevFbo, 0);
        gl.uniform1f(uShard.hasUnderlying, p.hasUnderlyingAura ? 1.0 : 0.0);
        gl.uniform2f(uShard.size, width, height);
        gl.uniform2f(uShard.canvasSize, canvasW, canvasH);
        gl.uniform1f(uShard.scale, bw / Math.max(1, canvasW));
        gl.uniform1f(uShard.bevelPx, bevelPx);
        gl.uniform1f(uShard.refractScalePx, refractScalePx);
        gl.uniform1f(uShard.aberrationPx, aberrationPx);
        gl.uniform1f(uShard.frostPx, frostPx);
        gl.uniform1f(uShard.gain, 1.35);
        gl.uniform1f(uShard.clarity, p.crystalClarity);
        gl.uniform1f(uShard.edgeGleam, p.edgeGleam);
        gl.uniform1f(uShard.dispersion, p.dispersion);
        gl.uniform1f(uShard.slabSheen, Math.max(0.0, Math.min(2.0, p.parallax)));
        gl.uniform1f(uShard.intensity, p.intensity);
        gl.uniform3f(uShard.tint, linR, linG, linB);
        gl.uniform1f(uShard.tintStrength, p.tintStrength);

        for (let i = 0; i < shards.length; i++) {
          const sh = shards[i];
          gl.bindFramebuffer(gl.FRAMEBUFFER, dstTarget.fbo);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, srcTarget.tex);

          gl.uniform1i(uShard.vertCount, sh.verts.length);
          for (let v = 0; v < 4; v++) {
            const pt = sh.verts[v] ?? [0, 0];
            gl.uniform2f(uShard.verts[v], pt[0], pt[1]);
          }
          gl.uniform2f(uShard.backShift, sh.backShift[0], sh.backShift[1]);
          const lLen = Math.hypot(sh.lightDir[0], sh.lightDir[1]) || 1;
          gl.uniform2f(uShard.lightDir, sh.lightDir[0] / lLen, sh.lightDir[1] / lLen);
          gl.uniform1f(uShard.bodyOpacity, sh.bodyOpacity);
          gl.uniform1f(uShard.edgeBoost, sh.edgeBoost);
          gl.uniform4f(
            uShard.spots[0],
            sh.spots[0][0],
            sh.spots[0][1],
            sh.spots[0][2],
            sh.spots[0][3]
          );
          gl.uniform4f(
            uShard.spots[1],
            sh.spots[1][0],
            sh.spots[1][1],
            sh.spots[1][2],
            sh.spots[1][3]
          );
          gl.uniform4f(uShard.apex, sh.apex[0], sh.apex[1], sh.apex[2], sh.apex[3]);
          gl.uniform4f(
            uShard.secondaryApex,
            sh.secondaryApex[0],
            sh.secondaryApex[1],
            sh.secondaryApex[2],
            sh.secondaryApex[3]
          );
          gl.uniform1f(uShard.dispBias, sh.dispBias);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);

          const tmp = srcTarget;
          srcTarget = dstTarget;
          dstTarget = tmp;
        }
      }

      // Final screen pass: rounded card mask + refined 1px silver frame
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(finalProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTarget.tex);
      gl.uniform1i(uFinal.fbo, 0);
      gl.uniform1f(uFinal.hasUnderlying, p.hasUnderlyingAura ? 1.0 : 0.0);
      gl.uniform2f(uFinal.size, width, height);
      gl.uniform2f(uFinal.canvasSize, canvasW, canvasH);
      gl.uniform1f(uFinal.radius, p.borderRadius);
      gl.uniform1f(uFinal.scale, bw / Math.max(1, canvasW));
      gl.uniform1f(uFinal.intensity, p.intensity);
      gl.uniform1f(uFinal.edgeGleam, p.edgeGleam);
      const flares = p.customFlares ?? [];
      const fCount = Math.min(AETHER_MAX_FLARES, flares.length);
      gl.uniform1i(uFinal.flareCount, fCount);
      for (let i = 0; i < fCount; i++) {
        const fl = flares[i];
        gl.uniform4f(uFinal.flares[i], fl.x, fl.y, fl.size, fl.strength);
        gl.uniform4f(
          uFinal.flareMeta[i],
          fl.warmth,
          (fl.angleDeg * Math.PI) / 180,
          fl.streak,
          0
        );
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    };

    renderOnceRef.current = () => renderFrame(true);

    // Draw immediately once for crisp zero-latency static crystal rendering!
    renderFrame(true);

    // Only run throttled RAF when refracting live animated underlying Auras!
    if (hasUnderlyingAura) {
      const interval = compact ? 90 : 33;
      let lastDraw = performance.now();
      const tick = (now: number) => {
        if (disposed || !gl || gl.isContextLost()) return;
        rafId = requestAnimationFrame(tick);
        if (now - lastDraw < interval) return;
        lastDraw = now;
        renderFrame(true);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      teardown(false);
    };
  }, [
    width,
    height,
    canvasW,
    canvasH,
    compact,
    hasUnderlyingAura,
    sourceCanvasRef,
    bypassPoolLimit,
  ]);

  // Re-render static crystal instantly whenever ANY studio slider or tier prop changes!
  useEffect(() => {
    renderOnceRef.current?.();
  }, [
    borderRadius,
    tier,
    hasUnderlyingAura,
    intensity,
    speed,
    tintColor,
    tintStrength,
    facetDepth,
    refraction,
    dispersion,
    crystalClarity,
    edgeGleam,
    parallax,
    customShards,
    customFlares,
    layerSignature,
  ]);

  if (unavailable) return null;

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-aether-engine="static-glass-refract"
      data-aether-tier={tier}
      data-aura-layer="kotodama"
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
