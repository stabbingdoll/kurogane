import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Feather,
  FolderOpen,
  Headphones,
  Languages,
  Layers,
  MessageCircle,
  Newspaper,
  Plus,
  Search,
  Sparkles,
  Tv,
  Volume2,
  X,
} from 'lucide-react';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  IMMERSION_CHANNEL_META,
  IMMERSION_SNIPPETS,
  type ImmersionChannel,
  type ImmersionSnippet,
} from '../data/livingImmersionData';
import {
  harvestWordIntoFieldArchive,
  normalizeFieldArchiveId,
} from '../engine/fieldArchiveEngine';
import { inspectJapaneseWord } from '../engine/lexiconInspector';
import {
  evaluateTypedImmersionAnswer,
  getCalibratedImmersionFeed,
  IMMERSION_LEARNING_BANDS,
  IMMERSION_QUESTION_KIND_META,
  lookupImmersionWord,
  tokenizeImmersionLine,
  type ImmersionCalibration,
  type ImmersionFocusFilter,
  type ImmersionSortMode,
} from '../engine/livingImmersion';
import type { ImmersionLearningBand, ImmersionQuestion } from '../types/livingImmersion';
import { LivingImmersionReader } from './LivingImmersionReader';
import {
  classifyHibikiListeningOutcome,
  recordHibikiListeningOutcome,
  type HibikiOutcomeClassification,
} from '../engine/hibikiListeningEngine';
import { focusKanji, recordImmersion, recordImmersionQuestionOutcome } from '../engine/livingJapanese';
import { indexChars, type Word } from '../engine/livingIndex';
import { playSound } from '../engine/soundEngine';
import { toggleSavedAiriNote } from '../engine/storage';
import type { HibikiListeningLevel } from '../types/aura3';
import type { PlayerSaveData } from '../types/kanji';
import {
  speakAiriVoice,
  speakJapanese,
  stopJapaneseSpeech,
  subscribeJapaneseSpeechState,
} from '../utils/japaneseSpeech';
import { Audio, Coach, sanitizeLivingCopy, speakLivingOutcome, type LivingProps } from './LivingCompanion';
import { FocusRow } from './LivingIndex';
import {
  GlassFolderCard,
  type ArtPreset,
  type FolderFile,
} from './ui/GlassFolderCard';
import { HibikiWaveformBar } from './ui/HibikiWaveformBar';
import { LexiconHoverPortalCard } from './ui/LexiconWordPopover';
import {
  OdometerCounter,
  RetentionSemicircleGauge,
  SegmentedPillTabs,
  type SegmentedPillTabItem,
} from './ui/LivingBentoWidgets';
import { PitchAccentBadge } from './ui/PitchAccentBadge';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard, type SpotlightGlowColor } from './ui/SpotlightGlowCard';

type ChannelFilter = ImmersionChannel | 'all';
type ReadingLevelFilter = 'all' | 'sweet_spot' | 'unread' | 'completed';
type RadarTab = 'kanji' | 'terms';

const CHANNEL_ORDER: ImmersionChannel[] = ['x', 'line', 'news', 'anime'];

const CHANNEL_VISUAL: Record<
  ImmersionChannel,
  {
    art: ArtPreset;
    glow: SpotlightGlowColor;
    seed: number;
    accent: string;
    shortBadge: string;
    headerTag: string;
  }
> = {
  x: {
    art: 'glacier',
    glow: 'blue',
    seed: 11,
    accent: '#38bdf8',
    shortBadge: 'X · ポスト',
    headerTag: 'TIMELINE POST',
  },
  line: {
    art: 'verdant',
    glow: 'emerald',
    seed: 23,
    accent: '#34d399',
    shortBadge: 'LINE · トーク',
    headerTag: 'CHAT THREAD',
  },
  news: {
    art: 'ember',
    glow: 'amber',
    seed: 37,
    accent: '#f59e0b',
    shortBadge: 'NEWS · 速報',
    headerTag: 'BREAKING BULLETIN',
  },
  anime: {
    art: 'dusk',
    glow: 'purple',
    seed: 53,
    accent: '#c084fc',
    shortBadge: 'ANIME · 物語',
    headerTag: 'SCENE & LORE',
  },
};

function ChannelIcon({ channel, size = 14 }: { channel: ImmersionChannel; size?: number }) {
  if (channel === 'x') return <Sparkles size={size} />;
  if (channel === 'line') return <MessageCircle size={size} />;
  if (channel === 'news') return <Newspaper size={size} />;
  return <Tv size={size} />;
}

type InspectState = {
  surface: string;
  word?: Word;
  chars: string[];
};

const IMM_LEX_OPEN_EVENT = 'kurogane:immersion-lex-open';
let nextImmLexId = 1;

/**
 * Interactive pitch-black word or kanji trigger that opens a side-docked LexiconWordPopover
 * on hover/focus (never covering the reading text) and triggers AI.RI pronunciation + action on click.
 */
function ImmersionLexiconChip({
  surface,
  reading,
  save,
  openCodex,
  className,
  testId,
  dataNew,
  dataActive,
  title,
  onClick,
  children,
}: {
  surface: string;
  reading?: string;
  save: PlayerSaveData;
  openCodex: (ch: string) => void;
  className: string;
  testId?: string;
  dataNew?: string;
  dataActive?: string;
  title?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const instanceIdRef = useRef<number>(0);
  if (instanceIdRef.current === 0) instanceIdRef.current = nextImmLexId++;

  const [open, setOpen] = useState(false);
  const [rects, setRects] = useState<{ anchor: DOMRect; avoid: DOMRect | null } | null>(null);

  const info = useMemo(
    () => (open ? inspectJapaneseWord(surface, reading, save) : null),
    [open, surface, reading, save]
  );

  const clearTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const captureRects = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const anchor = el.getBoundingClientRect();
    const avoidEl = el.closest(
      '.imms-reader-card, .imms-radar-card, .lj-card'
    ) as HTMLElement | null;
    setRects({
      anchor,
      avoid: avoidEl ? avoidEl.getBoundingClientRect() : null,
    });
  }, []);

  const openPopover = () => {
    clearTimer();
    window.dispatchEvent(
      new CustomEvent<number>(IMM_LEX_OPEN_EVENT, { detail: instanceIdRef.current })
    );
    captureRects();
    setOpen(true);
  };

  const scheduleClose = () => {
    clearTimer();
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 150);
  };

  useEffect(() => {
    const onOther = (ev: Event) => {
      if ((ev as CustomEvent<number>).detail !== instanceIdRef.current) {
        clearTimer();
        setOpen(false);
      }
    };
    window.addEventListener(IMM_LEX_OPEN_EVENT, onOther);
    return () => window.removeEventListener(IMM_LEX_OPEN_EVENT, onOther);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => captureRects();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || cardRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, captureRects]);

  useEffect(() => () => clearTimer(), []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-sfx="custom"
        data-testid={testId}
        data-word={surface}
        data-new={dataNew}
        data-active={dataActive}
        className={className}
        title={title}
        onMouseEnter={openPopover}
        onMouseLeave={scheduleClose}
        onFocus={openPopover}
        onBlur={scheduleClose}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
      >
        {children}
      </button>
      {open && info && rects && (
        <LexiconHoverPortalCard
          info={info}
          anchorRect={rects.anchor}
          avoidRect={rects.avoid}
          dockMode="side"
          onOpenKanji={(ch) => {
            setOpen(false);
            openCodex(ch);
          }}
          onMouseEnter={clearTimer}
          onMouseLeave={scheduleClose}
          onClose={() => setOpen(false)}
          cardRef={cardRef}
        />
      )}
    </>
  );
}

const IMMERSION_STUDIO_CSS = `
.lj-immersion {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 88px;
}

.lj-immersion .imms-hero {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 20px;
  border-radius: var(--lj-radius, 18px);
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-immersion .imms-hero-top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.lj-immersion .imms-hero-title h1 {
  margin: 4px 0 4px;
}

.lj-immersion .imms-kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(112px, 1fr));
  gap: 10px;
}

@media (max-width: 820px) {
  .lj-immersion .imms-kpi-strip {
    grid-template-columns: repeat(2, minmax(112px, 1fr));
    width: 100%;
  }
}

.lj-immersion .imms-kpi-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 13px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-immersion .imms-kpi-label {
  font: 600 10px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--sub);
}

.lj-immersion .imms-kpi-val {
  font-size: 20px;
  font-weight: 700;
  color: var(--fg);
  line-height: 1.25;
}

.lj-immersion .imms-kpi-val[data-accent="cyan"] { color: var(--mint, #7dd3fc); }
.lj-immersion .imms-kpi-val[data-accent="emerald"] { color: #34d399; }
.lj-immersion .imms-kpi-val[data-accent="amber"] { color: #f59e0b; }

/* 4-Channel Media Collection Shelf with generous headroom for upward folder fan */
.lj-immersion .imms-shelf-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px 18px;
  border-radius: var(--lj-radius, 18px);
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  overflow: visible;
}

.lj-immersion .imms-shelf-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  position: relative;
  z-index: 1;
}

.lj-immersion .imms-shelf-head-left {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
}

.lj-immersion .imms-shelf-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
  padding-top: 64px;
  overflow: visible;
  align-items: end;
}

@media (max-width: 1120px) {
  .lj-immersion .imms-shelf-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 44px;
  }
}

@media (max-width: 600px) {
  .lj-immersion .imms-shelf-grid {
    grid-template-columns: 1fr;
    row-gap: 40px;
  }
}

.lj-immersion .imms-folder-slot {
  position: relative;
  z-index: 1;
  overflow: visible;
  transition: z-index 0s linear 220ms;
}

.lj-immersion .imms-folder-slot:hover,
.lj-immersion .imms-folder-slot:focus-within {
  z-index: 20;
  transition: z-index 0s;
}

/* Control bar */
.lj-immersion .imms-controls-bar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--lj-radius, 16px);
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-immersion .imms-controls-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.lj-immersion .imms-search-sort {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  flex: 1 1 280px;
  justify-content: flex-end;
}

.lj-immersion .imms-search-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 220px;
  max-width: 340px;
  padding: 0 12px;
  height: 38px;
  border-radius: 12px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--sub);
}

.lj-immersion .imms-search-box:focus-within {
  border-color: var(--lj-hairline-strong, rgba(255, 255, 255, 0.2));
}

.lj-immersion .imms-search-box input {
  width: 100%;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  color: var(--fg);
  font-size: 13.5px !important;
  outline: none;
}

.lj-immersion .imms-sort-select {
  height: 38px;
  padding: 0 12px;
  border-radius: 12px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--fg);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

/* Main 3-column Obsidian Studio Grid */
.lj-immersion .imms-main-grid {
  display: grid;
  grid-template-columns: minmax(250px, 310px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.lj-immersion .imms-main-grid > * {
  min-width: 0;
  max-width: 100%;
}

.lj-immersion .imms-feed-rail {
  max-height: 82dvh;
  position: sticky;
  top: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: var(--lj-radius, 18px);
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  overflow: hidden;
}

.lj-immersion .imms-feed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-immersion .imms-feed-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 2px 2px 6px;
  min-width: 0;
}

.lj-screen .lj-immersion button.imms-feed-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  flex-shrink: 0;
  gap: 4px;
  text-align: left;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  min-height: 0;
  overflow: hidden;
  padding: 10px 11px;
  border-radius: 13px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  transition: border-color 160ms ease, background-color 160ms ease, transform 160ms ease;
}

.lj-screen .lj-immersion button.imms-feed-item:hover {
  border-color: var(--lj-hairline-strong, rgba(255, 255, 255, 0.18));
  background: var(--lj-surface-3, #17171b);
  color: var(--fg);
}

.lj-screen .lj-immersion button.imms-feed-item[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--imms-item-accent, #7dd3fc) 55%, rgba(255, 255, 255, 0.16));
  background: color-mix(in srgb, var(--imms-item-accent, #7dd3fc) 10%, var(--lj-surface-2, #111114));
  color: var(--fg);
}

.lj-immersion .imms-feed-item-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  font-size: 10.5px;
  color: var(--sub);
}

/* Stage: Center Reader + Right Telemetry/AI.RI/Radar Rail */
.lj-immersion .imms-stage-split {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

@media (min-width: 1180px) {
  .lj-immersion .imms-stage-split {
    display: grid;
    grid-template-columns: minmax(0, 61fr) minmax(328px, 39fr);
    gap: 16px;
    align-items: start;
  }

  .lj-immersion .imms-right-rail {
    position: sticky;
    top: 12px;
  }

  .lj-immersion .imms-right-rail .living-companion .airi-rail-hero-split {
    flex-direction: column !important;
    align-items: stretch !important;
  }

  .lj-immersion .imms-right-rail .living-companion .airi-rail-hero-split > div:last-child {
    width: 100%;
    min-width: 0;
  }
}

.lj-immersion .imms-right-rail {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

/* Active Reader Obsidian Surface */
.lj-immersion .imms-reader-card {
  background: var(--lj-surface-1, #0a0a0c) !important;
  border-color: var(--lj-hairline, rgba(255, 255, 255, 0.08)) !important;
}

.lj-immersion .imms-reader-inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lj-immersion .imms-platform-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-immersion .imms-platform-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font: 700 10.5px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  background: color-mix(in srgb, var(--imms-accent, #38bdf8) 12%, var(--lj-surface-2, #111114));
  border: 1px solid color-mix(in srgb, var(--imms-accent, #38bdf8) 34%, transparent);
  color: var(--imms-accent, #38bdf8);
}

.lj-immersion .imms-reader-flux-wrap {
  padding: 10px 12px;
  border-radius: 13px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

/* Authentic pitch-black platform line blocks & LINE chat bubbles */
.lj-immersion .imms-line-row {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 14px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  transition: border-color 160ms ease;
}

.lj-immersion .imms-line-row[data-channel="news"] {
  border-left: 3px solid #f59e0b;
  border-radius: 6px 14px 14px 6px;
}

.lj-immersion .imms-line-row[data-channel="anime"] {
  border-left: 3px solid #c084fc;
  background: linear-gradient(135deg, rgba(192, 132, 252, 0.06), var(--lj-surface-2, #111114) 48%);
}

.lj-immersion .imms-line-row[data-channel="x"] {
  background: var(--lj-surface-2, #111114);
}

.lj-immersion .imms-line-row[data-speaking="true"],
.lj-immersion .imms-bubble-card[data-speaking="true"] {
  border-color: color-mix(in srgb, var(--imms-accent, #7dd3fc) 55%, rgba(255, 255, 255, 0.2));
}

.lj-immersion .imms-line-content {
  flex: 1 1 auto;
  min-width: 0;
}

.lj-immersion .imms-bubble-card {
  max-width: 90%;
  padding: 11px 14px;
  border-radius: 16px 16px 16px 5px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  transition: border-color 160ms ease;
}

.lj-immersion .imms-bubble-card[data-side="right"] {
  align-self: flex-end;
  border-radius: 16px 16px 5px 16px;
  background: color-mix(in srgb, #34d399 11%, var(--lj-surface-2, #111114));
  border-color: color-mix(in srgb, #34d399 36%, var(--lj-hairline, rgba(255, 255, 255, 0.08)));
}

.lj-immersion .imms-bubble-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 5px;
}

.lj-immersion .imms-bubble-sender {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--sub);
}

/* Compact Obsidian Action & Icon Buttons (override .lj-screen 42px min-height) */
.lj-screen .lj-immersion button.imms-line-audio-btn {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  min-height: 30px;
  padding: 0;
  border-radius: 9px;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.1));
  color: var(--sub);
}

.lj-screen .lj-immersion button.imms-line-audio-btn:hover {
  border-color: var(--imms-accent, #7dd3fc);
  color: var(--imms-accent, #7dd3fc);
  background: color-mix(in srgb, var(--imms-accent, #7dd3fc) 12%, var(--lj-surface-3, #17171b));
}

.lj-screen .lj-immersion button.imms-compact-btn {
  min-height: 32px;
  padding: 5px 11px;
  font-size: 12px;
  border-radius: 10px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.1));
  color: var(--sub);
}

.lj-screen .lj-immersion button.imms-compact-btn:hover {
  border-color: var(--lj-hairline-strong, rgba(255, 255, 255, 0.22));
  color: var(--fg);
  background: var(--lj-surface-3, #17171b);
}

.lj-screen .lj-immersion button.imms-batch-btn {
  min-height: 38px;
  padding: 7px 13px;
  font-size: 13px;
  border-radius: 11px;
  background: color-mix(in srgb, #38bdf8 11%, var(--lj-surface-2, #111114));
  border: 1px solid color-mix(in srgb, #38bdf8 36%, var(--lj-hairline, rgba(255, 255, 255, 0.12)));
  color: #bae6fd;
}

.lj-screen .lj-immersion button.imms-batch-btn:hover:not(:disabled) {
  background: color-mix(in srgb, #38bdf8 20%, var(--lj-surface-3, #17171b));
  border-color: #38bdf8;
  color: #f0f9ff;
}

.lj-screen .lj-immersion button.imms-batch-btn[data-done="true"] {
  background: color-mix(in srgb, #34d399 10%, var(--lj-surface-2, #111114));
  border-color: color-mix(in srgb, #34d399 34%, transparent);
  color: #6ee7b7;
}

/* Word chips inside Japanese text */
.lj-screen .lj-immersion button.lj-imm-word-chip {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--fg);
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.lj-screen .lj-immersion button.lj-imm-word-chip:hover {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.3);
  color: var(--fg);
}

.lj-screen .lj-immersion button.lj-imm-word-chip[data-new="true"] {
  background: color-mix(in srgb, var(--mint, #7dd3fc) 13%, rgba(10, 10, 12, 0.9));
  border-color: color-mix(in srgb, var(--mint, #7dd3fc) 44%, transparent);
  color: var(--mint, #7dd3fc);
}

.lj-screen .lj-immersion button.lj-imm-word-chip[data-active="true"] {
  background: var(--mint, #7dd3fc);
  border-color: var(--mint, #7dd3fc);
  color: #050506;
}

/* Hibiki Listen First Controls & Veil */
.lj-immersion .imms-hibiki-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 13px;
  background: rgba(5, 5, 6, 0.92);
  border: 1px solid rgba(34, 211, 238, 0.16);
}

.lj-immersion .imms-hibiki-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}

.lj-screen .lj-immersion button.imms-hibiki-toggle {
  min-height: 32px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: var(--lj-surface-2, #111114);
  border: 1px solid rgba(34, 211, 238, 0.25);
  color: #a5f3fc;
}

.lj-screen .lj-immersion button.imms-hibiki-toggle[aria-pressed="true"] {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.26), rgba(253, 230, 138, 0.12));
  border-color: #22d3ee;
  color: #ecfeff;
  box-shadow: 0 0 16px rgba(6, 182, 212, 0.22);
}

.lj-screen .lj-immersion button.imms-hibiki-speed {
  min-height: 30px;
  padding: 4px 10px;
  border-radius: 999px;
  font: 700 11.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--lj-surface-2, #111114);
  border: 1px solid rgba(253, 230, 138, 0.26);
  color: #fde68a;
}

.lj-screen .lj-immersion button.imms-hibiki-speed[aria-pressed="true"] {
  background: rgba(253, 230, 138, 0.16);
  border-color: #fde68a;
}

.lj-immersion .imms-hibiki-veil {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: 15px;
  background: #050506;
  border: 1px solid rgba(34, 211, 238, 0.22);
}

.lj-immersion .imms-hibiki-veil-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lj-immersion .imms-hibiki-veil-hint {
  font-size: 12.5px;
  color: var(--sub);
}

.lj-immersion .imms-hibiki-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  margin-bottom: 6px;
  border: 1px solid rgba(34, 211, 238, 0.4);
  background: rgba(6, 182, 212, 0.14);
  color: #a5f3fc;
}

.lj-immersion .imms-hibiki-chip[data-state="assisted"] {
  border-color: rgba(253, 230, 138, 0.4);
  background: rgba(253, 230, 138, 0.12);
  color: #fde68a;
}

.lj-immersion .imms-hibiki-chip[data-state="failed"] {
  border-color: rgba(251, 113, 133, 0.45);
  background: rgba(251, 113, 133, 0.14);
  color: #fda4af;
}

/* Inline Micro-Gloss Inspector */
.lj-immersion .imms-inspector {
  padding: 13px 15px;
  border-radius: 14px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid color-mix(in srgb, var(--mint, #7dd3fc) 36%, var(--lj-hairline, rgba(255, 255, 255, 0.1)));
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Right Sidebar Cards (Gauge + +1 Vocab & Kanji Radar) */
.lj-immersion .imms-gauge-card,
.lj-immersion .imms-radar-card {
  background: var(--lj-surface-1, #0a0a0c) !important;
  border-color: var(--lj-hairline, rgba(255, 255, 255, 0.08)) !important;
}

.lj-immersion .imms-gauge-card .lui-bento-card {
  background: transparent;
  border: 0;
  box-shadow: none;
  padding: 0;
}

.lj-immersion .imms-radar-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.lj-immersion .imms-radar-head h3 {
  margin: 2px 0 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--fg);
}

.lj-immersion .imms-radar-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 360px;
  overflow-y: auto;
  padding-right: 2px;
  margin-top: 10px;
}

.lj-immersion .imms-radar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 12px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-immersion .imms-radar-row-main {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1 1 auto;
}

.lj-screen .lj-immersion button.imms-radar-glyph {
  width: 38px;
  height: 38px;
  min-height: 38px;
  flex-shrink: 0;
  padding: 0;
  border-radius: 10px;
  font-size: 20px;
  font-weight: 700;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
  color: var(--fg);
}

.lj-screen .lj-immersion button.imms-radar-glyph[data-new="true"] {
  border-color: color-mix(in srgb, var(--mint, #7dd3fc) 45%, transparent);
  color: var(--mint, #7dd3fc);
}

.lj-screen .lj-immersion button.imms-radar-term-btn {
  min-height: 30px;
  padding: 3px 9px;
  border-radius: 9px;
  font-size: 14px;
  font-weight: 700;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
  color: var(--fg);
  flex-shrink: 0;
}

.lj-immersion .imms-radar-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.lj-immersion .imms-radar-meaning {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--fg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lj-immersion .imms-radar-sub {
  font-size: 11px;
  color: var(--sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lj-immersion .imms-radar-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.lj-screen .lj-immersion button.imms-recall-pill {
  min-height: 28px;
  padding: 3px 9px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 700;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.12));
  color: var(--sub);
}

.lj-screen .lj-immersion button.imms-recall-pill:hover {
  border-color: var(--mint, #7dd3fc);
  color: var(--mint, #7dd3fc);
}

.lj-screen .lj-immersion button.imms-recall-pill[aria-pressed="true"] {
  background: color-mix(in srgb, #34d399 14%, var(--lj-surface-3, #17171b));
  border-color: color-mix(in srgb, #34d399 45%, transparent);
  color: #6ee7b7;
}

.lj-screen .lj-immersion button.imms-icon-mini {
  width: 28px;
  height: 28px;
  min-height: 28px;
  padding: 0;
  border-radius: 8px;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.1));
  color: var(--sub);
}

.lj-screen .lj-immersion button.imms-icon-mini:hover {
  border-color: var(--lj-hairline-strong, rgba(255, 255, 255, 0.24));
  color: var(--fg);
}

.lj-immersion .imms-radar-empty {
  padding: 12px;
  border-radius: 12px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  font-size: 12.5px;
  color: var(--sub);
}

@media (max-width: 980px) {
  .lj-immersion .imms-main-grid {
    grid-template-columns: 1fr;
  }
  .lj-immersion .imms-feed-rail {
    position: static;
    max-height: 280px;
  }
}

/* Light Mode Legibility */
[data-theme="light"] .lj-immersion .imms-hero,
[data-theme="light"] .lj-immersion .imms-shelf-wrap,
[data-theme="light"] .lj-immersion .imms-controls-bar,
[data-theme="light"] .lj-immersion .imms-feed-rail,
[data-theme="light"] .lj-immersion .imms-reader-card,
[data-theme="light"] .lj-immersion .imms-gauge-card,
[data-theme="light"] .lj-immersion .imms-radar-card {
  background: #ffffff !important;
  border-color: rgba(19, 40, 62, 0.14) !important;
}

[data-theme="light"] .lj-immersion .imms-kpi-card,
[data-theme="light"] .lj-immersion .imms-search-box,
[data-theme="light"] .lj-immersion .imms-sort-select,
[data-theme="light"] .lj-immersion .imms-reader-flux-wrap,
[data-theme="light"] .lj-immersion .imms-line-row,
[data-theme="light"] .lj-immersion .imms-bubble-card,
[data-theme="light"] .lj-immersion .imms-inspector,
[data-theme="light"] .lj-immersion .imms-radar-row,
[data-theme="light"] .lj-immersion .imms-radar-empty,
[data-theme="light"] .lj-screen .lj-immersion button.imms-feed-item {
  background: #f8fafc;
  border-color: rgba(19, 40, 62, 0.13);
}

[data-theme="light"] .lj-immersion .imms-kpi-val[data-accent="cyan"] { color: #0369a1; }
[data-theme="light"] .lj-immersion .imms-kpi-val[data-accent="emerald"] { color: #047857; }
[data-theme="light"] .lj-immersion .imms-kpi-val[data-accent="amber"] { color: #b45309; }

[data-theme="light"] .lj-immersion .imms-bubble-card[data-side="right"] {
  background: #ecfdf5;
  border-color: #6ee7b7;
}

[data-theme="light"] .lj-screen .lj-immersion button.imms-line-audio-btn,
[data-theme="light"] .lj-screen .lj-immersion button.imms-compact-btn,
[data-theme="light"] .lj-screen .lj-immersion button.imms-radar-glyph,
[data-theme="light"] .lj-screen .lj-immersion button.imms-radar-term-btn,
[data-theme="light"] .lj-screen .lj-immersion button.imms-recall-pill,
[data-theme="light"] .lj-screen .lj-immersion button.imms-icon-mini {
  background: #eef4fa;
  border-color: rgba(19, 40, 62, 0.16);
  color: #1e293b;
}

[data-theme="light"] .lj-screen .lj-immersion button.imms-batch-btn {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #075985;
}

[data-theme="light"] .lj-screen .lj-immersion button.imms-batch-btn[data-done="true"],
[data-theme="light"] .lj-screen .lj-immersion button.imms-recall-pill[aria-pressed="true"] {
  background: #d1fae5;
  border-color: #059669;
  color: #065f46;
}

[data-theme="light"] .lj-screen .lj-immersion button.lj-imm-word-chip {
  background: #eef4fa;
  border-color: rgba(19, 40, 62, 0.2);
  color: #0f172a;
}

[data-theme="light"] .lj-screen .lj-immersion button.lj-imm-word-chip[data-new="true"] {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #075985;
}

[data-theme="light"] .lj-screen .lj-immersion button.lj-imm-word-chip[data-active="true"] {
  background: #0369a1;
  border-color: #0369a1;
  color: #ffffff;
}
`;

export function LivingImmersionFeed({
  save,
  update,
  openCodex,
  initialSnippetId,
  onActivityChange,
  pauseMs,
  onLaunchRoute,
  onOpenGrammarTab,
}: LivingProps & {
  openCodex: (ch: string) => void;
  initialSnippetId?: string;
  onActivityChange: (active: boolean) => void;
  pauseMs: Readonly<{ current: number }>;
  onLaunchRoute?: (routeId: string) => void;
  onOpenGrammarTab?: (tab?: string) => void;
}) {
  const [channel, setChannel] = useState<ChannelFilter>('all');
  const [bandFilter, setBandFilter] = useState<ImmersionLearningBand | 'all'>('all');
  const [focusFilter, setFocusFilter] = useState<ImmersionFocusFilter>('all');
  const [levelFilter, setLevelFilter] = useState<ReadingLevelFilter>('all');
  const [sort, setSort] = useState<ImmersionSortMode>('i_plus_one');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string>(() => initialSnippetId ?? '');
  const [fullReaderOpen, setFullReaderOpen] = useState(false);
  const [showReading, setShowReading] = useState(false);
  const [showEnglish, setShowEnglish] = useState(false);
  const [inspected, setInspected] = useState<InspectState | null>(null);
  const tapLookupCountRef = useRef(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [inlineQIdx, setInlineQIdx] = useState(0);
  const [inlineQAnswers, setInlineQAnswers] = useState<
    Record<string, { pickedIdx?: number; typedText?: string; correct: boolean; feedbackJp: string; feedbackEn: string }>
  >({});
  const [inlineTypedDraft, setInlineTypedDraft] = useState('');
  const [startedAt, setStartedAt] = useState(Date.now);
  const pauseAtStart = useRef(pauseMs.current);
  const previousSnippet = useRef('');
  const [shelfOpen, setShelfOpen] = useState(true);
  const [radarTab, setRadarTab] = useState<RadarTab>('kanji');
  const [gaugeMode, setGaugeMode] = useState<'snippet' | 'feed'>('snippet');
  const [speakingLineIdx, setSpeakingLineIdx] = useState<number | null>(null);
  const [lastHarvestedCount, setLastHarvestedCount] = useState(0);
  // Hibiki Listen First mode state
  const [listenFirst, setListenFirst] = useState(false);
  const [speechSpeed, setSpeechSpeed] = useState<1 | 1.15>(1);
  const [hibikiHeardAudio, setHibikiHeardAudio] = useState(false);
  const [hibikiPlaybackError, setHibikiPlaybackError] = useState<string | null>(null);
  const [hibikiReplayCount, setHibikiReplayCount] = useState(0);
  const [hibikiTextRevealed, setHibikiTextRevealed] = useState(false);
  const [hibikiClipSpeaking, setHibikiClipSpeaking] = useState(false);
  const [hibikiOutcome, setHibikiOutcome] = useState<HibikiOutcomeClassification | null>(null);
  const seqRunIdRef = useRef(0);
  const seqQueueRef = useRef<{ lines: string[]; idx: number; runId: number; sawActive: boolean; speed: number } | null>(null);
  // Freeze feed order whenever user answers a question so the active card never jumps mid-read
  const [frozenOrder, setFrozenOrder] = useState<string[] | null>(null);

  const readerAnchorRef = useRef<HTMLDivElement | null>(null);

  // Full calibrated corpus for folders, counts, and telemetry KPIs
  const allCalibrated = useMemo(
    () => getCalibratedImmersionFeed(save, { channel: 'all', sort: 'i_plus_one' }),
    [save]
  );

  const rawFeed = useMemo(() => {
    const base = getCalibratedImmersionFeed(save, {
      channel,
      band: bandFilter,
      focus: focusFilter,
      sort,
      query,
    });
    if (levelFilter === 'sweet_spot') return base.filter((c) => c.fitBand === 'sweet_spot');
    if (levelFilter === 'unread') return base.filter((c) => !c.completed);
    if (levelFilter === 'completed') return base.filter((c) => c.completed);
    return base;
  }, [save, channel, bandFilter, focusFilter, sort, query, levelFilter]);

  useEffect(() => {
    setFrozenOrder(null);
  }, [channel, bandFilter, focusFilter, sort, query, levelFilter]);

  const feed = useMemo(() => {
    if (!frozenOrder) return rawFeed;
    const byId = new Map(rawFeed.map((item) => [item.snippet.id, item]));
    const ordered = frozenOrder
      .map((id) => byId.get(id))
      .filter((x): x is ImmersionCalibration => Boolean(x));
    for (const item of rawFeed) {
      if (!frozenOrder.includes(item.snippet.id)) ordered.push(item);
    }
    return ordered;
  }, [rawFeed, frozenOrder]);

  const stats = useMemo(() => {
    const total = allCalibrated.length;
    const sweet = allCalibrated.filter((c) => c.fitBand === 'sweet_spot').length;
    const read = allCalibrated.filter((c) => c.completed).length;
    const unaided = allCalibrated.filter((c) => c.completed && c.independent).length;
    const unaidedPct = read > 0 ? Math.round((unaided / read) * 100) : 0;
    const unread = total - read;
    const byChannel: Record<
      ImmersionChannel,
      {
        items: ImmersionCalibration[];
        total: number;
        read: number;
        sweet: number;
        topFiles: FolderFile[];
      }
    > = {
      x: { items: [], total: 0, read: 0, sweet: 0, topFiles: [] },
      line: { items: [], total: 0, read: 0, sweet: 0, topFiles: [] },
      news: { items: [], total: 0, read: 0, sweet: 0, topFiles: [] },
      anime: { items: [], total: 0, read: 0, sweet: 0, topFiles: [] },
    };

    for (const item of allCalibrated) {
      const bucket = byChannel[item.snippet.channel];
      bucket.items.push(item);
      bucket.total += 1;
      if (item.completed) bucket.read += 1;
      if (item.fitBand === 'sweet_spot') bucket.sweet += 1;
    }

    for (const ch of CHANNEL_ORDER) {
      const bucket = byChannel[ch];
      const prioritized = [
        ...bucket.items.filter((i) => i.fitBand === 'sweet_spot' && !i.completed),
        ...bucket.items.filter((i) => i.fitBand === 'sweet_spot' && i.completed),
        ...bucket.items.filter((i) => i.fitBand !== 'sweet_spot'),
      ].slice(0, 4);
      bucket.topFiles = prioritized.map((it) => ({
        id: it.snippet.id,
        name: it.snippet.title,
        jp: it.snippet.lines[0]?.jp.slice(0, 22) ?? '',
        meta: `${it.knownPct}% known`,
        status: it.completed ? 'done' : it.fitBand === 'sweet_spot' ? 'active' : 'new',
      }));
    }

    return { total, sweet, read, unread, unaided, unaidedPct, byChannel };
  }, [allCalibrated]);

  const activeItem: ImmersionCalibration | undefined =
    feed.find((c) => c.snippet.id === activeId) ?? feed[0];

  const activeSnippetId = activeItem?.snippet.id ?? '';
  useEffect(() => {
    if (previousSnippet.current === activeSnippetId) return;
    previousSnippet.current = activeSnippetId;
    setShowReading(false);
    setShowEnglish(false);
    setInspected(null);
    setPickedOption(null);
    setInlineQIdx(0);
    setInlineQAnswers({});
    setInlineTypedDraft('');
    setSpeakingLineIdx(null);
    setLastHarvestedCount(0);
    setHibikiHeardAudio(false);
    setHibikiPlaybackError(null);
    setHibikiReplayCount(0);
    setHibikiTextRevealed(false);
    setHibikiClipSpeaking(false);
    setHibikiOutcome(null);
    seqRunIdRef.current += 1;
    seqQueueRef.current = null;
    stopJapaneseSpeech();
    setStartedAt(Date.now());
    pauseAtStart.current = pauseMs.current;
    tapLookupCountRef.current = 0;
  }, [activeSnippetId, pauseMs]);

  useEffect(() => {
    const unsubscribe = subscribeJapaneseSpeechState((st) => {
      const q = seqQueueRef.current;
      if (!q || q.runId !== seqRunIdRef.current) return;
      if (st.active) {
        q.sawActive = true;
        setHibikiClipSpeaking(true);
        setSpeakingLineIdx(q.idx);
        return;
      }
      if (q.sawActive && !st.active) {
        const nextIdx = q.idx + 1;
        if (nextIdx < q.lines.length) {
          q.idx = nextIdx;
          q.sawActive = false;
          setSpeakingLineIdx(nextIdx);
          const ok = speakJapanese(q.lines[nextIdx], {
            owner: 'airi',
            emotion: 'normal',
            voisonaPresetId: 'dictionary_crisp',
            speechKind: 'sentence',
            rate: q.speed,
            prefsOverride: q.speed !== 1 ? { speedScale: q.speed } : undefined,
            onPlaybackStart: () => {
              setHibikiHeardAudio(true);
              setHibikiPlaybackError(null);
            },
            onPlaybackFail: () => {
              setHibikiPlaybackError('Audio playback could not start. You can retry playback or reveal the text to continue.');
              seqQueueRef.current = null;
              setHibikiClipSpeaking(false);
              setSpeakingLineIdx(null);
            },
          });
          if (!ok) {
            seqQueueRef.current = null;
            setHibikiClipSpeaking(false);
            setSpeakingLineIdx(null);
          }
        } else {
          seqQueueRef.current = null;
          setHibikiClipSpeaking(false);
          setSpeakingLineIdx(null);
        }
      }
    });
    return () => {
      unsubscribe();
      seqRunIdRef.current += 1;
      seqQueueRef.current = null;
    };
  }, []);

  useEffect(() => {
    const reading = Boolean(activeId || showReading || showEnglish || inspected);
    onActivityChange(Boolean(activeSnippetId) && reading && pickedOption === null);
    return () => onActivityChange(false);
  }, [activeId, activeSnippetId, inspected, onActivityChange, pickedOption, showEnglish, showReading]);

  const selectSnippet = useCallback((snippet: ImmersionSnippet, scrollToReader = false) => {
    setActiveId(snippet.id);
    if (scrollToReader) {
      requestAnimationFrame(() => {
        readerAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }, []);

  const focus = save.living?.focus ?? [];
  const focusSet = useMemo(() => new Set(focus), [focus]);

  const pinActiveSnippet = useCallback(() => {
    if (!activeItem) return;
    setActiveId(activeItem.snippet.id);
    setFrozenOrder((prev) => prev ?? feed.map((f) => f.snippet.id));
  }, [activeItem, feed]);

  const pinningUpdate: LivingProps['update'] = useCallback(
    (next) => {
      pinActiveSnippet();
      update(next);
    },
    [pinActiveSnippet, update]
  );

  const handleSelectOption = (origIdx: number) => {
    if (!activeItem || pickedOption !== null) return;
    pinActiveSnippet();
    const correct = origIdx === activeItem.snippet.question.correctIndex;
    setPickedOption(origIdx);
    const now = Date.now();
    const id = (save.living?.serial ?? 0) + 1;
    const elapsedMs = Math.max(0, now - startedAt - (pauseMs.current - pauseAtStart.current));
    const fullJp = activeItem.snippet.lines.map((l) => l.jp).join('');
    const jpCharCount = fullJp.replace(/\s+/g, '').length;
    const knownKanjiRatioAtRead =
      activeItem.allKanji.length > 0
        ? Number((activeItem.knownKanji.length / activeItem.allKanji.length).toFixed(4))
        : undefined;
    const tapLookupCount = tapLookupCountRef.current;
    const isListenAttempt = listenFirst;
    const hibikiLevel: HibikiListeningLevel =
      activeItem.snippet.tier !== 'Foundation' ||
      activeItem.fitBand === 'stretch' ||
      activeItem.snippet.lines.length >= 3 ||
      speechSpeed >= 1.15
        ? 'rich_speech'
        : 'unfamiliar_sentence';
    const transcriptRevealedBeforeAnswer = hibikiTextRevealed || showReading || showEnglish;
    const classification = isListenAttempt
      ? classifyHibikiListeningOutcome({
          correct,
          heardAudio: hibikiHeardAudio,
          transcriptRevealedBeforeAnswer,
          level: hibikiLevel,
        })
      : null;
    if (classification) setHibikiOutcome(classification);
    if (isListenAttempt) {
      setHibikiTextRevealed(true);
    }

    update((prev) => {
      let next = recordImmersion(prev, activeItem.snippet.id, {
        id,
        now,
        correct,
        usedTranslation: showEnglish,
        usedFurigana: showReading || (isListenAttempt && transcriptRevealedBeforeAnswer),
        elapsedMs,
        tapLookupCount,
        readingDiagnostics: {
          channel: activeItem.snippet.channel,
          difficultyTier: activeItem.snippet.tier,
          jpCharCount,
          readingActiveMs: elapsedMs,
          ...(typeof knownKanjiRatioAtRead === 'number' ? { knownKanjiRatioAtRead } : {}),
          tapLookupCount,
        },
      });
      if (isListenAttempt) {
        next = recordHibikiListeningOutcome(next, {
          chars: activeItem.allKanji,
          level: hibikiLevel,
          contextId: activeItem.snippet.id,
          spokenText: fullAudioText,
          correct,
          heardAudio: hibikiHeardAudio,
          transcriptRevealedBeforeAnswer,
          playbackSpeed: speechSpeed,
          elapsedMs,
          choiceCount: activeItem.snippet.question.options.length,
          nowMs: now,
        });
      }
      return next;
    });
    if (correct) {
      playSound(!showEnglish && !showReading && (!isListenAttempt || (hibikiHeardAudio && !transcriptRevealedBeforeAnswer)) ? 'perfect' : 'correct');
      speakLivingOutcome('match', id);
    } else {
      playSound('wrong');
      speakLivingOutcome('miss', id);
    }
  };

  const toggleCharsInFocus = (chars: string[]) => {
    if (chars.length === 0) return;
    pinActiveSnippet();
    update((prev) => {
      const currentFocus = prev.living?.focus ?? [];
      const currentSet = new Set(currentFocus);
      const allSelected = chars.every((c) => currentSet.has(c));
      return focusKanji(
        prev,
        allSelected ? currentFocus.filter((c) => !chars.includes(c)) : [...currentFocus, ...chars]
      );
    });
  };

  const unqueuedUnknownKanji = useMemo(
    () => (activeItem ? activeItem.newTargetKanji.filter((ch) => !focusSet.has(ch)) : []),
    [activeItem, focusSet]
  );

  const handleQueueAllUnknowns = () => {
    if (!activeItem || unqueuedUnknownKanji.length === 0) return;
    pinActiveSnippet();
    const count = unqueuedUnknownKanji.length;
    playSound('kanjiAcquainted');
    update((prev) => focusKanji(prev, [...(prev.living?.focus ?? []), ...unqueuedUnknownKanji]));
    setLastHarvestedCount(count);
  };

  const speakWordOrChar = (spoken: string, isSentence = false) => {
    speakAiriVoice(spoken, {
      force: true,
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: isSentence ? 'sentence' : 'isolated_vocab',
    });
  };

  const handleSpeakLine = (jp: string, lineIdx: number) => {
    seqRunIdRef.current += 1;
    seqQueueRef.current = null;
    setHibikiClipSpeaking(false);
    setSpeakingLineIdx(lineIdx);
    speakAiriVoice(jp, {
      force: true,
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'sentence',
      rate: speechSpeed,
    });
    window.setTimeout(() => {
      setSpeakingLineIdx((cur) => (cur === lineIdx ? null : cur));
    }, 2400);
  };

  const handlePlaySequentialClip = () => {
    if (!activeItem) return;
    const lines = activeItem.snippet.lines.map((l) => l.jp.trim()).filter(Boolean);
    if (lines.length === 0) return;
    const runId = seqRunIdRef.current + 1;
    seqRunIdRef.current = runId;
    seqQueueRef.current = {
      lines,
      idx: 0,
      runId,
      sawActive: false,
      speed: speechSpeed,
    };
    setHibikiPlaybackError(null);
    setHibikiReplayCount((c) => c + 1);
    setHibikiClipSpeaking(true);
    setSpeakingLineIdx(0);
    const ok = speakJapanese(lines[0], {
      owner: 'airi',
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'sentence',
      rate: speechSpeed,
      prefsOverride: speechSpeed !== 1 ? { speedScale: speechSpeed } : undefined,
      onPlaybackStart: () => {
        setHibikiHeardAudio(true);
        setHibikiPlaybackError(null);
      },
      onPlaybackFail: () => {
        setHibikiPlaybackError('Audio playback could not start. You can retry playback or reveal the text to continue.');
        seqQueueRef.current = null;
        setHibikiClipSpeaking(false);
        setSpeakingLineIdx(null);
      },
    });
    if (!ok) {
      setHibikiPlaybackError('Audio playback could not start. You can retry playback or reveal the text to continue.');
      seqQueueRef.current = null;
      setHibikiClipSpeaking(false);
      setSpeakingLineIdx(null);
    }
  };

  const handleToggleSpeechSpeed = () => {
    setSpeechSpeed((prev) => (prev === 1 ? 1.15 : 1));
  };

  const inlineQuestions: ImmersionQuestion[] = activeItem?.encounter?.questions ?? [];
  const activeInlineQ: ImmersionQuestion | undefined = inlineQuestions[inlineQIdx];
  const activeInlineQState = activeInlineQ ? inlineQAnswers[activeInlineQ.id] : undefined;
  const activeInlineEvidence = activeInlineQState ? activeInlineQ?.evidenceQuoteJp?.trim() : '';

  const commitInlineQuestion = (q: ImmersionQuestion, correct: boolean, typedInput: boolean) => {
    if (!activeItem) return;
    pinActiveSnippet();
    const now = Date.now();
    const id = (save.living?.serial ?? 0) + 1;
    const elapsedMs = Math.max(0, now - startedAt - (pauseMs.current - pauseAtStart.current));
    const fullJp = activeItem.snippet.lines.map((l) => l.jp).join('');
    const jpCharCount = fullJp.replace(/\s+/g, '').length;
    const knownKanjiRatioAtRead =
      activeItem.allKanji.length > 0
        ? Number((activeItem.knownKanji.length / activeItem.allKanji.length).toFixed(4))
        : undefined;
    const tapLookupCount = tapLookupCountRef.current;
    const isListenAttempt = listenFirst;
    const hibikiLevel: HibikiListeningLevel =
      activeItem.snippet.tier !== 'Foundation' ||
      activeItem.fitBand === 'stretch' ||
      activeItem.snippet.lines.length >= 3 ||
      speechSpeed >= 1.15
        ? 'rich_speech'
        : 'unfamiliar_sentence';
    const transcriptRevealedBeforeAnswer = hibikiTextRevealed || showReading || showEnglish;
    const classification = isListenAttempt
      ? classifyHibikiListeningOutcome({
          correct,
          heardAudio: hibikiHeardAudio,
          transcriptRevealedBeforeAnswer,
          level: hibikiLevel,
        })
      : null;
    if (classification) setHibikiOutcome(classification);
    const nextAnsweredCount = Object.keys(inlineQAnswers).length + 1;
    if (isListenAttempt && nextAnsweredCount >= Math.max(1, inlineQuestions.length)) {
      setHibikiTextRevealed(true);
    }

    update((prev) => {
      let next = recordImmersionQuestionOutcome(prev, {
        encounterId: activeItem.snippet.id,
        questionId: q.id,
        questionKind: q.kind,
        correct,
        usedEnglish: showEnglish,
        usedFurigana: showReading || (isListenAttempt && transcriptRevealedBeforeAnswer),
        audioFirst: isListenAttempt,
        heardAudio: hibikiHeardAudio,
        transcriptRevealedBeforeAnswer,
        typedInput,
        assessedWords: q.assessedWords,
        elapsedMs,
        playbackSpeed: speechSpeed,
        choiceCount: q.optionsJp?.length,
        now,
      });
      if (q.id === inlineQuestions[0]?.id) {
        next = recordImmersion(next, activeItem.snippet.id, {
          id,
          now,
          correct,
          usedTranslation: showEnglish,
          usedFurigana: showReading || (isListenAttempt && transcriptRevealedBeforeAnswer),
          elapsedMs,
          tapLookupCount,
          readingDiagnostics: {
            channel: activeItem.snippet.channel,
            difficultyTier: activeItem.snippet.tier,
            jpCharCount,
            readingActiveMs: elapsedMs,
            ...(typeof knownKanjiRatioAtRead === 'number' ? { knownKanjiRatioAtRead } : {}),
            tapLookupCount,
          },
        });
      }
      if (isListenAttempt) {
        next = recordHibikiListeningOutcome(next, {
          chars: activeItem.allKanji,
          level: hibikiLevel,
          contextId: `${activeItem.snippet.id}:${q.id}`,
          spokenText: fullAudioText,
          correct,
          heardAudio: hibikiHeardAudio,
          transcriptRevealedBeforeAnswer,
          playbackSpeed: speechSpeed,
          elapsedMs,
          choiceCount: q.optionsJp?.length ?? 3,
          nowMs: now,
        });
      }
      return next;
    });
    if (correct) {
      playSound(!showEnglish && !showReading && (!isListenAttempt || (hibikiHeardAudio && !transcriptRevealedBeforeAnswer)) ? 'perfect' : 'correct');
      speakLivingOutcome('match', id);
    } else {
      playSound('wrong');
      speakLivingOutcome('miss', id);
    }
  };

  const handlePickInlineMcq = (idx: number) => {
    if (!activeInlineQ || activeInlineQState) return;
    const correct = idx === activeInlineQ.correctIndex;
    setInlineQAnswers((prev) => ({
      ...prev,
      [activeInlineQ.id]: {
        pickedIdx: idx,
        correct,
        feedbackJp: activeInlineQ.explanationJp,
        feedbackEn: activeInlineQ.explanationEn,
      },
    }));
    commitInlineQuestion(activeInlineQ, correct, false);
  };

  const handleSubmitInlineTyped = () => {
    if (!activeInlineQ || activeInlineQState) return;
    const res = evaluateTypedImmersionAnswer(activeInlineQ, inlineTypedDraft);
    const correct = res.verdict === 'match';
    setInlineQAnswers((prev) => ({
      ...prev,
      [activeInlineQ.id]: {
        typedText: inlineTypedDraft,
        correct,
        feedbackJp: res.feedbackJp,
        feedbackEn: res.feedbackEn,
      },
    }));
    commitInlineQuestion(activeInlineQ, correct, true);
  };

  const isAudioVeiled =
    listenFirst &&
    !hibikiTextRevealed &&
    (inlineQuestions.length > 0
      ? Object.keys(inlineQAnswers).length < inlineQuestions.length
      : pickedOption === null);

  const newTargetSet = useMemo(
    () => new Set(activeItem?.newTargetKanji ?? []),
    [activeItem]
  );

  const fullAudioText = useMemo(
    () => (activeItem ? activeItem.snippet.lines.map((l) => l.jp).join(' ') : ''),
    [activeItem]
  );

  // Deterministically shuffle comprehension options per snippet
  const shuffledOptions = useMemo(() => {
    if (!activeItem) return [];
    const opts = activeItem.snippet.question.options.map((text, origIndex) => ({ text, origIndex }));
    const seed = Array.from(activeItem.snippet.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    for (let i = opts.length - 1; i > 0; i--) {
      const j = (seed * 31 + i * 17) % (i + 1);
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    if (opts[0].origIndex === activeItem.snippet.question.correctIndex && seed % 3 !== 0) {
      const swap = (seed % 2) + 1;
      [opts[0], opts[swap]] = [opts[swap], opts[0]];
    }
    return opts;
  }, [activeItem]);

  // Preserve katakana loanwords inside Show reading
  const preserveKatakanaReading = (jp: string, reading: string): string => {
    const katakanaWords = jp.match(/[\u30a0-\u30ffー]{2,}/g) ?? [];
    if (katakanaWords.length === 0) return reading;
    const toHira = (s: string) =>
      s.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    let out = reading;
    for (const kw of [...new Set(katakanaWords)].sort((a, b) => b.length - a.length)) {
      out = out.replaceAll(toHira(kw), kw);
    }
    return out;
  };

  const activeCorrect =
    activeItem && pickedOption !== null
      ? pickedOption === activeItem.snippet.question.correctIndex
      : null;

  const channelTabs: SegmentedPillTabItem<ChannelFilter>[] = useMemo(
    () => [
      { id: 'all', label: 'All Feed', badge: stats.total, testId: 'immersion-channel-all' },
      {
        id: 'x',
        label: 'X Posts',
        icon: <Sparkles size={13} />,
        badge: stats.byChannel.x.total,
        testId: 'immersion-channel-x',
      },
      {
        id: 'line',
        label: 'LINE Chats',
        icon: <MessageCircle size={13} />,
        badge: stats.byChannel.line.total,
        testId: 'immersion-channel-line',
      },
      {
        id: 'news',
        label: 'JP News',
        icon: <Newspaper size={13} />,
        badge: stats.byChannel.news.total,
        testId: 'immersion-channel-news',
      },
      {
        id: 'anime',
        label: 'Anime & Games',
        icon: <Tv size={13} />,
        badge: stats.byChannel.anime.total,
        testId: 'immersion-channel-anime',
      },
    ],
    [stats]
  );

  const levelTabs: SegmentedPillTabItem<ReadingLevelFilter>[] = useMemo(
    () => [
      { id: 'all', label: 'All', testId: 'immersion-filter-all' },
      { id: 'sweet_spot', label: 'i+1 Sweet Spot', badge: stats.sweet, testId: 'immersion-filter-sweet' },
      { id: 'unread', label: 'Unread', badge: stats.unread, testId: 'immersion-filter-unread' },
      { id: 'completed', label: 'Completed', badge: stats.read, testId: 'immersion-filter-completed' },
    ],
    [stats.sweet, stats.unread, stats.read]
  );

  const radarKeyTerms = useMemo(() => {
    if (!activeItem) return [];
    const seen = new Set<string>();
    return activeItem.snippet.highlights
      .filter((h) => {
        if (!h || seen.has(h)) return false;
        seen.add(h);
        return true;
      })
      .map((surface) => {
        const word = lookupImmersionWord(surface);
        const chars = indexChars(surface);
        const inspectedWord = !word ? inspectJapaneseWord(surface, undefined, save) : null;
        return {
          surface,
          word,
          chars,
          reading: word?.reading ?? inspectedWord?.reading ?? '',
          meaning:
            word?.meaning ??
            inspectedWord?.meaning ??
            chars.map((c) => KANJI_BY_CHAR[c]?.meaning ?? '').filter(Boolean).join(', '),
          hasNew: chars.some((c) => newTargetSet.has(c)),
        };
      });
  }, [activeItem, newTargetSet, save]);

  const radarKanjiList = useMemo(() => {
    if (!activeItem) return [];
    const source =
      activeItem.newTargetKanji.length > 0 ? activeItem.newTargetKanji : activeItem.knownKanji;
    return source.map((ch) => {
      const entry = KANJI_BY_CHAR[ch];
      const primaryReading = entry?.kun[0] || entry?.on[0] || '';
      return {
        char: ch,
        isNew: newTargetSet.has(ch),
        meaning: entry?.meaning ?? 'Kanji',
        primaryReading,
        jlpt: entry?.jlpt ?? 'N5',
        stage: entry?.stage ?? 1,
      };
    });
  }, [activeItem, newTargetSet]);

  const nextSnippet = useMemo(() => {
    if (!activeItem || feed.length < 2) return null;
    const idx = feed.findIndex((f) => f.snippet.id === activeItem.snippet.id);
    if (idx === -1) return feed[0];
    return feed[(idx + 1) % feed.length];
  }, [activeItem, feed]);

  const activeVisual = activeItem ? CHANNEL_VISUAL[activeItem.snippet.channel] : CHANNEL_VISUAL.x;
  const activeChannelMeta = activeItem ? IMMERSION_CHANNEL_META[activeItem.snippet.channel] : IMMERSION_CHANNEL_META.x;
  const activeFitCategory = activeItem
    ? activeItem.fitBand === 'sweet_spot'
      ? 'i+1 Sweet Spot'
      : activeItem.fitBand === 'comfort'
        ? 'Comfortable Read'
        : 'Stretch Read'
    : 'Ready';

  const overallReadPct = stats.total > 0 ? Math.round((stats.read / stats.total) * 100) : 0;

  return (
    <div className="lj-immersion" data-testid="living-immersion-feed">
      <style>{IMMERSION_STUDIO_CSS}</style>

      {/* Pitch-Black Obsidian Header + Live Telemetry KPI Strip + Overall Completion Flux */}
      <section className="imms-hero" data-testid="immersion-hero-telemetry">
        <div className="imms-hero-top">
          <div className="imms-hero-title">
            <span className="lj-kicker">Real-World Immersion · i+1 リーディング</span>
            <h1>Immersion Feed</h1>
            <span className="lj-muted">
              {stats.total} real-world X, LINE, JP News, and Anime encounters calibrated live to your kanji inventory.
            </span>
          </div>

          <div className="imms-kpi-strip" aria-label="Immersion metrics">
            <div className="imms-kpi-card" data-testid="immersion-kpi-read">
              <span className="imms-kpi-label">Snippets Read</span>
              <span className="imms-kpi-val">
                <OdometerCounter value={stats.read} suffix={`/${stats.total}`} />
              </span>
            </div>
            <div className="imms-kpi-card" data-testid="immersion-kpi-sweet">
              <span className="imms-kpi-label">i+1 Sweet Spot</span>
              <span className="imms-kpi-val" data-accent="cyan">
                <OdometerCounter value={stats.sweet} />
              </span>
            </div>
            <div className="imms-kpi-card" data-testid="immersion-kpi-unaided">
              <span className="imms-kpi-label">Unaided Rate</span>
              <span className="imms-kpi-val" data-accent="emerald">
                <OdometerCounter value={stats.unaidedPct} suffix="%" />
              </span>
            </div>
            <div className="imms-kpi-card" data-testid="immersion-kpi-recall">
              <span className="imms-kpi-label">Recall Queue</span>
              <span className="imms-kpi-val" data-accent="amber">
                <OdometerCounter value={focus.length} />
              </span>
            </div>
          </div>
        </div>

        <ProgressiveFluxBar
          progress={overallReadPct}
          label="Immersion Feed Mastery"
          sublabel={`${stats.read}/${stats.total} read · ${stats.sweet} in your i+1 sweet spot`}
          tone="flux"
          size="sm"
          ariaLabel="Overall Immersion Feed completion"
          data-testid="immersion-overall-flux"
        />
      </section>

      {/* 4-Channel Media Collection Shelf (Smoked Obsidian GlassFolderCard with upward hover fan) */}
      <section className="imms-shelf-wrap" data-testid="immersion-folder-shelf">
        <div className="imms-shelf-head">
          <div className="imms-shelf-head-left">
            <span className="lj-kicker">Media Collection Shelf · 媒体フォルダ</span>
            <span className="lj-muted">
              Hover a platform dossier to fan top i+1 picks, or click to filter and open directly.
            </span>
          </div>
          <button
            type="button"
            className="imms-compact-btn"
            data-testid="immersion-toggle-shelf"
            aria-expanded={shelfOpen}
            onClick={() => setShelfOpen((v) => !v)}
          >
            <FolderOpen size={13} />
            <span>{shelfOpen ? 'Hide Shelf' : 'Show Shelf'}</span>
            {shelfOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {shelfOpen && (
          <div className="imms-shelf-grid">
            {CHANNEL_ORDER.map((ch, idx) => {
              const meta = IMMERSION_CHANNEL_META[ch];
              const visual = CHANNEL_VISUAL[ch];
              const bucket = stats.byChannel[ch];
              const pct = bucket.total > 0 ? Math.round((bucket.read / bucket.total) * 100) : 0;
              return (
                <div key={ch} className="imms-folder-slot">
                  <GlassFolderCard
                    kicker={`${meta.jpLabel} · ${bucket.total} FILES`}
                    label={meta.label}
                    meta={`${bucket.read}/${bucket.total} read · ${bucket.sweet} i+1`}
                    badge={`${bucket.sweet} i+1`}
                    progress={pct}
                    accentColor={visual.accent}
                    active={channel === ch}
                    tone="dark"
                    art={visual.art}
                    seed={visual.seed}
                    files={bucket.topFiles}
                    maxWidth={300}
                    appearDelay={idx * 45}
                    data-testid={`immersion-folder-${ch}`}
                    onPrimaryClick={() => {
                      setChannel(ch);
                      setLevelFilter('all');
                      setInspected(null);
                      setPickedOption(null);
                      if (bucket.items[0] && activeItem?.snippet.channel !== ch) {
                        selectSnippet(bucket.items[0].snippet, false);
                      }
                    }}
                    onFileSelect={(file) => {
                      const target = bucket.items.find((i) => i.snippet.id === file.id)?.snippet;
                      setChannel(ch);
                      setLevelFilter('all');
                      setInspected(null);
                      setPickedOption(null);
                      if (target) selectSnippet(target, true);
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Channel Filter Pills + Reading-Level Filter Pills + Search & Sort */}
      <div className="imms-controls-bar" data-testid="immersion-controls">
        <div className="imms-controls-row">
          <SegmentedPillTabs
            items={channelTabs}
            value={channel}
            onChange={(next) => {
              setChannel(next);
              setInspected(null);
              setPickedOption(null);
            }}
            ariaLabel="Immersion channels"
            size="sm"
            variant="glass"
            data-testid="immersion-channel-tabs"
          />

          <div className="imms-search-sort">
            <label className="imms-search-box">
              <Search size={15} />
              <input
                aria-label="Search immersion snippets"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search topic, kanji, or 推し活..."
              />
            </label>
            <select
              aria-label="Sort immersion feed"
              className="imms-sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as ImmersionSortMode)}
            >
              <option value="i_plus_one">Best i+1 Match</option>
              <option value="unread">Unread First</option>
              <option value="tier">Foundation → Native</option>
            </select>
          </div>
        </div>

        <div className="imms-controls-row">
          <SegmentedPillTabs
            items={levelTabs}
            value={levelFilter}
            onChange={(next) => {
              setLevelFilter(next);
              setInspected(null);
              setPickedOption(null);
            }}
            ariaLabel="Reading level filter"
            size="sm"
            variant="ink"
            data-testid="immersion-level-tabs"
          />
          <span className="lj-muted" style={{ fontSize: 12 }}>
            Showing {feed.length} of {stats.total} encounters
          </span>
        </div>

        <div className="imms-controls-row" data-testid="immersion-academy-filters">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <select
              aria-label="Filter by learning band"
              data-testid="immersion-band-filter"
              className="imms-sort-select"
              value={bandFilter}
              onChange={(e) => setBandFilter(e.target.value as ImmersionLearningBand | 'all')}
            >
              <option value="all">All Bands (5)</option>
              {IMMERSION_LEARNING_BANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by modality or format"
              data-testid="immersion-focus-filter"
              className="imms-sort-select"
              value={focusFilter}
              onChange={(e) => setFocusFilter(e.target.value as ImmersionFocusFilter)}
            >
              <option value="all">All Formats</option>
              <option value="reading">Reading</option>
              <option value="listening">Listening</option>
              <option value="long_form">Long-Form</option>
              <option value="transfer">Transfer</option>
            </select>
          </div>
          {activeItem?.encounter && (
            <button
              type="button"
              className="imms-compact-btn"
              data-testid="immersion-open-full-reader-btn"
              onClick={() => setFullReaderOpen(true)}
            >
              <BookOpen size={13} />
              <span>Full Reader Focus</span>
            </button>
          )}
        </div>
      </div>

      {!activeItem ? (
        <div className="lj-card" style={{ background: 'var(--lj-surface-1, #0a0a0c)', borderColor: 'var(--lj-hairline, rgba(255,255,255,0.08))' }}>
          <p className="lj-muted">
            No snippets match that filter. Clear the search or switch back to All Feed.
          </p>
          <button
            type="button"
            className="imms-compact-btn"
            onClick={() => {
              setChannel('all');
              setLevelFilter('all');
              setQuery('');
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="imms-main-grid" ref={readerAnchorRef}>
          {/* Left Rail: Calibrated Pitch-Black Feed List */}
          <aside className="imms-feed-rail" data-testid="immersion-feed-rail">
            <div className="imms-feed-head">
              <span className="lj-kicker">Curated Feed ({feed.length})</span>
              <span className="lj-muted" style={{ fontSize: 11.5 }}>
                {sort === 'i_plus_one' ? 'i+1 fit' : sort === 'unread' ? 'unread' : 'tier'}
              </span>
            </div>
            <div className="imms-feed-list">
              {feed.map((item) => {
                const meta = IMMERSION_CHANNEL_META[item.snippet.channel];
                const isSelected = item.snippet.id === activeItem.snippet.id;
                return (
                  <button
                    key={item.snippet.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`immersion-item-${item.snippet.id}`}
                    className="imms-feed-item"
                    style={{ ['--imms-item-accent' as string]: meta.accentHex }}
                    onClick={() => selectSnippet(item.snippet)}
                  >
                    <div className="lj-imm-list-top">
                      <span className="lj-imm-chan-dot" style={{ color: meta.accentHex }}>
                        <ChannelIcon channel={item.snippet.channel} size={13} />
                        <span>{item.snippet.metaTag}</span>
                      </span>
                      <span className="lj-imm-fit" data-fit={item.fitBand}>
                        {item.completed && <Check size={11} />}
                        {item.knownPct}%
                      </span>
                    </div>
                    <strong className="lj-imm-list-title">{item.snippet.title}</strong>
                    <span className="lj-imm-list-preview" lang="ja">
                      {item.snippet.lines[0]?.jp}
                    </span>
                    <div className="imms-feed-item-meta">
                      <span>{item.snippet.tier} · {item.snippet.register}</span>
                      <span>
                        {item.newTargetKanji.length > 0
                          ? `+${item.newTargetKanji.length} new`
                          : '100% known'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center Reader + Right AI.RI / Telemetry / Vocab Radar Rail */}
          <div className="imms-stage-split">
            {/* Active Media Reader Stage */}
            <SpotlightGlowCard
              key={activeItem.snippet.id}
              as="article"
              glowColor={activeVisual.glow}
              intensity="subtle"
              padding="md"
              radius={18}
              className="imms-reader-card"
              bodyClassName="imms-reader-inner"
              data-channel={activeItem.snippet.channel}
              data-testid="living-immersion-reader"
              style={{ ['--imms-accent' as string]: activeChannelMeta.accentHex }}
            >
              {/* Authentic Platform Chrome Strip */}
              <div className="imms-platform-bar">
                <span className="imms-platform-pill">
                  <ChannelIcon channel={activeItem.snippet.channel} size={13} />
                  <span>{activeVisual.headerTag}</span>
                  <span lang="ja" style={{ opacity: 0.85 }}>{activeChannelMeta.jpLabel}</span>
                </span>
                <div className="lj-imm-fit-badge" data-fit={activeItem.fitBand} data-testid="immersion-fit-badge">
                  <span>{activeItem.fitLabel}</span>
                  <span>
                    ({activeItem.knownKanji.length}/{activeItem.allKanji.length} kanji)
                  </span>
                </div>
              </div>

              {/* Authentic Channel Author Header */}
              <div className="lj-imm-reader-head" style={{ paddingBottom: 10 }}>
                <div className="lj-imm-author">
                  <span
                    className="lj-imm-avatar"
                    style={{
                      borderColor: `${activeChannelMeta.accentHex}55`,
                      color: activeChannelMeta.accentHex,
                      background: 'var(--lj-surface-2, #111114)',
                    }}
                    lang="ja"
                  >
                    {sanitizeLivingCopy(activeItem.snippet.author).slice(0, 1)}
                  </span>
                  <div>
                    <div className="lj-imm-author-row">
                      <strong lang="ja">{sanitizeLivingCopy(activeItem.snippet.author)}</strong>
                      {activeItem.snippet.handle && (
                        <span className="lj-muted">
                          {activeItem.snippet.handle.replace(/hinata/i, 'cafe_jp')}
                        </span>
                      )}
                      <span className="lj-imm-tag">{activeItem.snippet.metaTag}</span>
                    </div>
                    <div className="lj-muted lj-imm-sub">
                      {activeItem.snippet.title} · {activeItem.snippet.tier} · {activeItem.snippet.register} · {activeItem.snippet.timestamp}
                    </div>
                  </div>
                </div>
              </div>

              {/* Live i+1 Comprehensibility Fit ProgressiveFluxBar */}
              <div className="imms-reader-flux-wrap">
                <ProgressiveFluxBar
                  progress={activeItem.knownPct}
                  label={`${activeItem.knownPct}% known kanji · ${activeFitCategory}`}
                  sublabel={`${activeItem.knownKanji.length}/${activeItem.allKanji.length} known · +${activeItem.newTargetKanji.length} new`}
                  tone={
                    activeItem.fitBand === 'comfort'
                      ? 'emerald'
                      : activeItem.fitBand === 'sweet_spot'
                        ? 'flux'
                        : 'amber'
                  }
                  size="sm"
                  ariaLabel="Active snippet i+1 comprehensibility fit"
                  data-testid="immersion-reader-flux"
                />
              </div>

              {/* Hibiki Listen First Mode & Speed Selector */}
              <div className="imms-hibiki-bar" data-testid="immersion-hibiki-bar">
                <div className="imms-hibiki-group">
                  <button
                    type="button"
                    className="imms-hibiki-toggle"
                    aria-pressed={listenFirst}
                    data-testid="immersion-listen-first-toggle"
                    onClick={() => {
                      const next = !listenFirst;
                      setListenFirst(next);
                      setHibikiTextRevealed(false);
                      setHibikiOutcome(null);
                      if (next && pickedOption === null) {
                        setShowReading(false);
                        setShowEnglish(false);
                      } else {
                        seqRunIdRef.current += 1;
                        seqQueueRef.current = null;
                        setHibikiClipSpeaking(false);
                      }
                    }}
                  >
                    <Headphones size={14} />
                    <span>Listen First · 響</span>
                  </button>
                  <button
                    type="button"
                    className="imms-hibiki-speed"
                    aria-pressed={speechSpeed === 1}
                    data-testid="immersion-speed-1x"
                    onClick={() => setSpeechSpeed(1)}
                  >
                    1.0×
                  </button>
                  <button
                    type="button"
                    className="imms-hibiki-speed"
                    aria-pressed={speechSpeed === 1.15}
                    data-testid="immersion-speed-115x"
                    onClick={() => setSpeechSpeed(1.15)}
                  >
                    1.15×
                  </button>
                </div>
                <span className="lj-muted" style={{ fontSize: 11.5 }}>
                  {listenFirst
                    ? isAudioVeiled
                      ? 'Audio veiled for Hibiki credit'
                      : 'Transcript visible'
                    : 'Audio-first listening optional'}
                </span>
              </div>

              {/* Platform-Authentic Body with Per-Line Audio & Hover LexiconWordPopover */}
              <div
                className={`lj-imm-body ${activeItem.snippet.channel === 'line' ? 'lj-imm-line-thread' : ''}`}
              >
                {isAudioVeiled ? (
                  <div className="imms-hibiki-veil" data-testid="immersion-hibiki-veil">
                    <HibikiWaveformBar
                      speaking={hibikiClipSpeaking}
                      label={`Play spoken clip (${activeItem.snippet.lines.length} ${activeItem.snippet.lines.length === 1 ? 'line' : 'lines'})`}
                      speed={speechSpeed}
                      onToggleSpeed={handleToggleSpeechSpeed}
                      onPlay={handlePlaySequentialClip}
                      replayCount={hibikiReplayCount}
                    />
                    {hibikiPlaybackError && (
                      <div
                        role="alert"
                        data-testid="immersion-hibiki-playback-error"
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          border: '1px solid rgba(251, 191, 36, 0.4)',
                          background: 'rgba(245, 158, 11, 0.1)',
                          color: '#fef3c7',
                          fontSize: 12,
                        }}
                      >
                        {hibikiPlaybackError}
                      </div>
                    )}
                    <div className="imms-hibiki-veil-foot">
                      <span className="imms-hibiki-veil-hint">
                        {hibikiHeardAudio
                          ? 'Answer the comprehension check below while veiled to earn independent Hibiki 響 credit.'
                          : 'Press Play to hear the Japanese clip before answering.'}
                      </span>
                      <button
                        type="button"
                        className="imms-compact-btn"
                        data-testid="immersion-hibiki-reveal-btn"
                        onClick={() => {
                          setHibikiTextRevealed(true);
                        }}
                      >
                        <Eye size={13} />
                        <span>Reveal text (assisted)</span>
                      </button>
                    </div>
                  </div>
                ) : (
                activeItem.snippet.lines.map((line, li) => {
                  const tokens = tokenizeImmersionLine(
                    line.jp,
                    activeItem.snippet.highlights,
                    newTargetSet
                  );
                  const isSpeaking = speakingLineIdx === li;

                  const renderedText = (
                    <>
                      {line.speaker && activeItem.snippet.channel !== 'line' && (
                        <span className="lj-imm-speaker" lang="ja">
                          {sanitizeLivingCopy(line.speaker)}
                        </span>
                      )}
                      <p className="lj-imm-jp-line" lang="ja">
                        {tokens.map((tok, ti) =>
                          tok.isHighlight ? (
                            <ImmersionLexiconChip
                              key={ti}
                              surface={tok.text}
                              reading={tok.word?.reading}
                              save={save}
                              openCodex={openCodex}
                              testId={`immersion-word-${tok.text}`}
                              dataNew={tok.hasNewKanji ? 'true' : 'false'}
                              dataActive={inspected?.surface === tok.text ? 'true' : 'false'}
                              className="lj-imm-word-chip"
                              title={`Hover for Lexicon gloss, click to hear and inspect 「${tok.text}」`}
                              onClick={() => {
                                playSound('choiceSelect');
                                speakWordOrChar(tok.word?.reading ?? tok.text, false);
                                tapLookupCountRef.current += 1;
                                setInspected({
                                  surface: tok.text,
                                  word: tok.word,
                                  chars: indexChars(tok.text),
                                });
                              }}
                            >
                              {tok.text}
                            </ImmersionLexiconChip>
                          ) : (
                            <span key={ti}>{tok.text}</span>
                          )
                        )}
                      </p>
                      {showReading && (
                        <p className="lj-imm-reading" lang="ja">
                          {preserveKatakanaReading(line.jp, line.reading)}
                        </p>
                      )}
                      {showEnglish && <p className="lj-imm-en">{line.en}</p>}
                      {activeInlineEvidence && line.jp.includes(activeInlineEvidence) && (
                        <span
                          className="lj-imm-reading"
                          style={{ color: '#6ee7b7', fontSize: 11, fontWeight: 600 }}
                        >
                          ✓ Evidence line
                        </span>
                      )}
                    </>
                  );

                  const isInlineEvidenceLine =
                    Boolean(activeInlineEvidence) && line.jp.includes(activeInlineEvidence!);

                  if (activeItem.snippet.channel === 'line') {
                    return (
                      <div
                        key={li}
                        className="imms-bubble-card"
                        data-side={line.side ?? 'left'}
                        data-speaking={isSpeaking ? 'true' : undefined}
                        data-evidence-line={isInlineEvidenceLine ? 'true' : undefined}
                        style={
                          isInlineEvidenceLine
                            ? {
                                borderColor: 'rgba(52, 211, 153, 0.55)',
                                background: 'rgba(16, 185, 129, 0.08)',
                              }
                            : undefined
                        }
                      >
                        <div className="imms-bubble-top">
                          <div className="imms-bubble-sender">
                            {line.speaker && <span lang="ja">{sanitizeLivingCopy(line.speaker)}</span>}
                            {line.time && <span>{line.time}</span>}
                          </div>
                          <button
                            type="button"
                            data-sfx="custom"
                            data-testid={`immersion-line-audio-${li}`}
                            className="imms-line-audio-btn"
                            aria-label={`Play message ${li + 1}`}
                            title="Play this message"
                            onClick={() => handleSpeakLine(line.jp, li)}
                          >
                            <Volume2 size={14} />
                          </button>
                        </div>
                        {renderedText}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={li}
                      className="imms-line-row"
                      data-channel={activeItem.snippet.channel}
                      data-speaking={isSpeaking ? 'true' : undefined}
                      data-evidence-line={isInlineEvidenceLine ? 'true' : undefined}
                      style={
                        isInlineEvidenceLine
                          ? {
                              borderColor: 'rgba(52, 211, 153, 0.55)',
                              background: 'rgba(16, 185, 129, 0.08)',
                            }
                          : undefined
                      }
                    >
                      <div className="imms-line-content">{renderedText}</div>
                      <button
                        type="button"
                        data-sfx="custom"
                        data-testid={`immersion-line-audio-${li}`}
                        className="imms-line-audio-btn"
                        aria-label={`Play line ${li + 1}`}
                        title="Play this line aloud"
                        onClick={() => handleSpeakLine(line.jp, li)}
                      >
                        <Volume2 size={14} />
                      </button>
                    </div>
                  );
                })
                )}

                {!isAudioVeiled && activeItem.snippet.hashtags && activeItem.snippet.hashtags.length > 0 && (
                  <div className="lj-imm-hashtags" lang="ja">
                    {activeItem.snippet.hashtags.map((h) => (
                      <span key={h}>{h}</span>
                    ))}
                  </div>
                )}
              </div>

              {/* Playback, Scaffold & Batch Unknown Kanji Harvest Toolbar */}
              <div className="lj-inline lj-imm-toolbar">
                <Audio text={fullAudioText} label="Play Japanese" onPlay={() => {}} />
                <button
                  type="button"
                  aria-pressed={showReading}
                  data-testid="immersion-toggle-reading"
                  onClick={() => setShowReading((v) => !v)}
                >
                  {showReading ? <EyeOff size={15} /> : <Eye size={15} />}
                  {showReading ? 'Hide reading' : 'Show reading'}
                </button>
                <button
                  type="button"
                  aria-pressed={showEnglish}
                  data-testid="immersion-toggle-english"
                  onClick={() => setShowEnglish((v) => !v)}
                >
                  <Languages size={15} />
                  {showEnglish ? 'Hide English' : 'English (assisted)'}
                </button>
                {activeItem.newTargetKanji.length > 0 && (
                  <button
                    type="button"
                    className="imms-batch-btn"
                    data-testid="immersion-queue-unknowns-btn"
                    data-done={unqueuedUnknownKanji.length === 0 ? 'true' : undefined}
                    disabled={unqueuedUnknownKanji.length === 0}
                    onClick={handleQueueAllUnknowns}
                  >
                    {unqueuedUnknownKanji.length === 0 ? (
                      <>
                        <Check size={14} />
                        <span>All {activeItem.newTargetKanji.length} +1 Kanji Queued</span>
                      </>
                    ) : (
                      <>
                        <Plus size={14} />
                        <span>Queue All {unqueuedUnknownKanji.length} Unknown Kanji</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Inline Micro-Gloss Word Inspector */}
              {inspected && (
                <div className="imms-inspector" data-testid="immersion-word-inspector">
                  <div className="lj-imm-inspector-head">
                    <div>
                      <strong lang="ja">{inspected.surface}</strong>
                      {inspected.word && (
                        <>
                          <span className="lj-imm-inspector-kana" lang="ja">
                            {inspected.word.reading}
                          </span>
                          <span className="lj-muted">
                            {inspected.word.usage
                              ? `${inspected.word.usage.part} · ${inspected.word.usage.register}`
                              : inspected.word.domain}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className="imms-icon-mini"
                      aria-label="Close word inspector"
                      onClick={() => setInspected(null)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <p className="lj-imm-inspector-meaning">
                    {inspected.word
                      ? inspected.word.meaning
                      : inspected.chars
                          .map((c) => `${c}: ${KANJI_BY_CHAR[c]?.meaning ?? ''}`)
                          .join(' · ')}
                  </p>
                  <div style={{ marginBottom: 4 }}>
                    <PitchAccentBadge
                      word={inspected.surface}
                      reading={inspected.word?.reading ?? inspected.surface}
                      compact
                    />
                  </div>
                  {inspected.word?.usage?.frame && (
                    <p className="lj-frame" lang="ja">
                      {inspected.word.usage.frame}
                    </p>
                  )}
                  <div className="lj-inline" style={{ margin: 0 }}>
                    <Audio
                      text={inspected.word?.reading ?? inspected.surface}
                      label={`Hear ${inspected.surface}`}
                      onPlay={() => {}}
                    />
                    {(() => {
                      const entryId = normalizeFieldArchiveId(inspected.surface);
                      const inArchive = Boolean(
                        save.fieldArchive?.entries.some((e) => e.id === entryId)
                      );
                      const contextLine =
                        activeItem.snippet.lines.find((l) => l.jp.includes(inspected.surface)) ??
                        activeItem.snippet.lines[0];
                      return (
                        <button
                          type="button"
                          data-testid="immersion-harvest-word-btn"
                          className={inArchive ? 'is-harvested' : ''}
                          disabled={inArchive}
                          onClick={() => {
                            playSound('kanjiAcquainted');
                            update((prev) =>
                              harvestWordIntoFieldArchive(prev, {
                                surface: inspected.surface,
                                reading: inspected.word?.reading,
                                meaning: inspected.word?.meaning,
                                sourceSentence: contextLine?.jp,
                                sourceSentenceEn: contextLine?.en,
                                channel: activeItem.snippet.channel,
                              })
                            );
                          }}
                        >
                          <Feather size={14} />
                          {inArchive ? 'In Field Archive ✓' : '+ Collect to Field Archive'}
                        </button>
                      );
                    })()}
                    {inspected.chars.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleCharsInFocus(inspected.chars)}
                      >
                        <Bookmark size={14} />
                        {inspected.chars.every((c) => focusSet.has(c))
                          ? 'In Recall Set'
                          : `Add ${inspected.chars.join('')} to Recall Set`}
                      </button>
                    )}
                    {inspected.chars[0] && (
                      <>
                        <button
                          type="button"
                          onClick={() => openCodex(inspected.chars[0])}
                        >
                          Open Codex ({inspected.chars[0]})
                        </button>
                        {(() => {
                          const targetChar = inspected.chars[0];
                          const noteText = `${inspected.surface}${
                            inspected.word?.reading && inspected.word.reading !== inspected.surface
                              ? ` (${inspected.word.reading})`
                              : ''
                          }: ${
                            inspected.word?.meaning ??
                            KANJI_BY_CHAR[targetChar]?.meaning ??
                            activeItem.snippet.title
                          }. Heard in ${activeItem.snippet.title} (${activeItem.snippet.channel}).`;
                          const isSaved = (save.savedAiriNotes ?? []).some(
                            (n) => n.char === targetChar && n.text.trim() === noteText.trim()
                          );
                          return (
                            <button
                              type="button"
                              data-testid="immersion-bookmark-note-btn"
                              onClick={() =>
                                update((prev) =>
                                  toggleSavedAiriNote(prev, {
                                    char: targetChar,
                                    meaning:
                                      KANJI_BY_CHAR[targetChar]?.meaning ??
                                      activeItem.snippet.title,
                                    kind: 'living_note',
                                    jpLead: `「${inspected.surface}」`,
                                    text: noteText,
                                    sourceLabel: `i+1 ${activeItem.snippet.channel} · ${activeItem.snippet.title}`,
                                  })
                                )
                              }
                            >
                              <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                              {isSaved ? 'Saved to Codex' : 'Save Note'}
                            </button>
                          );
                        })()}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* JP-First Multi-Question Comprehension Check (falls back to legacy 1-Q if unupgraded) */}
              <div className="lj-imm-quiz" data-testid="immersion-inline-quiz">
                {activeInlineQ ? (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div className="lj-kicker">
                        Comprehension ({Object.keys(inlineQAnswers).length}/{inlineQuestions.length}){' '}
                        · {IMMERSION_QUESTION_KIND_META[activeInlineQ.kind].jpLabel}{' '}
                        {IMMERSION_QUESTION_KIND_META[activeInlineQ.kind].label}
                      </div>
                      <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                        {inlineQuestions.map((q, idx) => {
                          const st = inlineQAnswers[q.id];
                          return (
                            <button
                              key={q.id}
                              type="button"
                              aria-pressed={idx === inlineQIdx}
                              onClick={() => {
                                setInlineQIdx(idx);
                                setInlineTypedDraft('');
                              }}
                              style={{
                                minHeight: 28,
                                minWidth: 28,
                                padding: '2px 8px',
                                fontSize: 12,
                                borderRadius: 8,
                                borderColor: st?.correct
                                  ? 'rgba(52,211,153,0.6)'
                                  : st
                                    ? 'rgba(244,63,94,0.6)'
                                    : undefined,
                              }}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          className="imms-compact-btn"
                          onClick={() => setFullReaderOpen(true)}
                        >
                          <BookOpen size={12} />
                          <span>Open Full Reader</span>
                        </button>
                      </div>
                    </div>

                    <h3 lang="ja">{sanitizeLivingCopy(activeInlineQ.promptJp)}</h3>
                    {showReading && activeInlineQ.promptReading && (
                      <p className="lj-imm-reading" lang="ja" style={{ marginTop: -4 }}>
                        {activeInlineQ.promptReading}
                      </p>
                    )}
                    {showEnglish && (
                      <p className="lj-muted" style={{ fontSize: 12.5, marginTop: -2 }}>
                        {activeInlineQ.promptEn}
                      </p>
                    )}

                    {activeInlineQ.format === 'mcq_jp' && activeInlineQ.optionsJp ? (
                      <div className="lj-imm-options">
                        {activeInlineQ.optionsJp.map((optJp, oi) => {
                          const isPicked = activeInlineQState?.pickedIdx === oi;
                          const isRight = oi === activeInlineQ.correctIndex;
                          const stateAttr = !activeInlineQState
                            ? undefined
                            : isRight
                              ? 'correct'
                              : isPicked
                                ? 'wrong'
                                : 'dim';
                          return (
                            <button
                              key={oi}
                              type="button"
                              lang="ja"
                              data-testid={`immersion-opt-${oi}`}
                              data-state={stateAttr}
                              disabled={Boolean(activeInlineQState)}
                              onClick={() => handlePickInlineMcq(oi)}
                            >
                              {activeInlineQState && isRight && <CheckCircle2 size={16} />}
                              <div style={{ textAlign: 'left' }}>
                                <div>{sanitizeLivingCopy(optJp)}</div>
                                {showReading && activeInlineQ.optionsReading?.[oi] && (
                                  <div style={{ fontSize: 11, color: '#a5b4fc', marginTop: 2 }}>
                                    {activeInlineQ.optionsReading[oi]}
                                  </div>
                                )}
                                {showEnglish && activeInlineQ.optionsEn?.[oi] && (
                                  <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
                                    {activeInlineQ.optionsEn[oi]}
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <textarea
                          value={inlineTypedDraft}
                          disabled={Boolean(activeInlineQState)}
                          onChange={(e) => setInlineTypedDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (
                              (e.key === 'Enter' && !e.shiftKey) ||
                              (e.key === 'Enter' && (e.ctrlKey || e.metaKey))
                            ) {
                              e.preventDefault();
                              handleSubmitInlineTyped();
                            }
                          }}
                          rows={2}
                          placeholder="日本語で短く答えてみよう... (Enter で確認)"
                          lang="ja"
                          style={{
                            width: '100%',
                            borderRadius: 12,
                            background: '#050507',
                            border: '1px solid rgba(255,255,255,0.14)',
                            padding: '10px 12px',
                            color: '#f8fafc',
                            fontSize: 14,
                            outline: 'none',
                          }}
                        />
                        {!activeInlineQState && (
                          <div className="lj-inline" style={{ margin: 0 }}>
                            <button
                              type="button"
                              className="lj-primary"
                              onClick={handleSubmitInlineTyped}
                            >
                              Check Answer
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {activeInlineQState && (
                      <div className="lj-result" role="status" data-testid="immersion-quiz-result">
                        {hibikiOutcome && (
                          <div
                            className="imms-hibiki-chip"
                            data-testid="immersion-hibiki-outcome-chip"
                            data-state={
                              hibikiOutcome.credited
                                ? 'credited'
                                : hibikiOutcome.assisted
                                  ? 'assisted'
                                  : 'failed'
                            }
                          >
                            <Headphones size={12} />
                            <span>{hibikiOutcome.badgeLabel}</span>
                          </div>
                        )}
                        <strong>
                          {activeInlineQState.correct
                            ? showEnglish || showReading || (listenFirst && hibikiOutcome?.assisted)
                              ? 'Understood · Assisted'
                              : 'Understood · Unaided'
                            : 'Check the Japanese line again'}
                        </strong>
                        <p lang="ja">{sanitizeLivingCopy(activeInlineQState.feedbackJp)}</p>
                        <p className="lj-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                          {sanitizeLivingCopy(activeInlineQState.feedbackEn)}
                        </p>
                        <div className="lj-inline" style={{ margin: '10px 0 0' }}>
                          {!activeInlineQState.correct && (
                            <button
                              type="button"
                              onClick={() => {
                                setInlineQAnswers((prev) => {
                                  const next = { ...prev };
                                  delete next[activeInlineQ.id];
                                  return next;
                                });
                                setInlineTypedDraft('');
                                setHibikiOutcome(null);
                              }}
                            >
                              Try again
                            </button>
                          )}
                          {inlineQIdx < inlineQuestions.length - 1 ? (
                            <button
                              type="button"
                              className="lj-primary"
                              onClick={() => {
                                setInlineQIdx((i) => i + 1);
                                setInlineTypedDraft('');
                              }}
                            >
                              <span>Next question ({inlineQIdx + 2}/{inlineQuestions.length})</span>
                              <ArrowRight size={15} />
                            </button>
                          ) : activeItem.encounter?.conversationTransfer ? (
                            <button
                              type="button"
                              className="lj-primary"
                              onClick={() => setFullReaderOpen(true)}
                            >
                              <span>Conversation Transfer in Reader</span>
                              <ArrowRight size={15} />
                            </button>
                          ) : nextSnippet ? (
                            <button
                              type="button"
                              className="lj-primary"
                              data-testid="immersion-next-snippet-btn"
                              onClick={() => selectSnippet(nextSnippet.snippet, true)}
                            >
                              <span>Next encounter: {nextSnippet.snippet.title}</span>
                              <ArrowRight size={15} />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="lj-kicker">
                      Comprehension Check{' '}
                      {activeItem.completed ? '· Logged' : '· Evidence recorded'}
                    </div>
                    <h3>{sanitizeLivingCopy(activeItem.snippet.question.prompt)}</h3>
                    <div className="lj-imm-options">
                      {shuffledOptions.map(({ text: opt, origIndex: oi }, displayIdx) => {
                        const isPicked = pickedOption === oi;
                        const isRight = oi === activeItem.snippet.question.correctIndex;
                        const stateAttr =
                          pickedOption === null
                            ? undefined
                            : isRight
                              ? 'correct'
                              : isPicked
                                ? 'wrong'
                                : 'dim';
                        return (
                          <button
                            key={oi}
                            type="button"
                            data-testid={`immersion-opt-${displayIdx}`}
                            data-state={stateAttr}
                            disabled={pickedOption !== null}
                            onClick={() => handleSelectOption(oi)}
                          >
                            {pickedOption !== null && isRight && <CheckCircle2 size={16} />}
                            <span>{sanitizeLivingCopy(opt)}</span>
                          </button>
                        );
                      })}
                    </div>
                    {pickedOption !== null && (
                      <div className="lj-result" role="status" data-testid="immersion-quiz-result">
                        {hibikiOutcome && (
                          <div
                            className="imms-hibiki-chip"
                            data-testid="immersion-hibiki-outcome-chip"
                            data-state={
                              hibikiOutcome.credited
                                ? 'credited'
                                : hibikiOutcome.assisted
                                  ? 'assisted'
                                  : 'failed'
                            }
                          >
                            <Headphones size={12} />
                            <span>{hibikiOutcome.badgeLabel}</span>
                          </div>
                        )}
                        <strong>
                          {activeCorrect
                            ? showEnglish || showReading || (listenFirst && hibikiOutcome?.assisted)
                              ? 'Understood · Assisted'
                              : 'Understood · Unaided'
                            : 'Check the Japanese line again'}
                        </strong>
                        <p>{sanitizeLivingCopy(activeItem.snippet.question.explanation)}</p>
                        {hibikiOutcome && (
                          <p className="lj-muted" style={{ fontSize: 12, marginTop: 4 }}>
                            {hibikiOutcome.detailText}
                          </p>
                        )}
                        <div className="lj-inline" style={{ margin: '10px 0 0' }}>
                          {!activeCorrect && (
                            <button
                              type="button"
                              onClick={() => {
                                setPickedOption(null);
                                setHibikiOutcome(null);
                              }}
                            >
                              Try again
                            </button>
                          )}
                          {activeCorrect && nextSnippet && (
                            <button
                              type="button"
                              className="lj-primary"
                              data-testid="immersion-next-snippet-btn"
                              onClick={() => selectSnippet(nextSnippet.snippet, true)}
                            >
                              <span>Next encounter: {nextSnippet.snippet.title}</span>
                              <ArrowRight size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Target +1 Kanji Collect Strip */}
              {activeItem.newTargetKanji.length > 0 && (
                <div className="lj-collect">
                  <small>
                    New +1 kanji in this snippet; tap any character to toggle in your recall set:
                  </small>
                  <FocusRow save={save} update={pinningUpdate} chars={activeItem.newTargetKanji.slice(0, 12)} />
                </div>
              )}
            </SpotlightGlowCard>

            {/* Rich Pitch-Black Right Sidebar Underneath AI.RI (Zero Empty Void!) */}
            <aside className="imms-right-rail" data-testid="immersion-right-rail">
              {/* 1. Sticky AI.RI Immersion Companion */}
              <Coach
                {...{ save, update }}
                badge={`i+1 · ${activeItem.knownPct}% known`}
                repeatSpeechJp={fullAudioText}
                state={
                  activeCorrect === true
                    ? 'match'
                    : activeCorrect === false
                      ? 'correct'
                      : lastHarvestedCount > 0 || inspected
                        ? 'study'
                        : 'guide'
                }
                seed={activeItem.snippet.id.length + lastHarvestedCount}
              >
                {lastHarvestedCount > 0
                  ? `Queued ${lastHarvestedCount} new +1 kanji straight into your Recall Set. Re-read the line aloud once to anchor each character in real context.`
                  : activeCorrect === true
                    ? showEnglish || showReading
                      ? 'Good comprehension with scaffolds. Next pass, try reading the Japanese lines first before revealing English.'
                      : 'Clean unaided read. Real Japanese clicks faster when you parse whole chunks instead of translating word by word.'
                    : activeCorrect === false
                      ? 'Re-read the highlighted words before looking at English. Hover any cyan chip for an instant Lexicon gloss or click to hear it.'
                      : inspected
                        ? `Inspecting 「${inspected.surface}」. Hear it once, notice how it fits the sentence rhythm, and queue its kanji if it is new.`
                        : activeItem.fitBand === 'sweet_spot'
                          ? `Right inside your i+1 sweet spot: ${activeItem.knownPct}% familiar with ${activeItem.newTargetKanji.length} fresh kanji to absorb naturally. Hover any highlighted chip for an instant gloss.`
                          : activeItem.fitBand === 'comfort'
                            ? 'Every kanji here is already in your memory. Try reading at natural speed with audio and zero English scaffolds.'
                            : `Stretch encounter with ${activeItem.newTargetKanji.length} unfamiliar kanji. Use the +1 Radar below to hear terms and queue new kanji into Recall as you read.`}
              </Coach>

              {/* 2. Live RetentionSemicircleGauge (Snippet Fit vs Feed Cleared) */}
              <SpotlightGlowCard
                glowColor={activeVisual.glow}
                intensity="subtle"
                padding="md"
                radius={18}
                className="imms-gauge-card"
              >
                <RetentionSemicircleGauge
                  value={gaugeMode === 'snippet' ? activeItem.knownPct : overallReadPct}
                  kicker="i+1 TELEMETRY"
                  title={gaugeMode === 'snippet' ? 'Active Snippet Fit' : 'Immersion Feed Cleared'}
                  subtitle={
                    gaugeMode === 'snippet'
                      ? `${activeItem.snippet.title}`
                      : `${stats.unaided} unaided completions logged`
                  }
                  statusLabel={
                    gaugeMode === 'snippet'
                      ? activeItem.fitBand === 'sweet_spot'
                        ? 'Sweet Spot'
                        : activeItem.fitBand === 'comfort'
                          ? 'Fluency'
                          : 'Stretch'
                      : `${stats.read}/${stats.total}`
                  }
                  activeModeId={gaugeMode}
                  onModeChange={(id) => setGaugeMode(id === 'feed' ? 'feed' : 'snippet')}
                  modes={[
                    {
                      id: 'snippet',
                      label: 'Snippet Fit',
                      value: activeItem.knownPct,
                      footnote: `${activeItem.knownKanji.length}/${activeItem.allKanji.length} known · +${activeItem.newTargetKanji.length} new`,
                    },
                    {
                      id: 'feed',
                      label: 'Feed Cleared',
                      value: overallReadPct,
                      footnote: `${stats.read}/${stats.total} read · ${stats.unaidedPct}% unaided`,
                    },
                  ]}
                  accentColor={activeChannelMeta.accentHex}
                  accentColorEnd="#a855f7"
                  data-testid="immersion-fit-gauge"
                />
              </SpotlightGlowCard>

              {/* 3. Interactive +1 Vocabulary & Kanji Radar */}
              <SpotlightGlowCard
                glowColor={activeVisual.glow}
                intensity="subtle"
                padding="md"
                radius={18}
                className="imms-radar-card"
                data-testid="immersion-vocab-radar"
              >
                <div className="imms-radar-head">
                  <div>
                    <span className="lj-kicker">+1 RADAR · 語彙レーダー</span>
                    <h3>Vocabulary &amp; Kanji Radar</h3>
                  </div>
                  {unqueuedUnknownKanji.length > 0 && (
                    <button
                      type="button"
                      className="imms-compact-btn"
                      data-testid="immersion-radar-queue-all"
                      onClick={handleQueueAllUnknowns}
                    >
                      <Layers size={12} />
                      <span>+{unqueuedUnknownKanji.length} Recall</span>
                    </button>
                  )}
                </div>

                <SegmentedPillTabs
                  items={[
                    {
                      id: 'kanji',
                      label: activeItem.newTargetKanji.length > 0 ? '+1 Kanji' : 'Snippet Kanji',
                      badge: radarKanjiList.length,
                      testId: 'immersion-radar-tab-kanji',
                    },
                    {
                      id: 'terms',
                      label: 'Key Expressions',
                      badge: radarKeyTerms.length,
                      testId: 'immersion-radar-tab-terms',
                    },
                  ]}
                  value={radarTab}
                  onChange={setRadarTab}
                  ariaLabel="Vocabulary radar view"
                  size="sm"
                  variant="ink"
                  fullWidth
                />

                {radarTab === 'kanji' ? (
                  radarKanjiList.length === 0 ? (
                    <div className="imms-radar-empty" style={{ marginTop: 10 }}>
                      This snippet uses pure kana. Switch to Key Expressions to study modern phrasing.
                    </div>
                  ) : (
                    <div className="imms-radar-list">
                      {activeItem.newTargetKanji.length === 0 && (
                        <div className="imms-radar-empty">
                          All {activeItem.knownKanji.length} kanji in this snippet are already familiar. Tap any glyph to hear or review.
                        </div>
                      )}
                      {radarKanjiList.map((item) => {
                        const inFocus = focusSet.has(item.char);
                        return (
                          <div key={item.char} className="imms-radar-row">
                            <div className="imms-radar-row-main">
                              <ImmersionLexiconChip
                                surface={item.char}
                                reading={item.primaryReading}
                                save={save}
                                openCodex={openCodex}
                                className="imms-radar-glyph"
                                dataNew={item.isNew ? 'true' : 'false'}
                                testId={`immersion-radar-kanji-${item.char}`}
                                title={`Hover for Lexicon card, click to hear 「${item.char}」`}
                                onClick={() => {
                                  playSound('choiceSelect');
                                  speakWordOrChar(item.primaryReading || item.char, false);
                                }}
                              >
                                <span lang="ja">{item.char}</span>
                              </ImmersionLexiconChip>
                              <div className="imms-radar-info">
                                <span className="imms-radar-meaning">{item.meaning}</span>
                                <span className="imms-radar-sub" lang="ja">
                                  {item.primaryReading ? `${item.primaryReading} · ` : ''}
                                  {item.jlpt} · Stage {item.stage}
                                </span>
                              </div>
                            </div>
                            <div className="imms-radar-actions">
                              <button
                                type="button"
                                className="imms-recall-pill"
                                aria-pressed={inFocus}
                                data-testid={`immersion-radar-recall-${item.char}`}
                                onClick={() => {
                                  playSound(inFocus ? 'choiceSelect' : 'kanjiAcquainted');
                                  toggleCharsInFocus([item.char]);
                                }}
                              >
                                {inFocus ? 'Queued ✓' : '+ Recall'}
                              </button>
                              <button
                                type="button"
                                className="imms-icon-mini"
                                title={`Open ${item.char} in Codex`}
                                aria-label={`Open ${item.char} in Codex`}
                                onClick={() => openCodex(item.char)}
                              >
                                <BookOpen size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : radarKeyTerms.length === 0 ? (
                  <div className="imms-radar-empty" style={{ marginTop: 10 }}>
                    No highlighted expressions on this snippet.
                  </div>
                ) : (
                  <div className="imms-radar-list">
                    {radarKeyTerms.map((term) => {
                      const allQueued = term.chars.length > 0 && term.chars.every((c) => focusSet.has(c));
                      return (
                        <div key={term.surface} className="imms-radar-row">
                          <div className="imms-radar-row-main">
                            <ImmersionLexiconChip
                              surface={term.surface}
                              reading={term.reading}
                              save={save}
                              openCodex={openCodex}
                              className="imms-radar-term-btn"
                              testId={`immersion-radar-term-${term.surface}`}
                              title={`Hover for Lexicon card, click to hear and inspect 「${term.surface}」`}
                              onClick={() => {
                                playSound('choiceSelect');
                                speakWordOrChar(term.reading || term.surface, false);
                                tapLookupCountRef.current += 1;
                                setInspected({
                                  surface: term.surface,
                                  word: term.word,
                                  chars: term.chars,
                                });
                              }}
                            >
                              <span lang="ja">{term.surface}</span>
                            </ImmersionLexiconChip>
                            <div className="imms-radar-info">
                              <span className="imms-radar-meaning">{term.meaning || term.surface}</span>
                              {term.reading && term.reading !== term.surface && (
                                <span className="imms-radar-sub" lang="ja">
                                  {term.reading}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="imms-radar-actions">
                            <button
                              type="button"
                              data-sfx="custom"
                              className="imms-icon-mini"
                              aria-label={`Pronounce ${term.surface}`}
                              title={`Pronounce ${term.surface}`}
                              onClick={() => speakWordOrChar(term.reading || term.surface, false)}
                            >
                              <Volume2 size={13} />
                            </button>
                            {term.chars.length > 0 && (
                              <button
                                type="button"
                                className="imms-recall-pill"
                                aria-pressed={allQueued}
                                onClick={() => {
                                  playSound(allQueued ? 'choiceSelect' : 'kanjiAcquainted');
                                  toggleCharsInFocus(term.chars);
                                }}
                              >
                                {allQueued ? 'Queued ✓' : '+ Recall'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </SpotlightGlowCard>
            </aside>
          </div>
        </div>
      )}

      {fullReaderOpen && activeItem?.encounter && (
        <LivingImmersionReader
          encounter={activeItem.encounter}
          calibration={activeItem}
          save={save}
          update={update}
          openCodex={openCodex}
          onClose={() => setFullReaderOpen(false)}
          onNextEncounter={
            nextSnippet
              ? () => {
                  selectSnippet(nextSnippet.snippet, false);
                }
              : undefined
          }
          onLaunchRoute={onLaunchRoute}
          onOpenGrammarTab={onOpenGrammarTab}
        />
      )}
    </div>
  );
}
