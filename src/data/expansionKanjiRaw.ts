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
緑|みどり・りょく|green / greenery|N
抹|まつ|powder / rub (matcha)|D
煎|せん・い|steep / roast tea|D
碗|わん|porcelain teacup / bowl|D
湯|ゆ・とう|hot water / steam|D
呑|の・どん|drink / teacup|D
須|す・しゅ|essential / teapot|D
沸|わ・ふつ|boil / bubble up|D
騰|とう|rise / boil up|D
蒸|む・じょう|steam / steep|D
注|そそ・ちゅう|pour / pay attention|D
香|かお・こう|fragrance / aroma|D
渋|しぶ・じゅう|astringent / refined|D
適|てき|suitable / ideal|D
憩|けい・いこ|rest / tea break|D
午|ご|noon / afternoon|D
菓|か|sweets / confection|D
洋|よう|Western-style / ocean|D
羊|ひつじ・よう|sheep / yokan sweet|D
羹|かん|sweet jelly / soup|D
餅|もち・へい|mochi / rice cake|D
餡|あん|sweet red bean paste / filling|D
糖|とう|sugar / sweetness|D
蜂|はち・ほう|bee / honey|D
蜜|みつ|nectar / honey|D
牛|うし・ぎゅう|cow / milk|D
乳|ちち・にゅう|milk / dairy|D
喫|きつ|partake / café|D
珈|か|coffee / hairpin gem|D
琲|ひ|coffee / string of beads|D
焙|ばい・ほう|roast beans / dry-roast tea|D
際|きわ・さい|edge / by the window|D
看|かん|watch / signboard|D
板|いた・ばん|board / sign|D
暖|あたた・だん|warm / cozy|D
簾|すだれ・れん|split curtain / blind|D
屋|や・おく|shop / roof|D
堂|どう|hall / dining room|D
麺|めん|noodles / wheat flour|D
汁|しる・じゅう|broth / soup|D
醤|しょう|soy sauce / fermented paste|D
油|あぶら・ゆ|oil / cooking fat|D
噌|そ|miso / savory paste|D
酢|す・さく|vinegar / sour dressing|D
葱|ねぎ・そう|green onion / scallion|D
卵|たまご・らん|egg / ovum|D
飯|めし・はん|cooked rice / meal|D
握|にぎ・あく|grip / onigiri|D
饅|まん|steamed bun / manju|D
弁|べん|bento / speech|D
皿|さら|plate / saucer|D
鉢|はち|deep bowl / flowerpot|D
箸|はし|chopsticks / dining sticks|D
盆|ぼん|serving tray / Obon|D
巾|きん・はば|cloth / napkin|D
品|しな・ひん|goods / refinement|E
満|み・まん|full / satisfied|D
腹|はら・ふく|stomach / belly|D
旬|しゅん|peak season / ten-day period|N
舗|ほ|traditional shop / pave|D
収|おさ・しゅう|collect / receipt|D
馳|ち・は|feast / gallop|D
余|あま・よ|surplus / lingering|E
丁|てい・ちょう|polite / neat|E
寧|ねい|careful / polite|E
儀|ぎ|ceremony / manners|E
挨|あい|greeting / approach|E
拶|さつ|greeting / response|E
辞|じ・や|bow / word / resign|E
釈|しゃく|nod / interpret|E
恐|おそ・きょう|humbled / awe|E
縮|ちぢ・しゅく|shrink / obliged|E
慮|りょ|consideration / thoughtfulness|E
遣|つか・けん|care / dispatch|E
控|ひか・こう|reserved / hold back|E
厳|きび・げん|strict / solemn|E
端|はし・たん|neat / edge|E
様|さま・よう|honorable / manner|E
撫|な・ぶ|cherish / stroke|E
淑|しゅく|graceful / lady|E
式|しき|form / style / equation|E
慣|な・かん|custom / accustomed|E
用|もち・よう|use / purpose|D
調|しら・ちょう|tone / adjust|E
紹|しょう|introduce / inherit|E
介|かい|mediate / introduce|E
招|まね・しょう|invite / beckon|E
訪|おとず・ほう|visit / call on|E
歓|かん|welcome / joy|E
迎|むか・げい|welcome / greet|E
玄|げん|entryway / subtle|E
微|び|subtle / gentle smile|E
眼|め・がん|eye / gaze|E
差|さ・さ|difference / gaze|E
落|お・らく|calm / fall|D
裕|ゆう|abundant / composure|E
寛|かん|generous / tolerant|E
容|よう|contain / capacity|E
我|われ・が|self / restraint|E
基|もと・き|foundation / standard|L
原|はら・げん|original / principle|L
整|ととの・せい|arrange neatly / order|E
頓|とん|tidy / sudden|E
譲|ゆず・じょう|yield / humble|E
嫌|きら・けん|mood / dislike|E
沙|さ・しゃ|sand / news|E
汰|た|sift / neglect|E
陰|かげ・いん|shade / unseen favor|E
承|うけたまわ・しょう|acknowledge / humbly hear|E
了|りょう|finish / understood|E
拝|おが・はい|humbly view / pray|E
頂|いただ・ちょう|humbly receive / peak|E
戴|たい・いただ|humbly accept / wear on head|E
至|いた・し|utmost / reach|E
期|き・ご|period / occasion|D
居|い・きょ|reside / torii|N
参|まい・さん|visit shrine / join|E
段|だん|steps / tier|D
賽|さい|shrine offering / dice|N
銭|ぜに・せん|coin / small change|D
鈴|すず・れい|shrine bell / chime|N
馬|うま・ば|horse / ema plaque|N
籤|くじ・せん|fortune slip / lottery|N
吉|きち・よし|good fortune / auspicious|N
籠|かご・こも|shut in / lantern|S
暮|く・ぼ|dusk / daily living|N
黄|き・こう|yellow / twilight|N
昏|こん|dusk / twilight|N
茜|あかね|crimson madder / dusk red|N
咲|さ|bloom / blossom|N
梅|うめ・ばい|plum / rainy season|N
溜|た・りゅう|pool / accumulate|N
傘|かさ・さん|umbrella / parasol|N
蝉|せみ・せん|summer cicada / locust|N
杏|あんず・きょう|apricot / ginkgo|N
枯|か・こ|wither / winter wind|N
粉|こな・ふん|powder / fine snow|N
景|けい|scenery / view|N
路|みち・ろ|alley / path|N
畳|たたみ・じょう|fold / tatami / cobble|F
並|なら・へい|lined up / row|N
沿|そ・えん|alongside / follow along|N
射|い・しゃ|reflect / shine|N
街|まち・がい|town / avenue|N
緒|しょ・お|atmosphere / together|E
趣|おもむき・しゅ|taste / quiet charm|E
佇|たたず|stand serenely / linger|E
衣|ころも・い|garment / attire|F
私|わたし・し|private / personal|D
彩|いろど・さい|vivid color / tint|F
模|も|pattern / model|F
繍|しゅう|embroidery / needlework|F
絹|きぬ・けん|silk / fine cloth|F
綿|わた・めん|cotton / soft padding|F
糸|いと・し|thread / yarn|F
襟|えり・きん|collar / lapel|F
袖|そで・しゅう|sleeve / wing|F
裾|すそ|hem of skirt / foot of hill|F
紐|ひも|ribbon cord / tie|F
輪|わ・りん|ring / bracelet|F
革|かわ・かく|leather / reform|F
套|とう|cloak / overcoat|F
鞄|かばん|bag / satchel|F
櫛|くし|hair comb / comb through|F
型|かた・けい|style / model / type|F
頬|ほほ・きょう|cheek / side of face|F
睫|まつげ|eyelashes / lash line|F
郭|かく|outline / contour|F
均|きん|even / balanced|L
衡|こう|equilibrium / balance|L
識|しき|awareness / knowledge|L
拘|こだわ・こう|particular / devoted|F
皺|しわ|wrinkle / crease|F
磨|みが・ま|polish / refine|F
似|に・じ|suit / resemble|F
合|あ・ごう|fit / match / meet|D
身|み・しん|body / grooming|F
嗜|たしな・し|grooming / refined taste|F
縫|ぬ・ほう|stitch / sew|F
製|せい|crafted / made|F
沢|さわ・たく|luster / abundance|F
繊|せん|fine / delicate|F
細|ほそ・さい|slender / detailed|F
可|か|possible / dainty|E
憐|れん・あわ|lovely / dainty|F
楚|そ|neat / pure elegance|F
典|てん|classic / reference|E
衷|ちゅう|blend / inner heart|F
薔|しょう|rose / thorny bloom|F
薇|び|rose / wild fern|F
蝙|へん|bat motif / nocturnal wing|F
蝠|ふく|bat motif / fortune wing|F
庭|にわ・てい|garden / courtyard|N
園|その・えん|garden / park|N
予|よ|advance / schedule|D
宅|たく|home / residence|D
商|あきな・しょう|commerce / shop|D
公|おおやけ・こう|public / park|D
辺|あた・へん|side / vicinity|D
椅|い|chair / seat|D
棚|たな|shelf / bookshelf|D
随|ずい|essay / follow|E
栞|しおり|bookmark / guidebook|O
便|べん・びん|convenient / letter|D
箋|せん|stationery slip / note paper|E
筒|つつ・とう|envelope / cylinder|D
鉛|なまり・えん|lead / pencil|D
帳|ちょう|notebook / planner|D
漢|かん|kanji / Han|E
戸|と・こ|door / bewildered|D
雰|ふん|atmosphere / air|D
囲|かこ・い|surroundings / ambiance|D
漏|も・ろう|filter through / leak|N
扉|とびら・ひ|door / front page|D
掃|は・そう|sweep / clean|D
除|のぞ・じょ|remove / clean|D
濯|たく|rinse / laundry|D
改|あらた・かい|ticket gate / revise|T
札|ふだ・さつ|tag / ticket / bill|T
符|ふ|ticket / token|T
券|けん|ticket / pass|T
販|はん|vending / retail|T
貨|か|coin / currency|T
幣|へい|banknote / currency|T
釣|つ・ちょう|change / fishing|D
取|と・しゅ|take / read|D
接|せっ|touch / connect|T
触|ふ・しょく|touch / texture|T
誤|あやま・ご|error / mistake|T
故|ゆえ・こ|malfunction / reason|T
障|さわ・しょう|fault / obstacle|T
修|おさ・しゅう|repair / master|T
操|あやつ・そう|operate / controls|T
順|じゅん|order / sequence|T
源|みなもと・げん|power source / origin|T
充|み・じゅう|charge / fulfill|T
圏|けん|signal range / radius|T
換|か・かん|exchange / convert|T
削|けず・さく|delete / shave|T
保|たも・ほ|save / preserve|T
更|さら・こう|update / renew|T
認|みと・にん|confirm / authenticate|T
却|きゃく|reject / forget|T
列|れつ|queue / matrix|T
算|さん|calculate / math|L
額|がく・ひたい|amount / price|D
媒|ばい|medium / media|T
処|しょ|process / handle|T
延|の・えん|delay / extend|T
荷|に・か|load / luggage|T
込|こ|load / pack in|D
検|けん|search / verify|T
索|さく|search / look up|T
旧|きゅう|old / retro model|O
携|たずさ・けい|handheld / carry|T
帯|おび・たい|obi / portable|O
据|す・きょ|stationary / tabletop|O
置|お・ち|place / install|T
岐|き|branch / route split|O
択|たく|choice / select|O
肢|し|option / branch|O
周|まわ・しゅう|loop / surroundings|O
既|すで・き|already read / seen|S
未|み|unread / not yet|S
績|せき|achievement / record|O
達|たつ・だつ|achieve / reach|D
率|りつ・そつ|rate / probability|L
詰|つ・きつ|packed / softlocked|O
展|てん|unfold / develop|O
観|かん|view / worldview|O
駄|だ|bad / useless|O
版|はん|edition / print|O
掘|ほ・くつ|dig up / rare find|O
庫|こ・く|stock / inventory|O
値|ね・ち|price / value|D
価|あたい・か|value / price|D
漫|まん|manga / comic|O
誌|し|magazine / zine|O
資|し|materials / data|O
載|の・さい|serialize / post|O
脚|あし・きゃく|script / leg|O
詞|し|words / lyrics|O
属|ぞく|attribute / belong|O
推|お・すい|oshi / recommend|S
沼|ぬま・しょう|obsession / rabbit hole|S
萌|も・ほう|moe / sprout|S
評|ひょう|rate / review|O
批|ひ|critique / pin badge|O
偏|かたよ・へん|bias / niche devotion|O
管|くだ・かん|manage / store|T
積|つ・せき|pile up / integral|O
般|はん|general / ordinary|O
喪|も・そう|mojo / mourning|S
専|もっぱ・せん|specialty / dedicated|O
詳|くわ・しょう|detailed / thorough|O
網|あみ・もう|net / exhaustive|O
羅|ら|cover all / silk|O
購|こう|purchase / buy|D
確|たし・かく|certain / probability|L
仮|かり・か|hypothesis / temporary|L
析|せき|analyze / dissect|L
的|まと・てき|-like / target|L
矛|ほこ・む|spear / contradiction|L
条|じょう|condition / clause|L
件|けん|matter / condition|L
科|か|science / branch|L
摩|ま|friction / rub|L
擦|す・さつ|rub / friction|L
短|みじか・たん|short / mini|D
測|はか・そく|measure / predict|L
秀|ひい・しゅう|brilliant / excel|L
徹|てつ|all-nighter / thorough|S
逆|ぎゃく・さか|reverse / inverted|L
転|ころ・てん|turn / flip|D
睡|すい|sleep / drowsy|D
癖|くせ・へき|bedhead / quirk|S
隈|くま|dark under-eye circles / nook|S
倦|けん|weary / lethargy|S
怠|おこた・たい|sluggish / lazy|S
挙|あ・きょ|behavior / raise|S
吃|ども・きつ|stammer / stutter|S
避|さ・ひ|avoid / dodge|D
遮|さえぎ・しゃ|block out light / shield|S
即|そく|instant / immediate|S
養|やしな・よう|nutrition / nourish|D
陳|ちん|display on shelves / exhibit|D
蛍|ほたる・けい|fluorescent / firefly|T
裸|はだか・ら|bare / naked eye|S
緩|ゆる・かん|loose / relaxed|D
片|かた・へん|one-sided / tidy|D
埃|ほこり・あい|dust / fine specks|D
蓄|たくわ・ちく|stockpile / store|D
低|ひく・てい|low / humble|D
省|はぶ・しょう|save energy / omit|T
憊|はい|utterly exhausted / drained|S
建|た・けん|build / facade|D
劣|おと・れつ|inferior / fall behind|S
等|ひと・とう|equal / class|L
羨|うらや・せん|envy / admire wistfully|S
葛|くず・かつ|inner conflict / vine|S
藤|ふじ・とう|wisteria / conflict|S
眩|まぶ・げん|blindingly bright / dazzle|N
替|か・たい|change / swap|D
薄|うす・はく|thin / light outfit|F
丈|たけ・じょう|length / sturdy|F
掛|か・けい|hang / crossbody|D
缶|かん|tin / pin badge|O
留|と・りゅう|clip / hold|D
俯|うつむ・ふ|look down shyly / bow head|S
踏|ふ・とう|step / tread|D
賃|ちん|fare / wage|T
噂|うわさ|rumor / chatter|S
堵|と|relief / fence|E
両|りょう|both / pair|D
範|はん|scope / range|L
往|おう|round-trip / go|T
遭|あ・そう|encounter / run into|S
遇|ぐう|encounter / treat|S
褒|ほ・ほう|praise / compliment|D
揺|ゆ・よう|flustered / sway|S
加|くわ・か|add / photo filter|T
工|こう・く|craft / edit|T
稿|こう|post / draft|S
拡|ひろ・かく|spread / go viral|S
交|まじ・こう|exchange / cross|D
履|は・り|wear shoes / history|D
登|のぼ・とう|register / go to school|D
良|よ・りょう|good / fine|D
苺|いちご|strawberry / berry|D
党|とう|sweet tooth / group|D
代|か・だい|fee / generation|D
勘|かん|split bill / intuition|D
揃|そろ|matching / complete|D
粧|しょう|makeup / cosmetics|F
包|つつ・ほう|wrap / gift|D
乾|かわ・かん|cheers / dry|D
杯|はい・さかずき|cup / toast|D
寄|よ・き|drop by / gather|D
穴|あな・けつ|hidden gem / hole|D
施|ほどこ・し|facility / perform|D
噴|ふ・ふん|fountain / spout|N
廊|ろう|hallway / corridor|D
階|かい|stairs / floor|D
育|そだ・いく|raise / PE|D
勉|べん|study / effort|D
冗|じょう|joke / playful|S
拍|はく|clap / beat|S
採|と・さい|score / pick|D
得|え・とく|gain / score|D
唱|とな・しょう|sing / belt out|S
遊|あそ・ゆう|play / hang out|D
覧|らん|view / Ferris wheel|D
誕|たん|birthday / birth|D
誘|さそ・ゆう|invite / drag out|S
各|おのおの・かく|each / local train|T
横|よこ・おう|cross / side|D
賑|にぎ・しん|lively / bustling|S
快|こころよ・かい|pleasant / clear sky|N
到|とう|arrive / reach|T
距|きょ|distance / span|T
離|はな・り|distance / separate|T
爽|さわ・そう|fresh / breezy|N
簡|かん|simple / easy|D
夫|おっと・ふ|fine / all right|D
垢|あか・く|SNS account / grime|S
晒|さら|expose / post online|S
凍|こお・とう|freeze / account ban|S
煽|あお・せん|troll / provoke|S
厨|ちゅう|internet fanatic / kitchen|S
枠|わく|stream slot / frame|S
撮|と・さつ|snap a photo / shoot film|S
盛|も・せい|look extra cute / hype|S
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
};
