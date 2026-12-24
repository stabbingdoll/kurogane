/**
 * Authoritative Word-Boundary Semantic Concept & Synonym Engine for Ai.ri.
 *
 * Root-Cause Guarantees:
 * 1. EVERY single keyword uses strict `\b...\b` word boundaries so substring
 *    collisions are mathematically impossible (e.g. "ally" will NEVER match "all",
 *    "heart" will NEVER match "art", "sword" will NEVER match "word", "great"/"create"
 *    will NEVER match "eat", "source" will NEVER match "sour").
 * 2. Classifies multi-meaning targets honestly into:
 *      - 'single'
 *      - 'close_nuances'     (synonyms / overlapping shades, e.g. 内: inside/within, 友: friend/ally)
 *      - 'related_meanings'  (connected senses without sharp opposition; never falsely called "distinct")
 *      - 'distinct_meanings' (ONLY verified genuinely different domains, e.g. 門: gate vs clan/sect)
 * 3. Generates incisive, deductive, conversational hints in Ai.ri's deadpan kuudere voice
 *    (zero dictionary labels, zero em-dashes, zero hype).
 */

export interface SemanticConceptFamily {
  id: string;
  label: string;
  /** Strict \b-bounded regex tested ONLY against exact target meaning phrases */
  pattern: RegExp;
  /** Deductive, conversational prompts in Ai.ri's deadpan kuudere voice (zero em-dashes!) */
  deductivePrompts: string[];
}

function wordRe(words: string[]): RegExp {
  // Sort longest first so multi-word phrases ("shrine gate", "ten thousand") match cleanly
  const escaped = words
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`\\b(?:${escaped.join('|')})\\b`, 'i');
}

export const SEMANTIC_CONCEPT_FAMILIES: ReadonlyArray<SemanticConceptFamily> = [
  {
    id: 'numbers',
    label: 'Numeral',
    pattern: wordRe([
      'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
      'eleven', 'twelve', 'twenty', 'thirty', 'hundred', 'thousand', 'ten thousand', 'million',
      'billion', 'myriad', 'countless', 'single', 'double', 'triple', 'first', 'second', 'third',
      'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'fourfold', 'fivefold',
      'sixfold', 'sevenfold', 'hundredfold', 'thousandfold', 'auspicious eight', 'number',
      'numeral', 'digit', 'figure', 'count', 'counting', 'quantity', 'dozen', 'pair', 'couple',
      'half', 'quarter', 'semi', 'century', 'ordinal',
    ]),
    deductivePrompts: [
      'Set physical objects aside for a second. Think of a plain counting figure you read on floor buttons, dates, or price tags. Which numeral belongs here?',
      'Not an action or an object, just a clean numeric count used in tallies, calendars, and rankings. Check the counting options on the board.',
    ],
  },
  {
    id: 'interior',
    label: 'Interior Space',
    pattern: wordRe([
      'inside', 'within', 'interior', 'inner', 'internal', 'indoors', 'inward', 'domestic',
      'enclosed', 'inmost', 'inside of', 'innermost',
    ]),
    deductivePrompts: [
      'Picture stepping past a doorway out of the rain, or looking past a box wall to what sits enclosed behind it. Which spatial position fits?',
      'Think of the sheltered side of a boundary rather than the open air outside it. What word describes staying on the enclosed side?',
    ],
  },
  {
    id: 'exterior',
    label: 'Exterior Space',
    pattern: wordRe([
      'outside', 'exterior', 'outer', 'external', 'outdoors', 'outward', 'abroad', 'foreign',
      'overseas', 'beyond', 'out of',
    ]),
    deductivePrompts: [
      'Step out past the walls into the open street or beyond familiar borders. Which spatial direction points away from the enclosure?',
      'Think of everything standing on the far side of a threshold or frontier, out in the open air.',
    ],
  },
  {
    id: 'spatial_position',
    label: 'Position & Direction',
    pattern: wordRe([
      'above', 'up', 'upward', 'over', 'top', 'upper', 'below', 'down', 'downward', 'under',
      'underneath', 'bottom', 'lower', 'front', 'ahead', 'forward', 'before', 'behind', 'back',
      'backward', 'rear', 'after', 'left', 'right', 'north', 'south', 'east', 'west', 'middle',
      'center', 'central', 'midst', 'between', 'among', 'interval', 'gap', 'space', 'side',
      'beside', 'next to', 'edge', 'margin', 'corner', 'around', 'surround', 'surrounding',
      'near', 'nearby', 'close', 'far', 'distant', 'remote', 'direction', 'location', 'position',
      'spot', 'place', 'site', 'point', 'here', 'there', 'where', 'toward', 'facing', 'opposite',
      'adjacent', 'vicinity', 'sector', 'district', 'ward', 'surface', 'outline', 'surroundings',
      'alongside', 'vertical', 'horizontal', 'diagonal', 'axis', 'diameter', 'convex', 'concave',
      'crevice', 'cavity', 'everywhere', 'next', 'neighbor', 'hometown', 'distance', 'scope',
      'tracks', 'orbit',
    ]),
    deductivePrompts: [
      'Picture reading a station map or pointing where one object sits relative to another. Which direction or position are we pinning down?',
      'Not a feeling or a thing you hold, just where something sits in physical space. Trace the orientation carefully.',
    ],
  },
  {
    id: 'friendship',
    label: 'Bond & Companion',
    pattern: wordRe([
      'friend', 'ally', 'companion', 'buddy', 'pal', 'comrade', 'partner', 'mate', 'fellow',
      'colleague', 'associate', 'acquaintance', 'friendship', 'fellowship', 'bond', 'tie',
      'ties', 'connection', 'relationship', 'intimacy', 'friendly', 'intimate', 'close friend',
    ]),
    deductivePrompts: [
      'Think of someone who stands on your side without keeping score, or checks that you made it home safely. Which human bond fits?',
      'Picture two people walking side by side with quiet trust rather than a strict hierarchy. What word names that kind of relationship?',
    ],
  },
  {
    id: 'family',
    label: 'Family & Kin',
    pattern: wordRe([
      'family', 'parent', 'parents', 'mother', 'mom', 'mama', 'father', 'dad', 'papa',
      'patriarch', 'matriarch', 'child', 'children', 'offspring', 'kid', 'son', 'daughter',
      'brother', 'older brother', 'younger brother', 'sister', 'older sister', 'younger sister',
      'sibling', 'twins', 'grandparent', 'grandfather', 'grandmother', 'grandchild', 'uncle',
      'aunt', 'cousin', 'nephew', 'niece', 'wife', 'husband', 'spouse', 'bride', 'groom',
      'marriage', 'marry', 'wedding', 'relative', 'kin', 'kinship', 'ancestor', 'descendant',
      'lineage', 'household', 'heir', 'orphan', 'consort', 'descendants', 'surname', 'matrimony',
      'widow', 'filial piety', 'tribe', 'sire',
    ]),
    deductivePrompts: [
      'Look inside a family tree rather than a crowd of strangers. Which household role or blood tie does this kanji mark?',
      'Think of who shares a last name, a dinner table, or a generational line with you.',
    ],
  },
  {
    id: 'people_identity',
    label: 'Human Identity',
    pattern: wordRe([
      'person', 'people', 'human', 'humanity', 'mortal', 'man', 'male', 'woman', 'female',
      'lady', 'gentleman', 'boy', 'girl', 'maiden', 'youth', 'juvenile', 'adult', 'grownup',
      'elder', 'elderly', 'aged', 'senior', 'junior', 'individual', 'self', 'oneself', 'ego',
      'myself', 'yourself', 'someone', 'everyone', 'nobody', 'crowd', 'masses', 'folk',
      'citizen', 'resident', 'inhabitant', 'native', 'stranger', 'other person', 'who', 'he',
      'you', 'thou', 'guy', 'fellow', 'infant', 'newborn', 'babe', 'masculine', 'feminine',
      'commoner', 'multitude', 'bystander', 'audience', 'barbarian', 'so-and-so', 'imperial we',
      'i', 'literary',
    ]),
    deductivePrompts: [
      'Keep your focus on a person rather than a place or object. Who is standing in front of you in plain human terms?',
      'Picture an ordinary silhouette on a crosswalk sign. Which basic human identity does this kanji name?',
    ],
  },
  {
    id: 'social_roles',
    label: 'Role & Rank',
    pattern: wordRe([
      'king', 'queen', 'emperor', 'monarch', 'sovereign', 'prince', 'princess', 'lord', 'master',
      'leader', 'chief', 'head', 'boss', 'captain', 'commander', 'general', 'hero', 'champion',
      'teacher', 'instructor', 'professor', 'sensei', 'mentor', 'student', 'pupil', 'disciple',
      'scholar', 'guest', 'visitor', 'customer', 'client', 'host', 'servant', 'maid', 'guard',
      'soldier', 'warrior', 'samurai', 'knight', 'ninja', 'doctor', 'physician', 'nurse',
      'merchant', 'artisan', 'craftsman', 'worker', 'employee', 'clerk', 'member', 'staff',
      'officer', 'official', 'minister', 'governor', 'mayor', 'judge', 'lawyer', 'priest',
      'monk', 'author', 'writer', 'artist', 'singer', 'actor', 'expert', 'specialist', 'rival',
      'enemy', 'foe', 'opponent', 'thief', 'bandit', 'criminal', 'director', 'assistant',
      'retainer', 'follower', 'bridegroom', 'empress', 'highness', 'marquis', 'baron', 'hermit',
      'nun', 'captive', 'slave', 'villain', 'burglar', 'spy', 'doctorate', 'v.i.p.', 'v.i.p',
    ]),
    deductivePrompts: [
      'Think of a specific title or role someone carries in a room, a school, or a hierarchy. What position does this describe?',
      'Ask yourself what job, rank, or standing separates this person from an ordinary passerby.',
    ],
  },
  {
    id: 'blades_combat',
    label: 'Blade & Combat',
    pattern: wordRe([
      'blade', 'katana', 'sword', 'saber', 'dagger', 'knife', 'razor', 'spear', 'lance',
      'halberd', 'axe', 'bow', 'arrow', 'gun', 'rifle', 'cannon', 'bullet', 'bomb', 'armor',
      'helmet', 'shield', 'weapon', 'arms', 'martial', 'military', 'army', 'troop', 'battle',
      'war', 'warfare', 'fight', 'combat', 'duel', 'clash', 'skirmish', 'campaign', 'attack',
      'assault', 'strike', 'raid', 'invade', 'defend', 'defense', 'guard', 'protect', 'win',
      'victory', 'triumph', 'conquer', 'lose', 'defeat', 'surrender', 'cut', 'slice', 'slash',
      'sever', 'carve', 'chop', 'pierce', 'stab', 'thrust', 'shoot', 'crush', 'smash', 'shatter',
      'destroy', 'ruin', 'kill', 'slay', 'wound', 'target', 'aim', 'warship', 'bowstring',
      'brandish', 'confront', 'resist', 'defy', 'repel', 'subjugate', 'patrol', 'strangle',
      'stockade', 'barracks', 'menacing', 'collide',
    ]),
    deductivePrompts: [
      'Picture forged steel, sharp impact, or a standoff where precision decides who stays standing. Which combat or cutting idea fits?',
      'Think of an action frame paused at the decisive edge: weaponry, defense, or a clean clash of force.',
    ],
  },
  {
    id: 'metals_minerals',
    label: 'Metal & Mineral',
    pattern: wordRe([
      'gold', 'golden', 'silver', 'iron', 'steel', 'copper', 'bronze', 'tin', 'lead', 'brass',
      'metal', 'metallic', 'alloy', 'ore', 'mineral', 'jewel', 'gem', 'gemstone', 'jade',
      'crystal', 'diamond', 'pearl', 'amber', 'ivory', 'treasure', 'stone', 'rock', 'boulder',
      'pebble', 'sand', 'gravel', 'clay', 'coal', 'charcoal', 'sulfur', 'magnet', 'glass',
      'porcelain', 'ceramic', 'pottery', 'tile', 'brick', 'lapis lazuli', 'lacquer', 'nitrate',
      'acid', 'magnetism', 'glassy', 'mortar', 'rust-colored', 'casting', 'element',
    ]),
    deductivePrompts: [
      'Think of raw material pulled from the earth or forged in heat: dense, cold to the touch, and built to outlast wood or paper.',
      'Not soft fabric or living plants, picture hard mineral weight or gleaming forged metal. Which substance fits?',
    ],
  },
  {
    id: 'money_commerce',
    label: 'Value & Commerce',
    pattern: wordRe([
      'money', 'cash', 'currency', 'coin', 'yen', 'dollar', 'wealth', 'fortune', 'riches',
      'rich', 'wealthy', 'affluent', 'poor', 'poverty', 'price', 'cost', 'value', 'worth',
      'buy', 'purchase', 'sell', 'sale', 'shop', 'store', 'market', 'mart', 'trade', 'commerce',
      'business', 'industry', 'economy', 'finance', 'financial', 'profit', 'gain', 'margin',
      'loss', 'deficit', 'tax', 'tariff', 'duty', 'debt', 'loan', 'credit', 'borrow', 'lend',
      'pay', 'payment', 'spend', 'expense', 'fee', 'fare', 'toll', 'wage', 'salary', 'income',
      'rent', 'budget', 'save', 'savings', 'deposit', 'withdraw', 'cheap', 'inexpensive',
      'bargain', 'expensive', 'costly', 'bank', 'treasury', 'vault', 'account', 'capital',
      'asset', 'fund', 'property', 'estate', 'invest', 'stock', 'share', 'goods', 'merchandise',
      'product', 'commodity', 'receipt', 'bill', 'invoice', 'fortune', 'stocks', 'banknote',
      'earnings', 'compensation', 'reparation', 'tribute', 'stipend', 'bribe', 'wholesale',
      'levy', 'frugal', 'destitution', 'lot', 'gamble', 'rin',
    ]),
    deductivePrompts: [
      'Picture standing at a counter weighing a price tag, counting change, or settling an account. What financial idea belongs here?',
      'Follow the trail of value and exchange: earning, spending, pricing, or storing wealth.',
    ],
  },
  {
    id: 'heart_spirit',
    label: 'Heart & Spirit',
    pattern: wordRe([
      'heart', 'spirit', 'soul', 'mind', 'essence', 'core', 'inner core', 'psyche', 'conscience',
      'will', 'willpower', 'resolve', 'intent', 'intention', 'mood', 'feeling', 'feelings',
      'emotion', 'sentiment', 'aura', 'atmosphere', 'vibe', 'temperament', 'disposition',
      'nature', 'character', 'personality', 'instinct', 'intuition', 'passion', 'enthusiasm',
      'attitude', 'obsession', 'fascination', 'fervent', 'humility', 'timidity', 'selfish',
      'delusion', 'ecstasy', 'pathos', 'awareness', 'interest', 'goodwill', 'humbled',
      'consideration', 'aroused',
    ]),
    deductivePrompts: [
      'Look inward past the surface of the body. What invisible center drives mood, resolve, or quiet feeling inside someone?',
      'Not an outward object you can pick up, ask what lives quietly behind someone’s expression and holds their true intent.',
    ],
  },
  {
    id: 'speech_language',
    label: 'Speech & Word',
    pattern: wordRe([
      'speak', 'talk', 'speech', 'say', 'tell', 'word', 'words', 'voice', 'language', 'tongue',
      'dialogue', 'conversation', 'chat', 'chatter', 'rumor', 'gossip', 'hearsay', 'whisper',
      'murmur', 'mutter', 'shout', 'yell', 'scream', 'roar', 'call', 'call out', 'cry out',
      'ask', 'inquire', 'question', 'answer', 'reply', 'respond', 'response', 'explain',
      'explanation', 'describe', 'narrate', 'recount', 'tale', 'story', 'fable', 'report',
      'announce', 'announcement', 'inform', 'notify', 'notice', 'discuss', 'discussion',
      'debate', 'argue', 'argument', 'claim', 'assert', 'state', 'statement', 'mention',
      'quote', 'scold', 'rebuke', 'criticize', 'blame', 'accuse', 'praise', 'compliment',
      'flatter', 'promise', 'vow', 'oath', 'swear', 'pledge', 'confess', 'admit', 'deny',
      'refuse', 'decline', 'propose', 'suggest', 'advise', 'counsel', 'consult', 'persuade',
      'recite', 'chant', 'phrase', 'term', 'vocabulary', 'grammar', 'dialect', 'accent',
      'pronounce', 'reputation', 'fame', 'name', 'title', 'rumor', 'lecture', 'sermon',
      'thank', 'apologize', 'excuse', 'greet', 'greeting', 'invite', 'invitation', 'command',
      'order', 'request', 'beg', 'plead', 'appeal', 'proclaim', 'warn', 'mock', 'solicit',
      'recommend', 'exhort', 'censure', 'stammer', 'joke', 'cheers', 'condolences',
      'congratulations', 'recitation', 'metaphor', 'rhyme', 'hoarse', 'voiced', 'address',
      'introduce', 'mediate', 'troll', 'critique', 'obituary', 'demand', 'commandment',
      'accusation',
    ]),
    deductivePrompts: [
      'Listen for human voices rather than silent objects. How are people putting a thought, question, or claim into spoken words here?',
      'Think of what passes across a table between two people talking: tone, phrasing, asking, or answering.',
    ],
  },
  {
    id: 'writing_art',
    label: 'Writing & Art',
    pattern: wordRe([
      'write', 'writing', 'read', 'reading', 'book', 'books', 'volume', 'page', 'leaf',
      'letter', 'mail', 'post', 'paper', 'sheet', 'scroll', 'pen', 'pencil', 'ink', 'brush',
      'calligraphy', 'script', 'character', 'kanji', 'alphabet', 'symbol', 'sign', 'mark',
      'sentence', 'text', 'passage', 'paragraph', 'chapter', 'verse', 'line', 'literature',
      'novel', 'fiction', 'poem', 'poetry', 'haiku', 'essay', 'article', 'record', 'log',
      'chronicle', 'history', 'diary', 'journal', 'note', 'notebook', 'memo', 'document',
      'file', 'archive', 'manuscript', 'draft', 'copy', 'print', 'press', 'publish', 'edition',
      'edit', 'revise', 'compile', 'decipher', 'translate', 'interpret', 'newspaper', 'magazine',
      'art', 'artwork', 'paint', 'painting', 'draw', 'drawing', 'picture', 'image', 'portrait',
      'photo', 'photograph', 'sketch', 'diagram', 'chart', 'map', 'graph', 'design', 'pattern',
      'motif', 'sculpture', 'statue', 'carving', 'brushstroke', 'gallery', 'exhibit', 'manga',
      'bookmark', 'envelope', 'printing', 'mimeograph', 'preface', 'inscription', 'signature',
      'classic', 'drama', 'perform', 'versify', 'serialize', 'unread', 'deliberate', 'koto',
    ]),
    deductivePrompts: [
      'Picture an open desk with ink, pages, or visual craft, preserving an idea so it outlasts the moment it was spoken.',
      'Not spoken noise that fades in the air, think of marks set cleanly onto paper, canvas, or print.',
    ],
  },
  {
    id: 'music_sound',
    label: 'Sound & Music',
    pattern: wordRe([
      'music', 'musical', 'song', 'sing', 'singing', 'melody', 'tune', 'rhythm', 'beat',
      'tempo', 'harmony', 'chord', 'sound', 'noise', 'tone', 'pitch', 'ring', 'chime', 'bell',
      'echo', 'reverberate', 'resound', 'drum', 'flute', 'harp', 'string', 'instrument',
      'concert', 'chorus', 'choir', 'lyric', 'lyrics', 'hear', 'hearing', 'listen', 'listening',
      'overhear', 'audible', 'auditory', 'silent', 'silence', 'mute', 'quiet sound', 'loud',
      'noisy', 'clamor', 'din', 'hum', 'buzz', 'rumble', 'bang', 'clap', 'applause',
    ]),
    deductivePrompts: [
      'Close your eyes and pay attention only to what reaches your ears. Is this a melody, a vibration, or the act of listening?',
      'Think of sound waves filling a quiet room: footsteps, piano notes, bells, or catching a voice from across the hall.',
    ],
  },
  {
    id: 'colors',
    label: 'Color & Hue',
    pattern: wordRe([
      'color', 'colour', 'hue', 'tint', 'shade', 'pigment', 'dye', 'stain', 'red', 'crimson',
      'scarlet', 'vermilion', 'ruby', 'blue', 'azure', 'indigo', 'navy', 'cyan', 'green',
      'emerald', 'jade green', 'yellow', 'amber', 'ochre', 'white', 'ivory', 'blank', 'pale',
      'black', 'ebony', 'jet', 'dark', 'gray', 'grey', 'ash gray', 'purple', 'violet', 'lavender',
      'pink', 'rose', 'brown', 'chestnut', 'orange', 'colorful', 'vivid', 'bright color',
      'faded', 'spotted', 'striped', 'variegated', 'bare', 'plain white',
    ]),
    deductivePrompts: [
      'Think purely in visual pigment rather than shape or action. What color or visual tone would you paint across a canvas here?',
      'Picture looking at a swatch of cloth or a painted surface: what hue or visual cast defines it?',
    ],
  },
  {
    id: 'sky_weather_light',
    label: 'Sky, Light & Weather',
    pattern: wordRe([
      'sun', 'sunlight', 'sunshine', 'solar', 'daylight', 'moon', 'moonlight', 'lunar', 'star',
      'stars', 'starlight', 'constellation', 'planet', 'cosmos', 'universe', 'galaxy', 'sky',
      'heaven', 'heavens', 'celestial', 'cloud', 'clouds', 'cloudy', 'overcast', 'rain',
      'rainfall', 'downpour', 'shower', 'drizzle', 'snow', 'snowfall', 'blizzard', 'frost',
      'ice', 'icy', 'freeze', 'frozen', 'hail', 'sleet', 'dew', 'fog', 'mist', 'haze', 'vapor',
      'wind', 'breeze', 'gale', 'gust', 'typhoon', 'hurricane', 'storm', 'tempest', 'thunder',
      'lightning', 'weather', 'climate', 'air', 'atmosphere', 'light', 'glow', 'shine',
      'shining', 'radiance', 'radiant', 'luminous', 'bright', 'brilliant', 'beam', 'ray',
      'flash', 'glitter', 'sparkle', 'gleam', 'dazzle', 'clear sky', 'sunny', 'fine weather',
      'shadow', 'shade', 'silhouette', 'dim', 'darkness', 'gloomy', 'dusk', 'twilight', 'dawn',
      'daybreak', 'sunrise', 'sunset', 'rainbow', 'eclipse', 'illuminate', 'lucid', 'transparent',
      'fluorescent', 'gloss', 'luster', 'blink', 'faint',
    ]),
    deductivePrompts: [
      'Step outside and look up above the rooftops. What shift in sky, weather, or outdoor light are you looking at?',
      'Picture an outdoor film frame where the atmosphere tells the whole mood: sun, rain, wind, glow, or shadow.',
    ],
  },
  {
    id: 'time_calendar',
    label: 'Time & Seasons',
    pattern: wordRe([
      'time', 'hour', 'minute', 'second', 'moment', 'instant', 'day', 'daytime', 'night',
      'nighttime', 'morning', 'noon', 'midday', 'afternoon', 'evening', 'midnight', 'week',
      'weekly', 'month', 'monthly', 'month of year', 'year', 'yearly', 'annual', 'decade',
      'era', 'epoch', 'period', 'term', 'span', 'duration', 'season', 'spring', 'spring season',
      'summer', 'autumn', 'fall', 'winter', 'past', 'former', 'ancient', 'olden', 'present',
      'current', 'now', 'modern', 'future', 'coming', 'today', 'tomorrow', 'yesterday', 'early',
      'late', 'tardy', 'delay', 'soon', 'prompt', 'immediate', 'already', 'yet', 'still',
      'always', 'forever', 'eternal', 'eternity', 'perpetual', 'temporary', 'brief', 'schedule',
      'deadline', 'date', 'calendar', 'clock', 'watch', 'occasion', 'chronology', 'generation',
      'old', 'new', 'fresh', 'recent', 'brand new', 'antique', 'aged', 'early morning', 'weekday',
      'formerly', 'temporarily', 'gradually', 'concurrently', 'sequential', 'frequent', 'constant',
      'suddenness', 'age', 'longevity', 'again', 'times', 'loop', 'steadily',
    ]),
    deductivePrompts: [
      'Check a clock face or a wall calendar rather than a physical object. Which slice of passing time or seasonal cycle is this?',
      'Think of how hours, dates, or seasons move forward: is this early, late, old, fresh, or a named span of the year?',
    ],
  },
  {
    id: 'water_sea',
    label: 'Water & Flow',
    pattern: wordRe([
      'water', 'waters', 'liquid', 'fluid', 'aqua', 'river', 'stream', 'creek', 'brook',
      'canal', 'channel', 'sea', 'ocean', 'marine', 'bay', 'gulf', 'harbor', 'port', 'coast',
      'shore', 'beach', 'bank', 'island', 'isle', 'lake', 'pond', 'pool', 'lagoon', 'marsh',
      'swamp', 'bog', 'spring', 'hot spring', 'fountain', 'well', 'waterfall', 'cascade',
      'wave', 'waves', 'surf', 'swell', 'tide', 'current', 'flow', 'flowing', 'flood', 'surge',
      'overflow', 'pour', 'drip', 'drop', 'droplet', 'splash', 'spray', 'soak', 'drench',
      'steep', 'wet', 'damp', 'moist', 'humid', 'dry', 'arid', 'drought', 'swim', 'dive',
      'float', 'drift', 'sink', 'submerge', 'drown', 'wash', 'rinse', 'cleanse', 'bathe',
      'bath', 'bubble', 'foam', 'pure water', 'clear water', 'deep water', 'shallow water',
      'whirlpool', 'abyss', 'rapids', 'deluge', 'reef', 'headland', 'promontory', 'dike', 'ditch',
      'gutter', 'ooze', 'bubbles', 'melting', 'dissolve', 'parch', 'immersed', 'capsize',
      'rowboat', 'liner', 'navigate', 'gunwale', 'fishing',
    ]),
    deductivePrompts: [
      'Picture clear water in motion: ripples across a pond, surf along a shore, or liquid pouring smoothly. What water concept fits?',
      'Follow the fluid element here, whether it is a body of water, wetness, washing, or steady current.',
    ],
  },
  {
    id: 'fire_heat',
    label: 'Fire & Heat',
    pattern: wordRe([
      'fire', 'flame', 'flames', 'blaze', 'blazing', 'inferno', 'ember', 'spark', 'sparks',
      'burn', 'burning', 'scorch', 'char', 'ignite', 'kindle', 'extinguish', 'smoke', 'soot',
      'ash', 'ashes', 'heat', 'hot', 'warm', 'warmth', 'lukewarm', 'cool', 'chilly', 'cold',
      'frigid', 'boil', 'simmer', 'steam', 'melt', 'smelt', 'fuse', 'explode', 'explosion',
      'blast', 'burst', 'electricity', 'electric', 'lightning', 'voltage', 'charge', 'power',
      'energy', 'fuel', 'lamp', 'lantern', 'torch', 'candle', 'hearth', 'furnace', 'kiln',
      'oven', 'stove',
    ]),
    deductivePrompts: [
      'Feel the temperature change first: heat, sparks, glowing embers, or invisible current running through a wire.',
      'Not cold stone or calm water, think of thermal energy, flames, lighting, or raw electrical charge.',
    ],
  },
  {
    id: 'plants_nature',
    label: 'Plants & Growth',
    pattern: wordRe([
      'tree', 'trees', 'wood', 'wooden', 'timber', 'lumber', 'woodland', 'forest', 'woods',
      'grove', 'jungle', 'branch', 'bough', 'twig', 'trunk', 'stump', 'bark', 'root', 'roots',
      'leaf', 'leaves', 'foliage', 'flower', 'flowers', 'blossom', 'bloom', 'petal', 'bud',
      'grass', 'weed', 'lawn', 'turf', 'moss', 'fern', 'vine', 'ivy', 'bamboo', 'reed', 'pine',
      'cedar', 'cypress', 'oak', 'willow', 'maple', 'cherry', 'sakura', 'plum', 'peach',
      'camellia', 'lotus', 'lily', 'chrysanthemum', 'orchid', 'plant', 'vegetation', 'flora',
      'seed', 'sprout', 'shoot', 'stem', 'stalk', 'thorn', 'fruit', 'berry', 'nut', 'acorn',
      'grain', 'rice', 'rice plant', 'wheat', 'barley', 'oat', 'millet', 'bean', 'soybean',
      'vegetable', 'tea leaf', 'herb', 'crop', 'harvest', 'reap', 'sow', 'cultivate', 'farm',
      'field', 'rice field', 'paddy', 'meadow', 'pasture', 'garden', 'orchard', 'wither',
      'wilt', 'fade', 'flourish', 'lush', 'blooming', 'plains', 'hillock', 'briar', 'wisteria',
      'apricot', 'persimmon', 'mulberry', 'hemp', 'beans', 'potato', 'cereals', 'seaweed',
      'seedling', 'chinquapin', 'cocoon', 'overgrown', 'plantation', 'agriculture', 'fertilizer',
      'fertility', 'till', 'furrow', 'flourishing', 'droop', 'shell',
    ]),
    deductivePrompts: [
      'Step onto a sunlit park trail surrounded by living greenery. Which part of a tree, blossom, crop, or garden is this?',
      'Think of things that take root in soil, sprout after rain, or sway in a spring breeze.',
    ],
  },
  {
    id: 'earth_terrain',
    label: 'Earth & Terrain',
    pattern: wordRe([
      'earth', 'soil', 'ground', 'dirt', 'mud', 'clay', 'loam', 'land', 'terrain', 'territory',
      'region', 'area', 'zone', 'mountain', 'mount', 'peak', 'summit', 'ridge', 'crest',
      'mountain pass', 'hill', 'mound', 'knoll', 'slope', 'incline', 'cliff', 'crag', 'precipice',
      'valley', 'vale', 'ravine', 'gorge', 'canyon', 'cave', 'cavern', 'grotto', 'hole', 'pit',
      'plain', 'flatland', 'plateau', 'steppe', 'desert', 'dune', 'wilderness', 'moor',
      'volcano', 'crater', 'earthquake', 'quake', 'tremor', 'horizon', 'landscape', 'scenery',
      'panorama', 'continent', 'peninsula', 'cape', 'ridge', 'clod', 'stratum', 'cornerstone',
      'dust', 'crumble', 'laid waste', 'hump',
    ]),
    deductivePrompts: [
      'Look down at solid ground or out across a sweeping horizon. What landform, terrain, or earth feature stands out?',
      'Think of rugged outdoor geography shaped over centuries: ridges, valleys, soil, or solid rock.',
    ],
  },
  {
    id: 'animals',
    label: 'Animals & Wildlife',
    pattern: wordRe([
      'animal', 'beast', 'creature', 'wildlife', 'pet', 'livestock', 'dog', 'hound', 'cat',
      'bird', 'fowl', 'crow', 'raven', 'sparrow', 'swallow', 'hawk', 'falcon', 'eagle', 'owl',
      'crane', 'heron', 'duck', 'goose', 'swan', 'chicken', 'hen', 'rooster', 'pigeon', 'dove',
      'horse', 'steed', 'pony', 'cow', 'ox', 'bull', 'cattle', 'calf', 'sheep', 'lamb', 'goat',
      'pig', 'hog', 'boar', 'deer', 'stag', 'bear', 'tiger', 'lion', 'wolf', 'fox', 'badger',
      'monkey', 'ape', 'rabbit', 'hare', 'mouse', 'rat', 'squirrel', 'elephant', 'whale',
      'dolphin', 'shark', 'fish', 'carp', 'trout', 'eel', 'octopus', 'squid', 'shellfish',
      'clam', 'oyster', 'crab', 'shrimp', 'turtle', 'tortoise', 'frog', 'toad', 'snake',
      'serpent', 'lizard', 'dragon', 'insect', 'bug', 'butterfly', 'moth', 'bee', 'wasp',
      'ant', 'spider', 'cicada', 'cricket', 'firefly', 'mosquito', 'fly', 'silkworm', 'worm',
      'wing', 'wings', 'feather', 'plume', 'beak', 'horn', 'antler', 'claw', 'talon', 'hoof',
      'tail', 'fin', 'scale', 'fur', 'pelt', 'wool', 'nest', 'hive', 'den', 'flock', 'herd',
      'swarm', 'bark', 'chirp', 'howl', 'roar', 'hunt', 'prey', 'tame', 'breed', 'horseback',
      'domesticate', 'game-hunting',
    ]),
    deductivePrompts: [
      'Leave tools and abstract rules behind. Picture a living creature moving in the wild, sky, sea, or countryside.',
      'Which animal or living biological feature belongs to this kanji?',
    ],
  },
  {
    id: 'body_health',
    label: 'Body & Life',
    pattern: wordRe([
      'body', 'physique', 'frame', 'form', 'posture', 'stature', 'head', 'skull', 'brain',
      'face', 'countenance', 'expression', 'forehead', 'brow', 'eyebrow', 'eye', 'eyes',
      'pupil', 'eyelid', 'cheek', 'jaw', 'chin', 'ear', 'ears', 'nose', 'nostril', 'mouth',
      'lip', 'lips', 'tooth', 'teeth', 'fang', 'tongue', 'neck', 'nape', 'throat', 'shoulder',
      'arm', 'elbow', 'wrist', 'hand', 'palm', 'fist', 'finger', 'thumb', 'nail', 'claw',
      'chest', 'bosom', 'breast', 'rib', 'belly', 'abdomen', 'stomach', 'gut', 'waist', 'hip',
      'lap', 'back', 'spine', 'backbone', 'leg', 'thigh', 'knee', 'shin', 'ankle', 'foot',
      'feet', 'heel', 'sole', 'toe', 'skin', 'hide', 'flesh', 'meat', 'muscle', 'tendon',
      'bone', 'skeleton', 'joint', 'marrow', 'blood', 'bleed', 'vein', 'artery', 'pulse',
      'organ', 'lung', 'liver', 'kidney', 'nerve', 'breath', 'breathe', 'inhale', 'exhale',
      'sigh', 'sweat', 'perspire', 'tear', 'tears', 'saliva', 'hair', 'beard', 'mustache',
      'health', 'healthy', 'vitality', 'stamina', 'strength', 'sick', 'ill', 'illness',
      'disease', 'ailment', 'malady', 'fever', 'cough', 'cold', 'wound', 'injury', 'bruise',
      'scar', 'pain', 'ache', 'sore', 'itch', 'numb', 'heal', 'cure', 'recover', 'remedy',
      'medicine', 'drug', 'pill', 'potion', 'poison', 'venom', 'toxin', 'doctor', 'clinic',
      'hospital', 'patient', 'diagnose', 'treat', 'life', 'living', 'alive', 'live', 'exist',
      'birth', 'born', 'bear', 'pregnant', 'grow', 'growth', 'mature', 'death', 'die', 'dead',
      'mortal', 'perish', 'corpse', 'remains', 'grave', 'tomb', 'burial', 'funeral', 'young',
      'youthful', 'raw', 'fresh', 'cheeks', 'eyelashes', 'armpit', 'entrails', 'intestines',
      'lungs', 'placenta', 'womb', 'gall bladder', 'gland', 'membrane', 'pregnancy', 'symptom',
      'afflicted', 'epidemic', 'dysentery', 'urine', 'spit', 'swelling', 'tumor', 'pox', 'dose',
      'nutrition', 'nourishing', 'drunk', 'sated', 'stinking', 'congeal', 'rot', 'decay', 'germ',
      'bedhead',
    ]),
    deductivePrompts: [
      'Bring your attention back to the physical human body: a limb, a facial feature, breath, or how health and life move through us.',
      'Ask what part of your own physical frame or biological vitality this kanji points to.',
    ],
  },
  {
    id: 'vision_observe',
    label: 'Sight & Inspection',
    pattern: wordRe([
      'see', 'look', 'watch', 'view', 'gaze', 'stare', 'glance', 'glimpse', 'peek', 'peer',
      'observe', 'observation', 'inspect', 'inspection', 'examine', 'check', 'verify',
      'proofread', 'audit', 'review', 'survey', 'scan', 'notice', 'spot', 'detect', 'discover',
      'discovery', 'find', 'seek', 'search', 'hunt for', 'show', 'display', 'exhibit', 'reveal',
      'expose', 'appear', 'emerge', 'manifest', 'visible', 'sight', 'vision', 'viewpoint',
      'perspective', 'witness', 'overlook', 'blind', 'blur', 'focus', 'mirror', 'reflect',
    ]),
    deductivePrompts: [
      'Focus on the eyes doing deliberate work: spotting, inspecting, watching closely, or bringing something into view.',
      'Think of what happens the moment something hidden steps into clear sight.',
    ],
  },
  {
    id: 'motion_travel',
    label: 'Motion & Travel',
    pattern: wordRe([
      'walk', 'step', 'stride', 'stroll', 'wander', 'roam', 'march', 'hike', 'run', 'sprint',
      'dash', 'rush', 'hurry', 'hasten', 'chase', 'pursue', 'pursuit', 'follow', 'track',
      'flee', 'escape', 'evade', 'retreat', 'withdraw', 'jump', 'leap', 'hop', 'spring',
      'vault', 'bounce', 'fly', 'flight', 'soar', 'glide', 'hover', 'climb', 'ascend', 'rise',
      'mount', 'scale', 'descend', 'fall', 'drop', 'plunge', 'tumble', 'collapse', 'slip',
      'slide', 'skid', 'roll', 'spin', 'revolve', 'rotate', 'turn', 'twist', 'swirl', 'bend',
      'curve', 'sway', 'swing', 'shake', 'tremble', 'vibrate', 'move', 'motion', 'movement',
      'shift', 'transfer', 'migrate', 'go', 'come', 'enter', 'entry', 'exit', 'leave', 'depart',
      'departure', 'arrive', 'arrival', 'reach', 'attain', 'return', 'come back', 'go back',
      'pass', 'pass through', 'cross', 'traverse', 'ford', 'advance', 'proceed', 'progress',
      'forward', 'stop', 'halt', 'pause', 'cease', 'stay', 'remain', 'linger', 'wait', 'await',
      'stand', 'sit', 'seat', 'kneel', 'crouch', 'lie', 'recline', 'lean', 'carry', 'bear',
      'transport', 'convey', 'haul', 'send', 'dispatch', 'deliver', 'forward', 'escort', 'guide',
      'guidance', 'lead', 'conduct', 'ride', 'board', 'embark', 'drive', 'steer', 'pilot',
      'sail', 'row', 'travel', 'journey', 'trip', 'voyage', 'tour', 'commute', 'visit', 'road',
      'way', 'path', 'footpath', 'street', 'avenue', 'boulevard', 'lane', 'alley', 'route',
      'course', 'track', 'trail', 'rail', 'railway', 'bridge', 'tunnel', 'crossing', 'station',
      'stop', 'platform', 'train', 'subway', 'car', 'automobile', 'vehicle', 'carriage', 'wagon',
      'cart', 'wheel', 'axle', 'bicycle', 'ship', 'boat', 'vessel', 'ferry', 'raft', 'anchor',
      'sail', 'plane', 'airplane', 'aircraft', 'traffic', 'wandering', 'tread', 'whirl', 'twirl',
      'flip', 'prostrate', 'departed', 'relay', 'queue', 'conveyor', 'crash', 'deviate',
      'stagnate', 'avoid', 'accompany', 'shouldering', 'embrace', 'hug',
    ]),
    deductivePrompts: [
      'Feel physical momentum here: stepping forward, turning back, crossing a bridge, or moving from point A to point B.',
      'Picture bodies or vehicles on a street or station platform. What kind of movement, route, or pause is happening?',
    ],
  },
  {
    id: 'architecture_places',
    label: 'Place & Structure',
    pattern: wordRe([
      'house', 'home', 'dwelling', 'residence', 'abode', 'mansion', 'villa', 'palace', 'cottage',
      'hut', 'cabin', 'shed', 'barn', 'room', 'chamber', 'hall', 'lobby', 'corridor', 'hallway',
      'aisle', 'door', 'gate', 'shrine gate', 'torii', 'doorway', 'entrance', 'portal',
      'threshold', 'arch', 'window', 'shutter', 'wall', 'fence', 'hedge', 'enclosure', 'roof',
      'eaves', 'ceiling', 'floor', 'pillar', 'column', 'beam', 'foundation', 'stairs', 'stairway',
      'ladder', 'balcony', 'veranda', 'porch', 'tower', 'spire', 'castle', 'fort', 'fortress',
      'citadel', 'keep', 'temple', 'shrine', 'monastery', 'church', 'chapel', 'altar', 'pagoda',
      'school', 'academy', 'college', 'university', 'campus', 'classroom', 'dormitory',
      'library', 'museum', 'office', 'bureau', 'agency', 'headquarters', 'factory', 'plant',
      'mill', 'workshop', 'studio', 'warehouse', 'storehouse', 'granary', 'cellar', 'inn',
      'lodge', 'hotel', 'tavern', 'bar', 'cafe', 'restaurant', 'cafeteria', 'kitchen', 'theater',
      'cinema', 'stage', 'arena', 'stadium', 'gym', 'park', 'plaza', 'square', 'yard',
      'courtyard', 'garden', 'campus yard', 'city', 'town', 'village', 'hamlet', 'suburb',
      'neighborhood', 'metropolis', 'capital', 'prefecture', 'province', 'county', 'country',
      'nation', 'state', 'kingdom', 'empire', 'realm', 'world', 'globe', 'japan', 'border',
      'boundary', 'frontier', 'outskirts', 'building', 'edifice', 'structure', 'monument',
      'landmark', 'ruins', 'shelter', 'refuge', 'base', 'camp', 'dwell', 'reside', 'pavilion',
      'godown', 'mausoleum', 'watchtower', 'podium', 'scaffold', 'cage', 'haven', 'facility',
      'settlement', 'steps', 'hinge', 'ridgepole', 'bases', 'barrier', 'courts',
    ]),
    deductivePrompts: [
      'Picture a concrete physical place or structure you could walk into, stand beneath, or locate on a map.',
      'Not an abstract feeling, think of walls, roofs, doorways, rooms, or organized towns and nations.',
    ],
  },
  {
    id: 'food_flavor',
    label: 'Food & Flavor',
    pattern: wordRe([
      'eat', 'eating', 'dine', 'dining', 'feed', 'devour', 'swallow', 'chew', 'bite', 'lick',
      'sip', 'drink', 'drinking', 'beverage', 'meal', 'food', 'cuisine', 'dish', 'feast',
      'banquet', 'breakfast', 'lunch', 'dinner', 'supper', 'snack', 'tea', 'coffee', 'milk',
      'juice', 'wine', 'sake', 'liquor', 'alcohol', 'beer', 'soup', 'broth', 'stew', 'bread',
      'cake', 'pastry', 'candy', 'sweet', 'sweets', 'noodle', 'ramen', 'sushi', 'tofu', 'pork',
      'beef', 'poultry', 'seafood', 'egg', 'butter', 'cheese', 'oil', 'fat', 'grease', 'sugar',
      'honey', 'salt', 'vinegar', 'soy sauce', 'miso', 'spice', 'pepper', 'ginger', 'garlic',
      'sweetness', 'bitter', 'sour', 'tart', 'salty', 'spicy', 'hot spice', 'savory', 'umami',
      'delicious', 'tasty', 'bland', 'taste', 'flavor', 'aroma', 'fragrance', 'scent', 'smell',
      'odor', 'stink', 'hungry', 'hunger', 'starve', 'famine', 'thirst', 'thirsty', 'appetite',
      'cook', 'cooking', 'bake', 'roast', 'grill', 'fry', 'boil', 'simmer', 'brew', 'ferment',
      'season', 'cup', 'mug', 'glass', 'bowl', 'plate', 'saucer', 'tray', 'pot', 'pan',
      'kettle', 'chopsticks', 'spoon', 'mochi', 'noodles', 'steamed bun', 'astringent',
      'dairy products', 'provisions', 'fermentation', 'pickling', 'fragrant', 'perfume',
      'pungent', 'mellow', 'powder',
    ]),
    deductivePrompts: [
      'Think of what greets your senses at a kitchen table or cafe counter: flavor, aroma, cooking, or eating and drinking.',
      'Follow taste and nourishment here rather than tools or abstract concepts.',
    ],
  },
  {
    id: 'thought_knowledge',
    label: 'Mind & Knowledge',
    pattern: wordRe([
      'think', 'thinking', 'thought', 'thoughts', 'ponder', 'contemplate', 'reflect', 'consider',
      'idea', 'concept', 'notion', 'theory', 'hypothesis', 'opinion', 'view', 'belief', 'creed',
      'doctrine', 'faith', 'philosophy', 'principle', 'memory', 'remember', 'recall', 'memorize',
      'recollect', 'forget', 'oblivion', 'know', 'knowing', 'knowledge', 'cognizance', 'learn',
      'learning', 'study', 'lesson', 'teach', 'teaching', 'instruct', 'educate', 'education',
      'train', 'training', 'practice', 'rehearse', 'drill', 'understand', 'comprehend',
      'comprehension', 'realize', 'realization', 'grasp', 'awaken', 'awake', 'enlighten',
      'wise', 'wisdom', 'sage', 'clever', 'smart', 'intelligent', 'intellect', 'genius',
      'talent', 'gift', 'skill', 'ability', 'aptitude', 'capability', 'craft', 'technique',
      'method', 'way', 'means', 'tactic', 'strategy', 'move', 'reason', 'logic', 'rationale',
      'sense', 'meaning', 'significance', 'purpose', 'aim', 'goal', 'science', 'math',
      'calculate', 'compute', 'reckon', 'estimate', 'measure', 'assess', 'evaluate', 'judge',
      'judgment', 'compare', 'contrast', 'analyze', 'analysis', 'research', 'investigate',
      'inquiry', 'explore', 'experiment', 'test', 'exam', 'examination', 'quiz', 'trial',
      'grade', 'score', 'mark', 'doubt', 'suspicion', 'suspect', 'skeptic', 'wonder', 'puzzle',
      'riddle', 'mystery', 'guess', 'suppose', 'assume', 'predict', 'forecast', 'expect',
      'anticipate', 'imagine', 'imagination', 'dream', 'fantasy', 'plan', 'plot', 'scheme',
      'decide', 'decision', 'choose', 'choice', 'select', 'selection', 'opt', 'determine',
      'settle', 'conclude', 'focus', 'concentrate', 'attention', 'aware', 'conscious', 'truth',
      'true', 'fact', 'factual', 'real', 'reality', 'genuine', 'authentic', 'actual', 'correct',
      'right', 'proper', 'exact', 'accurate', 'precise', 'certain', 'sure', 'definite', 'clear',
      'obvious', 'evident', 'proof', 'evidence', 'clue', 'error', 'mistake', 'blunder', 'wrong',
      'incorrect', 'false', 'fake', 'counterfeit', 'lie', 'deceive', 'trick', 'fool', 'illusion',
      'ignorant', 'foolish', 'stupid', 'dumb', 'naive', 'silly', 'origin', 'source', 'root',
      'cause', 'effect', 'result', 'outcome', 'consequence', 'answer', 'solution', 'what',
      'which', 'why', 'how', 'solve', 'confirm', 'acknowledge', 'disclose', 'indications',
      'bias', 'specialty', 'instruction', 'resemblance', 'likeness', 'measurement', 'criteria',
      'criterion', 'basis', 'process', 'option', 'attribute', 'quality', 'condition', 'matter',
      'thing', 'sagacious', 'behavior',
    ]),
    deductivePrompts: [
      'This happens quietly behind the eyes: weighing evidence, learning, deciding, or separating truth from guesswork.',
      'Not a physical object in your hand, think of mental clarity, study, judgment, or a realization clicking into place.',
    ],
  },
  {
    id: 'positive_emotion',
    label: 'Warmth & Peace',
    pattern: wordRe([
      'happy', 'happiness', 'joy', 'joyful', 'glad', 'cheerful', 'merry', 'delight', 'pleasure',
      'fun', 'enjoy', 'enjoyment', 'amuse', 'amusement', 'entertain', 'smile', 'grin', 'laugh',
      'laughter', 'chuckle', 'love', 'affection', 'fond', 'fondness', 'like', 'adore', 'cherish',
      'treasure', 'romance', 'romantic', 'crush', 'longing', 'yearn', 'yearning', 'admire',
      'admiration', 'respect', 'esteem', 'honor', 'honour', 'revere', 'reverence', 'gratitude',
      'grateful', 'thankful', 'kind', 'kindness', 'gentle', 'mild', 'tender', 'warm', 'warmth',
      'cordial', 'polite', 'courteous', 'civil', 'mercy', 'compassion', 'pity', 'sympathy',
      'forgive', 'pardon', 'hope', 'hopeful', 'wish', 'desire', 'aspire', 'ambition', 'peace',
      'peaceful', 'calm', 'tranquil', 'serene', 'placid', 'quiet', 'still', 'stillness', 'safe',
      'safety', 'secure', 'security', 'relief', 'relieve', 'comfort', 'comfortable', 'ease',
      'easy', 'relax', 'rest', 'repose', 'leisure', 'holiday', 'vacation', 'pride', 'proud',
      'dignity', 'brave', 'bravery', 'courage', 'bold', 'daring', 'heroic', 'confident',
      'confidence', 'trust', 'rely', 'depend', 'faithful', 'loyal', 'loyalty', 'devotion',
      'sincere', 'sincerity', 'honest', 'honesty', 'candid', 'pure', 'purity', 'innocent',
      'noble', 'grace', 'graceful', 'elegant', 'refined', 'beauty', 'beautiful', 'pretty',
      'lovely', 'handsome', 'gorgeous', 'splendid', 'magnificent', 'glorious', 'wonderful',
      'marvelous', 'fine', 'good', 'well', 'excellent', 'superb', 'superior', 'best', 'virtue',
      'morality', 'ethics', 'benevolence', 'fortune', 'luck', 'lucky', 'fortunate', 'blessing',
      'bless', 'auspicious', 'felicity', 'harmony', 'concord', 'celebrate', 'congratulate',
      'welcome', 'satisfy', 'satisfied', 'content', 'gratify', 'sweet', 'cozy', 'prosper',
      'thrive', 'bountiful', 'exquisite', 'splendor', 'dignified', 'revered', 'admirable',
      'generous', 'careful', 'reserved', 'discreet', 'honorable', 'pleasant', 'lively',
      'sociable', 'chic', 'agile', 'adroit', 'robust', 'excellence', 'renowned', 'eminent',
      'achievement', 'meritorious deed', 'prize', 'benefit', 'favor', 'consolation', 'jubilation',
      'frolic', 'play', 'dance', 'melodious', 'moe', 'oshi', 'undefiled', 'diligence', 'encourage',
      'tenacious', 'consummate',
    ]),
    deductivePrompts: [
      'Look for warmth, calm relief, admiration, or quiet approval rather than tension or conflict.',
      'Ask what positive human quality, comfort, or heartfelt feeling lifts the mood of a scene.',
    ],
  },
  {
    id: 'negative_fatigue',
    label: 'Tension & Fatigue',
    pattern: wordRe([
      'sad', 'sadness', 'sorrow', 'sorrowful', 'grief', 'grieve', 'mourn', 'lament', 'cry',
      'weep', 'sob', 'wail', 'lonely', 'loneliness', 'lonesome', 'solitary', 'alone', 'isolated',
      'melancholy', 'gloom', 'gloomy', 'dreary', 'depressed', 'despair', 'hopeless', 'worry',
      'worried', 'anxious', 'anxiety', 'uneasy', 'restless', 'nervous', 'tense', 'tension',
      'stress', 'strain', 'fear', 'fearful', 'afraid', 'scared', 'fright', 'dread', 'terror',
      'panic', 'horror', 'awestruck', 'shock', 'surprise', 'startle', 'astonish', 'amaze',
      'anger', 'angry', 'mad', 'rage', 'fury', 'wrath', 'indignant', 'irritate', 'annoy',
      'resent', 'grudge', 'spite', 'hate', 'hatred', 'loathe', 'detest', 'despise', 'scorn',
      'contempt', 'dislike', 'aversion', 'envy', 'envious', 'jealous', 'jealousy', 'regret',
      'remorse', 'repent', 'guilt', 'guilty', 'shame', 'ashamed', 'disgrace', 'humiliate',
      'embarrass', 'shy', 'shyness', 'bashful', 'timid', 'humble', 'modest', 'suffer', 'suffering',
      'agony', 'anguish', 'torment', 'torture', 'trouble', 'distress', 'hardship', 'adversity',
      'struggle', 'difficult', 'difficulty', 'hard', 'tough', 'arduous', 'strict', 'severe',
      'harsh', 'stern', 'cruel', 'brutal', 'fierce', 'savage', 'violent', 'violence', 'evil',
      'wicked', 'malice', 'bad', 'vile', 'foul', 'ugly', 'unsightly', 'sin', 'vice', 'fault',
      'flaw', 'defect', 'blemish', 'danger', 'dangerous', 'peril', 'hazard', 'risk', 'crisis',
      'emergency', 'urgent', 'disaster', 'calamity', 'catastrophe', 'tragedy', 'ruin', 'perish',
      'vanish', 'disappear', 'fade', 'fleeting', 'ephemeral', 'fragile', 'brittle', 'weak',
      'feeble', 'frail', 'tired', 'weary', 'weariness', 'fatigue', 'exhaust', 'exhausted',
      'drained', 'drowsy', 'sleepy', 'sleep', 'slumber', 'nap', 'doze', 'slump', 'bored',
      'boredom', 'tedious', 'monotonous', 'stale', 'lazy', 'idle', 'sloth', 'neglect', 'omit',
      'confuse', 'confused', 'perplexed', 'lost', 'astray', 'hesitate', 'waver', 'trap',
      'snare', 'pitfall', 'obstacle', 'hindrance', 'block', 'obstruct', 'forbid', 'refuse',
      'scary', 'bewildered', 'troubled', 'flustered', 'disconcerted', 'suspicious', 'stubborn',
      'arrogant', 'vulgar', 'crude', 'bungling', 'lowly', 'inferior', 'immature', 'vague',
      'miserable', 'abuse', 'harm', 'misfortune', 'oppress', 'repress', 'threaten', 'pressure',
      'friction', 'distract', 'disturb', 'alienate', 'abandon', 'quit', 'discard', 'thwart',
      'tempt', 'chastise', 'repudiate', 'reject', 'negate', 'oppose', 'rue', 'covet', 'busy',
      'boisterous', 'excessive', 'malfunction', 'confinement', 'isolate', 'degenerate', 'chaos',
      'miscellaneous', 'internet fanatic',
    ]),
    deductivePrompts: [
      'Look inward at the heavier side of human experience: weight on the chest, fatigue, friction, or something fragile slipping away.',
      'Not an upbeat or neutral object, ask which sharp emotion, strain, or low-battery state fits here.',
    ],
  },
  {
    id: 'law_society',
    label: 'Law, Duty & Group',
    pattern: wordRe([
      'law', 'legal', 'rule', 'regulation', 'statute', 'code', 'charter', 'constitution',
      'decree', 'edict', 'ordinance', 'policy', 'system', 'regime', 'institution', 'government',
      'politics', 'political', 'administration', 'govern', 'reign', 'ministry', 'parliament',
      'diet', 'court', 'tribunal', 'trial', 'lawsuit', 'verdict', 'punish', 'punishment',
      'penalty', 'fine', 'prison', 'jail', 'cell', 'arrest', 'capture', 'police', 'crime',
      'criminal', 'offense', 'innocent', 'justice', 'fair', 'impartial', 'equity', 'rights',
      'privilege', 'authority', 'sovereignty', 'duty', 'obligation', 'responsibility', 'task',
      'mission', 'assignment', 'charge', 'office', 'post', 'appointment', 'rank', 'status',
      'standing', 'grade', 'tier', 'class', 'caste', 'permit', 'permission', 'allow', 'approve',
      'approval', 'consent', 'grant', 'license', 'forbid', 'ban', 'prohibit', 'restrict',
      'limit', 'bound', 'contract', 'treaty', 'pact', 'agreement', 'accord', 'compact',
      'alliance', 'public', 'official', 'civic', 'civil', 'municipal', 'national', 'private',
      'personal', 'secret', 'society', 'social', 'community', 'group', 'band', 'team', 'squad',
      'party', 'faction', 'sect', 'clan', 'school of thought', 'club', 'guild', 'union',
      'league', 'association', 'organization', 'company', 'firm', 'corporation', 'enterprise',
      'department', 'section', 'branch', 'division', 'unit', 'council', 'committee', 'board',
      'assembly', 'meeting', 'gathering', 'conference', 'session', 'ceremony', 'rite', 'ritual',
      'etiquette', 'manners', 'custom', 'habit', 'tradition', 'convention', 'style', 'manner',
      'fashion', 'trend', 'standard', 'norm', 'model', 'example', 'specimen', 'precedent',
      'vote', 'elect', 'election', 'tax', 'census', 'register', 'enroll', 'recruit', 'employ',
      'hire', 'dismiss', 'retire', 'resign', 'oversee', 'supervise', 'superintend', 'sue',
      'penal', 'ballot', 'clique', 'undertake', 'occupation', 'sponsor', 'abolish', 'abide by',
      'rectify', 'observance', 'welfare', 'supremacy', 'righteousness', 'honorific', 'obeisance',
      'entrust', 'confer', 'cooperate', 'compete', 'dispute', 'challenge', 'conspire', 'graduate',
      'emulate', 'recreation', 'item counter', 'shaku',
    ]),
    deductivePrompts: [
      'Zoom out from one person to how groups, rules, traditions, or institutions hold together.',
      'Think of official structure, shared custom, civic duty, or an organized lineage or faction.',
    ],
  },
  {
    id: 'myth_sacred',
    label: 'Sacred & Unseen',
    pattern: wordRe([
      'god', 'gods', 'deity', 'divine', 'divinity', 'sacred', 'holy', 'hallowed', 'saint',
      'angel', 'heavenly', 'ghost', 'phantom', 'specter', 'apparition', 'wraith', 'demon',
      'devil', 'fiend', 'oni', 'ogre', 'monster', 'beastly spirit', 'magic', 'magical',
      'sorcery', 'witchcraft', 'spell', 'incantation', 'curse', 'hex', 'enchant', 'charm',
      'talisman', 'amulet', 'miracle', 'marvel', 'supernatural', 'occult', 'arcane', 'mystic',
      'mystical', 'omen', 'portent', 'prophecy', 'oracle', 'divination', 'fortune telling',
      'fate', 'destiny', 'karma', 'providence', 'pray', 'prayer', 'worship', 'venerate',
      'offerings', 'sacrifice', 'festival', 'matsuri', 'celebration', 'legend', 'myth',
      'mythology', 'folklore', 'immortal', 'transcend', 'transcendent', 'phantom', 'eerie',
      'buddha', 'zen', 'religion', 'confucian', 'purification', 'offering', 'bewitching',
      'uncanny', 'martyrdom', 'coffin', 'mourning', 'pining', 'solemn',
    ]),
    deductivePrompts: [
      'Picture twilight lanterns at a silent shrine or something standing just beyond ordinary logic.',
      'Think of folklore, reverence, fate, or unseen forces from myth and fantasy.',
    ],
  },
  {
    id: 'scale_quality',
    label: 'Scale & Degree',
    pattern: wordRe([
      'big', 'large', 'great', 'huge', 'giant', 'gigantic', 'vast', 'grand', 'massive',
      'immense', 'enormous', 'colossal', 'small', 'little', 'tiny', 'minute', 'petite', 'minor',
      'slight', 'trivial', 'tall', 'high', 'lofty', 'elevated', 'towering', 'short', 'low',
      'long', 'length', 'lengthy', 'extended', 'wide', 'broad', 'spacious', 'narrow', 'tight',
      'cramped', 'deep', 'profound', 'shallow', 'superficial', 'thick', 'dense', 'stout',
      'thin', 'slim', 'slender', 'lean', 'fine', 'delicate', 'heavy', 'weighty', 'ponderous',
      'light', 'lightweight', 'hard', 'solid', 'firm', 'rigid', 'stiff', 'tough', 'soft',
      'supple', 'flexible', 'elastic', 'sharp', 'keen', 'acute', 'pointed', 'blunt', 'dull',
      'fast', 'quick', 'swift', 'rapid', 'speed', 'speedy', 'hasty', 'brisk', 'slow', 'sluggish',
      'gradual', 'leisurely', 'full', 'packed', 'filled', 'complete', 'entire', 'whole', 'total',
      'all', 'utter', 'absolute', 'empty', 'vacant', 'hollow', 'void', 'bare', 'naked', 'many',
      'much', 'numerous', 'abundant', 'plenty', 'plentiful', 'copious', 'few', 'scarce', 'rare',
      'sparse', 'scant', 'excess', 'surplus', 'extra', 'spare', 'enough', 'sufficient',
      'suffice', 'adequate', 'lack', 'lacking', 'shortage', 'scarce', 'deficient', 'partial',
      'part', 'portion', 'fragment', 'piece', 'slice', 'section', 'fraction', 'same', 'equal',
      'identical', 'equivalent', 'uniform', 'even', 'level', 'flat', 'smooth', 'sleek', 'rough',
      'coarse', 'rugged', 'uneven', 'steep', 'gentle slope', 'different', 'distinct', 'diverse',
      'various', 'varied', 'strange', 'odd', 'weird', 'peculiar', 'unusual', 'extraordinary',
      'special', 'unique', 'ordinary', 'normal', 'usual', 'regular', 'average', 'common',
      'plain', 'simple', 'complex', 'complicated', 'intricate', 'extreme', 'ultimate', 'utmost',
      'maximum', 'minimum', 'supreme', 'paramount', 'peak', 'zenith', 'limit', 'degree',
      'extent', 'scale', 'size', 'dimension', 'volume', 'capacity', 'proportion', 'ratio',
      'balance', 'equilibrium', 'symmetry', 'strong', 'powerful', 'mighty', 'potent', 'intense',
      'fierce', 'vigorous', 'sturdy', 'durable', 'clean', 'neat', 'tidy', 'pure', 'spotless',
      'dirty', 'filthy', 'muddy', 'messy', 'chaotic', 'straight', 'direct', 'upright', 'crooked',
      'bent', 'curved', 'round', 'circular', 'circle', 'ring', 'ball', 'sphere', 'orb', 'square',
      'triangle', 'angle', 'sharp corner', 'wet', 'dry', 'loose', 'slack', 'taut', 'steep',
    ]),
    deductivePrompts: [
      'Hold two everyday objects side by side in your head and compare one measurable quality: size, weight, fullness, speed, or shape.',
      'Not an event or a character, this describes a clear physical degree, state, or contrast you can verify at a glance.',
    ],
  },
  {
    id: 'craft_action',
    label: 'Action & Craft',
    pattern: wordRe([
      'make', 'build', 'construct', 'create', 'creation', 'produce', 'manufacture', 'craft',
      'forge', 'shape', 'form', 'mold', 'sculpt', 'weave', 'spin', 'sew', 'stitch', 'knit',
      'embroider', 'tie', 'bind', 'fasten', 'knot', 'wrap', 'enfold', 'fold', 'bundle', 'pack',
      'fix', 'repair', 'mend', 'patch', 'restore', 'adjust', 'regulate', 'tune', 'arrange',
      'organize', 'tidy', 'polish', 'buff', 'grind', 'mill', 'sharpen', 'open', 'unfold',
      'unlock', 'close', 'shut', 'lock', 'seal', 'latch', 'bolt', 'push', 'shove', 'press',
      'compress', 'squeeze', 'crush', 'pull', 'drag', 'draw', 'tug', 'haul', 'stretch', 'extend',
      'expand', 'shrink', 'contract', 'lift', 'raise', 'elevate', 'hoist', 'lower', 'hold',
      'grip', 'grasp', 'grab', 'clutch', 'seize', 'catch', 'capture', 'snatch', 'release',
      'let go', 'free', 'liberate', 'throw', 'toss', 'hurl', 'fling', 'cast', 'hit', 'strike',
      'beat', 'pound', 'knock', 'tap', 'pat', 'slap', 'kick', 'trample', 'dig', 'excavate',
      'bore', 'drill', 'bury', 'cover', 'wrap', 'hide', 'conceal', 'expose', 'spread',
      'scatter', 'disperse', 'sprinkle', 'sow', 'mix', 'blend', 'mingle', 'stir', 'knead',
      'fill', 'load', 'stuff', 'drain', 'empty', 'divide', 'split', 'cleave', 'break', 'crack',
      'snap', 'tear', 'rip', 'shred', 'separate', 'part', 'detach', 'peel', 'strip', 'join',
      'connect', 'link', 'unite', 'combine', 'merge', 'attach', 'affix', 'stick', 'adhere',
      'glue', 'paste', 'pin', 'nail', 'hang', 'suspend', 'drape', 'put', 'place', 'set', 'lay',
      'install', 'equip', 'wear', 'don', 'dress', 'clothe', 'remove', 'take off', 'take',
      'receive', 'accept', 'get', 'obtain', 'gain', 'acquire', 'earn', 'win', 'keep', 'retain',
      'possess', 'own', 'preserve', 'store', 'stash', 'give', 'offer', 'present', 'hand over',
      'bestow', 'donate', 'provide', 'supply', 'furnish', 'share', 'distribute', 'allocate',
      'exchange', 'swap', 'trade', 'replace', 'substitute', 'change', 'alter', 'modify',
      'transform', 'convert', 'switch', 'shift', 'begin', 'start', 'commence', 'initiate',
      'launch', 'continue', 'last', 'endure', 'persist', 'maintain', 'sustain', 'finish',
      'complete', 'end', 'conclude', 'terminate', 'accomplish', 'achieve', 'fulfill', 'succeed',
      'fail', 'use', 'utilize', 'employ', 'apply', 'operate', 'handle', 'manipulate', 'manage',
      'control', 'govern', 'work', 'labor', 'toil', 'exert', 'strive', 'endeavor', 'try',
      'attempt', 'serve', 'attend', 'help', 'assist', 'aid', 'support', 'back up', 'save',
      'rescue', 'protect', 'shelter', 'care', 'tend', 'nurture', 'raise', 'foster', 'rear',
      'gather', 'collect', 'accumulate', 'assemble', 'pile', 'heap', 'stack', 'pick', 'pluck',
      'choose', 'sort', 'filter', 'sweep', 'wipe', 'brush', 'scrub', 'rub', 'stroke', 'touch',
      'contact', 'reach', 'tool', 'utensil', 'gear', 'machine', 'machinery', 'engine', 'device',
      'apparatus', 'mechanism', 'instrument', 'key', 'lock', 'rope', 'cord', 'thread', 'yarn',
      'string', 'wire', 'chain', 'net', 'web', 'cloth', 'fabric', 'textile', 'silk', 'cotton',
      'linen', 'clothes', 'clothing', 'garment', 'apparel', 'robe', 'coat', 'shirt', 'sleeve',
      'collar', 'belt', 'sash', 'hat', 'cap', 'shoe', 'boot', 'umbrella', 'fan', 'bag', 'sack',
      'pouch', 'box', 'case', 'chest', 'trunk', 'basket', 'bucket', 'barrel', 'tub', 'bottle',
      'flask', 'jar', 'vase', 'vessel', 'container', 'flag', 'banner', 'seal', 'stamp', 'badge',
      'bell', 'whistle', 'wheel', 'spring', 'hook', 'needle', 'pin', 'nail', 'hammer', 'saw',
      'board', 'plank', 'tray', 'shelf', 'desk', 'table', 'chair', 'bed', 'mat', 'pillow',
      'curtain', 'screen', 'frame', 'box', 'ring', 'band', 'increase', 'decrease', 'dwindle',
      'augment', 'multiply', 'become', 'bring about', 'do', 'establish', 'update', 'delete',
      'extract', 'insert', 'affixed', 'pinch', 'tighten', 'harden', 'soften', 'refine', 'purify',
      'undress', 'attire', 'suit', 'fit', 'shoes', 'cloak', 'obi', 'hem of skirt', 'embroidery',
      'brocade', 'tassel', 'crown', 'grooming', 'makeup', 'decorate', 'darning', 'fiber',
      'hawser', 'plug', 'wick', 'vat', 'clip', 'rod', 'dice', 'contraption', 'handheld',
      'materials', 'stockpile', 'contain', 'inherit', 'incur', 'yield', 'overcome', 'withstand',
      'supplement', 'transmit', 'entwine', 'winding', 'steal', 'kidnap', 'apprehend', 'captured',
      'fell', 'toy with', 'mimic', 'tranquilize', 'stimulate', 'nod', 'repay', 'deed', 'active',
      'crafted', 'adjusted', 'slippery', 'sticky', 'wrinkle', 'stealth', 'signal range', 'sift',
      'sickle', 'transition',
    ]),
    deductivePrompts: [
      'Picture a pair of hands doing purposeful work, or a practical everyday tool built for one clear job. What action or object fits?',
      'Look for a concrete verb or physical craft item that changes something from before to after.',
    ],
  },
  {
    id: 'geography_nations',
    label: 'Region & Culture',
    pattern: wordRe([
      'europe', 'england', 'korea', 'asia', 'nara', 'latin', "t'ang", 'china', 'america',
      'france', 'germany', 'osaka', 'kyoto', 'tokyo',
    ]),
    deductivePrompts: [
      'Picture pointing to a specific country, historical capital, or cultural region on a world map.',
      'Not an everyday tool or feeling, this names a distinct geographic region, nation, or language heritage.',
    ],
  },
  {
    id: 'logic_relation',
    label: 'Relation & Logic',
    pattern: wordRe([
      'every', 'each', 'both', 'other', 'mutual', 'together', 'versus', 'differ', 'difference',
      'not', 'so', 'just so', 'however', 'moreover', 'furthermore', 'or again', 'the latter',
      'concerning', 'particularly', 'particular', 'solely', 'inevitable', 'need', 'possible',
      'convenient', 'chance', 'commonplace', 'uncommon', 'duplicate', 'reverse', 'stationary',
      'medium', 'amount', 'rate', 'detailed', 'most', 'quasi', 'vicarious', 'a wee bit', 'ii',
      'force', 'might', 'arc', 'matching', 'meet', 'encounter', 'role', 'blow', 'summon', 'mojo',
      'universal', 'essential', 'tremendously',
    ]),
    deductivePrompts: [
      'Set physical objects aside. Ask how this kanji connects, contrasts, or frames two ideas inside a sentence.',
      'Think of a quiet relational or logical link you read between nouns and clauses rather than a tangible item.',
    ],
  },
];

/**
 * Returns ALL matching semantic concept family IDs for an exact meaning string,
 * using strict word-boundary matching only.
 */
export function matchConceptFamilies(meaning: string): SemanticConceptFamily[] {
  const clean = meaning.toLowerCase().trim();
  if (!clean) return [];
  const matches: SemanticConceptFamily[] = [];
  for (const fam of SEMANTIC_CONCEPT_FAMILIES) {
    if (fam.pattern.test(clean)) {
      matches.push(fam);
    }
  }
  return matches;
}

export type TargetRelationKind =
  | 'single'
  | 'close_nuances'
  | 'related_meanings'
  | 'distinct_meanings';

/**
 * Extracts normalized content words (length >= 3) from a meaning label.
 */
function contentTokens(meaning: string): string[] {
  return meaning
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'from', 'into', 'out'].includes(w));
}

function sharesLexicalRoot(a: string, b: string): boolean {
  const tokA = contentTokens(a);
  const tokB = contentTokens(b);
  for (const wa of tokA) {
    for (const wb of tokB) {
      if (wa === wb) return true;
      const shorter = wa.length <= wb.length ? wa : wb;
      const longer = wa.length <= wb.length ? wb : wa;
      if (shorter.length >= 4 && longer.startsWith(shorter)) return true;
    }
  }
  return false;
}

/**
 * Accurately determines whether multiple valid meanings on a board are:
 * - 'close_nuances': near-synonyms or overlapping shades (e.g. 内: inside/within, 友: friend/ally, 刀: blade/katana)
 * - 'distinct_meanings': ONLY when meanings belong to verified, genuinely different semantic domains
 *                        (e.g. 門: gate vs clan/sect, 空: sky vs empty, 金: gold vs money, 足: foot vs suffice)
 * - 'related_meanings': honest neutral middle ground when a pair is connected without strict synonymy or stark opposition
 */
/**
 * Cross-family near-synonym bridges for Japanese polysemy nuances that span
 * two English lexical domains (e.g., 早い = early/fast, 遅い = slow/late, 明るい = bright/clear).
 */
const CROSS_DOMAIN_SYNONYM_BRIDGES: ReadonlyArray<RegExp> = [
  wordRe(['early', 'fast', 'quick', 'swift', 'rapid', 'prompt', 'soon', 'haste', 'speed', 'hurry']),
  wordRe(['slow', 'late', 'tardy', 'delay', 'gradual', 'sluggish']),
  wordRe(['bright', 'clear', 'vivid', 'radiant', 'luminous', 'lucid', 'light', 'shine', 'glow']),
  wordRe(['dark', 'dim', 'shadow', 'shade', 'gloomy', 'obscure', 'black']),
  wordRe(['safe', 'peaceful', 'calm', 'quiet', 'still', 'easy', 'ease', 'comfort', 'relief', 'mild', 'gentle']),
  wordRe(['hear', 'listen', 'sound', 'voice', 'tone', 'noise', 'ring', 'echo']),
  wordRe(['see', 'look', 'watch', 'view', 'eye', 'sight', 'vision', 'gaze', 'observe', 'appear']),
  wordRe(['heart', 'mind', 'spirit', 'soul', 'core', 'essence', 'feeling', 'mood', 'emotion', 'will']),
  wordRe(['say', 'speak', 'talk', 'word', 'speech', 'tell', 'chat', 'rumor', 'gossip', 'chatter', 'story', 'tale']),
  wordRe(['true', 'real', 'genuine', 'actual', 'truth', 'fact', 'honest', 'sincere', 'right', 'correct', 'exact']),
  wordRe(['complete', 'full', 'whole', 'entire', 'all', 'total', 'finish', 'end']),
  wordRe(['start', 'begin', 'origin', 'source', 'root', 'first', 'initial']),
  wordRe(['cut', 'slice', 'blade', 'sword', 'katana', 'sharp', 'sever', 'split', 'divide']),
];

function sharesSynonymBridge(a: string, b: string): boolean {
  for (const re of CROSS_DOMAIN_SYNONYM_BRIDGES) {
    if (re.test(a) && re.test(b)) return true;
  }
  return false;
}

export function classifySemanticRelationship(targets: string[]): TargetRelationKind {
  if (targets.length <= 1) return 'single';

  let closePairs = 0;
  let verifiedDistinctPairs = 0;
  let totalPairs = 0;

  for (let i = 0; i < targets.length; i++) {
    for (let j = i + 1; j < targets.length; j++) {
      totalPairs++;
      const a = targets[i];
      const b = targets[j];

      if (sharesLexicalRoot(a, b) || sharesSynonymBridge(a, b)) {
        closePairs++;
        continue;
      }

      const famA = matchConceptFamilies(a);
      const famB = matchConceptFamilies(b);

      if (famA.length > 0 && famB.length > 0) {
        const setA = new Set(famA.map((f) => f.id));
        const hasOverlap = famB.some((f) => setA.has(f.id));
        if (hasOverlap) {
          closePairs++;
        } else {
          // Both meanings clearly resolved to completely disjoint verified concept families!
          verifiedDistinctPairs++;
        }
      }
      // If either meaning is unclassified, DO NOT claim distinct! Leave neutral -> related_meanings.
    }
  }

  if (closePairs === totalPairs) return 'close_nuances';
  if (verifiedDistinctPairs > 0 && closePairs === 0 && verifiedDistinctPairs === totalPairs) {
    return 'distinct_meanings';
  }
  // Mixed 3-target board where at least one pair is truly distinct (e.g. 門: gate, shrine gate, clan/sect)
  if (verifiedDistinctPairs > 0 && closePairs < totalPairs) {
    return 'distinct_meanings';
  }
  return 'related_meanings';
}

/**
 * Checks whether a candidate distractor gloss is dangerously synonymous with any target meaning
 * so Mode 1 avoids unfair near-identical wording traps (e.g. "interior" as a wrong tile for 内 "inside").
 */
export function isDistractorTooCloseToTargets(
  distractor: string,
  targetMeanings: string[]
): boolean {
  const dLower = distractor.toLowerCase().trim();
  const dFams = new Set(matchConceptFamilies(dLower).map((f) => f.id));
  const dTokens = contentTokens(dLower);

  for (const t of targetMeanings) {
    const tLower = t.toLowerCase().trim();
    if (dLower === tLower) return true;
    if (sharesLexicalRoot(dLower, tLower)) return true;

    // Tight synonym families that should NEVER appear as a wrong distractor against each other:
    const tightSynonymFamilies = new Set(['interior', 'exterior', 'friendship']);
    const tFams = matchConceptFamilies(tLower);
    for (const tf of tFams) {
      if (tightSynonymFamilies.has(tf.id) && dFams.has(tf.id)) {
        return true;
      }
    }
    // Single-word exact token match
    const tTokens = contentTokens(tLower);
    if (dTokens.some((dt) => tTokens.includes(dt))) return true;
  }

  return false;
}
