import { BetaSceneKey } from '../betaMode2Mock';
import { ALL_STARTER_SCENES, CharacterSceneSpec, StarterCharacterId } from './sceneManifest';
import { buildR2SceneUrl } from './r2Scenes';
import { KUROHA_EXPANSION_VISUAL_AUDITS } from './kurohaExpansionScenes';

export type VisualSetting = 'indoors' | 'outdoors' | 'station' | 'cafe' | 'shop' | 'classroom';
export type VisualWeather = 'clear' | 'rain' | 'snow' | 'indoor';
export type VisualTimeOfDay = 'morning' | 'daylight' | 'sunset' | 'twilight' | 'night' | 'indoor';
export type VisualSeason = 'spring' | 'summer' | 'autumn' | 'winter' | 'any';

export interface SceneVisualAuditEntry {
  sceneKey: BetaSceneKey;
  characterId: StarterCharacterId;
  title: string;
  setting: VisualSetting;
  weather: VisualWeather;
  timeOfDay: VisualTimeOfDay;
  season: VisualSeason;
  mood: string[];
  visibleObjects: string[];
  actions: string[];
  /** Exact Japanese words or stems visually depicted in this artwork */
  matchKeywordsJp: string[];
  /** English semantic concepts visibly present in this artwork */
  matchKeywordsEn: string[];
  /** Japanese terms that directly contradict what is shown in this artwork */
  forbiddenKeywordsJp: string[];
  /** English terms that directly contradict what is shown in this artwork */
  forbiddenKeywordsEn: string[];
}

/**
 * Full Visual Audit Registry across all bundled local picture cards.
 * Used to strictly verify visual-text alignment and prevent mismatched images.
 *
 * EXTENDING LATER:
 * Add one `SceneVisualAuditEntry` keyed by your new `BetaSceneKey` (matching
 * `src/data/characterWorlds/sceneAssetRegistry.ts`), specifying `matchKeywordsJp/En`
 * for visible subjects and `forbiddenKeywordsJp/En` for elements not in the artwork.
 * Words without a verified match cleanly fall back to `sceneKey: null` (pictureless).
 */
export const SCENE_VISUAL_AUDIT: Record<BetaSceneKey, SceneVisualAuditEntry> = {
  // =========================================================================
  // KUROHA (12 Generated Scenes)
  // =========================================================================
  shrine: {
    sceneKey: 'shrine',
    characterId: 'kuroha',
    title: 'Twilight Shinto Shrine Steps',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'twilight',
    season: 'any',
    mood: ['serene', 'sacred', 'reverent', 'quiet'],
    visibleObjects: ['torii gate', 'stone steps', 'shrine lantern', 'fireflies', 'trees', 'shrine grounds'],
    actions: ['visiting shrine', 'walking up steps', 'praying', 'strolling at dusk'],
    matchKeywordsJp: [
      '神社', '鳥居', '参道', '石段', '境内', '本殿', '社', '参拝', 'お参り', '賽銭',
      '鈴', '手水', '絵馬', 'おみくじ', '神', '祈', '願', '灯籠', '灯', '夕暮れ', '黄昏',
      '静か', '静寂', '今夜', '夕', '歩', '散歩', '古都', '趣', '佇',
    ],
    matchKeywordsEn: [
      'shrine', 'shinto', 'torii', 'stone steps', 'lantern', 'pray', 'offering', 'bell',
      'ema', 'fortune slip', 'twilight', 'dusk', 'firefly', 'sacred', 'deity',
    ],
    forbiddenKeywordsJp: ['花火', '雨', '傘', '雪', '冬', 'ラーメン', '改札', '電車', 'コンビニ', '教室', '猫', '紅葉', '桜'],
    forbiddenKeywordsEn: ['firework', 'rain', 'umbrella', 'snow', 'winter', 'ramen', 'ticket gate', 'train', 'konbini', 'classroom', 'cat', 'maple', 'sakura'],
  },
  festival: {
    sceneKey: 'festival',
    characterId: 'kuroha',
    title: 'Summer River Fireworks Viewing',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'night',
    season: 'summer',
    mood: ['wonder', 'festive', 'nostalgic', 'radiant'],
    visibleObjects: ['fireworks', 'night sky', 'river', 'water reflection', 'summer night', 'embankment'],
    actions: ['watching fireworks', 'looking at night sky', 'summer festival viewing'],
    matchKeywordsJp: [
      '花火', '夏祭り', '祭り', '夏', '夜空', '星', '川', '水面', '夜風', '浴衣',
      '光', '閃', '彩', '夜', '今夜', '空', '見上げ',
    ],
    matchKeywordsEn: [
      'fireworks', 'summer festival', 'summer night', 'night sky', 'river', 'yukata',
      'sparkle', 'reflection on water', 'festival',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '朝', '神社', '紅葉', '桜', 'ラーメン', '改札', '教室', '紅茶'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'morning', 'shrine', 'maple', 'cherry blossom', 'ramen', 'ticket gate', 'classroom', 'tea'],
  },
  ramen: {
    sceneKey: 'ramen',
    characterId: 'kuroha',
    title: 'Late-Night Ramen Counter',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['warm', 'cozy', 'satisfied', 'late-night'],
    visibleObjects: ['ramen bowl', 'noodles', 'steam', 'broth', 'chopsticks', 'wooden counter', 'noren curtain'],
    actions: ['eating ramen', 'dining', 'holding chopsticks', 'savoring soup'],
    matchKeywordsJp: [
      'ラーメン', '麺', '汁', '醤油', '味噌', '葱', '卵', '箸', '鉢', '暖簾',
      '食', '食べる', '食事', '夕食', '夜食', '満腹', '腹', '味', '風味', '湯気',
      '熱', '温', '店', '老舗', 'ご馳走', '料理', '旨', '美味',
    ],
    matchKeywordsEn: [
      'ramen', 'noodle', 'broth', 'soup', 'soy sauce', 'miso', 'chopsticks', 'bowl',
      'eat', 'dining', 'meal', 'late-night', 'counter', 'curtain', 'delicious', 'full stomach',
    ],
    forbiddenKeywordsJp: ['花火', '雪', '雨', '傘', '桜', '紅葉', '神社', '改札', '電車', '手紙', '猫', '教室'],
    forbiddenKeywordsEn: ['firework', 'snow', 'rain', 'umbrella', 'sakura', 'maple', 'shrine', 'ticket gate', 'train', 'letter', 'cat', 'classroom'],
  },
  konbini: {
    sceneKey: 'konbini',
    characterId: 'kuroha',
    title: 'Late-Night Konbini Nikuman Counter',
    setting: 'shop',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['curious', 'polite', 'quiet-night'],
    visibleObjects: ['convenience store', 'nikuman steamer', 'counter', 'register', 'glowing aisles', 'warm bun'],
    actions: ['buying steamed bun', 'paying at counter', 'shopping at night'],
    matchKeywordsJp: [
      'コンビニ', '饅頭', '肉まん', '会計', 'レジ', 'お釣り', '釣', '硬貨', '紙幣', '小銭',
      '領収', '収', '買い物', '購入', '商品', '品', '深夜', '夜', '店', '袋', '弁当', 'おにぎり', '握',
    ],
    matchKeywordsEn: [
      'konbini', 'convenience store', 'steamed bun', 'manju', 'register', 'checkout',
      'change', 'coin', 'banknote', 'receipt', 'purchase', 'bento', 'onigiri',
    ],
    forbiddenKeywordsJp: ['花火', '雪', '雨', '傘', '桜', '紅葉', '神社', '改札', '紅茶', '手紙', '猫'],
    forbiddenKeywordsEn: ['firework', 'snow', 'rain', 'umbrella', 'sakura', 'maple', 'shrine', 'ticket gate', 'black tea', 'letter', 'cat'],
  },
  classroom: {
    sceneKey: 'classroom',
    characterId: 'kuroha',
    title: 'After-School Sunset Classroom',
    setting: 'classroom',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['reflective', 'calm', 'nostalgic', 'studious'],
    visibleObjects: ['wooden desk', 'chair', 'chalkboard', 'window', 'sunset light', 'classroom', 'curtains'],
    actions: ['sitting at desk', 'looking out sunset window', 'after-school reflection'],
    matchKeywordsJp: [
      '教室', '学校', '机', '椅子', '窓', '窓際', '夕日', '夕焼け', '夕方', '放課後',
      '勉強', '読書', '本', '制服', '漢字', '漢', '静か', '挨拶', '礼儀', '丁寧', '敬語',
    ],
    matchKeywordsEn: [
      'classroom', 'school', 'desk', 'chair', 'window', 'sunset', 'after school',
      'uniform', 'study', 'reading', 'kanji', 'polite', 'etiquette',
    ],
    forbiddenKeywordsJp: ['花火', '雪', '雨', '傘', 'ラーメン', '神社', '改札', '紅茶', '猫', 'コンビニ'],
    forbiddenKeywordsEn: ['firework', 'snow', 'rain', 'umbrella', 'ramen', 'shrine', 'ticket gate', 'tea', 'cat', 'konbini'],
  },
  snow: {
    sceneKey: 'snow',
    characterId: 'kuroha',
    title: 'Snowy Winter Bakery Street',
    setting: 'outdoors',
    weather: 'snow',
    timeOfDay: 'twilight',
    season: 'winter',
    mood: ['crisp', 'wintry', 'enchanting', 'warm-contrast'],
    visibleObjects: ['falling snow', 'snowy street', 'winter coat', 'bakery window', 'warm glow', 'streetlamp'],
    actions: ['walking in snow', 'pausing by bakery', 'winter twilight stroll'],
    matchKeywordsJp: [
      '雪', '粉雪', '冬', '寒', '冷', '白', '霜', '氷', '外套', '套', '街', '街灯',
      '並木', 'パン', '洋菓子', '菓', '息', '夕暮れ', '季節',
    ],
    matchKeywordsEn: [
      'snow', 'powder snow', 'winter', 'cold', 'frost', 'cloak', 'overcoat',
      'bakery', 'streetlamp', 'chilly', 'snowy',
    ],
    forbiddenKeywordsJp: ['花火', '夏', '桜', '春', '紅葉', '秋', '雨', '日傘', 'ラーメン', '改札', '教室'],
    forbiddenKeywordsEn: ['firework', 'summer', 'sakura', 'spring', 'maple', 'autumn', 'rain', 'parasol', 'ramen', 'ticket gate', 'classroom'],
  },
  kuroha_tea_pour: {
    sceneKey: 'kuroha_tea_pour',
    characterId: 'kuroha',
    title: 'Morning Darjeeling Tea Pouring Ritual',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'morning',
    season: 'any',
    mood: ['graceful', 'serene', 'refined', 'aromatic'],
    visibleObjects: ['teapot', 'porcelain teacup', 'saucer', 'pouring black tea', 'steam', 'morning sunlight', 'tea table'],
    actions: ['pouring tea', 'steeping tea', 'enjoying aroma', 'morning tea ritual'],
    matchKeywordsJp: [
      '紅茶', '茶葉', '茶碗', '湯呑', '急須', '茶器', '茶道',
      'お湯', '沸騰', '蒸らす', '注ぐ', '香り', '風味', '渋み', '甘み', '苦味',
      '後味', '口当たり', '適温', '一服', '喫茶', '洋菓子', '焼菓子',
      '砂糖', '蜂蜜', '牛乳', '茶会', 'ティー', 'ポット',
    ],
    matchKeywordsEn: [
      'black tea', 'darjeeling', 'teapot', 'teacup', 'porcelain',
      'pour', 'steep', 'boil', 'hot water', 'aroma', 'fragrance', 'aftertaste',
      'sugar', 'honey', 'milk', 'tray', 'saucer', 'tea break',
    ],
    forbiddenKeywordsJp: ['花火', '雪', '雨', '傘', '改札', '電車', 'ラーメン', '猫', '神社', '紅葉', 'コンビニ'],
    forbiddenKeywordsEn: ['firework', 'snow', 'rain', 'umbrella', 'ticket gate', 'train', 'ramen', 'cat', 'shrine', 'maple', 'konbini'],
  },
  kuroha_fountain_letter: {
    sceneKey: 'kuroha_fountain_letter',
    characterId: 'kuroha',
    title: 'Writing Seasonal Greeting Card by Fountain Pen',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['composed', 'thoughtful', 'literary', 'sincere'],
    visibleObjects: ['fountain pen', 'stationery paper', 'envelope', 'wooden desk', 'warm lamp', 'handwritten letter'],
    actions: ['writing a letter', 'penning greeting card', 'composing polite words'],
    matchKeywordsJp: [
      '手紙', '万年筆', '便箋', '封筒', '鉛筆', '手帳', '帳', '書', '字', '文', '言葉',
      '挨拶', 'お礼', '感謝', '敬語', '丁寧', '季節', '招待', '紹介', '拝', '承', '随筆', '栞', '本', '紙',
    ],
    matchKeywordsEn: [
      'letter', 'fountain pen', 'stationery', 'envelope', 'pencil', 'notebook', 'write',
      'greeting', 'gratitude', 'thanks', 'calligraphy', 'essay', 'bookmark', 'paper',
    ],
    forbiddenKeywordsJp: ['花火', '雪', '雨', '傘', '改札', '電車', 'ラーメン', '猫', '神社', '日傘'],
    forbiddenKeywordsEn: ['firework', 'snow', 'rain', 'umbrella', 'ticket gate', 'train', 'ramen', 'cat', 'shrine', 'parasol'],
  },
  kuroha_maple_bridge: {
    sceneKey: 'kuroha_maple_bridge',
    characterId: 'kuroha',
    title: 'Autumn Crimson Maple Bridge Stroll',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'autumn',
    mood: ['poetic', 'melancholic-warm', 'serene', 'elegant'],
    visibleObjects: ['crimson maple leaves', 'wooden bridge', 'river', 'autumn foliage', 'sunset glow', 'falling leaves'],
    actions: ['strolling on bridge', 'admiring autumn leaves', 'evening walk'],
    matchKeywordsJp: [
      '紅葉', '秋', '橋', '川', '夕暮れ', '夕焼け', '茜', '黄昏', '枯', '落ち葉',
      '景色', '風景', '季', '旬', '並木', '沿', '散歩', '佇', '風情', '趣', '深紅', '紅',
    ],
    matchKeywordsEn: [
      'autumn', 'maple', 'red leaves', 'foliage', 'bridge', 'crimson', 'sunset',
      'dusk', 'scenery', 'season', 'wither', 'river',
    ],
    forbiddenKeywordsJp: ['雪', '冬', '桜', '春', '花火', '夏', '雨', '傘', 'ラーメン', '改札', '教室', 'コンビニ'],
    forbiddenKeywordsEn: ['snow', 'winter', 'sakura', 'spring', 'firework', 'summer', 'rain', 'umbrella', 'ramen', 'ticket gate', 'classroom', 'konbini'],
  },
  kuroha_parasol_walk: {
    sceneKey: 'kuroha_parasol_walk',
    characterId: 'kuroha',
    title: 'Lace Parasol Shade on Sunny Promenade',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'summer',
    mood: ['poised', 'graceful', 'bright', 'fashionable'],
    visibleObjects: ['lace parasol', 'black gothic dress', 'sunlit promenade', 'garden greenery', 'ribbons', 'gloves'],
    actions: ['carrying parasol', 'walking in sun', 'showing classic fashion'],
    matchKeywordsJp: [
      '日傘', '日差し', '庭園', '公園', '並木',
      '衣装', '装い', '洋服', '漆黒', '刺繍', '絹', '襟', '袖', '裾',
      '革靴', '鞄', '薔薇', '散歩', '散歩道', 'レース', '手袋',
    ],
    matchKeywordsEn: [
      'parasol', 'sunlight', 'sunny', 'lace', 'dress', 'attire', 'outfit', 'collar',
      'sleeve', 'hem', 'ribbon', 'leather', 'bag', 'garden', 'courtyard', 'silk',
    ],
    forbiddenKeywordsJp: ['雨', '雪', '冬', '夜', '深夜', '花火', '紅葉', 'ラーメン', '改札', 'コンビニ'],
    forbiddenKeywordsEn: ['rain', 'snow', 'winter', 'night', 'midnight', 'firework', 'maple', 'ramen', 'ticket gate', 'konbini'],
  },
  kuroha_black_cat: {
    sceneKey: 'kuroha_black_cat',
    characterId: 'kuroha',
    title: 'Strolling Beside Black Cat in Back Alley',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['affectionate', 'gentle', 'whimsical', 'warm'],
    visibleObjects: ['black cat', 'quiet stone back alley', 'evening shadows', 'traditional houses', 'sunset sky'],
    actions: ['meeting black cat', 'crouching gently', 'walking down back alley'],
    matchKeywordsJp: [
      '黒猫', '猫', '路地', '路', '裏道', '道', '街', '夕方', '夕暮れ', '影',
      '微笑', '優し', '可愛', '撫', '黒', '漆黒', '日常', '散歩', '帰り道', '近所',
    ],
    matchKeywordsEn: [
      'black cat', 'cat', 'alley', 'backstreet', 'lane', 'gentle', 'stroke',
      'evening', 'stroll', 'adorable', 'shadow',
    ],
    forbiddenKeywordsJp: ['雨', '雪', '花火', 'ラーメン', '改札', '電車', '神社', '教室', '紅茶', 'コンビニ'],
    forbiddenKeywordsEn: ['rain', 'snow', 'firework', 'ramen', 'ticket gate', 'train', 'shrine', 'classroom', 'tea', 'konbini'],
  },
  kuroha_gate_beep: {
    sceneKey: 'kuroha_gate_beep',
    characterId: 'kuroha',
    title: 'Baffled by Red Beeping IC Ticket Gate',
    setting: 'station',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['flustered', 'comical-dignity', 'puzzled'],
    visibleObjects: ['station ticket gate', 'red warning light', 'IC card', 'gloved hand', 'train station concourse'],
    actions: ['tapping IC card', 'stopped at ticket gate', 'puzzled by digital machine'],
    matchKeywordsJp: [
      '改札', '自動改札', '切符', '乗車券', '定期券', '券', '残高', '残高不足', '駅',
      '電車', '機械', '電子', '自動', '手動', '技術', '接触', '誤', '故障', '操作',
      '手順', '充電', '画面', '表示', '戸惑', '困', '確認', '券売',
    ],
    matchKeywordsEn: [
      'ticket gate', 'station', 'train', 'pass', 'ticket', 'balance', 'machine',
      'automatic', 'electronic', 'error', 'malfunction', 'touch', 'operate', 'bewildered',
    ],
    forbiddenKeywordsJp: ['花火', '雪', '雨', '傘', 'ラーメン', '紅茶', '猫', '神社', '桜', '紅葉'],
    forbiddenKeywordsEn: ['firework', 'snow', 'rain', 'umbrella', 'ramen', 'tea', 'cat', 'shrine', 'sakura', 'maple'],
  },
  ...KUROHA_EXPANSION_VISUAL_AUDITS,

  // =========================================================================
  // HINA (15 Generated Scenes)
  // =========================================================================
  hina_cafe: {
    sceneKey: 'hina_cafe',
    characterId: 'hina',
    title: 'Sunlit Shibuya Terrace Café Pic',
    setting: 'cafe',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['bubbly', 'excited', 'aesthetic', 'happy'],
    visibleObjects: ['parfait', 'terrace table', 'smartphone camera', 'sunny café', 'sweets', 'strawberries'],
    actions: ['taking café photo', 'snapping parfait', 'smiling at terrace'],
    matchKeywordsJp: [
      '写真', '撮影', '映える', '盛れる', '加工', '画質', '投稿', '共有', '話題',
      '喫茶', 'テラス', '季節限定', '期間限定', '新作', '苺', '砂糖', '甘党', '甘',
      '渋谷', 'カフェ', 'パフェ', 'クリーム', '席', '昼', '晴',
    ],
    matchKeywordsEn: [
      'photo', 'snapshot', 'photogenic', 'filter', 'parfait', 'cafe', 'terrace',
      'sweets', 'strawberry', 'sweet tooth', 'seasonal menu', 'post', 'shibuya',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', 'カラオケ', '映画', '水族館', '改札', '電池'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'karaoke', 'movie', 'aquarium', 'ticket gate', 'battery'],
  },
  hina_battery: {
    sceneKey: 'hina_battery',
    characterId: 'hina',
    title: 'Rainy Café Outlet · 9% Battery Panic',
    setting: 'cafe',
    weather: 'rain',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['panicked', 'urgent', 'relatable', 'rainy-cozy'],
    visibleObjects: ['smartphone at 9%', 'charger cable', 'wall outlet', 'rainy café window', 'drink cup'],
    actions: ['panicking over low battery', 'plugging in phone', 'watching rain outside'],
    matchKeywordsJp: [
      '電池', '充電', '電源', '残量', '圏外', 'スマホ', '携帯', '通知', '返信', '既読',
      '連絡', '画面', '雨', '雨宿り', 'カフェ', '喫茶', '席', '焦', 'やばい',
    ],
    matchKeywordsEn: [
      'battery', 'charge', 'charger', 'power', 'outlet', 'phone', 'low battery',
      'signal', 'notification', 'reply', 'rainy cafe', 'rain',
    ],
    forbiddenKeywordsJp: ['桜', '晴', '雪', '冬', 'カラオケ', '映画', '水族館', '観覧車', '誕生日', 'クレープ'],
    forbiddenKeywordsEn: ['sakura', 'sunny', 'snow', 'winter', 'karaoke', 'movie', 'aquarium', 'ferris wheel', 'birthday', 'crepe'],
  },
  hina_karaoke: {
    sceneKey: 'hina_karaoke',
    characterId: 'hina',
    title: 'Neon Karaoke Box Pop Chorus',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['hype', 'energetic', 'joyful', 'loud'],
    visibleObjects: ['microphone', 'neon karaoke lights', 'lyrics screen', 'tambourine', 'drinks', 'karaoke booth'],
    actions: ['singing chorus', 'holding microphone', 'cheering with friends'],
    matchKeywordsJp: [
      '歌', '熱唱', '唱', '声', '音楽', '曲', '拍手', '拍', '採点', '得点', '点数',
      '盛', '盛り上が', '遊', '放課後', '友達', '親友', '冗談', '笑', '楽', '最高',
    ],
    matchKeywordsEn: [
      'karaoke', 'sing', 'song', 'music', 'microphone', 'chorus', 'score', 'clap',
      'belt out', 'hype', 'fun', 'hang out', 'laugh', 'friends',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '桜', '改札', '電車', '水族館', '観覧車', '映画', '試験', '授業'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'sakura', 'ticket gate', 'train', 'aquarium', 'ferris wheel', 'movie', 'exam', 'class'],
  },
  hina_gate: {
    sceneKey: 'hina_gate',
    characterId: 'hina',
    title: 'Effortless Sunset Kaisatsu Stride',
    setting: 'station',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['breezy', 'confident', 'energetic', 'golden-hour'],
    visibleObjects: ['train station ticket gate', 'sunset concourse', 'IC pass', 'school bag', 'commuters'],
    actions: ['breezing through ticket gate', 'heading home at sunset', 'tapping IC pass'],
    matchKeywordsJp: [
      '改札', '通過', '切符', '定期券', '残高', '駅', '駅前', '電車', '各駅', '急行',
      '乗り換え', '到着', '到', '下校', '登校', '放課後', '帰り道', '夕方', '夕焼け', '渋谷', '新宿',
    ],
    matchKeywordsEn: [
      'ticket gate', 'kaisatsu', 'station', 'train', 'commuter pass', 'ticket', 'transfer',
      'arrive', 'after school', 'heading home', 'sunset', 'local train', 'express',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', 'カラオケ', '映画', '水族館', '誕生日', 'クレープ', '苺'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'karaoke', 'movie', 'aquarium', 'birthday', 'crepe', 'strawberry'],
  },
  hina_cheers_drinks: {
    sceneKey: 'hina_cheers_drinks',
    characterId: 'hina',
    title: 'Clinking Iced Matcha & Melon Sodas',
    setting: 'cafe',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['cheerful', 'friendly', 'cozy', 'celebratory'],
    visibleObjects: ['melon soda', 'iced matcha', 'ice cubes', 'glass cups', 'straws', 'café table'],
    actions: ['clinking glasses', 'toasting', 'hanging out at café'],
    matchKeywordsJp: [
      '乾杯', '杯', '氷', '抹茶', '紅茶', '牛乳', '飲み物', '飲', '喫茶', '甘党',
      '休憩', '寄', '友達', '親友', 'お疲れ', 'おしゃべり', '話', '笑顔',
    ],
    matchKeywordsEn: [
      'cheers', 'toast', 'drink', 'ice', 'matcha', 'milk tea', 'milk', 'cup', 'soda',
      'cafe', 'hangout', 'drop by', 'chat', 'friends',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '改札', '電車', '映画', '水族館', '観覧車', '桜', '冬'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'ticket gate', 'train', 'movie', 'aquarium', 'ferris wheel', 'sakura', 'winter'],
  },
  hina_crepe_walk: {
    sceneKey: 'hina_crepe_walk',
    characterId: 'hina',
    title: 'Snacking on Crepes Along Takeshita Street',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['playful', 'lively', 'sweet', 'trendy'],
    visibleObjects: ['strawberry crepe', 'Takeshita Street', 'bustling Harajuku shops', 'colorful signs', 'daylight crowd'],
    actions: ['eating street crepe', 'walking Harajuku', 'hanging out'],
    matchKeywordsJp: [
      '苺', '原宿', '食べ歩き', '甘党', '甘', '新作', '行列', '賑やか', '賑', '街',
      '流行', '人混み', '歩', '散歩', '休み', '休日', '週末',
    ],
    matchKeywordsEn: [
      'strawberry', 'crepe', 'harajuku', 'takeshita', 'street food', 'sweet', 'lively',
      'bustling', 'trend', 'crowd', 'walk', 'snack',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '改札', 'カラオケ', '映画', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'ticket gate', 'karaoke', 'movie', 'aquarium'],
  },
  hina_ferris_sunset: {
    sceneKey: 'hina_ferris_sunset',
    characterId: 'hina',
    title: 'Ferris Wheel Sunset View With Friends',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['awestruck', 'warm', 'joyful', 'scenic'],
    visibleObjects: ['Ferris wheel gondola', 'orange sunset sky', 'bay horizon', 'city panorama', 'golden glow'],
    actions: ['riding Ferris wheel', 'admiring sunset view', 'weekend outing'],
    matchKeywordsJp: [
      '観覧車', '覧', '夕焼け', '夕日', '空', '景色', '眺め', '遊園地', '遊', '週末',
      '休日', '思い出', '高', '風', '遠', '距離', '距',
    ],
    matchKeywordsEn: [
      'ferris wheel', 'sunset', 'view', 'scenery', 'sky', 'amusement', 'gondola',
      'horizon', 'weekend', 'memory',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', 'カラオケ', '映画', '水族館', '改札', '電池', '教室'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'karaoke', 'movie', 'aquarium', 'ticket gate', 'battery', 'classroom'],
  },
  hina_aquarium_blue: {
    sceneKey: 'hina_aquarium_blue',
    characterId: 'hina',
    title: 'Aquarium Glowing Blue Jellyfish Tank',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['mesmerized', 'dreamy', 'wonder', 'serene-excited'],
    visibleObjects: ['glowing jellyfish', 'blue aquarium tank', 'rippling water light', 'glass wall'],
    actions: ['watching jellyfish', 'pointing at blue tank', 'visiting aquarium'],
    matchKeywordsJp: [
      '水族館', '水', '海', '青', '光', '綺麗', '幻想', '施設', '施', '穴場', '週末',
      '休日', '遊', '涼', '透明', '見',
    ],
    matchKeywordsEn: [
      'aquarium', 'jellyfish', 'water', 'ocean', 'blue', 'glowing', 'facility',
      'hidden gem', 'gorgeous', 'tank',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '桜', '改札', 'カラオケ', '映画', '誕生日', '買い物', '教室'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'sakura', 'ticket gate', 'karaoke', 'movie', 'birthday', 'shopping', 'classroom'],
  },
  hina_winter_lights: {
    sceneKey: 'hina_winter_lights',
    characterId: 'hina',
    title: 'Sparkling Winter Illumination Street Walk',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'night',
    season: 'winter',
    mood: ['sparkling', 'festive', 'cozy-cold', 'romantic-fun'],
    visibleObjects: ['winter tree illuminations', 'sparkling night street', 'scarf', 'winter coat', 'golden fairy lights'],
    actions: ['walking under winter lights', 'admiring night view', 'winter evening stroll'],
    matchKeywordsJp: [
      '夜景', '冬', '寒', '夜', '光', '輝', '並木', '街', '渋谷', '散歩', '季節', '白', '息',
    ],
    matchKeywordsEn: [
      'night view', 'illumination', 'winter', 'lights', 'sparkling', 'chilly', 'cold',
      'night walk', 'avenue', 'scarf',
    ],
    forbiddenKeywordsJp: ['桜', '春', '夏', '雨', '傘', '昼', '晴天', 'クレープ', '水族館', '教室'],
    forbiddenKeywordsEn: ['sakura', 'spring', 'summer', 'rain', 'umbrella', 'daytime', 'crepe', 'aquarium', 'classroom'],
  },
  hina_harajuku_selfie: {
    sceneKey: 'hina_harajuku_selfie',
    characterId: 'hina',
    title: 'Group Selfie With Peace Signs in Harajuku',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['playful', 'stylish', 'upbeat', 'social'],
    visibleObjects: ['smartphone selfie', 'peace sign', 'Harajuku street', 'trendy fashion', 'daylight'],
    actions: ['taking selfie', 'flashing peace sign', 'posing for photo'],
    matchKeywordsJp: [
      '自撮り', '撮', '写真', '撮影', '盛れる', '映える', '加工', '投稿', '共有', '拡散',
      '流行', '話題', '原宿', '笑顔', '化粧', '粧', '揃', 'お揃い', '友達', '親友',
    ],
    matchKeywordsEn: [
      'selfie', 'snap', 'photo', 'pose', 'peace sign', 'filter', 'cute', 'harajuku',
      'post', 'share', 'viral', 'makeup', 'matching', 'friends',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '改札', '映画', '水族館', '教室', '電池'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'ticket gate', 'movie', 'aquarium', 'classroom', 'battery'],
  },
  hina_mall_bags: {
    sceneKey: 'hina_mall_bags',
    characterId: 'hina',
    title: 'Carrying Boutique Bags Out of Shopping Mall',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['triumphant', 'stylish', 'delighted', 'energetic'],
    visibleObjects: ['boutique shopping bags', 'mall entrance', 'sunset sky', 'trendy cardigan', 'packages'],
    actions: ['carrying shopping haul', 'leaving mall', 'showing off new clothes'],
    matchKeywordsJp: [
      '買い物', '買', '服', '私服', '袋', '包', '包装', '代金', '代', '勘定', '勘',
      '渋谷', '原宿', '店', '新作', '流行', '揃', '化粧', '粧', '満足', '夕焼け', '週末',
    ],
    matchKeywordsEn: [
      'shopping', 'haul', 'bags', 'mall', 'boutique', 'clothes', 'outfit', 'wrap',
      'fee', 'bill', 'fashion', 'new release', 'satisfied',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', 'カラオケ', '映画', '水族館', '観覧車', '桜', '教室', '電池'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'karaoke', 'movie', 'aquarium', 'ferris wheel', 'sakura', 'classroom', 'battery'],
  },
  hina_movie_lobby: {
    sceneKey: 'hina_movie_lobby',
    characterId: 'hina',
    title: 'Movie Theater Lobby Holding Popcorn',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['excited', 'cozy-hype', 'fun'],
    visibleObjects: ['cinema lobby', 'caramel popcorn bucket', 'movie posters', 'neon marquee', 'drink cup'],
    actions: ['holding popcorn', 'waiting for movie', 'evening cinema hangout'],
    matchKeywordsJp: [
      '映画館', '映画', '鑑賞', '上映', '座席', 'ポップコーン', '予告', '感動',
    ],
    matchKeywordsEn: [
      'movie', 'cinema', 'theater', 'popcorn', 'film', 'screening', 'lobby',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '桜', '改札', '電車', '水族館', '観覧車', '誕生日', '電池'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'sakura', 'ticket gate', 'train', 'aquarium', 'ferris wheel', 'birthday', 'battery'],
  },
  hina_bday_cake: {
    sceneKey: 'hina_bday_cake',
    characterId: 'hina',
    title: 'Birthday Surprise Cake Sparks',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['overjoyed', 'touched', 'festive', 'warm'],
    visibleObjects: ['birthday shortcake', 'lit candles', 'strawberries', 'warm party glow', 'gift box'],
    actions: ['celebrating birthday', 'making wish', 'reacting to surprise cake'],
    matchKeywordsJp: [
      '誕生日', '誕', '祝', '苺', '甘党', '包', '贈り物', '贈', '喜', '驚', '感謝',
      '笑顔', '友達', '親友', '思い出', '特別', '最高',
    ],
    matchKeywordsEn: [
      'birthday', 'cake', 'candle', 'celebration', 'surprise', 'gift', 'present',
      'wrap', 'strawberry', 'party', 'wish', 'special',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '改札', '電車', '映画', '水族館', '観覧車', '桜', '電池'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'ticket gate', 'train', 'movie', 'aquarium', 'ferris wheel', 'sakura', 'battery'],
  },
  hina_folding_umbrella: {
    sceneKey: 'hina_folding_umbrella',
    characterId: 'hina',
    title: 'Popping Open Folding Umbrella in Shower',
    setting: 'outdoors',
    weather: 'rain',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['relieved', 'resourceful', 'cheerful-in-rain'],
    visibleObjects: ['folding umbrella', 'falling rain', 'wet pavement', 'puddles', 'school cardigan', 'city street'],
    actions: ['opening folding umbrella', 'walking in sudden shower', 'staying dry'],
    matchKeywordsJp: [
      '傘', '折り畳み傘', '雨', '天気', '予報', '濡', '水溜り', '道', '街', '下校',
      '帰り道', '急', '横断', '横', '歩',
    ],
    matchKeywordsEn: [
      'umbrella', 'folding umbrella', 'rain', 'shower', 'puddle', 'weather', 'wet',
      'street', 'crosswalk', 'sudden rain',
    ],
    forbiddenKeywordsJp: ['晴', '快晴', '青空', '雪', '冬', '桜', '花火', '映画', '水族館', 'カラオケ', '誕生日'],
    forbiddenKeywordsEn: ['sunny', 'blue sky', 'clear sky', 'snow', 'winter', 'sakura', 'firework', 'movie', 'aquarium', 'karaoke', 'birthday'],
  },
  hina_sakura_stroll: {
    sceneKey: 'hina_sakura_stroll',
    characterId: 'hina',
    title: 'Clear Blue Sky Cherry Blossom Stroll',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'spring',
    mood: ['bright', 'refreshed', 'happy', 'breezy'],
    visibleObjects: ['cherry blossom trees', 'pink petals', 'clear blue sky', 'riverside walkway', 'spring sunlight'],
    actions: ['strolling under sakura', 'enjoying spring breeze', 'walking along river'],
    matchKeywordsJp: [
      '桜', '桜並木', '春', '花', '青空', '快晴', '快', '爽やか', '爽', '風', '川',
      '散歩', '並木', '登校', '下校', '新学期', '歩', '晴', '暖',
    ],
    matchKeywordsEn: [
      'sakura', 'cherry blossom', 'spring', 'blue sky', 'clear sky', 'breezy', 'fresh',
      'pleasant', 'petals', 'riverside', 'stroll', 'sunny',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '秋', '紅葉', 'カラオケ', '映画', '電池'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'autumn', 'maple', 'karaoke', 'movie', 'battery'],
  },
  hina_qr_exchange: {
    sceneKey: 'hina_qr_exchange',
    characterId: 'hina',
    title: 'Exchanging Contact QR Codes Smiling',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'spring',
    mood: ['friendly', 'welcoming', 'cheerful'],
    visibleObjects: ['smartphones showing green QR codes', 'brick school gate', 'cherry blossom tree', 'navy school bag with bear charms', 'smiling classmate'],
    actions: ['exchanging LINE QR codes', 'adding new friend contact', 'smiling outside school gate'],
    matchKeywordsJp: [
      '交換', '連絡先', '連絡', '登録', '招待', '友達', '親友', '同級生', '歓迎', '仲良し',
      '通学鞄', '鍵飾り', '登校', '学校', '笑顔',
    ],
    matchKeywordsEn: [
      'qr', 'exchange', 'contact', 'register', 'invite', 'school gate', 'classmate', 'friend', 'line',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '夜', '夜景', '電池切れ', 'カラオケ', '映画', '水族館', '弁当', '夏祭り'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'night', 'dead battery', 'karaoke', 'movie', 'aquarium', 'bento', 'summer festival'],
  },
  hina_seat_shuffle: {
    sceneKey: 'hina_seat_shuffle',
    characterId: 'hina',
    title: 'Excited Seat-Shuffle Chalkboard Moment',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['excited', 'hopeful', 'lively'],
    visibleObjects: ['green classroom chalkboard with seat grid', 'seat shuffle slips', 'sunlit classroom desks', 'cheering classmates', 'beige school cardigan'],
    actions: ['cheering during seat shuffle', 'checking new seat chart on chalkboard', 'clasping hands excitedly'],
    matchKeywordsJp: [
      '席替え', '座席', '黒板', '教室', '授業', '朝礼', '日直', '当番', '同級生', '盛り上がる', '期待', '楽しみ',
    ],
    matchKeywordsEn: [
      'seat shuffle', 'assigned seat', 'chalkboard', 'classroom', 'classmate', 'homeroom', 'monitor',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '夜', '夜景', '改札', '電車', 'カラオケ', '映画', '水族館', '海辺', '夏祭り'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'night', 'ticket gate', 'train', 'karaoke', 'movie', 'aquarium', 'beach', 'summer festival'],
  },
  hina_powerbank_share: {
    sceneKey: 'hina_powerbank_share',
    characterId: 'hina',
    title: 'Frantic Power-Bank Sharing With Friend',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['helpful', 'playful-urgent', 'dependable'],
    visibleObjects: ['white portable power bank with cable', 'coral smartphone', 'sunlit school hallway', 'panicked classmate', 'school lockers and windows'],
    actions: ['lending portable charger to friend', 'sharing battery power in hallway', 'saving friend from dead phone'],
    matchKeywordsJp: [
      '充電器', '充電', '残量', '電池切れ', '節電', '電源', '廊下', '親切', '気遣い', '助ける', '安心',
    ],
    matchKeywordsEn: [
      'power bank', 'charger', 'charging', 'battery', 'hallway', 'helpful', 'lifesaver',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '夜', '夜景', 'カラオケ', '映画', '水族館', '桜', '花火', '弁当'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'night', 'karaoke', 'movie', 'aquarium', 'sakura', 'firework', 'bento'],
  },
  hina_study_cafe: {
    sceneKey: 'hina_study_cafe',
    characterId: 'hina',
    title: 'Café Study Group With Colorful Highlighters',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['focused-friendly', 'collaborative', 'cozy'],
    visibleObjects: ['open textbooks and notebooks', 'pink and yellow highlighters', 'iced coffees on wooden café table', 'two uniformed study friends', 'grey school cardigan'],
    actions: ['studying together at café', 'highlighting textbook notes', 'preparing for exams with friends'],
    matchKeywordsJp: [
      '勉強会', '試験', '宿題', '教科書', '提出', 'ノート', '喫茶', '相談', '確認', '整理', '休憩',
    ],
    matchKeywordsEn: [
      'study group', 'exam', 'homework', 'textbook', 'notebook', 'highlighter', 'café study',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '夜', '夜景', '改札', '電車', 'カラオケ', '映画', '水族館', '花火', '夏祭り'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'night', 'ticket gate', 'train', 'karaoke', 'movie', 'aquarium', 'firework', 'summer festival'],
  },
  hina_train_sunset: {
    sceneKey: 'hina_train_sunset',
    characterId: 'hina',
    title: 'Golden Sunset Train Window City Skyline',
    setting: 'indoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['serene', 'nostalgic-warm', 'relaxed'],
    visibleObjects: ['commuter train window', 'golden orange sunset Tokyo skyline', 'wired white earphones', 'coral smartphone', 'school bag with bear charms'],
    actions: ['riding sunset train home', 'listening to music by train window', 'watching glowing city skyline'],
    matchKeywordsJp: [
      '夕焼け', '夕日', '夕方', '電車', '各駅', '急行', '路線', '乗換', '乗車', '通勤', '窓際', '帰宅', '音楽',
    ],
    matchKeywordsEn: [
      'sunset train', 'train window', 'commuter train', 'skyline', 'golden hour', 'earphones', 'ride home',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '深夜', 'カラオケ', '映画', '水族館', '弁当', '夏祭り', '文化祭'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'midnight', 'karaoke', 'movie', 'aquarium', 'bento', 'summer festival', 'culture festival'],
  },
  hina_line_sticker: {
    sceneKey: 'hina_line_sticker',
    characterId: 'hina',
    title: 'Picking Cute LINE Sticker in Café',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['warm', 'amused', 'relaxed'],
    visibleObjects: ['coral smartphone in café booth', 'cream melon soda', 'caramel pudding', 'retro kissaten chalkboard menu', 'sunlit window'],
    actions: ['choosing cute LINE sticker to reply', 'smiling at phone message in café', 'resting chin on hand'],
    matchKeywordsJp: [
      '返信', '即レス', '既読', '未読', '通知', 'スタンプ', '絵文字', '顔文字', '喫茶', '居心地', '空間', '寄り道',
    ],
    matchKeywordsEn: [
      'reply', 'sticker', 'emoji', 'read receipt', 'notification', 'kissaten', 'melon soda', 'pudding', 'texting back',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '夜', '夜景', '改札', '電車', '電池切れ', 'カラオケ', '映画', '水族館', '海辺'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'night', 'ticket gate', 'train', 'dead battery', 'karaoke', 'movie', 'aquarium', 'beach'],
  },
  hina_stories_bench: {
    sceneKey: 'hina_stories_bench',
    characterId: 'hina',
    title: 'Checking Stories & Likes on Bench',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['happy', 'energized', 'connected'],
    visibleObjects: ['wooden plaza bench', 'string lights at golden sunset', 'iced boba milk tea', 'boutique shopping bags', 'coral knit hoodie and phone'],
    actions: ['checking likes and stories on phone', 'resting on sunset mall bench', 'scrolling social reactions'],
    matchKeywordsJp: [
      '反応', '投稿', '共有', '注目', '更新', 'ベンチ', '広場', '紙袋', '紅茶', '週末', '人気', '話題',
    ],
    matchKeywordsEn: [
      'likes', 'reactions', 'stories', 'post', 'bench', 'plaza', 'boba', 'shopping bags', 'feed',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '深夜', '改札', '電車', '教室', 'カラオケ', '映画', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'midnight', 'ticket gate', 'train', 'classroom', 'karaoke', 'movie', 'aquarium'],
  },
  hina_filter_check: {
    sceneKey: 'hina_filter_check',
    characterId: 'hina',
    title: 'Swiping Photo Filter Lighting Test',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['playful', 'stylish', 'confident'],
    visibleObjects: ['coral phone with beaded wrist strap', 'golden backlit open-air mall walkway', 'plaid overshirt', 'peace sign pose', 'café terrace lights'],
    actions: ['testing photo filters and lighting', 'posing playfully for camera', 'checking selfie angle'],
    matchKeywordsJp: [
      '加工', '盛れる', '映える', '画質', '撮影', '保存', '私服', '服装', '可愛い', '前髪', '髪型',
    ],
    matchKeywordsEn: [
      'filter', 'editing', 'photogenic', 'lighting', 'pose', 'camera quality', 'selfie angle',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '深夜', '改札', '電車', '教室', 'カラオケ', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'midnight', 'ticket gate', 'train', 'classroom', 'karaoke', 'aquarium'],
  },
  hina_line_walk: {
    sceneKey: 'hina_line_walk',
    characterId: 'hina',
    title: 'Rapid One-Handed LINE Texting Walk',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['breezy', 'multitasking', 'upbeat'],
    visibleObjects: ['coral smartphone held in one hand', 'sunny neighborhood street', 'convenience store storefront', 'school bag with bear charms', 'blue sky'],
    actions: ['texting one-handed while walking', 'rapid thumb-typing on the go', 'heading to meet friends'],
    matchKeywordsJp: [
      '片手', '親指', '携帯', '画面', '歩く', '急ぐ', '遅刻', '予定', '変更', '合流', '地元', '大通り',
    ],
    matchKeywordsEn: [
      'one-handed', 'thumb', 'texting', 'walking', 'mobile phone', 'running late', 'neighborhood street',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', 'カラオケ', '映画', '水族館', '教室', '夏祭り'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'karaoke', 'movie', 'aquarium', 'classroom', 'summer festival'],
  },
  hina_lunch_laugh: {
    sceneKey: 'hina_lunch_laugh',
    characterId: 'hina',
    title: 'Lunchbox Roof-Terrace Laughing Group',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['joyful', 'sunny', 'carefree'],
    visibleObjects: ['open bento box with chopsticks', 'sunny school rooftop terrace', 'chain-link fence and blue sky', 'laughing uniformed friends', 'juice cartons'],
    actions: ['eating homemade bento on rooftop', 'bursting out laughing at lunch break', 'sharing lunch with friends'],
    matchKeywordsJp: [
      '弁当', '昼休み', '昼食', '屋上', '爆笑', '笑い声', '笑顔', '満腹', '美味しい', '仲間', '女子会', '休み時間',
    ],
    matchKeywordsEn: [
      'bento', 'lunchbox', 'lunch break', 'rooftop', 'laughing', 'chopsticks', 'friends eating',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '夕方', '夕焼け', '改札', '電車', 'カラオケ', '映画', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'sunset', 'ticket gate', 'train', 'karaoke', 'movie', 'aquarium'],
  },
  hina_bench_video: {
    sceneKey: 'hina_bench_video',
    characterId: 'hina',
    title: 'Watching Videos on Sunset Plaza Bench',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['absorbed', 'chill', 'happy'],
    visibleObjects: ['coral smartphone held horizontally in both hands', 'iced latte cup on wooden bench', 'glowing plaza trees at dusk', 'crepe and café kiosks', 'coral crossbody bag'],
    actions: ['watching video clip in landscape mode', 'chilling on illuminated sunset bench', 'taking a break with iced latte'],
    matchKeywordsJp: [
      '動画', '画面', '通信', '容量', '履歴', '検索', '流行曲', '新曲', '休憩', '空間', '快適', '気楽',
    ],
    matchKeywordsEn: [
      'video', 'clip', 'landscape', 'watching', 'streaming', 'iced latte', 'plaza bench', 'chill',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '深夜', '改札', '電車', '教室', 'カラオケ', '映画', '水族館', '弁当'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'midnight', 'ticket gate', 'train', 'classroom', 'karaoke', 'movie', 'aquarium', 'bento'],
  },
  hina_desk_circle: {
    sceneKey: 'hina_desk_circle',
    characterId: 'hina',
    title: 'After-School Classroom Desk Chat Circle',
    setting: 'indoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['warm', 'lively', 'bonded'],
    visibleObjects: ['pushed-together classroom desks', 'golden sunset sunlight through tall windows', 'laughing classmates around Hina', 'coral smartphone', 'school chalkboard'],
    actions: ['chatting after school around desks', 'showing phone screen to laughing friends', 'planning after-school hangout'],
    matchKeywordsJp: [
      '放課後', '教室', '部活', '相談', '報告', '共感', '盛り上がる', '冗談', '秘密', '内緒', '噂', '本音', '約束', '居場所', '青春',
    ],
    matchKeywordsEn: [
      'after school', 'classroom', 'desk circle', 'hangout', 'chatting', 'sunset classroom', 'gossip', 'youth',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '夜', '夜景', '深夜', '改札', '電車', 'カラオケ', '映画', '水族館', '海辺'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'night', 'midnight', 'ticket gate', 'train', 'karaoke', 'movie', 'aquarium', 'beach'],
  },
  hina_culture_fest: {
    sceneKey: 'hina_culture_fest',
    characterId: 'hina',
    title: 'Cheering Friends at School Culture Festival',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'autumn',
    mood: ['festive', 'energetic', 'cheering'],
    visibleObjects: ['colorful festival bunting flags', 'student takoyaki and crepe food stalls', 'bunny-clip headband', 'coral smartphone filming', 'crowded school courtyard'],
    actions: ['cheering friends at school culture festival', 'waving at festival courtyard', 'filming campus stalls'],
    matchKeywordsJp: [
      '文化祭', '学園祭', '屋台', '応援', '参加', '歓迎', '賑やか', '拍手', '記念', '思い出', '青春', '元気', '人気者',
    ],
    matchKeywordsEn: [
      'culture festival', 'campus festival', 'food stalls', 'cheering', 'bunting', 'courtyard', 'lively',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '改札', '電車', 'カラオケ', '映画', '水族館', '海辺'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'ticket gate', 'train', 'karaoke', 'movie', 'aquarium', 'beach'],
  },
  hina_walk_home: {
    sceneKey: 'hina_walk_home',
    characterId: 'hina',
    title: 'Walking Home Laughing at Golden Hour',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['radiant', 'warm', 'carefree'],
    visibleObjects: ['golden-hour suburban street', 'two laughing best friends', 'soft-serve ice cream cones', 'vending machines and canal railing', 'long sunset shadows'],
    actions: ['walking home after school laughing', 'eating soft-serve ice cream with besties', 'chatting along golden canal road'],
    matchKeywordsJp: [
      '下校', '帰り道', '寄り道', '解散', '親友', '仲良し', '絆', '信頼', '夕方', '夕日', '思い出', '日常', '幸せ',
    ],
    matchKeywordsEn: [
      'walking home', 'after school', 'golden hour', 'best friends', 'ice cream', 'laughing together', 'way home',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '深夜', '改札', '電車', '教室', 'カラオケ', '映画', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'midnight', 'ticket gate', 'train', 'classroom', 'karaoke', 'movie', 'aquarium'],
  },
  hina_summer_pool: {
    sceneKey: 'hina_summer_pool',
    characterId: 'hina',
    title: 'Summer Waterpark Flamingo Float Selfie',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'summer',
    mood: ['playful', 'radiant', 'carefree-summer'],
    visibleObjects: ['giant pink inflatable flamingo float', 'sparkling turquoise waterpark pool', 'colorful waterslides and palm trees', 'floral summer swimsuit', 'coral smartphone selfie'],
    actions: ['floating on pink flamingo in pool', 'snapping playful summer selfie', 'enjoying sunny summer vacation'],
    matchKeywordsJp: [
      '夏休み', '暑い', '快晴', '青空', '晴れ', '休日', '連休', '最高', '爽やか', '元気', '思い出', '満開', '最高日和',
    ],
    matchKeywordsEn: [
      'summer vacation', 'pool', 'waterpark', 'flamingo', 'swimsuit', 'hot summer', 'waterslide', 'splash', 'holiday',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '秋', '紅葉', '夜', '夜景', '改札', '電車', '教室', '制服', 'カラオケ', '映画'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'autumn', 'maple', 'night', 'ticket gate', 'train', 'classroom', 'uniform', 'karaoke', 'movie'],
  },
  hina_latte_reel: {
    sceneKey: 'hina_latte_reel',
    characterId: 'hina',
    title: 'Filming Short Clip of Swirling Ice Latte',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['playful', 'bright', 'stylish'],
    visibleObjects: ['iced matcha latte glass with swirling milk', 'straw', 'coral smartphone filming horizontally', 'golden pastry on plate', 'sunlit terrace café table', 'shopping bags'],
    actions: ['stirring iced matcha latte with straw', 'filming short drink clip on phone', 'winking playfully at terrace café'],
    matchKeywordsJp: [
      '抹茶', '牛乳', '氷', '甘い', '美味しい', '見た目', '色合い', 'テラス', '喫茶', '動画', '映える', '撮影', '休憩', '軽食', '紙袋',
    ],
    matchKeywordsEn: [
      'matcha', 'iced latte', 'swirling', 'terrace', 'pastry', 'filming', 'short clip', 'cafe', 'drink',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '改札', '電車', '教室', '制服', 'カラオケ', '海辺', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'ticket gate', 'train', 'classroom', 'uniform', 'karaoke', 'beach', 'aquarium'],
  },
  hina_viral_react: {
    sceneKey: 'hina_viral_react',
    characterId: 'hina',
    title: 'Reacting to Viral Trend on Phone Screen',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['excited', 'chatty', 'lively'],
    visibleObjects: ['coral smartphone held with both hands', 'sunlit classroom desks and windows', 'grey cardigan with navy ribbon', 'pastel pencil case', 'open notebook', 'classmate across desk', 'chalkboard'],
    actions: ['reacting to viral trend on phone', 'chatting with classmate at school desk', 'sharing hot topic during break'],
    matchKeywordsJp: [
      '話題', '流行', '流行語', '拡散', '注目', '人気', '最新', '感想', '共感', '噂', '同級生', '休み時間', '教室', '画面', '笑顔',
    ],
    matchKeywordsEn: [
      'viral', 'trend', 'hot topic', 'classroom', 'classmate', 'phone screen', 'desk', 'chatting', 'break',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '改札', '電車', 'カラオケ', '海辺', '水族館', '屋台', '花火'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'ticket gate', 'train', 'karaoke', 'beach', 'aquarium', 'fireworks'],
  },
  hina_morning_mirror: {
    sceneKey: 'hina_morning_mirror',
    characterId: 'hina',
    title: 'Morning Mirror Bangs & Lip Gloss Check',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['fresh', 'focused', 'bright'],
    visibleObjects: ['school washroom mirror', 'tinted lip gloss applicator', 'beige school cardigan', 'school bag with plush bear charm', 'sinks and soap dispensers', 'coral phone on counter'],
    actions: ['fixing airy bangs in mirror', 'applying tinted lip gloss', 'doing quick morning hair check'],
    matchKeywordsJp: [
      '前髪', '髪型', '唇', '化粧', '手鏡', '清潔感', '似合う', '午前', '登校', '制服', '通学鞄', '鍵飾り', '確認', '可愛い',
    ],
    matchKeywordsEn: [
      'bangs', 'mirror', 'lip gloss', 'hair check', 'morning', 'makeup', 'fresh', 'school bag', 'cardigan',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '改札', '電車', 'カラオケ', '海辺', '水族館', '屋台', '花火', '弁当'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'ticket gate', 'train', 'karaoke', 'beach', 'aquarium', 'fireworks', 'bento'],
  },
  hina_shibuya_meetup: {
    sceneKey: 'hina_shibuya_meetup',
    characterId: 'hina',
    title: 'Waiting by Shibuya East Exit Meetup Spot',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['upbeat', 'expectant', 'city-chic'],
    visibleObjects: ['brown sidewalk guardrail', 'sunny city crosswalk', 'department store facade', 'pink-and-cream varsity jacket', 'coral smartphone', 'wristwatch check'],
    actions: ['waiting at Shibuya meetup spot', 'checking watch and phone for friends', 'leaning casually on street guardrail'],
    matchKeywordsJp: [
      '待ち合わせ', '渋谷', '東口', '集合', '合流', '約束', '予定', '場所', '目印', '到着', '時間', '遅刻', '駅前', '都会', '街角', '繁華街', '私服',
    ],
    matchKeywordsEn: [
      'shibuya', 'meetup', 'waiting', 'east exit', 'landmark', 'crosswalk', 'watch', 'downtown', 'city corner',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '深夜', '教室', '制服', 'カラオケ', '海辺', '水族館', '屋台', '花火'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'midnight', 'classroom', 'uniform', 'karaoke', 'beach', 'aquarium', 'fireworks'],
  },
  hina_catch_express: {
    sceneKey: 'hina_catch_express',
    characterId: 'hina',
    title: 'Jogging Playfully to Catch Express Train',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['energetic', 'playful', 'golden-hour'],
    visibleObjects: ['orange-stripe commuter train with open doors', 'sunset Chuo Line platform', 'departure board', 'platform safety gates', 'coral phone', 'beige school cardigan', 'school bag'],
    actions: ['jogging playfully along sunset platform', 'waving while catching express train', 'boarding commuter train at dusk'],
    matchKeywordsJp: [
      '急行', '特急', '各駅', '電車', '駅', '新宿', '路線', '乗換', '乗降', '急ぐ', '走る', '出発', '夕方', '夕日', '余裕', '定期券',
    ],
    matchKeywordsEn: [
      'express train', 'platform', 'jogging', 'dashing', 'commuter train', 'sunset station', 'catch train', 'shinjuku',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '深夜', '教室', 'カラオケ', '海辺', '水族館', '屋台', '花火', '弁当'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'midnight', 'classroom', 'karaoke', 'beach', 'aquarium', 'fireworks', 'bento'],
  },
  hina_map_point: {
    sceneKey: 'hina_map_point',
    characterId: 'hina',
    title: 'Checking Map App Pointing Down Avenue',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['enthusiastic', 'helpful', 'sunny'],
    visibleObjects: ['Harajuku shopping avenue', 'crepe stand and fashion boutiques', 'pink knit cardigan', 'coral smartphone map app', 'pointing hand gesture', 'colorful shop banners'],
    actions: ['checking map app on phone', 'pointing excitedly down Harajuku avenue', 'guiding friends to trending shop'],
    matchKeywordsJp: [
      '案内', '地図', '方向', '近道', '徒歩', '距離', '周辺', '原宿', '大通り', '看板', '検索', '発見', '穴場', '外出', '人通り', '賑やか',
    ],
    matchKeywordsEn: [
      'map app', 'pointing', 'route', 'directions', 'harajuku', 'avenue', 'shortcut', 'guide', 'boutique', 'crepe',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '深夜', '教室', '制服', '電車', 'カラオケ', '海辺', '水族館', '花火'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'midnight', 'classroom', 'uniform', 'train', 'karaoke', 'beach', 'aquarium', 'fireworks'],
  },
  hina_hallway_charger: {
    sceneKey: 'hina_hallway_charger',
    characterId: 'hina',
    title: 'School Hallway Emergency Charger Rescue',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['helpful', 'mischievous', 'energetic'],
    visibleObjects: ['white portable power bank and charging cable', 'flustered friend holding smartphone', 'sunny school hallway lockers and classroom windows', 'beige cardigan', 'coral phone'],
    actions: ['rescuing friend with portable charger in school hallway', 'plugging charging cable into dead phone', 'grinning heroically with power bank'],
    matchKeywordsJp: [
      '電池切れ', '充電', '残量', '節電', '電源', '廊下', '階段', '学校', '親切', '感謝', '安心', '大丈夫', '便利', '友達',
    ],
    matchKeywordsEn: [
      'dead battery', 'power bank', 'charger', 'hallway', 'rescue', 'charging cable', 'corridor', 'lockers', 'helpful',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '改札', '電車', 'カラオケ', '海辺', '水族館', '花火', '屋台'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'ticket gate', 'train', 'karaoke', 'beach', 'aquarium', 'fireworks'],
  },
  hina_bowling_strike: {
    sceneKey: 'hina_bowling_strike',
    characterId: 'hina',
    title: 'Neon Bowling Alley Strike Celebration',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['triumphant', 'hyped', 'party'],
    visibleObjects: ['neon bowling alley lanes and pins', 'overhead digital scoreboards', 'colorful bowling balls in return rack', 'four cheering friends at booth with fries and melon soda', 'peace sign and coral phone'],
    actions: ['celebrating bowling strike with arms raised', 'cheering high score with classmates', 'hanging out at neon bowling alley'],
    matchKeywordsJp: [
      '高得点', '採点', '盛り上がる', '拍手', '手拍子', '仲間', '爆笑', '元気', '挑戦', '週末', '楽しみ', '笑顔満開', '最高',
    ],
    matchKeywordsEn: [
      'bowling', 'strike', 'high score', 'scoreboard', 'neon', 'cheering', 'hyped', 'celebrating', 'friends',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '青空', '晴れ', '改札', '電車', '教室', '海辺', '水族館', '花火', '屋台'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'blue sky', 'sunny', 'ticket gate', 'train', 'classroom', 'beach', 'aquarium', 'fireworks'],
  },
  hina_seaside_train: {
    sceneKey: 'hina_seaside_train',
    characterId: 'hina',
    title: 'Seaside Enoden Train Ocean Window Selfie',
    setting: 'indoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'summer',
    mood: ['breezy', 'radiant', 'vacation'],
    visibleObjects: ['retro green coastal train doors and hanging straps', 'sparkling blue ocean and surfboards outside window', 'green melon soda can', 'coral smartphone selfie', 'knotted peach shirt and denim skirt'],
    actions: ['snapping ocean-window selfie inside coastal train', 'holding cold soda can on seaside train', 'riding scenic Enoden line past the beach'],
    matchKeywordsJp: [
      '路線', '電車', '出発', '快晴', '青空', '晴れ', '爽やか', '快適', '気分', '休日', '連休', '外出', '最高日和', '充実',
    ],
    matchKeywordsEn: [
      'seaside train', 'ocean window', 'coastal line', 'enoden', 'surfboards', 'soda can', 'train ride', 'sunny sea',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '秋', '紅葉', '夜', '夜景', '深夜', '教室', '制服', 'カラオケ', '花火'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'autumn', 'maple', 'night', 'midnight', 'classroom', 'uniform', 'karaoke', 'fireworks'],
  },
  hina_beach_watermelon: {
    sceneKey: 'hina_beach_watermelon',
    characterId: 'hina',
    title: 'Sunny Beach Watermelon Selfie With Friends',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'summer',
    mood: ['joyful', 'sun-drenched', 'carefree'],
    visibleObjects: ['bitten red watermelon slice', 'blue ice cooler box', 'sandy summer beach and turquoise waves', 'beach umbrellas and colorful beach ball', 'coral smartphone selfie', 'two smiling friends'],
    actions: ['eating watermelon on sunny beach', 'taking winking beach selfie with friends', 'relaxing by the ocean waves'],
    matchKeywordsJp: [
      '海辺', '夏休み', '暑い', '快晴', '青空', '晴れ', '氷', '美味しい', '笑顔', '陽気', '思い出', '親友', '最高', '爽やか',
    ],
    matchKeywordsEn: [
      'beach', 'watermelon', 'ocean waves', 'sand', 'cooler', 'beach ball', 'summer', 'umbrella', 'seaside',
    ],
    forbiddenKeywordsJp: ['雨', '雪', '冬', '秋', '紅葉', '夜', '夜景', '深夜', '改札', '電車', '教室', '制服', 'カラオケ', '映画'],
    forbiddenKeywordsEn: ['rain', 'snow', 'winter', 'autumn', 'maple', 'night', 'midnight', 'ticket gate', 'train', 'classroom', 'uniform', 'karaoke', 'movie'],
  },
  hina_purikura_booth: {
    sceneKey: 'hina_purikura_booth',
    characterId: 'hina',
    title: 'Purikura Photo Booth Group Selfie',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['playful', 'cheeky', 'energetic'],
    visibleObjects: ['pastel neon purikura photo booth', 'touchscreen sticker kiosk', 'pink booth curtain', 'digital stamp poster wall', 'peace sign and winking tongue-out pose', 'three friends including plushie'],
    actions: ['taking purikura group photo with friends', 'winking with peace sign inside photo booth', 'making silly commemorative snapshots'],
    matchKeywordsJp: [
      '記念', '記録', '盛れる', '写真集', '絵文字', '顔文字', '保存', '共有', '仲良し', '女子会', '爆笑', '冗談', '青春', '可愛い',
    ],
    matchKeywordsEn: [
      'purikura', 'photo booth', 'stickers', 'group photo', 'commemorative', 'peace sign', 'plushie', 'kiosk',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '青空', '海辺', '改札', '電車', '教室', '花火', '屋台', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'blue sky', 'beach', 'ticket gate', 'train', 'classroom', 'fireworks', 'aquarium'],
  },
  hina_matsuri_fireworks: {
    sceneKey: 'hina_matsuri_fireworks',
    characterId: 'hina',
    title: 'Summer Festival Yukata & Fireworks Selfie',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'night',
    season: 'summer',
    mood: ['festive', 'magical', 'joyful'],
    visibleObjects: ['bursting colorful night fireworks', 'glowing festival paper lanterns', 'festive food stalls', 'floral navy-and-coral yukata', 'red candied strawberry skewer', 'coral smartphone selfie'],
    actions: ['taking fireworks selfie in summer yukata', 'holding candied strawberries along festival stalls', 'enjoying lively summer matsuri night'],
    matchKeywordsJp: [
      '屋台', '夏祭り', '花火', '今夜', '夜景', '苺', '甘い', '賑やか', '思い出', '素敵', '季節', '浴衣', '記念', '感動',
    ],
    matchKeywordsEn: [
      'festival stalls', 'summer festival', 'matsuri', 'fireworks', 'yukata', 'lanterns', 'candied strawberry', 'night sky',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '春', '桜', '午前', '青空', '改札', '電車', '教室', '制服', 'カラオケ', '水族館'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'spring', 'sakura', 'morning', 'blue sky', 'ticket gate', 'train', 'classroom', 'uniform', 'karaoke', 'aquarium'],
  },
  hina_konbini_icecream: {
    sceneKey: 'hina_konbini_icecream',
    characterId: 'hina',
    title: 'After-School Konbini Soft-Serve Hangout',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'summer',
    mood: ['relaxed', 'cheerful', 'everyday'],
    visibleObjects: ['Lawson convenience store storefront', 'swirled soft-serve ice cream cone', 'popsicles', 'bottled green tea and bicycles', 'vending machines', 'two uniformed friends sitting on curb'],
    actions: ['hanging out outside konbini eating soft-serve ice cream', 'making a spontaneous after-school stop', 'chatting on sunny sidewalk curb with friends'],
    matchKeywordsJp: [
      '寄り道', '菓子', '甘い', '美味しい', '持ち帰り', '午後', '帰り道', '放課後', '地元', '仲良し', '気楽', '日常', '友達',
    ],
    matchKeywordsEn: [
      'konbini', 'convenience store', 'soft-serve', 'ice cream', 'popsicle', 'after-school stop', 'curb', 'bicycles', 'hangout',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '夜', '夜景', '深夜', '改札', '電車', '教室', 'カラオケ', '海辺', '水族館', '花火'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'night', 'midnight', 'ticket gate', 'train', 'classroom', 'karaoke', 'beach', 'aquarium', 'fireworks'],
  },
  hina_aquarium_jellyfish: {
    sceneKey: 'hina_aquarium_jellyfish',
    characterId: 'hina',
    title: 'Puffed-Cheek Jellyfish Tank Photo With Bestie',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['dreamy', 'playful', 'luminous'],
    visibleObjects: ['glowing blue cylindrical jellyfish tank', 'luminous floating jellyfish', 'mirror-like glass reflection', 'coral smartphone camera', 'lavender cardigan', 'smiling best friend'],
    actions: ['photographing glowing jellyfish tank', 'puffing cheeks playfully at aquarium glass', 'exploring dim neon aquarium with best friend'],
    matchKeywordsJp: [
      '撮影', '画質', '保存', '水族館', '親友', '空間', '雰囲気', '素敵', '可愛い', '感動', '発見', '経験', '思い出',
    ],
    matchKeywordsEn: [
      'jellyfish', 'aquarium', 'photographing', 'tank', 'glowing blue', 'reflection', 'best friend', 'camera',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '青空', '晴れ', '改札', '電車', '教室', '制服', 'カラオケ', '花火', '屋台'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'blue sky', 'sunny', 'ticket gate', 'train', 'classroom', 'uniform', 'karaoke', 'fireworks'],
  },
  hina_rooftop_fan: {
    sceneKey: 'hina_rooftop_fan',
    characterId: 'hina',
    title: 'Sunset Rooftop Handheld Fan & Ramune Hangout',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'summer',
    mood: ['breezy', 'nostalgic', 'warm'],
    visibleObjects: ['white handheld portable mini fan', 'golden sunset rooftop skyline and passing train', 'picnic mat with fried chicken and blue ramune soda bottles', 'coral smartphone selfie', 'three laughing friends'],
    actions: ['cooling off with handheld mini fan on sunset rooftop', 'sharing fried chicken and ramune on rooftop mat', 'snapping golden-hour rooftop selfie'],
    matchKeywordsJp: [
      '屋上', '涼しい', '夕方', '夕焼け', '夕日', '仲間', '笑い声', '居場所', '青春', '放課後', '軽食', '休憩', '幸せ',
    ],
    matchKeywordsEn: [
      'rooftop', 'handheld fan', 'ramune', 'sunset', 'picnic mat', 'fried chicken', 'breeze', 'cooling off', 'skyline',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '深夜', '改札', '教室', 'カラオケ', '海辺', '水族館', '花火'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'midnight', 'ticket gate', 'classroom', 'karaoke', 'beach', 'aquarium', 'fireworks'],
  },
  hina_batting_cage: {
    sceneKey: 'hina_batting_cage',
    characterId: 'hina',
    title: 'Sunset Batting Cage Peace-Sign Pose',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['sporty', 'confident', 'radiant'],
    visibleObjects: ['silver aluminum baseball bat on shoulder', 'backwards black cap', 'green batting cage netting and scoreboard', 'pitching ball dispenser', 'three cheering friends behind fence', 'school bag and coral phone on bench'],
    actions: ['posing with baseball bat and peace sign at sunset', 'getting cheered on by friends at batting center', 'enjoying sporty after-school hangout'],
    matchKeywordsJp: [
      '応援', '挑戦', '部活', '青春', '元気', '元気印', '格好良い', '前向き', '夕方', '夕日', '仲間', '拍手', '人気者', '笑顔',
    ],
    matchKeywordsEn: [
      'batting cage', 'baseball bat', 'cheering', 'scoreboard', 'sunset', 'cap', 'peace sign', 'sporty', 'challenge',
    ],
    forbiddenKeywordsJp: ['雨', '傘', '雪', '冬', '深夜', '改札', '電車', '教室', 'カラオケ', '海辺', '水族館', '花火', '屋台'],
    forbiddenKeywordsEn: ['rain', 'umbrella', 'snow', 'winter', 'midnight', 'ticket gate', 'train', 'classroom', 'karaoke', 'beach', 'aquarium', 'fireworks'],
  },

  // =========================================================================
  // SHIORI (43 Generated Scenes)
  // =========================================================================
  shiori_pc: {
    sceneKey: 'shiori_pc',
    characterId: 'shiori',
    title: '2 AM Desktop PC · VN & Math Session',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['focused', 'cozy-nocturnal', 'absorbed'],
    visibleObjects: ['desktop PC', 'glowing monitor', 'keyboard', 'mouse', 'dark bedroom desk', 'late-night screen'],
    actions: ['using PC at 2 AM', 'reading visual novel', 'calculating on desktop'],
    matchKeywordsJp: [
      '画面', '表示', '解像度', '輝度', '電源', '起動', '再起動', '終了', '強制終了',
      '動作', '処理', '速度', '設定', '入力', '検索', '検', '索', '削除', '削', '更新', '更',
      '深夜', '真夜中', '徹夜', '夜更かし', '昼夜逆転', '確率', '計算', '分岐', '選択肢', '既読', '未読',
    ],
    matchKeywordsEn: [
      'pc', 'computer', 'monitor', 'screen', 'boot', 'reboot', 'power', 'process',
      'speed', 'search', 'delete', 'update', 'late night', 'midnight', 'visual novel', 'route',
    ],
    forbiddenKeywordsJp: ['外出', '日差し', '眩しい', '公園', '雨', '古本', '書店', 'レジ', '自販機', '黒板', '星'],
    forbiddenKeywordsEn: ['going out', 'sunlight', 'blinding', 'park', 'rain', 'bookshop', 'checkout', 'vending machine', 'chalkboard', 'stars'],
  },
  shiori_bookoff: {
    sceneKey: 'shiori_bookoff',
    characterId: 'shiori',
    title: 'Secondhand Manga & Retro Game Hunt',
    setting: 'shop',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['treasure-hunter', 'quietly-thrilled', 'nostalgic'],
    visibleObjects: ['used bookstore shelves', 'secondhand manga', 'retro game boxes', 'glasses', 'paperbacks'],
    actions: ['hunting secondhand books', 'browsing used shelves', 'finding rare edition'],
    matchKeywordsJp: [
      '古本', '古書店', '中古', '新品', '絶版', '初版', '限定版', '通常版', '特装版',
      '帯付き', '美品', '傷あり', '掘り出し物', '掘', '在庫', '庫', '漫画', '漫', '雑誌', '誌',
      '購入', '購', '陳列', '陳', '本', '棚', '版',
    ],
    matchKeywordsEn: [
      'secondhand', 'used book', 'bookstore', 'out of print', 'first edition', 'limited edition',
      'obi', 'mint condition', 'manga', 'magazine', 'inventory', 'stock', 'rare find', 'shelf',
    ],
    forbiddenKeywordsJp: ['雨', '深夜', 'カップ麺', '黒板', '公園', '星', '配線', '換気', '自販機'],
    forbiddenKeywordsEn: ['rain', 'midnight', 'cup noodle', 'chalkboard', 'park', 'star', 'cable', 'ventilation', 'vending'],
  },
  shiori_girly: {
    sceneKey: 'shiori_girly',
    characterId: 'shiori',
    title: 'Self-Conscious Daytime Outing',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['shy', 'self-conscious', 'flustered', 'brave-attempt'],
    visibleObjects: ['daytime street', 'feminine casual outfit', 'bright sunlight', 'shoulder bag', 'nervous posture'],
    actions: ['walking outside in daytime', 'feeling self-conscious', 'braving daylight'],
    matchKeywordsJp: [
      '外出', '日中', '日差し', '眩しい', '服装', '勝負服', '普段着', '薄', '丈', '掛',
      '俯', '視線', '人混み', '挙動', '吃', '緊張', '避', '恥ずかし', '歩', '街', '道',
    ],
    matchKeywordsEn: [
      'going out', 'outing', 'daytime', 'sunlight', 'blinding', 'outfit', 'clothes',
      'shy', 'nervous', 'look down', 'stammer', 'avoid', 'daylight', 'street',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '星', '黒板', 'カップ麺', '配線', '自販機', '図書館', '古本'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'star', 'chalkboard', 'cup noodle', 'cable', 'vending', 'library', 'bookshop'],
  },
  shiori_konbini: {
    sceneKey: 'shiori_konbini',
    characterId: 'shiori',
    title: '3 AM Konbini Instant Noodle Run',
    setting: 'shop',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['sleepy', 'stealthy', 'midnight-errand'],
    visibleObjects: ['fluorescent konbini aisle', 'instant noodles', 'snacks', 'glasses', 'hoodie', '3 AM store'],
    actions: ['midnight convenience store run', 'picking cup noodles', 'avoiding people'],
    matchKeywordsJp: [
      '深夜', '真夜中', '即席', '即', '栄養', '養', '陳列', '陳', '蛍光', '蛍', '備蓄', '蓄',
      '買い物', '購入', '店', '眠', '睡眠不足', '寝不足', '隈', '避', '遭遇', '遭',
    ],
    matchKeywordsEn: [
      'konbini', 'convenience store', 'instant', '3 am', 'midnight', 'fluorescent',
      'display shelf', 'stockpile', 'nutrition', 'sleepy', 'errand',
    ],
    forbiddenKeywordsJp: ['日差し', '眩しい', '公園', '星', '黒板', '雨', '図書館', '古本', '鏡'],
    forbiddenKeywordsEn: ['sunlight', 'blinding', 'park', 'star', 'chalkboard', 'rain', 'library', 'bookshop', 'mirror'],
  },
  shiori_dual_proofs: {
    sceneKey: 'shiori_dual_proofs',
    characterId: 'shiori',
    title: 'Dual-Monitor Late-Night Coding & Proofs',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['brilliant', 'deep-focus', 'analytical', 'nocturnal'],
    visibleObjects: ['dual monitors', 'math equations', 'code window', 'game window', 'desk', 'midnight glow'],
    actions: ['multitasking on dual screens', 'coding & proving formulas', 'analyzing data'],
    matchKeywordsJp: [
      '画面', '表示', '並列', '演算', '数式', '解析', '検証', '処理',
      '速度', '動作', '管理', '効率', '最適化', '深夜', '徹夜', '情報', '資料',
    ],
    matchKeywordsEn: [
      'dual monitor', 'screen', 'display', 'formula', 'coding', 'analyze', 'verify',
      'processing', 'matrix', 'queue', 'data', 'multitask',
    ],
    forbiddenKeywordsJp: ['外出', '公園', '雨', '古本', 'レジ', '自販機', 'カップ麺', '鏡', '星'],
    forbiddenKeywordsEn: ['outing', 'park', 'rain', 'bookshop', 'checkout', 'vending', 'cup noodle', 'mirror', 'star'],
  },
  shiori_snes_boss: {
    sceneKey: 'shiori_snes_boss',
    characterId: 'shiori',
    title: 'SNES Retro RPG Boss Fight on Desk',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['intense', 'gamer-focus', 'retro-nostalgia'],
    visibleObjects: ['retro game console', 'controller', 'RPG boss screen', 'desk monitor', 'dark room'],
    actions: ['fighting RPG boss', 'saving game', 'playing retro console'],
    matchKeywordsJp: [
      '保存', '保', '据置', '据', '携帯', '携', '旧型', '旧', '周回', '周', '実績', '績',
      '達成', '達', '詰み', '詰', '展開', '展', '属性', '属', '分岐', '岐', '選択肢', '択',
      '肢', '攻略', '勝', '負', '挑戦', '深夜',
    ],
    matchKeywordsEn: [
      'save', 'retro', 'console', 'boss', 'rpg', 'game', 'loop', 'achievement',
      'softlock', 'branch', 'choice', 'attribute', 'controller', 'route',
    ],
    forbiddenKeywordsJp: ['外出', '公園', '雨', '古本', 'レジ', '自販機', '黒板', '鏡', '図書館'],
    forbiddenKeywordsEn: ['outing', 'park', 'rain', 'bookshop', 'checkout', 'vending', 'chalkboard', 'mirror', 'library'],
  },
  shiori_akiba_case: {
    sceneKey: 'shiori_akiba_case',
    characterId: 'shiori',
    title: 'Akihabara Retro Cartridge Glass Case',
    setting: 'shop',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['sparkling-eyed', 'amazed', 'collector-joy'],
    visibleObjects: ['glass display case', 'retro game cartridges', 'neon Akihabara shop', 'price stickers', 'glasses'],
    actions: ['staring into glass case', 'spotting rare cartridge', 'Akihabara hunt'],
    matchKeywordsJp: [
      '絶版', '限定版', '特装版', '旧型', '旧', '中古', '美品', '価格', '価', '値', '希少',
      '珍', '在庫', '庫', '陳列', '陳', '専門', '専', '掘り出し物', '掘', '名作', '推し', '推', '沼',
    ],
    matchKeywordsEn: [
      'akihabara', 'cartridge', 'glass case', 'out of print', 'rare', 'collector',
      'limited', 'retro', 'price', 'value', 'specialty', 'obsession',
    ],
    forbiddenKeywordsJp: ['雨', '深夜', 'カップ麺', '公園', '星', '黒板', '換気', '自販機', '鏡'],
    forbiddenKeywordsEn: ['rain', 'midnight', 'cup noodle', 'park', 'star', 'chalkboard', 'ventilation', 'vending', 'mirror'],
  },
  shiori_tensai_notes: {
    sceneKey: 'shiori_tensai_notes',
    characterId: 'shiori',
    title: 'Notebook Full of Probability Proofs',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['effortless-genius', 'calm', 'analytical'],
    visibleObjects: ['open notebook', 'probability formulas', 'pen', 'desk lamp', 'handwritten proofs'],
    actions: ['writing math proofs', 'solving probability', 'analyzing logic'],
    matchKeywordsJp: [
      '確率', '率', '確', '統計', '計算', '暗算', '演算', '算', '数式', '公式', '定理',
      '証明', '仮説', '仮', '解析', '析', '条件', '条', '件', '矛盾', '矛', '論理', '基準',
      '基', '原則', '原', '法則', '予測', '測', '範囲', '範', '優秀', '秀', '等', '均衡', '均', '衡',
    ],
    matchKeywordsEn: [
      'probability', 'statistics', 'calculation', 'formula', 'theorem', 'proof',
      'hypothesis', 'analysis', 'condition', 'contradiction', 'logic', 'notebook', 'math',
    ],
    forbiddenKeywordsJp: ['雨', '外出', '公園', 'レジ', '自販機', 'カップ麺', '古本', '鏡', '星'],
    forbiddenKeywordsEn: ['rain', 'outing', 'park', 'checkout', 'vending', 'cup noodle', 'bookshop', 'mirror', 'star'],
  },
  shiori_chalkboard: {
    sceneKey: 'shiori_chalkboard',
    characterId: 'shiori',
    title: 'Chalkboard Secretly Solved After Hours',
    setting: 'classroom',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['quietly-brilliant', 'sheepish', 'sunset-glow'],
    visibleObjects: ['green chalkboard', 'chalk equations', 'empty sunset classroom', 'glasses', 'chalk'],
    actions: ['fixing proof on chalkboard', 'writing math after hours', 'glancing back shyly'],
    matchKeywordsJp: [
      '証明', '数式', '公式', '定理', '問題', '解答', '解', '計算', '論理', '矛盾', '仮説',
      '科学', '科', '摩擦', '摩', '擦', '物理', '実験', '検証', '黒板', '教室', '放課後', '夕方',
    ],
    matchKeywordsEn: [
      'chalkboard', 'proof', 'equation', 'formula', 'theorem', 'solve', 'classroom',
      'science', 'friction', 'physics', 'sunset', 'after hours',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '星', 'カップ麺', 'レジ', '自販機', '古本', '配線', '鏡'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'star', 'cup noodle', 'checkout', 'vending', 'bookshop', 'cable', 'mirror'],
  },
  shiori_kettle_cup: {
    sceneKey: 'shiori_kettle_cup',
    characterId: 'shiori',
    title: 'Pouring Kettle Water into Cup Noodles',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['cozy-midnight', 'hungry', 'relaxed'],
    visibleObjects: ['electric kettle', 'cup noodles', 'rising steam', 'midnight desk', 'dark room'],
    actions: ['pouring hot water', 'making midnight ramen', 'waiting for cup noodles'],
    matchKeywordsJp: [
      '深夜', '真夜中', '夜食', '即席', '即', '麺', 'お湯', '湯', '沸', '注', '腹',
      '空腹', '栄養', '養', '眠', '寝不足', '徹夜', '部屋', '緩',
    ],
    matchKeywordsEn: [
      'kettle', 'cup noodle', 'instant noodle', 'hot water', 'midnight snack', 'hungry',
      'steam', 'pour', 'late night', 'ramen',
    ],
    forbiddenKeywordsJp: ['外出', '日差し', '公園', '星', '黒板', '雨', '古本', 'レジ', '鏡'],
    forbiddenKeywordsEn: ['outing', 'sunlight', 'park', 'star', 'chalkboard', 'rain', 'bookshop', 'checkout', 'mirror'],
  },
  shiori_style2_mirror: {
    sceneKey: 'shiori_style2_mirror',
    characterId: 'shiori',
    title: 'Nervous Mirror Check in Style 2 Outfit',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['nervous', 'cute-flustered', 'uncertain'],
    visibleObjects: ['full-length mirror', 'feminine outfit', 'cardigan', 'skirt', 'bedroom', 'hair clip'],
    actions: ['checking reflection in mirror', 'trying on cute outfit', 'getting ready to go out'],
    matchKeywordsJp: [
      '外出', '服装', '着替え', '替', '普段着', '勝負服', '肩出し', '薄', '丈', '似合',
      '鏡', '癖', '寝癖', '隈', '裸眼', '裸', '眼鏡', '留', '缶', '緊張', '劣等', '羨', '葛藤',
    ],
    matchKeywordsEn: [
      'mirror', 'outfit', 'clothes', 'change clothes', 'cardigan', 'skirt', 'bedhead',
      'naked eye', 'glasses', 'clip', 'nervous', 'going out', 'check reflection',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '星', '黒板', 'カップ麺', 'レジ', '自販機', '古本', '配線'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'star', 'chalkboard', 'cup noodle', 'checkout', 'vending', 'bookshop', 'cable'],
  },
  shiori_bargain_bin: {
    sceneKey: 'shiori_bargain_bin',
    characterId: 'shiori',
    title: 'Flipping Through ¥100 Bargain Bin Manga',
    setting: 'shop',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['delighted', 'thrifty', 'absorbed'],
    visibleObjects: ['¥100 bargain bin', 'price tags', 'stacked used manga', 'secondhand bookshop', 'glasses'],
    actions: ['digging through bargain bin', 'checking ¥100 price tag', 'hunting treasure'],
    matchKeywordsJp: [
      '値札', '値', '価格', '価', '額', '古本', '中古', '傷あり', '掘り出し物', '掘',
      '漫画', '漫', '積', '積み', '一般', '般', '購入', '購', 'お得', '安',
    ],
    matchKeywordsEn: [
      'price tag', 'bargain', '100 yen', 'discount', 'used manga', 'secondhand',
      'digging', 'value', 'price', 'pile', 'purchase',
    ],
    forbiddenKeywordsJp: ['雨', '深夜', 'カップ麺', '公園', '星', '黒板', '配線', '鏡', '換気'],
    forbiddenKeywordsEn: ['rain', 'midnight', 'cup noodle', 'park', 'star', 'chalkboard', 'cable', 'mirror', 'ventilation'],
  },
  shiori_library_stack: {
    sceneKey: 'shiori_library_stack',
    characterId: 'shiori',
    title: 'Library Corner Stacked with Physics Texts',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['quiet', 'scholarly', 'engrossed'],
    visibleObjects: ['tall stacks of physics books', 'library table', 'quiet bookshelves', 'daylight window', 'glasses'],
    actions: ['reading physics texts', 'researching in quiet library', 'stacking reference books'],
    matchKeywordsJp: [
      '物理', '科学', '科', '理論', '定理', '検証', '実験', '解析', '知識', '識', '資料',
      '資', '詳', '網羅', '網', '羅', '専門', '専', '読書', '図書館', '本', '棚', '静か',
    ],
    matchKeywordsEn: [
      'library', 'physics', 'science', 'textbook', 'research', 'knowledge', 'detailed',
      'exhaustive', 'reference', 'study', 'quiet', 'bookshelf',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '星', 'カップ麺', 'レジ', '自販機', '配線', '鏡', '公園'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'star', 'cup noodle', 'checkout', 'vending', 'cable', 'mirror', 'park'],
  },
  shiori_self_checkout: {
    sceneKey: 'shiori_self_checkout',
    characterId: 'shiori',
    title: 'Self-Checkout Machine Victory Sigh',
    setting: 'shop',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['relieved', 'introvert-victory', 'quiet-triumph'],
    visibleObjects: ['self-checkout kiosk', 'barcode scanner', 'shopping bag', 'touchscreen', 'night store'],
    actions: ['scanning items silently', 'completing self-checkout', 'sighing in relief'],
    matchKeywordsJp: [
      '会計', '無人', 'レジ', '支払', '購入', '購', '金額', '額', '賃', '確認', '認',
      '操作', '操', '安堵', '堵', '省', '避', '深夜', 'コンビニ', '袋', '済',
    ],
    matchKeywordsEn: [
      'self-checkout', 'checkout', 'register', 'payment', 'scan', 'relief',
      'no talking', 'introvert', 'amount', 'confirm', 'shop',
    ],
    forbiddenKeywordsJp: ['雨', '公園', '星', '黒板', '古本', '図書館', 'カップ麺', '配線', '鏡'],
    forbiddenKeywordsEn: ['rain', 'park', 'star', 'chalkboard', 'bookshop', 'library', 'cup noodle', 'cable', 'mirror'],
  },
  shiori_vending_glow: {
    sceneKey: 'shiori_vending_glow',
    characterId: 'shiori',
    title: 'Vending Machine Glow on Empty Night Road',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'night',
    season: 'any',
    mood: ['calm', 'solitary', 'peaceful-night'],
    visibleObjects: ['glowing vending machine', 'empty quiet night street', 'canned drinks', 'dark sky', 'glasses'],
    actions: ['buying canned drink at night', 'standing in soft machine glow', 'night walk'],
    matchKeywordsJp: [
      '自販機', '自動販売機', '販', '夜', '深夜', '真夜中', '道', '静か', '光', '温', '冷',
      '缶', '硬貨', '飲', '散歩', 'ひとり', '安堵', '堵', '往復', '往',
    ],
    matchKeywordsEn: [
      'vending machine', 'night road', 'glowing', 'empty street', 'can', 'drink',
      'quiet night', 'calming', 'solitary',
    ],
    forbiddenKeywordsJp: ['日差し', '眩しい', '昼', '雨', '黒板', '古本', '図書館', 'カップ麺', '配線'],
    forbiddenKeywordsEn: ['sunlight', 'blinding', 'daytime', 'rain', 'chalkboard', 'bookshop', 'library', 'cup noodle', 'cable'],
  },
  shiori_park_bench: {
    sceneKey: 'shiori_park_bench',
    characterId: 'shiori',
    title: 'Quiet Park Bench Catching Breath Alone',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['relieved', 'tired-peaceful', 'decompression'],
    visibleObjects: ['park bench', 'sunset trees', 'quiet park path', 'bag on lap', 'warm golden dusk'],
    actions: ['taking a deep breath', 'resting on bench', 'decompressing after outing'],
    matchKeywordsJp: [
      '深呼吸', '呼吸', '公園', 'ベンチ', '休憩', '疲', '憊', '倦怠', '倦', '怠', '安堵',
      '堵', '落ち着', '夕方', '夕暮れ', '風', '木', '外出', '帰り道', '静か', '緩',
    ],
    matchKeywordsEn: [
      'deep breath', 'park', 'bench', 'rest', 'exhausted', 'weary', 'relief',
      'calm down', 'sunset', 'quiet', 'decompress',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '星', '黒板', '古本', 'レジ', 'カップ麺', '配線', '鏡'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'star', 'chalkboard', 'bookshop', 'checkout', 'cup noodle', 'cable', 'mirror'],
  },
  shiori_cables: {
    sceneKey: 'shiori_cables',
    characterId: 'shiori',
    title: 'Untangling Power Strip & Cables',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['perplexed', 'determined', 'tech-nerdy'],
    visibleObjects: ['tangled power cables', 'power strip', 'plugs', 'PC desk floor', 'adapters'],
    actions: ['untangling wiring', 'checking power plugs', 'organizing PC cables'],
    matchKeywordsJp: [
      '配線', '線', '電源', '源', '接続', '接', '故障', '故', '障', '修理', '修', '交換',
      '換', '設置', '置', '埃', '片付け', '片', '整理', '機器', '充電', '負荷', '荷',
    ],
    matchKeywordsEn: [
      'wiring', 'cable', 'cord', 'power strip', 'plug', 'connect', 'repair', 'swap',
      'install', 'dust', 'tidy', 'hardware', 'power source',
    ],
    forbiddenKeywordsJp: ['外出', '雨', '公園', '星', '黒板', '古本', 'レジ', 'カップ麺', '鏡'],
    forbiddenKeywordsEn: ['outing', 'rain', 'park', 'star', 'chalkboard', 'bookshop', 'checkout', 'cup noodle', 'mirror'],
  },
  shiori_boxset: {
    sceneKey: 'shiori_boxset',
    characterId: 'shiori',
    title: 'Hugging Full Used Manga Box Set',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['blissful', 'proud-collector', 'beaming'],
    visibleObjects: ['complete manga box set', 'stacked volumes', 'daylight street', 'glasses', 'heavy bundle'],
    actions: ['hugging full manga set', 'carrying heavy books happily', 'completing collection'],
    matchKeywordsJp: [
      '全巻', '巻', '漫画', '漫', '古本', '中古', '限定版', '特装版', '帯付き', '美品',
      '揃', '収集', '積', '重', '荷物', '荷', '達成', '達', '推し', '推', '萌', '宝',
    ],
    matchKeywordsEn: [
      'complete set', 'box set', 'volumes', 'manga', 'heavy', 'collection', 'haul',
      'achieve', 'used books', 'bundle', 'treasure',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '星', '黒板', 'レジ', 'カップ麺', '配線', '鏡', '換気'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'star', 'chalkboard', 'checkout', 'cup noodle', 'cable', 'mirror', 'ventilation'],
  },
  shiori_stargaze: {
    sceneKey: 'shiori_stargaze',
    characterId: 'shiori',
    title: 'Quiet Rooftop Stargazing & Astronomy Math',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'night',
    season: 'any',
    mood: ['contemplative', 'wonder', 'serene-genius'],
    visibleObjects: ['starry night sky', 'constellations', 'rooftop railing', 'city horizon', 'glasses'],
    actions: ['stargazing on rooftop', 'calculating star angles', 'looking up at night sky'],
    matchKeywordsJp: [
      '角度', '星', '夜空', '空', '月', '天文', '宇宙', '計算', '観測', '観', '測',
      '距離', '距', '離', '幾何', '光', '夜', '静か', '屋上', '風',
    ],
    matchKeywordsEn: [
      'star', 'angle', 'stargaze', 'night sky', 'astronomy', 'constellation', 'rooftop',
      'measure', 'distance', 'observe', 'moon',
    ],
    forbiddenKeywordsJp: ['雨', '昼', '日差し', '眩しい', 'カップ麺', '古本', 'レジ', '黒板', '配線'],
    forbiddenKeywordsEn: ['rain', 'daytime', 'sunlight', 'blinding', 'cup noodle', 'bookshop', 'checkout', 'chalkboard', 'cable'],
  },
  shiori_3min_wait: {
    sceneKey: 'shiori_3min_wait',
    characterId: 'shiori',
    title: 'Waiting 3 Minutes Staring at Lid',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['impatient-cute', 'hungry', 'sleepy-focused'],
    visibleObjects: ['sealed cup noodle lid', 'wooden chopsticks', 'timer', 'midnight desk', 'hungry gaze'],
    actions: ['waiting three minutes', 'staring at noodle cup', 'counting seconds'],
    matchKeywordsJp: [
      '三分', '分', '秒', '時間', '待', '遅延', '延', '即席', '即', '麺', '腹', '空腹',
      '深夜', '真夜中', '夜食', '短', '測', '忍耐',
    ],
    matchKeywordsEn: [
      'three minutes', '3 minutes', 'wait', 'timer', 'lid', 'cup noodle', 'hungry',
      'delay', 'short time', 'midnight',
    ],
    forbiddenKeywordsJp: ['外出', '雨', '公園', '星', '黒板', '古本', 'レジ', '配線', '鏡'],
    forbiddenKeywordsEn: ['outing', 'rain', 'park', 'star', 'chalkboard', 'bookshop', 'checkout', 'cable', 'mirror'],
  },
  shiori_compliment_blush: {
    sceneKey: 'shiori_compliment_blush',
    characterId: 'shiori',
    title: 'Hiding Blush After Getting Complimented',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['flustered', 'blushing', 'shyly-happy'],
    visibleObjects: ['sunset river bridge', 'hand covering blushing face', 'cardigan', 'warm orange sky'],
    actions: ['hiding deep blush', 'reacting to compliment', 'getting flustered'],
    matchKeywordsJp: [
      '褒め言葉', '褒', '揺', '照', '恥', '顔', '赤', '動揺', '吃', '挙動', '優し',
      '噂', '遭遇', '遇', '夕焼け', '夕方', '橋', '川', '可愛', '似合', '服装',
    ],
    matchKeywordsEn: [
      'compliment', 'praise', 'blush', 'flustered', 'shy', 'embarrassed', 'sway',
      'sunset', 'bridge', 'encounter', 'cute',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '星', '黒板', '古本', 'レジ', 'カップ麺', '配線', '図書館'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'star', 'chalkboard', 'bookshop', 'checkout', 'cup noodle', 'cable', 'library'],
  },
  shiori_rain_blinds: {
    sceneKey: 'shiori_rain_blinds',
    characterId: 'shiori',
    title: 'Dark Room Blinds Rain on Monitor',
    setting: 'indoors',
    weather: 'rain',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['cozy', 'tranquil', 'sheltered', 'introverted-bliss'],
    visibleObjects: ['window blinds', 'raindrops on glass', 'dim bedroom', 'glowing monitor', 'shut-in sanctuary'],
    actions: ['listening to rain', 'staying indoors safely', 'relaxing behind blinds'],
    matchKeywordsJp: [
      '雨音', '雨', '遮光', '遮', '窓', '部屋', '籠', '引きこもり', '静か', '落ち着',
      '暗', '画面', '低', '省エネ', '省', '睡眠', '睡', '居眠り', '仮眠', '天候',
    ],
    matchKeywordsEn: [
      'rain', 'raindrop', 'sound of rain', 'blinds', 'block out light', 'shut in',
      'dark room', 'cozy', 'indoor', 'calm', 'sleep', 'nap',
    ],
    forbiddenKeywordsJp: ['晴', '日差し', '眩しい', '星', '公園', '古本', 'レジ', '黒板', '自販機'],
    forbiddenKeywordsEn: ['sunny', 'sunlight', 'blinding', 'star', 'park', 'bookshop', 'checkout', 'chalkboard', 'vending'],
  },
  shiori_guidebook: {
    sceneKey: 'shiori_guidebook',
    characterId: 'shiori',
    title: 'Reading Thick Strategy Guidebook',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['methodical', 'devoted', 'otaku-scholar'],
    visibleObjects: ['thick paper strategy guide', 'colorful sticky note tabs', 'desk', 'glasses off', 'notes'],
    actions: ['studying strategy guide', 'marking pages with tabs', 'memorizing lore'],
    matchKeywordsJp: [
      '攻略本', '攻略', '資料', '資', '詳', '網羅', '網', '羅', '設定', '世界観', '観',
      '脚本', '脚', '台詞', '詞', '評', '批評', '批', '偏愛', '偏', '掲載', '載', '栞',
      '本', '読', 'メモ', '記録', '周回', '分岐', '専門', '専',
    ],
    matchKeywordsEn: [
      'guidebook', 'strategy guide', 'sticky notes', 'lore', 'worldview', 'detailed',
      'exhaustive', 'script', 'dialogue', 'review', 'critique', 'niche devotion', 'bookmark',
    ],
    forbiddenKeywordsJp: ['外出', '雨', '公園', '星', 'レジ', '自販機', 'カップ麺', '鏡', '黒板'],
    forbiddenKeywordsEn: ['outing', 'rain', 'park', 'star', 'checkout', 'vending', 'cup noodle', 'mirror', 'chalkboard'],
  },
  shiori_glasses_push: {
    sceneKey: 'shiori_glasses_push',
    characterId: 'shiori',
    title: 'Pushing Glasses Up Mid-Deduction',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['confident', 'sharp', 'smug-genius', 'decisive'],
    visibleObjects: ['glinting rectangular glasses', 'finger adjusting frames', 'sharp expression', 'warm study backdrop'],
    actions: ['pushing up glasses', 'solving deduction', 'explaining logic'],
    matchKeywordsJp: [
      '計算通り', '眼鏡', '黒縁', '調整', '論理', '推理', '証明', '解析', '析', '確信',
      '確', '法則', '予測', '測', '逆転', '逆', '転', '矛盾', '矛', '的確', '的', '優秀', '秀', '天才',
    ],
    matchKeywordsEn: [
      'glasses', 'adjust', 'calculation', 'according to plan', 'deduction', 'logic',
      'proof', 'predict', 'reverse', 'brilliant', 'excel', 'sharp', 'genius',
    ],
    forbiddenKeywordsJp: ['雨', '星', '公園', 'カップ麺', '自販機', '古本', 'レジ', '配線', '換気'],
    forbiddenKeywordsEn: ['rain', 'star', 'park', 'cup noodle', 'vending', 'bookshop', 'checkout', 'cable', 'ventilation'],
  },
  shiori_window_air: {
    sceneKey: 'shiori_window_air',
    characterId: 'shiori',
    title: 'Opening Window Crack for Midnight Air',
    setting: 'indoors',
    weather: 'clear',
    timeOfDay: 'night',
    season: 'any',
    mood: ['refreshed', 'quiet-relief', 'midnight-calm'],
    visibleObjects: ['cracked open bedroom window', 'crescent moon', 'cool midnight breeze', 'curtain swaying'],
    actions: ['airing out room', 'feeling night breeze', 'taking midnight break'],
    matchKeywordsJp: [
      '換気', '換', '夜風', '風', '窓', '空気', '深呼吸', '月', '深夜', '真夜中',
      '目覚め', '徹夜', '夜更かし', '休憩', '涼', '爽', '静か', '部屋',
    ],
    matchKeywordsEn: [
      'ventilation', 'fresh air', 'night breeze', 'window', 'crescent moon', 'midnight air',
      'awakening', 'cool air', 'break', 'breeze',
    ],
    forbiddenKeywordsJp: ['雨', '日差し', '眩しい', '昼', '古本', 'レジ', '黒板', 'カップ麺', '配線'],
    forbiddenKeywordsEn: ['rain', 'sunlight', 'blinding', 'daytime', 'bookshop', 'checkout', 'chalkboard', 'cup noodle', 'cable'],
  },
  shiori_pc_tower: {
    sceneKey: 'shiori_pc_tower',
    characterId: 'shiori',
    title: 'Late-Night PC Tower Hardware Repair & Upgrade',
    setting: 'indoors',
    weather: 'rain',
    timeOfDay: 'night',
    season: 'any',
    mood: ['focused', 'handy', 'tech-nerdy', 'cozy-nocturnal'],
    visibleObjects: ['open PC tower case', 'screwdriver', 'RAM sticks', 'circuit board', 'soldering iron', 'circuit diagrams', 'canned green tea', 'rainy neon window'],
    actions: ['upgrading PC hardware', 'tightening motherboard screw', 'building custom desktop', 'repairing PC components'],
    matchKeywordsJp: [
      '部品', '自作', '本体', '機器', '電子機器', '冷却', '静音', '故障', '修理', '回路',
      '構造', '仕組み', '散乱', '埃', '緑茶', '素足', '部屋着', '夜間', '集中',
    ],
    matchKeywordsEn: [
      'hardware', 'parts', 'pc tower', 'custom', 'self-built', 'circuit', 'cooling',
      'repair', 'fan', 'electronic', 'screwdriver', 'ram', 'component', 'mechanism',
    ],
    forbiddenKeywordsJp: ['外出', '晴', '日差し', '公園', '桜', '海', '神社', '電車', 'カフェ', 'ケーキ', '黒板', '星'],
    forbiddenKeywordsEn: ['outing', 'sunny', 'sunlight', 'park', 'sakura', 'ocean', 'shrine', 'train', 'cafe', 'cake', 'chalkboard', 'star'],
  },
  shiori_bottom_shelf: {
    sceneKey: 'shiori_bottom_shelf',
    characterId: 'shiori',
    title: 'Crouching at Bottom Used-Book & Game Shelf',
    setting: 'shop',
    weather: 'rain',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['absorbed', 'treasure-hunter', 'quiet-rainy-day'],
    visibleObjects: ['wooden used-book shelves', '¥100–¥300 price stickers', 'stacked paperbacks', 'retro cartridges', 'rainy back window', 'pinned khaki shoulder bag'],
    actions: ['crouching at bottom shelf', 'flipping through used book', 'browsing rainy secondhand shop'],
    matchKeywordsJp: [
      '古書店', '古本', '中古', '本棚', '棚', '背表紙', '表紙', '探索', '積読', '漫画',
      '絶版', '初版', '帯付き', '日焼け', '在庫', '半額', '巻', '読書', '戦利品',
    ],
    matchKeywordsEn: [
      'used bookstore', 'secondhand', 'bottom shelf', 'bookshelf', 'book spine', 'cover',
      'browse', 'treasure hunting', 'used book', 'manga', 'bargain', 'rainy',
    ],
    forbiddenKeywordsJp: ['深夜', '晴天', '青空', '桜', '海', '神社', '電車', 'カップ麺', 'ケーキ', 'ゲームセンター'],
    forbiddenKeywordsEn: ['midnight', 'blue sky', 'clear sky', 'sakura', 'ocean', 'shrine', 'train', 'cup noodle', 'cake', 'arcade'],
  },
  shiori_laundromat: {
    sceneKey: 'shiori_laundromat',
    characterId: 'shiori',
    title: 'Rainy Midnight Coin Laundromat & Handheld',
    setting: 'indoors',
    weather: 'rain',
    timeOfDay: 'night',
    season: 'any',
    mood: ['quiet', 'sleepy-focused', 'solitary-cozy'],
    visibleObjects: ['coin washing machines', 'laundry basket', 'classic gray handheld console', 'canned green tea', 'pinned bag', 'rainy night street', 'glowing konbini outside'],
    actions: ['doing late-night laundry', 'playing handheld while waiting', 'killing time in rainy laundromat'],
    matchKeywordsJp: [
      '洗濯物', '携帯機', '蛍光灯', '深夜', '真夜中', '夜間', '待機', '独り', '静けさ',
      '緑茶', '省エネ', '生活音', '睡眠不足', '隈', '現実逃避', '長時間', '操作',
    ],
    matchKeywordsEn: [
      'laundry', 'laundromat', 'handheld', 'console', 'fluorescent', 'midnight', 'rainy night',
      'waiting', 'alone', 'quiet', 'portable game', 'washing machine',
    ],
    forbiddenKeywordsJp: ['晴', '日差し', '青空', '桜', '海', '神社', '黒板', '古本', 'ケーキ', '星', '公園'],
    forbiddenKeywordsEn: ['sunny', 'sunlight', 'blue sky', 'sakura', 'ocean', 'shrine', 'chalkboard', 'bookshop', 'cake', 'star', 'park'],
  },
  shiori_backstreet: {
    sceneKey: 'shiori_backstreet',
    characterId: 'shiori',
    title: 'Flustered Dusk Pause in Quiet Backstreet',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'twilight',
    season: 'any',
    mood: ['flustered', 'shy', 'nervous-outing'],
    visibleObjects: ['narrow residential backstreet', 'glowing paper lanterns', 'drink vending machine', 'paper shopping bag', 'passing students in distance', 'cardigan and pleated skirt'],
    actions: ['pausing nervously in side alley', 'clutching shopping bag', 'avoiding passersby at dusk'],
    matchKeywordsJp: [
      '裏道', '路地裏', '回避', '通行人', '視線', '視線回避', '周囲', '気後れ', '赤面',
      '照れ', '恥ずかしい', '挙動不審', '単独', '早歩き', '帰り道', '手提げ袋', '最短経路',
    ],
    matchKeywordsEn: [
      'backstreet', 'side alley', 'alley', 'avoid', 'passersby', 'blush', 'flustered',
      'shy', 'dusk', 'twilight', 'awkward', 'shopping bag', 'nervous',
    ],
    forbiddenKeywordsJp: ['雨', '雪', '桜', '海', '神社', '黒板', 'パソコン', 'カップ麺', '古本', 'ゲームセンター'],
    forbiddenKeywordsEn: ['rain', 'snow', 'sakura', 'ocean', 'shrine', 'chalkboard', 'computer', 'cup noodle', 'bookshop', 'arcade'],
  },
  shiori_stationery: {
    sceneKey: 'shiori_stationery',
    characterId: 'shiori',
    title: 'Hiding Behind Stationery Shop Shelf',
    setting: 'shop',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['panicked-shy', 'blushing', 'introverted'],
    visibleObjects: ['wooden stationery shelves', 'pastel notebooks and stickers', 'pens', 'spinning card rack', 'group of uniformed schoolgirls near door', 'pink cardigan'],
    actions: ['ducking behind stationery shelf', 'avoiding classmates in shop', 'shopping for notebooks nervously'],
    matchKeywordsJp: [
      '文具店', '隠れる', '同級生', '遭遇', '気配', '鼓動', '人見知り', '緊張', '赤面',
      '恥ずかしい', '笑い声', '噂話', '気まずい', '視線', '回避', '挙動不審', '小声',
    ],
    matchKeywordsEn: [
      'stationery', 'ducking', 'hide', 'classmate', 'run-in', 'shyness', 'blushing',
      'heartbeat', 'nervous', 'awkward', 'notebooks', 'stickers', 'shop',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '雪', '海', '神社', '電車', 'カップ麺', 'パソコン', '星'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'snow', 'ocean', 'shrine', 'train', 'cup noodle', 'computer', 'star'],
  },
  shiori_server_crt: {
    sceneKey: 'shiori_server_crt',
    characterId: 'shiori',
    title: 'Home Server Rack & Retro CRT Terminal',
    setting: 'indoors',
    weather: 'rain',
    timeOfDay: 'night',
    season: 'any',
    mood: ['absorbed', 'tech-genius', 'midnight-tinkerer'],
    visibleObjects: ['home server rack', 'network switch', 'ethernet cables', 'beige CRT monitor with terminal text', 'tool box', 'bottled green tea', 'rainy night window', 'manga stacks'],
    actions: ['plugging in ethernet cable', 'configuring home server', 'debugging terminal on CRT'],
    matchKeywordsJp: [
      '接続', '端子', '信号', '動作', '処理', '速度', '環境', '設定', '起動', '再起動',
      '負荷', '構築', '構造', '機器', '電子機器', '旧型', '暗号', '解読', '手順',
    ],
    matchKeywordsEn: [
      'connection', 'wired', 'port', 'connector', 'signal', 'server', 'terminal', 'crt',
      'network', 'config', 'hardware', 'boot', 'reboot', 'ethernet', 'decrypt',
    ],
    forbiddenKeywordsJp: ['外出', '晴', '日差し', '公園', '桜', '海', '神社', '電車', 'カフェ', 'ケーキ', '黒板'],
    forbiddenKeywordsEn: ['outing', 'sunny', 'sunlight', 'park', 'sakura', 'ocean', 'shrine', 'train', 'cafe', 'cake', 'chalkboard'],
  },
  shiori_flea_market: {
    sceneKey: 'shiori_flea_market',
    characterId: 'shiori',
    title: 'Temple Flea Market Retro Hardware Hunt',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['excited-collector', 'nostalgic', 'focused-hunt'],
    visibleObjects: ['blue ground tarp', 'vintage CRT monitors', 'retro PC-98 and Super Famicom consoles', 'boxed game software', 'VHS tapes', 'temple gate and market stalls', 'pinned shoulder bag'],
    actions: ['inspecting vintage boxed software', 'hunting retro consoles at flea market', 'spotting collector treasure'],
    matchKeywordsJp: [
      '掘り出し物', '名機', '旧型', '据置', '懐古', 'お宝', '収集', '価値', '希少', '中古',
      '探索', '戦利品', '予算', '節約', '小遣い', '商店街', '本物', '満足感',
    ],
    matchKeywordsEn: [
      'rare find', 'bargain find', 'retro', 'classic console', 'flea market', 'treasure',
      'collector', 'nostalgia', 'vintage', 'secondhand', 'hardware', 'haul', 'loot',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '雪', '海', '電車', 'カフェ', 'ケーキ', 'カップ麺', '黒板', '星'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'snow', 'ocean', 'train', 'cafe', 'cake', 'cup noodle', 'chalkboard', 'star'],
  },
  shiori_comp_lab: {
    sceneKey: 'shiori_comp_lab',
    characterId: 'shiori',
    title: 'After-School Computer Lab Coding & Logic',
    setting: 'classroom',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['confident', 'smug-genius', 'sharp', 'golden-hour'],
    visibleObjects: ['school computer lab', 'rows of desktop PCs', 'code on monitor', 'keyboard', 'handwritten formula notebooks', 'mechanical pencil', 'canned green tea', 'golden sunset windows'],
    actions: ['adjusting glasses smugly', 'typing algorithm in computer lab', 'solving optimization problem after school'],
    matchKeywordsJp: [
      '最適化', '効率', '論理', '合理的', '分析', '解析', '検証', '手順', '打鍵', '入力',
      '正解', '満点', '天才', '秀才', '知能', '思考', '閃き', '解法', '別解', '検算', '調整',
    ],
    matchKeywordsEn: [
      'optimization', 'efficiency', 'logic', 'rational', 'algorithm', 'verify', 'genius',
      'typing', 'keystroke', 'keyboard', 'computer lab', 'solution', 'perfect score', 'deduction',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '雪', '海', '神社', '電車', '古本', 'カップ麺', 'ケーキ', '桜', '星'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'snow', 'ocean', 'shrine', 'train', 'bookshop', 'cup noodle', 'cake', 'sakura', 'star'],
  },
  shiori_sakura_station: {
    sceneKey: 'shiori_sakura_station',
    characterId: 'shiori',
    title: 'Spring Train Platform With Strawberry Crepe',
    setting: 'station',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'spring',
    mood: ['shy', 'peaceful', 'springtime', 'self-conscious'],
    visibleObjects: ['rural wooden train platform', 'train tracks', 'blooming cherry blossom trees', 'drifting pink petals', 'strawberry cream crepe', 'vending machines', 'sleeveless top and cream mini skirt'],
    actions: ['sitting on sunny station bench', 'holding strawberry crepe shyly', 'waiting for local train in spring'],
    matchKeywordsJp: [
      '薄着', '肩出し', '短丈', '駅前', '切符', '運賃', '乗換', '目的地', '勝負服', '服装',
      '照れ', '違和感', '単独', '予定', '記憶', '可愛い', '春',
    ],
    matchKeywordsEn: [
      'light outfit', 'sleeveless', 'mini skirt', 'station', 'platform', 'crepe', 'spring',
      'cherry blossom', 'sakura', 'shy', 'outfit', 'ticket', 'fare',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '雪', '冬', 'パソコン', '古本', '黒板', 'カップ麺', 'ゲームセンター'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'snow', 'winter', 'computer', 'bookshop', 'chalkboard', 'cup noodle', 'arcade'],
  },
  shiori_cake_cafe: {
    sceneKey: 'shiori_cake_cafe',
    characterId: 'shiori',
    title: 'Shy Solo Café Visit With Strawberry Shortcake',
    setting: 'cafe',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['nervous', 'blushing', 'brave-solo-outing'],
    visibleObjects: ['sunlit wooden café table', 'strawberry shortcake slice', 'silver fork', 'cup of coffee', 'pastry display counter', 'window street view', 'cream knit cardigan'],
    actions: ['eating cake nervously alone', 'trying solo café outing', 'blushing over fork'],
    matchKeywordsJp: [
      '緊張', '気後れ', '赤面', '恥ずかしい', '照れ', '違和感', '単独', '挑戦', '勇気',
      '憧れ', '葛藤', '素直', '表情', '菓子', '小遣い', '予算', '落ち着く',
    ],
    matchKeywordsEn: [
      'nervous', 'tension', 'intimidated', 'blush', 'embarrassed', 'solo', 'cafe', 'cake',
      'shortcake', 'challenge', 'courage', 'longing', 'calm down',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '雪', '海', '神社', '電車', 'パソコン', '古本', '黒板', 'カップ麺'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'snow', 'ocean', 'shrine', 'train', 'computer', 'bookshop', 'chalkboard', 'cup noodle'],
  },
  shiori_riverside_dusk: {
    sceneKey: 'shiori_riverside_dusk',
    characterId: 'shiori',
    title: 'Shy Sunset Walk Along Riverside Footpath',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'sunset',
    season: 'any',
    mood: ['bashful', 'nostalgic', 'gentle-sunset', 'hopeful'],
    visibleObjects: ['quiet riverside footpath', 'small pedestrian bridge', 'weeping willow tree', 'golden sunset sky', 'cream dress and cardigan', 'canvas tote bag'],
    actions: ['walking home along river at sunset', 'clasping hands shyly', 'reflecting on daytime outing'],
    matchKeywordsJp: [
      '夕暮れ', '帰り道', '徒歩', '往復', '帰宅', '達成感', '成長', '変化', '自信',
      '微笑み', '記憶', '照れ', '赤面', '憧れ', '服装', '勝負服', '範囲', '圏内',
    ],
    matchKeywordsEn: [
      'dusk', 'sunset', 'walk home', 'riverside', 'bridge', 'on foot', 'growth', 'change',
      'confidence', 'gentle smile', 'memory', 'blush', 'evening',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '雪', '海', '神社', '電車', 'パソコン', '古本', '黒板', 'カップ麺', 'ゲームセンター'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'snow', 'ocean', 'shrine', 'train', 'computer', 'bookshop', 'chalkboard', 'cup noodle', 'arcade'],
  },
  shiori_sakura_camera: {
    sceneKey: 'shiori_sakura_camera',
    characterId: 'shiori',
    title: 'Spring Sakura Park Bench With Compact Camera',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'spring',
    mood: ['curious', 'shy-joy', 'refreshed', 'spring-day'],
    visibleObjects: ['stone park bench', 'compact silver camera', 'blooming cherry blossom trees', 'tulip flowerbeds', 'dappled sunlit park path', 'pastel blue off-shoulder sweater'],
    actions: ['holding compact camera on park bench', 'taking change-of-pace stroll', 'observing spring blossoms'],
    matchKeywordsJp: [
      '気分転換', '観察', '記憶', '休日', '連休', '外出', '日中', '変化', '成長', '微笑み',
      '表情', '服装', '薄着', '肩出し', '趣味', '背景', '単独',
    ],
    matchKeywordsEn: [
      'change of pace', 'camera', 'park bench', 'sakura', 'cherry blossom', 'observe',
      'memory', 'spring', 'refreshing', 'outing', 'flowers', 'hobby',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '雪', '冬', '海', '神社', '電車', 'パソコン', '古本', 'カップ麺'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'snow', 'winter', 'ocean', 'shrine', 'train', 'computer', 'bookshop', 'cup noodle'],
  },
  shiori_harbor_soda: {
    sceneKey: 'shiori_harbor_soda',
    characterId: 'shiori',
    title: 'Sunny Seaside Harbor Promenade & Canned Soda',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'summer',
    mood: ['breezy', 'shyly-relaxed', 'bright-coastal'],
    visibleObjects: ['harbor promenade railing', 'sparkling blue sea', 'white lighthouse', 'sailboats', 'seagulls', 'bright blue sky with clouds', 'green canned soda with straw', 'pink button shirt'],
    actions: ['sipping canned soda by harbor', 'feeling sea breeze', 'enjoying rare sunny trip'],
    matchKeywordsJp: [
      '青空', '夏風', '日差し', '気分転換', '目的地', '行動', '成長', '自信', '微笑み',
      '回復', '平穏', '服装', '短丈', '薄着', '予定', '記憶', '外出',
    ],
    matchKeywordsEn: [
      'blue sky', 'sea', 'harbor', 'lighthouse', 'breeze', 'soda', 'coastal', 'sunny',
      'change of pace', 'destination', 'bright', 'seagull', 'relax',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '雪', '冬', '桜', '神社', '電車', 'パソコン', '古本', '黒板', 'カップ麺'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'snow', 'winter', 'sakura', 'shrine', 'train', 'computer', 'bookshop', 'chalkboard', 'cup noodle'],
  },
  shiori_shrine_ema: {
    sceneKey: 'shiori_shrine_ema',
    characterId: 'shiori',
    title: 'Quiet Daytime Shrine Visit & Ema Wish Plaque',
    setting: 'outdoors',
    weather: 'clear',
    timeOfDay: 'daylight',
    season: 'any',
    mood: ['sincere', 'bashful', 'quietly-hopeful'],
    visibleObjects: ['wooden ema wish plaque rack', 'blank wooden ema tablet and pen', 'vermilion torii gate', 'stone shrine lanterns', 'tall cedar trees', 'cream cardigan and skirt'],
    actions: ['writing wish on wooden ema plaque', 'visiting quiet shrine in daytime', 'gathering courage'],
    matchKeywordsJp: [
      '勇気', '素直', '本音', '挑戦', '成功', '自信', '変化', '成長', '憧れ', '平穏',
      '静けさ', '独り', '照れ', '願', '祈', '神社', '記憶',
    ],
    matchKeywordsEn: [
      'courage', 'honest', 'wish', 'shrine', 'ema', 'plaque', 'torii', 'challenge',
      'sincere', 'quiet', 'hope', 'growth', 'brave',
    ],
    forbiddenKeywordsJp: ['深夜', '夜', '雨', '雪', '海', '電車', 'パソコン', '古本', '黒板', 'カップ麺', 'ゲームセンター'],
    forbiddenKeywordsEn: ['midnight', 'night', 'rain', 'snow', 'ocean', 'train', 'computer', 'bookshop', 'chalkboard', 'cup noodle', 'arcade'],
  },
  shiori_diner_coding: {
    sceneKey: 'shiori_diner_coding',
    characterId: 'shiori',
    title: 'Rainy-Night Diner Booth Coding & Late Supper',
    setting: 'cafe',
    weather: 'rain',
    timeOfDay: 'night',
    season: 'any',
    mood: ['contemplative', 'absorbed', 'cozy-late-night'],
    visibleObjects: ['brown vinyl diner booth', 'open laptop displaying code', 'external mechanical keyboard', 'plate of curry omurice', 'coffee cups', 'math formula notebook', 'stacked manga', 'rainy dark city window'],
    actions: ['coding in rainy-night diner', 'analyzing formulas over late meal', 'working late outside home'],
    matchKeywordsJp: [
      '分析', '思考', '検証', '論理', '構造', '結論', '根拠', '情報', '打鍵', '入力',
      '修正', '不具合', '夜食', '空腹', '深夜', '長時間', '集中', '独白', '検算',
    ],
    matchKeywordsEn: [
      'analysis', 'analyze', 'coding', 'laptop', 'keyboard', 'diner', 'curry', 'coffee',
      'late night', 'rainy', 'deep thought', 'verify', 'logic', 'evidence',
    ],
    forbiddenKeywordsJp: ['晴', '日差し', '青空', '桜', '海', '神社', '公園', '黒板', '電車', 'ゲームセンター'],
    forbiddenKeywordsEn: ['sunny', 'sunlight', 'blue sky', 'sakura', 'ocean', 'shrine', 'park', 'chalkboard', 'train', 'arcade'],
  },
  shiori_night_train: {
    sceneKey: 'shiori_night_train',
    characterId: 'shiori',
    title: 'Quiet Rainy-Night Train Ride With Handheld',
    setting: 'station',
    weather: 'rain',
    timeOfDay: 'night',
    season: 'any',
    mood: ['weary', 'quiet-commute', 'introverted-comfort'],
    visibleObjects: ['empty late-night train seat', 'black handheld game console', 'wired earphones', 'plastic konbini snack bag', 'pinned khaki shoulder bag', 'rain-streaked train window', 'suburban night station'],
    actions: ['riding empty rainy-night train', 'playing handheld with earphones', 'heading home late'],
    matchKeywordsJp: [
      '電車', '携帯機', '乗換', '運賃', '切符', '帰宅', '帰り道', '所要時間', '疲労',
      '寝不足', '菓子', '買い出し', '夜間', '静けさ', '独り', '無言', '移動', '音量',
    ],
    matchKeywordsEn: [
      'train', 'commuter train', 'handheld', 'earphones', 'rainy night', 'heading home',
      'snacks', 'quiet', 'ride', 'fare', 'transfer', 'tired', 'travel time',
    ],
    forbiddenKeywordsJp: ['晴', '日差し', '青空', '桜', '海', '神社', '公園', '黒板', 'カップ麺', 'ケーキ'],
    forbiddenKeywordsEn: ['sunny', 'sunlight', 'blue sky', 'sakura', 'ocean', 'shrine', 'park', 'chalkboard', 'cup noodle', 'cake'],
  },
  shiori_junk_shop: {
    sceneKey: 'shiori_junk_shop',
    characterId: 'shiori',
    title: 'Akihabara ¥100 Junk Bin Cartridge Hunt',
    setting: 'shop',
    weather: 'indoor',
    timeOfDay: 'indoor',
    season: 'any',
    mood: ['delighted', 'thrifty-collector', 'beaming-otaku'],
    visibleObjects: ['JUNK 100 yen cardboard box', 'retro Famicom game cartridge', 'circuit boards and floppy disks', 'shelves of beige CRT monitors and retro PCs', 'Japanese junk and retro game signs'],
    actions: ['pulling retro cartridge from ¥100 junk box', 'smiling over Akihabara bargain', 'hunting retro electronics'],
    matchKeywordsJp: [
      '特価', '電気街', '専門店', '中古', '掘り出し物', 'お宝', '旧型', '名機', '互換',
      '部品', '機器', '価値', '希少', '節約', '予算', '小遣い', '戦利品', '満足感', '収集',
    ],
    matchKeywordsEn: [
      'bargain', 'junk bin', '100 yen', 'akihabara', 'electronics district', 'cartridge',
      'retro', 'specialty shop', 'treasure', 'secondhand', 'budget', 'collector', 'parts',
    ],
    forbiddenKeywordsJp: ['深夜', '雨', '雪', '桜', '海', '神社', '公園', '電車', 'カフェ', 'ケーキ', '黒板'],
    forbiddenKeywordsEn: ['midnight', 'rain', 'snow', 'sakura', 'ocean', 'shrine', 'park', 'train', 'cafe', 'cake', 'chalkboard'],
  },
  shiori_game_center: {
    sceneKey: 'shiori_game_center',
    characterId: 'shiori',
    title: 'Retro 100-Yen Arcade Fighting Game Session',
    setting: 'indoors',
    weather: 'indoor',
    timeOfDay: 'night',
    season: 'any',
    mood: ['locked-in', 'competitive-gamer', 'retro-neon'],
    visibleObjects: ['CRT arcade cabinets', '2D fighting game screen', 'joystick and arcade buttons', 'stacked 100-yen coins', 'canned green tea', 'neon GAME CENTER and 1PLAY 100YEN signs'],
    actions: ['playing 2D fighting game on arcade cabinet', 'stacking 100-yen coins', 'executing rapid inputs'],
    matchKeywordsJp: [
      '連打', '同時押し', '入力受付', '操作', '反応', '記録更新', '難易度', '最高難度',
      '初見', '縛り', '小銭', '挑戦', '集中', '効果音', '音量', '懐古', '名機', '本物',
    ],
    matchKeywordsEn: [
      'button mashing', 'arcade', 'game center', 'fighting game', 'controls', 'input',
      'reaction', 'high score', 'record', 'coins', 'difficulty', 'challenge', 'focus', 'retro',
    ],
    forbiddenKeywordsJp: ['晴', '日差し', '青空', '雨', '雪', '桜', '海', '神社', '公園', '電車', '古本', '黒板'],
    forbiddenKeywordsEn: ['sunny', 'sunlight', 'blue sky', 'rain', 'snow', 'sakura', 'ocean', 'shrine', 'park', 'train', 'bookshop', 'chalkboard'],
  },
};

export interface VerifiedSceneMatch {
  sceneKey: BetaSceneKey | null;
  matchedScene: CharacterSceneSpec | null;
  audit: SceneVisualAuditEntry | null;
  r2ImageUrl?: string;
  matchScore: number;
  matchedTags: string[];
}

/**
 * Minimum visual alignment score required before pairing an image with a word.
 * Below this threshold, we intentionally leave the card pictureless (`sceneKey: null`)
 * rather than forcing a visually contradictory or unrelated image.
 */
export const STRICT_VISUAL_MATCH_THRESHOLD = 8;

/**
 * Strictly matches a heroine's vocabulary word against ONLY that heroine's
 * visually audited, actually available scenes.
 * - Immediately disqualifies any scene whose forbidden tags contradict the word.
 * - Requires strong explicit visual overlap (`score >= STRICT_VISUAL_MATCH_THRESHOLD`).
 * - A lone single-kanji match (+4) NEVER qualifies on its own without corroborating
 *   multi-kanji or English visual evidence, preventing false matches like 空席->movie_lobby.
 * - Returns `sceneKey: null` when no existing image genuinely depicts the word's context.
 */
export function findVerifiedVisualScene(
  characterId: StarterCharacterId,
  word: string,
  meaning: string,
  seed = 1,
  r2LiveKeys?: ReadonlySet<string>,
  pillar?: string
): VerifiedSceneMatch {
  const scenes = ALL_STARTER_SCENES[characterId];
  const lowerMeaning = meaning.toLowerCase();

  // If the user has live synced queued-R2 scenes for this heroine & pillar, allow those custom R2 assets directly
  if (r2LiveKeys && r2LiveKeys.size > 0 && pillar) {
    const syncedR2PillarScenes = scenes.filter(
      (s) => s.pillar === pillar && !s.localSceneKey && r2LiveKeys.has(s.r2ObjectKey)
    );
    if (syncedR2PillarScenes.length > 0) {
      const pickedR2 = syncedR2PillarScenes[Math.abs(seed - 1) % syncedR2PillarScenes.length];
      return {
        sceneKey: null,
        matchedScene: pickedR2,
        audit: null,
        r2ImageUrl: buildR2SceneUrl(pickedR2.r2ObjectKey),
        matchScore: STRICT_VISUAL_MATCH_THRESHOLD,
        matchedTags: [pillar, 'r2-synced'],
      };
    }
  }

  const scored: Array<{
    spec: CharacterSceneSpec;
    audit: SceneVisualAuditEntry;
    score: number;
    tags: string[];
  }> = [];

  for (const spec of scenes) {
    const key = spec.localSceneKey;
    if (!key) continue;
    const audit = SCENE_VISUAL_AUDIT[key];
    if (!audit || audit.characterId !== characterId) continue;

    // 1. Strict visual contradiction check
    const hasForbiddenJp = audit.forbiddenKeywordsJp.some((kw) => word.includes(kw));
    const hasForbiddenEn = audit.forbiddenKeywordsEn.some((kw) => {
      const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      return re.test(lowerMeaning);
    });
    if (hasForbiddenJp || hasForbiddenEn) continue;

    // 2. Score positive visual overlap
    let score = 0;
    const tags: string[] = [];

    for (const kw of audit.matchKeywordsJp) {
      if (word === kw) {
        score += 12;
        tags.push(kw);
      } else if (kw.length >= 2 && word.includes(kw)) {
        score += 8;
        tags.push(kw);
      } else if (kw.length === 1 && word.includes(kw)) {
        // Single-kanji overlap requires corroborating English/JP tag to reach threshold 8
        score += 4;
        tags.push(kw);
      }
    }

    for (const kw of audit.matchKeywordsEn) {
      const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(lowerMeaning)) {
        score += 4;
        tags.push(kw);
      }
    }

    if (score >= STRICT_VISUAL_MATCH_THRESHOLD) {
      scored.push({ spec, audit, score, tags: Array.from(new Set(tags)) });
    }
  }

  if (scored.length === 0) {
    return {
      sceneKey: null,
      matchedScene: null,
      audit: null,
      r2ImageUrl: undefined,
      matchScore: 0,
      matchedTags: [],
    };
  }

  // Sort highest visual alignment score first; rotate deterministically among tied top matches
  scored.sort((a, b) => b.score - a.score);
  const topScore = scored[0].score;
  const topTier = scored.filter((item) => item.score >= topScore - 2);
  const picked = topTier[Math.abs(seed - 1) % topTier.length] ?? scored[0];

  const r2ImageUrl = r2LiveKeys?.has(picked.spec.r2ObjectKey)
    ? buildR2SceneUrl(picked.spec.r2ObjectKey)
    : undefined;

  return {
    sceneKey: picked.audit.sceneKey,
    matchedScene: picked.spec,
    audit: picked.audit,
    r2ImageUrl,
    matchScore: picked.score,
    matchedTags: picked.tags,
  };
}

/**
 * Audits a Japanese sentence + English meaning against an assigned BetaSceneKey
 * to verify zero visual contradictions (e.g. mentioning snow in a summer scene,
 * or fireworks in a rainy shrine scene).
 */
export function checkSentenceSceneContradictions(
  sceneKey: BetaSceneKey | null,
  japaneseText: string,
  englishText: string
): string[] {
  if (!sceneKey) return [];
  const audit = SCENE_VISUAL_AUDIT[sceneKey];
  if (!audit) return [];

  const violations: string[] = [];
  const lowerEn = englishText.toLowerCase();

  for (const jp of audit.forbiddenKeywordsJp) {
    if (japaneseText.includes(jp)) {
      violations.push(`JP contradiction "${jp}" vs scene "${sceneKey}" (${audit.title})`);
    }
  }
  for (const en of audit.forbiddenKeywordsEn) {
    // Whole-word boundary match so "rain" doesn't false-match "train", "class" doesn't match "classic", and "star" doesn't match "staring"
    const re = new RegExp(`\\b${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (re.test(lowerEn)) {
      violations.push(`EN contradiction "${en}" vs scene "${sceneKey}" (${audit.title})`);
    }
  }
  return violations;
}
