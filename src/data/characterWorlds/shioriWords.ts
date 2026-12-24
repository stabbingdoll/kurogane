/**
 * Shiori (栞) — Character 03 / 30+ (Starter Trio)
 * 500 Curated High-Usage Japanese Words across 5 Daily-Life Pillars:
 *   pc (100) · otaku (100) · tensai (100) · shutin (100) · outing (100)
 *
 * Compact format: word|reading|meaning|pillar|tier
 * Tiers: U = Ultra-Common Daily, C = Common Everyday/Media, S = Subculture/Register
 */
export const SHIORI_WORDS_RAW = `
画面|がめん|PC monitor screen|pc|U
表示|ひょうじ|display output|pc|U
解像度|かいぞうど|screen resolution|pc|C
輝度|きど|monitor brightness|pc|S
電源|でんげん|PC power switch|pc|U
起動|きどう|booting up|pc|U
再起動|さいきどう|system reboot|pc|U
終了|しゅうりょう|shut down / exit|pc|U
強制終了|きょうせいしゅうりょう|force quit|pc|C
動作|どうさ|system operation / performance|pc|U
処理|しょり|CPU processing|pc|U
速度|そくど|processing speed|pc|U
遅延|ちえん|input lag / latency|pc|C
負荷|ふか|system load|pc|C
容量|ようりょう|storage capacity|pc|U
不足|ぶそく|insufficient / running low|pc|U
保存|ほぞん|save file|pc|U
上書き|うわがき|overwrite save|pc|C
読込|よみこみ|loading data|pc|U
書込|かきこみ|writing to disk / posting|pc|C
削除|さくじょ|delete|pc|U
復元|ふくげん|restore backup|pc|C
複製|ふくせい|copy / duplicate|pc|C
整理|せいり|file organization|pc|U
検索|けんさく|search|pc|U
設定|せってい|settings / config|pc|U
環境|かんきょう|PC environment / setup|pc|U
入力|にゅうりょく|keyboard input|pc|U
打鍵|だけん|keystroke typing|pc|S
反応|はんのう|response|pc|U
接続|せつぞく|wired connection|pc|U
配線|はいせん|desk cable routing|pc|C
端子|たんし|cable port / connector|pc|C
機器|きき|hardware device|pc|U
本体|ほんたい|console / PC tower unit|pc|U
部品|ぶひん|PC hardware parts|pc|C
自作|じさく|custom self-built PC|pc|S
冷却|れいきゃく|PC fan cooling|pc|C
静音|せいおん|quiet low-noise fan|pc|S
故障|こしょう|hardware failure|pc|U
不具合|ふぐあい|bug / software glitch|pc|U
修正|しゅうせい|patch / bug fix|pc|U
更新|こうしん|software update|pc|U
対応|たいおう|compatibility / support|pc|U
互換|ごかん|backward compatibility|pc|S
旧型|きゅうがた|older retro hardware model|pc|C
名機|めいき|legendary classic console|pc|S
携帯機|けいたいき|handheld game console|pc|C
据置|すえおき|home tabletop console|pc|S
操作|そうさ|game controls|pc|U
連打|れんだ|button mashing|pc|S
同時押し|どうじおし|simultaneous button press|pc|S
入力受付|にゅうりょくうけつけ|input buffer window|pc|S
音量|おんりょう|audio volume|pc|U
無音|むおん|muted / silent|pc|C
字幕|じまく|subtitles / dialogue box|pc|U
音声|おんせい|character voice acting|pc|U
効果音|こうかおん|sound effects|pc|C
背景|はいけい|background art|pc|U
立ち絵|たちえ|VN character sprite|pc|S
分岐|ぶんき|story route branch|pc|S
選択肢|せんたくし|dialogue choice menu|pc|C
周回|しゅうかい|multiple playthrough loops|pc|S
既読|きどく|already-read text skip|pc|C
未読|みどく|unread route text|pc|C
早送り|はやおくり|fast-forward skip|pc|C
自動送り|じどうおくり|auto-advance mode|pc|S
回想|かいそう|CG / scene replay gallery|pc|S
実績|じっせき|achievement / trophy|pc|C
達成率|たっせいりつ|completion percentage|pc|C
完全攻略|かんぜんこうりゃく|100% completion walkthrough|pc|S
詰み|つみ|softlocked / unwinnable state|pc|S
初見|しょけん|blind first playthrough|pc|S
縛り|しばり|self-imposed challenge run|pc|S
記録更新|きろくこうしん|new personal best record|pc|C
難易度|なんいど|difficulty level|pc|U
最高難度|さいこうなんど|highest nightmare difficulty|pc|C
序盤|じょばん|early game|pc|C
中盤|ちゅうばん|mid game|pc|C
終盤|しゅうばん|late game / endgame|pc|C
伏線|ふくせん|narrative foreshadowing|pc|C
回収|かいしゅう|plot payoff / resolution|pc|C
展開|てんかい|plot development|pc|U
結末|けつまつ|ending / finale|pc|C
真実|しんじつ|true ending truth|pc|U
物語|ものがたり|story / narrative|pc|U
世界観|せかいかん|worldbuilding lore|pc|C
演出|えんしゅつ|direction / staging|pc|C
名作|めいさく|timeless masterpiece|pc|U
隠れ名作|かくれめいさく|hidden cult gem|pc|S
神作|かみさく|god-tier masterpiece|pc|S
駄作|ださく|bad / disappointing game|pc|S
懐古|かいこ|retro nostalgia|pc|S
電子機器|でんしきき|electronic hardware|pc|C
机上|きじょう|on the desktop|pc|C
暗闇|くらやみ|darkened bedroom|pc|C
光量|こうりょう|monitor glow intensity|pc|S
夜間|やかん|nighttime hours|pc|U
長時間|ちょうじかん|long marathon session|pc|U
集中|しゅうしゅう|deep tunnel-vision focus|pc|U
古本|ふるほん|secondhand used book|otaku|U
古書店|こしょてん|used bookstore|otaku|C
中古|ちゅうこ|secondhand / pre-owned|otaku|U
新品|しんぴん|brand new|otaku|U
絶版|ぜっぱん|out of print|otaku|S
初版|しょはん|first printing edition|otaku|S
限定版|げんていばん|limited collector edition|otaku|C
通常版|つうじょうばん|standard edition|otaku|C
特装版|とくそうばん|special deluxe edition|otaku|S
帯付き|おびつき|with original wraparound obi|otaku|S
美品|びひん|mint condition item|otaku|C
傷あり|きずあり|lightly scuffed bargain item|otaku|C
掘り出し物|ほりだしもの|rare bargain find|otaku|C
在庫|ざいこ|store inventory / stock|otaku|U
品切れ|しなぎれ|sold out / out of stock|otaku|U
入荷|にゅうか|new stock arrival|otaku|C
半額|はんがく|half price|otaku|U
値札|ねふだ|price sticker tag|otaku|U
特価|とっか|bargain bin price|otaku|C
棚|たな|packed bookstore shelf|otaku|U
背表紙|せびょうし|book spine|otaku|C
表紙|ひょうし|cover illustration|otaku|U
巻|かん|manga volume|otaku|U
全巻|ぜんかん|complete full set of volumes|otaku|C
続編|ぞくへん|sequel|otaku|U
外伝|がいでん|spin-off side story|otaku|S
原作|げんさく|original source work|otaku|U
漫画|まんが|manga|otaku|U
同人誌|どうじんし|indie doujinshi zine|otaku|S
画集|がしゅう|official artbook|otaku|C
設定資料|せっていしりょう|character design lore book|otaku|S
攻略本|こうりゃくぼん|printed strategy guidebook|otaku|S
雑誌|ざっし|magazine|otaku|U
連載|れんさい|serialized run|otaku|C
完結|かんけつ|completed series|otaku|C
休載|きゅうさい|hiatus|otaku|S
作者|さくしゃ|author / creator|otaku|U
作家|さっか|writer / novelist|otaku|U
絵師|えし|illustrator / artist|otaku|S
作画|さくが|animation / artwork quality|otaku|S
脚本|きゃくほん|script / scenario writing|otaku|C
声優|せいゆう|voice actor|otaku|U
主題歌|しゅだいか|opening theme song|otaku|C
名台詞|めいぜりふ|iconic quote|otaku|C
名場面|めいばめん|unforgettable scene|otaku|C
属性|ぞくせい|character trope / trait|otaku|S
推し|おし|favorite character|otaku|S
沼|ぬま|deep obsession rabbit hole|otaku|S
萌え|もえ|classic otaku affection|otaku|S
尊い|とうとい|precious / transcendent|otaku|S
布教|ふきょう|evangelizing a favorite series|otaku|S
考察|こうさつ|deep lore analysis|otaku|S
感想|かんそう|impressions / review|otaku|U
評価|ひょうか|critical rating|otaku|U
批評|ひひょう|sharp critique|otaku|C
偏愛|へんあい|niche obsessive devotion|otaku|S
趣味|しゅみ|hobby|otaku|U
収集|しゅうしゅう|collecting|otaku|C
保管|ほかん|archival storage|otaku|C
日焼け|ひやけ|sun-yellowed paper edges|otaku|C
本棚|ほんだな|crowded manga shelf|otaku|U
積読|つんどく|towering unread book pile|otaku|S
積みゲー|つみげー|unplayed game backlog|otaku|S
消化|しょうか|working through backlog|otaku|C
古参|こさん|old-school veteran fan|otaku|S
新規|しんき|newcomer fan|otaku|C
流行|りゅうこう|mainstream hype / trend|otaku|U
便乗|びんじょう|bandwagon jumping|otaku|S
にわか|にわか|casual bandwagoner (fake otaku)|otaku|S
本物|ほんもの|the real authentic deal|otaku|U
偽物|にせもの|fake / poser|otaku|U
流行り物|はやりもの|passing trendy fad|otaku|C
大衆|たいしゅう|mainstream masses|otaku|C
一般人|いっぱんじん|ordinary normies|otaku|C
リア充|りあじゅう|extroverted normie living it up|otaku|S
陰気|いんき|gloomy / introverted vibe|otaku|C
喪女|もじょ|unpopular shut-in girl|otaku|S
独り言|ひとりごと|muttering to oneself|otaku|U
早口|はやくち|rapid-fire otaku rambling|otaku|C
熱弁|ねつべん|passionate rapid lecture|otaku|S
専門用語|せんもんようご|niche jargon / terminology|otaku|C
知識|ちしき|encyclopedic knowledge|otaku|U
記憶力|きおくりょく|photographic memory|otaku|U
暗記|あんき|memorizing cold|otaku|U
引用|いんよう|quoting verbatim|otaku|C
出典|しゅってん|exact source citation|otaku|S
詳細|しょうさい|granular detail|otaku|U
解説|かいせつ|detailed explanation|otaku|U
網羅|もうら|exhaustive coverage|otaku|S
探索|たんさく|shelf-by-shelf treasure hunting|otaku|C
戦利品|せんりひん|shopping haul / loot|otaku|S
袋詰め|ふくろづめ|packing into a shop bag|otaku|C
購入|こうにゅう|purchase|otaku|U
節約|せつやく|budgeting / saving money|otaku|U
予算|よさん|tight hobby budget|otaku|U
小遣い|こづかい|allowance / pocket money|otaku|U
価値|かち|true collector value|otaku|U
希少|きしょう|rare / scarce|otaku|C
お宝|おたから|hidden treasure|otaku|U
満足感|まんぞくかん|smug quiet satisfaction|otaku|C
確率|かくりつ|probability|tensai|U
統計|とうけい|statistics|tensai|C
計算|けいさん|calculation|tensai|U
暗算|あんざん|mental arithmetic|tensai|C
演算|えんざん|mathematical operation|tensai|S
数式|すうしき|mathematical formula|tensai|C
公式|こうしき|standard theorem / formula|tensai|U
定理|ていり|mathematical theorem|tensai|C
証明|しょうめい|formal proof|tensai|U
仮説|かせつ|hypothesis|tensai|C
検証|けんしょう|empirical verification|tensai|C
実験|じっけん|experiment|tensai|U
観察|かんさつ|observation|tensai|U
分析|ぶんせき|analytical breakdown|tensai|U
解析|かいせき|deep mathematical analysis|tensai|C
論理|ろんり|logic|tensai|U
合理的|ごうりてき|rational / logical|tensai|C
矛盾|むじゅん|logical contradiction|tensai|C
整合性|せいごうせい|internal consistency|tensai|S
前提|ぜんてい|premise / assumption|tensai|C
条件|じょうけん|condition / constraint|tensai|U
変数|へんすう|variable|tensai|C
定数|ていすう|constant|tensai|S
関数|かんすう|mathematical function|tensai|C
微分|びぶん|differential calculus|tensai|S
積分|せきぶん|integral calculus|tensai|S
行列|ぎょうれつ|matrix (math) / line|tensai|C
座標|ざひょう|coordinates|tensai|C
空間|くうかん|dimensional space|tensai|U
曲線|きょくせん|curve|tensai|C
直線|ちょくせん|straight line|tensai|U
角度|かくど|angle|tensai|U
面積|めんせき|area|tensai|U
体積|たいせき|volume|tensai|C
比率|ひりつ|ratio / proportion|tensai|C
割合|わりあい|percentage / proportion|tensai|U
平均|へいきん|average / mean|tensai|U
分散|ぶんさん|variance|tensai|S
誤差|ごさ|margin of error|tensai|C
近似|きんじ|approximation|tensai|S
極限|きょくげん|mathematical limit|tensai|C
無限|むげん|infinity|tensai|U
有限|ゆうげん|finite|tensai|C
素数|そすう|prime number|tensai|S
整数|せいすう|integer|tensai|C
分数|ぶんすう|fraction|tensai|C
小数|しょうすう|decimal|tensai|C
平方|へいほう|square (math)|tensai|C
指数|しすう|exponent / index|tensai|C
対数|たいすう|logarithm|tensai|S
期待値|きたいち|expected value (EV)|tensai|S
分布|ぶんぷ|probability distribution|tensai|C
偏り|かたより|statistical bias / skew|tensai|C
偶然|ぐうぜん|random chance|tensai|U
必然|ひつぜん|logical inevitability|tensai|C
規則|きそく|underlying rule / pattern|tensai|U
法則|ほうそく|scientific law|tensai|U
原理|げんり|fundamental principle|tensai|C
構造|こうぞう|structural architecture|tensai|U
仕組み|しくみ|mechanism / how it works|tensai|U
物理|ぶつり|physics|tensai|U
化学|かがく|chemistry|tensai|U
科学|かがく|science|tensai|U
数学|すうがく|mathematics|tensai|U
力学|りきがく|mechanics|tensai|S
重力|じゅうりょく|gravity|tensai|U
摩擦|まさつ|friction|tensai|C
質量|しつりょう|mass|tensai|C
密度|みつど|density|tensai|C
波長|はちょう|wavelength|tensai|C
周波数|しゅうはすう|frequency|tensai|S
電磁|でんじ|electromagnetic|tensai|C
回路|かいろ|circuit|tensai|C
信号|しんごう|signal|tensai|U
情報|じょうほう|information|tensai|U
暗号|あんごう|cipher / encryption|tensai|C
解読|かいどく|deciphering / cracking|tensai|C
最適化|さいてきか|optimization|tensai|C
効率|こうりつ|efficiency|tensai|U
非効率|ひこうりつ|inefficient|tensai|C
最短|さいたん|shortest path / optimal route|tensai|U
経路|けいろ|path / trajectory|tensai|C
手順|てじゅん|algorithm / step sequence|tensai|U
予測|よそく|prediction / forecast|tensai|U
推定|すいてい|estimation|tensai|C
結論|けつろん|conclusion|tensai|U
根拠|こんきょ|solid evidence / basis|tensai|U
事実|じじつ|objective fact|tensai|U
正解|せいかい|exact right answer|tensai|U
不正解|ふせいかい|wrong answer|tensai|U
満点|まんてん|perfect 100% score|tensai|U
天才|てんさい|secret genius|tensai|U
秀才|しゅうさい|brilliant scholar|tensai|C
知能|ちのう|intellect|tensai|C
思考|しこう|deep thought|tensai|U
閃き|ひらめき|sudden flash of insight|tensai|C
解法|かいほう|elegant solution method|tensai|S
別解|べっかい|alternative proof method|tensai|S
検算|けんざん|double-checking calculations|tensai|S
計算通り|けいさんどおり|just as calculated|tensai|C
深夜|しんや|deep midnight / 2–3 AM|shutin|U
真夜中|まよなか|dead of night|shutin|U
徹夜|てつや|pulling an all-nighter|shutin|U
夜更かし|よふかし|staying up way too late|shutin|U
昼夜逆転|ちゅうやぎゃくてん|flipped day-night sleep cycle|shutin|S
不眠|ふみん|insomnia|shutin|C
睡眠|すいみん|sleep|shutin|U
睡眠不足|すいみんぶそく|sleep deprivation|shutin|U
寝不足|ねぶそく|groggy from lack of sleep|shutin|U
居眠り|いねむり|dozing off|shutin|U
仮眠|かみん|quick power nap|shutin|C
目覚め|めざめ|waking up|shutin|U
寝癖|ねぐせ|unbrushed shaggy bedhead|shutin|U
隈|くま|dark under-eye circles (kuma)|shutin|S
青白い|あおじろい|pale indoor complexion|shutin|C
疲労|ひろう|exhaustion / fatigue|shutin|U
倦怠感|けんたいかん|sluggish indoor lethargy|shutin|S
体力|たいりょく|social / physical stamina|shutin|U
限界|げんかい|reaching one's limit|shutin|U
引き籠り|ひきこもり|shut-in / hikikomori|shutin|S
在宅|ざいたく|staying at home|shutin|U
室内|しつない|indoors|shutin|U
自室|じしつ|own bedroom sanctuary|shutin|C
独り|ひとり|alone|shutin|U
孤独|こどく|authentic loneliness|shutin|U
孤立|こりつ|social isolation|shutin|C
無口|むくち|quiet / barely speaking|shutin|C
人見知り|ひとみしり|extreme shyness around strangers|shutin|U
緊張|きんちょう|nervous tension|shutin|U
挙動不審|きょどうふしん|visibly awkward & fidgety|shutin|S
吃り|どもり|stammering nervously|shutin|S
小声|こごえ|barely audible whisper|shutin|U
視線回避|しせんかいひ|avoiding eye contact|shutin|S
気まずい|きまずい|painfully awkward|shutin|U
居場所|いばしょ|place where one belongs|shutin|U
逃避|とうひ|escapism|shutin|C
現実逃避|げんじつとうひ|escaping reality into games|shutin|S
安心感|あんしんかん|safe cocoon feeling at home|shutin|U
遮光|しゃこう|blackout curtains / blinds|shutin|S
窓際|まどぎわ|near the closed blinds|shutin|C
静けさ|しずけさ|late-night quiet|shutin|U
物音|ものおと|faint sound outside|shutin|C
雑音|ざつおん|annoying outside noise|shutin|C
生活音|せいかつおん|everyday apartment sounds|shutin|C
空腹|くうふく|empty stomach at 3 AM|shutin|U
夜食|やしょく|midnight instant meal|shutin|U
即席|そくせき|instant / ready-in-3-minutes|shutin|C
即席麺|そくせきめん|instant cup noodles|shutin|C
熱湯|ねっとう|boiling kettle water|shutin|C
三分|さんぷん|three-minute noodle timer|shutin|U
緑茶|りょくちゃ|bottled green tea|shutin|U
栄養|えいよう|nutrition (mostly ignored)|shutin|U
偏食|へんしょく|unbalanced instant-food diet|shutin|C
菓子|かし|late-night chips & snacks|shutin|U
冷食|れいしょく|frozen microwave meal|shutin|C
弁当|べんとう|discounted konbini bento|shutin|U
陳列|ちんれつ|fluorescent konbini aisle display|shutin|C
棚前|たなまえ|standing in front of the noodle shelf|shutin|C
自動扉|じどうとびら|sliding konbini glass door|shutin|U
蛍光灯|けいこうとう|harsh overhead fluorescent light|shutin|C
無人レジ|むじんれじ|beloved self-checkout register|shutin|S
会計|かいけい|paying quickly to escape|shutin|U
袋不要|ふくろふよう|no bag needed (mumbled)|shutin|C
店員|てんいん|night-shift clerk|shutin|U
挨拶|あいさつ|mumbled awkward greeting|shutin|U
無言|むごん|complete silence|shutin|U
素顔|すがお|bare-faced with no glasses at home|shutin|C
裸眼|らがん|naked eyes (no glasses indoors)|shutin|S
部屋着|へやぎ|oversized baggy lounge clothes|shutin|U
緩い|ゆるい|loose / slipping off the shoulder|shutin|U
素足|すあし|barefoot curled up in desk chair|shutin|C
猫背|ねこぜ|slouched gamer posture|shutin|U
肩こり|かたこり|stiff neck & shoulders|shutin|U
眼精疲労|がんせいひろう|eye strain from glowing monitor|shutin|S
散乱|さんらん|books & cables scattered around|shutin|C
片付け|かたづけ|overdue room cleanup|shutin|U
埃|ほこり|dust on unused shelves|shutin|C
換気|かんき|cracking the window for fresh air|shutin|U
洗濯物|せんたくもの|piled-up laundry|shutin|U
買い出し|かいだし|midnight supply restock run|shutin|U
備蓄|びちく|stockpiling cup noodles|shutin|C
最低限|さいていげん|bare minimum human contact|shutin|U
省エネ|しょうえね|low-energy shut-in mode|shutin|C
疲労困憊|ひろうこんぱい|utterly drained after going out|shutin|S
回復|かいふく|recharging alone indoors|shutin|U
自宅警備|じたくけいび|guarding one's room all weekend|shutin|S
連休|れんきゅう|uninterrupted indoor holiday|shutin|U
雨音|あまおと|cozy rain outside the window|shutin|C
安心|あんしん|relief back inside her room|shutin|U
平穏|へいおん|undisturbed quiet peace|shutin|C
独白|どくはく|cynical inner monologue|shutin|S
皮肉|ひにく|dry sarcastic remark|shutin|C
本音|ほんね|blunt unspoken true thoughts|shutin|U
建前|たてまえ|awkward polite facade|shutin|C
自嘲|じちょう|self-deprecating humor|shutin|S
劣等感|れっとうかん|quiet inferiority complex|shutin|C
羨望|せんぼう|hidden envy of effortless normies|shutin|S
憧れ|あこがれ|secret longing to look cute|shutin|U
葛藤|かっとう|inner emotional tug-of-war|shutin|C
外出|がいしゅつ|venturing outside|outing|U
日中|にっちゅう|blinding daytime sunlight|outing|U
日差し|ひざし|bright sunbeams|outing|U
眩しい|まぶしい|way too bright outside|outing|U
眼鏡|めがね|thin black rectangular glasses|outing|U
黒縁|くろぶち|black-rimmed frames|outing|S
調整|ちょうせい|pushing up her glasses|outing|U
服装|ふくそう|outfit / what to wear|outing|U
着替え|きがえ|changing clothes|outing|U
普段着|ふだんぎ|usual casual otaku wear|outing|U
勝負服|しょうぶふく|rare brave attempt at cute outfit|outing|S
肩出し|かただし|sleeveless spaghetti-strap top|outing|S
薄着|うすぎ|light breezy summer outfit|outing|C
短丈|たんたけ|mini flared skirt|outing|S
靴下|くつした|slouchy dark socks|outing|U
運動靴|うんどうぐつ|scuffed black canvas sneakers|outing|U
肩掛け|かたかけ|worn khaki messenger bag|outing|C
缶バッジ|かんばっじ|small muted pin badge|outing|S
手提げ袋|てさげぶくろ|crinkling white used-bookshop bag|outing|C
髪留め|かみどめ|two small black hairpins|outing|C
前髪|まえがみ|uneven overgrown bangs|outing|U
姿見|すがたみ|full-length mirror check|outing|C
違和感|いわかん|feeling out of place|outing|U
似合う|にあう|wondering if it actually suits her|outing|U
照れ|てれ|self-conscious embarrassment|outing|U
赤面|せきめん|blushing bright red|outing|C
恥ずかしい|はずかしい|embarrassed / mortified|outing|U
腕組み|うでぐみ|nervously hugging her own arm|outing|C
俯く|うつむく|looking down shyly|outing|C
早歩き|はやあるき|fast-walking past crowds|outing|C
人混み|ひとごみ|overwhelming city crowd|outing|U
雑踏|ざっとう|bustling noisy street|outing|C
裏道|うらみち|quiet empty backstreet|outing|U
路地裏|ろじうら|shaded neighborhood side alley|outing|C
自販機|じはんき|street corner vending machine|outing|U
文具店|ぶんぐてん|local stationery shop|outing|C
商店街|しょうてんがい|local shopping arcade|outing|U
電気街|でんきがい|Akihabara electronics district|outing|S
専門店|せんもんてん|specialty hobby shop|outing|U
駅前|えきまえ|in front of the station|outing|U
電車|でんしゃ|commuter train|outing|U
乗換|のりかえ|train transfer|outing|U
切符|きっぷ|train ticket|outing|U
運賃|うんちん|train fare|outing|U
目的地|もくてきち|destination|outing|U
地図|ちず|route map|outing|U
迷子|まいご|nearly getting lost|outing|U
視線|しせん|imagining people staring|outing|U
周囲|しゅうい|surroundings / passersby|outing|U
通行人|つうこうにん|random passersby|outing|C
噂話|うわさばなし|overhearing chatter|outing|C
笑い声|わらいごえ|loud groups laughing nearby|outing|U
気後れ|きおくれ|losing nerve / feeling intimidated|outing|C
勇気|ゆうき|rare burst of courage|outing|U
挑戦|ちょうせん|personal challenge|outing|U
失敗|しっぱい|fear of messing up|outing|U
成功|せいこう|making it home safely|outing|U
達成感|たっせいかん|quiet pride after an errand|outing|U
帰宅|きたく|finally getting back home|outing|U
玄関|げんかん|locking the front door behind her|outing|U
安堵|あんど|deep sigh of relief|outing|C
汗|あせ|nervous sweat|outing|U
夏風|なつかぜ|warm afternoon breeze|outing|C
青空|あおぞら|clear blue sky|outing|U
夕暮れ|ゆうぐれ|heading home at dusk|outing|U
帰り道|かえりみち|walk back home|outing|U
荷物|にもつ|heavy bag of secondhand manga|outing|U
両手|りょうて|both hands full|outing|U
肩痛|かたつう|sore shoulder from heavy bag|outing|C
小銭|こぜに|exact change ready in hand|outing|U
財布|さいふ|worn wallet|outing|U
領収|りょうしゅう|receipt stuffed in pocket|outing|C
予定|よてい|rare weekend outing plan|outing|U
単独|たんどく|solo / going completely alone|outing|U
行動|こうどう|moving / taking action|outing|U
範囲|はんい|walking radius from home|outing|U
圏内|けんない|within safe walking range|outing|C
徒歩|とほ|on foot / walking|outing|U
往復|おうふく|round trip|outing|U
所要時間|しょようじかん|exact travel time|outing|U
最短経路|さいたんけいろ|most crowd-free shortest route|outing|C
回避|かいひ|dodging noisy main avenues|outing|U
遭遇|そうぐう|dreaded awkward run-in|outing|C
同級生|どうきゅうせい|classmate spotted from afar|outing|U
隠れる|かくれる|ducking behind a bookshelf|outing|U
気配|けはい|sensing someone approaching|outing|C
鼓動|こどう|racing heartbeat|outing|C
深呼吸|しんこきゅう|taking a steady deep breath|outing|U
落ち着く|おちつく|calming down|outing|U
表情|ひょうじょう|trying to look casual|outing|U
微笑み|ほほえみ|rare shy genuine smile|outing|U
自信|じしん|tiny spark of confidence|outing|U
変化|へんか|small personal change|outing|U
成長|せいちょう|stepping outside her shell|outing|U
記憶|きおく|remembering the day fondly|outing|U
褒め言葉|ほめことば|unexpected compliment|outing|C
動揺|どうよう|flustered overload at praise|outing|C
照れ隠し|てれかくし|hiding embarrassment with logic|outing|S
素直|すなお|trying to be a little honest|outing|U
可愛い|かわいい|secretly hoping to look cute|outing|U
気分転換|きぶんてんかん|rare refreshing change of pace|outing|U
`.trim();
