/**
 * Phase 4 — "i+1" Real-World Immersion Reader Snippets (28 curated modern Japanese encounters).
 *
 * Cross-linked directly to Kurogane's 13,644-word Living Modern Japanese index across
 * 4 authentic contemporary channels: X (Twitter JP), LINE chats, Japanese News Flashes,
 * and Anime / Gaming dialogue & fandom commentary.
 *
 * Original Kurogane practice material (reviewStatus: 'practice').
 */

import { IMMERSION_EXPANSION_SNIPPETS } from './livingImmersionExpansion';

export type ImmersionChannel = 'x' | 'line' | 'news' | 'anime';
export type ImmersionTier = 'Foundation' | 'Everyday' | 'Native';

export interface ImmersionLine {
  speaker?: string;
  side?: 'left' | 'right';
  time?: string;
  jp: string;
  reading: string;
  en: string;
}

export interface ImmersionSnippet {
  id: string;
  channel: ImmersionChannel;
  tier: ImmersionTier;
  register: 'Casual' | 'Neutral' | 'Polite' | 'Media';
  title: string;
  author: string;
  handle?: string;
  metaTag: string;
  timestamp: string;
  hashtags?: string[];
  lines: ImmersionLine[];
  /** Key modern Japanese words highlighted for tap-to-inspect micro-glosses */
  highlights: string[];
  question: {
    prompt: string;
    options: [string, string, string];
    correctIndex: 0 | 1 | 2;
    explanation: string;
  };
}

export const IMMERSION_CHANNEL_META: Record<
  ImmersionChannel,
  { label: string; jpLabel: string; accentHex: string; tagline: string }
> = {
  x: {
    label: 'X Posts',
    jpLabel: 'ポスト',
    accentHex: '#38bdf8',
    tagline: 'Casual timelines, trending slang & daily reactions',
  },
  line: {
    label: 'LINE Chats',
    jpLabel: 'トーク',
    accentHex: '#34d399',
    tagline: 'Real back-and-forth messaging with friends & coworkers',
  },
  news: {
    label: 'JP News',
    jpLabel: '速報',
    accentHex: '#f59e0b',
    tagline: 'Breaking alerts, economy, weather & modern society',
  },
  anime: {
    label: 'Anime & Games',
    jpLabel: '物語',
    accentHex: '#c084fc',
    tagline: 'Iconic dialogue, lore theories & fandom talk',
  },
};

export const IMMERSION_SNIPPETS: ImmersionSnippet[] = [
  // =========================================================================
  // 1. X / SOCIAL POSTS (7)
  // =========================================================================
  {
    id: 'imm_x_hanakin_meshi',
    channel: 'x',
    tier: 'Foundation',
    register: 'Casual',
    title: 'Friday night ramen post',
    author: 'れん',
    handle: '@ren_midnight',
    metaTag: 'Daily Post',
    timestamp: '22:14',
    hashtags: ['#華金', '#飯テロ'],
    lines: [
      {
        jp: 'やっと華金だ！今週も残業が多すぎた。',
        reading: 'やっと はなきん だ！こんしゅう も ざんぎょう が おおすぎた。',
        en: 'Finally Friday night! I had way too much overtime this week too.',
      },
      {
        jp: '帰りに駅前の店で熱いラーメンを食べて、完全に癒された。深夜の飯テロごめん。',
        reading: 'かえり に えきまえ の みせ で あつい らーめん を たべて、かんぜん に いやされた。しんや の めしてろ ごめん。',
        en: 'Stopped by the shop in front of the station for hot ramen and felt completely healed. Sorry for the late-night food porn.',
      },
    ],
    highlights: ['華金', '残業', '駅前', '飯テロ', '深夜'],
    question: {
      prompt: 'Why does Ren apologize at the end of the post?',
      options: [
        'For posting tempting food pics late at night',
        'For missing the last train after overtime',
        'For arriving late to meet a friend at the station',
      ],
      correctIndex: 0,
      explanation: '深夜の飯テロごめん apologizes for posting tempting late-night food ("food terrorism").',
    },
  },
  {
    id: 'imm_x_oshikatsu_kamikai',
    channel: 'x',
    tier: 'Everyday',
    register: 'Casual',
    title: 'Post-episode hype thread',
    author: 'ましろ推し',
    handle: '@shiro_katsu',
    metaTag: 'Fandom',
    timestamp: '23:42',
    hashtags: ['#神回', '#伏線回収', '#推し活'],
    lines: [
      {
        jp: '今日の最終回、マジで神回だった。一話からの伏線回収が美しすぎて語彙力が消えた。',
        reading: 'きょう の さいしゅうかい、まじ で かみかい だった。いちわ から の ふくせんかいしゅう が うつくしすぎて ごいりょく が きえた。',
        en: 'Today’s finale was genuinely a god-tier episode. The foreshadowing payoff from episode 1 was so gorgeous my vocabulary vanished.',
      },
      {
        jp: '来週から聖地巡礼に行く予定。初回限定の円盤も予約完了！',
        reading: 'らいしゅう から せいちじゅんれい に いく よてい。しょかいげんてい の えんばん も よやく かんりょう！',
        en: 'Planning to go on a real-life location pilgrimage starting next week. Already pre-ordered the first-press Blu-ray too!',
      },
    ],
    highlights: ['最終回', '神回', '伏線回収', '語彙力', '聖地巡礼', '初回限定', '円盤', '予約'],
    question: {
      prompt: 'What has the poster already finished doing?',
      options: [
        'Pre-ordering the first-press Blu-ray release',
        'Visiting the real-life anime locations',
        'Writing a full lore guide for episode one',
      ],
      correctIndex: 0,
      explanation: '初回限定の円盤も予約完了 confirms the first-press Blu-ray pre-order is done; the pilgrimage is next week.',
    },
  },
  {
    id: 'imm_x_limited_restock',
    channel: 'x',
    tier: 'Foundation',
    register: 'Casual',
    title: 'Limited bakery restock alert',
    author: 'はる',
    handle: '@matcha_daily_jp',
    metaTag: 'Local Tip',
    timestamp: '14:05',
    hashtags: ['#期間限定', '#穴場'],
    lines: [
      {
        jp: '駅ナカの期間限定ショップ、売り切れだった抹茶プリンがさっき再入荷してた！',
        reading: 'えきなか の きかんげんてい しょっぷ、うりきれ だった まっちゃ ぷりん が さっき さいにゅうか してた！',
        en: 'At the limited-time shop inside the station, the sold-out matcha pudding was just restocked!',
      },
      {
        jp: '今ならまだ行列も短いし、持ち帰りもできるから狙い目だよ。',
        reading: 'いま なら まだ ぎょうれつ も みじかいし、もちかえり も できるから ねらいめ だよ。',
        en: 'Right now the line is still short and takeout is available, so it is the best time to go.',
      },
    ],
    highlights: ['期間限定', '売り切れ', '抹茶', '再入荷', '行列', '持ち帰り'],
    question: {
      prompt: 'What is the current status of the matcha pudding?',
      options: [
        'It was just restocked and the line is short',
        'It is still sold out until tomorrow morning',
        'It is dine-in only with no takeout allowed',
      ],
      correctIndex: 0,
      explanation: 'さっき再入荷してた means it was just restocked, and 行列も短い confirms the line is short.',
    },
  },
  {
    id: 'imm_x_remote_work_habit',
    channel: 'x',
    tier: 'Everyday',
    register: 'Neutral',
    title: 'Morning routine on WFH days',
    author: 'けんじ＠開発',
    handle: '@kenji_devlog',
    metaTag: 'Work & Life',
    timestamp: '08:19',
    hashtags: ['#在宅勤務', '#朝活'],
    lines: [
      {
        jp: '在宅勤務の日は通勤がない分、朝活で三十分だけ読書と自炊を続けている。',
        reading: 'ざいたくきんむ の ひ は つうきん が ない ぶん、あさかつ で さんじゅっぷん だけ どくしょ と じすい を つづけている。',
        en: 'On remote-work days, since there is no commute, I keep up a 30-minute morning routine of reading and cooking for myself.',
      },
      {
        jp: '最初は三日坊主になりかけたけど、習慣になると一日の効率が全然違うと実感した。',
        reading: 'さいしょ は みっかぼうず に なりかけた けど、しゅうかん に なると いちにち の こうりつ が ぜんぜん ちがう と じっかん した。',
        en: 'At first I almost quit after three days, but once it became a habit I really felt how much better my daily efficiency is.',
      },
    ],
    highlights: ['在宅勤務', '通勤', '朝活', '自炊', '三日坊主', '習慣', '効率', '実感'],
    question: {
      prompt: 'What changed once the routine became a habit?',
      options: [
        'Their efficiency throughout the day improved noticeably',
        'They decided to stop cooking at home and eat out',
        'They went back to commuting to the office daily',
      ],
      correctIndex: 0,
      explanation: '一日の効率が全然違うと実感した states they strongly felt how different their daily efficiency became.',
    },
  },
  {
    id: 'imm_x_gacha_luck',
    channel: 'x',
    tier: 'Everyday',
    register: 'Casual',
    title: 'F2P gacha pull miracle',
    author: 'ユキ',
    handle: '@yuki_quest',
    metaTag: 'Gaming',
    timestamp: '19:03',
    hashtags: ['#無課金', '#神引き'],
    lines: [
      {
        jp: '無課金でずっと貯めてた石で回したら、確定演出からの神引き！天井を回避できた。',
        reading: 'むかきん で ずっと ためてた いし で まわしたら、かくていえんしゅつ から の かみびき！てんじょう を かいひ できた。',
        en: 'Rolled with gems I saved up free-to-play and hit a godly pull off a guaranteed-rare animation! Dodged the pity ceiling.',
      },
      {
        jp: '前回は盛大に爆死して金欠だったから、今回ばかりは本当に嬉しい。',
        reading: 'ぜんかい は せいだい に ばくし して きんけつ だったから、こんかい ばかりは ほんとうに うれしい。',
        en: 'Last time I busted completely and was broke, so this time I am genuinely thrilled.',
      },
    ],
    highlights: ['無課金', '確定演出', '神引き', '天井', '爆死', '金欠'],
    question: {
      prompt: 'How did this gacha session compare to the previous one?',
      options: [
        'They pulled the target early instead of busting like last time',
        'They had to hit the pity ceiling after spending real money',
        'They ran out of gems and failed to get any rare drops',
      ],
      correctIndex: 0,
      explanation: '神引き + 天井を回避できた means they got a great pull and avoided hitting the pity ceiling.',
    },
  },
  {
    id: 'imm_x_kyorikan_honne',
    channel: 'x',
    tier: 'Native',
    register: 'Neutral',
    title: 'Social distance & quiet honesty',
    author: 'あおい',
    handle: '@aoi_notes',
    metaTag: 'Reflection',
    timestamp: '21:30',
    hashtags: ['#本音', '#距離感'],
    lines: [
      {
        jp: 'SNSの反応を気にしすぎると、自分の本音より建前ばかり書くようになってしまう。',
        reading: 'えすえぬえす の はんのう を きにしすぎる と、じぶん の ほんね より たてまえ ばかり かくように なってしまう。',
        en: 'When you worry too much about social media reactions, you end up writing polite facades instead of your real feelings.',
      },
      {
        jp: 'ちょうどいい距離感を保てる相手と、違和感なく話せる時間が一番の安心感になる。',
        reading: 'ちょうどいい きょりかん を たもてる あいて と、いわかん なく はなせる じかん が いちばん の あんしんかん に なる。',
        en: 'Time spent talking comfortably without awkwardness with someone who keeps a good sense of distance gives the greatest peace of mind.',
      },
    ],
    highlights: ['反応', '本音', '建前', '距離感', '違和感', '安心感'],
    question: {
      prompt: 'What gives the author the greatest sense of peace of mind?',
      options: [
        'Talking comfortably with someone at a healthy social distance',
        'Getting as many likes and reposts as possible online',
        'Hiding their true feelings behind polite phrasing',
      ],
      correctIndex: 0,
      explanation: 'ちょうどいい距離感を保てる相手と、違和感なく話せる時間が一番の安心感になる directly states this.',
    },
  },
  {
    id: 'imm_x_kakusan_warning',
    channel: 'x',
    tier: 'Native',
    register: 'Polite',
    title: 'Creator repost & scam PSA',
    author: '黒鉄アトリエ公式',
    handle: '@kurogane_art',
    metaTag: 'Notice',
    timestamp: '16:50',
    hashtags: ['#拡散希望', '#注意喚起'],
    lines: [
      {
        jp: '【注意喚起】当アカウントになりすました偽アカウントから、怪しいURLが送られている報告がありました。',
        reading: 'ちゅういかんき：とうあかうんと に なりすました にせあかうんと から、あやしい ゆーあーるえる が おくられている ほうこく が ありました。',
        en: '[PSA] We received reports that a fake account impersonating us has been sending suspicious links.',
      },
      {
        jp: '公式からの連絡は本人確認済みのアカウントのみです。無断転載や詐欺にご注意ください。',
        reading: 'こうしき から の れんらく は ほんにんかくにんずみ の あかうんと のみ です。むだんてんさい や さぎ に ごちゅうい ください。',
        en: 'Official messages come only from our verified account. Please watch out for unauthorized reposts and scams.',
      },
    ],
    highlights: ['注意喚起', '報告', '公式', '連絡', '本人確認', '無断転載', '詐欺'],
    question: {
      prompt: 'What is the official account warning followers about?',
      options: [
        'An impersonator account sending suspicious links',
        'A scheduled server maintenance window tonight',
        'An upcoming price hike on printed art books',
      ],
      correctIndex: 0,
      explanation: 'なりすました偽アカウントから怪しいURLが送られている warns about a fake impersonator sending scam links.',
    },
  },

  // =========================================================================
  // 2. LINE CHATS (7)
  // =========================================================================
  {
    id: 'imm_line_shuden_check',
    channel: 'line',
    tier: 'Foundation',
    register: 'Casual',
    title: 'Checking last train after hangout',
    author: '美咲',
    metaTag: 'LINE · 3 messages',
    timestamp: '23:18',
    lines: [
      {
        speaker: '美咲',
        side: 'left',
        time: '23:18',
        jp: '今日はありがとう！ちゃんと終電に間に合った？',
        reading: 'きょう は ありがとう！ちゃんと しゅうでん に まにあった？',
        en: 'Thanks for today! Did you make the last train okay?',
      },
      {
        speaker: 'あなた',
        side: 'right',
        time: '23:20',
        jp: 'ギリギリ間に合ったよ！最寄り駅に着いたらまた連絡するね。',
        reading: 'ぎりぎり まにあった よ！もよりえき に ついたら また れんらく するね。',
        en: 'Just barely made it! I’ll message you again once I get to my nearest station.',
      },
      {
        speaker: '美咲',
        side: 'left',
        time: '23:21',
        jp: 'よかったー！寝落ちしないで帰宅してね、お疲れ様！',
        reading: 'よかったー！ねおち しないで きたく してね、おつかれさま！',
        en: 'Thank goodness! Don’t fall asleep before getting home, good work today!',
      },
    ],
    highlights: ['終電', '最寄り駅', '連絡', '寝落ち', '帰宅', 'お疲れ様'],
    question: {
      prompt: 'What did you promise your friend you would do next?',
      options: [
        'Message her again upon reaching your nearest station',
        'Take a taxi because you missed the last train',
        'Meet her again at the station at midnight',
      ],
      correctIndex: 0,
      explanation: '最寄り駅に着いたらまた連絡するね promises another message after arriving at your nearest station.',
    },
  },
  {
    id: 'imm_line_warikan_nomikai',
    channel: 'line',
    tier: 'Foundation',
    register: 'Casual',
    title: 'Splitting the dinner bill',
    author: '彩花',
    metaTag: 'LINE · 3 messages',
    timestamp: '20:45',
    lines: [
      {
        speaker: '彩花',
        side: 'left',
        time: '20:45',
        jp: 'さっきの飲み会、お会計の割り勘って一人三千円だったよね？',
        reading: 'さっき の のみかい、おかいけい の わりかん って ひとり さんぜんえん だったよね？',
        en: 'For the dinner gathering earlier, splitting the bill was 3,000 yen per person, right?',
      },
      {
        speaker: 'あなた',
        side: 'right',
        time: '20:47',
        jp: 'そうだよ。小銭がなければ次回で大丈夫だから、急がなくていいよ。',
        reading: 'そうだよ。こぜに が なければ じかい で だいじょうぶ だから、いそがなくて いいよ。',
        en: 'Yep. If you don’t have small change, next time is totally fine, so no rush.',
      },
      {
        speaker: '彩花',
        side: 'left',
        time: '20:48',
        jp: 'ありがとう、気遣いが嬉しいよ。明日ちゃんと渡すね！',
        reading: 'ありがとう、きづかい が うれしいよ。あした ちゃんと わたすね！',
        en: 'Thanks, I appreciate your thoughtfulness. I’ll hand it to you properly tomorrow!',
      },
    ],
    highlights: ['飲み会', 'お会計', '割り勘', '小銭', '気遣い'],
    question: {
      prompt: 'When does your friend say she will pay her share?',
      options: [
        'Tomorrow',
        'She already paid in cash at the restaurant',
        'Next month on payday',
      ],
      correctIndex: 0,
      explanation: '明日ちゃんと渡すね confirms she will hand over the money tomorrow.',
    },
  },
  {
    id: 'imm_line_gobaku_read',
    channel: 'line',
    tier: 'Everyday',
    register: 'Casual',
    title: 'Wrong chat & read receipt apology',
    author: '健太',
    metaTag: 'LINE · 3 messages',
    timestamp: '15:12',
    lines: [
      {
        speaker: '健太',
        side: 'left',
        time: '15:12',
        jp: 'ごめん！さっき別のグループに送る予定だったのを誤爆した！',
        reading: 'ごめん！さっき べつ の ぐるーぷ に おくる よてい だったの を ごばく した！',
        en: 'Sorry! I accidentally sent a message meant for another group to the wrong chat!',
      },
      {
        speaker: '健太',
        side: 'left',
        time: '15:13',
        jp: 'あと昨日の返信、既読スルーみたいになってて本当にごめんね。',
        reading: 'あと きのう の へんしん、きどくするー みたい に なってて ほんとう に ごめんね。',
        en: 'Also, really sorry it looked like I left your message from yesterday on read.',
      },
      {
        speaker: 'あなた',
        side: 'right',
        time: '15:15',
        jp: '全然気にしないで！都合がいいときに通話しよう。',
        reading: 'ぜんぜん きにしないで！つごう が いいとき に つうわ しよう。',
        en: 'Don’t worry about it at all! Let’s hop on a call whenever it’s convenient for you.',
      },
    ],
    highlights: ['予定', '誤爆', '返信', '既読スルー', '都合', '通話'],
    question: {
      prompt: 'What two things is your friend apologizing for?',
      options: [
        'Sending a message to the wrong chat and not replying yesterday',
        'Canceling dinner at the last minute and forgetting her phone',
        'Missing a voice call and sleeping through class',
      ],
      correctIndex: 0,
      explanation: '誤爆 (wrong-chat misfire) and 既読スルー (leaving yesterday’s message on read) are the two apologies.',
    },
  },
  {
    id: 'imm_line_schedule_conflict',
    channel: 'line',
    tier: 'Everyday',
    register: 'Polite',
    title: 'Rescheduling around a prior plan',
    author: '佐藤',
    metaTag: 'LINE · 3 messages',
    timestamp: '11:30',
    lines: [
      {
        speaker: '佐藤',
        side: 'left',
        time: '11:30',
        jp: '土曜の打ち合わせですが、午前に先約が入ってしまいました。',
        reading: 'どよう の うちあわせ ですが、ごぜん に せんやく が はいって しまいました。',
        en: 'About Saturday’s meeting, a prior engagement came up in the morning.',
      },
      {
        speaker: '佐藤',
        side: 'left',
        time: '11:31',
        jp: '午後に調整してもよろしいでしょうか。ご都合をお聞かせください。',
        reading: 'ごご に ちょうせい しても よろしい でしょうか。ごつごう を おきかせ ください。',
        en: 'Would it be alright to adjust it to the afternoon? Please let me know your availability.',
      },
      {
        speaker: 'あなた',
        side: 'right',
        time: '11:34',
        jp: '承知しました。午後二時なら余裕がありますので、そちらでお願いします。',
        reading: 'しょうち しました。ごご にじ なら よゆう が あります ので、そちら で おねがいします。',
        en: 'Understood. I have plenty of leeway at 2 p.m., so let’s go with that.',
      },
    ],
    highlights: ['先約', '調整', '都合', '承知しました', '余裕'],
    question: {
      prompt: 'Why does Sato ask to move the meeting to the afternoon?',
      options: [
        'She has a prior engagement in the morning',
        'She is feeling unwell and taking paid leave',
        'Her train line is suspended until noon',
      ],
      correctIndex: 0,
      explanation: '午前に先約が入ってしまいました explains that a prior engagement came up for the morning.',
    },
  },
  {
    id: 'imm_line_sick_day',
    channel: 'line',
    tier: 'Foundation',
    register: 'Casual',
    title: 'Checking on a sick friend',
    author: '彩花',
    metaTag: 'LINE · 3 messages',
    timestamp: '09:08',
    lines: [
      {
        speaker: '彩花',
        side: 'left',
        time: '09:08',
        jp: 'ごめん、朝から体調不良で今日は休むことにしたよ。',
        reading: 'ごめん、あさ から たいちょうふりょう で きょう は やすむ こと に したよ。',
        en: 'Sorry, I haven’t been feeling well since this morning so I decided to take today off.',
      },
      {
        speaker: 'あなた',
        side: 'right',
        time: '09:10',
        jp: '無理しないでね。ノートは後で送るから、ゆっくり休んで。お大事に！',
        reading: 'むり しないでね。のーと は あとで おくる から、ゆっくり やすんで。おだいじに！',
        en: 'Don’t push yourself. I’ll send you the notes later, so get plenty of rest. Take care!',
      },
      {
        speaker: '彩花',
        side: 'left',
        time: '09:11',
        jp: '本当に助かる、感謝だよ。',
        reading: 'ほんとう に たすかる、かんしゃ だよ。',
        en: 'That really helps, I’m so grateful.',
      },
    ],
    highlights: ['体調不良', 'お大事に', '感謝'],
    question: {
      prompt: 'How do you offer to help your classmate while she rests?',
      options: [
        'By sending her the class notes later',
        'By bringing medicine to her house right away',
        'By calling the teacher for her before lunch',
      ],
      correctIndex: 0,
      explanation: 'ノートは後で送るから offers to send her the notes later.',
    },
  },
  {
    id: 'imm_line_work_progress',
    channel: 'line',
    tier: 'Everyday',
    register: 'Polite',
    title: 'Quick team progress check-in',
    author: '田中',
    metaTag: 'Work Chat · 2 messages',
    timestamp: '16:15',
    lines: [
      {
        speaker: '田中',
        side: 'left',
        time: '16:15',
        jp: '進捗の確認です。金曜の締切に向けて、優先順位の高い課題から完了できそうですか。',
        reading: 'しんちょく の かくにん です。きんよう の しめきり に むけて、ゆうせんじゅんい の たかい かだい から かんりょう できそうですか。',
        en: 'Checking in on progress. Ahead of Friday’s deadline, does it look like we can finish the top-priority tasks first?',
      },
      {
        speaker: 'あなた',
        side: 'right',
        time: '16:18',
        jp: '現状、主要な修正は完了しました。残りの検証を終えたら本日中に報告します。',
        reading: 'げんじょう、しゅような しゅうせい は かんりょう しました。のこり の けんしょう を おえたら ほんじつちゅう に ほうこく します。',
        en: 'Currently the main fixes are complete. Once I finish the remaining verification, I will report back before the end of today.',
      },
    ],
    highlights: ['進捗', '確認', '締切', '優先順位', '課題', '完了', '現状', '検証', '本日', '報告'],
    question: {
      prompt: 'What remains to be done before reporting back today?',
      options: [
        'Finishing the remaining verification checks',
        'Starting the primary code fixes from scratch',
        'Moving Friday’s deadline to next week',
      ],
      correctIndex: 0,
      explanation: '残りの検証を終えたら本日中に報告します states verification is the remaining step.',
    },
  },
  {
    id: 'imm_line_moving_visit',
    channel: 'line',
    tier: 'Everyday',
    register: 'Casual',
    title: 'After moving into a new place',
    author: '美咲',
    metaTag: 'LINE · 2 messages',
    timestamp: '18:22',
    lines: [
      {
        speaker: '美咲',
        side: 'left',
        time: '18:22',
        jp: '引っ越しお疲れ様！一人暮らしの家事、もう慣れた？',
        reading: 'ひっこし おつかれさま！ひとりぐらし の かじ、もう なれた？',
        en: 'Congrats on finishing the move! Are you used to housework while living alone yet?',
      },
      {
        speaker: 'あなた',
        side: 'right',
        time: '18:25',
        jp: '少しずつね！節約のために作り置きも始めたよ。今度お土産持って遊びに来て。',
        reading: 'すこしずつ ね！せつやく の ため に つくりおき も はじめたよ。こんど おみやげ もって あそび に きて。',
        en: 'Little by little! I even started meal-prepping to save money. Come hang out sometime with a souvenir.',
      },
    ],
    highlights: ['引っ越し', '一人暮らし', '家事', '節約', '作り置き', 'お土産'],
    question: {
      prompt: 'Why did the responder start meal-prepping?',
      options: [
        'To save money while living alone',
        'Because there are no restaurants nearby',
        'To prepare for a large housewarming party',
      ],
      correctIndex: 0,
      explanation: '節約のために作り置きも始めたよ explains they started meal prep in order to save money.',
    },
  },

  // =========================================================================
  // 3. JP NEWS FLASHES (7)
  // =========================================================================
  {
    id: 'imm_news_tourism_yen',
    channel: 'news',
    tier: 'Everyday',
    register: 'Media',
    title: 'Weak yen boosts inbound tourism',
    author: '黒鉄ニュース',
    metaTag: '速報 · 経済',
    timestamp: '10:00',
    lines: [
      {
        jp: '【速報】円安の影響により、今月の外国人観光客が過去最高を更新しました。',
        reading: 'そくほう：えんやす の えいきょう に より、こんげつ の がいこくじんかんこうきゃく が かこ さいこう を こうしん しました。',
        en: '[Breaking] Driven by the weak yen, foreign tourists this month hit a new all-time high.',
      },
      {
        jp: '一方、観光地では混雑や人手不足への対策が急務となっています。',
        reading: 'いっぽう、かんこうち で は こんざつ や ひとでぶそく へ の たいさく が きゅうむ と なっています。',
        en: 'Meanwhile, countermeasures for crowding and labor shortages at tourist spots have become an urgent priority.',
      },
    ],
    highlights: ['速報', '円安', '影響', '外国人観光客', '更新', '混雑', '人手不足', '対策'],
    question: {
      prompt: 'What challenge is growing alongside record tourism numbers?',
      options: [
        'Crowding and labor shortages at tourist destinations',
        'A sudden drop in overseas flights to Japan',
        'A sharp strengthening of the Japanese yen',
      ],
      correctIndex: 0,
      explanation: '観光地では混雑や人手不足への対策が急務 names crowding and labor shortages as urgent issues.',
    },
  },
  {
    id: 'imm_news_prices_wages',
    channel: 'news',
    tier: 'Everyday',
    register: 'Media',
    title: 'Rising prices and wage talks',
    author: '黒鉄ニュース',
    metaTag: '経済 · 生活',
    timestamp: '12:30',
    lines: [
      {
        jp: '食品や光熱費の物価高が続く中、多くの企業が来春の賃上げを検討しています。',
        reading: 'しょくひん や こうねつひ の ぶっかだか が つづく なか、おおく の きぎょう が らいしゅん の ちんあげ を けんとう しています。',
        en: 'Amid ongoing high prices for food and utilities, many companies are considering wage increases next spring.',
      },
      {
        jp: '世論調査では、家計の負担を和らげる減税や支援を求める声が高まっています。',
        reading: 'よろんちょうさ では、かけい の ふたん を やわらげる げんぜい や しえん を もとめる こえ が たかまっています。',
        en: 'In public opinion polls, calls for tax cuts and relief aid to ease household burdens are rising.',
      },
    ],
    highlights: ['物価高', '賃上げ', '検討', '世論', '負担', '減税', '支援'],
    question: {
      prompt: 'What are many companies currently considering for next spring?',
      options: [
        'Raising employee wages',
        'Cutting utility prices nationwide',
        'Switching all staff to four-day workweeks',
      ],
      correctIndex: 0,
      explanation: '多くの企業が来春の賃上げを検討しています directly reports that many firms are weighing pay raises.',
    },
  },
  {
    id: 'imm_news_heatwave_alert',
    channel: 'news',
    tier: 'Foundation',
    register: 'Media',
    title: 'Summer heatstroke warning',
    author: '気象情報',
    metaTag: '気象 · 警報',
    timestamp: '13:15',
    lines: [
      {
        jp: '今日は全国的に厳しい猛暑となり、各地に熱中症警戒アラートが発表されました。',
        reading: 'きょう は ぜんこくてき に きびしい もうしょ と なり、かくち に ねっちゅうしょう けいかい あらーと が はっぴょう されました。',
        en: 'Today brings a severe heatwave nationwide, and heatstroke alerts have been issued across regions.',
      },
      {
        jp: 'こまめな水分補給と冷房の使用を心がけ、体調管理を徹底してください。',
        reading: 'こまめな すいぶん ほきゅう と れいぼう の しよう を こころがけ、たいちょうかんり を てってい してください。',
        en: 'Please hydrate frequently, use air conditioning, and take thorough care of your health.',
      },
    ],
    highlights: ['猛暑', '熱中症', '発表', '体調管理'],
    question: {
      prompt: 'What kind of official alert was issued today?',
      options: [
        'A heatstroke warning due to extreme heat',
        'A typhoon evacuation advisory for coastal trains',
        'A heavy snow warning across northern regions',
      ],
      correctIndex: 0,
      explanation: '厳しい猛暑 + 熱中症警戒アラート announces a nationwide heatstroke alert.',
    },
  },
  {
    id: 'imm_news_rail_delay',
    channel: 'news',
    tier: 'Foundation',
    register: 'Media',
    title: 'Heavy rain rail disruption',
    author: '交通速報',
    metaTag: '交通 · 運行',
    timestamp: '07:55',
    lines: [
      {
        jp: '豪雨の影響で、一部の在来線に遅延と運休が発生しています。',
        reading: 'ごうう の えいきょう で、いちぶ の ざいらいせん に ちえん と うんきゅう が はっせい しています。',
        en: 'Due to torrential rain, delays and service suspensions are occurring on some local rail lines.',
      },
      {
        jp: '午前十時ごろの復旧を見込んでいますが、最新の運行状況をご確認ください。',
        reading: 'ごぜん じゅうじ ごろ の ふっきゅう を みこんで いますが、さいしん の うんこう じょうきょう を ごかくにん ください。',
        en: 'Service restoration is expected around 10 a.m., so please check the latest operating status.',
      },
    ],
    highlights: ['豪雨', '影響', '遅延', '運休', '復旧', '最新', '状況', '確認'],
    question: {
      prompt: 'When is train service expected to be restored?',
      options: [
        'Around 10:00 a.m.',
        'Not until tomorrow morning',
        'It has already fully resumed',
      ],
      correctIndex: 0,
      explanation: '午前十時ごろの復旧を見込んでいます states restoration is projected around 10 a.m.',
    },
  },
  {
    id: 'imm_news_ai_security',
    channel: 'news',
    tier: 'Native',
    register: 'Media',
    title: 'AI adoption & data security',
    author: 'テック報道',
    metaTag: 'IT · 技術',
    timestamp: '15:40',
    lines: [
      {
        jp: '人工知能による業務の効率化が急速に普及する一方、情報漏洩への懸念も広がっています。',
        reading: 'じんこうちのう に よる ぎょうむ の こうりつか が きゅうそく に ふきゅう する いっぽう、じょうほうろうえい へ の けねん も ひろがっています。',
        en: 'While workflow streamlining via artificial intelligence is spreading rapidly, concerns over data breaches are also growing.',
      },
      {
        jp: '専門家は、個人情報の入力制限と二段階認証の徹底を推奨しています。',
        reading: 'せんもんか は、こじんじょうほう の にゅうりょく せいげん と にだんかいにんしょう の てってい を すいしょう しています。',
        en: 'Experts recommend restricting personal data input and enforcing two-factor authentication.',
      },
    ],
    highlights: ['人工知能', '効率化', '普及', '情報漏洩', '個人情報', '二段階認証', '推奨'],
    question: {
      prompt: 'What two safeguards do experts recommend?',
      options: [
        'Limiting personal data entry and enforcing two-factor authentication',
        'Banning artificial intelligence tools across all offices',
        'Publishing internal documents openly for fact-checking',
      ],
      correctIndex: 0,
      explanation: '個人情報の入力制限と二段階認証の徹底を推奨しています lists both recommended safeguards.',
    },
  },
  {
    id: 'imm_news_disaster_prep',
    channel: 'news',
    tier: 'Everyday',
    register: 'Media',
    title: 'Earthquake preparedness drill',
    author: '防災ガイド',
    metaTag: '防災 · 社会',
    timestamp: '09:00',
    lines: [
      {
        jp: '大きな地震では停電や断水が長引くことがあるため、日頃の防災が重要です。',
        reading: 'おおきな じしん では ていでん や だんすい が ながびく こと が あるため、ひごろ の ぼうさい が じゅうよう です。',
        en: 'Because power and water outages can drag on after a major earthquake, everyday disaster preparedness is vital.',
      },
      {
        jp: '家族で最寄りの避難所と連絡手段を事前に確認し、予備の充電器を備えましょう。',
        reading: 'かぞく で もより の ひなんじょ と れんらく しゅだん を じぜん に かくにん し、よび の じゅうでんき を そなえましょう。',
        en: 'Confirm the nearest evacuation shelter and contact methods with family in advance, and keep a spare charger ready.',
      },
    ],
    highlights: ['地震', '停電', '断水', '防災', '避難所', '連絡', '確認', '予備', '充電器'],
    question: {
      prompt: 'What should families confirm in advance according to the bulletin?',
      options: [
        'Their nearest evacuation shelter and how to contact each other',
        'Which local convenience store stays open during typhoons',
        'How to repair home electrical wiring after an outage',
      ],
      correctIndex: 0,
      explanation: '最寄りの避難所と連絡手段を事前に確認 explicitly advises checking shelter locations and contact plans.',
    },
  },
  {
    id: 'imm_news_workstyle_reform',
    channel: 'news',
    tier: 'Native',
    register: 'Media',
    title: 'Side jobs & paid leave trends',
    author: 'ビジネス日報',
    metaTag: '働き方 · 社会',
    timestamp: '17:20',
    lines: [
      {
        jp: '近年、副業を解禁する企業が増え、転職市場でも多様な経験が高く評価されています。',
        reading: 'きんねん、ふくぎょう を かいきん する きぎょう が ふえ、てんしょく しじょう でも たような けいけん が たかく ひょうか されています。',
        en: 'In recent years, more companies are allowing side jobs, and diverse experience is highly rated in the job-switching market too.',
      },
      {
        jp: 'また、有給休暇や育休の取得率を改善することで、定着率を高める動きが浸透しています。',
        reading: 'また、ゆうきゅうきゅうか や いくきゅう の しゅとくりつ を かいぜん する ことで、ていちゃくりつ を たかめる うごき が しんとう しています。',
        en: 'Moves to boost employee retention by improving paid-leave and parental-leave uptake are also taking root.',
      },
    ],
    highlights: ['副業', '解禁', '転職', '評価', '有給休暇', '育休', '改善', '定着', '浸透'],
    question: {
      prompt: 'Why are companies working to improve paid and parental leave uptake?',
      options: [
        'To raise employee retention rates',
        'To eliminate remote work across all departments',
        'To reduce the number of new graduates hired',
      ],
      correctIndex: 0,
      explanation: '有給休暇や育休の取得率を改善することで、定着率を高める states the goal is higher retention.',
    },
  },

  // =========================================================================
  // 4. ANIME, STREAMING & GAME DIALOGUE (7)
  // =========================================================================
  {
    id: 'imm_anime_co_op_boss',
    channel: 'anime',
    tier: 'Everyday',
    register: 'Casual',
    title: 'Rivals team up before the showdown',
    author: '第11話「蒼穹の境界」',
    metaTag: 'セリフ · 共闘',
    timestamp: 'Scene 11',
    lines: [
      {
        speaker: '蓮',
        jp: '油断するな。あの黒幕は、最初からこの展開を計算していたはずだ。',
        reading: 'ゆだん するな。あの くろまく は、さいしょ から この てんかい を けいさん していた はずだ。',
        en: 'Don’t let your guard down. That mastermind must have calculated this turn of events from the start.',
      },
      {
        speaker: '遥',
        jp: 'わかってる！でも今回は一人じゃない。二人で共闘して、ここで決着をつけよう！',
        reading: 'わかってる！でも こんかい は ひとり じゃない。ふたり で きょうとう して、ここ で けっちゃく を つけよう！',
        en: 'I know! But this time you’re not alone. Let’s fight side by side and settle this right here!',
      },
    ],
    highlights: ['油断', '黒幕', '展開', '共闘', '決着'],
    question: {
      prompt: 'What does Haruka propose doing against the mastermind?',
      options: [
        'Fighting together side by side to settle it right here',
        'Retreating to gather more allies before dawn',
        'Letting Ren handle the showdown alone',
      ],
      correctIndex: 0,
      explanation: '二人で共闘して、ここで決着をつけよう proposes teaming up to settle the fight right there.',
    },
  },
  {
    id: 'imm_anime_stream_debut',
    channel: 'anime',
    tier: 'Foundation',
    register: 'Casual',
    title: 'VTuber live stream opening',
    author: 'アイリ Ch.',
    metaTag: '生配信 · 歌枠',
    timestamp: 'LIVE · 同接 1.2万',
    lines: [
      {
        speaker: '配信者',
        jp: 'こんばんは！初見さんも常連さんも、生配信に来てくれてありがとう。',
        reading: 'こんばんは！しょけんさん も じょうれんさん も、なまはいしん に きてくれて ありがとう。',
        en: 'Good evening! Thanks to both first-time viewers and regulars for coming to the livestream.',
      },
      {
        speaker: '配信者',
        jp: '今日は新衣装のお披露目と歌枠だよ。弾幕で応援してくれたら嬉しいな。高評価もよろしく！',
        reading: 'きょう は しんいしょう の おひろめ と うたわく だよ。だんまく で おうえん してくれたら うれしいな。こうひょうか も よろしく！',
        en: 'Today is a new outfit reveal and a singing stream. I’d love it if you cheered with comment barrages. Hit like too!',
      },
    ],
    highlights: ['初見', '常連', '生配信', '新衣装', '歌枠', '弾幕', '応援', '高評価'],
    question: {
      prompt: 'What two things are planned for today’s stream?',
      options: [
        'A new outfit reveal and a singing stream',
        'A blind horror-game marathon and Q&A',
        'A charity auction and fanart contest',
      ],
      correctIndex: 0,
      explanation: '新衣装のお披露目と歌枠 announces both a new outfit reveal and a singing stream.',
    },
  },
  {
    id: 'imm_anime_movie_announcement',
    channel: 'anime',
    tier: 'Everyday',
    register: 'Polite',
    title: 'Sequel film official reveal',
    author: '公式特報',
    metaTag: '情報解禁 · 映画化',
    timestamp: 'Official PV',
    lines: [
      {
        jp: '【情報解禁】大人気原作の続編が、ついに劇場版として映画化決定！',
        reading: 'じょうほうかいきん：だいにんき げんさく の ぞくへん が、ついに げきじょうばん として えいがか けってい！',
        en: '[Official Reveal] The sequel to the hit original work is finally getting a theatrical movie adaptation!',
      },
      {
        jp: '豪華な声優陣と新規主題歌に加え、来場者特典の描き下ろし冊子も数量限定で配布されます。',
        reading: 'ごうかな せいゆうじん と しんき しゅだいか に くわえ、らいじょうしゃ とくてん の かきおろし さっし も すうりょうげんてい で はいふ されます。',
        en: 'Along with a star voice cast and brand-new theme song, a limited-quantity newly illustrated booklet will be handed out to theatergoers.',
      },
    ],
    highlights: ['情報解禁', '原作', '続編', '映画化', '声優', '主題歌', '来場者', '特典', '数量限定'],
    question: {
      prompt: 'What bonus will theater attendees receive in limited quantities?',
      options: [
        'A newly illustrated bonus booklet',
        'A free soundtrack CD signed by the director',
        'Early access tickets to a stage play',
      ],
      correctIndex: 0,
      explanation: '来場者特典の描き下ろし冊子も数量限定で配布 describes a limited-quantity bonus booklet for attendees.',
    },
  },
  {
    id: 'imm_anime_secret_boss',
    channel: 'anime',
    tier: 'Everyday',
    register: 'Casual',
    title: 'JRPG secret boss strategy tip',
    author: '攻略メモ',
    metaTag: 'ゲーム · 攻略',
    timestamp: 'Guide #42',
    lines: [
      {
        jp: 'この裏ボスは難易度が高くて初見殺しが多いけど、行動パターンを把握すれば勝てる。',
        reading: 'この うらぼす は なんいど が たかくて しょけんごろし が おおい けど、こうどう ぱたーん を はあく すれば かてる。',
        en: 'This secret super-boss is tough with lots of blind-playthrough traps, but once you grasp its attack pattern you can win.',
      },
      {
        jp: '周回で装備を整えておけば、後半の覚醒フェーズでも余裕を持って対応できるよ。',
        reading: 'しゅうかい で そうび を ととのえておけば、こうはん の かくせい ふぇーず でも よゆう を もって たいおう できるよ。',
        en: 'If you prepare your gear through a few farming loops, you can handle even the late awakening phase with room to spare.',
      },
    ],
    highlights: ['裏ボス', '難易度', '初見殺し', '把握', '周回', '覚醒', '余裕', '対応'],
    question: {
      prompt: 'What makes the secret boss’s late awakening phase manageable?',
      options: [
        'Grinding gear beforehand and learning its attack patterns',
        'Skipping the first half of the fight with a hidden item',
        'Lowering the game difficulty right before the boss room',
      ],
      correctIndex: 0,
      explanation: '行動パターンを把握 + 周回で装備を整えておけば recommends learning patterns and farming gear first.',
    },
  },
  {
    id: 'imm_anime_lore_theory',
    channel: 'anime',
    tier: 'Native',
    register: 'Neutral',
    title: 'Community lore theory discussion',
    author: '考察班',
    metaTag: '考察 · 世界観',
    timestamp: 'Thread #08',
    lines: [
      {
        jp: '今回の名場面、セリフの一つひとつが第一章の演出と重なっていて解釈一致すぎた。',
        reading: 'こんかい の めいばめん、せりふ の ひとつひとつ が だいいっしょう の えんしゅつ と かさなっていて かいしゃくいっち すぎた。',
        en: 'In this iconic scene, every single line overlapped with Chapter 1’s staging and matched my character interpretation completely.',
      },
      {
        jp: '緻密な世界観と圧倒的な神作画のおかげで、画面への没入感が凄まじい。',
        reading: 'ちみつな せかいかん と あっとうてきな かみさくが の おかげで、がめん へ の ぼつにゅうかん が すさまじい。',
        en: 'Thanks to the intricate worldbuilding and overwhelming god-tier animation, the sense of immersion is staggering.',
      },
    ],
    highlights: ['名場面', '演出', '解釈一致', '世界観', '圧倒的', '神作画', '没入感'],
    question: {
      prompt: 'Why did the viewer feel this scene matched their interpretation so closely?',
      options: [
        'Because the lines mirrored the staging from Chapter 1',
        'Because the author confirmed their theory on social media',
        'Because the voice actor improvised a famous quote',
      ],
      correctIndex: 0,
      explanation: 'セリフの一つひとつが第一章の演出と重なっていて explains the link back to Chapter 1’s direction.',
    },
  },
  {
    id: 'imm_anime_doujin_event',
    channel: 'anime',
    tier: 'Everyday',
    register: 'Polite',
    title: 'Artist booth announcement',
    author: '星影サークル',
    metaTag: '即売会 · 新刊',
    timestamp: 'Event Info',
    lines: [
      {
        jp: '今週末の即売会に向けて、ようやく新刊の原稿が完了しました！',
        reading: 'こんしゅうまつ の そくばいかい に むけて、ようやく しんかん の げんこう が かんりょう しました！',
        en: 'Ahead of this weekend’s doujin event, the manuscript for our new book is finally complete!',
      },
      {
        jp: '当日は無料配布の栞も用意しています。遠征で来られない方向けに通販も開始予定です。',
        reading: 'とうじつ は むりょうはいふ の しおり も ようい しています。えんせい で こられない かた むけ に つうはん も かいし よてい です。',
        en: 'We also prepared free giveaway bookmarks for the day. Mail-order online sales are planned for folks who cannot travel to the venue.',
      },
    ],
    highlights: ['即売会', '新刊', '原稿', '完了', '無料配布', '栞', '遠征', '通販', '予定'],
    question: {
      prompt: 'How can fans who cannot travel to the event get the new book?',
      options: [
        'Through the upcoming online mail-order release',
        'Only by asking a friend to line up at dawn',
        'It will be posted for free as a digital video',
      ],
      correctIndex: 0,
      explanation: '遠征で来られない方向けに通販も開始予定です confirms online mail-order will open for remote fans.',
    },
  },
  {
    id: 'imm_anime_airi_quiet_vow',
    channel: 'anime',
    tier: 'Foundation',
    register: 'Casual',
    title: 'Late-night study quiet check-in',
    author: '白神 アイリ',
    metaTag: 'AI.RI · 記録',
    timestamp: '01:40',
    lines: [
      {
        speaker: 'アイリ',
        jp: '……まだ起きてるの？深夜の勉強は継続しやすいけど、睡眠不足だと定着しないよ。',
        reading: 'まだ おきてるの？しんや の べんきょう は けいぞく しやすい けど、すいみんぶそく だと ていちゃく しないよ。',
        en: 'Still awake? Late-night studying is easy to keep up, but memories won’t take root if you are sleep-deprived.',
      },
      {
        speaker: 'アイリ',
        jp: '今日の成長はちゃんと記録した。覚悟も大切だけど、今夜は休んで大丈夫。',
        reading: 'きょう の せいちょう は ちゃんと きろく した。かくご も たいせつ だけど、こんや は やすんで だいじょうぶ。',
        en: 'I logged today’s growth properly. Resolve matters, but it is okay to rest tonight.',
      },
    ],
    highlights: ['深夜', '継続', '睡眠不足', '定着', '成長', '覚悟'],
    question: {
      prompt: 'What reason does AI.RI give for resting tonight?',
      options: [
        'Sleep deprivation keeps new memories from taking root',
        'She forgot to save your study record for today',
        'Studying at night gives zero practice XP',
      ],
      correctIndex: 0,
      explanation: '睡眠不足だと定着しないよ points out that lack of sleep prevents retention.',
    },
  },
  ...IMMERSION_EXPANSION_SNIPPETS,
];
