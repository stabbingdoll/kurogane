// Stage 1: Foundation & Media Essentials (200 Kanji)
// Format: char|meaning|kun|on|strokes|jlpt|cat|w1|w1Kana|w1En|w2|w2Kana|w2En
export const STAGE_1_RAW = `
一|one, single|ひと.つ|イチ・イツ|1|5|D|一人|ひとり|one person|一番|いちばん|number one
二|two|ふた.つ|ニ|2|5|D|二人|ふたり|two people|二月|にがつ|February
三|three|み.つ|サン|3|5|D|三日|みっか|third day|三角|さんかく|triangle
四|four|よ.つ・よん|シ|5|5|D|四月|しがつ|April|四季|しき|four seasons
五|five|いつ.つ|ゴ|4|5|D|五月|ごがつ|May|五分|ごふん|five minutes
六|six|む.つ|ロク|4|5|D|六月|ろくがつ|June|六時|ろくじ|six o'clock
七|seven|なな.つ|シチ|2|5|D|七日|なのか|seventh day|七月|しちがつ|July
八|eight|や.つ|ハチ|2|5|D|八月|はちがつ|August|八百屋|やおや|greengrocer
九|nine|ここの.つ|キュウ・ク|2|5|D|九月|くがつ|September|九州|きゅうしゅう|Kyushu
十|ten|とお|ジュウ|2|5|D|十月|じゅうがつ|October|十分|じゅうぶん|enough
百|hundred|もも|ヒャク|6|5|D|百円|ひゃくえん|100 yen|百科|ひゃっか|encyclopedia
千|thousand|ち|セン|3|5|D|千円|せんえん|1,000 yen|千年|せんねん|a thousand years
万|ten thousand|よろず|マン・バン|3|5|D|一万|いちまん|ten thousand|万歳|ばんざい|cheers
円|circle, yen|まる.い|エン|4|5|D|千円|せんえん|1,000 yen|円満|えんまん|harmony
日|day, sun|ひ・か|ニチ・ジツ|4|5|N|毎日|まいにち|every day|朝日|あさひ|morning sun
月|moon, month|つき|ゲツ・ガツ|4|5|N|満月|まんげつ|full moon|来月|らいげつ|next month
火|fire, flame|ひ|カ|4|5|A|花火|はなび|fireworks|火山|かざん|volcano
水|water|みず|スイ|4|5|N|水道|すいどう|water supply|冷水|れいすい|cold water
木|tree, wood|き|モク・ボク|4|5|N|大木|たいぼく|giant tree|木曜|もくよう|Thursday
金|gold, money|かね|キン・コン|8|5|D|お金|おかね|money|黄金|おうごん|pure gold
土|earth, soil|つち|ド・ト|3|5|N|土地|とち|land|土曜|どよう|Saturday
人|person, human|ひと|ジン・ニン|2|5|P|人間|にんげん|human being|大人|おとな|adult
子|child|こ|シ・ス|3|5|P|子供|こども|child|王子|おうじ|prince
女|woman, female|おんな|ジョ・ニョ|3|5|P|彼女|かのじょ|she, girlfriend|少女|しょうじょ|young girl
男|man, male|おとこ|ダン・ナン|7|5|P|男子|だんし|boy, young man|長男|ちょうなん|eldest son
父|father|ちち|フ|4|5|P|父親|ちちおや|father|祖父|そふ|grandfather
母|mother|はは|ボ|5|5|P|母親|ははおや|mother|祖母|そぼ|grandmother
友|friend, ally|とも|ユウ|4|5|P|友達|ともだち|friend|親友|しんゆう|best friend
口|mouth, entrance|くち|コウ・ク|3|5|P|入口|いりぐち|entrance|人口|じんこう|population
目|eye, look|め|モク・ボク|5|5|P|目的|もくてき|purpose|注目|ちゅうもく|attention
耳|ear|みみ|ジ|6|5|P|耳元|みみもと|close to the ear|初耳|はつみみ|first time hearing
手|hand|て|シュ|4|5|P|上手|じょうず|skillful|相手|あいて|opponent, partner
足|foot, leg, suffice|あし・た.りる|ソク|7|5|P|足跡|あしあと|footprint|満足|まんぞく|satisfaction
力|power, strength|ちから|リョク・リキ|2|5|A|実力|じつりょく|true strength|努力|どりょく|effort
心|heart, spirit|こころ|シン|4|5|E|安心|あんしん|relief|本心|ほんしん|true feelings
気|spirit, air, mood|き|キ・ケ|6|5|A|元気|げんき|energetic|天気|てんき|weather
体|body, form|からだ|タイ・テイ|7|5|P|体力|たいりょく|stamina|正体|しょうたい|true identity
頭|head, leader|あたま|トウ・ズ|16|4|P|頭脳|ずのう|brains, intellect|先頭|せんとう|front of the line
顔|face, expression|かお|ガン|18|4|P|笑顔|えがお|smiling face|洗顔|せんがん|washing face
声|voice, sound|こえ|セイ|7|4|P|大声|おおごえ|loud voice|声優|せいゆう|voice actor
名|name, fame|な|メイ・ミョウ|6|5|D|名前|なまえ|name|有名|ゆうめい|famous
大|big, great|おお.きい|ダイ・タイ|3|5|D|大学|だいがく|university|大切|たいせつ|precious
小|small, little|ちい.さい・こ|ショウ|3|5|D|小説|しょうせつ|novel|小道|こみち|narrow path
中|middle, inside|なか|チュウ|4|5|D|集中|しゅうちゅう|focus|真中|まんなか|dead center
上|above, up|うえ・あ.がる|ジョウ|3|5|D|屋上|おくじょう|rooftop|上手|じょうず|skilled
下|below, down|した・さ.がる|カ・ゲ|3|5|D|地下|ちか|underground|部下|ぶか|subordinate
左|left|ひだり|サ|5|5|D|左手|ひだりて|left hand|左右|さゆう|left and right
右|right|みぎ|ウ・ユウ|5|5|D|右手|みぎて|right hand|右側|みぎがわ|right side
前|before, front|まえ|ゼン|9|5|D|名前|なまえ|name|午前|ごぜん|morning, AM
後|after, behind|うし.ろ・あと|ゴ・コウ|9|5|D|放課後|ほうかご|after school|最後|さいご|the very last
外|outside, foreign|そと・はず.す|ガイ・ゲ|5|5|D|外国|がいこく|foreign country|意外|いがい|unexpected
内|inside, within|うち|ナイ|4|4|D|案内|あんない|guidance|国内|こくない|domestic
東|east|ひがし|トウ|8|5|N|東京|とうきょう|Tokyo|東口|ひがしぐち|east exit
西|west|にし|セイ・サイ|6|5|N|関西|かんさい|Kansai region|西日|にしび|setting sun
南|south|みなみ|ナン|9|5|N|南風|みなみかぜ|south wind|南極|なんきょく|South Pole
北|north|きた|ホク|5|5|N|北国|きたぐに|northern country|東北|とうほく|Tohoku region
山|mountain|やま|サン|3|5|N|火山|かざん|volcano|登山|とざん|mountain climbing
川|river, stream|かわ|セン|3|5|N|河川|かせん|rivers|小川|おがわ|brook, stream
海|sea, ocean|うみ|カイ|9|4|N|海岸|かいがん|seashore|深海|しんかい|deep sea
空|sky, empty|そら・あ.く|クウ|8|5|N|青空|あおぞら|blue sky|空気|くうき|atmosphere, air
天|heaven, sky|あめ・あま|テン|4|5|N|天気|てんき|weather|天才|てんさい|genius
雨|rain|あめ|ウ|8|5|N|大雨|おおあめ|heavy rain|梅雨|つゆ|rainy season
風|wind, style|かぜ|フウ|9|4|N|台風|たいふう|typhoon|風景|ふうけい|scenery
花|flower, blossom|はな|カ|7|5|N|花火|はなび|fireworks|桜花|おうか|cherry blossom
草|grass, herb|くさ|ソウ|9|4|N|草原|そうげん|grassland|雑草|ざっそう|weeds
石|stone, rock|いし|セキ・シャク|5|4|N|宝石|ほうせき|gemstone|小石|こいし|pebble
光|light, shine|ひかり・ひか.る|コウ|6|4|A|日光|にっこう|sunlight|栄光|えいこう|glory
星|star, planet|ほし|セイ|9|4|N|星空|ほしぞら|starry sky|惑星|わくせい|planet
白|white|しろ・しろ.い|ハク・ビャク|5|5|D|白紙|はくし|blank paper|告白|こくはく|confession
黒|black|くろ・くろ.い|コク|11|4|D|黒板|こくばん|blackboard|暗黒|あんこく|pitch darkness
赤|red|あか・あか.い|セキ・シャク|7|4|D|赤道|せきどう|equator|真っ赤|まっか|crimson red
青|blue, youth|あお・あお.い|セイ・ショウ|8|4|D|青春|せいしゅん|youth, springtime of life|青空|あおぞら|blue sky
色|color, tint|いろ|ショク・シキ|6|4|D|景色|けしき|scenery|音色|ねいろ|tone, timbre
春|spring season|はる|シュン|9|4|N|青春|せいしゅん|youth|春風|はるかぜ|spring breeze
夏|summer|なつ|カ・ゲ|10|4|N|夏休み|なつやすみ|summer vacation|真夏|まなつ|midsummer
秋|autumn, fall|あき|シュウ|9|4|N|秋空|あきぞら|autumn sky|晩秋|ばんしゅう|late autumn
冬|winter|ふゆ|トウ|5|4|N|冬休み|ふゆやすみ|winter break|真冬|まふゆ|midwinter
年|year, age|とし|ネン|6|5|N|今年|ことし|this year|少年|しょうねん|young boy
今|now, present|いま|コン・キン|4|5|N|今日|きょう|today|今回|こんかい|this time
先|ahead, previous|さき|セン|6|5|D|先生|せんせい|teacher|先週|せんしゅう|last week
生|life, live, birth|い.きる・う.まれる|セイ・ショウ|5|5|D|生活|せいかつ|daily life|一生|いっしょう|a lifetime
学|study, learning|まな.ぶ|ガク|8|5|D|学校|がっこう|school|学生|がくせい|student
校|school|こう|コウ|10|5|D|高校|こうこう|high school|校長|こうちょう|principal
本|book, origin, true|もと|ホン|5|5|D|日本|にほん|Japan|本当|ほんとう|truth, really
文|writing, sentence|ふみ|ブン・モン|4|4|D|文化|ぶんか|culture|作文|さくぶん|essay
字|character, letter|あざ|ジ|6|4|D|漢字|かんじ|kanji|文字|もじ|letter, script
語|language, tell|かた.る|ゴ|14|5|D|物語|ものがたり|story, tale|英語|えいご|English language
話|speak, story|はな.す・はなし|ワ|13|5|D|電話|でんわ|telephone|会話|かいわ|conversation
言|say, word|い.う・こと|ゲン・ゴン|7|4|D|言葉|ことば|word, language|発言|はつげん|statement
聞|hear, listen, ask|き.く|ブン・モン|14|5|D|新聞|しんぶん|newspaper|見聞|けんぶん|observation
見|see, look, show|み.る|ケン|7|5|D|意見|いけん|opinion|発見|はっけん|discovery
読|read|よ.む|ドク・トク|14|5|D|読書|どくしょ|reading books|読者|どくしゃ|reader
書|write, book|か.く|ショ|10|5|D|図書館|としょかん|library|辞書|じしょ|dictionary
行|go, conduct, row|い.く・おこな.う|コウ・ギョウ|6|5|M|旅行|りょこう|travel|行動|こうどう|action
来|come, next|く.る|ライ|7|5|M|未来|みらい|future|来年|らいねん|next year
帰|return home|かえ.る|キ|10|4|M|帰国|きこく|returning home|帰宅|きたく|going home
出|exit, appear|で.る・だ.す|シュツ|5|5|M|出発|しゅっぱつ|departure|出口|でぐち|exit
入|enter, insert|はい.る・い.れる|ニュウ|2|5|M|入学|にゅうがく|school entry|入口|いりぐち|entrance
立|stand, establish|た.つ|リツ|5|5|M|立場|たちば|standpoint|独立|どくりつ|independence
休|rest, break|やす.む|キュウ|6|5|D|休日|きゅうじつ|holiday|休憩|きゅうけい|rest break
食|eat, food|た.べる|ショク|9|5|D|食事|しょくじ|meal|朝食|ちょうしょく|breakfast
飲|drink|の.む|イン|12|5|D|飲み物|のみもの|beverage|飲食|いんしょく|food and drink
買|buy, purchase|か.う|バイ|12|5|D|買い物|かいもの|shopping|売買|ばいばい|buying and selling
売|sell|う.る|バイ|7|4|D|販売|はんばい|sales|売店|ばいてん|kiosk, shop
作|make, create|つく.る|サク・サ|7|4|M|作品|さくひん|creative work|作戦|さくせん|strategy
使|use, messenger|つか.う|シ|8|4|M|天使|てんし|angel|使用|しよう|usage
持|hold, possess|も.つ|ジ|9|4|M|気持ち|きもち|feeling|維持|いじ|maintenance
待|wait, expect|ま.つ|タイ|9|4|M|期待|きたい|expectation|招待|しょうたい|invitation
思|think, feel|おも.う|シ|9|4|E|思い出|おもいで|memory|不思議|ふしぎ|mysterious
知|know, wisdom|し.る|チ|8|4|E|知識|ちしき|knowledge|通知|つうち|notification
考|consider, think|かんが.える|コウ|6|4|E|参考|さんこう|reference|思考|しこう|thought
教|teach, doctrine|おし.える|キョウ|11|4|D|教室|きょうしつ|classroom|教育|きょういく|education
会|meet, society|あ.う|カイ・エ|6|5|S|会社|かいしゃ|company|大会|たいかい|tournament
社|company, shrine|やしろ|シャ|7|5|S|社会|しゃかい|society|神社|じんじゃ|Shinto shrine
店|shop, store|みせ|テン|8|5|D|書店|しょてん|bookstore|喫茶店|きっさてん|cafe
駅|train station|えき|エキ|14|5|D|駅前|えきまえ|station front|終着駅|しゅうちゃくえき|terminal station
車|car, vehicle|くるま|シャ|7|5|D|電車|でんしゃ|train|自転車|じてんしゃ|bicycle
電|electricity|いなずま|デン|13|5|D|電話|でんわ|telephone|電池|でんち|battery
道|road, way, path|みち|ドウ|12|4|M|剣道|けんどう|kendo|道具|どうぐ|tool, item
国|country, nation|くに|コク|8|5|S|王国|おうこく|kingdom|全国|ぜんこく|nationwide
町|town, block|まち|チョウ|7|4|S|町並み|まちなみ|townscape|下町|したまち|downtown
村|village|むら|ソン|7|4|S|村人|むらびと|villager|山村|さんそん|mountain village
家|house, family|いえ・や|カ・ケ|10|4|D|家族|かぞく|family|作家|さっか|author
室|room, chamber|むろ|シツ|9|4|D|教室|きょうしつ|classroom|部室|ぶしつ|clubroom
門|gate|かど|モン|8|4|S|正門|せいもん|main gate|専門|せんもん|specialty
間|interval, space|あいだ・ま|カン・ケン|12|5|N|時間|じかん|time|仲間|なかま|comrade
時|time, hour|とき|ジ|10|5|N|時代|じだい|era, age|時計|とけい|clock, watch
分|minute, divide, understand|わ.かる・わ.ける|ブン・フン|4|5|D|自分|じぶん|oneself|気分|きぶん|mood
半|half|なか.ば|ハン|5|5|D|半分|はんぶん|half|後半|こうはん|second half
朝|morning|あさ|チョウ|12|4|N|朝日|あさひ|morning sun|今朝|けさ|this morning
昼|noon, daytime|ひる|チュウ|9|4|N|昼食|ちゅうしょく|lunch|昼間|ひるま|daytime
夜|night, evening|よる・よ|ヤ|8|4|N|夜空|よぞら|night sky|今夜|こんや|tonight
夕|evening, dusk|ゆう|セキ|3|4|N|夕方|ゆうがた|evening|夕日|ゆうひ|setting sun
週|week|しゅう|シュウ|11|5|N|来週|らいしゅう|next week|週末|しゅうまつ|weekend
毎|every, each|ごと|マイ|6|5|N|毎日|まいにち|every day|毎年|まいとし|every year
何|what, how many|なに・なん|カ|7|5|D|何か|なにか|something|幾何|きか|geometry
多|many, much|おお.い|タ|6|5|D|多分|たぶん|probably|多数|たすう|majority
少|few, little|すく.ない・すこ.し|ショウ|4|5|D|少年|しょうねん|boy|少し|すこし|a little
長|long, leader|なが.い|チョウ|8|5|D|会長|かいちょう|president|成長|せいちょう|growth
高|high, expensive|たか.い|コウ|10|5|D|高校|こうこう|high school|最高|さいこう|the best
安|cheap, peaceful|やす.い|アン|6|5|D|安心|あんしん|peace of mind|安全|あんぜん|safety
新|new, fresh|あたら.しい|シン|13|5|D|新聞|しんぶん|newspaper|新年|しんねん|New Year
古|old, ancient|ふる.い|コ|5|5|D|古代|こだい|ancient times|中古|ちゅうこ|secondhand
早|early, fast|はや.い|ソウ・サッ|6|4|N|早朝|そうちょう|early morning|早速|さっそく|at once
明|bright, clear|あか.るい|メイ・ミョウ|8|4|N|明日|あした|tomorrow|説明|せつめい|explanation
暗|dark, gloomy|くら.い|アン|13|4|N|暗闇|くらやみ|darkness|暗号|あんごう|secret code
強|strong, powerful|つよ.い|キョウ・ゴウ|11|4|A|勉強|べんきょう|study|最強|さいきょう|strongest
弱|weak, frail|よわ.い|ジャク|10|4|A|弱点|じゃくてん|weak point|強弱|きょうじゃく|strength and weakness
重|heavy, important|おも.い・かさ.ねる|ジュウ・チョウ|9|4|D|重要|じゅうよう|important|体重|たいじゅう|body weight
軽|lightweight|かる.い|ケイ|12|4|D|気軽|きがる|carefree|軽装|けいそう|light gear
近|near, close|ちか.い|キン|7|4|D|最近|さいきん|recently|近所|きんじょ|neighborhood
遠|far, distant|とお.い|エン|13|4|D|永遠|えいえん|eternity|遠足|えんそく|excursion
広|wide, spacious|ひろ.い|コウ|5|4|D|広場|ひろば|plaza, square|広告|こうこく|advertisement
正|correct, justice|ただ.しい|セイ・ショウ|5|4|A|正義|せいぎ|justice|正解|せいかい|correct answer
悪|evil, bad|わる.い|アク・オ|11|4|A|悪魔|あくま|demon, devil|最悪|さいあく|the worst
好|like, fond of|す.き・この.む|コウ|6|4|E|大好き|だいすき|love, adore|好意|こうい|goodwill
楽|fun, music, ease|たの.しい|ガク・ラク|13|4|E|音楽|おんがく|music|気楽|きらく|easygoing
音|sound, noise|おと・ね|オン・イン|9|4|D|音楽|おんがく|music|足音|あしおと|footsteps
歌|song, sing|うた・うた.う|カ|14|4|D|歌手|かしゅ|singer|主題歌|しゅだいか|theme song
画|picture, stroke|えが.く|ガ・カク|8|4|D|映画|えいが|movie|漫画|まんが|manga
映|reflect, project|うつ.る|エイ|9|4|D|映画|えいが|film, movie|映像|えいぞう|video footage
写|copy, photograph|うつ.す|シャ|5|4|D|写真|しゃしん|photograph|描写|びょうしゃ|depiction
真|true, genuine|ま|シン|10|4|E|真実|しんじつ|truth|真剣|しんけん|serious
愛|love, affection|いと.しい|アイ|13|3|E|愛情|あいじょう|affection|恋愛|れんあい|romance
夢|dream, vision|ゆめ|ム|13|3|E|悪夢|あくむ|nightmare|夢中|むちゅう|absorbed in
王|king, monarch|きみ|オウ|4|3|F|王国|おうこく|kingdom|魔王|まおう|demon king
玉|jewel, ball|たま|ギョク|5|4|F|宝玉|ほうぎょく|precious orb|目玉|めだま|eyeball
刀|blade, katana|かたな|トウ|2|2|A|日本刀|にほんとう|Japanese sword|名刀|めいとう|famed blade
剣|sword|つるぎ|ケン|10|1|A|剣士|けんし|swordsman|真剣|しんけん|earnest, real sword
矢|arrow|や|シ|5|2|A|弓矢|ゆみや|bow and arrow|矢印|やじるし|arrow sign
弓|bow|ゆみ|キュウ|3|1|A|弓道|きゅうどう|Japanese archery|弓矢|ゆみや|bow and arrow
血|blood|ち|ケツ|6|3|A|出血|しゅっけつ|bleeding|血液|けつえき|blood
肉|meat, flesh|しし|ニク|6|4|P|筋肉|きんにく|muscle|焼肉|やきにく|grilled meat
犬|dog|いぬ|ケン|4|4|N|番犬|ばんけん|watchdog|愛犬|あいけん|pet dog
猫|cat|ねこ|ビョウ|11|3|N|黒猫|くろねこ|black cat|子猫|こねこ|kitten
鳥|bird|とり|チョウ|11|4|N|白鳥|はくちょう|swan|小鳥|ことり|small bird
魚|fish|さかな・うお|ギョ|11|4|N|金魚|きんぎょ|goldfish|焼き魚|やきざかな|grilled fish
虫|insect, bug|むし|チュウ|6|3|N|昆虫|こんちゅう|insect|弱虫|よわむし|coward
森|forest|もり|シン|12|4|N|森林|しんりん|woods, forest|青森|あおもり|Aomori
林|woods, grove|はやし|リン|8|4|N|竹林|ちくりん|bamboo grove|林道|りんどう|forest path
竹|bamboo|たけ|チク|6|3|N|竹林|ちくりん|bamboo grove|爆竹|ばくちく|firecracker
田|rice field|た|デン|5|5|N|田舎|いなか|countryside|水田|すいでん|rice paddy
島|island|しま|トウ|10|3|N|半島|はんとう|peninsula|無人島|むじんとう|deserted island
池|pond|いけ|チ|6|4|N|電池|でんち|battery|貯水池|ちょすいち|reservoir
雪|snow|ゆき|セツ|11|4|N|大雪|おおゆき|heavy snow|吹雪|ふぶき|blizzard
雲|cloud|くも|ウン|12|3|N|雨雲|あまぐも|rain cloud|暗雲|あんうん|dark clouds
雷|thunder, lightning|かみなり|ライ|13|2|A|落雷|らくらい|lightning strike|雷鳴|らいめい|thunderclap
氷|ice|こおり|ヒョウ|5|3|F|氷山|ひょうざん|iceberg|かき氷|かきごおり|shaved ice
炎|blaze, flame|ほのお|エン|8|2|A|火炎|かえん|blazing fire|陽炎|かげろう|heat haze
波|wave|なみ|ハ|8|3|N|電波|でんぱ|radio wave|大波|おおなみ|giant wave
旅|journey, travel|たび|リョ|10|4|M|旅行|りょこう|trip, travel|旅人|たびびと|traveler
運|luck, carry, fate|はこ.ぶ|ウン|12|4|A|運命|うんめい|destiny|運動|うんどう|exercise
動|move, motion|うご.く|ドウ|11|4|M|行動|こうどう|action|動物|どうぶつ|animal
止|stop, halt|と.まる|シ|4|4|M|中止|ちゅうし|cancellation|禁止|きんし|prohibition
歩|walk, step|ある.く|ホ・ブ|8|4|M|散歩|さんぽ|stroll|進歩|しんぽ|progress
走|run, sprint|はし.る|ソウ|7|4|M|逃走|とうそう|escape|競走|きょうそう|race
飛|fly, leap|と.ぶ|ヒ|9|3|A|飛行機|ひこうき|airplane|飛躍|ひやく|leap forward
切|cut, slice, urgent|き.る|セツ・サイ|4|4|A|大切|たいせつ|important|親切|しんせつ|kindness
開|open|ひら.く・あ.く|カイ|12|4|M|開始|かいし|start, begin|公開|こうかい|public release
閉|close, shut|し.める・と.じる|ヘイ|11|3|M|閉店|へいてん|closing shop|密閉|みっぺい|airtight seal
`.trim();
