/**
 * =============================================================================
 * PLUG-AND-PLAY MODE 2 SCENE ASSET REGISTRY
 * =============================================================================
 *
 * Centralizes every bundled scene artwork image and its fallback ambient
 * gradient outside of UI components. Supports optional / pictureless cards
 * cleanly (`sceneKey: null` -> `getSceneAsset(null)` returns `null`).
 *
 * HOW TO ADD A NEW PICTURE CARD / SCENE LATER (3-Step Schema):
 * 1. Drop the 16:9 image into `src/assets/images/` and add its key to
 *    `BetaSceneKey` in `src/data/betaMode2Mock.ts`.
 * 2. Import the image below and add `{ image, fallbackGradient }` to
 *    `SCENE_ASSET_REGISTRY` (plus a visual audit entry in
 *    `src/data/characterWorlds/sceneVisualAudit.ts` so strict visual-sentence
 *    alignment automatically pairs matching words with your new artwork).
 * 3. Optional: add bespoke sentences in `src/data/characterWorlds/baselineSentences.ts`
 *    (Tier 1 entry) or `src/data/characterWorlds/sentenceLibrary.ts` (Tier 2 VN).
 *    No UI component edits are required — all counts & renders update dynamically.
 */

import shrineSceneImg from '../../assets/images/px_shrine_kuroha_1797635718031.jpg';
import festivalSceneImg from '../../assets/images/px_fireworks_kuroha_1797635724505.jpg';
import ramenSceneImg from '../../assets/images/kurogane_cast_ramen_pixel_1797635129894.jpg';
import konbiniSceneImg from '../../assets/images/px_konbini_kuroha_1797635722203.jpg';
import classroomSceneImg from '../../assets/images/px_classroom_sunset_kuroha_1797636140543.jpg';
import snowSceneImg from '../../assets/images/px_snow_street_kuroha_1797636145700.jpg';
import hinaCafeSceneImg from '../../assets/images/px_hina_cafe_photo_1797648663397.jpg';
import hinaBatterySceneImg from '../../assets/images/px_hina_battery_panic_1797648664546.jpg';
import hinaKaraokeSceneImg from '../../assets/images/px_hina_karaoke_pop_1797648665996.jpg';
import hinaGateSceneImg from '../../assets/images/px_hina_station_gate_1797648667728.jpg';
import hinaCheersDrinksSceneImg from '../../assets/images/px_hina_cheers_drinks_1797669871003.jpg';
import hinaCrepeWalkSceneImg from '../../assets/images/px_hina_crepe_walk_1797669872721.jpg';
import hinaFerrisSunsetSceneImg from '../../assets/images/px_hina_ferris_sunset_1797669874260.jpg';
import hinaAquariumBlueSceneImg from '../../assets/images/px_hina_aquarium_blue_1797669875483.jpg';
import hinaWinterLightsSceneImg from '../../assets/images/px_hina_winter_lights_1797669877687.jpg';
import hinaHarajukuSelfieSceneImg from '../../assets/images/px_hina_harajuku_selfie_1797677501036.jpg';
import hinaMallBagsSceneImg from '../../assets/images/px_hina_mall_bags_1797677503413.jpg';
import hinaMovieLobbySceneImg from '../../assets/images/px_hina_movie_lobby_1797677504532.jpg';
import hinaBdayCakeSceneImg from '../../assets/images/px_hina_bday_cake_1797677506324.jpg';
import hinaFoldingUmbrellaSceneImg from '../../assets/images/px_hina_folding_umbrella_1797677508911.jpg';
import hinaSakuraStrollSceneImg from '../../assets/images/px_hina_sakura_stroll_1797677508229.jpg';
import shioriPcSceneImg from '../../assets/images/px_shiori_pc_night_1797653770722.jpg';
import shioriBookoffSceneImg from '../../assets/images/px_shiori_bookoff_cute_1797654512774.jpg';
import shioriGirlySceneImg from '../../assets/images/px_shiori_girly_walk_1797653775554.jpg';
import shioriKonbiniSceneImg from '../../assets/images/px_shiori_konbini_midnight_1797653775338.jpg';
import shioriSnesBossSceneImg from '../../assets/images/px_shiori_snes_boss_1797663380780.jpg';
import shioriAkibaCaseSceneImg from '../../assets/images/px_shiori_akiba_case_1797663380693.jpg';
import shioriTensaiNotesSceneImg from '../../assets/images/px_shiori_tensai_notes_1797663382955.jpg';
import shioriChalkboardSceneImg from '../../assets/images/px_shiori_chalkboard_1797663382972.jpg';
import shioriKettleCupSceneImg from '../../assets/images/px_shiori_kettle_cup_1797663386199.jpg';
import shioriStyle2MirrorSceneImg from '../../assets/images/px_shiori_style2_mirror_1797663387536.jpg';
import shioriDualProofsSceneImg from '../../assets/images/px_shiori_dual_proofs_1797664035811.jpg';
import shioriBargainBinSceneImg from '../../assets/images/px_shiori_bargain_bin_1797664037489.jpg';
import shioriLibraryStackSceneImg from '../../assets/images/px_shiori_library_stack_1797664038013.jpg';
import shioriSelfCheckoutSceneImg from '../../assets/images/px_shiori_self_checkout_1797664042511.jpg';
import shioriVendingGlowSceneImg from '../../assets/images/px_shiori_vending_glow_1797664042091.jpg';
import shioriParkBenchSceneImg from '../../assets/images/px_shiori_park_bench_1797664048333.jpg';
import shioriCablesSceneImg from '../../assets/images/px_shiori_cables_1797667705308.jpg';
import shioriBoxsetSceneImg from '../../assets/images/px_shiori_boxset_1797667703915.jpg';
import shioriStargazeSceneImg from '../../assets/images/px_shiori_stargaze_1797667710315.jpg';
import shiori3MinWaitSceneImg from '../../assets/images/px_shiori_3min_wait_1797667706289.jpg';
import shioriComplimentBlushSceneImg from '../../assets/images/px_shiori_compliment_blush_fixed_1797668858862.jpg';
import shioriRainBlindsSceneImg from '../../assets/images/px_shiori_rain_blinds_new_1797668860929.jpg';
import shioriGuidebookSceneImg from '../../assets/images/px_shiori_guidebook_1797668861723.jpg';
import shioriGlassesPushSceneImg from '../../assets/images/px_shiori_glasses_push_clean_1797668896844.jpg';
import shioriWindowAirSceneImg from '../../assets/images/px_shiori_window_air_1797668863853.jpg';
import kurohaTeaPourSceneImg from '../../assets/images/px_kuroha_tea_pour_1797668288004.jpg';
import kurohaFountainLetterSceneImg from '../../assets/images/px_kuroha_fountain_letter_1797668291426.jpg';
import kurohaMapleBridgeSceneImg from '../../assets/images/px_kuroha_maple_bridge_1797668293128.jpg';
import kurohaParasolWalkSceneImg from '../../assets/images/px_kuroha_parasol_walk_1797668295602.jpg';
import kurohaBlackCatSceneImg from '../../assets/images/px_kuroha_black_cat_1797668296693.jpg';
import kurohaGateBeepSceneImg from '../../assets/images/px_kuroha_gate_beep_1797668298236.jpg';
import { BetaSceneKey } from '../betaMode2Mock';
import { KUROHA_EXPANSION_ASSETS } from './kurohaExpansionScenes';

export interface SceneAssetRecord {
  image: string;
  fallbackGradient: string;
}

export const DEFAULT_SCENE_FALLBACK_GRADIENT =
  'linear-gradient(135deg, #121725 0%, #0d1018 100%)';

export const SCENE_ASSET_REGISTRY: Record<BetaSceneKey, SceneAssetRecord> = {
  shrine: {
    image: shrineSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #131c33 0%, #24192a 55%, #3a2318 100%)',
  },
  festival: {
    image: festivalSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0d1630 0%, #1d2242 55%, #3d2424 100%)',
  },
  ramen: {
    image: ramenSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #1d1510 0%, #2e2017 55%, #161d2b 100%)',
  },
  konbini: {
    image: konbiniSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #161c2a 0%, #2b211b 55%, #131926 100%)',
  },
  classroom: {
    image: classroomSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #2b1a2e 0%, #522a2a 55%, #7a4526 100%)',
  },
  snow: {
    image: snowSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #162038 0%, #263452 55%, #2f2524 100%)',
  },
  hina_cafe: {
    image: hinaCafeSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #3b281c 0%, #5c3a24 55%, #2a211b 100%)',
  },
  hina_battery: {
    image: hinaBatterySceneImg,
    fallbackGradient: 'linear-gradient(135deg, #1d2233 0%, #362824 55%, #1a1e2a 100%)',
  },
  hina_karaoke: {
    image: hinaKaraokeSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #241738 0%, #3b1e4a 55%, #1b2840 100%)',
  },
  hina_gate: {
    image: hinaGateSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #33221a 0%, #543322 55%, #1e2436 100%)',
  },
  hina_cheers_drinks: {
    image: hinaCheersDrinksSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #382819 0%, #5e3f22 55%, #1d3629 100%)',
  },
  hina_crepe_walk: {
    image: hinaCrepeWalkSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #42262b 0%, #5e3d2b 55%, #243542 100%)',
  },
  hina_ferris_sunset: {
    image: hinaFerrisSunsetSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #3d1d29 0%, #6e3526 55%, #242138 100%)',
  },
  hina_aquarium_blue: {
    image: hinaAquariumBlueSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #091a38 0%, #103b66 55%, #071329 100%)',
  },
  hina_winter_lights: {
    image: hinaWinterLightsSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #131930 0%, #3b2a1c 55%, #121526 100%)',
  },
  hina_harajuku_selfie: {
    image: hinaHarajukuSelfieSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #3f2630 0%, #5e3c2f 55%, #23384a 100%)',
  },
  hina_mall_bags: {
    image: hinaMallBagsSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #3d2022 0%, #6e3a24 55%, #262138 100%)',
  },
  hina_movie_lobby: {
    image: hinaMovieLobbySceneImg,
    fallbackGradient: 'linear-gradient(135deg, #131b36 0%, #2b2245 55%, #3b261d 100%)',
  },
  hina_bday_cake: {
    image: hinaBdayCakeSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #2e1d18 0%, #4d2d1e 55%, #1e1624 100%)',
  },
  hina_folding_umbrella: {
    image: hinaFoldingUmbrellaSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #122638 0%, #243b4f 55%, #3b2a29 100%)',
  },
  hina_sakura_stroll: {
    image: hinaSakuraStrollSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #233d5c 0%, #52364c 55%, #2b4452 100%)',
  },
  hina_qr_exchange: {
    image: '/assets/aistudio/Gemini_Generated_Image__43__a509f463.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #2e3e52 0%, #5c3f3d 55%, #2c4338 100%)',
  },
  hina_seat_shuffle: {
    image: '/assets/aistudio/Gemini_Generated_Image__44__6a1180d9.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #263d33 0%, #4d452e 55%, #24384a 100%)',
  },
  hina_powerbank_share: {
    image: '/assets/aistudio/Gemini_Generated_Image__49__ee18214b.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3c3224 0%, #5c4630 55%, #283645 100%)',
  },
  hina_study_cafe: {
    image: '/assets/aistudio/Gemini_Generated_Image__51__77637102.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3b291d 0%, #5e4029 55%, #29221d 100%)',
  },
  hina_train_sunset: {
    image: '/assets/aistudio/Gemini_Generated_Image__38__e6311c3a.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3d2119 0%, #733e22 55%, #222638 100%)',
  },
  hina_line_sticker: {
    image: '/assets/aistudio/Gemini_Generated_Image__40__b1e431ce.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3d261c 0%, #5e3d28 55%, #1d3b32 100%)',
  },
  hina_stories_bench: {
    image: '/assets/aistudio/Gemini_Generated_Image__41__c3b145f7.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3f2222 0%, #6b3d28 55%, #24263b 100%)',
  },
  hina_filter_check: {
    image: '/assets/aistudio/Gemini_Generated_Image__39__46e9f310.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #422b1e 0%, #6b472b 55%, #2b323b 100%)',
  },
  hina_line_walk: {
    image: '/assets/aistudio/Gemini_Generated_Image__42__dfe8a5d6.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #253d54 0%, #4d4534 55%, #273b33 100%)',
  },
  hina_lunch_laugh: {
    image: '/assets/aistudio/Gemini_Generated_Image__45__e005121e.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #1d3e5e 0%, #48544c 55%, #3d3326 100%)',
  },
  hina_bench_video: {
    image: '/assets/aistudio/Gemini_Generated_Image__46__9e6d5f6a.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3d2424 0%, #6b3f2b 55%, #23273d 100%)',
  },
  hina_desk_circle: {
    image: '/assets/aistudio/Gemini_Generated_Image__47__7471a63c.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3d241b 0%, #6e4124 55%, #2a2420 100%)',
  },
  hina_culture_fest: {
    image: '/assets/aistudio/Gemini_Generated_Image__48__00251204.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #213e5c 0%, #5c372d 55%, #3d4026 100%)',
  },
  hina_walk_home: {
    image: '/assets/aistudio/Gemini_Generated_Image__50__89c5d40f.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #42241c 0%, #754424 55%, #2a333d 100%)',
  },
  hina_summer_pool: {
    image: '/assets/aistudio/Gemini_Generated_Image__25__32609118.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #0d4a6e 0%, #1c6b8c 55%, #5c2a42 100%)',
  },
  hina_latte_reel: {
    image: '/assets/aistudio/Gemini_Generated_Image__34__a70c67b1.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #2b4735 0%, #5c4b34 55%, #2a3c4a 100%)',
  },
  hina_viral_react: {
    image: '/assets/aistudio/Gemini_Generated_Image__32__cb06b815.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #273e52 0%, #4d4537 55%, #2a3642 100%)',
  },
  hina_morning_mirror: {
    image: '/assets/aistudio/Gemini_Generated_Image__35__302dafa5.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #42352c 0%, #5e4b3c 55%, #2e3842 100%)',
  },
  hina_shibuya_meetup: {
    image: '/assets/aistudio/Gemini_Generated_Image__31__5b36423a.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #243e59 0%, #5e3845 55%, #2b3a47 100%)',
  },
  hina_catch_express: {
    image: '/assets/aistudio/Gemini_Generated_Image__33__3c3b666d.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #4a281d 0%, #7a4526 55%, #272b3d 100%)',
  },
  hina_map_point: {
    image: '/assets/aistudio/Gemini_Generated_Image__36__23764413.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #263d57 0%, #633c4b 55%, #3d3328 100%)',
  },
  hina_hallway_charger: {
    image: '/assets/aistudio/Gemini_Generated_Image__37__cc5a8df7.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3b3326 0%, #594a36 55%, #263945 100%)',
  },
  hina_bowling_strike: {
    image: '/assets/aistudio/Gemini_Generated_Image__21__0398f2b7.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #2d1b47 0%, #5c2754 55%, #3d3420 100%)',
  },
  hina_seaside_train: {
    image: '/assets/aistudio/Gemini_Generated_Image__22__2d2b5cb5.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #164b69 0%, #245c4f 55%, #5c3a2d 100%)',
  },
  hina_beach_watermelon: {
    image: '/assets/aistudio/Gemini_Generated_Image__23__0f3bb243.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #125275 0%, #2a6e6b 55%, #6e3333 100%)',
  },
  hina_purikura_booth: {
    image: '/assets/aistudio/Gemini_Generated_Image__24__950b04db.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3c214f 0%, #6b2e52 55%, #244559 100%)',
  },
  hina_matsuri_fireworks: {
    image: '/assets/aistudio/Gemini_Generated_Image__26__28ba24fd.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #121836 0%, #3d2140 55%, #5e2c22 100%)',
  },
  hina_konbini_icecream: {
    image: '/assets/aistudio/Gemini_Generated_Image__27__001e9103.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #1b4466 0%, #4d4536 55%, #2b4738 100%)',
  },
  hina_aquarium_jellyfish: {
    image: '/assets/aistudio/Gemini_Generated_Image__29__909b4852.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #0b1b3d 0%, #193b6b 55%, #2b234d 100%)',
  },
  hina_rooftop_fan: {
    image: '/assets/aistudio/Gemini_Generated_Image__30__d487f255.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #4a261b 0%, #7d4524 55%, #2c2d3d 100%)',
  },
  hina_batting_cage: {
    image: '/assets/aistudio/Gemini_Generated_Image__28__421156ba.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3d291b 0%, #6e4526 55%, #1d3b32 100%)',
  },
  shiori_pc: {
    image: shioriPcSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0d1322 0%, #172038 55%, #0b0f1a 100%)',
  },
  shiori_bookoff: {
    image: shioriBookoffSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #261f18 0%, #3d3124 55%, #1c1c24 100%)',
  },
  shiori_girly: {
    image: shioriGirlySceneImg,
    fallbackGradient: 'linear-gradient(135deg, #2c2824 0%, #443b30 55%, #232d38 100%)',
  },
  shiori_konbini: {
    image: shioriKonbiniSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #141926 0%, #242b38 55%, #11151f 100%)',
  },
  shiori_snes_boss: {
    image: shioriSnesBossSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0c1220 0%, #162238 55%, #0b0f19 100%)',
  },
  shiori_akiba_case: {
    image: shioriAkibaCaseSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #201a16 0%, #38281c 55%, #152236 100%)',
  },
  shiori_tensai_notes: {
    image: shioriTensaiNotesSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #141624 0%, #2a2118 55%, #0c101c 100%)',
  },
  shiori_chalkboard: {
    image: shioriChalkboardSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #281b18 0%, #54301f 55%, #1d2b24 100%)',
  },
  shiori_kettle_cup: {
    image: shioriKettleCupSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0f1522 0%, #1f2332 55%, #141720 100%)',
  },
  shiori_style2_mirror: {
    image: shioriStyle2MirrorSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #352b22 0%, #4f4030 55%, #2a241e 100%)',
  },
  shiori_dual_proofs: {
    image: shioriDualProofsSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0b1120 0%, #162238 55%, #0c101a 100%)',
  },
  shiori_bargain_bin: {
    image: shioriBargainBinSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #2d2116 0%, #4a3520 55%, #221c18 100%)',
  },
  shiori_library_stack: {
    image: shioriLibraryStackSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #2b2218 0%, #443524 55%, #1e1c1a 100%)',
  },
  shiori_self_checkout: {
    image: shioriSelfCheckoutSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #121a28 0%, #233042 55%, #111824 100%)',
  },
  shiori_vending_glow: {
    image: shioriVendingGlowSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0d1324 0%, #1f263c 55%, #2e2418 100%)',
  },
  shiori_park_bench: {
    image: shioriParkBenchSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #3b2018 0%, #663622 55%, #27221d 100%)',
  },
  shiori_cables: {
    image: shioriCablesSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0c1220 0%, #1b2236 55%, #16141f 100%)',
  },
  shiori_boxset: {
    image: shioriBoxsetSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #2d251b 0%, #4e3f2d 55%, #252c36 100%)',
  },
  shiori_stargaze: {
    image: shioriStargazeSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0b1124 0%, #172342 55%, #1a1932 100%)',
  },
  shiori_3min_wait: {
    image: shiori3MinWaitSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #101522 0%, #23202e 55%, #141822 100%)',
  },
  shiori_compliment_blush: {
    image: shioriComplimentBlushSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #422118 0%, #733a22 55%, #2b2024 100%)',
  },
  shiori_rain_blinds: {
    image: shioriRainBlindsSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0b1222 0%, #17253d 55%, #29231a 100%)',
  },
  shiori_guidebook: {
    image: shioriGuidebookSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #121526 0%, #2f2318 55%, #0e1220 100%)',
  },
  shiori_glasses_push: {
    image: shioriGlassesPushSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #332218 0%, #5c3c22 55%, #211d24 100%)',
  },
  shiori_window_air: {
    image: shioriWindowAirSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #0b1024 0%, #17223d 55%, #241f1c 100%)',
  },
  shiori_pc_tower: {
    image: '/assets/aistudio/Gemini_Generated_Image__20__f6f40fae.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #0c1324 0%, #1a243b 55%, #221d1a 100%)',
  },
  shiori_bottom_shelf: {
    image: '/assets/aistudio/Gemini_Generated_Image__19__89109474.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #271e16 0%, #3d2e20 55%, #1c2430 100%)',
  },
  shiori_laundromat: {
    image: '/assets/aistudio/Gemini_Generated_Image__18__a452380d.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #131c2c 0%, #243242 55%, #151c24 100%)',
  },
  shiori_backstreet: {
    image: '/assets/aistudio/Gemini_Generated_Image__16__dff9544d.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #171d33 0%, #36282a 55%, #241e2e 100%)',
  },
  shiori_stationery: {
    image: '/assets/aistudio/Gemini_Generated_Image__6__cd01ac1c.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #35281f 0%, #543e2d 55%, #2c2420 100%)',
  },
  shiori_server_crt: {
    image: '/assets/aistudio/Gemini_Generated_Image__10__3ed909e5.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #0c1222 0%, #192238 55%, #211d1c 100%)',
  },
  shiori_flea_market: {
    image: '/assets/aistudio/Gemini_Generated_Image__9__fb6667a6.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #22303c 0%, #4d3b2b 55%, #2a3328 100%)',
  },
  shiori_comp_lab: {
    image: '/assets/aistudio/Gemini_Generated_Image__17__12567b90.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #2d1e1b 0%, #5c3724 55%, #1f2230 100%)',
  },
  shiori_sakura_station: {
    image: '/assets/aistudio/Gemini_Generated_Image__8__5e8f4f5d.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #263b52 0%, #543b49 55%, #2c3540 100%)',
  },
  shiori_cake_cafe: {
    image: '/assets/aistudio/Gemini_Generated_Image__7__ab05b387.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3b2b20 0%, #5e4430 55%, #2d2621 100%)',
  },
  shiori_riverside_dusk: {
    image: '/assets/aistudio/Gemini_Generated_Image__5__9df0cd50.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #3c2620 0%, #6b432b 55%, #283029 100%)',
  },
  shiori_sakura_camera: {
    image: '/assets/aistudio/Gemini_Generated_Image__4__90163761.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #273d4a 0%, #4e3b46 55%, #273b2c 100%)',
  },
  shiori_harbor_soda: {
    image: '/assets/aistudio/Gemini_Generated_Image__1__9a8c3eab.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #16364d 0%, #2a546b 55%, #2d3840 100%)',
  },
  shiori_shrine_ema: {
    image: '/assets/aistudio/Gemini_Generated_Image__2__b179dac2.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #233324 0%, #4d3524 55%, #263022 100%)',
  },
  shiori_diner_coding: {
    image: '/assets/aistudio/Gemini_Generated_Image__12__fb5a3d9f.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #1b1718 0%, #3d281f 55%, #141c2c 100%)',
  },
  shiori_night_train: {
    image: '/assets/aistudio/Gemini_Generated_Image__13__1fb42db6.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #11192b 0%, #222e42 55%, #161a24 100%)',
  },
  shiori_junk_shop: {
    image: '/assets/aistudio/Gemini_Generated_Image__14__058fb00f.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #2b241c 0%, #4a3a29 55%, #25272b 100%)',
  },
  shiori_game_center: {
    image: '/assets/aistudio/Gemini_Generated_Image__11__62e6d052.jpeg',
    fallbackGradient: 'linear-gradient(135deg, #16132b 0%, #3b1c3c 55%, #14273d 100%)',
  },
  kuroha_tea_pour: {
    image: kurohaTeaPourSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #332518 0%, #5c3f24 55%, #2a1d19 100%)',
  },
  kuroha_fountain_letter: {
    image: kurohaFountainLetterSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #14192b 0%, #2d201c 55%, #1b1724 100%)',
  },
  kuroha_maple_bridge: {
    image: kurohaMapleBridgeSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #3b1918 0%, #6b2d1c 55%, #24191e 100%)',
  },
  kuroha_parasol_walk: {
    image: kurohaParasolWalkSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #2b241d 0%, #4b3d2c 55%, #212c24 100%)',
  },
  kuroha_black_cat: {
    image: kurohaBlackCatSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #352019 0%, #5e3522 55%, #1e1821 100%)',
  },
  kuroha_gate_beep: {
    image: kurohaGateBeepSceneImg,
    fallbackGradient: 'linear-gradient(135deg, #1f1b2e 0%, #4f2a2a 55%, #1c2236 100%)',
  },
  ...KUROHA_EXPANSION_ASSETS,
};

/** Direct key -> image URL lookup derived dynamically from SCENE_ASSET_REGISTRY. */
export const SCENE_IMAGE_MAP: Record<BetaSceneKey, string> = Object.fromEntries(
  Object.entries(SCENE_ASSET_REGISTRY).map(([key, rec]) => [key, rec.image])
) as Record<BetaSceneKey, string>;

/** Returns the bundled scene asset for a given key, or null cleanly for pictureless cards. */
export function getSceneAsset(sceneKey: BetaSceneKey | null | undefined): SceneAssetRecord | null {
  if (!sceneKey) return null;
  return SCENE_ASSET_REGISTRY[sceneKey] ?? null;
}

/** Dynamic total count of bundled scene artworks (never hard-code counts in UI). */
export const BUNDLED_SCENE_ASSET_COUNT = Object.keys(SCENE_ASSET_REGISTRY).length;
