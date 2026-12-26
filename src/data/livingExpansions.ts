import type { Route, Sense } from './livingPlans';
import type { Usage } from './livingWorlds';

/**
 * Living Japanese 2.0 — 16 Brand-New Graded Everyday Lessons (Expanding 22 -> 38 Total).
 *
 * Strictly N5 -> N4 -> N3 graded, 100% standalone from Mode 2:
 * - Tier 1 · Core Survival (+5 -> 8 total): greet_name, price_ask, menu_point, konbini_bag, time_now
 * - Tier 2 · Daily Errands (+4 -> 10 total): restaurant_seat, allergy_food, pay_method, shop_size
 * - Tier 3 · Everyday Life (+3 -> 10 total): clinic_symptom, wifi_seat, small_talk
 * - Tier 4 · Transit & Polite (+4 -> 10 total): hotel_checkin, phone_reserve, work_confirm, soft_request
 */

export const expansionSenses: Record<string, Sense> = {
  // Tier 1 Survival
  niceToMeet: ['はじめまして', 'はじめまして', 'nice to meet you · opening greeting'],
  airi: ['アイリ', 'あいり', 'AI.RI (愛理) · companion name', ['愛理', 'あいり']],
  student: ['学生', 'がくせい', 'student · noun'],
  pleased: ['よろしくお願いします', 'よろしくおねがいします', 'pleased to meet you · polite closing', ['よろしく']],
  thisThing: ['これ', 'これ', 'this one · near speaker'],
  thatThing: ['それ', 'それ', 'that one · near listener'],
  howMuch: ['いくら', 'いくら', 'how much · price question'],
  recommendMenu: ['おすすめ', 'おすすめ', 'recommendation · noun'],
  bag: ['袋', 'ふくろ', 'shopping bag · noun'],
  noNeed: ['いりません', 'いりません', 'I don’t need it · polite negative of いる', ['いらない']],
  warmUp: ['温めます', 'あたためます', 'heat it up · polite'],
  receipt: ['レシート', 'れしーと', 'receipt · katakana noun'],
  whatTime: ['何時', 'なんじ', 'what time · question word'],
  isOpen: ['開いています', 'あいています', 'is open · state of 開く', ['開いてる', 'あいてる']],
  eightClock: ['八時', 'はちじ', 'eight o’clock', ['8時']],
  nineClock: ['九時', 'くじ', 'nine o’clock', ['9時']],
  sevenClock: ['七時', 'しちじ', 'seven o’clock', ['7時', 'ななじ']],

  // Tier 2 Daily Errands
  twoPeople: ['二人', 'ふたり', 'two people · counter', ['2人']],
  threePeople: ['三人', 'さんにん', 'three people · counter', ['3人']],
  onePerson: ['一人', 'ひとり', 'one person · counter', ['1人']],
  windowSeat: ['窓側', 'まどがわ', 'window side · noun'],
  waterPolite: ['お水', 'おみず', 'water · polite noun', ['水', 'みず']],
  spicy: ['辛い', 'からい', 'spicy · い-adjective'],
  notGoodAt: ['苦手', 'にがて', 'not good with / dislike · な-adjective'],
  allergy: ['アレルギー', 'あれるぎー', 'allergy · katakana noun'],
  shrimp: ['えび', 'えび', 'shrimp · noun', ['海老']],
  nuts: ['ナッツ', 'なっつ', 'nuts · katakana noun'],
  cardPay: ['カード', 'かーど', 'credit/debit card · katakana noun'],
  canPay: ['払えますか', 'はらえますか', 'can I pay? · potential of 払う'],
  separatePay: ['別々', 'べつべつ', 'separately · noun'],
  cashPay: ['現金', 'げんきん', 'cash · noun'],
  otherOne: ['別の', 'べつの', 'another / different · pre-noun'],
  sizeWord: ['サイズ', 'さいず', 'size · katakana noun'],
  existsPolite: ['ありますか', 'ありますか', 'do you have? · polite existence (inanimate)'],
  tryOn: ['試着', 'しちゃく', 'trying clothes on · する noun'],
  bigger: ['大きい', 'おおきい', 'big / larger · い-adjective'],
  smaller: ['小さい', 'ちいさい', 'small / smaller · い-adjective'],
  colorWord: ['色', 'いろ', 'color · noun'],
  greenColor: ['緑', 'みどり', 'green · noun'],

  // Tier 3 Everyday Life & Social
  head: ['頭', 'あたま', 'head · noun'],
  hurts: ['痛い', 'いたい', 'hurts / painful · い-adjective'],
  throat: ['喉', 'のど', 'throat · noun', ['のど']],
  fever: ['熱', 'ねつ', 'fever · noun'],
  medicine: ['薬', 'くすり', 'medicine · noun'],
  yesterday: ['昨日', 'きのう', 'yesterday · time noun'],
  wifi: ['Wi-Fi', 'わいふぁい', 'Wi-Fi · loanword', ['ワイファイ', 'wifi']],
  canUse: ['使えますか', 'つかえますか', 'can I use? · potential of 使う'],
  password: ['パスワード', 'ぱすわーど', 'password · katakana noun'],
  outlet: ['コンセント', 'こんせんと', 'power outlet · katakana noun'],
  seatWord: ['席', 'せき', 'seat · noun'],
  weekendTime: ['週末', 'しゅうまつ', 'weekend · time noun'],
  whatObj: ['何', 'なに', 'what · question word'],
  didPolite: ['しましたか', 'しましたか', 'did you do? · polite past of する'],
  movie: ['映画', 'えいが', 'movie · noun'],
  watched: ['見ました', 'みました', 'watched / saw · polite past of 見る', ['見た', 'みた']],
  wasFun: ['楽しかった', 'たのしかった', 'it was fun · past of 楽しい'],
  cooking: ['料理', 'りょうり', 'cooking · する noun'],

  // Tier 4 Transit, Services & Polite Nuance
  luggage: ['荷物', 'にもつ', 'luggage / baggage · noun'],
  canStore: ['預けられますか', 'あずけられますか', 'can I leave/store it? · polite potential'],
  reservation: ['予約', 'よやく', 'reservation · する noun'],
  breakfast: ['朝食', 'ちょうしょく', 'breakfast · formal noun'],
  roomKey: ['鍵', 'かぎ', 'key · noun'],
  wantReserve: ['予約したいです', 'よやくしたいです', 'I would like to reserve · polite たい'],
  namePolite: ['名前', 'なまえ', 'name · noun'],
  checkPolite: ['確認しました', 'かくにんしました', 'I have confirmed it · polite past'],
  proceedPolite: ['進めます', 'すすめます', 'I will proceed · polite'],
  understoodFormal: ['承知しました', 'しょうちしました', 'certainly / understood · formal'],
  sharePolite: ['共有します', 'きょうゆうします', 'I will share it · polite'],
  consultPolite: ['相談', 'そうだん', 'consultation / talk over · する noun'],
  aLittle: ['少し', 'すこし', 'a little / a moment · adverb'],
  timeHonor: ['お時間', 'おじかん', 'your time · polite noun'],
  mayITrouble: ['お手数ですが', 'おてすうですが', 'sorry for the trouble, but · formal opener'],
  veryHelpful: ['助かります', 'たすかります', 'that would really help · polite'],
  couldYouCheck: ['確認していただけますか', 'かくにんしていただけますか', 'could you please check? · formal request'],
};

export const expansionUsage: Record<string, Usage> = {
  はじめまして: { word: 'はじめまして', reading: 'はじめまして', part: 'greeting', sense: 'nice to meet you', frame: 'はじめまして、アイリです', register: 'Polite' },
  学生: { word: '学生', reading: 'がくせい', part: 'noun', sense: 'student', frame: '日本の学生です', register: 'Neutral' },
  いくら: { word: 'いくら', reading: 'いくら', part: 'question word', sense: 'how much', frame: 'これはいくらですか', register: 'Neutral' },
  袋: { word: '袋', reading: 'ふくろ', part: 'noun', sense: 'bag', frame: '袋はいりません', register: 'Neutral' },
  いりません: { word: 'いりません', reading: 'いりません', part: '要る · polite neg', sense: 'do not need', frame: 'レシートはいりません', register: 'Polite' },
  開いています: { word: '開いています', reading: 'あいています', part: '開く · polite state', sense: 'is open', frame: '九時まで開いています', register: 'Polite' },
  窓側: { word: '窓側', reading: 'まどがわ', part: 'noun', sense: 'window seat', frame: '窓側の席をお願いします', register: 'Neutral' },
  辛い: { word: '辛い', reading: 'からい', part: 'い-adjective', sense: 'spicy', frame: '辛い料理が苦手です', register: 'Neutral' },
  苦手: { word: '苦手', reading: 'にがて', part: 'な-adjective', sense: 'not fond of / weak at', frame: '辛いのは苦手です', register: 'Neutral' },
  払えますか: { word: '払えますか', reading: 'はらえますか', part: '払う · potential', sense: 'can I pay', frame: 'カードで払えますか', register: 'Polite' },
  別々: { word: '別々', reading: 'べつべつ', part: 'noun', sense: 'separately', frame: 'お会計は別々でお願いします', register: 'Neutral' },
  試着: { word: '試着', reading: 'しちゃく', part: 'する noun', sense: 'trying on clothes', frame: '試着してもいいですか', register: 'Neutral' },
  痛い: { word: '痛い', reading: 'いたい', part: 'い-adjective', sense: 'painful / hurts', frame: '頭が痛いです', register: 'Neutral' },
  薬: { word: '薬', reading: 'くすり', part: 'noun', sense: 'medicine', frame: '喉の薬をください', register: 'Neutral' },
  使えますか: { word: '使えますか', reading: 'つかえますか', part: '使う · potential', sense: 'can I use', frame: 'Wi-Fiは使えますか', register: 'Polite' },
  映画: { word: '映画', reading: 'えいが', part: 'noun', sense: 'movie', frame: '週末に映画を見ました', register: 'Neutral' },
  荷物: { word: '荷物', reading: 'にもつ', part: 'noun', sense: 'luggage', frame: '荷物を預けられますか', register: 'Neutral' },
  予約: { word: '予約', reading: 'よやく', part: 'する noun', sense: 'reservation', frame: '明日の七時に予約したいです', register: 'Neutral' },
  承知しました: { word: '承知しました', reading: 'しょうちしました', part: '承知する · formal', sense: 'understood / certainly', frame: '承知しました、進めます', register: 'Polite' },
  助かります: { word: '助かります', reading: 'たすかります', part: '助かる · polite', sense: 'that really helps', frame: '確認していただけると助かります', register: 'Polite' },
};

export const expansionInstructions: Record<string, [string, string]> = {
  greet_name: ['初めて会った人に、学生だと丁寧に自己紹介してください。', '名前を伝えて、最後に丁寧なあいさつを添えてください。'],
  price_ask: ['お店の人に「それ」の値段を丁寧に聞いてください。', '「これ」を買いたいと丁寧に伝えてください。'],
  menu_point: ['お店の人に「おすすめ」を聞いてください。', '同じものを「二つ」丁寧に注文してください。'],
  konbini_bag: ['レジで「レシート」はいらないと丁寧に伝えてください。', 'お弁当を温めてほしいと丁寧に頼んでください。'],
  time_now: ['お店が「何時から」開いているか丁寧に聞いてください。', '「八時まで」開いているか丁寧に確認してください。'],
  restaurant_seat: ['店員さんに「三人」だと丁寧に伝えてください。', '「お水」を一つ丁寧に頼んでください。'],
  allergy_food: ['「えび」のアレルギーがあると丁寧に伝えてください。', '「ナッツ抜き」でお願いしてください。'],
  pay_method: ['お会計を「別々」でお願いしてください。', '「現金」で払うと丁寧に伝えてください。'],
  shop_size: ['もっと「小さい」サイズがあるか聞いてください。', '「試着」してよいか丁寧に聞いてください。'],
  clinic_symptom: ['「昨日から熱がある」と丁寧に伝えてください。', '「喉の薬」がほしいと丁寧に伝えてください。'],
  wifi_seat: ['Wi-Fiの「パスワード」を丁寧に聞いてください。', '「コンセント」のある席が空いているか聞いてください。'],
  small_talk: ['週末に「映画を見た」と丁寧に答えてください。', '映画が「楽しかった」と感想を伝えてください。'],
  hotel_checkin: ['「予約」している名前を伝えてチェックインしてください。', '「朝食」が何時からか丁寧に聞いてください。'],
  phone_reserve: ['「二人」で予約したいと丁寧に伝えてください。', '「土曜日の六時」に変更できるか丁寧に聞いてください。'],
  work_confirm: ['依頼を「承知しました」と受け、すぐ「共有」すると伝えてください。', '少し「相談」したいことがあると丁寧に伝えてください。'],
  soft_request: ['「お手数ですが」を添えて、確認をお願いしてください。', '手伝ってくれて「助かります」と丁寧に感謝してください。'],
};

export const expansionRoutes: Route[] = [
  // =========================================================================
  // TIER 1 · CORE SURVIVAL (+5 NEW -> 8 TOTAL IN TIER 1)
  // =========================================================================
  {
    id: 'greet_name', title: 'Introduce yourself', band: 'Foundation', who: 'Local', register: 'Polite',
    requires: [], model: 'niceToMeet airi be', gloss: 'Nice to meet you, I’m AI.RI.',
    literalGloss: 'First-meeting · AI.RI · am(polite).',
    grammarTopic: 'blocks',
    tip: 'はじめまして opens a first meeting. Put your name or role directly before です; you do not even need 私は once you start with はじめまして.',
    contrast: [/あいりがです|がくせいがです/, 'Attach です directly after the noun without putting が before it.'],
    listen: ['はじめまして、学生です。よろしくお願いします。', 'How does the speaker introduce themselves?', '学生', '店員', '駅員'],
    turns: [
      ['はじめまして。お名前は？', 'Introduce yourself politely using です (for example, アイリです or 愛理です).', 'アイリです', 'はじめまして、アイリです', '私はアイリです', 'アイリと言います', '愛理です', 'はじめまして、愛理です'],
      ['よろしくお願いします。お仕事は？', 'Say politely that you are a student.', '学生です', '私は学生です', '学生をしています'],
    ],
    transfer: [
      ['受付「はじめまして。」', 'Greet them and say politely that you are a student.', 'はじめまして、学生です', '学生です', '私は学生です', 'はじめまして、私は学生です'],
      ['同級生「はじめまして、よろしくね。」', 'Give your name (such as アイリ) and close politely with よろしくお願いします.', 'アイリです、よろしくお願いします', 'はじめまして、アイリです。よろしくお願いします', 'よろしくお願いします', '愛理です、よろしくお願いします'],
    ],
  },
  {
    id: 'price_ask', title: 'Ask the price', band: 'Foundation', who: 'Staff', register: 'Polite',
    requires: ['ask'], model: 'thisThing topic howMuch be ask', gloss: 'How much is this?',
    literalGloss: 'This-[topic] · how-much · is · [?].',
    grammarTopic: 'particles',
    tip: 'これ points to something near you; それ points to something near the shop staff. Follow with は and いくらですか to ask the price politely.',
    contrast: [/をいくら|いくらだ$/, 'Mark the item with は (topic), not を, and keep ですか polite at a shop.'],
    listen: ['こちらは五百円です。', 'What is the clerk telling you?', '五百円', '三百円', '百円'],
    turns: [
      ['いらっしゃいませ。何かお探しですか。', 'Point to an item in your hand and ask how much it is.', 'これはいくらですか', 'これいくらですか', 'こちらはいくらですか'],
      ['五百円です。そちらも人気ですよ。', 'Ask how much that one near the clerk is (use それ).', 'それはいくらですか', 'それいくらですか', 'そちらはいくらですか'],
    ],
    transfer: [
      ['店員「いらっしゃいませ。」', 'Ask politely how much that item near the clerk (それ) costs.', 'それはいくらですか', 'それいくらですか', 'そちらはいくらですか'],
      ['店員「三百円です。いかがですか。」', 'Say politely you will take this one using ください.', 'これをください', 'これください', 'これをお願いします', 'これお願いします'],
    ],
  },
  {
    id: 'menu_point', title: 'Order by pointing', band: 'Foundation', who: 'Staff', register: 'Polite',
    requires: ['price_ask'], model: 'thisThing object お願いします', gloss: 'This one, please.',
    literalGloss: 'This-[object] · please(polite).',
    grammarTopic: 'particles',
    tip: 'これをお願いします works at almost any counter or restaurant. Add 一つ (one) or 二つ (two) right before お願いします when ordering multiples.',
    contrast: [/これにください|これをにする/, 'Use を with お願いします or ください. Save に for にします (deciding on a choice).'],
    listen: ['おすすめは抹茶のケーキです。', 'What does the staff recommend?', '抹茶のケーキ', '苺のケーキ', 'コーヒー'],
    turns: [
      ['ご注文はお決まりですか。', 'Point at an item and order one politely.', 'これをお願いします', 'これを一つお願いします', 'これ一つください', 'これをください'],
      ['かしこまりました。お飲み物は？', 'Order one hot tea politely.', '温かい紅茶をお願いします', '温かい紅茶を一つお願いします', '温かい紅茶をください', '紅茶をお願いします'],
    ],
    transfer: [
      ['店員「何になさいますか。」', 'Ask politely what the recommendation (おすすめ) is.', 'おすすめは何ですか', 'おすすめはどれですか', 'おすすめはありますか', 'おすすめをお願いします'],
      ['店員「いくつになさいますか。」', 'Order two of this item politely using 二つ.', 'これを二つお願いします', '二つお願いします', 'これを二つください', '二つください'],
    ],
  },
  {
    id: 'konbini_bag', title: 'At the convenience store', band: 'Foundation', who: 'Staff', register: 'Polite',
    requires: ['menu_point'], model: 'bag topic noNeed', gloss: 'I don’t need a bag.',
    literalGloss: 'Bag-[topic] · not-needed(polite).',
    grammarTopic: 'particles',
    tip: 'At a Japanese convenience store, staff almost always ask about a bag (袋), heating food (温め), and receipts (レシート). 「〜はいりません」 or 「大丈夫です」 declines politely.',
    contrast: [/ふくろをいりません|いらないです$/, 'Use は or が before いりません, never を. 「いりません」 is cleaner than 「いらないです」.'],
    listen: ['お弁当は温めますか。', 'What is the clerk asking?', '温めるかどうか', '袋がいるかどうか', 'カードで払うか'],
    turns: [
      ['レジ袋はご利用ですか。', 'Decline a bag politely using いりません or 大丈夫です.', '袋はいりません', 'いりません', '大丈夫です', '袋は大丈夫です'],
      ['レシートはご入用ですか。', 'Say politely that you do need the receipt (or ask for it).', 'お願いします', 'はいお願いします', 'レシートをお願いします', 'ください'],
    ],
    transfer: [
      ['店員「レシートはよろしいですか。」', 'Politely say you don’t need the receipt.', 'レシートはいりません', 'いりません', '大丈夫です', 'レシートは大丈夫です'],
      ['店員「お弁当は温めますか。」', 'Politely ask the clerk to warm it up.', 'はいお願いします', '温めてください', '温めてお願いします', 'お願いします'],
    ],
  },
  {
    id: 'time_now', title: 'Check store hours', band: 'Foundation', who: 'Staff', register: 'Polite',
    requires: ['ask'], model: 'whatTime まで isOpen ask', gloss: 'Until what time are you open?',
    literalGloss: 'What-time · until · is-open · [?].',
    grammarTopic: 'particles',
    tip: 'から marks when opening starts; まで marks when closing ends. Pair 何時 (what time) directly with まで + 開いていますか.',
    contrast: [/なんじまでにあいて|なんじにあいて/, 'Opening hours are an ongoing span, so use まで (not までに).'],
    listen: ['お店は午前九時から午後八時まで開いています。', 'When does the shop close?', '午後八時', '午前九時', '午後七時'],
    turns: [
      ['お電話ありがとうございます。', 'Ask politely until what time the shop is open.', '何時まで開いていますか', '何時までですか', '何時まで開いてますか'],
      ['午後九時まで営業しております。', 'Confirm politely: “Until nine o’clock?”', '九時までですか', '午後九時までですか', 'はい九時までですね'],
    ],
    transfer: [
      ['店員「はい、カフェです。」', 'Ask politely from what time (何時から) they are open.', '何時から開いていますか', '何時からですか', '何時から開いてますか'],
      ['店員「はい、どうぞ。」', 'Ask politely whether they are open until eight (八時まで).', '八時まで開いていますか', '八時までですか', '八時まで開いてますか'],
    ],
  },

  // =========================================================================
  // TIER 2 · DAILY ERRANDS (+4 NEW -> 10 TOTAL IN TIER 2)
  // =========================================================================
  {
    id: 'restaurant_seat', title: 'Get a restaurant table', band: 'Daily life', who: 'Staff', register: 'Polite',
    requires: ['menu_point'], model: 'twoPeople be', gloss: 'Table for two.',
    literalGloss: 'Two-people · is(polite).',
    grammarTopic: 'blocks',
    tip: 'People counters 一人 (ひとり) and 二人 (ふたり) are special; from 三人 (さんにん) onward add にん. Follow with です when greeted by 「何名様ですか」.',
    contrast: [/ににんです|ふたりにです/, 'Two people is 二人 (ふたり), not ににん, and です follows directly without に.'],
    listen: ['窓側の席が空いております。どうぞ。', 'Which seat is available?', '窓側の席', '入口の席', '奥の席'],
    turns: [
      ['いらっしゃいませ。何名様ですか。', 'Say politely that there are two of you.', '二人です', '二人でお願いします', '二名です'],
      ['お席のご希望はありますか。', 'Politely request a window seat (窓側).', '窓側をお願いします', '窓側の席をお願いします', '窓側がいいです', '窓側でお願いします'],
    ],
    transfer: [
      ['店員「いらっしゃいませ。何名様でしょうか。」', 'Tell the host politely that you are a party of three (三人).', '三人です', '三名です', '三人でお願いします'],
      ['店員「ご注文はお決まりですか。」', 'Politely ask for one glass of water (お水).', 'お水をください', 'お水を一つください', 'お水をお願いします', 'お水を一つお願いします'],
    ],
    world: {
      arc: 1,
      focus: ['二人', '窓側', 'お水'],
      otherReply: ['かしこまりました。お飲み物は先にお持ちしますか。', 'Ask for water first.', 'お水をお願いします', 'お水をください'],
      goals: ['店員さんに「三人」だと丁寧に伝えてください。', '「お水」を一つ丁寧に頼んでください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'allergy_food', title: 'Food preferences & allergies', band: 'Daily life', who: 'Staff', register: 'Polite',
    requires: ['drinks'], model: 'spicy の topic notGoodAt be', gloss: 'I’m not good with spicy food.',
    literalGloss: 'Spicy-one-[topic] · weak-at · am(polite).',
    grammarTopic: 'blocks',
    tip: 'Add の after an い-adjective (辛いの) to mean “spicy ones / spicy food”. Pair with 苦手です to politely explain a dislike, or 「〜抜きでお願いします」 to leave an ingredient out.',
    contrast: [/からいながにがて|からいをにがて/, 'Use の (not な) after an い-adjective to turn it into a noun, and mark it with は or が before 苦手です.'],
    listen: ['このカレーは少し辛いですが、大丈夫ですか。', 'What is the clerk checking about the curry?', '辛さが大丈夫か', '氷を入れるか', '温めるか'],
    turns: [
      ['苦手な食べ物はありますか。', 'Say politely that you are not good with spicy food.', '辛いのは苦手です', '辛いものが苦手です', '辛い食べ物が苦手です', '辛いのはちょっと苦手です'],
      ['では、辛くないメニューにしますね。', 'Thank them politely and say “that works” (大丈夫です / お願いします).', 'ありがとうございますお願いします', 'お願いします', 'それで大丈夫です', 'はいお願いします'],
    ],
    transfer: [
      ['店員「アレルギーなどはありますか。」', 'Tell the server politely that you have a shrimp (えび) allergy.', 'えびのアレルギーがあります', 'えびアレルギーです', 'えびが食べられません', 'えびはアレルギーがあります'],
      ['店員「トッピングはどうなさいますか。」', 'Ask politely for it without nuts (ナッツ抜き).', 'ナッツ抜きでお願いします', 'ナッツ抜きにしてください', 'ナッツ抜きでください'],
    ],
    world: {
      arc: 1,
      focus: ['辛い', '苦手', 'アレルギー', 'えび', 'ナッツ'],
      otherReply: ['かしこまりました。抜いてお作りしますね。', 'Confirm politely.', 'お願いします', 'ありがとうございます'],
      goals: ['「えび」のアレルギーがあると丁寧に伝えてください。', '「ナッツ抜き」でお願いしてください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'pay_method', title: 'Choose how to pay', band: 'Daily life', who: 'Staff', register: 'Polite',
    requires: ['konbini_bag'], model: 'cardPay at canPay', gloss: 'Can I pay by card?',
    literalGloss: 'Card-[by means of] · can-pay · [?].',
    grammarTopic: 'particles',
    tip: 'Particle で marks the tool or payment method: カードで (by card), 現金で (in cash). Potential verb 払えますか politely asks “is it possible to pay?”.',
    contrast: [/かーどにはらえ|かーどをはらえますか/, 'Payment method takes で (means/instrument), never に or を.'],
    listen: ['お会計はカードでも現金でも払えますよ。', 'Which payment methods are accepted?', 'カードも現金も', '現金だけ', 'カードだけ'],
    turns: [
      ['お会計、千二百円になります。', 'Ask politely if you can pay by card.', 'カードで払えますか', 'カードは使えますか', 'カードでお願いします', 'クレジットカードで払えますか'],
      ['はい、カードで大丈夫です。ご一緒ですか。', 'Say politely that you will pay together (一緒でお願いします) or by card.', 'はい一緒でお願いします', '一緒でお願いします', 'カードでお願いします'],
    ],
    transfer: [
      ['店員「お会計はご一緒でよろしいですか。」', 'Politely ask to pay separately using 別々.', '別々でお願いします', 'お会計は別々でお願いします', '別々にしてください'],
      ['店員「お支払い方法はいかがなさいますか。」', 'Say politely that you will pay in cash (現金).', '現金で払います', '現金でお願いします', '現金にします'],
    ],
    world: {
      arc: 1,
      focus: ['カード', '払えますか', '別々', '現金'],
      otherReply: ['かしこまりました。現金でお預かりします。', 'Acknowledge politely.', 'お願いします', 'ありがとうございます'],
      goals: ['お会計を「別々」でお願いしてください。', '「現金」で払うと丁寧に伝えてください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'shop_size', title: 'Ask for another size', band: 'Daily life', who: 'Staff', register: 'Polite',
    requires: ['price_ask'], model: 'otherOne sizeWord topic existsPolite', gloss: 'Do you have another size?',
    literalGloss: 'Another · size-[topic] · exists(polite) · [?].',
    grammarTopic: 'blocks',
    tip: '「別の〜はありますか」 is a Swiss-army-knife shopping phrase; swap サイズ (size) for 色 (color) anytime. 「試着してもいいですか」 asks to try something on.',
    contrast: [/べつのさいずがありますか$|さいずにいますか/, 'Use あります (inanimate) for sizes/items, not います.'],
    listen: ['こちらのシャツ、青い色もありますよ。', 'What other option does the clerk mention?', '青い色', '大きいサイズ', '赤い色'],
    turns: [
      ['サイズなど、お探しのものはありますか。', 'Ask politely if they have another size.', '別のサイズはありますか', '他のサイズはありますか', 'もっと大きいサイズはありますか'],
      ['はい、大きいサイズをお持ちしますね。', 'Ask politely if they also have another color (別の色).', '別の色はありますか', '他の色はありますか', '別の色もありますか'],
    ],
    transfer: [
      ['店員「いかがですか。」', 'Ask politely if they have a smaller (小さい) size.', '小さいサイズはありますか', 'もっと小さいサイズはありますか', '小さいのはありますか'],
      ['店員「鏡はこちらにございます。」', 'Ask politely if you may try it on (試着).', '試着してもいいですか', '試着できますか', '試着してもよろしいですか'],
    ],
    world: {
      arc: 1,
      focus: ['別の', 'サイズ', '試着', '大きい', '小さい', '色'],
      otherReply: ['はい、試着室へご案内します。', 'Thank them politely.', 'お願いします', 'ありがとうございます'],
      goals: ['もっと「小さい」サイズがあるか聞いてください。', '「試着」してよいか丁寧に聞いてください。'],
      branchSplit: 2,
    },
  },

  // =========================================================================
  // TIER 3 · EVERYDAY LIFE & PROBLEMS (+3 NEW -> 10 TOTAL IN TIER 3)
  // =========================================================================
  {
    id: 'clinic_symptom', title: 'Explain how you feel', band: 'Social fluency', who: 'Staff', register: 'Polite',
    requires: ['allergy_food'], model: 'head focus hurts be', gloss: 'I have a headache.',
    literalGloss: 'Head-[subject] · painful · is(polite).',
    grammarTopic: 'particles',
    tip: 'Body part + が + 痛いです describes pain clearly: 頭が痛いです (headache), 喉が痛いです (sore throat). Add 昨日から (since yesterday) to give duration.',
    contrast: [/あたまをいたいです|のどをいたい/, 'Pain describes a state of your body part, so mark the body part with が, never を.'],
    listen: ['昨日から喉が痛いので、薬を買いに来ました。', 'What symptom started yesterday?', '喉の痛み', '頭の痛み', '熱'],
    turns: [
      ['今日はどうされましたか。', 'Explain politely that your head hurts (頭が痛いです).', '頭が痛いです', '昨日から頭が痛いです', '頭が痛いんです'],
      ['熱はありますか。', 'Explain politely that your throat hurts too (喉も痛いです).', '喉も痛いです', '喉が痛いです', 'はい喉も痛いです'],
    ],
    transfer: [
      ['医師「いつから調子が悪いですか。」', 'Say politely that you have had a fever since yesterday (昨日から熱があります).', '昨日から熱があります', '昨日から熱が出ました', '熱が昨日からあります'],
      ['薬剤師「どのような薬をお探しですか。」', 'Politely ask for throat medicine (喉の薬).', '喉の薬をください', '喉の薬をお願いします', '喉の薬はありますか'],
    ],
    world: {
      arc: 2,
      focus: ['頭', '痛い', '喉', '熱', '薬', '昨日'],
      otherReply: ['お大事になさってください。', 'Thank them politely.', 'ありがとうございます', 'ありがとうございました'],
      goals: ['「昨日から熱がある」と丁寧に伝えてください。', '「喉の薬」がほしいと丁寧に伝えてください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'wifi_seat', title: 'Wi-Fi & power at a café', band: 'Social fluency', who: 'Staff', register: 'Polite',
    requires: ['charge'], model: 'wifi topic canUse', gloss: 'Can I use Wi-Fi here?',
    literalGloss: 'Wi-Fi-[topic] · can-use(polite) · [?].',
    grammarTopic: 'conjugation',
    tip: '使う (use) shifts to the potential stem 使え + ますか = 「使えますか」 (“is it usable?”). Swap Wi-Fi for コンセント (outlet) or カード (card) effortlessly.',
    contrast: [/わいふぁいをつかいますか|つかうますか/, 'Use the potential form 使えますか to ask whether you CAN use something.'],
    listen: ['パスワードはレシートの下に書いてありますよ。', 'Where is the Wi-Fi password written?', 'レシートの下', 'メニューの裏', '入口の紙'],
    turns: [
      ['いらっしゃいませ。お席へどうぞ。', 'Ask politely whether you can use Wi-Fi here.', 'Wi-Fiは使えますか', 'ワイファイは使えますか', 'ここはWi-Fiが使えますか', 'Wi-Fiありますか'],
      ['はい、使えますよ。ほかに何かありますか。', 'Ask politely if there is a seat with a power outlet (コンセント).', 'コンセントのある席はありますか', 'コンセントはありますか', 'コンセントは使えますか'],
    ],
    transfer: [
      ['店員「Wi-Fiは無料で使えますよ。」', 'Politely ask what the Wi-Fi password (パスワード) is.', 'パスワードは何ですか', 'パスワードを教えてください', 'Wi-Fiのパスワードは何ですか'],
      ['店員「お一人様ですか。」', 'Ask politely if a seat with an outlet (コンセント) is free (空いてますか).', 'コンセントのある席は空いていますか', 'コンセントのある席は空いてますか', 'コンセントの席は空いていますか'],
    ],
    world: {
      arc: 2,
      focus: ['Wi-Fi', '使えますか', 'パスワード', 'コンセント', '席'],
      otherReply: ['はい、窓側の席にコンセントがありますよ。', 'Thank them politely.', 'ありがとうございます', '助かります'],
      goals: ['Wi-Fiの「パスワード」を丁寧に聞いてください。', '「コンセント」のある席が空いているか聞いてください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'small_talk', title: 'Chat about your weekend', band: 'Social fluency', who: 'Classmate', register: 'Polite',
    requires: ['invite'], model: 'weekendTime topic whatObj object didPolite', gloss: 'What did you do over the weekend?',
    literalGloss: 'Weekend-[topic] · what-[object] · did(polite) · [?].',
    grammarTopic: 'conjugation',
    tip: 'Past polite verbs end in ました: しました (did), 見ました (watched). Past い-adjectives drop い and add かった: 楽しい → 楽しかったです (it was fun).',
    contrast: [/たのしいでした|しますた/, 'For past tense of an い-adjective like 楽しい, replace い with かった (楽しかったです), never 楽しいでした.'],
    listen: ['週末は友達と映画を見ました。すごく楽しかったです。', 'How was the movie?', 'すごく楽しかった', '少し長かった', '難しかった'],
    turns: [
      ['おはようございます。週末はいかがでしたか。', 'Ask back politely what they did over the weekend.', '週末は何をしましたか', '何をしましたか', '週末はどうでしたか'],
      ['カフェで本を読みました。そちらは？', 'Say politely that you watched a movie (映画を見ました).', '映画を見ました', '週末に映画を見ました', '友達と映画を見ました'],
    ],
    transfer: [
      ['同級生「週末は何をしましたか。」', 'Reply politely that you watched a movie.', '映画を見ました', '家で映画を見ました', '週末に映画を見ました'],
      ['同級生「その映画、どうでしたか。」', 'Say politely that it was fun (楽しかったです).', '楽しかったです', 'すごく楽しかったです', 'とても楽しかったです'],
    ],
    world: {
      arc: 2,
      focus: ['週末', '映画', '見ました', '楽しかった', '料理'],
      otherReply: ['いいですね、今度私も見てみます。', 'Recommend it politely.', 'おすすめですよ', 'ぜひ見てみてください'],
      goals: ['週末に「映画を見た」と丁寧に答えてください。', '映画が「楽しかった」と感想を伝えてください。'],
      branchSplit: 2,
    },
  },

  // =========================================================================
  // TIER 4 · TRANSIT, SERVICES & POLITE NUANCE (+4 NEW -> 10 TOTAL IN TIER 4)
  // =========================================================================
  {
    id: 'hotel_checkin', title: 'Hotel check-in & luggage', band: 'Register', who: 'Staff', register: 'Polite',
    requires: ['courtesy'], model: 'luggage object canStore', gloss: 'Could I store my luggage here?',
    literalGloss: 'Luggage-[object] · can-entrust(polite) · [?].',
    grammarTopic: 'conjugation',
    tip: '預ける (entrust/check luggage) is an ichidan verb, so its polite potential is 預けられますか (“may I leave it with you?”). Useful before check-in or after check-out.',
    contrast: [/にもつをあずかりますか|にもつにあずけられ/, '預かる means YOU keep someone else’s bag. Use 預ける (預けられますか) when leaving YOUR luggage at the desk.'],
    listen: ['朝食は朝七時から九時まで二階でご用意しております。', 'When is breakfast served?', '七時から九時', '六時から八時', '八時から十時'],
    turns: [
      ['いらっしゃいませ。チェックインですか。', 'Ask politely if you can leave your luggage before check-in.', '荷物を預けられますか', '荷物を預けてもいいですか', '荷物を預かってもらえますか'],
      ['はい、喜んでお預かりいたします。お名前をいただけますか。', 'Give a reservation name (for example, アイリ) politely to confirm the reservation.', 'アイリです予約しています', '予約しているアイリです', 'アイリと申します', 'アイリです', '愛理です'],
    ],
    transfer: [
      ['フロント「いらっしゃいませ。」', 'Say politely that you have a reservation under アイリ.', '予約しているアイリです', 'アイリです予約しています', 'チェックインをお願いしますアイリです', '予約しています'],
      ['フロント「お部屋の鍵でございます。」', 'Ask politely from what time breakfast (朝食) starts.', '朝食は何時からですか', '朝食は何時から食べられますか', '朝食の時間は何時からですか'],
    ],
    world: {
      arc: 3,
      focus: ['荷物', '預けられますか', '予約', '朝食', '鍵'],
      otherReply: ['はい、午前七時から九時まででございます。', 'Thank them politely.', 'ありがとうございます', '分かりました'],
      goals: ['「予約」している名前を伝えてチェックインしてください。', '「朝食」が何時からか丁寧に聞いてください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'phone_reserve', title: 'Make a booking', band: 'Register', who: 'Staff', register: 'Polite',
    requires: ['hotel_checkin'], model: 'tomorrow の sevenClock time wantReserve', gloss: 'I’d like to make a reservation for 7 tomorrow.',
    literalGloss: 'Tomorrow-’s · 7:00-[at] · want-to-reserve(polite).',
    grammarTopic: 'conjugation',
    tip: 'Connect a day and time with の (明日の七時に), then finish with 予約したいです (want to reserve) or 予約をお願いしたいのですが (softer, even more polite).',
    contrast: [/あしたをよやく|よやくするたい/, 'Drop する to し before adding たい → 予約したいです.'],
    listen: ['明日の七時、二名様でご予約承りました。', 'What details were confirmed?', '明日七時・二人', '今日七時・二人', '明日六時・三人'],
    turns: [
      ['お電話ありがとうございます。ご用件をどうぞ。', 'Say politely you want to reserve for 7 o’clock tomorrow.', '明日の七時に予約したいです', '明日七時に予約したいです', '明日の七時で予約をお願いしたいです'],
      ['ありがとうございます。何名様でしょうか。', 'Say politely that it is for two people (二人です).', '二人です', '二名です', '二人でお願いします'],
    ],
    transfer: [
      ['店員「ご予約ですね。何名様でしょうか。」', 'Say politely that you want to book for two people (二人).', '二人で予約したいです', '二人でお願いします', '二名で予約したいです', '二人です'],
      ['店員「日時をお知らせください。」', 'Ask politely if Saturday at six (土曜日の六時) is possible.', '土曜日の六時に変更できますか', '土曜日の六時は空いていますか', '土曜日の六時でお願いできますか', '土曜日の六時は大丈夫ですか'],
    ],
    world: {
      arc: 3,
      focus: ['予約', '予約したいです', '名前', '七時', '二人'],
      otherReply: ['かしこまりました。お名前をお伺いできますか。', 'Give your name politely (for example, アイリです).', 'アイリです', 'アイリと申します', '愛理です'],
      goals: ['「二人」で予約したいと丁寧に伝えてください。', '「土曜日の六時」に変更できるか丁寧に聞いてください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'work_confirm', title: 'Confirm a task politely', band: 'Register', who: 'Coordinator', register: 'Polite',
    requires: ['courtesy'], model: 'checkPolite proceedPolite', gloss: 'Confirmed. I’ll move ahead with it.',
    literalGloss: 'Confirmed(polite) · will-proceed(polite).',
    grammarTopic: 'conjugation',
    tip: '承知しました (understood, formal) and 確認しました (checked/confirmed) are daily essentials in Japanese work chat and email. Pair with 進めます (I’ll proceed) or 共有します (I’ll share).',
    contrast: [/りょうかいしましたです|すすみます$/, '進めます (transitive) means YOU move the task forward. Never stack です after しました.'],
    listen: ['資料を確認しました。今日中に共有しますね。', 'When will the speaker share the document?', '今日中', '明日', '来週'],
    turns: [
      ['この内容で進めていただけますか。', 'Confirm politely that you checked it and will proceed.', '確認しました進めます', '承知しました進めます', 'はい確認しました進めます'],
      ['終わったら共有をお願いします。', 'Promise politely to share it (共有します) once finished.', '終わったら共有します', '承知しました終わったら共有します', 'はい共有します'],
    ],
    transfer: [
      ['担当者「資料の共有をお願いできますか。」', 'Accept formally with 承知しました and say you will share it (共有します).', '承知しましたすぐ共有します', '承知しました共有します', 'はい承知しました共有します'],
      ['担当者「何か気になる点はありますか。」', 'Politely say you have something you want to consult (相談) about.', '少し相談したいことがあります', '相談したいことがあります', '少しご相談があります'],
    ],
    world: {
      arc: 3,
      focus: ['確認しました', '進めます', '承知しました', '共有します', '相談'],
      otherReply: ['はい、いつでもどうぞ。', 'Thank them politely.', 'ありがとうございます', '助かります'],
      goals: ['依頼を「承知しました」と受け、すぐ「共有」すると伝えてください。', '少し「相談」したいことがあると丁寧に伝えてください。'],
      branchSplit: 2,
    },
  },
  {
    id: 'soft_request', title: 'Make a delicate polite request', band: 'Advanced nuance', who: 'Coordinator', register: 'Formal',
    requires: ['negotiate', 'work_confirm'], model: 'aLittle timeHonor possible', gloss: 'Would you have a brief moment?',
    literalGloss: 'A-little · your-time · would-it-be-acceptable?.',
    grammarTopic: 'particles',
    tip: 'Cushioning requests is the heart of Japanese politeness: open with 少しお時間よろしいでしょうか (“do you have a moment?”) or お手数ですが (“sorry to trouble you, but…”), and close with 助かります (“that would really help”).',
    contrast: [/じかんがよろしいか|かくにんしてくださいです/, 'Pair お時間 with よろしいでしょうか, and never attach です after ください.'],
    listen: ['お手数ですが、明日までにご確認いただけますか。', 'What is the speaker politely requesting?', '明日までの確認', '今日の会議', '駅の変更'],
    turns: [
      ['はい、どうされましたか。', 'Ask politely whether they have a quick moment (少しお時間よろしいでしょうか).', '少しお時間よろしいでしょうか', '今少しお時間よろしいでしょうか', '少しよろしいでしょうか'],
      ['ええ、大丈夫ですよ。何でしょうか。', 'Politely ask them to check it using 確認していただけますか.', '確認していただけますか', 'お手数ですが確認していただけますか', 'こちらを確認していただけますか'],
    ],
    transfer: [
      ['担当者「はい、何でしょうか。」', 'Open with お手数ですが and politely ask them to check it.', 'お手数ですが確認していただけますか', 'お手数ですがご確認いただけますか', 'お手数ですが確認をお願いします'],
      ['担当者「分かりました、今日中に見ておきますね。」', 'Express warm polite gratitude using 助かります.', 'ありがとうございます助かります', '助かりますありがとうございます', '大変助かります'],
    ],
    world: {
      arc: 3,
      focus: ['少し', 'お時間', 'お手数ですが', '助かります', '確認していただけますか'],
      otherReply: ['いえいえ、とんでもないです。', 'Close politely.', 'よろしくお願いいたします', 'ありがとうございます'],
      goals: ['「お手数ですが」を添えて、確認をお願いしてください。', '手伝ってくれて「助かります」と丁寧に感謝してください。'],
      branchSplit: 2,
    },
  },
];
