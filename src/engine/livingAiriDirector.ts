/**
 * AI.RI Shirokami — Guided Scenario Director & Voiced Roleplay Briefing Engine
 * for ALL 38 Living Japanese 2.0 Lessons.
 *
 * Every lesson gets:
 * - A speakable Japanese scenario title + reading
 * - Clear step-by-step lesson walkthrough
 * - What AI.RI will roleplay with the learner
 * - Real-world Japan context (where this phrasing actually shows up most)
 * - AI.RI's personal deadpan kuudere signature thought
 * - A full voiced Japanese introduction script (`spokenIntroJp`) for VoiSona `Ui`,
 *   strictly sanitized to VoiSona Talk prosody rules (no stacked ー, no ！, clean 、/。 pauses).
 */

import type { Route } from '../data/livingPlans';
import type { LessonBriefing } from './livingBuildDrills';
import { modelText } from './livingJapanese';
import { sanitizeTextForVoiSonaTalk } from './voisonaPresets';

export interface AiriScenarioDossier {
  jpTitle: string;
  jpTitleReading: string;
  scenarioCode: string;
  roleplaySetup: string;
  whereCommon: string;
  signatureThought: string;
  spokenIntroJp: string;
  coachBriefingBody: string;
  stepRoadmapLines: string[];
}

interface CustomDossierSeed {
  jpTitle: string;
  jpTitleReading: string;
  roleplaySetup: string;
  whereCommon: string;
  signatureThought: string;
  spokenRoleJp: string;
}

const CUSTOM_SCENARIOS: Record<string, CustomDossierSeed> = {
  locate: {
    jpTitle: '今の場所を伝える',
    jpTitleReading: 'いまのばしょをつたえる',
    roleplaySetup: 'I will message you like a friend trying to find you near the station. Tell me where you are right now, then update me once you move.',
    whereCommon: 'LINE chats right before meeting friends at crowded Japanese stations like Shinjuku or Shibuya, where one station can have a dozen exits.',
    signatureThought: 'Learners always want to start with 「私は」(わたしは). Dropping it immediately makes your Japanese sound ten times calmer and more natural.',
    spokenRoleJp: '待ち合わせ中の友達役をやるね。今どこにいるか、私に伝えてみて。',
  },
  ask: {
    jpTitle: '場所を丁寧に聞く',
    jpTitleReading: 'ばしょをていねいにきく',
    roleplaySetup: 'I will play the station attendant at the gate. Ask me politely where the entrance, east exit, and south exit are using 「はどこですか」.',
    whereCommon: 'Major train stations, department stores, and airport concourses across Japan whenever signs branch in four directions at once.',
    signatureThought: 'Even if your accent wobbles slightly, closing with 「ですか」 makes strangers visibly relax and point you in the exact direction.',
    spokenRoleJp: '駅員さん役をやるよ。改札や出口の場所、丁寧に聞いてみてね。',
  },
  wait: {
    jpTitle: '待ち合わせ場所を決める',
    jpTitleReading: 'まちあわせばしょをきめる',
    roleplaySetup: 'We are coordinating where to stand and wait. Pick your waiting spot using 「で」(action stage) and confirm once you are already waiting there.',
    whereCommon: 'Everyday texting and quick phone calls before lunch, classes, or concerts when two people arrive five minutes apart.',
    signatureThought: 'People mix up 「に」 and 「で」 here constantly. Picture 「に」 as standing on a map pin, and 「で」 as the stage floor where you wait.',
    spokenRoleJp: 'どこで待つか相談する役をやるよ。「で」の使い分け、意識してみて。',
  },
  greet_name: {
    jpTitle: 'はじめての自己紹介',
    jpTitleReading: 'はじめてのじこしょうかい',
    roleplaySetup: 'We are meeting inside Kurogane’s interface for the first time. I go first: 「はじめまして、アイリです」. Greet me with 「はじめまして」, give your name or role before 「です」, and close with 「よろしくお願いします」.',
    whereCommon: 'First day of class, language exchanges, club introductions, share-house move-ins, and polite workplace hellos across Japan.',
    signatureThought: 'AI.RI stands for Artificial Intelligence, Recall, Index. In kanji I am 「愛理」(あいり): 「愛」(あい) for affection and warmth, paired quietly behind 「理」(り) for reason and logic. 「よろしくお願いします」 also carries that kind of quiet warmth with no neat single-word English twin.',
    spokenRoleJp: '私はアイリ。愛と理、二つの漢字で愛理と書くよ。この画面の中で、まずは落ち着いて自己紹介してみよう。',
  },
  price_ask: {
    jpTitle: '値段を丁寧に聞く',
    jpTitleReading: 'ねだんをていねいにきく',
    roleplaySetup: 'I will stand behind the shop counter. Point to items near you (「これ」) or near me (「それ」) and ask how much they cost.',
    whereCommon: 'Local bakeries, street-market stalls, shrine souvenir shops, and cafés where handmade items do not always carry printed price tags.',
    signatureThought: 'Distance matters in Japanese: 「これ」 stays in your reach, 「それ」 lives in mine. Mastering that split saves half your shopping hesitations.',
    spokenRoleJp: 'お店の店員さん役をやるよ。「これ」と「それ」で値段を聞いてみて。',
  },
  menu_point: {
    jpTitle: '指さして注文する',
    jpTitleReading: 'ゆびさしてちゅうもんする',
    roleplaySetup: 'I am taking your order at the counter. Order cleanly with 「これをお願いします」, ask for the recommendation, and request two items.',
    whereCommon: 'Ramen shops, neighborhood cafés, izakaya tables, and bakery counters across Japan when pointing directly at a menu photo.',
    signatureThought: '「これをお願いします」 is honestly a survival superpower. Pair it with a calm nod and you can eat well anywhere in the country.',
    spokenRoleJp: 'カウンターの店員役をやるね。メニューを見ながら注文してみよう。',
  },
  konbini_bag: {
    jpTitle: 'コンビニのレジ対応',
    jpTitleReading: 'こんびにのれじたいおう',
    roleplaySetup: 'I am ringing up your snacks at a convenience store register. I will ask about a bag, a receipt, and warming up your bento, and you reply naturally.',
    whereCommon: 'Every single Seven-Eleven, FamilyMart, and Lawson checkout in Japan, several times a week. It is the most frequent real-world mini-dialogue you will ever face.',
    signatureThought: 'Clerks speak fast here because they say these three lines a thousand times a day. Know 「袋はいりません」(ふくろはいりません) by reflex and checkout becomes effortless.',
    spokenRoleJp: 'コンビニの店員役をやるよ。袋や温めの確認に、さらっと答えてみてね。',
  },
  time_now: {
    jpTitle: '営業時間を確認する',
    jpTitleReading: 'えいぎょうじかんをかくにんする',
    roleplaySetup: 'I am answering the shop phone. Ask politely from what time we open and until what time we stay open using 「から」 and 「まで」.',
    whereCommon: 'Calling a café, checking museum closing times, or asking a shop clerk before heading out late in the evening.',
    signatureThought: 'Notice we use 「まで」 instead of 「までに」 here. Open hours are a continuous stretch of time, not a one-shot deadline.',
    spokenRoleJp: 'お店の電話担当をやるね。何時から何時まで開いているか、聞いてみて。',
  },
  drinks: {
    jpTitle: '飲み物をスマートに選ぶ',
    jpTitleReading: 'のみものをすまーとにえらぶ',
    roleplaySetup: 'We are looking over a café menu together. Settle your choice using 「にする」, pick hot or cold, and ask for no ice with 「氷抜き」(こおりぬき).',
    whereCommon: 'Cafés, family restaurants, vending-machine stops, and friend hangouts whenever someone asks what you are getting.',
    signatureThought: '「紅茶にする」(こうちゃにする) is much more natural than translating "I choose tea" literally. Native speakers use 「にする」 for almost every quick decision.',
    spokenRoleJp: 'カフェで一緒に注文を決める役をやるよ。好みの飲み物を選んでみて。',
  },
  restaurant_seat: {
    jpTitle: 'お店で席を案内してもらう',
    jpTitleReading: 'おみせでせきをあんないしてもらう',
    roleplaySetup: 'I am hosting at the restaurant door. Tell me how many people are in your group, request a window seat, and ask for water politely.',
    whereCommon: 'The first five seconds after sliding open the door of almost any Japanese diner, ramen shop, or café.',
    signatureThought: '「一人」(ひとり) and 「二人」(ふたり) break the normal number pattern, so lock those two into muscle memory early.',
    spokenRoleJp: 'レストランの案内役をやるね。人数と席の希望を伝えてみて。',
  },
  allergy_food: {
    jpTitle: '苦手なもの・アレルギーを伝える',
    jpTitleReading: 'にがてなもの・あれるぎーをつたえる',
    roleplaySetup: 'I am checking your order at the table. Explain politely what foods you dislike or are allergic to, and ask to hold an ingredient.',
    whereCommon: 'Restaurants, cafés, school cafeterias, and dinner invitations whenever you need to avoid spice, shellfish, or nuts safely.',
    signatureThought: '「苦手です」(にがてです) sounds much softer and more polite than saying you "hate" a dish. Good manners matter at the table.',
    spokenRoleJp: '注文を聞く店員役をやるよ。苦手な食べ物やアレルギー、はっきり伝えてね。',
  },
  pay_method: {
    jpTitle: '支払い方法を選ぶ',
    jpTitleReading: 'しはらいほうほうをえらぶ',
    roleplaySetup: 'We are at the checkout register. Ask whether card is accepted using 「で」, request separate bills with 「別々」(べつべつ), or pay in cash.',
    whereCommon: 'Cash-only ramen shops, department stores, group café outings, and small boutiques where card vs. cash still varies.',
    signatureThought: 'Here 「で」 means "by means of": 「カードで」 (by card) and 「現金で」(げんきんで, in cash). One particle does a lot of quiet heavy lifting.',
    spokenRoleJp: 'レジの会計係をやるよ。カードや別々会計、落ち着いて伝えてみて。',
  },
  shop_size: {
    jpTitle: '別のサイズや試着を頼む',
    jpTitleReading: 'べつのさいずやしちゃくをたのむ',
    roleplaySetup: 'I am helping on the shop floor. Ask politely whether another size or color is in stock, and ask permission to try something on.',
    whereCommon: 'Clothing stores, shoe shops, Uniqlo, and vintage boutiques when the display item is one size off.',
    signatureThought: 'Always use 「ありますか」 (for objects) instead of 「いますか」 (for living beings). Swapping those two sounds funny fast.',
    spokenRoleJp: '洋服屋の店員役をやるね。サイズや試着のお願い、練習してみよう。',
  },
  clinic_symptom: {
    jpTitle: '体調や症状を伝える',
    jpTitleReading: 'たいちょうやしょうじょうをつたえる',
    roleplaySetup: 'I will play the clinic receptionist and pharmacist. Describe clearly where it hurts using 「が痛い」(がいたい), mention fever since yesterday, and ask for medicine.',
    whereCommon: 'Drugstores (Matsumoto Kiyoshi, Welcia) and local clinics when travel fatigue or a sudden cold hits.',
    signatureThought: 'Body part + 「が」 + 「痛いです」 is crisp and unambiguous. Knowing just 「頭」(あたま), 「喉」(のど), and 「熱」(ねつ) covers most urgent pharmacy visits.',
    spokenRoleJp: '薬局と受付の役をやるよ。無理しないで、今の症状を教えてね。',
  },
  wifi_seat: {
    jpTitle: 'カフェでWi-Fiと電源を聞く',
    jpTitleReading: 'かふぇでわいふぁいとでんげんをきく',
    roleplaySetup: 'I am working the café counter. Ask whether Wi-Fi is available using the potential form 「使えますか」(つかえますか), ask for the password, and check for outlet seats.',
    whereCommon: 'Study cafés, coffee chains, co-working lounges, and airport waiting areas whenever your laptop or phone hits 15%.',
    signatureThought: 'Potential verbs like 「使えますか」 ("can I use?") unlock dozens of daily questions in one stroke.',
    spokenRoleJp: 'カフェの店員役をやるね。Wi-Fiや電源の席、気軽に聞いてみて。',
  },
  small_talk: {
    jpTitle: '週末の出来事を話す',
    jpTitleReading: 'しゅうまつのできごとをはなす',
    roleplaySetup: 'We are chatting on Monday morning. Ask what I did over the weekend, tell me you watched a movie using past polite 「ました」, and share how fun it was.',
    whereCommon: 'Monday morning office chat, classroom breaks, café catch-ups, and polite small talk with new acquaintances.',
    signatureThought: 'Watch the classic trap: past tense of 「楽しい」(たのしい) is 「楽しかったです」, never 「楽しいでした」. Get that clean once and it sticks forever.',
    spokenRoleJp: '月曜の朝の雑談相手をやるよ。週末に何をしたか、楽しく話してみよう。',
  },
  hotel_checkin: {
    jpTitle: 'ホテルのチェックインと荷物預け',
    jpTitleReading: 'ほてるのちぇっくいんとともにあずけ',
    roleplaySetup: 'I am at the hotel front desk. Ask politely to store your luggage with 「預けられますか」(あずけられますか), confirm your reservation name, and ask about breakfast hours.',
    whereCommon: 'Japanese business hotels and ryokan whenever you arrive before 3 p.m. check-in or leave your suitcase after checkout.',
    signatureThought: '「預ける」(あずける) is you entrusting your bag to them; 「預かる」(あずかる) is them holding it. Keep the direction clear.',
    spokenRoleJp: 'ホテルのフロント役をやるね。荷物の預け入れと朝食の時間、聞いてみて。',
  },
  phone_reserve: {
    jpTitle: '電話や窓口で予約する',
    jpTitleReading: 'でんわやまどぐちでよやくする',
    roleplaySetup: 'I am answering the booking line. Tell me the day, time, and headcount you want to reserve using 「予約したいです」(よやくしたいです).',
    whereCommon: 'Restaurants, salons, clinics, and izakaya bookings across Japan, especially on Friday and Saturday evenings.',
    signatureThought: 'Linking day + 「の」 + time (「明日の七時に」) makes schedules crisp and easy for the listener to write down.',
    spokenRoleJp: '予約受付の担当をやるよ。日時と人数をはっきり伝えてみてね。',
  },
  work_confirm: {
    jpTitle: '仕事や予定を丁寧に確認する',
    jpTitleReading: 'しごとやよていをていねいにかくにんする',
    roleplaySetup: 'I am coordinating a project with you in polite work chat. Acknowledge cleanly with 「承知しました」(しょうちしました), confirm you will proceed, and ask to consult.',
    whereCommon: 'Japanese Slack/Teams workspaces, part-time job group chats, university club coordination, and formal emails.',
    signatureThought: '「承知しました」 sounds composed and dependable without feeling stiff. It is the exact upgrade from casual 「分かった」.',
    spokenRoleJp: 'プロジェクトの担当者役をやるね。丁寧な確認と報連相、練習しよう。',
  },
  soft_request: {
    jpTitle: 'クッション言葉で丁寧に頼む',
    jpTitleReading: 'くっしょんことばでていねいにたのむ',
    roleplaySetup: 'You need to interrupt a busy coordinator with a favor. Cushion your opening with 「少しお時間よろしいでしょうか」 and 「お手数ですが」(おてすうですが), then thank them with 「助かります」.',
    whereCommon: 'Japanese offices, customer-service counters, emails to professors, and any moment you need help without sounding abrupt.',
    signatureThought: 'Cushion phrases are quiet armor. Adding five syllables up front turns a blunt demand into effortless politeness.',
    spokenRoleJp: '少し忙しい担当者役をやるよ。クッション言葉を添えて、丁寧に頼んでみて。',
  },
};

const dossierCache = new Map<string, AiriScenarioDossier>();

export function buildAiriScenarioBriefing(
  route: Route,
  briefing: LessonBriefing,
  lessonNumber: string
): AiriScenarioDossier {
  const cached = dossierCache.get(route.id);
  if (cached) return cached;

  const modelJp = modelText(route);
  const custom = CUSTOM_SCENARIOS[route.id];

  const jpTitle = custom?.jpTitle ?? modelJp.replace(/[。？！]$/, '');
  const jpTitleReading = custom?.jpTitleReading ?? briefing.examples[0]?.reading ?? jpTitle;

  const roleplaySetup =
    custom?.roleplaySetup ??
    `I will step into the scene with you (${route.register.toLowerCase()} tone). Practice using 「${modelJp.replace(/[。？！]$/, '')}」 naturally across shifting situations and live replies.`;

  const whereCommon =
    custom?.whereCommon ??
    (route.register === 'Polite' || route.register === 'Formal'
      ? 'Train counters, shops, front desks, and polite everyday conversations with people you just met across Japan.'
      : 'Everyday chats, LINE messages, and casual plans with friends or classmates in Japan.');

  const signatureThought =
    custom?.signatureThought ??
    `Do not memorize this as a rigid textbook block. Notice how 「${briefing.patternSkeleton}」 snaps together, and you can swap the pieces anywhere.`;

  const spokenRoleJp =
    custom?.spokenRoleJp ??
    `これから私とロールプレイしながら、この表現を身につけよう。`;

  const spokenIntroJp = sanitizeTextForVoiSonaTalk(
    `レッスン${Number(lessonNumber)}、「${jpTitle}」。今回の型は、${modelJp}まずは例文と単語を一緒に確認しよう。${spokenRoleJp}`,
    'sentence'
  );

  const stepRoadmapLines = [
    `1. Study the color-coded pattern slots and tap any word to hear Ui read it aloud.`,
    `2. Complete the ${briefing.drills.length}-Round Sentence Forge until the Japanese word order feels automatic.`,
    `3. Listen to a spoken voice clip and catch the key detail.`,
    `4. Roleplay live responses with me; any natural Japanese phrasing is accepted.`,
  ];

  const coachBriefingBody = [
    `Roleplay: ${roleplaySetup}`,
    `Where you'll hear this: ${whereCommon}`,
    `AI.RI's note: ${signatureThought}`,
  ].join('\n');

  const dossier: AiriScenarioDossier = {
    jpTitle,
    jpTitleReading,
    scenarioCode: `SCENARIO #${lessonNumber} · TIER ${briefing.difficultyTier}`,
    roleplaySetup,
    whereCommon,
    signatureThought,
    spokenIntroJp,
    coachBriefingBody,
    stepRoadmapLines,
  };
  dossierCache.set(route.id, dossier);
  return dossier;
}
