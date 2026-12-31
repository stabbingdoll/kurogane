// =============================================================================
// KINTSUGI CONNECTED PLANAR PORCELAIN FRACTURE GRAPH
// Pure TypeScript computational geometry (zero DOM dependencies).
// Models a ceramic card physically shattered into irregular polygonal fragments
// and reassembled with continuous gold-filled seams between pieces — NO
// botanical twigs, NO mid-air needle tapers, NO uniform honeycomb cells.
// =============================================================================

import type {
  AuraTierKey,
  KintsugiFracturePath,
  KintsugiTaperMode,
} from '../engine/globalAuraConfigStore';

export type Pt2 = readonly [number, number];

export type KintsugiPatternStyle =
  | 'obsidian_rivers'
  | 'impact_nexus'
  | 'porcelain_shards'
  | 'tectonic_rift'
  | 'shattered_lacquer';

export interface KintsugiGeometryDefaults {
  seamWidth: number;
  branching: number;
  jaggedness: number;
  junctionPools: number;
}

export interface KintsugiPatternMeta {
  id: KintsugiPatternStyle;
  label: string;
  shortLabel: string;
  tagline: string;
  swatch: string;
  defaultGeometry: Record<AuraTierKey, KintsugiGeometryDefaults>;
}

export const KINTSUGI_PATTERN_STYLES: ReadonlyArray<KintsugiPatternMeta> = [
  {
    id: 'obsidian_rivers',
    label: 'Obsidian Stoneware',
    shortLabel: 'Stoneware',
    tagline: 'Organic fault rivers, ragged basalt walls & hairline crazes',
    swatch: '#ffd666',
    defaultGeometry: {
      1: { seamWidth: 2.2, branching: 0.28, jaggedness: 0.56, junctionPools: 0.68 },
      2: { seamWidth: 2.35, branching: 0.4, jaggedness: 0.62, junctionPools: 0.8 },
      3: { seamWidth: 2.5, branching: 0.52, jaggedness: 0.68, junctionPools: 0.92 },
      4: { seamWidth: 2.65, branching: 0.64, jaggedness: 0.72, junctionPools: 1.04 },
      5: { seamWidth: 2.75, branching: 0.76, jaggedness: 0.76, junctionPools: 1.12 },
    },
  },
  {
    id: 'impact_nexus',
    label: 'Impact Nexus',
    shortLabel: 'Nexus',
    tagline: 'Twin shock hubs, braided dark islands & micro-fleck chips',
    swatch: '#e8b38c',
    defaultGeometry: {
      1: { seamWidth: 2.1, branching: 0.42, jaggedness: 0.62, junctionPools: 0.82 },
      2: { seamWidth: 2.3, branching: 0.54, jaggedness: 0.68, junctionPools: 0.95 },
      3: { seamWidth: 2.5, branching: 0.66, jaggedness: 0.72, junctionPools: 1.08 },
      4: { seamWidth: 2.7, branching: 0.78, jaggedness: 0.76, junctionPools: 1.2 },
      5: { seamWidth: 2.9, branching: 0.9, jaggedness: 0.8, junctionPools: 1.32 },
    },
  },
  {
    id: 'porcelain_shards',
    label: 'Porcelain Shards',
    shortLabel: 'Porcelain',
    tagline: 'Classic connected polygonal ceramic fragments & crisp miters',
    swatch: '#f5d27a',
    defaultGeometry: {
      1: { seamWidth: 2.5, branching: 0.3, jaggedness: 0.42, junctionPools: 0.65 },
      2: { seamWidth: 2.7, branching: 0.45, jaggedness: 0.46, junctionPools: 0.78 },
      3: { seamWidth: 3.0, branching: 0.6, jaggedness: 0.5, junctionPools: 0.9 },
      4: { seamWidth: 3.2, branching: 0.75, jaggedness: 0.54, junctionPools: 1.02 },
      5: { seamWidth: 3.4, branching: 0.9, jaggedness: 0.58, junctionPools: 1.15 },
    },
  },
  {
    id: 'tectonic_rift',
    label: 'Imperial Rift',
    shortLabel: 'Rift',
    tagline: 'Diagonal braided canyon fault with trapped dark stone slivers',
    swatch: '#f0b844',
    defaultGeometry: {
      1: { seamWidth: 2.4, branching: 0.32, jaggedness: 0.6, junctionPools: 0.78 },
      2: { seamWidth: 2.6, branching: 0.45, jaggedness: 0.65, junctionPools: 0.92 },
      3: { seamWidth: 2.8, branching: 0.58, jaggedness: 0.7, junctionPools: 1.05 },
      4: { seamWidth: 3.0, branching: 0.72, jaggedness: 0.74, junctionPools: 1.18 },
      5: { seamWidth: 3.2, branching: 0.85, jaggedness: 0.78, junctionPools: 1.3 },
    },
  },
  {
    id: 'shattered_lacquer',
    label: 'Heirloom Urushi',
    shortLabel: 'Urushi',
    tagline: 'Sweeping vessel arch-breaks, broad yobi-tsugi seams & crazes',
    swatch: '#ffcb57',
    defaultGeometry: {
      1: { seamWidth: 2.5, branching: 0.28, jaggedness: 0.38, junctionPools: 0.7 },
      2: { seamWidth: 2.7, branching: 0.4, jaggedness: 0.42, junctionPools: 0.84 },
      3: { seamWidth: 2.9, branching: 0.52, jaggedness: 0.46, junctionPools: 0.96 },
      4: { seamWidth: 3.1, branching: 0.64, jaggedness: 0.5, junctionPools: 1.08 },
      5: { seamWidth: 3.3, branching: 0.76, jaggedness: 0.54, junctionPools: 1.2 },
    },
  },
];

function mulberry32(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function mkPath(
  points: ReadonlyArray<Pt2>,
  seed: number,
  widthScale = 1.0,
  branchScale = 1.0,
  taper: KintsugiTaperMode = 'none'
): KintsugiFracturePath {
  return {
    points: points.map(([x, y]) => [r3(x), r3(y)] as const),
    widthScale,
    branchScale,
    seed,
    taper,
  };
}

/**
 * Curated T1-T5 connected planar porcelain fracture networks (PRESERVED v3).
 * Every endpoint lies strictly on the card boundary (0.0 or 1.0) or on an
 * exact shared junction vertex of another seam. All cuts use `taper: 'none'`
 * so gold reads as continuous mortar filling gaps between rigid ceramic shards.
 */
const PORCELAIN_SHARDS_PATTERNS: Record<
  AuraTierKey,
  ReadonlyArray<KintsugiFracturePath>
> = {
  // T1 · Flicker (2 Pieces, 1 Cut): single rejoined lower-left porcelain corner
  1: [
    mkPath(
      [
        [0.0, 0.67],
        [0.16, 0.72],
        [0.28, 0.83],
        [0.37, 1.0],
      ],
      101,
      1.05,
      0.85
    ),
  ],

  // T2 · Kindled (4 Pieces, 3 Cuts): split lower-left shard + opposing upper-right rim piece
  2: [
    mkPath(
      [
        [0.0, 0.63],
        [0.18, 0.7],
        [0.32, 0.82],
        [0.41, 1.0],
      ],
      201,
      1.08,
      0.95
    ),
    mkPath(
      [
        [0.18, 0.7],
        [0.11, 0.85],
        [0.0, 0.9],
      ],
      211,
      0.96,
      0.85
    ),
    mkPath(
      [
        [0.64, 0.0],
        [0.74, 0.14],
        [0.88, 0.22],
        [1.0, 0.31],
      ],
      223,
      1.02,
      0.9
    ),
  ],

  // T3 · Resonant (6 Pieces, 5 Cuts): edge-to-edge lower structural break (3 bottom shards) + 2 upper-right rim shards
  3: [
    mkPath(
      [
        [0.0, 0.62],
        [0.19, 0.68],
        [0.44, 0.77],
        [0.69, 0.73],
        [0.87, 0.83],
        [1.0, 0.8],
      ],
      307,
      1.12,
      1.05
    ),
    mkPath(
      [
        [0.19, 0.68],
        [0.14, 0.85],
        [0.21, 1.0],
      ],
      317,
      0.98,
      0.9
    ),
    mkPath(
      [
        [0.69, 0.73],
        [0.61, 0.88],
        [0.64, 1.0],
      ],
      331,
      0.96,
      0.95
    ),
    mkPath(
      [
        [0.58, 0.0],
        [0.72, 0.15],
        [0.86, 0.22],
        [1.0, 0.33],
      ],
      347,
      1.05,
      1.0
    ),
    mkPath(
      [
        [0.72, 0.15],
        [0.86, 0.09],
        [1.0, 0.11],
      ],
      359,
      0.9,
      0.85
    ),
  ],

  // T4 · Radiant (8 Pieces, 7 Cuts): 4-quadrant rejoined tablet framing a large central body shard
  4: [
    mkPath(
      [
        [0.0, 0.6],
        [0.18, 0.67],
        [0.42, 0.76],
        [0.7, 0.72],
        [0.88, 0.81],
        [1.0, 0.78],
      ],
      401,
      1.14,
      1.08
    ),
    mkPath(
      [
        [0.18, 0.67],
        [0.13, 0.84],
        [0.22, 1.0],
      ],
      419,
      0.98,
      0.95
    ),
    mkPath(
      [
        [0.7, 0.72],
        [0.6, 0.88],
        [0.63, 1.0],
      ],
      433,
      0.98,
      0.95
    ),
    mkPath(
      [
        [0.0, 0.29],
        [0.22, 0.24],
        [0.49, 0.15],
        [0.74, 0.18],
        [0.89, 0.26],
        [1.0, 0.3],
      ],
      449,
      1.1,
      1.05
    ),
    mkPath(
      [
        [0.22, 0.24],
        [0.18, 0.11],
        [0.25, 0.0],
      ],
      461,
      0.94,
      0.88
    ),
    mkPath(
      [
        [0.74, 0.18],
        [0.79, 0.08],
        [0.75, 0.0],
      ],
      479,
      0.92,
      0.85
    ),
    mkPath(
      [
        [0.89, 0.26],
        [0.82, 0.52],
        [0.88, 0.81],
      ],
      491,
      1.02,
      0.98
    ),
  ],

  // T5 · Apex (12 Pieces, 11 Cuts): coherently shattered & reassembled heirloom porcelain tablet
  5: [
    // Lower primary horizontal-oblique structural break
    mkPath(
      [
        [0.0, 0.58],
        [0.18, 0.65],
        [0.43, 0.74],
        [0.71, 0.69],
        [0.88, 0.78],
        [1.0, 0.75],
      ],
      503,
      1.18,
      1.15
    ),
    // Upper primary structural break
    mkPath(
      [
        [0.0, 0.27],
        [0.21, 0.23],
        [0.51, 0.14],
        [0.76, 0.2],
        [0.9, 0.28],
        [1.0, 0.25],
      ],
      521,
      1.12,
      1.1
    ),
    // Left structural spine
    mkPath(
      [
        [0.21, 0.23],
        [0.27, 0.43],
        [0.18, 0.65],
      ],
      541,
      1.0,
      1.0
    ),
    // Right impact spine
    mkPath(
      [
        [0.76, 0.2],
        [0.81, 0.46],
        [0.71, 0.69],
      ],
      557,
      1.14,
      1.12
    ),
    // Oblique inner-body fracture slicing lower-right shoulder cleanly away from kanji center
    mkPath(
      [
        [0.81, 0.46],
        [0.63, 0.61],
        [0.43, 0.74],
      ],
      569,
      0.92,
      0.95
    ),
    // Right impact radial wedge to outer bezel
    mkPath(
      [
        [0.81, 0.46],
        [0.91, 0.5],
        [1.0, 0.54],
      ],
      587,
      0.98,
      1.0
    ),
    // Left flank split
    mkPath(
      [
        [0.0, 0.43],
        [0.13, 0.41],
        [0.27, 0.43],
      ],
      601,
      0.94,
      0.92
    ),
    // Top-left rim shard
    mkPath(
      [
        [0.26, 0.0],
        [0.22, 0.11],
        [0.21, 0.23],
      ],
      613,
      0.92,
      0.85
    ),
    // Top-right rim shard
    mkPath(
      [
        [0.74, 0.0],
        [0.77, 0.09],
        [0.76, 0.2],
      ],
      631,
      0.9,
      0.85
    ),
    // Bottom-left shard
    mkPath(
      [
        [0.18, 0.65],
        [0.13, 0.83],
        [0.2, 1.0],
      ],
      647,
      0.98,
      0.95
    ),
    // Bottom-center/right shard
    mkPath(
      [
        [0.71, 0.69],
        [0.76, 0.85],
        [0.81, 1.0],
      ],
      661,
      0.96,
      0.95
    ),
  ],
};

// =============================================================================
// CURATED PATTERN 1: OBSIDIAN STONEWARE (Ref Image 1 — New Default)
// Organic sweeping stoneware fault rivers (1.45..1.90x) meeting in flowing
// molten-gold deltas, contrasted against razor-thin hairline glaze crazes
// (0.24..0.44x). Asymmetrical basalt plates leave the central kanji clear.
// =============================================================================
const OBSIDIAN_RIVERS_PATTERNS: Record<
  AuraTierKey,
  ReadonlyArray<KintsugiFracturePath>
> = {
  // T1 (3 paths): sweeping upper-left river break + hairline craze + tiny lower rim vein
  1: [
    mkPath([[0.0, 0.14], [0.16, 0.24], [0.22, 0.42], [0.0, 0.64]], 1103, 1.52, 0.85),
    mkPath([[0.16, 0.24], [0.34, 0.2], [0.47, 0.14]], 1117, 0.34, 0.35, 'end'),
    mkPath([[0.78, 1.0], [0.83, 0.84], [1.0, 0.72]], 1129, 1.24, 0.7),
  ],
  // T2 (6 paths): opposing organic river basins + delicate hairline tributaries
  2: [
    mkPath([[0.0, 0.12], [0.15, 0.23], [0.21, 0.43], [0.0, 0.66]], 1201, 1.58, 0.9),
    mkPath([[0.15, 0.23], [0.28, 0.08], [0.36, 0.0]], 1213, 1.22, 0.7),
    mkPath([[0.21, 0.43], [0.35, 0.49], [0.41, 0.62]], 1229, 0.32, 0.3, 'end'),
    mkPath([[1.0, 0.18], [0.81, 0.27], [0.76, 0.56], [0.64, 0.78], [0.49, 1.0]], 1249, 1.62, 0.95),
    mkPath([[0.76, 0.56], [0.9, 0.65], [1.0, 0.69]], 1259, 0.4, 0.4),
    mkPath([[0.64, 0.78], [0.46, 0.82], [0.36, 0.75]], 1277, 0.28, 0.25, 'end'),
  ],
  // T3 (9 paths): dramatic fault river belt encircling the kanji with hairline crazes
  3: [
    mkPath([[0.0, 0.11], [0.14, 0.22], [0.2, 0.44], [0.12, 0.71], [0.0, 0.86]], 1301, 1.68, 1.05),
    mkPath([[0.14, 0.22], [0.3, 0.1], [0.41, 0.0]], 1319, 1.38, 0.85),
    mkPath([[0.12, 0.71], [0.31, 0.79], [0.54, 0.76], [0.77, 0.62], [1.0, 0.5]], 1327, 1.64, 1.05),
    mkPath([[0.77, 0.62], [0.82, 0.3], [0.93, 0.0]], 1361, 1.54, 0.95),
    mkPath([[0.82, 0.3], [0.66, 0.21], [0.55, 0.0]], 1373, 0.38, 0.35),
    mkPath([[0.31, 0.79], [0.25, 0.92], [0.21, 1.0]], 1381, 0.96, 0.65),
    mkPath([[0.54, 0.76], [0.61, 0.91], [0.66, 1.0]], 1399, 0.34, 0.3),
    mkPath([[0.2, 0.44], [0.31, 0.47], [0.39, 0.58]], 1409, 0.26, 0.2, 'end'),
    mkPath([[0.77, 0.62], [0.88, 0.78], [1.0, 0.88]], 1423, 0.42, 0.38),
  ],
  // T4 (13 paths): rich broken basalt slab inspired by Ref Image 1 composition
  4: [
    mkPath([[0.0, 0.09], [0.13, 0.21], [0.19, 0.39], [0.11, 0.67], [0.0, 0.83]], 1451, 1.72, 1.1),
    mkPath([[0.13, 0.21], [0.27, 0.09], [0.38, 0.0]], 1459, 1.48, 0.9),
    mkPath([[0.19, 0.39], [0.09, 0.47], [0.0, 0.5]], 1471, 0.36, 0.3),
    mkPath([[0.11, 0.67], [0.29, 0.79], [0.51, 0.77], [0.74, 0.67], [0.88, 0.48], [1.0, 0.4]], 1483, 1.78, 1.15),
    mkPath([[0.74, 0.67], [0.79, 0.29], [0.91, 0.0]], 1489, 1.62, 1.0),
    mkPath([[0.79, 0.29], [0.64, 0.23], [0.52, 0.14], [0.47, 0.0]], 1499, 1.26, 0.8),
    mkPath([[0.52, 0.14], [0.36, 0.18], [0.27, 0.09]], 1511, 0.38, 0.3),
    mkPath([[0.29, 0.79], [0.23, 0.91], [0.18, 1.0]], 1523, 1.18, 0.8),
    mkPath([[0.51, 0.77], [0.47, 0.9], [0.44, 1.0]], 1531, 0.4, 0.35),
    mkPath([[0.74, 0.67], [0.81, 0.82], [0.91, 1.0]], 1543, 1.32, 0.85),
    mkPath([[0.81, 0.82], [0.93, 0.76], [1.0, 0.7]], 1549, 0.32, 0.28),
    mkPath([[0.19, 0.39], [0.3, 0.34], [0.38, 0.28]], 1559, 0.24, 0.2, 'end'),
    mkPath([[0.88, 0.44], [0.95, 0.56], [1.0, 0.61]], 1567, 0.28, 0.25),
  ],
  // T5 (17 paths): full museum-grade Ref Image 1 Obsidian Stoneware masterpiece
  5: [
    // Hero left descending molten river (thickest sinuous basalt fault)
    mkPath([[0.0, 0.08], [0.12, 0.2], [0.19, 0.38], [0.12, 0.68], [0.06, 0.85], [0.0, 0.94]], 1601, 1.84, 1.25),
    // Upper-left river fork sweeping into crown
    mkPath([[0.12, 0.2], [0.25, 0.08], [0.35, 0.0]], 1607, 1.56, 1.0),
    // Grand sweeping lower basalt basin river framing the kanji cleanly from below
    mkPath([[0.12, 0.68], [0.3, 0.78], [0.53, 0.75], [0.75, 0.66], [0.89, 0.45], [1.0, 0.38]], 1613, 1.9, 1.3),
    // Right ascending primary river curving past top-right border
    mkPath([[0.75, 0.66], [0.81, 0.31], [0.89, 0.09], [0.95, 0.0]], 1619, 1.72, 1.15),
    // Upper crown bridge connecting right river to top center
    mkPath([[0.81, 0.31], [0.64, 0.22], [0.51, 0.13], [0.46, 0.0]], 1621, 1.48, 1.0),
    // Secondary diagonal river diving into bottom-right
    mkPath([[0.75, 0.66], [0.83, 0.8], [0.91, 0.92], [0.95, 1.0]], 1627, 1.52, 1.05),
    // Lower-left secondary river channel
    mkPath([[0.3, 0.78], [0.23, 0.9], [0.19, 1.0]], 1637, 1.28, 0.85),
    // Lower-center tributary connecting into bottom bezel
    mkPath([[0.53, 0.75], [0.48, 0.88], [0.44, 1.0]], 1657, 1.18, 0.8),
    // Far-right upper-shoulder river vein
    mkPath([[0.89, 0.45], [0.96, 0.49], [1.0, 0.54]], 1663, 1.08, 0.75),
    // Left flank hairline craze
    mkPath([[0.19, 0.38], [0.07, 0.43], [0.0, 0.47]], 1667, 0.36, 0.32),
    // Delicate glaze craze linking crown bridge to upper-left river
    mkPath([[0.51, 0.13], [0.37, 0.17], [0.25, 0.08]], 1669, 0.34, 0.28),
    // Far-right thin fault branch joining diagonal river
    mkPath([[0.83, 0.8], [0.93, 0.75], [1.0, 0.68]], 1693, 0.38, 0.32),
    // Razor-thin lower-right interior craze
    mkPath([[0.91, 0.92], [0.74, 0.91], [0.64, 1.0]], 1697, 0.28, 0.24),
    // Whisper-thin upper interior hairline trailing off into dark stoneware
    mkPath([[0.64, 0.22], [0.59, 0.3], [0.57, 0.36]], 1699, 0.24, 0.18, 'end'),
    // Delicate lower-left hairline trailing inward
    mkPath([[0.3, 0.78], [0.36, 0.69], [0.39, 0.65]], 1709, 0.26, 0.2, 'end'),
    // Top-right corner glaze split
    mkPath([[0.89, 0.09], [0.96, 0.18], [1.0, 0.22]], 1721, 0.3, 0.25),
    // Faint left-bottom hairline web
    mkPath([[0.06, 0.85], [0.15, 0.89], [0.23, 0.9]], 1723, 0.27, 0.22),
  ],
};

// =============================================================================
// CURATED PATTERN 2: IMPACT NEXUS (Ref Image 2)
// Twin asymmetric shock hubs ((0.76, 0.20) & (0.24, 0.72)) featuring braided
// split-vein webs, trapped dark ceramic micro-islands, jagged radiating faults
// to all 4 borders, and delicate splinter veins.
// =============================================================================
const IMPACT_NEXUS_PATTERNS: Record<
  AuraTierKey,
  ReadonlyArray<KintsugiFracturePath>
> = {
  // T1 (4 paths): single nascent upper-right shock hub with 4 crisp radial veins
  1: [
    mkPath([[0.77, 0.21], [0.89, 0.12], [1.0, 0.08]], 2111, 1.42, 0.9),
    mkPath([[0.77, 0.21], [0.68, 0.1], [0.62, 0.0]], 2129, 1.18, 0.75),
    mkPath([[0.77, 0.21], [0.91, 0.29], [1.0, 0.35]], 2137, 0.96, 0.65),
    mkPath([[0.77, 0.21], [0.67, 0.28], [0.58, 0.32]], 2143, 0.34, 0.3, 'end'),
  ],
  // T2 (7 paths): braided upper-right impact + nascent lower-left tremor
  2: [
    mkPath([[0.76, 0.2], [0.88, 0.1], [1.0, 0.06]], 2203, 1.48, 0.95),
    mkPath([[0.76, 0.2], [0.66, 0.09], [0.58, 0.0]], 2213, 1.24, 0.8),
    mkPath([[0.76, 0.2], [0.89, 0.29], [1.0, 0.36]], 2221, 1.12, 0.75),
    mkPath([[0.76, 0.2], [0.64, 0.26], [0.56, 0.34]], 2237, 0.36, 0.3, 'end'),
    mkPath([[0.23, 0.73], [0.1, 0.69], [0.0, 0.66]], 2243, 1.38, 0.9),
    mkPath([[0.23, 0.73], [0.16, 0.88], [0.11, 1.0]], 2251, 1.15, 0.75),
    mkPath([[0.23, 0.73], [0.34, 0.81], [0.43, 0.87]], 2267, 0.34, 0.28, 'end'),
  ],
  // T3 (11 paths): twin shock hubs with diagonal shock bridge & split braided arcs
  3: [
    // Upper-right nexus
    mkPath([[0.76, 0.2], [0.88, 0.09], [1.0, 0.05]], 2309, 1.54, 1.05),
    mkPath([[0.76, 0.2], [0.66, 0.08], [0.57, 0.0]], 2311, 1.28, 0.85),
    mkPath([[0.76, 0.2], [0.89, 0.27], [1.0, 0.34]], 2333, 1.2, 0.8),
    mkPath([[0.76, 0.2], [0.71, 0.11], [0.76, 0.0]], 2339, 0.66, 0.45),
    // Lower-left nexus
    mkPath([[0.23, 0.72], [0.1, 0.67], [0.0, 0.62]], 2347, 1.48, 1.0),
    mkPath([[0.23, 0.72], [0.17, 0.87], [0.12, 1.0]], 2351, 1.34, 0.9),
    mkPath([[0.23, 0.72], [0.08, 0.82], [0.0, 0.88]], 2357, 0.76, 0.55),
    mkPath([[0.23, 0.72], [0.14, 0.49], [0.0, 0.29]], 2371, 1.06, 0.72),
    // Braided diagonal bridge linking both shock hubs around the lower-right side
    mkPath([[0.76, 0.2], [0.8, 0.46], [0.66, 0.67], [0.46, 0.74], [0.23, 0.72]], 2381, 1.18, 0.85),
    mkPath([[0.66, 0.67], [0.82, 0.83], [0.94, 1.0]], 2383, 0.88, 0.65),
    mkPath([[0.46, 0.74], [0.44, 0.88], [0.49, 1.0]], 2389, 0.36, 0.32),
  ],
  // T4 (14 paths): dramatic braided twin-nexus loops trapping tiny dark ceramic islands
  4: [
    // Upper-right shock hub + braided split loop
    mkPath([[0.76, 0.2], [0.87, 0.1], [1.0, 0.05]], 2411, 1.62, 1.15),
    mkPath([[0.76, 0.2], [0.65, 0.09], [0.56, 0.0]], 2417, 1.32, 0.9),
    mkPath([[0.76, 0.2], [0.86, 0.24], [1.0, 0.31]], 2423, 1.38, 0.92),
    mkPath([[0.76, 0.2], [0.7, 0.27], [0.62, 0.23], [0.76, 0.2]], 2437, 0.88, 0.65),
    mkPath([[0.7, 0.27], [0.48, 0.16], [0.32, 0.0]], 2441, 0.96, 0.7),
    mkPath([[0.76, 0.2], [0.74, 0.08], [0.79, 0.0]], 2447, 0.62, 0.42),
    // Lower-left shock hub + braided split loop
    mkPath([[0.23, 0.72], [0.1, 0.66], [0.0, 0.6]], 2459, 1.56, 1.1),
    mkPath([[0.23, 0.72], [0.16, 0.86], [0.11, 1.0]], 2467, 1.42, 0.98),
    mkPath([[0.23, 0.72], [0.09, 0.82], [0.0, 0.89]], 2473, 0.86, 0.6),
    mkPath([[0.23, 0.72], [0.16, 0.56], [0.06, 0.36], [0.0, 0.24]], 2477, 1.16, 0.8),
    mkPath([[0.23, 0.72], [0.31, 0.66], [0.34, 0.76], [0.23, 0.72]], 2503, 0.84, 0.62),
    // Diagonal connecting fault web & bottom-right exit
    mkPath([[0.86, 0.24], [0.81, 0.5], [0.68, 0.68], [0.48, 0.77], [0.34, 0.76]], 2521, 1.24, 0.9),
    mkPath([[0.68, 0.68], [0.83, 0.82], [0.95, 1.0]], 2531, 0.96, 0.68),
    mkPath([[0.48, 0.77], [0.46, 0.9], [0.51, 1.0]], 2539, 0.38, 0.32),
  ],
  // T5 (18 paths): full Ref Image 2 Impact Nexus masterpiece — twin hubs, braided loops,
  // trapped dark ceramic islands, jagged border strikes & delicate hairline splinters
  5: [
    // Upper-right shock nexus primary rays (hub at 0.77, 0.21)
    mkPath([[0.77, 0.21], [0.89, 0.11], [1.0, 0.05]], 2609, 1.72, 1.25),
    mkPath([[0.77, 0.21], [0.66, 0.09], [0.56, 0.0]], 2617, 1.44, 1.0),
    mkPath([[0.77, 0.21], [0.89, 0.28], [1.0, 0.36]], 2621, 1.5, 1.05),
    mkPath([[0.77, 0.21], [0.74, 0.08], [0.8, 0.0]], 2633, 0.72, 0.5),
    // Upper-right braided double-strand loop enclosing trapped ceramic islands
    mkPath([[0.77, 0.21], [0.68, 0.28], [0.62, 0.22], [0.69, 0.15], [0.77, 0.21]], 2647, 1.02, 0.78),
    mkPath([[0.68, 0.28], [0.47, 0.15], [0.33, 0.0]], 2657, 1.18, 0.85),
    mkPath([[0.62, 0.22], [0.51, 0.27], [0.43, 0.26]], 2659, 0.32, 0.25, 'end'),
    // Lower-left shock nexus primary rays (hub at 0.23, 0.72)
    mkPath([[0.23, 0.72], [0.1, 0.65], [0.0, 0.59]], 2663, 1.66, 1.2),
    mkPath([[0.23, 0.72], [0.17, 0.86], [0.12, 1.0]], 2671, 1.54, 1.1),
    mkPath([[0.23, 0.72], [0.09, 0.81], [0.0, 0.89]], 2677, 1.02, 0.72),
    mkPath([[0.23, 0.72], [0.16, 0.53], [0.07, 0.33], [0.0, 0.2]], 2683, 1.32, 0.92),
    // Lower-left braided double-strand loop enclosing trapped islands
    mkPath([[0.23, 0.72], [0.32, 0.65], [0.36, 0.76], [0.27, 0.8], [0.23, 0.72]], 2687, 0.98, 0.75),
    // Grand sweeping shock bridge tying upper-right nexus to lower-left nexus
    mkPath([[0.89, 0.28], [0.83, 0.49], [0.7, 0.67], [0.52, 0.75], [0.36, 0.76]], 2689, 1.38, 1.0),
    // Lower-right secondary radiant fork + rim strikes
    mkPath([[0.7, 0.67], [0.84, 0.78], [0.95, 0.92], [1.0, 0.98]], 2693, 1.24, 0.88),
    mkPath([[0.83, 0.49], [0.93, 0.55], [1.0, 0.62]], 2699, 0.42, 0.34),
    mkPath([[0.52, 0.75], [0.49, 0.89], [0.53, 1.0]], 2707, 0.96, 0.68),
    // Fine internal hairline stress veins
    mkPath([[0.16, 0.53], [0.25, 0.41], [0.22, 0.28]], 2711, 0.3, 0.24, 'end'),
    mkPath([[0.84, 0.78], [0.77, 0.9], [0.74, 1.0]], 2713, 0.34, 0.28),
  ],
};

// =============================================================================
// CURATED PATTERN 3: IMPERIAL RIFT (Diagonal Braided Tectonic Canyon)
// Bold lower-left -> upper-right canyon fault with stepped molten deltas,
// trapped dark stone slivers inside the rift, parallel secondary faults, and
// razor-thin cross-fault hairlines.
// =============================================================================
const TECTONIC_RIFT_PATTERNS: Record<
  AuraTierKey,
  ReadonlyArray<KintsugiFracturePath>
> = {
  // T1 (3 paths): dramatic diagonal corner tear
  1: [
    mkPath([[0.0, 0.82], [0.19, 0.68], [0.31, 0.75], [0.51, 1.0]], 3109, 1.62, 1.0),
    mkPath([[0.19, 0.68], [0.33, 0.57], [0.38, 0.54]], 3119, 0.34, 0.28, 'end'),
    mkPath([[0.8, 0.0], [0.89, 0.14], [1.0, 0.22]], 3121, 1.32, 0.85),
  ],
  // T2 (6 paths): opposing diagonal canyon wings framing central kanji
  2: [
    mkPath([[0.0, 0.8], [0.19, 0.66], [0.36, 0.78], [0.56, 1.0]], 3203, 1.68, 1.08),
    mkPath([[0.19, 0.66], [0.1, 0.45], [0.0, 0.35]], 3209, 0.98, 0.7),
    mkPath([[0.36, 0.78], [0.3, 0.91], [0.27, 1.0]], 3217, 0.36, 0.3),
    mkPath([[0.64, 0.0], [0.76, 0.19], [0.9, 0.24], [1.0, 0.19]], 3221, 1.58, 1.02),
    mkPath([[0.76, 0.19], [0.88, 0.42], [1.0, 0.51]], 3229, 0.96, 0.68),
    mkPath([[0.76, 0.19], [0.64, 0.26], [0.58, 0.3]], 3251, 0.3, 0.24, 'end'),
  ],
  // T3 (9 paths): braided lower-left to upper-right rift wrapping around kanji core
  3: [
    mkPath([[0.0, 0.82], [0.2, 0.68], [0.46, 0.76], [0.76, 0.61], [0.9, 0.25], [1.0, 0.16]], 3301, 1.74, 1.18),
    mkPath([[0.2, 0.68], [0.1, 0.44], [0.0, 0.32]], 3313, 1.24, 0.88),
    mkPath([[0.9, 0.25], [0.73, 0.15], [0.58, 0.0]], 3319, 1.38, 0.95),
    mkPath([[0.46, 0.76], [0.61, 0.73], [0.76, 0.61]], 3323, 0.72, 0.55),
    mkPath([[0.46, 0.76], [0.41, 0.9], [0.38, 1.0]], 3329, 0.92, 0.65),
    mkPath([[0.76, 0.61], [0.89, 0.77], [1.0, 0.86]], 3331, 1.04, 0.72),
    mkPath([[0.1, 0.44], [0.23, 0.38], [0.29, 0.33]], 3343, 0.28, 0.22, 'end'),
    mkPath([[0.73, 0.15], [0.78, 0.06], [0.81, 0.0]], 3347, 0.36, 0.3),
    mkPath([[0.2, 0.68], [0.16, 0.86], [0.13, 1.0]], 3359, 0.38, 0.32),
  ],
  // T4 (13 paths): double-walled canyon with parallel slip-faults & trapped slivers
  4: [
    mkPath([[0.0, 0.8], [0.19, 0.66], [0.45, 0.75], [0.74, 0.59], [0.88, 0.24], [1.0, 0.14]], 3407, 1.8, 1.25),
    mkPath([[0.19, 0.66], [0.09, 0.42], [0.0, 0.28]], 3413, 1.38, 0.95),
    mkPath([[0.0, 0.12], [0.22, 0.18], [0.49, 0.12], [0.72, 0.17], [0.88, 0.24]], 3433, 1.52, 1.05),
    mkPath([[0.22, 0.18], [0.18, 0.08], [0.21, 0.0]], 3449, 0.98, 0.7),
    mkPath([[0.72, 0.17], [0.64, 0.07], [0.61, 0.0]], 3457, 1.18, 0.82),
    mkPath([[0.45, 0.75], [0.6, 0.68], [0.74, 0.59]], 3461, 0.82, 0.62),
    mkPath([[0.74, 0.59], [0.86, 0.76], [0.97, 1.0]], 3463, 1.32, 0.9),
    mkPath([[0.45, 0.75], [0.39, 0.89], [0.35, 1.0]], 3467, 1.05, 0.74),
    mkPath([[0.19, 0.66], [0.14, 0.85], [0.1, 1.0]], 3469, 0.42, 0.34),
    mkPath([[0.88, 0.24], [0.95, 0.44], [1.0, 0.54]], 3491, 0.88, 0.62),
    mkPath([[0.09, 0.42], [0.21, 0.35], [0.27, 0.28]], 3499, 0.3, 0.24, 'end'),
    mkPath([[0.49, 0.12], [0.47, 0.23], [0.51, 0.29]], 3511, 0.26, 0.2, 'end'),
    mkPath([[0.86, 0.76], [0.94, 0.71], [1.0, 0.67]], 3517, 0.32, 0.26),
  ],
  // T5 (16 paths): grand Imperial Rift tectonic fracture network
  5: [
    // Primary canyon river (lower-left -> lower-right -> upper-right)
    mkPath([[0.0, 0.78], [0.18, 0.64], [0.44, 0.74], [0.73, 0.58], [0.88, 0.23], [1.0, 0.12]], 3607, 1.9, 1.35),
    // Upper parallel tectonic fault wrapping crown
    mkPath([[0.0, 0.11], [0.21, 0.18], [0.48, 0.11], [0.72, 0.16], [0.88, 0.23]], 3613, 1.66, 1.15),
    // Left flank braided canyon wall
    mkPath([[0.18, 0.64], [0.1, 0.4], [0.21, 0.18]], 3617, 1.48, 1.05),
    // Braided inner-loop sliver along primary canyon
    mkPath([[0.44, 0.74], [0.59, 0.66], [0.73, 0.58]], 3623, 0.94, 0.72),
    mkPath([[0.73, 0.58], [0.81, 0.39], [0.88, 0.23]], 3631, 0.88, 0.66),
    // Secondary slip-fault exiting bottom-right
    mkPath([[0.73, 0.58], [0.85, 0.75], [0.95, 0.93], [1.0, 1.0]], 3637, 1.46, 1.02),
    // Border cross-faults
    mkPath([[0.1, 0.4], [0.0, 0.34]], 3643, 1.08, 0.78),
    mkPath([[0.21, 0.18], [0.17, 0.07], [0.19, 0.0]], 3659, 1.18, 0.82),
    mkPath([[0.72, 0.16], [0.64, 0.06], [0.61, 0.0]], 3671, 1.24, 0.85),
    mkPath([[0.88, 0.23], [0.95, 0.42], [1.0, 0.52]], 3673, 1.12, 0.78),
    mkPath([[0.44, 0.74], [0.39, 0.88], [0.35, 1.0]], 3677, 1.18, 0.82),
    mkPath([[0.18, 0.64], [0.13, 0.84], [0.09, 1.0]], 3691, 0.44, 0.36),
    // Delicate cross-fault hairlines
    mkPath([[0.85, 0.75], [0.73, 0.88], [0.68, 1.0]], 3697, 0.34, 0.28),
    mkPath([[0.85, 0.75], [0.94, 0.7], [1.0, 0.66]], 3701, 0.32, 0.26),
    mkPath([[0.48, 0.11], [0.45, 0.22], [0.49, 0.28]], 3709, 0.26, 0.2, 'end'),
    mkPath([[0.1, 0.4], [0.22, 0.45], [0.28, 0.43]], 3719, 0.24, 0.18, 'end'),
  ],
};

// =============================================================================
// CURATED PATTERN 4: HEIRLOOM URUSHI (Kyoto Maki-e Sweeping Vessel Arch-Breaks)
// Graceful curved ceramic vessel arcs with broad gold yobi-tsugi join seams
// and delicate glaze hairline webs radiating out between curves.
// =============================================================================
const SHATTERED_LACQUER_PATTERNS: Record<
  AuraTierKey,
  ReadonlyArray<KintsugiFracturePath>
> = {
  // T1 (3 paths): graceful crescent lower-bowl repair + hairline
  1: [
    mkPath([[0.0, 0.64], [0.22, 0.76], [0.46, 0.85], [0.64, 1.0]], 4111, 1.48, 0.85),
    mkPath([[0.22, 0.76], [0.14, 0.9], [0.0, 0.96]], 4127, 0.38, 0.32),
    mkPath([[0.74, 0.0], [0.85, 0.16], [1.0, 0.26]], 4129, 1.18, 0.7),
  ],
  // T2 (6 paths): paired crescent bowl arches framing central calligraphy
  2: [
    mkPath([[0.0, 0.62], [0.21, 0.74], [0.48, 0.82], [0.69, 1.0]], 4201, 1.54, 0.92),
    mkPath([[0.21, 0.74], [0.13, 0.89], [0.0, 0.95]], 4211, 0.92, 0.65),
    mkPath([[0.48, 0.82], [0.45, 0.93], [0.41, 1.0]], 4217, 0.32, 0.26),
    mkPath([[0.58, 0.0], [0.71, 0.16], [0.86, 0.27], [1.0, 0.34]], 4219, 1.46, 0.88),
    mkPath([[0.86, 0.27], [0.89, 0.12], [0.96, 0.0]], 4229, 0.42, 0.34),
    mkPath([[0.71, 0.16], [0.58, 0.22], [0.47, 0.2]], 4231, 0.28, 0.22, 'end'),
  ],
  // T3 (9 paths): sweeping three-arc heirloom tea bowl reconstruction
  3: [
    mkPath([[0.0, 0.58], [0.19, 0.71], [0.47, 0.79], [0.76, 0.72], [1.0, 0.54]], 4327, 1.62, 1.0),
    mkPath([[0.0, 0.26], [0.22, 0.2], [0.5, 0.13], [0.78, 0.21], [1.0, 0.34]], 4337, 1.52, 0.95),
    mkPath([[0.22, 0.2], [0.17, 0.09], [0.21, 0.0]], 4339, 1.08, 0.72),
    mkPath([[0.78, 0.21], [0.83, 0.09], [0.89, 0.0]], 4349, 0.96, 0.65),
    mkPath([[0.19, 0.71], [0.12, 0.87], [0.06, 1.0]], 4357, 1.14, 0.75),
    mkPath([[0.76, 0.72], [0.83, 0.88], [0.89, 1.0]], 4363, 1.12, 0.75),
    mkPath([[0.47, 0.79], [0.44, 0.91], [0.4, 1.0]], 4373, 0.36, 0.3),
    mkPath([[0.5, 0.13], [0.48, 0.23], [0.44, 0.29]], 4391, 0.26, 0.2, 'end'),
    mkPath([[0.76, 0.72], [0.9, 0.79], [1.0, 0.84]], 4397, 0.34, 0.28),
  ],
  // T4 (12 paths): nested curved lacquer arcs with yobi-tsugi join seams
  4: [
    mkPath([[0.0, 0.56], [0.18, 0.7], [0.46, 0.78], [0.75, 0.7], [1.0, 0.52]], 4409, 1.66, 1.08),
    mkPath([[0.0, 0.25], [0.21, 0.19], [0.5, 0.12], [0.78, 0.2], [1.0, 0.33]], 4421, 1.56, 1.02),
    mkPath([[0.21, 0.19], [0.15, 0.44], [0.18, 0.7]], 4423, 1.18, 0.8),
    mkPath([[0.78, 0.2], [0.84, 0.45], [0.75, 0.7]], 4441, 1.24, 0.85),
    mkPath([[0.21, 0.19], [0.16, 0.08], [0.19, 0.0]], 4447, 1.06, 0.72),
    mkPath([[0.78, 0.2], [0.83, 0.08], [0.88, 0.0]], 4451, 0.98, 0.68),
    mkPath([[0.18, 0.7], [0.11, 0.86], [0.06, 1.0]], 4457, 1.16, 0.78),
    mkPath([[0.75, 0.7], [0.83, 0.87], [0.89, 1.0]], 4463, 1.14, 0.78),
    mkPath([[0.15, 0.44], [0.06, 0.46], [0.0, 0.44]], 4481, 0.38, 0.32),
    mkPath([[0.84, 0.45], [0.93, 0.42], [1.0, 0.39]], 4483, 0.36, 0.3),
    mkPath([[0.46, 0.78], [0.43, 0.9], [0.39, 1.0]], 4493, 0.34, 0.28),
    mkPath([[0.5, 0.12], [0.54, 0.05], [0.57, 0.0]], 4507, 0.32, 0.26),
  ],
  // T5 (15 paths): full Heirloom Urushi asymmetric curved tea-bowl arches & glaze crazes
  5: [
    // Asymmetric sweeping lower-left to mid-right vessel arch (NO symmetrical ring!)
    mkPath([[0.0, 0.52], [0.17, 0.71], [0.44, 0.82], [0.76, 0.76], [1.0, 0.58]], 4603, 1.76, 1.18),
    // High oblique upper crescent sweeping diagonally across the crown
    mkPath([[0.0, 0.19], [0.22, 0.12], [0.49, 0.14], [0.79, 0.28], [1.0, 0.42]], 4621, 1.66, 1.12),
    // Graceful left descending S-curve joining both vessel breaks off-axis
    mkPath([[0.22, 0.12], [0.09, 0.36], [0.17, 0.71]], 4637, 1.24, 0.88),
    // Secondary swept lower-right join curve (yobi-tsugi arc)
    mkPath([[0.79, 0.28], [0.89, 0.52], [0.76, 0.76]], 4639, 1.12, 0.82),
    // Rim petal seams radiating from upper and lower arches
    mkPath([[0.22, 0.12], [0.28, 0.04], [0.33, 0.0]], 4643, 1.08, 0.75),
    mkPath([[0.79, 0.28], [0.85, 0.11], [0.91, 0.0]], 4649, 1.18, 0.82),
    mkPath([[0.17, 0.71], [0.1, 0.87], [0.04, 1.0]], 4651, 1.24, 0.85),
    mkPath([[0.76, 0.76], [0.83, 0.89], [0.89, 1.0]], 4657, 1.2, 0.84),
    // Delicate secondary inner curve echoes & glaze hairline webs
    mkPath([[0.17, 0.71], [0.33, 0.9], [0.43, 1.0]], 4663, 0.4, 0.34),
    mkPath([[0.76, 0.76], [0.64, 0.89], [0.58, 1.0]], 4673, 0.36, 0.3),
    mkPath([[0.09, 0.36], [0.02, 0.38], [0.0, 0.35]], 4679, 0.38, 0.32),
    mkPath([[0.89, 0.52], [0.96, 0.49], [1.0, 0.46]], 4691, 0.34, 0.28),
    mkPath([[0.49, 0.14], [0.54, 0.05], [0.58, 0.0]], 4703, 0.36, 0.3),
    mkPath([[0.49, 0.14], [0.63, 0.24], [0.69, 0.3]], 4721, 0.24, 0.18, 'end'),
    mkPath([[0.44, 0.82], [0.39, 0.93], [0.37, 1.0]], 4723, 0.28, 0.22),
  ],
};

/**
 * Complete library of 5 distinct Kintsugi pattern styles × 5 evolution tiers
 * (25 curated topologies).
 */
export const DEFAULT_KINTSUGI_PATTERNS: Record<
  KintsugiPatternStyle,
  Record<AuraTierKey, ReadonlyArray<KintsugiFracturePath>>
> = {
  obsidian_rivers: OBSIDIAN_RIVERS_PATTERNS,
  impact_nexus: IMPACT_NEXUS_PATTERNS,
  porcelain_shards: PORCELAIN_SHARDS_PATTERNS,
  tectonic_rift: TECTONIC_RIFT_PATTERNS,
  shattered_lacquer: SHATTERED_LACQUER_PATTERNS,
};

/** Default Kintsugi fracture topology (Obsidian Stoneware, Ref Image 1). */
export const DEFAULT_KINTSUGI_FRACTURE_PATHS: Record<
  AuraTierKey,
  ReadonlyArray<KintsugiFracturePath>
> = DEFAULT_KINTSUGI_PATTERNS.obsidian_rivers;

export function getDefaultKintsugiPaths(
  style: KintsugiPatternStyle,
  tier: AuraTierKey
): ReadonlyArray<KintsugiFracturePath> {
  return (DEFAULT_KINTSUGI_PATTERNS[style] ?? DEFAULT_KINTSUGI_PATTERNS.obsidian_rivers)[tier];
}

// =============================================================================
// POLYGON GEOMETRY HELPERS (for recursive ceramic bisection & snapping)
// =============================================================================

function polygonArea(poly: ReadonlyArray<Pt2>): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) * 0.5;
}

function polygonCentroid(poly: ReadonlyArray<Pt2>): Pt2 {
  let sx = 0;
  let sy = 0;
  let aSum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = a[0] * b[1] - b[0] * a[1];
    aSum += cross;
    sx += (a[0] + b[0]) * cross;
    sy += (a[1] + b[1]) * cross;
  }
  if (Math.abs(aSum) < 1e-6) {
    const n = Math.max(1, poly.length);
    return [
      poly.reduce((acc, p) => acc + p[0], 0) / n,
      poly.reduce((acc, p) => acc + p[1], 0) / n,
    ];
  }
  return [sx / (3 * aSum), sy / (3 * aSum)];
}

function isOnCardBoundary(pt: Pt2, tol = 0.035): boolean {
  return (
    pt[0] <= tol ||
    pt[0] >= 1 - tol ||
    pt[1] <= tol ||
    pt[1] >= 1 - tol
  );
}

export function distToSegment(
  p: Pt2,
  a: Pt2,
  b: Pt2
): { dist: number; proj: Pt2; t: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) {
    return { dist: Math.hypot(p[0] - a[0], p[1] - a[1]), proj: a, t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  const proj: Pt2 = [a[0] + dx * t, a[1] + dy * t];
  return { dist: Math.hypot(p[0] - proj[0], p[1] - proj[1]), proj, t };
}

function isAngleOblique(a: Pt2, b: Pt2): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.09) return false;
  // Angle in degrees from nearest horizontal or vertical axis (0..45)
  const rawDeg = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
  const fromAxis = Math.min(rawDeg, 90 - rawDeg);
  return fromAxis >= 10 && fromAxis <= 45;
}

function splitPolygonAlongEdges(
  poly: ReadonlyArray<Pt2>,
  e1: number,
  p1: Pt2,
  e2: number,
  p2: Pt2,
  knees: ReadonlyArray<Pt2>
): [Pt2[], Pt2[]] {
  const n = poly.length;
  const iA = Math.min(e1, e2);
  const iB = Math.max(e1, e2);
  const ptA = e1 < e2 ? p1 : p2;
  const ptB = e1 < e2 ? p2 : p1;
  const orderedKnees = e1 < e2 ? knees : [...knees].reverse();

  // Child 1: ptA -> poly[iA+1..iB] -> ptB -> reversed knees -> ptA
  const c1: Pt2[] = [ptA];
  for (let i = iA + 1; i <= iB; i++) c1.push(poly[i]);
  c1.push(ptB);
  for (let k = orderedKnees.length - 1; k >= 0; k--) c1.push(orderedKnees[k]);

  // Child 2: ptB -> poly[iB+1..n-1, 0..iA] -> ptA -> knees -> ptB
  const c2: Pt2[] = [ptB];
  for (let i = iB + 1; i < n; i++) c2.push(poly[i]);
  for (let i = 0; i <= iA; i++) c2.push(poly[i]);
  c2.push(ptA);
  for (let k = 0; k < orderedKnees.length; k++) c2.push(orderedKnees[k]);

  return [c1, c2];
}

function buildAngularKnees(a: Pt2, b: Pt2, rand: () => number): Pt2[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.14) return [];
  const nx = -dy / len;
  const ny = dx / len;
  const count = len > 0.34 && rand() > 0.25 ? 2 : 1;
  const knees: Pt2[] = [];
  for (let i = 0; i < count; i++) {
    const tBase = count === 1 ? 0.38 + rand() * 0.24 : i === 0 ? 0.28 + rand() * 0.14 : 0.6 + rand() * 0.14;
    const sign = (i % 2 === 0 ? 1 : -1) * (rand() > 0.4 ? 1 : -1);
    const offset = sign * len * (0.045 + rand() * 0.065);
    knees.push([r3(clamp01(a[0] + dx * tBase + nx * offset)), r3(clamp01(a[1] + dy * tBase + ny * offset))]);
  }
  return knees;
}

const TARGET_CUTS_BY_TIER: Record<AuraTierKey, number> = {
  1: 1,
  2: 3,
  3: 5,
  4: 7,
  5: 10,
};

/**
 * Generates a fresh connected planar porcelain fracture network by recursively
 * bisecting irregular polygonal fragments with oblique brittle angular cuts.
 * Every cut connects strictly to the card boundary or an existing seam.
 */
export function generatePorcelainFracturePaths(
  tier: AuraTierKey,
  seed = 1001
): KintsugiFracturePath[] {
  const targetCuts = TARGET_CUTS_BY_TIER[tier];
  const rand = mulberry32(seed * 2654435761 + tier * 97);

  let polygons: Pt2[][] = [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ];
  const cuts: KintsugiFracturePath[] = [];

  for (let step = 0; step < targetCuts; step++) {
    // Pick polygon weighted by area^1.35 (biased slightly away from slicing straight over kanji center unless T4/T5)
    const weights = polygons.map((poly) => {
      const a = polygonArea(poly);
      const [cx, cy] = polygonCentroid(poly);
      const inCenter = cx > 0.34 && cx < 0.66 && cy > 0.33 && cy < 0.67;
      const centerPen = inCenter && tier <= 3 && step > 0 ? 0.55 : 1.0;
      return Math.pow(Math.max(0.004, a), 1.35) * centerPen;
    });
    const wSum = weights.reduce((acc, w) => acc + w, 0);
    let pick = rand() * wSum;
    let pIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      pick -= weights[i];
      if (pick <= 0) {
        pIdx = i;
        break;
      }
    }

    const poly = polygons[pIdx];
    const n = poly.length;
    if (n < 3) continue;

    // Collect candidate edge lengths so we choose substantial fragment boundaries
    const edgeLens = poly.map((pt, i) => {
      const next = poly[(i + 1) % n];
      return Math.hypot(next[0] - pt[0], next[1] - pt[1]);
    });

    let foundCut: { e1: number; p1: Pt2; e2: number; p2: Pt2; knees: Pt2[] } | null = null;
    for (let attempt = 0; attempt < 28; attempt++) {
      const e1 = Math.floor(rand() * n);
      const e2 = Math.floor(rand() * n);
      if (e1 === e2) continue;
      if (edgeLens[e1] < 0.1 || edgeLens[e2] < 0.1) continue;

      const t1 = 0.24 + rand() * 0.52;
      const t2 = 0.24 + rand() * 0.52;
      const a1 = poly[e1];
      const b1 = poly[(e1 + 1) % n];
      const a2 = poly[e2];
      const b2 = poly[(e2 + 1) % n];
      const p1: Pt2 = [r3(a1[0] + (b1[0] - a1[0]) * t1), r3(a1[1] + (b1[1] - a1[1]) * t1)];
      const p2: Pt2 = [r3(a2[0] + (b2[0] - a2[0]) * t2), r3(a2[1] + (b2[1] - a2[1]) * t2)];

      const cutLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      if (cutLen < 0.16) continue;
      if (attempt < 18 && !isAngleOblique(p1, p2)) continue;

      // Avoid bisecting right through the kanji center on T1-T3
      const midDist = distToSegment([0.5, 0.5], p1, p2).dist;
      if (tier <= 3 && midDist < 0.16 && attempt < 20) continue;

      const knees = buildAngularKnees(p1, p2, rand);
      const [c1, c2] = splitPolygonAlongEdges(poly, e1, p1, e2, p2, knees);
      if (polygonArea(c1) < 0.025 || polygonArea(c2) < 0.025) continue;

      foundCut = { e1, p1, e2, p2, knees };
      break;
    }

    if (!foundCut) continue;
    const [c1, c2] = splitPolygonAlongEdges(
      poly,
      foundCut.e1,
      foundCut.p1,
      foundCut.e2,
      foundCut.p2,
      foundCut.knees
    );
    polygons.splice(pIdx, 1, c1, c2);

    const wScale = step < 2 ? 1.12 - step * 0.06 : 0.86 + rand() * 0.24;
    cuts.push(
      mkPath(
        [foundCut.p1, ...foundCut.knees, foundCut.p2],
        Math.round(101 + seed * 17 + step * 31),
        Number(wScale.toFixed(2)),
        Number((0.8 + rand() * 0.35).toFixed(2))
      )
    );
  }

  return cuts;
}

/**
 * Adds a single connected boundary/seam-to-boundary/seam cut across the largest
 * open region of the existing fracture set so `+ Split Piece` always produces a
 * real closed ceramic fragment boundary.
 */
export function splitLargestPorcelainFragment(
  existingPaths: ReadonlyArray<KintsugiFracturePath>,
  seed = 701
): KintsugiFracturePath {
  const rand = mulberry32(seed * 7919 + existingPaths.length * 43);

  // Sample candidate points on card interior to find the point furthest from existing seams
  let bestCx = 0.5;
  let bestCy = 0.5;
  let bestScore = -1;

  for (let gx = 0; gx < 9; gx++) {
    for (let gy = 0; gy < 11; gy++) {
      const px = 0.1 + (gx / 8) * 0.8;
      const py = 0.08 + (gy / 10) * 0.84;
      let minD = Math.min(px, 1 - px, py, 1 - py);
      for (const path of existingPaths) {
        for (let i = 0; i < path.points.length - 1; i++) {
          const d = distToSegment([px, py], path.points[i], path.points[i + 1]).dist;
          if (d < minD) minD = d;
        }
      }
      // Subtle preference away from exact dead-center of kanji unless everywhere else is crowded
      const centerDist = Math.hypot(px - 0.5, py - 0.5);
      const score = minD * (centerDist < 0.14 ? 0.72 : 1.0) + rand() * 0.025;
      if (score > bestScore) {
        bestScore = score;
        bestCx = px;
        bestCy = py;
      }
    }
  }

  // Shoot two opposite oblique rays from (bestCx, bestCy) and hit the nearest card edge or existing seam!
  const baseAng = (rand() * 0.65 + 0.18) * Math.PI * (rand() > 0.5 ? 1 : -1);
  const shootRay = (ang: number): Pt2 => {
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let bestT = Infinity;
    let hitPt: Pt2 = [bestCx + dx * 0.5, bestCy + dy * 0.5];

    // Check card boundary intersections
    if (Math.abs(dx) > 1e-6) {
      for (const bx of [0, 1]) {
        const t = (bx - bestCx) / dx;
        const y = bestCy + dy * t;
        if (t > 0.02 && y >= -0.001 && y <= 1.001 && t < bestT) {
          bestT = t;
          hitPt = [bx, clamp01(y)];
        }
      }
    }
    if (Math.abs(dy) > 1e-6) {
      for (const by of [0, 1]) {
        const t = (by - bestCy) / dy;
        const x = bestCx + dx * t;
        if (t > 0.02 && x >= -0.001 && x <= 1.001 && t < bestT) {
          bestT = t;
          hitPt = [clamp01(x), by];
        }
      }
    }

    // Check intersections with existing fracture segments
    for (const path of existingPaths) {
      for (let i = 0; i < path.points.length - 1; i++) {
        const a = path.points[i];
        const b = path.points[i + 1];
        const sx = b[0] - a[0];
        const sy = b[1] - a[1];
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-6) continue;
        const qx = a[0] - bestCx;
        const qy = a[1] - bestCy;
        const t = (qx * sy - qy * sx) / denom;
        const u = (qx * dy - qy * dx) / denom;
        if (t > 0.03 && u >= 0 && u <= 1 && t < bestT) {
          bestT = t;
          hitPt = [a[0] + sx * u, a[1] + sy * u];
        }
      }
    }
    return [r3(clamp01(hitPt[0])), r3(clamp01(hitPt[1]))];
  };

  const p1 = shootRay(baseAng);
  const p2 = shootRay(baseAng + Math.PI);
  const knees = buildAngularKnees(p1, p2, rand);
  return mkPath(
    [p1, ...knees, p2],
    Math.round(701 + existingPaths.length * 41 + Math.floor(rand() * 200)),
    Number((0.92 + rand() * 0.18).toFixed(2)),
    Number((0.88 + rand() * 0.25).toFixed(2))
  );
}

/**
 * Magnetically snaps an endpoint onto the card boundary or onto the nearest
 * vertex/segment of another fracture path so porcelain pieces stay watertight.
 */
export function snapPointToBoundaryOrSeam(
  pt: Pt2,
  paths: ReadonlyArray<KintsugiFracturePath>,
  excludePathIdx: number,
  boundaryTol = 0.045,
  seamTol = 0.055
): { pt: Pt2; snapped: 'junction' | 'boundary' | 'none' } {
  // Priority 1: Snap to an existing vertex on another path (creates clean T/Y junction)
  let bestVert: Pt2 | null = null;
  let bestVertDist = seamTol;
  for (let pi = 0; pi < paths.length; pi++) {
    if (pi === excludePathIdx) continue;
    for (const v of paths[pi].points) {
      const d = Math.hypot(pt[0] - v[0], pt[1] - v[1]);
      if (d < bestVertDist) {
        bestVertDist = d;
        bestVert = v;
      }
    }
  }
  if (bestVert) {
    return { pt: [r3(bestVert[0]), r3(bestVert[1])], snapped: 'junction' };
  }

  // Priority 2: Snap to card boundary edge
  let bx = pt[0];
  let by = pt[1];
  let onB = false;
  if (Math.abs(pt[0] - 0) <= boundaryTol) {
    bx = 0;
    onB = true;
  } else if (Math.abs(pt[0] - 1) <= boundaryTol) {
    bx = 1;
    onB = true;
  }
  if (Math.abs(pt[1] - 0) <= boundaryTol) {
    by = 0;
    onB = true;
  } else if (Math.abs(pt[1] - 1) <= boundaryTol) {
    by = 1;
    onB = true;
  }
  if (onB) {
    return { pt: [r3(bx), r3(by)], snapped: 'boundary' };
  }

  // Priority 3: Snap to nearest point on another path's interior segment
  let bestSegPt: Pt2 | null = null;
  let bestSegDist = seamTol;
  for (let pi = 0; pi < paths.length; pi++) {
    if (pi === excludePathIdx) continue;
    const pts = paths[pi].points;
    for (let i = 0; i < pts.length - 1; i++) {
      const res = distToSegment(pt, pts[i], pts[i + 1]);
      if (res.dist < bestSegDist) {
        bestSegDist = res.dist;
        bestSegPt = res.proj;
      }
    }
  }
  if (bestSegPt) {
    return { pt: [r3(bestSegPt[0]), r3(bestSegPt[1])], snapped: 'junction' };
  }

  return { pt: [r3(pt[0]), r3(pt[1])], snapped: 'none' };
}

/**
 * Estimates the number of distinct reassembled porcelain pieces (`1 + connectedCuts`),
 * counting cuts whose both endpoints anchor on the card boundary or another seam.
 */
export function estimatePorcelainPieceCount(
  paths: ReadonlyArray<KintsugiFracturePath>,
  tol = 0.035
): number {
  const isAnchored = (pt: Pt2, selfIdx: number): boolean => {
    if (isOnCardBoundary(pt, tol)) return true;
    for (let pi = 0; pi < paths.length; pi++) {
      if (pi === selfIdx) continue;
      const pts = paths[pi].points;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(pt, pts[i], pts[i + 1]).dist <= tol) return true;
      }
    }
    return false;
  };

  let connectedCuts = 0;
  for (let i = 0; i < paths.length; i++) {
    const pts = paths[i].points;
    if (pts.length < 2) continue;
    if (isAnchored(pts[0], i) && isAnchored(pts[pts.length - 1], i)) {
      connectedCuts++;
    }
  }
  return 1 + connectedCuts;
}

/** Returns true if a path endpoint lies on the card boundary or on another seam (for diamond handles). */
export function isEndpointConnected(
  pt: Pt2,
  paths: ReadonlyArray<KintsugiFracturePath>,
  selfIdx: number,
  tol = 0.035
): boolean {
  if (isOnCardBoundary(pt, tol)) return true;
  for (let pi = 0; pi < paths.length; pi++) {
    if (pi === selfIdx) continue;
    const pts = paths[pi].points;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(pt, pts[i], pts[i + 1]).dist <= tol) return true;
    }
  }
  return false;
}

/**
 * Style-aware procedural Kintsugi fracture generator for `Re-Shatter`.
 * - `'porcelain_shards'`: exact existing recursive polygonal shard splitter.
 * - `'obsidian_rivers'`: organic sweeping fault rivers + razor hairline crazes.
 * - `'impact_nexus'`: twin randomized shock hubs with radial faults & braided bridge.
 * - `'tectonic_rift'`: randomized diagonal braided canyon + cross-fault hairlines.
 * - `'shattered_lacquer'`: randomized sweeping curved vessel arches + crazes.
 */
export function generateKintsugiPatternPaths(
  style: KintsugiPatternStyle,
  tier: AuraTierKey,
  seed = 1001
): KintsugiFracturePath[] {
  if (style === 'porcelain_shards') {
    return generatePorcelainFracturePaths(tier, seed);
  }

  const rand = mulberry32(seed * 2654435761 + tier * 173 + style.length * 41);
  const jitter = (amp: number) => (rand() * 2 - 1) * amp;

  if (style === 'obsidian_rivers') {
    // Start from the curated tier skeleton, organically warp interior junctions,
    // vary thick-river vs hairline widths, and occasionally spawn extra crazes.
    const base = OBSIDIAN_RIVERS_PATTERNS[tier].map((p) => ({
      ...p,
      points: p.points.map(([x, y]) => [x, y] as Pt2),
    }));
    // Perturb shared vertices consistently so welded junctions stay locked together
    const vertShift = new Map<string, [number, number]>();
    const mapPt = (pt: Pt2): Pt2 => {
      const k = `${Math.round(pt[0] * 100)}_${Math.round(pt[1] * 100)}`;
      let off = vertShift.get(k);
      if (!off) {
        const onX = pt[0] <= 0.001 || pt[0] >= 0.999;
        const onY = pt[1] <= 0.001 || pt[1] >= 0.999;
        off = [onX ? 0 : jitter(0.065), onY ? 0 : jitter(0.065)];
        vertShift.set(k, off);
      }
      return [r3(clamp01(pt[0] + off[0])), r3(clamp01(pt[1] + off[1]))];
    };
    const out = base.map((p, i) =>
      mkPath(
        p.points.map(mapPt),
        Math.round(101 + seed * 19 + i * 37),
        Number(
          (p.widthScale >= 0.9
            ? p.widthScale * (0.9 + rand() * 0.24)
            : p.widthScale * (0.85 + rand() * 0.28)
          ).toFixed(2)
        ),
        Number((p.branchScale * (0.85 + rand() * 0.35)).toFixed(2)),
        p.taper
      )
    );
    return out;
  }

  if (style === 'impact_nexus') {
    const mirrorX = rand() > 0.5;
    const tx = (x: number) => (mirrorX ? 1 - x : x);
    const hub1: Pt2 = [r3(tx(0.72 + jitter(0.08))), r3(0.2 + jitter(0.07))];
    const hub2: Pt2 = [r3(tx(0.24 + jitter(0.08))), r3(0.72 + jitter(0.07))];
    const rayCount1 = tier <= 1 ? 4 : tier === 2 ? 4 : 5;
    const out: KintsugiFracturePath[] = [];

    const addRadialRay = (origin: Pt2, angDeg: number, w: number, b: number, taper: KintsugiTaperMode, idx: number) => {
      const ang = (angDeg * Math.PI) / 180;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      if (taper === 'end') {
        const dist = 0.16 + rand() * 0.12;
        const mid: Pt2 = [
          r3(clamp01(origin[0] + dx * dist * 0.52 + jitter(0.03))),
          r3(clamp01(origin[1] + dy * dist * 0.52 + jitter(0.03))),
        ];
        const end: Pt2 = [r3(clamp01(origin[0] + dx * dist)), r3(clamp01(origin[1] + dy * dist))];
        out.push(mkPath([origin, mid, end], Math.round(2001 + seed * 17 + idx * 29), w, b, 'end'));
        return;
      }
      // Shoot to card boundary
      let bestT = 2.0;
      if (Math.abs(dx) > 1e-4) {
        const t = (dx > 0 ? 1 - origin[0] : -origin[0]) / dx;
        if (t > 0.05 && t < bestT) bestT = t;
      }
      if (Math.abs(dy) > 1e-4) {
        const t = (dy > 0 ? 1 - origin[1] : -origin[1]) / dy;
        if (t > 0.05 && t < bestT) bestT = t;
      }
      const end: Pt2 = [r3(clamp01(origin[0] + dx * bestT)), r3(clamp01(origin[1] + dy * bestT))];
      const mid: Pt2 = [
        r3(clamp01(origin[0] + dx * bestT * 0.48 - dy * jitter(0.06))),
        r3(clamp01(origin[1] + dy * bestT * 0.48 + dx * jitter(0.06))),
      ];
      out.push(mkPath([origin, mid, end], Math.round(2001 + seed * 17 + idx * 29), w, b, 'none'));
    };

    const baseAngles1 = [-32, -138, 22, -78, 152];
    for (let i = 0; i < rayCount1; i++) {
      const ang = (mirrorX ? 180 - baseAngles1[i] : baseAngles1[i]) + jitter(14);
      const isFine = i === 3 || i === 4;
      addRadialRay(
        hub1,
        ang,
        isFine ? Number((0.45 + rand() * 0.35).toFixed(2)) : Number((1.22 + rand() * 0.48).toFixed(2)),
        isFine ? 0.45 : 1.05,
        i === 4 ? 'end' : 'none',
        i
      );
    }
    if (tier >= 2) {
      const baseAngles2 = [192, 114, 156, -108, 36];
      const rayCount2 = tier === 2 ? 3 : tier === 3 ? 4 : 5;
      for (let i = 0; i < rayCount2; i++) {
        const ang = (mirrorX ? 180 - baseAngles2[i] : baseAngles2[i]) + jitter(14);
        const isFine = i === 2 || i === 4;
        addRadialRay(
          hub2,
          ang,
          isFine ? Number((0.48 + rand() * 0.36).toFixed(2)) : Number((1.18 + rand() * 0.44).toFixed(2)),
          isFine ? 0.5 : 1.0,
          i === 4 ? 'end' : 'none',
          20 + i
        );
      }
    }
    if (tier >= 3) {
      // Braided shock bridge curving around the lower-right side between hubs
      const b1: Pt2 = [r3(tx(0.81 + jitter(0.05))), r3(0.47 + jitter(0.06))];
      const b2: Pt2 = [r3(tx(0.67 + jitter(0.05))), r3(0.69 + jitter(0.05))];
      const b3: Pt2 = [r3(tx(0.46 + jitter(0.05))), r3(0.76 + jitter(0.05))];
      out.push(mkPath([hub1, b1, b2, b3, hub2], Math.round(2500 + seed * 13), 1.32, 0.95));
      if (tier >= 4) {
        // Trapped island loop around hub1
        const l1: Pt2 = [r3(hub1[0] - 0.08), r3(hub1[1] + 0.06)];
        const l2: Pt2 = [r3(hub1[0] - 0.14), r3(hub1[1] - 0.01)];
        out.push(mkPath([hub1, l1, l2, hub1], Math.round(2600 + seed * 23), 0.94, 0.72));
        // Secondary rim strike from bridge
        out.push(
          mkPath(
            [b2, [r3(tx(0.84 + jitter(0.04))), r3(0.84 + jitter(0.04))], [r3(tx(0.95)), 1.0]],
            Math.round(2700 + seed * 19),
            1.12,
            0.8
          )
        );
      }
      if (tier >= 5) {
        // Trapped island loop around hub2
        const m1: Pt2 = [r3(hub2[0] + 0.09), r3(hub2[1] - 0.06)];
        const m2: Pt2 = [r3(hub2[0] + 0.12), r3(hub2[1] + 0.05)];
        out.push(mkPath([hub2, m1, m2, hub2], Math.round(2800 + seed * 31), 0.92, 0.7));
        out.push(
          mkPath(
            [b3, [r3(tx(0.48 + jitter(0.04))), 0.9], [r3(tx(0.52 + jitter(0.04))), 1.0]],
            Math.round(2850 + seed * 29),
            0.4,
            0.35
          )
        );
      }
    }
    return out;
  }

  // tectonic_rift & shattered_lacquer: perturb curated skeleton with consistent junction lock + optional flip
  const srcTable =
    style === 'tectonic_rift' ? TECTONIC_RIFT_PATTERNS : SHATTERED_LACQUER_PATTERNS;
  const flipX = rand() > 0.5;
  const flipY = style === 'tectonic_rift' && rand() > 0.65;
  const vertShift = new Map<string, [number, number]>();
  const mapPt = (pt: Pt2): Pt2 => {
    const k = `${Math.round(pt[0] * 100)}_${Math.round(pt[1] * 100)}`;
    let off = vertShift.get(k);
    if (!off) {
      const onX = pt[0] <= 0.001 || pt[0] >= 0.999;
      const onY = pt[1] <= 0.001 || pt[1] >= 0.999;
      off = [onX ? 0 : jitter(0.055), onY ? 0 : jitter(0.055)];
      vertShift.set(k, off);
    }
    const nx = clamp01(pt[0] + off[0]);
    const ny = clamp01(pt[1] + off[1]);
    return [r3(flipX ? 1 - nx : nx), r3(flipY ? 1 - ny : ny)];
  };
  return srcTable[tier].map((p, i) =>
    mkPath(
      p.points.map(mapPt),
      Math.round(3001 + seed * 23 + i * 41),
      Number((p.widthScale * (0.9 + rand() * 0.22)).toFixed(2)),
      Number((p.branchScale * (0.85 + rand() * 0.3)).toFixed(2)),
      p.taper
    )
  );
}
