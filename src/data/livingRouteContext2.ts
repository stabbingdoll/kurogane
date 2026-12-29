/**
 * KUROGANE · Living Japanese 2.0 Contextual Metadata for ALL 60 Routes
 *
 * Track 2A / JAPANESE_PROFICIENCY_ROADMAP.md:
 * Enriches every single Living Japanese route (Foundation -> Daily Life ->
 * Social Fluency -> Media -> Register -> Advanced Nuance) with:
 *   - Real-world medium & social distance
 *   - Featured sense-level vocabulary IDs linked to LIVING_SENSE_LEXICON
 *   - Natural collocation chunks with readings & English glosses
 *   - Register shift side-by-side (e.g. Casual <-> Polite / Formal)
 *   - Listening nuance / spoken reduction cue for the Listening step
 *   - Concise AI.RI contextual coach insight (zero em-dashes)
 */

import type { LivingUsageMedium } from './livingSenseLexicon';

export interface LivingRouteContext2 {
  routeId: string;
  tier: 1 | 2 | 3 | 4;
  medium: LivingUsageMedium;
  socialDistance: string;
  featuredSenseIds: string[];
  collocationChunks: Array<{ jp: string; reading: string; en: string }>;
  registerShift: {
    fromLabel: string;
    fromJp: string;
    fromReading: string;
    toLabel: string;
    toJp: string;
    toReading: string;
    why: string;
  };
  listeningNuanceCue: {
    spokenReductionNote: string;
    keyCueJp: string;
    keyCueReading: string;
    cueMeaning: string;
  };
  airiContextualCoach: string;
}

export const LIVING_ROUTE_CONTEXT_2: Record<string, LivingRouteContext2> = {
  // === TIER 1 · FOUNDATION & CORE DAILY ===
  locate: {
    routeId: 'locate', tier: 1, medium: 'line_texting', socialDistance: 'Close friend',
    featuredSenseIds: ['iru#animate_location', 'mou#already_now', 'doko#where'],
    collocationChunks: [
      { jp: '今駅にいるよ', reading: 'いまえきにいるよ', en: 'I am at the station now' },
      { jp: 'もう改札の前にいる', reading: 'もうかいさつのまえにいる', en: 'already by the ticket gate' },
      { jp: 'まだカフェにいる', reading: 'まだかふぇにいる', en: 'still at the café' },
    ],
    registerShift: {
      fromLabel: 'Friends / LINE', fromJp: '今、公園にいるよ。', fromReading: 'いま、こうえんにいるよ。',
      toLabel: 'Polite / Mentor', toJp: '今、公園におります。', toReading: 'いま、こうえんにおります。',
      why: 'Switch いる → います (or humble おります) and drop trailing よ when updating a teacher or client.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Friends often shorten 公園にいるよ slightly and end softly with a rising-warm よ.',
      keyCueJp: 'にいるよ', keyCueReading: 'にいるよ', cueMeaning: 'static pin (location of person)',
    },
    airiContextualCoach: 'Drop 私は when context is clear. Anchor static locations with に + いる, never で.',
  },
  ask: {
    routeId: 'ask', tier: 1, medium: 'polite_service', socialDistance: 'Stranger / Station staff',
    featuredSenseIds: ['sumimasen#excuse_me', 'doko#where', 'kiku#ask'],
    collocationChunks: [
      { jp: 'すみません、改札はどこですか', reading: 'すみません、かいさつはどこですか', en: 'excuse me, where is the gate?' },
      { jp: '南口はどちらですか', reading: 'みなみぐちはどちらですか', en: 'which way is the south exit?' },
    ],
    registerShift: {
      fromLabel: 'Friends', fromJp: '入口どこ？', fromReading: 'いりぐちどこ？',
      toLabel: 'Polite / Staff', toJp: '入口はどちらですか。', toReading: 'いりぐちはどちらですか。',
      why: 'Add は and ですか (and upgrade どこ → どちら) when speaking to staff or strangers.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'In stations, listen for the landmark noun right before はどこですか / はどちらですか.',
      keyCueJp: 'どちらですか', keyCueReading: 'どちらですか', cueMeaning: 'polite "where / which direction"',
    },
    airiContextualCoach: 'Question words like どこ never take は directly behind them. Frame the known landmark with は first.',
  },
  wait: {
    routeId: 'wait', tier: 1, medium: 'line_texting', socialDistance: 'Classmate / Friend',
    featuredSenseIds: ['matsu#wait_for', 'chotto#small_amount', 'mou#already_now'],
    collocationChunks: [
      { jp: '駅前で待ってるね', reading: 'えきまえでまってるね', en: 'waiting in front of the station' },
      { jp: '改札で待つ', reading: 'かいさつでまつ', en: 'wait at the ticket gate' },
      { jp: 'ちょっと待ってて', reading: 'ちょっとまってて', en: 'hang on waiting for me' },
    ],
    registerShift: {
      fromLabel: 'Casual ongoing', fromJp: '駅前で待ってるよ。', fromReading: 'えきまえでまってるよ。',
      toLabel: 'Polite ongoing', toJp: '駅前でお待ちしております。', toReading: 'えきまえでおまちしております。',
      why: 'Contraction 待ってる drops い from 待っている; formal updates swap to 待っています / お待ちしております.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Natural speech contracts 待っている → 待ってる, losing the い sound between て and る.',
      keyCueJp: '待ってる', keyCueReading: 'まってる', cueMeaning: 'already waiting right now',
    },
    airiContextualCoach: 'Contrast 駅にいる (map pin) with 駅前で待ってる (action stage).',
  },
  time: {
    routeId: 'time', tier: 1, medium: 'line_texting', socialDistance: 'Friend / Classmate',
    featuredSenseIds: ['tsuku#arrive_place', 'choudo#just_right', 'deru#leave'],
    collocationChunks: [
      { jp: '二時に駅に着く', reading: 'にじにえきにつく', en: 'arrive at the station at 2' },
      { jp: '六時前に着くよ', reading: 'ろくじまえにつくよ', en: 'get there before 6' },
    ],
    registerShift: {
      fromLabel: 'Friends', fromJp: '三時に学校に着くよ。', fromReading: 'さんじにがっこうにつくよ。',
      toLabel: 'Polite', toJp: '三時に学校に着きます。', toReading: 'さんじにがっこうにつきます。',
      why: 'Swap plain 着く to 着きます and drop よ for teachers or coordinators.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Catch the two separate に pins: clock time first, destination place second.',
      keyCueJp: '三時に駅に', keyCueReading: 'さんじにえきに', cueMeaning: 'clock time + destination pins',
    },
    airiContextualCoach: 'Exact hours take に while relative words like 今日 or 明日 stand completely bare.',
  },
  invite: {
    routeId: 'invite', tier: 1, medium: 'line_texting', socialDistance: 'Friend / Peer',
    featuredSenseIds: ['volitional_ou#lets_invite', 'sekkaku#rare_chance', 'sorosoro#about_time'],
    collocationChunks: [
      { jp: '明日カフェで会わない？', reading: 'あしたかふぇであわない？', en: 'wanna meet at a café tomorrow?' },
      { jp: '五時に東口で会おう', reading: 'ごじにひがしぐちであおう', en: 'let us meet at the east exit at 5' },
    ],
    registerShift: {
      fromLabel: 'Soft friend invite', fromJp: '明日、会わない？', fromReading: 'あした、あわない？',
      toLabel: 'Polite invite', toJp: '明日、お会いしませんか。', toReading: 'あした、おあいしませんか。',
      why: 'Negative-question invitations (会わない？ / 会いませんか) give the listener easy room to say yes or adjust.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Rising intonation turns negative 会わない？ into a warm invitation instead of a negation.',
      keyCueJp: '会わない？', keyCueReading: 'あわない？', cueMeaning: 'want to meet up?',
    },
    airiContextualCoach: 'Open with 会わない？ to check interest, then lock in the plan with volitional 会おう.',
  },
  arrive: {
    routeId: 'arrive', tier: 2, medium: 'line_texting', socialDistance: 'Friend / Traveling separately',
    featuredSenseIds: ['tsuku#arrive_place', 'renraku#get_in_touch', 'oshimashite#te_form_request'],
    collocationChunks: [
      { jp: '着いたら連絡してね', reading: 'ついたられんらくしてね', en: 'text me when you arrive' },
      { jp: '駅に着いたら連絡するよ', reading: 'えきについたられんらくするよ', en: 'I will text when I reach the station' },
    ],
    registerShift: {
      fromLabel: 'Casual request', fromJp: '着いたら連絡してね。', fromReading: 'ついたられんらくしてね。',
      toLabel: 'Polite promise', toJp: '着きましたらご連絡します。', toReading: 'つきましたらごれんらくします。',
      why: 'Flip て (ask you) vs る (promise I). Polite speech adds ご to 連絡します.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen sharply to the final syllable: て (request to listener) vs る (speaker promise).',
      keyCueJp: '連絡して / 連絡する', keyCueReading: 'れんらくして', cueMeaning: 'you text vs I will text',
    },
    airiContextualCoach: 'One ending syllable flips the actor completely. Check who sends the message before hitting check.',
  },
  delay: {
    routeId: 'delay', tier: 2, medium: 'line_texting', socialDistance: 'Friend / Group waiting',
    featuredSenseIds: ['okureru#be_late', 'node#calm_reason', 'gomen#casual_sorry', 'girigiri#barely_in_time'],
    collocationChunks: [
      { jp: '電車が遅れてるので十分遅れる', reading: 'でんしゃがおくれてるのでじゅっぷんおくれる', en: '10 min late because the train is delayed' },
      { jp: '待たせてごめんね', reading: 'またせてごめんね', en: 'sorry to keep you waiting' },
    ],
    registerShift: {
      fromLabel: 'Friends', fromJp: 'ごめん、電車が遅れてて十分遅れる。', fromReading: 'ごめん、でんしゃがおくれててじゅっぷんおくれる。',
      toLabel: 'Polite / Work', toJp: '申し訳ありません。電車が遅れているため、十分ほど遅れます。', toReading: 'もうしわけありません。でんしゃがおくれているため、じゅっぷんほどおくれます。',
      why: 'Upgrade ごめん → すみません / 申し訳ありません and pair ので / ため with duration + ほど.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Spoken Japanese contracts 遅れているので → 遅れてるので, keeping the cause fast and clear.',
      keyCueJp: '遅れてるので', keyCueReading: 'おくれてるので', cueMeaning: 'because it is running late',
    },
    airiContextualCoach: 'Lead with apology, name the calm reason with ので, and leave the duration bare before 遅れる.',
  },
  notice: {
    routeId: 'notice', tier: 3, medium: 'media_news', socialDistance: 'Public notice → friends',
    featuredSenseIds: ['kane#notice_change', 'kara_made#span_range', 'arakajime#beforehand'],
    collocationChunks: [
      { jp: '東口から西口に変更になった', reading: 'ひがしぐちからにしぐちにへんこうになった', en: 'moved from East Exit to West Exit' },
      { jp: '五時に変更になりました', reading: 'ごじにへんこうになりました', en: 'changed to 5 o’clock' },
    ],
    registerShift: {
      fromLabel: 'Notice board', fromJp: '集合場所は南口に変更になりました。', fromReading: 'しゅうごうばしょはみなみぐちにへんこうになりました。',
      toLabel: 'Relay to friend', toJp: '集合場所、南口になったみたいだからそこで会おう。', toReading: 'しゅうごうばしょ、みなみぐちになったみたいだからそこであおう。',
      why: 'Translate formal 変更になりました into crisp casual action when forwarding updates to friends.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Track the pair から (old/cancelled) → に (new/active) to avoid going to the wrong exit.',
      keyCueJp: 'に変更になりました', keyCueReading: 'にへんこうになりました', cueMeaning: 'officially changed to',
    },
    airiContextualCoach: 'Notices always bury the old plan before から and place the real destination right before に.',
  },
  courtesy: {
    routeId: 'courtesy', tier: 3, medium: 'workplace', socialDistance: 'Senior colleague / Mentor',
    featuredSenseIds: ['renraku#get_in_touch', 'yoroshiku#casual_favor', 'komaru_ask#polite_soft_request'],
    collocationChunks: [
      { jp: '到着したらご連絡します', reading: 'とうちゃくしたらごれんらくします', en: 'I will contact you upon arrival' },
      { jp: 'よろしくお願いいたします', reading: 'よろしくおねがいいたします', en: 'thank you kindly in advance' },
    ],
    registerShift: {
      fromLabel: 'Friends', fromJp: '着いたら連絡するね。', fromReading: 'ついたられんらくするね。',
      toLabel: 'Polite / Formal', toJp: '着き次第、ご連絡いたします。', toReading: 'つきしだい、ごれんらくいたします。',
      why: 'Prefix ご raises politeness on your own humble action toward a senior person.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Polite closers drop final よ/ね and settle intonation firmly downward at します / いたします.',
      keyCueJp: 'ご連絡します', keyCueReading: 'ごれんらくします', cueMeaning: 'humble promise to update',
    },
    airiContextualCoach: 'Same skeleton as casual Japanese, elevated with clean prefixes (ご/お) and calm endings.',
  },
  negotiate: {
    routeId: 'negotiate', tier: 4, medium: 'workplace', socialDistance: 'Coordinator / Client',
    featuredSenseIds: ['muzukashii#polite_refusal', 'chotto#soft_refusal', 'ikaga#formal_proposal', 'daijoubu#reassure'],
    collocationChunks: [
      { jp: '四時は難しいのですが', reading: 'よじはむずかしいのですが', en: '4 o’clock is difficult for me, so...' },
      { jp: '五時はいかがでしょうか', reading: 'ごじはいかがでしょうか', en: 'how would 5 suit you?' },
    ],
    registerShift: {
      fromLabel: 'Direct friend', fromJp: '四時は無理。五時はどう？', fromReading: 'よじはむり。ごじはどう？',
      toLabel: 'Diplomatic formal', toJp: '四時は少し難しいのですが、五時はいかがでしょうか。', toReading: 'よじはすこしむずかしいのですが、ごじはいかがでしょうか。',
      why: 'Pair hedged refusal (難しいのですが) immediately with a concrete alternative (いかがでしょうか).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'A trailing のですが or ちょっと… already carries the refusal before any negative verb appears.',
      keyCueJp: '難しいのですが', keyCueReading: 'むずかしいのですが', cueMeaning: 'gentle indirect refusal cushion',
    },
    airiContextualCoach: 'Never stop at the refusal. Offering a backup slot keeps professional coordination effortless.',
  },
  drinks: {
    routeId: 'drinks', tier: 1, medium: 'casual_spoken', socialDistance: 'Friend at a café',
    featuredSenseIds: ['yappari#as_expected', 'toriaezu#for_now', 'hoshii#want_item'],
    collocationChunks: [
      { jp: '冷たい紅茶にする', reading: 'つめたいこうちゃにする', en: 'I will go with iced black tea' },
      { jp: 'やっぱりこれにする', reading: 'やっぱりこれにする', en: 'actually I will pick this one' },
    ],
    registerShift: {
      fromLabel: 'To friend', fromJp: '冷たい紅茶にするよ。', fromReading: 'つめたいこうちゃにするよ。',
      toLabel: 'To barista', toJp: 'アイスティーをお願いします。', toReading: 'あいすてぃーをおねがいします。',
      why: 'Use にする when deciding with friends, and をお願いします / をください when ordering from staff.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Watch for 〜にする (decision) vs 〜がいい (preference) in café exchanges.',
      keyCueJp: 'にするよ', keyCueReading: 'にするよ', cueMeaning: 'I have decided on...',
    },
    airiContextualCoach: 'Decision marker にする handles menu choices far more naturally than saying 私は〜を買います.',
  },
  share: {
    routeId: 'share', tier: 1, medium: 'casual_spoken', socialDistance: 'Friend at a bakery',
    featuredSenseIds: ['volitional_ou#lets_invite', 'sekkaku#rare_chance', 'mottainai#wasteful'],
    collocationChunks: [
      { jp: '半分に分けよう', reading: 'はんぶんにわけよう', en: 'let us split it in half' },
      { jp: 'せっかく来たから頼もう', reading: 'せっかくきたからたのもう', en: 'since we came, let us order' },
    ],
    registerShift: {
      fromLabel: 'Casual proposal', fromJp: '半分こしようよ。', fromReading: 'はんぶんこしようよ。',
      toLabel: 'Polite suggestion', toJp: 'よろしければ、半分ずつにしませんか。', toReading: 'よろしければ、はんぶんずつにしませんか。',
      why: 'Soften casual volitional 〜よう to 〜ませんか when sharing with someone you know less closely.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen for ずつ (each) and 半分こ (casual "go halves").',
      keyCueJp: '半分ずつ', keyCueReading: 'はんぶんずつ', cueMeaning: 'half each',
    },
    airiContextualCoach: 'せっかく plus から is natural Japanese glue for making the most of a shared outing.',
  },
  photos: {
    routeId: 'photos', tier: 1, medium: 'casual_spoken', socialDistance: 'Friend / Travel companion',
    featuredSenseIds: ['toru_photo#capture', 'oshimashite#te_form_request', 'toru#take_rest'],
    collocationChunks: [
      { jp: '写真撮ってもいい？', reading: 'しゃしんとってもいい？', en: 'okay if I take a photo?' },
      { jp: 'SNSには載せないでね', reading: 'えすえぬえすにはのせないでね', en: 'please do not post it on SNS' },
    ],
    registerShift: {
      fromLabel: 'Friends', fromJp: '写真撮ってもいい？', fromReading: 'しゃしんとってもいい？',
      toLabel: 'Polite / Shop', toJp: 'お写真を撮ってもよろしいでしょうか。', toReading: 'おしゃしんをとってもよろしいでしょうか。',
      why: 'Permission frame 〜てもいい scales seamlessly up to 〜てもよろしいでしょうか.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Always hear the kanji distinction in context: 撮る (camera/photo) vs 取る (notes/rest).',
      keyCueJp: '載せないで', keyCueReading: 'のせないで', cueMeaning: 'please do not upload/post',
    },
    airiContextualCoach: 'Check both sides of photo etiquette: ask 撮ってもいい？ and honor 載せないで.',
  },
  rain: {
    routeId: 'rain', tier: 1, medium: 'casual_spoken', socialDistance: 'Friend caught in rain',
    featuredSenseIds: ['kasu#lend', 'kariru#borrow', 'tasukaru#lifesaver_thanks', 'shouganai#cant_be_helped'],
    collocationChunks: [
      { jp: '傘を借りてもいい？', reading: 'かさをかりてもいい？', en: 'may I borrow an umbrella?' },
      { jp: '予備の傘貸してあげる', reading: 'よびのかさかしてあげる', en: 'I can lend you a spare' },
    ],
    registerShift: {
      fromLabel: 'Friends', fromJp: '傘貸してくれる？', fromReading: 'かさかしてくれる？',
      toLabel: 'Hotel / Shop', toJp: '傘をお借りできますか。', toReading: 'かさをおかりできますか。',
      why: 'Keep direction straight: 借りる pulls inward toward you; 貸す pushes outward.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Distinguish 貸して (you lend to me) from 借りて (I borrow from you).',
      keyCueJp: '借りてもいい', keyCueReading: 'かりてもいい', cueMeaning: 'permission to borrow',
    },
    airiContextualCoach: 'Rainy-season conversations hinge on keeping 貸す and 借りる arrows pointing cleanly.',
  },
  books: {
    routeId: 'books', tier: 2, medium: 'casual_spoken', socialDistance: 'Classmate / Study peer',
    featuredSenseIds: ['kariru#borrow', 'madeni#deadline', 'maniau#make_in_time', 'kara_made#span_range'],
    collocationChunks: [
      { jp: '金曜日までに返すね', reading: 'きんようびまでにかえすね', en: 'I will return it by Friday' },
      { jp: '図書館で借りる', reading: 'としょかんでかりる', en: 'borrow at the library' },
    ],
    registerShift: {
      fromLabel: 'Friends', fromJp: '来週までに返すよ。', fromReading: 'らいしゅうまでにかえすよ。',
      toLabel: 'Polite / Teacher', toJp: '来週までにお返しいたします。', toReading: 'らいしゅうまでにおかえしいたします。',
      why: 'Returning an item on time adds humble お〜いたします when addressing a teacher or staff.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Catch the tiny に after まで: までに locks a single return deadline.',
      keyCueJp: 'までに返す', keyCueReading: 'までにかえす', cueMeaning: 'return BY [date]',
    },
    airiContextualCoach: '借りる is ichidan (借りて). Pair every borrow with a clear までに deadline.',
  },
  pens: {
    routeId: 'pens', tier: 2, medium: 'casual_spoken', socialDistance: 'Classmate / Stationery shop',
    featuredSenseIds: ['hoshii#want_item', 'watashi_omission#topic_wa_vs_ga', 'size_betu#another_option'],
    collocationChunks: [
      { jp: '青いペンが欲しい', reading: 'あおいぺんがほしい', en: 'want a blue pen' },
      { jp: '別の色もあるよ', reading: 'べつのいろもあるよ', en: 'there are other colors too' },
    ],
    registerShift: {
      fromLabel: 'Personal wish', fromJp: '黒いペンが欲しいな。', fromReading: 'くろいぺんがほしいな。',
      toLabel: 'Shop request', toJp: '黒いペンを一本ください。', toReading: 'くろいぺんをいっぽんください。',
      why: 'Replace 欲しい with をください / をお願いします when actually ordering from staff.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Color adjectives link straight onto nouns with no の: 青いペン, 白いノート.',
      keyCueJp: 'が欲しい', keyCueReading: 'がほしい', cueMeaning: 'desire marks item with が',
    },
    airiContextualCoach: '欲しい is an adjective, so it always pulls が, never を.',
  },
  charge: {
    routeId: 'charge', tier: 2, medium: 'casual_spoken', socialDistance: 'Friend / Café',
    featuredSenseIds: ['juuden#battery_power', 'tasukaru#lifesaver_thanks', 'kasu#lend'],
    collocationChunks: [
      { jp: '充電が切れそう', reading: 'じゅうでんがきれそう', en: 'battery is about to die' },
      { jp: '充電器貸してもらえる？', reading: 'じゅうでんきかしてもらえる？', en: 'could you lend me a charger?' },
    ],
    registerShift: {
      fromLabel: 'Friend', fromJp: '充電させて！', fromReading: 'じゅうでんさせて！',
      toLabel: 'Café staff', toJp: '充電してもよろしいでしょうか。', toReading: 'じゅうでんしてもよろしいでしょうか。',
      why: 'Batteries always use 切れる (run out), never literal English "die".',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Hear 切れそう (about to run out) vs 切れた (already dead).',
      keyCueJp: '切れそう', keyCueReading: 'きれそう', cueMeaning: 'about to run out',
    },
    airiContextualCoach: 'Visual warning そう onto verb stem 切れ creates natural "almost dead".',
  },
  laundry: {
    routeId: 'laundry', tier: 2, medium: 'casual_spoken', socialDistance: 'Neighborhood laundromat',
    featuredSenseIds: ['nitsuzuite#check_out_laundry', 'oshimashite#te_form_request', 'mou#already_now'],
    collocationChunks: [
      { jp: 'もう服が乾いた', reading: 'もうふくがかわいた', en: 'the clothes are dry already' },
      { jp: '乾燥機で乾かす', reading: 'かんそうきでかわかす', en: 'dry in the dryer' },
    ],
    registerShift: {
      fromLabel: 'To self / friend', fromJp: 'まだ乾いてないね。', fromReading: 'まだかわいてないね。',
      toLabel: 'Polite inquiry', toJp: 'あと何分で乾きますか。', toReading: 'あとなんぷんでかわきますか。',
      why: 'Use 乾く (intransitive, が) for natural dryness and 乾かす (transitive, を) for running a machine.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Casual speech compresses 乾いていない → 乾いてない.',
      keyCueJp: '乾いてない', keyCueReading: 'かわいてない', cueMeaning: 'still not dry yet',
    },
    airiContextualCoach: 'Keep まだ coupled with 〜ていない whenever checking unfinished status.',
  },
  tickets: {
    routeId: 'tickets', tier: 3, medium: 'polite_service', socialDistance: 'Station window staff',
    featuredSenseIds: ['mai#flat_counter', 'kudasai#please_give_or_do', 'ikura#how_much'],
    collocationChunks: [
      { jp: '切符を二枚ください', reading: 'きっぷをにまいください', en: 'two tickets, please' },
      { jp: '片道一枚お願いします', reading: 'かたみちいちまいおねがいします', en: 'one one-way ticket please' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '二枚買うよ。', fromReading: 'にまいかうよ。',
      toLabel: 'Ticket counter', toJp: '新宿まで二枚お願いいたします。', toReading: 'しんじゅくまでにまいおねがいいたします。',
      why: 'Flat objects use 枚 (いちまい, にまい); float the counter cleanly before the request verb.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Distinguish 片道 (one-way) and 往復 (round-trip) before the counter.',
      keyCueJp: '二枚', keyCueReading: 'にまい', cueMeaning: 'two flat items/tickets',
    },
    airiContextualCoach: 'Counters stay particle-free between the noun+を and the verb.',
  },
  transferTrain: {
    routeId: 'transferTrain', tier: 3, medium: 'polite_service', socialDistance: 'Station attendant',
    featuredSenseIds: ['norikaeru#transfer_train', 'kakaru#time_cost', 'maniau#make_in_time'],
    collocationChunks: [
      { jp: '次の駅で乗り換える', reading: 'つぎのえきでのりかえる', en: 'transfer at the next stop' },
      { jp: 'どのくらいかかりますか', reading: 'どのくらいかかりますか', en: 'how long does it take?' },
    ],
    registerShift: {
      fromLabel: 'Self check', fromJp: '新宿で乗り換えるんだよね。', fromReading: 'しんじゅくでのりかえるんだよね。',
      toLabel: 'Asking staff', toJp: '新宿で山手線に乗り換えられますか。', toReading: 'しんじゅくでやまのてせんにのりかえられますか。',
      why: 'Station takes で (action stage) while the new train line takes に (destination).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Transit announcements pack で + line + に乗り換え into one quick breath.',
      keyCueJp: 'に乗り換え', keyCueReading: 'にのりかえ', cueMeaning: 'transfer onto [line]',
    },
    airiContextualCoach: 'Two particles, one sentence: で marks where you switch, に marks the line you board.',
  },
  lost: {
    routeId: 'lost', tier: 3, medium: 'polite_service', socialDistance: 'Lost-and-found desk',
    featuredSenseIds: ['otoshimono#lost_item', 'mitsukaru#be_found', 'sumimasen#excuse_me'],
    collocationChunks: [
      { jp: '電車に忘れ物をしました', reading: 'でんしゃにわすれものをしました', en: 'left something on the train' },
      { jp: '見つかり次第ご連絡します', reading: 'みつかりしだいごれんらくします', en: 'will contact you once found' },
    ],
    registerShift: {
      fromLabel: 'To friend', fromJp: '傘、電車に忘れちゃった。', fromReading: 'かさ、でんしゃにわすれちゃった。',
      toLabel: 'To station desk', toJp: '傘を電車に忘れてしまいました。', toReading: 'かさをでんしゃにわすれてしまいました。',
      why: 'Replace casual ちゃった with てしまいました and use 見つかる for lost items turning up.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Desk staff often reply with 見当たりません (not spotted yet) or 見つかり次第 (as soon as found).',
      keyCueJp: '見つかり次第', keyCueReading: 'みつかりしだい', cueMeaning: 'the moment it turns up',
    },
    airiContextualCoach: 'Where something stays behind takes に (電車に忘れた), not で.',
  },
  pickup: {
    routeId: 'pickup', tier: 3, medium: 'polite_service', socialDistance: 'Reception / Store counter',
    featuredSenseIds: ['sumi_pickup#receive_order', 'todoku#be_delivered', 'sumimasen#gratitude_apology'],
    collocationChunks: [
      { jp: '窓口で荷物を受け取る', reading: 'まどぐちでにもつをうけとる', en: 'pick up parcel at the window' },
      { jp: '予約番号はこちらです', reading: 'よやくばんごうはこちらです', en: 'here is the booking number' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '注文取りに来たよ。', fromReading: 'ちゅうもんときにきたよ。'.replace('とき', 'とりに'),
      toLabel: 'Polite counter', toJp: '注文の受け取りに伺いました。', toReading: 'ちゅうもんのうけとりにうかがいました。',
      why: '受け取る handles physical counter hand-offs; pair with humble 伺う when arriving formally.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen for お名前 / 番号 (name or pickup code) asked right after 受け取り.',
      keyCueJp: '受け取り', keyCueReading: 'うけとり', cueMeaning: 'pickup / collection',
    },
    airiContextualCoach: 'Hand-off location takes で: 窓口で受け取る.',
  },
  greet_name: {
    routeId: 'greet_name', tier: 1, medium: 'polite_service', socialDistance: 'First introduction',
    featuredSenseIds: ['hajimemashite#first_meet', 'yoroshiku#casual_favor'],
    collocationChunks: [
      { jp: 'はじめまして、よろしくお願いします', reading: 'はじめまして、よろしくおねがいします', en: 'nice to meet you' },
      { jp: 'これからよろしくね', reading: 'これからよろしくね', en: 'looking forward to hanging out' },
    ],
    registerShift: {
      fromLabel: 'Peer / Club', fromJp: 'はじめまして！よろしくね。', fromReading: 'はじめまして！よろしくね。',
      toLabel: 'Formal', toJp: 'はじめまして。よろしくお願いいたします。', toReading: 'はじめまして。よろしくおねがいいたします。',
      why: 'Omit 私は between はじめまして and your name to sound calm and natural.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'In fast intros, お願いします softens smoothly toward おねがいします with falling end pitch.',
      keyCueJp: 'はじめまして', keyCueReading: 'はじめまして', cueMeaning: 'first-time meeting only',
    },
    airiContextualCoach: 'Save はじめまして exclusively for meeting someone the very first time.',
  },
  price_ask: {
    routeId: 'price_ask', tier: 1, medium: 'polite_service', socialDistance: 'Shop clerk',
    featuredSenseIds: ['ikura#how_much', 'kore#demonstrative_near', 'watashi_omission#topic_wa_vs_ga'],
    collocationChunks: [
      { jp: 'これはいくらですか', reading: 'これはいくらですか', en: 'how much is this?' },
      { jp: '全部でいくらですか', reading: 'ぜんぶでいくらですか', en: 'how much altogether?' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: 'これいくら？', fromReading: 'これいくら？',
      toLabel: 'Polite shop', toJp: 'そちらはいくらですか。', toReading: 'そちらはいくらですか。',
      why: 'これ = near me, それ/そちら = near the clerk, あれ = across the shop.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Prices may be answered with 〜円になります or 〜円でございます.',
      keyCueJp: 'いくらですか', keyCueReading: 'いくらですか', cueMeaning: 'how much does it cost?',
    },
    airiContextualCoach: 'これ stands alone; switch to この only when placing a noun directly after it.',
  },
  menu_point: {
    routeId: 'menu_point', tier: 1, medium: 'polite_service', socialDistance: 'Café / Restaurant staff',
    featuredSenseIds: ['kudasai#please_give_or_do', 'kore#demonstrative_near', 'sumimasen#excuse_me'],
    collocationChunks: [
      { jp: 'こちらを一つください', reading: 'こちらをひとつください', en: 'one of this one, please' },
      { jp: 'すみません、注文お願いします', reading: 'すみません、ちゅうもんおねがいします', en: 'excuse me, ready to order' },
    ],
    registerShift: {
      fromLabel: 'Direct', fromJp: 'これをください。', fromReading: 'これをください。',
      toLabel: 'Polished', toJp: 'こちらをお願いします。', toReading: 'こちらをおねがいします。',
      why: 'Replacing これ with こちら and ください with お願いします softens every counter order.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen for counter confirmations like お一つ (one), 店内 (for here), お持ち帰り (to go).',
      keyCueJp: 'こちらを', keyCueReading: 'こちらを', cueMeaning: 'this one (polite pointing)',
    },
    airiContextualCoach: 'ください is a main verb after を; after て-form it acts as a polite auxiliary.',
  },
  konbini_bag: {
    routeId: 'konbini_bag', tier: 1, medium: 'polite_service', socialDistance: 'Convenience-store clerk',
    featuredSenseIds: ['daijoubu#polite_decline', 'kekkou#polite_decline', 'watashi_omission#topic_wa_vs_ga'],
    collocationChunks: [
      { jp: '袋は大丈夫です', reading: 'ふくろはだいじょうぶです', en: 'no bag needed, thanks' },
      { jp: 'レシートは大丈夫です', reading: 'れしーとはだいじょうぶです', en: 'no receipt, thanks' },
    ],
    registerShift: {
      fromLabel: 'Friendly modern', fromJp: 'あ、袋は大丈夫です。', fromReading: 'あ、ふくろはだいじょうぶです。',
      toLabel: 'Formal crisp', toJp: 'いえ、結構でございます。', toReading: 'いえ、けっこうでございます。',
      why: '大丈夫です sounds natural and friendly at konbini; avoid blunt いりません.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Clerks ask rapid-fire yes/no tags like 袋ご利用ですか / 温めますか / レシートよろしいですか.',
      keyCueJp: '大丈夫です', keyCueReading: 'だいじょうぶです', cueMeaning: 'no thanks (when offered)',
    },
    airiContextualCoach: 'Add は to contrast ("as for the bag, I am good") and pair with a light nod.',
  },
  time_now: {
    routeId: 'time_now', tier: 1, medium: 'polite_service', socialDistance: 'Store clerk / Staff',
    featuredSenseIds: ['kara_made#span_range', 'madeni#deadline', 'choudo#just_right'],
    collocationChunks: [
      { jp: '何時まで開いていますか', reading: 'なんじまであいていますか', en: 'until what time are you open?' },
      { jp: '九時から営業しています', reading: 'くじからえいぎょうしています', en: 'open from 9 o’clock' },
    ],
    registerShift: {
      fromLabel: 'Simple', fromJp: '何時までですか。', fromReading: 'なんじまでですか。',
      toLabel: 'Polite full', toJp: '本日は何時まで営業しておりますか。', toReading: 'ほんじつはなんじまでえいぎょうしておりますか。',
      why: 'Opening hours always use まで (continuous span), never deadline までに.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'ラストオーダー (last order) is often stated right before closing time.',
      keyCueJp: '何時まで', keyCueReading: 'なんじまで', cueMeaning: 'open until what time?',
    },
    airiContextualCoach: 'まで keeps the doors open; までに sets a one-time deadline.',
  },
  restaurant_seat: {
    routeId: 'restaurant_seat', tier: 2, medium: 'polite_service', socialDistance: 'Host / Restaurant staff',
    featuredSenseIds: ['hitori_futari#people_counter', 'sumimasen#excuse_me', 'yoyaku#make_booking'],
    collocationChunks: [
      { jp: '二人です', reading: 'ふたりです', en: 'party of two' },
      { jp: '空いている席はありますか', reading: 'あいているせきはありますか', en: 'are any seats open?' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '二人なんだけど、空いてる？', fromReading: 'ふたりなんだけど、あいてる？',
      toLabel: 'Polite host', toJp: '二人ですが、お席は空いておりますか。', toReading: 'ふたりですが、おせきはあいておりますか。',
      why: '1 person = ひとり, 2 people = ふたり (irregular native readings).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Hosts say 何名様ですか (how many guests?); answer smoothly with 二人です or 二名です.',
      keyCueJp: '何名様', keyCueReading: 'なんめいさま', cueMeaning: 'how many in your party?',
    },
    airiContextualCoach: 'Never say ににん. Two people is always ふたり.',
  },
  allergy_food: {
    routeId: 'allergy_food', tier: 2, medium: 'polite_service', socialDistance: 'Server / Chef',
    featuredSenseIds: ['nigate#not_great_with', 'daijoubu#polite_decline', 'hairyo#thoughtful_care'],
    collocationChunks: [
      { jp: '辛いものが苦手です', reading: 'からいものがにがてです', en: 'I do not handle spice well' },
      { jp: 'アレルギーがあります', reading: 'あれるぎーがあります', en: 'I have an allergy' },
    ],
    registerShift: {
      fromLabel: 'Taste preference', fromJp: '辛いのはちょっと苦手で…。', fromReading: 'からいのはちょっとにがてで…。',
      toLabel: 'Medical safety', toJp: 'ピーナッツのアレルギーがございます。', toReading: 'ぴーなっつのあれるぎーがございます。',
      why: 'Keep 苦手 strictly for preference; state アレルギーがあります unambiguously for safety.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Drop い before の to nominalize adjectives: 辛い + の = spicy one.',
      keyCueJp: '抜いてもらえますか', keyCueReading: 'ぬいてもらえますか', cueMeaning: 'could you leave it out?',
    },
    airiContextualCoach: '苦手 sounds polite for dislikes; アレルギー is required whenever health is at stake.',
  },
  pay_method: {
    routeId: 'pay_method', tier: 2, medium: 'polite_service', socialDistance: 'Cashier / Staff',
    featuredSenseIds: ['kaikei#pay_bill', 'azukaru#hold_for_someone'],
    collocationChunks: [
      { jp: 'カードで払えますか', reading: 'かーどではらえますか', en: 'can I pay by card?' },
      { jp: '別々でお願いします', reading: 'べつべつでおねがいします', en: 'separate checks please' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: 'カード使える？', fromReading: 'かーどつかえる？',
      toLabel: 'Polite', toJp: 'クレジットカードは使えますか。', toReading: 'くれじっとかーどはつかえますか。',
      why: 'Payment means always takes で (カードで, 現金で, 電子マネーで).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'When paying cash, expect 一万円お預かりします (holding your bill for change).',
      keyCueJp: 'お預かりします', keyCueReading: 'おあずかりします', cueMeaning: 'receiving your cash',
    },
    airiContextualCoach: 'Tools and payment methods take で, never に.',
  },
  shop_size: {
    routeId: 'shop_size', tier: 2, medium: 'polite_service', socialDistance: 'Retail clerk',
    featuredSenseIds: ['size_betu#another_option', 'choudo#just_right', 'pittari#exact_fit'],
    collocationChunks: [
      { jp: '別のサイズはありますか', reading: 'べつのさいずはありますか', en: 'do you have another size?' },
      { jp: '試着してもいいですか', reading: 'しちゃくしてもいいですか', en: 'may I try this on?' },
    ],
    registerShift: {
      fromLabel: 'Quick ask', fromJp: 'Mサイズある？', fromReading: 'えむさいずある？',
      toLabel: 'Polite clerk', toJp: 'こちらのMサイズはございますか。', toReading: 'こちらのえむさいずはございますか。',
      why: 'Use 別の + noun for alternatives rather than 違うの.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen for お取り寄せ (order from another branch) or 完売 (sold out).',
      keyCueJp: 'ちょうどいい', keyCueReading: 'ちょうどいい', cueMeaning: 'just the right fit',
    },
    airiContextualCoach: '別の pairs cleanly with の before nouns: 別のサイズ, 別の色.',
  },
  clinic_symptom: {
    routeId: 'clinic_symptom', tier: 2, medium: 'polite_service', socialDistance: 'Doctor / Clinic reception',
    featuredSenseIds: ['guai#feeling_condition', 'naoru#heal_recover', 'shikkari#firmly_thoroughly'],
    collocationChunks: [
      { jp: '少し具合が悪いです', reading: 'すこしぐあいがわるいです', en: 'feeling a bit unwell' },
      { jp: '頭が痛いです', reading: 'あたまがいたいです', en: 'I have a headache' },
    ],
    registerShift: {
      fromLabel: 'Friend', fromJp: 'ちょっとしんどい。', fromReading: 'ちょっとしんどい。',
      toLabel: 'Clinic', toJp: '今朝から喉が痛く、少し具合が悪いです。', toReading: 'けさからのどがいたく、すこしぐあいがわるいです。',
      why: 'Specific body parts take が before 痛い; whole-body feeling uses 具合が悪い.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Doctors ask いつから (since when?) and どのあたりが (which area hurts?).',
      keyCueJp: 'が痛い', keyCueReading: 'がいたい', cueMeaning: 'localized pain',
    },
    airiContextualCoach: 'Keep health verbs straight: illnesses 治る (が), typos/objects 直す (を).',
  },
  wifi_seat: {
    routeId: 'wifi_seat', tier: 2, medium: 'polite_service', socialDistance: 'Café staff',
    featuredSenseIds: ['oshieru#tell_or_teach', 'igokochi#comfortable_space', 'narubeku#as_much_as_possible'],
    collocationChunks: [
      { jp: 'Wi-Fiのパスワードを教えてください', reading: 'わいふぁいのぱすわーどをおしえてください', en: 'please tell me the Wi-Fi password' },
      { jp: 'コンセントのある席', reading: 'こんせんとのあるせき', en: 'a seat with a power outlet' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: 'Wi-Fiのパス教えて。', fromReading: 'わいふぁいのぱすおしえて。',
      toLabel: 'Polite', toJp: 'Wi-Fiのパスワードを教えていただけますか。', toReading: 'わいふぁいのぱすわーどをおしえていただけますか。',
      why: 'Japanese uses 教える whenever asking someone to share factual info like passwords or directions.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Note the natural contraction コンセント (power outlet, wasei-eigo).',
      keyCueJp: '教えていただけますか', keyCueReading: 'おしえていただけますか', cueMeaning: 'could you share/tell me?',
    },
    airiContextualCoach: 'Never ask someone to 話す a password. Reach for 教えて every time.',
  },
  small_talk: {
    routeId: 'small_talk', tier: 2, medium: 'casual_spoken', socialDistance: 'Classmate / Coworker',
    featuredSenseIds: ['tanoshikatta#adj_past_talk', 'yukkuri#unhurried', 'chinamini#by_the_way'],
    collocationChunks: [
      { jp: 'とても楽しかったです', reading: 'とてもたのしかったです', en: 'it was really fun' },
      { jp: 'ゆっくり過ごしました', reading: 'ゆっくりすごしました', en: 'spent it unhurriedly' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '週末めっちゃ楽しかった！', fromReading: 'しゅうまつめっちゃたのしかった！',
      toLabel: 'Polite', toJp: '週末はとても楽しかったです。', toReading: 'しゅうまつはとてもたのしかったです。',
      why: 'Conjugate い-adjectives to past かった before placing です.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Weekend reactions pair 楽しい (fun experience) with 面白い (interesting story/film).',
      keyCueJp: '楽しかったです', keyCueReading: 'たのしかったです', cueMeaning: 'past い-adjective + です',
    },
    airiContextualCoach: 'Never say 楽しいでした. Always drop い and attach かった.',
  },
  hotel_checkin: {
    routeId: 'hotel_checkin', tier: 3, medium: 'polite_service', socialDistance: 'Hotel front desk',
    featuredSenseIds: ['azukeru#entrust_check_bag', 'azukaru#hold_for_someone', 'komaru_ask#polite_soft_request'],
    collocationChunks: [
      { jp: 'フロントに荷物を預ける', reading: 'ふろんとににもつをあずける', en: 'leave bag at the front desk' },
      { jp: 'お荷物をお預かりします', reading: 'おにもつをおあずかりします', en: 'we will hold your bag (staff)' },
    ],
    registerShift: {
      fromLabel: 'Guest ask', fromJp: '荷物預けてもいいですか。', fromReading: 'にもつあずけてもいいですか。',
      toLabel: 'Polished guest', toJp: '荷物を預けてもよろしいでしょうか。', toReading: 'にもつをあずけてもよろしいでしょうか。',
      why: 'Guest = 預ける (hand over); staff = お預かりします (receive and hold).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Desk staff respond with polite 承知いたしました (certainly) and お預かりします.',
      keyCueJp: 'お預かりします', keyCueReading: 'おあずかりします', cueMeaning: 'staff will keep it safe',
    },
    airiContextualCoach: 'Picture the arrow across the front desk: outward = 預ける, inward = 預かる.',
  },
  phone_reserve: {
    routeId: 'phone_reserve', tier: 3, medium: 'polite_service', socialDistance: 'Phone booking staff',
    featuredSenseIds: ['yoyaku#make_booking', 'kakaru#phone_arrive', 'deru#answer_appear'],
    collocationChunks: [
      { jp: '七時に二人で予約できますか', reading: 'しちじにふたりでよやくできますか', en: 'can I book for two at 7?' },
      { jp: 'お電話ありがとうございます', reading: 'おでんわありがとうございます', en: 'thank you for calling' },
    ],
    registerShift: {
      fromLabel: 'Quick note', fromJp: '六時に二人で予約したい。', fromReading: 'ろくじにふたりでよやくしたい。',
      toLabel: 'Phone booking', toJp: '六時より二名で予約をお願いしたいのですが。', toReading: 'ろくじよりにめいでよやくをおねがいしたいのですが。',
      why: 'Open phone requests with お願いしたいのですが to leave space for the staff to check availability.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen carefully for 満席 (fully booked) vs ご案内できます (we can seat you).',
      keyCueJp: '満席', keyCueReading: 'まんせき', cueMeaning: 'no open seats / fully booked',
    },
    airiContextualCoach: 'Lock date/time with に and party count with で.',
  },
  work_confirm: {
    routeId: 'work_confirm', tier: 3, medium: 'workplace', socialDistance: 'Colleague / Team lead',
    featuredSenseIds: ['otsukaresama#workplace_greeting', 'kakunin#double_check', 'hobo#almost_roughly'],
    collocationChunks: [
      { jp: 'お疲れさまです。確認しました', reading: 'おつかれさまです。かくにんしました', en: 'hi, I checked it' },
      { jp: 'ほぼ完了しています', reading: 'ほぼかんりょうしています', en: 'nearly complete' },
    ],
    registerShift: {
      fromLabel: 'Team chat', fromJp: '確認したよ、ほぼ終わった！', fromReading: 'かくにんしたよ、ほぼおわった！',
      toLabel: 'Work email', toJp: 'お疲れさまです。確認いたしました。ほぼ完了しております。', toReading: 'おつかれさまです。かくにんいたしました。ほぼかんりょうしております。',
      why: 'Use お疲れさまです internally; switch to いつもお世話になっております with outside clients.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Work messages pair 確認いたしました with concrete completion dates (〜までに).',
      keyCueJp: '確認いたしました', keyCueReading: 'かくにんいたしました', cueMeaning: 'humble confirmed/checked',
    },
    airiContextualCoach: 'Internal team = お疲れさまです. External client = お世話になっております.',
  },
  soft_request: {
    routeId: 'soft_request', tier: 4, medium: 'workplace', socialDistance: 'Manager / Client',
    featuredSenseIds: ['komaru_ask#polite_soft_request', 'kyoushuku#humble_cushion', 'chotto#soft_refusal'],
    collocationChunks: [
      { jp: '恐縮ですがご確認いただけますか', reading: 'きょうしゅくですがごかくにんいただけますか', en: 'sorry to trouble you, could you check?' },
      { jp: '今よろしいでしょうか', reading: 'いまよろしいでしょうか', en: 'is now a good moment?' },
    ],
    registerShift: {
      fromLabel: 'Polite basic', fromJp: 'これを確認してください。', fromReading: 'これをかくにんしてください。',
      toLabel: 'Executive cushion', toJp: 'お手数をおかけしますが、ご確認いただけますでしょうか。', toReading: 'おてすうをおかけしますが、ごかくにんいただけますでしょうか。',
      why: 'Upgrading てください → ていただけますでしょうか changes an order into a respectful request.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Notice how soft requests avoid imperative tone by turning asks into potential questions.',
      keyCueJp: 'いただけますでしょうか', keyCueReading: 'いただけますでしょうか', cueMeaning: 'would you kindly...?',
    },
    airiContextualCoach: 'Never stack です after でしょうか. Let the phrase resolve softly on its own.',
  },
  share_opinion: {
    routeId: 'share_opinion', tier: 3, medium: 'workplace', socialDistance: 'Peer / Team discussion',
    featuredSenseIds: ['to_omou#express_opinion', 'tashikani#indeed_concede', 'naruhodo#i_see'],
    collocationChunks: [
      { jp: 'この案が一番自然だと思います', reading: 'このあんがいちばんしぜんだとおもいます', en: 'I think this plan is most natural' },
      { jp: '別の案の方が分かりやすいと思う', reading: 'べつのあんのほうがわかりやすいとおもう', en: 'I think the other plan is clearer' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: 'この案が一番自然だと思う。', fromReading: 'このあんがいちばんしぜんだとおもう。',
      toLabel: 'Polite', toJp: 'この案が一番自然だと思います。', toReading: 'このあんがいちばんしぜんだとおもいます。',
      why: 'Keep the embedded clause plain (自然だ) and put politeness solely on 思います.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Casual speakers sometimes blend だと思います → と思いますか / と思うけど cleanly.',
      keyCueJp: '自然だと思います', keyCueReading: 'しぜんだとおもいます', cueMeaning: 'plain だ before quote と',
    },
    airiContextualCoach: 'Never slip です before と. Only the outer verb carries politeness.',
  },
  hearsay_impression: {
    routeId: 'hearsay_impression', tier: 3, medium: 'casual_spoken', socialDistance: 'Friends',
    featuredSenseIds: ['sou#visual_hunch', 'rashii#hearsay', 'kiku#listen'],
    collocationChunks: [
      { jp: '午後から雨が降りそうだね', reading: 'ごごからあめがふりそうだね', en: 'looks like rain from afternoon' },
      { jp: '駅前の新店は美味しいらしいよ', reading: 'えきまえのしんてんはおいしいらしいよ', en: 'I hear the new spot is delicious' },
    ],
    registerShift: {
      fromLabel: 'Visual hunch', fromJp: '降りそう。', fromReading: 'ふりそう。',
      toLabel: 'Hearsay report', toJp: '降るらしいよ。 / 降るそうです。', toReading: 'ふるらしいよ。',
      why: 'Stem + そう = seen with your own eyes; plain form + らしい/そうです = heard secondhand.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Spot the stem drop: 降りそう (eyes) vs 降るそう (heard).',
      keyCueJp: '降りそう / らしい', keyCueReading: 'ふりそう', cueMeaning: 'own eyes vs secondhand info',
    },
    airiContextualCoach: 'Marking your evidence source keeps Japanese honest and precise.',
  },
  try_and_prep: {
    routeId: 'try_and_prep', tier: 3, medium: 'casual_spoken', socialDistance: 'Friends / Study partners',
    featuredSenseIds: ['te_oku#prep_ahead', 'toriaezu#for_now', 'arakajime#beforehand'],
    collocationChunks: [
      { jp: '事前に地図を調べておく', reading: 'じぜんにちずをしらべておく', en: 'look up the map beforehand' },
      { jp: '会話で使ってみる', reading: 'かいわでつかってみる', en: 'try using it in conversation' },
    ],
    registerShift: {
      fromLabel: 'Standard', fromJp: '地図を調べておきます。', fromReading: 'ちずをしらべておきます。',
      toLabel: 'Spoken casual', toJp: '地図、調べとくね。', toReading: 'ちず、しらべとくね。',
      why: 'ておく contracts to とく in everyday conversation without changing meaning.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Expect 〜とく / 〜どく in real speech: 調べとく, 予約しとく, 読んどく.',
      keyCueJp: '調べとく', keyCueReading: 'しらべとく', cueMeaning: 'contracted ておく (prep ahead)',
    },
    airiContextualCoach: 'Separate ておく (prepare ahead) from てみる (experiment and see).',
  },
  regret_slip: {
    routeId: 'regret_slip', tier: 3, medium: 'line_texting', socialDistance: 'Friends',
    featuredSenseIds: ['te_shimau#regret_completion', 'ukkari#carelessly', 'otoshimono#lost_item'],
    collocationChunks: [
      { jp: 'うっかり傘を忘れてしまった', reading: 'うっかりかさをわすれてしまった', en: 'absentmindedly forgot my umbrella' },
      { jp: '遅れちゃった、ごめん', reading: 'おくれちゃった、ごめん', en: 'ended up running late, sorry' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '忘れちゃった。', fromReading: 'わすれちゃった。',
      toLabel: 'Polite', toJp: '忘れてしまいました。', toReading: 'わすれてしまいました。',
      why: 'ちゃった / じゃった is the everyday contraction of てしまった / でしまった.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen for 〜ちゃった / 〜じゃった signaling unintended regret.',
      keyCueJp: '忘れちゃった', keyCueReading: 'わすれちゃった', cueMeaning: 'accidentally forgot',
    },
    airiContextualCoach: 'うっかり naturally triggers 〜てしまった. Learn the regret reflex as one piece.',
  },
  favor_gratitude: {
    routeId: 'favor_gratitude', tier: 3, medium: 'line_texting', socialDistance: 'Friends / Mentor',
    featuredSenseIds: ['te_kureru#favor_for_me', 'wazawaza#out_of_way', 'tasukaru#lifesaver_thanks'],
    collocationChunks: [
      { jp: '丁寧に教えてくれてありがとう', reading: 'ていねいにおしえてくれてありがとう', en: 'thanks for explaining so kindly' },
      { jp: 'わざわざ本当に助かるよ', reading: 'わざわざほんとうにたすかるよ', en: 'really appreciate you going out of your way' },
    ],
    registerShift: {
      fromLabel: 'Friend', fromJp: '教えてくれてありがとう！', fromReading: 'おしえてくれてありがとう！',
      toLabel: 'Mentor / Work', toJp: 'ご丁寧に教えてくださり、ありがとうございます。', toReading: 'ごていねいにおしえてくださり、ありがとうございます。',
      why: 'Upgrade くれる → くださる when thanking seniors or clients.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Inward favors always keep くれて / くださって, never あげて.',
      keyCueJp: 'くれてありがとう', keyCueReading: 'くれてありがとう', cueMeaning: 'thanks for doing this for me',
    },
    airiContextualCoach: 'Pairing わざわざ with 〜てくれてありがとう sounds unmistakably sincere.',
  },
  news_headline: {
    routeId: 'news_headline', tier: 3, medium: 'media_news', socialDistance: 'News commentary / Discussion',
    featuredSenseIds: ['eikyou#have_impact', 'yappari#as_expected'],
    collocationChunks: [
      { jp: '物価高が家計に影響している', reading: 'ぶっかだかがかけいにえいきょうしている', en: 'rising prices impact household budgets' },
      { jp: '懸念が残る', reading: 'けねんがのこる', en: 'concerns remain' },
    ],
    registerShift: {
      fromLabel: 'Headline terse', fromJp: '物価高、家計に影響。', fromReading: 'ぶっかだか、かけいにえいきょう。',
      toLabel: 'Full spoken', toJp: '物価高が家計に影響しているそうです。', toReading: 'ぶっかだかがかけいにえいきょうしているそうです。',
      why: 'News headlines drop particles and する; restore が and に when discussing aloud.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Watch for the particle trap: 家計に影響する takes に, never を.',
      keyCueJp: '家計に影響', keyCueReading: 'かけいにえいきょう', cueMeaning: 'impact on household budgets',
    },
    airiContextualCoach: 'Affected target always wears に with 影響する.',
  },
  anime_review: {
    routeId: 'anime_review', tier: 3, medium: 'media_news', socialDistance: 'Friends / Community',
    featuredSenseIds: ['yoin#lingering_afterglow', 'fukusen#media_foreshadowing', 'masaka#no_way'],
    collocationChunks: [
      { jp: '深い余韻を残す', reading: 'ふかいよいんをのこす', en: 'leaves a lingering afterglow' },
      { jp: '伏線が見事に回収された', reading: 'ふくせんがみごとにかいしゅうされた', en: 'foreshadowing paid off brilliantly' },
    ],
    registerShift: {
      fromLabel: 'Casual fan', fromJp: '伏線回収がすごすぎて余韻がやばい！', fromReading: 'ふくせんかいしゅうがすごすぎてよいんがやばい！',
      toLabel: 'Measured review', toJp: '演出と構成が見事で、深い余韻が残りました。', toReading: 'えんしゅつとこうせいがみごとで、ふかいよいんがのこりました。',
      why: 'Swap broad slang (やばい) for exact aesthetic words like 余韻, 構成, and 没入感.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Pair 伏線を張る (plant clue) with 伏線を回収する (pay off clue).',
      keyCueJp: '余韻が残る', keyCueReading: 'よいんがのこる', cueMeaning: 'emotional echo lingers',
    },
    airiContextualCoach: 'Precision media vocabulary lets you review shows like a thoughtful reader, not just saying 面白い.',
  },
  transit_alert: {
    routeId: 'transit_alert', tier: 3, medium: 'media_news', socialDistance: 'Rail announcement → polite reply',
    featuredSenseIds: ['kyoushu#mishap_delay_service', 'niyori#formal_cause', 'norikaeru#transfer_train'],
    collocationChunks: [
      { jp: '強風のため運転見合わせです', reading: 'きょうふうのためうんてんみあわせです', en: 'suspended due to strong winds' },
      { jp: '振替輸送で迂回する', reading: 'ふりかえゆそうでうかいする', en: 'detour via partner rail transfer' },
    ],
    registerShift: {
      fromLabel: 'Station PA', fromJp: '強風のため運転を見合わせております。', fromReading: 'きょうふうのためうんてんをみあわせております。',
      toLabel: 'To colleague', toJp: '電車が止まっているため、別路線で向かいます。', toReading: 'でんしゃがとまっているため、べつろせんでむかいます。',
      why: 'Distinguish 遅延 (running late) from 運転見合わせ (stopped temporarily).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Focus on the cause before のため and status word (遅延 vs 見合わせ) after.',
      keyCueJp: '運転見合わせ', keyCueReading: 'うんてんみあわせ', cueMeaning: 'service halted temporarily',
    },
    airiContextualCoach: 'Read alerts calmly from cause → status → resumption notice.',
  },
  sns_reply: {
    routeId: 'sns_reply', tier: 3, medium: 'line_texting', socialDistance: 'Online mutual / Friend',
    featuredSenseIds: ['igokochi#comfortable_space', 'ki_ni_naru#curious_on_mind', 'pittari#exact_fit'],
    collocationChunks: [
      { jp: '駅裏の穴場は居心地がいい', reading: 'えきうらのあなばはいごこちがいい', en: 'the hidden café feels cozy' },
      { jp: 'そこ、ずっと気になってた！', reading: 'そこ、ずっときになってた！', en: 'I have been curious about that spot!' },
    ],
    registerShift: {
      fromLabel: 'SNS casual', fromJp: 'そこ居心地いいよね！', fromReading: 'そこいごこちいいよね！',
      toLabel: 'Polite comment', toJp: 'とても居心地がよさそうなお店ですね。', toReading: 'とてもいごこちがよさそうなおみせですね。',
      why: 'Remember the いい → よさそう exception when complimenting from a photo.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Social replies soften vowels naturally: 気になってた drops い from 気になっていた.',
      keyCueJp: '穴場', keyCueReading: 'あなば', cueMeaning: 'hidden gem spot',
    },
    airiContextualCoach: 'Physical seat feel is 座り心地; warm atmosphere is 居心地.',
  },
  article_summary: {
    routeId: 'article_summary', tier: 3, medium: 'media_news', socialDistance: 'Study note / Team recap',
    featuredSenseIds: ['youyaku#summarize', 'hobo#almost_roughly', 'yousuruni#in_short'],
    collocationChunks: [
      { jp: '記事の要点を簡潔に要約する', reading: 'きじのようてんをかんけつにようやくする', en: 'summarize the key points concisely' },
      { jp: '三行でまとめる', reading: 'さんぎょうでまとめる', en: 'condense into three lines' },
    ],
    registerShift: {
      fromLabel: 'Personal note', fromJp: 'ざっくりまとめるとこんな感じ。', fromReading: 'ざっくりまとめるとこんなかんじ。',
      toLabel: 'Polite report', toJp: '要点を簡潔に要約いたします。', toReading: 'ようてんをかんけつにようやくいたします。',
      why: 'Use 簡潔に ("concisely") with 要約する for crisp summaries.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen for 要点 (key point) and 根拠 (evidence/basis) in structured explanations.',
      keyCueJp: '要点を要約', keyCueReading: 'ようてんをようやく', cueMeaning: 'summarize core points',
    },
    airiContextualCoach: 'Summarizing in three lines tests real comprehension far better than re-reading passively.',
  },
  compare_reviews: {
    routeId: 'compare_reviews', tier: 3, medium: 'casual_spoken', socialDistance: 'Friend / Review',
    featuredSenseIds: ['yori#comparison_baseline', 'hodo#not_as_much_as', 'kekkou#quite'],
    collocationChunks: [
      { jp: 'バスより電車の方が確実です', reading: 'ばすよりでんしゃのほうがかくじつです', en: 'train is more reliable than bus' },
      { jp: '思ったほど難しくない', reading: 'おもったほどむずかしくない', en: 'not as hard as expected' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '思ったより簡単だったよ。', fromReading: 'おもったよりかんたんだったよ。',
      toLabel: 'Balanced review', toJp: '思ったほど難しくなく、手頃に始められます。', toReading: 'おもったほどむずかしくなく、てごろにはじめられます。',
      why: 'ほど pairs naturally with negative predicates to give nuanced comparisons.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Always anchor より to the baseline item and の方が to the winner.',
      keyCueJp: 'より / ほど〜ない', keyCueReading: 'より', cueMeaning: 'more than / not as... as',
    },
    airiContextualCoach: 'Flip より by mistake and your entire recommendation points backward.',
  },
  formal_cause: {
    routeId: 'formal_cause', tier: 3, medium: 'workplace', socialDistance: 'External announcement',
    featuredSenseIds: ['niyori#formal_cause', 'enki#postpone_schedule', 'node#calm_reason'],
    collocationChunks: [
      { jp: '急な事情により日程を延期します', reading: 'きゅうなじじょうによりにっていをえんきします', en: 'postponed due to sudden circumstances' },
      { jp: '悪天候のため中止します', reading: 'あくてんこうのためちゅうしします', en: 'cancelled due to bad weather' },
    ],
    registerShift: {
      fromLabel: 'Spoken', fromJp: '急な用事ができたので延期します。', fromReading: 'きゅうなようじができたのでえんきします。',
      toLabel: 'Formal notice', toJp: '急な事情により日程を延期いたします。', toReading: 'きゅうなじじょうによりにっていをえんきいたします。',
      why: 'により attaches strictly to nouns; keep 延期 (postpone) separate from 中止 (cancel).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Formal updates drop soft particles and stack noun + により cleanly.',
      keyCueJp: '延期 / 中止', keyCueReading: 'えんき', cueMeaning: 'postponed vs cancelled',
    },
    airiContextualCoach: 'Spot the noun-only rule: 事情により, never 遅れたにより.',
  },
  reschedule_polite: {
    routeId: 'reschedule_polite', tier: 3, medium: 'workplace', socialDistance: 'Client / Professor',
    featuredSenseIds: ['kyoushuku#humble_cushion', 'ikaga#formal_proposal', 'kane#notice_change'],
    collocationChunks: [
      { jp: '恐縮ですが日程を再調整できますか', reading: 'きょうしゅくですがにっていをさいちょうせいできますか', en: 'sorry to impose, could we reschedule?' },
      { jp: '候補をご提案します', reading: 'こうほをごていあんします', en: 'I will propose candidate dates' },
    ],
    registerShift: {
      fromLabel: 'Basic polite', fromJp: 'すみません、別の日に変えられますか。', fromReading: 'すみません、べつのひにかえられますか。',
      toLabel: 'Business email', toJp: '大変恐縮ですが、日程を再調整させていただけますでしょうか。', toReading: 'たいへんきょうしゅくですが、にっていをさいちょうせいさせていただけますでしょうか。',
      why: 'One cushion (恐縮ですが) + concrete candidate options keeps emails crisp and respectful.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Expect multiple candidate days connected with か (火曜日か水曜日).',
      keyCueJp: '再調整', keyCueReading: 'さいちょうせい', cueMeaning: 'reschedule / re-coordinate',
    },
    airiContextualCoach: 'Propose 2 to 3 concrete options right away so rescheduling takes one reply instead of five.',
  },
  gentle_doublecheck: {
    routeId: 'gentle_doublecheck', tier: 3, medium: 'workplace', socialDistance: 'Coworker / Team',
    featuredSenseIds: ['nen_no_tame#just_in_case', 'minaosu#review_rethink', 'naosu#fix_correct'],
    collocationChunks: [
      { jp: '念のため確認事項を見直しましょう', reading: 'ねんのためかくにんじこうをみなおしましょう', en: 'let us review check items just in case' },
      { jp: '表現を少し修正しました', reading: 'ひょうげんをすこししゅうせいしました', en: 'tweaked the wording slightly' },
    ],
    registerShift: {
      fromLabel: 'Direct', fromJp: 'もう一度確認して。', fromReading: 'もういちどかくにんして。',
      toLabel: 'Collaborative', toJp: '念のため、確認事項を一緒に見直しましょう。', toReading: 'ねんのため、かくにんじこうをいっしょにみなおしましょう。',
      why: '念のため signals carefulness without implying someone made a blunder.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Team leads use 念のため and しましょう to keep double-checks frictionless.',
      keyCueJp: '念のため', keyCueReading: 'ねんのため', cueMeaning: 'just to be certain',
    },
    airiContextualCoach: 'Use 確認 for factual checks and 見直す when polishing quality together.',
  },
  keigo_workplace: {
    routeId: 'keigo_workplace', tier: 3, medium: 'workplace', socialDistance: 'Client / Superior',
    featuredSenseIds: ['haiken#humble_read', 'ukagau#humble_visit_ask', 'otsukaresama#workplace_greeting'],
    collocationChunks: [
      { jp: '資料を拝見しました', reading: 'しりょうをはいけんしました', en: 'I humbly read the document' },
      { jp: '午後二時に伺います', reading: 'ごごにじにうかがいます', en: 'I will visit at 2 p.m.' },
    ],
    registerShift: {
      fromLabel: 'Everyday polite', fromJp: '資料を見ました。二時に行きます。', fromReading: 'しりょうをみました。にじにいきます。',
      toLabel: 'Humble keigo', toJp: '資料を拝見しました。二時に伺います。', toReading: 'しりょうをはいけんしました。にじにうかがいます。',
      why: 'Humble verbs (拝見, 伺う) apply strictly to YOUR own actions; never apply them to the listener.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Verify whose action each verb describes: 拝見 (I read) vs ご覧 (you read).',
      keyCueJp: '拝見 / 伺う', keyCueReading: 'はいけん', cueMeaning: 'humble read / visit',
    },
    airiContextualCoach: 'Never cross humble and respectful arrows. Lower your own action, lift the listener’s.',
  },
  formal_closing: {
    routeId: 'formal_closing', tier: 3, medium: 'workplace', socialDistance: 'Ongoing client / Team',
    featuredSenseIds: ['hikitsuzuki#continuing_onward', 'yoroshiku#casual_favor', 'renraku#get_in_touch'],
    collocationChunks: [
      { jp: '引き続きよろしくお願いいたします', reading: 'ひきつづきよろしくおねがいいたします', en: 'thank you for your continued support' },
      { jp: 'ご返信ありがとうございます', reading: 'ごへんしんありがとうございます', en: 'thank you for replying' },
    ],
    registerShift: {
      fromLabel: 'Friendly close', fromJp: 'これからもよろしくね！', fromReading: 'これからもよろしくね！',
      toLabel: 'Formal email close', toJp: '引き続きよろしくお願いいたします。', toReading: 'ひきつづきよろしくおねがいいたします。',
      why: 'Use 引き続き only for ongoing threads; first introductions take これから.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Standard business closings end with downward pitch on いたします.',
      keyCueJp: '引き続き', keyCueReading: 'ひきつづき', cueMeaning: 'continuing onward',
    },
    airiContextualCoach: 'Do not use 引き続き on a first-ever email. Save it for ongoing partnerships.',
  },
  diplomatic_disagree: {
    routeId: 'diplomatic_disagree', tier: 4, medium: 'workplace', socialDistance: 'Debate / Review panel',
    featuredSenseIds: ['ichiri_aru#valid_point', 'tashikani#indeed_concede', 'size_betu#another_option'],
    collocationChunks: [
      { jp: '一理ありますが別の観点も必要です', reading: 'いちりありますがべつのかんてんもひつようです', en: 'valid point, though another angle matters' },
      { jp: '長期的な課題も残る', reading: 'ちょうきてきなかだいものこる', en: 'long-term issues also remain' },
    ],
    registerShift: {
      fromLabel: 'Blunt', fromJp: 'それは違います。', fromReading: 'それはちがいます。',
      toLabel: 'Diplomatic', toJp: 'そのご意見にも一理ありますが、別の観点も検討したいです。', toReading: 'そのごいけんにもいちりありますが、べつのかんてんもけんとうしたいです。',
      why: 'Using も (also) acknowledges merit before introducing your counterpoint calmly.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Watch for 一理ありますが / 一方で ("while on the other hand") framing nuance.',
      keyCueJp: '一理ありますが', keyCueReading: 'いちりありますが', cueMeaning: 'fair point, however...',
    },
    airiContextualCoach: 'Conceding partial truth first keeps Japanese discussions sharp without bruising ego.',
  },
  subtle_unease: {
    routeId: 'subtle_unease', tier: 4, medium: 'media_news', socialDistance: 'Editorial / Reflective peer',
    featuredSenseIds: ['iwakan#subtle_unease', 'ki_ni_naru#curious_on_mind', 'muzukashii#hard_task'],
    collocationChunks: [
      { jp: '小さな違和感を言語化する', reading: 'ちいさないわかんをげんごかする', en: 'put subtle dissonance into words' },
      { jp: '直訳に違和感がある', reading: 'ちょくやくにいわかんがある', en: 'the literal translation feels off' },
    ],
    registerShift: {
      fromLabel: 'Vague', fromJp: 'なんか変な感じがする。', fromReading: 'なんかへんなかんじがする。',
      toLabel: 'Articulate', toJp: '直訳に少し違和感があるので、本質を見極めたいです。', toReading: 'ちょくやくにすこしいわかんがあるので、ほんしつをみきわめたいです。',
      why: '違和感 isolates subtle unnaturalness when plain "mistake" (間違い) is too blunt.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Pairs with が残る / がある / を覚える rather than する.',
      keyCueJp: '違和感を覚える', keyCueReading: 'いわかんをおぼえる', cueMeaning: 'sense something subtly off',
    },
    airiContextualCoach: 'Your best lens for natural Japanese: notice where correct grammar still feels stiff.',
  },
  weigh_tradeoffs: {
    routeId: 'weigh_tradeoffs', tier: 4, medium: 'workplace', socialDistance: 'Decision-making discussion',
    featuredSenseIds: ['icchou_ittan#pros_and_cons', 'yuusendo#priority', 'sasugani#as_expected_limit'],
    collocationChunks: [
      { jp: '一長一短あるので優先度で判断する', reading: 'いっちょういったんあるのでゆうせんどではんだんする', en: 'trade-offs exist, so judge by priority' },
      { jp: '妥協せず現実的に進める', reading: 'だきょうせずげんじつてきにすすめる', en: 'move realistically without cutting corners' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: 'いいとこも悪いとこもあるから大事な方選ぶ。', fromReading: 'いいとこもわるいとこもあるからだいじなほうえらぶ。',
      toLabel: 'Analytical', toJp: '一長一短ありますので、優先度が高い方から判断します。', toReading: 'いっちょういったんありますので、ゆうせんどがたかいほうからはんだんします。',
      why: 'Degree words ending in 度 (優先度, 精度) pair with 高い/低い, never 大きい.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Listen for criterion particle で in 優先度で判断する.',
      keyCueJp: '一長一短', keyCueReading: 'いっちょういったん', cueMeaning: 'pros and cons',
    },
    airiContextualCoach: 'Analytical Japanese swaps vague good/bad for 一長一短 and clear criteria with で.',
  },
  inner_growth: {
    routeId: 'inner_growth', tier: 4, medium: 'casual_spoken', socialDistance: 'Journal / Honest reflection',
    featuredSenseIds: ['kattou#inner_conflict', 'tegotae#tangible_progress', 'nantokanaru#work_out'],
    collocationChunks: [
      { jp: '葛藤を乗り越えて手応えがある', reading: 'かっとうをのりこえててごたえがある', en: 'overcame conflict and feel traction' },
      { jp: '成長を実感している', reading: 'せいちょうをじっかんしている', en: 'genuinely feel my growth' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '大変だったけど、ちょっとできるようになった。', fromReading: 'たいへんだったけど、ちょっとできるようになった。',
      toLabel: 'Reflective', toJp: '迷いや葛藤を乗り越えて、確かな手応えを感じています。', toReading: 'まよいやかっとうをのりこえて、たしかなてごたえをかんじています。',
      why: '手応え expresses earned feedback you felt firsthand, calmer than bragging about confidence.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Feel the nuance between 自信 (general confidence) and 手応え (tangible traction).',
      keyCueJp: '手応えがある', keyCueReading: 'てごたえがある', cueMeaning: 'real progress pushing back',
    },
    airiContextualCoach: 'Progress feels quieter and steadier in Japanese when framed as 手応え rather than loud triumph.',
  },
  explain_context: {
    routeId: 'explain_context', tier: 4, medium: 'workplace', socialDistance: 'Sensitive stakeholder',
    featuredSenseIds: ['keii#background_course', 'hairyo#thoughtful_care', 'ki_ni_suru#worry_about'],
    collocationChunks: [
      { jp: 'これまでの経緯を丁寧に共有します', reading: 'これまでのけいいをていねいにきょうゆうします', en: 'share how things unfolded carefully' },
      { jp: '事情に配慮して進める', reading: 'じじょうにはいりょしてすすめる', en: 'proceed thoughtfully considering circumstances' },
    ],
    registerShift: {
      fromLabel: 'Casual', fromJp: '今までの流れ、ちゃんと説明するね。', fromReading: 'いままでのながれ、ちゃんとせつめいするね。',
      toLabel: 'Formal sensitive', toJp: 'これまでの経緯と前提を丁寧に共有いたします。', toReading: 'これまでのけいいとぜんていをていねいにきょうゆういたします。',
      why: '配慮する takes に for the situation or person considered (事情に配慮する).',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Pronounce 経緯 carefully as けいい (long い).',
      keyCueJp: '事情に配慮', keyCueReading: 'じじょうにはいりょ', cueMeaning: 'considerate of circumstances',
    },
    airiContextualCoach: '背景 sets the backdrop; 経緯 walks through the timeline calmly.',
  },
  reframe_paraphrase: {
    routeId: 'reframe_paraphrase', tier: 4, medium: 'workplace', socialDistance: 'Synthesis / Executive summary',
    featuredSenseIds: ['iikaeru#paraphrase', 'yousuruni#in_short', 'youyaku#summarize'],
    collocationChunks: [
      { jp: '言い換えると結論は明確です', reading: 'いいかえるとけつろんはめいかくです', en: 'in other words, the conclusion is clear' },
      { jp: '要するに基礎の継続だ', reading: 'ようするにきそのけいぞくだ', en: 'in short, steady fundamentals' },
    ],
    registerShift: {
      fromLabel: 'Spoken casual', fromJp: 'つまり、続けるのが一番ってこと。', fromReading: 'つまり、つづけるのがいちばんってこと。',
      toLabel: 'Crisp synthesis', toJp: '言い換えると、基礎の継続が一番の近道です。', toReading: 'いいかえると、きそのけいぞくがいちばんのちかみちです。',
      why: '言い換えると reframes accurately; 要するに compresses to the bottom line.',
    },
    listeningNuanceCue: {
      spokenReductionNote: 'Signals like 言い換えると / 要するに / つまり announce the core takeaway right ahead.',
      keyCueJp: '言い換えると', keyCueReading: 'いいかえると', cueMeaning: 'to put it another way',
    },
    airiContextualCoach: 'Master paraphrasing and you will never freeze when one specific word escapes you.',
  },
};
