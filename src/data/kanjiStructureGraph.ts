import { ALL_KANJI, getKanjiByChar } from './kanjiCatalog';
import { getLexiconForKanji } from './lexiconIndex';
import { KanjiEntry, Mode2WordMemory } from '../types/kanji';
import { extractKanjiChars } from '../utils/japanese';

export interface KanjiCompoundLink {
  word: string;
  reading: string;
  meaning: string;
  partnerChars: Array<{ char: string; meaning: string }>;
  source: 'mode2_seen' | 'kanji_example' | 'lexicon';
  heroineId?: 'shiori' | 'kuroha' | 'hina';
}

export interface KanjiStructuralProfile {
  shapeCue: string;
  radicalNote?: string;
}

/**
 * Curated visual-twin & phonetic-series clusters.
 * Used by Ai.ri to spot live-board visual traps (視覚的トラップ) and distinguish
 * look-alike kanji by radical/silhouette without ever spoiling the answer.
 */
export const CONFUSABLE_TWIN_CLUSTERS: ReadonlyArray<readonly string[]> = [
  ['晴', '清', '精', '静', '請', '情', '青'],
  ['待', '持', '時', '特', '詩', '寺', '侍'],
  ['門', '間', '問', '聞', '開', '閉', '関', '閣', '閃', '閲'],
  ['電', '雷', '雪', '雲', '霧', '霜', '露', '震', '雨', '零'],
  ['体', '休', '仲', '件', '任', '住', '位', '低', '何', '作', '信', '保', '係', '便', '伝'],
  ['買', '売', '読', '続', '実'],
  ['鉄', '銀', '銅', '鏡', '針', '鋭', '録', '鎖', '銃', '鉱', '鋼'],
  ['未', '末', '本', '木', '札', '朱', '束', '来'],
  ['日', '目', '白', '自', '百', '旧', '旦', '甘'],
  ['右', '左', '石', '布', '有', '友', '在', '存'],
  ['人', '入', '八', '久', '父'],
  ['大', '太', '犬', '天', '夫', '央', '失', '矢'],
  ['土', '士', '王', '玉', '主', '生', '全'],
  ['千', '干', '午', '牛', '年', '半', '平'],
  ['刀', '力', '刃', '万', '方', '九', '丸'],
  ['田', '由', '甲', '申', '電', '男', '思', '界'],
  ['見', '貝', '児', '現', '視', '親', '観', '覚'],
  ['光', '先', '元', '兄', '充', '克', '免'],
  ['明', '朝', '期', '朗', '朋', '服', '望'],
  ['海', '毎', '梅', '悔', '敏', '毒'],
  ['池', '地', '他', '馳', '施'],
  ['話', '語', '読', '説', '訳', '記', '試', '認', '識', '証', '計', '計', '調', '談', '論', '議', '詩'],
  ['行', '往', '征', '径', '徒', '従', '得', '徳', '後', '役', '彼', '微', '徹'],
  ['作', '昨', '酢', '詐', '炸'],
  ['反', '坂', '板', '飯', '返', '仮', '販', '版'],
  ['相', '想', '箱', '霜', '組', '祖', '粗'],
  ['感', '減', '滅', '惑', '域', '城', '誠', '成', '戦'],
  ['議', '義', '儀', '犠', '美', '善', '着', '差', '養', '様'],
  ['検', '険', '験', '剣', '顔', '願'],
  ['功', '攻', '巧', '紅', '工', '空', '項', '江'],
  ['交', '校', '効', '絞', '郊', '較'],
  ['根', '銀', '限', '眼', '恨', '退', '良', '娘', '浪', '朗'],
  ['採', '菜', '彩', '受', '愛', '授'],
  ['察', '祭', '際', '擦', '示', '禁'],
  ['指', '脂', '旨', '詣', '脂'],
  ['招', '昭', '照', '超', '沼', '紹', '召'],
  ['障', '章', '彰', '童', '鐘', '瞳'],
  ['職', '織', '識', '熾'],
  ['進', '推', '誰', '集', '雑', '準', '難', '離', '雄', '維', '唯', '雇'],
  ['設', '没', '投', '役', '殺', '殿', '段', '般', '船'],
  ['選', '還', '違', '遠', '運', '連', '週', '道', '通', '達', '近', '返', '送', '逆', '迷', '追', '逃', '退', '過', '適', '遺'],
  ['像', '象', '縁', '緑', '録', '家', '豪'],
  ['側', '測', '則', '賊', '敗', '財', '責', '積', '績'],
  ['値', '置', '植', '直', '殖', '真'],
  ['調', '週', '彫', '周', '固', '個'],
  ['提', '題', '堤', '是', '定', '足'],
  ['適', '敵', '滴', '摘', '商'],
  ['伝', '転', '芸', '会', '雲', '運', '動', '働'],
  ['配', '記', '起', '紀', '己', '改', '酒'],
  ['博', '薄', '縛', '泊', '拍', '白', '伯', '迫'],
  ['備', '倍', '培', '賠', '部', '陪'],
  ['複', '復', '腹', '履', '夏', '優'],
  ['編', '偏', '遍', '篇'],
  ['防', '妨', '訪', '放', '方', '房', '紡', '傍'],
  ['牧', '枚', '改', '攻', '政', '故', '教', '救', '敬', '数', '散', '整', '敵', '放'],
  ['洋', '養', '詳', '鮮', '群', '羊', '半'],
  ['理', '里', '埋', '野', '量', '重', '動', '黒', '墨'],
  ['輪', '論', '倫', '論'],
  ['歴', '暦', '圧', '厚', '原', '願', '源', '厳'],
  ['練', '錬', '東', '陳', '棟', '凍'],
  ['労', '栄', '営', '蛍', '覚', '学', '挙', '単', '巣'],
  ['水', '氷', '永', '泳', '求', '球', '救', '泉', '泉'],
  ['火', '炎', '灯', '焼', '煙', '熱', '燃', '照', '無', '焦', '爆'],
  ['心', '必', '思', '念', '急', '息', '感', '想', '悪', '悲', '愛', '忘', '忍', '怒', '恐', '恋', '志', '忠', '恩', '恵'],
  ['言', '計', '記', '計', '訪', '設', '許', '訳', '証', '評', '詞', '試', '詩', '詰', '話', '詳', '誇', '誌', '認', '誓', '誕', '誘', '語', '誠', '誤', '説', '読', '誰', '調', '談', '請', '論', '諸', '諾', '謀', '講', '謝', '謡', '謹', '識', '譜', '警', '議', '譲', '護'],
  ['手', '打', '払', '批', '承', '技', '抄', '把', '抑', '投', '抗', '折', '抜', '択', '抱', '抵', '押', '抽', '担', '拍', '拐', '拒', '拓', '拘', '招', '拝', '拡', '括', '拷', '拾', '持', '指', '挑', '挙', '挟', '振', '挿', '捕', '捜', '捨', '据', '掃', '授', '掌', '排', '掘', '掛', '採', '探', '接', '控', '推', '措', '掲', '描', '提', '揚', '換', '握', '揮', '援', '揺', '損', '搬', '搭', '携', '搾', '摂', '摘', '摩', '撃', '撤', '撮', '撲', '擁', '操', '擦', '擬'],
  ['花', '草', '茶', '菜', '葉', '薬', '落', '著', '若', '苦', '英', '芽', '茂', '荒', '荷', '華', '菓', '葬', '蒸', '蓄', '蔵', '薄', '薪', '薫', '藤', '藩', '藻', '蘭'],
  ['川', '州', '順', '訓', '巡', '災'],
  ['山', '岩', '岸', '島', '峠', '峰', '崩', '嵐', '崎', '崇', '歳'],
  ['女', '好', '如', '妙', '妥', '妨', '妹', '妻', '姉', '始', '姓', '委', '姿', '威', '娘', '娯', '婚', '婦', '婿', '媒', '嫁', '嫌', '嫡', '嬢'],
  ['子', '孔', '字', '存', '孝', '季', '孤', '学', '孫', '熟'],
  ['口', '古', '句', '叩', '只', '叫', '召', '可', '台', '史', '右', '号', '司', '各', '合', '吉', '同', '名', '后', '吐', '向', '君', '吟', '否', '含', '吸', '吹', '呈', '呉', '告', '周', '味', '呼', '命', '和', '咲', '哀', '品', '員', '哲', '唇', '唐', '唯', '唱', '商', '問', '啓', '善', '喚', '喜', '喝', '喪', '喫', '営', '嘆', '器', '噴', '嚇', '厳'],
];

/**
 * Handcrafted Mashiro-style visual/shape intuition cues for high-impact kanji.
 * Every single note avoids leaking the direct English meaning while highlighting
 * how the strokes/components actually assemble visually.
 */
export const KANJI_STRUCTURAL_PROFILES: Record<string, KanjiStructuralProfile> = {
  '一': { shapeCue: 'A single crisp horizontal brush stroke—the simplest baseline mark.' },
  '二': { shapeCue: 'Two stacked horizontal lines, the lower stroke anchoring the upper.' },
  '三': { shapeCue: 'Three parallel horizontal strokes layered evenly like tiers.' },
  '四': { shapeCue: 'An outer frame enclosing two curved legs tucked neatly inside.' },
  '五': { shapeCue: 'Crossed vertical and horizontal bars locked between top and bottom caps.' },
  '六': { shapeCue: 'A top dot and crossbar balanced on two splayed legs below.' },
  '七': { shapeCue: 'One diagonal slash crossed by a sweeping hooked turn.' },
  '八': { shapeCue: 'Two outward-flaring strokes opening away from a quiet center.' },
  '九': { shapeCue: 'A sweeping curved hook intersecting a single slanted stroke.' },
  '十': { shapeCue: 'One vertical and one horizontal line meeting in a clean cross.' },
  '百': { shapeCue: 'A top bar crowning 「白」—compact and symmetrically stacked.' },
  '千': { shapeCue: 'A slanted top flick resting directly over the cross of 「十」.' },
  '万': { shapeCue: 'A wide flat roof with an angled, sweeping hook underneath.' },
  '円': { shapeCue: 'A tall rounded arch divided cleanly by an inner crosspiece.' },
  '日': { shapeCue: 'A tall rectangular window split across the middle by a single bar.' },
  '月': { shapeCue: 'A slim crescent frame with two parallel inner rungs.' },
  '火': { shapeCue: 'A central upright fork flanked by two leaping side sparks.' },
  '水': { shapeCue: 'A hooked central spine flanked by symmetrical splashing wings.' },
  '木': { shapeCue: 'A tall vertical trunk, horizontal canopy bar, and two flaring roots.' },
  '金': { shapeCue: 'A pitched triangular roof sheltering gleaming grains beneath.' },
  '土': { shapeCue: 'A short upper bar and wide flat base crossed by a central post.' },
  '山': { shapeCue: 'Three vertical peaks rising from a single connected ridge.' },
  '川': { shapeCue: 'Three side-by-side vertical streams flowing smoothly downward.' },
  '田': { shapeCue: 'A square enclosure quartered evenly into four tidy plots.' },
  '人': { shapeCue: 'Two leaning strokes supporting each other like a walking stride.' },
  '口': { shapeCue: 'A clean open four-sided square—nothing inside.' },
  '目': { shapeCue: 'A tall vertical frame with two inner bars—one more rung than 「日」.' },
  '耳': { shapeCue: 'A tall bracketed silhouette with inner ledges and an extended right stem.' },
  '手': { shapeCue: 'Three angled crossbars pierced by a gently curving central hook.' },
  '足': { shapeCue: 'A small square 「口」 perched above a striding lower stance.' },
  '力': { shapeCue: 'A bent, taut sweeping hook crossed cleanly by a diagonal slash.' },
  '心': { shapeCue: 'Three suspended dots cradled around a curved lower bowl.' },
  '雨': { shapeCue: 'A wide horizontal canopy enclosing four falling droplets inside.' },
  '電': { shapeCue: 'Canopy 「雨」 hovering above a coiled, hooked tail at the bottom.' },
  '雪': { shapeCue: 'Canopy 「雨」 resting directly over the sweeping bracket 「ヨ」.' },
  '雲': { shapeCue: 'Canopy 「雨」 drifting over rising curling loops 「云」.' },
  '雷': { shapeCue: 'Canopy 「雨」 crashing straight down onto the squared 「田」.' },
  '霧': { shapeCue: 'Canopy 「雨」 laid heavily over the dense tangled strokes of 「務」.' },
  '門': { shapeCue: 'Two mirrored tall panels framing a wide open doorway between them.' },
  '間': { shapeCue: 'A glowing 「日」 framed neatly inside the twin panels of 「門」.' },
  '問': { shapeCue: 'A square 「口」 speaking from inside the twin panels of 「門」.' },
  '聞': { shapeCue: 'An 「耳」 positioned right inside the twin panels of 「門」.' },
  '開': { shapeCue: 'Twin panels of 「門」 with two hands lifting the crossbar inside.' },
  '閉': { shapeCue: 'Twin panels of 「門」 latched shut around the center piece 「才」.' },
  '関': { shapeCue: 'Twin panels of 「門」 linked together around a central crossbar knot.' },
  '明': { shapeCue: '「日」 and 「月」 standing side by side in balanced brightness.' },
  '暗': { shapeCue: '「日」 on the left paired with muted sound 「音」 on the right.' },
  '晴': { shapeCue: '「日」 on the left paired with the crisp phonetic 「青」 on the right.' },
  '清': { shapeCue: 'Three water drops 「氵」 on the left paired with 「青」 on the right.' },
  '精': { shapeCue: 'Grain 「米」 on the left paired with 「青」 on the right.' },
  '静': { shapeCue: '「青」 on the left balanced against 「争」 on the right.' },
  '情': { shapeCue: 'Standing heart 「忄」 on the left paired with 「青」 on the right.' },
  '休': { shapeCue: 'Standing figure 「亻」 leaning quietly beside 「木」.' },
  '体': { shapeCue: 'Standing figure 「亻」 paired with root-marked 「本」.' },
  '待': { shapeCue: 'Step radical 「彳」 on the left paired with 「寺」 on the right.' },
  '持': { shapeCue: 'Hand radical 「扌」 on the left paired with 「寺」 on the right.' },
  '時': { shapeCue: '「日」 on the left paired with the rhythmic 「寺」 on the right.' },
  '特': { shapeCue: 'Ox radical 「牜」 on the left paired with 「寺」 on the right.' },
  '詩': { shapeCue: 'Speech radical 「言」 on the left paired with 「寺」 on the right.' },
  '鉄': { shapeCue: 'Metal radical 「金」 on the left paired with 「失」 on the right.' },
  '銀': { shapeCue: 'Metal radical 「金」 on the left paired with 「艮」 on the right.' },
  '鏡': { shapeCue: 'Metal radical 「金」 on the left paired with 「竟」 on the right.' },
  '林': { shapeCue: 'Two 「木」 silhouettes standing shoulder to shoulder.' },
  '森': { shapeCue: 'Three 「木」 silhouettes stacked into a triangular canopy.' },
  '炎': { shapeCue: 'One 「火」 stacked directly atop a second 「火」.' },
  '光': { shapeCue: 'Sparked top rays radiating above two curved legs below.' },
  '星': { shapeCue: '「日」 shining directly above 「生」.' },
  '空': { shapeCue: 'A vaulted cave roof 「穴」 arching over the clean pillar 「工」.' },
  '天': { shapeCue: 'A wide upper ceiling resting straight across the top of 「大」.' },
  '気': { shapeCue: 'Flowing upper arcs enveloping a crisp crossed spark inside.' },
  '風': { shapeCue: 'A sweeping outer cloak sheltering a small creature 「虫」 within.' },
  '花': { shapeCue: 'Grass crown 「艹」 blooming above the transformation piece 「化」.' },
  '草': { shapeCue: 'Grass crown 「艹」 sprouting above 「早」.' },
  '茶': { shapeCue: 'Grass crown 「艹」 shading a peaked roof over 「木」.' },
  '海': { shapeCue: 'Three water drops 「氵」 beside 「毎」—endless repeating swells.' },
  '池': { shapeCue: 'Three water drops 「氵」 beside the curved loop 「也」.' },
  '波': { shapeCue: 'Three water drops 「氵」 rolling along the draped curve 「皮」.' },
  '道': { shapeCue: 'Movement trail 「⻌」 sweeping smoothly beneath 「首」.' },
  '通': { shapeCue: 'Movement trail 「⻌」 carrying the multi-tiered 「甬」 forward.' },
  '進': { shapeCue: 'Movement trail 「⻌」 guiding the perched bird 「隹」 onward.' },
  '遠': { shapeCue: 'Movement trail 「⻌」 cradling the long stacked 「袁」.' },
  '近': { shapeCue: 'Movement trail 「⻌」 tucked tightly beneath the compact 「斤」.' },
  '運': { shapeCue: 'Movement trail 「⻌」 carrying the covered chassis 「軍」.' },
  '連': { shapeCue: 'Movement trail 「⻌」 pulling 「車」 along in sequence.' },
  '迷': { shapeCue: 'Movement trail 「⻌」 branching outward around 「米」.' },
  '逃': { shapeCue: 'Movement trail 「⻌」 bolting away beneath split 「兆」.' },
  '追': { shapeCue: 'Movement trail 「⻌」 following close behind the stepped 「𠂤」.' },
  '週': { shapeCue: 'Movement trail 「⻌」 looping smoothly around 「周」.' },
  '送': { shapeCue: 'Movement trail 「⻌」 ushering 「关」 outward.' },
  '返': { shapeCue: 'Movement trail 「⻌」 curving back around 「反」.' },
  '違': { shapeCue: 'Movement trail 「⻌」 stepping past 「韋」.' },
  '選': { shapeCue: 'Movement trail 「⻌」 beneath twin kneeling figures 「巽」.' },
  '車': { shapeCue: 'Symmetrical top and bottom axles pierced by a centered shaft.' },
  '駅': { shapeCue: 'Horse radical 「馬」 on the left paired with 「尺」 on the right.' },
  '校': { shapeCue: '「木」 on the left paired with crossing strokes 「交」 on the right.' },
  '学': { shapeCue: 'Three bright sparks above a roof sheltering 「子」 underneath.' },
  '生': { shapeCue: 'Sprouting horizontal tiers pierced by a grounded central stalk.' },
  '先': { shapeCue: 'Stepping top blade over two forward-striding legs.' },
  '本': { shapeCue: '「木」 marked near its base by one decisive horizontal line.' },
  '末': { shapeCue: '「木」 with a noticeably wider upper crossbar than the lower one.' },
  '未': { shapeCue: '「木」 with a noticeably shorter upper crossbar than the lower one.' },
  '見': { shapeCue: 'A tall 「目」 perched directly on two forward legs.' },
  '書': { shapeCue: 'Stacked brush strokes descending smoothly onto a neat 「日」.' },
  '読': { shapeCue: 'Speech radical 「言」 on the left paired with 「売」 on the right.' },
  '話': { shapeCue: 'Speech radical 「言」 on the left paired with tongue 「舌」 on the right.' },
  '語': { shapeCue: 'Speech radical 「言」 paired with 「五」 and 「口」 on the right.' },
  '記': { shapeCue: 'Speech radical 「言」 paired with coiled self 「己」 on the right.' },
  '説': { shapeCue: 'Speech radical 「言」 paired with 「兑」 on the right.' },
  '認': { shapeCue: 'Speech radical 「言」 paired with blade-over-heart 「忍」.' },
  '識': { shapeCue: 'Speech radical 「言」 paired with sound 「音」 and halberd 「戈」.' },
  '思': { shapeCue: 'Squared 「田」 resting right on top of 「心」.' },
  '忘': { shapeCue: 'Vanishing 「亡」 positioned directly over 「心」.' },
  '感': { shapeCue: 'Sweeping 「咸」 resting heavily on top of 「心」.' },
  '想': { shapeCue: 'Side-by-side 「相」 perched directly above 「心」.' },
  '愛': { shapeCue: 'Upper canopy cradling 「心」 in the middle over striding legs.' },
  '恋': { shapeCue: 'Twinned 「亦」 poised gracefully over 「心」.' },
  '悲': { shapeCue: 'Split opposing wings 「非」 pressing down onto 「心」.' },
  '悪': { shapeCue: 'Heavy symmetric 「亜」 weighing straight down over 「心」.' },
  '怒': { shapeCue: 'Left-right 「奴」 flaring directly above 「心」.' },
  '恐': { shapeCue: 'Tense 「巩」 hovering directly above 「心」.' },
  '忍': { shapeCue: 'A sharp blade 「刃」 suspended right above 「心」.' },
  '急': { shapeCue: 'Sweeping upper claw gripping a tight horizontal hook over 「心」.' },
  '息': { shapeCue: '「自」 resting calmly right on top of 「心」.' },
  '念': { shapeCue: '「今」 pressed quietly over 「心」.' },
  '志': { shapeCue: 'Upright 「士」 standing squarely over 「心」.' },
  '好': { shapeCue: '「女」 and 「子」 standing warmly side by side.' },
  '安': { shapeCue: 'A sheltering roof 「宀」 calmly enclosing 「女」.' },
  '家': { shapeCue: 'A sheltering roof 「宀」 covering the sturdy lower figure 「豕」.' },
  '室': { shapeCue: 'A sheltering roof 「宀」 framing 「至」 cleanly beneath.' },
  '守': { shapeCue: 'A sheltering roof 「宀」 enclosing the measured hand 「寸」.' },
  '定': { shapeCue: 'A sheltering roof 「宀」 anchoring a steady lower stride.' },
  '実': { shapeCue: 'A sheltering roof 「宀」 packed full across three crossbars.' },
  '客': { shapeCue: 'A sheltering roof 「宀」 welcoming 「各」 beneath.' },
  '宿': { shapeCue: 'A sheltering roof 「宀」 over 「亻」 and 「百」.' },
  '宝': { shapeCue: 'A sheltering roof 「宀」 protecting gleaming 「玉」 inside.' },
  '字': { shapeCue: 'A sheltering roof 「宀」 hovering cleanly over 「子」.' },
  '完': { shapeCue: 'A sheltering roof 「宀」 arching over 「元」.' },
  '官': { shapeCue: 'A sheltering roof 「宀」 over two stacked enclosures.' },
  '宮': { shapeCue: 'A sheltering roof 「宀」 over two linked rooms 「呂」.' },
  '審': { shapeCue: 'A sheltering roof 「宀」 over dense grain-and-field 「番」.' },
  '食': { shapeCue: 'A peaked roof over 「良」—balanced top-to-bottom silhouette.' },
  '飲': { shapeCue: 'Food radical 「飠」 on the left paired with open yawning 「欠」.' },
  '飯': { shapeCue: 'Food radical 「飠」 on the left paired with 「反」.' },
  '館': { shapeCue: 'Food radical 「飠」 on the left paired with 「官」.' },
  '買': { shapeCue: 'Horizontal net 「罒」 stacked directly over shell 「貝」.' },
  '売': { shapeCue: '「士」 and a cover roof sitting over curved legs 「儿」—no shell 「貝」.' },
  '貝': { shapeCue: 'A tall 「目」 supported by two crisp feet at the base.' },
  '財': { shapeCue: 'Shell 「貝」 on the left paired with 「才」.' },
  '貯': { shapeCue: 'Shell 「貝」 on the left paired with roofed 「宁」.' },
  '貧': { shapeCue: 'Divided 「分」 sitting right over shell 「貝」.' },
  '質': { shapeCue: 'Twin axes 「斤斤」 poised evenly over shell 「貝」.' },
  '賞': { shapeCue: 'Elevated crown 「尚」 resting directly over shell 「貝」.' },
  '責': { shapeCue: 'Layered bars 「主」 pressing straight down onto shell 「貝」.' },
  '夜': { shapeCue: 'Top dot-and-lid arching over a reclining left side and swept right leg.' },
  '朝': { shapeCue: 'Dense left sunrise stack paired with a tall 「月」 on the right.' },
  '昼': { shapeCue: 'Canopy 「尺」 hovering above 「旦」 (sun clearing the horizon).' },
  '夕': { shapeCue: 'A single tilted crescent stroke with one quiet dot tucked inside.' },
  '夢': { shapeCue: 'Grass crown and wide eye 「罒」 floating gently over crescent 「夕」.' },
  '春': { shapeCue: 'Three layered shoots bursting downward over a warm 「日」.' },
  '夏': { shapeCue: 'Tall crown 「自」 striding forward on crossed lower legs.' },
  '秋': { shapeCue: 'Grain stalk 「禾」 on the left glowing beside 「火」 on the right.' },
  '冬': { shapeCue: 'Crossed upper strokes resting over two crisp ice drops below.' },
  '東': { shapeCue: '「日」 threaded right through the center of 「木」.' },
  '西': { shapeCue: 'A wide flat lid above a boxed frame with two inward curves.' },
  '南': { shapeCue: 'A top cross crowning a hooded enclosure with inner bars.' },
  '北': { shapeCue: 'Two figures seated cleanly back-to-back.' },
  '右': { shapeCue: 'Sweeping slant-then-bar opening down onto 「口」.' },
  '左': { shapeCue: 'Sweeping bar-then-slant opening down onto 「工」.' },
  '上': { shapeCue: 'An upright post with a side flag standing above a flat baseline.' },
  '下': { shapeCue: 'A flat top bar with a stem and side tick descending beneath.' },
  '中': { shapeCue: 'A clean vertical line piercing squarely through the middle of a box.' },
  '外': { shapeCue: 'Crescent 「夕」 on the left beside divining rod 「ト」 on the right.' },
  '内': { shapeCue: 'An arched outer border framing 「人」 neatly inside.' },
  '前': { shapeCue: 'Twin horns above a flat bar, split below into 「月」 and blade 「刂」.' },
  '後': { shapeCue: 'Step radical 「彳」 beside tangled threads 「幺」 and trailing legs.' },
  '新': { shapeCue: 'Standing 「立」 over 「木」 on the left, paired with axe 「斤」 on the right.' },
  '古': { shapeCue: 'Clean cross 「十」 perched directly above 「口」.' },
  '高': { shapeCue: 'A multi-story tower silhouette with a small inner 「口」 tucked inside.' },
  '長': { shapeCue: 'Stacked top lines sweeping down into a bold kicking base stroke.' },
  '短': { shapeCue: 'Arrow 「矢」 on the left paired with vessel 「豆」 on the right.' },
  '強': { shapeCue: 'Bow 「弓」 on the left paired with 「ム」 over 「虫」.' },
  '弱': { shapeCue: 'Two matching curved bows 「弓」 standing side by side with twin ticks.' },
  '黒': { shapeCue: 'A dense upper grid sitting above four glowing embers 「灬」.' },
  '白': { shapeCue: 'A single crisp top flick resting squarely on 「日」.' },
  '赤': { shapeCue: '「土」 crowning four flaring strokes underneath.' },
  '青': { shapeCue: 'Sprouting upper tiers 「生」 resting cleanly above 「月」.' },
  '緑': { shapeCue: 'Thread radical 「糸」 on the left paired with 「录」 on the right.' },
  '黄': { shapeCue: 'A wide crossed lattice enclosing 「田」 above two balanced feet.' },
  '音': { shapeCue: 'Standing 「立」 resting neatly directly over 「日」.' },
  '楽': { shapeCue: 'White core flanked by twin knots, perched atop 「木」.' },
  '歌': { shapeCue: 'Twin stacked 「可」 on the left paired with open 「欠」 on the right.' },
  '声': { shapeCue: 'Compact 「士」 sitting above a curving lower bracket.' },
  '動': { shapeCue: 'Weighted 「重」 on the left paired with 「力」 on the right.' },
  '働': { shapeCue: 'Standing figure 「亻」 beside weighted 「重」 and 「力」.' },
  '勝': { shapeCue: 'Slim 「月」 on the left paired with rising strokes over 「力」.' },
  '勇': { shapeCue: 'Tiered 「マ」 and 「田」 pushing down into 「力」.' },
  '男': { shapeCue: 'Squared 「田」 positioned directly above 「力」.' },
  '剣': { shapeCue: 'Dense clustered 「僉」 on the left beside sharp vertical blade 「刂」.' },
  '刀': { shapeCue: 'A sweeping hooked spine with a single curving edge inside.' },
  '切': { shapeCue: 'Compact 「七」 paired cleanly beside blade 「刀」.' },
  '分': { shapeCue: 'Outward-opening 「八」 hovering straight above blade 「刀」.' },
  '別': { shapeCue: '「口」 and 「力」 stacked on the left beside standing blade 「刂」.' },
  '利': { shapeCue: 'Grain stalk 「禾」 on the left paired with standing blade 「刂」.' },
  '刻': { shapeCue: 'Layered 「亥」 on the left paired with standing blade 「刂」.' },
  '神': { shapeCue: 'Altar radical 「礻」 on the left paired with extended 「申」 on the right.' },
  '社': { shapeCue: 'Altar radical 「礻」 on the left paired with 「土」 on the right.' },
  '祈': { shapeCue: 'Altar radical 「礻」 on the left paired with axe 「斤」 on the right.' },
  '祝': { shapeCue: 'Altar radical 「礻」 on the left paired with 「兄」 on the right.' },
  '礼': { shapeCue: 'Altar radical 「礻」 on the left paired with sweeping hook 「乚」.' },
  '福': { shapeCue: 'Altar radical 「礻」 on the left paired with full vessel 「畐」.' },
  '極': { shapeCue: '「木」 on the left paired with tightly stacked 「亟」 on the right.' },
  '影': { shapeCue: 'Scenic 「景」 on the left trailed by three diagonal shadow-rays 「彡」.' },
  '魂': { shapeCue: 'Drifting 「云」 on the left paired with intricate 「鬼」 on the right.' },
  '鬼': { shapeCue: 'Top flick over 「田」, curving tail, and a tiny tucked elbow.' },
  '魔': { shapeCue: 'Broad cliff canopy 「麻」 sheltering 「鬼」 underneath.' },
  '龍': { shapeCue: 'Tall ornate left stack paired with a sweeping coiling spine on the right.' },
  '竜': { shapeCue: 'Standing 「立」 crowning 「田」 with a long sweeping tail.' },
  '桜': { shapeCue: '「木」 on the left paired with three sparks above 「女」.' },
  '鳥': { shapeCue: 'Crested silhouette with one inner eye bar and four talons 「灬」 below.' },
  '魚': { shapeCue: 'Pointed cap over scaled 「田」 above four rippling tail strokes 「灬」.' },
  '馬': { shapeCue: 'Tall maned frame standing over four galloping hooves 「灬」.' },
  '犬': { shapeCue: '「大」 accented by one unmistakable dot on its upper-right shoulder.' },
  '猫': { shapeCue: 'Beast radical 「犭」 on the left paired with sprouting field 「苗」.' },
  '狼': { shapeCue: 'Beast radical 「犭」 on the left paired with 「良」.' },
  '狐': { shapeCue: 'Beast radical 「犭」 on the left paired with melon curve 「瓜」.' },
  '王': { shapeCue: 'Three horizontal bars linked evenly down the middle by one vertical shaft.' },
  '玉': { shapeCue: '「王」 carrying one small jewel dot tucked into its lower-right quadrant.' },
  '国': { shapeCue: 'A full four-sided boundary enclosing gleaming 「玉」 inside.' },
  '図': { shapeCue: 'A full four-sided boundary framing crossed strokes inside.' },
  '園': { shapeCue: 'A full four-sided boundary surrounding the lush 「袁」.' },
  '囲': { shapeCue: 'A full four-sided boundary framing the central 「井」.' },
  '固': { shapeCue: 'A full four-sided boundary locking 「古」 tightly inside.' },
  '困': { shapeCue: 'A full four-sided boundary boxing 「木」 tightly inside.' },
  '回': { shapeCue: 'One smaller square nested concentrically inside a larger square.' },
  '信': { shapeCue: 'Standing figure 「亻」 beside speech 「言」.' },
  '真': { shapeCue: 'Top cross 「十」 over stacked 「目」, flat shelf, and two steady feet.' },
  '正': { shapeCue: 'Flat top bar crowning the stepped upright frame of 「止」.' },
  '止': { shapeCue: 'Upright stem with a side step planted squarely on a flat base.' },
  '歩': { shapeCue: '「止」 standing directly above the angled strokes of 「少」.' },
  '走': { shapeCue: '「土」 poised above a sweeping striding lower base.' },
  '起': { shapeCue: 'Sweeping 「走」 cradling the coiled 「己」 on its right.' },
  '超': { shapeCue: 'Sweeping 「走」 leaping past 「召」 on its right.' },
  '越': { shapeCue: 'Sweeping 「走」 crossing past 「戉」 on its right.' },
  '戦': { shapeCue: 'Clustered 「単」 on the left paired with halberd 「戈」 on the right.' },
  '成': { shapeCue: 'Curved sweep balanced against the sharp diagonal halberd 「戈」.' },
  '我': { shapeCue: 'Left hand-hook interlocking tightly with right halberd 「戈」.' },
  '残': { shapeCue: 'Fragment radical 「歹」 on the left paired with twin slashes 「戋」.' },
  '死': { shapeCue: 'Flat top bar arching over 「タ」 and curving 「ヒ」.' },
  '命': { shapeCue: 'Peaked roof over 「一」 and 「口」 paired with kneeling 「卩」.' },
  '血': { shapeCue: 'One quiet top flick poised right above the flat dish 「皿」.' },
  '涙': { shapeCue: 'Three water drops 「氵」 beside the tucked doorway 「戻」.' },
  '笑': { shapeCue: 'Twin bamboo tops 「竹」 swaying lightly above 「夭」.' },
  '泣': { shapeCue: 'Three water drops 「氵」 beside standing 「立」.' },
  '眠': { shapeCue: 'Eye radical 「目」 on the left paired with 「民」 on the right.' },
  '眼': { shapeCue: 'Eye radical 「目」 on the left paired with 「艮」 on the right.' },
  '瞳': { shapeCue: 'Eye radical 「目」 on the left paired with 「童」 on the right.' },
  '瞬': { shapeCue: 'Eye radical 「目」 on the left paired with intricate 「舜」.' },
  '知': { shapeCue: 'Arrow 「矢」 on the left paired cleanly with 「口」 on the right.' },
  '無': { shapeCue: 'Dense horizontal lattice hovering over four glowing lower embers 「灬」.' },
  '有': { shapeCue: 'Sweeping cross-arm sheltering 「月」 underneath.' },
  '在': { shapeCue: 'Sweeping arm framing a vertical pillar and 「土」 beneath.' },
  '存': { shapeCue: 'Sweeping arm framing a vertical pillar and 「子」 beneath.' },
};

// Lazy reverse indexes
let twinMapCache: Map<string, string[]> | null = null;
let meaningToCharsCache: Map<string, string[]> | null = null;

function ensureTwinMap(): Map<string, string[]> {
  if (twinMapCache) return twinMapCache;
  const map = new Map<string, Set<string>>();
  for (const cluster of CONFUSABLE_TWIN_CLUSTERS) {
    for (const ch of cluster) {
      let set = map.get(ch);
      if (!set) {
        set = new Set<string>();
        map.set(ch, set);
      }
      for (const peer of cluster) {
        if (peer !== ch) set.add(peer);
      }
    }
  }
  twinMapCache = new Map();
  for (const [k, set] of map.entries()) {
    twinMapCache.set(k, Array.from(set));
  }
  return twinMapCache;
}

function ensureMeaningMap(): Map<string, string[]> {
  if (meaningToCharsCache) return meaningToCharsCache;
  const map = new Map<string, string[]>();
  for (const k of ALL_KANJI) {
    const terms = new Set<string>([k.meaning, ...k.allMeanings]);
    for (const raw of terms) {
      const norm = raw.trim().toLowerCase();
      if (!norm) continue;
      const arr = map.get(norm);
      if (arr) {
        if (!arr.includes(k.char)) arr.push(k.char);
      } else {
        map.set(norm, [k.char]);
      }
    }
  }
  meaningToCharsCache = map;
  return meaningToCharsCache;
}

export function getVisualTwins(char: string): string[] {
  return ensureTwinMap().get(char) ?? [];
}

export interface LiveBoardTrapDetection {
  distractorChoice: string;
  twinChar: string;
  twinMeaning: string;
}

/**
 * Inspects the active Mode 1 choice tiles and flags whether any distractor meaning
 * actually belongs to a look-alike visual twin of the target kanji.
 */
export function detectLiveBoardVisualTrap(
  targetChar: string,
  activeChoices: string[],
  targetMeanings: string[],
  eliminatedChoices: string[]
): LiveBoardTrapDetection | null {
  const twins = getVisualTwins(targetChar);
  if (twins.length === 0) return null;
  const twinSet = new Set(twins);
  const targetLower = new Set(targetMeanings.map((m) => m.trim().toLowerCase()));
  const elimLower = new Set(eliminatedChoices.map((m) => m.trim().toLowerCase()));
  const meaningMap = ensureMeaningMap();

  for (const choice of activeChoices) {
    const norm = choice.trim().toLowerCase();
    if (!norm || targetLower.has(norm) || elimLower.has(norm)) continue;
    const owners = meaningMap.get(norm);
    if (!owners) continue;
    for (const ownerChar of owners) {
      if (twinSet.has(ownerChar)) {
        const entry = getKanjiByChar(ownerChar);
        if (entry) {
          return {
            distractorChoice: choice,
            twinChar: ownerChar,
            twinMeaning: entry.meaning,
          };
        }
      }
    }
  }
  return null;
}

/**
 * Checks whether a wrong choice that the user just clicked belongs to a visual twin
 * of the target kanji (enabling razor-sharp "you picked its twin 「清」" callouts!).
 */
export function identifyConfusedTwinForChoice(
  targetChar: string,
  wrongChoice: string
): { twinChar: string; twinMeaning: string } | null {
  const twins = getVisualTwins(targetChar);
  if (twins.length === 0) return null;
  const twinSet = new Set(twins);
  const owners = ensureMeaningMap().get(wrongChoice.trim().toLowerCase()) ?? [];
  for (const ownerChar of owners) {
    if (twinSet.has(ownerChar)) {
      const entry = getKanjiByChar(ownerChar);
      if (entry) return { twinChar: ownerChar, twinMeaning: entry.meaning };
    }
  }
  return null;
}

/**
 * Resolves all real compound words containing `kanji.char`, ranked by pedagogical value:
 * 1. Mode 2 words the player has ALREADY solved (personal bridge!)
 * 2. Multi-kanji compounds from `kanji.examples` (with companion kanji lookup)
 * 3. Multi-kanji compounds from the 6,022-word `ALL_LEXICON_ENTRIES` index
 */
export function getKanjiCompoundLinks(
  kanji: KanjiEntry,
  mode2WordMemory?: Record<string, Mode2WordMemory>
): KanjiCompoundLink[] {
  const links: KanjiCompoundLink[] = [];
  const seenWords = new Set<string>();

  const buildPartners = (word: string): Array<{ char: string; meaning: string }> => {
    const chars = extractKanjiChars(word);
    const out: Array<{ char: string; meaning: string }> = [];
    for (const ch of chars) {
      if (ch === kanji.char) continue;
      if (out.some((p) => p.char === ch)) continue;
      const entry = getKanjiByChar(ch);
      if (entry) {
        out.push({ char: ch, meaning: entry.meaning });
      }
    }
    return out;
  };

  // 1. Player's actual Mode 2 solved compounds first!
  if (mode2WordMemory) {
    const matchingMode2 = Object.values(mode2WordMemory)
      .filter(
        (m) =>
          m.correctCount > 0 &&
          m.word &&
          m.word.length >= 2 &&
          (m.targetChar === kanji.char || m.word.includes(kanji.char))
      )
      .sort((a, b) => (b.cleanSolves - a.cleanSolves) || (b.lastPlayedAt - a.lastPlayedAt));

    for (const mem of matchingMode2) {
      if (seenWords.has(mem.word)) continue;
      seenWords.add(mem.word);
      links.push({
        word: mem.word,
        reading: mem.reading,
        meaning: mem.meaning,
        partnerChars: buildPartners(mem.word),
        source: 'mode2_seen',
        heroineId: mem.characterId,
      });
      if (links.length >= 4) break;
    }
  }

  // 2. Kanji's own curated examples
  for (const ex of kanji.examples) {
    if (!ex.word || ex.word === kanji.char || seenWords.has(ex.word)) continue;
    seenWords.add(ex.word);
    links.push({
      word: ex.word,
      reading: ex.reading,
      meaning: ex.english,
      partnerChars: buildPartners(ex.word),
      source: 'kanji_example',
    });
  }

  // 3. Full Lexicon Index (prefer 2-3 char compounds with known partner kanji)
  const lexEntries = getLexiconForKanji(kanji.char);
  const scoredLex = lexEntries
    .filter((e) => e.word.length >= 2 && e.word.length <= 4 && !seenWords.has(e.word))
    .map((e) => {
      const partners = buildPartners(e.word);
      const score =
        (e.domain === 'daily' ? 3 : e.domain === 'shinto' ? 2 : 1) +
        (partners.length > 0 ? 4 : 0) +
        (e.word.length === 2 ? 2 : 0);
      return { e, partners, score };
    })
    .sort((a, b) => b.score - a.score);

  for (const item of scoredLex.slice(0, 8)) {
    seenWords.add(item.e.word);
    links.push({
      word: item.e.word,
      reading: item.e.reading,
      meaning: item.e.meaning,
      partnerChars: item.partners,
      source: 'lexicon',
    });
  }

  return links;
}

/**
 * Generates an authentic, zero-boilerplate structural description for ANY kanji
 * (curated Mashiro silhouette note if available; otherwise derived strictly from
 * real stroke complexity, visual twin neighborhood, and compound partner structure).
 */
export function getKanjiShapeIntuition(kanji: KanjiEntry): string {
  const curated = KANJI_STRUCTURAL_PROFILES[kanji.char];
  if (curated) return curated.shapeCue;

  const twins = getVisualTwins(kanji.char)
    .map((c) => getKanjiByChar(c))
    .filter((e): e is KanjiEntry => Boolean(e))
    .slice(0, 2);

  if (twins.length > 0) {
    const twinList = twins.map((t) => `「${t.char}」`).join(' / ');
    return `${kanji.strokes} strokes—shares visual DNA with ${twinList}; isolate the differing radical piece before committing.`;
  }

  if (kanji.strokes <= 4) {
    return `Minimal ${kanji.strokes}-stroke silhouette (${kanji.jlpt})—read the whole contour in one glance instead of dissecting parts.`;
  }
  if (kanji.strokes <= 8) {
    return `Compact ${kanji.strokes}-stroke structure (${kanji.jlpt})—trace its primary radical silhouette first, then pair it with its spoken reading.`;
  }
  if (kanji.strokes <= 13) {
    return `Balanced ${kanji.strokes}-stroke composite (${kanji.jlpt})—split the frame mentally into its meaning-bearing radical and sound component.`;
  }
  return `Dense ${kanji.strokes}-stroke architecture (${kanji.jlpt})—anchor on the outer radical envelope rather than counting inner lines.`;
}

/**
 * Finds whether the current kanji connects to any kanji seen earlier in the same session
 * (either via visual twin cluster or shared compound word!).
 */
export function findSessionCrossLink(
  kanji: KanjiEntry,
  sessionEarlierChars: string[]
): { earlierChar: string; relation: 'twin' | 'compound'; sharedWord?: string } | null {
  if (sessionEarlierChars.length === 0) return null;
  const earlierSet = new Set(sessionEarlierChars.filter((c) => c !== kanji.char));
  if (earlierSet.size === 0) return null;

  // Check visual twin overlap first
  const twins = getVisualTwins(kanji.char);
  for (const t of twins) {
    if (earlierSet.has(t)) {
      return { earlierChar: t, relation: 'twin' };
    }
  }

  // Check shared compound overlap via lexicon/examples
  const lex = getLexiconForKanji(kanji.char);
  for (const entry of lex) {
    for (const ch of extractKanjiChars(entry.word)) {
      if (earlierSet.has(ch)) {
        return { earlierChar: ch, relation: 'compound', sharedWord: entry.word };
      }
    }
  }
  return null;
}
