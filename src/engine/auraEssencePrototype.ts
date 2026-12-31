// =============================================================================
// KUROGANE AURA 3.0 — VERTICAL PRESTIGE VISUAL SYSTEM
// 14 Distinct Cosmic & Physical-Material Auras arranged in 5 Vertical Ranks:
//   RANK I   · Foundations              (Starlight, Sakura, Aurora)
//   RANK II  · Fluency & Precision      (Solaris, Redshift, Tsukiyomi, Hibiki)
//   RANK III · Active Skills & Recovery (Mercury, Eclipse, Sumi)
//   RANK IV  · Advanced Mastery         (Quasar, Singularity, Aether)
//   RANK V   · The Pinnacle             (Celestial · 極)
//
// Zero color overlap. Strictly pure TS with zero CSS/DOM dependencies.
// =============================================================================

export type EssenceId =
  | 'starlight'
  | 'sakura'
  | 'aurora'
  | 'solaris'
  | 'redshift'
  | 'tsukiyomi'
  | 'hibiki'
  | 'mercury'
  | 'eclipse'
  | 'sumi'
  | 'quasar'
  | 'singularity'
  | 'kotodama'
  | 'celestial';

export type EvolutionTier = 0 | 1 | 2 | 3 | 4 | 5;

export type AuraPrestigeRank = 1 | 2 | 3 | 4 | 5;

/** Independent tier (0 = off, 1..5 = Flicker..Apex) for each of the 10 Auras. */
export type EssenceTierMap = Record<EssenceId, EvolutionTier>;

export interface PrestigeRankGroup {
  rank: AuraPrestigeRank;
  roman: string;
  title: string;
  layerChannel: string;
  subtitle: string;
  accentHex: string;
  auraIds: EssenceId[];
}

export const PRESTIGE_RANK_GROUPS: PrestigeRankGroup[] = [
  {
    rank: 1,
    roman: 'I',
    title: 'Foundations',
    layerChannel: 'BASE COLOR CANVAS',
    subtitle: 'Core meaning precision, living context vocabulary & effortless recall speed',
    accentHex: '#38bdf8',
    auraIds: ['starlight', 'sakura', 'aurora'],
  },
  {
    rank: 2,
    roman: 'II',
    title: 'Fluency & Precision',
    layerChannel: 'LIGHT & FLARE LAYER',
    subtitle: 'Reliable accuracy, genuine challenges, lunar readings & cymatic listening resonance',
    accentHex: '#f43f5e',
    auraIds: ['solaris', 'redshift', 'tsukiyomi', 'hibiki'],
  },
  {
    rank: 3,
    roman: 'III',
    title: 'Active Skills & Recovery',
    layerChannel: 'PHYSICAL SUBSTRATE',
    subtitle: 'Typed production chrome, Kintsugi recovery gold leaf & blind sumi-e handwriting',
    accentHex: '#e2e8f0',
    auraIds: ['mercury', 'eclipse', 'sumi'],
  },
  {
    rank: 4,
    roman: 'IV',
    title: 'Advanced Mastery',
    layerChannel: 'OPTICAL DISTORTION',
    subtitle: 'Cross-skill transfer, observed spaced retention & Japanese-first immersion',
    accentHex: '#a855f7',
    auraIds: ['quasar', 'singularity', 'kotodama'],
  },
  {
    rank: 5,
    roman: 'V',
    title: 'The Pinnacle',
    layerChannel: 'SECRET-RARE HOLO FOIL',
    subtitle: 'Full synthesis etched rainbow holo foil, prismatic frame, crystal shards & glints',
    accentHex: '#fbbf24',
    auraIds: ['celestial'],
  },
];

export interface EssenceDefinition {
  id: EssenceId;
  rank: AuraPrestigeRank;
  name: string;
  jpName: string;
  colorTag: string;
  earnConcept: string;
  primaryHex: string;
  secondaryHex: string;
  glowHex: string;
  signatureFxName: string;
  signatureFxDesc: string;
  studioMesh: string[];
}

export const CONDENSED_ESSENCE_ORDER: EssenceId[] = [
  'starlight',
  'sakura',
  'aurora',
  'solaris',
  'redshift',
  'tsukiyomi',
  'hibiki',
  'mercury',
  'eclipse',
  'sumi',
  'quasar',
  'singularity',
  'kotodama',
  'celestial',
];

export function createEmptyTierMap(): EssenceTierMap {
  return {
    starlight: 0,
    sakura: 0,
    aurora: 0,
    solaris: 0,
    redshift: 0,
    tsukiyomi: 0,
    hibiki: 0,
    mercury: 0,
    eclipse: 0,
    sumi: 0,
    quasar: 0,
    singularity: 0,
    kotodama: 0,
    celestial: 0,
  };
}

export function createTierMap(partial: Partial<EssenceTierMap>): EssenceTierMap {
  return { ...createEmptyTierMap(), ...partial };
}

export function getActiveEssences(tiers: EssenceTierMap): Array<{ id: EssenceId; tier: EvolutionTier }> {
  return CONDENSED_ESSENCE_ORDER.filter((id) => tiers[id] > 0).map((id) => ({
    id,
    tier: tiers[id],
  }));
}

export function getMaxTier(tiers: EssenceTierMap): EvolutionTier {
  let max: EvolutionTier = 0;
  for (const id of CONDENSED_ESSENCE_ORDER) {
    if (tiers[id] > max) max = tiers[id];
  }
  return max;
}

// =============================================================================
// 10 ZERO-OVERLAP 42-COLOR STUDIO MESHES (DISTINCT HUES + TRUE METALS/VOID!)
// =============================================================================

// 1. Electric Cobalt Blue
const STARLIGHT_MESH = [
  '#022852', '#031e3f', '#031934', '#021831', '#021b36', '#022246',
  '#022345', '#020e1e', '#01040f', '#000416', '#020b31', '#021c57',
  '#01172f', '#01010c', '#03001d', '#0a0f4c', '#112383', '#0b36af',
  '#021142', '#050b47', '#0c2e8f', '#165bd4', '#1675fd', '#167bff',
  '#03288e', '#0438af', '#0d66e7', '#107eec', '#30afff', '#71dcff',
  '#0356e8', '#0259ec', '#0945b0', '#001a49', '#3f7c9d', '#d4ffff',
  '#0365ff', '#0256ea', '#052a87', '#00001f', '#1f4c7b', '#9ee7ff',
];

// 2. Sakura Rose-Magenta
const SAKURA_MESH = [
  '#2e0c28', '#3b1033', '#2b0b26', '#21081d', '#330e2d', '#47143e',
  '#5c184e', '#380f32', '#170615', '#21091f', '#6b1d5a', '#8c2470',
  '#9e2b7a', '#3d1036', '#120512', '#4f1646', '#c94398', '#ec62b5',
  '#d44c9e', '#59184d', '#1c071b', '#6e1e5e', '#f472b6', '#f9a8d4',
  '#e85ca9', '#7d2268', '#2c0a28', '#9e2b7d', '#f59fd8', '#fbcfe8',
  '#f472b6', '#a82c82', '#5c154d', '#d957aa', '#f5d0fe', '#fdf2f8',
  '#c73c93', '#e053a6', '#f472b6', '#f9a8d4', '#f5d0fe', '#fce7f3',
];

// 3. Aurora Northern Lights (Deep Forest -> Jade -> Teal-Mint)
const AURORA_MESH = [
  '#02231c', '#032920', '#021e1a', '#011915', '#02221c', '#032e24',
  '#043d30', '#032f25', '#011511', '#021e18', '#054437', '#065c49',
  '#065645', '#02241c', '#021210', '#085241', '#0d8a6f', '#10b981',
  '#076953', '#0a7a61', '#0c4f41', '#0d7e66', '#14b8a6', '#2dd4bf',
  '#0d9478', '#14b88e', '#0a6d56', '#0e9f7a', '#34d399', '#6ee7b7',
  '#10b981', '#059669', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4',
  '#065f46', '#047857', '#0f766e', '#10b981', '#34d399', '#a7f3d0',
];

// 4. Solaris — Legacy orange mesh retired; Solaris now expresses purely via the VGPU Flare Rim
// over pitch-dark obsidian void (or untouched underlying stacked Auras).
const SOLARIS_MESH = Array.from({ length: 42 }, () => '#06060a');

// 5. Redshift Cosmic Ruby Crimson (exact Screenshot #4 blood-obsidian-to-ruby!)
const REDSHIFT_MESH = [
  '#48001c', '#400119', '#41011d', '#4b021e', '#47021a', '#480019',
  '#7e0036', '#8c0033', '#4b0120', '#10000c', '#1f010b', '#390116',
  '#e84396', '#ff568c', '#dc433c', '#0e0705', '#090004', '#2f0213',
  '#ff9fd9', '#ff6f90', '#a53625', '#190d05', '#050002', '#2f0110',
  '#ff67b5', '#b11348', '#000000', '#11000c', '#3e021b', '#8a0c31',
  '#e31771', '#5d0027', '#3a0021', '#620030', '#640627', '#dc184a',
  '#c10b5f', '#920245', '#ab054f', '#910041', '#650226', '#c01240',
];

// 6. Mercury — Deprecated Canvas2D brushed-steel mesh removed; Mercury renders exclusively
// via the WebGL2 Reflective Metal Plate shader (MercuryReflectivePlateCanvas).
const MERCURY_MESH = Array.from({ length: 42 }, () => '#06060a');

// 7. Eclipse — Matte Pitch-Black Ceramic Obsidian with Razor-Thin 24K Gold Horizon (BLACK & GOLD, not yellow!)
const ECLIPSE_MESH = [
  '#070709', '#09090c', '#0b0a0d', '#08080a', '#060608', '#08080b',
  '#0a0a0d', '#0f0d0a', '#17120a', '#120e08', '#0a090b', '#070709',
  '#0b0a0c', '#1a1409', '#050507', '#040406', '#211808', '#141009',
  '#0c0b0e', '#1f1709', '#030304', '#030304', '#261b08', '#171108',
  '#0b0a0c', '#291d08', '#120e07', '#0e0b06', '#332308', '#1f1608',
  '#0f0d0a', '#3b2809', '#52380b', '#422d0a', '#593d0b', '#2b1e08',
  '#141009', '#4a330a', '#8c6210', '#b88316', '#8a6010', '#261b08',
];

// 7B. Sumi — Traditional Japanese Sumi-e Liquid Ink, Warm Washi Paper Mist & Cinnabar Vermilion Hanko Seal!
const SUMI_MESH = [
  '#0c0b0c', '#121011', '#1a1717', '#141213', '#0e0c0d', '#090809',
  '#151314', '#24201f', '#36302d', '#292422', '#171415', '#0d0b0c',
  '#1f1b1a', '#3a3330', '#594e48', '#423935', '#211c1b', '#121011',
  '#181415', '#332b29', '#705e54', '#a89686', '#4a3f3a', '#1d1818',
  '#141011', '#2e2221', '#692522', '#9e2a25', '#c8342b', '#4d1b19',
  '#1b1414', '#4a1d1b', '#8f2722', '#d93d32', '#f2e8dc', '#85241f',
  '#120e0e', '#331514', '#75201c', '#c93329', '#e85a4f', '#faf3e8',
];

// 8. Quasar — Royal Ultraviolet Nebula (exact Screenshot #1 purple!)
const QUASAR_MESH = [
  '#4c2d5f', '#3b2245', '#3e285b', '#33204f', '#381844', '#572571',
  '#644096', '#4f3688', '#8358f6', '#8d54f3', '#5e20ac', '#6e24b7',
  '#482e6d', '#261b48', '#825bf6', '#d48cff', '#d07bff', '#b359ff',
  '#2d1837', '#140a1b', '#2c1d66', '#3a2383', '#693bca', '#8b42ef',
  '#411c5b', '#300753', '#3b006e', '#500f79', '#7e31c1', '#9541f3',
  '#44245a', '#3f0c69', '#6f15b9', '#d17cff', '#e2a3ff', '#a668ff',
  '#4b2f60', '#4d2172', '#6819aa', '#9b48dc', '#965dc9', '#7745c4',
];

// 9. Singularity — Gravitational Black Hole (Event-Horizon Void + Accretion Rim)
const SINGULARITY_MESH = [
  '#04020a', '#06030f', '#05020c', '#030108', '#070312', '#0d051f',
  '#100626', '#070312', '#000002', '#010004', '#160833', '#240c4d',
  '#1c093d', '#04010a', '#000000', '#030108', '#33116b', '#581c87',
  '#0d041f', '#010004', '#000000', '#000001', '#3b1275', '#6b21a8',
  '#160730', '#06020f', '#010004', '#0e0524', '#4c1d95', '#7e22ce',
  '#260c4f', '#0f0524', '#080314', '#2e1065', '#9333ea', '#c084fc',
  '#14062b', '#230b47', '#3d1478', '#581c87', '#a855f7', '#fbbf24',
];

// 5B. Tsukiyomi — Moonlit Indigo-Periwinkle & Silver Lunar Mist (Pure Hiragana Reading Mastery!)
const TSUKIYOMI_MESH = [
  '#0b0d26', '#0e1133', '#121642', '#0d1030', '#0a0c24', '#08091c',
  '#14194d', '#1c2366', '#263085', '#1b2261', '#11153d', '#0b0d26',
  '#1f2775', '#313da3', '#4f5fd4', '#6366f1', '#2c3691', '#14194a',
  '#161b52', '#28338a', '#4c5cd4', '#818cf8', '#a5b4fc', '#293385',
  '#0f133b', '#222b7a', '#4353c9', '#7484f5', '#c7d2fe', '#3a48b5',
  '#151b4f', '#313ea8', '#5c6ee3', '#93a5fd', '#e0e7ff', '#67e8f9',
  '#0d1136', '#1e2770', '#3d4cbd', '#6366f1', '#a5f3fc', '#eef2ff',
];

// 9B. Aether — Optical Crystalline Depth (rendered via WebGL2 refraction & dispersion; neutral obsidian mesh so stacked Auras remain pure!)
const AETHER_MESH = [
  '#05060a', '#06070c', '#070910', '#06080e', '#05070b', '#040509',
  '#06080d', '#070a12', '#090d17', '#080c15', '#060910', '#05060a',
  '#070a12', '#090e1a', '#0b1222', '#0a101e', '#080c16', '#06080e',
  '#060910', '#080d18', '#0a1222', '#09101e', '#070c16', '#05080f',
  '#05070d', '#070b14', '#090f1c', '#080d19', '#060a13', '#05070c',
  '#06080e', '#070b15', '#090f1d', '#080e1a', '#060a14', '#05070d',
  '#05060a', '#06080f', '#080c16', '#070a13', '#05080f', '#04060a',
];

// 5C. Hibiki — Acoustic Obsidian-Teal -> Resonant Aqua-Cyan -> Champagne-Gold Overtones (42 distinct hex colors)
const HIBIKI_MESH = [
  '#021318', '#02181f', '#031d24', '#04222a', '#052730', '#062c36',
  '#07323d', '#083a47', '#09414f', '#0a4a59', '#0b5263', '#0c5c6e',
  '#0c6478', '#0b6e84', '#0a778f', '#09819b', '#088aa6', '#0891b2',
  '#079bbd', '#07a4c6', '#06add0', '#06b6d4', '#0ec0dc', '#18c9e3',
  '#22d3ee', '#31d8f0', '#44ddf2', '#5be2f4', '#72e7f6', '#8bebf7',
  '#a5eff9', '#bef3fb', '#d6f7fc', '#e9f6ee', '#f2f2dc', '#f7ecc9',
  '#fae8b5', '#fce7a2', '#fde68a', '#fdec9e', '#fef0b4', '#fef3c7',
];

// 10. Celestial · 極 — Full Spectral Liquid Rainbow Aurora
const CELESTIAL_MESH = [
  '#0a194a', '#181459', '#381263', '#5c125e', '#4d1440', '#2b124d',
  '#0d3b7d', '#1e2a8a', '#6d28d9', '#a21caf', '#be185d', '#6d28d9',
  '#0891b2', '#0ea5e9', '#8b5cf6', '#e879f9', '#f43f5e', '#f59e0b',
  '#14b8a6', '#38bdf8', '#2e1065', '#4a044e', '#ec4899', '#fbbf24',
  '#10b981', '#22d3ee', '#6366f1', '#c084fc', '#f472b6', '#fde047',
  '#34d399', '#67e8f9', '#818cf8', '#e879f9', '#fda4af', '#fef08a',
  '#06b6d4', '#38bdf8', '#a855f7', '#ec4899', '#fbbf24', '#ffffff',
];

export const CONDENSED_ESSENCES: Record<EssenceId, EssenceDefinition> = {
  // RANK I — STELLAR COLOR SPLASH
  starlight: {
    id: 'starlight',
    rank: 1,
    name: 'Starlight',
    jpName: '星光',
    colorTag: 'Cobalt Blue',
    earnConcept: 'Mode 1 precision & steady FSRS mastery',
    primaryHex: '#38bdf8',
    secondaryHex: '#d4ffff',
    glowHex: '#167bff',
    signatureFxName: 'Cobalt Splash + Starfield',
    signatureFxDesc: 'Midnight-to-electric-cobalt canvas splash + twinkling pinpoint starfield.',
    studioMesh: STARLIGHT_MESH,
  },
  sakura: {
    id: 'sakura',
    rank: 1,
    name: 'Sakura',
    jpName: '桜星',
    colorTag: 'Sakura Rose',
    earnConcept: 'Mode 2.0 Bishoujo story & Mode 2.5 mastery',
    primaryHex: '#f472b6',
    secondaryHex: '#fbcfe8',
    glowHex: '#ec62b5',
    signatureFxName: 'Rose Bloom + Drifting Petals',
    signatureFxDesc: 'Translucent glowing sakura petals & soft bokeh drifting across rose neon.',
    studioMesh: SAKURA_MESH,
  },
  aurora: {
    id: 'aurora',
    rank: 1,
    name: 'Aurora',
    jpName: '極翠',
    colorTag: 'Northern Teal',
    earnConcept: 'Consistent fast Hick–Hyman Speed Par solves',
    primaryHex: '#10b981',
    secondaryHex: '#99f6e4',
    glowHex: '#14b8a6',
    signatureFxName: 'Aurora Curtains + Cyber Ring',
    signatureFxDesc: 'Swaying vertical Northern Lights ribbons + rotating precision dial ticks.',
    studioMesh: AURORA_MESH,
  },

  // RANK II — ENERGY & FLARE PHENOMENA
  solaris: {
    id: 'solaris',
    rank: 2,
    name: 'Solaris',
    jpName: '太陽嵐',
    colorTag: 'Molten Orange',
    earnConcept: 'Long hot winning streaks & momentum surges',
    primaryHex: '#f97316',
    secondaryHex: '#ffd08a',
    glowHex: '#ea580c',
    signatureFxName: 'VGPU Volumetric Flare Rim',
    signatureFxDesc: 'Pointer-tracked 48-step blue-noise ray-walk perimeter flare with customizable per-tier tint, spread & speed.',
    studioMesh: SOLARIS_MESH,
  },
  redshift: {
    id: 'redshift',
    rank: 2,
    name: 'Redshift',
    jpName: '赤方偏移',
    colorTag: 'Cosmic Crimson',
    earnConcept: 'High-stakes Hard Crucible & clutch mastery',
    primaryHex: '#f43f5e',
    secondaryHex: '#ff9fd9',
    glowHex: '#e31771',
    signatureFxName: 'Anamorphic Cinema Lens Flare',
    signatureFxDesc: 'Horizontal ruby cinema flare streak, hot starburst & optical ghost ring.',
    studioMesh: REDSHIFT_MESH,
  },
  tsukiyomi: {
    id: 'tsukiyomi',
    rank: 2,
    name: 'Tsukiyomi',
    jpName: '月読',
    colorTag: 'Lunar Indigo',
    earnConcept: 'Mastering pure Japanese Hiragana readings (Kun & On) without English crutches',
    primaryHex: '#818cf8',
    secondaryHex: '#a5f3fc',
    glowHex: '#6366f1',
    signatureFxName: 'Lunar Crescent Halo + Silver Mist',
    signatureFxDesc: 'Serene moonlit indigo crescent arc with drifting silver-cyan lunar mist.',
    studioMesh: TSUKIYOMI_MESH,
  },
  hibiki: {
    id: 'hibiki',
    rank: 2,
    name: 'Hibiki',
    jpName: '響',
    colorTag: 'Acoustic Aqua-Gold',
    earnConcept: 'Listening-first auditory recognition across isolated words, lines & rich speech',
    primaryHex: '#06b6d4',
    secondaryHex: '#fde68a',
    glowHex: '#0891b2',
    signatureFxName: 'Cymatic Soundwaves + Harmonic Resonance Arc',
    signatureFxDesc: 'Living acoustic waveform ribbon, cymatic standing-wave nodal rings & warm brass harmonic overtones.',
    studioMesh: HIBIKI_MESH,
  },

  // RANK III — PHYSICAL REAL-OBJECT MATERIALS
  mercury: {
    id: 'mercury',
    rank: 3,
    name: 'Mercury',
    jpName: '水銀鏡',
    colorTag: 'Liquid Chrome',
    earnConcept: 'Active Recall Golden Forge & Type-Bar Promotion Trials',
    primaryHex: '#cbd5e1',
    secondaryHex: '#ffffff',
    glowHex: '#94a3b8',
    signatureFxName: 'WebGL2 Reflective Chrome Plate',
    signatureFxDesc:
      'Real-time WebGL2 reflective metallic plate with sculpted chamfer bevel, liquid warp, brushed grain & pointer-tracked specular glare.',
    studioMesh: MERCURY_MESH,
  },
  eclipse: {
    id: 'eclipse',
    rank: 3,
    name: 'Eclipse',
    jpName: '金環蝕',
    colorTag: 'Black & 24K Gold',
    earnConcept: 'Failing a kanji & conquering it in Specialized Rescue',
    primaryHex: '#f59e0b',
    secondaryHex: '#fef08a',
    glowHex: '#d97706',
    signatureFxName: 'Obsidian Kintsugi Gold Leaf + Ring',
    signatureFxDesc:
      'Pitch-black ceramic obsidian split by blazing 24K molten-gold veins, annular ring & rising gold embers.',
    studioMesh: ECLIPSE_MESH,
  },
  sumi: {
    id: 'sumi',
    rank: 3,
    name: 'Sumi',
    jpName: '墨流',
    colorTag: 'Sumi-e Ink & Hanko',
    earnConcept: 'Graduating kanji totally blind from Meaning or Hiragana in the Blind Kanken Exam 「墨流検定」',
    primaryHex: '#e63946',
    secondaryHex: '#f5efe6',
    glowHex: '#dc2626',
    signatureFxName: 'Liquid Sumi-e Brush Wash + Vermilion Hanko Seal',
    signatureFxDesc:
      'Earned strictly by memorized Blind Exam graduations: charcoal-washi ink wash, brush arcs & cinnabar square hanko seal 「墨」.',
    studioMesh: SUMI_MESH,
  },

  // RANK IV — COSMIC OPTICAL ANOMALIES
  quasar: {
    id: 'quasar',
    rank: 4,
    name: 'Quasar',
    jpName: '紫外線',
    colorTag: 'Ultraviolet',
    earnConcept: 'Zero-hint, zero-romaji mastery across multiple modes',
    primaryHex: '#a855f7',
    secondaryHex: '#e2a3ff',
    glowHex: '#8b42ef',
    signatureFxName: 'RGB Chromatic Aberration Glitch',
    signatureFxDesc:
      'Optical cyan/magenta/violet RGB dispersion split + subtle telemetry crosshair & ghost glyph.',
    studioMesh: QUASAR_MESH,
  },
  singularity: {
    id: 'singularity',
    rank: 4,
    name: 'Singularity',
    jpName: '事象地平',
    colorTag: 'Black Hole',
    earnConcept: 'Apex multi-stage mastery under zero-aid pressure',
    primaryHex: '#c084fc',
    secondaryHex: '#fbbf24',
    glowHex: '#7e22ce',
    signatureFxName: 'VGPU Ray-Marched Black Hole',
    signatureFxDesc:
      'Real Schwarzschild gravitational lensing, Doppler-beamed accretion disk, lensed starfield & 3-mip HDR bloom.',
    studioMesh: SINGULARITY_MESH,
  },
  kotodama: {
    id: 'kotodama',
    rank: 4,
    name: 'Aether',
    jpName: '蒼晶',
    colorTag: 'Crystalline Depth',
    earnConcept: 'Zero-English-crutch immersion: all meanings, all Hiragana readings & real Japanese words proved',
    primaryHex: '#7dd3fc',
    secondaryHex: '#e0e7ff',
    glowHex: '#38bdf8',
    signatureFxName: 'Crystalline Depth · Optical Refraction & Dispersion',
    signatureFxDesc:
      'Suspended precision-cut crystal planes at layered depths with 3D tilt parallax, Snell refraction, 6-band chromatic dispersion & Fresnel edge gleam.',
    studioMesh: AETHER_MESH,
  },

  // RANK V — SOVEREIGN ENDGAME
  celestial: {
    id: 'celestial',
    rank: 5,
    name: 'Celestial · 極',
    jpName: '天極',
    colorTag: 'Holographic Prism',
    earnConcept: 'Passing the 3-phase Mode 3 Kiwami Mastery Trial 「極」',
    primaryHex: '#67e8f9',
    secondaryHex: '#fde047',
    glowHex: '#38bdf8',
    signatureFxName: 'Pokémon Secret-Rare Holo Foil + Prismatic Frame',
    signatureFxDesc:
      'Sculpted silver-rainbow holo border frame, etched SR topographic ridges, diagonal rainbow beams, Tera crystal shards & ✦ glints.',
    studioMesh: CELESTIAL_MESH,
  },
};

export interface EvolutionTierMeta {
  tier: EvolutionTier;
  name: string;
  jpName: string;
  masteryLabel: string;
  summary: string;
}

export const EVOLUTION_TIERS: EvolutionTierMeta[] = [
  {
    tier: 0,
    name: 'Unknown',
    jpName: '未踏',
    masteryLabel: '0% · Empty Vessel',
    summary: 'Pitch-black contour card with a hollow white-outline Kanji.',
  },
  {
    tier: 1,
    name: 'Flicker',
    jpName: '微光',
    masteryLabel: '20% · First Spark',
    summary: 'Kanji fills with ivory ink; first faint splash of color wakes.',
  },
  {
    tier: 2,
    name: 'Kindled',
    jpName: '灯火',
    masteryLabel: '45% · Acquainted',
    summary: 'Rich color spreads across half the card; neon rim & subtle material wake.',
  },
  {
    tier: 3,
    name: 'Resonant',
    jpName: '共鳴',
    masteryLabel: '70% · Signature FX Online',
    summary: 'Full living mesh + physical material reflection or optical FX engaged.',
  },
  {
    tier: 4,
    name: 'Radiant',
    jpName: '燦然',
    masteryLabel: '90% · Mastered',
    summary: 'Hyper-vibrant multi-aura fusion, intense neon Kanji & dynamic tilt sheen.',
  },
  {
    tier: 5,
    name: 'Apex · Sovereign',
    jpName: '極光',
    masteryLabel: '100% · Peak Form',
    summary: 'Full physical specular reflection, peak optical FX & blazing neon Kanji.',
  },
];

export interface PrototypeCardTuning {
  vibrancy: number;            // 0.2..1.6
  blendSpread: number;         // 0..1
  neonGlow: number;            // 0..1.8
  metallicReflection: number;  // 0..1.8 (Mercury brushed-chrome & Eclipse gold-leaf glint + 3D tilt!)
  chromaticAberration: number; // 0..1.8 (Quasar RGB split)
  lensFlareIntensity: number;  // 0..1.8 (Redshift cinema flare & Solaris corona)
  rainbowSpeed: number;        // 0..2.5 (Celestial rainbow neon & holo shift)
  voidContrast: number;        // 0..1   (Singularity / Eclipse dark core depth)
  foilAndMotes: number;        // 0..1.5 (Aurora curtains, Sakura petals, stars, embers)
  contourOpacity: number;      // 0..1
  hollowStroke: number;        // 0.8..3.2
  breathSpeed: number;         // 0..2.5
  tilt3D: boolean;             // Physical 3D mouse-tilt perspective on Hero Card!
  minimalCard: boolean;
  soundEnabled: boolean;
}

export const DEFAULT_PROTOTYPE_TUNING: PrototypeCardTuning = {
  vibrancy: 1.08,
  blendSpread: 0.5,
  neonGlow: 1.15,
  metallicReflection: 1.15,
  chromaticAberration: 1.05,
  lensFlareIntensity: 1.1,
  rainbowSpeed: 1.0,
  voidContrast: 0.58,
  foilAndMotes: 1.0,
  contourOpacity: 0.68,
  hollowStroke: 1.55,
  breathSpeed: 1.0,
  tilt3D: true,
  minimalCard: true,
  soundEnabled: true,
};

export interface MultiAuraPreset {
  id: string;
  label: string;
  char: string;
  tiers: Partial<EssenceTierMap>;
}

export const MULTI_AURA_PRESETS: MultiAuraPreset[] = [
  { id: 'empty', label: '0 · Unknown', char: '未', tiers: {} },
  { id: 'celestial_apex', label: 'Rank V · Celestial Pokémon Holo (T5)', char: '極', tiers: { celestial: 5 } },
  {
    id: 'full_5rank',
    label: 'All 5 Ranks Stacked (Zero Mud!)',
    char: '龍',
    tiers: { starlight: 3, redshift: 4, mercury: 4, quasar: 4, celestial: 5 },
  },
  { id: 'mercury_metal', label: 'Rank III · Mercury Metal (T5)', char: '鉄', tiers: { mercury: 5 } },
  { id: 'eclipse_gold', label: 'Rank III · Eclipse Black-Gold (T5)', char: '蝕', tiers: { eclipse: 5 } },
  { id: 'sumi_ink', label: 'Rank III · Sumi Ink & Hanko 「墨」 (T5)', char: '筆', tiers: { sumi: 5 } },
  { id: 'redshift_flare', label: 'Rank II · Redshift Flare (T5)', char: '敬', tiers: { redshift: 5 } },
  { id: 'aurora_jade', label: 'Rank I · Aurora Curtains (T5)', char: '線', tiers: { aurora: 5 } },
  { id: 'quasar_rgb', label: 'Rank IV · Quasar RGB Glitch (T5)', char: '周', tiers: { quasar: 5 } },
  { id: 'tsukiyomi_lunar', label: 'Rank II · Tsukiyomi Lunar かな (T5)', char: '月', tiers: { tsukiyomi: 5 } },
  { id: 'hibiki_resonance', label: 'Rank II · Hibiki Acoustic Resonance 「響」 (T5)', char: '響', tiers: { hibiki: 5 } },
  { id: 'kotodama_pearl', label: 'Rank IV · Aether Crystalline Depth (T5)', char: '晶', tiers: { kotodama: 5 } },
  {
    id: 'metal_crimson',
    label: 'Hybrid: Mercury T4 + Redshift T5',
    char: '紅',
    tiers: { mercury: 4, redshift: 5 },
  },
];

// =============================================================================
// RGB / HSL MATH + PER-TIER WEIGHTED 42-COLOR STUDIO B-SPLINE COMPOSITOR
// =============================================================================

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function hslToRgb(hDeg: number, s: number, l: number): RGB {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(h + 1 / 3) * 255, hue2rgb(h) * 255, hue2rgb(h - 1 / 3) * 255];
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function boostSaturation([r, g, b]: RGB, mult: number): RGB {
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return [
    Math.max(0, Math.min(255, luma + (r - luma) * mult)),
    Math.max(0, Math.min(255, luma + (g - luma) * mult)),
    Math.max(0, Math.min(255, luma + (b - luma) * mult)),
  ];
}

const PARSED_STUDIO_MESHES: Record<EssenceId, RGB[]> = {} as Record<EssenceId, RGB[]>;
for (const id of CONDENSED_ESSENCE_ORDER) {
  const src = CONDENSED_ESSENCES[id].studioMesh;
  const out: RGB[] = [];
  for (let i = 0; i < 42; i++) {
    const idx = Math.min(src.length - 1, Math.round((i / 41) * (src.length - 1)));
    out.push(hexToRgb(src[idx]));
  }
  PARSED_STUDIO_MESHES[id] = out;
}

function sampleMeshBilinear(mesh: RGB[], nx: number, ny: number): RGB {
  const x = Math.max(0, Math.min(5, nx * 5));
  const y = Math.max(0, Math.min(6, ny * 6));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(5, x0 + 1);
  const y1 = Math.min(6, y0 + 1);
  const fx = x - x0;
  const fy = y - y0;
  const c00 = mesh[y0 * 6 + x0];
  const c10 = mesh[y0 * 6 + x1];
  const c01 = mesh[y1 * 6 + x0];
  const c11 = mesh[y1 * 6 + x1];
  return mixRgb(mixRgb(c00, c10, fx), mixRgb(c01, c11, fx), fy);
}

export interface AuraMeshTintOverride {
  rgb: RGB; // 0..255
  strength: number; // 0..1
}

function applyLuminancePreservingTint(base: RGB, tint: RGB, strength: number): RGB {
  if (strength <= 0.001) return base;
  const lum = (0.299 * base[0] + 0.587 * base[1] + 0.114 * base[2]) / 255;
  const tMax = Math.max(1, tint[0], tint[1], tint[2]);
  // Preserve dark shadows & bright highlights while adopting the chosen hue
  const tinted: RGB = [
    Math.min(255, (tint[0] / tMax) * lum * 255 * 1.18 + lum * lum * 45),
    Math.min(255, (tint[1] / tMax) * lum * 255 * 1.18 + lum * lum * 45),
    Math.min(255, (tint[2] / tMax) * lum * 255 * 1.18 + lum * lum * 45),
  ];
  return mixRgb(base, tinted, Math.max(0, Math.min(1, strength)));
}

export function buildPerTierStudioGrid(params: {
  tierLevels: Record<EssenceId, number>;
  vibrancy: number;
  blendSpread: number;
  phase: number;
  colorTintOverrides?: Partial<Record<EssenceId, AuraMeshTintOverride>>;
  disabledIds?: Partial<Record<EssenceId, boolean>>;
}): RGB[] {
  const { tierLevels, vibrancy, blendSpread, phase, colorTintOverrides, disabledIds } = params;
  const baseVoid: RGB = [6, 6, 10];

  // Solaris (VGPU Flare Rim), Mercury (WebGL2 Reflective Plate), and Aether/kotodama
  // (WebGL2 Crystalline Depth refraction/dispersion) render via dedicated WebGL2 layers,
  // so none of them tint or wash out the base Canvas2D B-spline mesh behind stacked Auras.
  const active = CONDENSED_ESSENCE_ORDER.filter(
    (id) => id !== 'solaris' && id !== 'mercury' && id !== 'kotodama' && !disabledIds?.[id]
  )
    .map((id) => ({
      id,
      lvl: Math.max(0, Math.min(5, tierLevels[id] ?? 0)),
    }))
    .filter((x) => x.lvl > 0.01);

  if (active.length === 0) {
    return Array.from({ length: 42 }, () => baseVoid);
  }

  let maxLvl = 0;
  for (const a of active) if (a.lvl > maxLvl) maxLvl = a.lvl;

  const coverage =
    maxLvl < 1
      ? maxLvl * 0.34
      : maxLvl < 2
        ? 0.34 + (maxLvl - 1) * 0.28
        : maxLvl < 3
          ? 0.62 + (maxLvl - 2) * 0.22
          : maxLvl < 4
            ? 0.84 + (maxLvl - 3) * 0.11
            : 0.95 + (maxLvl - 4) * 0.05;

  const poleAngles = active.map((_, idx) => (idx / active.length) * Math.PI * 2 + phase * 0.24);
  const sharpness = 2.4 - blendSpread * 1.45;

  // Anti-diminishing-returns Chroma Hierarchy:
  // When lower-rank Color Auras (Rank I/II) are stacked with Physical/Optical/Holo Auras (Rank III-V),
  // keep Rank I/II strong in the base canvas so colors never wash into gray soup, while Ranks III-V
  // express their full power through dedicated physical/optical/holographic overlay channels!
  const hasLowerColorAura = active.some((a) => CONDENSED_ESSENCES[a.id].rank <= 2);

  const grid: RGB[] = [];
  for (let row = 0; row < 7; row++) {
    const ny = row / 6;
    for (let col = 0; col < 6; col++) {
      const nx = col / 5;
      const driftX = nx + Math.sin(ny * 3.1 + phase * 0.65) * 0.045;
      const driftY = ny + Math.cos(nx * 2.8 - phase * 0.55) * 0.045;

      let colRgb: RGB;
      if (active.length === 1) {
        const onlyId = active[0].id;
        const rawSample = sampleMeshBilinear(PARSED_STUDIO_MESHES[onlyId], driftX, driftY);
        const ov = colorTintOverrides?.[onlyId];
        colRgb = ov ? applyLuminancePreservingTint(rawSample, ov.rgb, ov.strength) : rawSample;
      } else {
        let wSum = 0;
        let r = 0;
        let g = 0;
        let b = 0;
        for (let k = 0; k < active.length; k++) {
          const item = active[k];
          const rank = CONDENSED_ESSENCES[item.id].rank;
          const hierarchyMeshMult = !hasLowerColorAura
            ? 1
            : rank <= 2
              ? 1.15
              : rank === 3
                ? 0.42
                : rank === 4
                  ? 0.55
                  : 0.58;
          const px = 0.5 + Math.cos(poleAngles[k]) * 0.45;
          const py = 0.5 + Math.sin(poleAngles[k]) * 0.45;
          const dist = Math.hypot(nx - px, ny - py);
          const tierWeight = Math.pow(item.lvl / 5, 1.35) * hierarchyMeshMult;
          const w = tierWeight * Math.exp(-dist * sharpness * 1.9);
          const rawSample = sampleMeshBilinear(PARSED_STUDIO_MESHES[item.id], driftX, driftY);
          const ov = colorTintOverrides?.[item.id];
          const sample = ov
            ? applyLuminancePreservingTint(rawSample, ov.rgb, ov.strength)
            : rawSample;
          r += sample[0] * w;
          g += sample[1] * w;
          b += sample[2] * w;
          wSum += w;
        }
        colRgb = wSum > 0 ? [r / wSum, g / wSum, b / wSum] : baseVoid;
      }

      const diag = Math.max(0, Math.min(1, nx * 0.55 + ny * 0.72 - 0.08));
      const spreadMask =
        maxLvl < 2.2 ? Math.pow(Math.max(0, diag + (maxLvl - 1) * 0.48), 1.45) : 1;

      const mixed = mixRgb(baseVoid, colRgb, Math.min(1, coverage * spreadMask));
      grid.push(boostSaturation(mixed, Math.max(0.2, vibrancy)));
    }
  }
  return grid;
}

export function resolveDominantStackColors(tiers: EssenceTierMap): {
  primaryHex: string;
  secondaryHex: string;
  glowHex: string;
  dominantId: EssenceId | null;
} {
  const active = getActiveEssences(tiers).sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    return CONDENSED_ESSENCES[b.id].rank - CONDENSED_ESSENCES[a.id].rank;
  });
  if (active.length === 0) {
    return { primaryHex: '#ffffff', secondaryHex: '#d4d4d8', glowHex: '#181822', dominantId: null };
  }
  const top = CONDENSED_ESSENCES[active[0].id];
  const second = active.length > 1 ? CONDENSED_ESSENCES[active[1].id] : null;
  return {
    primaryHex: top.primaryHex,
    secondaryHex: second ? second.primaryHex : top.secondaryHex,
    glowHex: top.glowHex,
    dominantId: active[0].id,
  };
}
