/**
 * Curated Literary Manuscript, Classical Idioms, Elemental, Craft, Shinto & Anime Compound Lexicon.
 * Compact format: word|reading|meaning|domain(s=shinto,a=anime,d=daily)
 */
export const LEXICON_MANUSCRIPT_RAW = `
神楽坂|かぐらざか|Kagurazaka shrine hill slope|s
神殿|しんでん|sacred temple hall|s
神話時代|しんわじだい|mythic age of the gods|s
御神木|ごしんぼく|venerated sacred tree|s
御神水|ごしんすい|sacred spring shrine water|s
神前式|しんぜんしき|traditional Shinto wedding|s
玉砂利|たまじゃり|ceremonial shrine gravel pebbles|s
御幣|ごへい|folded paper Shinto wand|s
絵巻物|えまきもの|illustrated narrative handscroll|s
墨絵|すみえ|monochrome black ink painting|s
金箔|きんぱく|hammered gold leaf foil|s
銀箔|ぎんぱく|hammered silver leaf foil|s
螺鈿|らでん|mother-of-pearl lacquer inlay|s
七宝焼|しっぽうやき|cloisonne enamel craft|s
切子|きりこ|traditional cut crystal glass|s
組紐|くみひも|braided silk kimono cord|s
水墨|すいぼく|sumi ink and water art|s
書画|しょが|calligraphy and painting|s
古美術|こびじゅつ|classical antique fine arts|s
骨董品|こっとうひん|cherished antique curio|s
茶器|ちゃき|tea ceremony utensils|s
茶筅|ちゃせん|bamboo matcha whisk|s
茶杓|ちゃしゃく|carved bamboo tea scoop|s
鉄瓶|てつびん|cast-iron Nambu kettle|s
急須|きゅうす|side-handled clay teapot|s
湯呑み|ゆのみ|handleless Japanese teacup|s
徳利|とっくり|ceramic sake pouring flask|s
お猪口|おちょこ|small ceramic sake cup|s
桝|ます|traditional cedar sake box cup|s
重箱|じゅうばこ|tiered lacquered celebration box|s
漆塗り|うるしぬり|natural tree-sap lacquer coating|s
木彫り|きぼり|hand-carved wood sculpture|s
石仏|せきぶつ|mossy roadside stone Buddha|s
石灯籠|いしどうろう|carved stone garden lantern|s
庭園|ていえん|landscaped classical garden|s
築山|つきやま|miniature garden hillock|s
借景|しゃっけい|borrowed mountain garden scenery|s
縁結びの神|えんむすびのかみ|deity of fated bonds|s
七福神|しちふくじん|Seven Lucky Gods of fortune|s
招福|しょうふく|inviting good fortune|s
開運|かいうん|opening paths to good luck|s
必勝|ひっしょう|certain victory blessing|s
心願成就|しんがんじょうじゅ|granting of heartfelt prayers|s
交通安全|こうつうあんぜん|safe travel road blessing|s
学業成就|がくぎょうじょうじゅ|academic success shrine blessing|s
五穀豊穣|ごこくほうじょう|bountiful five-grain harvest|s
天下泰平|てんかたいへい|peace across the whole realm|s
国土安穏|こくどあんのん|tranquility throughout the land|s
一陽来復|いちようらいふく|return of light after winter|s
花鳥|かちょう|flowers and birds motif|s
月夜|つきよ|moonlit night|s
朧月夜|おぼろづきよ|hazy spring moonlit night|s
名月|めいげつ|brilliant autumn harvest moon|s
雪景色|ゆきげしき|serene snow-blanketed scenery|s
銀世界|ぎんせかい|sparkling silver world of snow|s
春風|はるかぜ|gentle spring breeze|s
薫風|くんぷう|fragrant early-summer breeze|s
秋風|あきかぜ|crisp autumn breeze|s
北風|きたかぜ|biting north wind|s
潮風|しおかぜ|salty ocean sea breeze|s
山風|やまかぜ|cool mountain breeze|s
川風|かわかぜ|refreshing river breeze|s
夜風|よかぜ|cool night breeze|s
花吹雪|はなふぶき|whirling shower of petals|s
落ち葉|おちば|fallen autumn leaves|s
若葉|わかば|fresh young spring leaves|s
新緑|しんりょく|vibrant early-summer greenery|s
深緑|しんりょく|lush deep summer foliage|s
錦秋|きんしゅう|brocade-like crimson autumn|s
厳冬|げんとう|harsh deep winter|s
初雪|はつゆき|first snowfall of the season|s
初霜|はつしも|first frost of the season|s
初桜|はつざくら|first cherry blossoms of spring|s
初夏|しょか|early summer|s
盛夏|せいか|height of midsummer|s
晩夏|ばんか|late fading summer|s
初秋|しょしゅう|early autumn|s
仲秋|ちゅうしゅう|mid-autumn|s
晩秋|ばんしゅう|late autumn|s
初冬|しょとう|early winter|s
真冬|まふゆ|dead of midwinter|s
早春|そうしゅん|early awakening spring|s
晩春|ばんしゅん|late lingering spring|s
残暑|ざんしょ|lingering late-summer heat|s
余寒|よかん|lingering early-spring chill|s
小春日和|こはるびより|warm sunny late-autumn day|s
花冷え|はなびえ|chilly spring blossom weather|s
五月晴れ|さつきばれ|crisp clear early-summer sky|s
日本晴れ|にほんばれ|cloudless glorious clear sky|s
青天の霹靂|せいてんのへきれき|bolt out of a clear blue sky|s
雨上がり|あめあがり|fresh stillness right after rain|s
通り雨|とおりあめ|brief passing rain shower|s
霧雨|きりさめ|fine misty drizzle|s
氷雨|ひさめ|icy freezing rain|s
恵みの雨|めぐみのあめ|welcome life-giving rain|s
雲海|うんかい|breathtaking sea of clouds|s
朝露|あさつゆ|glistening morning dew|s
夜露|よつゆ|cool evening dew|s
白露|しらつゆ|sparkling white autumn dew|s
霜柱|しもばしら|crunchy frost needle columns|s
樹氷|じゅひょう|ice-coated frost trees|s
流氷|りゅうひょう|drifting sea pack ice|s
氷柱|つらら|hanging winter icicle|s
雪化粧|ゆきげしょう|fresh blanket of snow makeup|s
雪解け|ゆきどけ|spring snowmelt thaw|s
桜前線|さくらぜんせん|northward cherry blossom front|s
満天の星|まんてんのほし|sky brimming with stars|s
星月夜|ほしづきよ|starry moonless radiant night|s
天体観測|てんたいかんそく|astronomical stargazing|s
日没|にちぼつ|sunset below the horizon|s
日の出|ひので|sunrise over the horizon|s
日の入り|ひのいり|sun setting into evening|s
白昼|はくちゅう|broad daylight|s
薄明|はくめい|soft dawn or dusk twilight|s
宵闇|よいやみ|early evening twilight dark|s
漆黒の夜|しっこくのよる|pitch-dark obsidian night|s
静夜|せいや|still peaceful night|s
月影|つきかげ|pale silvery moonlight shadow|s
木陰|こかげ|cool shade beneath trees|s
日向|ひなた|warm sunlit spot|s
日陰|ひかげ|cool sheltered shade|s
水鏡|みずかがみ|still water reflecting like a mirror|s
水面|みなも|glistening water surface|s
波紋|はもん|expanding water ripples|s
渦潮|うずしお|swirling ocean whirlpool|s
激流|げきりゅう|rushing whitewater rapids|s
清流|せいりゅう|crystal-clear mountain stream|s
源流|げんりゅう|mountain headwaters source|s
渓谷|けいこく|scenic deep river gorge|s
峡谷|きょうこく|steep carved canyon|s
断崖|だんがい|sheer towering cliff|s
絶壁|ぜっぺき|precipitous sheer rock face|s
洞窟|どうくつ|deep mysterious cavern|s
鍾乳洞|しょうにゅうどう|limestone stalactite cave|s
樹海|じゅかい|vast dense sea of trees|s
原生林|げんせいりん|untouched primeval forest|s
湿原|しつげん|marshland highland bog|s
高原|こうげん|breezy mountain plateau|s
盆地|ぼんち|mountain-ringed basin valley|s
平野|へいや|wide fertile plain|s
丘陵|きゅうりょう|rolling green hills|s
砂丘|さきゅう|wind-sculpted sand dunes|s
珊瑚|さんご|ocean coral|s
真珠|しんじゅ|luminous ocean pearl|s
琥珀|こはく|golden fossilized amber|s
翡翠|ひすい|imperial green jade|s
水晶|すいしょう|clear rock quartz crystal|s
紫水晶|むらさきすいしょう|amethyst violet crystal|s
紅玉|こうぎょく|crimson ruby gemstone|s
蒼玉|そうぎょく|deep blue sapphire|s
金剛石|こんごうせき|unbreakable diamond|s
黒曜石|こくようせき|volcanic obsidian stone|s
大理石|だいりせき|polished white marble|s
花崗岩|かこうがん|speckled granite stone|s
玄武岩|げんぶがん|dark volcanic basalt|s
砂鉄|さてつ|iron sand for forging steel|s
錬鉄|れんてつ|wrought forged iron|s
鋳鉄|ちゅうてつ|cast iron|s
青銅|せいどう|ancient bronze alloy|s
真鍮|しんちゅう|warm golden brass|s
白金|はっきん|precious platinum metal|s
水銀|すいぎん|liquid silver mercury|s
刀身|とうしん|forged blade body of a sword|a
刃|やいば|keen razor sword edge|a
抜剣|ばっけん|unsheathing one's blade|a
二刀流|にとうりゅう|dual-wielding two-sword style|a
剣技|けんぎ|refined sword technique|a
剣気|けんき|razor-sharp sword aura|a
剣圧|けんあつ|overwhelming blade pressure|a
神速|しんそく|godlike blinding speed|a
音速|おんそく|mach speed of sound|a
瞬歩|しゅんぽ|flash-step instant dash|a
縮地|しゅくち|ground-shrinking burst step|a
気配遮断|けはいしゃだん|erasing one's presence|a
魔眼|まがん|mystic enchanted eye|a
千里眼|せんりがん|far-seeing clairvoyant gaze|a
心眼|しんがん|mind's eye inner perception|a
開眼|かいがん|awakening inner sight|a
共鳴現象|きょうめいげんしょう|harmonic resonance phenomenon|a
魂の共鳴|たましいのきょうめい|soul-to-soul resonance|a
霊魂|れいこん|immortal departed soul|a
精霊界|せいれいかい|realm of elemental spirits|a
契約者|けいやくしゃ|binder of a mystic pact|a
召喚獣|しょうかんじゅう|summoned guardian beast|a
使い魔|つかいま|magical familiar companion|a
守護霊|しゅごれい|ancestral guardian spirit|a
守護神|しゅごしん|patron guardian deity|a
戦神|いくさがみ|fierce god of war|a
死闘の果て|しとうのはて|at the end of a mortal clash|a
覚醒前夜|かくせいぜんや|eve of a grand awakening|a
宿命の対決|しゅくめいのたいけつ|fated showdown clash|a
最終奥義|さいしゅうおうぎ|final ultimate secret art|a
極限|きょくげん|outermost extreme limit|a
極致|きょくち|zenith peak of mastery|a
境地|きょうち|transcendent state of mind|a
新境地|しんきょうち|uncharted new artistic frontier|a
到達点|とうたつてん|hard-won summit reached|a
出発点|しゅっぱつてん|humble starting point|a
転換点|てんかんてん|pivotal turning point|a
分岐点|ぶんきてん|fateful crossroads fork|a
交差点|こうさてん|intersection of paths|a
物語の幕開け|ものがたりのまくあけ|raising the curtain on a tale|a
大団円|だいだんえん|grand joyous finale|a
波乱万丈|はらんばんじょう|turbulent drama-filled saga|a
奇想天外|きそうてんがい|wildly imaginative twist|a
縦横無尽|じゅうおうむじん|roaming with boundless freedom|a
電光|でんこう|crackling flash of lightning|a
雷鳴|らいめい|rolling thunderclap|a
烈火|れっか|raging roaring flame|a
業火|ごうか|unquenchable karmic inferno|a
凍土|とうど|frozen permafrost tundra|a
吹雪の夜|ふぶきのよる|blizzard-swept winter night|a
嵐の前|あらしのまえ|calm before the storm|a
黒雲|くろくも|ominous dark storm clouds|a
暗雲|あんうん|gathering clouds of foreboding|a
光明|こうみょう|radiant beam of hope|a
曙光|しょこう|first rosy gleam of dawn|a
光芒|こうぼう|piercing shaft of light|a
閃き|ひらめき|sudden spark of brilliance|a
直感|ちょっかん|sharp flash of intuition|a
予感|よかん|tingling premonition|a
兆し|きざし|early omen / sign|a
前兆|ぜんちょう|portentous forewarning sign|a
吉兆|きっちょう|auspicious good omen|s
凶兆|きょうちょう|ominous dark omen|a
運命の輪|うんめいのわ|turning wheel of fortune|a
時の砂|ときのすな|flowing sands of time|a
永久|とわ|everlasting eternity|a
久遠|くおん|infinite timeless expanse|a
無限|むげん|boundless infinity|a
有限|ゆうげん|finite mortal span|a
無敵艦隊|むてきかんたい|invincible armada fleet|a
天空|てんくう|high celestial vault of heaven|a
天空城|てんくうじょう|floating sky fortress|a
浮遊島|ふゆうとう|floating sky island|a
海底都市|かいていとし|sunken undersea metropolis|a
失われた都|うしなわれたみやこ|lost ancient capital city|a
遺跡調査|いせきちょうさ|ancient ruins expedition|a
古代文字|こだいもじ|deciphering ancient runes|a
解読不能|かいどくふのう|indecipherable cipher script|a
秘伝書|ひでんしょ|secret masterwork scroll|a
古文書解読|こもんじょかいどく|translating ancient manuscripts|s
蔵書|ぞうしょ|private library book collection|d
大図書館|だいとしょかん|grand archive library|a
書庫|しょこ|vaulted manuscript stacks|d
書物|しょもつ|bound scholarly books|d
文献|ぶんけん|historical reference literature|d
典拠|てんきょ|authoritative scriptural source|d
古典|こてん|timeless literary classics|s
名作|めいさく|celebrated masterpiece|d
傑作|けっさく|crowning masterwork|d
秀作|しゅうさく|fine accomplished work|d
大作|たいさく|monumental epic work|d
意欲作|いよくさく|ambitious creative work|d
問題作|もんだいさく|thought-provoking bold work|d
処女作|しょじょさく|debut first published work|d
代表作|だいひょうさく|signature defining work|d
遺作|いさく|final posthumous masterpiece|d
草稿|そうこう|rough manuscript draft|d
推敲|すいこう|polishing prose word by word|d
執筆|しっぴつ|penning a manuscript|d
脱稿|だっこう|completing the final manuscript|d
校閲|こうえつ|careful editorial proofreading|d
装丁|そうてい|artistic bookbinding design|d
帯文|おびぶん|wrap-around book jacket blurb|d
目次|もくじ|table of contents|d
索引|さくいん|book reference index|d
注釈|ちゅうしゃく|scholarly footnote commentary|d
解説|かいせつ|clear analytical commentary|d
要約|ようやく|concise summary abstract|d
引用|いんよう|quoted literary citation|d
比喩|ひゆ|poetic metaphor / simile|d
象徴的|しょうちょうてき|richly symbolic|d
風刺|ふうし|sharp witty satire|d
叙情|じょじょう|lyrical emotional poetry|d
物語性|ものがたりせい|compelling narrative quality|a
世界観|せかいかん|immersive lore and worldview|a
人間模様|にんげんもよう|rich tapestry of human drama|d
群像劇|ぐんぞうげき|ensemble multi-perspective drama|a
青春劇|せいしゅんげき|coming-of-age youth drama|a
時代劇|じだいげき|historical samurai period drama|s
推理小説|すいりしょうせつ|detective mystery novel|a
冒険小説|ぼうけんしょうせつ|grand adventure novel|a
幻想文学|げんそうぶんがく|fantastical speculative literature|a
随筆|ずいひつ|reflective literary essay|d
紀行文|きこうぶん|travelogue journal prose|d
伝記|でんき|life biography|d
自伝|じでん|autobiography|d
回顧録|かいころく|reflective memoir|d
備忘録|びぼうろく|handy memorandum notebook|d
手記|しゅき|first-hand personal chronicle|d
年代記|ねんだいき|sweeping historical chronicle|a
正史|せいし|official authorized history|s
外史|がいし|unofficial hidden chronicle|s
秘史|ひし|secret untold history|a
黒幕の存在|くろまくのそんざい|hidden mastermind behind the scenes|a
真実の扉|しんじつのとびら|gateway to the ultimate truth|a
記憶の断片|きおくのだんぺん|scattered shards of memory|a
約束の地|やくそくのち|the promised land|a
星の海|ほしのうみ|vast ocean of stars|a
銀河の果て|ぎんがのはて|far edge of the galaxy|a
次元跳躍|じげんちょうやく|dimensional warp jump|a
時間旅行|じかんりょこう|time travel voyage|a
過去改変|かこかいへん|altering the past timeline|a
未来予知|みらいよち|foreseeing the future|a
記憶操作|きおくそうさ|memory manipulation|a
精神感応|せいしんかんのう|psychic telepathy link|a
念写|ねんしゃ|psychic thoughtography|a
霊視|れいし|seeing hidden spirits|a
除霊|じょれい|spirit exorcism purification|s
浄化|じょうか|cleansing purification|s
鎮魂|ちんこん|pacifying departed spirits|s
慰霊|いれい|honoring fallen souls|s
供物|くもつ|sacred altar offering|s
神酒|おみき|consecrated shrine sake|s
神馬|しんめ|sacred white shrine horse|s
神鹿|しんろく|sacred Nara messenger deer|s
神使|しんし|sacred animal messenger of kami|s
狐面|きつねめん|traditional painted fox mask|s
天狗面|てんぐめん|red long-nosed tengu mask|s
般若面|はんにゃめん|fierce Noh Hannya demon mask|s
能面|のうめん|carved classical Noh theater mask|s
おかめ|おかめ|smiling traditional fortune mask|s
ひょっとこ|ひょっとこ|playful comic festival mask|s
紙風船|かみふうせん|colorful Japanese paper balloon|s
万華鏡|まんげきょう|prismatic kaleidoscope|s
風車|かざぐるま|spinning pinwheel windmill|s
竹とんぼ|たけとんぼ|hand-spun bamboo dragonfly toy|s
けん玉|けんだま|traditional wooden cup-and-ball|s
お手玉|おてだま|embroidered cloth juggling beanbags|s
あやとり|あやとり|traditional cat's-cradle string game|s
双六|すごろく|traditional Japanese board game|s
百人一首|ひゃくにんいっしゅ|classical poetry karuta card game|s
かるた|かるた|traditional Japanese matching cards|s
福引|ふくびき|festival lucky lottery draw|s
屋形船|やかたぶね|lantern-lit traditional riverboat|s
鵜飼い|うかい|traditional cormorant torch fishing|s
茶摘み|ちゃつみ|spring green-tea leaf picking|s
潮干狩り|しおひがり|low-tide coastal clam digging|d
蛍狩り|ほたるがり|summer evening firefly watching|s
虫の声|むしのこえ|chorus of autumn evening insects|s
鈴虫|すずむし|bell-ringing autumn cricket|s
松虫|まつむし|pine-cricket autumn singer|s
鶯|うぐいす|Japanese bush warbler spring bird|s
時鳥|ほととぎす|summer cuckoo of classical poetry|s
燕|つばめ|spring barn swallow|d
千鳥|ちどり|coastal plover bird|s
白鳥|はくちょう|graceful white swan|d
鷲|わし|soaring golden eagle|d
鷹|たか|keen-eyed mountain hawk|s
隼|はやぶさ|blazing-fast peregrine falcon|a
梟|ふくろう|wise nocturnal owl|d
烏|からす|jet-black crow / raven|a
八咫烏|やたがらす|three-legged mythic sun crow|s
白蛇|しろへび|auspicious sacred white snake|s
錦鯉|にしきごい|ornamental patterned koi carp|s
金魚|きんぎょ|festival crimson goldfish|s
金魚すくい|きんぎょすくい|summer festival goldfish scooping|s
射的|しゃてき|festival cork-gun target game|s
輪投げ|わなげ|festival ring toss game|s
綿菓子|わたがし|fluffy festival cotton candy|s
林檎飴|りんごあめ|glossy red festival candy apple|s
かき氷|かきごおり|fluffy shaved summer ice|d
流し素麺|ながしそうめん|bamboo-flume chilled summer noodles|s
冷やし中華|ひやしちゅうか|chilled summer ramen salad|d
鍋料理|なべりょうり|communal winter hotpot cuisine|d
すき焼き|すきやき|sweet soy simmered beef hotpot|d
しゃぶしゃぶ|しゃぶしゃぶ|swished thin-sliced hotpot|d
おでん|おでん|winter simmering dashi broth stew|d
お好み焼き|おこのみやき|savory Osaka grilled pancake|d
たこ焼き|たこやき|sizzling octopus batter balls|d
もんじゃ焼き|もんじゃやき|Tokyo griddle batter specialty|d
焼きそば|やきそば|savory festival stir-fried noodles|d
鉄板焼き|てっぱんやき|iron-griddle seared cuisine|d
串カツ|くしかつ|crispy skewered Osaka cutlets|d
肉じゃが|にくじゃが|homestyle simmered beef and potato|d
豚汁|とんじる|hearty pork and root miso soup|d
雑炊|ぞうすい|soothing savory rice porridge|d
お茶漬け|おちゃづけ|green tea poured over warm rice|d
玉子丼|たまごどん|fluffy simmered egg rice bowl|d
カツ丼|かつどん|crispy cutlet and egg rice bowl|d
鰻重|うなじゅう|lacquer-box charcoal grilled eel|s
ひつまぶし|ひつまぶし|Nagoya three-way grilled eel rice|s
手巻き寿司|てまきずし|hand-rolled nori sushi cones|d
ちらし寿司|ちらしずし|festive scattered sashimi rice|s
巻き寿司|まきずし|rolled sushi maki|d
稲荷寿司|いなりずし|sweet tofu-pouch sushi|s
押し寿司|おしずし|pressed Kyoto box sushi|s
駅弁|えきべん|regional train-station bento box|d
`;
