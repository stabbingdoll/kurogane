import { HINA_SCENE_HINTS } from './hinaSceneHints';
import { KUROHA_SCENE_HINTS } from './kurohaSceneHints';
import { SHIORI_SCENE_HINTS } from './shioriSceneHints';

export interface BishoujoSceneHint {
  /** Unique Japanese spoken reaction/intro in the girl's personality for THIS scene */
  jpIntro: string;
  /** Tailored Mode 2 & Mode 2.5 Hint #2 clue describing the scene/object/action in her own style */
  clueEn: string;
  /** Vivid Japanese memory cue for Mode 2.5 Hint #1 (paired with personal telemetry) */
  mode25SceneCueJp: string;
  /** Vivid English memory cue for Mode 2.5 Hint #1 (points to the scene/object without giving away the sentence) */
  mode25SceneCueEn: string;
  /** Scene-specific flavor tag displayed above the hint */
  sceneTag: string;
}

export const MODE2_BISHOUJO_HINTS: Record<string, BishoujoSceneHint> = {
  ...KUROHA_SCENE_HINTS,
  ...HINA_SCENE_HINTS,
  ...SHIORI_SCENE_HINTS,
};

export function getBishoujoSceneHint(cardId: string): BishoujoSceneHint | null {
  return MODE2_BISHOUJO_HINTS[cardId] ?? null;
}
