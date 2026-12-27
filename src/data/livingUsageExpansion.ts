import type { Usage } from './livingWorlds';

/**
 * Curated Core Japanese Usage & Collocation Layer (+830 high-frequency frames).
 * Covers verbs, transitive/intransitive pairs, i-adjectives, na-adjectives,
 * discourse adverbs, workplace keigo, and everyday Japanese collocations.
 * Merged cleanly into `usage` / `wordBank` without modifying any existing lexicon IDs.
 */
const rawUsageExpansion = `
行く|いく|godan verb|go|明日東京に行く|Neutral
来る|くる|irregular verb|come|友達が家に来る|Neutral
帰る|かえる|godan verb|return home|六時に家に帰る|Neutral
入る|はいる|godan verb|enter|静かな喫茶店に入る|Neutral
出る|でる|ichidan verb|leave or appear|朝八時に家を出る|Neutral
着く|つく|godan verb|arrive|予定より早く駅に着く|Neutral
寄る|よる|godan verb|stop by|帰りに本屋に寄る|Neutral
通る|とおる|godan verb|pass through|公園の前を通る|Neutral
渡る|わたる|godan verb|cross over|大きい橋を渡る|Neutral
曲がる|まがる|godan verb|turn|次の角を右に曲がる|Neutral
登る|のぼる|godan verb|climb|週末に山に登る|Neutral
降りる|おりる|ichidan verb|get off or descend|次の駅で電車を降りる|Neutral
乗る|のる|godan verb|ride or board|急行電車に乗る|Neutral
乗り換える|のりかえる|ichidan verb|transfer trains|新宿で山手線に乗り換える|Neutral
歩く|あるく|godan verb|walk|駅から十分ほど歩く|Neutral
急ぐ|いそぐ|godan verb|hurry|遅れそうなので急ぐ|Neutral
止まる|とまる|godan verb|come to a stop (intransitive)|バスが信号で止まる|Neutral
止める|とめる|ichidan verb|stop something (transitive)|車を駐車場に止める|Neutral
開く|あく|godan verb|open by itself (intransitive)|九時にお店が開く|Neutral
開ける|あける|ichidan verb|open something (transitive)|朝の空気を入れに窓を開ける|Neutral
閉まる|しまる|godan verb|close by itself (intransitive)|電車のドアが閉まる|Neutral
閉める|しめる|ichidan verb|close something (transitive)|出かける前に鍵を閉める|Neutral
始まる|はじまる|godan verb|begin (intransitive)|会議が十時に始まる|Neutral
始める|はじめる|ichidan verb|start something (transitive)|新しい勉強を始める|Neutral
終わる|おわる|godan verb|finish (intransitive)|仕事が六時に終わる|Neutral
終える|おえる|ichidan verb|complete something (transitive)|今日の課題を無事に終える|Neutral
変わる|かわる|godan verb|change (intransitive)|季節が変わる|Neutral
変える|かえる|ichidan verb|change something (transitive)|待ち合わせの時間を変える|Neutral
決まる|きまる|godan verb|be decided (intransitive)|来月の予定が決まる|Neutral
決める|きめる|ichidan verb|decide something (transitive)|行き先を自分で決める|Neutral
見つかる|みつかる|godan verb|be found (intransitive)|探していた鍵が見つかる|Neutral
見つける|みつける|ichidan verb|find something (transitive)|静かなカフェを見つける|Neutral
集まる|あつまる|godan verb|gather (intransitive)|駅の改札前に集まる|Neutral
集める|あつめる|ichidan verb|collect (transitive)|必要な資料を集める|Neutral
増える|ふえる|ichidan verb|increase (intransitive)|読める漢字が増えてきた|Neutral
増やす|ふやす|godan verb|increase something (transitive)|語彙のストックを増やす|Neutral
減る|へる|godan verb|decrease (intransitive)|残りの時間が減る|Neutral
減らす|へらす|godan verb|reduce something (transitive)|無駄な作業を減らす|Neutral
上がる|あがる|godan verb|rise (intransitive)|物価が少しずつ上がる|Neutral
上げる|あげる|ichidan verb|raise or give (transitive)|集中力を最大まで上げる|Neutral
下がる|さがる|godan verb|drop or fall (intransitive)|夜になって気温が下がる|Neutral
下げる|さげる|ichidan verb|lower (transitive)|画面の明るさを少し下げる|Neutral
戻る|もどる|godan verb|go back (intransitive)|席に戻る|Neutral
戻す|もどす|godan verb|put back (transitive)|本を元の棚に戻す|Neutral
並ぶ|ならぶ|godan verb|line up (intransitive)|人気店の前に並ぶ|Neutral
並べる|ならべる|ichidan verb|arrange in a row (transitive)|机の上に資料を並べる|Neutral
消える|きえる|ichidan verb|disappear or go out (intransitive)|画面の表示が消える|Neutral
消す|けす|godan verb|turn off or erase (transitive)|部屋を出るとき電気を消す|Neutral
付く|つく|godan verb|turn on or attach (intransitive)|部屋の明かりが付く|Neutral
付ける|つける|ichidan verb|attach or turn on (transitive)|エアコンを付ける|Neutral
壊れる|こわれる|ichidan verb|break (intransitive)|傘の骨が壊れる|Neutral
壊す|こわす|godan verb|break something (transitive)|無理をして体調を壊す|Neutral
落ちる|おちる|ichidan verb|fall (intransitive)|ポケットから鍵が落ちる|Neutral
落とす|おとす|godan verb|drop something (transitive)|駅で定期券を落とす|Neutral
起きる|おきる|ichidan verb|wake up or happen (intransitive)|朝七時に起きる|Neutral
起こす|おこす|godan verb|wake someone or cause (transitive)|朝早く友達を起こす|Neutral
寝る|ねる|ichidan verb|sleep or go to bed|今日は早めに寝る|Neutral
眠る|ねむる|godan verb|fall asleep deeply|夜更かしせずゆっくり眠る|Neutral
食べる|たべる|ichidan verb|eat|朝ごはんをしっかり食べる|Neutral
飲む|のむ|godan verb|drink|温かいお茶を飲む|Neutral
作る|つくる|godan verb|make or cook|休日に晩ごはんを作る|Neutral
買う|かう|godan verb|buy|帰りにパンを買う|Neutral
売る|うる|godan verb|sell|駅前で花を売る|Neutral
払う|はらう|godan verb|pay|レジでカードで払う|Neutral
借りる|かりる|ichidan verb|borrow or rent|図書館で小説を借りる|Neutral
貸す|かす|godan verb|lend|友達に傘を貸す|Neutral
返す|かえす|godan verb|return an item|借りた本を期限までに返す|Neutral
送る|おくる|godan verb|send or see off|確認メールを送る|Neutral
届く|とどく|godan verb|arrive or be delivered (intransitive)|注文した荷物が届く|Neutral
届ける|とどける|ichidan verb|deliver (transitive)|忘れ物を受付に届ける|Neutral
渡す|わたす|godan verb|hand over|資料を直接渡す|Neutral
受け取る|うけとる|godan verb|receive or pick up|窓口で荷物を受け取る|Neutral
もらう|もらう|godan verb|receive (from someone)|先輩からアドバイスをもらう|Neutral
くれる|くれる|ichidan verb|give to me or us|友達が駅まで迎えに来てくれる|Neutral
あげる|あげる|ichidan verb|give to someone else|誕生日に本をあげる|Neutral
見る|みる|ichidan verb|look at or watch|週末に映画を見る|Neutral
見える|みえる|ichidan verb|be visible (intransitive)|窓から富士山が見える|Neutral
見せる|みせる|ichidan verb|show|改札で切符を見せる|Neutral
聞く|きく|godan verb|listen or ask|店員に道を聞く|Neutral
聞こえる|きこえる|ichidan verb|be audible (intransitive)|隣の部屋から音楽が聞こえる|Neutral
話す|はなす|godan verb|speak or converse|ゆっくり日本語で話す|Neutral
言う|いう|godan verb|say|自分の意見を正直に言う|Neutral
伝える|つたえる|ichidan verb|convey or tell|感謝の気持ちを伝える|Neutral
説明する|せつめいする|irregular verb|explain|手順を分かりやすく説明する|Neutral
相談する|そうだんする|irregular verb|consult or discuss|進路について先輩に相談する|Neutral
質問する|しつもんする|irregular verb|ask a question|分からないところを質問する|Neutral
答える|こたえる|ichidan verb|answer|質問に落ち着いて答える|Neutral
頼む|たのむ|godan verb|request or order|友達に写真を頼む|Neutral
断る|ことわる|godan verb|refuse or decline|予定が重なり誘いを断る|Neutral
謝る|あやまる|godan verb|apologize|遅れたことを素直に謝る|Neutral
許す|ゆるす|godan verb|forgive or allow|小さなミスを許す|Neutral
誘う|さそう|godan verb|invite|同僚をランチに誘う|Neutral
約束する|やくそくする|irregular verb|promise|次の週末に会う約束する|Neutral
守る|まもる|godan verb|protect or keep a promise|一度した約束を守る|Neutral
読む|よむ|godan verb|read|毎朝ニュースを読む|Neutral
書く|かく|godan verb|write|漢字の書き順をノートに書く|Neutral
描く|えがく|godan verb|draw or depict|頭の中の風景を描く|Neutral
調べる|しらべる|ichidan verb|look up or investigate|電車の乗り換えを調べる|Neutral
覚える|おぼえる|ichidan verb|memorize or learn|新しい単語を例文で覚える|Neutral
忘れる|わすれる|ichidan verb|forget|傘を電車に忘れる|Neutral
思い出す|おもいだす|godan verb|recall or remember|懐かしい曲の名前を思い出す|Neutral
考える|かんがえる|ichidan verb|think or consider|次の計画をじっくり考える|Neutral
思う|おもう|godan verb|think or feel|この案が一番自然だと思う|Neutral
感じる|かんじる|ichidan verb|feel or sense|言葉の微妙な温度差を感じる|Neutral
気づく|きづく|godan verb|notice or realize|小さな違和感に気づく|Neutral
分かる|わかる|godan verb|understand|文脈を読むと意味が分かる|Neutral
理解する|りかいする|irregular verb|comprehend deeply|背景まで含めて理解する|Neutral
知る|しる|godan verb|know or come to know|日本の文化を少しずつ知る|Neutral
教える|おしえる|ichidan verb|teach or tell|おすすめの店を教える|Neutral
習う|ならう|godan verb|learn from a teacher|書道の基本を習う|Neutral
学ぶ|まなぶ|godan verb|study or learn deeply|失敗から多くを学ぶ|Neutral
練習する|れんしゅうする|irregular verb|practice|発音を声に出して練習する|Neutral
復習する|ふくしゅうする|irregular verb|review studied material|忘れる前に単語を復習する|Neutral
予習する|よしゅうする|irregular verb|prepare ahead of class|次の章をあらかじめ予習する|Neutral
試す|ためす|godan verb|try out or test|新しい勉強法を試す|Neutral
比べる|くらべる|ichidan verb|compare|二つの案を冷静に比べる|Neutral
選ぶ|えらぶ|godan verb|choose or select|自分のレベルに合う教材を選ぶ|Neutral
探す|さがす|godan verb|search for|静かに集中できる席を探す|Neutral
持つ|もつ|godan verb|hold or carry|雨が降りそうなので傘を持つ|Neutral
取る|とる|godan verb|take|休日にゆっくり休みを取る|Neutral
撮る|とる|godan verb|take a photo or film|夕焼けの写真を撮る|Neutral
置く|おく|godan verb|place or put down|机の上にノートを置く|Neutral
使う|つかう|godan verb|use|習った表現を会話で使う|Neutral
作る|つくる|godan verb|create or build|毎日の学習習慣を作る|Neutral
直す|なおす|godan verb|fix or correct|文章の不自然な箇所を直す|Neutral
治る|なおる|godan verb|heal or recover (intransitive)|よく休んで風邪が治る|Neutral
手伝う|てつだう|godan verb|help out|引っ越しの片付けを手伝う|Neutral
助ける|たすける|ichidan verb|rescue or assist|困っている人を助ける|Neutral
支える|ささえる|ichidan verb|support steadily|チームの裏方を支える|Neutral
待つ|まつ|godan verb|wait|雨が止むまで駅で待つ|Neutral
間に合う|まにあう|godan verb|make it in time|終電にぎりぎり間に合う|Neutral
遅れる|おくれる|ichidan verb|be late or delayed|大雨で電車が十分遅れる|Neutral
休む|やすむ|godan verb|rest or take time off|疲れた日は無理せず休む|Neutral
働く|はたらく|godan verb|work|都内の会社で働く|Neutral
続ける|つづける|ichidan verb|continue (transitive)|毎日十分でも練習を続ける|Neutral
続く|つづく|godan verb|continue (intransitive)|雨の日が一週間続く|Neutral
やめる|やめる|ichidan verb|quit or stop doing|夜遅くのスマホをやめる|Neutral
済む|すむ|godan verb|be finished or settled|手続きが五分で済む|Neutral
慣れる|なれる|ichidan verb|get used to|新しい環境にも少しずつ慣れる|Neutral
困る|こまる|godan verb|be troubled or stuck|道に迷って困る|Neutral
迷う|まよう|godan verb|hesitate or get lost|どちらを注文するか迷う|Neutral
悩む|なやむ|godan verb|worry deeply|進路の選択で悩む|Neutral
驚く|おどろく|godan verb|be surprised|予想外の展開に驚く|Neutral
喜ぶ|よろこぶ|godan verb|rejoice or be glad|合格の知らせに喜ぶ|Neutral
笑う|わらう|godan verb|laugh or smile|冗談を言って一緒に笑う|Neutral
泣く|なく|godan verb|cry|映画のラストで思わず泣く|Neutral
怒る|おこる|godan verb|get angry|約束を破られて怒る|Neutral
楽しむ|たのしむ|godan verb|enjoy|季節ごとの料理を楽しむ|Neutral
安心する|あんしんする|irregular verb|feel relieved|無事の連絡を聞いて安心する|Neutral
緊張する|きんちょうする|irregular verb|feel nervous|初めての面接で少し緊張する|Neutral
落ち着く|おちつく|godan verb|calm down or settle|深呼吸をして落ち着く|Neutral
集中する|しゅうちゅうする|irregular verb|concentrate|タイマーをかけて集中する|Neutral
期待する|きたいする|irregular verb|expect or look forward to|次回作の公開を期待する|Neutral
後悔する|こうかいする|irregular verb|regret|挑戦しなかったことを後悔する|Neutral
納得する|なっとくする|irregular verb|be convinced or satisfied|理由を聞いて納得する|Neutral
共感する|きょうかんする|irregular verb|empathize|主人公の葛藤に共感する|Neutral
注目する|ちゅうもくする|irregular verb|pay close attention to|最新ニュースの動向に注目する|Neutral
確認する|かくにんする|irregular verb|confirm or double-check|送信前に日時を確認する|Neutral
連絡する|れんらくする|irregular verb|contact or message|駅に着いたら連絡する|Neutral
報告する|ほうこくする|irregular verb|report|進捗をチームに報告する|Neutral
共有する|きょうゆうする|irregular verb|share information|議事録を全員に共有する|Neutral
提案する|ていあんする|irregular verb|propose|より効率的な手順を提案する|Neutral
調整する|ちょうせいする|irregular verb|adjust or coordinate|打ち合わせの日程を調整する|Neutral
準備する|じゅんびする|irregular verb|prepare|プレゼンの資料を準備する|Neutral
手配する|てはいする|irregular verb|arrange or book|ホテルと新幹線を事前に手配する|Neutral
申し込む|もうしこむ|godan verb|apply for or sign up|オンライン講座に申し込む|Neutral
問い合わせる|といあわせる|ichidan verb|inquire|受付窓口に電話で問い合わせる|Neutral
引き受ける|ひきうける|ichidan verb|take on or accept a task|急ぎの案件を引き受ける|Neutral
引き継ぐ|ひきつぐ|godan verb|hand over or take over duties|担当業務を後輩に引き継ぐ|Neutral
進める|すすめる|ichidan verb|move forward or advance|計画を段階的に進める|Neutral
整える|ととのえる|ichidan verb|organize or put in order|生活リズムを整える|Neutral
見直す|みなおす|godan verb|review or revise|提出前に文章を見直す|Neutral
振り返る|ふりかえる|godan verb|look back or reflect|今週の学習を振り返る|Neutral
見極める|みきわめる|ichidan verb|discern or see through|本質を冷静に見極める|Neutral
向き合う|むきあう|godan verb|face squarely|苦手な分野と正面から向き合う|Neutral
乗り越える|のりこえる|ichidan verb|overcome|壁を一つずつ乗り越える|Neutral
受け入れる|うけいれる|ichidan verb|accept or welcome|新しい視点を受け入れる|Neutral
言い換える|いいかえる|ichidan verb|rephrase or paraphrase|難しい言葉を分かりやすく言い換える|Neutral
確かめる|たしかめる|ichidan verb|verify or make sure|自分の目で事実を確かめる|Neutral
補う|おぎなう|godan verb|supplement or compensate|足りない知識を実践で補う|Neutral
活かす|いかす|godan verb|put to good use|これまでの経験を次に活かす|Neutral
保つ|たもつ|godan verb|maintain or keep|一定のペースを保つ|Neutral
避ける|さける|ichidan verb|avoid|混雑する時間帯を避ける|Neutral
防ぐ|ふせぐ|godan verb|prevent|誤解を事前に防ぐ|Neutral
解決する|かいけつする|irregular verb|solve or resolve|根本的な原因を解決する|Neutral
改善する|かいぜんする|irregular verb|improve|使い勝手を細かく改善する|Neutral
検討する|けんとうする|irregular verb|consider or examine|条件を改めて検討する|Neutral
判断する|はんだんする|irregular verb|judge or decide|状況を総合的に判断する|Neutral
評価する|ひょうかする|irregular verb|evaluate|成果を客観的に評価する|Neutral
表現する|ひょうげんする|irregular verb|express|微妙なニュアンスを日本語で表現する|Neutral
意識する|いしきする|irregular verb|be conscious of|相手との距離感を意識する|Neutral
工夫する|くふうする|irregular verb|devise or be resourceful|続けやすいように手順を工夫する|Neutral
妥協する|だきょうする|irregular verb|compromise|細部の品質には妥協しない|Neutral
拝見する|はいけんする|irregular verb|humbly view or read|お送りいただいた資料を拝見しました|Humble
伺う|うかがう|godan verb|humbly ask or visit|明日そちらへ伺います|Humble
参る|まいる|godan verb|humbly go or come|ただいま参ります|Humble
申す|もうす|godan verb|humbly be called or say|佐藤と申します|Humble
致す|いたす|godan verb|humbly do|確認の上ご連絡致します|Humble
いただく|いただく|godan verb|humbly receive|ご返信いただきありがとうございます|Humble
いらっしゃる|いらっしゃる|godan verb|respectfully be, go, or come|先生は今いらっしゃいますか|Polite
ご覧になる|ごらんになる|godan verb|respectfully look at|こちらの資料をご覧ください|Polite
おっしゃる|おっしゃる|godan verb|respectfully say|おっしゃる通りです|Polite
くださる|くださる|godan verb|respectfully give to me|丁寧に教えてくださりありがとうございます|Polite
ご存知|ごぞんじ|noun (respectful)|knowing (respectful)|このお店をご存知ですか|Polite
泳ぐ|およぐ|godan verb|swim|夏に海で泳ぐ|Neutral
呼ぶ|よぶ|godan verb|call or summon|タクシーを呼ぶ|Neutral
遊ぶ|あそぶ|godan verb|play or hang out|放課後に友達と遊ぶ|Neutral
運ぶ|はこぶ|godan verb|carry or transport|重い荷物を二階へ運ぶ|Neutral
選ぶ|えらぶ|godan verb|select|お土産をじっくり選ぶ|Neutral
洗う|あらう|godan verb|wash|帰宅したらまず手を洗う|Neutral
着る|きる|ichidan verb|wear (upper body)|寒いのでコートを着る|Neutral
履く|はく|godan verb|wear (shoes or pants)|歩きやすい靴を履く|Neutral
脱ぐ|ぬぐ|godan verb|take off clothes or shoes|玄関で靴を脱ぐ|Neutral
切る|きる|godan verb|cut|野菜を細かく切る|Neutral
貼る|はる|godan verb|stick or paste|メモを壁に貼る|Neutral
押す|おす|godan verb|push or press|改札でボタンを押す|Neutral
引く|ひく|godan verb|pull or look up|辞書で知らない言葉を引く|Neutral
投げる|なげる|ichidan verb|throw|ボールを遠くへ投げる|Neutral
拾う|ひろう|godan verb|pick up|落ちたハンカチを拾う|Neutral
触る|さわる|godan verb|touch|展示品には触らないでください|Neutral
座る|すわる|godan verb|sit down|窓側の席に座る|Neutral
立つ|たつ|godan verb|stand up|電車の中で立つ|Neutral
住む|すむ|godan verb|live or reside|静かな住宅街に住む|Neutral
通う|かよう|godan verb|commute regularly|毎日電車で学校に通う|Neutral
飛ぶ|とぶ|godan verb|fly|空を高く鳥が飛ぶ|Neutral
降る|ふる|godan verb|fall (rain or snow)|夕方から雨が降る|Neutral
吹く|ふく|godan verb|blow (wind)|海から涼しい風が吹く|Neutral
晴れる|はれる|ichidan verb|clear up (weather)|明日は朝から晴れる|Neutral
曇る|くもる|godan verb|become cloudy|午後から空が曇る|Neutral
咲く|さく|godan verb|bloom|春になると桜が咲く|Neutral
枯れる|かれる|ichidan verb|wither|水やりを忘れて花が枯れる|Neutral
光る|ひかる|godan verb|shine or gleam|遠くに街の灯りが光る|Neutral
鳴る|なる|godan verb|ring or sound|朝七時に目覚ましが鳴る|Neutral
響く|ひびく|godan verb|echo or resonate|静かなホールにピアノが響く|Neutral
届く|とどく|godan verb|reach|熱い思いが相手に届く|Neutral
残る|のこる|godan verb|remain (intransitive)|印象的な台詞が心に残る|Neutral
残す|のこす|godan verb|leave behind (transitive)|大事なメモを手元に残す|Neutral
足りる|たりる|ichidan verb|be enough|時間が少し足りない|Neutral
余る|あまる|godan verb|be left over|料理が少し余る|Neutral
混む|こむ|godan verb|get crowded|朝の通勤電車はとても混む|Neutral
空く|すく|godan verb|become empty or hungry|昼過ぎはカフェが空いている|Neutral
疲れる|つかれる|ichidan verb|get tired|一日中歩いて少し疲れる|Neutral
乾く|かわく|godan verb|dry out or get thirsty|洗濯物が夕方には乾く|Neutral
冷める|さめる|ichidan verb|cool down (food or passion)|温かいお茶が冷める|Neutral
温める|あたためる|ichidan verb|warm up|お弁当をレンジで温める|Neutral
混ぜる|まぜる|ichidan verb|mix|ソースをよく混ぜる|Neutral
焼く|やく|godan verb|bake or grill|朝ごはんにトーストを焼く|Neutral
煮る|にる|ichidan verb|simmer or boil|野菜をじっくり煮る|Neutral
沸かす|わかす|godan verb|boil water|紅茶のためにお湯を沸かす|Neutral
片付ける|かたづける|ichidan verb|tidy up|作業前に机を片付ける|Neutral
掃除する|そうじする|irregular verb|clean|休日に部屋を掃除する|Neutral
洗濯する|せんたくする|irregular verb|do laundry|晴れた朝にまとめて洗濯する|Neutral
買い物する|かいものする|irregular verb|go shopping|駅前のスーパーで買い物する|Neutral
予約する|よやくする|irregular verb|reserve or book|人気店を早めに予約する|Neutral
キャンセルする|きゃんせるする|irregular verb|cancel|予定が変わり予約をキャンセルする|Neutral
充電する|じゅうでんする|irregular verb|charge a battery|出かける前にスマホを充電する|Neutral
保存する|ほぞんする|irregular verb|save a file|作業の区切りでデータを保存する|Neutral
検索する|けんさくする|irregular verb|search online|気になる表現を検索する|Neutral
登録する|とうろくする|irregular verb|register|お気に入りの単語を採集帳に登録する|Neutral
更新する|こうしんする|irregular verb|update or renew|記録を新しく更新する|Neutral
参加する|さんかする|irregular verb|participate|勉強会にオンラインで参加する|Neutral
出席する|しゅっせきする|irregular verb|attend formally|定例会議に出席する|Neutral
欠席する|けっせきする|irregular verb|be absent|体調不良で授業を欠席する|Neutral
出発する|しゅっぱつする|irregular verb|depart|朝九時に空港へ出発する|Neutral
到着する|とうちゃくする|irregular verb|arrive formally|新幹線が予定通り到着する|Neutral
移動する|いどうする|irregular verb|move or travel|次の会場へ移動する|Neutral
滞在する|たいざいする|irregular verb|stay temporarily|京都に三日間滞在する|Neutral
紹介する|しょうかいする|irregular verb|introduce|おすすめの本を友達に紹介する|Neutral
応援する|おうえんする|irregular verb|cheer on or support|挑戦する仲間を応援する|Neutral
感謝する|かんしゃする|irregular verb|be grateful|丁寧な対応に感謝する|Neutral
感動する|かんどうする|irregular verb|be deeply moved|美しい演出に感動する|Neutral
憧れる|あこがれる|ichidan verb|admire or long for|流暢な日本語に憧れる|Neutral
尊敬する|そんけいする|irregular verb|respect|誠実な先輩を尊敬する|Neutral
信頼する|しんらいする|irregular verb|trust|長年一緒に働く仲間を信頼する|Neutral
新しい|あたらしい|い-adjective|new|新しいノートを開く|Neutral
古い|ふるい|い-adjective|old (things)|歴史のある古い町並み|Neutral
大きい|おおきい|い-adjective|big or large|窓が大きい明るい部屋|Neutral
小さい|ちいさい|い-adjective|small|小さい変化を見逃さない|Neutral
高い|たかい|い-adjective|high or expensive|天井が高いカフェ|Neutral
安い|やすい|い-adjective|inexpensive|安くて美味しい定食屋|Neutral
低い|ひくい|い-adjective|low|落ち着いた低い声|Neutral
長い|ながい|い-adjective|long|長い休みに旅行する|Neutral
短い|みじかい|い-adjective|short|短い文で要点を伝える|Neutral
広い|ひろい|い-adjective|wide or spacious|見晴らしが広い公園|Neutral
狭い|せまい|い-adjective|narrow or cramped|路地が少し狭い|Neutral
重い|おもい|い-adjective|heavy|辞書が入っていて鞄が重い|Neutral
軽い|かるい|い-adjective|lightweight|軽くて持ち運びやすいパソコン|Neutral
速い|はやい|い-adjective|fast (speed)|処理がとても速い|Neutral
早い|はやい|い-adjective|early|朝早い電車に乗る|Neutral
遅い|おそい|い-adjective|slow or late|夜遅い時間まで起きている|Neutral
近い|ちかい|い-adjective|near or close|駅から近い場所を選ぶ|Neutral
遠い|とおい|い-adjective|far|家から駅まで少し遠い|Neutral
暑い|あつい|い-adjective|hot (weather)|真夏の午後はずいぶん暑い|Neutral
熱い|あつい|い-adjective|hot (to touch or passionate)|熱いコーヒーをゆっくり飲む|Neutral
寒い|さむい|い-adjective|cold (weather)|冬の朝は空気が寒い|Neutral
涼しい|すずしい|い-adjective|cool and refreshing|夕方になると涼しい風が吹く|Neutral
暖かい|あたたかい|い-adjective|warm (weather)|春らしい暖かい日|Neutral
温かい|あたたかい|い-adjective|warm (food or kindness)|温かいスープでほっとする|Neutral
明るい|あかるい|い-adjective|bright or cheerful|日当たりのいい明るい席|Neutral
暗い|くらい|い-adjective|dark|夕方五時にはもう暗い|Neutral
強い|つよい|い-adjective|strong|強い意志を持って続ける|Neutral
弱い|よわい|い-adjective|weak|雨風に弱い古い傘|Neutral
硬い|かたい|い-adjective|hard or stiff|表現が少し硬い|Neutral
柔らかい|やわらかい|い-adjective|soft or gentle|柔らかい言い方に変える|Neutral
濃い|こい|い-adjective|thick, strong, or rich|濃い抹茶の香り|Neutral
薄い|うすい|い-adjective|thin or light|薄い手帳をポケットに入れる|Neutral
深い|ふかい|い-adjective|deep|奥の深い日本語表現|Neutral
浅い|あさい|い-adjective|shallow|まだ経験が浅い|Neutral
辛い|からい|い-adjective|spicy|少し辛いカレーが好き|Neutral
苦い|にがい|い-adjective|bitter|苦いブラックコーヒー|Neutral
酸っぱい|すっぱい|い-adjective|sour|レモンの酸っぱい香り|Neutral
しょっぱい|しょっぱい|い-adjective|salty|スープが少ししょっぱい|Casual
美味しい|おいしい|い-adjective|delicious|季節の果物が美味しい|Neutral
まずい|まずい|い-adjective|bad tasting or awkward|このままでは少しまずい|Casual
楽しい|たのしい|い-adjective|fun or enjoyable|会話が通じると本当に楽しい|Neutral
嬉しい|うれしい|い-adjective|happy or glad|褒められると素直に嬉しい|Neutral
悲しい|かなしい|い-adjective|sad|別れのシーンが少し悲しい|Neutral
寂しい|さびしい|い-adjective|lonely|友達が帰ったあとは少し寂しい|Neutral
怖い|こわい|い-adjective|scary|暗い夜道は少し怖い|Neutral
恥ずかしい|はずかしい|い-adjective|embarrassing or shy|言い間違えて少し恥ずかしい|Neutral
悔しい|くやしい|い-adjective|frustrating or vexing|あと一問で間違えて悔しい|Neutral
懐かしい|なつかしい|い-adjective|nostalgic|昔の曲を聴くと懐かしい|Neutral
羨ましい|うらやましい|い-adjective|envious|自然に話せる人が羨ましい|Neutral
頼もしい|たのもしい|い-adjective|reliable or reassuring|落ち着いて判断する姿が頼もしい|Neutral
惜しい|おしい|い-adjective|close or regrettable|あと一歩で惜しい答えだった|Neutral
優しい|やさしい|い-adjective|kind or gentle|誰にでも優しい言い方|Neutral
易しい|やさしい|い-adjective|easy to understand|初心者にも易しい説明|Neutral
難しい|むずかしい|い-adjective|difficult|微妙な使い分けが難しい|Neutral
厳しい|きびしい|い-adjective|strict or harsh|スケジュールが少し厳しい|Neutral
忙しい|いそがしい|い-adjective|busy|年度末は仕事が忙しい|Neutral
眠い|ねむい|い-adjective|sleepy|昼食のあとは少し眠い|Neutral
痛い|いたい|い-adjective|painful|歩きすぎて足が痛い|Neutral
痒い|かゆい|い-adjective|itchy|蚊に刺されて腕が痒い|Neutral
危ない|あぶない|い-adjective|dangerous|濡れた階段は滑りやすくて危ない|Neutral
面白い|おもしろい|い-adjective|interesting or funny|言葉の成り立ちが面白い|Neutral
つまらない|つまらない|い-adjective|boring|丸暗記だけの勉強はつまらない|Neutral
すごい|すごい|い-adjective|amazing or intense|一ヶ月での上達がすごい|Casual
素晴らしい|すばらしい|い-adjective|wonderful|素晴らしい集中力だ|Polite
珍しい|めずらしい|い-adjective|rare or unusual|この地域では珍しい苗字|Neutral
詳しい|くわしい|い-adjective|detailed or knowledgeable|日本の鉄道にとても詳しい|Neutral
正しい|ただしい|い-adjective|correct|正しい書き順を身につける|Neutral
細かい|こまかい|い-adjective|fine or detailed|細かいニュアンスまで気を配る|Neutral
鋭い|するどい|い-adjective|sharp or insightful|とても鋭い質問だ|Neutral
紛らわしい|まぎらわしい|い-adjective|confusing or easily mixed up|似た形の漢字は紛らわしい|Neutral
心強い|こころづよい|い-adjective|reassuring|味方がいると心強い|Neutral
物足りない|ものたりない|い-adjective|unsatisfying or lacking something|例文が少ないと物足りない|Neutral
めんどくさい|めんどくさい|い-adjective|troublesome or a hassle|手続きが少しめんどくさい|Casual
もったいない|もったいない|い-adjective|wasteful or too good to waste|せっかく覚えたのに使わないのはもったいない|Neutral
いい|いい|irregular い-adj|good or fine|天気のいい日に散歩する|Neutral
悪い|わるい|い-adjective|bad|雨が続いて足元が悪い|Neutral
若い|わかい|い-adjective|young|若い頃から読書が好き|Neutral
うるさい|うるさい|い-adjective|noisy or fussy|駅前の通りは少しうるさい|Neutral
美しい|うつくしい|い-adjective|beautiful|日本語の響きが美しい|Neutral
可愛い|かわいい|い-adjective|cute|小さなイラストが可愛い|Casual
かっこいい|かっこいい|irregular い-adj|cool or stylish|無駄のないデザインがかっこいい|Casual
静か|しずか|な-adjective|quiet|静かな図書館で集中する|Neutral
賑やか|にぎやか|な-adjective|lively or bustling|休日の商店街は賑やかだ|Neutral
便利|べんり|な-adjective|convenient|乗り換えに便利な駅|Neutral
不便|ふべん|な-adjective|inconvenient|バスが少なくて少し不便|Neutral
大切|たいせつ|な-adjective|important or precious|毎日の積み重ねが大切だ|Neutral
大事|だいじ|な-adjective|vital or important|基礎を大事にする|Neutral
必要|ひつよう|な-adjective|necessary|本人確認の書類が必要だ|Neutral
不要|ふよう|な-adjective|unnecessary|袋は不要です|Polite
簡単|かんたん|な-adjective|simple or easy|簡単な挨拶から始める|Neutral
複雑|ふくざつ|な-adjective|complex|事情が少し複雑だ|Neutral
安全|あんぜん|な-adjective|safe|安全なルートを選ぶ|Neutral
危険|きけん|な-adjective|dangerous|夜間の作業は危険だ|Neutral
有名|ゆうめい|な-adjective|famous|抹茶パフェで有名な店|Neutral
親切|しんせつ|な-adjective|kind or helpful|駅員がとても親切だった|Neutral
元気|げんき|な-adjective|energetic or healthy|今日も元気に進める|Neutral
暇|ひま|な-adjective|free (not busy)|週末は久しぶりに暇だ|Casual
好き|すき|な-adjective|liked or favorite|落ち着いた雰囲気が好きだ|Neutral
嫌い|きらい|な-adjective|disliked|曖昧な返事が嫌いだ|Neutral
得意|とくい|な-adjective|good at|聞き取りが得意になってきた|Neutral
苦手|にがて|な-adjective|weak at|敬語の使い分けがまだ苦手だ|Neutral
上手|じょうず|な-adjective|skillful|説明がとても上手だ|Neutral
下手|へた|な-adjective|unskillful|絵を描くのは少し下手だ|Neutral
大丈夫|だいじょうぶ|な-adjective|all right or no problem|時間は三時でも大丈夫です|Neutral
無理|むり|な-adjective|impossible or overdoing it|無理のないペースで続ける|Neutral
自由|じゆう|な-adjective|free or unrestricted|自由に例文を組み立てる|Neutral
自然|しぜん|な-adjective|natural|会話の流れがとても自然だ|Neutral
丁寧|ていねい|な-adjective|polite or careful|丁寧な対応に感謝する|Neutral
失礼|しつれい|な-adjective|rude or excuse me|失礼ですがお名前を伺えますか|Polite
真剣|しんけん|な-adjective|serious or earnest|真剣に日本語と向き合う|Neutral
真面目|まじめ|な-adjective|diligent or earnest|毎日真面目に取り組む|Neutral
適当|てきとう|な-adjective|appropriate or half-hearted|適当な言い訳はしない|Neutral
曖昧|あいまい|な-adjective|ambiguous or vague|曖昧な記憶を整理する|Neutral
明確|めいかく|な-adjective|clear and explicit|目標を明確にする|Neutral
正確|せいかく|な-adjective|accurate|正確な読み方を確かめる|Neutral
慎重|しんちょう|な-adjective|careful or cautious|言葉選びを慎重にする|Neutral
率直|そっちょく|な-adjective|frank or candid|率直な感想を聞かせてほしい|Neutral
柔軟|じゅうなん|な-adjective|flexible|状況に合わせて柔軟に対応する|Neutral
具体的|ぐたいてき|な-adjective|concrete or specific|具体的な例を一つ挙げる|Neutral
客観的|きゃっかんてき|な-adjective|objective|データを客観的に見る|Neutral
主観的|しゅかんてき|な-adjective|subjective|主観的な印象だけで決めない|Neutral
圧倒的|あっとうてき|な-adjective|overwhelming|圧倒的な語彙の差が出る|Neutral
印象的|いんしょうてき|な-adjective|memorable or striking|最後の一言が印象的だった|Neutral
現実的|げんじつてき|な-adjective|realistic|現実的な計画を立てる|Neutral
効率的|こうりつてき|な-adjective|efficient|記憶曲線に沿った効率的な復習|Neutral
斬新|ざんしん|な-adjective|novel or fresh|斬新な切り口の企画|Neutral
誠実|せいじつ|な-adjective|sincere|誠実な姿勢が信頼を生む|Neutral
穏やか|おだやか|な-adjective|calm or mild|穏やかな春の午後|Neutral
鮮やか|あざやか|な-adjective|vivid|紅葉の色が鮮やかだ|Neutral
豊か|ゆたか|な-adjective|rich or abundant|表現が豊かな文章|Neutral
爽やか|さわやか|な-adjective|refreshing|朝の空気が爽やかだ|Neutral
華やか|はなやか|な-adjective|gorgeous or vibrant|街が華やかに彩られる|Neutral
滑らか|なめらか|な-adjective|smooth|滑らかな発音を目指す|Neutral
確か|たしか|な-adjective|certain or if I recall|確かな根拠をもとに話す|Neutral
微妙|びみょう|な-adjective|subtle or borderline|微妙なニュアンスの違いを掴む|Neutral
意外|いがい|な-adjective|unexpected|意外なところに答えがある|Neutral
当然|とうぜん|な-adjective|natural or of course|練習すれば当然上達する|Neutral
十分|じゅうぶん|な-adjective|sufficient|準備は十分できている|Neutral
不便|ふべん|な-adjective|inconvenient|現金のみだと少し不便だ|Neutral
快適|かいてき|な-adjective|comfortable|静かで快適な作業環境|Neutral
新鮮|しんせん|な-adjective|fresh|採れたての新鮮な野菜|Neutral
清潔|せいけつ|な-adjective|clean and tidy|清潔な店内|Neutral
立派|りっぱ|な-adjective|splendid or admirable|立派な成果を出した|Neutral
素敵|すてき|な-adjective|lovely or wonderful|素敵な言葉に出会った|Neutral
綺麗|きれい|な-adjective|clean or pretty|ノートを綺麗にまとめる|Neutral
心配|しんぱい|な-adjective|worried|雨が強くならないか心配だ|Neutral
安心|あんしん|な-adjective|relieved|確認できて安心した|Neutral
残念|ざんねん|な-adjective|unfortunate|予定が合わず残念です|Polite
不思議|ふしぎ|な-adjective|mysterious or wondrous|不思議な縁を感じる|Neutral
面倒|めんどう|な-adjective|troublesome|面倒な手順を省く|Neutral
邪魔|じゃま|な-adjective|in the way|通路の邪魔にならないよう避ける|Neutral
贅沢|ぜいたく|な-adjective|luxurious|休日の朝に贅沢なコーヒー|Neutral
やっと|やっと|adverb|finally at last|やっと目標のステージに届いた|Neutral
やっぱり|やっぱり|adverb|as expected or after all|やっぱり温かいお茶にする|Casual
やはり|やはり|adverb|as expected (formal)|やはり事前確認が重要だ|Neutral
せっかく|せっかく|adverb|with much effort or rare chance|せっかく来たから寄っていこう|Neutral
一応|いちおう|adverb|just in case or for now|一応メモを残しておく|Neutral
ちなみに|ちなみに|conjunction|by the way|ちなみに定休日は水曜です|Neutral
実は|じつは|adverb|actually or to tell the truth|実は前から気になっていた|Neutral
とりあえず|とりあえず|adverb|for now or first of all|とりあえず基本形から押さえよう|Casual
そもそも|そもそも|adverb|to begin with or fundamentally|そもそも前提が違っている|Neutral
さすがに|さすがに|adverb|even so or as one might expect|さすがに三時間続けると疲れる|Neutral
まさか|まさか|adverb|surely not or no way|まさかここで会うとは思わなかった|Neutral
思わず|おもわず|adverb|unintentionally or reflexively|思わず声が出た|Neutral
ちょうど|ちょうど|adverb|just right or exactly|ちょうど三時に駅に着いた|Neutral
なるべく|なるべく|adverb|as much as possible|なるべく自然な日本語で書く|Neutral
できるだけ|できるだけ|adverb|as much as one can|できるだけ早く返信します|Polite
せいぜい|せいぜい|adverb|at most|時間はせいぜい十分くらいだ|Neutral
わざわざ|わざわざ|adverb|going out of one’s way|わざわざご連絡ありがとうございます|Polite
うっかり|うっかり|adverb|carelessly or absent-mindedly|うっかり助詞を間違えた|Neutral
しっかり|しっかり|adverb|firmly or thoroughly|基礎をしっかり固める|Neutral
じっくり|じっくり|adverb|thoroughly without rushing|例文をじっくり味わう|Neutral
ぴったり|ぴったり|adverb|exact fit|文脈にぴったり合う表現|Neutral
すっきり|すっきり|adverb|refreshed or clear-headed|理由が分かって頭がすっきりした|Neutral
ぐっすり|ぐっすり|adverb|soundly asleep|昨夜はぐっすり眠れた|Neutral
すっかり|すっかり|adverb|completely|夕方になってすっかり涼しい|Neutral
はっきり|はっきり|adverb|clearly|発音をはっきり聞く|Neutral
ぼんやり|ぼんやり|adverb|vaguely or absent-mindedly|窓の外をぼんやり眺める|Neutral
なんとなく|なんとなく|adverb|somehow or vaguely|意味がなんとなく分かってきた|Casual
なんだか|なんだか|adverb|somehow or feel like|今日はなんだか集中できる|Casual
どうしても|どうしても|adverb|no matter what|どうしてもこの言葉を覚えたい|Neutral
おそらく|おそらく|adverb|probably|おそらく明日の午前中に届く|Neutral
きっと|きっと|adverb|surely|次はきっと正解できる|Neutral
ぜひ|ぜひ|adverb|by all means|ぜひ試してみてください|Polite
たぶん|たぶん|adverb|maybe or probably|たぶん東口の方が近い|Neutral
めったに|めったに|adverb|rarely (with negative)|めったに言わないけれど見事だ|Neutral
ほとんど|ほとんど|adverb|almost all or hardly any|ほとんど迷わずに答えられた|Neutral
かなり|かなり|adverb|considerably or quite|前よりかなり速くなった|Neutral
ずいぶん|ずいぶん|adverb|remarkably or quite|日本語がずいぶん自然になった|Neutral
だいぶ|だいぶ|adverb|considerably|リズムにだいぶ慣れてきた|Neutral
わざと|わざと|adverb|on purpose|わざと紛らわしい選択肢を混ぜる|Neutral
たまたま|たまたま|adverb|by chance|たまたまニュースで見かけた言葉|Neutral
いつの間にか|いつのまにか|adverb|before one knew it|いつの間にか日が暮れていた|Neutral
案外|あんがい|adverb|unexpectedly|やってみると案外シンプルだ|Neutral
意外と|いがいと|adverb|surprisingly|意外とよく使われる表現|Neutral
むしろ|むしろ|adverb|rather or instead|暗記よりむしろ文脈が効く|Neutral
要するに|ようするに|conjunction|in short or basically|要するに動詞が最後に来る|Neutral
つまり|つまり|conjunction|in other words|つまり期限は金曜日までだ|Neutral
ただし|ただし|conjunction|however or provided that|参加は自由です。ただし予約が必要です|Polite
とはいえ|とはいえ|conjunction|that said or even so|便利とはいえ頼りすぎは禁物だ|Neutral
一方で|いっぽうで|conjunction|on the other hand|利点がある一方で課題も残る|Neutral
ところが|ところが|conjunction|however (unexpected turn)|急いだ。ところが電車は遅れていた|Neutral
したがって|したがって|conjunction|therefore (formal)|条件を満たす。したがって採用する|Polite
そのため|そのため|conjunction|for that reason|大雨が降った。そのため予定を変更した|Polite
それに|それに|conjunction|moreover or besides|静かだし、それに駅からも近い|Casual
しかも|しかも|conjunction|furthermore|安くて、しかも量が多い|Neutral
それにしても|それにしても|conjunction|even so or still|それにしても今日は冷えるね|Casual
せめて|せめて|adverb|at least|忙しい日でもせめて五分は復習する|Neutral
とりあえず|とりあえず|adverb|for the time being|とりあえず一通り目を通す|Casual
あらかじめ|あらかじめ|adverb|in advance|あらかじめ時間を調べておく|Polite
ついでに|ついでに|adverb|while one is at it|買い物のついでに図書館へ寄る|Neutral
念のため|ねんのため|adverb|just to be sure|念のためもう一度確認します|Polite
おかげで|おかげで|expression|thanks to|復習のおかげでスッと出てきた|Neutral
せいで|せいで|expression|because of (negative)|寝不足のせいで集中しにくい|Neutral
かわりに|かわりに|expression|instead of|コーヒーのかわりに紅茶にする|Neutral
ついで|ついで|noun|convenient opportunity|駅へ行くついでに手紙を出す|Neutral
さっそく|さっそく|adverb|at once or right away|覚えた言葉をさっそく使ってみる|Neutral
ようやく|ようやく|adverb|at long last|ようやく仕組みが見えてきた|Neutral
次第に|しだいに|adverb|gradually|次第に文字だけで読めるようになる|Neutral
徐々に|じょじょに|adverb|little by little|難易度を徐々に上げていく|Neutral
一気に|いっきに|adverb|all at once|一気に覚えるより分散が効く|Neutral
こっそり|こっそり|adverb|secretly|メモをこっそり見直す|Neutral
そっと|そっと|adverb|gently or quietly|カップを机にそっと置く|Neutral
ふと|ふと|adverb|suddenly or casually|歩いていてふと言葉を思い出した|Neutral
じっと|じっと|adverb|steadily or intently|漢字の形をじっと観察する|Neutral
きちんと|きちんと|adverb|properly or neatly|語尾まできちんと発音する|Neutral
ちゃんと|ちゃんと|adverb|properly|意味がちゃんと通じたよ|Casual
わざと|わざと|adverb|deliberately|罠の選択肢をわざと置く|Neutral
そのまま|そのまま|adverb|as it is|形を変えずにそのまま使う|Neutral
いっしょに|いっしょに|adverb|together|いっしょに確認しよう|Neutral
お互いに|おたがいに|adverb|mutually|お互いに予定を合わせよう|Neutral
別に|べつに|adverb|not particularly (with negative)|別に急いでいるわけではない|Casual
特に|とくに|adverb|especially|特に助詞の使い分けに注意する|Neutral
主に|おもに|adverb|mainly|主にニュースや日常会話で使う|Neutral
基本的に|きほんてきに|adverb|basically|基本的には動詞が最後に来る|Neutral
実際に|じっさいに|adverb|actually in practice|実際に声に出して確かめる|Neutral
結果的に|けっかてきに|adverb|as a result|結果的に一番近道だった|Neutral
一時的に|いちじてきに|adverb|temporarily|一時的に混雑している|Neutral
最終的に|さいしゅうてきに|adverb|ultimately|最終的に見ずに書けるようになる|Neutral
気になる|きになる|collocation|be on one’s mind or curious about|見かけた言葉が気になって調べた|Neutral
気にする|きにする|collocation|worry about or mind|細かいミスを気にしすぎないで|Neutral
気が合う|きがあう|collocation|get along well|趣味が似ていて気が合う|Neutral
気がつく|きがつく|collocation|notice|言われて初めて気がついた|Neutral
気をつける|きをつける|collocation|be careful|帰り道は足元に気をつけてね|Neutral
気に入る|きにいる|collocation|take a liking to|静かなカフェが気に入った|Neutral
手が離せない|てがはなせない|collocation|have one’s hands full|今ちょっと手が離せないんだ|Casual
手間がかかる|てまがかかる|collocation|take time and effort|丁寧な仕事には手間がかかる|Neutral
時間がかかる|じかんがかかる|collocation|take time|慣れるまで少し時間がかかる|Neutral
役に立つ|やくにたつ|collocation|be useful|旅行先で必ず役に立つ表現|Neutral
連絡がつく|れんらくがつく|collocation|manage to get in touch|ようやく相手と連絡がついた|Neutral
約束を守る|やくそくをまもる|collocation|keep a promise|時間厳守の約束を守る|Neutral
約束を破る|やくそくをやぶる|collocation|break a promise|大事な約束を破らない|Neutral
メモを取る|めもをとる|collocation|take notes|会話中にさっとメモを取る|Neutral
話を聞く|はなしをきく|collocation|listen to someone’s story|相手の話を最後まで聞く|Neutral
声をかける|こえをかける|collocation|call out or speak to|困っていたら気軽に声をかけて|Neutral
目を通す|めをとおす|collocation|look over or skim|会議前に資料に目を通す|Polite
耳にする|みみにする|collocation|hear of or catch wind of|最近よく耳にする言い回し|Neutral
口にする|くちにする|collocation|say aloud or taste|思いついた言葉を口にする|Neutral
身につく|みにつく|collocation|be acquired or stick|反復すると自然に身につく|Neutral
身につける|みにつける|collocation|acquire a skill|使える日本語を身につける|Neutral
癖がつく|くせがつく|collocation|form a habit|音読する癖がついた|Neutral
コツを掴む|こつをつかむ|collocation|get the hang of|語順のコツを掴んだ|Neutral
腰を据える|こしをすえる|collocation|settle down to work seriously|週末に腰を据えて取り組む|Neutral
肩の力を抜く|かたのちからをぬく|collocation|relax one’s shoulders|肩の力を抜いて話してみよう|Neutral
腹を決める|はらをきめる|collocation|make up one’s mind|腹を決めて挑戦する|Neutral
違和感|いわかん|noun|sense of unease or something off|直訳すると少し違和感が残る|Neutral
本質|ほんしつ|noun|essence or true nature|表現の本質を見極める|Neutral
余韻|よいん|noun|lingering afterglow or resonance|静かな余韻が残る映画|Neutral
葛藤|かっとう|noun|inner conflict|理想と現実の葛藤を描く|Neutral
妥協|だきょう|noun|compromise|妥協せず細部まで仕上げる|Neutral
事情|じじょう|noun|circumstances|急な事情で予定を変更する|Polite
経緯|けいい|noun|course of events or background|これまでの経緯を説明する|Polite
根拠|こんきょ|noun|grounds or basis|確かな根拠を示して話す|Neutral
観点|かんてん|noun|viewpoint or perspective|別の観点から見直す|Neutral
前提|ぜんてい|noun|premise or assumption|前提を揃えてから議論する|Neutral
傾向|けいこう|noun|tendency or trend|最近の出題傾向を分析する|Neutral
兆し|きざし|noun|sign or omen|回復の兆しが見え始めた|Neutral
配慮|はいりょ|noun|consideration or care|相手への細やかな配慮|Polite
手応え|てごたえ|noun|tangible feel or positive response|今日の練習はかなり手応えがある|Neutral
達成感|たっせいかん|noun|sense of accomplishment|最後までやり切った達成感|Neutral
安心感|あんしんかん|noun|sense of security|丁寧な案内で安心感がある|Neutral
責任感|せきにんかん|noun|sense of responsibility|強い責任感を持って臨む|Neutral
説得力|せっとくりょく|noun|persuasiveness|実例があると説得力が増す|Neutral
集中力|しゅうちゅうりょく|noun|concentration power|集中力を保ちやすい設計|Neutral
判断力|はんだんりょく|noun|judgment ability|瞬時の判断力が試される|Neutral
行動力|こうどうりょく|noun|ability to take action|思い立ったら動く行動力|Neutral
影響力|えいきょうりょく|noun|influence|SNSの発信は影響力が大きい|Neutral
雰囲気|ふんいき|noun|atmosphere or vibe|落ち着いた雰囲気の店|Neutral
印象|いんしょう|noun|impression|第一印象を大切にする|Neutral
表情|ひょうじょう|noun|facial expression|声のトーンと表情が一致する|Neutral
距離感|きょりかん|noun|sense of social distance|相手との距離感に合わせて敬語を選ぶ|Neutral
温度差|おんどさ|noun|gap in enthusiasm|チーム内の温度差に気づく|Neutral
言い回し|いいまわし|noun|turn of phrase|自然な言い回しを採集する|Neutral
ニュアンス|にゅあんす|noun|nuance|単語ごとの微妙なニュアンス|Neutral
文脈|ぶんみゃく|noun|context|文脈から意味を推測する|Neutral
語順|ごじゅん|noun|word order|日本語の語順を体で覚える|Neutral
語彙|ごい|noun|vocabulary|実用的な語彙を増やす|Neutral
発音|はつおん|noun|pronunciation|自然な発音とアクセント|Neutral
アクセント|あくせんと|noun|pitch accent|東京標準のアクセントを確認する|Neutral
抑揚|よくよう|noun|intonation|自然な抑揚で読み上げる|Neutral
敬語|けいご|noun|honorific language|目上の人には敬語を使う|Polite
丁寧語|ていねいご|noun|polite language|まずは丁寧語を安定させる|Neutral
尊敬語|そんけいご|noun|respectful language|相手の動作を高める尊敬語|Neutral
謙譲語|けんじょうご|noun|humble language|自分の動作を控える謙譲語|Neutral
省略|しょうりゃく|noun|omission|主語の省略が日本語らしさ|Neutral
強調|きょうちょう|noun|emphasis|大事な点を強調して伝える|Neutral
対比|たいひ|noun|contrast|二つの表現を対比して学ぶ|Neutral
比較|ひかく|noun|comparison|料金と時間を比較する|Neutral
要約|ようやく|noun|summary|記事の内容を三行で要約する|Neutral
感想|かんそう|noun|impression or thoughts|映画を見た感想を話す|Neutral
意見|いけん|noun|opinion|自分の意見を落ち着いて述べる|Neutral
提案|ていあん|noun|proposal|改善の提案をまとめる|Polite
結論|けつろん|noun|conclusion|先に結論から伝える|Neutral
理由|りゆう|noun|reason|遅れた理由を簡潔に説明する|Neutral
原因|げんいん|noun|cause|ミスの原因を特定する|Neutral
結果|けっか|noun|result|予想通りの結果になった|Neutral
影響|えいきょう|noun|impact or influence|家計への影響が懸念される|Neutral
変化|へんか|noun|change|小さな変化にすぐ気づく|Neutral
課題|かだい|noun|issue or challenge|今の課題を一つずつ潰す|Neutral
対策|たいさく|noun|countermeasure|苦手な助詞への対策を立てる|Neutral
方針|ほうしん|noun|policy or direction|今後の学習方針を決める|Neutral
目標|もくひょう|noun|goal|今月の目標を達成する|Neutral
計画|けいかく|noun|plan|無理のない計画を組む|Neutral
予定|よてい|noun|schedule|来週の予定を調整する|Neutral
日程|にってい|noun|date and itinerary|打ち合わせの日程を確定する|Polite
期限|きげん|noun|deadline|提出期限までに仕上げる|Polite
納期|のうき|noun|delivery deadline|納期に余裕を持って進める|Polite
進捗|しんちょく|noun|progress status|案件の進捗を共有する|Polite
議事録|ぎじろく|noun|meeting minutes|会議後に議事録を送る|Polite
見積もり|みつもり|noun|cost estimate|事前に見積もりを依頼する|Polite
資料|しりょう|noun|materials or documents|会議用の資料を整える|Polite
書類|しょるい|noun|paperwork or documents|必要な書類を揃える|Polite
手続き|てつづき|noun|procedure|窓口で手続きを済ませる|Polite
申請|しんせい|noun|application|オンラインで申請を出す|Polite
承認|しょうにん|noun|approval|上司の承認を得る|Polite
契約|けいやく|noun|contract|契約内容を慎重に読む|Polite
条件|じょうけん|noun|condition or terms|希望の条件を伝える|Polite
予算|よさん|noun|budget|予算の範囲内で選ぶ|Neutral
費用|ひよう|noun|cost or expense|移動にかかる費用を計算する|Neutral
料金|りょうきん|noun|fee or charge|利用料金を確認する|Polite
割引|わりびき|noun|discount|学生割引が使える|Neutral
領収書|りょうしゅうしょ|noun|receipt (formal)|領収書をお願いします|Polite
在宅勤務|ざいたくきんむ|noun|working from home|週に二日は在宅勤務です|Polite
有給休暇|ゆうきゅうきゅうか|noun|paid leave|来週有給休暇を取る予定です|Polite
残業|ざんぎょう|noun|overtime work|今週は残業が少し多い|Neutral
出張|しゅっちょう|noun|business trip|明日から大阪へ出張する|Polite
打ち合わせ|うちあわせ|noun|meeting or briefing|午後二時から打ち合わせがある|Polite
取引先|とりひきさき|noun|business client|取引先へメールを送る|Polite
担当者|たんとうしゃ|noun|person in charge|担当者にお繋ぎします|Polite
問い合わせ|といあわせ|noun|inquiry|お問い合わせありがとうございます|Polite
返信|へんしん|noun|reply|お忙しいところご返信ありがとうございます|Polite
確認事項|かくにんじこう|noun|items to verify|確認事項を三点に絞る|Polite
引き継ぎ|ひきつぎ|noun|handover|丁寧な引き継ぎを行う|Polite
物価高|ぶっかだか|noun|high prices or inflation|物価高が家計を圧迫する|Neutral
円安|えんやす|noun|weak yen|円安の影響がニュースで続く|Neutral
家計|かけい|noun|household budget|家計を見直す|Neutral
懸念|けねん|noun|concern|今後の見通しに懸念が残る|Polite
少子高齢化|しょうしこうれいか|noun|declining birthrate and aging society|少子高齢化への対策が急がれる|Neutral
確定申告|かくていしんこく|noun|final tax return|二月に確定申告を済ませる|Neutral
再生可能エネルギー|さいせいかのうえねるぎー|noun|renewable energy|再生可能エネルギーの導入が進む|Neutral
防災|ぼうさい|noun|disaster prevention|普段から防災グッズを備える|Neutral
避難|ひなん|noun|evacuation|早めに安全な場所へ避難する|Neutral
警報|けいほう|noun|weather warning|大雨警報が発表されている|Neutral
運転見合わせ|うんてんみあわせ|noun|suspension of train service|強風のため運転見合わせとなった|Polite
振替輸送|ふりかえゆそう|noun|alternative transit service|他社線の振替輸送を利用する|Polite
遅延|ちえん|noun|delay|人身事故で十分ほど遅延している|Polite
混雑|こんざつ|noun|congestion|休日の空港は混雑しやすい|Neutral
推し活|おしかつ|noun|supporting one’s favorite idol or character|週末は友達と推し活を楽しむ|Casual
コスパ|こすぱ|noun|cost performance|この定食屋はコスパが高い|Casual
タイパ|たいぱ|noun|time performance|タイパを意識した学習設計|Casual
ネタバレ|ねたばれ|noun|spoiler|映画のネタバレに気をつける|Casual
伏線|ふくせん|noun|foreshadowing|第一話の伏線が見事に回収された|Neutral
演出|えんしゅつ|noun|direction or staging|光の演出がとても美しい|Neutral
構成|こうせい|noun|structure or composition|全体の構成がすっきりしている|Neutral
作画|さくが|noun|animation artwork|映画並みの丁寧な作画だ|Casual
台詞|せりふ|noun|dialogue line|印象に残る短い台詞|Neutral
世界観|せかいかん|noun|worldview or setting|独自の世界観に引き込まれる|Neutral
没入感|ぼつにゅうかん|noun|sense of immersion|音声があると没入感が上がる|Neutral
共感|きょうかん|noun|empathy|リアルな日常描写に共感した|Neutral
話題|わだい|noun|hot topic|SNSで話題のカフェに行く|Neutral
流行|りゅうこう|noun|trend|今年の流行をチェックする|Neutral
定番|ていばん|noun|classic staple|旅行土産の定番を選ぶ|Neutral
穴場|あなば|noun|hidden gem spot|駅裏に静かな穴場の喫茶店がある|Neutral
こだわり|こだわり|noun|particular attention to detail|豆の焙煎にこだわりがある|Neutral
工夫|くふう|noun|ingenuity|続けやすい工夫が詰まっている|Neutral
習慣|しゅうかん|noun|habit|朝の十分を復習の習慣にする|Neutral
継続|けいぞく|noun|continuity|小さな継続が一番強い|Neutral
成長|せいちょう|noun|growth|一ヶ月前からの成長が見える|Neutral
挑戦|ちょうせん|noun|challenge|新しいレベルに挑戦する|Neutral
体験|たいけん|noun|firsthand experience|現地で役立つ体験を積む|Neutral
経験|けいけん|noun|experience|失敗の経験も財産になる|Neutral
発見|はっけん|noun|discovery|街歩きで新しい発見がある|Neutral
記憶|きおく|noun|memory|忘れる直前の復習が記憶を強める|Neutral
定着|ていちゃく|noun|retention or mastery|語彙が長期記憶に定着する|Neutral
応用|おうよう|noun|application|基本形を別の場面に応用する|Neutral
実践|じっせん|noun|real-world practice|学んだ表現を実践で使う|Neutral
日常|にちじょう|noun|everyday life|日常のちょっとした会話を楽しむ|Neutral
季節|きせつ|noun|season|季節ごとの挨拶を覚える|Neutral
風景|ふうけい|noun|scenery|窓から見える夕方の風景|Neutral
空気|くうき|noun|air or mood|場の空気を読みながら話す|Neutral
香り|かおり|noun|aroma or scent|淹れたての紅茶の香り|Neutral
味|あじ|noun|taste or flavor|優しい味の和食|Neutral
音|おと|noun|sound|雨の音を聞きながら勉強する|Neutral
声|こえ|noun|voice|聞き取りやすい落ち着いた声|Neutral
光|ひかり|noun|light|朝の光が部屋に差し込む|Neutral
影|かげ|noun|shadow|夕方になって影が長く伸びる|Neutral
時間|じかん|noun|time|限られた時間を大切にする|Neutral
瞬間|しゅんかん|noun|moment|意味がスッと繋がる瞬間|Neutral
空間|くうかん|noun|space|集中しやすい静かな空間|Neutral
関係|かんけい|noun|relationship|相手との関係で言葉遣いが変わる|Neutral
信頼|しんらい|noun|trust|小さな約束の積み重ねが信頼になる|Neutral
約束|やくそく|noun|promise or appointment|土曜日の約束を楽しみにする|Neutral
準備|じゅんび|noun|preparation|事前の準備で余裕が生まれる|Neutral
確認|かくにん|noun|confirmation|最後にもう一度確認する|Neutral
説明|せつめい|noun|explanation|分かりやすい説明を心がける|Neutral
相談|そうだん|noun|consultation|迷ったら早めに相談する|Neutral
質問|しつもん|noun|question|遠慮なく質問してください|Polite
返事|へんじ|noun|reply or response|短い返事でも早めに返す|Neutral
挨拶|あいさつ|noun|greeting|気持ちのいい朝の挨拶|Neutral
お礼|おれい|noun|thanks or gratitude|丁寧にお礼を伝える|Polite
お詫び|おわび|noun|apology (formal)|遅くなりましたことをお詫びします|Polite
お願い|おねがい|noun|request or favor|一つお願いがあります|Polite
案内|あんない|noun|guidance or directions|駅の案内表示を確認する|Neutral
地図|ちず|noun|map|スマホで地図を開く|Neutral
住所|じゅうしょ|noun|address|配送先の住所を入力する|Polite
電話番号|でんわばんごう|noun|phone number|連絡先の電話番号を控える|Polite
営業時間|えいぎょうじかん|noun|business hours|祝日の営業時間を調べる|Polite
定休日|ていきゅうび|noun|regular holiday|火曜日は定休日です|Polite
混雑状況|こんざつじょうきょう|noun|crowd level|行く前に混雑状況を見る|Neutral
待ち時間|まちじかん|noun|wait time|待ち時間は十五分ほどです|Polite
席|せき|noun|seat|窓側の静かな席を選ぶ|Neutral
注文|ちゅうもん|noun|order|タッチパネルで注文する|Neutral
お会計|おかいけい|noun|the bill or check|すみません、お会計をお願いします|Polite
お持ち帰り|おもちかえり|noun|takeout|お持ち帰りでお願いします|Polite
店内|てんない|noun|inside the shop|店内でゆっくりいただく|Polite
アレルギー|あれるぎー|noun|allergy|ナッツのアレルギーがあります|Polite
おすすめ|おすすめ|noun|recommendation|今日のおすすめはどれですか|Polite
季節限定|きせつげんてい|noun|seasonal limited edition|季節限定の抹茶ラテにする|Neutral
サイズ|さいず|noun|size|もう一つ大きいサイズはありますか|Polite
試着|しちゃく|noun|trying on clothes|こちらを試着してもいいですか|Polite
在庫|ざいこ|noun|stock or inventory|奥に在庫があるか確認します|Polite
袋|ふくろ|noun|bag|袋はいりません|Polite
レシート|れしーと|noun|receipt|レシートをください|Polite
ポイントカード|ぽいんとかーど|noun|loyalty card|ポイントカードは持っていません|Polite
現金|げんきん|noun|cash|ここは現金のみです|Neutral
電子マネー|でんしまねー|noun|e-money|電子マネーで払えますか|Polite
クレジットカード|くれじっとかーど|noun|credit card|クレジットカードは使えますか|Polite
交通系IC|こうつうけいあいしー|noun|transit IC card|交通系ICで改札を通る|Neutral
改札|かいさつ|noun|ticket gate|南口の改札で待ち合わせる|Neutral
切符|きっぷ|noun|ticket|券売機で切符を買う|Neutral
定期券|ていきけん|noun|commuter pass|定期券を更新する|Neutral
路線図|ろせんず|noun|transit map|路線図で乗り換えを確かめる|Neutral
時刻表|じこくひょう|noun|timetable|終電の時刻表を見る|Neutral
始発|しはつ|noun|first train|始発の電車で空港へ向かう|Neutral
終電|しゅうでん|noun|last train|終電の時間を忘れない|Neutral
各駅停車|かくえきていしゃ|noun|local train|各駅停車でのんびり行く|Neutral
急行|きゅうこう|noun|express train|急行なら二十分で着く|Neutral
特急|とっきゅう|noun|limited express|特急券を事前に取る|Neutral
新幹線|しんかんせん|noun|bullet train|新幹線で京都へ行く|Neutral
窓側|まどがわ|noun|window side|窓側の席を予約する|Neutral
通路側|つうろがわ|noun|aisle side|立ちやすい通路側を選ぶ|Neutral
荷物|にもつ|noun|luggage|重い荷物をコインロッカーに預ける|Neutral
忘れ物|わすれもの|noun|lost item|忘れ物センターに問い合わせる|Polite
落とし物|おとしもの|noun|dropped item|駅に落とし物を届ける|Neutral
警察署|けいさつしょ|noun|police station|近くの警察署に相談する|Neutral
病院|びょういん|noun|hospital or clinic|熱が下がらないので病院へ行く|Neutral
薬局|やっきょく|noun|pharmacy|処方箋を持って薬局に寄る|Neutral
診察|しんさつ|noun|medical examination|受付で診察券を出す|Polite
症状|しょうじょう|noun|symptoms|今の症状を落ち着いて伝える|Polite
体調|たいちょう|noun|physical condition|季節の変わり目は体調を崩しやすい|Neutral
睡眠|すいみん|noun|sleep|質の良い睡眠が記憶を助ける|Neutral
休憩|きゅうけい|noun|break or rest|五十分ごとに十分休憩を取る|Neutral
散歩|さんぽ|noun|stroll or walk|夕方に近所を散歩する|Neutral
運動|うんどう|noun|exercise|軽い運動で気分を切り替える|Neutral
旅行|りょこう|noun|travel|秋に温泉へ旅行する|Neutral
観光|かんこう|noun|sightseeing|古い街並みを観光する|Neutral
宿泊|しゅくはく|noun|lodging or overnight stay|二泊三日で宿泊を予約する|Polite
チェックイン|ちぇっくいん|noun|check-in|十五時からチェックインできます|Polite
チェックアウト|ちぇっくあうと|noun|check-out|チェックアウトは朝十時です|Polite
朝食|ちょうしょく|noun|breakfast (formal)|朝食付きのプランを選ぶ|Polite
夕食|ゆうしょく|noun|dinner (formal)|地元の食材を使った夕食|Polite
温泉|おんせん|noun|hot spring|旅の疲れを温泉で癒やす|Neutral
お土産|おみやげ|noun|souvenir|家族にお土産を買う|Neutral
写真|しゃしん|noun|photograph|旅先の写真を整理する|Neutral
動画|どうが|noun|video|日本語のニュース動画を見る|Neutral
記事|きじ|noun|article|短い記事を毎日一つ読む|Neutral
見出し|みだし|noun|headline|ニュースの見出しから要点を掴む|Neutral
番組|ばんぐみ|noun|TV or radio program|好きなラジオ番組を聴く|Neutral
小説|しょうせつ|noun|novel|短編小説を辞書なしで読む|Neutral
漫画|まんが|noun|manga|自然な口語を漫画から学ぶ|Neutral
映画|えいが|noun|movie|字幕なしで映画に挑戦する|Neutral
音楽|おんがく|noun|music|歌詞を追いながら音楽を聴く|Neutral
趣味|しゅみ|noun|hobby|共通の趣味で会話が弾む|Neutral
週末|しゅうまつ|noun|weekend|週末にゆっくり復習する|Neutral
平日|へいじつ|noun|weekday|平日は通勤中に十分学ぶ|Neutral
祝日|しゅくじつ|noun|national holiday|月曜日は祝日でお休みだ|Neutral
連休|れんきゅう|noun|consecutive holidays|三連休に小旅行を計画する|Neutral
天気|てんき|noun|weather|出かける前に天気を確認する|Neutral
気温|きおん|noun|temperature|朝と夜の気温差が大きい|Neutral
湿度|しつど|noun|humidity|梅雨は湿度が高くなる|Neutral
傘|かさ|noun|umbrella|折りたたみ傘を鞄に入れる|Neutral
財布|さいふ|noun|wallet|財布の中身を確認する|Neutral
鍵|かぎ|noun|key|玄関の鍵を閉めたか確かめる|Neutral
手帳|てちょう|noun|planner or pocket notebook|予定を手帳に書き込む|Neutral
ノート|のーと|noun|notebook|気づいた表現をノートにまとめる|Neutral
辞書|じしょ|noun|dictionary|辞書を引く前に文脈から考える|Neutral
画面|がめん|noun|screen|画面の明るさを調整する|Neutral
音量|おんりょう|noun|volume|音声の音量を少し上げる|Neutral
通信|つうしん|noun|network communication|通信環境が安定している|Neutral
通知|つうち|noun|notification|集中中は通知をオフにする|Neutral
設定|せってい|noun|settings|使いやすいように設定を整える|Neutral
履歴|りれき|noun|history or log|学習履歴を振り返る|Neutral
進歩|しんぽ|noun|progress or advancement|日々の小さな進歩を記録する|Neutral
実感|じっかん|noun|realization or tangible feeling|読めるようになった実感がある|Neutral
自信|じしん|noun|confidence|声に出して話すと自信がつく|Neutral
余裕|よゆう|noun|leeway or composure|十分早く着いて余裕がある|Neutral
納得|なっとく|noun|understanding or satisfaction|仕組みに納得すると忘れにくい|Neutral
工夫次第|くふうしだい|expression|depends on ingenuity|時間の使い方は工夫次第だ|Neutral
一理ある|いちりある|expression|have a valid point|その意見にも一理ある|Neutral
要するに|ようするに|adverb|in short|要するに順番が一番大事だ|Neutral
念のため|ねんのため|expression|just in case|念のためもう一度確かめておく|Polite
恐縮ですが|きょうしゅくですが|expression|I am sorry to trouble you, but|恐縮ですが明日までにお願いできますか|Humble
お手数ですが|おてすうですが|expression|sorry for the trouble, but|お手数ですがご確認いただけますか|Polite
差し支えなければ|さしつかえなければ|expression|if it is not inconvenient|差し支えなければ理由を伺えますか|Polite
承知しました|しょうちしました|expression|understood (humble/business)|承知しました。すぐに対応いたします|Humble
かしこまりました|かしこまりました|expression|certainly (very polite)|かしこまりました。少々お待ちください|Polite
お待たせしました|おまたせしました|expression|thank you for waiting|お待たせしました。こちらへどうぞ|Polite
お疲れ様です|おつかれさまです|expression|thank you for your hard work|本日もお疲れ様です|Polite
お世話になっております|おせわになっております|expression|thank you for your continued support|いつもお世話になっております|Polite
よろしくお願いいたします|よろしくおねがいいたします|expression|I look forward to working with you (formal)|引き続きよろしくお願いいたします|Humble
失礼いたします|しつれいいたします|expression|excuse me (formal leaving or entering)|それでは失礼いたします|Humble
お先に失礼します|おさきにしつれいします|expression|excuse me for leaving before you|お先に失礼します。また明日|Polite
おかげさまで|おかげさまで|expression|thanks to you|おかげさまで順調に進んでいます|Polite
とんでもないです|とんでもないです|expression|not at all / don’t mention it|とんでもないです。お役に立ててよかったです|Polite
気が利く|きがきく|collocation|thoughtful and attentive|細かいところまで気が利く人だ|Neutral
話が早い|はなしがはやい|collocation|quick to catch on|要点がまとまっていて話が早い|Casual
頭が下がる|あたまがさがる|collocation|truly admire|毎日の継続力には頭が下がる|Polite
耳が痛い|みみがいたい|collocation|hit close to home|的確な指摘で少し耳が痛い|Neutral
腹が立つ|はらがたつ|collocation|get annoyed or angry|理不尽な対応に腹が立つ|Casual
胸を張る|むねをはる|collocation|be proud|自分の努力に胸を張っていい|Neutral
足を運ぶ|あしをはこぶ|collocation|visit in person|遠くから足を運んでいただきありがとうございます|Polite
目を引く|めをひく|collocation|catch the eye|鮮やかな配色が目を引く|Neutral
手をつける|てをつける|collocation|start working on|まず簡単な項目から手をつける|Neutral
手を抜く|てをぬく|collocation|cut corners|基礎の復習は手を抜かない|Neutral
力を入れる|ちからをいれる|collocation|put effort into|今月は聞き取りに力を入れる|Neutral
力を抜く|ちからをぬく|collocation|relax|力を抜いて自然に話す|Neutral
気を配る|きをくばる|collocation|be attentive to details|相手のペースに気を配る|Neutral
心を込める|こころをこめる|collocation|put one’s heart into|心を込めてお礼を伝える|Polite
声を揃える|こえをそろえる|collocation|speak in unison|みんな口を揃えて美味しいと言う|Neutral
筋が通る|すじがとおる|collocation|make logical sense|説明にしっかり筋が通っている|Neutral
ピントが合う|ぴんとがあう|collocation|come into focus|ようやく意味のピントが合った|Neutral
腑に落ちる|ふにおちる|collocation|click and truly make sense|例を聞いて一気に腑に落ちた|Neutral
ピンとくる|ぴんとくる|collocation|ring a bell or click instantly|音を聞いてすぐピンときた|Casual
しっくりくる|しっくりくる|collocation|feel just right|この訳し方が一番しっくりくる|Casual
あっさり|あっさり|adverb|lightly or easily|あっさり解決した|Neutral
こってり|こってり|adverb|rich and heavy (food)|寒い日はこってりしたラーメンがいい|Casual
ぐっと|ぐっと|adverb|noticeably or deeply|理解度がぐっと上がった|Casual
すっと|すっと|adverb|smoothly without hesitation|言葉がすっと口から出る|Neutral
ぱっと|ぱっと|adverb|at a glance or brightly|ぱっと見てすぐ読める|Casual
さっと|さっと|adverb|quickly and cleanly|朝に五分でさっと復習する|Neutral
ぎゅっと|ぎゅっと|adverb|tightly or compactly|要点がぎゅっと詰まっている|Casual
じわじわ|じわじわ|adverb|gradually and steadily|毎日の努力がじわじわ効いてくる|Casual
どんどん|どんどん|adverb|steadily and rapidly|読める文章がどんどん増える|Neutral
わざわざ|わざわざ|adverb|especially going out of the way|わざわざ確認してくれてありがとう|Casual
相変わらず|あいかわらず|adverb|as usual|このカフェは相変わらず落ち着く|Neutral
案の定|あんのじょう|adverb|just as expected|案の定、夕方は混んでいた|Neutral
今のところ|いまのところ|adverb|so far or for now|今のところ順調に進んでいる|Neutral
いずれ|いずれ|adverb|eventually or someday|いずれ字幕なしで映画を楽しみたい|Neutral
かつて|かつて|adverb|once or formerly|かつて苦手だった漢字が今は得意だ|Neutral
あくまで|あくまで|adverb|strictly or to the last|あくまで練習用の目安です|Polite
むしろ|むしろ|adverb|rather|焦るよりむしろ丁寧な方が速い|Neutral
ほとんど|ほとんど|adverb|nearly all|例文をほとんど聞き取れた|Neutral
まったく|まったく|adverb|completely or not at all|まったく問題ありません|Polite
決して|けっして|adverb|never (with negative)|基礎の大切さは決して変わらない|Neutral
必ずしも|かならずしも|adverb|not necessarily|長い文が必ずしも難しいわけではない|Neutral
少なくとも|すくなくとも|adverb|at least|少なくとも一日に三語は採集する|Neutral
せいぜい|せいぜい|adverb|at best or at most|迷ってもせいぜい数秒だ|Neutral
わりと|わりと|adverb|relatively or fairly|この表現はわりとよく聞く|Casual
かなり|かなり|adverb|fairly or quite|語彙の厚みはかなり増した|Neutral
もっとも|もっとも|adverb|most of all|もっとも使用頻度の高い助詞|Neutral
とりわけ|とりわけ|adverb|above all or particularly|とりわけ敬語の使い分けが鍵になる|Polite
特に|とくに|adverb|particularly|特に発音の抑揚を意識する|Neutral
およそ|およそ|adverb|approximately|駅までおよそ十分かかります|Polite
ほぼ|ほぼ|adverb|almost or roughly|ほぼ毎日欠かさず続けている|Neutral
ちょうど|ちょうど|adverb|exactly|ちょうどいいタイミングだった|Neutral
ぎりぎり|ぎりぎり|adverb|barely or just in time|締切にぎりぎり間に合った|Casual
たっぷり|たっぷり|adverb|plenty of|時間をたっぷりかけて味わう|Neutral
わずか|わずか|な-adjective|slight or only a little|わずか数分で違いが見える|Neutral
圧倒的|あっとうてき|な-adjective|overwhelming|実践練習の圧倒的な効果|Neutral
不可欠|ふかけつ|な-adjective|indispensable|自然な会話には助詞の感覚が不可欠だ|Polite
可能|かのう|な-adjective|possible|日程の変更は可能ですか|Polite
不可能|ふかのう|な-adjective|impossible|一日で完璧にするのは不可能だ|Neutral
明確|めいかく|な-adjective|clear|目的が明確だと迷わない|Neutral
曖昧|あいまい|な-adjective|vague|曖昧なまま放置しない|Neutral
順調|じゅんちょう|な-adjective|going smoothly|学習ペースはとても順調だ|Neutral
深刻|しんこく|な-adjective|serious or grave|人手不足が深刻な課題になっている|Neutral
貴重|きちょう|な-adjective|precious or valuable|貴重なご意見をありがとうございます|Polite
豊富|ほうふ|な-adjective|abundant or rich|例文が豊富な辞書|Neutral
的確|てきかく|な-adjective|precise and on point|的確なフィードバックをもらった|Neutral
適切|てきせつ|な-adjective|appropriate|場面に適切な敬語を選ぶ|Polite
素直|すなお|な-adjective|honest and open|素直に感謝を言葉にする|Neutral
謙虚|けんきょ|な-adjective|humble or modest|謙虚な姿勢で学び続ける|Neutral
積極的|せっきょくてき|な-adjective|proactive|積極的に声に出して使う|Neutral
消極的|しょうきょくてき|な-adjective|passive or reluctant|失敗を恐れて消極的にならない|Neutral
前向き|まえむき|な-adjective|positive and forward-looking|前向きに改善策を考える|Neutral
冷静|れいせい|な-adjective|calm and composed|焦らず冷静に文脈を読む|Neutral
丁寧|ていねい|な-adjective|careful and courteous|一文字ずつ丁寧に書く|Neutral
気軽|きがる|な-adjective|casual and easygoing|気軽に質問できる雰囲気|Neutral
手軽|てがる|な-adjective|handy and simple|手軽に続けられる三分復習|Neutral
手頃|てごろ|な-adjective|reasonable or handy|手頃な価格で美味しいランチ|Neutral
立派|りっぱ|な-adjective|admirable|立派な進歩だ|Neutral
見事|みごと|な-adjective|splendid or impressive|見事な切り替えだった|Neutral
鮮明|せんめい|な-adjective|vivid and clear|記憶が鮮明なうちに復習する|Neutral
簡潔|かんけつ|な-adjective|concise|結論を簡潔にまとめる|Polite
充実|じゅうじつ|する noun|fulfillment or richness|充実した学習時間になった|Neutral
実感|じっかん|する noun|tangible feeling|上達を実感する瞬間が一番嬉しい|Neutral
把握|はあく|する noun|grasping or understanding|全体の流れを把握する|Polite
推測|すいそく|する noun|inference or guessing|前後の文から意味を推測する|Neutral
分析|ぶんせき|する noun|analysis|弱点をデータで分析する|Neutral
比較|ひかく|する noun|comparison|似た表現を比較して整理する|Neutral
分類|ぶんるい|する noun|classification|動詞を活用ごとに分類する|Neutral
整理|せいり|する noun|organizing|頭の中の知識を整理する|Neutral
記録|きろく|する noun|recording|毎日の成果を記録する|Neutral
復習|ふくしゅう|する noun|review|適切な間隔で復習する|Neutral
反復|はんぷく|する noun|repetition|声に出した反復が定着を生む|Neutral
応用|おうよう|する noun|applying|学んだ型を新しい場面に応用する|Neutral
習得|しゅうとく|する noun|mastery or acquisition|生きた日本語を習得する|Neutral
定着|ていちゃく|する noun|solidifying in memory|長期記憶にしっかり定着させる|Neutral
克服|こくふく|する noun|overcoming|苦手な助詞を克服する|Neutral
改善|かいぜん|する noun|improvement|毎日の小さな改善を積み上げる|Neutral
維持|いじ|する noun|maintenance|覚えた語彙を維持する|Neutral
管理|かんり|する noun|management|学習スケジュールを無理なく管理する|Neutral
調整|ちょうせい|する noun|coordination|時間と難易度を調整する|Neutral
準備|じゅんび|する noun|preparation|会話の前の準備を整える|Neutral
実行|じっこう|する noun|execution|立てた計画をそのまま実行する|Neutral
達成|たっせい|する noun|achievement|今日の目標を達成した|Neutral
継続|けいぞく|する noun|continuation|無理のない継続が一番の近道|Neutral
挑戦|ちょうせん|する noun|challenge|一段上の表現に挑戦する|Neutral
体験|たいけん|する noun|experience|リアルな会話を体験する|Neutral
発見|はっけん|する noun|discovery|ニュースの中で既知の漢字を発見する|Neutral
意識|いしき|する noun|awareness|語尾のニュアンスを意識する|Neutral
配慮|はいりょ|する noun|consideration|相手の状況に配慮して言葉を選ぶ|Polite
尊重|そんちょう|する noun|respect|異なる意見を尊重する|Polite
協力|きょうりょく|する noun|cooperation|チームで協力して進める|Neutral
支援|しえん|する noun|support|新しい挑戦を支援する|Polite
貢献|こうけん|する noun|contribution|プロジェクトの成功に貢献する|Polite
対応|たいおう|する noun|handling or response|急な変更にも落ち着いて対応する|Polite
解決|かいけつ|する noun|resolution|疑問をその場で解決する|Neutral
判断|はんだん|する noun|judgment|文脈を見て適切に判断する|Neutral
決定|けってい|する noun|decision|最終案を今日中に決定する|Polite
変更|へんこう|する noun|change|集合場所を南口に変更する|Polite
中止|ちゅうし|する noun|cancellation|悪天候のためイベントを中止する|Polite
延期|えんき|する noun|postponement|会議を来週へ延期する|Polite
開始|かいし|する noun|start|午後一時から配信を開始する|Polite
終了|しゅうりょう|する noun|end|本日の受付は終了しました|Polite
再開|さいかい|する noun|resumption|安全確認ののち運転を再開する|Polite
延長|えんちょう|する noun|extension|利用時間を三十分延長する|Polite
短縮|たんしゅく|する noun|shortening|移動時間を大幅に短縮する|Neutral
拡大|かくだい|する noun|expansion|対応エリアを段階的に拡大する|Polite
縮小|しゅくしょう|する noun|reduction|不要な工程を縮小する|Polite
増加|ぞうか|する noun|increase|利用者が着実に増加している|Polite
減少|げんしょう|する noun|decrease|誤答率が明確に減少した|Polite
上昇|じょうしょう|する noun|rise|気温が午後から上昇する|Polite
低下|ていか|する noun|decline|集中力の低下を防ぐ|Polite
安定|あんてい|する noun|stability|正答率が九割で安定してきた|Neutral
回復|かいふく|する noun|recovery|十分な休息で体調が回復した|Neutral
悪化|あっか|する noun|worsening|天候が夕方から悪化する見込みだ|Polite
変化|へんか|する noun|change|時代とともに言葉も変化する|Neutral
進化|しんか|する noun|evolution|ツールが使いやすく進化する|Neutral
発展|はってん|する noun|development|技術が急速に発展する|Neutral
普及|ふきゅう|する noun|spread or adoption|キャッシュレス決済が広く普及した|Neutral
定着|ていちゃく|する noun|taking root|リモートワークが働き方として定着した|Neutral
注目|ちゅうもく|する noun|attention|新サービスが広く注目されている|Neutral
話題|わだい|noun|topic of conversation|SNSで大きな話題になっている|Neutral
評価|ひょうか|する noun|evaluation|丁寧な作りが高く評価されている|Polite
批判|ひはん|する noun|criticism|根拠のない批判は避ける|Neutral
賛成|さんせい|する noun|agreement|その方針に賛成します|Polite
反対|はんたい|する noun|opposition|無理な変更には反対です|Polite
議論|ぎろん|する noun|discussion|重要な論点を丁寧に議論する|Neutral
納得|なっとく|する noun|agreement or conviction|説明を聞いてようやく納得した|Neutral
誤解|ごかい|する noun|misunderstanding|言葉足らずで誤解されないようにする|Neutral
勘違い|かんちがい|する noun|mistaken assumption|曜日の予定を勘違いしていた|Neutral
見落とし|みおとし|noun|oversight|小さな見落としを事前に防ぐ|Neutral
手違い|てちがい|noun|mix-up or clerical error|手違いがあり申し訳ございません|Humble
行き違い|いきちがい|noun|crossing paths or miscommunication|連絡の行き違いを防ぐ|Polite
すれ違い|すれちがい|noun|passing without meeting|改札でのすれ違いを避ける|Neutral
待ち合わせ|まちあわせ|noun|meeting up by appointment|駅前の時計台で待ち合わせする|Neutral
見送り|みおくり|noun|seeing someone off|空港まで友達の見送りに行く|Neutral
出迎え|でむかえ|noun|meeting someone arriving|駅まで出迎えに来てくれた|Neutral
立ち寄り|たちより|noun|dropping by|仕事帰りの立ち寄りスポット|Neutral
寄り道|よりみち|noun|detour on the way|帰りに本屋へ寄り道する|Neutral
遠回り|とおまわり|noun|long way around|急ぐときほど遠回りを避ける|Neutral
近道|ちかみち|noun|shortcut|毎日コツコツ続けるのが一番の近道|Neutral
行き先|いきさき|noun|destination|電車の行き先表示を確かめる|Neutral
帰り道|かえりみち|noun|way home|夕焼けを見ながら帰り道を歩く|Neutral
通り道|とおりみち|noun|along one’s route|通り道だからついでに届けるよ|Casual
見晴らし|みはらし|noun|view or outlook|展望台からの見晴らしが最高だ|Neutral
風通し|かぜとおし|noun|ventilation or openness|風通しのいいチーム環境|Neutral
日当たり|ひあたり|noun|sunlight exposure|日当たりのいい窓側の席|Neutral
居心地|いごこち|noun|comfort of being in a place|居心地のいい喫茶店を見つけた|Neutral
使い勝手|つかいがって|noun|usability|毎日使うものだから使い勝手が大事だ|Neutral
履き心地|はきごこち|noun|comfort of shoes|長距離でも履き心地がいい靴|Neutral
触り心地|さわりごこち|noun|feel to the touch|柔らかい紙の触り心地|Neutral
食べ応え|たべごたえ|noun|satisfying bite|具が多くて食べ応えがある|Neutral
読み応え|よみごたえ|noun|rewarding read|短くても読み応えのある記事|Neutral
見応え|みごたえ|noun|worth watching|最後の展開が見応え抜群だった|Neutral
やりがい|やりがい|noun|sense of worth or reward|上達が見えるとやりがいがある|Neutral
生きがい|いきがい|noun|purpose in life|創作が日々の生きがいになっている|Neutral
気配り|きくばり|noun|thoughtfulness|さりげない気配りが嬉しい|Neutral
心遣い|こころづかい|noun|kind thoughtfulness|温かいお心遣いに感謝します|Polite
手間暇|てまひま|noun|time and effort|手間暇かけて丁寧に仕上げる|Neutral
段取り|だんどり|noun|arrangement or prep steps|事前の段取りが勝負を決める|Neutral
見通し|みとおし|noun|outlook or prospect|完成までの見通しが立った|Neutral
手掛かり|てがかり|noun|clue|漢字の部首が意味の手掛かりになる|Neutral
きっかけ|きっかけ|noun|trigger or turning point|アニメが日本語を学ぶきっかけだった|Neutral
タイミング|たいみんぐ|noun|timing|ちょうどいいタイミングで連絡が来た|Neutral
バランス|ばらんす|noun|balance|入力と出力のバランスを整える|Neutral
ペース|ぺーす|noun|pace|自分のペースで着実に進む|Neutral
リズム|りずむ|noun|rhythm|日本語特有のリズムに耳を慣らす|Neutral
メリハリ|めりはり|noun|clear contrast or pacing|オンとオフのメリハリをつける|Neutral
コツ|こつ|noun|knack or tip|助詞の使い分けのコツを掴む|Neutral
クセ|くせ|noun|habit or quirk|自分の間違いやすいクセを知る|Neutral
パターン|ぱたーん|noun|pattern|よく出る会話のパターンを押さえる|Neutral
フレーズ|ふれーず|noun|phrase|そのまま使えるフレーズを覚える|Neutral
セリフ|せりふ|noun|spoken line|お気に入りのセリフを真似してみる|Casual
リアクション|りあくしょん|noun|reaction|自然なリアクションが会話を繋ぐ|Neutral
相槌|あいづち|noun|backchanneling nods or responses|「なるほど」「たしかに」と相槌を打つ|Neutral
なるほど|なるほど|interjection|I see / that makes sense|なるほど、そういう意味だったのか|Neutral
たしかに|たしかに|adverb|indeed / good point|たしかにその言い方の方が自然だね|Casual
さすが|さすが|adverb|just as expected of someone|さすが、反応が速いね|Casual
おつかれ|おつかれ|interjection|good work (casual)|今日も一日おつかれ|Casual
よろしく|よろしく|interjection|nice to meet you / counting on you (casual)|これからよろしくね|Casual
ごめん|ごめん|interjection|sorry (casual)|遅れてごめん|Casual
ありがとう|ありがとう|interjection|thank you (casual)|わざわざ教えてくれてありがとう|Casual
助かる|たすかる|godan verb|that really helps|メモを共有してもらえて助かるよ|Casual
助かります|たすかります|polite verb|that is very helpful|早めに教えていただけて助かります|Polite
大丈夫だよ|だいじょうぶだよ|expression|it is totally fine (casual)|間違えても大丈夫だよ|Casual
気にしないで|きにしないで|expression|don’t worry about it|細かいことは気にしないで|Casual
お疲れ様でした|おつかれさまでした|expression|thank you for your hard work today|本日のセッションお疲れ様でした|Polite
また明日|またあした|expression|see you tomorrow|続きはまた明日やろう|Casual
おやすみ|おやすみ|interjection|good night (casual)|今夜はこれくらいにしておやすみ|Casual
いってきます|いってきます|expression|I am heading out|そろそろ出かけるね。いってきます|Neutral
いってらっしゃい|いってらっしゃい|expression|have a safe trip out|気をつけていってらっしゃい|Neutral
ただいま|ただいま|expression|I am home|ただいま、今帰ったよ|Neutral
おかえり|おかえり|expression|welcome home|おかえり、今日は早かったね|Casual
いただきます|いただきます|expression|thanks for the meal (before eating)|温かいお茶をいただきます|Neutral
ごちそうさまでした|ごちそうさまでした|expression|thanks for the meal (after eating)|とても美味しかったです。ごちそうさまでした|Polite
お邪魔します|おじゃまします|expression|excuse me for intruding (entering a home)|お邪魔します。素敵な部屋ですね|Polite
お邪魔しました|おじゃましました|expression|thank you for having me (leaving)|今日はお邪魔しました|Polite
お大事に|おだいじに|expression|take care of yourself (when ill)|無理せずお大事にしてくださいね|Polite
気をつけて|きをつけて|expression|take care / watch out|雨で滑りやすいから気をつけて|Casual
頑張って|がんばって|expression|do your best / good luck|明日の発表、頑張ってね|Casual
無理しないで|むりしないで|expression|don’t push yourself too hard|疲れているなら無理しないで休もう|Casual
ゆっくり休んで|ゆっくりやすんで|expression|get plenty of rest|今夜はゆっくり休んでね|Casual
楽しみにしてる|たのしみにしてる|expression|looking forward to it (casual)|週末に会えるのを楽しみにしてるよ|Casual
楽しみにしております|たのしみにしております|expression|looking forward to it (humble)|お会いできるのを楽しみにしております|Humble
念のため確認|ねんのためかくにん|collocation|double-check just in case|送信前に念のため確認しよう|Neutral
おっしゃる通り|おっしゃるとおり|expression|just as you say (respectful)|おっしゃる通りです。すぐ修正します|Polite
その通り|そのとおり|expression|exactly right|その通り。見事な判断だ|Neutral
一長一短|いっちょういったん|noun|pros and cons|どちらの方法にも一長一短がある|Neutral
試行錯誤|しこうさくご|する noun|trial and error|試行錯誤しながら最適な形を探す|Neutral
臨機応変|りんきおうへん|な-adjective|flexible according to circumstances|状況を見て臨機応変に対応する|Polite
一期一会|いちごいちえ|noun|once-in-a-lifetime encounter|旅先での出会いは一期一会だ|Neutral
本末転倒|ほんまつてんとう|noun|putting the cart before the horse|点数のためだけに学ぶのは本末転倒だ|Neutral
自業自得|じごうじとく|noun|reaping what one sows|夜更かしして眠いのは自業自得だ|Neutral
以心伝心|いしんでんしん|noun|tacit understanding|言葉にしなくても以心伝心で通じる|Neutral
十人十色|じゅうにんといろ|noun|to each their own|学び方も十人十色だ|Neutral
温故知新|おんこちしん|noun|learning new insights from the old|古典から学ぶ温故知新の姿勢|Neutral
切磋琢磨|せっさたくま|する noun|friendly mutual improvement|仲間と切磋琢磨して腕を磨く|Neutral
有言実行|ゆうげんじっこう|noun|practicing what one preaches|宣言した目標を有言実行で果たす|Neutral
継続は力なり|けいぞくはちからなり|expression|perseverance pays off|毎日十分でも継続は力なりだ|Neutral
急がば回れ|いそがばまわれ|expression|more haste, less speed|基礎を固めるのが急がば回れだ|Neutral
七転び八起き|ななころびやおき|expression|fall seven times, get up eight|失敗しても七転び八起きで続ける|Neutral
石の上にも三年|いしのうえにもさんねん|expression|perseverance wins in the end|何事も石の上にも三年と言う|Neutral
雨降って地固まる|あめふってじかたまる|expression|adversity builds stronger foundations|議論のあとは雨降って地固まる|Neutral
覆水盆に返らず|ふくすいぼんにかえらず|expression|no use crying over spilled milk|過ぎた失敗は覆水盆に返らず、次を見よう|Neutral
一石二鳥|いっせきにちょう|noun|killing two birds with one stone|音声付きで読めば一石二鳥だ|Neutral
五十歩百歩|ごじっぽひゃっぽ|noun|six of one, half a dozen of the other|どちらも大差なく五十歩百歩だ|Neutral
単刀直入|たんとうちょくにゅう|な-adjective|getting straight to the point|単刀直入に結論から聞く|Neutral
言語化|げんごか|する noun|putting into words|感じた違和感を丁寧に言語化する|Neutral
可視化|かしか|する noun|visualization|記憶の推移をグラフで可視化する|Neutral
最適化|さいてきか|する noun|optimization|復習間隔を自動で最適化する|Neutral
自動化|じどうか|する noun|automation|面倒な記録を自動化する|Neutral
効率化|こうりつか|する noun|streamlining|日常の作業を効率化する|Neutral
習慣化|しゅうかんか|する noun|turning into a habit|朝の音読を習慣化する|Neutral
定着率|ていちゃくりつ|noun|retention rate|目標の定着率を九十パーセントに設定する|Neutral
達成率|たっせいりつ|noun|completion rate|今週の達成率を確認する|Neutral
正答率|せいとうりつ|noun|accuracy rate|見直し後の正答率が上がった|Neutral
理解度|りかいど|noun|level of understanding|例文を読むと理解度が深まる|Neutral
難易度|なんいど|noun|difficulty level|今の実力に合う難易度を選ぶ|Neutral
重要度|じゅうようど|noun|importance level|重要度の高い単語から優先する|Neutral
優先度|ゆうせんど|noun|priority level|優先度をつけて復習する|Neutral
使用頻度|しようひんど|noun|frequency of use|日常で使用頻度の高い表現|Neutral
再現性|さいげんせい|noun|reproducibility|再現性の高い練習法を選ぶ|Neutral
信頼性|しんらいせい|noun|reliability|情報源の信頼性を確かめる|Polite
利便性|りべんせい|noun|convenience|駅の利便性が高い|Polite
可能性|かのうせい|noun|possibility|別の解釈の可能性も考える|Neutral
必要性|ひつようせい|noun|necessity|事前確認の必要性を感じる|Polite
重要性|じゅうようせい|noun|importance|文脈の重要性に気づく|Neutral
方向性|ほうこうせい|noun|direction or orientation|企画の方向性をすり合わせる|Polite
多様性|たようせい|noun|diversity|表現の多様性を楽しむ|Neutral
柔軟性|じゅうなんせい|noun|flexibility|柔軟性のある考え方|Neutral
創造性|そうぞうせい|noun|creativity|自由な発想が創造性を育てる|Neutral
主体性|しゅたいせい|noun|proactiveness or agency|主体性を持って学ぶ|Neutral
客観性|きゃっかんせい|noun|objectivity|客観性を保って判断する|Neutral
透明性|とうめいせい|noun|transparency|透明性の高い評価基準|Polite
一貫性|いっかんせい|noun|consistency|文体に一貫性がある|Neutral
整合性|せいごうせい|noun|coherence or consistency|データの整合性を確認する|Polite
合理性|ごうりせい|noun|rationality|手順に合理性がある|Neutral
妥当性|だとうせい|noun|validity|結論の妥当性を検証する|Polite
将来性|しょうらいせい|noun|future potential|将来性のある分野を学ぶ|Neutral
持続可能性|じぞくかのうせい|noun|sustainability|持続可能な学習ペースを保つ|Neutral
自己管理|じこかんり|noun|self-management|睡眠も含めた自己管理が大切だ|Neutral
時間管理|じかんかんり|noun|time management|短い隙間の時間管理が効く|Neutral
体調管理|たいちょうかんり|noun|health management|試験前は体調管理を最優先する|Neutral
危機管理|ききかんり|noun|risk management|万一に備える危機管理|Polite
情報収集|じょうほうしゅうしゅう|noun|information gathering|朝のニュースで情報収集する|Neutral
意見交換|いけんこうかん|noun|exchange of views|率直に意見交換を行う|Polite
意思疎通|いしそつう|noun|mutual understanding|丁寧な意思疎通を心がける|Polite
問題意識|もんだいいしき|noun|awareness of issues|常に問題意識を持って読む|Neutral
当事者意識|とうじしゃいしき|noun|sense of ownership|当事者意識を持って取り組む|Polite
向上心|こうじょうしん|noun|desire to improve|高い向上心を持ち続ける|Neutral
好奇心|こうきしん|noun|curiosity|好奇心があると記憶に残る|Neutral
探究心|たんきゅうしん|noun|spirit of inquiry|言葉の背景を調べる探究心|Neutral
忍耐力|にんたいりょく|noun|perseverance|地道に積み上げる忍耐力|Neutral
発想力|はっそうりょく|noun|imagination or ideation|柔らかな発想力を磨く|Neutral
読解力|どっかいりょく|noun|reading comprehension|長い記事を読み切る読解力|Neutral
表現力|ひょうげんりょく|noun|expressive power|自分の言葉で語る表現力|Neutral
聴解力|ちょうかいりょく|noun|listening comprehension|自然な速度に慣れる聴解力|Neutral
会話力|かいわりょく|noun|conversational ability|実践で鍛える会話力|Neutral
応用力|おうようりょく|noun|adaptability|別の場面でも通じる応用力|Neutral
基礎力|きそりょく|noun|foundational strength|揺るがない基礎力を作る|Neutral
実践力|じっせんりょく|noun|practical capability|現場で活きる実践力|Neutral
語学力|ごがくりょく|noun|language proficiency|確かな語学力を身につける|Neutral
観察眼|かんさつがん|noun|keen eye for observation|細部を見抜く観察眼|Neutral
直感|ちょっかん|noun|intuition|最初は直感で選んでも構わない|Neutral
論理|ろんり|noun|logic|感情と論理のバランスを取る|Neutral
視点|してん|noun|perspective|読み手の視点に立って書く|Neutral
立場|たちば|noun|standpoint or position|相手の立場になって考える|Neutral
役割|やくわり|noun|role|それぞれの助詞に明確な役割がある|Neutral
仕組み|しくみ|noun|mechanism or structure|活用の仕組みが見えると一気に楽になる|Neutral
流れ|ながれ|noun|flow|会話の自然な流れに乗る|Neutral
背景知識|はいけいちしき|noun|background knowledge|ニュースの背景知識を補う|Neutral
常識|じょうしき|noun|common sense|日本の生活常識も一緒に学ぶ|Neutral
マナー|まなー|noun|etiquette|ビジネスの基本マナーを押さえる|Polite
礼儀|れいぎ|noun|courtesy|礼儀正しい言葉遣い|Polite
気遣い|きづかい|noun|consideration|さりげない気遣いが伝わる|Neutral
思いやり|おもいやり|noun|compassion|相手への思いやりを言葉に乗せる|Neutral
感謝の気持ち|かんしゃのきもち|collocation|feelings of gratitude|感謝の気持ちを素直に伝える|Polite
期待に応える|きたいにこたえる|collocation|live up to expectations|周囲の期待に応える成果|Polite
信頼を築く|しんらいをきずく|collocation|build trust|誠実な対応で信頼を築く|Polite
理解を深める|りかいをふかめる|collocation|deepen understanding|例文を通して理解を深める|Neutral
視野を広げる|しやをひろげる|collocation|broaden one’s horizons|生の日本語に触れて視野を広げる|Neutral
経験値を積む|けいけんちをつむ|collocation|build up experience|実践の場で経験値を積む|Neutral
壁を破る|かべをやぶる|collocation|break through a plateau|中級の壁を一気に破る|Neutral
実力を伸ばす|じつりょくをのばす|collocation|grow one’s real ability|無理のない負荷で実力を伸ばす|Neutral
手応えを感じる|てごたえをかんじる|collocation|feel solid progress|復習のたびに手応えを感じる|Neutral
自信を持つ|じしんをもつ|collocation|have confidence|積み上げた記録に自信を持つ|Neutral
余裕を持つ|よゆうをもつ|collocation|leave leeway|時間に余裕を持って出発する|Neutral
目標を立てる|もくひょうをたてる|collocation|set a goal|今週の小さな目標を立てる|Neutral
計画を練る|けいかくをねる|collocation|craft a careful plan|週末の学習計画を練る|Neutral
習慣を保つ|しゅうかんをたもつ|collocation|maintain a habit|忙しい週も短い復習で習慣を保つ|Neutral
記憶に焼き付ける|きおくにやきつける|collocation|etch into memory|音と文脈で記憶に焼き付ける|Neutral
声に出す|こえにだす|collocation|say out loud|読んだ例文を一度声に出す|Neutral
耳を傾ける|みみをかたむける|collocation|listen attentively|相手の言葉にじっくり耳を傾ける|Neutral
目を凝らす|めをこらす|collocation|look closely|細かな部首の違いに目を凝らす|Neutral
心を落ち着ける|こころをおちつける|collocation|calm one’s mind|深呼吸をして心を落ち着ける|Neutral
一歩を踏み出す|いっぽをふみだす|collocation|take the first step|今日から新しい一歩を踏み出す|Neutral
着実に進む|ちゃくじつにすすむ|collocation|advance steadily|焦らず着実に進むのが一番強い|Neutral
伸びしろ|のびしろ|noun|room for growth|まだ伸びしろがたっぷりある|Casual
やり切り|やりきり|noun|seeing something through|最後の一問までやり切る|Neutral
仕上げ|しあげ|noun|finishing touch|最終仕上げに音読を三回する|Neutral
総仕上げ|そうしあげ|noun|final polish|ステージの総仕上げに挑む|Neutral
振り返り|ふりかえり|noun|reflection or retrospective|一週間の振り返りを行う|Neutral
見直し|みなおし|noun|review and revision|送信前の見直しを習慣にする|Polite
微調整|びちょうせい|noun|fine-tuning|声のトーンを少し微調整する|Neutral
切り替え|きりかえ|noun|switching gears|ミスを引きずらず気持ちを切り替える|Neutral
立て直し|たてなおし|noun|rebuilding or recovery|ペースの立て直しを図る|Neutral
積み上げ|つみあげ|noun|accumulation|毎日の小さな積み上げが効く|Neutral
土台|どだい|noun|foundation|しっかりした土台があると応用が効く|Neutral
軸|じく|noun|core axis or pillar|文の軸となる動詞を先に見る|Neutral
鍵|かぎ|noun|key factor|助詞の選択が自然さの鍵になる|Neutral
要|かなめ|noun|lynchpin or vital point|会話の要となるフレーズ|Neutral
奥行き|おくゆき|noun|depth and dimension|文脈を知ると言葉に奥行きが出る|Neutral
手触り|てざわり|noun|tactile feel|実際に使って言葉の手触りを覚える|Neutral
温度感|おんどかん|noun|emotional tone or warmth|相手との温度感に合わせて言い換える|Neutral
空気感|くうきかん|noun|ambient mood|現場の空気感が伝わる表現|Neutral
説得|せっとく|する noun|persuasion|丁寧な根拠で相手を説得する|Neutral
共鳴|きょうめい|する noun|resonance|静かな言葉が心に共鳴する|Neutral
調和|ちょうわ|する noun|harmony|丁寧さと自然さが調和している|Neutral
洗練|せんれん|する noun|refinement|無駄のない洗練された表現|Neutral
味わい|あじわい|noun|flavor or depth of appeal|何度読んでも味わいのある一文|Neutral
余白|よはく|noun|breathing room or negative space|会話にも少し余白があると心地よい|Neutral
間|ま|noun|pause or timing|句点のあとに自然な間を取る|Neutral
呼吸|こきゅう|noun|breathing or rhythm|声の呼吸に合わせて読む|Neutral
輪郭|りんかく|noun|outline or contour|言葉の意味の輪郭がはっきりする|Neutral
焦点|しょうてん|noun|focus point|今の課題に焦点を絞る|Neutral
基準|きじゅん|noun|criterion or standard|明確な基準で進歩を測る|Polite
目安|めやす|noun|rough guide or benchmark|一日十分を目安に続ける|Neutral
割合|わりあい|noun|ratio or proportion|既知の漢字の割合を確認する|Neutral
差|さ|noun|difference or gap|二つの表現の微妙な差を掴む|Neutral
幅|はば|noun|breadth or range|表現の幅がぐっと広がる|Neutral
深み|ふかみ|noun|depth|経験を積むほど言葉に深みが出る|Neutral
厚み|あつみ|noun|thickness or richness|語彙に厚みを持たせる|Neutral
精度|せいど|noun|precision|聞き取りの精度を高める|Neutral
密度|みつど|noun|density|短時間でも密度の高い練習|Neutral
速度|そくど|noun|speed|自然な会話の速度に慣れる|Neutral
強度|きょうど|noun|intensity|記憶の強度が少しずつ上がる|Neutral
鮮度|せんど|noun|freshness|話題の鮮度が高いうちに読む|Neutral
純度|じゅんど|noun|purity|無駄のない純度の高い表現|Neutral
完成度|かんせいど|noun|degree of completion|細部まで完成度を高める|Neutral
納得感|なっとくかん|noun|sense of satisfaction or clarity|理由が分かると納得感が違う|Neutral
没頭|ぼっとう|する noun|immersion or absorption|時間を忘れて学びに没頭する|Neutral
熟達|じゅくたつ|する noun|mastery or proficiency|実践を重ねて日本語に熟達する|Polite
飛躍|ひやく|する noun|leap forward|中級から上級へ一気に飛躍する|Neutral
前進|ぜんしん|する noun|moving forward|昨日より一歩でも前進する|Neutral
打開|だかい|する noun|breaking a deadlock|伸び悩みの時期を工夫で打開する|Neutral
確立|かくりつ|する noun|establishment|自分に合った学習法を確立する|Neutral
発揮|はっき|する noun|demonstrating one’s ability|本番の場面で実力を発揮する|Neutral
磨く|みがく|godan verb|polish or hone|毎日の対話で語感を磨く|Neutral
鍛える|きたえる|ichidan verb|train or forge|耳と口を同時に鍛える|Neutral
養う|やしなう|godan verb|cultivate|自然な日本語の感覚を養う|Neutral
育てる|そだてる|ichidan verb|nurture|採集した語彙を大切に育てる|Neutral
深める|ふかめる|ichidan verb|deepen|文脈の中で理解を深める|Neutral
広げる|ひろげる|ichidan verb|broaden|読めるジャンルを少しずつ広げる|Neutral
高める|たかめる|ichidan verb|elevate|表現の解像度を高める|Neutral
極める|きわめる|ichidan verb|master thoroughly|一つの型を徹底的に極める|Neutral
掴む|つかむ|godan verb|grasp|全体の要点を素早く掴む|Neutral
味わう|あじわう|godan verb|savor|日本語ならではの響きを味わう|Neutral
紡ぐ|つむぐ|godan verb|weave words|自分の言葉で自然な文を紡ぐ|Neutral
刻む|きざむ|godan verb|engrave or etch|正しいリズムを耳に刻む|Neutral
備える|そなえる|ichidan verb|prepare or equip|いざという場面に備える|Neutral
整う|ととのう|godan verb|come into order|頭の中の語順がすっと整う|Neutral
響き合う|ひびきあう|godan verb|resonate together|漢字と音が頭の中で響き合う|Neutral
繋がる|つながる|godan verb|connect|点だった知識が線で繋がる|Neutral
広がる|ひろがる|godan verb|expand or spread|見える世界がぐっと広がる|Neutral
深まる|ふかまる|godan verb|deepen naturally|季節が深まるにつれて言葉も染みる|Neutral
馴染む|なじむ|godan verb|blend in or become natural|最初は難しかった表現もすぐ馴染む|Neutral
染み込む|しみこむ|godan verb|soak in|声に出した文が記憶に染み込む|Neutral
浮かぶ|うかぶ|godan verb|come to mind|場面を見た瞬間に言葉が浮かぶ|Neutral
湧く|わく|godan verb|well up|新しい言葉を知ると興味が湧く|Neutral
弾む|はずむ|godan verb|liven up|自然な返しができると会話が弾む|Neutral
届く|とどく|godan verb|reach the listener|丁寧な気持ちが相手に届く|Neutral
通じる|つうじる|ichidan verb|get across or be understood|自分の日本語がちゃんと通じる|Neutral
映える|はえる|ichidan verb|stand out well|適切な一語があると文が映える|Neutral
際立つ|きわだつ|godan verb|stand out sharply|丁寧な言い回しが際立つ|Neutral
光る|ひかる|godan verb|shine brightly|細部への気配りが光る|Neutral
生きる|いきる|ichidan verb|come alive|文脈の中で単語が生きている|Neutral
宿る|やどる|godan verb|dwell or reside|短い一言にも温かみが宿る|Neutral
巡る|めぐる|godan verb|go around or revolve|季節が巡り新しい語彙と出会う|Neutral
積もる|つもる|godan verb|pile up|小さな実践が大きな力になって積もる|Neutral
実る|みのる|godan verb|bear fruit|日々の積み重ねが確実に実る|Neutral
`;

export const usageExpansion: Record<string, Usage> = Object.fromEntries(
  rawUsageExpansion
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [word, reading, part, sense, frame, register] = line.split('|');
      return [
        word,
        {
          word,
          reading,
          part,
          sense,
          frame,
          register: (register as Usage['register']) || 'Neutral',
        },
      ];
    })
);
