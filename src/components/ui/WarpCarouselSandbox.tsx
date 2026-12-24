import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Pause,
  Play,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ALL_KANJI, getKanjiByChar, KANJI_BY_STAGE } from '../../data/kanjiCatalog';
import { LEXICON_TOTAL_COUNT } from '../../data/lexiconIndex';
import { useColorMode } from '../../engine/colorMode';
import { computeMasteryTelemetrySnapshot } from '../../engine/masteryRanks';
import { isKanjiAcquainted } from '../../engine/scoring';
import { playSound } from '../../engine/soundEngine';
import { KanjiEntry, PlayerSaveData, StageNumber } from '../../types/kanji';
import GlowingEffect from './GlowingEffect';
import WarpCarousel, {
  WARP_CAROUSEL_CARDS,
  type WarpCard,
  type WarpCardDetail,
} from './WarpCarousel';

type SandboxDeckMode = 'kanji_random' | 'kanji_learned' | 'telemetry' | 'reference';
type StageSurfaceMode = 'auto' | 'noir' | 'light';

// Curated 4-palette mesh presets matching Kurogane Stages & Auras (uses WarpCarousel's smooth B-spline meshes)
const MESH_PRESETS: Array<{
  mesh: string[];
  numeral: [string, string];
  accent: string;
  glow: string;
  detail: WarpCardDetail;
}> = [
  {
    mesh: WARP_CAROUSEL_CARDS[0].mesh!,
    numeral: ['#6ce5ff', '#e0fbff'],
    accent: '#7fe8ff',
    glow: '#12b0e8',
    detail: 'slider',
  },
  {
    mesh: WARP_CAROUSEL_CARDS[1].mesh!,
    numeral: ['#ebb8ff', '#fff7ff'],
    accent: '#d9a8ff',
    glow: '#9333ea',
    detail: 'cross',
  },
  {
    mesh: WARP_CAROUSEL_CARDS[2].mesh!,
    numeral: ['#fff3b0', '#f5d076'],
    accent: '#f6efc0',
    glow: '#eab308',
    detail: 'ring',
  },
  {
    mesh: WARP_CAROUSEL_CARDS[3].mesh!,
    numeral: ['#fff5f8', '#ff7a9e'],
    accent: '#ff6a8e',
    glow: '#e11d48',
    detail: 'wave',
  },
  {
    // Deep Emerald / Jade Aurora mesh
    mesh: [
      '#022c22', '#033329', '#042f2e', '#022c22', '#052e16', '#022c22',
      '#064e3b', '#047857', '#0f766e', '#065f46', '#064e3b', '#022c22',
      '#10b981', '#34d399', '#14b8a6', '#059669', '#047857', '#064e3b',
      '#6ee7b7', '#2dd4bf', '#10b981', '#047857', '#064e3b', '#022c22',
    ],
    numeral: ['#a7f3d0', '#5eead4'],
    accent: '#34d399',
    glow: '#10b981',
    detail: 'ring',
  },
];

const STAGE_ROMAN: Record<StageNumber, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: '★F',
};

function kanjiToWarpCard(
  entry: KanjiEntry,
  idx: number,
  save?: PlayerSaveData
): WarpCard {
  const palette = MESH_PRESETS[(entry.stage - 1 + idx) % MESH_PRESETS.length];
  const progress = save?.progress[entry.char];
  const reading = entry.kun[0] || entry.on[0] || '';
  const meaning = (entry.allMeanings[0] ?? entry.meaning).slice(0, 22);
  const roman = STAGE_ROMAN[entry.stage];
  const masteryPct = progress
    ? Math.min(100, Math.round((progress.correctCount / Math.max(1, progress.seenCount)) * 100))
    : Math.min(100, Math.max(18, Math.round((entry.strokes / 24) * 100)));

  return {
    title: `Stage ${roman} · ${entry.strokes} str\n${meaning}`,
    value: entry.char,
    unit: progress && isKanjiAcquainted(progress) ? 'ACQ' : `S${entry.stage}`,
    footer: reading ? `${reading} · ${progress ? `${progress.seenCount} seen` : 'Sandbox'}` : 'Sandbox Kanji',
    mesh: palette.mesh,
    numeral: palette.numeral,
    accent: palette.accent,
    glow: palette.glow,
    detail: palette.detail,
    sliderPercent: masteryPct,
    ghostValue: entry.char,
    labels:
      palette.detail === 'slider'
        ? ['Unseen', 'Mastered']
        : palette.detail === 'cross'
          ? [`Stage ${roman}`, 'kun', 'on']
          : undefined,
  };
}

function pickRandomKanji(count: number, stageFilter: StageNumber | 'all', excludeChars?: Set<string>): KanjiEntry[] {
  const pool = stageFilter === 'all' ? ALL_KANJI : KANJI_BY_STAGE[stageFilter];
  const filtered = excludeChars ? pool.filter((k) => !excludeChars.has(k.char)) : [...pool];
  const src = filtered.length >= count ? filtered : [...pool];
  const copy = [...src];
  const picked: KanjiEntry[] = [];
  for (let i = 0; i < count && copy.length > 0; i++) {
    const r = Math.floor(Math.random() * copy.length);
    picked.push(copy.splice(r, 1)[0]);
  }
  return picked;
}

interface WarpCarouselSandboxProps {
  save: PlayerSaveData;
  onInspectKanji?: (char: string) => void;
}

/**
 * Dev-Only Interactive 3D WebGL2 Warp Carousel Sandbox (inside 1101 Dev Vault).
 * Lets you shuffle random kanji, add custom kanji, preview live Kurogane telemetry,
 * and tune lens warp, spin speed, step, and dark/light stage backdrops before deploying!
 */
export const WarpCarouselSandbox: React.FC<WarpCarouselSandboxProps> = ({
  save,
  onInspectKanji,
}) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [deckMode, setDeckMode] = useState<SandboxDeckMode>('kanji_random');
  const [stageFilter, setStageFilter] = useState<StageNumber | 'all'>('all');
  const [randomDeck, setRandomDeck] = useState<KanjiEntry[]>(() => pickRandomKanji(6, 'all'));
  const [customCards, setCustomCards] = useState<WarpCard[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [customNote, setCustomNote] = useState('');

  // Live Warp Controls
  const [frontIndex, setFrontIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [warp, setWarp] = useState(1);
  const [intervalSec, setIntervalSec] = useState(3.6);
  const [step, setStep] = useState<1 | 2>(1);
  const [surface, setSurface] = useState<StageSurfaceMode>('auto');
  const [lastClicked, setLastClicked] = useState<string | null>(null);

  const telemetryCards = useMemo<WarpCard[]>(() => {
    const snap = computeMasteryTelemetrySnapshot(save);
    const rankNum = snap.rankProfile.rankNumber;
    const progressPct = Math.round(snap.rankInfo.progressPct);
    return [
      {
        title: `Mastery Rank ${rankNum}/12\n${snap.rankProfile.title}`,
        value: String(progressPct),
        unit: '%',
        footer: `${save.totalXp.toLocaleString()} XP · +${snap.rankProfile.xpBonusPct}% Resonance`,
        detail: 'slider',
        labels: [
          `R${rankNum}`,
          snap.nextRankProfile ? `R${snap.nextRankProfile.rankNumber}` : 'MAX',
        ],
        numeral: WARP_CAROUSEL_CARDS[0].numeral,
        accent: WARP_CAROUSEL_CARDS[0].accent,
        glow: '#12b0e8',
        mesh: WARP_CAROUSEL_CARDS[0].mesh,
      },
      {
        title: `Kanji Acquainted\nof ${ALL_KANJI.length.toLocaleString()} catalog`,
        value: String(snap.acquaintedCount),
        unit: `/${snap.seenCount}`,
        footer: `${snap.masteredCount} mastered · ${snap.strugglingCount} rescue`,
        detail: 'cross',
        labels: ['FSRS', 'acq', 'mst'],
        numeral: WARP_CAROUSEL_CARDS[1].numeral,
        accent: WARP_CAROUSEL_CARDS[1].accent,
        glow: '#9333ea',
        mesh: WARP_CAROUSEL_CARDS[1].mesh,
      },
      {
        title: 'Living Auras &\nLexicon Words',
        value: String(snap.unlockedAuraCount),
        unit: `/${snap.totalAuraTypes}`,
        footer: `${snap.unifiedWordsLearned.toLocaleString()} / ${LEXICON_TOTAL_COUNT.toLocaleString()} words`,
        detail: 'ring',
        numeral: WARP_CAROUSEL_CARDS[2].numeral,
        accent: WARP_CAROUSEL_CARDS[2].accent,
        glow: '#eab308',
        mesh: WARP_CAROUSEL_CARDS[2].mesh,
      },
      {
        title: 'Kiwami Seals 「極」\n& Study Streak',
        value: String(snap.masteredCount),
        unit: ` · ${save.dailyStreak}d`,
        footer: `${snap.totalSessions} sessions logged`,
        detail: 'wave',
        numeral: WARP_CAROUSEL_CARDS[3].numeral,
        accent: WARP_CAROUSEL_CARDS[3].accent,
        glow: '#e11d48',
        mesh: WARP_CAROUSEL_CARDS[3].mesh,
      },
    ];
  }, [save]);

  const learnedDeck = useMemo<KanjiEntry[]>(() => {
    const entries = Object.values(save.progress)
      .filter((p) => p.seenCount > 0)
      .sort((a, b) => (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0))
      .slice(0, 10)
      .map((p) => getKanjiByChar(p.char))
      .filter((k): k is KanjiEntry => Boolean(k));
    return entries;
  }, [save.progress]);

  const activeCards = useMemo<WarpCard[]>(() => {
    let base: WarpCard[];
    if (deckMode === 'reference') {
      base = WARP_CAROUSEL_CARDS;
    } else if (deckMode === 'telemetry') {
      base = telemetryCards;
    } else if (deckMode === 'kanji_learned') {
      const source = learnedDeck.length > 0 ? learnedDeck : randomDeck.slice(0, 4);
      base = source.map((k, idx) => kanjiToWarpCard(k, idx, save));
    } else {
      base = randomDeck.map((k, idx) => kanjiToWarpCard(k, idx, save));
    }
    return [...base, ...customCards];
  }, [deckMode, telemetryCards, learnedDeck, randomDeck, customCards, save]);

  const stageBg =
    surface === 'noir'
      ? '#050508'
      : surface === 'light'
        ? '#f0f0f0'
        : isLight
          ? '#eef2f6'
          : '#050508';

  const handleShuffle = (nextStage: StageNumber | 'all' = stageFilter, count = Math.max(4, randomDeck.length)) => {
    playSound('stageSelect');
    setDeckMode('kanji_random');
    setRandomDeck(pickRandomKanji(count, nextStage));
    setFrontIndex(0);
  };

  const handleAddRandomOne = () => {
    playSound('choiceSelect');
    const existing = new Set(randomDeck.map((k) => k.char));
    const [next] = pickRandomKanji(1, stageFilter, existing);
    if (!next) return;
    if (deckMode === 'kanji_random') {
      setRandomDeck((prev) => [...prev, next]);
      setFrontIndex(randomDeck.length);
    } else {
      setCustomCards((prev) => [...prev, kanjiToWarpCard(next, prev.length, save)]);
      setFrontIndex(activeCards.length);
    }
  };

  const handleAddCustomKanji = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customInput.trim();
    if (!raw) return;
    playSound('choiceSelect');
    const found = getKanjiByChar(raw[0]);
    if (found && raw.length === 1) {
      if (deckMode === 'kanji_random') {
        setRandomDeck((prev) => [...prev, found]);
        setFrontIndex(randomDeck.length);
      } else {
        setCustomCards((prev) => [...prev, kanjiToWarpCard(found, prev.length, save)]);
        setFrontIndex(activeCards.length);
      }
    } else {
      const palette = MESH_PRESETS[activeCards.length % MESH_PRESETS.length];
      const newCard: WarpCard = {
        title: `Custom Card\n${customNote.trim() || 'Sandbox Entry'}`,
        value: raw.slice(0, 3),
        unit: 'DEV',
        footer: 'Added in Warp Sandbox',
        mesh: palette.mesh,
        numeral: palette.numeral,
        accent: palette.accent,
        glow: palette.glow,
        detail: palette.detail,
        sliderPercent: 78,
        labels: palette.detail === 'slider' ? ['Low', 'Peak'] : ['Custom', 'JP', 'EN'],
      };
      setCustomCards((prev) => [...prev, newCard]);
      setFrontIndex(activeCards.length);
    }
    setCustomInput('');
    setCustomNote('');
  };

  const safeIdx = activeCards.length > 0 ? ((frontIndex % activeCards.length) + activeCards.length) % activeCards.length : 0;
  const frontCard = activeCards[safeIdx];

  return (
    <section
      data-testid="dev-warp-carousel-sandbox"
      className={`relative rounded-[8px] border p-5 sm:p-6 space-y-4 ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#08080a] border-white/[0.10] text-white'
      }`}
    >
      <GlowingEffect targetId="dev-warp-sandbox" targetLabel="Warp Carousel Sandbox" />

      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${
          isLight ? 'border-slate-200' : 'border-white/[0.08]'
        }`}
      >
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#c084fc]">
            <Sparkles className="w-3.5 h-3.5" />
            WebGL2 3D Optical Warp · Dev Sandbox
          </div>
          <h3 className="text-sm sm:text-base font-semibold mt-0.5">
            Warp Carousel Kanji &amp; Telemetry Playground
          </h3>
        </div>

        {/* Deck Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'kanji_random', label: 'Random Kanji' },
              { id: 'kanji_learned', label: `My Learned (${learnedDeck.length})` },
              { id: 'telemetry', label: 'Live Telemetry' },
              { id: 'reference', label: 'Original 4' },
            ] as Array<{ id: SandboxDeckMode; label: string }>
          ).map((m) => {
            const active = deckMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                data-sfx="custom"
                onClick={() => {
                  playSound('uiClick');
                  setDeckMode(m.id);
                  setFrontIndex(0);
                }}
                className={`px-2.5 py-1 rounded-[6px] border text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? isLight
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white text-black border-white font-semibold'
                    : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      : 'bg-white/[0.04] border-white/[0.10] text-[#d4d4d8] hover:bg-white/[0.10]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live 3D WebGL2 Stage */}
      <div
        className={`relative rounded-[10px] border overflow-hidden ${
          isLight ? 'border-slate-300' : 'border-white/[0.12]'
        }`}
        style={{ height: 430 }}
      >
        <WarpCarousel
          cards={activeCards}
          index={safeIdx}
          onIndexChange={(next) => {
            setFrontIndex(next);
            playSound('choiceSelect');
          }}
          onFrontCardClick={(idx, card) => {
            playSound('stageSelect');
            setLastClicked(`${card.value} · ${card.title.replace('\n', ' — ')}`);
            if (onInspectKanji && getKanjiByChar(card.value)) {
              onInspectKanji(card.value);
            }
            setFrontIndex(idx);
          }}
          autoplay={autoplay}
          interval={intervalSec}
          step={step}
          warp={warp}
          background={stageBg}
          ariaLabel="Kurogane Kanji Warp Carousel Sandbox"
          style={{ minHeight: 430, height: 430, aspectRatio: 'auto' }}
        />

        {/* Subtle overlay nav arrows & front card readout */}
        <div className="pointer-events-none absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
          <div
            className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-full border backdrop-blur-md text-[11px] font-mono ${
              stageBg === '#050508'
                ? 'bg-black/65 border-white/15 text-white'
                : 'bg-white/80 border-slate-300 text-slate-900'
            }`}
          >
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                playSound('choiceSelect');
                setFrontIndex((i) => i - 1);
              }}
              aria-label="Previous card"
              className="p-0.5 hover:opacity-100 opacity-75 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 tabular-nums">
              {safeIdx + 1} / {activeCards.length} · {frontCard?.value}
            </span>
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                playSound('choiceSelect');
                setFrontIndex((i) => i + 1);
              }}
              aria-label="Next card"
              className="p-0.5 hover:opacity-100 opacity-75 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lastClicked && (
            <div
              className={`px-2.5 py-1 rounded-full border backdrop-blur-md text-[11px] font-mono truncate max-w-[260px] ${
                stageBg === '#050508'
                  ? 'bg-black/65 border-white/15 text-[#c084fc]'
                  : 'bg-white/85 border-slate-300 text-purple-700'
              }`}
            >
              Clicked: {lastClicked}
            </div>
          )}
        </div>
      </div>

      {/* Kanji Deck & Add Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Shuffle + Stage Filter + Quick Add */}
        <div
          className={`lg:col-span-7 rounded-[8px] border p-3.5 space-y-3 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.08]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider opacity-65">
              Kanji Deck Builder · Drag, Click Edges, or Arrow Keys
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-sfx="custom"
                onClick={() => handleShuffle(stageFilter, Math.max(4, randomDeck.length))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#c084fc]/15 hover:bg-[#c084fc]/25 border border-[#c084fc]/40 text-xs font-semibold text-[#d8b4fe] cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle Random
              </button>
              <button
                type="button"
                data-sfx="custom"
                onClick={handleAddRandomOne}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border border-[#38bdf8]/40 text-xs font-semibold text-[#7dd3fc] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Random Kanji
              </button>
              {customCards.length > 0 && (
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    setCustomCards([]);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear Added ({customCards.length})
                </button>
              )}
            </div>
          </div>

          {/* Stage Filter + Count */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="opacity-65 font-mono text-[10px] mr-1">STAGE:</span>
            {(['all', 1, 2, 3, 4, 5] as Array<'all' | StageNumber>).map((st) => {
              const active = stageFilter === st;
              return (
                <button
                  key={String(st)}
                  type="button"
                  data-sfx="custom"
                  onClick={() => {
                    setStageFilter(st);
                    handleShuffle(st, Math.max(4, randomDeck.length));
                  }}
                  className={`px-2 py-0.5 rounded-[5px] border font-mono cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white/20 border-white/45 text-white font-semibold'
                      : isLight
                        ? 'bg-white border-slate-200 text-slate-700'
                        : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
                  }`}
                >
                  {st === 'all' ? 'All' : `S${st}`}
                </button>
              );
            })}

            <span className="opacity-65 font-mono text-[10px] ml-2 mr-1">CARDS:</span>
            {[4, 6, 8, 12].map((cnt) => (
              <button
                key={cnt}
                type="button"
                data-sfx="custom"
                onClick={() => handleShuffle(stageFilter, cnt)}
                className={`px-2 py-0.5 rounded-[5px] border font-mono cursor-pointer ${
                  randomDeck.length === cnt && deckMode === 'kanji_random'
                    ? isLight
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white/20 border-white/45 text-white font-semibold'
                    : isLight
                      ? 'bg-white border-slate-200 text-slate-700'
                      : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
                }`}
              >
                {cnt}
              </button>
            ))}
          </div>

          {/* Add Specific Kanji / Custom Word Form */}
          <form onSubmit={handleAddCustomKanji} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Type any kanji (e.g. 愛, 龍, 極)..."
              className={`flex-1 min-w-[150px] px-2.5 py-1.5 rounded-[6px] border text-xs font-[var(--font-jp)] focus:outline-none ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-900'
                  : 'bg-black border-white/[0.14] text-white'
              }`}
            />
            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Optional note (auto-fills if in catalog)"
              className={`flex-1 min-w-[140px] px-2.5 py-1.5 rounded-[6px] border text-xs focus:outline-none ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-900'
                  : 'bg-black border-white/[0.14] text-white'
              }`}
            />
            <button
              type="submit"
              data-sfx="custom"
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] text-xs font-semibold cursor-pointer ${
                isLight
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-white text-black hover:bg-white/90'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Card
            </button>
          </form>

          {/* Clickable Quick-Jump Ring Pills */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {activeCards.map((c, idx) => (
              <button
                key={`${c.value}-${idx}`}
                type="button"
                data-sfx="custom"
                onClick={() => {
                  playSound('choiceSelect');
                  setFrontIndex(idx);
                }}
                className={`px-2 py-0.5 rounded-[5px] border text-xs font-[var(--font-jp)] cursor-pointer transition-colors ${
                  idx === safeIdx
                    ? 'bg-[#c084fc]/25 border-[#c084fc]/60 text-white font-semibold'
                    : isLight
                      ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa] hover:text-white'
                }`}
              >
                {c.value}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Lens Warp, Speed, Step & Backdrop Tuners */}
        <div
          className={`lg:col-span-5 rounded-[8px] border p-3.5 space-y-2.5 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.08]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider opacity-65">
              <Layers className="w-3 h-3" />
              Optical Lens &amp; Spin Controls
            </span>
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                playSound('uiClick');
                setAutoplay((a) => !a);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] border text-[11px] font-mono cursor-pointer ${
                autoplay
                  ? 'bg-[#34d399]/15 border-[#34d399]/40 text-[#34d399]'
                  : isLight
                    ? 'bg-white border-slate-200 text-slate-600'
                    : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
              }`}
            >
              {autoplay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
              Autoplay: {autoplay ? 'ON' : 'OFF'}
            </button>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span>Edge Lens Warp &amp; Flare</span>
              <span className="font-mono tabular-nums text-[#c084fc]">{Math.round(warp * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={warp}
              onChange={(e) => setWarp(Number(e.target.value))}
              className="w-full accent-[#c084fc] h-1.5 rounded-lg cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span>Autoplay Interval</span>
              <span className="font-mono tabular-nums text-[#38bdf8]">{intervalSec.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={1.4}
              max={8}
              step={0.2}
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value))}
              className="w-full accent-[#38bdf8] h-1.5 rounded-lg cursor-pointer"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
            <div className="inline-flex items-center gap-1">
              <span className="opacity-65 font-mono text-[10px]">SPIN STEP:</span>
              {([1, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    setStep(s);
                  }}
                  className={`px-2 py-0.5 rounded-[5px] border font-mono cursor-pointer ${
                    step === s
                      ? isLight
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white/20 border-white/45 text-white font-semibold'
                      : isLight
                        ? 'bg-white border-slate-200 text-slate-600'
                        : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
                  }`}
                >
                  {s === 1 ? '1 Card' : '2 Whip'}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1">
              <span className="opacity-65 font-mono text-[10px]">STAGE:</span>
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'noir', label: 'Noir' },
                  { id: 'light', label: 'Light' },
                ] as const
              ).map((bgOpt) => (
                <button
                  key={bgOpt.id}
                  type="button"
                  data-sfx="custom"
                  onClick={() => {
                    playSound('uiClick');
                    setSurface(bgOpt.id);
                  }}
                  className={`px-2 py-0.5 rounded-[5px] border font-mono cursor-pointer ${
                    surface === bgOpt.id
                      ? isLight
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white/20 border-white/45 text-white font-semibold'
                      : isLight
                        ? 'bg-white border-slate-200 text-slate-600'
                        : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
                  }`}
                >
                  {bgOpt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
