/**
 * =============================================================================
 * PLUG-AND-PLAY MODE 2 SCENE ASSET REGISTRY (CLOUDFLARE R2 CDN)
 * =============================================================================
 *
 * Centralizes every scene artwork URL (served directly from Cloudflare R2 CDN
 * via canonical `scenes/<character>/<character>_XX_<slug>.webp` keys) and its
 * fallback ambient gradient outside of UI components. Supports optional /
 * pictureless cards cleanly (`sceneKey: null` -> `getSceneAsset(null)` returns
 * `null`).
 */

import { BetaSceneKey } from '../betaMode2Mock';
import { ALL_STARTER_SCENES, R2_CDN_BASE_URL } from './sceneManifest';
import { KUROHA_EXPANSION_ASSETS } from './kurohaExpansionScenes';

export interface SceneAssetRecord {
  image: string;
  fallbackGradient: string;
}

export const DEFAULT_SCENE_FALLBACK_GRADIENT =
  'linear-gradient(135deg, #121725 0%, #0d1018 100%)';

const R2_KEY_BY_SCENE_KEY = new Map<BetaSceneKey, string>(
  [
    ...ALL_STARTER_SCENES.shiori,
    ...ALL_STARTER_SCENES.kuroha,
    ...ALL_STARTER_SCENES.hina,
  ]
    .filter((s): s is typeof s & { localSceneKey: BetaSceneKey } => Boolean(s.localSceneKey))
    .map((s) => [s.localSceneKey, s.r2ObjectKey])
);

function r2SceneImage(sceneKey: BetaSceneKey): string {
  const objectKey = R2_KEY_BY_SCENE_KEY.get(sceneKey);
  if (!objectKey) {
    throw new Error(`Missing canonical R2 object key in sceneManifest for sceneKey "${sceneKey}"`);
  }
  return `${R2_CDN_BASE_URL}/${objectKey}`;
}

const CORE_SCENE_GRADIENTS: Record<
  Exclude<BetaSceneKey, keyof typeof KUROHA_EXPANSION_ASSETS>,
  string
> = {
  shrine: 'linear-gradient(135deg, #131c33 0%, #24192a 55%, #3a2318 100%)',
  festival: 'linear-gradient(135deg, #0d1630 0%, #1d2242 55%, #3d2424 100%)',
  ramen: 'linear-gradient(135deg, #1d1510 0%, #2e2017 55%, #161d2b 100%)',
  konbini: 'linear-gradient(135deg, #161c2a 0%, #2b211b 55%, #131926 100%)',
  classroom: 'linear-gradient(135deg, #2b1a2e 0%, #522a2a 55%, #7a4526 100%)',
  snow: 'linear-gradient(135deg, #162038 0%, #263452 55%, #2f2524 100%)',
  hina_cafe: 'linear-gradient(135deg, #3b281c 0%, #5c3a24 55%, #2a211b 100%)',
  hina_battery: 'linear-gradient(135deg, #1d2233 0%, #362824 55%, #1a1e2a 100%)',
  hina_karaoke: 'linear-gradient(135deg, #241738 0%, #3b1e4a 55%, #1b2840 100%)',
  hina_gate: 'linear-gradient(135deg, #33221a 0%, #543322 55%, #1e2436 100%)',
  hina_cheers_drinks: 'linear-gradient(135deg, #382819 0%, #5e3f22 55%, #1d3629 100%)',
  hina_crepe_walk: 'linear-gradient(135deg, #42262b 0%, #5e3d2b 55%, #243542 100%)',
  hina_ferris_sunset: 'linear-gradient(135deg, #3d1d29 0%, #6e3526 55%, #242138 100%)',
  hina_aquarium_blue: 'linear-gradient(135deg, #091a38 0%, #103b66 55%, #071329 100%)',
  hina_winter_lights: 'linear-gradient(135deg, #131930 0%, #3b2a1c 55%, #121526 100%)',
  hina_harajuku_selfie: 'linear-gradient(135deg, #3f2630 0%, #5e3c2f 55%, #23384a 100%)',
  hina_mall_bags: 'linear-gradient(135deg, #3d2022 0%, #6e3a24 55%, #262138 100%)',
  hina_movie_lobby: 'linear-gradient(135deg, #131b36 0%, #2b2245 55%, #3b261d 100%)',
  hina_bday_cake: 'linear-gradient(135deg, #2e1d18 0%, #4d2d1e 55%, #1e1624 100%)',
  hina_folding_umbrella: 'linear-gradient(135deg, #122638 0%, #243b4f 55%, #3b2a29 100%)',
  hina_sakura_stroll: 'linear-gradient(135deg, #233d5c 0%, #52364c 55%, #2b4452 100%)',
  hina_qr_exchange: 'linear-gradient(135deg, #2e3e52 0%, #5c3f3d 55%, #2c4338 100%)',
  hina_seat_shuffle: 'linear-gradient(135deg, #263d33 0%, #4d452e 55%, #24384a 100%)',
  hina_powerbank_share: 'linear-gradient(135deg, #3c3224 0%, #5c4630 55%, #283645 100%)',
  hina_study_cafe: 'linear-gradient(135deg, #3b291d 0%, #5e4029 55%, #29221d 100%)',
  hina_train_sunset: 'linear-gradient(135deg, #3d2119 0%, #733e22 55%, #222638 100%)',
  hina_line_sticker: 'linear-gradient(135deg, #3d261c 0%, #5e3d28 55%, #1d3b32 100%)',
  hina_stories_bench: 'linear-gradient(135deg, #3f2222 0%, #6b3d28 55%, #24263b 100%)',
  hina_filter_check: 'linear-gradient(135deg, #422b1e 0%, #6b472b 55%, #2b323b 100%)',
  hina_line_walk: 'linear-gradient(135deg, #253d54 0%, #4d4534 55%, #273b33 100%)',
  hina_lunch_laugh: 'linear-gradient(135deg, #1d3e5e 0%, #48544c 55%, #3d3326 100%)',
  hina_bench_video: 'linear-gradient(135deg, #3d2424 0%, #6b3f2b 55%, #23273d 100%)',
  hina_desk_circle: 'linear-gradient(135deg, #3d241b 0%, #6e4124 55%, #2a2420 100%)',
  hina_culture_fest: 'linear-gradient(135deg, #213e5c 0%, #5c372d 55%, #3d4026 100%)',
  hina_walk_home: 'linear-gradient(135deg, #42241c 0%, #754424 55%, #2a333d 100%)',
  hina_summer_pool: 'linear-gradient(135deg, #0d4a6e 0%, #1c6b8c 55%, #5c2a42 100%)',
  hina_latte_reel: 'linear-gradient(135deg, #2b4735 0%, #5c4b34 55%, #2a3c4a 100%)',
  hina_viral_react: 'linear-gradient(135deg, #273e52 0%, #4d4537 55%, #2a3642 100%)',
  hina_morning_mirror: 'linear-gradient(135deg, #42352c 0%, #5e4b3c 55%, #2e3842 100%)',
  hina_shibuya_meetup: 'linear-gradient(135deg, #243e59 0%, #5e3845 55%, #2b3a47 100%)',
  hina_catch_express: 'linear-gradient(135deg, #4a281d 0%, #7a4526 55%, #272b3d 100%)',
  hina_map_point: 'linear-gradient(135deg, #263d57 0%, #633c4b 55%, #3d3328 100%)',
  hina_hallway_charger: 'linear-gradient(135deg, #3b3326 0%, #594a36 55%, #263945 100%)',
  hina_bowling_strike: 'linear-gradient(135deg, #2d1b47 0%, #5c2754 55%, #3d3420 100%)',
  hina_seaside_train: 'linear-gradient(135deg, #164b69 0%, #245c4f 55%, #5c3a2d 100%)',
  hina_beach_watermelon: 'linear-gradient(135deg, #125275 0%, #2a6e6b 55%, #6e3333 100%)',
  hina_purikura_booth: 'linear-gradient(135deg, #3c214f 0%, #6b2e52 55%, #244559 100%)',
  hina_matsuri_fireworks: 'linear-gradient(135deg, #121836 0%, #3d2140 55%, #5e2c22 100%)',
  hina_konbini_icecream: 'linear-gradient(135deg, #1b4466 0%, #4d4536 55%, #2b4738 100%)',
  hina_aquarium_jellyfish: 'linear-gradient(135deg, #0b1b3d 0%, #193b6b 55%, #2b234d 100%)',
  hina_rooftop_fan: 'linear-gradient(135deg, #4a261b 0%, #7d4524 55%, #2c2d3d 100%)',
  hina_batting_cage: 'linear-gradient(135deg, #3d291b 0%, #6e4526 55%, #1d3b32 100%)',
  shiori_pc: 'linear-gradient(135deg, #0d1322 0%, #172038 55%, #0b0f1a 100%)',
  shiori_bookoff: 'linear-gradient(135deg, #261f18 0%, #3d3124 55%, #1c1c24 100%)',
  shiori_girly: 'linear-gradient(135deg, #2c2824 0%, #443b30 55%, #232d38 100%)',
  shiori_konbini: 'linear-gradient(135deg, #141926 0%, #242b38 55%, #11151f 100%)',
  shiori_snes_boss: 'linear-gradient(135deg, #0c1220 0%, #162238 55%, #0b0f19 100%)',
  shiori_akiba_case: 'linear-gradient(135deg, #201a16 0%, #38281c 55%, #152236 100%)',
  shiori_tensai_notes: 'linear-gradient(135deg, #141624 0%, #2a2118 55%, #0c101c 100%)',
  shiori_chalkboard: 'linear-gradient(135deg, #281b18 0%, #54301f 55%, #1d2b24 100%)',
  shiori_kettle_cup: 'linear-gradient(135deg, #0f1522 0%, #1f2332 55%, #141720 100%)',
  shiori_style2_mirror: 'linear-gradient(135deg, #352b22 0%, #4f4030 55%, #2a241e 100%)',
  shiori_dual_proofs: 'linear-gradient(135deg, #0b1120 0%, #162238 55%, #0c101a 100%)',
  shiori_bargain_bin: 'linear-gradient(135deg, #2d2116 0%, #4a3520 55%, #221c18 100%)',
  shiori_library_stack: 'linear-gradient(135deg, #2b2218 0%, #443524 55%, #1e1c1a 100%)',
  shiori_self_checkout: 'linear-gradient(135deg, #121a28 0%, #233042 55%, #111824 100%)',
  shiori_vending_glow: 'linear-gradient(135deg, #0d1324 0%, #1f263c 55%, #2e2418 100%)',
  shiori_park_bench: 'linear-gradient(135deg, #3b2018 0%, #663622 55%, #27221d 100%)',
  shiori_cables: 'linear-gradient(135deg, #0c1220 0%, #1b2236 55%, #16141f 100%)',
  shiori_boxset: 'linear-gradient(135deg, #2d251b 0%, #4e3f2d 55%, #252c36 100%)',
  shiori_stargaze: 'linear-gradient(135deg, #0b1124 0%, #172342 55%, #1a1932 100%)',
  shiori_3min_wait: 'linear-gradient(135deg, #101522 0%, #23202e 55%, #141822 100%)',
  shiori_compliment_blush: 'linear-gradient(135deg, #422118 0%, #733a22 55%, #2b2024 100%)',
  shiori_rain_blinds: 'linear-gradient(135deg, #0b1222 0%, #17253d 55%, #29231a 100%)',
  shiori_guidebook: 'linear-gradient(135deg, #121526 0%, #2f2318 55%, #0e1220 100%)',
  shiori_glasses_push: 'linear-gradient(135deg, #332218 0%, #5c3c22 55%, #211d24 100%)',
  shiori_window_air: 'linear-gradient(135deg, #0b1024 0%, #17223d 55%, #241f1c 100%)',
  shiori_pc_tower: 'linear-gradient(135deg, #0c1324 0%, #1a243b 55%, #221d1a 100%)',
  shiori_bottom_shelf: 'linear-gradient(135deg, #271e16 0%, #3d2e20 55%, #1c2430 100%)',
  shiori_laundromat: 'linear-gradient(135deg, #131c2c 0%, #243242 55%, #151c24 100%)',
  shiori_backstreet: 'linear-gradient(135deg, #171d33 0%, #36282a 55%, #241e2e 100%)',
  shiori_stationery: 'linear-gradient(135deg, #35281f 0%, #543e2d 55%, #2c2420 100%)',
  shiori_server_crt: 'linear-gradient(135deg, #0c1222 0%, #192238 55%, #211d1c 100%)',
  shiori_flea_market: 'linear-gradient(135deg, #22303c 0%, #4d3b2b 55%, #2a3328 100%)',
  shiori_comp_lab: 'linear-gradient(135deg, #2d1e1b 0%, #5c3724 55%, #1f2230 100%)',
  shiori_sakura_station: 'linear-gradient(135deg, #263b52 0%, #543b49 55%, #2c3540 100%)',
  shiori_cake_cafe: 'linear-gradient(135deg, #3b2b20 0%, #5e4430 55%, #2d2621 100%)',
  shiori_riverside_dusk: 'linear-gradient(135deg, #3c2620 0%, #6b432b 55%, #283029 100%)',
  shiori_sakura_camera: 'linear-gradient(135deg, #273d4a 0%, #4e3b46 55%, #273b2c 100%)',
  shiori_harbor_soda: 'linear-gradient(135deg, #16364d 0%, #2a546b 55%, #2d3840 100%)',
  shiori_shrine_ema: 'linear-gradient(135deg, #233324 0%, #4d3524 55%, #263022 100%)',
  shiori_diner_coding: 'linear-gradient(135deg, #1b1718 0%, #3d281f 55%, #141c2c 100%)',
  shiori_night_train: 'linear-gradient(135deg, #11192b 0%, #222e42 55%, #161a24 100%)',
  shiori_junk_shop: 'linear-gradient(135deg, #2b241c 0%, #4a3a29 55%, #25272b 100%)',
  shiori_game_center: 'linear-gradient(135deg, #16132b 0%, #3b1c3c 55%, #14273d 100%)',
  kuroha_tea_pour: 'linear-gradient(135deg, #332518 0%, #5c3f24 55%, #2a1d19 100%)',
  kuroha_fountain_letter: 'linear-gradient(135deg, #14192b 0%, #2d201c 55%, #1b1724 100%)',
  kuroha_maple_bridge: 'linear-gradient(135deg, #3b1918 0%, #6b2d1c 55%, #24191e 100%)',
  kuroha_parasol_walk: 'linear-gradient(135deg, #2b241d 0%, #4b3d2c 55%, #212c24 100%)',
  kuroha_black_cat: 'linear-gradient(135deg, #352019 0%, #5e3522 55%, #1e1821 100%)',
  kuroha_gate_beep: 'linear-gradient(135deg, #1f1b2e 0%, #4f2a2a 55%, #1c2236 100%)',
};

const CORE_SCENE_ASSETS = Object.fromEntries(
  (Object.entries(CORE_SCENE_GRADIENTS) as Array<[BetaSceneKey, string]>).map(
    ([key, fallbackGradient]) => [
      key,
      {
        image: r2SceneImage(key),
        fallbackGradient,
      },
    ]
  )
) as Record<Exclude<BetaSceneKey, keyof typeof KUROHA_EXPANSION_ASSETS>, SceneAssetRecord>;

export const SCENE_ASSET_REGISTRY: Record<BetaSceneKey, SceneAssetRecord> = {
  ...CORE_SCENE_ASSETS,
  ...KUROHA_EXPANSION_ASSETS,
};

/** Direct key -> image URL lookup derived dynamically from SCENE_ASSET_REGISTRY. */
export const SCENE_IMAGE_MAP: Record<BetaSceneKey, string> = Object.fromEntries(
  Object.entries(SCENE_ASSET_REGISTRY).map(([key, rec]) => [key, rec.image])
) as Record<BetaSceneKey, string>;

/** Returns the scene asset for a given key, or null cleanly for pictureless cards. */
export function getSceneAsset(sceneKey: BetaSceneKey | null | undefined): SceneAssetRecord | null {
  if (!sceneKey) return null;
  return SCENE_ASSET_REGISTRY[sceneKey] ?? null;
}

/** Dynamic total count of registered scene artworks (never hard-code counts in UI). */
export const BUNDLED_SCENE_ASSET_COUNT = Object.keys(SCENE_ASSET_REGISTRY).length;
