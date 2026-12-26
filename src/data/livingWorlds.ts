import type { Line, Route, Sense } from './livingPlans';

// Original Kurogane Living Japanese everyday practice material.
// 100% standalone from Mode 2 (zero bishoujo heroine or scene-asset dependencies).
export const arcs = [
  { name:'Core Plans', who:'Friend', title:'待ち合わせ', description:'Start here: say where you are, ask for landmarks, shop, and set times.' },
  { name:'Café & Errands', who:'Friend', title:'街歩き', description:'Order drinks & food, mention allergies, pay smoothly, and handle daily errands.' },
  { name:'Everyday Life', who:'Classmate', title:'日常会話', description:'Borrow items, explain symptoms, ask about Wi-Fi, and chat about your weekend.' },
  { name:'Transit & Polite', who:'Staff', title:'移動と敬語', description:'Navigate trains, check into hotels, make bookings, and master polite Japanese.' },
] as const;

export interface World {
  arc: 1|2|3;
  focus: string[];
  otherReply: Line;
  goals: [string,string];
  /** Number of accepted alternatives in turns[0] belonging to branch 0 (remaining belong to branch 1) */
  branchSplit: number;
}

export interface Usage {
  word:string; reading:string; part:string; sense:string; frame:string;
  register:'Neutral'|'Casual'|'Polite'|'Humble';
}
// Whole written forms, including inflected chunks. Verb labels give the lemma
// and conjugation class when the form is inflected.
const entries = `
喫茶店|きっさてん|noun|coffee shop|喫茶店に入る
注文する|ちゅうもんする|irregular verb|place an order|飲み物を注文する
決めた|きめた|決める · ichidan|I’ve decided|もう決めた
店員|てんいん|noun|shop assistant|店員に聞く
氷抜き|こおりぬき|noun|no ice|氷抜きでお願いします
会計|かいけい|noun|bill or checkout|お会計をお願いします
一口|ひとくち|noun|one bite|一口食べる
甘い|あまい|い-adjective|sweet|甘いお菓子
菓子|かし|noun|sweets or snacks|お菓子を分ける
種類|しゅるい|noun|kind or variety|二種類のケーキ
二人|ふたり|counter|two people|二人で分ける
多い|おおい|い-adjective|numerous or a lot|量が多い
撮影|さつえい|する noun|photography or filming|撮影は禁止です
許可|きょか|する noun|permission|許可を取る
投稿|とうこう|する noun|online post|写真を投稿する
公開|こうかい|する noun|making public|動画を公開する
映さないで|うつさないで|映す · godan|please keep it out of the shot|顔は映さないで
背景|はいけい|noun|background|背景に海が見える
予備|よび|noun|spare or reserve|予備の傘
天気予報|てんきよほう|noun|weather forecast|天気予報を見る
大雨|おおあめ|noun|heavy rain|大雨が降る
濡れた|ぬれた|濡れる · ichidan|got wet|服が濡れた
走る|はしる|godan verb|run|駅まで走る
週末|しゅうまつ|time noun|weekend|週末に読む
続き|つづき|noun|continuation|漫画の続きを借りる
授業|じゅぎょう|noun|class or lesson|授業で使う
木曜日|もくようび|time noun|Thursday|木曜日に返す
図書館|としょかん|noun|library|図書館で借りる
返却期限|へんきゃくきげん|noun|return deadline|返却期限を確認する
文房具|ぶんぼうぐ|noun|stationery|文房具を買う
文房具屋|ぶんぼうぐや|noun|stationery store|文房具屋に寄る
定規|じょうぎ|noun|ruler|定規で線を引く
封筒|ふうとう|noun|envelope|封筒に入れる
以外|いがい|suffix|apart from|ノート以外に
探してる|さがしてる|探す · godan|looking for something|充電器を探してる
残量|ざんりょう|noun|amount remaining|電池の残量
電源|でんげん|noun|power supply|電源を入れる
急ぎ|いそぎ|noun|urgent matter|急ぎの用事
接続|せつぞく|する noun|connection|ケーブルを接続する
洗剤|せんざい|noun|detergent|洗剤を入れる
両替|りょうがえ|する noun|changing money|小銭に両替する
小銭|こぜに|noun|small change|小銭が必要
乾いた|かわいた|乾く · godan|dried|服が乾いた
全部|ぜんぶ|noun|all of it|全部使ってる
券売機|けんばいき|noun|ticket machine|券売機で切符を買う
乗車券|じょうしゃけん|noun|passenger ticket|乗車券を見せる
運賃|うんちん|noun|transport fare|運賃を調べる
指定席|していせき|noun|reserved seat|指定席を取る
自由席|じゆうせき|noun|unreserved seat|自由席に座る
乗り場|のりば|noun|boarding area|電車の乗り場
番線|ばんせん|suffix|numbered track|三番線から出る
方面|ほうめん|noun|direction of travel|渋谷方面の電車
快速|かいそく|noun|rapid service|快速に乗る
終点|しゅうてん|noun|last stop|終点で降りる
駅員|えきいん|noun|station staff member|駅員に聞く
係員|かかりいん|noun|attendant|係員に伝える
特徴|とくちょう|noun|distinguishing feature|鞄の特徴
中身|なかみ|noun|contents|財布の中身
現金|げんきん|noun|cash|現金を入れる
受付|うけつけ|noun|reception desk|受付で聞く
本人確認|ほんにんかくにん|noun|identity check|本人確認が必要です
営業時間|えいぎょうじかん|noun|business hours|営業時間を調べる
受け取ります|うけとります|受け取る · godan|I will collect it|窓口で受け取ります
持参します|じさんします|持参する · irregular|I will bring it with me|証明書を持参します
ペン|ぺん|noun|pen|赤いペン
撮る|とる|godan verb|take a photograph|景色を撮る
茶色|ちゃいろ|noun|brown|茶色の財布
黒|くろ|noun|black|黒の鞄
上|うえ|noun|on top of|座席の上
お願い|おねがい|noun|please · casual request|氷抜きでお願い
紅茶|こうちゃ|noun|black tea|紅茶を注文する
珈琲|こーひー|noun|coffee · normally コーヒー|コーヒーを頼む
飲み物|のみもの|noun|a drink|飲み物を選ぶ
冷たい|つめたい|い-adjective|cold to the touch|冷たい飲み物
温かい|あたたかい|い-adjective|warm · food or drink|温かい紅茶
砂糖|さとう|noun|sugar|砂糖を入れる
牛乳|ぎゅうにゅう|noun|milk|牛乳を入れる
氷|こおり|noun|ice|氷を抜く
抜き|ぬき|suffix|without an ingredient|氷抜きで
入れて|いれて|入れる · ichidan|put it in, please|砂糖を入れて
にする|にする|する · irregular|decide on a choice|紅茶にする
にします|にします|する · polite|I’ll choose|紅茶にします
にして|にして|する · request|make it|冷たいのにして
注文|ちゅうもん|する noun|an order at a shop|注文を確認する
半分|はんぶん|noun|half|半分にする
分けよう|わけよう|分ける · ichidan|let’s share or split it|二人で分けよう
分けて|わけて|分ける · ichidan|divide or share|半分に分けて
一緒に|いっしょに|adverb|together|一緒に食べる
食べよう|たべよう|食べる · ichidan|let’s eat|一緒に食べよう
食べたい|たべたい|食べる · ichidan|want to eat|パンが食べたい
買おう|かおう|買う · godan|let’s buy|一つ買おう
一つ|ひとつ|counter|one item|一つください
二つ|ふたつ|counter|two items|二つ買おう
苺|いちご|noun|strawberry · often いちご|苺のケーキ
抹茶|まっちゃ|noun|powdered green tea|抹茶のアイス
味|あじ|noun|flavor|何味にする
写真|しゃしん|noun|a photograph|写真を撮る
撮ってもいい|とってもいい|撮る · godan|may I take a photo?|写真を撮ってもいい？
撮って|とって|撮る · godan|take a photo for me|写真を撮って
送って|おくって|送る · godan|send it to me|写真を送って
送る|おくる|godan verb|send a message or file|写真を送る
載せてもいい|のせてもいい|載せる · ichidan|may I post it?|写真を載せてもいい？
載せないで|のせないで|載せる · ichidan|please don’t post it|ネットに載せないで
動画|どうが|noun|video clip|動画を撮る
顔|かお|noun|face|顔が写る
景色|けしき|noun|scenery|景色を撮る
傘|かさ|noun|umbrella|傘を差す
貸して|かして|貸す · godan|lend it to me|傘を貸して
借りてもいい|かりてもいい|借りる · ichidan|may I borrow it?|傘を借りてもいい？
返す|かえす|godan verb|give it back|明日返す
返して|かえして|返す · godan|please return it|本を返して
持ってる|もってる|持つ · godan|have it with me|傘を持ってる
雨宿り|あまやどり|する noun|shelter from rain|ここで雨宿りしよう
止む|やむ|godan verb|rain stops|雨が止むまで
本|ほん|noun|book|本を借りる
小説|しょうせつ|noun|novel|小説を読む
漫画|まんが|noun|manga|漫画を借りる
雑誌|ざっし|noun|magazine|雑誌を返す
辞書|じしょ|noun|dictionary|辞書を引く
来週|らいしゅう|time noun|next week|来週返す
金曜日|きんようび|time noun|Friday|金曜日までに
水曜日|すいようび|time noun|Wednesday|水曜日に会う
までに|までに|particle phrase|by a deadline|金曜日までに返す
鉛筆|えんぴつ|noun|pencil|鉛筆を買う
消しゴム|けしごむ|noun|eraser|消しゴムを貸す
付箋|ふせん|noun|sticky note|付箋を貼る
必要|ひつよう|な-adjective|needed|鉛筆が必要
欲しい|ほしい|い-adjective|want an object|ノートが欲しい
赤い|あかい|い-adjective|red|赤いペン
青い|あおい|い-adjective|blue|青いペン
黒い|くろい|い-adjective|black|黒いペン
白い|しろい|い-adjective|white|白い紙
紙|かみ|noun|paper|紙に書く
買って|かって|買う · godan|buy it for me|ノートを買って
充電器|じゅうでんき|noun|charger|充電器を借りる
電池|でんち|noun|battery|電池が切れる
切れそう|きれそう|切れる · ichidan|about to run out|電池が切れそう
充電|じゅうでん|する noun|charging a device|スマホを充電する
使ってもいい|つかってもいい|使う · godan|may I use it?|ここを使ってもいい？
長い|ながい|い-adjective|long|長いケーブル
短い|みじかい|い-adjective|short|短いケーブル
終わったら|おわったら|終わる · godan|once it finishes|充電が終わったら
洗濯|せんたく|する noun|doing laundry|洗濯をする
洗濯機|せんたくき|noun|washing machine|洗濯機を使う
乾燥機|かんそうき|noun|dryer|乾燥機に入れる
空いてる|あいてる|空く · godan|available or unoccupied|洗濯機が空いてる
空いたら|あいたら|空く · godan|when one is free|空いたら教えて
教えて|おしえて|教える · ichidan|let me know|時間を教えて
右|みぎ|noun|right-hand side|右の洗濯機
左|ひだり|noun|left-hand side|左の機械
電車|でんしゃ|noun|train|電車に乗る
切符|きっぷ|noun|train ticket|切符を買う
片道|かたみち|noun|one way|片道の切符
往復|おうふく|noun|round trip|往復の切符
東京|とうきょう|place name|Tokyo|東京まで
横浜|よこはま|place name|Yokohama|横浜まで
京都|きょうと|place name|Kyoto|京都まで
大阪|おおさか|place name|Osaka|大阪まで
一枚|いちまい|counter|one flat item|切符を一枚
二枚|にまい|counter|two flat items|切符を二枚
お願いします|おねがいします|お願いする · polite|I’d like that, please|切符をお願いします
ください|ください|くださる · request|please give me|一枚ください
まで|まで|particle|as far as a destination|京都まで
乗り換え|のりかえ|noun|a transfer between trains|乗り換えが必要
乗り換えます|のりかえます|乗り換える · ichidan|change trains|東京駅で乗り換えます
乗ります|のります|乗る · godan|board a vehicle|電車に乗ります
降ります|おります|降りる · ichidan|get off a vehicle|次の駅で降ります
急行|きゅうこう|noun|express train|急行に乗る
普通|ふつう|noun|local service in this context|普通に乗り換える
各駅停車|かくえきていしゃ|noun|local train stopping everywhere|各駅停車に乗る
次|つぎ|noun|next one|次の駅
新宿|しんじゅく|place name|Shinjuku|新宿で降りる
渋谷|しぶや|place name|Shibuya|渋谷で乗り換える
忘れ物|わすれもの|noun|something left behind|忘れ物をする
忘れました|わすれました|忘れる · ichidan|left something behind|電車に傘を忘れました
財布|さいふ|noun|wallet|財布を落とす
鞄|かばん|noun|bag · often かばん|鞄を忘れる
茶色い|ちゃいろい|い-adjective|brown|茶色い財布
座席|ざせき|noun|seat|座席に置く
網棚|あみだな|noun|overhead luggage rack|網棚に置く
置きました|おきました|置く · godan|put something down|座席に置きました
携帯電話|けいたいでんわ|noun|mobile phone|携帯電話を忘れる
受け取り|うけとり|noun|collection or pickup|受け取りに行く
伺います|うかがいます|伺う · humble godan|I will visit|明日伺います
窓口|まどぐち|noun|service counter|窓口で受け取る
午前|ごぜん|time noun|a.m.|午前十時
十時|じゅうじ|time noun|ten o’clock|十時に伺う
十一時|じゅういちじ|time noun|eleven o’clock|十一時に伺う
身分証明書|みぶんしょうめいしょ|noun|identity document|身分証明書を持参する
学生証|がくせいしょう|noun|student ID|学生証を持って行く
持って行きます|もっていきます|持って行く · godan|I’ll bring it there|学生証を持って行きます
でもいいですか|でもいいですか|polite question|would this also work?|学生証でもいいですか
撮ります|とります|撮る · godan|take a photograph (polite)|景色だけ撮ります
載せて|のせて|載せる · ichidan|post or upload (て-form)|写真を載せていい？
借りて|かりて|借りる · ichidan|borrow (て-form)|傘を借りていい？
返します|かえします|返す · godan|return something (polite)|明日返します
自分|じぶん|pronoun|oneself / one’s own|自分の傘を持ってる
金曜|きんよう|time noun|Friday (short form)|金曜までに返す
水曜|すいよう|time noun|Wednesday (short form)|水曜までに返す
方|ほう|noun|option or side in comparison|長い方がいい
使って|つかって|使う · godan|use (て-form)|ここを使っていい？
空く|あく|godan verb|become free or available|洗濯機が空くのを待つ
乗り換える|のりかえる|ichidan verb|change trains (plain)|新宿で乗り換える
降りる|おりる|ichidan verb|get off a vehicle (plain)|次の駅で降りる
予定|よてい|noun|plan or schedule|次の駅で降りる予定です
中|なか|noun|inside|電車の中に忘れた
置いた|おいた|置く · godan|put down (plain past)|座席に置いたんです
携帯|けいたい|noun|mobile phone (everyday short form)|携帯を忘れました
本日|ほんじつ|time noun|today (formal)|本日伺います
`.trim().split('\n');

export const usage:Record<string,Usage> = {};
export const worldSenses:Record<string,Sense> = {};
// Register belongs to the expression as used here. A neutral noun can occur
// in more than one social setting.
const casual = new Set(('お願い 入れて にする にして 分けよう 分けて 食べよう 食べたい 買おう 撮ってもいい 撮って 送って 載せてもいい 載せないで 貸して 借りてもいい 返して 持ってる 買って 切れそう 使ってもいい 空いてる 教えて 決めた 映さないで 濡れた 探してる 乾いた').split(' '));
const polite = new Set(('にします お願いします ください 乗り換えます 乗ります 降ります 忘れました 置きました 持って行きます でもいいですか 受け取ります 持参します 撮ります 返します 本日').split(' '));
for (const row of entries) {
  const [word,reading,part,sense,frame]=row.split('|');
  const register=word==='伺います'?'Humble':polite.has(word)?'Polite':casual.has(word)?'Casual':'Neutral';
  usage[word]={word,reading,part,sense,frame,register};
  worldSenses[word]=[word,reading,sense+' · '+part+' · '+register];
}
for (const [word,forms] of Object.entries({
  珈琲:['コーヒー'], 苺:['イチゴ'], 鞄:['カバン'], 撮ってもいい:['撮ってもいいかな','とってもいいかな'],
  探してる:['探している','さがしている'], 持ってる:['持っている','もっている'], 空いてる:['空いている','あいている'],
  十時:['10時'],十一時:['11時'],一枚:['1枚'],二枚:['2枚'],お願いします:['お願い致します','おねがいいたします'],
  持って行きます:['持っていきます','もって行きます'],
})) worldSenses[word][3]=forms;

interface Chapter {
  id:string;
  title:string;
  arc:World['arc'];
  after:string;
  model:string;
  gloss:string;
  literalGloss?:string;
  grammarTopic?:'order'|'particles'|'blocks'|'conjugation';
  focus:string;
  tip:string;
  contrast:Route['contrast'];
  listen:Route['listen'];
  /** Branch 0 and Branch 1 accepted replies are separated cleanly via branch0 / branch1 */
  choosePrompt:[string,string];
  branch0:string[];
  branch1:string[];
  follow:Line;
  other:Line;
  sceneTurn:Line;
  recall:Line;
  goals:[string,string];
}
function chapter(c:Chapter):Route {
  const chooseLine:Line = [c.choosePrompt[0], c.choosePrompt[1], ...c.branch0, ...c.branch1];
  return {
    id:c.id, title:c.title, who:arcs[c.arc].who, requires:[c.after],
    register:c.arc===3?'Polite':'Friends', band:['','Daily life','Social fluency','Register'][c.arc],
    model:c.model, gloss:c.gloss, literalGloss:c.literalGloss, grammarTopic:c.grammarTopic,
    tip:c.tip, contrast:c.contrast, listen:c.listen,
    turns:[chooseLine,c.follow], transfer:[c.sceneTurn,c.recall],
    world:{arc:c.arc, focus:c.focus.split(' '), otherReply:c.other, goals:c.goals, branchSplit:c.branch0.length},
  };
}

export const episodes:Route[] = [
  chapter({
    id:'drinks', title:'Choose a drink', arc:1, after:'locate',
    model:'冷たい 紅茶 にする', gloss:'I’ll have cold tea.', literalGloss:'Cold · tea · decide-on.', grammarTopic:'particles',
    focus:'飲み物 紅茶 珈琲 冷たい 温かい 氷 抜き 砂糖 牛乳 入れて にする 喫茶店 注文する 決めた 店員 氷抜き 会計',
    tip:'「紅茶にする」 settles your choice. Use the adjective directly before the drink. 「氷抜きで」 is a short way to ask for no ice.',
    contrast:[/をにする|をする$/, 'For your choice, put に between the drink and する. Use を with an action such as 注文する.'],
    listen:['温かい紅茶にするね。','Which drink is your friend choosing?','温かい紅茶','冷たい紅茶','コーヒー'],
    choosePrompt:['私、もう決めた！そっちは？','Choose tea or coffee with にする.'],
    branch0:['紅茶にする','紅茶にするよ','紅茶にするね','紅茶にします'],
    branch1:['コーヒーにする','コーヒーにするよ','コーヒーにするね','コーヒーにします'],
    follow:['紅茶ね。温かいのと冷たいの、どっち？','Choose cold tea.','冷たい紅茶にする','冷たいのにする','冷たい紅茶にするよ','冷たい紅茶にするね','冷たい紅茶にします','冷たいの','冷たいのがいい','アイスティーにする','アイスティーにするよ'],
    other:['コーヒーね。ミルクはどうする？','Ask them to add milk.','牛乳を入れて','牛乳入れて','牛乳を入れてね','牛乳を入れてください','ミルクを入れて','ミルク入れて','ミルクを入れてね','ミルク入れてね','ミルクを入れてください'],
    sceneTurn:['氷は入れる？','Ask for no ice using 抜き.','氷抜きで','氷抜きにして','氷抜きでお願い','氷抜きでお願いします','氷抜きでいい'],
    recall:['寒くなってきたね。何にする？','Choose hot coffee.','温かいコーヒーにする','温かいコーヒーにするよ','温かいコーヒーにするね','温かいコーヒーにします','ホットコーヒーにする','ホットコーヒーにするよ'],
    goals:['「抜き」を使って、氷はいらないと伝えてください。','温かいコーヒーを選んだと伝えてください。'],
  }),
  chapter({
    id:'share', title:'Split a dessert', arc:1, after:'drinks',
    model:'半分 to 分けよう', gloss:'Let’s split it in half.', literalGloss:'Half-[into] · let’s-divide.', grammarTopic:'conjugation',
    focus:'半分 分けよう 一緒に 食べよう 食べたい 苺 抹茶 味 買おう 一つ 二つ 一口 甘い 菓子 種類 二人 多い',
    tip:'「半分に」 describes the result of dividing something. 分ける becomes 分けよう. The ending よう includes the other person in your suggestion.',
    contrast:[/はんぶんでわけ|わけろう/, 'Use 半分に for the result. Drop る from 分ける and add よう for a joint suggestion.'],
    listen:['抹茶のクレープ、一つ買おうよ。','Which flavor does your friend suggest?','抹茶','苺','チョコ'],
    choosePrompt:['何味がいい？','Choose strawberry or matcha.'],
    branch0:['苺にする','苺にするね','苺にするよ','苺がいい','苺にします'],
    branch1:['抹茶にする','抹茶にするね','抹茶にするよ','抹茶がいい','抹茶にします'],
    follow:['苺、私も食べたい！いくつ買う？','Suggest buying two.','二つ買おう','二つ買おうよ','二つ買おうね','二つにしよう','二つにしようよ'],
    other:['抹茶なら私も一口ほしいな。','Suggest splitting it in half.','半分に分けよう','半分に分けようよ','半分に分けようね','半分にしよう','半分にしようよ','二人で分けよう'],
    sceneTurn:['このケーキ、どうする？','Suggest eating it together.','一緒に食べよう','一緒に食べようよ','一緒に食べようね','二人で食べよう'],
    recall:['二つは多くない？','Suggest buying one and sharing it.','一つ買って分けよう','一つ買って半分に分けよう','一つ買って分けようよ','一つ買って二人で分けよう'],
    goals:['二人で食べることを提案してください。','一つだけ買って二人で分けることを提案してください。'],
  }),
  chapter({
    id:'photos', title:'Ask before posting', arc:1, after:'share',
    model:'写真 object 撮ってもいい', gloss:'Can I take a photo?', literalGloss:'Photo-[object] · take-even-if-ok?.', grammarTopic:'conjugation',
    focus:'写真 撮ってもいい 撮って 送って 送る 載せてもいい 載せないで 動画 顔 景色 撮影 許可 投稿 公開 映さないで 背景',
    tip:'撮る means capturing an image. 「撮ってもいい？」 asks permission. 「撮って」 asks someone else to take it. Permission to post it is a separate question.',
    contrast:[/とるても|とりても|のせるても/, 'Use the て form before もいい. 撮る becomes 撮って and 載せる becomes 載せて.'],
    listen:['写真はいいけど、動画はちょっと…。','Which is your friend comfortable with?','写真','動画','どちらも'],
    choosePrompt:['ここ、いい感じだね。','Ask permission to take a photo or a video.'],
    branch0:['写真を撮ってもいい','写真撮ってもいい','写真を撮っていい','写真撮っていい','写真を撮ってもいいですか'],
    branch1:['動画を撮ってもいい','動画撮ってもいい','動画を撮っていい','動画撮っていい','動画を撮ってもいいですか'],
    follow:['いいよ！あとでその写真、もらえる？','Promise to send the photo.','写真を送るね','送るね','写真送るよ','写真を送るよ','あとで送るね','あとで写真を送るね'],
    other:['うん、でも顔は映さないでね。','Say you’ll film only the scenery.','景色だけ撮るね','景色だけ撮るよ','景色だけ撮る','景色だけ撮ります'],
    sceneTurn:['その写真、よく撮れてるね。','Ask permission to post the photo.','写真を載せてもいい','この写真を載せてもいい','載せてもいい','写真載せてもいい','写真を載せていい','載せてもいいですか'],
    recall:['この動画、ネットに載せていい？','Ask them not to post the video.','載せないで','動画を載せないで','ネットに載せないで','載せないでね','載せないでください','動画は載せないで'],
    goals:['その写真をネットに出してもよいか聞いてください。','動画を公開しないように頼んでください。'],
  }),
  chapter({
    id:'rain', title:'Handle a sudden shower', arc:1, after:'photos',
    model:'傘 object 借りてもいい', gloss:'Can I borrow an umbrella?', literalGloss:'Umbrella-[object] · borrow-even-if-ok?.', grammarTopic:'conjugation',
    focus:'傘 借りてもいい 貸して 返す 持ってる 雨宿り 止む 予備 天気予報 大雨 濡れた 走る',
    tip:'借りる describes receiving the loan. 貸す describes giving it. 「傘を借りてもいい？」 and 「傘を貸して」 can ask for the same help from different perspectives.',
    contrast:[/かしてもいい|かりてね$/, 'That changes who borrows the umbrella. Ask to borrow it with 借りてもいい or ask the owner to lend it with 貸して.'],
    listen:['雨が止むまで駅で待とう。','Where will you wait out the rain?','駅','学校','公園'],
    choosePrompt:['予備の傘、あるよ。どうする？','Ask to borrow the umbrella or suggest sheltering here.'],
    branch0:['傘を借りてもいい','傘を貸して','傘貸して','傘借りてもいい','傘を借りていい','傘を貸してくれる'],
    branch1:['ここで雨宿りしよう','雨宿りしよう','ここで雨宿りしようよ','雨宿りしようよ'],
    follow:['いいよ。いつ返せそう？','Promise to return it tomorrow.','明日返すね','明日返す','明日返すよ','明日返します'],
    other:['うん。いつまで待つ？','Say you’ll wait until the rain stops.','雨が止むまで待つ','雨が止むまで待つよ','雨が止むまで待つね','雨が止むまで'],
    sceneTurn:['駅まで走る？','Suggest sheltering at the café instead.','カフェで雨宿りしよう','カフェで雨宿りしようよ','カフェで雨宿りしようね'],
    recall:['予備の傘、いる？','Say you already have an umbrella.','傘を持ってる','もう傘を持ってる','傘持ってるよ','傘を持ってるよ','傘持ってる','自分の傘を持ってる'],
    goals:['カフェで雨を避けようと提案してください。','自分の傘があることを伝えてください。'],
  }),
  chapter({
    id:'books', title:'Borrow a book', arc:2, after:'ask',
    model:'金曜日 までに 返す soft', gloss:'I’ll return it by Friday.', literalGloss:'Friday · by-deadline · return · [warm].', grammarTopic:'particles',
    focus:'本 小説 漫画 雑誌 辞書 来週 金曜日 水曜日 までに 返す 借りてもいい 週末 続き 授業 木曜日 図書館 返却期限',
    tip:'までに sets a deadline for a single action like returning a book. まで sets an endpoint for an ongoing action like waiting.',
    contrast:[/までかえす/, 'The action happens once by a deadline. Add に after まで before 返す.'],
    listen:['雑誌は水曜日までに返して。','What is the return deadline?','水曜日','金曜日','月曜日'],
    choosePrompt:['今なら小説も漫画も貸せるよ。','Ask to borrow the novel or the manga.'],
    branch0:['小説を借りてもいい','小説を貸して','小説借りてもいい','小説貸して','小説を借りていい'],
    branch1:['漫画を借りてもいい','漫画を貸して','漫画借りてもいい','漫画貸して','漫画を借りていい'],
    follow:['その小説、週末に読みたいんだ。','Promise to return it by Friday.','金曜日までに返すね','金曜日までに返す','金曜日までに返すよ','金曜までに返すね','金曜までに返す'],
    other:['その漫画、続きは来週届くよ。','Say you’ll return it next week.','来週返すね','来週返す','来週返すよ','来週返します'],
    sceneTurn:['辞書、今は使ってないよ。','Ask if you can borrow the dictionary.','辞書を借りてもいい','辞書借りてもいい','辞書を借りてもいいかな','辞書を借りていい','辞書を借りてもいいですか'],
    recall:['その本、木曜の授業で使うんだ。','Promise to return it by Wednesday.','水曜日までに返す','水曜日までに返すね','水曜日までに返すよ','水曜までに返すね','水曜までに返す'],
    goals:['辞書を借りてよいか聞いてください。','水曜日を期限にして、本を返すと約束してください。'],
  }),
  chapter({
    id:'pens', title:'Pick up supplies', arc:2, after:'books',
    model:'赤い ペン focus 欲しい', gloss:'I want a red pen.', literalGloss:'Red · pen-[subject] · want.', grammarTopic:'particles',
    focus:'鉛筆 消しゴム 付箋 必要 欲しい 赤い 青い 黒い 白い 紙 買って 文房具 文房具屋 定規 封筒 以外',
    tip:'Use が with 欲しい for an object you want. When asking someone to buy that object, mark it with を before 買って.',
    contrast:[/をほしい|をひつよう/, 'This sentence describes a want or need. Use が before 欲しい or 必要.'],
    listen:['青いペンなら、まだ一本ある。','Which color is still available?','青','赤','黒'],
    choosePrompt:['文房具屋にいるけど、何かいる？','Say you need a pencil or an eraser.'],
    branch0:['鉛筆が必要','鉛筆が欲しい','鉛筆がいる','鉛筆が欲しいな','鉛筆が必要だよ'],
    branch1:['消しゴムが必要','消しゴムが欲しい','消しゴムがいる','消しゴムが欲しいな','消しゴムが必要だよ'],
    follow:['鉛筆ね。ほかには？','Say you want a black pen.','黒いペンが欲しい','黒いペンが欲しいな','黒いペンも欲しい','黒いペンが欲しいよ'],
    other:['消しゴムね。紙は？','Ask them to buy white paper.','白い紙を買って','白い紙を買ってね','白い紙も買って','白い紙を買ってきて'],
    sceneTurn:['付箋、何色にする？','Say you want blue sticky notes.','青い付箋が欲しい','青い付箋が欲しいな','青いのが欲しい','青い付箋がいい'],
    recall:['ノート以外に何がいる？','Ask for a red pen using 買って.','赤いペンを買って','赤いペンも買って','赤いペンを買ってね','赤いペンを買ってきて'],
    goals:['青い付箋が必要だと、欲しいを使って伝えてください。','「買って」を使って、赤いペンを頼んでください。'],
  }),
  chapter({
    id:'charge', title:'Find a charger', arc:2, after:'pens',
    model:'電池 focus 切れそう', gloss:'My battery is about to die.', literalGloss:'Battery-[subject] · about-to-run-out.', grammarTopic:'conjugation',
    focus:'電池 切れそう 充電器 充電 使ってもいい 長い 短い 終わったら 探してる 残量 電源 急ぎ 接続',
    tip:'Remove る from 切れる and add そう to describe what looks imminent. 「切れそう」 gives you a reason to ask for a charger.',
    contrast:[/きれるそう|きれたそう/, 'A complete verb before そう can report hearsay. For an imminent event use the stem 切れ and add そう.'],
    listen:['充電器は机の上。ケーブルは鞄の中。','Where is the cable?','鞄の中','机の上','机の下'],
    choosePrompt:['何を探してるの？','Ask to borrow a charger or a cable.'],
    branch0:['充電器を借りてもいい','充電器を貸して','充電器貸して','充電器借りてもいい','充電器を借りていい'],
    branch1:['ケーブルを借りてもいい','ケーブルを貸して','ケーブル貸して','ケーブル借りてもいい','ケーブルを借りていい'],
    follow:['充電器ならあるよ。そんなに急ぎ？','Explain that your battery is about to die.','電池が切れそう','電池が切れそうなんだ','電池が切れそうだよ','電池切れそう','もう電池が切れそう'],
    other:['長いのと短いの、どっち？','Pick the long cable.','長いのにする','長いケーブルにする','長いのにするよ','長い方がいい','長いケーブルがいい'],
    sceneTurn:['いつ返してくれる？','Promise to return it once charging finishes.','充電が終わったら返す','充電が終わったら返すね','充電が終わったら返すよ','終わったら返すね','終わったら返す'],
    recall:['こっちの席、コンセントがあるよ。','Ask permission to use the outlet.','コンセントを使ってもいい','コンセント使ってもいい','ここのコンセントを使ってもいい','コンセントを使っていい','コンセントを使ってもいいですか'],
    goals:['充電が済んだら返すと約束してください。','コンセントを使う許可を求めてください。'],
  }),
  chapter({
    id:'laundry', title:'At the laundromat', arc:2, after:'charge',
    model:'洗濯機 focus 空いてる', gloss:'A washing machine is free.', literalGloss:'Washer-[subject] · is-open.', grammarTopic:'conjugation',
    focus:'洗濯 洗濯機 乾燥機 空いてる 空いたら 教えて 右 左 入れて 洗剤 両替 小銭 乾いた 全部',
    tip:'空いてる describes the current state. 空いたら points to the moment a machine becomes available. Use 「教えて」 to ask for an update.',
    contrast:[/あくたら|あいてたらおしえた/, 'For the moment a machine becomes free, use 空いた and add ら. Follow with 教えて to request an update.'],
    listen:['左の乾燥機はまだ動いてる。右のは空いてるよ。','Which dryer is available?','右','左','両方'],
    choosePrompt:['何が空くのを待ってるの？','Say you’re waiting for a washer or dryer.'],
    branch0:['洗濯機を待ってる','洗濯機を待ってるよ','洗濯機を待ってるんだ','洗濯機が空くのを待ってる'],
    branch1:['乾燥機を待ってる','乾燥機を待ってるよ','乾燥機を待ってるんだ','乾燥機が空くのを待ってる'],
    follow:['洗濯機なら右が空いたよ。','Ask to use the machine on the right.','右の洗濯機を使ってもいい','右のを使ってもいい','右の洗濯機を使っていい','右の使っていい'],
    other:['乾燥機なら左が空いたよ。','Ask to use the dryer on the left.','左の乾燥機を使ってもいい','左のを使ってもいい','左の乾燥機を使っていい','左の使っていい'],
    sceneTurn:['洗濯機、まだ全部使ってるよ。','Ask them to tell you when one is free.','空いたら教えて','洗濯機が空いたら教えて','空いたら教えてね','空いたら教えてくれる'],
    recall:['どの乾燥機が使える？','Say the dryer on the right is free.','右の乾燥機が空いてる','右の乾燥機が空いてるよ','右のが空いてる','右が空いてるよ'],
    goals:['空きが出たときに知らせてもらってください。','右の乾燥機が使える状態だと伝えてください。'],
  }),
  chapter({
    id:'tickets', title:'Buy a rail ticket', arc:3, after:'time',
    model:'東京 まで 一枚 お願いします', gloss:'One ticket to Tokyo, please.', literalGloss:'Tokyo · up-to · 1-sheet · please.', grammarTopic:'particles',
    focus:'切符 片道 往復 東京 横浜 京都 大阪 一枚 二枚 お願いします ください まで 券売機 乗車券 運賃 指定席 自由席',
    tip:'まで marks how far you want to go. Tickets are flat objects, so count them with 枚. At a counter, 「一枚お願いします」 is enough when the destination is clear.',
    contrast:[/ひとりまい|ひとつまい|にんください|にんおねがい/, 'Count the tickets with 枚. One is 一枚, two are 二枚. 人 counts the passengers.'],
    listen:['横浜まで往復で二枚お願いします。','How many round-trip tickets are requested?','二枚','一枚','三枚'],
    choosePrompt:['窓口です。どちらまでですか。','Ask politely for a ticket to Tokyo or Kyoto.'],
    branch0:['東京までお願いします','東京まで一枚お願いします','東京まで切符を一枚お願いします','東京まで一枚ください'],
    branch1:['京都までお願いします','京都まで一枚お願いします','京都まで切符を一枚お願いします','京都まで一枚ください'],
    follow:['東京ですね。片道ですか、往復ですか。','Ask for a round trip.','往復でお願いします','往復お願いします','往復で一枚お願いします','往復ください'],
    other:['京都ですね。お帰りの切符も必要ですか。','Ask for one way only.','片道でお願いします','片道だけお願いします','片道でいいです','片道お願いします'],
    sceneTurn:['窓口「どちらまで何枚ですか。」','Request two tickets to Osaka.','大阪まで二枚お願いします','大阪まで二枚ください','大阪まで切符を二枚お願いします','大阪まで切符を二枚ください'],
    recall:['駅員「どちらまでですか。」','Request one ticket to Yokohama.','横浜まで一枚お願いします','横浜まで一枚ください','横浜まで切符を一枚お願いします','横浜まで切符を一枚ください'],
    goals:['大阪までの切符を二枚、丁寧に頼んでください。','横浜までの切符を一枚、丁寧に頼んでください。'],
  }),
  chapter({
    id:'transferTrain', title:'Change trains', arc:3, after:'tickets',
    model:'新宿 at 乗り換えます', gloss:'I’ll change trains at Shinjuku.', literalGloss:'Shinjuku-[at action] · transfer(polite).', grammarTopic:'particles',
    focus:'乗り換え 乗り換えます 乗ります 降ります 急行 各駅停車 次 新宿 渋谷 乗り場 番線 方面 快速 終点',
    tip:'Use で for the station where you change trains. Use に for the service you board. 「新宿で急行に乗り換えます」 carries both pieces of information.',
    contrast:[/(しんじゅく|しぶや|えき)にのりかえ|きゅうこうでのります|かくえきていしゃでのります/, 'Separate the location of the transfer from the train you board. The station takes で, the new service takes に.'],
    listen:['次の駅で各駅停車に乗り換えます。','Which service is the speaker changing to?','各駅停車','急行','特急'],
    choosePrompt:['どちらで乗り換えますか。','Say you’ll transfer at Shinjuku or Shibuya.'],
    branch0:['新宿で乗り換えます','新宿駅で乗り換えます','新宿で乗り換える','新宿駅で乗り換える'],
    branch1:['渋谷で乗り換えます','渋谷駅で乗り換えます','渋谷で乗り換える','渋谷駅で乗り換える'],
    follow:['新宿ですね。次はどの電車に？','Say you’ll board the express.','急行に乗ります','次は急行に乗ります','急行に乗り換えます','急行です'],
    other:['渋谷ですね。そこからは各駅停車ですか。','Confirm that you’ll board the local train.','各駅停車に乗ります','はい各駅停車に乗ります','各駅停車に乗り換えます','はい各駅停車です'],
    sceneTurn:['同僚「どこで降りますか。」','Say you’ll get off at the next station.','次の駅で降ります','次で降ります','次の駅で降りますよ','次の駅で降りる予定です'],
    recall:['同行者「次はどこで何に乗り換えますか。」','Say you’ll transfer to the express at Shibuya.','渋谷で急行に乗り換えます','渋谷駅で急行に乗り換えます','次は渋谷で急行に乗り換えます','渋谷で急行に乗ります'],
    goals:['次の駅で電車を降りる予定だと答えてください。','渋谷で急行に乗り換える予定を丁寧に伝えてください。'],
  }),
  chapter({
    id:'lost', title:'Report a lost item', arc:3, after:'transferTrain',
    model:'電車 to 傘 object 忘れました', gloss:'I left my umbrella on the train.', literalGloss:'Train-[at] · umbrella-[object] · forgot(polite).', grammarTopic:'particles',
    focus:'忘れ物 電車 忘れました 財布 鞄 茶色い 座席 網棚 置きました 携帯電話 駅員 係員 特徴 中身 現金',
    tip:'「電車に傘を忘れました」 gives the place where the item remains. To say where you put it, use the same に with 置きました.',
    contrast:[/でおきました|でんしゃでわすれました|をわすれます$/, 'Mark the spot where you put or left it with に. To report a past loss use 忘れました.'],
    listen:['黒い鞄を網棚に置きました。','Where was the bag placed?','網棚','座席','窓口'],
    choosePrompt:['忘れ物窓口です。何をお忘れですか。','Report leaving a wallet or bag behind.'],
    branch0:['財布を忘れました','電車に財布を忘れました','財布を電車に忘れました','電車の中に財布を忘れました'],
    branch1:['鞄を忘れました','電車に鞄を忘れました','鞄を電車に忘れました','電車の中に鞄を忘れました'],
    follow:['どんなお財布ですか。','Describe a brown wallet.','茶色い財布です','茶色です','茶色の財布です','茶色いお財布です'],
    other:['どんな鞄ですか。','Describe a black bag.','黒い鞄です','黒です','黒の鞄です','黒いバッグです'],
    sceneTurn:['駅員「どちらに置きましたか。」','Say you put it on the seat.','座席に置きました','座席の上に置きました','座席に置いたんです'],
    recall:['係員「どこに何をお忘れですか。」','Report leaving your mobile phone on the train.','電車に携帯電話を忘れました','携帯電話を電車に忘れました','電車にスマホを忘れました','スマホを電車に忘れました','電車に携帯を忘れました'],
    goals:['座席に置いたことを丁寧に説明してください。','電車に携帯電話を忘れたと伝えてください。'],
  }),
  chapter({
    id:'pickup', title:'Arrange a pickup', arc:3, after:'lost',
    model:'tomorrow 受け取り to 伺います', gloss:'I’ll come and pick it up tomorrow.', literalGloss:'Tomorrow · pickup-[purpose] · visit(humble).', grammarTopic:'conjugation',
    focus:'受け取り 伺います 窓口 午前 十時 十一時 身分証明書 学生証 持って行きます でもいいですか 受付 本人確認 営業時間 受け取ります 持参します',
    tip:'伺います humbly describes your own visit. 受け取りに gives its purpose. 「学生証でもいいですか」 asks whether a student ID is acceptable too.',
    contrast:[/うかがってください|いらっしゃいます$/, 'That refers to the other person’s visit. For your own visit to the counter use 伺います.'],
    listen:['明日の午前十一時に窓口に伺います。','When will the caller visit the counter?','午前十一時','午前十時','午後十一時'],
    choosePrompt:['見つかったそうです。今日と明日、どちらに行きますか。','Say you’ll visit today or tomorrow, using 伺います.'],
    branch0:['今日伺います','今日受け取りに伺います','本日伺います','今日窓口に伺います'],
    branch1:['明日伺います','明日受け取りに伺います','明日窓口に伺います'],
    follow:['今日なら、午後は何時にしますか。','Say you’ll come at three this afternoon.','午後三時に伺います','今日の午後三時に伺います','三時に伺います'],
    other:['明日でしたら、午前中はいかがですか。','Say you’ll come at ten in the morning.','午前十時に伺います','明日の午前十時に伺います','十時に伺います'],
    sceneTurn:['窓口「身分証明書をお持ちください。」','Ask if a student ID is acceptable.','学生証でもいいですか','学生証でもよろしいですか','学生証で大丈夫ですか','学生証でいいですか'],
    recall:['受付「受け取りはいつになさいますか。」','Say you’ll come to pick it up at eleven tomorrow morning.','明日の午前十一時に受け取りに伺います','明日午前十一時に受け取りに伺います','明日の午前十一時に伺います','明日午前十一時に伺います'],
    goals:['学生証でよいか、窓口で確認してください。','明日の午前十一時に受け取りに行くと丁寧に伝えてください。'],
  }),
];
