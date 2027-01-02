import { BETA_MODE2_CARDS } from './betaMode2Mock';
import { MODE2_BISHOUJO_HINTS } from './hints/mode2BishoujoHints';
import { getKanjiCompoundLinks, type KanjiCompoundLink } from './kanjiStructureGraph';
import type { SharedCastEncounter } from '../engine/airi/airiMemoryProfile';
import {
  classifySemanticRelationship,
  matchConceptFamilies,
} from '../engine/airi/airiSemantics';
import { KanjiEntry, Mode2WordMemory } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';

export interface AiriCuratedKanjiCoaching {
  /** Vivid human/everyday scene in AI.RI's deadpan-caring kuudere voice (zero spoilers, zero stroke jargon) */
  scene: string;
  /** Natural conversational word/sound intuition (never robotic "Pairs with X in Y") */
  wordStory: string;
  /** Optional meaning-specific clues keyed by lowercase meaning for multi-meaning / Select-All coaching */
  meaningClues?: Record<string, string>;
}

/**
 * AI.RI Shirokami's bespoke personalized kanji coaching library.
 * Written in the same vivid, scene-grounded, human spirit as Mode 2's Bishoujo hints, * tailored to AI.RI's 5-archetype kuudere voice (Origami · Tsukiko · Kanade · Rei · Mashiro).
 * Zero stroke counts. Zero textbook radical jargon. Zero answer spoilers.
 */
export const AIRI_CURATED_KANJI_COACHING: Record<string, AiriCuratedKanjiCoaching> = {
  // === Playtester Highlighted & Notorious Hard Kanji ===
  '噂': {
    scene: 'Picture hushed voices rippling down a school hallway before anyone actually checks the facts, everyone has heard it, nobody can prove who started it.',
    wordStory: 'Listen to how naturally 「うわさ」 (uwasa) rolls off the tongue in 「噂話」 (うわさばなし), the kind of whispered talk that travels faster than truth.',
    meaningClues: {
      rumor: 'Think of an unverified story passed quietly from person to person until the whole room knows it.',
      gossip: 'That juicy, hushed talk about someone the moment they step out of the hallway.',
      chatter: 'Idle back-and-forth talk circulating around town or a classroom.',
    },
  },
  '倦': {
    scene: 'That heavy late-afternoon slump when your shoulders drop, your eyes glaze over, and even lifting a stylus feels like wading through wet concrete.',
    wordStory: 'You run into it in 「倦怠感」 (けんたいかん), the drained, zero-battery feeling after pushing yourself too long without a break.',
    meaningClues: {
      weariness: 'Not sudden pain, just that slow, bone-deep exhaustion that creeps in when your battery hits zero.',
      fatigue: 'Mental and physical burnout when you have been repeating the same grind too long.',
      boredom: 'Losing all spark for something you used to enjoy because it went stale.',
      tired: 'When your stamina quietly runs dry and even sitting upright takes effort.',
    },
  },
  '憂': {
    scene: 'Staring out at gray rain on a Sunday evening, feeling a quiet ache in your chest over something you cannot quite fix yet.',
    wordStory: 'It anchors 「憂鬱」 (ゆううつ), that cloudy, heavy-hearted mood that settles in when worries pile up.',
  },
  '鬱': {
    scene: 'A dense forest canopy so thick that almost no sunlight gets through, and the same heavy, stifling feeling inside an overcast mind.',
    wordStory: 'Read 「うつ」 (utsu) when describing a dark, weighed-down mood, or lush overgrown gloom in literature.',
  },
  '儚': {
    scene: 'Cherry blossoms drifting off a branch before you can even catch one, gorgeous precisely because it vanishes in a blink.',
    wordStory: 'Read 「はかない」 (hakanai) in anime lyrics and poetry for moments too brief and delicate to hold onto.',
  },
  '憧': {
    scene: 'Looking up at someone on stage or across a sunlit courtyard and quietly thinking, "One day, I want to stand where they are."',
    wordStory: 'Heard constantly in 「憧れ」 (あこがれ), that bright, slightly aching admiration for a dream or role model.',
  },
  '懐': {
    scene: 'Opening an old pencil case or hearing a song from three summers ago and feeling a sudden warm tug in your chest.',
    wordStory: 'You hear it in 「懐かしい」 (なつかしい), warm affection for an old memory, or tucking something close to your chest.',
  },
  '寂': {
    scene: 'Walking home after a festival ends, when the lantern street goes quiet and your footsteps sound twice as loud.',
    wordStory: 'Shows up in 「寂しい」 (さびしい), that hush when a lively room empties out and leaves you by yourself.',
  },
  '穏': {
    scene: 'A windless morning harbor where the water looks like smooth glass and nobody is raising their voice.',
    wordStory: 'Heard in 「穏やか」 (おだやか), gentle weather, an unhurried tone, or a heart that refuses to panic.',
  },
  '繊': {
    scene: 'Spun silk thread thin enough to snap if you breathe too hard, anything requiring surgical, feather-light touch.',
    wordStory: 'Appears in 「繊細」 (せんさい), describing finely woven craft, subtle art, or someone who notices the tiniest emotional shift.',
  },
  '絆': {
    scene: 'The invisible tether between teammates who do not even need to speak before covering each other’s blind spot.',
    wordStory: 'Read 「きずな」 (kizuna) across nearly every anime finale, an unbreakable tie forged through shared trials.',
  },
  '誓': {
    scene: 'Placing a hand over your heart under a night sky and promising something you refuse to take back, no matter the cost.',
    wordStory: 'You hear 「ちかう」 (chikau) and 「誓約」 (せいやく) whenever characters lock in a solemn vow.',
  },
  '癒': {
    scene: 'Coming in from freezing rain, wrapping both hands around a warm mug, and feeling the tension finally melt out of your shoulders.',
    wordStory: 'Shows up everywhere as 「癒し」 (いやし), comfort that gently mends a tired mind or body.',
  },
  '嘘': {
    scene: 'Someone smiling a fraction too fast while insisting everything is totally fine, when both of you know it is not.',
    wordStory: 'Read 「うそ」 (uso), the classic anime gasp of disbelief or a deliberate fib.',
  },
  '罠': {
    scene: 'A shiny treasure chest sitting suspiciously alone in the exact center of an empty dungeon room.',
    wordStory: 'Read 「わな」 (wana), a clever setup waiting for someone careless enough to step right into it.',
  },
  '謎': {
    scene: 'A locked-room clue with one missing page, every piece is on the table, yet the answer still slips behind a curtain.',
    wordStory: 'Read 「なぞ」 (nazo) in detective stories and 「謎解き」 (なぞとき) puzzle games.',
  },
  '鍵': {
    scene: 'Sliding metal teeth into a stubborn brass lock until it clicks, or finding the single clue that unlocks an entire case.',
    wordStory: 'Read 「かぎ」 (kagi), both what hangs on your keychain and the decisive piece in a mystery.',
  },

  // === Core Foundation & High-Frequency Multi-Meaning Kanji ===
  '電': {
    scene: 'The invisible current racing through overhead train wires, phone lines, and every glowing neon sign across Tokyo at night.',
    wordStory: 'Think of 「電車」 (でんしゃ, train) gliding down the tracks or 「電話」 (でんわ, phone) ringing on your desk, both start right here.',
  },
  '門': {
    scene: 'Two tall doors framing the entrance to a temple courtyard or estate. What architectural threshold stands between outside and inside?',
    wordStory: 'You see it in 「正門」 (せいもん, main entrance) and 「専門」 (せんもん, a specialized field or school of thought).',
    meaningClues: {
      gate: 'Picture two tall panels framing the entrance to a school, shrine, or estate. What structure do you walk through to enter?',
      'shrine gate': 'Think of the sacred wooden entryway standing at the threshold of traditional grounds.',
      'clan / sect': 'Look past physical doors to a group of disciples or specialists gathered under one master’s school, like in 「専門」. Which social grouping fits?',
    },
  },
  '内': {
    scene: 'Step past a doorway out of the rain, or look past a box wall to what sits enclosed behind it. Which spatial position are we naming?',
    wordStory: 'You hear it in 「国内」 (こくない, domestic) and 「案内」 (あんない, guiding someone around).',
    meaningClues: {
      inside: 'Picture stepping past a wall out of the cold rain into a sheltered room. Which spatial side are you standing on?',
      within: 'Think of staying on the enclosed side of a border, room, or time limit rather than stepping outside it.',
    },
  },
  '外': {
    scene: 'Step past the front door into open air, or look beyond a country’s borders. Which spatial direction points away from home?',
    wordStory: 'Anchors 「外国」 (がいこく, abroad) and 「意外」 (いがい, unexpected, literally beyond expectation).',
    meaningClues: {
      outside: 'Think of leaving a sheltered room for the open street beyond its walls.',
      exterior: 'The outward-facing side exposed to open air rather than tucked indoors.',
    },
  },
  '間': {
    scene: 'Sunlight slipping right through two half-open doors, creating a pocket of space, or a brief pause between two moments.',
    wordStory: 'Shows up in 「時間」 (じかん, time) and 「人間」 (にんげん, human being, literally living in the space among people).',
    meaningClues: {
      interval: 'Think of the gap or pause stretching between two events or beats.',
      between: 'The middle space sitting directly between A and B.',
      room: 'An enclosed living space inside a traditional house, like 「居間」 (living space).',
      space: 'The physical opening or gap separating two things.',
    },
  },
  '聞': {
    scene: 'Leaning close to a slightly cracked door so you can catch what people inside the room are saying.',
    wordStory: 'Used daily in 「新聞」 (しんぶん, newspaper, fresh news gathered from everywhere) and 「聞く」 (きく).',
    meaningClues: {
      hear: 'Sound naturally reaching your ears even when you were not trying.',
      listen: 'Actively tuning in to music or someone’s voice.',
      ask: 'Checking in with someone to get an answer from them.',
    },
  },
  '問': {
    scene: 'Stopping at someone’s doorway to knock and pose a direct question before stepping inside.',
    wordStory: 'Every quiz and test runs on 「問題」 (もんだい, problem/question) and 「質問」 (しつもん).',
  },
  '開': {
    scene: 'Two hands unlatching a wooden bar so closed doors swing wide and let the daylight pour in.',
    wordStory: 'Heard on trains and elevators as 「開く」 (あく / ひらく) and when an event kicks off in 「開始」 (かいし).',
  },
  '閉': {
    scene: 'Pulling the shutters tight and latching the center bolt at the end of a long day.',
    wordStory: 'The exact opposite of 「開」, you see it on elevator buttons as 「閉」 (しめる) and store signs at 「閉店」 (へいてん).',
  },
  '晴': {
    scene: 'Waking up after a night of rain to a spotless blue sky where not a single cloud is left overhead.',
    wordStory: 'Heard in every weather forecast as 「晴れ」 (はれ) and in 「素晴らしい」 (すばらしい, wonderful).',
  },
  '清': {
    scene: 'Cold mountain spring water so crystal-clear you can count every pebble resting on the streambed.',
    wordStory: 'Appears in 「清潔」 (せいけつ, spotless/hygienic) and 「清い」 (きよい), untouched clarity.',
  },
  '静': {
    scene: 'A library just before closing time, pages turning softly, rain tapping outside, zero commotion.',
    wordStory: 'Read 「しずか」 (shizuka) whenever someone lowers their voice and lets the room settle.',
  },
  '精': {
    scene: 'Polishing raw grain or raw focus until every impurity is stripped away and only pure essence remains.',
    wordStory: 'Anchors 「精神」 (せいしん, spirit/mindset) and 「精密」 (せいみつ, ultra-fine precision).',
  },
  '情': {
    scene: 'The warmth or pulse behind someone’s eyes, what moves the heart before cold logic catches up.',
    wordStory: 'Forms 「感情」 (かんじょう, emotion), 「友情」 (ゆうじょう, friendship), and 「情報」 (じょうほう, intel/information).',
  },
  '待': {
    scene: 'Standing by the station ticket gate glancing at your watch while a friend runs three minutes late.',
    wordStory: 'You hear 「待って！」 (まって！) in practically every anime episode when someone tells another character not to run ahead.',
  },
  '持': {
    scene: 'Wrapping your fingers securely around an umbrella handle or carrying a lunch bag all the way to school.',
    wordStory: 'In 「気持ち」 (きもち, feelings you carry inside) and 「持つ」 (もつ, keeping something in hand).',
  },
  '時': {
    scene: 'The steady, unhurried march of the sun across the sky, and the ticking hands on a classroom wall clock.',
    wordStory: 'Anchors 「時計」 (とけい · tokei, clock/watch) and 「時代」 (じだい · jidai, an entire era or generation).',
    meaningClues: {
      time: 'The continuous flow measured by clocks, schedules, and memories.',
      hour: 'The exact counter for o’clock timestamps like 「三時」 (three o’clock).',
      occasion: 'A particular moment or point when something happens.',
    },
  },
  '特': {
    scene: 'One standout item pulled out of an ordinary row because it has a status none of the others share.',
    wordStory: 'Front and center in 「特別」 (とくべつ, one-of-a-kind) and 「特急」 (とっきゅう, limited express train).',
  },
  '詩': {
    scene: 'Words chosen with rhythmic care so even four short lines feel like quiet music on paper.',
    wordStory: 'Read 「し」 (shi) in 「詩人」 (しじん) and 「歌詞」 (かし, song lyrics).',
  },
  '教': {
    scene: 'Standing by a chalkboard walking someone step by step through an idea until the lightbulb finally clicks on.',
    wordStory: 'It starts 「教室」 (きょうしつ, classroom) and 「教科書」 (きょうかしょ, textbook).',
    meaningClues: {
      teach: 'Guiding someone step by step so a skill or answer clicks.',
      faith: 'Used in 「宗教」 (religion/creed) for a structured set of beliefs.',
      doctrine: 'A formal body of principles handed down by a school or tradition.',
    },
  },
  '作': {
    scene: 'Rolling up your sleeves at a workbench, turning raw materials or a blank page into something real.',
    wordStory: 'Shows up in 「作品」 (さくひん, a creative work/piece) and 「作戦」 (さくせん, a crafted battle plan).',
    meaningClues: {
      make: 'Shaping raw ingredients, code, or ideas into a finished object.',
      build: 'Putting parts together with intention from scratch.',
      'work / creation': 'The finished art, film, or manuscript someone produces.',
    },
  },
  '早': {
    scene: 'Stepping outside while the morning mist is still cool, or finishing a sprint before anyone else hits the line.',
    wordStory: 'Heard every morning in 「おはよう」 (お早う) and 「早朝」 (そうちょう, first light of dawn).',
    meaningClues: {
      early: 'Ahead of schedule, like waking up right at sunrise.',
      fast: 'Quick off the mark, wrapping something up in record time.',
    },
  },
  '雨': {
    scene: 'Beads of water drumming steadily against an umbrella canopy and turning the pavement into a dark mirror.',
    wordStory: 'Read 「あめ」 (ame) in 「大雨」 (おおあめ, heavy downpour) and 「梅雨」 (つゆ, the June wet season).',
  },
  '雪': {
    scene: 'Silent white flakes drifting past a streetlight until every rooftop and railing disappears under soft powder.',
    wordStory: 'Read 「ゆき」 (yuki) in 「吹雪」 (ふぶき, blizzard) and 「雪だるま」 (snowman).',
  },
  '雲': {
    scene: 'Slow white billows drifting across an afternoon sky, changing shapes whenever the wind shifts.',
    wordStory: 'Read 「くも」 (kumo), floating high in 「入道雲」 (giant summer thunderhead).',
  },
  '雷': {
    scene: 'A sudden jagged crack splitting a dark sky followed by a deep rumble that rattles every windowpane.',
    wordStory: 'Read 「かみなり」 (kaminari) and seen in 「落雷」 (らくらい, a bolt striking the ground).',
  },
  '霧': {
    scene: 'Stepping onto a mountain trail at dawn where everything ten feet ahead dissolves into pale white haze.',
    wordStory: 'Read 「きり」 (kiri) in 「濃霧」 (のうむ, thick blanket obscuring the road).',
  },
  '山': {
    scene: 'Three jagged ridges climbing into the skyline behind a quiet Japanese town.',
    wordStory: 'Read 「やま」 (yama) in 「富士山」 (ふじさん, Mt. Fuji) and 「登山」 (とざん, climbing peaks).',
  },
  '川': {
    scene: 'Clear current winding smoothly between grassy embankments where students bike home at sunset.',
    wordStory: 'Read 「かわ」 (kawa) along riverbanks and in classic Japanese family names like 「小川」.',
  },
  '海': {
    scene: 'Salty breeze, rhythmic surf rolling up the sand, and blue horizon stretching farther than you can see.',
    wordStory: 'Read 「うみ」 (umi) in 「海外」 (かいがい, overseas) and 「海岸」 (かいがん, coastline).',
  },
  '風': {
    scene: 'Curtains billowing inward by an open classroom window on a warm spring afternoon.',
    wordStory: 'Read 「かぜ」 (kaze) in 「台風」 (たいふう, typhoon) and 「風景」 (ふうけい, scenery).',
    meaningClues: {
      wind: 'Moving air ruffling hair, leaves, and open window curtains.',
      style: 'A distinct manner or vibe, like 「和風」 (Japanese-style).',
      manner: 'How something looks, dresses, or carries itself.',
    },
  },
  '空': {
    scene: 'Tipping your chin up to watch planes trace white streaks across an endless blue ceiling, or opening a box and finding nothing inside.',
    wordStory: 'Read 「そら」 (sora) when looking up, and 「から」 (kara) in 「空っぽ」 (completely emptied out).',
    meaningClues: {
      sky: 'The vast open expanse overhead where clouds and birds drift.',
      empty: 'Hollow or vacant, nothing left inside a cup, seat, or box.',
      void: 'Open, unoccupied space with nothing filling it.',
    },
  },
  '天': {
    scene: 'Everything arching impossibly high above the clouds, where weather, constellations, and old myths live.',
    wordStory: 'Starts 「天気」 (てんき, daily weather forecast) and 「天使」 (てんし, angel).',
  },
  '気': {
    scene: 'Invisible steam rising from a hot teacup, and the unspoken vibe or energy you sense the second you walk into a room.',
    wordStory: 'Lives inside 「天気」 (てんき, weather), 「元気」 (げんき, lively health), and 「気持ち」 (きもち, inner mood).',
    meaningClues: {
      spirit: 'Your inner drive, vitality, and mental energy.',
      mind: 'Attention and intention, what your focus is set on.',
      air: 'Invisible atmosphere, vapor, or the ambient vibe of a space.',
      mood: 'The emotional weather you feel inside right now.',
    },
  },
  '心': {
    scene: 'What invisible center inside your chest speeds up when you are nervous and settles when someone actually understands you?',
    wordStory: 'Read 「こころ」 (kokoro) in 「安心」 (あんしん, peace of mind) and 「中心」 (ちゅうしん, very center).',
    meaningClues: {
      heart: 'What quiet center inside your chest races when you are tense and calms when you feel safe?',
      spirit: 'Not muscle or bone, ask what invisible inner drive stays steady when your body gets tired.',
      'heart / spirit': 'Look past physical limbs to the inner seat of feeling, resolve, and quiet character.',
      'core / essence': 'Strip away the outer shell of an idea or object until only the central truth remains, like in 「核心」.',
    },
  },
  '愛': {
    scene: 'Caring deeply enough about someone that protecting their peace matters more than winning an argument.',
    wordStory: 'Read 「あい」 (ai) in 「愛情」 (あいじょう, deep affection) and 「恋愛」 (れんあい, romance).',
  },
  '恋': {
    scene: 'Heart skipping a beat when a particular person walks through the doorway, sweet, restless longing.',
    wordStory: 'Read 「こい」 (koi) in 「初恋」 (はつこい, first crush) and 「恋人」 (こいびと, romantic partner).',
  },
  '夢': {
    scene: 'Drifting off past midnight into a surreal world, or holding onto an ambition you still want to chase while awake.',
    wordStory: 'Read 「ゆめ」 (yume) in 「悪夢」 (あくむ, nightmare) and 「夢中」 (むちゅう, totally absorbed in something).',
  },
  '影': {
    scene: 'A dark silhouette stretching across the sidewalk under a low orange sunset, quiet proof that light is shining nearby.',
    wordStory: 'Read 「かげ」 (kage) in 「影響」 (えいきょう, influence/impact) and 「撮影」 (さつえい, filming/photography).',
  },
  '魂': {
    scene: 'The spark that stays fiercely alive inside a hero even when their body is battered and exhausted.',
    wordStory: 'Read 「たましい」 (tamashii), classic shonen dialogue whenever someone pours their whole being into one strike.',
  },
  '鉄': {
    scene: 'Heavy forged metal ringing against an anvil, cold, unbending, and strong enough to carry express trains.',
    wordStory: 'Read 「てつ」 (tetsu) in 「地下鉄」 (ちかてつ, subway) and 「黒鉄」 (くろがね, Kurogane itself).',
  },
  '極': {
    scene: 'Pushing past ninety-nine percent all the way to the absolute edge, where ordinary effort turns into mastery.',
    wordStory: 'Read 「きわみ」 (kiwami) in Kurogane’s own Mode 3 trials, and 「北極」 (ほっきょく, the North Pole).',
  },
  '桜': {
    scene: 'Soft pink petals turning April walkways into snowdrifts right as a new Japanese school year begins.',
    wordStory: 'Read 「さくら」 (sakura), unmistakable every spring during 「花見」 petal-viewing picnics.',
  },
  '光': {
    scene: 'Morning sunbeams cutting cleanly through blinds and catching tiny dust motes floating in the air.',
    wordStory: 'Read 「ひかり」 (hikari) in 「日光」 (にっこう, sunlight) and 「観光」 (かんこう, sightseeing).',
  },
  '星': {
    scene: 'Tiny silver pinpricks waking up one by one across a clear midnight sky far outside city glare.',
    wordStory: 'Read 「ほし」 (hoshi) in 「星空」 (ほしぞら, starry sky) and 「惑星」 (わくせい, planet).',
  },
  '夜': {
    scene: 'Streetlamps buzzing on, convenience store windows glowing bright, and the city finally exhaling after dark.',
    wordStory: 'Read 「よる」 (yoru) in 「今夜」 (こんや, tonight) and 「深夜」 (しんや, deep after midnight).',
  },
  '朝': {
    scene: 'Cool pale sunlight, kettle whistling, and students hurrying toward the first train of the day.',
    wordStory: 'Read 「あさ」 (asa) in 「朝食」 (ちょうしょく, breakfast) and 「毎朝」 (まいあさ, every single morning).',
  },
  '明': {
    scene: 'Sun and moon sharing the same frame, clear, well-lit, and easy to see straight through.',
    wordStory: 'Powers 「明日」 (あした, tomorrow), 「説明」 (せつめい, making an idea clear), and 「明るい」 (あかるい).',
    meaningClues: {
      bright: 'Flooded with clean light, or a warm, cheerful vibe.',
      clear: 'Obvious, unmistakable, with zero fog hiding the facts.',
      light: 'Illumination chasing shadows out of a dark room.',
    },
  },
  '暗': {
    scene: 'Flipping the room switch off at midnight, or trying to memorize lines quietly inside your head.',
    wordStory: 'Read 「くらい」 (kurai) for dim rooms, and 「暗記」 (あんき, memorizing silently by heart).',
  },
  '休': {
    scene: 'A weary traveler leaning back in the cool shade of a roadside tree to catch their breath.',
    wordStory: 'Heard happily in 「休み」 (やすみ, day off / break) and 「夏休み」 (なつやすみ, summer vacation).',
  },
  '体': {
    scene: 'Your physical frame from head to toe, the vessel that carries your stamina through every long day.',
    wordStory: 'Read 「からだ」 (karada) in 「体育」 (たいいく, P.E. class) and 「体調」 (たいちょう, physical condition).',
  },
  '道': {
    scene: 'A winding stone footpath climbing up to a shrine, or a lifelong martial discipline you walk step by step.',
    wordStory: 'Read 「みち」 (michi) on street signs, and 「どう」 in 「剣道」 (kendo) and 「茶道」 (tea ceremony).',
    meaningClues: {
      road: 'A literal street, trail, or route leading from here to there.',
      way: 'A method, philosophy, or traditional discipline practiced over a lifetime.',
      path: 'Both a walkable lane and the course you choose in life.',
    },
  },
  '迷': {
    scene: 'Standing at a five-way alley intersection spinning your phone map around, unsure which turn leads home.',
    wordStory: 'Shows up in 「迷路」 (めいろ, maze/labyrinth) and 「迷子」 (まいご, a lost child).',
  },
  '逃': {
    scene: 'Spotting trouble from half a block away and sprinting down the nearest side alley before it catches you.',
    wordStory: 'Read 「にげる」 (nigeru), classic RPG battle command when a boss is way above your level.',
  },
  '追': {
    scene: 'Running full speed down a station platform trying to catch up to someone before the train doors shut.',
    wordStory: 'Read 「おう」 (ou) in 「追跡」 (ついせき, pursuit) and 「追加」 (ついか, adding something on).',
  },
  '戦': {
    scene: 'Two rivals locking eyes across a silent arena right before the decisive clash begins.',
    wordStory: 'Read 「たたかう」 (tatakau) in 「作戦」 (さくせん, strategy) and 「挑戦」 (ちょうせん, challenge).',
  },
  '勝': {
    scene: 'Raising your fist when the scoreboard hits zero and your side comes out on top.',
    wordStory: 'Read 「かつ」 (katsu) in 「優勝」 (ゆうしょう, championship trophy) and 「勝負」 (しょうぶ, a match).',
  },
  '守': {
    scene: 'Stepping in front of something precious under a safe roof, or honoring a promise you swore not to break.',
    wordStory: 'Read 「まもる」 (mamoru) in 「お守り」 (おまもり, a protective shrine charm).',
  },
  '信': {
    scene: 'Handing someone your backup without double-checking, because their word is solid enough to rely on.',
    wordStory: 'Drives 「信じる」 (しんじる), 「自信」 (じしん, self-confidence), and 「信号」 (しんごう, traffic signal).',
  },
  '真': {
    scene: 'Stripping away filters, rumors, and guesses until only the raw, unaltered fact remains.',
    wordStory: 'Shows up in 「写真」 (しゃしん, photograph, capturing reality) and 「真実」 (しんじつ, the unvarnished fact).',
  },
  '忘': {
    scene: 'Walking into a room with total purpose, stopping cold, and realizing the thought completely evaporated.',
    wordStory: 'Read 「わすれる」 (wasureru) in 「忘れ物」 (わすれもの, an item accidentally left behind).',
  },
  '覚': {
    scene: 'Opening your eyes wide right as an alarm goes off, or locking a brand-new kanji firmly into long-term memory.',
    wordStory: 'Used in 「覚える」 (おぼえる, committing something to memory) and 「感覚」 (かんかく, physical sense).',
    meaningClues: {
      remember: 'Locking an idea or kanji solidly into your memory.',
      memorize: 'Studying something until you can recall it on command.',
      awake: 'Snapping out of sleep or realizing the truth suddenly.',
    },
  },
  '涙': {
    scene: 'Warm drops spilling down your cheek at the quiet credits of a story that hit way too close to home.',
    wordStory: 'Read 「なみだ」 (namida), unmistakable in emotional manga panels and 「感涙」 (tears of gratitude).',
  },
  '笑': {
    scene: 'Someone cracking a deadpan joke so unexpected that you cannot hold back a genuine grin.',
    wordStory: 'Read 「わらう」 (warau) and seen everywhere in 「笑顔」 (えがお, a bright smiling face).',
  },
  '泣': {
    scene: 'Shoulders shaking quietly in the rain when holding everything in is no longer an option.',
    wordStory: 'Read 「なく」 (naku) in 「泣き顔」 (なきがお, tearful expression).',
  },
  '眠': {
    scene: 'Eyelids growing impossibly heavy past 1 AM while your textbook gently drifts out of focus.',
    wordStory: 'Read 「ねむる」 (nemuru) and 「眠い」 (ねむい), what hits hard during late-night sessions.',
  },
  '話': {
    scene: 'Two friends leaning across a café table trading stories long after their drinks went cold.',
    wordStory: 'Read 「はなす」 (hanasu) in 「会話」 (かいわ, conversation) and 「電話」 (でんわ, phone call).',
  },
  '語': {
    scene: 'Not just casual chatter, an entire structured language, tale, or vocabulary system.',
    wordStory: 'Ends 「日本語」 (にほんご, Japanese) and 「物語」 (ものがたり, an epic story/tale).',
  },
  '読': {
    scene: 'Curled up in a quiet corner flipping page after page of a manga volume you swore you would stop ten minutes ago.',
    wordStory: 'Read 「よむ」 (yomu) in 「読書」 (どくしょ, cozy reading time).',
  },
  '書': {
    scene: 'Ink gliding smoothly across crisp notebook paper as you put a thought into lasting words.',
    wordStory: 'Read 「かく」 (kaku) in 「図書館」 (としょかん, library) and 「辞書」 (じしょ, dictionary).',
  },
  '買': {
    scene: 'Tapping your transit card at the convenience store register and walking out with a warm melonpan.',
    wordStory: 'Read 「かう」 (kau) in 「買い物」 (かいもの, a shopping run).',
  },
  '売': {
    scene: 'Placing a crisp price tag on a shelf display and handing goods across the counter to a customer.',
    wordStory: 'Read 「うる」 (uru) in 「自動販売機」 (vending machine) and 「売り切れ」 (sold out!).',
  },
  '食': {
    scene: 'Saying "itadakimasu" over a steaming bowl of ramen after a long, freezing walk.',
    wordStory: 'Read 「たべる」 (taberu) in 「食事」 (しょくじ, a meal) and 「食堂」 (しょくどう, cafeteria).',
  },
  '飲': {
    scene: 'Popping open a chilled green tea bottle from a glowing roadside vending machine.',
    wordStory: 'Read 「のむ」 (nomu) in 「飲み物」 (のみもの, any beverage).',
  },
  '学': {
    scene: 'Desks lined up by sunny windows, notebooks open, slowly turning tricky mysteries into second nature.',
    wordStory: 'Lives inside 「学校」 (がっこう, school), 「学生」 (がくせい, student), and 「科学」 (かがく, science).',
  },
  '校': {
    scene: 'The familiar building with a shoe-locker entrance, rooftop fence, and chimes ringing between periods.',
    wordStory: 'Finishes 「学校」 (がっこう), 「高校」 (こうこう, high school), and 「校庭」 (こうてい, campus yard).',
  },
  '生': {
    scene: 'A green shoot pushing up through fresh spring soil, raw vitality, beginning, and everyday existence.',
    wordStory: 'Everywhere in 「生活」 (せいかつ, daily living), 「先生」 (せんせい, teacher), and 「誕生日」 (たんじょうび, birthday).',
    meaningClues: {
      life: 'Living, breathing existence, what pulses in every living thing.',
      birth: 'Coming into the world for the very first time.',
      raw: 'Uncooked, fresh, or live, like 「生放送」 (live broadcast).',
      student: 'Suffix for a learner, as in 「学生」 or 「生徒」.',
    },
  },
  '本': {
    scene: 'Both the deep root anchoring a tree in place and the stacked paper pages sitting on your desk.',
    wordStory: 'Read 「ほん」 (hon) for a printed volume, and 「もと」 in 「日本」 (にほん, origin of the sun).',
    meaningClues: {
      book: 'A bound printed volume you open and read.',
      origin: 'The fundamental root or true starting source of something.',
      true: 'Genuine, main, or real, as in 「本当」 (really/truly).',
    },
  },
  '車': {
    scene: 'Wheels turning smoothly down asphalt or humming along commuter rails at rush hour.',
    wordStory: 'Read 「くるま」 (kuruma) on the street, and 「しゃ」 in 「電車」 (train) and 「自転車」 (bicycle).',
  },
  '駅': {
    scene: 'Ticket gates beeping, platform melodies playing, and commuters streaming off an arriving train.',
    wordStory: 'Read 「えき」 (eki) on every glowing blue railway sign across Japan.',
  },
  '神': {
    scene: 'Stepping past a vermilion torii gate into cedar silence where ancient spirits are said to watch over the town.',
    wordStory: 'Read 「かみ」 (kami) in 「神社」 (じんじゃ, Shinto shrine) and 「神秘」 (しんぴ, sacred mystery).',
  },
  '鬼': {
    scene: 'Horned figures from Japanese folklore, fierce, formidable, and the classic "it" chasing everyone in tag.',
    wordStory: 'Read 「おに」 (oni) in folktales and 「吸血鬼」 (きゅうけつき, vampire).',
  },
  '魔': {
    scene: 'Glowing arcane circles, cursed blades, and otherworldly forces lurking past the edges of reason.',
    wordStory: 'Read 「ま」 (ma) in 「魔法」 (まほう, magic) and 「魔王」 (まおう, dark overlord).',
  },
  '剣': {
    scene: 'A straight, balanced double-edged blade drawn cleanly from its scabbard in a fantasy duel.',
    wordStory: 'Read 「けん」 (ken) in 「剣道」 (kendo) and 「聖剣」 (せいけん, holy sword).',
  },
  '刀': {
    scene: 'Picture folded steel with a single curved edge drawn cleanly from a scabbard rather than double-edged straight metal. What weapon fits?',
    wordStory: 'Read 「かたな」 (katana) or 「とう」 in 「名刀」 (めいとう, famed folded steel).',
    meaningClues: {
      blade: 'Picture the sharp cutting edge of folded steel forged single-sided by a smith. Which part or weapon comes to mind?',
      katana: 'Which iconic curved single-edged Japanese sword is forged fold by fold in traditional smithies?',
    },
  },
  '国': {
    scene: 'Borders drawn cleanly around a homeland, its flag, its people, and its shared culture.',
    wordStory: 'Read 「くに」 (kuni) in 「外国」 (がいこく, abroad) and 「国際」 (こくさい, international).',
  },
  '家': {
    scene: 'A warm porch light waiting for you at the end of a long train ride, and the family gathered behind the door.',
    wordStory: 'Read 「いえ」 (ie) for a dwelling, and 「か」 in 「家族」 (かぞく, family) or 「作家」 (author).',
  },
  '友': {
    scene: 'Think of someone who stays on your side without keeping score, or texts to check that you made it home after dark. Which human bond fits?',
    wordStory: 'Read 「とも」 (tomo) in 「友達」 (ともだち) and 「友情」 (ゆうじょう).',
    meaningClues: {
      friend: 'Think of the person you trade quiet trust with, who stays in your corner without asking for anything back. Which bond fits?',
      ally: 'Picture someone standing shoulder to shoulder on your side when the odds get rough, covering your blind spot.',
      companion: 'Someone walking the same stretch of road beside you rather than watching from afar.',
    },
  },
  '花': {
    scene: 'Bright petals opening in a sunny courtyard or arranged neatly in a ceramic vase.',
    wordStory: 'Read 「はな」 (hana) in 「花火」 (はなび, fireworks, "fire blossoms" in the night sky).',
  },
  '火': {
    scene: 'Warm orange tongues flickering over campfire wood, bright, lively, and dangerous if left unchecked.',
    wordStory: 'Read 「ひ」 (hi) in 「花火」 (はなび, fireworks) and 「火曜日」 (かようび, Tuesday).',
  },
  '水': {
    scene: 'Cool clear liquid pouring into a glass on a humid August afternoon.',
    wordStory: 'Read 「みず」 (mizu) in 「水泳」 (すいえい, swimming) and 「水曜日」 (すいようび, Wednesday).',
  },
  '木': {
    scene: 'Tall trunk and leafy branches swaying gently along a quiet park walkway.',
    wordStory: 'Read 「き」 (ki) in 「木曜日」 (もくようび, Thursday) and 「並木」 (なみき, tree-lined avenue).',
  },
  '林': {
    scene: 'A light cluster of trees standing together, smaller and sunnier than a deep, endless forest.',
    wordStory: 'Read 「はやし」 (hayashi) in countryside groves and 「森林」 (しんりん, woodlands).',
  },
  '森': {
    scene: 'Dense towering canopy stretching in every direction where moss covers the roots and birds echo overhead.',
    wordStory: 'Read 「もり」 (mori), deeper and wilder than a small two-tree grove.',
  },
  '金': {
    scene: 'It shines, holds real value, and unlike iron it refuses to rust away in the elements. Which prized substance comes to mind?',
    wordStory: 'Read 「かね」 (kane) in 「お金」 (おかね) and 「きん」 in 「金曜日」 (Friday).',
    meaningClues: {
      gold: 'It gleams, carries high value, and unlike iron it refuses to rust even after centuries. Which prized element fits?',
      money: 'Every vending machine and shop counter asks for it before handing anything across. Not the item itself, just what pays for it.',
      metal: 'Think past soft wood and brittle stone to forged material that conducts heat, gleams under polish, and builds blades or rails like 「金属」. Which class of substance fits?',
      wealth: 'Not a single coin in your pocket, but the accumulated store of value someone builds up over time.',
    },
  },
  '銀': {
    scene: 'Cool, moonlight-colored metal gleaming on a second-place medal or a sleek watch band.',
    wordStory: 'Read 「ぎん」 (gin) in 「銀行」 (ぎんこう, bank) and 「銀河」 (ぎんが, Milky Way galaxy).',
  },
  '日': {
    scene: 'The bright golden disk climbing over the eastern horizon, and each single square on a wall calendar.',
    wordStory: 'At the heart of 「日本」 (にほん, Japan) and 「毎日」 (まいにち, every single day).',
    meaningClues: {
      sun: 'The blazing star lighting up the daytime sky.',
      day: 'A single 24-hour date on the calendar.',
      japan: 'Abbreviation for the country itself in compounds like 「来日」.',
    },
  },
  '月': {
    scene: 'A pale silver crescent hanging quietly above rooftops, and the cycle marking twelve pages of a calendar.',
    wordStory: 'Read 「つき」 (tsuki) in the night sky and 「がつ」 when naming months like 「四月」 (April).',
    meaningClues: {
      moon: 'The glowing orb orbiting quietly in the night sky.',
      month: 'One of the twelve chapters of a calendar year.',
    },
  },
  '落': {
    scene: 'Autumn leaves drifting down off a maple branch, or a coin slipping quietly from your coat pocket.',
    wordStory: 'Read 「おちる」 (ochiru) in 「落雷」 (らくらい, lightning strike coming down) and 「落ち着く」 (calming down).',
  },
  '見': {
    scene: 'Turning your eyes toward a sunset skyline, or spotting a hidden detail nobody else noticed.',
    wordStory: 'Read 「みる」 (miru) in 「意見」 (いけん, point of view) and 「発見」 (はっけん, discovery).',
  },
  '知': {
    scene: 'An arrow hitting the exact mark, when a hazy guess turns into solid, verified understanding.',
    wordStory: 'Read 「しる」 (shiru) in 「知識」 (ちしき, knowledge) and 「通知」 (つうち, notification).',
  },
  '思': {
    scene: 'Resting your chin in your hand by a window, quietly turning an idea over in your mind.',
    wordStory: 'Read 「おもう」 (omou) in 「思い出」 (おもいで, cherished memories) and 「不思議」 (mystery).',
  },
  '感': {
    scene: 'That instant ripple inside your chest when a melody, breeze, or kind word actually lands.',
    wordStory: 'Powers 「感謝」 (かんしゃ, gratitude), 「感動」 (かんどう, being deeply moved), and 「感覚」 (sensation).',
  },
  '音': {
    scene: 'Raindrops tapping glass, piano keys echoing down a hall, or the click of footsteps nearby.',
    wordStory: 'Read 「おと」 (oto) in 「音楽」 (おんがく, music) and 「発音」 (はつおん, pronunciation).',
  },
  '楽': {
    scene: 'Listening to your favorite track with headphones on, zero pressure, easy rhythm, genuine enjoyment.',
    wordStory: 'Lives in 「音楽」 (おんがく, music) and 「楽しい」 (たのしい, genuinely fun/comfortable).',
    meaningClues: {
      music: 'Melodies and instruments, as in 「音楽」.',
      fun: 'Enjoyable, upbeat, making time fly by.',
      comfort: 'Easygoing and free of strain, like 「楽勝」 (an easy win).',
    },
  },
  '声': {
    scene: 'Recognizing a close friend’s tone across a crowded train platform before you even spot their face.',
    wordStory: 'Read 「こえ」 (koe) in 「声優」 (せいゆう, anime voice actor) and 「大声」 (loud shout).',
  },
  '歌': {
    scene: 'Humming a chorus softly on the walk home until the lyrics stick in your head all week.',
    wordStory: 'Read 「うた」 (uta) in 「歌手」 (かしゅ, singer) and 「歌詞」 (かし, lyrics).',
  },
  '力': {
    scene: 'Pushing a heavy door open with steady resolve, physical muscle, stamina, or real capability.',
    wordStory: 'Read 「ちから」 (chikara) in 「努力」 (どりょく, persistent effort) and 「実力」 (true skill).',
  },
  '動': {
    scene: 'A parked train jolting smoothly forward, anything shifting out of stillness into lively motion.',
    wordStory: 'Read 「うごく」 (ugoku) in 「動物」 (どうぶつ, animals) and 「運動」 (うんどう, exercise).',
  },
  '新': {
    scene: 'Peeling the crisp wrap off a brand-new notebook or stepping into a fresh chapter with zero scratches.',
    wordStory: 'Read 「あたらしい」 (atarashii) in 「新聞」 (しんぶん, newspaper) and 「新年」 (New Year).',
  },
  '古': {
    scene: 'A weathered paperback tucked on the bottom shelf of a secondhand shop, yellowed pages full of history.',
    wordStory: 'Read 「ふるい」 (furui) in 「古本」 (ふるほん, secondhand book) and 「古代」 (ancient era).',
  },
  '高': {
    scene: 'Standing on an observation deck looking down at city rooftops, or flinching slightly at a pricey menu.',
    wordStory: 'Read 「たかい」 (takai) in 「高校」 (high school) and 「最高」 (さいこう, the absolute peak).',
    meaningClues: {
      high: 'Elevated far above ground level, like a tower or mountain.',
      tall: 'Stretching noticeably upward in stature.',
      expensive: 'Carrying a steep price tag at the counter.',
    },
  },
  '安': {
    scene: 'Sighing with relief inside a cozy, sheltered room, or spotting a bargain sticker that saves your wallet.',
    wordStory: 'Lives in 「安心」 (あんしん, total relief), 「安全」 (あんぜん, safety), and 「安い」 (やすい, affordable).',
    meaningClues: {
      cheap: 'Easy on your wallet, a bargain price.',
      safe: 'Sheltered from harm, steady and secure.',
      peaceful: 'Calm and untroubled, letting your shoulders relax.',
    },
  },
  // === High-Frequency Official Jōyō Essentials (Everyday Literacy Coverage) ===
  '合': {
    scene: 'Two puzzle pieces sliding together with a soft click, or two friends arriving at the station gate at the exact same minute.',
    wordStory: 'Shows up constantly in 「試合」 (しあい, match) and 「都合」 (つごう, convenience), whenever parts come together cleanly.',
  },
  '代': {
    scene: 'Passing the baton to the next runner, or swapping one ticket for another when someone steps in for you.',
    wordStory: 'Heard daily in 「時代」 (じだい, historical era) and 「代わり」 (かわり, taking someone else’s place).',
  },
  '氏': {
    scene: 'The printed placard beside a front door or the formal surname written on an official envelope.',
    wordStory: 'You hear it in 「彼氏」 (かれし, boyfriend) and 「氏名」 (しめい, full legal name).',
  },
  '調': {
    scene: 'Checking every dial on a soundboard before a show, or flipping through files until the facts line up.',
    wordStory: 'Anchors 「調べる」 (しらべる, to check into) and 「体調」 (たいちょう, physical condition).',
  },
  '用': {
    scene: 'Picking the right tool off the workbench for an errand that actually needs doing today.',
    wordStory: 'Used everywhere in 「用意」 (ようい, preparation) and 「利用」 (りよう, putting something to practical service).',
  },
  '期': {
    scene: 'Circling a stretch of weeks on a school calendar, from opening day straight to final exams.',
    wordStory: 'Lives inside 「学期」 (がっき, school term) and 「期待」 (きたい, looking forward to an outcome).',
  },
  '公': {
    scene: 'A sunlit neighborhood park where anyone can sit on a bench without a membership card.',
    wordStory: 'Heard constantly in 「公園」 (こうえん, city park) and 「公式」 (こうしき, official release).',
  },
  '野': {
    scene: 'Wide open green turf stretching past the edge of town, whether a ballpark diamond or sunlit farmland.',
    wordStory: 'Anchors 「野菜」 (やさい, fresh produce) and 「野球」 (やきゅう, baseball).',
  },
  '取': {
    scene: 'Reaching across a counter to pick up your parcel, or grabbing a quick note before you forget it.',
    wordStory: 'Everyday staple in 「取る」 (とる, to grab or pick up) and 「取引」 (とりひき, business deal).',
  },
  '以': {
    scene: 'Drawing a crisp line on a timeline and pointing strictly to everything before or after that mark.',
    wordStory: 'Shows up constantly in 「以前」 (いぜん, earlier on) and 「以上」 (いじょう, at least or above).',
  },
  '午': {
    scene: 'The sun sitting directly overhead at twelve sharp, splitting the clock cleanly into morning and later.',
    wordStory: 'Printed on every timetable in 「午前」 (ごぜん, AM) and 「午後」 (ごご, PM).',
  },
  '原': {
    scene: 'Tracing a river all the way back to its untouched headwaters, or walking across a wide unplowed meadow.',
    wordStory: 'Lives in 「原因」 (げんいん, root cause) and 「高原」 (こうげん, highland plateau).',
  },
  '交': {
    scene: 'Two busy avenues meeting at a crosswalk, or people trading greetings and ideas back and forth.',
    wordStory: 'You see it on every street sign in 「交差点」 (こうさてん, intersection) and 「交通」 (こうつう, traffic).',
  },
  '昨': {
    scene: 'Flipping your desk calendar back by one single sheet to what happened twenty-four hours ago.',
    wordStory: 'Used daily in 「昨日」 (きのう, the day before today) and 「昨年」 (さくねん, last year).',
  },
  '増': {
    scene: 'Watching a modest stack of coins or unread messages quietly grow taller week by week.',
    wordStory: 'Shows up in 「増える」 (ふえる, to go up in number) and 「増加」 (ぞうか, steady rise).',
  },
  '減': {
    scene: 'Watching your phone battery bar or rainwater puddle slowly shrink down toward empty.',
    wordStory: 'Paired against 「増」 in 「減る」 (へる, to drop down) and 「減速」 (げんそく, slowing down).',
  },
  '私': {
    scene: 'A quiet hand resting over your own chest, or a notebook tucked strictly out of public view.',
    wordStory: 'One of the first words learners speak: 「私」 (わたし) and 「私立」 (しりつ, non-public academy).',
  },
  '住': {
    scene: 'Hanging your coat inside the apartment where your mail arrives and your lights turn on every evening.',
    wordStory: 'Heard in 「住所」 (じゅうしょ, street address) and 「住む」 (すむ, making a place your home).',
  },
  '曜': {
    scene: 'The seven rotating labels printed across the top row of every weekly planner.',
    wordStory: 'Appears seven times a week in 「月曜日」 (げつようび, Monday) through 「日曜日」 (にちようび, Sunday).',
  },
  '緑': {
    scene: 'Fresh spring leaves catching sunlight over a park path, or the calm emerald tint of steeped sencha.',
    wordStory: 'Read 「みどり」 (midori) on traffic lights and 「新緑」 (しんりょく, fresh young foliage).',
  },
  '黄': {
    scene: 'Autumn ginkgo leaves carpeting a Tokyo sidewalk, or the bright caution stripe along a train platform.',
    wordStory: 'Heard in 「黄色」 (きいろ, sunny hue) and 「黄金」 (おうごん, gleaming precious tone).',
  },
  '歯': {
    scene: 'What you brush twice a day in front of the bathroom mirror, or the interlocking notches on a clockwork gear.',
    wordStory: 'Read 「は」 (ha) in 「歯医者」 (はいしゃ, dentist) and 「歯車」 (はぐるま, cogwheel).',
  },
  '泳': {
    scene: 'Gliding forward through cool blue pool lanes with steady strokes and rhythmic breaths.',
    wordStory: 'Shows up in 「泳ぐ」 (およぐ, moving through water) and 「水泳」 (すいえい, pool sports).',
  },
  '他': {
    scene: 'Looking past your own chair toward everyone else sitting in the next aisle over.',
    wordStory: 'Heard daily in 「他人」 (たにん, someone outside your circle) and 「その他」 (そのた, the rest).',
  },
  '妻': {
    scene: 'The partner standing beside a spouse in a wedding photo or sharing the evening table at home.',
    wordStory: 'Read 「つま」 (tsuma) in 「夫婦」 / 「夫妻」 (ふさい, married couple).',
  },
  '若': {
    scene: 'High-school sneakers sprinting up station stairs, full of early-chapter energy and years still ahead.',
    wordStory: 'Used constantly in 「若い」 (わかい, early in life) and 「若者」 (わかもの, college-age crowd).',
  },
  '皆': {
    scene: 'Scanning a full homeroom where every single seat is occupied and nobody got left out.',
    wordStory: 'Heard in almost every polite greeting: 「皆さん」 (みなさん) and 「皆様」 (みなさま).',
  },
  '晩': {
    scene: 'Streetlamps flickering on right after dusk as commuters head home for a hot dinner.',
    wordStory: 'Used nightly in 「今晩」 (こんばん, tonight) and 「晩ご飯」 (ばんごはん, evening meal).',
  },
  '税': {
    scene: 'That small extra percentage tacked onto the bottom line of every convenience store receipt.',
    wordStory: 'Printed on every price tag in 「消費税」 (しょうひぜい, sales levy) and 「税込」 (ぜいこみ).',
  },
  '職': {
    scene: 'Clocks punching in at nine AM, uniforms, and the career path written on a resume.',
    wordStory: 'Heard constantly in 「就職」 (しゅうしょく, landing a career) and 「転職」 (てんしょく, switching careers).',
  },
  '費': {
    scene: 'Opening your monthly budget sheet to see where your Yen quietly flowed out for transit and meals.',
    wordStory: 'Shows up in 「消費」 (しょうひ, consumption) and 「交通費」 (こうつうひ, transit allowance).',
  },
  '歳': {
    scene: 'Adding one more candle to a birthday cake as another year turns cleanly on the calendar.',
    wordStory: 'Used for counting birthdays in 「二十歳」 (はたち, turning twenty) and 「お歳暮」 (おせいぼ).',
  },
  '求': {
    scene: 'Reaching out steadily toward a goal you refuse to let go of, or posting a help-wanted sign in a shop window.',
    wordStory: 'Heard in 「求める」 (もとめる, to seek after) and 「求人」 (きゅうじん, hiring notice).',
  },
  '側': {
    scene: 'Standing cleanly on the left or right flank of a hallway rather than blocking the middle lane.',
    wordStory: 'Seen on every escalator sign: 「右側」 (みぎがわ) and 「左側」 (ひだりがわ).',
  },
  '英': {
    scene: 'A foreign-language textbook on a school desk, or a standout figure admired across stories.',
    wordStory: 'Every student knows 「英語」 (えいご, language class) and 「英雄」 (えいゆう, legendary champion).',
  },
  '糸': {
    scene: 'A thin spun strand pulled smoothly through the eye of a sewing needle.',
    wordStory: 'Read 「いと」 (ito) in 「毛糸」 (けいと, knitting yarn) and 「赤い糸」 (あかいいと, fated string).',
  },
  '貝': {
    scene: 'Picking up a smooth spiral shell along wet tidewater sand after a wave pulls back.',
    wordStory: 'Read 「かい」 (kai) in 「貝殻」 (かいがら, sea shell) and 「二枚貝」 (にまいがい, clam).',
  },
};

// =============================================================================
// MODE 2 BISHOUJO SCENE INDEX (Bridges Mode 2's beloved story scenes into Mode 1!)
// =============================================================================

interface Mode2BridgedScene {
  word: string;
  reading: string;
  heroine: string;
  clueEn: string;
  sceneTag: string;
}

let mode2SceneByCharCache: Map<string, Mode2BridgedScene[]> | null = null;

function ensureMode2SceneIndex(): Map<string, Mode2BridgedScene[]> {
  if (mode2SceneByCharCache) return mode2SceneByCharCache;
  const map = new Map<string, Mode2BridgedScene[]>();
  for (const card of BETA_MODE2_CARDS) {
    const hint = MODE2_BISHOUJO_HINTS[card.id];
    if (!hint || !card.targetChar) continue;
    const arr = map.get(card.targetChar) ?? [];
    arr.push({
      word: card.featuredWord,
      reading: card.featuredWordReading,
      heroine: card.speakerName || 'Story Mode',
      clueEn: hint.mode25SceneCueEn || hint.clueEn,
      sceneTag: hint.sceneTag,
    });
    map.set(card.targetChar, arr);
  }

  mode2SceneByCharCache = map;
  return mode2SceneByCharCache;
}

export function getMode2SceneForKanji(char: string): Mode2BridgedScene | null {
  const list = ensureMode2SceneIndex().get(char);
  return list && list.length > 0 ? list[0] : null;
}

// =============================================================================
// DEDUCTIVE CONCEPT SYNTHESIZER FOR ALL 2,227 KANJI (WORD-BOUNDARY VERIFIED!)
// Uses `airiSemantics.ts` strict \b...\b concept families so substring misfires
// (like "ally" -> "all", "heart" -> "art", "sword" -> "word", "great" -> "eat")
// are mathematically impossible across the entire catalog.
// =============================================================================

const FALLBACK_SCENE_BY_CATEGORY: Record<string, string[]> = {
  'Daily Life': [
    'Keep it grounded in ordinary routine: ask what practical concept shows up on neighborhood signs or casual messages.',
    'Not dramatic lore or rare jargon, think of something Japanese speakers reach for in everyday errands and conversation.',
  ],
  'Anime & Action': [
    'Picture a decisive moment when momentum shifts: tension, willpower, clash, or a sharp turning point. Which choice carries that weight?',
    'Look away from quiet desk terms and scan for action, resolve, or high-stakes movement.',
  ],
  'Nature & Time': [
    'Step outside in your head and scan the open air, natural terrain, living growth, or passing hours. Which tile fits the natural world?',
    'Think of outdoor textures, weather, or steady seasonal rhythm rather than man-made machinery.',
  ],
  'People & Body': [
    'Bring your eyes back to human presence: a physical feature, personal bond, or role someone holds in daily life.',
    'Not an inanimate object, ask which option describes a person, relationship, or living human trait.',
  ],
  'Emotion & Mind': [
    'Look inward rather than outward. Which option captures a mental state, subtle mood, or quiet conviction behind someone’s eyes?',
    'Skip physical hardware and ask what inner thought or feeling fits this character.',
  ],
  'Society & World': [
    'Zoom out to how cities, traditions, rules, and shared communities organize themselves. Which public concept belongs here?',
    'Think of news headlines, civic structure, or shared institutions rather than a small household object.',
  ],
  'Motion & Craft': [
    'Look for deliberate movement or skilled hands changing something from before to after. Which action or craft fits?',
    'Not passive scenery, ask which tile describes purposeful motion, shaping, or steering.',
  ],
  'Fantasy & Sci-Fi': [
    'Picture a scene from folklore, myth, or speculative fiction: unseen forces, ancient relics, or bold cosmic scale.',
    'Look beyond mundane errands toward lore, mystery, or something slightly otherworldly.',
  ],
};

export function getCuratedMeaningClue(char: string, targetMeaning: string): string | null {
  const curated = AIRI_CURATED_KANJI_COACHING[char];
  if (!curated?.meaningClues) return null;
  const key = targetMeaning.toLowerCase().trim();
  if (curated.meaningClues[key]) return curated.meaningClues[key];
  for (const part of key.split(/[/,]/).map((s) => s.trim()).filter(Boolean)) {
    if (curated.meaningClues[part]) return curated.meaningClues[part];
  }
  return null;
}

/**
 * Generates a deductive, 100% target-meaning-locked clue for ONE SPECIFIC active target
 * sitting on the current board.
 *
 * CRITICAL ACCURACY GUARANTEES:
 * 1. Exact curated meaningClue first (if non-leaking).
 * 2. Curated kanji scene ONLY if targetMeaning IS the primary meaning OR a verified close synonym
 *    of the primary meaning (e.g. 友 "ally" shares the friendship family with "friend", while 門
 *    "clan / sect" does NOT share architecture with "gate"!).
 * 3. Strict word-boundary (`\b...\b`) concept family lookup tested EXCLUSIVELY on `targetMeaning`
 *    (NEVER running loose substring regexes against unrelated example glosses!).
 * 4. Mode 2 scene bridge ONLY for primary meaning.
 * 5. Category deductive fallback as last resort.
 */
export function describeExactActiveMeaning(
  kanji: KanjiEntry,
  targetMeaning: string,
  hasLeak: (text: string) => boolean,
  seed: number
): { text: string; sourceTag: string } {
  const targetLower = targetMeaning.toLowerCase().trim();
  const primaryLower = kanji.meaning.toLowerCase().trim();
  const isPrimaryTarget =
    targetLower === primaryLower ||
    primaryLower.split(/[/,]/).some((p) => p.trim() === targetLower);

  // 1. Curated per-meaning deductive clue (highest precision for THIS exact active meaning!)
  const exactCurated = getCuratedMeaningClue(kanji.char, targetMeaning);
  if (exactCurated && !hasLeak(exactCurated)) {
    return { text: exactCurated, sourceTag: 'Meaning Deduction' };
  }

  // 2. Curated kanji scene ONLY when active target IS primary OR verified near-synonym of primary!
  const curated = AIRI_CURATED_KANJI_COACHING[kanji.char];
  const isSynonymOfPrimary =
    !isPrimaryTarget &&
    classifySemanticRelationship([kanji.meaning, targetMeaning]) === 'close_nuances';
  if (curated && (isPrimaryTarget || isSynonymOfPrimary) && !hasLeak(curated.scene)) {
    return { text: curated.scene, sourceTag: 'Scene Deduction' };
  }

  // 3. Strict word-boundary Semantic Concept Family lookup tested ONLY against `targetMeaning`!
  const matchedFamilies = matchConceptFamilies(targetLower);
  for (const fam of matchedFamilies) {
    for (let offset = 0; offset < fam.deductivePrompts.length; offset++) {
      const candidate = fam.deductivePrompts[Math.abs(seed + offset) % fam.deductivePrompts.length];
      if (!hasLeak(candidate)) {
        return { text: candidate, sourceTag: fam.label };
      }
    }
  }

  // 4. Mode 2 Bishoujo story scene bridge (ONLY when active target is primary or synonym!)
  if (isPrimaryTarget || isSynonymOfPrimary) {
    const m2Scene = getMode2SceneForKanji(kanji.char);
    if (m2Scene && !hasLeak(m2Scene.clueEn)) {
      return {
        text: `Picture ${m2Scene.heroine}'s scene around 「${m2Scene.word}」 (${m2Scene.reading}): ${m2Scene.clueEn}`,
        sourceTag: `${m2Scene.heroine} Scene`,
      };
    }
  }

  // 5. Clean category deductive fallback (zero stroke jargon, zero unrelated example-corpus leaks!)
  const catPool = FALLBACK_SCENE_BY_CATEGORY[kanji.category] ?? FALLBACK_SCENE_BY_CATEGORY['Daily Life'];
  for (let offset = 0; offset < catPool.length; offset++) {
    const candidate = catPool[Math.abs(seed + offset) % catPool.length];
    if (!hasLeak(candidate)) {
      return { text: candidate, sourceTag: 'Domain Deduction' };
    }
  }

  return {
    text: `Ask where 「${kanji.char}」 naturally turns up in real Japanese speech or signage, then verify which tile matches without forcing it.`,
    sourceTag: 'Quiet Focus',
  };
}

/**
 * Engraves a newly locked correct meaning on a multi-meaning board in AI.RI's calm voice,
 * pairing the exact meaning with a concrete nuance or real Japanese compound.
 */
export function describeLockedMeaningEngraving(
  kanji: KanjiEntry,
  lockedMeaning: string,
  compoundLinks: KanjiCompoundLink[],
  hasLeak?: (text: string) => boolean
): string {
  const curated = getCuratedMeaningClue(kanji.char, lockedMeaning);
  const targetTokens = lockedMeaning
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3);

  const matchingLink =
    compoundLinks.find(
      (l) =>
        targetTokens.some((tok) => l.meaning.toLowerCase().includes(tok)) &&
        (!hasLeak || !hasLeak(l.meaning))
    ) ?? null;

  if (curated && (!hasLeak || !hasLeak(curated))) {
    return `Locked "${lockedMeaning}" for 「${kanji.char}」. ${curated}`;
  }
  if (matchingLink) {
    return `Locked "${lockedMeaning}" for 「${kanji.char}」, the sense you hear in 「${matchingLink.word}」 (${matchingLink.reading}, "${matchingLink.meaning}").`;
  }
  const safeAnyLink =
    compoundLinks.find((l) => l.word && (!hasLeak || !hasLeak(l.meaning))) ?? null;
  if (safeAnyLink && (!hasLeak || !hasLeak(safeAnyLink.meaning))) {
    return `Locked "${lockedMeaning}" for 「${kanji.char}」, as seen in 「${safeAnyLink.word}」 (${safeAnyLink.reading}).`;
  }
  return `Locked "${lockedMeaning}" for 「${kanji.char}」.`;
}

/**
 * Backwards-compatible wrapper that strictly delegates to target-meaning-locked description.
 */
export function buildPersonalizedSceneClue(
  kanji: KanjiEntry,
  activeTargets: string[],
  seed: number,
  hasLeak: (text: string) => boolean
): { text: string; sourceTag: string } {
  const focus = activeTargets[0] ?? kanji.meaning;
  return describeExactActiveMeaning(kanji, focus, hasLeak, seed);
}

const WORD_STORY_TEMPLATES: Array<
  (word: string, reading: string, romaji: string, safeGloss: string | null) => string
> = [
  (word, reading, romaji, gloss) =>
    gloss
      ? `Think of the everyday word 「${word}」 (${reading}, ${romaji}), which means "${gloss}".`
      : `Listen to the live word 「${word}」 (${reading}, ${romaji}).`,
  (word, reading, romaji, gloss) =>
    gloss
      ? `In real Japanese, it appears in 「${word}」 (${reading}), meaning "${gloss}".`
      : `Say 「${word}」 (${reading}, ${romaji}) quietly to yourself.`,
  (word, reading, romaji, gloss) =>
    gloss
      ? `Anchor it through 「${word}」 (${reading}, ${romaji}): "${gloss}".`
      : `Anchor it through the real compound 「${word}」 (${reading}, ${romaji}).`,
  (word, reading, romaji, gloss) =>
    gloss
      ? `You run into it inside 「${word}」 (${reading}), used for "${gloss}". Pull the core sense straight from that.`
      : `It pairs naturally inside 「${word}」 (${reading}, ${romaji}).`,
];

/**
 * Builds a clean, accurate word-and-reading bridge for Step 2 & Last Attempt focus
 * with ZERO em-dashes, ZERO ugly masked 「…」 glosses, and real Kuroha/Shiori/Hina memory!
 */
export function buildPersonalizedWordStory(params: {
  kanji: KanjiEntry;
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  seed: number;
  hasLeak: (text: string) => boolean;
  spokenKana: string;
  spokenRomaji: string;
  targetMeaning?: string;
  sharedCast?: SharedCastEncounter | null;
  excludeWord?: string;
}): { text: string; compoundChip?: { word: string; reading: string }; mentionedHeroine?: boolean } {
  const {
    kanji,
    mode2WordMemory,
    seed,
    hasLeak,
    spokenKana,
    spokenRomaji,
    targetMeaning,
    sharedCast,
    excludeWord,
  } = params;

  const curated = AIRI_CURATED_KANJI_COACHING[kanji.char];
  const allLinks = getKanjiCompoundLinks(kanji, mode2WordMemory).filter(
    (l) => !excludeWord || l.word !== excludeWord
  );

  // 1. Prioritize a real word the player already saw with Kuroha, Shiori, or Hina!
  if (sharedCast && sharedCast.words.length > 0) {
    const w = sharedCast.words[0];
    const glossSafe = w.meaning && !hasLeak(w.meaning);
    const glossPart = glossSafe ? `, meaning "${w.meaning}",` : '';
    const text = `You already encountered 「${w.word}」 (${w.reading})${glossPart} with ${sharedCast.heroineName} in Mode 2. Let that word pull the active meaning of 「${kanji.char}」 back into focus.`;
    if (!hasLeak(text)) {
      return {
        text,
        compoundChip: { word: w.word, reading: w.reading },
        mentionedHeroine: true,
      };
    }
  }

  // 2. Check curated AI.RI wordStory (only when safe & non-leaking!)
  if (curated && !hasLeak(curated.wordStory)) {
    const firstLink = allLinks[0];
    return {
      text: curated.wordStory,
      compoundChip: firstLink ? { word: firstLink.word, reading: firstLink.reading } : undefined,
    };
  }

  // 3. Pick strictly NON-LEAKING compound glosses (preferring links matching targetMeaning if possible)
  const safeLinks = allLinks.filter((l) => !hasLeak(l.meaning) && l.meaning.length >= 3);
  const targetLower = (targetMeaning ?? '').toLowerCase();
  const cleanLink =
    (targetLower
      ? safeLinks.find((l) => l.meaning.toLowerCase().includes(targetLower.slice(0, 4)))
      : null) ??
    safeLinks[0] ??
    null;

  if (cleanLink) {
    const tpl = WORD_STORY_TEMPLATES[Math.abs(seed) % WORD_STORY_TEMPLATES.length];
    const compoundKana = cleanLink.reading || spokenKana;
    const compoundRomajiRaw = compoundKana ? kanaToRomaji(compoundKana) : '';
    const safeCompoundRomaji =
      compoundRomajiRaw && !hasLeak(compoundRomajiRaw) ? compoundRomajiRaw : '';
    const text = tpl(
      cleanLink.word,
      compoundKana,
      safeCompoundRomaji || compoundKana,
      cleanLink.meaning
    );
    if (!hasLeak(text)) {
      return {
        text,
        compoundChip: { word: cleanLink.word, reading: cleanLink.reading },
      };
    }
  }

  // 4. Safe reading + partner kanji clue when every compound gloss directly spells the target word
  // Section G fix: NEVER bind an unrelated spoken reading (e.g. なおす for 直) to a compound that
  // does not actually use that reading (e.g. 素直 すなお), and never describe the partner kanji as
  // the featured kanji!
  const normalizeKana = (s: string) =>
    s
      .replace(/[・.。\-\s]/g, '')
      .replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
      .trim();
  const spokenNorm = normalizeKana(spokenKana || '');
  const spokenStem =
    spokenNorm.length >= 2 && /[うくぐすつぬぶむるい]$/.test(spokenNorm)
      ? spokenNorm.slice(0, -1)
      : spokenNorm;

  const linkMatchesReading = (link: (typeof allLinks)[number]): boolean => {
    if (!spokenNorm || !link.reading) return false;
    const rNorm = normalizeKana(link.reading);
    if (!rNorm) return false;
    if (rNorm.includes(spokenNorm)) return true;
    // Only allow stem match when the kanji actually carries okurigana (e.g. 直す -> なおす)
    if (spokenStem.length >= 2 && link.word.includes(kanji.char) && link.word.length >= 2) {
      const hasHiraganaTail = /[\u3041-\u3096]/.test(link.word);
      if (hasHiraganaTail && rNorm.includes(spokenStem)) return true;
    }
    return false;
  };

  // Prefer a compound that actually uses the featured kanji's spoken reading; otherwise pick cleanly without false reading attribution
  const readingMatchedLink = allLinks.find((l) => linkMatchesReading(l)) ?? null;
  const partnerLink =
    readingMatchedLink ??
    allLinks.find((l) => l.word.includes(kanji.char) && l.partnerChars.length > 0) ??
    allLinks.find((l) => l.word.includes(kanji.char)) ??
    null;
  const readingDisplay =
    spokenKana && spokenRomaji && !hasLeak(spokenRomaji)
      ? `「${spokenKana}」 (${spokenRomaji})`
      : spokenKana
        ? `「${spokenKana}」`
        : '';

  if (partnerLink) {
    const partnerOther = partnerLink.partnerChars.find((c) => c.char !== kanji.char) ?? null;
    const shortPartner =
      partnerOther && !hasLeak(partnerOther.meaning)
        ? partnerOther.meaning.split('/')[0].split(',')[0].trim().toLowerCase()
        : null;
    const partnerNote =
      partnerOther && shortPartner && !hasLeak(shortPartner)
        ? ` Its partner kanji 「${partnerOther.char}」 adds "${shortPartner}" alongside 「${kanji.char}」.`
        : ` Recall how 「${kanji.char}」 functions inside that everyday word.`;

    if (readingMatchedLink && readingDisplay) {
      return {
        text: `Read aloud as ${readingDisplay}, 「${kanji.char}」 appears in 「${partnerLink.word}」 (${partnerLink.reading}).${partnerNote}`,
        compoundChip: { word: partnerLink.word, reading: partnerLink.reading },
      };
    }

    const independentReadNote =
      readingDisplay
        ? ` (Standalone/core reading of 「${kanji.char}」 is ${readingDisplay}.)`
        : '';
    return {
      text: `「${kanji.char}」 appears in the compound 「${partnerLink.word}」 (${partnerLink.reading}).${partnerNote}${independentReadNote}`,
      compoundChip: { word: partnerLink.word, reading: partnerLink.reading },
    };
  }

  return {
    text: readingDisplay
      ? `Say ${readingDisplay} quietly to yourself and let the spoken Japanese sound narrow the choices.`
      : `Read the remaining options calmly; one of them matches the everyday role of 「${kanji.char}」 cleanly.`,
  };
}
