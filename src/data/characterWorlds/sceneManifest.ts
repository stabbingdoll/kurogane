import { BetaSceneKey } from '../betaMode2Mock';

export type StarterCharacterId = 'kuroha' | 'hina' | 'shiori';

export type SceneLighting = 'night' | 'twilight' | 'sunset' | 'daylight' | 'rain' | 'neon' | 'warm';

export interface CharacterSceneSpec {
  id: string;
  index: number;
  characterId: StarterCharacterId;
  title: string;
  pillar: string;
  outfitRule: string;
  lighting: SceneLighting;
  r2ObjectKey: string;
  localSceneKey: BetaSceneKey | null;
  status: 'generated' | 'queued-r2';
}

export const R2_CDN_BASE_URL = 'https://pub-ab6a894718304a1a836d1d465dd8bb63.r2.dev';

/**
 * Compact scene definitions:
 * title|pillar|outfitRule|lighting|slug|localSceneKey(optional)
 * Exact counts: Shiori = 73 (43 generated / 30 standby), Kuroha = 50 (12 generated / 38 standby), Hina = 42 (30 generated / 12 standby) -> 165 total scenes (85 generated / 80 standby)
 */
const SHIORI_SCENES_RAW = `
2 AM Desktop PC · VN & Math Session|pc|At-Home (No Glasses)|night|pc_night_vn|shiori_pc
Secondhand Manga & Retro Game Hunt|otaku|Style 1 Outside (Glasses ON)|warm|bookoff_hunt|shiori_bookoff
Self-Conscious Daytime Outing|outing|Style 2 Outside (Feminine Attempt)|daylight|girly_walk|shiori_girly
3 AM Konbini Instant Noodle Run|shutin|Style 1 Outside (Glasses ON)|night|konbini_3am|shiori_konbini
Dual-Monitor Late-Night Coding & Proofs|pc|At-Home (No Glasses)|night|pc_dual_proofs|shiori_dual_proofs
SNES Retro RPG Boss Fight on Desk|pc|At-Home (No Glasses)|night|pc_snes_boss|shiori_snes_boss
Untangling Power Strip & Cables|pc|At-Home (No Glasses)|night|pc_cables|shiori_cables
3 AM Blue-Light Screen Glow Insomniac|pc|At-Home (No Glasses)|night|pc_insomnia|
Late-Night PC Tower Hardware Repair & Upgrade|pc|At-Home (Glasses ON)|rain|pc_tower_clean|shiori_pc_tower
Installing Old Visual Novel Disc|pc|At-Home (No Glasses)|night|pc_vn_install|
Comparing Frame-Data Spreadsheets|pc|At-Home (No Glasses)|night|pc_framedata|
Headless Keycap Swap on Mechanical Board|pc|At-Home (No Glasses)|night|pc_keycaps|
Handheld Console Curled in Desk Chair|pc|At-Home (No Glasses)|night|pc_handheld_chair|
Dark Room Blinds Rain on Monitor|pc|At-Home (No Glasses)|rain|pc_rain_blinds|shiori_rain_blinds
Save-Scumming a Rare True Ending Route|pc|At-Home (No Glasses)|night|pc_true_end|
Quiet Dawn Light Behind Shut Blinds|pc|At-Home (No Glasses)|twilight|pc_dawn_blinds|
Akihabara Retro Cartridge Glass Case|otaku|Style 1 Outside (Glasses ON)|neon|otaku_akiba_case|shiori_akiba_case
Mandarake Basement Out-of-Print Rack|otaku|Style 1 Outside (Glasses ON)|warm|otaku_mandarake|
Flipping Through ¥100 Bargain Bin Manga|otaku|Style 1 Outside (Glasses ON)|warm|otaku_100yen_bin|shiori_bargain_bin
Hugging Full Used Manga Box Set|otaku|Style 1 Outside (Glasses ON)|daylight|otaku_boxset|shiori_boxset
Doujinshi Shelf Sorting at Home|otaku|At-Home (No Glasses)|night|otaku_shelf_sort|
Reading Thick Strategy Guidebook|otaku|At-Home (No Glasses)|night|otaku_guidebook|shiori_guidebook
Suspicious Glare at Trendy Anime Pop-Up|otaku|Style 1 Outside (Glasses ON)|daylight|otaku_popup_glare|
Vintage CRT TV Console Corner|otaku|At-Home (No Glasses)|night|otaku_crt_corner|
Spotting a First-Edition Obi Wrap|otaku|Style 1 Outside (Glasses ON)|warm|otaku_first_obi|
Crouching at Bottom Used-Book & Game Shelf|otaku|Style 1 Outside (Glasses ON)|rain|otaku_bottom_shelf|shiori_bottom_shelf
Counting Exact Coins at Bookshop Register|otaku|Style 1 Outside (Glasses ON)|warm|otaku_book_coins|
Cataloging Backlog Spreadsheet|otaku|At-Home (No Glasses)|night|otaku_backlog_sheet|
Notebook Full of Probability Proofs|tensai|At-Home (No Glasses)|night|tensai_prob_notes|shiori_tensai_notes
Solving Olympiad Calculus Half-Asleep|tensai|At-Home (No Glasses)|night|tensai_olympiad|
Chalkboard Secretly Solved After Hours|tensai|Style 1 Outside (Glasses ON)|sunset|tensai_chalkboard|shiori_chalkboard
Library Corner Stacked with Physics Texts|tensai|Style 1 Outside (Glasses ON)|daylight|tensai_library|shiori_library_stack
Pushing Glasses Up Mid-Deduction|tensai|Style 1 Outside (Glasses ON)|warm|tensai_glasses_push|shiori_glasses_push
Deriving Gacha Drop-Rate EV on Receipt|tensai|Style 1 Outside (Glasses ON)|warm|tensai_receipt_ev|
Quiet Rooftop Stargazing & Astronomy Math|tensai|Style 1 Outside (Glasses ON)|night|tensai_stargaze|shiori_stargaze
Bored Ace Scoring 100% Without Studying|tensai|Style 1 Outside (Glasses ON)|daylight|tensai_exam_100|
Graph Paper Trajectory Sketch|tensai|At-Home (No Glasses)|night|tensai_graph_paper|
Explaining Logic Rapid-Fire on Whiteboard|tensai|Style 1 Outside (Glasses ON)|daylight|tensai_whiteboard|
Staring at Raindrop Refraction Physics|tensai|At-Home (No Glasses)|rain|tensai_rain_optics|
Checking Prime-Number Pattern Notes|tensai|At-Home (No Glasses)|night|tensai_primes|
Pouring Kettle Water into Cup Noodles|shutin|At-Home (No Glasses)|night|shutin_kettle_cup|shiori_kettle_cup
Waiting 3 Minutes Staring at Lid|shutin|At-Home (No Glasses)|night|shutin_3min_wait|shiori_3min_wait
Self-Checkout Machine Victory Sigh|shutin|Style 1 Outside (Glasses ON)|night|shutin_self_checkout|shiori_self_checkout
Ducking Behind Shelf to Avoid Classmate|shutin|Style 1 Outside (Glasses ON)|night|shutin_hide_shelf|
Staggering Back Inside Shutting Door|shutin|Style 1 Outside (Glasses ON)|night|shutin_door_relief|
Bedhead Mirror Check With Heavy Kuma|shutin|At-Home (No Glasses)|daylight|shutin_bedhead_mirror|
Opening Window Crack for Midnight Air|shutin|At-Home (No Glasses)|night|shutin_window_air|shiori_window_air
Rainy Midnight Coin Laundromat & Handheld|shutin|Style 1 Outside (Glasses ON)|rain|shutin_laundry_pile|shiori_laundromat
Vending Machine Glow on Empty Night Road|shutin|Style 1 Outside (Glasses ON)|night|shutin_vending_glow|shiori_vending_glow
Collapsing Into Chair After 1-Hour Errand|shutin|At-Home (No Glasses)|sunset|shutin_chair_collapse|
Squinting Against Blinding Noon Sunlight|outing|Style 1 Outside (Glasses ON)|daylight|outing_blinding_sun|
Nervous Mirror Check in Style 2 Outfit|outing|Style 2 Outside (Feminine Attempt)|daylight|outing_style2_mirror|shiori_style2_mirror
Flustered Dusk Pause in Quiet Backstreet|outing|Style 2 Outside (Feminine Attempt)|twilight|outing_backstreet|shiori_backstreet
Blushing Past a Group of Loud Normies|outing|Style 2 Outside (Feminine Attempt)|daylight|outing_normie_pass|
Hiding Behind Stationery Shop Shelf|outing|Style 2 Outside (Feminine Attempt)|warm|outing_stationery|shiori_stationery
Standing Awkwardly on Crowded Train|outing|Style 1 Outside (Glasses ON)|sunset|outing_train_crowd|
Waiting Alone at Shaded Bus Stop|outing|Style 2 Outside (Feminine Attempt)|daylight|outing_bus_stop|
Sunset Walk Home Carrying Heavy Manga Bag|outing|Style 1 Outside (Glasses ON)|sunset|outing_sunset_walk|
Hiding Blush After Getting Complimented|outing|Style 2 Outside (Feminine Attempt)|sunset|outing_compliment_blush|shiori_compliment_blush
Quiet Park Bench Catching Breath Alone|outing|Style 2 Outside (Feminine Attempt)|sunset|outing_park_bench|shiori_park_bench
Home Server Rack & Retro CRT Terminal|pc|At-Home (Glasses ON)|rain|pc_server_crt|shiori_server_crt
Temple Flea Market Retro Hardware Hunt|otaku|Style 1 Outside (Glasses ON)|daylight|otaku_flea_market|shiori_flea_market
After-School Computer Lab Coding & Logic|tensai|Style 1 Outside (Glasses ON)|sunset|tensai_comp_lab|shiori_comp_lab
Spring Train Platform With Strawberry Crepe|outing|Style 2 Outside (Feminine Attempt)|daylight|outing_sakura_station|shiori_sakura_station
Shy Solo Café Visit With Strawberry Shortcake|outing|Style 2 Outside (Feminine Attempt)|warm|outing_cake_cafe|shiori_cake_cafe
Shy Sunset Walk Along Riverside Footpath|outing|Style 2 Outside (Feminine Attempt)|sunset|outing_riverside_dusk|shiori_riverside_dusk
Spring Sakura Park Bench With Compact Camera|outing|Style 2 Outside (Feminine Attempt)|daylight|outing_sakura_camera|shiori_sakura_camera
Sunny Seaside Harbor Promenade & Canned Soda|outing|Style 2 Outside (Feminine Attempt)|daylight|outing_harbor_soda|shiori_harbor_soda
Quiet Daytime Shrine Visit & Ema Wish Plaque|outing|Style 2 Outside (Feminine Attempt)|daylight|outing_shrine_ema|shiori_shrine_ema
Rainy-Night Diner Booth Coding & Late Supper|tensai|Style 1 Outside (Glasses ON)|rain|tensai_diner_coding|shiori_diner_coding
Quiet Rainy-Night Train Ride With Handheld|outing|Style 1 Outside (Glasses ON)|rain|outing_night_train|shiori_night_train
Akihabara ¥100 Junk Bin Cartridge Hunt|otaku|Style 1 Outside (Glasses ON)|warm|otaku_junk_shop|shiori_junk_shop
Retro 100-Yen Arcade Fighting Game Session|pc|Style 1 Outside (Glasses ON)|neon|pc_game_center|shiori_game_center
`.trim();

const KUROHA_SCENES_RAW = `
Late-Night Ramen Counter|tea|Classic EGL Black & Burgundy|warm|ramen_counter|ramen
Twilight Shinto Shrine Steps|seasons|Classic EGL Black & Burgundy|twilight|shrine_twilight|shrine
Summer River Fireworks Viewing|seasons|Classic EGL Black & Burgundy|night|river_fireworks|festival
Late-Night Konbini Nikuman Counter|analog|Classic EGL Black & Burgundy|night|konbini_counter|konbini
After-School Sunset Classroom|daily|Classic EGL Black & Burgundy|sunset|sunset_classroom|classroom
Snowy Winter Bakery Street|seasons|Classic EGL Black & Burgundy|twilight|snowy_bakery|snow
Morning Darjeeling Tea Pouring Ritual|tea|Classic EGL Black & Burgundy|warm|tea_morning_pour|kuroha_tea_pour
Vintage Showa Kissaten Velvet Booth|tea|Classic EGL Black & Burgundy|warm|tea_kissaten_booth|kuroha_kissaten_booth
Choosing Wagashi at Traditional Sweet Shop|tea|Classic EGL Black & Burgundy|warm|tea_wagashi_shop|kuroha_wagashi_shop
Folding Napkin With Royal Precision|tea|Classic EGL Black & Burgundy|warm|tea_napkin_fold|kuroha_napkin_fold
Afternoon Matcha & Red Bean Parlor|tea|Classic EGL Black & Burgundy|warm|tea_matcha_parlor|kuroha_matcha_parlor
Steam Rising Over Savoury Alleyway Ramen|tea|Classic EGL Black & Burgundy|night|tea_alley_steam|kuroha_alley_steam
Inspecting Porcelain Teacup Rim|tea|Classic EGL Black & Burgundy|warm|tea_porcelain_cup|kuroha_porcelain_cup
Rainy Window Seat With Hot Honey Tea|tea|Classic EGL Black & Burgundy|rain|tea_rain_window|kuroha_rain_window
Graceful Bow at Traditional Entryway|etiquette|Classic EGL Black & Burgundy|warm|etiq_genkan_bow|kuroha_genkan_bow
Writing Seasonal Greeting Card by Fountain Pen|etiquette|Classic EGL Black & Burgundy|warm|etiq_fountain_letter|kuroha_fountain_letter
Arranging Shoes Neatly at Foyer|etiquette|Classic EGL Black & Burgundy|warm|etiq_shoes_neat|kuroha_shoes_neat
Polite Standing Posture on Evening Train|etiquette|Classic EGL Black & Burgundy|sunset|etiq_train_poise|kuroha_train_poise
Offering Umbrella to a Passing Friend|etiquette|Classic EGL Black & Burgundy|rain|etiq_umbrella_offer|kuroha_umbrella_offer
Receiving Change With Both Gloved Hands|etiquette|Classic EGL Black & Burgundy|warm|etiq_gloved_hands|kuroha_gloved_hands
Quiet Composed Smile Over Tea|etiquette|Classic EGL Black & Burgundy|warm|etiq_serene_smile|kuroha_serene_smile
Tidying Bookshelf in Symmetrical Order|etiquette|Classic EGL Black & Burgundy|daylight|etiq_tidy_shelf|kuroha_tidy_shelf
Hanging Wooden Ema Wish Plaque|seasons|Classic EGL Black & Burgundy|twilight|seasons_ema_plaque|kuroha_ema_plaque
Cherry Blossoms Drifting Across Stone Path|seasons|Classic EGL Black & Burgundy|daylight|seasons_sakura_path|kuroha_sakura_path
June Hydrangeas in Quiet Rainy Alley|seasons|Classic EGL Black & Burgundy|rain|seasons_hydrangea|kuroha_hydrangea
Autumn Crimson Maple Bridge Stroll|seasons|Classic EGL Black & Burgundy|sunset|seasons_maple_bridge|kuroha_maple_bridge
Golden Ginkgo Avenue at Dusk|seasons|Classic EGL Black & Burgundy|sunset|seasons_ginkgo_dusk|kuroha_ginkgo_dusk
Full Moon Reflection on Calm Canal|seasons|Classic EGL Black & Burgundy|night|seasons_moon_canal|kuroha_moon_canal
Glass Wind Chime on Wooden Veranda|seasons|Classic EGL Black & Burgundy|daylight|seasons_windchime|kuroha_windchime
First Winter Frost Breath Under Streetlamp|seasons|Classic EGL Black & Burgundy|twilight|seasons_winter_lamp|kuroha_winter_lamp
Adjusting Crimson Hair Ribbons Before Mirror|fashion|Classic EGL Black & Burgundy|warm|fashion_ribbon_mirror|kuroha_ribbon_mirror
Fastening Bat Brooch at Lace Collar|fashion|Classic EGL Black & Burgundy|warm|fashion_bat_brooch|kuroha_bat_brooch
Sliding Gold Ring Over Black Glove|fashion|Classic EGL Black & Burgundy|warm|fashion_glove_ring|kuroha_glove_ring
Lace Parasol Shade on Sunny Promenade|fashion|Classic EGL Black & Burgundy|daylight|fashion_parasol_walk|kuroha_parasol_walk
Window-Shopping Antique Pocket Watches|fashion|Classic EGL Black & Burgundy|warm|fashion_antique_shop|kuroha_antique_shop
Polishing Classic Leather Shoes|fashion|Classic EGL Black & Burgundy|daylight|fashion_polish_shoes|kuroha_polish_shoes
Quiet Reading Corner in Old Library|daily|Classic EGL Black & Burgundy|warm|daily_old_library|kuroha_old_library
Browsing Florist for Deep Crimson Roses|daily|Classic EGL Black & Burgundy|daylight|daily_rose_florist|kuroha_rose_florist
Strolling Beside Black Cat in Back Alley|daily|Classic EGL Black & Burgundy|sunset|daily_black_cat|kuroha_black_cat
Checking Pocket Watch Under Clock Tower|daily|Classic EGL Black & Burgundy|twilight|daily_clock_tower|kuroha_clock_tower
Baffled by Red Beeping IC Ticket Gate|analog|Classic EGL Black & Burgundy|sunset|analog_gate_beep|kuroha_gate_beep
Staring Politely at Touch-Screen Ticket Machine|analog|Classic EGL Black & Burgundy|daylight|analog_ticket_kiosk|kuroha_ticket_kiosk
Puzzled by Unresponsive Touchscreen With Gloves|analog|Classic EGL Black & Burgundy|night|analog_glove_touch|kuroha_glove_touch
Holding Paper Timetable at Shinjuku Platform|analog|Classic EGL Black & Burgundy|rain|analog_timetable|kuroha_timetable
Polite Battle With Konbini Self-Checkout|analog|Classic EGL Black & Burgundy|warm|analog_self_checkout|kuroha_self_checkout
Confused by Drink Vending Machine Flashing|analog|Classic EGL Black & Burgundy|night|analog_vending_flash|kuroha_vending_flash
Accidental Kanji Typo Panic on Flip/Smart Phone|analog|Classic EGL Black & Burgundy|warm|analog_ime_typo|kuroha_ime_typo
Untangling Charger Cable With Extreme Dignity|analog|Classic EGL Black & Burgundy|warm|analog_charger_tangle|kuroha_charger_tangle
Asking Station Attendant at Human Counter|analog|Classic EGL Black & Burgundy|daylight|analog_station_desk|kuroha_station_desk
Relieved Victory Pressing Correct Button|analog|Classic EGL Black & Burgundy|warm|analog_button_win|kuroha_button_win
Grand Sunlit Vintage Railway Terminal|daily|Classic EGL Black & Burgundy|daylight|daily_grand_station|kuroha_grand_station
Feeding Calico Cat in Twilight Lantern Alley|daily|Classic EGL Black & Burgundy|twilight|daily_calico_alley|kuroha_calico_alley
Twilight Harbor Lookout Deck & Telescope|seasons|Classic EGL Navy Sailor|twilight|seasons_harbor_deck|kuroha_harbor_deck
Sunlit Conservatory Grand Piano Recital|daily|Classic EGL Black & Burgundy|daylight|daily_grand_piano|kuroha_grand_piano
Snowy Lantern Shopping Lane at Dusk|seasons|Classic EGL Winter Coat|twilight|seasons_snow_lane|kuroha_snow_lane
Starry City Skyline Window Seat With Black Cat|daily|Classic EGL Black & Burgundy|night|daily_night_window|kuroha_night_window
Arranging Crimson Roses & Lilies in Rainy Florist|daily|Classic EGL Black & Apron|rain|daily_flower_atelier|kuroha_flower_atelier
Spring Sakura Park Lacquer Bento Picnic|seasons|Classic EGL Lavender Cardigan|daylight|seasons_sakura_bento|kuroha_sakura_bento
Selecting Fresh Croissant at Warm Bakery|tea|Classic EGL Forest Pinafore|warm|tea_artisan_bakery|kuroha_artisan_bakery
Autumn Maple Garden Wooden Veranda Bow|seasons|Classic EGL Gothic Kimono|sunset|seasons_maple_engawa|kuroha_maple_engawa
Outdoor Wooden Bench Wagashi & Matcha Break|tea|Classic EGL Black & Burgundy|warm|tea_wagashi_bench|kuroha_wagashi_bench
Quiet Golden-Hour Train Seat by Window|daily|Classic EGL Black & Burgundy|sunset|daily_sunset_train|kuroha_sunset_train
Rainy-Day Ramen Counter & Paper Origami Fold|tea|Classic EGL Black & Burgundy|rain|tea_ramen_origami|kuroha_ramen_origami
Sunlit Used Bookstore Hardcover Discovery|daily|Classic EGL Black & Burgundy|warm|daily_bookshop_aisle|kuroha_bookshop_aisle
Feeding Koi Carp Beside Stone Garden Bridge|daily|Classic EGL Black & Burgundy|daylight|daily_koi_pond|kuroha_koi_pond
Whisking Ceremonial Matcha Facing Rainy Garden|tea|Classic EGL Black & Burgundy|rain|tea_rain_matcha|kuroha_rain_matcha
Writing Evening Journal by Brass Study Lamp|etiquette|Classic EGL Black & Burgundy|warm|etiq_study_diary|kuroha_study_diary
Watering Potted Roses on Sunlit Wooden Porch|daily|Classic EGL Black & Burgundy|daylight|daily_veranda_roses|kuroha_veranda_roses
Twilight Rain Stroll Down Old Lantern Alley|seasons|Classic EGL Black & Burgundy|rain|seasons_rainy_stone|kuroha_rainy_stone
Winding Antique Wooden Music Box by Stained Glass|daily|Classic EGL Black & Burgundy|warm|daily_music_box|kuroha_music_box
`.trim();

const HINA_SCENES_RAW = `
Sunlit Shibuya Terrace Café Pic|cafe|School Beige Cardigan|daylight|cafe_parfait_pic|hina_cafe
Rainy Café Outlet · 9% Battery Panic|social|Casual Cream Cardigan|rain|battery_panic_9pct|hina_battery
Neon Karaoke Box Pop Chorus|school|School Grey Cardigan|neon|karaoke_pop_chorus|hina_karaoke
Effortless Sunset Kaisatsu Stride|city|School Beige Cardigan|sunset|sunset_kaisatsu|hina_gate
Rapid One-Handed LINE Texting Walk|social|School Beige Cardigan|daylight|social_line_walk|hina_line_walk
Group Selfie With Peace Signs in Harajuku|social|Casual Mall Trend|daylight|social_harajuku_selfie|hina_harajuku_selfie
Checking Stories & Likes on Bench|social|Casual Mall Trend|sunset|social_stories_bench|hina_stories_bench
Frantic Power-Bank Sharing With Friend|social|School Beige Cardigan|daylight|social_powerbank_share|hina_powerbank_share
Picking Cute LINE Sticker in Café|social|School Beige Cardigan|warm|social_line_sticker|hina_line_sticker
Filming Short Clip of Swirling Ice Latte|social|Casual Mall Trend|daylight|social_latte_reel|hina_latte_reel
Reacting to Viral Trend on Phone Screen|social|School Grey Cardigan|daylight|social_viral_react|hina_viral_react
Exchanging Contact QR Codes Smiling|social|School Beige Cardigan|daylight|social_qr_exchange|hina_qr_exchange
Swiping Photo Filter Lighting Test|social|Casual Mall Trend|warm|social_filter_check|hina_filter_check
Morning Mirror Bangs & Lip Gloss Check|social|School Beige Cardigan|daylight|social_morning_mirror|hina_morning_mirror
Lining Up Outside Viral Strawberry Café|cafe|Casual Mall Trend|daylight|cafe_viral_queue|
Clinking Iced Matcha & Melon Sodas|cafe|School Beige Cardigan|warm|cafe_cheers_drinks|hina_cheers_drinks
Trying On Oversized Cardigan in Mall|cafe|Casual Mall Trend|warm|cafe_mall_fitting|
Choosing Matching Hair Clips With Bestie|cafe|Casual Mall Trend|warm|cafe_matching_clips|
Splitting Café Bill Happily at Counter|cafe|School Beige Cardigan|warm|cafe_split_bill|
Snacking on Crepes Along Takeshita Street|cafe|Casual Mall Trend|daylight|cafe_crepe_walk|hina_crepe_walk
Carrying Boutique Bags Out of Shopping Mall|cafe|Casual Mall Trend|sunset|cafe_mall_bags|hina_mall_bags
Sampling Friend's Seasonal Pancakes|cafe|Casual Mall Trend|warm|cafe_pancake_bite|
After-School Classroom Desk Chat Circle|school|School Beige Cardigan|sunset|school_desk_circle|hina_desk_circle
Lunchbox Roof-Terrace Laughing Group|school|School Beige Cardigan|daylight|school_lunch_laugh|hina_lunch_laugh
Excited Seat-Shuffle Chalkboard Moment|school|School Beige Cardigan|daylight|school_seat_shuffle|hina_seat_shuffle
Café Study Group With Colorful Highlighters|school|School Grey Cardigan|warm|school_study_cafe|hina_study_cafe
Cheering Friends at School Culture Festival|school|School Beige Cardigan|daylight|school_culture_fest|hina_culture_fest
Movie Theater Lobby Holding Popcorn|school|Casual Mall Trend|neon|school_movie_lobby|hina_movie_lobby
Ferris Wheel Sunset View With Friends|school|Casual Mall Trend|sunset|school_ferris_sunset|hina_ferris_sunset
Aquarium Glowing Blue Jellyfish Tank|school|Casual Mall Trend|neon|school_aquarium_blue|hina_aquarium_blue
Birthday Surprise Cake Sparks|school|Casual Mall Trend|warm|school_bday_cake|hina_bday_cake
Walking Home Laughing at Golden Hour|school|School Beige Cardigan|sunset|school_walk_home|hina_walk_home
Waiting by Shibuya East Exit Meetup Spot|city|Casual Mall Trend|daylight|city_shibuya_meetup|hina_shibuya_meetup
Breezing Across Scramble Crosswalk|city|Casual Mall Trend|daylight|city_scramble_cross|
Popping Open Folding Umbrella in Shower|city|School Beige Cardigan|rain|city_folding_umbrella|hina_folding_umbrella
Jogging Playfully to Catch Express Train|city|School Beige Cardigan|sunset|city_catch_express|hina_catch_express
Checking Map App Pointing Down Avenue|city|Casual Mall Trend|daylight|city_map_point|hina_map_point
Golden Sunset Train Window City Skyline|city|School Beige Cardigan|sunset|city_train_sunset|hina_train_sunset
Sparkling Winter Illumination Street Walk|city|Casual Mall Trend|night|city_winter_lights|hina_winter_lights
Clear Blue Sky Cherry Blossom Stroll|city|School Beige Cardigan|daylight|city_sakura_stroll|hina_sakura_stroll
Watching Videos on Sunset Plaza Bench|social|Casual Mall Trend|sunset|social_bench_video|hina_bench_video
Summer Waterpark Flamingo Float Selfie|school|Summer Swimsuit|daylight|school_summer_pool|hina_summer_pool
School Hallway Emergency Charger Rescue|social|School Beige Cardigan|daylight|social_hallway_charger|hina_hallway_charger
Neon Bowling Alley Strike Celebration|school|Casual Mall Trend|neon|school_bowling_strike|hina_bowling_strike
Seaside Enoden Train Ocean Window Selfie|city|Casual Mall Trend|daylight|city_seaside_train|hina_seaside_train
Sunny Beach Watermelon Selfie With Friends|school|Casual Mall Trend|daylight|school_beach_watermelon|hina_beach_watermelon
Purikura Photo Booth Group Selfie|social|Casual Mall Trend|neon|social_purikura_booth|hina_purikura_booth
Summer Festival Yukata & Fireworks Selfie|school|Summer Yukata|night|school_matsuri_fireworks|hina_matsuri_fireworks
After-School Konbini Soft-Serve Hangout|school|School Beige Cardigan|daylight|school_konbini_icecream|hina_konbini_icecream
Puffed-Cheek Jellyfish Tank Photo With Bestie|school|Casual Mall Trend|neon|school_aquarium_jellyfish|hina_aquarium_jellyfish
Sunset Rooftop Handheld Fan & Ramune Hangout|school|School Beige Cardigan|sunset|school_rooftop_fan|hina_rooftop_fan
Sunset Batting Cage Peace-Sign Pose|school|School Beige Cardigan|sunset|school_batting_cage|hina_batting_cage
`.trim();

function parseScenes(characterId: StarterCharacterId, raw: string): CharacterSceneSpec[] {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, i) => {
      const [title, pillar, outfitRule, lighting, slug, localKey] = line.split('|');
      const idx = i + 1;
      const padded = String(idx).padStart(2, '0');
      const localSceneKey = (localKey?.trim() || null) as BetaSceneKey | null;
      return {
        id: `${characterId}-scene-${padded}`,
        index: idx,
        characterId,
        title: title.trim(),
        pillar: pillar.trim(),
        outfitRule: outfitRule.trim(),
        lighting: (lighting?.trim() || 'warm') as SceneLighting,
        r2ObjectKey: `scenes/${characterId}/${characterId}_${padded}_${slug.trim()}.webp`,
        localSceneKey,
        status: localSceneKey ? 'generated' : 'queued-r2',
      };
    });
}

export const SHIORI_SCENE_MANIFEST: CharacterSceneSpec[] = parseScenes('shiori', SHIORI_SCENES_RAW);
export const KUROHA_SCENE_MANIFEST: CharacterSceneSpec[] = parseScenes('kuroha', KUROHA_SCENES_RAW);
export const HINA_SCENE_MANIFEST: CharacterSceneSpec[] = parseScenes('hina', HINA_SCENES_RAW);

export const ALL_STARTER_SCENES: Record<StarterCharacterId, CharacterSceneSpec[]> = {
  kuroha: KUROHA_SCENE_MANIFEST,
  hina: HINA_SCENE_MANIFEST,
  shiori: SHIORI_SCENE_MANIFEST,
};
