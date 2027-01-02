import { useEffect, useState } from 'react';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  DEFAULT_PROTOTYPE_TUNING,
  type EssenceId,
  type PrototypeCardTuning,
} from './auraEssencePrototype';
import {
  hexToNormalizedRgb,
  loadSolarisFlareConfig,
  normalizeHex,
  saveSolarisFlareConfig,
  SOLARIS_FLARE_TIERS,
  type SolarisFlareTierKey,
} from './solarisFlareStore';
import {
  DEFAULT_KINTSUGI_FRACTURE_PATHS,
  DEFAULT_KINTSUGI_PATTERNS,
  generateKintsugiPatternPaths,
  getDefaultKintsugiPaths,
  KINTSUGI_PATTERN_STYLES,
  type KintsugiPatternMeta,
  type KintsugiPatternStyle,
} from '../utils/kintsugiPorcelainGraph';

export {
  DEFAULT_KINTSUGI_FRACTURE_PATHS,
  DEFAULT_KINTSUGI_PATTERNS,
  generateKintsugiPatternPaths,
  getDefaultKintsugiPaths,
  KINTSUGI_PATTERN_STYLES,
  type KintsugiPatternMeta,
  type KintsugiPatternStyle,
};

// =============================================================================
// GLOBAL 14-AURA PER-TIER DESIGNER STORE
// Persists custom color-wheel tints, per-tier (T1-T5) intensity/spread/speed/
// flare rim overrides, AND the global manual mixer sliders across ALL profiles.
// =============================================================================

export type AuraTierKey = SolarisFlareTierKey;
export const AURA_TIER_KEYS: readonly AuraTierKey[] = SOLARIS_FLARE_TIERS;

/**
 * Mercury visual composition mode:
 * - 'anodized': Metallic material modifier (ingests stacked Aura spatial colors as conductor albedo + T1-T5 polish evolution)
 * - 'bevel_only': Machined metallic bevel frame ONLY (inner card & stacked Auras completely untouched)
 * - 'legacy_overlay': Previous neutral silver screen-blend overlay (kept for Before/After comparison)
 */
export type MercuryMaterialMode = 'anodized' | 'bevel_only' | 'legacy_overlay';

function sanitizeMercuryMode(val: unknown): MercuryMaterialMode {
  if (val === 'legacy_overlay' || val === 'bevel_only' || val === 'anodized') return val;
  return 'anodized';
}

export type EclipseVisualVariant = 'classic' | 'kintsugi';
export type KintsugiGoldFinish = 'luminous' | 'burnished';
export type KintsugiTaperMode = 'end' | 'both' | 'none';

function sanitizeEclipseVariant(val: unknown): EclipseVisualVariant {
  return val === 'kintsugi' ? 'kintsugi' : 'classic';
}

export const KINTSUGI_MAX_PATHS = 24;

export function sanitizeKintsugiPatternStyle(val: unknown): KintsugiPatternStyle {
  if (
    val === 'obsidian_rivers' ||
    val === 'impact_nexus' ||
    val === 'porcelain_shards' ||
    val === 'tectonic_rift' ||
    val === 'shattered_lacquer'
  ) {
    return val;
  }
  return 'obsidian_rivers';
}

export interface KintsugiFracturePath {
  /** 2..6 bend vertices in normalized card coords [-0.1..1.1] (0,0 = top-left, 1,1 = bottom-right). */
  points: ReadonlyArray<readonly [number, number]>;
  /** Per-path seam thickness multiplier (0.2..2.0 — allows 10:1 river-vs-hairline contrast). */
  widthScale: number;
  /** Per-path inline edge-flake chip scale multiplier (0..1.8). */
  branchScale: number;
  /** Deterministic crack angularity / edge-chip RNG seed. */
  seed: number;
  /** Seam endpoint taper style ('none' = continuous seam, 'end' = delicate hairline fade). */
  taper: KintsugiTaperMode;
}

export interface KintsugiShaderParams {
  /** Schema version: 4 = 5-pattern Kintsugi library + exact Mercury Reflective Metal dark-theme twin. */
  presetVersion: 4;
  /** Active curated/procedural Kintsugi fracture architecture. */
  patternStyle: KintsugiPatternStyle;
  /** Base fracture seam width in logical card px (1.2..14.0). */
  seamWidth: number;
  /** Global tributary cleavage / edge-chip / micro-fleck density (0..1.5). */
  branching: number;
  /** Micro-fracture angular jaggedness / wall serration (0..1.0). */
  jaggedness: number;
  /** Molten-gold junction delta flare & trapped-island intensity (0..1.5). */
  junctionPools: number;
  /** Optional user-edited fracture paths overriding DEFAULT_KINTSUGI_PATTERNS[patternStyle][tier]. */
  customPaths?: KintsugiFracturePath[];
  /** Exact MercuryFontParams material fields driven through verbatim REFLECTIVE_FONT_FRAG */
  reflectiveTheme: MercuryReflectiveTheme; // 'dark' (default Obsidian Dark) | 'light'
  intensity: number; // 0..3.0
  metalness: number; // 0..1.0
  roughness: number; // 0..1.0
  blurStrength: number; // 0..40
  grayscale: number; // 0..1.0
  warp: number; // 0..2.0
  warpScale: number; // 0.2..4.0
  bevel: number; // 0..16.0
  shine: number; // 0..3.0
  glare: number; // 0..1.0
  antialiasing: number; // 0.5..4.0
  speed: number; // 0..3.0
  shadowDepth: number; // 0..2.0
  auraBlend: number; // 0..1.0
  tintHex: string; // Gold metallic tint hex (default '#ffd666')
  tintStrength: number; // 0..1.0 (default 1.0)
}

export const KINTSUGI_DEFAULT_GOLD_HEX = '#ffd666';

export function getKintsugiDefaultGeometry(
  style: KintsugiPatternStyle,
  tier: AuraTierKey
): { seamWidth: number; branching: number; jaggedness: number; junctionPools: number } {
  const meta =
    KINTSUGI_PATTERN_STYLES.find((m) => m.id === style) ?? KINTSUGI_PATTERN_STYLES[0];
  return meta.defaultGeometry[tier];
}

export function cloneKintsugiPath(p: KintsugiFracturePath): KintsugiFracturePath {
  return {
    points: p.points.map(([x, y]) => [x, y] as const),
    widthScale: p.widthScale,
    branchScale: p.branchScale,
    seed: p.seed,
    taper: p.taper,
  };
}

export function cloneKintsugiPaths(
  paths: ReadonlyArray<KintsugiFracturePath>
): KintsugiFracturePath[] {
  return paths.map(cloneKintsugiPath);
}

/**
 * Builds exact dark-theme Kintsugi material params cloned 1-to-1 from a Mercury
 * Reflective Metal font preset, changing ONLY the tint to gold while preserving
 * monochrome-vs-colored Aura reflection behavior when Mercury uses grayscale: 1.
 */
export function createKintsugiFromMercuryFont(
  tier: AuraTierKey,
  mercuryFont?: MercuryFontParams,
  customPaths?: KintsugiFracturePath[],
  geometryOverride?: Partial<{
    seamWidth: number;
    branching: number;
    jaggedness: number;
    junctionPools: number;
  }>,
  patternStyle: KintsugiPatternStyle = 'obsidian_rivers'
): KintsugiShaderParams {
  const src = mercuryFont ?? createDefaultMercuryFontParams(tier);
  const geom = getKintsugiDefaultGeometry(patternStyle, tier);
  const srcTintStrength = src.tintStrength ?? 0;
  const srcGray = src.grayscale ?? 0;
  // REFLECTIVE_FONT_FRAG applies grayscale AFTER uTint; if Mercury is untinted silver
  // with grayscale > 0 (e.g. React Bits Chrome), move desaturation to auraBlend so gold
  // stays richly golden instead of turning monochrome gray.
  const shiftGrayToAura = srcTintStrength < 0.1 && srcGray > 0.01;
  const effGrayscale = shiftGrayToAura ? 0.0 : srcGray;
  const effAuraBlend = shiftGrayToAura
    ? Number(((src.auraBlend ?? 0.75) * (1 - srcGray)).toFixed(3))
    : (src.auraBlend ?? 0.75);

  return {
    presetVersion: 4,
    patternStyle,
    seamWidth: geometryOverride?.seamWidth ?? geom.seamWidth,
    branching: geometryOverride?.branching ?? geom.branching,
    jaggedness: geometryOverride?.jaggedness ?? geom.jaggedness,
    junctionPools: geometryOverride?.junctionPools ?? geom.junctionPools,
    reflectiveTheme: 'dark',
    intensity: src.intensity,
    metalness: src.metalness,
    roughness: src.roughness,
    blurStrength: src.blurStrength,
    grayscale: effGrayscale,
    warp: src.warp,
    warpScale: src.warpScale,
    bevel: src.bevel,
    shine: src.shine,
    glare: src.glare,
    antialiasing: src.antialiasing,
    speed: src.speed,
    shadowDepth: src.shadowDepth ?? 0.6,
    auraBlend: effAuraBlend,
    tintHex: KINTSUGI_DEFAULT_GOLD_HEX,
    tintStrength: 1.0,
    ...(customPaths !== undefined ? { customPaths: cloneKintsugiPaths(customPaths) } : {}),
  };
}

export function createDefaultKintsugiShaderParams(tier: AuraTierKey): KintsugiShaderParams {
  return createKintsugiFromMercuryFont(tier);
}

export const KINTSUGI_MATERIAL_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  swatch: string;
  patch: Partial<KintsugiShaderParams>;
}> = [
  {
    id: 'mercury_twin_24k',
    label: 'Mercury Twin 24K',
    swatch: '#ffd666',
    patch: {
      reflectiveTheme: 'dark',
      tintHex: '#ffd666',
      tintStrength: 1.0,
      intensity: 1.28,
      metalness: 1.0,
      roughness: 0.05,
      blurStrength: 2,
      grayscale: 0.0,
      warp: 0.6,
      warpScale: 1.5,
      bevel: 8.5,
      shine: 1.65,
      glare: 0.88,
      antialiasing: 2.0,
      speed: 1.1,
      shadowDepth: 1.5,
      auraBlend: 0.75,
    },
  },
  {
    id: 'reactbits_gold',
    label: 'React Bits Gold',
    swatch: '#ffd666',
    patch: {
      reflectiveTheme: 'dark',
      tintHex: '#ffd666',
      tintStrength: 1.0,
      intensity: 1.0,
      metalness: 1.0,
      roughness: 0.3,
      blurStrength: 6,
      grayscale: 0.0,
      warp: 0.6,
      warpScale: 1.0,
      bevel: 12.0,
      shine: 1.0,
      glare: 0.5,
      antialiasing: 2.5,
      speed: 0.6,
      shadowDepth: 1.15,
      auraBlend: 0.0,
    },
  },
  {
    id: 'sovereign_deep',
    label: 'Deep Sovereign 24K',
    swatch: '#ffb833',
    patch: {
      reflectiveTheme: 'dark',
      tintHex: '#ffb833',
      tintStrength: 1.0,
      intensity: 1.35,
      metalness: 1.0,
      roughness: 0.14,
      blurStrength: 4,
      grayscale: 0.0,
      warp: 0.45,
      warpScale: 1.4,
      bevel: 9.0,
      shine: 1.55,
      glare: 0.82,
      shadowDepth: 1.4,
      auraBlend: 0.45,
    },
  },
  {
    id: 'rose_gold',
    label: 'Imperial Rose Gold',
    swatch: '#ffad87',
    patch: {
      reflectiveTheme: 'dark',
      tintHex: '#ffad87',
      tintStrength: 1.0,
      intensity: 1.26,
      metalness: 1.0,
      roughness: 0.12,
      blurStrength: 3.5,
      grayscale: 0.0,
      warp: 0.55,
      warpScale: 1.4,
      bevel: 9.0,
      shine: 1.6,
      glare: 0.8,
      shadowDepth: 1.35,
      auraBlend: 0.55,
    },
  },
  {
    id: 'champagne',
    label: 'Champagne Electrum',
    swatch: '#ffe8a3',
    patch: {
      reflectiveTheme: 'dark',
      tintHex: '#ffe8a3',
      tintStrength: 1.0,
      intensity: 1.22,
      metalness: 1.0,
      roughness: 0.1,
      blurStrength: 3,
      grayscale: 0.0,
      warp: 0.5,
      warpScale: 1.5,
      bevel: 9.5,
      shine: 1.7,
      glare: 0.85,
      shadowDepth: 1.25,
      auraBlend: 0.65,
    },
  },
];

export interface SingularityShaderParams {
  density: number; // 0.2..2.5 (1.0 = default 1.38 disk density)
  turbulence: number; // 0..2.0 (1.0 = default 4.46 disk turbulence)
  doppler: number; // 0..2.0 (1.0 = default 1.21 relativistic Doppler beaming)
  starBrightness: number; // 0..2.5 (1.0 = default lensed starfield brightness)
  cameraRollDeg: number; // -45..45 deg (default -15 deg = -0.27 rad)
  cameraPitchDeg: number; // 2..35 deg (default 9 deg = 0.16 rad)
  cameraZoom: number; // 0.6..1.5 (1.0 = default framing)
}

export interface AetherShardSpec {
  /** 3 (triangle) or 4 (quad) vertices in normalized card coords [0..1] (0,0 = top-left, 1,1 = bottom-right). */
  verts: ReadonlyArray<readonly [number, number]>;
  /** Internal back-face slab offset in logical px (shows cut crystal thickness). */
  backShift: readonly [number, number];
  /** Directional specular light vector (auto-normalized in shader). */
  lightDir: readonly [number, number];
  /** Base gossamer smoked-glass interior opacity (0..0.45). */
  bodyOpacity: number;
  /** Edge highlight luminance multiplier (0..2.5). */
  edgeBoost: number;
  /** Two focal catch points: [xNorm, yNorm, radiusNorm, strength]. */
  spots: readonly [
    readonly [number, number, number, number],
    readonly [number, number, number, number],
  ];
  /** Primary apex starburst flare: [xNorm, yNorm, sizeNorm, strength]. */
  apex: readonly [number, number, number, number];
  /** Secondary subtle glint: [xNorm, yNorm, sizeNorm, strength]. */
  secondaryApex: readonly [number, number, number, number];
  /** 0..1 localized sapphire->gold dispersion warmth bias. */
  dispBias: number;
}

export const AETHER_NONE_SPOT: readonly [number, number, number, number] = [0, 0, 0.01, 0];
export const AETHER_MAX_SHARDS = 12;
export const AETHER_MAX_FLARES = 16;

export interface AetherStarFlare {
  /** Normalized card X (-0.2..1.2). */
  x: number;
  /** Normalized card Y (-0.2..1.2). */
  y: number;
  /** Relative size vs card width (0.015..0.18). */
  size: number;
  /** Brightness / energy (0.1..2.5). */
  strength: number;
  /** Anamorphic streak length multiplier (0.0..2.5). */
  streak: number;
  /** Streak rotation angle in degrees (-180..180). */
  angleDeg: number;
  /** 0.0 = sapphire blue, 0.5 = diamond white, 1.0 = champagne gold. */
  warmth: number;
}

export function cloneAetherFlare(f: AetherStarFlare): AetherStarFlare {
  return {
    x: f.x,
    y: f.y,
    size: f.size,
    strength: f.strength,
    streak: f.streak,
    angleDeg: f.angleDeg,
    warmth: f.warmth,
  };
}

export function cloneAetherFlares(flares: ReadonlyArray<AetherStarFlare>): AetherStarFlare[] {
  return flares.map(cloneAetherFlare);
}

export const DEFAULT_AETHER_STATIC_SHARDS: Record<1 | 2 | 3 | 4 | 5, ReadonlyArray<AetherShardSpec>> = {
  // T1 · Flicker
  1: [
    {
      verts: [[-0.04, 0.225], [-0.04, 0.175], [0.64, 0.035]],
      backShift: [2.2, 2.8],
      lightDir: [-0.45, -0.89],
      bodyOpacity: 0.08,
      edgeBoost: 0.95,
      spots: [[0.015, 0.21, 0.12, 1.05], [0.27, 0.132, 0.16, 1.15]],
      apex: [0.012, 0.212, 0.042, 0.95],
      secondaryApex: [0.27, 0.132, 0.028, 0.55],
      dispBias: 0.32,
    },
    {
      verts: [[0.76, 1.03], [1.03, 0.90], [1.03, 1.03]],
      backShift: [-1.8, -2.2],
      lightDir: [0.65, 0.76],
      bodyOpacity: 0.07,
      edgeBoost: 0.85,
      spots: [[0.955, 0.935, 0.12, 0.95], AETHER_NONE_SPOT],
      apex: [0.955, 0.935, 0.032, 0.78],
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.58,
    },
  ],
  // T2 · Kindled
  2: [
    {
      verts: [[-0.04, 0.245], [0.11, 0.155], [0.58, -0.02], [0.955, 0.048]],
      backShift: [2.8, 3.8],
      lightDir: [0.58, -0.81],
      bodyOpacity: 0.11,
      edgeBoost: 1.05,
      spots: [[0.025, 0.232, 0.14, 1.05], [0.58, 0.075, 0.17, 1.15]],
      apex: [0.952, 0.048, 0.056, 1.25],
      secondaryApex: [0.025, 0.232, 0.032, 0.65],
      dispBias: 0.42,
    },
    {
      verts: [[0.68, 1.03], [1.03, 0.895], [1.03, 1.03]],
      backShift: [-2.0, -2.5],
      lightDir: [0.72, 0.69],
      bodyOpacity: 0.08,
      edgeBoost: 0.90,
      spots: [[0.96, 0.915, 0.13, 1.0], [0.78, 0.98, 0.11, 0.65]],
      apex: [0.96, 0.915, 0.038, 0.92],
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.48,
    },
  ],
  // T3 · Resonant
  3: [
    {
      verts: [[0.22, 0.16], [0.66, -0.03], [0.955, 0.068]],
      backShift: [3.2, 4.0],
      lightDir: [0.42, -0.90],
      bodyOpacity: 0.09,
      edgeBoost: 0.72,
      spots: [[0.62, 0.045, 0.15, 0.75], AETHER_NONE_SPOT],
      apex: AETHER_NONE_SPOT,
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.25,
    },
    {
      verts: [[-0.04, 0.285], [0.07, 0.175], [0.955, 0.065], [0.42, 0.205]],
      backShift: [3.0, 4.4],
      lightDir: [0.55, -0.83],
      bodyOpacity: 0.12,
      edgeBoost: 1.12,
      spots: [[0.34, 0.138, 0.16, 1.28], [0.02, 0.275, 0.13, 1.02]],
      apex: [0.952, 0.066, 0.062, 1.38],
      secondaryApex: [0.34, 0.138, 0.034, 0.78],
      dispBias: 0.36,
    },
    {
      verts: [[0.34, 1.03], [0.72, 0.835], [1.03, 0.72], [0.92, 0.88]],
      backShift: [-2.8, -3.6],
      lightDir: [-0.46, 0.89],
      bodyOpacity: 0.12,
      edgeBoost: 1.08,
      spots: [[0.69, 0.915, 0.16, 1.25], [0.985, 0.735, 0.12, 0.90]],
      apex: [0.69, 0.915, 0.044, 1.05],
      secondaryApex: [0.985, 0.735, 0.034, 0.72],
      dispBias: 0.62,
    },
  ],
  // T4 · Radiant
  4: [
    {
      verts: [[-0.04, -0.04], [0.48, -0.04], [-0.04, 0.54]],
      backShift: [3.6, 3.6],
      lightDir: [-0.72, -0.69],
      bodyOpacity: 0.075,
      edgeBoost: 0.62,
      spots: [[0.04, 0.42, 0.18, 0.65], AETHER_NONE_SPOT],
      apex: AETHER_NONE_SPOT,
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.18,
    },
    {
      verts: [[0.14, 0.17], [0.49, -0.03], [0.965, 0.055]],
      backShift: [3.2, 4.2],
      lightDir: [0.35, -0.94],
      bodyOpacity: 0.10,
      edgeBoost: 0.78,
      spots: [[0.49, 0.045, 0.15, 0.82], AETHER_NONE_SPOT],
      apex: AETHER_NONE_SPOT,
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.28,
    },
    {
      verts: [[-0.04, 0.345], [0.045, 0.205], [0.965, 0.055], [0.50, 0.225]],
      backShift: [3.0, 4.8],
      lightDir: [0.58, -0.81],
      bodyOpacity: 0.13,
      edgeBoost: 1.18,
      spots: [[0.32, 0.155, 0.18, 1.38], [0.03, 0.305, 0.14, 1.05]],
      apex: [0.962, 0.055, 0.068, 1.48],
      secondaryApex: [0.32, 0.155, 0.040, 0.92],
      dispBias: 0.38,
    },
    {
      verts: [[0.02, 0.995], [0.86, 0.83], [0.78, 0.94]],
      backShift: [-2.8, -3.5],
      lightDir: [-0.35, 0.94],
      bodyOpacity: 0.10,
      edgeBoost: 0.92,
      spots: [[0.52, 0.92, 0.18, 1.15], [0.08, 0.985, 0.12, 0.85]],
      apex: [0.52, 0.92, 0.034, 0.72],
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.56,
    },
    {
      verts: [[0.58, 0.90], [1.03, 0.61], [0.83, 0.915]],
      backShift: [-3.2, -4.2],
      lightDir: [0.64, 0.77],
      bodyOpacity: 0.125,
      edgeBoost: 1.15,
      spots: [[0.84, 0.85, 0.15, 1.22], [0.985, 0.625, 0.13, 1.05]],
      apex: [0.985, 0.625, 0.046, 1.15],
      secondaryApex: [0.84, 0.85, 0.036, 0.82],
      dispBias: 0.64,
    },
  ],
  // T5 · Apex
  5: [
    {
      verts: [[-0.04, -0.04], [0.44, -0.04], [-0.04, 0.58]],
      backShift: [3.8, 3.8],
      lightDir: [-0.74, -0.67],
      bodyOpacity: 0.075,
      edgeBoost: 0.62,
      spots: [[0.04, 0.44, 0.18, 0.68], AETHER_NONE_SPOT],
      apex: AETHER_NONE_SPOT,
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.16,
    },
    {
      verts: [[-0.04, 0.28], [0.34, -0.03], [0.98, 0.042], [0.72, 0.245]],
      backShift: [3.6, 4.6],
      lightDir: [0.42, -0.91],
      bodyOpacity: 0.095,
      edgeBoost: 0.78,
      spots: [[0.62, 0.10, 0.18, 0.82], AETHER_NONE_SPOT],
      apex: AETHER_NONE_SPOT,
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.26,
    },
    {
      verts: [[-0.04, 0.195], [0.44, -0.02], [0.98, 0.042], [0.42, 0.165]],
      backShift: [3.0, 4.2],
      lightDir: [0.54, -0.84],
      bodyOpacity: 0.115,
      edgeBoost: 1.16,
      spots: [[0.35, 0.135, 0.19, 1.48], [0.72, 0.068, 0.15, 0.92]],
      apex: [0.35, 0.135, 0.048, 1.08],
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.34,
    },
    {
      verts: [[-0.04, 0.365], [0.14, 0.215], [0.98, 0.042], [0.44, 0.265]],
      backShift: [3.2, 5.0],
      lightDir: [0.60, -0.80],
      bodyOpacity: 0.13,
      edgeBoost: 1.24,
      spots: [[0.095, 0.285, 0.16, 1.32], [0.52, 0.215, 0.15, 0.95]],
      apex: [0.975, 0.042, 0.076, 1.62],
      secondaryApex: [0.095, 0.285, 0.042, 0.96],
      dispBias: 0.50,
    },
    {
      verts: [[0.02, 1.03], [0.18, 0.875], [1.03, 0.845], [1.03, 1.03]],
      backShift: [-3.0, -3.8],
      lightDir: [-0.52, 0.85],
      bodyOpacity: 0.09,
      edgeBoost: 0.85,
      spots: [[0.21, 0.88, 0.15, 1.05], AETHER_NONE_SPOT],
      apex: [0.21, 0.88, 0.032, 0.72],
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.58,
    },
    {
      verts: [[0.03, 1.02], [0.34, 0.845], [1.03, 0.525], [0.86, 0.86]],
      backShift: [-3.2, -4.4],
      lightDir: [-0.34, 0.94],
      bodyOpacity: 0.115,
      edgeBoost: 1.06,
      spots: [[0.52, 0.86, 0.17, 1.15], [0.26, 0.915, 0.14, 0.92]],
      apex: AETHER_NONE_SPOT,
      secondaryApex: AETHER_NONE_SPOT,
      dispBias: 0.44,
    },
    {
      verts: [[0.58, 1.03], [0.79, 0.755], [1.03, 0.515], [0.88, 0.885]],
      backShift: [-3.4, -4.8],
      lightDir: [0.64, 0.77],
      bodyOpacity: 0.13,
      edgeBoost: 1.24,
      spots: [[0.855, 0.855, 0.18, 1.52], [0.99, 0.525, 0.14, 1.15]],
      apex: [0.855, 0.855, 0.062, 1.48],
      secondaryApex: [0.99, 0.525, 0.048, 1.18],
      dispBias: 0.68,
    },
  ],
};

export function cloneAetherShard(s: AetherShardSpec): AetherShardSpec {
  return {
    verts: s.verts.map(([x, y]) => [x, y] as const),
    backShift: [s.backShift[0], s.backShift[1]],
    lightDir: [s.lightDir[0], s.lightDir[1]],
    bodyOpacity: s.bodyOpacity,
    edgeBoost: s.edgeBoost,
    spots: [
      [s.spots[0][0], s.spots[0][1], s.spots[0][2], s.spots[0][3]],
      [s.spots[1][0], s.spots[1][1], s.spots[1][2], s.spots[1][3]],
    ],
    apex: [s.apex[0], s.apex[1], s.apex[2], s.apex[3]],
    secondaryApex: [
      s.secondaryApex[0],
      s.secondaryApex[1],
      s.secondaryApex[2],
      s.secondaryApex[3],
    ],
    dispBias: s.dispBias,
  };
}

export function cloneAetherShards(shards: ReadonlyArray<AetherShardSpec>): AetherShardSpec[] {
  return shards.map(cloneAetherShard);
}

export interface AetherShaderParams {
  facetDepth: number; // 0.1..1.0 (bevel depth / Snell rim radius)
  refraction: number; // 0.0..1.0 (Snell IOR displacement scale)
  dispersion: number; // 0.0..1.5 (RGB chromatic aberration spread)
  crystalClarity: number; // 0.1..1.0 (optical transmittance & clarity)
  edgeGleam: number; // 0.0..2.0 (edge gleam & apex flare multiplier)
  parallax: number; // 0.0..2.0 (internal slab sheen & thickness)
  /** Optional user-edited custom cut-crystal shards for this tier (undefined = built-in reference). */
  customShards?: AetherShardSpec[];
  /** Optional extra user-placed diamond starflares for this tier (up to AETHER_MAX_FLARES). */
  customFlares?: AetherStarFlare[];
}

export function createDefaultAetherShaderParams(tier: AuraTierKey): AetherShaderParams {
  const presets: Record<AuraTierKey, AetherShaderParams> = {
    1: {
      facetDepth: 0.45,
      refraction: 0.36,
      dispersion: 0.90,
      crystalClarity: 0.95,
      edgeGleam: 1.05,
      parallax: 0.55,
    },
    2: {
      facetDepth: 0.55,
      refraction: 0.44,
      dispersion: 1.02,
      crystalClarity: 0.93,
      edgeGleam: 1.18,
      parallax: 0.72,
    },
    3: {
      facetDepth: 0.65,
      refraction: 0.52,
      dispersion: 1.15,
      crystalClarity: 0.91,
      edgeGleam: 1.32,
      parallax: 0.88,
    },
    4: {
      facetDepth: 0.75,
      refraction: 0.58,
      dispersion: 1.25,
      crystalClarity: 0.89,
      edgeGleam: 1.44,
      parallax: 1.02,
    },
    5: {
      facetDepth: 0.85,
      refraction: 0.65,
      dispersion: 1.35,
      crystalClarity: 0.88,
      edgeGleam: 1.55,
      parallax: 1.15,
    },
  };
  return { ...presets[tier] };
}

export const DEFAULT_AETHER_SHADER_PARAMS: AetherShaderParams = createDefaultAetherShaderParams(3);

export const AETHER_SHADER_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  swatch: string;
  params: AetherShaderParams;
}> = [
  {
    id: 'diamond',
    label: 'Diamond Prism',
    swatch: '#e0f2fe',
    params: {
      facetDepth: 0.82,
      refraction: 0.65,
      dispersion: 1.35,
      crystalClarity: 0.92,
      edgeGleam: 1.55,
      parallax: 1.12,
    },
  },
  {
    id: 'quartz',
    label: 'Clear Quartz',
    swatch: '#bae6fd',
    params: {
      facetDepth: 0.60,
      refraction: 0.42,
      dispersion: 0.65,
      crystalClarity: 0.96,
      edgeGleam: 1.18,
      parallax: 0.82,
    },
  },
  {
    id: 'spectral',
    label: 'Spectral Dispersion',
    swatch: '#a5b4fc',
    params: {
      facetDepth: 0.95,
      refraction: 0.78,
      dispersion: 1.5,
      crystalClarity: 0.88,
      edgeGleam: 1.65,
      parallax: 1.25,
    },
  },
  {
    id: 'whisper',
    label: 'Subtle Glint',
    swatch: '#7dd3fc',
    params: {
      facetDepth: 0.38,
      refraction: 0.28,
      dispersion: 0.45,
      crystalClarity: 0.96,
      edgeGleam: 0.85,
      parallax: 0.55,
    },
  },
];

export const DEFAULT_SINGULARITY_SHADER_PARAMS: SingularityShaderParams = {
  density: 1.0,
  turbulence: 1.0,
  doppler: 1.0,
  starBrightness: 1.0,
  cameraRollDeg: -15,
  cameraPitchDeg: 9,
  cameraZoom: 1.0,
};

export interface MercuryShaderParams {
  metalness: number; // 0..1
  roughness: number; // 0..1
  blurStrength: number; // 0..40
  grayscale: number; // 0..1 (desaturates reflection tint)
  warp: number; // 0..2
  warpScale: number; // 0.2..4
  shine: number; // 0..3
  bevel: number; // 0..16
  glare: number; // 0..1
  radiusPx: number; // 0..48 (card corner radius override)
  antialiasing: number; // 0.5..4.0 (SDF edge & corner bevel AA multiplier)
}

export type MercuryFontEngine = 'neon_metal' | 'reflective_card';
export type MercuryReflectiveTheme = 'dark' | 'light';

export interface MercuryFontParams {
  enabled: boolean; // Independent toggle for metallic kanji font effect
  fontEngine?: MercuryFontEngine; // 'neon_metal' (unified studio chrome) | 'reflective_card' (React Bits ReflectiveCard stroke engine)
  reflectiveTheme?: MercuryReflectiveTheme; // Used by 'reflective_card': 'dark' (smoked obsidian) | 'light' (brushed platinum)
  intensity: number; // 0..3.0 (overall metallic luster on the kanji glyph)
  metalness: number; // 0..1.0 (0 = matte ivory ink, 1 = liquid mirror chrome kanji)
  roughness: number; // 0..1.0 (0 = mirror reflection, 1 = brushed satin grain)
  blurStrength: number; // 0..40 px (reflection softness inside glyph strokes)
  grayscale: number; // 0..1.0 (desaturates metallic tint & color reflections)
  warp: number; // 0..2.0 (liquid-mercury undulating wave distortion inside glyph)
  warpScale: number; // 0.2..4.0 (wave size/frequency of liquid-mercury ripples)
  bevel: number; // 0..16.0 px (3D embossed chisel depth on kanji strokes)
  shine: number; // 0..3.0 (sweeping diagonal specular ribbon across glyph)
  glare: number; // 0..1.0 (pointer-tracked specular glint spot on glyph)
  antialiasing: number; // 0.5..4.0 (edge & emboss crispness/softness)
  speed: number; // 0..3.0 (ambient shine & ripple drift speed; 0 = paused)
  tintHex: string; // Independent metallic tint hex for the kanji font
  tintStrength: number; // 0..1.0 (0 = pure silver/platinum, 1 = full custom metal tint)
  auraBlend: number; // 0..1.0 (blends stacked Aura hues & Celestial rainbow foil into metallic kanji)
  shadowDepth: number; // 0..2.0 (engraved 3D drop shadow depth)
}

export function createDefaultMercuryFontParams(tier: AuraTierKey): MercuryFontParams {
  const presets: Record<AuraTierKey, MercuryFontParams> = {
    1: {
      enabled: true,
      intensity: 0.78,
      metalness: 0.55,
      roughness: 0.52,
      blurStrength: 10,
      grayscale: 0.0,
      warp: 0.15,
      warpScale: 1.8,
      bevel: 1.5,
      shine: 0.45,
      glare: 0.25,
      antialiasing: 2.0,
      speed: 0.75,
      tintHex: '#cbd5e1',
      tintStrength: 0.0,
      auraBlend: 0.75,
      shadowDepth: 0.7,
    },
    2: {
      enabled: true,
      intensity: 0.9,
      metalness: 0.72,
      roughness: 0.38,
      blurStrength: 8,
      grayscale: 0.0,
      warp: 0.25,
      warpScale: 1.8,
      bevel: 3.0,
      shine: 0.75,
      glare: 0.4,
      antialiasing: 2.0,
      speed: 0.88,
      tintHex: '#dce4ef',
      tintStrength: 0.0,
      auraBlend: 0.75,
      shadowDepth: 0.9,
    },
    3: {
      enabled: true,
      intensity: 1.0,
      metalness: 0.86,
      roughness: 0.24,
      blurStrength: 6,
      grayscale: 0.0,
      warp: 0.4,
      warpScale: 1.8,
      bevel: 4.5,
      shine: 1.05,
      glare: 0.55,
      antialiasing: 2.0,
      speed: 1.0,
      tintHex: '#e2e8f0',
      tintStrength: 0.0,
      auraBlend: 0.75,
      shadowDepth: 1.1,
    },
    4: {
      enabled: true,
      intensity: 1.14,
      metalness: 0.95,
      roughness: 0.12,
      blurStrength: 4,
      grayscale: 0.0,
      warp: 0.5,
      warpScale: 1.6,
      bevel: 6.5,
      shine: 1.35,
      glare: 0.72,
      antialiasing: 2.0,
      speed: 1.05,
      tintHex: '#f1f5f9',
      tintStrength: 0.0,
      auraBlend: 0.75,
      shadowDepth: 1.3,
    },
    5: {
      enabled: true,
      intensity: 1.28,
      metalness: 1.0,
      roughness: 0.05,
      blurStrength: 2,
      grayscale: 0.0,
      warp: 0.6,
      warpScale: 1.5,
      bevel: 8.5,
      shine: 1.65,
      glare: 0.88,
      antialiasing: 2.0,
      speed: 1.1,
      tintHex: '#ffffff',
      tintStrength: 0.0,
      auraBlend: 0.75,
      shadowDepth: 1.5,
    },
  };
  return {
    fontEngine: 'neon_metal',
    reflectiveTheme: 'dark',
    ...presets[tier],
  };
}

export const DEFAULT_MERCURY_FONT_PARAMS: MercuryFontParams = createDefaultMercuryFontParams(3);

export const MERCURY_FONT_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  swatch: string;
  params: MercuryFontParams;
}> = [
  {
    id: 'reactbits',
    label: 'React Bits Chrome',
    swatch: '#94a3b8',
    params: {
      enabled: true,
      fontEngine: 'reflective_card',
      reflectiveTheme: 'dark',
      intensity: 1.0,
      metalness: 1.0,
      roughness: 0.3,
      blurStrength: 6,
      grayscale: 1.0,
      warp: 0.6,
      warpScale: 1.0,
      bevel: 12.0,
      shine: 1.0,
      glare: 0.5,
      antialiasing: 2.5,
      speed: 0.6,
      tintHex: '#ffffff',
      tintStrength: 0.0,
      auraBlend: 0.75,
      shadowDepth: 1.15,
    },
  },
  {
    id: 'chrome',
    label: 'Liquid Chrome',
    swatch: '#f8fafc',
    params: {
      enabled: true,
      intensity: 1.2,
      metalness: 1.0,
      roughness: 0.06,
      blurStrength: 3,
      grayscale: 0.0,
      warp: 0.55,
      warpScale: 1.5,
      bevel: 7.5,
      shine: 1.55,
      glare: 0.8,
      antialiasing: 2.0,
      speed: 1.0,
      tintHex: '#ffffff',
      tintStrength: 0.0,
      auraBlend: 0.8,
      shadowDepth: 1.35,
    },
  },
  {
    id: 'brushed',
    label: 'Brushed Steel',
    swatch: '#cbd5e1',
    params: {
      enabled: true,
      intensity: 1.0,
      metalness: 0.88,
      roughness: 0.58,
      blurStrength: 8,
      grayscale: 0.6,
      warp: 0.1,
      warpScale: 2.2,
      bevel: 4.5,
      shine: 0.9,
      glare: 0.45,
      antialiasing: 2.0,
      speed: 0.85,
      tintHex: '#cbd5e1',
      tintStrength: 0.15,
      auraBlend: 0.45,
      shadowDepth: 1.1,
    },
  },
  {
    id: 'gold',
    label: 'Liquid Gold',
    swatch: '#f59e0b',
    params: {
      enabled: true,
      intensity: 1.25,
      metalness: 1.0,
      roughness: 0.12,
      blurStrength: 4,
      grayscale: 0.0,
      warp: 0.45,
      warpScale: 1.6,
      bevel: 7.0,
      shine: 1.6,
      glare: 0.85,
      antialiasing: 2.0,
      speed: 1.0,
      tintHex: '#fbbf24',
      tintStrength: 0.85,
      auraBlend: 0.25,
      shadowDepth: 1.4,
    },
  },
  {
    id: 'obsidian',
    label: 'Obsidian Steel',
    swatch: '#475569',
    params: {
      enabled: true,
      intensity: 0.88,
      metalness: 0.95,
      roughness: 0.16,
      blurStrength: 6,
      grayscale: 0.9,
      warp: 0.35,
      warpScale: 1.8,
      bevel: 8.0,
      shine: 1.4,
      glare: 0.78,
      antialiasing: 2.0,
      speed: 0.9,
      tintHex: '#64748b',
      tintStrength: 0.7,
      auraBlend: 0.3,
      shadowDepth: 1.6,
    },
  },
  {
    id: 'rose',
    label: 'Rose Titanium',
    swatch: '#f4a8b8',
    params: {
      enabled: true,
      intensity: 1.18,
      metalness: 0.96,
      roughness: 0.14,
      blurStrength: 5,
      grayscale: 0.0,
      warp: 0.45,
      warpScale: 1.5,
      bevel: 6.5,
      shine: 1.45,
      glare: 0.72,
      antialiasing: 2.0,
      speed: 1.0,
      tintHex: '#f4a8b8',
      tintStrength: 0.78,
      auraBlend: 0.25,
      shadowDepth: 1.25,
    },
  },
  {
    id: 'cobalt',
    label: 'Cobalt Chrome',
    swatch: '#60a5fa',
    params: {
      enabled: true,
      intensity: 1.2,
      metalness: 0.98,
      roughness: 0.1,
      blurStrength: 4,
      grayscale: 0.0,
      warp: 0.5,
      warpScale: 1.4,
      bevel: 7.0,
      shine: 1.5,
      glare: 0.78,
      antialiasing: 2.0,
      speed: 1.05,
      tintHex: '#60a5fa',
      tintStrength: 0.75,
      auraBlend: 0.25,
      shadowDepth: 1.3,
    },
  },
];

export const DEFAULT_MERCURY_SHADER_PARAMS: MercuryShaderParams = {
  metalness: 1.0,
  roughness: 0.2,
  blurStrength: 6,
  grayscale: 0.0,
  warp: 0.45,
  warpScale: 1.8,
  shine: 1.15,
  bevel: 9.5,
  glare: 0.55,
  radiusPx: 14,
  antialiasing: 2.0,
};

export const MERCURY_MATERIAL_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  hex: string;
  params: MercuryShaderParams;
}> = [
  {
    id: 'steel',
    label: 'Steel',
    hex: '#ffffff',
    params: {
      metalness: 1,
      roughness: 0,
      blurStrength: 6,
      grayscale: 0,
      shine: 0,
      glare: 0,
      warp: 0,
      warpScale: 3,
      bevel: 9.5,
      radiusPx: 40,
      antialiasing: 2.0,
    },
  },
  {
    id: 'mirror',
    label: 'Liquid Mirror',
    hex: '#e2e8f0',
    params: {
      metalness: 1,
      roughness: 0.06,
      blurStrength: 4,
      grayscale: 0.2,
      shine: 1.35,
      glare: 0.72,
      warp: 0.65,
      warpScale: 1.4,
      bevel: 10,
      radiusPx: 16,
      antialiasing: 2.0,
    },
  },
  {
    id: 'brushed',
    label: 'Brushed Chrome',
    hex: '#cbd5e1',
    params: {
      metalness: 0.95,
      roughness: 0.34,
      blurStrength: 8,
      grayscale: 0.6,
      shine: 1.05,
      glare: 0.48,
      warp: 0.15,
      warpScale: 2.2,
      bevel: 6,
      radiusPx: 14,
      antialiasing: 2.0,
    },
  },
  {
    id: 'obsidian',
    label: 'Obsidian Foil',
    hex: '#94a3b8',
    params: {
      metalness: 0.85,
      roughness: 0.18,
      blurStrength: 10,
      grayscale: 1.0,
      shine: 0.95,
      glare: 0.65,
      warp: 0.4,
      warpScale: 1.8,
      bevel: 12,
      radiusPx: 14,
      antialiasing: 2.0,
    },
  },
  {
    id: 'titanium',
    label: 'Titanium Satin',
    hex: '#b8c7dc',
    params: {
      metalness: 0.9,
      roughness: 0.46,
      blurStrength: 14,
      grayscale: 0.1,
      shine: 1.25,
      glare: 0.38,
      warp: 0.25,
      warpScale: 2.8,
      bevel: 8,
      radiusPx: 20,
      antialiasing: 2.0,
    },
  },
  {
    id: 'rose',
    label: 'Molten Rose',
    hex: '#f4c6c0',
    params: {
      metalness: 1.0,
      roughness: 0.14,
      blurStrength: 6,
      grayscale: 0.0,
      shine: 1.4,
      glare: 0.7,
      warp: 0.55,
      warpScale: 1.5,
      bevel: 9.5,
      radiusPx: 18,
      antialiasing: 2.0,
    },
  },
];

export interface AuraTierCustomSettings {
  hex: string; // Custom color-wheel tint (#rrggbb)
  colorTintStrength: number; // 0..1 (0 = original curated palette, 1 = full custom tint)
  intensity: number; // 0..3.0 (scales Aura's signature FX energy)
  rimIntensity: number; // 0..3.0 (VGPU Flare Rim intensity; Solaris's primary effect, optional on others)
  spread: number; // 0..2.0 (flare/glow/bloom spread & reach)
  speed: number; // 0..3.0 (animation speed multiplier; 0 = paused)
  centerClear: number; // 0..1.0 (protects center kanji from inward glow/flare)
  singularity?: SingularityShaderParams; // Dedicated ray-marched Black Hole controls
  mercury?: MercuryShaderParams; // Dedicated Reflective Chrome Plate / Bevel controls
  mercuryFont?: MercuryFontParams; // Independent per-tier Metallic Kanji Font controls
  aether?: AetherShaderParams; // Dedicated Crystalline Depth refraction & dispersion controls
  kintsugi?: KintsugiShaderParams; // Dedicated Eclipse Kintsugi reflective gold inlay controls
}

export interface PerAuraGlobalConfig {
  enabled: boolean; // Admin toggle: render this Aura's visual layer globally
  tiers: Record<AuraTierKey, AuraTierCustomSettings>;
}

export interface GlobalAuraConfig {
  version: 1;
  applyGlobally: boolean; // Master switch: apply saved presets & mixer across all profiles
  tiltStrengthDeg: number; // Global 3D hover tilt strength across ALL Auras (0..25 deg)
  mercuryMaterialMode: MercuryMaterialMode; // Anodized material modifier vs legacy silver overlay
  eclipseVisualVariant: EclipseVisualVariant; // Original Eclipse vs Reflective Gold Kintsugi
  /** Normalized back-to-front visual stacking order across all 14 Auras (index 0 = backmost, index 13 = frontmost). */
  layerOrder: EssenceId[];
  updatedAt: number;
  globalTuning: PrototypeCardTuning;
  auras: Record<EssenceId, PerAuraGlobalConfig>;
}

/**
 * Default visual stacking hierarchy (back -> front):
 * ambient/atmospheric color & motif bases -> spatial/gravitational distortion ->
 * optical crystal refraction (Aether) -> inlaid/reflective foreground material ->
 * specular optical flare, celestial pinnacle foil & perimeter rim.
 */
export const DEFAULT_AURA_LAYER_ORDER: readonly EssenceId[] = [
  'starlight',
  'sakura',
  'aurora',
  'tsukiyomi',
  'hibiki',
  'sumi',
  'quasar',
  'singularity',
  'kotodama',
  'eclipse',
  'mercury',
  'redshift',
  'celestial',
  'solaris',
];

const VALID_ESSENCE_ID_SET = new Set<string>(CONDENSED_ESSENCE_ORDER);

/**
 * Normalizes any persisted, imported, partial, or legacy layerOrder array into a
 * complete deduplicated 14-Aura back-to-front list. Missing Auras are appended in
 * their default relative order without dropping any Aura or settings.
 */
export function normalizeAuraLayerOrder(raw: unknown): EssenceId[] {
  const seen = new Set<EssenceId>();
  const out: EssenceId[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && VALID_ESSENCE_ID_SET.has(item)) {
        const id = item as EssenceId;
        if (!seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
    }
  }
  for (const id of DEFAULT_AURA_LAYER_ORDER) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function auraLayerOrderEqual(
  a: ReadonlyArray<EssenceId> | undefined,
  b: ReadonlyArray<EssenceId> | undefined
): boolean {
  const na = normalizeAuraLayerOrder(a);
  const nb = normalizeAuraLayerOrder(b);
  if (na.length !== nb.length) return false;
  for (let i = 0; i < na.length; i++) {
    if (na[i] !== nb[i]) return false;
  }
  return true;
}

export interface AuraCompositePlan {
  /** Complete normalized back-to-front 14-Aura order. */
  normalizedOrder: EssenceId[];
  /** Active enabled Auras in effective back-to-front visual order. */
  activeOrder: EssenceId[];
  /** Back-to-front rank (0..13) for every Aura; higher = visually in front. */
  rankByAura: Record<EssenceId, number>;
  /** Strictly increasing non-colliding z-index for every Aura (10..36). */
  zIndexByAura: Record<EssenceId, number>;
  /** Canvas2D motif Auras rendered below the lowest active WebGL2 surface (on base canvasRef, zIndex 1). */
  canvas2dBackAuras: EssenceId[];
  /** Canvas2D motif Auras rendered above at least one WebGL2 surface AND below Aether (on midMotifCanvasRef). */
  canvas2dMidAuras: EssenceId[];
  /** Canvas2D motif Auras rendered above all WebGL2 surfaces below them (on upperMotifCanvasRef). */
  canvas2dFrontAuras: EssenceId[];
  /** Dynamic z-index for midMotifCanvasRef (below Aether, above lower WebGL2 layers). */
  midMotifZIndex: number;
  /** Dynamic z-index for upperMotifCanvasRef (above WebGL2 layers ranked below these motifs). */
  upperMotifZIndex: number;
  /** Active WebGL2 surface Auras ranked strictly below Aether, in back-to-front order, sampled by Aether refraction. */
  aetherLowerWebglAuras: Array<'singularity' | 'eclipse' | 'mercury'>;
  /** Effective z-index for Mercury's plate/bevel layer. */
  mercuryPlateZIndex: number;
  /** Kanji foreground canvas z-index (always legible above card surface Auras). */
  kanjiZIndex: number;
  /** Mercury WebGL2 Kanji Font z-index (always legible directly atop kanji back-glow). */
  mercuryFontZIndex: number;
  /** Whether midMotifCanvasRef is included in Aether's sampled lower composite. */
  aetherSamplesMidMotifs: boolean;
}

const CANVAS2D_MOTIF_AURAS = new Set<EssenceId>([
  'starlight',
  'sakura',
  'aurora',
  'tsukiyomi',
  'hibiki',
  'sumi',
  'quasar',
  'redshift',
  'celestial',
  'eclipse',
  'singularity',
  'kotodama',
]);

/**
 * Pure shared compositing planner consumed by BOTH AuraEvolutionCard and regression tests.
 * Computes exact z-indices, Canvas2D bucket splits, and Aether's lower-layer refraction inputs
 * directly from the normalized back-to-front layerOrder.
 */
export function resolveAuraCompositePlan(params: {
  layerOrder: ReadonlyArray<EssenceId> | undefined;
  activeTiers: Partial<Record<EssenceId, number>>;
  enabledMap?: Partial<Record<EssenceId, boolean>>;
  mercuryMaterialMode: MercuryMaterialMode;
  eclipseVisualVariant: EclipseVisualVariant;
  liveWebgl?: {
    singularity?: boolean;
    mercury?: boolean;
    kotodama?: boolean;
    kintsugi?: boolean;
  };
}): AuraCompositePlan {
  const normalizedOrder = normalizeAuraLayerOrder(params.layerOrder);
  const rankByAura = {} as Record<EssenceId, number>;
  const zIndexByAura = {} as Record<EssenceId, number>;
  normalizedOrder.forEach((id, idx) => {
    rankByAura[id] = idx;
    zIndexByAura[id] = 10 + idx * 2; // 10, 12, ..., 36
  });

  const isActive = (id: EssenceId): boolean => {
    if (params.enabledMap && params.enabledMap[id] === false) return false;
    return (params.activeTiers[id] ?? 0) >= 0.6;
  };

  const activeOrder = normalizedOrder.filter((id) => isActive(id));

  const singularityWebgl = isActive('singularity') && (params.liveWebgl?.singularity ?? true);
  const aetherWebgl = isActive('kotodama') && (params.liveWebgl?.kotodama ?? true);
  const kintsugiWebgl =
    isActive('eclipse') &&
    params.eclipseVisualVariant === 'kintsugi' &&
    (params.liveWebgl?.kintsugi ?? true);
  const mercuryWebgl = isActive('mercury') && (params.liveWebgl?.mercury ?? true);
  // In 'anodized' mode when stacked, Mercury modulates the base mesh substrate at zIndex 2
  // so it never opaque-occludes Auras placed behind it; in 'bevel_only'/'legacy_overlay',
  // Mercury's plate/bevel participates directly at its layerOrder zIndex!
  const mercuryInterleaved =
    mercuryWebgl && params.mercuryMaterialMode !== 'anodized';
  const mercuryAnodizedSubstrate =
    mercuryWebgl && params.mercuryMaterialMode === 'anodized';

  const activeWebglRanks: number[] = [];
  if (singularityWebgl) activeWebglRanks.push(rankByAura.singularity);
  if (aetherWebgl) activeWebglRanks.push(rankByAura.kotodama);
  if (kintsugiWebgl) activeWebglRanks.push(rankByAura.eclipse);
  if (mercuryInterleaved) activeWebglRanks.push(rankByAura.mercury);

  // When Mercury runs as an opaque 'anodized' metallic substrate at zIndex 2,
  // Canvas2D motifs must never stay on zIndex 1 behind the opaque plate; promote
  // them to mid/front buckets so particles/crescents stay visible and ordered!
  const minWebglRank = mercuryAnodizedSubstrate
    ? -1
    : activeWebglRanks.length > 0
      ? Math.min(...activeWebglRanks)
      : Number.POSITIVE_INFINITY;
  const aetherRank = aetherWebgl ? rankByAura.kotodama : -1;

  const canvas2dBackAuras: EssenceId[] = [];
  const canvas2dMidAuras: EssenceId[] = [];
  const canvas2dFrontAuras: EssenceId[] = [];

  for (const id of activeOrder) {
    if (!CANVAS2D_MOTIF_AURAS.has(id)) continue;
    // Skip Auras whose dedicated WebGL2 pass is live (avoid double-drawing)
    if (id === 'singularity' && singularityWebgl) continue;
    if (id === 'kotodama' && aetherWebgl) continue;
    if (id === 'eclipse' && kintsugiWebgl) continue;

    const r = rankByAura[id];
    if (r < minWebglRank) {
      canvas2dBackAuras.push(id);
    } else if (aetherWebgl && r < aetherRank) {
      canvas2dMidAuras.push(id);
    } else if (mercuryAnodizedSubstrate && !aetherWebgl && activeWebglRanks.length > 0 && r < Math.min(...activeWebglRanks)) {
      canvas2dMidAuras.push(id);
    } else {
      canvas2dFrontAuras.push(id);
    }
  }

  const aetherLowerWebglAuras: Array<'singularity' | 'eclipse' | 'mercury'> = [];
  if (aetherWebgl) {
    // When anodized Mercury serves as the zIndex 2 metallic substrate, always sample it first!
    if (mercuryAnodizedSubstrate) {
      aetherLowerWebglAuras.push('mercury');
    }
    for (const id of activeOrder) {
      if (rankByAura[id] >= aetherRank) break;
      if (id === 'singularity' && singularityWebgl) aetherLowerWebglAuras.push('singularity');
      else if (id === 'eclipse' && kintsugiWebgl) aetherLowerWebglAuras.push('eclipse');
      else if (id === 'mercury' && mercuryInterleaved) aetherLowerWebglAuras.push('mercury');
    }
  }

  const midMotifZIndex =
    canvas2dMidAuras.length > 0
      ? Math.max(...canvas2dMidAuras.map((id) => zIndexByAura[id])) + 1
      : 9;
  const upperMotifZIndex =
    canvas2dFrontAuras.length > 0
      ? Math.max(...canvas2dFrontAuras.map((id) => zIndexByAura[id])) + 1
      : 39;

  const mercuryPlateZIndex =
    params.mercuryMaterialMode === 'anodized' ? 2 : zIndexByAura.mercury;

  return {
    normalizedOrder,
    activeOrder,
    rankByAura,
    zIndexByAura,
    canvas2dBackAuras,
    canvas2dMidAuras,
    canvas2dFrontAuras,
    midMotifZIndex,
    upperMotifZIndex,
    aetherLowerWebglAuras,
    mercuryPlateZIndex,
    kanjiZIndex: 50,
    mercuryFontZIndex: 52,
    aetherSamplesMidMotifs: aetherWebgl && canvas2dMidAuras.length > 0,
  };
}

export const GLOBAL_AURA_CONFIG_KEY = 'kurogane_global_aura_config_v1';
const GLOBAL_AURA_CONFIG_EVENT = 'kurogane-global-aura-config-updated';

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function createDefaultAuraTierSettings(
  id: EssenceId,
  tier: AuraTierKey
): AuraTierCustomSettings {
  const def = CONDENSED_ESSENCES[id];
  if (id === 'solaris') {
    const sDef = {
      1: { hex: '#ff9a3c', intensity: 1.0, spread: 0.65, speed: 0.75, centerClear: 0.7 },
      2: { hex: '#ff9533', intensity: 1.3, spread: 0.8, speed: 0.88, centerClear: 0.65 },
      3: { hex: '#ff902b', intensity: 1.6, spread: 0.92, speed: 1.0, centerClear: 0.62 },
      4: { hex: '#ff8d24', intensity: 1.85, spread: 1.0, speed: 1.0, centerClear: 0.6 },
      5: { hex: '#ff8f29', intensity: 2.0, spread: 1.05, speed: 1.0, centerClear: 0.6 },
    }[tier];
    return {
      hex: sDef.hex,
      colorTintStrength: 1.0,
      intensity: sDef.intensity,
      rimIntensity: sDef.intensity,
      spread: sDef.spread,
      speed: sDef.speed,
      centerClear: sDef.centerClear,
    };
  }
  if (id === 'singularity') {
    return {
      hex: normalizeHex(def.primaryHex, '#c084fc'),
      colorTintStrength: 0.0, // iconic monochrome Interstellar black hole by default
      intensity: 1.0,
      rimIntensity: 0.0,
      spread: 1.0,
      speed: 1.0,
      centerClear: 0.62,
      singularity: { ...DEFAULT_SINGULARITY_SHADER_PARAMS },
    };
  }
  if (id === 'mercury') {
    return {
      hex: '#e2e8f0',
      colorTintStrength: 0.0, // pure liquid platinum/chrome by default
      intensity: 1.0,
      rimIntensity: 0.0,
      spread: 1.0,
      speed: 1.0,
      centerClear: 0.62,
      mercury: { ...DEFAULT_MERCURY_SHADER_PARAMS },
      mercuryFont: createDefaultMercuryFontParams(tier),
    };
  }
  if (id === 'kotodama') {
    return {
      hex: '#7dd3fc',
      colorTintStrength: 0.0, // optically clear diamond crystal by default
      intensity: 1.0,
      rimIntensity: 0.0,
      spread: 1.0,
      speed: 1.0,
      centerClear: 0.62,
      aether: createDefaultAetherShaderParams(tier),
    };
  }
  if (id === 'eclipse') {
    return {
      hex: normalizeHex(def.primaryHex, '#f6cd5d'),
      colorTintStrength: 0.0,
      intensity: 1.0,
      rimIntensity: 0.0,
      spread: 1.0,
      speed: 1.0,
      centerClear: 0.62,
      kintsugi: createDefaultKintsugiShaderParams(tier),
    };
  }
  return {
    hex: normalizeHex(def.primaryHex, '#b3bfff'),
    colorTintStrength: 0.0, // preserves original curated palette until user tints it
    intensity: 1.0,
    rimIntensity: 0.0, // opt-in VGPU Flare Rim for non-Solaris Auras
    spread: 1.0,
    speed: 1.0,
    centerClear: 0.62,
  };
}

export function createDefaultPerAuraConfig(id: EssenceId): PerAuraGlobalConfig {
  return {
    enabled: true,
    tiers: {
      1: createDefaultAuraTierSettings(id, 1),
      2: createDefaultAuraTierSettings(id, 2),
      3: createDefaultAuraTierSettings(id, 3),
      4: createDefaultAuraTierSettings(id, 4),
      5: createDefaultAuraTierSettings(id, 5),
    },
  };
}

export function createDefaultGlobalAuraConfig(): GlobalAuraConfig {
  const auras = {} as Record<EssenceId, PerAuraGlobalConfig>;
  for (const id of CONDENSED_ESSENCE_ORDER) {
    auras[id] = createDefaultPerAuraConfig(id);
  }
  return {
    version: 1,
    applyGlobally: true,
    tiltStrengthDeg: 10,
    mercuryMaterialMode: 'anodized',
    eclipseVisualVariant: 'classic',
    layerOrder: [...DEFAULT_AURA_LAYER_ORDER],
    updatedAt: 0,
    globalTuning: { ...DEFAULT_PROTOTYPE_TUNING },
    auras,
  };
}

function sanitizeSingularity(
  raw: Partial<SingularityShaderParams> | undefined
): SingularityShaderParams {
  const d = DEFAULT_SINGULARITY_SHADER_PARAMS;
  return {
    density: clamp(raw?.density, 0.2, 2.5, d.density),
    turbulence: clamp(raw?.turbulence, 0, 2.0, d.turbulence),
    doppler: clamp(raw?.doppler, 0, 2.0, d.doppler),
    starBrightness: clamp(raw?.starBrightness, 0, 2.5, d.starBrightness),
    cameraRollDeg: clamp(raw?.cameraRollDeg, -45, 45, d.cameraRollDeg),
    cameraPitchDeg: clamp(raw?.cameraPitchDeg, 2, 35, d.cameraPitchDeg),
    cameraZoom: clamp(raw?.cameraZoom, 0.6, 1.5, d.cameraZoom),
  };
}

function sanitizeMercury(
  raw: Partial<MercuryShaderParams> | undefined
): MercuryShaderParams {
  const d = DEFAULT_MERCURY_SHADER_PARAMS;
  return {
    metalness: clamp(raw?.metalness, 0, 1, d.metalness),
    roughness: clamp(raw?.roughness, 0, 1, d.roughness),
    blurStrength: clamp(raw?.blurStrength, 0, 40, d.blurStrength),
    grayscale: clamp(raw?.grayscale, 0, 1, d.grayscale),
    warp: clamp(raw?.warp, 0, 2, d.warp),
    warpScale: clamp(raw?.warpScale, 0.2, 4, d.warpScale),
    shine: clamp(raw?.shine, 0, 3, d.shine),
    bevel: clamp(raw?.bevel, 0, 16, d.bevel),
    glare: clamp(raw?.glare, 0, 1, d.glare),
    radiusPx: clamp(raw?.radiusPx, 0, 48, d.radiusPx),
    antialiasing: clamp(raw?.antialiasing, 0.5, 4.0, d.antialiasing),
  };
}

function sanitizeMercuryFont(
  raw: Partial<MercuryFontParams> | undefined,
  tier: AuraTierKey
): MercuryFontParams {
  const d = createDefaultMercuryFontParams(tier);
  const fontEngine: MercuryFontEngine =
    raw?.fontEngine === 'reflective_card' ? 'reflective_card' : 'neon_metal';
  const reflectiveTheme: MercuryReflectiveTheme =
    raw?.reflectiveTheme === 'light' ? 'light' : 'dark';
  return {
    enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : d.enabled,
    fontEngine,
    reflectiveTheme,
    intensity: clamp(raw?.intensity, 0, 3.0, d.intensity),
    metalness: clamp(raw?.metalness, 0, 1.0, d.metalness),
    roughness: clamp(raw?.roughness, 0, 1.0, d.roughness),
    blurStrength: clamp(raw?.blurStrength, 0, 40, d.blurStrength),
    grayscale: clamp(raw?.grayscale, 0, 1.0, d.grayscale),
    warp: clamp(raw?.warp, 0, 2.0, d.warp),
    warpScale: clamp(raw?.warpScale, 0.2, 4.0, d.warpScale),
    bevel: clamp(raw?.bevel, 0, 16.0, d.bevel),
    shine: clamp(raw?.shine, 0, 3.0, d.shine),
    glare: clamp(raw?.glare, 0, 1.0, d.glare),
    antialiasing: clamp(raw?.antialiasing, 0.5, 4.0, d.antialiasing),
    speed: clamp(raw?.speed, 0, 3.0, d.speed),
    tintHex: normalizeHex(raw?.tintHex, d.tintHex),
    tintStrength: clamp(raw?.tintStrength, 0, 1.0, d.tintStrength),
    auraBlend: clamp(raw?.auraBlend, 0, 1.0, d.auraBlend),
    shadowDepth: clamp(raw?.shadowDepth, 0, 2.0, d.shadowDepth),
  };
}

function sanitizeSpot4(raw: unknown): readonly [number, number, number, number] {
  if (!Array.isArray(raw) || raw.length < 4) return AETHER_NONE_SPOT;
  return [
    clamp(raw[0], -0.6, 1.6, 0),
    clamp(raw[1], -0.6, 1.6, 0),
    clamp(raw[2], 0.005, 0.6, 0.04),
    clamp(raw[3], 0, 2.5, 0),
  ];
}

function sanitizeAetherShard(raw: unknown): AetherShardSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<AetherShardSpec>;
  if (!Array.isArray(r.verts) || r.verts.length < 3) return null;
  const verts = r.verts.slice(0, 4).map((pt) => {
    const arr = Array.isArray(pt) ? pt : [0, 0];
    return [clamp(arr[0], -0.6, 1.6, 0.5), clamp(arr[1], -0.6, 1.6, 0.5)] as const;
  });
  const bs = Array.isArray(r.backShift) ? r.backShift : [2.8, 3.6];
  const ld = Array.isArray(r.lightDir) ? r.lightDir : [0.5, -0.86];
  const rawSpots = Array.isArray(r.spots) ? r.spots : [];
  return {
    verts,
    backShift: [clamp(bs[0], -12, 12, 2.8), clamp(bs[1], -12, 12, 3.6)],
    lightDir: [clamp(ld[0], -1, 1, 0.5), clamp(ld[1], -1, 1, -0.86)],
    bodyOpacity: clamp(r.bodyOpacity, 0, 0.45, 0.1),
    edgeBoost: clamp(r.edgeBoost, 0, 2.5, 1.0),
    spots: [sanitizeSpot4(rawSpots[0]), sanitizeSpot4(rawSpots[1])],
    apex: sanitizeSpot4(r.apex),
    secondaryApex: sanitizeSpot4(r.secondaryApex),
    dispBias: clamp(r.dispBias, 0, 1, 0.4),
  };
}

function sanitizeAetherFlare(raw: unknown): AetherStarFlare | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<AetherStarFlare>;
  return {
    x: clamp(r.x, -0.2, 1.2, 0.5),
    y: clamp(r.y, -0.2, 1.2, 0.5),
    size: clamp(r.size, 0.015, 0.18, 0.055),
    strength: clamp(r.strength, 0.05, 2.5, 1.25),
    streak: clamp(r.streak, 0.0, 2.5, 1.0),
    angleDeg: clamp(r.angleDeg, -180, 180, 0),
    warmth: clamp(r.warmth, 0.0, 1.0, 0.72),
  };
}

function sanitizeAether(
  raw: Partial<AetherShaderParams> | undefined,
  tier: AuraTierKey
): AetherShaderParams {
  const d = createDefaultAetherShaderParams(tier);
  let customShards: AetherShardSpec[] | undefined;
  if (Array.isArray(raw?.customShards)) {
    customShards = raw.customShards
      .slice(0, AETHER_MAX_SHARDS)
      .map(sanitizeAetherShard)
      .filter((x): x is AetherShardSpec => x !== null);
  }
  let customFlares: AetherStarFlare[] | undefined;
  if (Array.isArray(raw?.customFlares)) {
    customFlares = raw.customFlares
      .slice(0, AETHER_MAX_FLARES)
      .map(sanitizeAetherFlare)
      .filter((x): x is AetherStarFlare => x !== null);
  }
  return {
    facetDepth: clamp(raw?.facetDepth, 0.1, 1.0, d.facetDepth),
    refraction: clamp(raw?.refraction, 0.0, 1.0, d.refraction),
    dispersion: clamp(raw?.dispersion, 0.0, 1.5, d.dispersion),
    crystalClarity: clamp(raw?.crystalClarity, 0.1, 1.0, d.crystalClarity),
    edgeGleam: clamp(raw?.edgeGleam, 0.0, 2.0, d.edgeGleam),
    parallax: clamp(raw?.parallax, 0.0, 2.0, d.parallax),
    ...(customShards !== undefined ? { customShards } : {}),
    ...(customFlares !== undefined && customFlares.length > 0 ? { customFlares } : {}),
  };
}

function aetherFlaresEqual(
  a: ReadonlyArray<AetherStarFlare> | undefined,
  b: ReadonlyArray<AetherStarFlare> | undefined
): boolean {
  const la = a?.length ?? 0;
  const lb = b?.length ?? 0;
  if (la !== lb) return false;
  if (!a || !b) return true;
  for (let i = 0; i < la; i++) {
    const fa = a[i];
    const fb = b[i];
    if (
      Math.abs(fa.x - fb.x) >= 0.001 ||
      Math.abs(fa.y - fb.y) >= 0.001 ||
      Math.abs(fa.size - fb.size) >= 0.001 ||
      Math.abs(fa.strength - fb.strength) >= 0.005 ||
      Math.abs(fa.streak - fb.streak) >= 0.01 ||
      Math.abs(fa.angleDeg - fb.angleDeg) >= 0.25 ||
      Math.abs(fa.warmth - fb.warmth) >= 0.005
    ) {
      return false;
    }
  }
  return true;
}

function spot4Equal(
  a: readonly [number, number, number, number],
  b: readonly [number, number, number, number]
): boolean {
  return (
    Math.abs(a[0] - b[0]) < 0.001 &&
    Math.abs(a[1] - b[1]) < 0.001 &&
    Math.abs(a[2] - b[2]) < 0.001 &&
    Math.abs(a[3] - b[3]) < 0.005
  );
}

function aetherShardsEqual(
  a: ReadonlyArray<AetherShardSpec> | undefined,
  b: ReadonlyArray<AetherShardSpec> | undefined
): boolean {
  if (a === undefined && b === undefined) return true;
  if (a === undefined || b === undefined) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const sa = a[i];
    const sb = b[i];
    if (sa.verts.length !== sb.verts.length) return false;
    for (let v = 0; v < sa.verts.length; v++) {
      if (
        Math.abs(sa.verts[v][0] - sb.verts[v][0]) >= 0.001 ||
        Math.abs(sa.verts[v][1] - sb.verts[v][1]) >= 0.001
      ) {
        return false;
      }
    }
    if (
      Math.abs(sa.backShift[0] - sb.backShift[0]) >= 0.05 ||
      Math.abs(sa.backShift[1] - sb.backShift[1]) >= 0.05 ||
      Math.abs(sa.lightDir[0] - sb.lightDir[0]) >= 0.01 ||
      Math.abs(sa.lightDir[1] - sb.lightDir[1]) >= 0.01 ||
      Math.abs(sa.bodyOpacity - sb.bodyOpacity) >= 0.002 ||
      Math.abs(sa.edgeBoost - sb.edgeBoost) >= 0.01 ||
      Math.abs(sa.dispBias - sb.dispBias) >= 0.005 ||
      !spot4Equal(sa.spots[0], sb.spots[0]) ||
      !spot4Equal(sa.spots[1], sb.spots[1]) ||
      !spot4Equal(sa.apex, sb.apex) ||
      !spot4Equal(sa.secondaryApex, sb.secondaryApex)
    ) {
      return false;
    }
  }
  return true;
}

function sanitizeKintsugiPath(raw: unknown): KintsugiFracturePath | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<KintsugiFracturePath>;
  if (!Array.isArray(r.points) || r.points.length < 2) return null;
  const points = r.points.slice(0, 6).map((pt) => {
    const arr = Array.isArray(pt) ? pt : [0.5, 0.5];
    return [clamp(arr[0], -0.15, 1.15, 0.5), clamp(arr[1], -0.15, 1.15, 0.5)] as const;
  });
  const taper: KintsugiTaperMode =
    r.taper === 'both' || r.taper === 'end' ? r.taper : 'none';
  return {
    points,
    widthScale: clamp(r.widthScale, 0.2, 2.0, 1.0),
    branchScale: clamp(r.branchScale, 0, 1.8, 1.0),
    seed: Math.round(clamp(r.seed, 1, 99999, 101)),
    taper,
  };
}

function sanitizeCustomPathsFrom(raw: unknown): KintsugiFracturePath[] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const arr = (raw as { customPaths?: unknown }).customPaths;
  if (!Array.isArray(arr)) return undefined;
  return arr
    .slice(0, KINTSUGI_MAX_PATHS)
    .map(sanitizeKintsugiPath)
    .filter((x): x is KintsugiFracturePath => x !== null);
}

function sanitizeKintsugi(
  raw: Partial<KintsugiShaderParams> | undefined,
  tier: AuraTierKey,
  fallbackMercuryFont?: MercuryFontParams
): KintsugiShaderParams {
  const patternStyle = sanitizeKintsugiPatternStyle(raw?.patternStyle);
  const d = createKintsugiFromMercuryFont(
    tier,
    fallbackMercuryFont,
    undefined,
    undefined,
    patternStyle
  );
  const customPaths = sanitizeCustomPathsFrom(raw);
  const legacy = (raw ?? {}) as {
    goldTintHex?: unknown;
    auraReflection?: unknown;
    recessDepth?: unknown;
  };
  const reflectiveTheme: MercuryReflectiveTheme =
    raw?.reflectiveTheme === 'light' ? 'light' : 'dark';
  const rawTintHex =
    typeof raw?.tintHex === 'string'
      ? raw.tintHex
      : typeof legacy.goldTintHex === 'string'
        ? legacy.goldTintHex
        : d.tintHex;
  const rawAuraBlend =
    typeof raw?.auraBlend === 'number'
      ? raw.auraBlend
      : typeof legacy.auraReflection === 'number'
        ? legacy.auraReflection
        : d.auraBlend;
  const rawShadowDepth =
    typeof raw?.shadowDepth === 'number'
      ? raw.shadowDepth
      : typeof legacy.recessDepth === 'number'
        ? legacy.recessDepth
        : d.shadowDepth;
  return {
    presetVersion: 4,
    patternStyle,
    seamWidth: clamp(raw?.seamWidth, 1.2, 14.0, d.seamWidth),
    branching: clamp(raw?.branching, 0, 1.5, d.branching),
    jaggedness: clamp(raw?.jaggedness, 0, 1.0, d.jaggedness),
    junctionPools: clamp(raw?.junctionPools, 0, 1.5, d.junctionPools),
    reflectiveTheme,
    intensity: clamp(raw?.intensity, 0, 3.0, d.intensity),
    metalness: clamp(raw?.metalness, 0, 1.0, d.metalness),
    roughness: clamp(raw?.roughness, 0, 1.0, d.roughness),
    blurStrength: clamp(raw?.blurStrength, 0, 40, d.blurStrength),
    grayscale: clamp(raw?.grayscale, 0, 1.0, d.grayscale),
    warp: clamp(raw?.warp, 0, 2.0, d.warp),
    warpScale: clamp(raw?.warpScale, 0.2, 4.0, d.warpScale),
    bevel: clamp(raw?.bevel, 0, 16.0, d.bevel),
    shine: clamp(raw?.shine, 0, 3.0, d.shine),
    glare: clamp(raw?.glare, 0, 1.0, d.glare),
    antialiasing: clamp(raw?.antialiasing, 0.5, 4.0, d.antialiasing),
    speed: clamp(raw?.speed, 0, 3.0, d.speed),
    shadowDepth: clamp(rawShadowDepth, 0, 2.0, d.shadowDepth),
    auraBlend: clamp(rawAuraBlend, 0, 1.0, d.auraBlend),
    tintHex: normalizeHex(rawTintHex, d.tintHex),
    tintStrength: clamp(raw?.tintStrength, 0, 1.0, d.tintStrength),
    ...(customPaths !== undefined ? { customPaths } : {}),
  };
}

function kintsugiPathsEqual(
  a: ReadonlyArray<KintsugiFracturePath> | undefined,
  b: ReadonlyArray<KintsugiFracturePath> | undefined
): boolean {
  if (a === undefined && b === undefined) return true;
  if (a === undefined || b === undefined) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const pa = a[i];
    const pb = b[i];
    if (pa.points.length !== pb.points.length) return false;
    if (
      Math.abs(pa.widthScale - pb.widthScale) >= 0.005 ||
      Math.abs(pa.branchScale - pb.branchScale) >= 0.005 ||
      pa.seed !== pb.seed ||
      pa.taper !== pb.taper
    ) {
      return false;
    }
    for (let j = 0; j < pa.points.length; j++) {
      if (
        Math.abs(pa.points[j][0] - pb.points[j][0]) >= 0.001 ||
        Math.abs(pa.points[j][1] - pb.points[j][1]) >= 0.001
      ) {
        return false;
      }
    }
  }
  return true;
}

function sanitizeTier(
  id: EssenceId,
  tier: AuraTierKey,
  raw: Partial<AuraTierCustomSettings> | undefined,
  fallbackMercuryFont?: MercuryFontParams
): AuraTierCustomSettings {
  const d = createDefaultAuraTierSettings(id, tier);
  const intensity = clamp(raw?.intensity, 0, 3.0, d.intensity);
  const base: AuraTierCustomSettings = {
    hex: normalizeHex(raw?.hex, d.hex),
    colorTintStrength:
      id === 'solaris' ? 1.0 : clamp(raw?.colorTintStrength, 0, 1.0, d.colorTintStrength),
    intensity,
    rimIntensity:
      id === 'solaris'
        ? intensity
        : id === 'singularity'
          ? 0
          : clamp(raw?.rimIntensity, 0, 3.0, d.rimIntensity),
    spread: clamp(raw?.spread, 0, 2.0, d.spread),
    speed: clamp(raw?.speed, 0, 3.0, d.speed),
    centerClear: clamp(raw?.centerClear, 0, 1.0, d.centerClear),
  };
  if (id === 'singularity') {
    base.singularity = sanitizeSingularity(raw?.singularity);
  }
  if (id === 'mercury') {
    base.mercury = sanitizeMercury(raw?.mercury);
    base.mercuryFont = sanitizeMercuryFont(raw?.mercuryFont, tier);
  }
  if (id === 'kotodama') {
    base.aether = sanitizeAether(raw?.aether, tier);
  }
  if (id === 'eclipse') {
    base.kintsugi = sanitizeKintsugi(raw?.kintsugi, tier, fallbackMercuryFont);
  }
  return base;
}

function sanitizeTuning(raw: Partial<PrototypeCardTuning> | undefined): PrototypeCardTuning {
  const d = DEFAULT_PROTOTYPE_TUNING;
  return {
    vibrancy: clamp(raw?.vibrancy, 0.2, 1.6, d.vibrancy),
    blendSpread: clamp(raw?.blendSpread, 0, 1.0, d.blendSpread),
    neonGlow: clamp(raw?.neonGlow, 0, 1.8, d.neonGlow),
    metallicReflection: clamp(raw?.metallicReflection, 0, 1.8, d.metallicReflection),
    chromaticAberration: clamp(raw?.chromaticAberration, 0, 1.8, d.chromaticAberration),
    lensFlareIntensity: clamp(raw?.lensFlareIntensity, 0, 1.8, d.lensFlareIntensity),
    rainbowSpeed: clamp(raw?.rainbowSpeed, 0, 2.5, d.rainbowSpeed),
    voidContrast: clamp(raw?.voidContrast, 0, 1.0, d.voidContrast),
    foilAndMotes: clamp(raw?.foilAndMotes, 0, 1.5, d.foilAndMotes),
    contourOpacity: clamp(raw?.contourOpacity, 0, 1.0, d.contourOpacity),
    hollowStroke: clamp(raw?.hollowStroke, 0.8, 3.2, d.hollowStroke),
    breathSpeed: clamp(raw?.breathSpeed, 0, 2.5, d.breathSpeed),
    tilt3D: typeof raw?.tilt3D === 'boolean' ? raw.tilt3D : d.tilt3D,
    minimalCard: typeof raw?.minimalCard === 'boolean' ? raw.minimalCard : d.minimalCard,
    soundEnabled: typeof raw?.soundEnabled === 'boolean' ? raw.soundEnabled : d.soundEnabled,
  };
}

export function auraTierSettingsEqual(
  a: AuraTierCustomSettings,
  b: AuraTierCustomSettings
): boolean {
  const baseEq =
    normalizeHex(a.hex) === normalizeHex(b.hex) &&
    Math.abs(a.colorTintStrength - b.colorTintStrength) < 0.001 &&
    Math.abs(a.intensity - b.intensity) < 0.001 &&
    Math.abs(a.rimIntensity - b.rimIntensity) < 0.001 &&
    Math.abs(a.spread - b.spread) < 0.001 &&
    Math.abs(a.speed - b.speed) < 0.001 &&
    Math.abs(a.centerClear - b.centerClear) < 0.001;
  if (!baseEq) return false;
  if (a.singularity || b.singularity) {
    const sa = a.singularity ?? DEFAULT_SINGULARITY_SHADER_PARAMS;
    const sb = b.singularity ?? DEFAULT_SINGULARITY_SHADER_PARAMS;
    const singEq =
      Math.abs(sa.density - sb.density) < 0.001 &&
      Math.abs(sa.turbulence - sb.turbulence) < 0.001 &&
      Math.abs(sa.doppler - sb.doppler) < 0.001 &&
      Math.abs(sa.starBrightness - sb.starBrightness) < 0.001 &&
      Math.abs(sa.cameraRollDeg - sb.cameraRollDeg) < 0.01 &&
      Math.abs(sa.cameraPitchDeg - sb.cameraPitchDeg) < 0.01 &&
      Math.abs(sa.cameraZoom - sb.cameraZoom) < 0.001;
    if (!singEq) return false;
  }
  if (a.mercury || b.mercury) {
    const ma = a.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS;
    const mb = b.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS;
    const mercEq =
      Math.abs(ma.metalness - mb.metalness) < 0.001 &&
      Math.abs(ma.roughness - mb.roughness) < 0.001 &&
      Math.abs(ma.blurStrength - mb.blurStrength) < 0.01 &&
      Math.abs(ma.grayscale - mb.grayscale) < 0.001 &&
      Math.abs(ma.warp - mb.warp) < 0.001 &&
      Math.abs(ma.warpScale - mb.warpScale) < 0.001 &&
      Math.abs(ma.shine - mb.shine) < 0.001 &&
      Math.abs(ma.bevel - mb.bevel) < 0.01 &&
      Math.abs(ma.glare - mb.glare) < 0.001 &&
      Math.abs(ma.radiusPx - mb.radiusPx) < 0.1 &&
      Math.abs(ma.antialiasing - mb.antialiasing) < 0.01;
    if (!mercEq) return false;
  }
  if (a.mercuryFont || b.mercuryFont) {
    const fa = a.mercuryFont ?? DEFAULT_MERCURY_FONT_PARAMS;
    const fb = b.mercuryFont ?? DEFAULT_MERCURY_FONT_PARAMS;
    const fontEq =
      fa.enabled === fb.enabled &&
      (fa.fontEngine ?? 'neon_metal') === (fb.fontEngine ?? 'neon_metal') &&
      (fa.reflectiveTheme ?? 'dark') === (fb.reflectiveTheme ?? 'dark') &&
      Math.abs(fa.intensity - fb.intensity) < 0.001 &&
      Math.abs(fa.metalness - fb.metalness) < 0.001 &&
      Math.abs(fa.roughness - fb.roughness) < 0.001 &&
      Math.abs(fa.blurStrength - fb.blurStrength) < 0.01 &&
      Math.abs(fa.grayscale - fb.grayscale) < 0.001 &&
      Math.abs(fa.warp - fb.warp) < 0.001 &&
      Math.abs(fa.warpScale - fb.warpScale) < 0.001 &&
      Math.abs(fa.bevel - fb.bevel) < 0.01 &&
      Math.abs(fa.shine - fb.shine) < 0.001 &&
      Math.abs(fa.glare - fb.glare) < 0.001 &&
      Math.abs(fa.antialiasing - fb.antialiasing) < 0.01 &&
      Math.abs(fa.speed - fb.speed) < 0.001 &&
      normalizeHex(fa.tintHex) === normalizeHex(fb.tintHex) &&
      Math.abs(fa.tintStrength - fb.tintStrength) < 0.001 &&
      Math.abs(fa.auraBlend - fb.auraBlend) < 0.001 &&
      Math.abs(fa.shadowDepth - fb.shadowDepth) < 0.001;
    if (!fontEq) return false;
  }
  if (a.aether || b.aether) {
    const aa = a.aether ?? DEFAULT_AETHER_SHADER_PARAMS;
    const ab = b.aether ?? DEFAULT_AETHER_SHADER_PARAMS;
    const aetherEq =
      Math.abs(aa.facetDepth - ab.facetDepth) < 0.001 &&
      Math.abs(aa.refraction - ab.refraction) < 0.001 &&
      Math.abs(aa.dispersion - ab.dispersion) < 0.001 &&
      Math.abs(aa.crystalClarity - ab.crystalClarity) < 0.001 &&
      Math.abs(aa.edgeGleam - ab.edgeGleam) < 0.001 &&
      Math.abs(aa.parallax - ab.parallax) < 0.001 &&
      aetherShardsEqual(aa.customShards, ab.customShards) &&
      aetherFlaresEqual(aa.customFlares, ab.customFlares);
    if (!aetherEq) return false;
  }
  if (a.kintsugi || b.kintsugi) {
    const ka = a.kintsugi ?? createDefaultKintsugiShaderParams(3);
    const kb = b.kintsugi ?? createDefaultKintsugiShaderParams(3);
    const kintEq =
      ka.patternStyle === kb.patternStyle &&
      Math.abs(ka.seamWidth - kb.seamWidth) < 0.01 &&
      Math.abs(ka.branching - kb.branching) < 0.005 &&
      Math.abs(ka.jaggedness - kb.jaggedness) < 0.005 &&
      Math.abs(ka.junctionPools - kb.junctionPools) < 0.005 &&
      ka.reflectiveTheme === kb.reflectiveTheme &&
      Math.abs(ka.intensity - kb.intensity) < 0.005 &&
      Math.abs(ka.metalness - kb.metalness) < 0.005 &&
      Math.abs(ka.roughness - kb.roughness) < 0.005 &&
      Math.abs(ka.blurStrength - kb.blurStrength) < 0.02 &&
      Math.abs(ka.grayscale - kb.grayscale) < 0.005 &&
      Math.abs(ka.warp - kb.warp) < 0.005 &&
      Math.abs(ka.warpScale - kb.warpScale) < 0.005 &&
      Math.abs(ka.bevel - kb.bevel) < 0.02 &&
      Math.abs(ka.shine - kb.shine) < 0.005 &&
      Math.abs(ka.glare - kb.glare) < 0.005 &&
      Math.abs(ka.antialiasing - kb.antialiasing) < 0.01 &&
      Math.abs(ka.speed - kb.speed) < 0.005 &&
      Math.abs(ka.shadowDepth - kb.shadowDepth) < 0.005 &&
      Math.abs(ka.auraBlend - kb.auraBlend) < 0.005 &&
      normalizeHex(ka.tintHex) === normalizeHex(kb.tintHex) &&
      Math.abs(ka.tintStrength - kb.tintStrength) < 0.005 &&
      kintsugiPathsEqual(ka.customPaths, kb.customPaths);
    if (!kintEq) return false;
  }
  return true;
}

export function tuningEqual(a: PrototypeCardTuning, b: PrototypeCardTuning): boolean {
  return (
    Math.abs(a.vibrancy - b.vibrancy) < 0.001 &&
    Math.abs(a.blendSpread - b.blendSpread) < 0.001 &&
    Math.abs(a.neonGlow - b.neonGlow) < 0.001 &&
    Math.abs(a.metallicReflection - b.metallicReflection) < 0.001 &&
    Math.abs(a.chromaticAberration - b.chromaticAberration) < 0.001 &&
    Math.abs(a.lensFlareIntensity - b.lensFlareIntensity) < 0.001 &&
    Math.abs(a.rainbowSpeed - b.rainbowSpeed) < 0.001 &&
    Math.abs(a.voidContrast - b.voidContrast) < 0.001 &&
    Math.abs(a.foilAndMotes - b.foilAndMotes) < 0.001 &&
    Math.abs(a.contourOpacity - b.contourOpacity) < 0.001 &&
    Math.abs(a.hollowStroke - b.hollowStroke) < 0.001 &&
    Math.abs(a.breathSpeed - b.breathSpeed) < 0.001 &&
    a.tilt3D === b.tilt3D &&
    a.minimalCard === b.minimalCard &&
    a.soundEnabled === b.soundEnabled
  );
}

export function perAuraConfigEqual(a: PerAuraGlobalConfig, b: PerAuraGlobalConfig): boolean {
  if (a.enabled !== b.enabled) return false;
  return AURA_TIER_KEYS.every((k) => auraTierSettingsEqual(a.tiers[k], b.tiers[k]));
}

export function cloneTierSettings(t: AuraTierCustomSettings): AuraTierCustomSettings {
  return {
    ...t,
    ...(t.singularity ? { singularity: { ...t.singularity } } : {}),
    ...(t.mercury ? { mercury: { ...t.mercury } } : {}),
    ...(t.mercuryFont ? { mercuryFont: { ...t.mercuryFont } } : {}),
    ...(t.aether
      ? {
          aether: {
            ...t.aether,
            ...(t.aether.customShards !== undefined
              ? { customShards: cloneAetherShards(t.aether.customShards) }
              : {}),
            ...(t.aether.customFlares !== undefined
              ? { customFlares: cloneAetherFlares(t.aether.customFlares) }
              : {}),
          },
        }
      : {}),
    ...(t.kintsugi
      ? {
          kintsugi: {
            ...t.kintsugi,
            ...(t.kintsugi.customPaths !== undefined
              ? { customPaths: cloneKintsugiPaths(t.kintsugi.customPaths) }
              : {}),
          },
        }
      : {}),
  };
}

export function cloneGlobalAuraConfig(cfg: GlobalAuraConfig): GlobalAuraConfig {
  const auras = {} as Record<EssenceId, PerAuraGlobalConfig>;
  for (const id of CONDENSED_ESSENCE_ORDER) {
    const src = cfg.auras[id];
    auras[id] = {
      enabled: src.enabled,
      tiers: {
        1: cloneTierSettings(src.tiers[1]),
        2: cloneTierSettings(src.tiers[2]),
        3: cloneTierSettings(src.tiers[3]),
        4: cloneTierSettings(src.tiers[4]),
        5: cloneTierSettings(src.tiers[5]),
      },
    };
  }
  return {
    version: 1,
    applyGlobally: cfg.applyGlobally,
    tiltStrengthDeg: clamp(cfg.tiltStrengthDeg, 0, 25, 10),
    mercuryMaterialMode: sanitizeMercuryMode(cfg.mercuryMaterialMode),
    eclipseVisualVariant: sanitizeEclipseVariant(cfg.eclipseVisualVariant),
    layerOrder: normalizeAuraLayerOrder(cfg.layerOrder),
    updatedAt: cfg.updatedAt,
    globalTuning: { ...cfg.globalTuning },
    auras,
  };
}

export function loadGlobalAuraConfig(): GlobalAuraConfig {
  const fallback = createDefaultGlobalAuraConfig();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(GLOBAL_AURA_CONFIG_KEY);
    if (!raw) {
      // Seamless migration from earlier standalone Solaris Flare Rim store
      const legacySolaris = loadSolarisFlareConfig();
      fallback.auras.solaris.enabled = legacySolaris.enabled;
      for (const k of AURA_TIER_KEYS) {
        const s = legacySolaris.tiers[k];
        fallback.auras.solaris.tiers[k] = {
          hex: normalizeHex(s.hex, '#ff8f29'),
          colorTintStrength: 1.0,
          intensity: s.intensity,
          rimIntensity: s.intensity,
          spread: s.spread,
          speed: s.speed,
          centerClear: s.centerClear,
        };
      }
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<GlobalAuraConfig> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const auras = {} as Record<EssenceId, PerAuraGlobalConfig>;
    // Sanitize Mercury first so Eclipse Kintsugi can seed/migrate directly from the user's
    // current saved Mercury T1-T5 font presets (v<2) or preserve saved v2 material while
    // upgrading legacy twig geometry to connected porcelain shards (v3).
    const pMerc = parsed.auras?.mercury;
    auras.mercury = {
      enabled: typeof pMerc?.enabled === 'boolean' ? pMerc.enabled : true,
      tiers: {
        1: sanitizeTier('mercury', 1, pMerc?.tiers?.[1]),
        2: sanitizeTier('mercury', 2, pMerc?.tiers?.[2]),
        3: sanitizeTier('mercury', 3, pMerc?.tiers?.[3]),
        4: sanitizeTier('mercury', 4, pMerc?.tiers?.[4]),
        5: sanitizeTier('mercury', 5, pMerc?.tiers?.[5]),
      },
    };
    for (const id of CONDENSED_ESSENCE_ORDER) {
      if (id === 'mercury') continue;
      const pAura = parsed.auras?.[id];
      if (id === 'eclipse') {
        const eTiers = {} as Record<AuraTierKey, AuraTierCustomSettings>;
        for (const t of AURA_TIER_KEYS) {
          const rawTier = pAura?.tiers?.[t];
          const mercFont = auras.mercury.tiers[t].mercuryFont;
          const rawK = rawTier?.kintsugi as (Omit<Partial<KintsugiShaderParams>, 'presetVersion'> & { presetVersion?: number }) | undefined;
          const pv = rawK?.presetVersion ?? 0;
          const baseTier = sanitizeTier('eclipse', t, rawTier, mercFont);
          if (pv === 3 && baseTier.kintsugi) {
            if (rawK?.customPaths !== undefined) {
              // Preserve user's custom v3 porcelain edits under 'porcelain_shards'
              baseTier.kintsugi = {
                ...baseTier.kintsugi,
                presetVersion: 4,
                patternStyle: 'porcelain_shards',
              };
            } else {
              // Upgrade unmodified v3 default to new flagship 'obsidian_rivers' while preserving all gold material sliders
              const g = getKintsugiDefaultGeometry('obsidian_rivers', t);
              baseTier.kintsugi = {
                ...baseTier.kintsugi,
                presetVersion: 4,
                patternStyle: 'obsidian_rivers',
                seamWidth: g.seamWidth,
                branching: g.branching,
                jaggedness: g.jaggedness,
                junctionPools: g.junctionPools,
              };
            }
          } else if (pv === 2 && baseTier.kintsugi) {
            const g = getKintsugiDefaultGeometry('obsidian_rivers', t);
            baseTier.kintsugi = {
              ...baseTier.kintsugi,
              presetVersion: 4,
              patternStyle: 'obsidian_rivers',
              seamWidth: g.seamWidth,
              branching: g.branching,
              jaggedness: g.jaggedness,
              junctionPools: g.junctionPools,
            };
            delete baseTier.kintsugi.customPaths;
          } else if (pv !== 4) {
            baseTier.kintsugi = createKintsugiFromMercuryFont(t, mercFont);
          }
          eTiers[t] = baseTier;
        }
        auras.eclipse = {
          enabled: typeof pAura?.enabled === 'boolean' ? pAura.enabled : true,
          tiers: eTiers,
        };
        continue;
      }
      auras[id] = {
        enabled: typeof pAura?.enabled === 'boolean' ? pAura.enabled : true,
        tiers: {
          1: sanitizeTier(id, 1, pAura?.tiers?.[1]),
          2: sanitizeTier(id, 2, pAura?.tiers?.[2]),
          3: sanitizeTier(id, 3, pAura?.tiers?.[3]),
          4: sanitizeTier(id, 4, pAura?.tiers?.[4]),
          5: sanitizeTier(id, 5, pAura?.tiers?.[5]),
        },
      };
    }
    return {
      version: 1,
      applyGlobally: typeof parsed.applyGlobally === 'boolean' ? parsed.applyGlobally : true,
      tiltStrengthDeg: clamp(parsed.tiltStrengthDeg, 0, 25, 10),
      mercuryMaterialMode: sanitizeMercuryMode(parsed.mercuryMaterialMode),
      eclipseVisualVariant: sanitizeEclipseVariant(parsed.eclipseVisualVariant),
      layerOrder: normalizeAuraLayerOrder(parsed.layerOrder),
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
      globalTuning: sanitizeTuning(parsed.globalTuning),
      auras,
    };
  } catch {
    return fallback;
  }
}

export function saveGlobalAuraConfig(next: GlobalAuraConfig): GlobalAuraConfig {
  const cleanAuras = {} as Record<EssenceId, PerAuraGlobalConfig>;
  for (const id of CONDENSED_ESSENCE_ORDER) {
    const src = next.auras[id];
    cleanAuras[id] = {
      enabled: Boolean(src?.enabled ?? true),
      tiers: {
        1: sanitizeTier(id, 1, src?.tiers?.[1]),
        2: sanitizeTier(id, 2, src?.tiers?.[2]),
        3: sanitizeTier(id, 3, src?.tiers?.[3]),
        4: sanitizeTier(id, 4, src?.tiers?.[4]),
        5: sanitizeTier(id, 5, src?.tiers?.[5]),
      },
    };
  }
  const clean: GlobalAuraConfig = {
    version: 1,
    applyGlobally: Boolean(next.applyGlobally),
    tiltStrengthDeg: clamp(next.tiltStrengthDeg, 0, 25, 10),
    mercuryMaterialMode: sanitizeMercuryMode(next.mercuryMaterialMode),
    eclipseVisualVariant: sanitizeEclipseVariant(next.eclipseVisualVariant),
    layerOrder: normalizeAuraLayerOrder(next.layerOrder),
    updatedAt: Date.now(),
    globalTuning: sanitizeTuning(next.globalTuning),
    auras: cleanAuras,
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(GLOBAL_AURA_CONFIG_KEY, JSON.stringify(clean));
    }
  } catch {
    // ignore quota errors
  }
  // Keep legacy Solaris Flare Rim store in sync for full compatibility
  saveSolarisFlareConfig({
    version: 1,
    enabled: clean.applyGlobally && clean.auras.solaris.enabled,
    updatedAt: clean.updatedAt,
    tiers: {
      1: {
        hex: clean.auras.solaris.tiers[1].hex,
        intensity: clean.auras.solaris.tiers[1].intensity,
        spread: clean.auras.solaris.tiers[1].spread,
        speed: clean.auras.solaris.tiers[1].speed,
        centerClear: clean.auras.solaris.tiers[1].centerClear,
      },
      2: {
        hex: clean.auras.solaris.tiers[2].hex,
        intensity: clean.auras.solaris.tiers[2].intensity,
        spread: clean.auras.solaris.tiers[2].spread,
        speed: clean.auras.solaris.tiers[2].speed,
        centerClear: clean.auras.solaris.tiers[2].centerClear,
      },
      3: {
        hex: clean.auras.solaris.tiers[3].hex,
        intensity: clean.auras.solaris.tiers[3].intensity,
        spread: clean.auras.solaris.tiers[3].spread,
        speed: clean.auras.solaris.tiers[3].speed,
        centerClear: clean.auras.solaris.tiers[3].centerClear,
      },
      4: {
        hex: clean.auras.solaris.tiers[4].hex,
        intensity: clean.auras.solaris.tiers[4].intensity,
        spread: clean.auras.solaris.tiers[4].spread,
        speed: clean.auras.solaris.tiers[4].speed,
        centerClear: clean.auras.solaris.tiers[4].centerClear,
      },
      5: {
        hex: clean.auras.solaris.tiers[5].hex,
        intensity: clean.auras.solaris.tiers[5].intensity,
        spread: clean.auras.solaris.tiers[5].spread,
        speed: clean.auras.solaris.tiers[5].speed,
        centerClear: clean.auras.solaris.tiers[5].centerClear,
      },
    },
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<GlobalAuraConfig>(GLOBAL_AURA_CONFIG_EVENT, { detail: clean })
    );
  }
  return clean;
}

export interface AuraSaveGlobalOverrides {
  mercuryMaterialMode?: MercuryMaterialMode;
  eclipseVisualVariant?: EclipseVisualVariant;
  tiltStrengthDeg?: number;
  tilt3D?: boolean;
}

export function saveSingleAuraTier(
  id: EssenceId,
  tier: AuraTierKey,
  settings: AuraTierCustomSettings,
  enabled?: boolean,
  globalOverrides?: AuraSaveGlobalOverrides
): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    ...(globalOverrides?.mercuryMaterialMode
      ? { mercuryMaterialMode: sanitizeMercuryMode(globalOverrides.mercuryMaterialMode) }
      : {}),
    ...(globalOverrides?.eclipseVisualVariant
      ? { eclipseVisualVariant: sanitizeEclipseVariant(globalOverrides.eclipseVisualVariant) }
      : {}),
    ...(typeof globalOverrides?.tiltStrengthDeg === 'number'
      ? { tiltStrengthDeg: clamp(globalOverrides.tiltStrengthDeg, 0, 25, cur.tiltStrengthDeg) }
      : {}),
    ...(typeof globalOverrides?.tilt3D === 'boolean'
      ? { globalTuning: { ...cur.globalTuning, tilt3D: globalOverrides.tilt3D } }
      : {}),
    auras: {
      ...cur.auras,
      [id]: {
        enabled: typeof enabled === 'boolean' ? enabled : cur.auras[id].enabled,
        tiers: {
          ...cur.auras[id].tiers,
          [tier]: sanitizeTier(id, tier, settings),
        },
      },
    },
  });
}

export function saveSingleAuraAllTiers(
  id: EssenceId,
  auraCfg: PerAuraGlobalConfig,
  globalOverrides?: AuraSaveGlobalOverrides
): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    ...(globalOverrides?.mercuryMaterialMode
      ? { mercuryMaterialMode: sanitizeMercuryMode(globalOverrides.mercuryMaterialMode) }
      : {}),
    ...(globalOverrides?.eclipseVisualVariant
      ? { eclipseVisualVariant: sanitizeEclipseVariant(globalOverrides.eclipseVisualVariant) }
      : {}),
    ...(typeof globalOverrides?.tiltStrengthDeg === 'number'
      ? { tiltStrengthDeg: clamp(globalOverrides.tiltStrengthDeg, 0, 25, cur.tiltStrengthDeg) }
      : {}),
    ...(typeof globalOverrides?.tilt3D === 'boolean'
      ? { globalTuning: { ...cur.globalTuning, tilt3D: globalOverrides.tilt3D } }
      : {}),
    auras: {
      ...cur.auras,
      [id]: {
        enabled: auraCfg.enabled,
        tiers: {
          1: sanitizeTier(id, 1, auraCfg.tiers[1]),
          2: sanitizeTier(id, 2, auraCfg.tiers[2]),
          3: sanitizeTier(id, 3, auraCfg.tiers[3]),
          4: sanitizeTier(id, 4, auraCfg.tiers[4]),
          5: sanitizeTier(id, 5, auraCfg.tiers[5]),
        },
      },
    },
  });
}

export function copyAuraTierToSelectedTiers(
  id: EssenceId,
  targetTiers: ReadonlyArray<AuraTierKey>,
  source: AuraTierCustomSettings,
  enabled?: boolean,
  globalOverrides?: AuraSaveGlobalOverrides
): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  const uniqueTargets = Array.from(
    new Set(targetTiers.filter((t): t is AuraTierKey => AURA_TIER_KEYS.includes(t)))
  ).sort((a, b) => a - b);
  if (uniqueTargets.length === 0) return cur;

  const nextTiers: Record<AuraTierKey, AuraTierCustomSettings> = {
    1: cloneTierSettings(cur.auras[id].tiers[1]),
    2: cloneTierSettings(cur.auras[id].tiers[2]),
    3: cloneTierSettings(cur.auras[id].tiers[3]),
    4: cloneTierSettings(cur.auras[id].tiers[4]),
    5: cloneTierSettings(cur.auras[id].tiers[5]),
  };
  for (const t of uniqueTargets) {
    nextTiers[t] = cloneTierSettings(sanitizeTier(id, t, source));
  }

  return saveGlobalAuraConfig({
    ...cur,
    ...(globalOverrides?.mercuryMaterialMode
      ? { mercuryMaterialMode: sanitizeMercuryMode(globalOverrides.mercuryMaterialMode) }
      : {}),
    ...(globalOverrides?.eclipseVisualVariant
      ? { eclipseVisualVariant: sanitizeEclipseVariant(globalOverrides.eclipseVisualVariant) }
      : {}),
    ...(typeof globalOverrides?.tiltStrengthDeg === 'number'
      ? { tiltStrengthDeg: clamp(globalOverrides.tiltStrengthDeg, 0, 25, cur.tiltStrengthDeg) }
      : {}),
    ...(typeof globalOverrides?.tilt3D === 'boolean'
      ? { globalTuning: { ...cur.globalTuning, tilt3D: globalOverrides.tilt3D } }
      : {}),
    auras: {
      ...cur.auras,
      [id]: {
        enabled: typeof enabled === 'boolean' ? enabled : cur.auras[id].enabled,
        tiers: nextTiers,
      },
    },
  });
}

export function copyAuraTierToAllTiers(
  id: EssenceId,
  source: AuraTierCustomSettings,
  enabled?: boolean,
  globalOverrides?: AuraSaveGlobalOverrides
): GlobalAuraConfig {
  return copyAuraTierToSelectedTiers(id, AURA_TIER_KEYS, source, enabled, globalOverrides);
}

export function resetSingleAuraTier(id: EssenceId, tier: AuraTierKey): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  const defTier = createDefaultAuraTierSettings(id, tier);
  if (id === 'eclipse') {
    defTier.kintsugi = createKintsugiFromMercuryFont(
      tier,
      cur.auras.mercury.tiers[tier].mercuryFont
    );
  }
  return saveSingleAuraTier(id, tier, defTier);
}

export function resetSingleAura(id: EssenceId): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  const defAura = createDefaultPerAuraConfig(id);
  if (id === 'eclipse') {
    for (const t of AURA_TIER_KEYS) {
      defAura.tiers[t].kintsugi = createKintsugiFromMercuryFont(
        t,
        cur.auras.mercury.tiers[t].mercuryFont
      );
    }
  }
  return saveSingleAuraAllTiers(id, defAura);
}

export function saveGlobalMixerTuning(tuning: PrototypeCardTuning): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    globalTuning: sanitizeTuning(tuning),
  });
}

export function resetGlobalMixerTuning(): GlobalAuraConfig {
  return saveGlobalMixerTuning({ ...DEFAULT_PROTOTYPE_TUNING });
}

export function saveGlobalTiltStrength(tiltStrengthDeg: number): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    tiltStrengthDeg: clamp(tiltStrengthDeg, 0, 25, 10),
  });
}

export function saveMercuryMaterialMode(mercuryMaterialMode: MercuryMaterialMode): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    mercuryMaterialMode: sanitizeMercuryMode(mercuryMaterialMode),
  });
}

export function saveEclipseVisualVariant(eclipseVisualVariant: EclipseVisualVariant): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    eclipseVisualVariant: sanitizeEclipseVariant(eclipseVisualVariant),
  });
}

export function saveAuraLayerOrder(layerOrder: ReadonlyArray<EssenceId>): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    layerOrder: normalizeAuraLayerOrder(layerOrder),
  });
}

export function resetAuraLayerOrder(): GlobalAuraConfig {
  return saveAuraLayerOrder(DEFAULT_AURA_LAYER_ORDER);
}

/** Serializes the full GlobalAuraConfig (including Kintsugi, Aether, Mercury, etc.) as pretty JSON. */
export function exportGlobalAuraConfigJson(cfg: GlobalAuraConfig): string {
  return JSON.stringify(cloneGlobalAuraConfig(cfg), null, 2);
}

/** Validates, sanitizes and persists an imported GlobalAuraConfig JSON string. */
export function importGlobalAuraConfigJson(
  rawJson: string
): { ok: true; config: GlobalAuraConfig } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Config JSON must be an object' };
  }
  const obj = parsed as Partial<GlobalAuraConfig>;
  if (!obj.auras || typeof obj.auras !== 'object') {
    return { ok: false, error: 'Missing "auras" configuration block' };
  }
  const cur = createDefaultGlobalAuraConfig();
  const auras = {} as Record<EssenceId, PerAuraGlobalConfig>;
  // Sanitize Mercury first so Eclipse Kintsugi inherits saved Mercury font presets (v<2)
  // or preserves v2 golden material while upgrading legacy twig geometry to v3 porcelain shards.
  const pMerc = obj.auras.mercury;
  auras.mercury = {
    enabled: typeof pMerc?.enabled === 'boolean' ? pMerc.enabled : cur.auras.mercury.enabled,
    tiers: {
      1: sanitizeTier('mercury', 1, pMerc?.tiers?.[1]),
      2: sanitizeTier('mercury', 2, pMerc?.tiers?.[2]),
      3: sanitizeTier('mercury', 3, pMerc?.tiers?.[3]),
      4: sanitizeTier('mercury', 4, pMerc?.tiers?.[4]),
      5: sanitizeTier('mercury', 5, pMerc?.tiers?.[5]),
    },
  };
  for (const id of CONDENSED_ESSENCE_ORDER) {
    if (id === 'mercury') continue;
    const pAura = obj.auras[id];
    if (id === 'eclipse') {
      const eTiers = {} as Record<AuraTierKey, AuraTierCustomSettings>;
      for (const t of AURA_TIER_KEYS) {
        const rawTier = pAura?.tiers?.[t];
        const mercFont = auras.mercury.tiers[t].mercuryFont;
        const rawK = rawTier?.kintsugi as (Omit<Partial<KintsugiShaderParams>, 'presetVersion'> & { presetVersion?: number }) | undefined;
        const pv = rawK?.presetVersion ?? 0;
        const baseTier = sanitizeTier('eclipse', t, rawTier, mercFont);
        if (pv === 3 && baseTier.kintsugi) {
          if (rawK?.customPaths !== undefined) {
            baseTier.kintsugi = {
              ...baseTier.kintsugi,
              presetVersion: 4,
              patternStyle: 'porcelain_shards',
            };
          } else {
            const g = getKintsugiDefaultGeometry('obsidian_rivers', t);
            baseTier.kintsugi = {
              ...baseTier.kintsugi,
              presetVersion: 4,
              patternStyle: 'obsidian_rivers',
              seamWidth: g.seamWidth,
              branching: g.branching,
              jaggedness: g.jaggedness,
              junctionPools: g.junctionPools,
            };
          }
        } else if (pv === 2 && baseTier.kintsugi) {
          const g = getKintsugiDefaultGeometry('obsidian_rivers', t);
          baseTier.kintsugi = {
            ...baseTier.kintsugi,
            presetVersion: 4,
            patternStyle: 'obsidian_rivers',
            seamWidth: g.seamWidth,
            branching: g.branching,
            jaggedness: g.jaggedness,
            junctionPools: g.junctionPools,
          };
          delete baseTier.kintsugi.customPaths;
        } else if (pv !== 4) {
          baseTier.kintsugi = createKintsugiFromMercuryFont(t, mercFont);
        }
        eTiers[t] = baseTier;
      }
      auras.eclipse = {
        enabled: typeof pAura?.enabled === 'boolean' ? pAura.enabled : cur.auras.eclipse.enabled,
        tiers: eTiers,
      };
      continue;
    }
    auras[id] = {
      enabled: typeof pAura?.enabled === 'boolean' ? pAura.enabled : cur.auras[id].enabled,
      tiers: {
        1: sanitizeTier(id, 1, pAura?.tiers?.[1]),
        2: sanitizeTier(id, 2, pAura?.tiers?.[2]),
        3: sanitizeTier(id, 3, pAura?.tiers?.[3]),
        4: sanitizeTier(id, 4, pAura?.tiers?.[4]),
        5: sanitizeTier(id, 5, pAura?.tiers?.[5]),
      },
    };
  }
  const merged: GlobalAuraConfig = {
    version: 1,
    applyGlobally: typeof obj.applyGlobally === 'boolean' ? obj.applyGlobally : true,
    tiltStrengthDeg: clamp(obj.tiltStrengthDeg, 0, 25, 10),
    mercuryMaterialMode: sanitizeMercuryMode(obj.mercuryMaterialMode),
    eclipseVisualVariant: sanitizeEclipseVariant(obj.eclipseVisualVariant),
    layerOrder: normalizeAuraLayerOrder(obj.layerOrder),
    updatedAt: Date.now(),
    globalTuning: sanitizeTuning(obj.globalTuning),
    auras,
  };
  const saved = saveGlobalAuraConfig(merged);
  return { ok: true, config: saved };
}

export function setGlobalAuraApplyEnabled(applyGlobally: boolean): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...cur,
    applyGlobally,
  });
}

export function resetEntireGlobalAuraConfig(): GlobalAuraConfig {
  const cur = loadGlobalAuraConfig();
  const def = createDefaultGlobalAuraConfig();
  return saveGlobalAuraConfig({
    ...def,
    applyGlobally: cur.applyGlobally,
  });
}

/** Resolves normalized RGB [0..1] for any Aura tier's saved custom color. */
export function resolveAuraTierRgb(settings: AuraTierCustomSettings): readonly [number, number, number] {
  return hexToNormalizedRgb(settings.hex);
}

/** Builds a color-tint override map for buildPerTierStudioGrid(). */
export function buildAuraMeshTintOverrides(
  cfg: GlobalAuraConfig,
  tiers: Partial<Record<EssenceId, number>>
): Partial<Record<EssenceId, { rgb: [number, number, number]; strength: number }>> {
  const out: Partial<Record<EssenceId, { rgb: [number, number, number]; strength: number }>> = {};
  if (!cfg.applyGlobally) return out;
  for (const id of CONDENSED_ESSENCE_ORDER) {
    if (id === 'solaris') continue;
    const rawTier = tiers[id] ?? 0;
    if (rawTier <= 0) continue;
    const aCfg = cfg.auras[id];
    if (!aCfg?.enabled) continue;
    const key = Math.min(5, Math.max(1, Math.round(rawTier))) as AuraTierKey;
    const tCfg = aCfg.tiers[key];
    if (tCfg.colorTintStrength > 0.01) {
      const [r, g, b] = hexToNormalizedRgb(tCfg.hex);
      out[id] = {
        rgb: [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)],
        strength: tCfg.colorTintStrength,
      };
    }
  }
  return out;
}

export function useGlobalAuraConfig(): GlobalAuraConfig {
  const [config, setConfig] = useState<GlobalAuraConfig>(() => loadGlobalAuraConfig());

  useEffect(() => {
    const onCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<GlobalAuraConfig>).detail;
      setConfig(detail ?? loadGlobalAuraConfig());
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === GLOBAL_AURA_CONFIG_KEY || ev.key === null) {
        setConfig(loadGlobalAuraConfig());
      }
    };
    window.addEventListener(GLOBAL_AURA_CONFIG_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(GLOBAL_AURA_CONFIG_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return config;
}
