import {
  buildKurohaExpansionBundle,
  type KurohaExpansionSceneKey,
  type KurohaSceneDef,
} from './kurohaExpansionBuilder';
import { KUROHA_EXPANSION_PART1 } from './kurohaExpansionPart1';
import { KUROHA_EXPANSION_PART2 } from './kurohaExpansionPart2';
import { KUROHA_EXPANSION_PART3 } from './kurohaExpansionPart3';

export type { KurohaExpansionSceneKey, KurohaSceneDef };

export const KUROHA_EXPANSION_DEFS: KurohaSceneDef[] = [
  ...KUROHA_EXPANSION_PART1,
  ...KUROHA_EXPANSION_PART2,
  ...KUROHA_EXPANSION_PART3,
];

// Existing base counts before Kuroha R2 58-scene wave:
// - 94 curated BETA_MODE2_CARDS -> new cards start at beta-95 (sandboxIndex 94+)
// - 101 BETA_STYLE_REVIEW_ITEMS -> new review items start at number 102
const BUNDLE = buildKurohaExpansionBundle(KUROHA_EXPANSION_DEFS, 95, 102, 94);

export const KUROHA_EXPANSION_ASSETS = BUNDLE.assets;
export const KUROHA_EXPANSION_VISUAL_AUDITS = BUNDLE.audits;
export const KUROHA_EXPANSION_BLUEPRINTS = BUNDLE.blueprints;
export const KUROHA_EXPANSION_CARDS = BUNDLE.cards;
export const KUROHA_EXPANSION_STYLE_REVIEW_ITEMS = BUNDLE.reviewItems;
