export type ExpansionDomain =
  | 'Daily & Dining'
  | 'Etiquette & Classic'
  | 'Nature & Seasons'
  | 'Fashion & Craft'
  | 'Tech & Transit'
  | 'Otaku & Media'
  | 'STEM & Logic'
  | 'Social & Subculture';

export interface ExpansionKanjiEntry {
  char: string;
  reading: string;
  meaning: string;
  domain: ExpansionDomain;
  tier: 'frontier';
}

export const EXPANSION_DOMAIN_MAP: Record<string, ExpansionDomain> = {
  D: 'Daily & Dining',
  E: 'Etiquette & Classic',
  N: 'Nature & Seasons',
  F: 'Fashion & Craft',
  T: 'Tech & Transit',
  O: 'Otaku & Media',
  L: 'STEM & Logic',
  S: 'Social & Subculture',
};

/**
 * Heroine Frontier Expansion Kanji (Stage V in the main library).
 * Covers every kanji outside the original 1,000 Base Core used across
 * Kuroha (600 words), Shiori (500 words), and Hina (400 words), plus
 * modern internet/subculture kanji.
 *
 * Compact format: char|reading|meaning|domainCode
 */
export const EXPANSION_KANJI_RAW = `
緑|みどり・りょく|green / greenery|N|14|2
抹|まつ|powder / rub (matcha)|D|8|1
煎|せん・い|steep / roast tea|D|13|1
碗|わん|porcelain teacup / bowl|D|13|1
湯|ゆ・とう|hot water / steam|D|12|2
呑|の・どん|drink / teacup|D|7|1
須|す・しゅ|essential / teapot|D|12|1
沸|わ・ふつ|boil / bubble up|D|8|2
騰|とう|rise / boil up|D|20|1
蒸|む・じょう|steam / steep|D|13|2
注|そそ・ちゅう|pour / pay attention|D|8|4
香|かお・こう|fragrance / aroma|D|9|2
渋|しぶ・じゅう|astringent / refined|D|11|1
適|てき|suitable / ideal|D|14|3
憩|けい・いこ|rest / tea break|D|16|1
午|ご|noon / afternoon|D|4|5
菓|か|sweets / confection|D|11|2
洋|よう|Western-style / ocean|D|9|4
羊|ひつじ・よう|sheep / yokan sweet|D|6|1
羹|かん|sweet jelly / soup|D|19|1
餅|もち・へい|mochi / rice cake|D|14|1
餡|あん|sweet red bean paste / filling|D|17|1
糖|とう|sugar / sweetness|D|16|1
蜂|はち・ほう|bee / honey|D|13|1
蜜|みつ|nectar / honey|D|14|1
牛|うし・ぎゅう|cow / milk|D|4|4
乳|ちち・にゅう|milk / dairy|D|8|2
喫|きつ|partake / café|D|12|2
珈|か|coffee / hairpin gem|D|9|1
琲|ひ|coffee / string of beads|D|12|1
焙|ばい・ほう|roast beans / dry-roast tea|D|12|1
際|きわ・さい|edge / by the window|D|14|3
看|かん|watch / signboard|D|9|1
板|いた・ばん|board / sign|D|8|2
暖|あたた・だん|warm / cozy|D|13|1
簾|すだれ・れん|split curtain / blind|D|19|1
屋|や・おく|shop / roof|D|9|4
堂|どう|hall / dining room|D|11|4
麺|めん|noodles / wheat flour|D|16|1
汁|しる・じゅう|broth / soup|D|5|1
醤|しょう|soy sauce / fermented paste|D|17|1
油|あぶら・ゆ|oil / cooking fat|D|8|2
噌|そ|miso / savory paste|D|14|1
酢|す・さく|vinegar / sour dressing|D|12|1
葱|ねぎ・そう|green onion / scallion|D|12|1
卵|たまご・らん|egg / ovum|D|7|2
飯|めし・はん|cooked rice / meal|D|12|4
握|にぎ・あく|grip / onigiri|D|12|1
饅|まん|steamed bun / manju|D|20|1
弁|べん|bento / speech|D|5|1
皿|さら|plate / saucer|D|5|2
鉢|はち|deep bowl / flowerpot|D|13|1
箸|はし|chopsticks / dining sticks|D|15|1
盆|ぼん|serving tray / Obon|D|9|1
巾|きん・はば|cloth / napkin|D|3|1
品|しな・ひん|goods / refinement|E|9|4
満|み.ちる・まん|full / satisfied|D|12|3
腹|はら・ふく|stomach / belly|D|13|3
旬|しゅん|peak season / ten-day period|N|6|1
舗|ほ|traditional shop / pave|D|15|1
収|おさ.める・しゅう|collect / receipt|D|4|3
馳|ち・は|feast / gallop|D|13|1
余|あま.る・よ|surplus / lingering|E|7|3
丁|てい・ちょう|polite / neat|E|2|1
寧|ねい|careful / polite|E|14|1
儀|ぎ|ceremony / manners|E|15|1
挨|あい|greeting / approach|E|10|1
拶|さつ|greeting / response|E|9|1
辞|や.める・じ|bow / word / resign|E|13|3
釈|しゃく|nod / interpret|E|11|1
恐|おそ・きょう|humbled / awe|E|10|3
縮|ちぢ.む・しゅく|shrink / obliged|E|17|1
慮|りょ|consideration / thoughtfulness|E|15|1
遣|つか.う・けん|care / dispatch|E|13|1
控|ひか・こう|reserved / hold back|E|11|1
厳|きび・げん|strict / solemn|E|17|1
端|はし・たん|neat / edge|E|14|1
様|さま・よう|honorable / manner|E|14|3
撫|な・ぶ|cherish / stroke|E|15|1
淑|しゅく|graceful / lady|E|11|1
式|しき|form / style / equation|E|6|3
慣|な・かん|custom / accustomed|E|14|3
用|もち.いる・よう|use / purpose|D|5|4
調|しら・ちょう|tone / adjust|E|15|3
紹|しょう|introduce / inherit|E|11|2
介|かい|mediate / introduce|E|4|2
招|まね・しょう|invite / beckon|E|8|3
訪|おとず・ほう|visit / call on|E|11|3
歓|かん|welcome / joy|E|15|2
迎|むか・げい|welcome / greet|E|7|3
玄|げん|entryway / subtle|E|5|1
微|び|subtle / gentle smile|E|13|1
眼|め・がん|eye / gaze|E|11|1
差|さ.す・さ|difference / gaze|E|10|3
落|お・らく|calm / fall|D|12|3
裕|ゆう|abundant / composure|E|12|1
寛|かん|generous / tolerant|E|13|1
容|よう|contain / capacity|E|10|3
我|われ・が|self / restraint|E|7|1
基|もと・き|foundation / standard|L|11|1
原|はら・げん|original / principle|L|10|3
整|ととの・せい|arrange neatly / order|E|16|1
頓|とん|tidy / sudden|E|13|1
譲|ゆず・じょう|yield / humble|E|20|1
嫌|きら・けん|mood / dislike|E|13|1
沙|さ・しゃ|sand / news|E|7|1
汰|た|sift / neglect|E|7|1
陰|かげ・いん|shade / unseen favor|E|11|1
承|うけたまわ・しょう|acknowledge / humbly hear|E|8|2
了|りょう|finish / understood|E|2|2
拝|おが.む・はい|humbly view / pray|E|8|2
頂|いただ.く・ちょう|humbly receive / peak|E|11|3
戴|いただ.く・たい|humbly accept / wear on head|E|17|1
至|いた・し|utmost / reach|E|6|1
期|き・ご|period / occasion|D|12|3
居|い・きょ|reside / torii|N|8|3
参|まい・さん|visit shrine / join|E|8|3
段|だん|steps / tier|D|9|3
賽|さい|shrine offering / dice|N|17|1
銭|ぜに・せん|coin / small change|D|14|1
鈴|すず・れい|shrine bell / chime|N|13|1
馬|うま・ば|horse / ema plaque|N|10|3
籤|くじ・せん|fortune slip / lottery|N|23|1
吉|よし・きち|good fortune / auspicious|N|6|1
籠|かご・こも|shut in / lantern|S|22|1
暮|く・ぼ|dusk / daily living|N|14|3
黄|き・こう|yellow / twilight|N|11|2
昏|こん|dusk / twilight|N|8|1
茜|あかね|crimson madder / dusk red|N|9|1
咲|さ|bloom / blossom|N|9|2
梅|うめ・ばい|plum / rainy season|N|10|1
溜|た・りゅう|pool / accumulate|N|13|1
傘|かさ・さん|umbrella / parasol|N|12|1
蝉|せみ・せん|summer cicada / locust|N|15|1
杏|あんず・きょう|apricot / ginkgo|N|7|1
枯|か・こ|wither / winter wind|N|9|2
粉|こな・ふん|powder / fine snow|N|10|2
景|けい|scenery / view|N|12|3
路|みち・ろ|alley / path|N|13|3
畳|たたみ・じょう|fold / tatami / cobble|F|12|2
並|なら・へい|lined up / row|N|8|2
沿|そ・えん|alongside / follow along|N|8|1
射|い.る・しゃ|reflect / shine|N|10|1
街|まち・がい|town / avenue|N|12|1
緒|お・しょ|atmosphere / together|E|14|3
趣|おもむき・しゅ|taste / quiet charm|E|15|1
佇|たたず|stand serenely / linger|E|7|1
衣|ころも・い|garment / attire|F|6|2
私|わたし・し|private / personal|D|7|4
彩|いろど・さい|vivid color / tint|F|11|1
模|も|pattern / model|F|14|1
繍|しゅう|embroidery / needlework|F|17|1
絹|きぬ・けん|silk / fine cloth|F|13|1
綿|わた・めん|cotton / soft padding|F|14|2
糸|いと・し|thread / yarn|F|6|2
襟|えり・きん|collar / lapel|F|18|1
袖|そで・しゅう|sleeve / wing|F|10|1
裾|すそ|hem of skirt / foot of hill|F|13|1
紐|ひも|ribbon cord / tie|F|10|1
輪|わ・りん|ring / bracelet|F|15|2
革|かわ・かく|leather / reform|F|9|2
套|とう|cloak / overcoat|F|10|1
鞄|かばん|bag / satchel|F|14|1
櫛|くし|hair comb / comb through|F|17|1
型|かた・けい|style / model / type|F|9|2
頬|ほほ・きょう|cheek / side of face|F|15|1
睫|まつげ・しょう|eyelashes / lash line|F|13|1
郭|かく|outline / contour|F|11|1
均|きん|even / balanced|L|7|2
衡|こう|equilibrium / balance|L|16|1
識|しき|awareness / knowledge|L|19|3
拘|こだわ・こう|particular / devoted|F|8|1
皺|しわ|wrinkle / crease|F|15|1
磨|みが・ま|polish / refine|F|16|2
似|に・じ|suit / resemble|F|7|3
合|あ・ごう|fit / match / meet|D|6|3
身|み・しん|body / grooming|F|7|3
嗜|たしな.む・し|grooming / refined taste|F|13|1
縫|ぬ・ほう|stitch / sew|F|16|1
製|せい|crafted / made|F|14|1
沢|さわ・たく|luster / abundance|F|7|1
繊|せん|fine / delicate|F|17|1
細|ほそ・さい|slender / detailed|F|11|2
可|か|possible / dainty|E|5|2
憐|れん・あわ|lovely / dainty|F|16|1
楚|そ|neat / pure elegance|F|13|1
典|てん|classic / reference|E|8|1
衷|ちゅう|blend / inner heart|F|10|1
薔|しょう|rose / thorny bloom|F|16|1
薇|び|rose / wild fern|F|16|1
蝙|へん|bat motif / nocturnal wing|F|15|1
蝠|ふく|bat motif / fortune wing|F|15|1
庭|にわ・てい|garden / courtyard|N|10|3
園|その・えん|garden / park|N|13|3
予|よ|advance / schedule|D|4|3
宅|たく|home / residence|D|6|3
商|あきな.う・しょう|commerce / shop|D|11|3
公|おおやけ・こう|public / park|D|4|4
辺|あた・へん|side / vicinity|D|5|2
椅|い|chair / seat|D|12|1
棚|たな|shelf / bookshelf|D|12|1
随|ずい|essay / follow|E|12|1
栞|しおり|bookmark / guidebook|O|10|1
便|べん・びん|convenient / letter|D|9|3
箋|せん|stationery slip / note paper|E|14|1
筒|つつ・とう|envelope / cylinder|D|12|2
鉛|なまり・えん|lead / pencil|D|13|1
帳|ちょう|notebook / planner|D|11|1
漢|かん|kanji / Han|E|13|4
戸|と・こ|door / bewildered|D|4|2
雰|ふん|atmosphere / air|D|12|1
囲|かこ.む・い|surroundings / ambiance|D|7|2
漏|も・ろう|filter through / leak|N|14|1
扉|とびら・ひ|door / front page|D|12|1
掃|は.く・そう|sweep / clean|D|11|2
除|のぞ.く・じょ|remove / clean|D|10|3
濯|たく|rinse / laundry|D|17|2
改|あらた.める・かい|revise / reform|T|7|2
札|ふだ・さつ|tag / ticket / bill|T|5|2
符|ふ|ticket / token|T|11|2
券|けん|ticket / pass|T|8|2
販|はん|vending / retail|T|11|2
貨|か|coin / currency|T|11|2
幣|へい|banknote / currency|T|15|1
釣|つ・ちょう|change / fishing|D|11|1
取|と・しゅ|take / read|D|8|3
接|せっ|touch / connect|T|11|2
触|ふ・しょく|touch / texture|T|13|2
誤|あやま・ご|error / mistake|T|14|3
故|ゆえ・こ|malfunction / reason|T|9|1
障|さわ.る・しょう|fault / obstacle|T|14|1
修|おさ.める・しゅう|repair / master|T|10|1
操|あやつ・そう|operate / controls|T|16|1
順|じゅん|order / sequence|T|12|2
源|みなもと・げん|power source / origin|T|13|1
充|み.てる・じゅう|charge / fulfill|T|6|1
圏|けん|signal range / radius|T|12|1
換|か・かん|exchange / convert|T|12|2
削|けず・さく|delete / shave|T|9|1
保|たも.つ・ほ|save / preserve|T|9|1
更|さら・こう|update / renew|T|7|3
認|みと・にん|confirm / authenticate|T|14|3
却|きゃく|reject / forget|T|7|1
列|れつ|queue / matrix|T|6|3
算|さん|calculate / math|L|14|2
額|がく・ひたい|amount / price|D|18|2
媒|ばい|medium / media|T|12|1
処|しょ|process / handle|T|5|3
延|の・えん|delay / extend|T|8|2
荷|に・か|load / luggage|T|10|2
込|こ.む|load / pack in|D|5|3
検|けん|search / verify|T|12|1
索|さく|search / look up|T|10|1
旧|きゅう|old / retro model|O|5|2
携|たずさ・けい|handheld / carry|T|13|1
帯|おび・たい|obi / portable|O|10|2
据|す・きょ|stationary / tabletop|O|11|1
置|お・ち|place / install|T|13|3
岐|き|branch / route split|O|7|1
択|たく|choice / select|O|7|1
肢|し|option / branch|O|8|1
周|まわ・しゅう|loop / surroundings|O|8|2
既|すで・き|already read / seen|S|10|1
未|み|unread / not yet|S|5|3
績|せき|achievement / record|O|17|2
達|たつ・だつ|achieve / reach|D|12|3
率|りつ・そつ|rate / probability|L|11|1
詰|つ・きつ|packed / softlocked|O|13|2
展|てん|unfold / develop|O|10|1
観|かん|view / worldview|O|18|3
駄|だ|bad / useless|O|14|1
版|はん|edition / print|O|8|2
掘|ほ・くつ|dig up / rare find|O|11|2
庫|こ・く|stock / inventory|O|10|2
値|ね・ち|price / value|D|10|3
価|あたい・か|value / price|D|8|1
漫|まん|manga / comic|O|14|1
誌|し|magazine / zine|O|14|2
資|し|materials / data|O|13|3
載|の.せる・さい|serialize / post|O|13|1
脚|あし・きゃく|script / leg|O|11|1
詞|し|words / lyrics|O|12|2
属|ぞく|attribute / belong|O|12|1
推|お・すい|oshi / recommend|S|11|1
沼|ぬま・しょう|obsession / rabbit hole|S|8|1
萌|も・ほう|moe / sprout|S|11|1
評|ひょう|rate / review|O|12|1
批|ひ|critique / pin badge|O|7|1
偏|かたよ・へん|bias / niche devotion|O|11|1
管|くだ・かん|manage / store|T|14|2
積|つ・せき|pile up / integral|O|16|3
般|はん|general / ordinary|O|10|2
喪|も・そう|mojo / mourning|S|12|1
専|もっぱ.ら・せん|specialty / dedicated|O|9|2
詳|くわ・しょう|detailed / thorough|O|13|1
網|あみ・もう|net / exhaustive|O|14|1
羅|ら|cover all / silk|O|19|1
購|こう|purchase / buy|D|17|1
確|たし・かく|certain / probability|L|15|3
仮|かり・か|hypothesis / temporary|L|6|1
析|せき|analyze / dissect|L|8|1
的|まと・てき|-like / target|L|8|3
矛|ほこ・む|spear / contradiction|L|5|1
条|じょう|condition / clause|L|7|1
件|けん|matter / condition|L|6|3
科|か|science / branch|L|9|3
摩|ま|friction / rub|L|15|1
擦|す・さつ|rub / friction|L|17|1
短|みじか・たん|short / mini|D|12|2
測|はか・そく|measure / predict|L|12|2
秀|ひい・しゅう|brilliant / excel|L|7|1
徹|てつ|all-nighter / thorough|S|15|1
逆|ぎゃく・さか|reverse / inverted|L|9|2
転|ころ・てん|turn / flip|D|11|4
睡|すい|sleep / drowsy|D|13|1
癖|くせ・へき|bedhead / quirk|S|18|1
隈|くま|dark under-eye circles / nook|S|12|1
倦|けん|weary / lethargy|S|11|1
怠|おこた・たい|sluggish / lazy|S|9|1
挙|あ.げる・きょ|behavior / raise|S|10|1
吃|ども・きつ|stammer / stutter|S|6|1
避|さ・ひ|avoid / dodge|D|16|1
遮|さえぎ・しゃ|block out light / shield|S|14|1
即|そく|instant / immediate|S|7|1
養|やしな.う・よう|nutrition / nourish|D|15|1
陳|ちん|display on shelves / exhibit|D|11|1
蛍|ほたる・けい|fluorescent / firefly|T|11|1
裸|はだか・ら|bare / naked eye|S|13|1
緩|ゆる・かん|loose / relaxed|D|15|1
片|かた・へん|one-sided / tidy|D|4|2
埃|ほこり・あい|dust / fine specks|D|10|1
蓄|たくわ・ちく|stockpile / store|D|13|1
低|ひく・てい|low / humble|D|7|2
省|はぶ.く・しょう|save energy / omit|T|9|2
憊|はい|utterly exhausted / drained|S|16|1
建|た・けん|build / facade|D|9|4
劣|おと・れつ|inferior / fall behind|S|6|1
等|ひと.しい・とう|equal / class|L|12|3
羨|うらや・せん|envy / admire wistfully|S|13|1
葛|くず・かつ|inner conflict / vine|S|11|1
藤|ふじ・とう|wisteria / conflict|S|18|1
眩|まぶ・げん|blindingly bright / dazzle|N|10|1
替|か・たい|change / swap|D|12|2
薄|うす・はく|thin / light outfit|F|16|2
丈|たけ・じょう|length / sturdy|F|3|1
掛|か・けい|hang / crossbody|D|11|3
缶|かん|tin / pin badge|O|6|2
留|と・りゅう|clip / hold|D|10|3
俯|うつむ・ふ|look down shyly / bow head|S|10|1
踏|ふ・とう|step / tread|D|15|1
賃|ちん|fare / wage|T|13|1
噂|うわさ|rumor / chatter|S|15|1
堵|と|relief / fence|E|11|1
両|りょう|both / pair|D|6|3
範|はん|scope / range|L|15|1
往|おう|round-trip / go|T|8|1
遭|あ・そう|encounter / run into|S|14|1
遇|ぐう|encounter / treat|S|12|1
褒|ほ・ほう|praise / compliment|D|15|1
揺|ゆ・よう|flustered / sway|S|12|1
加|くわ.える・か|add / photo filter|T|5|3
工|こう・く|craft / edit|T|3|4
稿|こう|post / draft|S|15|1
拡|ひろ.げる・かく|spread / go viral|S|8|1
交|まじ.わる・こう|exchange / cross|D|6|3
履|は・り|wear shoes / history|D|15|1
登|のぼ・とう|register / go to school|D|12|3
良|よ・りょう|good / fine|D|7|3
苺|いちご|strawberry / berry|D|8|1
党|とう|sweet tooth / group|D|10|2
代|か.わる・だい|fee / generation|D|5|4
勘|かん|split bill / intuition|D|11|1
揃|そろ|matching / complete|D|12|1
粧|しょう|makeup / cosmetics|F|12|1
包|つつ・ほう|wrap / gift|D|5|2
乾|かわ・かん|cheers / dry|D|11|2
杯|さかずき・はい|cup / toast|D|8|3
寄|よ・き|drop by / gather|D|11|3
穴|あな・けつ|hidden gem / hole|D|5|1
施|ほどこ・し|facility / perform|D|9|1
噴|ふ・ふん|fountain / spout|N|15|1
廊|ろう|hallway / corridor|D|12|1
階|かい|stairs / floor|D|12|2
育|そだ・いく|raise / PE|D|8|3
勉|べん|study / effort|D|10|4
冗|じょう|joke / playful|S|4|1
拍|はく|clap / beat|S|8|1
採|と・さい|score / pick|D|11|2
得|え.る・とく|gain / score|D|11|3
唱|とな.える・しょう|sing / belt out|S|11|1
遊|あそ・ゆう|play / hang out|D|12|3
覧|らん|view / Ferris wheel|D|17|1
誕|たん|birthday / birth|D|15|1
誘|さそ・ゆう|invite / drag out|S|14|1
各|おのおの・かく|each / local train|T|6|2
横|よこ・おう|cross / side|D|15|3
賑|にぎ・しん|lively / bustling|S|14|1
快|こころよ.い・かい|pleasant / clear sky|N|7|2
到|とう|arrive / reach|T|8|3
距|きょ|distance / span|T|12|1
離|はな・り|distance / separate|T|19|1
爽|さわ・そう|fresh / breezy|N|11|1
簡|かん|simple / easy|D|18|2
夫|おっと・ふ|fine / all right|D|4|3
垢|あか・く|SNS account / grime|S|9|1
晒|さら|expose / post online|S|10|1
凍|こお・とう|freeze / account ban|S|10|2
煽|あお・せん|troll / provoke|S|14|1
厨|ちゅう|internet fanatic / kitchen|S|12|1
枠|わく|stream slot / frame|S|8|1
撮|と・さつ|snap a photo / shoot film|S|15|1
盛|も・せい|look extra cute / hype|S|11|1
`.trim();

/**
 * Fallback real Japanese word pairs for internet/subculture frontier kanji
 * that may not yet appear twice across the 1,500 heroine words.
 */
export const EXPANSION_FALLBACK_WORDS: Record<string, Array<[string, string, string]>> = {
  垢: [
    ['本垢', 'ほんあか', 'main social account'],
    ['裏垢', 'うらあか', 'private alt account'],
  ],
  晒: [
    ['晒す', 'さらす', 'to expose or post publicly'],
    ['日晒し', 'ひざらし', 'sun-bleached'],
  ],
  凍: [
    ['凍結', 'とうけつ', 'account freeze / suspension'],
    ['冷凍', 'れいとう', 'frozen / deep freeze'],
  ],
  煽: [
    ['煽る', 'あおる', 'to provoke / hype up'],
    ['煽り', 'あおり', 'taunt / teasing remark'],
  ],
  厨: [
    ['厨房', 'ちゅうぼう', 'kitchen'],
    ['中二病厨', 'ちゅうにびょうちゅう', 'chuunibyou fanatic'],
  ],
  枠: [
    ['配信枠', 'はいしんわく', 'livestream slot'],
    ['枠組み', 'わくぐみ', 'framework / frame'],
  ],
  撮: [
    ['撮影', 'さつえい', 'photo shoot / filming'],
    ['自撮り', 'じどり', 'selfie photo'],
  ],
  盛: [
    ['盛れる', 'もれる', 'to look super photogenic'],
    ['大盛り', 'おおもり', 'large serving'],
  ],
  抹: [['抹消', 'まっしょう', 'erasure / deletion']],
  須: [['必須', 'ひっす', 'essential / mandatory']],
  騰: [['高騰', 'こうとう', 'sharp price surge']],
  憩: [['憩い', 'いこい', 'rest / quiet relaxation']],
  羹: [['水羊羹', 'みずようかん', 'chilled soft sweet bean jelly']],
  餡: [['餡子', 'あんこ', 'sweet red bean paste']],
  蜂: [['蜜蜂', 'みつばち', 'honeybee']],
  珈: [['珈琲豆', 'こーひーまめ', 'coffee beans']],
  琲: [['珈琲館', 'こーひーかん', 'coffee house']],
  焙: [['焙じる', 'ほうじる', 'to roast tea leaves']],
  堂: [['講堂', 'こうどう', 'auditorium / lecture hall']],
  醤: [['豆板醤', 'とうばんじゃん', 'chili bean paste']],
  饅: [['饅頭', 'まんじゅう', 'steamed sweet bun']],
  巾: [['雑巾', 'ぞうきん', 'cleaning cloth / rag']],
  旬: [['下旬', 'げじゅん', 'last third of a month']],
  舗: [['店舗', 'てんぽ', 'shop / retail store']],
  馳: [['馳せる', 'はせる', 'to gallop / send thoughts afar']],
  挨: [['挨拶状', 'あいさつじょう', 'formal greeting card']],
  拶: [['挨拶回り', 'あいさつまわり', 'making courtesy rounds']],
  慮: [['遠慮', 'えんりょ', 'polite restraint / holding back']],
  撫: [['撫でる', 'なでる', 'to stroke gently']],
  淑: [['貞淑', 'ていしゅく', 'modest / refined grace']],
  紹: [['自己紹介', 'じこしょうかい', 'self-introduction']],
  裕: [['富裕', 'ふゆう', 'wealthy / affluent']],
  寛: [['寛大', 'かんだい', 'generous / broad-minded']],
  頓: [['停頓', 'ていとん', 'standstill / deadlock']],
  譲: [['譲る', 'ゆずる', 'to yield / hand over']],
  沙: [['沙汰', 'さた', 'official notice / affair']],
  汰: [['淘汰', 'とうた', 'natural selection / weeding out']],
  戴: [['推戴', 'すいたい', 'honoring as a leader']],
  昏: [['昏睡', 'こんすい', 'deep stupor / coma']],
  茜: [['茜空', 'あかねぞら', 'madder-red sunset sky']],
  咲: [['遅咲き', 'おそざき', 'late-blooming']],
  溜: [['溜まる', 'たまる', 'to accumulate / pile up']],
  蝉: [['蝉時雨', 'せみしぐれ', 'chorus of cicadas like falling rain']],
  杏: [['杏仁豆腐', 'あんにんどうふ', 'almond jelly dessert']],
  沿: [['沿岸', 'えんがん', 'coastline / along the shore']],
  佇: [['佇む', 'たたずむ', 'to stand quietly still']],
  繍: [['錦繍', 'きんしゅう', 'brocade / vivid autumn foliage']],
  絹: [['絹糸', 'きぬいと', 'silk thread']],
  裾: [['裾野', 'すその', 'mountain foothills']],
  套: [['常套句', 'じょうとうく', 'stock phrase / cliché']],
  櫛: [['櫛目', 'くしめ', 'comb ridges / tooth marks']],
  頬: [['頬杖', 'ほおづえ', 'resting one\'s chin in hand']],
  睫: [['付け睫毛', 'つけまつげ', 'false eyelashes']],
  郭: [['城郭', 'じょうかく', 'castle walls / enclosure']],
  衡: [['平衡', 'へいこう', 'equilibrium / balance']],
  拘: [['拘束', 'こうそく', 'restraint / confinement']],
  皺: [['小皺', 'こじわ', 'fine lines / small wrinkles']],
  嗜: [['嗜好', 'しこう', 'personal taste / preference']],
  沢: [['贅沢', 'ぜいたく', 'luxury / extravagance']],
  憐: [['憐れむ', 'あわれむ', 'to feel deep compassion']],
  楚: [['楚々', 'そそ', 'neat and graceful']],
  衷: [['衷心', 'ちゅうしん', 'from the bottom of one\'s heart']],
  薔: [['薔薇色', 'ばらいろ', 'rose-colored / rosy future']],
  薇: [['白薔薇', 'しろばら', 'white rose']],
  蝙: [['大蝙蝠', 'おおこうもり', 'flying fox / giant bat']],
  蝠: [['蝙蝠傘', 'こうもりがさ', 'traditional Western umbrella']],
  椅: [['車椅子', 'くるまいす', 'wheelchair']],
  随: [['随時', 'ずいじ', 'at any time / as needed']],
  筒: [['水筒', 'すいとう', 'water bottle / thermos']],
  鉛: [['黒鉛', 'こくえん', 'graphite']],
  雰: [['雰囲気作り', 'ふんいきづくり', 'creating an atmosphere']],
  漏: [['漏れる', 'もれる', 'to leak out / slip through']],
  符: [['音符', 'おんぷ', 'musical note']],
  削: [['削減', 'さくげん', 'cutback / reduction']],
  据: [['見据える', 'みすえる', 'to gaze steadily ahead']],
  肢: [['四肢', 'しし', 'four limbs']],
  掘: [['発掘', 'はっくつ', 'excavation / unearthing']],
  脚: [['脚色', 'きゃくしょく', 'dramatization / adaptation']],
  沼: [['湖沼', 'こしょう', 'lakes and marshes']],
  萌: [['萌芽', 'ほうが', 'sprouting / early sign']],
  矛: [['矛先', 'ほこさき', 'spearhead / thrust of an argument']],
  擦: [['擦り傷', 'すりきず', 'scrape / graze']],
  癖: [['口癖', 'くちぐせ', 'habitual catchphrase']],
  隈: [['隈無く', 'くまなく', 'thoroughly / in every corner']],
  倦: [['倦む', 'うむ', 'to grow weary of']],
  吃: [['吃驚', 'びっくり', 'surprise / startle']],
  裸: [['裸足', 'はだし', 'barefoot']],
  埃: [['土埃', 'つちぼこり', 'cloud of dust']],
  憊: [['疲憊', 'ひはい', 'utter exhaustion']],
  等: [['平等', 'びょうどう', 'equality']],
  羨: [['羨ましい', 'うらやましい', 'envious / enviable']],
  葛: [['葛餅', 'くずもち', 'arrowroot mochi sweet']],
  藤: [['藤色', 'ふじいろ', 'wisteria violet']],
  眩: [['眩暈', 'めまい', 'dizziness / vertigo']],
  缶: [['空き缶', 'あきかん', 'empty can']],
  俯: [['俯瞰', 'ふかん', 'bird\'s-eye overview']],
  堵: [['安堵感', 'あんどかん', 'sense of relief']],
  遭: [['遭難', 'そうなん', 'distress / accident in mountains or sea']],
  遇: [['待遇', 'たいぐう', 'treatment / working conditions']],
  苺: [['苺大福', 'いちごだいふく', 'strawberry mochi']],
  党: [['政党', 'せいとう', 'political party']],
  勘: [['勘違い', 'かんちがい', 'misunderstanding']],
  揃: [['勢揃い', 'せいぞろい', 'full lineup']],
  噴: [['噴火', 'ふんか', 'volcanic eruption']],
  廊: [['回廊', 'かいろう', 'cloister / gallery corridor']],
  冗: [['冗長', 'じょうちょう', 'redundant / wordy']],
  誕: [['誕生', 'たんじょう', 'birth / emergence']],
  賑: [['賑わう', 'にぎわう', 'to bustle with crowds']],
  距: [['長距離', 'ちょうきょり', 'long distance']],
  爽: [['爽快', 'そうかい', 'exhilarating / refreshing']],
};
