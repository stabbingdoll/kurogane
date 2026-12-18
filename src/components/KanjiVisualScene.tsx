import { KanjiEntry } from '../types/kanji';

type SceneTheme =
  | 'commerce'
  | 'fire'
  | 'water'
  | 'nature'
  | 'sky_time'
  | 'motion'
  | 'sight'
  | 'speech'
  | 'heart'
  | 'blade'
  | 'shelter'
  | 'people'
  | 'craft'
  | 'food'
  | 'cosmos'
  | 'seal';

interface ResolvedScene {
  theme: SceneTheme;
  accent: string;
  secondary: string;
  actionTag: string;
  memoryHook: string;
}

/**
 * Deterministically maps any of the 1,000 kanji to an evocative animated offline
 * vector illustration & memory hook based on its meaning, keywords, and domain.
 */
export function resolveKanjiVisualScene(kanji: KanjiEntry): ResolvedScene {
  const text = `${kanji.meaning} ${kanji.altMeanings.join(' ')} ${kanji.examples[0].english}`.toLowerCase();

  const match = (re: RegExp) => re.test(text);

  if (match(/\b(buy|sell|money|gold|coin|shop|store|price|pay|trade|market|wealth|yen|bank|cost|cheap|expensive|treasure)\b/)) {
    return {
      theme: 'commerce',
      accent: '#eab308',
      secondary: '#fde047',
      actionTag: 'Exchange & Value',
      memoryHook: `Picture coins clinking across a glowing shop counter whenever you spot 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(fire|flame|burn|heat|hot|warm|light|bright|shine|sun|flash|spark|red|explode|lamp)\b/)) {
    return {
      theme: 'fire',
      accent: '#f97316',
      secondary: '#fbbf24',
      actionTag: 'Radiance & Heat',
      memoryHook: `Feel rising warmth and glowing embers radiating out from 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(water|sea|ocean|river|rain|snow|ice|cold|flow|swim|wave|tear|wash|liquid|lake|island|ship|blue)\b/)) {
    return {
      theme: 'water',
      accent: '#38bdf8',
      secondary: '#93c5fd',
      actionTag: 'Flow & Currents',
      memoryHook: `Trace the fluid ripple of water moving smoothly through 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(tree|wood|forest|flower|leaf|grass|plant|grow|bloom|life|spring|autumn|fruit|seed|mountain|earth|stone|green)\b/)) {
    return {
      theme: 'nature',
      accent: '#34d399',
      secondary: '#a7f3d0',
      actionTag: 'Living Growth',
      memoryHook: `Imagine fresh shoots unfurling toward the sky in the silhouette of 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(time|day|moon|night|star|sky|cloud|wind|year|hour|morning|evening|season|wait|future|past|now|early|late)\b/)) {
    return {
      theme: 'sky_time',
      accent: '#818cf8',
      secondary: '#c7d2fe',
      actionTag: 'Cycles & Sky',
      memoryHook: `Watch the sky turn and hours sweep forward around 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(go|come|walk|run|move|road|path|fly|turn|jump|enter|exit|stop|fast|speed|travel|car|train|station|step|advance)\b/)) {
    return {
      theme: 'motion',
      accent: '#2dd4bf',
      secondary: '#99f6e4',
      actionTag: 'Momentum & Path',
      memoryHook: `Follow the forward stride along an open road whenever 「${kanji.char}」 appears — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(see|eye|look|watch|view|read|show|appear|mirror|clear|color|white|black|vision|dream|find)\b/)) {
    return {
      theme: 'sight',
      accent: '#60a5fa',
      secondary: '#bae6fd',
      actionTag: 'Focus & Vision',
      memoryHook: `Lock your gaze onto the crisp focal lines inside 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(say|speak|word|talk|voice|sound|hear|listen|ask|answer|sing|music|name|call|story|language|tell)\b/)) {
    return {
      theme: 'speech',
      accent: '#c084fc',
      secondary: '#e9d5ff',
      actionTag: 'Voice & Resonance',
      memoryHook: `Hear crisp sound waves echoing outward from 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(heart|love|feel|think|mind|spirit|soul|happy|sad|angry|fear|hope|wish|believe|trust|remember|forget|peace)\b/)) {
    return {
      theme: 'heart',
      accent: '#f472b6',
      secondary: '#fbcfe8',
      actionTag: 'Emotion & Spirit',
      memoryHook: `Anchor 「${kanji.char}」 to a steady heartbeat and inner feeling — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(fight|battle|sword|blade|cut|power|strong|win|victory|guard|protect|arrow|strike|break|hero|iron|metal|enemy|war)\b/)) {
    return {
      theme: 'blade',
      accent: '#ef4444',
      secondary: '#fca5a5',
      actionTag: 'Force & Resolve',
      memoryHook: `Picture a clean forged arc cutting through the air for 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(house|home|room|door|gate|city|town|country|world|school|building|roof|inside|outside|place|bridge|temple)\b/)) {
    return {
      theme: 'shelter',
      accent: '#f59e0b',
      secondary: '#fde68a',
      actionTag: 'Space & Shelter',
      memoryHook: `See the beams and warm lantern glow framing 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(person|people|friend|family|mother|father|child|man|woman|hand|foot|head|body|king|teacher|self|companion)\b/)) {
    return {
      theme: 'people',
      accent: '#fb923c',
      secondary: '#fed7aa',
      actionTag: 'Human Presence',
      memoryHook: `Visualize two lives connecting side-by-side inside 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(eat|drink|food|rice|tea|meal|cook|taste|sweet|bitter|bread|meat|fish|cup|sake|fruit)\b/)) {
    return {
      theme: 'food',
      accent: '#fbbf24',
      secondary: '#fef08a',
      actionTag: 'Nourishment',
      memoryHook: `Imagine warm steam curling up from a fresh bowl for 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(write|make|build|study|learn|book|paper|draw|art|work|tool|craft|open|close|hold|use|send|cut)\b/)) {
    return {
      theme: 'craft',
      accent: '#a78bfa',
      secondary: '#ddd6fe',
      actionTag: 'Craft & Creation',
      memoryHook: `Watch an ink brush trace deliberate strokes to shape 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }
  if (match(/\b(magic|god|spirit|demon|dragon|angel|heaven|star|universe|destiny|fate|mystery|phantom|dimension|illusion)\b/)) {
    return {
      theme: 'cosmos',
      accent: '#818cf8',
      secondary: '#a5f3fc',
      actionTag: 'Myth & Cosmos',
      memoryHook: `Feel a sacred geometric seal rotating around 「${kanji.char}」 — ${kanji.meaning}.`,
    };
  }

  // Category fallback so every single kanji gets a rich bespoke scene
  const fallbackMap: Record<string, ResolvedScene> = {
    'Daily Life': {
      theme: 'shelter',
      accent: '#f59e0b',
      secondary: '#fde68a',
      actionTag: 'Everyday Scene',
      memoryHook: `Picture spotting 「${kanji.char}」 in a cozy neighborhood scene — ${kanji.meaning}.`,
    },
    'Anime & Action': {
      theme: 'blade',
      accent: '#ef4444',
      secondary: '#fca5a5',
      actionTag: 'Action Surge',
      memoryHook: `Picture 「${kanji.char}」 flashing across an intense climax frame — ${kanji.meaning}.`,
    },
    'Nature & Time': {
      theme: 'nature',
      accent: '#34d399',
      secondary: '#a7f3d0',
      actionTag: 'Natural World',
      memoryHook: `Connect 「${kanji.char}」 to the living rhythm of nature — ${kanji.meaning}.`,
    },
    'People & Body': {
      theme: 'people',
      accent: '#fb923c',
      secondary: '#fed7aa',
      actionTag: 'Human Bond',
      memoryHook: `Link 「${kanji.char}」 directly to human posture and expression — ${kanji.meaning}.`,
    },
    'Emotion & Mind': {
      theme: 'heart',
      accent: '#f472b6',
      secondary: '#fbcfe8',
      actionTag: 'Inner Feeling',
      memoryHook: `Tie 「${kanji.char}」 to a vivid emotional moment — ${kanji.meaning}.`,
    },
    'Motion & Craft': {
      theme: 'motion',
      accent: '#2dd4bf',
      secondary: '#99f6e4',
      actionTag: 'Active Motion',
      memoryHook: `Feel the kinetic direction moving through 「${kanji.char}」 — ${kanji.meaning}.`,
    },
    'Fantasy & Sci-Fi': {
      theme: 'cosmos',
      accent: '#818cf8',
      secondary: '#a5f3fc',
      actionTag: 'Lore & Wonder',
      memoryHook: `Visualize 「${kanji.char}」 etched into a glowing crest — ${kanji.meaning}.`,
    },
    'Society & World': {
      theme: 'seal',
      accent: '#d9a441',
      secondary: '#fde68a',
      actionTag: 'World & Order',
      memoryHook: `Picture 「${kanji.char}」 stamped cleanly onto an official emblem — ${kanji.meaning}.`,
    },
  };

  return fallbackMap[kanji.category] ?? fallbackMap['Society & World'];
}

interface KanjiVisualSceneProps {
  kanji: KanjiEntry;
}

/**
 * Offline animated vector illustration paired with a kanji during the
 * Specialized Lesson's Visual Correlation Phase.
 */
export function KanjiVisualScene({ kanji }: KanjiVisualSceneProps) {
  const scene = resolveKanjiVisualScene(kanji);

  return (
    <div className="relative w-full rounded-[22px] overflow-hidden border border-white/10 bg-[#0d1119] p-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${scene.accent}38 0%, transparent 68%)`,
        }}
      />

      <div className="relative z-10 flex items-center justify-between text-[11px] text-[#9aa5ba] mb-2">
        <span style={{ color: scene.secondary }} className="font-medium">
          {scene.actionTag}
        </span>
        <span className="font-mono tabular-nums">{kanji.strokes} strokes</span>
      </div>

      <div className="relative z-10 flex items-center justify-center h-[138px]">
        <svg
          viewBox="0 0 220 130"
          className="w-full h-full max-w-[230px]"
          role="img"
          aria-label={`Animated visual memory scene for ${kanji.meaning}`}
        >
          <defs>
            <linearGradient id={`grad_${scene.theme}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={scene.accent} />
              <stop offset="100%" stopColor={scene.secondary} />
            </linearGradient>
          </defs>

          {scene.theme === 'commerce' && (
            <g>
              {/* Warm shop awning */}
              <path
                d="M36 42 L184 42 L176 58 Q162 66 148 58 Q134 66 120 58 Q106 66 92 58 Q78 66 64 58 Q50 66 44 58 Z"
                fill={`${scene.accent}28`}
                stroke={scene.accent}
                strokeWidth="2"
              />
              {/* Woven market basket */}
              <path
                d="M72 86 L148 86 L138 114 L82 114 Z"
                fill="#1b2232"
                stroke={scene.secondary}
                strokeWidth="2"
              />
              <line x1="92" y1="86" x2="96" y2="114" stroke={`${scene.secondary}66`} strokeWidth="1.5" />
              <line x1="110" y1="86" x2="110" y2="114" stroke={`${scene.secondary}66`} strokeWidth="1.5" />
              <line x1="128" y1="86" x2="124" y2="114" stroke={`${scene.secondary}66`} strokeWidth="1.5" />
              {/* Dropping glowing coins */}
              <g className="scene-float">
                <circle cx="96" cy="70" r="10" fill={scene.accent} opacity="0.92" />
                <rect x="93" y="67" width="6" height="6" fill="#0d1119" rx="1" />
              </g>
              <g className="scene-float-delay">
                <circle cx="122" cy="64" r="12" fill={scene.secondary} opacity="0.95" />
                <rect x="118.5" y="60.5" width="7" height="7" fill="#0d1119" rx="1" />
              </g>
              <circle cx="146" cy="74" r="6" fill={scene.accent} className="scene-pulse" />
            </g>
          )}

          {scene.theme === 'fire' && (
            <g>
              <ellipse cx="110" cy="112" rx="48" ry="8" fill={`${scene.accent}25`} />
              <path
                d="M110 20 C132 48 152 66 144 94 C138 110 124 114 110 114 C96 114 82 110 76 94 C68 66 88 48 110 20 Z"
                fill={`url(#grad_${scene.theme})`}
                opacity="0.88"
                className="scene-flicker"
              />
              <path
                d="M110 52 C122 70 130 82 125 98 C121 108 115 110 110 110 C105 110 99 108 95 98 C90 82 98 70 110 52 Z"
                fill="#fef3c7"
                opacity="0.92"
                className="scene-pulse"
              />
              <circle cx="76" cy="48" r="3.5" fill={scene.secondary} className="scene-rise" />
              <circle cx="144" cy="40" r="3" fill={scene.accent} className="scene-rise-delay" />
              <circle cx="132" cy="24" r="2.5" fill="#fef08a" className="scene-rise" />
            </g>
          )}

          {scene.theme === 'water' && (
            <g>
              <path
                d="M110 20 C124 44 134 54 134 66 A24 24 0 1 1 86 66 C86 54 96 44 110 20 Z"
                fill={`url(#grad_${scene.theme})`}
                opacity="0.88"
                className="scene-float"
              />
              <path
                d="M30 98 Q60 84 90 98 T150 98 T196 98"
                fill="none"
                stroke={scene.accent}
                strokeWidth="3"
                strokeLinecap="round"
                className="scene-wave"
              />
              <path
                d="M44 112 Q74 100 104 112 T164 112"
                fill="none"
                stroke={scene.secondary}
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.65"
                className="scene-wave-slow"
              />
            </g>
          )}

          {scene.theme === 'nature' && (
            <g>
              <path d="M56 112 Q110 100 164 112" stroke={`${scene.accent}55`} strokeWidth="3" fill="none" />
              <path d="M110 108 L110 42" stroke={scene.secondary} strokeWidth="3.5" strokeLinecap="round" />
              <path
                d="M110 74 C82 72 68 54 74 36 C94 36 108 52 110 74 Z"
                fill={scene.accent}
                opacity="0.85"
                className="scene-sway"
              />
              <path
                d="M110 64 C138 62 152 44 146 26 C126 26 112 42 110 64 Z"
                fill={scene.secondary}
                opacity="0.88"
                className="scene-sway-delay"
              />
              <circle cx="82" cy="24" r="3" fill={scene.secondary} className="scene-float" />
              <circle cx="152" cy="64" r="2.5" fill={scene.accent} className="scene-float-delay" />
            </g>
          )}

          {scene.theme === 'sky_time' && (
            <g>
              <circle
                cx="110"
                cy="65"
                r="42"
                fill="none"
                stroke={`${scene.accent}44`}
                strokeWidth="1.5"
                strokeDasharray="6 6"
                className="scene-spin-slow"
              />
              <circle cx="110" cy="65" r="26" fill={`${scene.accent}24`} stroke={scene.accent} strokeWidth="2" />
              <path d="M110 65 L110 46" stroke={scene.secondary} strokeWidth="3" strokeLinecap="round" />
              <path d="M110 65 L126 73" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="152" cy="34" r="7" fill={scene.secondary} className="scene-pulse" />
              <circle cx="62" cy="40" r="3" fill="#ffffff" className="scene-pulse" />
            </g>
          )}

          {scene.theme === 'motion' && (
            <g>
              <path d="M46 112 L94 42 L126 42 L174 112" fill={`${scene.accent}16`} stroke={scene.accent} strokeWidth="2" />
              <line x1="110" y1="50" x2="110" y2="108" stroke={scene.secondary} strokeWidth="2.5" strokeDasharray="8 8" />
              <g className="scene-slide-right">
                <path d="M74 30 L124 30 M112 20 L124 30 L112 40" stroke={scene.secondary} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              <path d="M44 68 L68 68 M152 68 L176 68" stroke={`${scene.accent}70`} strokeWidth="2" strokeLinecap="round" />
            </g>
          )}

          {scene.theme === 'sight' && (
            <g>
              <path
                d="M36 65 Q110 18 184 65 Q110 112 36 65 Z"
                fill={`${scene.accent}1c`}
                stroke={scene.accent}
                strokeWidth="2.5"
              />
              <circle cx="110" cy="65" r="22" fill={`${scene.accent}35`} stroke={scene.secondary} strokeWidth="2" className="scene-pulse" />
              <circle cx="110" cy="65" r="9" fill="#ffffff" />
              <line x1="110" y1="12" x2="110" y2="24" stroke={scene.secondary} strokeWidth="2" strokeLinecap="round" />
              <line x1="110" y1="106" x2="110" y2="118" stroke={scene.secondary} strokeWidth="2" strokeLinecap="round" />
            </g>
          )}

          {scene.theme === 'speech' && (
            <g>
              <rect x="46" y="34" width="84" height="54" rx="16" fill={`${scene.accent}24`} stroke={scene.accent} strokeWidth="2.5" />
              <path d="M70 88 L60 106 L86 88" fill={`${scene.accent}24`} stroke={scene.accent} strokeWidth="2.5" strokeLinejoin="round" />
              <line x1="64" y1="54" x2="112" y2="54" stroke={scene.secondary} strokeWidth="3" strokeLinecap="round" />
              <line x1="64" y1="68" x2="98" y2="68" stroke={`${scene.secondary}90`} strokeWidth="3" strokeLinecap="round" />
              <path d="M144 46 Q158 62 144 78" fill="none" stroke={scene.secondary} strokeWidth="2.5" strokeLinecap="round" className="scene-pulse" />
              <path d="M158 36 Q178 62 158 88" fill="none" stroke={scene.accent} strokeWidth="2" strokeLinecap="round" opacity="0.7" className="scene-pulse" />
            </g>
          )}

          {scene.theme === 'heart' && (
            <g>
              <circle cx="110" cy="66" r="44" fill="none" stroke={`${scene.accent}35`} strokeWidth="1.5" className="scene-pulse" />
              <path
                d="M110 102 C110 102 62 74 62 46 C62 30 76 22 90 26 C100 29 106 36 110 43 C114 36 120 29 130 26 C144 22 158 30 158 46 C158 74 110 102 110 102 Z"
                fill={`url(#grad_${scene.theme})`}
                opacity="0.9"
                className="scene-float"
              />
            </g>
          )}

          {scene.theme === 'blade' && (
            <g>
              <path
                d="M44 102 L166 24 L174 34 L62 108 Z"
                fill={`url(#grad_${scene.theme})`}
                className="scene-pulse"
              />
              <path d="M52 88 L74 112" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
              <path d="M36 108 L54 96" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round" />
              <path d="M132 22 L144 34 M168 56 L180 68" stroke={scene.secondary} strokeWidth="2.5" strokeLinecap="round" className="scene-float" />
            </g>
          )}

          {scene.theme === 'shelter' && (
            <g>
              <path d="M40 58 L110 22 L180 58" fill="none" stroke={scene.accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="64" y="58" width="92" height="52" rx="6" fill={`${scene.accent}18`} stroke={scene.secondary} strokeWidth="2" />
              <rect x="96" y="76" width="28" height="34" rx="4" fill={scene.accent} opacity="0.72" className="scene-pulse" />
            </g>
          )}

          {scene.theme === 'people' && (
            <g>
              <circle cx="84" cy="40" r="13" fill={scene.accent} opacity="0.9" />
              <path d="M58 106 C58 78 70 64 84 64 C98 64 110 78 110 106" fill={`${scene.accent}30`} stroke={scene.accent} strokeWidth="2.5" />
              <circle cx="136" cy="44" r="12" fill={scene.secondary} opacity="0.9" />
              <path d="M112 106 C112 80 123 68 136 68 C149 68 160 80 160 106" fill={`${scene.secondary}28`} stroke={scene.secondary} strokeWidth="2.5" />
              <path d="M96 48 Q110 38 124 50" fill="none" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 4" className="scene-pulse" />
            </g>
          )}

          {scene.theme === 'food' && (
            <g>
              <path d="M62 72 L158 72 C154 98 136 112 110 112 C84 112 66 98 62 72 Z" fill={`${scene.accent}35`} stroke={scene.accent} strokeWidth="2.5" />
              <line x1="92" y1="112" x2="128" y2="112" stroke={scene.secondary} strokeWidth="3.5" strokeLinecap="round" />
              <path d="M88 58 Q82 44 90 32" fill="none" stroke={scene.secondary} strokeWidth="2.5" strokeLinecap="round" className="scene-rise" />
              <path d="M110 56 Q104 40 112 26" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" className="scene-rise-delay" />
              <path d="M132 58 Q126 44 134 32" fill="none" stroke={scene.secondary} strokeWidth="2.5" strokeLinecap="round" className="scene-rise" />
            </g>
          )}

          {scene.theme === 'craft' && (
            <g>
              <rect x="52" y="26" width="116" height="82" rx="10" fill="#161c28" stroke={`${scene.accent}66`} strokeWidth="2" />
              <path d="M72 80 Q96 46 116 68 T152 46" fill="none" stroke={scene.secondary} strokeWidth="4" strokeLinecap="round" className="scene-pulse" />
              <path d="M144 38 L174 16" stroke={scene.accent} strokeWidth="5" strokeLinecap="round" className="scene-float" />
            </g>
          )}

          {scene.theme === 'cosmos' && (
            <g>
              <circle cx="110" cy="65" r="42" fill="none" stroke={`${scene.accent}55`} strokeWidth="1.5" className="scene-spin-slow" strokeDasharray="5 5" />
              <polygon points="110,24 146,88 74,88" fill={`${scene.accent}20`} stroke={scene.accent} strokeWidth="2" />
              <polygon points="110,106 146,42 74,42" fill="none" stroke={scene.secondary} strokeWidth="1.5" opacity="0.8" />
              <circle cx="110" cy="65" r="9" fill={scene.secondary} className="scene-pulse" />
            </g>
          )}

          {scene.theme === 'seal' && (
            <g>
              <rect x="64" y="22" width="92" height="86" rx="18" fill={`${scene.accent}18`} stroke={scene.accent} strokeWidth="2.5" />
              <rect x="74" y="32" width="72" height="66" rx="12" fill="none" stroke={`${scene.secondary}70`} strokeWidth="1.5" strokeDasharray="4 4" />
              <circle cx="110" cy="65" r="18" fill={`${scene.accent}35`} stroke={scene.secondary} strokeWidth="2" className="scene-pulse" />
            </g>
          )}
        </svg>
      </div>

      <p className="relative z-10 text-xs sm:text-[13px] text-[#cfd8e8] leading-relaxed text-center mt-1.5">
        {scene.memoryHook}
      </p>
    </div>
  );
}
