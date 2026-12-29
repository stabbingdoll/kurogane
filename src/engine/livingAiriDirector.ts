/**
 * AI.RI Shirokami: Guided Scenario Director & Voiced Roleplay Briefing Engine
 * for ALL 60 Living Japanese Lessons.
 *
 * Every lesson gets:
 * - A speakable Japanese scenario title + reading
 * - Clear step-by-step lesson walkthrough
 * - What AI.RI will roleplay with the learner
 * - Real-world Japan context (where this phrasing actually shows up most)
 * - AI.RI's personal deadpan kuudere signature thought
 * - A full voiced Japanese introduction script (`spokenIntroJp`) for AI.RI's VoiSona Talk voice,
 *   strictly sanitized to VoiSona Talk prosody rules (no stacked ー, no ！, clean 、/。 pauses).
 */

import type { Route } from '../data/livingPlans';
import type { LessonBriefing } from './livingBuildDrills';
import { modelText } from './livingJapanese';
import { getRouteContext2 } from './livingSenseEngine';
import { LIVING_MEDIUM_META } from '../data/livingSenseLexicon';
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
  mediumLabel?: string;
  socialDistance?: string;
  registerShiftSummary?: string;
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
    roleplaySetup: 'We are coordinating where to stand and wait. Pick your waiting spot using 「で」(action-location particle) and confirm once you are already waiting there.',
    whereCommon: 'Everyday texting and quick phone calls before lunch, classes, or concerts when two people arrive five minutes apart.',
    signatureThought: 'People mix up 「に」 and 「で」 here constantly. Picture 「に」 as standing on a map pin, and 「で」 as the stage floor where you wait.',
    spokenRoleJp: 'どこで待つか相談する役をやるよ。「で」の使い分け、意識してみて。',
  },
  time: {
    jpTitle: '到着時間を伝える',
    jpTitleReading: 'とうちゃくじかんをつたえる',
    roleplaySetup: 'We are meeting up across town. Pin your exact arrival time with clock time + 「に」 and your destination with place + 「に」 before the final verb.',
    whereCommon: 'Quick train-platform messages letting friends or classmates know the exact minute you will reach the station or campus.',
    signatureThought: 'Two 「に」 particles in one sentence look strange at first, yet each has its own clear job: one locks the clock time, the other pins the destination. Both phrases can swap order cleanly as long as each particle stays glued to its noun.',
    spokenRoleJp: '待ち合わせの相手役をやるよ。着く時間と場所、「に」でしっかり留めて伝えてみて。',
  },
  invite: {
    jpTitle: '気軽に予定に誘う',
    jpTitleReading: 'きがるによていにさそう',
    roleplaySetup: 'We are making weekend plans over chat. Invite me gently with negative-question 「会わない」 or propose a plan together with volitional 「会おう」.',
    whereCommon: 'Casual LINE invites with friends, clubmates, and study partners when picking a day, time, and spot to hang out.',
    signatureThought: 'Japanese friends soften an invitation by asking 「会わない」(won’t we meet?) before shifting to 「会おう」(let’s meet) once the plan takes shape. Time and action-location phrases can trade places freely before the closing verb.',
    spokenRoleJp: '友達役で返事をするね。時間と場所を組み合わせて、気軽に誘ってみて。',
  },
  arrive: {
    jpTitle: '着いたら連絡し合う',
    jpTitleReading: 'ついたられんらくしあう',
    roleplaySetup: 'We are heading to the same spot separately. Set the condition with 「着いたら」(when you arrive), then split cleanly between asking me (「連絡して」) and promising your own update (「連絡する」).',
    whereCommon: 'Every station meetup, study session, or dinner hangout in Japan whenever two people travel on different lines.',
    signatureThought: 'One syllable flips who acts: て-form 「連絡して」 hands the request to the other person, while dictionary 「連絡する」 is your own promise. Mix those two up and both of you wait in silence.',
    spokenRoleJp: '別の路線で向かう友達役をやるよ。頼む形と約束する形、はっきり使い分けてみて。',
  },
  delay: {
    jpTitle: '遅れる理由を素直に伝える',
    jpTitleReading: 'おくれるりゆうをすなおにつたえる',
    roleplaySetup: 'Your train stalled just before we meet. Open with a quick apology, state the minutes with a duration counter, and connect the cause cleanly using 「ので」.',
    whereCommon: 'Morning commutes, part-time shifts, and casual meetups whenever rail congestion pushes your arrival back five or ten minutes.',
    signatureThought: '「ので」 links cause to result calmly and objectively, unlike contrastive 「のに」(even though). Opening with the apology and exact delay immediately puts the waiting person at ease.',
    spokenRoleJp: '駅で待っている友達役をやるね。遅れる時間と理由、落ち着いて伝えてみて。',
  },
  notice: {
    jpTitle: '予定変更のお知らせを読む',
    jpTitleReading: 'よていへんこうのおしらせをよむ',
    roleplaySetup: 'A meetup notice just shifted exits and times. Track the origin with 「から」, the new target with 「に」, and confirm the updated plan smoothly.',
    whereCommon: 'Group-chat updates, club boards, and schedule alerts whenever a venue moves from one exit or room to another.',
    signatureThought: '「東口から西口に」 keeps direction unmistakable: starting-point particle 「から」 always anchors the old spot before target 「に」 pins the new one.',
    spokenRoleJp: '予定変更の連絡をするね。変わった場所と時間、正確に確認して返してみて。',
  },
  courtesy: {
    jpTitle: '丁寧な敬語に切り替える',
    jpTitleReading: 'ていねいなけいごにきりかえる',
    roleplaySetup: 'Instead of a close friend, I am a senior colleague or professor meeting you near the station. Upgrade casual promises into humble 「ご連絡します」 and polite invites with 「か」.',
    whereCommon: 'Messaging mentors, university advisers, interviewers, and workplace teammates right before an in-person meeting.',
    signatureThought: 'Adding the humble prefix 「ご」 to 「連絡します」 transforms a casual text into composed adult Japanese without changing the underlying clause structure.',
    spokenRoleJp: '先輩や担当者の役をやるよ。友達向けから丁寧な表現へ、自然に切り替えてみて。',
  },
  negotiate: {
    jpTitle: '角を立てずに別案を出す',
    jpTitleReading: 'かどをたてずにべつあんをだす',
    roleplaySetup: 'My first proposed day does not fit your schedule. Cushion the refusal with adjective + 「のですが」, then float a polite counter-offer using 「いかがでしょうか」.',
    whereCommon: 'Scheduling interviews, client calls, tutoring sessions, and polite group plans where saying a flat "no" feels too sharp.',
    signatureThought: '「難しいのですが」 lets you decline a slot gently without ever saying "impossible." Pairing it immediately with an alternative shows thoughtfulness and keeps the conversation moving.',
    spokenRoleJp: '日程を調整する相手役をやるね。やわらかく断って、別の候補を提案してみて。',
  },
  share: {
    jpTitle: 'デザートや味を分け合う',
    jpTitleReading: 'でざーとやあじをわけあう',
    roleplaySetup: 'We are looking at a pastry counter together. Suggest splitting in half with quantifier 「半分」, pick a flavor with 「にする」, or count treats cleanly with general counters.',
    whereCommon: 'Bakeries, night-market stalls, cafés, and convenience-store snack runs with friends when two flavors look too good to choose one.',
    signatureThought: 'Watch the grammar split: 「にする」 commits to a menu choice ("I will go with..."), while volitional verbs like 「分けよう」 and 「買おう」 invite your companion in.',
    spokenRoleJp: 'スイーツを選ぶ友達役をやるよ。分け合う提案や味の決め方、自然に言ってみて。',
  },
  photos: {
    jpTitle: '写真や投稿の前にひと声かける',
    jpTitleReading: 'しゃしんやとうこうのまえにひとこえかける',
    roleplaySetup: 'We found a great photo spot together. Ask permission smoothly with 「〜てもいい」, offer to send the shot, and respect privacy boundaries with 「〜ないで」.',
    whereCommon: 'Cafés, sightseeing spots, club events, and group trips across Japan where asking before posting someone’s face online is standard etiquette.',
    signatureThought: 'Permission 「撮ってもいい」 and gentle negative request 「載せないで」 cover almost every real-world photo etiquette moment in Japan.',
    spokenRoleJp: '一緒に観光している友達役をやるね。写真を撮る前の確認やお願い、練習してみよう。',
  },
  rain: {
    jpTitle: '急な雨にスマートに対応する',
    jpTitleReading: 'きゅうなあめにすまーとにたいおうする',
    roleplaySetup: 'A sudden downpour caught us outside the station. Ask to borrow an umbrella with 「借りてもいい」, suggest waiting out the rain at a spot with 「で」, and promise when you will return it.',
    whereCommon: 'June rainy season (tsuyu) and sudden summer showers outside stations, campuses, and convenience stores across Japan.',
    signatureThought: 'Notice how 「返す」(return) and 「借りる」(borrow) are directional twins, and action-location particle 「で」 pins where you shelter from the rain.',
    spokenRoleJp: '急に雨が降ってきた場面だよ。傘を借りたり雨宿りを誘ったり、自然に話してみて。',
  },
  books: {
    jpTitle: '本を借りて返却期限を伝える',
    jpTitleReading: 'ほんをかりてへんきゃくきげんをつたえる',
    roleplaySetup: 'I have a novel and dictionary you want to borrow. Ask politely with 「借りてもいい」 and lock in your exact return deadline using 「までに」.',
    whereCommon: 'Borrowing notes, manga, textbooks, or library books from classmates, friends, and university study circles.',
    signatureThought: 'Lock in this particle distinction early: 「まで」 marks a continuous stretch ("until"), whereas 「までに」 sets a strict one-shot deadline ("by Friday").',
    spokenRoleJp: '本を貸す友達役をやるよ。借りたいお願いと返却の期限、「までに」で伝えてみて。',
  },
  pens: {
    jpTitle: '必要な文房具や色を伝える',
    jpTitleReading: 'ひつようなぶんぼうぐやいろをつたえる',
    roleplaySetup: 'We are at a stationery shop before class. Place color い-adjectives right before the noun, and spotlight what you want or need with subject particle 「が」.',
    whereCommon: 'Stationery stores (Loft, Itoya, Tokyu Hands), campus co-ops, and desk-sharing moments before exams or workshops.',
    signatureThought: 'In Japanese, adjectives like 「欲しい」 and 「必要」 take subject particle 「が」, not object 「を」. Thinking of the item as "what is desirable to me" makes 「が」 click instantly.',
    spokenRoleJp: '文房具屋の友達役をやるね。欲しい色や必要なもの、「が」を使って伝えてみて。',
  },
  charge: {
    jpTitle: '電池切れと充電を相談する',
    jpTitleReading: 'でんちぎれとじゅうでんをそうだんする',
    roleplaySetup: 'Your phone battery is flashing red. Warn me it is about to die with 「切れそう」, ask to borrow a cable, and promise to return it once charging finishes with 「終わったら」.',
    whereCommon: 'Long study sessions, train trips, cafés, and group outings whenever someone’s phone drops below 10%.',
    signatureThought: 'Verb stem + 「そう」 captures something visibly about to happen right now (「切れそう」), while 「〜たら」 cleanly marks the moment an action wraps up.',
    spokenRoleJp: '充電器を持っている友達役をやるよ。電池のピンチと借りるお願い、伝えてみてね。',
  },
  laundry: {
    jpTitle: 'コインランドリーでやり取りする',
    jpTitleReading: 'こいんらんどりーでやりとりする',
    roleplaySetup: 'We are at a busy neighborhood laundromat. Check which machine is open using 「が」, specify the right-hand unit with noun-linking 「の」, and ask for a heads-up once it frees up.',
    whereCommon: 'Coin laundromats, share-house laundry rooms, and hotel laundry corners across Japan.',
    signatureThought: 'Compare 「洗濯機が空いてる」(subject 「が」 describes its state) with 「洗濯機を待ってる」(object 「を」 marks what you are waiting for). One particle shifts the entire viewpoint.',
    spokenRoleJp: 'コインランドリーで一緒になった相手役をやるよ。空き状況とお願い、言ってみてね。',
  },
  tickets: {
    jpTitle: '窓口で切符を買う',
    jpTitleReading: 'まどぐちできっぷをかう',
    roleplaySetup: 'I am behind the station ticket counter. Name your destination with endpoint particle 「まで」, add the flat-object counter (「一枚」 / 「二枚」), and close smoothly with 「お願いします」.',
    whereCommon: 'JR Midori-no-Madoguchi ticket counters, express-bus desks, museum booths, and ferry terminals across Japan.',
    signatureThought: 'Tickets, sheets, and passes all take the flat counter 「枚」(まい). Keep the counter right after the destination or item before closing with 「お願いします」.',
    spokenRoleJp: '駅の切符窓口の係員役をやるよ。行き先と枚数、はっきり注文してみてね。',
  },
  transferTrain: {
    jpTitle: '乗り換えと降車駅を伝える',
    jpTitleReading: 'のりかえとこうしゃえきをつたえる',
    roleplaySetup: 'We are navigating Tokyo’s rail web together. Mark the transfer station with action-location 「で」, pin the train you board with 「に」, and state where you get off cleanly.',
    whereCommon: 'Daily commuting and travel across JR, Tokyo Metro, and private lines whenever transferring between local and express trains.',
    signatureThought: 'Three verbs, two particles: you transfer or exit AT a station (「で」), and you board INTO a train line (「に」). Keep each particle glued to its noun and you can reorder place and train naturally.',
    spokenRoleJp: '電車の案内役をやるね。乗り換える駅と乗る電車、「で」と「に」を意識してみて。',
  },
  lost: {
    jpTitle: '忘れ物を窓口に届け出る',
    jpTitleReading: 'わすれものをまどぐちにとどけでる',
    roleplaySetup: 'I am the attendant at the station lost-and-found desk. Pin where you left the item with 「に」, mark the lost object with 「を」, and describe its color clearly.',
    whereCommon: 'Station lost-and-found offices, cafés, and campus security desks whenever an umbrella, bag, or wallet stays behind on a seat.',
    signatureThought: 'In 「電車に傘を忘れました」, 「に」 pins where the item remained behind and 「を」 marks the item itself. Both bunsetsu phrases can swap order smoothly before the final verb.',
    spokenRoleJp: '駅の忘れ物窓口の駅員役をやるよ。どこに何を忘れたか、落ち着いて伝えてみて。',
  },
  pickup: {
    jpTitle: '受け取りの日時と確認を伝える',
    jpTitleReading: 'うけとりのにちじとかくにんをつたえる',
    roleplaySetup: 'Your lost item or package is ready at the counter. Tell me when you will visit using humble 「伺います」(うかがいます) and confirm acceptable ID with 「でもいいですか」.',
    whereCommon: 'Picking up lost property at a station desk, collecting parcels, or visiting an office reception counter.',
    signatureThought: 'Humble 「伺います」 elevates your listener by lowering your own visit, while 「でもいいですか」 is a gentle, all-purpose way to check whether an option works.',
    spokenRoleJp: '窓口の受付担当をやるね。受け取りに行く時間と確認、丁寧に伝えてみて。',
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
    roleplaySetup: 'I will stand behind the shop counter. Point to items near you (「これ」) or near me (「それ」) using demonstrative pronouns and ask the price cleanly.',
    whereCommon: 'Local bakeries, street-market stalls, shrine souvenir shops, and cafés where handmade items do not always carry printed price tags.',
    signatureThought: 'Distance drives demonstrative pronouns in Japanese: 「これ」 stays in your reach, 「それ」 lives in mine, and 「いくら」 is the interrogative sitting right before polite copula 「です」 + 「か」.',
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
    `1. Study the color-coded pattern slots and tap any word to hear AI.RI read it aloud.`,
    `2. Complete the ${briefing.drills.length}-Round Sentence Forge until the Japanese word order feels automatic.`,
    `3. Listen to a spoken voice clip and catch the key detail.`,
    `4. Roleplay live responses with me; any natural Japanese phrasing is accepted.`,
  ];

  const ctx2 = getRouteContext2(route.id);
  const mediumLabel = ctx2 ? LIVING_MEDIUM_META[ctx2.medium].label : undefined;
  const socialDistance = ctx2?.socialDistance;
  const registerShiftSummary = ctx2
    ? `${ctx2.registerShift.fromLabel}: 「${ctx2.registerShift.fromJp}」 → ${ctx2.registerShift.toLabel}: 「${ctx2.registerShift.toJp}」`
    : undefined;

  const coachBriefingBody = [
    `Roleplay: ${roleplaySetup}`,
    `Where you'll hear this: ${whereCommon}`,
    ...(ctx2 ? [`Register shift: ${registerShiftSummary}`] : []),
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
    ...(mediumLabel ? { mediumLabel } : {}),
    ...(socialDistance ? { socialDistance } : {}),
    ...(registerShiftSummary ? { registerShiftSummary } : {}),
  };
  dossierCache.set(route.id, dossier);
  return dossier;
}
