import { episodes, usage as worldUsage, worldSenses, type World } from './livingWorlds';
import {
  expansionInstructions,
  expansionRoutes,
  expansionSenses,
  expansionUsage,
} from './livingExpansions';
import {
  upperInstructions,
  upperRoutes,
  upperSenses,
} from './livingUpperRoutes';
import { usageExpansion } from './livingUsageExpansion';

// Merge expansion + core language usage frames into the shared usage registry cleanly
// (without mutating any existing ALL_LEXICON_ENTRIES IDs).
Object.assign(worldUsage, expansionUsage, usageExpansion);

// Original standalone Living Japanese practice material (60 graded routes across Tiers 1-4).
export const contentRevision = 'living.5';
export const reviewStatus = 'practice' as const;

export type Sense = [form: string, kana: string, use: string, aliases?: string[]];
export const senses: Record<string, Sense> = {
  ...worldSenses,
  ...expansionSenses,
  ...upperSenses,
  の: ['の', 'の', 'possessive / noun connector · turns adj into “one”'],
  now: ['今','いま','now · time adverb'],
  here: ['ここ','ここ','here · near the writer'],
  there: ['そこ','そこ','there · near the other person'],
  where: ['どこ','どこ','where · question word'],
  station: ['駅','えき','station · place'],
  shop: ['店','みせ','shop · place',['お店','おみせ']],
  park: ['公園','こうえん','park · place'],
  school: ['学校','がっこう','school · place'],
  cafe: ['カフェ','かふぇ','café · normally written in katakana'],
  library: ['図書館','としょかん','library · place'],
  before: ['駅前','えきまえ','in front of the station',['駅の前','えきのまえ','駅のまえ','えき前']],
  gate: ['改札','かいさつ','ticket gate · station landmark',['改札口','かいさつぐち']],
  entrance: ['入口','いりぐち','entrance · landmark',['入り口','入りぐち','いり口']],
  east: ['東口','ひがしぐち','east exit · station landmark'],
  west: ['西口','にしぐち','west exit · station landmark'],
  north: ['北口','きたぐち','north exit · station landmark'],
  south: ['南口','みなみぐち','south exit · station landmark'],
  topic: ['は','は','topic · pronounced わ here'],
  at: ['で','で','marks where an action takes place'],
  to: ['に','に','marks a destination or place of existence'],
  time: ['に','に','marks a point in time'],
  object: ['を','を','marks the object of an action'],
  focus: ['が','が','marks the subject, including the thing that is convenient'],
  be: ['です','です','polite identification after a noun'],
  ask: ['か','か','question ending after a polite form'],
  soft: ['ね','ね','softens the message or invites agreement'],
  exist: ['いる','いる','to be somewhere · animate subject'],
  i: ['私','わたし','I · often omitted when clear'],
  today: ['今日','きょう','today · relative time'],
  tomorrow: ['明日','あした','tomorrow · relative time',['あす']],
  saturday: ['土曜日','どようび','Saturday',['土曜','どよう']],
  sunday: ['日曜日','にちようび','Sunday',['日曜','にちよう']],
  monday: ['月曜日','げつようび','Monday',['月曜','げつよう']],
  afternoon: ['午後','ごご','afternoon · p.m.'],
  two: ['二時','にじ','two o’clock',['2時']],
  three: ['三時','さんじ','three o’clock',['3時']],
  four: ['四時','よじ','four o’clock',['4時']],
  five: ['五時','ごじ','five o’clock',['5時']],
  six: ['六時','ろくじ','six o’clock',['6時']],
  half: ['半','はん','half past · follows the hour'],
  go: ['行く','いく','go · plain nonpast'],
  wait: ['待つ','まつ','wait · plain nonpast'],
  waiting: ['待ってる','まってる','I’m waiting · conversational 待っている',['待っている','まっている']],
  meet: ['会う','あう','meet · plain nonpast'],
  invite: ['会わない','あわない','want to meet? · negative form used as an invitation'],
  lets: ['会おう','あおう','let’s meet · volitional of 会う'],
  polite: ['会いませんか','あいませんか','would you like to meet? · polite invitation'],
  politeMeet: ['お会いしませんか','おあいしませんか','shall we meet? · polite invitation'],
  arrive: ['着く','つく','arrive · destination takes に'],
  arrived: ['着いた','ついた','arrived · plain past'],
  when: ['着いたら','ついたら','when you arrive · past form + ら'],
  message: ['連絡する','れんらくする','get in touch · する verb'],
  request: ['連絡して','れんらくして','let me know · casual request'],
  honor: ['ご連絡します','ごれんらくします','I will contact you · polite commitment',['ご連絡いたします','ごれんらくいたします','連絡します','れんらくします']],
  late: ['遅れる','おくれる','be late · plain nonpast'],
  delay: ['遅れている','おくれている','running late · current state',['遅れてる','おくれてる']],
  runningLate: ['遅れてる','おくれてる','running late · conversational 遅れている',['遅れている','おくれている']],
  train: ['電車','でんしゃ','train · everyday rail travel'],
  reason: ['ので','ので','because · gives the reason before the result'],
  due: ['で','で','because of · cause after a noun'],
  rain: ['雨','あめ','rain'],
  sorry: ['ごめん','ごめん','sorry · close relationship',['ごめんね']],
  ten: ['十分','じゅっぷん','ten minutes · a duration here',['10分','じっぷん']],
  fiveMin: ['五分','ごふん','five minutes · duration',['5分']],
  change: ['変更','へんこう','change · noun or する verb'],
  moved: ['に変更になりました','にへんこうになりました','has been changed to · notice'],
  instead: ['にしよう','にしよう','let’s settle on · casual decision'],
  from: ['から','から','from · original time or place'],
  hard: ['難しい','むずかしい','difficult · can signal a refusal'],
  hedge: ['のですが','のですが','sets up a delicate point and leaves room to respond'],
  how: ['いかがでしょうか','いかがでしょうか','would this suit you? · formal proposal',['いかがですか']],
  difficultPolite: ['難しいです','むずかしいです','it is difficult · polite refusal'],
  works: ['大丈夫です','だいじょうぶです','that works for me · affirmative in this context'],
  possible: ['よろしいでしょうか','よろしいでしょうか','would it be acceptable? · polite check'],
};

export type Line = [incoming: string, goal: string, ...answers: string[]];
export type Route = {
  world?:World;
  id: string;
  title: string;
  band: string;
  who: 'Friend' | 'Classmate' | 'Staff' | 'Coordinator' | 'Local';
  register: string;
  requires: string[];
  model: string; // space-separated sense IDs
  gloss: string;
  /** Optional literal Japanese slot-order gloss so learners internalize SOV thinking */
  literalGloss?: string;
  /** Matching Grammar Lab tab to jump straight into if stuck */
  grammarTopic?: 'order' | 'particles' | 'blocks' | 'conjugation';
  tip: string;
  contrast: [pattern: RegExp, feedback: string];
  turns: [Line, Line];
  listen: [script: string, question: string, correct: string, other: string, third: string];
  transfer: [Line, Line];
};

// The final tasks stand on their own in Japanese (auto-furigana ON for Tiers 1-2).
export const instructions: Record<string, [string, string]> = {
  locate: ['今の場所は図書館です。友達に知らせてください。','西口から友達に今いる場所を伝えてください。'],
  ask: ['南口への行き方が分かりません。駅員さんに場所を聞いてください。','カフェを探しています。受付で場所を聞いてください。'],
  wait: ['待ち合わせ場所は改札です。もうそこで待っていると伝えてください。','カフェを待ち合わせ場所にして、そこで待つと伝えてください。'],
  time: ['学校への到着予定は二時です。同級生に答えてください。','図書館への到着予定は六時です。友達に答えてください。'],
  invite: ['明日、カフェで同級生と会いたいです。誘ってください。','五時、東口での待ち合わせを提案してください。'],
  arrive: ['公園に到着したときにメッセージがほしいと伝えてください。','駅に到着したときにメッセージを送ると約束してください。'],
  delay: ['電車の遅れで十分遅刻します。「ので」を使って説明してください。','電車の遅れで五分遅刻します。「ので」を使って説明してください。'],
  notice: ['案内を読んで、新しい集合場所と時間を友達に提案してください。','案内を読んで、「会おう」を使って場所と時間を友達に伝えてください。'],
  courtesy: ['図書館という場所を入れて、丁寧に返事をしてください。','入口という場所を入れて、到着時に連絡すると丁寧に伝えてください。'],
  negotiate: ['四時の提案をやんわりと断り、五時を提案してください。','月曜日の提案をやんわりと断り、土曜日を提案してください。'],
  ...expansionInstructions,
  ...upperInstructions,
};

export const routes: Route[] = [
  {
    id: 'locate', title: 'Say where you are', band: 'Foundation', who: 'Friend', register: 'Friends',
    requires: [], model: 'now station to exist', gloss: 'I’m at the station now.',
    literalGloss: 'Now · station-[at] · exist.', grammarTopic: 'order',
    tip: '今 gives the time. 駅 is the place. Put に after that place and finish with いる. Context already knows you mean yourself, so 私は can stay out.',
    contrast: [/(えき|こうえん|かふぇ|としょかん|にしぐち)でい(る|ます)/, 'Use に with いる for a person’s location. Save で for an action like waiting.'],
    turns: [
      ['今どこ？','Tell your friend you’re at the park now. Use いる.','今公園にいる','公園にいる','今公園にいるよ','公園にいるよ','私は今公園にいる'],
      ['まだ公園？','You’ve moved. Tell them you’re at the café.','今カフェにいる','カフェにいるよ','カフェにいる','今カフェにいるよ','今はカフェにいる','今はカフェにいるよ','もうカフェにいる','今カフェだよ'],
    ],
    listen: ['今、学校にいるよ。','Where is your friend now?','学校','公園','駅'],
    transfer: [
      ['同級生「もう着いた？今どこ？」','Tell your classmate you are at the library.','図書館にいる','今図書館にいる','図書館にいるよ','今図書館にいるよ','図書館だよ'],
      ['友達「どこにいる？」','Tell your friend you’re at the west exit.','西口にいる','今西口にいる','西口にいるよ','西口だよ'],
    ],
  },
  {
    id: 'ask', title: 'Ask for a landmark', band: 'Foundation', who: 'Staff', register: 'Polite',
    requires: [], model: 'gate topic where be ask', gloss: 'Where is the ticket gate?',
    literalGloss: 'Ticket-gate-[topic] · where · is · [?].', grammarTopic: 'particles',
    tip: 'Start with the thing you want to find. は makes it the topic. どこ replaces the missing location. ですか keeps the question polite.',
    contrast: [/はどこ$|どこだ/, 'The location is clear. Add ですか for someone you just met.'],
    turns: [
      ['何をお探しですか。','Ask politely where the entrance is.','入口はどこですか','入口はどちらですか','入口はどこにありますか'],
      ['入口はあちらです。ほかには？','Now ask where the east exit is.','東口はどこですか','東口はどちらですか','東口はどこにありますか'],
    ],
    listen: ['西口はどこですか。','Which landmark is the speaker looking for?','西口','入口','東口'],
    transfer: [
      ['駅員「どうしましたか。」','Ask a station attendant where the south exit is.','南口はどこですか','南口はどちらですか','南口はどこにありますか'],
      ['受付「何をお探しですか。」','Politely ask where the café is.','カフェはどこですか','カフェはどちらですか','カフェはどこにありますか'],
    ],
  },
  {
    id: 'wait', title: 'Pick a waiting spot', band: 'Foundation', who: 'Classmate', register: 'Friends',
    requires: ['locate'], model: 'before at wait', gloss: 'I’ll wait in front of the station.',
    literalGloss: 'Station-front-[at action] · wait.', grammarTopic: 'particles',
    tip: '駅前 is one place. 待つ is something you do there, so put で between them. 待ってる is the conversational form for an action already in progress.',
    contrast: [/にま(つ|って)/, 'Waiting is an activity. Mark its setting with で. Compare 駅にいる with 駅で待つ.'],
    turns: [
      ['どこで待つ？','Say you’ll wait at the entrance.','入口で待つ','入口で待つよ','入口で待ってるね'],
      ['もうそこにいる？','Say you’re already waiting there. Use the kana word for there.','もうそこで待ってる','そこで待ってる','そこで待ってるよ','うんそこで待ってる'],
    ],
    listen: ['北口で待ってるね。','Where is the speaker waiting?','北口','東口','南口'],
    transfer: [
      ['友達「そっちは？」','Say you’re waiting at the ticket gate.','改札で待ってる','改札で待ってるよ','今改札で待ってる'],
      ['同級生「どこで待つ？」','Say you’ll wait at the café.','カフェで待つ','カフェで待つね','カフェで待ってるよ'],
    ],
  },
  {
    id: 'time', title: 'Set an arrival time', band: 'Daily life', who: 'Friend', register: 'Friends',
    requires: ['locate'], model: 'three time station to arrive', gloss: 'I’ll arrive at the station at three.',
    literalGloss: '3:00-[at] · station-[to] · arrive.', grammarTopic: 'order',
    tip: 'Both slots can take に. One marks an exact hour, the other a destination. 明日 normally stands alone. 半 comes right after the hour.',
    contrast: [/でつく|あしたに/, 'Use に for the destination of 着く. A relative day like 明日 usually needs no particle.'],
    turns: [
      ['何時に駅に着く？','Change the arrival to four. You can leave out the station.','四時に着く','四時に駅に着く','駅に四時に着く','四時に着くよ'],
      ['四時？ 四時半？','Clarify that you’ll arrive at half past four.','四時半に着く','四時半に着くよ','四時半だよ','四時半に駅に着く'],
    ],
    listen: ['五時半に駅に着くよ。','When will your friend arrive?','5:30','4:30','5:00'],
    transfer: [
      ['同級生「学校には何時に着く？」','Say you’ll arrive at school at two.','二時に学校に着く','学校に二時に着く','二時に着く','二時に着くよ'],
      ['友達「図書館にはいつ着く？」','Say you’ll arrive at the library at six.','六時に図書館に着く','図書館に六時に着く','六時に着く','六時に着くよ'],
    ],
  },
  {
    id: 'invite', title: 'Invite a friend', band: 'Daily life', who: 'Friend', register: 'Friends',
    requires: ['wait','time'], model: 'tomorrow before at invite', gloss: 'Want to meet in front of the station tomorrow?',
    literalGloss: 'Tomorrow · station-front-[at] · won’t-meet?.', grammarTopic: 'conjugation',
    tip: '会う becomes 会わない. In a friendly question this can be an invitation. 会おう is a more direct proposal. Put the meeting place before で.',
    contrast: [/(こうえん|えきまえ|かふぇ|ひがしぐち)にあ(わない|おう)|あうない/, 'Mark the meeting place with で. The negative of 会う is 会わない, with わ.'],
    turns: [
      ['週末、空いてるよ。','Invite your friend to meet at the park on Saturday. Use a casual question.','土曜日公園で会わない','土曜日に公園で会わない','公園で土曜日に会わない','土曜日は公園で会わない'],
      ['いいね。何時にする？','Suggest meeting at three using the volitional.','三時に会おう','じゃあ三時に会おう','三時に会おうよ','三時に公園で会おう'],
    ],
    listen: ['日曜日、駅前で会わない？','What is your friend proposing?','日曜日・駅前','土曜日・駅前','日曜日・公園'],
    transfer: [
      ['同級生「明日は暇だよ。」','Invite your classmate to meet at the café tomorrow.','明日カフェで会わない','カフェで会わない','明日カフェで会おう','明日はカフェで会わない'],
      ['友達「日曜はどう？」','Propose meeting at the east exit at five.','五時に東口で会おう','東口で五時に会おう','五時に東口で会わない','日曜日五時に東口で会おう'],
    ],
  },
  {
    id: 'arrive', title: 'Stay in touch', band: 'Social fluency', who: 'Classmate', register: 'Friends',
    requires: ['time','invite'], model: 'station to when request soft', gloss: 'Let me know when you get to the station.',
    literalGloss: 'Station-[to] · when-arrive · contact-please · [warm].', grammarTopic: 'conjugation',
    tip: '着く becomes 着いた, then 着いたら. Here the arrival is still in the future. 連絡して asks for contact, while 連絡する makes a commitment.',
    contrast: [/つくたら|ついたられんらくした$/, 'Start with the past form 着いた and add ら. For a future promise, the final verb stays nonpast.'],
    turns: [
      ['図書館に向かってるよ。','Ask your classmate to message you when reaching the library.','図書館に着いたら連絡してね','図書館に着いたら連絡して','着いたら連絡してね','着いたら連絡して'],
      ['そっちも着いたら教えて。','Promise to message them when you arrive.','着いたら連絡するね','着いたら連絡する','うん着いたら連絡するよ','着いたら連絡するよ'],
    ],
    listen: ['学校に着いたら連絡してね。','When should you get in touch?','学校に着いたら','駅に着いたら','今すぐ'],
    transfer: [
      ['友達「今から公園に行くよ。」','Ask for a message when they arrive at the park.','公園に着いたら連絡してね','公園に着いたら連絡して','着いたら連絡してね'],
      ['同級生「駅に着いたら連絡して。」','Promise to contact them on arrival at the station.','駅に着いたら連絡するね','着いたら連絡するよ','着いたら連絡するね','駅に着いたら連絡する'],
    ],
  },
  {
    id: 'delay', title: 'Explain a delay', band: 'Social fluency', who: 'Friend', register: 'Friends',
    requires: ['time'], model: 'sorry ten late', gloss: 'Sorry, I’ll be ten minutes late.',
    literalGloss: 'Sorry · 10-minutes · be-late.', grammarTopic: 'order',
    tip: '十分 is a duration here. No に follows it. 電車が遅れている gives the current situation. Add ので to connect that reason to a consequence.',
    contrast: [/ふんにおくれる|ぷんにおくれる|分におくれる/, 'A duration tells how much, not when. Put the duration directly before 遅れる.'],
    turns: [
      ['間に合いそう？','Apologize and say you’ll be five minutes late.','ごめん五分遅れる','ごめん五分遅れるよ','五分遅れるごめん'],
      ['どうしたの？','Explain that the train is running late.','電車が遅れてる','電車が遅れてるんだ','電車が遅れてるの','電車が遅れているんだ'],
    ],
    listen: ['ごめん、電車が遅れてて、10分遅れる。','What caused the delay?','電車の遅れ','雨','道に迷った'],
    transfer: [
      ['同級生「今どこ？」','Use ので to explain that the train is running late, so you’ll be ten minutes late.','電車が遅れているので十分遅れる','電車が遅れているので十分遅れるよ','ごめん電車が遅れているので十分遅れる'],
      ['友達「時間、大丈夫？」','Use ので to explain that a delayed train will make you five minutes late.','電車が遅れているので五分遅れる','電車が遅れているので五分遅れるよ'],
    ],
  },
  {
    id: 'notice', title: 'Read a change of plan', band: 'Media', who: 'Classmate', register: 'Notice → friends',
    requires: ['ask','invite'], model: 'east from west moved', gloss: 'The meeting point has changed from the east exit to the west exit.',
    literalGloss: 'East-exit-[from] · west-exit-[to] · changed-became.', grammarTopic: 'particles',
    tip: 'A notice may leave out the topic. から marks the old arrangement, に the new one. When texting a friend you can propose the new plan with にしよう.',
    contrast: [/へんこうになりた|にしよお/, 'Use 変更になった for a change already announced. Use にしよう for a decision you are proposing.'],
    listen: ['集合場所は駅前から公園に変更になりました。','Where do you go now?','公園','駅前','駅の中'],
    turns: [
      ['【お知らせ】集合場所が南口から北口に変更になりました。','Relay the new exit to your classmate by suggesting you meet there.','北口で会おう','北口で会おうね','北口で会わない'],
      ['【追記】集合時間は三時から四時に変更になりました。','Suggest the new time with にしよう.','四時にしよう','じゃあ四時にしよう','四時にしようね'],
    ],
    transfer: [
      ['【イベント情報】集合場所は北口から東口に変更。集合は午後二時です。','Text a friend. Propose the new exit and time together.','二時に東口で会おう','東口で二時に会おう','午後二時に東口で会おう','東口で午後二時に会おう'],
      ['【連絡】雨のため、集合は公園ではなく駅前です。時間は五時のままです。','Tell a friend where and when to meet using 会おう.','五時に駅前で会おう','駅前で五時に会おう','五時に駅前で会おうね'],
    ],
  },
  {
    id: 'courtesy', title: 'Switch to polite replies', band: 'Register', who: 'Coordinator', register: 'Polite',
    requires: ['arrive','ask'], model: 'station to when honor', gloss: 'I’ll contact you when I arrive at the station.',
    literalGloss: 'Station-[to] · when-arrive · will-contact(humble).', grammarTopic: 'conjugation',
    tip: 'The arrival clause stays plain before ら. The final verb carries the politeness. ご連絡します refers to your own action. 連絡してください would ask the other person to act.',
    contrast: [/れんらくして(ね|ください)?$|れんらくする(ね|よ)?$/, 'A request changes who acts. For your own polite commitment, finish with ご連絡します.'],
    turns: [
      ['明日はどちらでお会いしましょうか。','Politely invite the coordinator to meet in front of the station. Use ませんか.','駅前で会いませんか','明日駅前で会いませんか','駅前でお会いしませんか'],
      ['では、着いたらご連絡いただけますか。','Promise politely to contact them on arrival.','着いたらご連絡します','はい着いたらご連絡します','駅に着いたらご連絡します'],
    ],
    listen: ['五時に東口でお会いしませんか。','What is being proposed?','五時・東口','四時・東口','五時・西口'],
    transfer: [
      ['担当者「図書館に着いたらお知らせください。」','Reply politely. Explicitly mention the library and promise to get in touch.','図書館に着いたらご連絡します','はい図書館に着いたらご連絡します'],
      ['担当者「会場の入口でご連絡ください。」','Promise to contact the organizer when you reach the entrance. Mention the entrance.','入口に着いたらご連絡します','はい入口に着いたらご連絡します'],
    ],
  },
  {
    id: 'negotiate', title: 'Offer an alternative', band: 'Advanced nuance', who: 'Coordinator', register: 'Formal',
    requires: ['notice','courtesy','delay'], model: 'today topic hard hedge tomorrow topic how',
    gloss: 'Today would be difficult for me. Would tomorrow work for you?',
    literalGloss: 'Today-[topic] · difficult-but · tomorrow-[topic] · how-would-it-be?.', grammarTopic: 'particles',
    tip: '難しい softens a refusal. The が in のですが leaves space for a proposal. いかがでしょうか asks the other person to weigh it. Use this distance with an organizer, not every friend.',
    contrast: [/むずかしいですのですが|むずかしいだのですが/, 'An い-adjective attaches directly to のですが. Avoid an extra だ or です before の.'],
    listen: ['明日は難しいのですが、月曜日はいかがでしょうか。','Which day is the counterproposal?','月曜日','明日','日曜日'],
    turns: [
      ['土曜日はいかがですか。','Politely decline Saturday as difficult and offer Sunday instead.','土曜日は難しいのですが日曜日はいかがでしょうか','土曜日は難しいですが日曜日はいかがでしょうか','土曜日は難しいので日曜日はいかがでしょうか'],
      ['日曜日でしたら、午後三時でよろしいですか。','Politely confirm that three works for you.','三時で大丈夫です','午後三時で大丈夫です','はい三時で大丈夫です','はい午後三時で大丈夫です'],
    ],
    transfer: [
      ['主催者「本日、四時からでお願いできますか。」','Politely signal that four is difficult and propose five.','四時は難しいのですが五時はいかがでしょうか','四時は難しいですが五時はいかがでしょうか','四時は難しいので五時はいかがでしょうか'],
      ['担当者「月曜日はご都合いかがですか。」','Decline Monday indirectly and ask whether Saturday would work.','月曜日は難しいのですが土曜日はいかがでしょうか','月曜日は難しいですが土曜日はいかがでしょうか','月曜日は難しいので土曜日はいかがでしょうか'],
    ],
  },
];

export const allRoutes: Route[] = [...routes, ...episodes, ...expansionRoutes, ...upperRoutes];
