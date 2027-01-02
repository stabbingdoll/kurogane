// =============================================================================
// LUMEN ALCHEMY — AUTHORITATIVE WEBGL2 (#version 300 es) SHADERS
// VERT_SRC and SEAL_FRAG_SRC are transferred verbatim from
// LUMEN_PROTO_AETHER_STUDIO_SOURCE.zip -> src/components/ui/AetherAlchemyCanvas.tsx.
// Zero simplifications, zero modified ring widths, zero altered alpha math.
// LUMEN_DOWNSAMPLE_FRAG is a separate GPU mip-chain downsampling pass used
// exclusively to preserve full Studio fidelity at miniature UI icon sizes.
// =============================================================================

export const LUMEN_ALCHEMY_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

// Exact verbatim transfer of SEAL_FRAG_SRC from AetherAlchemyCanvas.tsx
export const LUMEN_ALCHEMY_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uIntensity;
uniform float uSealRadius;
uniform float uShapeN;
uniform float uShapeRot;
uniform float uClover;
uniform float uRipple;
uniform float uShapeScale;
uniform float uCyclePhase;
uniform float uHeatFront;
uniform float uThermalCeil;
uniform float uCoronaStrength;
uniform float uHasAstralRing;
uniform float uHasSovereignHalo;
uniform float uHasUnderlying;
uniform vec2 uPointer;
uniform float uSweepAge;
uniform sampler2D uThermalLut;

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// Smooth radial superellipse SDF with softened star tips, 4-fold clover notches & organic ripple
float evalSealSdf(vec2 p, out float rShapeOut) {
  vec2 rp = rot2(-uShapeRot) * p;
  float len = length(rp);
  float theta = atan(rp.y, rp.x);
  float ca = max(abs(cos(theta)), 1e-4);
  float sa = max(abs(sin(theta)), 1e-4);
  float n = max(0.42, uShapeN);
  float rBase = pow(pow(ca, n) + pow(sa, n), -1.0 / n);
  // Soften sharp star vertices into blown sculptural tips
  float rSoft = rBase / pow(1.0 + pow(rBase / 1.36, 4.0), 0.25);
  float cloverMod = 1.0 - uClover * pow(sin(2.0 * theta), 2.0);
  float rippleMod = 1.0 + uRipple * sin(3.0 * theta + uCyclePhase * 6.2831853);
  rShapeOut = uSealRadius * uShapeScale * rSoft * cloverMod * rippleMod;
  return len - rShapeOut;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  // Normalized centered coordinates where card half-width ~ 0.76
  vec2 uv = (vUv - 0.5) * 2.0 * aspect;
  // Subtle parallax offset with shared card tilt
  vec2 p = uv - uPointer * vec2(0.065, -0.055);

  float rShape = 0.4;
  float d = evalSealSdf(p, rShape);
  float px = 2.0 / max(1.0, uRes.y);

  // Soft anti-aliased interior mask
  float inside = 1.0 - smoothstep(-px * 1.4, px * 1.6, d);
  float edgeDepth = clamp(-d / max(rShape, 0.08), 0.0, 1.0);

  // Rolling thermochromic heat front + organic liquid convection
  vec2 flowDir = normalize(vec2(0.68, -0.73));
  float diag = dot(p, flowDir) * 0.92 + dot(uPointer, vec2(0.28, -0.22));
  float conv =
    sin(p.x * 5.2 + uTime * 0.85 + sin(p.y * 4.4 - uTime * 0.6)) * 0.095 +
    cos(p.y * 6.1 - uTime * 0.72 + cos(p.x * 3.8 + uTime * 0.5)) * 0.065;

  // Edge-ahead thermal conduction: perimeter warms ahead of the deep core (signature OrbLoader look)
  float edgeLead = (1.0 - smoothstep(0.0, 0.48, edgeDepth)) * 0.26;
  float radialCore = (1.0 - edgeDepth) * 0.14;
  float sweepPulse = uSweepAge < 1.2
    ? exp(-pow((diag - (uSweepAge * 2.2 - 1.0)) * 4.2, 2.0)) * (1.0 - uSweepAge / 1.2) * 0.35
    : 0.0;

  // Wrap smoothly across [0..1] thermal cycle, gated by tier's thermal ceiling
  float rawHeat = fract(uHeatFront + diag * 0.42 + conv + edgeLead + radialCore + sweepPulse);
  // Mirror-fold smoothly so thermal front pulses seamlessly without hard seam
  float smoothHeat = 0.5 - 0.5 * cos(rawHeat * 6.2831853);
  // Bias toward hotter edge rim + subtle dark obsidian trough for sculptural 3D volume
  float heatSample = clamp(smoothHeat * 0.84 + edgeLead * 0.9 + sweepPulse * 0.5, 0.01, 0.99);
  vec3 thermalCol = texture(uThermalLut, vec2(heatSample, 0.5)).rgb;

  // 3D blown-relic volume shading inside the seal (recessed deep core + luminous caustic rim)
  float rimSpec = exp(-abs(d) * 34.0) * (0.45 + 0.55 * uThermalCeil);
  float innerGlass = 0.44 + 0.56 * smoothstep(0.0, 0.82, 1.0 - edgeDepth);
  // Subtle recessed dark-glass focal core right behind center kanji so chrome typography pops with luxury contrast
  float centerCalm = mix(0.68, 1.0, smoothstep(0.06, 0.34, length(p)));
  float coreShade = mix(0.62, 1.16, innerGlass) * centerCalm;
  // Subtle directional top-left specular dome highlight reacting to card tilt
  vec2 domeN = p / max(rShape, 0.1);
  vec2 lightDir = normalize(vec2(-0.55, 0.65) + uPointer * 0.45);
  float domeSpec = pow(max(0.0, dot(domeN, lightDir)), 3.0) * 0.26 * (1.0 - edgeDepth * 0.5);
  vec3 sealBody = thermalCol * coreShade + vec3(0.92, 0.96, 1.0) * (rimSpec * 0.52 + domeSpec);

  // Reactive atmospheric corona outside the seal (inherits perimeter thermal hue + glacial lavender veil)
  float edgeHeatSample = clamp(smoothHeat * 0.82 + 0.24, 0.02, 0.98);
  vec3 edgeThermal = texture(uThermalLut, vec2(edgeHeatSample, 0.5)).rgb;
  vec3 lavenderVeil = vec3(0.62, 0.68, 1.0);
  float outDist = max(0.0, d);
  float nearGlow = exp(-outDist * 8.5) * 0.72;
  float farGlow = exp(-outDist * 3.6) * 0.34;
  // Fade outer corona cleanly to 0 before card borders so zero box clipping occurs when stacked
  float frameFade = 1.0 - smoothstep(0.56, 0.92, max(abs(vUv.x - 0.5) * 2.0, abs(vUv.y - 0.5) * 2.0));
  vec3 coronaCol = mix(lavenderVeil, edgeThermal, 0.68) * (nearGlow + farGlow) * uCoronaStrength * frameFade;

  // T4+: Delicate counter-rotating concentric astral hairline ring
  vec3 ornamentCol = vec3(0.0);
  float ornamentAlpha = 0.0;
  if (uHasAstralRing > 0.5) {
    float rRing = uSealRadius * 1.24;
    float rLen = length(p);
    float ringD = abs(rLen - rRing);
    float aRing = atan(p.y, p.x) - uTime * 0.24;
    float arcDash = 0.55 + 0.45 * smoothstep(-0.2, 0.55, cos(aRing * 4.0));
    float ringLine = exp(-ringD * 220.0) * arcDash * frameFade;
    vec3 ringHue = mix(vec3(0.84, 0.90, 1.0), edgeThermal, 0.45);
    ornamentCol += ringHue * ringLine * 0.72;
    ornamentAlpha = max(ornamentAlpha, ringLine * 0.68);
  }

  // T5: Sovereign outer resonance arc + 4 cardinal diamond sparks
  if (uHasSovereignHalo > 0.5) {
    float rOuter = uSealRadius * 1.41;
    float rLen = length(p);
    float outerD = abs(rLen - rOuter);
    float aOut = atan(p.y, p.x) + uTime * 0.16;
    float fineTicks = 0.35 + 0.65 * pow(max(0.0, cos(aOut * 8.0)), 4.0);
    float outerLine = exp(-outerD * 260.0) * fineTicks * frameFade;
    vec3 goldIce = mix(vec3(1.0, 0.94, 0.80), edgeThermal, 0.35);
    ornamentCol += goldIce * outerLine * 0.58;
    ornamentAlpha = max(ornamentAlpha, outerLine * 0.52);

    // 4 cardinal diamond apex glints orbiting slowly
    float sparkRot = uTime * 0.12;
    for (int k = 0; k < 4; k++) {
      float ang = sparkRot + float(k) * 1.5707963;
      vec2 sp = vec2(cos(ang), sin(ang)) * rOuter;
      vec2 q = rot2(-ang) * (p - sp);
      float starD = pow(abs(q.x), 0.65) + pow(abs(q.y), 0.65);
      float pulse = 0.65 + 0.35 * sin(uTime * 2.4 + float(k) * 1.57);
      float spark = exp(-starD * 44.0) * pulse * frameFade;
      ornamentCol += vec3(1.0, 0.97, 0.90) * spark * 0.95;
      ornamentAlpha = max(ornamentAlpha, spark * 0.85);
    }
  }

  // Balance interior opacity when stacked over other Color Auras so underlying hues breathe through!
  float bodyOpacity = mix(0.92, 0.74, uHasUnderlying);
  float sealAlpha = inside * bodyOpacity;
  float coronaAlpha = clamp((nearGlow * 0.62 + farGlow * 0.30) * uCoronaStrength * frameFade, 0.0, 0.78);

  // Subtle dark velvet halo directly behind the kanji strokes so oil-slick chrome pops
  float intensityScale = clamp(uIntensity, 0.0, 2.5);
  vec3 finalRgb = (sealBody * sealAlpha + coronaCol * (1.0 - sealAlpha * 0.45) + ornamentCol) * intensityScale;
  float finalAlpha = clamp((max(sealAlpha, max(coronaAlpha, ornamentAlpha))) * min(1.25, intensityScale), 0.0, 1.0);

  // Subtle micro-dither to prevent 8-bit banding in dark corona tails
  float dither = (hash21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
  finalRgb = max(vec3(0.0), finalRgb + dither);

  // Output premultiplied RGBA
  fragColor = vec4(finalRgb, finalAlpha);
}
`;

// High-quality premultiplied supersampled mip-chain AA downsampler.
// Uses a 4x4 rotated-grid Gaussian/Lanczos-inspired filter with controllable
// edge sharpness and clean post-clamp intensity gain (keeps SEAL_FRAG_SRC
// 100% verbatim while eliminating miniature aliasing, shimmer, and scaling blur).
export const LUMEN_DOWNSAMPLE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSource;
uniform vec2 uDstRes;
uniform float uLod;
uniform float uSharpness;
uniform float uPostGain;

void main() {
  vec2 px = 1.0 / max(vec2(1.0), uDstRes);
  // 4x4 sub-pixel supersampled footprint around vUv (smooth AA without mushy blur)
  vec2 oA = px * 0.22;
  vec2 oB = px * 0.44;
  vec4 center = textureLod(uSource, vUv, uLod);
  vec4 ring1 = (
    textureLod(uSource, vUv + vec2( oA.x,  oA.y), uLod) +
    textureLod(uSource, vUv + vec2(-oA.x,  oA.y), uLod) +
    textureLod(uSource, vUv + vec2( oA.x, -oA.y), uLod) +
    textureLod(uSource, vUv + vec2(-oA.x, -oA.y), uLod)
  ) * 0.25;
  vec4 ring2 = (
    textureLod(uSource, vUv + vec2( oB.x,  0.0), uLod) +
    textureLod(uSource, vUv + vec2(-oB.x,  0.0), uLod) +
    textureLod(uSource, vUv + vec2( 0.0,  oB.y), uLod) +
    textureLod(uSource, vUv + vec2( 0.0, -oB.y), uLod)
  ) * 0.25;

  // Smooth AA base
  vec4 smoothCol = center * 0.40 + ring1 * 0.40 + ring2 * 0.20;
  // Subtle premultiplied unsharp lift for crisp hairline astral rings & star tips
  float sharpAmt = clamp(uSharpness, 0.0, 1.0) * 0.55;
  vec4 sharpened = smoothCol + (center - ring2) * sharpAmt;
  vec4 outCol = max(vec4(0.0), sharpened);
  outCol.rgb *= max(1.0, uPostGain);
  outCol.a = clamp(outCol.a * (1.0 + (max(1.0, uPostGain) - 1.0) * 0.25), 0.0, 1.0);
  fragColor = outCol;
}
`;
