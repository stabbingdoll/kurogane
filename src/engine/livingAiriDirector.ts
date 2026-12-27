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
  share_opinion: {
    jpTitle: '自分の意見を素直に伝える',
    jpTitleReading: 'じぶんのいけんをすなおにつたえる',
    roleplaySetup: 'We are comparing two drafts together. State clearly which plan feels most natural using plain form + 「と思います」(とおもいます).',
    whereCommon: 'Study discussions, design critiques, café chats, and everyday team check-ins across Japan.',
    signatureThought: 'Keep the inside of the quote plain (「自然だ」) and let 「思います」 handle politeness at the very end.',
    spokenRoleJp: '二つの企画案を比べるよ。一番自然だと思う案、言葉にしてみて。',
  },
  hearsay_impression: {
    jpTitle: '見た目と評判を言い分ける',
    jpTitleReading: 'みためとひょうばんをいいわける',
    roleplaySetup: 'Look at the darkening sky with me and predict rain using 「降りそう」(ふりそう), then share what you heard about a nearby shop with 「らしい」.',
    whereCommon: 'Checking the weather before heading out and recommending cafés or restaurants you read about online.',
    signatureThought: '「そう」 on a verb stem is what your own eyes read right now; 「らしい」 passes along what you heard from others.',
    spokenRoleJp: '空模様と近所の評判、話してみよう。「そう」と「らしい」の違いに注目だよ。',
  },
  try_and_prep: {
    jpTitle: '事前に備えて、まず試す',
    jpTitleReading: 'じぜんにそなえて、まずためす',
    roleplaySetup: 'We are heading somewhere new. Reassure me you will check the map ahead of time with 「調べておく」(しらべておく), and try out a phrase with 「使ってみる」.',
    whereCommon: 'Trip planning, preparing study notes before class, and testing new vocabulary in real chats.',
    signatureThought: '「〜ておく」 is quiet foresight in action; 「〜てみる」 removes the fear of trying before you feel 100% ready.',
    spokenRoleJp: '初めての場所へ向かう想定だよ。「ておく」と「てみる」、一緒に練習しよう。',
  },
  regret_slip: {
    jpTitle: 'うっかりミスを素直に話す',
    jpTitleReading: 'うっかりみすをすなおにはなす',
    roleplaySetup: 'You rushed off the train and left your umbrella behind. Express genuine regret naturally with 「忘れてしまった」(わすれてしまった).',
    whereCommon: 'Everyday chats with friends when you leave something behind, miss a deadline, or slip up on a word.',
    signatureThought: '「〜てしまった」 adds human honesty. In casual speech with friends, you will hear it shorten smoothly to 「〜ちゃった」.',
    spokenRoleJp: 'うっかり忘れ物をした場面だよ。素直な気持ちを「てしまった」で表してみよう。',
  },
  favor_gratitude: {
    jpTitle: 'お礼とお願いの向きを揃える',
    jpTitleReading: 'おれいとおねがいのむきをそろえる',
    roleplaySetup: 'I sent you a station map and I can check your draft. Thank me with 「教えてくれてありがとう」 and ask a favor politely with 「確認してもらえますか」.',
    whereCommon: 'Daily LINE threads with friends, classmates, and seniors whenever people help each other out.',
    signatureThought: 'Picture the arrow of kindness: coming toward you is always 「くれる」; inviting help from someone is 「もらえますか」.',
    spokenRoleJp: '地図を送った友達と、先輩の役をやるね。お礼とお願い、向きを意識してみよう。',
  },
  news_headline: {
    jpTitle: '経済ニュースの要点を語る',
    jpTitleReading: 'けいざいにゅーすのようてんをかたる',
    roleplaySetup: 'We are glancing over today’s NHK economy headline together. Comment cleanly on how 「物価高」(ぶっかだか) affects 「家計」(かけい) and note concern over 「円安」(えんやす).',
    whereCommon: 'Evening news broadcasts, newspaper headlines, coffee-break small talk, and X trending topics in Japan.',
    signatureThought: 'News compounds look dense only until you split their 2-kanji bones: 物価 (prices) + 高 (high) = inflation.',
    spokenRoleJp: '今日の経済ニュースを一緒に見よう。見出しの漢字、文の中で使えるよ。',
  },
  anime_review: {
    jpTitle: '映画やアニメの演出を語る',
    jpTitleReading: 'えいがやあにめのえんしゅつをかたる',
    roleplaySetup: 'We just finished watching a standout episode. Share what moved you using 「演出」(えんしゅつ), 「構成」(こうせい), 「伏線」(ふくせん), and 「余韻」(よいん).',
    whereCommon: 'Post-screening café talks, X fandom threads, podcasts, and film review columns.',
    signatureThought: '「余韻が残る」 (an afterglow lingers) is one of the finest compliments you can give any story in Japanese.',
    spokenRoleJp: '作品を観終わった後の感想戦だよ。演出と余韻、自分の言葉で語ってみて。',
  },
  transit_alert: {
    jpTitle: '運行情報と振替輸送を伝える',
    jpTitleReading: 'うんこうじょうほうとふりかえゆそうをつたえる',
    roleplaySetup: 'Strong winds just halted our train line. Relay 「強風のため運転見合わせ」 cleanly and let me know you are switching to 「振替輸送」(ふりかえゆそう).',
    whereCommon: 'Station platform boards, transit apps (Yahoo!乗換案内), and morning commute updates to teammates.',
    signatureThought: 'Knowing 「遅延」 (delay), 「運転見合わせ」 (paused), and 「振替輸送」 (alternate line) saves huge stress in real Japanese transit.',
    spokenRoleJp: '強風で電車が止まった想定だよ。落ち着いて運行情報と迂回ルートを伝えよう。',
  },
  sns_reply: {
    jpTitle: 'SNSでおすすめに共感して返す',
    jpTitleReading: 'えすえぬえすでおすすめにきょうかんしてかえす',
    roleplaySetup: 'We are exchanging replies about a hidden café behind the station. Recommend it with 「穴場」(あなば), 「居心地」(いごこち), and 「こだわり」.',
    whereCommon: 'X replies, café blogs, Instagram captions, and casual local recommendations among friends.',
    signatureThought: '「居心地がいい」 describes the intangible comfort of a room or café; English rarely captures it in one crisp phrase.',
    spokenRoleJp: 'タイムラインのやり取りを再現するよ。穴場カフェの魅力、自然に返してみて。',
  },
  article_summary: {
    jpTitle: '長い記事の要点を要約する',
    jpTitleReading: 'ながいきじのようてんをようやくする',
    roleplaySetup: 'You just read a long feature report. Offer to summarize it in three lines with 「簡潔に要約する」 and explain why its 「根拠」(こんきょ) builds 「説得力」(せっとくりょく).',
    whereCommon: 'University seminars, workplace Slack summaries, book clubs, and study notes.',
    signatureThought: 'Leading with 「結論」 (conclusion) and 「根拠」 (grounds) makes your Japanese sound remarkably composed and adult.',
    spokenRoleJp: '長い記事を三行でまとめる練習だよ。要点と根拠をはっきりさせてみよう。',
  },
  compare_reviews: {
    jpTitle: '選択肢や評判を比較して選ぶ',
    jpTitleReading: 'せんたくしやひょうばんをひかくしてえらぶ',
    roleplaySetup: 'We are deciding between bus vs. train and weighing a new course. Compare clearly using 「より〜の方が」 and 「思ったほど〜ない」.',
    whereCommon: 'Travel planning, hotel reviews, shopping comparisons, and picking study tools.',
    signatureThought: 'Always attach 「より」 to the baseline option and pair 「ほど」 with a negative ending for smooth comparisons.',
    spokenRoleJp: '二つの選択肢を冷静に比べてみよう。「より」と「ほど」の使い分けが鍵だよ。',
  },
  formal_cause: {
    jpTitle: '正式な理由で変更を案内する',
    jpTitleReading: 'せいしきなりゆうでへんこうをあんないする',
    roleplaySetup: 'I am coordinating an event announcement with you. State the cause formally using 「急な事情により」 or 「悪天候のため」 and close cleanly.',
    whereCommon: 'Official notices, client emails, school announcements, and formal schedule updates.',
    signatureThought: 'Swapping casual 「だから」 for 「により」 or 「のため」 instantly lifts a notice into crisp formal Japanese.',
    spokenRoleJp: '公式の案内文を整えるよ。理由と対応を落ち着いて丁寧に伝えよう。',
  },
  reschedule_polite: {
    jpTitle: '恐縮のクッションで日程再調整',
    jpTitleReading: 'きょうしゅくのくっしょんでにっていさいちょうせい',
    roleplaySetup: 'A conflict popped up before tomorrow’s meeting. Open humbly with 「恐縮ですが」(きょうしゅくですが) and offer two clear 「候補」(こうほ) dates.',
    whereCommon: 'Business emails, interviews, vendor scheduling, and polite coordination with mentors.',
    signatureThought: 'Asking to reschedule while immediately offering two concrete candidate slots saves the other person mental work.',
    spokenRoleJp: '取引先の担当役をやるね。クッション言葉と候補日の提案、綺麗に決めてみよう。',
  },
  gentle_doublecheck: {
    jpTitle: '念のため確認と丁寧な修正',
    jpTitleReading: 'ねんのためかくにんとていねいなしゅうせい',
    roleplaySetup: 'We are about to publish a draft. Invite a calm review with 「念のため確認事項を見直しましょう」 and explain a small fix to prevent 「見落とし」(みおとし).',
    whereCommon: 'Publishing checklists, collaborative documents, team handoffs, and proofreading.',
    signatureThought: '「念のため」 (just to be safe) shifts a double-check from criticism into shared craftsmanship.',
    spokenRoleJp: '公開前の最終確認だよ。「念のため」を添えて、穏やかに見直しを提案しよう。',
  },
  keigo_workplace: {
    jpTitle: '拝見する・伺うの謙譲語',
    jpTitleReading: 'はいけんする・うかがうのけんじょうご',
    roleplaySetup: 'I sent you a proposal and asked when you will visit. Answer with clean humble verbs: 「拝見しました」(はいけんしました) and 「伺います」(うかがいます).',
    whereCommon: 'Client correspondence, job interviews, formal visits, and workplace messaging across Japan.',
    signatureThought: 'Remember the golden compass: 「拝見」 and 「伺う」 always describe YOUR action; never aim them at the other person.',
    spokenRoleJp: '取引先とのメールと訪問のやり取りだよ。謙譲語の向きを正確に合わせよう。',
  },
  formal_closing: {
    jpTitle: 'ビジネス連絡を美しく結ぶ',
    jpTitleReading: 'びじねすれんらくをうつくしくむすぶ',
    roleplaySetup: 'Everything is confirmed. Thank your counterpart with 「ご多忙のところご返信いただきありがとうございます」 and sign off with 「引き続きよろしくお願いいたします」.',
    whereCommon: 'Every Japanese business email, formal inquiry, and partnership follow-up.',
    signatureThought: 'A complete, unhurried closing line leaves a lasting impression of reliability and composure.',
    spokenRoleJp: '連絡の締めくくりを整えよう。感謝と結びの敬語、スッと出てくるようにするよ。',
  },
  diplomatic_disagree: {
    jpTitle: '相手を立てつつ別視点を出す',
    jpTitleReading: 'あいてをたてつつべつしてんをだす',
    roleplaySetup: 'We are debating speed vs. quality. Acknowledge merit first with 「一理ありますが」(いちりありますが), then introduce a second angle using 「別の観点」 and 「一方で」.',
    whereCommon: 'Strategy meetings, seminars, thoughtful reviews, and nuanced adult discussions.',
    signatureThought: 'Validating the other person’s strong point before opening 「一方で」 makes people genuinely listen to your counterpoint.',
    spokenRoleJp: '意見が分かれる議論の場面だよ。相手を認めながら、冷静に別の視点を示してみて。',
  },
  subtle_unease: {
    jpTitle: '小さな違和感を言語化する',
    jpTitleReading: 'ちいさないわかんをげんごかする',
    roleplaySetup: 'A translation looks grammatically fine yet feels off. Name that intuition with 「違和感」(いわかん), discern 「本質」(ほんしつ), and put it into words via 「言語化」(げんごか).',
    whereCommon: 'Translation critiques, creative writing, product reviews, and deep conversations.',
    signatureThought: '「違和感」 is one of Japanese’s sharpest lenses: noticing the faint seam where wording stops feeling true.',
    spokenRoleJp: 'どこか引っかかる表現を一緒に掘り下げよう。違和感を丁寧に言葉にしてみて。',
  },
  weigh_tradeoffs: {
    jpTitle: '一長一短を優先度で判断する',
    jpTitleReading: 'いっちょういったんをゆうせんどではんだんする',
    roleplaySetup: 'Both options have strengths and flaws. Frame the trade-off calmly with 「一長一短あるので」 and decide by 「優先度」(ゆうせんど) without 「妥協」(だきょう) on quality.',
    whereCommon: 'Architecture trade-offs, planning sessions, career choices, and real-world decision making.',
    signatureThought: 'Four-kanji idioms like 「一長一短」 carry an entire sentence of balanced wisdom inside four beats.',
    spokenRoleJp: '二つの案のメリットと課題を整理しよう。優先度で冷静に判断してみて。',
  },
  inner_growth: {
    jpTitle: '葛藤を越えた手応えを語る',
    jpTitleReading: 'かっとうをこえたてごたえをかたる',
    roleplaySetup: 'Reflect on breaking past a study plateau. Share how you overcame 「葛藤」(かっとう) and now feel real 「手応え」(てごたえ) through steady 「振り返り」(ふりかえり).',
    whereCommon: 'Personal retrospectives, mentoring chats, interviews, and deep catch-ups with close friends.',
    signatureThought: '「手応え」 literally means the response felt in your hands, capturing that unmistakable click when effort starts paying off.',
    spokenRoleJp: '壁を越えたあとの振り返りだよ。葛藤と手応え、自分の歩みとして語ってみて。',
  },
  explain_context: {
    jpTitle: '経緯と配慮を丁寧に共有する',
    jpTitleReading: 'けいいとはいりょをていねいにきょうゆうする',
    roleplaySetup: 'Brief a teammate on a delicate handover. Align everyone with 「これまでの経緯と前提を丁寧に共有します」 while keeping 「配慮」(はいりょ) and 「距離感」(きょりかん).',
    whereCommon: 'Team onboarding, sensitive negotiations, and collaborative leadership.',
    signatureThought: 'Sharing 「経緯」 (how we got here) and 「前提」 (shared assumptions) prevents nine out of ten misunderstandings.',
    spokenRoleJp: '引き継ぎと交渉の場面だよ。経緯と相手への配慮、落ち着いて共有してみよう。',
  },
  reframe_paraphrase: {
    jpTitle: '言い換えて核心を明確にする',
    jpTitleReading: 'いいかえてかくしんをめいかくにする',
    roleplaySetup: 'A discussion got technical. Distill it cleanly using 「言い換えると結論は明確です」 and 「要するに基礎の継続が一番の近道です」.',
    whereCommon: 'Presentations, teaching moments, executive summaries, and helping someone achieve instant 「納得」.',
    signatureThought: 'True mastery is not making simple things sound complex. It is reframing complex things until anyone nods immediately.',
    spokenRoleJp: '最後の仕上げだよ。難しい話を「言い換えると」「要するに」で鮮やかにまとめてみて。',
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
