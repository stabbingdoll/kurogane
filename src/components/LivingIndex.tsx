import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FolderKanban,
  Grid2x2,
  Headphones,
  HelpCircle,
  Layers,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  KANJI_BY_CHAR,
  KANJI_BY_STAGE,
  STAGE_METADATA,
  STAGE_ORDER,
} from '../data/kanjiCatalog';
import { type Route } from '../data/livingPlans';
import {
  focusKanji,
  interval,
  noteWordViews,
  progressFor,
  recordWord,
} from '../engine/livingJapanese';
import {
  ambiguous,
  catalog,
  kanjiRoutes,
  kanjiWords,
  makeDeck,
  searchKanji,
  searchWords,
  wordBank,
  wordMatches,
  type Word,
} from '../engine/livingIndex';
import {
  buildHibikiIsolatedVocabDrill,
  classifyHibikiListeningOutcome,
  describeHibikiPlaybackFailure,
  recordHibikiListeningOutcome,
  type HibikiIsolatedVocabQuestion,
  type HibikiOutcomeClassification,
} from '../engine/hibikiListeningEngine';
import { inspectJapaneseWord } from '../engine/lexiconInspector';
import { getSensesForSurface } from '../engine/livingSenseEngine';
import { LIVING_SENSE_LEXICON } from '../data/livingSenseLexicon';
import { LivingSenseStudio } from './LivingSenseStudio';
import { playSound } from '../engine/soundEngine';
import { COGNITIVE_STATES, decodeKanjiViterbi } from '../engine/viterbiCognitiveEngine';
import { resolveActiveKanjiStability } from '../engine/learningLedger';
import type { KanjiEntry, KanjiProgress, PlayerSaveData, StageNumber } from '../types/kanji';
import {
  applyHiraganaModifier,
  cleanReading,
  kanaToRomaji,
  katakanaToHiragana,
} from '../utils/japanese';
import { speakAiriVoice, speakJapanese, stopJapaneseSpeech, subscribeJapaneseSpeechState } from '../utils/japaneseSpeech';
import { HiraganaKeyboard } from './HiraganaKeyboard';
import { Audio, Coach, formatPartnerRole, speakLivingOutcome, type LivingProps } from './LivingCompanion';
import { GlassFolderCard, type ArtPreset, type FolderFile } from './ui/GlassFolderCard';
import { HibikiWaveformBar } from './ui/HibikiWaveformBar';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import {
  OdometerCounter,
  RetentionSemicircleGauge,
  SegmentedPillTabs,
  type SegmentedPillTabItem,
} from './ui/LivingBentoWidgets';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';

// Scoped pitch-black obsidian stylesheet for the Kanji & Lexicon Intelligence Hub.
// Inherits LivingDesignStudio CSS tokens (--lj-surface-1, --lj-surface-2, --lj-hairline, etc.)
// with pure pitch-black fallbacks and full [data-theme="light"] legibility.
const LIVING_INDEX_STYLES = `
.lj-kidx-shell {
  display: grid;
  gap: 16px;
  color: var(--fg);
}

.lj-kidx-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
}

.lj-kidx-header h1 {
  margin: 4px 0 4px;
  font-size: clamp(26px, 2.8vw, 36px);
  letter-spacing: -0.03em;
}

.lj-kidx-telemetry {
  display: grid;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--lj-radius, 16px);
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-kidx-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.lj-kidx-kpi {
  padding: 11px 13px;
  border-radius: calc(var(--lj-radius, 16px) - 4px);
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  display: grid;
  gap: 3px;
  min-width: 0;
}

.lj-kidx-kpi-label {
  font: 700 10px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--sub);
}

.lj-kidx-kpi-val {
  font-size: clamp(20px, 2vw, 26px);
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--fg);
  line-height: 1.15;
}

.lj-kidx-kpi-sub {
  font-size: 11.5px;
  color: var(--sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 7-Stage GlassFolder Dossier Shelf */
.lj-kidx-shelf {
  padding: 16px 18px 14px;
  border-radius: var(--lj-radius, 16px);
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-kidx-shelf-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.lj-kidx-shelf-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
}

.lj-kidx-shelf-title-row h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.lj-kidx-shelf-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lj-kidx-folder-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 44px 16px;
  align-items: end;
  padding: 68px 4px 10px;
  transition: padding-top 0.34s cubic-bezier(0.22, 1, 0.36, 1), row-gap 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.lj-kidx-folder-grid[data-has-open="true"] {
  padding-top: 108px;
  row-gap: 96px;
}

.lj-kidx-folder-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  z-index: 1;
}

.lj-kidx-folder-cell:hover,
.lj-kidx-folder-cell:focus-within {
  z-index: 25;
}

.lj-kidx-folder-cell[data-open="true"] {
  z-index: 40;
}

/* Reverse Recall Command Dock */
.lj-kidx-recall-body {
  display: grid;
  gap: 12px;
}

.lj-kidx-recall-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.lj-kidx-recall-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 240px;
}

.lj-kidx-recall-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.16));
  color: var(--mint);
  font: 700 12px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
}

.lj-kidx-queue-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.lj-kidx-queue-chip {
  display: inline-flex;
  align-items: center;
  border-radius: 9px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  overflow: hidden;
}

.lj-kidx-queue-chip[data-active="true"] {
  border-color: var(--mint);
  background: var(--lj-surface-3, #17171b);
}

.lj-screen button.lj-kidx-queue-char {
  min-height: 28px;
  padding: 2px 7px;
  border: none;
  border-radius: 0;
  background: transparent;
  color: var(--fg);
  font-size: 14px;
  font-weight: 600;
}

.lj-screen button.lj-kidx-queue-rm {
  min-height: 28px;
  padding: 2px 5px;
  border: none;
  border-left: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  border-radius: 0;
  background: transparent;
  color: var(--sub);
}

.lj-screen button.lj-kidx-queue-rm:hover {
  color: #fb7185;
  background: rgba(251, 113, 133, 0.1);
}

.lj-kidx-recall-flux {
  width: 220px;
  max-width: 100%;
  flex-shrink: 0;
}

.lj-kidx-recall-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-kidx-curate-group,
.lj-kidx-launch-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lj-screen button.lj-kidx-smart-btn {
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.16));
  color: var(--fg);
}

.lj-screen button.lj-kidx-smart-btn:not(:disabled):hover {
  background: var(--lj-surface-3, #17171b);
  border-color: var(--mint);
  color: var(--mint);
}

.lj-screen button.lj-kidx-hibiki-toggle {
  min-height: 36px;
  padding: 6px 13px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  background: var(--lj-surface-2, #111114);
  border: 1px solid rgba(34, 211, 238, 0.28);
  color: #a5f3fc;
}

.lj-screen button.lj-kidx-hibiki-toggle[aria-pressed="true"] {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.28), rgba(253, 230, 138, 0.14));
  border-color: #22d3ee;
  color: #ecfeff;
  box-shadow: 0 0 18px rgba(6, 182, 212, 0.24);
}

.lj-kidx-hibiki-choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

@media (max-width: 680px) {
  .lj-kidx-hibiki-choices {
    grid-template-columns: 1fr;
  }
}

.lj-screen button.lj-kidx-hibiki-choice {
  justify-content: flex-start;
  text-align: left;
  min-height: 52px;
  padding: 11px 14px;
  border-radius: 13px;
  background: #0d0d10;
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: var(--fg);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
}

.lj-screen button.lj-kidx-hibiki-choice:not(:disabled):hover {
  border-color: #22d3ee;
  background: rgba(6, 182, 212, 0.1);
}

.lj-screen button.lj-kidx-hibiki-choice[data-state="correct"] {
  border-color: #22d3ee;
  background: rgba(6, 182, 212, 0.2);
  color: #ecfeff;
}

.lj-screen button.lj-kidx-hibiki-choice[data-state="wrong"] {
  border-color: #fb7185;
  background: rgba(251, 113, 133, 0.18);
  color: #ffe4e6;
}

.lj-screen button.lj-kidx-hibiki-choice[data-state="dim"] {
  opacity: 0.48;
}

.lj-kidx-hibiki-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  margin-bottom: 8px;
  border: 1px solid rgba(34, 211, 238, 0.4);
  background: rgba(6, 182, 212, 0.14);
  color: #a5f3fc;
}

.lj-kidx-hibiki-chip[data-state="assisted"] {
  border-color: rgba(253, 230, 138, 0.42);
  background: rgba(253, 230, 138, 0.12);
  color: #fde68a;
}

.lj-kidx-hibiki-chip[data-state="failed"] {
  border-color: rgba(251, 113, 133, 0.45);
  background: rgba(251, 113, 133, 0.14);
  color: #fda4af;
}

.lj-screen button.lj-kidx-pill-btn {
  min-height: 32px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--sub);
}

.lj-screen button.lj-kidx-pill-btn[aria-pressed="true"],
.lj-screen button.lj-kidx-pill-btn:not(:disabled):hover {
  background: var(--lj-surface-3, #17171b);
  border-color: var(--mint);
  color: var(--mint);
}

/* Main Workspace */
.lj-kidx-workspace {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(370px, 5fr);
  gap: 16px;
  align-items: start;
}

.lj-kidx-workspace > * {
  min-width: 0;
}

.lj-kidx-browser-body {
  display: grid;
  gap: 12px;
}

.lj-kidx-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.lj-kidx-search-icon {
  position: absolute;
  left: 14px;
  color: var(--sub);
  pointer-events: none;
}

.lj-screen .lj-kidx-search-wrap input {
  margin-top: 0;
  padding: 11px 38px 11px 42px;
  font-size: 15px;
  border-radius: 12px;
  background: var(--lj-pitch-bg, #050506);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
  color: var(--fg);
}

.lj-screen button.lj-kidx-search-clear {
  position: absolute;
  right: 8px;
  min-height: 28px;
  width: 28px;
  padding: 0;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--sub);
}

.lj-kidx-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.lj-kidx-subbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lj-kidx-stage-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font: 600 11.5px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.16));
  color: var(--fg);
}

.lj-kidx-stage-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

/* Pitch-Black Kanji Tiles */
.lj-kidx-tiles {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.lj-screen button.lj-kidx-tile {
  position: relative;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 10px 4px 8px;
  min-height: 76px;
  border-radius: 13px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--fg);
  overflow: hidden;
  transition: transform 0.14s ease, border-color 0.16s ease, background 0.16s ease;
}

.lj-screen button.lj-kidx-tile:hover {
  transform: translateY(-1px);
  background: var(--lj-surface-3, #17171b);
  border-color: var(--lj-hairline-strong, rgba(255, 255, 255, 0.22));
  color: var(--fg);
}

.lj-screen button.lj-kidx-tile[aria-pressed="true"] {
  background: color-mix(in srgb, var(--mint) 11%, var(--lj-surface-2, #111114));
  border-color: color-mix(in srgb, var(--mint) 55%, transparent);
  color: var(--fg);
}

.lj-screen button.lj-kidx-tile[data-inspecting="true"] {
  box-shadow: 0 0 0 1.5px var(--mint);
  border-color: var(--mint);
}

.lj-kidx-tile-glyph {
  font-size: calc(27px * var(--jp));
  font-weight: 500;
  line-height: 1.15;
}

.lj-kidx-tile-gloss {
  font-size: 11px;
  color: var(--sub);
  max-width: 92%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 0;
}

.lj-kidx-tile-check {
  position: absolute;
  right: 5px;
  top: 5px;
  color: var(--mint);
}

.lj-kidx-tile-living {
  position: absolute;
  left: 5px;
  bottom: 5px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #34d399;
  opacity: 0.85;
}

.lj-kidx-tile-dot {
  position: absolute;
  left: 5px;
  top: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--mint);
}

.lj-kidx-tile-dot[data-status="mastered"] {
  background: var(--tag);
}

.lj-kidx-tile-dot[data-status="weak"] {
  background: #fb7185;
}

/* Upgraded Words View */
.lj-kidx-words {
  display: grid;
  gap: 10px;
}

.lj-kidx-word-card {
  display: grid;
  gap: 8px;
  padding: 13px 15px;
  border-radius: 14px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-kidx-word-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lj-kidx-word-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.lj-screen button.lj-kidx-word-token {
  min-height: 0;
  padding: 2px 6px;
  margin: -2px -6px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--fg);
  font-size: calc(21px * var(--jp));
  font-weight: 700;
  line-height: 1.3;
}

.lj-screen button.lj-kidx-word-token:hover {
  background: var(--lj-surface-3, #17171b);
  border-color: var(--lj-hairline-strong, rgba(255, 255, 255, 0.16));
  color: var(--mint);
}

.lj-kidx-word-reading {
  font-size: calc(14.5px * var(--jp));
  color: var(--mint);
}

.lj-kidx-word-romaji {
  font: 500 11.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--sub);
}

.lj-kidx-role-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.lj-kidx-role-chip {
  padding: 2px 8px;
  border-radius: 999px;
  font: 600 10.5px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--sub);
}

.lj-kidx-role-chip[data-tone="dialogue"] {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.3);
}

.lj-kidx-word-meaning {
  font-size: 14px;
  color: var(--fg);
}

.lj-kidx-word-frame {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  background: var(--lj-pitch-bg, #050506);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  font-size: calc(13.5px * var(--jp));
  color: var(--mint);
}

.lj-kidx-word-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

/* Right Column: Kanji Intelligence Dossier + Non-Clipped AI.RI */
.lj-kidx-right-col {
  display: grid;
  gap: 16px;
  align-content: start;
  overflow: visible;
}

.lj-kidx-dossier-body {
  display: grid;
  gap: 14px;
}

.lj-kidx-dossier-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.lj-kidx-meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  font: 700 10.5px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.05em;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--sub);
}

.lj-kidx-hero {
  display: flex;
  align-items: center;
  gap: 16px;
}

.lj-screen button.lj-kidx-glyph-box {
  position: relative;
  flex-shrink: 0;
  width: 92px;
  height: 92px;
  min-height: 92px;
  padding: 0;
  border-radius: 18px;
  background: var(--lj-pitch-bg, #050506);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.16));
  color: var(--fg);
  display: grid;
  place-items: center;
}

.lj-screen button.lj-kidx-glyph-box:hover {
  border-color: var(--mint);
  background: var(--lj-surface-2, #111114);
  color: var(--fg);
}

.lj-kidx-glyph-char {
  font-size: calc(54px * var(--jp));
  font-weight: 500;
  line-height: 1;
}

.lj-kidx-glyph-hint {
  position: absolute;
  right: 6px;
  bottom: 6px;
  color: var(--mint);
  opacity: 0.8;
}

.lj-kidx-hero-info {
  display: grid;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.lj-kidx-hero-title {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.2;
}

.lj-kidx-alt-meanings {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.lj-kidx-alt-pill {
  padding: 2px 8px;
  border-radius: 7px;
  font-size: 11.5px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--sub);
}

.lj-kidx-hero-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

/* Readings Box */
.lj-kidx-readings {
  display: grid;
  gap: 8px;
  padding: 11px 13px;
  border-radius: 13px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-kidx-reading-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.lj-kidx-reading-tag {
  font: 700 10px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--lj-pitch-bg, #050506);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--tag);
  min-width: 54px;
  text-align: center;
}

.lj-kidx-reading-tag[data-kind="on"] {
  color: var(--mint);
}

.lj-screen button.lj-kidx-reading-pill {
  min-height: 28px;
  padding: 3px 9px;
  border-radius: 8px;
  font-size: calc(13.5px * var(--jp));
  font-weight: 500;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--fg);
}

.lj-screen button.lj-kidx-reading-pill:hover {
  border-color: var(--mint);
  color: var(--mint);
}

/* FSRS / Viterbi / Aura Status Row */
.lj-kidx-intel-strip {
  display: grid;
  gap: 8px;
  padding: 11px 13px;
  border-radius: 13px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-kidx-intel-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lj-kidx-aura-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lj-kidx-aura-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  font: 600 11px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  border: 1px solid;
}

/* Action Bar */
.lj-kidx-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lj-kidx-actions > button {
  flex: 1 1 auto;
}

/* Interactive Compound Chips */
.lj-kidx-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lj-kidx-section-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.lj-kidx-compounds {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.lj-kidx-compound-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 11px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  min-width: 0;
}

.lj-kidx-compound-card:hover {
  border-color: var(--lj-hairline-strong, rgba(255, 255, 255, 0.18));
  background: var(--lj-surface-3, #17171b);
}

.lj-screen button.lj-kidx-compound-token {
  display: grid;
  justify-items: start;
  text-align: left;
  gap: 1px;
  min-height: 0;
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
  color: var(--fg);
  flex: 1;
  min-width: 0;
}

.lj-screen button.lj-kidx-compound-token:hover {
  background: transparent;
  color: var(--mint);
}

.lj-kidx-compound-jp {
  font-size: calc(15.5px * var(--jp));
  font-weight: 700;
  line-height: 1.25;
}

.lj-kidx-compound-sub {
  font-size: 11px;
  color: var(--sub);
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lj-screen button.lj-kidx-compound-go {
  flex-shrink: 0;
  min-height: 28px;
  width: 28px;
  padding: 0;
  border-radius: 8px;
  background: var(--lj-pitch-bg, #050506);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--sub);
}

/* Route Jump Cards */
.lj-kidx-routes {
  display: grid;
  gap: 7px;
}

.lj-screen button.lj-kidx-route-btn {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  text-align: left;
  padding: 9px 11px;
  min-height: 52px;
  border-radius: 12px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--fg);
}

.lj-screen button.lj-kidx-route-btn:hover {
  background: var(--lj-surface-3, #17171b);
  border-color: var(--mint);
  color: var(--fg);
}

.lj-kidx-route-avatar {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  background: var(--lj-pitch-bg, #050506);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
  color: var(--mint);
  font: 700 12px ui-monospace, SFMono-Regular, Menlo, monospace;
}

.lj-kidx-route-main {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.lj-kidx-route-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--fg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lj-kidx-route-meta {
  font-size: 11.5px;
  color: var(--sub);
}

.lj-kidx-route-bar {
  width: 100%;
  height: 3px;
  border-radius: 999px;
  background: var(--lj-hairline, rgba(255, 255, 255, 0.08));
  overflow: hidden;
  margin-top: 2px;
}

.lj-kidx-route-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--mint);
}

.lj-kidx-route-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font: 700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--sub);
}

.lj-kidx-route-status[data-state="done"] {
  color: #34d399;
}

.lj-kidx-route-status[data-state="due"] {
  color: var(--tag);
}

.lj-kidx-route-status[data-state="active"] {
  color: var(--mint);
}

/* Non-clipped AI.RI Kanji Sensei container */
.lj-kidx-sensei-wrap {
  display: grid;
  gap: 8px;
  overflow: visible;
}

.lj-kidx-sensei-wrap .living-companion {
  margin-top: 0 !important;
  overflow: visible;
}

.lj-kidx-sensei-wrap .airi-rail-hero-split {
  flex-direction: column !important;
  align-items: stretch !important;
}

.lj-kidx-sensei-wrap .airi-rail-hero-split > div:last-child {
  width: 100%;
  min-width: 0;
}

.lj-kidx-sensei-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 13px;
  border-radius: 12px;
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

/* 2K Wide Monitor Enhancements */
@media (min-width: 1900px) {
  .lj-kidx-workspace {
    grid-template-columns: minmax(0, 7.2fr) minmax(440px, 4.8fr);
    gap: 20px;
  }
  .lj-kidx-tiles {
    grid-template-columns: repeat(8, minmax(0, 1fr));
  }
}

@media (max-width: 1180px) {
  .lj-kidx-folder-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 56px;
  }
  .lj-kidx-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .lj-kidx-workspace {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .lj-kidx-folder-grid {
    grid-template-columns: 1fr;
  }
  .lj-kidx-tiles {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .lj-kidx-compounds {
    grid-template-columns: 1fr;
  }
}

/* Light Mode Overrides for Full Legibility */
[data-theme="light"] .lj-kidx-telemetry,
[data-theme="light"] .lj-kidx-shelf,
[data-theme="light"] .lj-kidx-sensei-bar {
  background: #ffffff;
  border-color: rgba(19, 40, 62, 0.14);
}

[data-theme="light"] .lj-kidx-kpi,
[data-theme="light"] .lj-kidx-word-card,
[data-theme="light"] .lj-kidx-readings,
[data-theme="light"] .lj-kidx-intel-strip,
[data-theme="light"] .lj-kidx-compound-card,
[data-theme="light"] .lj-kidx-queue-chip,
[data-theme="light"] .lj-kidx-recall-badge,
[data-theme="light"] .lj-kidx-meta-pill,
[data-theme="light"] .lj-kidx-alt-pill,
[data-theme="light"] .lj-kidx-stage-chip,
[data-theme="light"] .lj-kidx-role-chip {
  background: #f8fafc;
  border-color: rgba(19, 40, 62, 0.14);
}

[data-theme="light"] .lj-screen .lj-kidx-search-wrap input,
[data-theme="light"] .lj-kidx-word-frame,
[data-theme="light"] .lj-kidx-reading-tag,
[data-theme="light"] .lj-kidx-route-avatar,
[data-theme="light"] .lj-screen button.lj-kidx-glyph-box,
[data-theme="light"] .lj-screen button.lj-kidx-compound-go {
  background: #eef4fa;
  border-color: rgba(19, 40, 62, 0.16);
}

[data-theme="light"] .lj-screen button.lj-kidx-tile,
[data-theme="light"] .lj-screen button.lj-kidx-smart-btn,
[data-theme="light"] .lj-screen button.lj-kidx-pill-btn,
[data-theme="light"] .lj-screen button.lj-kidx-reading-pill,
[data-theme="light"] .lj-screen button.lj-kidx-route-btn {
  background: #f8fafc;
  border-color: rgba(19, 40, 62, 0.14);
  color: #13283e;
}

[data-theme="light"] .lj-screen button.lj-kidx-tile:hover,
[data-theme="light"] .lj-screen button.lj-kidx-smart-btn:not(:disabled):hover,
[data-theme="light"] .lj-screen button.lj-kidx-route-btn:hover {
  background: #eef4fa;
  border-color: #0284c7;
}

[data-theme="light"] .lj-screen button.lj-kidx-tile[aria-pressed="true"] {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0c4a6e;
}

[data-theme="light"] .lj-screen button.lj-kidx-tile[data-inspecting="true"] {
  box-shadow: 0 0 0 2px #0284c7;
  border-color: #0284c7;
}
`;

// Only rows that reach the viewport are aids. A long index or journal
// should not pre-expose every entry below the fold.
export function useWordPreviews(update: LivingProps['update'], pageKey: string) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = list.current;
    if (!node) return;
    const rows = node.querySelectorAll<HTMLElement>('[data-lj-word]');
    const mark = (ids: string[]) => {
      const now = Date.now();
      if (ids.length) update((s) => noteWordViews(s, ids, now));
    };
    if (typeof IntersectionObserver === 'undefined') {
      mark([...rows].map((row) => row.dataset.ljWord!));
      return;
    }
    const observer = new IntersectionObserver((changes) => {
      const ids: string[] = [];
      for (const entry of changes) {
        if (entry.isIntersecting) {
          ids.push((entry.target as HTMLElement).dataset.ljWord!);
          observer.unobserve(entry.target);
        }
      }
      mark(ids);
    });
    rows.forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [update, pageKey]);
  return list;
}

export function FocusRow({ save, update, chars }: { chars: string[] } & LivingProps) {
  const focus = save.living?.focus ?? [];
  return (
    <div className="lj-inline lj-chars">
      {chars.map((ch) => (
        <button
          key={ch}
          lang="ja"
          title={KANJI_BY_CHAR[ch].meaning}
          aria-label={'Select ' + ch}
          aria-pressed={focus.includes(ch)}
          onClick={() =>
            update((s) =>
              focusKanji(s, focus.includes(ch) ? focus.filter((c) => c !== ch) : [...focus, ch])
            )
          }
        >
          {ch}
        </button>
      ))}
    </div>
  );
}

export type LivingIndexProps = LivingProps & {
  openCodex: (ch: string) => void;
  openFudeDojo?: (ch: string) => void;
  choose: (route: Route) => void;
  start: (words: Word[], preview: boolean) => void;
  initial?: string;
  initialMode?: 'kanji' | 'words' | 'senses';
  initialListenFirst?: boolean;
};

type IndexProps = LivingIndexProps;
type IndexViewMode = 'kanji' | 'words' | 'senses';
type KanjiStatusFilter = 'all' | 'mastered' | 'studying' | 'in_living' | 'selected' | 'needs_work';
type WordScopeFilter = 'all' | 'dialogue' | 'selected';

const STAGE_ART_PRESET: Record<StageNumber, ArtPreset> = {
  1: 'ember',
  2: 'dusk',
  3: 'verdant',
  4: 'glacier',
  5: 'aurora',
  6: 'dusk',
  7: 'aurora',
};

const STAGE_SHORT_TITLES: Record<StageNumber, string> = {
  1: 'Awakening',
  2: 'Living Pulse',
  3: 'Civic & Story',
  4: 'Deep Media',
  5: 'Discourse & Lore',
  6: 'Jōyō Apex',
  7: 'Frontier Bonus',
};

const STAGE_ROMAN: Record<StageNumber, string> = {
  1: 'STAGE I',
  2: 'STAGE II',
  3: 'STAGE III',
  4: 'STAGE IV',
  5: 'STAGE V',
  6: 'STAGE VI',
  7: '★ FRONTIER',
};

function isKanjiWeak(p?: KanjiProgress): boolean {
  if (!p) return false;
  return Boolean(
    p.missedMeanings?.length ||
      p.missedReadings?.length ||
      p.consecutiveFailures > 0 ||
      (p.wrongCount > 0 && !p.mastered && p.correctCount <= p.wrongCount)
  );
}

function getPrimaryKanjiReading(entry: KanjiEntry): string {
  const first = entry.kun[0] ?? entry.on[0] ?? '';
  return first ? katakanaToHiragana(cleanReading(first)) : entry.char;
}

function computeKanjiTelemetry(char: string, save: PlayerSaveData, now: number) {
  const prog = save.progress[char];
  const seenCount = prog?.seenCount ?? 0;
  const correctCount = prog?.correctCount ?? 0;
  const wrongCount = prog?.wrongCount ?? 0;
  const totalMode1 = correctCount + wrongCount;
  const accuracyPct = totalMode1 > 0 ? Math.round((correctCount / totalMode1) * 100) : 0;
  const mastered = Boolean(prog?.mastered);
  const writingReps = prog?.writingDrillReps ?? 0;
  const writingGraduated = Boolean((prog?.writingBlindExamPasses ?? 0) > 0);

  let viterbiStateId: 0 | 1 | 2 | 3 | 4 | 5 = mastered ? 4 : seenCount > 0 ? 2 : 0;
  let retrievabilityPct = mastered ? 92 : accuracyPct;
  let stabilityDays = resolveActiveKanjiStability(prog).primaryStabilityDays ?? 0;
  const history = prog?.viterbiHistory?.filter(obs => obs.mode !== 'mode2' && obs.mode !== 'mode25');

  if (history?.length) {
    const decoded = decodeKanjiViterbi(history, { nowMs: now });
    viterbiStateId = decoded.projectedCurrentState;
    retrievabilityPct = Math.round(decoded.currentRetrievability * 100);
    stabilityDays = decoded.coupledFsrsStabilityDays;
  } else if (seenCount > 0 && !mastered) {
    retrievabilityPct = Math.max(18, Math.min(88, accuracyPct || 45));
  } else if (seenCount === 0 && (prog?.livingRoutesCompleted ?? 0) > 0) {
    viterbiStateId = 2;
    retrievabilityPct = 52;
  }

  const stateMeta = COGNITIVE_STATES[viterbiStateId];
  return {
    prog,
    seenCount,
    accuracyPct,
    mastered,
    writingReps,
    writingGraduated,
    viterbiStateId,
    stateMeta,
    retrievabilityPct,
    stabilityDays,
    weak: isKanjiWeak(prog),
  };
}

export function LivingIndex({
  save,
  update,
  openCodex,
  openFudeDojo,
  choose,
  start,
  initial,
  initialMode,
  initialListenFirst,
}: IndexProps) {
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<KanjiStatusFilter>('all');
  const [mode, setMode] = useState<IndexViewMode>(initialMode ?? 'kanji');
  const [focusedSenseId, setFocusedSenseId] = useState<string | null>(null);
  const [wordScope, setWordScope] = useState<WordScopeFilter>('all');
  const [size, setSize] = useState(10);
  const [showFolders, setShowFolders] = useState(true);
  const [openFolderStage, setOpenFolderStage] = useState<StageNumber | null>(null);
  const [showAllRoutes, setShowAllRoutes] = useState(false);
  const [listenFirstMode, setListenFirstMode] = useState(Boolean(initialListenFirst));
  const [hibikiDeck, setHibikiDeck] = useState<HibikiIsolatedVocabQuestion[] | null>(null);
  const [hibikiSpeed, setHibikiSpeed] = useState<1 | 1.15>(1);

  const focus = save.living?.focus ?? [];
  const [ch, setCh] = useState(initial ?? focus.at(-1) ?? '駅');
  const [page, setPage] = useState(0);
  const scroll = useRef<HTMLDivElement>(null);
  const now = useMemo(() => Date.now(), [save.totalXp, save.living?.serial, focus.length]);

  const words = mode === 'words';
  const scoped = wordScope === 'selected';
  const curated = wordScope === 'dialogue';

  // Global mastery telemetry across all 2,227 kanji
  const globalStats = useMemo(() => {
    let mastered = 0;
    let studying = 0;
    let weak = 0;
    for (const entry of catalog) {
      const p = save.progress[entry.char];
      if (!p) continue;
      if (p.mastered) mastered += 1;
      else if (resolveActiveKanjiStability(p).hasActiveEvidence) studying += 1;
      if (isKanjiWeak(p)) weak += 1;
    }
    return {
      mastered,
      studying,
      weak,
      pct: Math.round((mastered / Math.max(1, catalog.length)) * 100),
    };
  }, [save.progress]);

  // 7-Stage dossier stats + curated preview sheets for GlassFolderCard
  const stageDossiers = useMemo(() => {
    return STAGE_ORDER.map((s) => {
      const entries = KANJI_BY_STAGE[s];
      let mastered = 0;
      let studying = 0;
      let inLiving = 0;
      const featured: KanjiEntry[] = [];

      for (const entry of entries) {
        const p = save.progress[entry.char];
        if (p?.mastered) mastered += 1;
        else if (p && (resolveActiveKanjiStability(p).hasActiveEvidence)) studying += 1;
        if (kanjiRoutes.has(entry.char)) inLiving += 1;
      }

      // Prioritize kanji with Living routes or learner activity for the 4 fanned sheets
      const ranked = [...entries].sort((a, b) => {
        const pa = save.progress[a.char];
        const pb = save.progress[b.char];
        const scoreA =
          (kanjiRoutes.has(a.char) ? 4 : 0) +
          (pa?.mastered ? 2 : pa?.seenCount ? 3 : 0);
        const scoreB =
          (kanjiRoutes.has(b.char) ? 4 : 0) +
          (pb?.mastered ? 2 : pb?.seenCount ? 3 : 0);
        return scoreB - scoreA || a.freqRank - b.freqRank;
      });
      featured.push(...ranked.slice(0, 4));

      const files: FolderFile[] = featured.map((entry) => {
        const p = save.progress[entry.char];
        const wCount = kanjiWords.get(entry.char)?.length ?? 0;
        const primaryRead = getPrimaryKanjiReading(entry);
        return {
          id: entry.char,
          name: entry.meaning,
          jp: `${entry.char} · ${primaryRead}`,
          meta: `${entry.jlpt} · ${wCount}w`,
          status: p?.mastered ? 'done' : resolveActiveKanjiStability(p).hasActiveEvidence ? 'active' : 'new',
        };
      });

      const pct = Math.round((mastered / Math.max(1, entries.length)) * 100);
      return {
        stage: s,
        meta: STAGE_METADATA[s],
        total: entries.length,
        mastered,
        studying,
        inLiving,
        pct,
        files,
      };
    });
  }, [save.progress]);

  // Active stage progress summary for telemetry strip & gauge
  const activeStageStats = useMemo(() => {
    if (stage >= 1 && stage <= 7) {
      const found = stageDossiers.find((d) => d.stage === stage)!;
      return {
        label: found.meta.title,
        shortLabel: STAGE_ROMAN[found.stage],
        mastered: found.mastered,
        total: found.total,
        pct: found.pct,
      };
    }
    return {
      label: 'All 7 Stages',
      shortLabel: 'ALL STAGES',
      mastered: globalStats.mastered,
      total: catalog.length,
      pct: globalStats.pct,
    };
  }, [stage, stageDossiers, globalStats]);

  // Filtered kanji rows using searchKanji engine + rich status pills
  const rows = useMemo(() => {
    if (words) return [];
    if (statusFilter === 'mastered') {
      return searchKanji(save, query, stage, 'Seen').filter((g) =>
        Boolean(save.progress[g.char]?.mastered)
      );
    }
    if (statusFilter === 'studying') {
      return searchKanji(save, query, stage, 'Seen').filter(
        (g) => !save.progress[g.char]?.mastered
      );
    }
    if (statusFilter === 'in_living') {
      return searchKanji(save, query, stage, 'In lessons');
    }
    if (statusFilter === 'selected') {
      return searchKanji(save, query, stage, 'Selected');
    }
    if (statusFilter === 'needs_work') {
      return searchKanji(save, query, stage, 'Needs work');
    }
    return searchKanji(save, query, stage, 'All');
  }, [save, query, stage, statusFilter, words]);

  // Quick status counts scoped to current stage + query
  const statusCounts = useMemo(() => {
    const base = searchKanji(save, query, stage, 'All');
    const selectedSet = new Set(focus);
    let mastered = 0;
    let studying = 0;
    let inLiving = 0;
    let selected = 0;
    let needsWork = 0;
    for (const g of base) {
      const p = save.progress[g.char];
      if (p?.mastered) mastered += 1;
      else if (p && (resolveActiveKanjiStability(p).hasActiveEvidence)) studying += 1;
      if (kanjiRoutes.has(g.char)) inLiving += 1;
      if (selectedSet.has(g.char)) selected += 1;
      if (isKanjiWeak(p)) needsWork += 1;
    }
    return { all: base.length, mastered, studying, inLiving, selected, needsWork };
  }, [save, query, stage, focus]);

  const list = useMemo(
    () => (words ? searchWords(query, scoped ? focus : undefined, curated) : []),
    [query, focus, scoped, words, curated]
  );

  const total = words ? list.length : rows.length;
  const limit = words ? 10 : 36;
  const pages = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(pages - 1, page);
  const visible = list.slice(current * limit, (current + 1) * limit);
  const wordList = useWordPreviews(update, visible.map((w) => w.id).join(' '));

  const active = !words && rows.length && !rows.some((g) => g.char === ch) ? rows[0].char : ch;
  const k = KANJI_BY_CHAR[active] ?? KANJI_BY_CHAR['駅'];
  const choices = kanjiRoutes.get(active) ?? [];
  const relatedWords = kanjiWords.get(active) ?? [];
  const topCompounds = useMemo(() => relatedWords.slice(0, 8), [relatedWords]);

  const activeTelemetry = useMemo(
    () => computeKanjiTelemetry(active, save, now),
    [active, save, now]
  );

  const activeInspect = useMemo(
    () => inspectJapaneseWord(active, undefined, save),
    [active, save]
  );
  const activeAuras = activeInspect.kanjiDetails[0]?.topAuras ?? [];

  const activeKanjiStagePct = useMemo(() => {
    const found = stageDossiers.find((d) => d.stage === k.stage);
    return found?.pct ?? 0;
  }, [stageDossiers, k.stage]);

  // Unique words armed by current recall queue
  const queuedWordsCount = useMemo(() => {
    if (!focus.length) return 0;
    const seenIds = new Set<string>();
    for (const c of focus) {
      for (const w of kanjiWords.get(c) ?? []) seenIds.add(w.id);
    }
    return seenIds.size;
  }, [focus]);

  const select = (chars: string[]) => {
    const deduped = [...new Set(chars.filter((c) => Boolean(KANJI_BY_CHAR[c])))];
    update((prev) => focusKanji(prev, deduped));
  };

  function switchTab(nextMode: IndexViewMode, onlyFocus = false, nextQuery = '') {
    setMode(nextMode);
    setWordScope(onlyFocus ? 'selected' : 'all');
    setQuery(nextQuery);
    setPage(0);
  }

  const batch = () => {
    if (listenFirstMode) {
      const built = buildHibikiIsolatedVocabDrill({
        chars: focus,
        progressMap: save.progress,
        count: Math.min(size, 20),
        choiceCount: 4,
      });
      if (built.length > 0) {
        setHibikiDeck(built);
        return;
      }
    }
    start(makeDeck(focus, save, Date.now(), size, interval), false);
  };
  const flip = (n: number) => {
    setPage(n);
    scroll.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  // Smart 1-click curation: + Weak / Due
  const addWeakOrDue = () => {
    const pool = stage >= 1 && stage <= 7 ? KANJI_BY_STAGE[stage as StageNumber] : catalog;
    const focusSet = new Set(focus);
    const weakPicks = pool.filter((g) => !focusSet.has(g.char) && isKanjiWeak(save.progress[g.char]));
    const studyingPicks = pool.filter((g) => {
      const p = save.progress[g.char];
      return !focusSet.has(g.char) && p && (resolveActiveKanjiStability(p).hasActiveEvidence) && !p.mastered;
    });
    const fallbackCore = pool.filter((g) => !focusSet.has(g.char) && (kanjiWords.get(g.char)?.length ?? 0) > 0);
    const combined = [...weakPicks, ...studyingPicks, ...fallbackCore].slice(0, 10);
    if (!combined.length) return;
    select([...focus, ...combined.map((g) => g.char)]);
    setCh(combined[0].char);
  };

  // Smart 1-click curation: + Living Route Kanji
  const addLivingRouteKanji = () => {
    const pool = stage >= 1 && stage <= 7 ? KANJI_BY_STAGE[stage as StageNumber] : catalog;
    const focusSet = new Set(focus);
    const routePicks = pool
      .filter((g) => !focusSet.has(g.char) && kanjiRoutes.has(g.char))
      .sort((a, b) => {
        const ma = Number(Boolean(save.progress[a.char]?.mastered));
        const mb = Number(Boolean(save.progress[b.char]?.mastered));
        return ma - mb || (kanjiRoutes.get(b.char)?.length ?? 0) - (kanjiRoutes.get(a.char)?.length ?? 0);
      })
      .slice(0, 10);
    if (!routePicks.length) return;
    select([...focus, ...routePicks.map((g) => g.char)]);
    setCh(routePicks[0].char);
  };

  const speakSelectedKanji = () => {
    const primaryRead = getPrimaryKanjiReading(k);
    speakJapanese(primaryRead, {
      owner: 'kanji',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'isolated_vocab',
    });
  };

  const speakAiriKanjiBriefing = () => {
    const primaryRead = getPrimaryKanjiReading(k);
    const sample = topCompounds[0];
    const script = sample
      ? `${k.char}。読み方は、${primaryRead}。例えば、${sample.word}、${sample.reading}。`
      : `${k.char}。読み方は、${primaryRead}。`;
    speakAiriVoice(script, {
      force: true,
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'sentence',
    });
  };

  // Contextual AI.RI Kanji Sensei insight bridging Mode 1 & Living Japanese
  const airiInsight = useMemo(() => {
    const primaryRead = getPrimaryKanjiReading(k);
    const sample = topCompounds[0];
    const routeCount = choices.length;
    const repeatJp = sample
      ? `${k.char}。読み方は、${primaryRead}。例えば、${sample.word}、${sample.reading}。`
      : `${k.char}。読み方は、${primaryRead}。`;

    let jpLead = `「${k.char}」を確認しよう。`;
    let body = '';

    if (activeTelemetry.mastered) {
      jpLead = `「${k.char}」は定着済みだね。`;
      body = `Mode 1 shows 「${k.char}」 (${k.meaning}) as mastered (${activeTelemetry.stateMeta.code} ${activeTelemetry.stateMeta.name}). `;
    } else if (activeTelemetry.weak) {
      jpLead = `「${k.char}」は少し揺らいでいるよ。`;
      body = `「${k.char}」 (${k.meaning}) is flagged for review (${activeTelemetry.accuracyPct}% Mode 1 accuracy). Arm it in your recall queue to lock in its readings. `;
    } else if (activeTelemetry.seenCount > 0) {
      jpLead = `「${k.char}」は習得途中だね。`;
      body = `You have seen 「${k.char}」 ${activeTelemetry.seenCount} times in Mode 1 (${activeTelemetry.accuracyPct}% accuracy). `;
    } else {
      jpLead = `「${k.char}」から広げていこう。`;
      body = `「${k.char}」 (${k.meaning}, ${k.strokes} strokes) has not been drilled in Mode 1 yet. `;
    }

    if (sample) {
      body += `Anchor it inside 「${sample.word}」 (${sample.reading}: ${sample.meaning}). `;
    }
    if (routeCount > 0) {
      body += `It appears live in ${routeCount} Living Japanese ${routeCount === 1 ? 'conversation' : 'conversations'}, so practicing its compounds carries straight into dialogue.`;
    } else if (focus.length > 0) {
      body += `With ${focus.length} kanji armed in your queue, Reverse Recall will pull deduplicated compounds across your selection.`;
    } else {
      body += `Select a few tiles or tap + Living Route Kanji to launch a focused Reverse Recall set.`;
    }

    return { jpLead, body, repeatJp };
  }, [k, topCompounds, choices.length, activeTelemetry, focus.length]);

  const modeTabItems = useMemo<ReadonlyArray<SegmentedPillTabItem<IndexViewMode>>>(
    () => [
      {
        id: 'kanji',
        label: 'Kanji',
        icon: <Grid2x2 size={14} />,
        badge: catalog.length.toLocaleString(),
        testId: 'living-index-mode-kanji',
      },
      {
        id: 'words',
        label: 'Words',
        icon: <BookOpen size={14} />,
        badge: wordBank.size.toLocaleString(),
        testId: 'living-index-mode-words',
      },
      {
        id: 'senses',
        label: 'Senses & Kana',
        icon: <Sparkles size={14} />,
        badge: LIVING_SENSE_LEXICON.length.toLocaleString(),
        testId: 'living-index-mode-senses',
      },
    ],
    []
  );

  const statusTabItems = useMemo<ReadonlyArray<SegmentedPillTabItem<KanjiStatusFilter>>>(
    () => [
      { id: 'all', label: 'All', badge: statusCounts.all, testId: 'living-index-filter-all' },
      { id: 'mastered', label: 'Mastered', badge: statusCounts.mastered, testId: 'living-index-filter-mastered' },
      { id: 'studying', label: 'Studying', badge: statusCounts.studying, testId: 'living-index-filter-studying' },
      { id: 'in_living', label: 'In Living', badge: statusCounts.inLiving, testId: 'living-index-filter-living' },
      { id: 'selected', label: 'Selected', badge: statusCounts.selected, testId: 'living-index-filter-selected' },
      { id: 'needs_work', label: 'Weak', badge: statusCounts.needsWork, testId: 'living-index-filter-weak' },
    ],
    [statusCounts]
  );

  const wordScopeItems = useMemo<ReadonlyArray<SegmentedPillTabItem<WordScopeFilter>>>(
    () => [
      { id: 'all', label: 'All words', testId: 'living-index-words-all' },
      { id: 'dialogue', label: 'Dialogue phrases', testId: 'living-index-words-dialogue' },
      {
        id: 'selected',
        label: 'Selected kanji only',
        disabled: !focus.length,
        badge: focus.length || undefined,
        testId: 'living-index-words-selected',
      },
    ],
    [focus.length]
  );

  const deckReadinessPct = Math.min(100, Math.round((focus.length / Math.max(1, size)) * 100));
  const visibleRoutes = showAllRoutes ? choices : choices.slice(0, 5);
  const activeSelected = focus.includes(active);

  if (hibikiDeck) {
    return (
      <div className="lj-kidx-shell" data-testid="living-index-hibiki-drill-wrap">
        <style>{LIVING_INDEX_STYLES}</style>
        <HibikiVocabDrill
          save={save}
          update={update}
          questions={hibikiDeck}
          speed={hibikiSpeed}
          onToggleSpeed={() => setHibikiSpeed((prev) => (prev === 1 ? 1.15 : 1))}
          exit={() => {
            stopJapaneseSpeech();
            setHibikiDeck(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="lj-kidx-shell" data-testid="living-index-hub">
      <style>{LIVING_INDEX_STYLES}</style>

      {/* Header + Kanji / Words SegmentedPillTabs */}
      <div className="lj-kidx-header">
        <div>
          <span className="lj-kicker">Lexicon Intelligence Hub · 語彙図鑑</span>
          <h1>Kanji index</h1>
          <span className="lj-muted">
            {catalog.length.toLocaleString()} kanji · {wordBank.size.toLocaleString()} indexed word pairs · All seven stages
          </span>
        </div>
        <SegmentedPillTabs
          items={modeTabItems}
          value={mode}
          onChange={(next) => switchTab(next, false)}
          ariaLabel="Index view mode"
          variant="glass"
          data-testid="living-index-mode-tabs"
        />
      </div>

      {/* Live Telemetry Strip (OdometerCounters + ProgressiveFluxBar) */}
      {mode === 'senses' ? (
        <LivingSenseStudio
          save={save}
          update={update}
          onOpenRoute={choose}
          initialSenseId={focusedSenseId}
        />
      ) : <>
      <section className="lj-kidx-telemetry" aria-label="Kanji and lexicon telemetry">
        <div className="lj-kidx-kpi-grid">
          <div className="lj-kidx-kpi" data-testid="living-index-kpi-mastered">
            <span className="lj-kidx-kpi-label">Mastered Kanji</span>
            <div className="lj-kidx-kpi-val">
              <OdometerCounter value={globalStats.mastered} />
            </div>
            <span className="lj-kidx-kpi-sub">
              of {catalog.length.toLocaleString()} · {globalStats.studying} studying
            </span>
          </div>
          <div className="lj-kidx-kpi" data-testid="living-index-kpi-words">
            <span className="lj-kidx-kpi-label">Indexed Words</span>
            <div className="lj-kidx-kpi-val">
              <OdometerCounter value={wordBank.size} />
            </div>
            <span className="lj-kidx-kpi-sub">Lexicon + Living dialogue pairs</span>
          </div>
          <div className="lj-kidx-kpi" data-testid="living-index-kpi-queue">
            <span className="lj-kidx-kpi-label">Recall Queue</span>
            <div className="lj-kidx-kpi-val">
              <OdometerCounter value={focus.length} />
            </div>
            <span className="lj-kidx-kpi-sub">
              {queuedWordsCount.toLocaleString()} unique compounds armed
            </span>
          </div>
          <div className="lj-kidx-kpi" data-testid="living-index-kpi-stage">
            <span className="lj-kidx-kpi-label">{activeStageStats.shortLabel} Mastery</span>
            <div className="lj-kidx-kpi-val">
              <OdometerCounter value={activeStageStats.pct} suffix="%" />
            </div>
            <span className="lj-kidx-kpi-sub">
              {activeStageStats.mastered}/{activeStageStats.total} mastered
            </span>
          </div>
        </div>

        <ProgressiveFluxBar
          progress={activeStageStats.pct}
          label={`${activeStageStats.label} Mastery`}
          sublabel={`${activeStageStats.mastered} / ${activeStageStats.total} kanji (${activeStageStats.pct}%)`}
          size="sm"
          tone={activeStageStats.pct >= 80 ? 'emerald' : 'flux'}
          ariaLabel="Active stage kanji mastery"
          data-testid="living-index-mastery-flux"
        />
      </section>

      {/* 7-Stage Kanji Dossier Shelf (GlassFolderCard) */}
      <section className="lj-kidx-shelf" aria-label="Seven-stage kanji dossiers" data-testid="living-index-stage-shelf">
        <div className="lj-kidx-shelf-head">
          <div className="lj-kidx-shelf-title-row">
            <span className="lj-kicker">
              <FolderKanban size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              Seven-Stage Archive
            </span>
            <h2>Stage Dossiers</h2>
            <span className="lj-muted" style={{ fontSize: 12.5 }}>
              Hover a folder to fan kanji sheets · Click to filter the grid
            </span>
          </div>
          <div className="lj-kidx-shelf-actions">
            <button
              type="button"
              className="lj-kidx-pill-btn"
              aria-pressed={stage === 0}
              data-testid="living-index-stage-all"
              onClick={() => {
                setStage(0);
                setOpenFolderStage(null);
                setPage(0);
              }}
            >
              <Layers size={13} /> All 7 Stages ({catalog.length.toLocaleString()})
            </button>
            <button
              type="button"
              className="lj-kidx-pill-btn"
              data-testid="living-index-toggle-folders"
              aria-expanded={showFolders}
              onClick={() => setShowFolders((prev) => !prev)}
            >
              {showFolders ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              {showFolders ? 'Collapse shelf' : 'Show 7-stage shelf'}
            </button>
          </div>
        </div>

        {showFolders && (
          <div
            className="lj-kidx-folder-grid"
            data-has-open={openFolderStage !== null ? 'true' : undefined}
          >
            {stageDossiers.map((dossier) => {
              const isSelectedStage = stage === dossier.stage;
              const isOpen = openFolderStage === dossier.stage;
              return (
                <div
                  key={dossier.stage}
                  className="lj-kidx-folder-cell"
                  data-open={isOpen ? 'true' : undefined}
                >
                  <GlassFolderCard
                    kicker={`${STAGE_ROMAN[dossier.stage]} · ${dossier.meta.japaneseTitle}`}
                    label={STAGE_SHORT_TITLES[dossier.stage]}
                    meta={`${dossier.mastered}/${dossier.total} mastered · ${dossier.inLiving} Living`}
                    badge={`${dossier.pct}%`}
                    progress={dossier.pct}
                    accentColor={dossier.meta.accentHex}
                    active={isSelectedStage}
                    art={STAGE_ART_PRESET[dossier.stage]}
                    seed={dossier.stage * 17 + 5}
                    files={dossier.files}
                    open={isOpen}
                    onOpenChange={(nextOpen) =>
                      setOpenFolderStage(nextOpen ? dossier.stage : null)
                    }
                    onPrimaryClick={() => {
                      if (mode !== 'kanji') setMode('kanji');
                      setStage(dossier.stage);
                      setPage(0);
                    }}
                    onFileSelect={(file) => {
                      const pickedChar = file.id;
                      if (pickedChar && KANJI_BY_CHAR[pickedChar]) {
                        setMode('kanji');
                        setStage(dossier.stage);
                        setCh(pickedChar);
                        setPage(0);
                      }
                    }}
                    maxWidth={296}
                    appear={false}
                    data-testid={`living-index-stage-folder-${dossier.stage}`}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Reverse Recall Command Dock (SpotlightGlowCard) */}
      <SpotlightGlowCard
        as="section"
        glowColor="blue"
        intensity="subtle"
        padding="md"
        radius={16}
        bodyClassName="lj-kidx-recall-body"
        aria-label="Reverse recall command dock"
        data-testid="living-index-recall-dock"
      >
        <div className="lj-kidx-recall-top">
          <div className="lj-kidx-recall-summary">
            <span className="lj-kidx-recall-badge">
              <Bookmark size={14} /> {focus.length} selected
            </span>
            {focus.length > 0 ? (
              <div className="lj-kidx-queue-strip">
                {focus.slice(-14).map((queuedChar) => (
                  <span
                    key={queuedChar}
                    className="lj-kidx-queue-chip"
                    data-active={queuedChar === active ? 'true' : undefined}
                  >
                    <button
                      type="button"
                      lang="ja"
                      className="lj-kidx-queue-char"
                      title={`Inspect ${queuedChar} (${KANJI_BY_CHAR[queuedChar]?.meaning ?? ''})`}
                      onClick={() => setCh(queuedChar)}
                    >
                      {queuedChar}
                    </button>
                    <button
                      type="button"
                      className="lj-kidx-queue-rm"
                      aria-label={`Remove ${queuedChar} from recall queue`}
                      onClick={() => select(focus.filter((c) => c !== queuedChar))}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                {focus.length > 14 && (
                  <span className="lj-muted" style={{ fontSize: 12 }}>
                    +{focus.length - 14} more
                  </span>
                )}
              </div>
            ) : (
              <span className="lj-muted" style={{ fontSize: 13 }}>
                Select kanji tiles below or use 1-click curation to arm a Reverse Recall session.
              </span>
            )}
          </div>

          <div className="lj-kidx-recall-flux">
            <ProgressiveFluxBar
              progress={deckReadinessPct}
              label="Recall readiness"
              sublabel={`${Math.min(focus.length, size)}/${size} armed`}
              size="xs"
              tone={focus.length >= size ? 'emerald' : 'flux'}
              ariaLabel="Reverse recall deck readiness"
            />
          </div>
        </div>

        <div className="lj-kidx-recall-actions">
          <div className="lj-kidx-curate-group">
            <button
              type="button"
              className="lj-kidx-smart-btn"
              data-testid="living-index-add-weak"
              onClick={addWeakOrDue}
            >
              <Zap size={13} /> + Weak / Due
            </button>
            <button
              type="button"
              className="lj-kidx-smart-btn"
              data-testid="living-index-add-living"
              onClick={addLivingRouteKanji}
            >
              <Sparkles size={13} /> + Living Route Kanji
            </button>
          </div>

          <div className="lj-kidx-launch-group">
            <button
              type="button"
              disabled={!focus.length}
              onClick={() => {
                select([]);
                if (wordScope === 'selected') setWordScope('all');
              }}
            >
              Clear
            </button>
            <button
              type="button"
              disabled={!focus.length}
              onClick={() => switchTab('words', true)}
            >
              Selected words
            </button>
            <select
              aria-label="Recall length"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            >
              {[5, 10, 20, 40].map((n) => (
                <option value={n} key={n}>
                  Up to {n}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="lj-kidx-hibiki-toggle"
              aria-pressed={listenFirstMode}
              data-testid="living-index-hibiki-toggle"
              onClick={() => setListenFirstMode((v) => !v)}
            >
              <Headphones size={14} /> Listen First · 響
            </button>
            <button
              type="button"
              className="lj-primary"
              data-testid="living-index-start-recall"
              disabled={!focus.length}
              onClick={batch}
            >
              {listenFirstMode ? 'Start Listen First · 響' : 'Reverse recall'} <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </SpotlightGlowCard>

      {/* Main Two-Column Intelligence Workspace */}
      <div className="lj-kidx-workspace">
        {/* Left: Pitch-Black Kanji / Lexicon Browser */}
        <SpotlightGlowCard
          glowColor="blue"
          intensity="subtle"
          padding="md"
          radius={18}
          bodyClassName="lj-kidx-browser-body"
          data-testid="living-index-browser"
        >
          <div ref={scroll} style={{ display: 'grid', gap: 12 }}>
            <label className="lj-kidx-search-wrap">
              <Search size={16} className="lj-kidx-search-icon" />
              <input
                aria-label="Search the index"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search kanji, kana, romaji, compound or English meaning..."
              />
              {query && (
                <button
                  type="button"
                  className="lj-kidx-search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('');
                    setPage(0);
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </label>

            <div className="lj-kidx-filter-bar">
              {words ? (
                <SegmentedPillTabs
                  items={wordScopeItems}
                  value={wordScope}
                  onChange={(next) => {
                    setWordScope(next);
                    setPage(0);
                  }}
                  ariaLabel="Word scope filter"
                  size="sm"
                  variant="ink"
                  data-testid="living-index-word-tabs"
                />
              ) : (
                <SegmentedPillTabs
                  items={statusTabItems}
                  value={statusFilter}
                  onChange={(next) => {
                    setStatusFilter(next);
                    setPage(0);
                  }}
                  ariaLabel="Kanji status filter"
                  size="sm"
                  variant="ink"
                  data-testid="living-index-status-tabs"
                />
              )}
            </div>

            {!words && (
              <div className="lj-kidx-subbar">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  {stage >= 1 && stage <= 7 ? (
                    <span className="lj-kidx-stage-chip">
                      <span
                        className="lj-kidx-stage-dot"
                        style={{ background: STAGE_METADATA[stage as StageNumber].accentHex }}
                      />
                      {STAGE_METADATA[stage as StageNumber].title}
                      <button
                        type="button"
                        className="lj-kidx-queue-rm"
                        aria-label="Clear stage filter"
                        onClick={() => {
                          setStage(0);
                          setOpenFolderStage(null);
                          setPage(0);
                        }}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ) : (
                    <span className="lj-kidx-stage-chip">All 7 Stages</span>
                  )}
                </div>
                <button
                  type="button"
                  className="lj-kidx-smart-btn"
                  disabled={!total}
                  onClick={() => {
                    select([...focus, ...rows.map((item) => item.char)]);
                    if (rows[0]) setCh(rows[0].char);
                  }}
                >
                  <Plus size={13} /> Add all {total.toLocaleString()}
                </button>
              </div>
            )}

            <div className="lj-pages" style={{ margin: 0 }}>
              <span>
                {total.toLocaleString()} {total === 1 ? 'match' : 'matches'}
              </span>
              <button
                type="button"
                aria-label="Previous page"
                disabled={!current}
                onClick={() => flip(current - 1)}
              >
                <ChevronLeft size={15} />
              </button>
              <span>
                {current + 1} / {pages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={current + 1 >= pages}
                onClick={() => flip(current + 1)}
              >
                <ChevronRight size={15} />
              </button>
            </div>

            {!total && (
              <p className="lj-muted" style={{ margin: '8px 0' }}>
                No matches. Try another spelling, switch stage, or clear a filter.
              </p>
            )}

            {words ? (
              <div className="lj-kidx-words" ref={wordList}>
                {visible.map((w) => {
                  const wordRomaji = kanaToRomaji(w.reading);
                  const allKanjiSelected =
                    w.kanji.length > 0 && w.kanji.every((c) => focus.includes(c));
                  return (
                    <div
                      key={w.id}
                      data-lj-word={w.id}
                      data-testid="living-index-word-card"
                      className="lj-kidx-word-card"
                    >
                      <div className="lj-kidx-word-top">
                        <div className="lj-kidx-word-head">
                          <InteractiveLexiconToken
                            surface={w.word}
                            reading={w.reading}
                            save={save}
                            dockMode="side"
                            onOpenKanji={openCodex}
                            className="lj-kidx-word-token"
                          >
                            <span lang="ja">{w.word}</span>
                          </InteractiveLexiconToken>
                          <span className="lj-kidx-word-reading" lang="ja">
                            {w.reading}
                          </span>
                          <span className="lj-kidx-word-romaji">{wordRomaji}</span>
                        </div>
                        <div className="lj-kidx-role-chips">
                          {getSensesForSurface(w.word).length > 0 && (
                            <button
                              type="button"
                              className="lj-kidx-role-chip"
                              style={{ cursor: 'pointer', borderColor: 'rgba(56,189,248,0.45)', color: '#7dd3fc' }}
                              onClick={() => {
                                setFocusedSenseId(getSensesForSurface(w.word)[0].senseId);
                                setMode('senses');
                              }}
                            >
                              Sense 2.0
                            </button>
                          )}
                          {w.usage ? (
                            <>
                              <span className="lj-kidx-role-chip" data-tone="dialogue">
                                {w.usage.part}
                              </span>
                              <span className="lj-kidx-role-chip">{w.usage.register}</span>
                            </>
                          ) : (
                            <span className="lj-kidx-role-chip">{w.domain}</span>
                          )}
                        </div>
                      </div>

                      <div className="lj-kidx-word-meaning">{w.meaning}</div>

                      {w.usage?.frame && (
                        <div className="lj-kidx-word-frame">
                          <span lang="ja">{w.usage.frame}</span>
                          <Audio text={w.usage.frame} label={`Hear example for ${w.word}`} compact />
                        </div>
                      )}

                      <div className="lj-kidx-word-foot">
                        <div>
                          {w.kanji.length > 0 && <FocusRow {...{ save, update }} chars={w.kanji} />}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {w.kanji.length > 0 && (
                            <button
                              type="button"
                              className="lj-kidx-smart-btn"
                              disabled={allKanjiSelected}
                              onClick={() => select([...focus, ...w.kanji])}
                            >
                              {allKanjiSelected ? (
                                <>
                                  <Check size={12} /> In Recall
                                </>
                              ) : (
                                <>
                                  <Plus size={12} /> Add to Recall
                                </>
                              )}
                            </button>
                          )}
                          <Audio text={w.reading} label={'Hear ' + w.word} compact />
                          <button
                            type="button"
                            className="lj-kidx-smart-btn"
                            aria-label={'Practice ' + w.word}
                            onClick={() => start([w], true)}
                          >
                            Practice
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="lj-kidx-tiles">
                {rows.slice(current * limit, (current + 1) * limit).map((glyph) => {
                  const selected = focus.includes(glyph.char);
                  const prog = save.progress[glyph.char];
                  const weak = isKanjiWeak(prog);
                  const hasLiving = kanjiRoutes.has(glyph.char);
                  const statusDot = prog?.mastered
                    ? 'mastered'
                    : weak
                      ? 'weak'
                      : resolveActiveKanjiStability(prog).hasActiveEvidence
                        ? 'seen'
                        : undefined;
                  return (
                    <button
                      key={glyph.char}
                      type="button"
                      lang="ja"
                      className="lj-kidx-tile"
                      aria-label={'Select ' + glyph.char}
                      aria-pressed={selected}
                      data-inspecting={glyph.char === active ? 'true' : undefined}
                      title={
                        glyph.meaning +
                        (statusDot === 'mastered'
                          ? ' · Mastered'
                          : statusDot === 'weak'
                            ? ' · Needs review'
                            : statusDot === 'seen'
                              ? ' · Studying'
                              : '') +
                        (hasLiving ? ' · In Living routes' : '')
                      }
                      onClick={() => {
                        setCh(glyph.char);
                        setShowAllRoutes(false);
                        select(
                          selected ? focus.filter((c) => c !== glyph.char) : [...focus, glyph.char]
                        );
                      }}
                    >
                      {statusDot && (
                        <i className="lj-kidx-tile-dot" data-status={statusDot} aria-hidden="true" />
                      )}
                      {hasLiving && <i className="lj-kidx-tile-living" aria-hidden="true" />}
                      {selected && <Check size={12} className="lj-kidx-tile-check" />}
                      <span className="lj-kidx-tile-glyph">{glyph.char}</span>
                      <span className="lj-kidx-tile-gloss" lang="en">
                        {glyph.meaning}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </SpotlightGlowCard>

        {/* Right: Pitch-Black Kanji Intelligence Dossier + Non-Clipped AI.RI Kanji Sensei */}
        <div className="lj-kidx-right-col">
          <SpotlightGlowCard
            glowColor="purple"
            intensity="subtle"
            padding="md"
            radius={18}
            bodyClassName="lj-kidx-dossier-body"
            data-testid="living-index-dossier"
          >
            {/* Meta Kicker Row */}
            <div className="lj-kidx-dossier-meta">
              <span
                className="lj-kidx-meta-pill"
                style={{
                  borderColor: `${STAGE_METADATA[k.stage].accentHex}66`,
                  color: STAGE_METADATA[k.stage].accentHex,
                }}
              >
                {STAGE_ROMAN[k.stage]}
              </span>
              <span className="lj-kidx-meta-pill">{k.jlpt}</span>
              <span className="lj-kidx-meta-pill">{k.strokes} strokes</span>
              <span className="lj-kidx-meta-pill">{relatedWords.length} words</span>
              <span className="lj-kidx-meta-pill">{k.category}</span>
            </div>

            {/* Hero Glyph + Pronunciation + Meanings */}
            <div className="lj-kidx-hero">
              <button
                type="button"
                className="lj-kidx-glyph-box"
                data-testid="living-index-glyph-audio"
                title={`Click to hear ${active} (${getPrimaryKanjiReading(k)})`}
                aria-label={`Hear pronunciation for ${active}`}
                onClick={speakSelectedKanji}
              >
                <span className="lj-kidx-glyph-char" lang="ja">
                  {active}
                </span>
                <Volume2 size={14} className="lj-kidx-glyph-hint" />
              </button>

              <div className="lj-kidx-hero-info">
                <h2 className="lj-kidx-hero-title">{k.meaning}</h2>
                {k.altMeanings.length > 0 && (
                  <div className="lj-kidx-alt-meanings">
                    {k.altMeanings.slice(0, 4).map((alt) => (
                      <span key={alt} className="lj-kidx-alt-pill">
                        {alt}
                      </span>
                    ))}
                  </div>
                )}
                <div className="lj-kidx-hero-controls">
                  <button
                    type="button"
                    className="lj-kidx-smart-btn"
                    onClick={speakSelectedKanji}
                  >
                    <Volume2 size={13} /> Pronounce
                  </button>
                  <button
                    type="button"
                    className="lj-kidx-smart-btn"
                    aria-pressed={activeSelected}
                    onClick={() =>
                      select(
                        activeSelected ? focus.filter((c) => c !== active) : [...focus, active]
                      )
                    }
                  >
                    {activeSelected ? <Check size={13} /> : <Plus size={13} />}
                    {activeSelected ? 'In Recall Queue' : 'Add to Recall'}
                  </button>
                </div>
              </div>
            </div>

            {/* Separated Kun'yomi & On'yomi Readings (Click to pronounce) */}
            <div className="lj-kidx-readings" aria-label="Kanji readings">
              <div className="lj-kidx-reading-row">
                <span className="lj-kidx-reading-tag" data-kind="kun">
                  訓 KUN
                </span>
                {k.kun.length > 0 ? (
                  k.kun.map((r) => (
                    <button
                      key={`kun-${r}`}
                      type="button"
                      lang="ja"
                      className="lj-kidx-reading-pill"
                      title={`Hear kun reading ${r}`}
                      onClick={() =>
                        speakJapanese(cleanReading(r), {
                          owner: 'kanji',
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'isolated_vocab',
                        })
                      }
                    >
                      {r}
                    </button>
                  ))
                ) : (
                  <span className="lj-muted" style={{ fontSize: 12 }}>
                    No primary kun reading
                  </span>
                )}
              </div>
              <div className="lj-kidx-reading-row">
                <span className="lj-kidx-reading-tag" data-kind="on">
                  音 ON
                </span>
                {k.on.length > 0 ? (
                  k.on.map((r) => (
                    <button
                      key={`on-${r}`}
                      type="button"
                      lang="ja"
                      className="lj-kidx-reading-pill"
                      title={`Hear on reading ${r}`}
                      onClick={() =>
                        speakJapanese(katakanaToHiragana(cleanReading(r)), {
                          owner: 'kanji',
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'isolated_vocab',
                        })
                      }
                    >
                      {r}
                    </button>
                  ))
                ) : (
                  <span className="lj-muted" style={{ fontSize: 12 }}>
                    No primary on reading
                  </span>
                )}
              </div>
            </div>

            {/* Mode 1 FSRS / Viterbi / Aura Status + RetentionSemicircleGauge */}
            <div className="lj-kidx-intel-strip">
              <div className="lj-kidx-intel-pills">
                <span
                  className="lj-kidx-meta-pill"
                  style={{
                    borderColor: `${activeTelemetry.stateMeta.accentHex}66`,
                    color: activeTelemetry.stateMeta.accentHex,
                  }}
                >
                  {activeTelemetry.stateMeta.code} · {activeTelemetry.stateMeta.name}
                </span>
                <span className="lj-kidx-meta-pill">
                  {activeTelemetry.seenCount > 0
                    ? `Mode 1 · ${activeTelemetry.accuracyPct}% (${activeTelemetry.seenCount} reps)`
                    : 'Mode 1 · Unseen'}
                </span>
                {activeTelemetry.stabilityDays > 0 && (
                  <span className="lj-kidx-meta-pill">
                    FSRS {activeTelemetry.stabilityDays.toFixed(1)}d
                  </span>
                )}
                <span className="lj-kidx-meta-pill">
                  {activeTelemetry.writingGraduated
                    ? 'Fude Graduated'
                    : activeTelemetry.writingReps > 0
                      ? `Fude · ${activeTelemetry.writingReps} drills`
                      : 'Fude · Ready'}
                </span>
              </div>

              {activeAuras.length > 0 && (
                <div className="lj-kidx-aura-row">
                  {activeAuras.map((aura) => (
                    <span
                      key={aura.type}
                      className="lj-kidx-aura-chip"
                      style={{
                        borderColor: `${aura.primaryHex}66`,
                        color: aura.secondaryHex,
                        background: `${aura.primaryHex}18`,
                      }}
                    >
                      <Sparkles size={10} /> {aura.name} T{aura.tier}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <RetentionSemicircleGauge
              value={activeTelemetry.retrievabilityPct}
              kicker="FSRS · VITERBI"
              title={`Recall Strength · ${active}`}
              subtitle="Live Mode 1 stability and active stage readiness"
              modes={[
                {
                  id: 'kanji',
                  label: `Kanji ${active}`,
                  value: activeTelemetry.retrievabilityPct,
                  footnote:
                    activeTelemetry.seenCount > 0
                      ? `${activeTelemetry.stateMeta.name} · ${activeTelemetry.seenCount} Mode 1 reps`
                      : 'Practice in Mode 1 or Reverse Recall to build FSRS stability',
                },
                {
                  id: 'stage',
                  label: STAGE_ROMAN[k.stage],
                  value: activeKanjiStagePct,
                  footnote: `${STAGE_METADATA[k.stage].title} overall mastery`,
                },
              ]}
              accentColor={STAGE_METADATA[k.stage].accentHex}
              accentColorEnd="#a855f7"
              data-testid="living-index-retention-gauge"
            />

            {/* Cross-Mode Action Bar */}
            <div className="lj-kidx-actions">
              <button
                type="button"
                data-testid="living-index-codex-btn"
                onClick={() => openCodex(active)}
              >
                <BookOpen size={14} /> Open Codex
              </button>
              {openFudeDojo && (
                <button
                  type="button"
                  data-testid="living-index-fude-btn"
                  onClick={() => openFudeDojo(active)}
                >
                  <PenTool size={14} /> Write in Fude 筆
                </button>
              )}
              <button
                type="button"
                data-testid="living-index-words-with-btn"
                onClick={() => {
                  setCh(active);
                  switchTab('words', false, active);
                }}
              >
                Words with {active}
              </button>
            </div>

            {/* Interactive Compound Chips (Hover -> LexiconWordPopover, Click -> AI.RI Audio) */}
            {topCompounds.length > 0 && (
              <div style={{ display: 'grid', gap: 8 }} data-testid="living-index-compounds">
                <div className="lj-kidx-section-head">
                  <h3>Indexed compounds</h3>
                  <span className="lj-muted" style={{ fontSize: 11.5 }}>
                    Hover for Lexicon · Click to hear
                  </span>
                </div>
                <div className="lj-kidx-compounds">
                  {topCompounds.map((w) => (
                    <div key={w.id} className="lj-kidx-compound-card">
                      <InteractiveLexiconToken
                        surface={w.word}
                        reading={w.reading}
                        save={save}
                        dockMode="side"
                        onOpenKanji={openCodex}
                        className="lj-kidx-compound-token"
                      >
                        <span className="lj-kidx-compound-jp" lang="ja">
                          {w.word}
                        </span>
                        <span className="lj-kidx-compound-sub">
                          <span lang="ja">{w.reading}</span> · {w.meaning}
                        </span>
                      </InteractiveLexiconToken>
                      <button
                        type="button"
                        className="lj-kidx-compound-go"
                        title={`Practice ${w.word}`}
                        aria-label={`Practice ${w.word}`}
                        onClick={() => start([w], true)}
                      >
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* In Conversation: Living Route Jump Cards with Completion Status */}
            {choices.length > 0 && (
              <div style={{ display: 'grid', gap: 8 }} data-testid="living-index-routes">
                <div className="lj-kidx-section-head">
                  <h3>In conversation ({choices.length})</h3>
                  {choices.length > 5 && (
                    <button
                      type="button"
                      className="lj-kidx-pill-btn"
                      onClick={() => setShowAllRoutes((prev) => !prev)}
                    >
                      {showAllRoutes ? 'Show fewer' : `All ${choices.length} routes`}
                    </button>
                  )}
                </div>
                <div className="lj-kidx-routes">
                  {visibleRoutes.map((r) => {
                    const pRole = formatPartnerRole(r);
                    const meta =
                      pRole.toLowerCase() === r.register.toLowerCase() ||
                      (pRole === 'Friend' && r.register === 'Friends')
                        ? r.register
                        : `${pRole} · ${r.register}`;
                    const prog = progressFor(save, r, now);
                    const routePct = Math.round((prog.done / 6) * 100);
                    const stateKind =
                      prog.done >= 6
                        ? 'done'
                        : prog.next === 'return' && prog.ready
                          ? 'due'
                          : prog.started
                            ? 'active'
                            : 'new';
                    const stateLabel =
                      stateKind === 'done'
                        ? 'Done 6/6'
                        : stateKind === 'due'
                          ? 'Due'
                          : stateKind === 'active'
                            ? `${prog.done}/6`
                            : 'New';
                    return (
                      <button
                        key={r.id}
                        type="button"
                        className="lj-kidx-route-btn"
                        onClick={() => choose(r)}
                      >
                        <span className="lj-kidx-route-avatar">{pRole[0]}</span>
                        <span className="lj-kidx-route-main">
                          <span className="lj-kidx-route-title">{r.title}</span>
                          <span className="lj-kidx-route-meta">{meta}</span>
                          <span className="lj-kidx-route-bar" aria-hidden="true">
                            <i style={{ width: `${routePct}%` }} />
                          </span>
                        </span>
                        <span className="lj-kidx-route-status" data-state={stateKind}>
                          {stateLabel}
                          <ArrowRight size={14} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </SpotlightGlowCard>

          {/* Non-Clipped AI.RI Kanji Sensei Card */}
          <div className="lj-kidx-sensei-wrap" data-testid="living-index-airi-sensei">
            <div className="lj-kidx-sensei-bar">
              <span className="lj-kicker">AI.RI · Kanji Sensei</span>
              <button
                type="button"
                className="lj-kidx-pill-btn"
                data-testid="living-index-airi-speak"
                onClick={speakAiriKanjiBriefing}
              >
                <Volume2 size={13} /> Speak 「{active}」 briefing
              </button>
            </div>
            <Coach
              {...{ save, update }}
              badge="Kanji Sensei"
              lead={airiInsight.jpLead}
              repeatSpeechJp={airiInsight.repeatJp}
              repeatSpeechPresetId="dictionary_crisp"
              seed={active.charCodeAt(0)}
            >
              {airiInsight.body}
            </Coach>
          </div>
        </div>
      </div>
      </>}
    </div>
  );
}

export function WordPractice({
  save,
  update,
  deck,
  preview,
  exit,
  onComplete,
  pauseMs,
}: LivingProps & {
  deck: Word[];
  preview: boolean;
  exit: () => void;
  onComplete: () => void;
  pauseMs: Readonly<{ current: number }>;
}) {
  const [i, setI] = useState(0);
  const [matches, setMatches] = useState(0);
  const [startXp] = useState(save.totalXp);
  const word = deck[i];
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [i]);

  if (!word) {
    const pct = deck.length > 0 ? Math.round((matches / deck.length) * 100) : 0;
    return (
      <SpotlightGlowCard
        glowColor="emerald"
        intensity="subtle"
        padding="lg"
        radius={18}
        className="lj-summary"
      >
        <div className="lj-kicker">Reverse recall · Session record</div>
        <h1>
          {matches} of {deck.length} matched
        </h1>
        <ProgressiveFluxBar
          progress={pct}
          label="Session accuracy"
          sublabel={`${pct}%`}
          tone={pct >= 75 ? 'emerald' : 'flux'}
          size="sm"
        />
        <p style={{ marginTop: 14 }}>
          Evidence logged · See the Observatory or journal for assistance and retry history.
        </p>
        <button type="button" className="lj-primary" onClick={exit}>
          Back
        </button>
      </SpotlightGlowCard>
    );
  }

  const progressPct = deck.length > 0 ? Math.round((i / deck.length) * 100) : 0;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="lj-heading">
        <div>
          <div className="lj-kicker">
            Vocabulary · {i + 1} / {deck.length}
          </div>
          <h1>Reverse recall</h1>
        </div>
        <button type="button" onClick={exit}>
          <ArrowLeft size={15} /> Back
        </button>
      </div>
      <ProgressiveFluxBar
        progress={progressPct}
        label="Reverse recall deck"
        sublabel={`${i + 1} / ${deck.length}`}
        size="xs"
        tone="flux"
      />
      <WordPrompt
        key={word.id}
        {...{ word, save, update, preview, pauseMs }}
        next={(matched) => {
          setI(i + 1);
          if (matched) setMatches(matches + 1);
          if (i + 1 >= deck.length) onComplete();
        }}
      />
    </div>
  );
}

function WordPrompt({
  save,
  update,
  word: w,
  next,
  preview,
  pauseMs,
}: LivingProps & { word: Word; next: (matched: boolean) => void; preview: boolean; pauseMs: Readonly<{ current: number }> }) {
  const [draft, setDraft] = useState('');
  const [keyboard, setKeyboard] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [started] = useState(Date.now);
  const [pauseAtStart] = useState(() => pauseMs.current);
  const [supported] = useState(
    () => preview || started - (save.living?.pending?.[w.id]?.at ?? 0) < interval
  );
  const [result, setResult] = useState<'match' | 'study' | 'review'>();
  const [listenFirst, setListenFirst] = useState(false);
  const [listenSpeed, setListenSpeed] = useState<1 | 1.15>(1);
  const [heardAudio, setHeardAudio] = useState(false);
  const [replayCount, setReplayCount] = useState(0);
  const [playbackFailed, setPlaybackFailed] = useState<string | null>(null);
  const [textRevealed, setTextRevealed] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [hibikiChip, setHibikiChip] = useState<HibikiOutcomeClassification | null>(null);
  const playSeqRef = useRef(0);
  const log = save.living?.history.at(-1);
  const finish = result === 'match' || result === 'study';

  useEffect(() => {
    const unsub = subscribeJapaneseSpeechState((st) => {
      setSpeaking(st.active);
    });
    return () => unsub();
  }, []);

  const playWordAudio = () => {
    const seq = ++playSeqRef.current;
    setPlaybackFailed(null);
    speakJapanese(w.word, {
      owner: 'kanji',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'isolated_vocab',
      fallbackText: w.reading,
      rate: listenSpeed,
      prefsOverride: listenSpeed !== 1 ? { speedScale: listenSpeed } : undefined,
      onPlaybackStart: () => {
        if (playSeqRef.current !== seq) return;
        setHeardAudio(true);
        setReplayCount((c) => c + 1);
        setPlaybackFailed(null);
      },
      onPlaybackFail: (reason) => {
        if (playSeqRef.current !== seq) return;
        setPlaybackFailed(describeHibikiPlaybackFailure(reason));
      },
    });
  };
  const maskedFrame = useMemo(() => {
    if (!w.usage?.frame) return '';
    return w.usage.frame.includes(w.word) ? w.usage.frame.replaceAll(w.word, '[ ? ]') : '';
  }, [w.usage?.frame, w.word]);

  function submit(studied = false) {
    if (finish || (!studied && (result || !draft.trim()))) return;
    const now = Date.now();
    const id = (save.living?.serial ?? 0) + 1;
    const aids: Array<'example' | 'coach'> = [];
    if (supported || studied || (listenFirst && textRevealed)) aids.push('example');
    if (hintShown) aids.push('coach');
    const matched = !studied && wordMatches(w, draft);
    const elapsedMs = now - started - (pauseMs.current - pauseAtStart);
    if (listenFirst && !studied) {
      setHibikiChip(
        classifyHibikiListeningOutcome({
          correct: matched,
          heardAudio,
          transcriptRevealedBeforeAnswer: textRevealed,
          level: 'isolated_vocab',
        })
      );
      setTextRevealed(true);
    }
    update((s) => {
      let next = recordWord(s, w.id, { now, id, answer: draft, aids, studied, elapsedMs });
      if (listenFirst && !studied) {
        next = recordHibikiListeningOutcome(next, {
          chars: w.kanji,
          level: 'isolated_vocab',
          contextId: w.id,
          spokenText: w.reading,
          wordKey: w.id,
          correct: matched,
          heardAudio,
          transcriptRevealedBeforeAnswer: textRevealed,
          playbackSpeed: listenSpeed,
          elapsedMs,
          choiceCount: 4,
          allowCreateProgress: true,
          nowMs: now,
        });
      }
      return next;
    });
    if (studied) {
      playSound('learned');
    } else if (matched) {
      playSound(aids.length === 0 ? 'perfect' : 'correct');
      speakLivingOutcome('match', id);
    } else {
      playSound('wrong');
    }
    setResult(studied ? 'study' : matched ? 'match' : 'review');
  }

  const requiresKana = ambiguous.has(w.word);
  const part =
    w.usage?.part
      .split(' · ')
      .at(-1)
      ?.replace('い-adjective', 'i-adjective')
      .replace('な-adjective', 'na-adjective')
      .replace('する noun', 'verbal noun') || 'word';

  return (
    <div className="lj-stage">
      <SpotlightGlowCard
        glowColor={result === 'match' ? 'emerald' : 'blue'}
        intensity="subtle"
        padding="lg"
        radius={18}
        className="lj-spot-panel"
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
          <div className="lj-kicker">
            {listenFirst
              ? 'Hibiki · Listen First (Isolated Word)'
              : supported || hintShown
                ? 'Assisted practice'
                : w.usage
                  ? 'Dialogue vocabulary'
                  : w.domain + ' · Lexicon'}
          </div>
          {!finish && (
            <button
              type="button"
              className="lj-kidx-hibiki-toggle"
              aria-pressed={listenFirst}
              data-testid="word-prompt-hibiki-toggle"
              onClick={() => {
                const next = !listenFirst;
                setListenFirst(next);
                setHibikiChip(null);
                if (next) playWordAudio();
              }}
            >
              <Headphones size={13} /> Listen First · 響
            </button>
          )}
        </div>
        {listenFirst && !finish && !textRevealed ? (
          <div style={{ marginBottom: 12, display: 'grid', gap: 8 }}>
            <HibikiWaveformBar
              speaking={speaking}
              label="Listen and type the Japanese word you hear"
              speed={listenSpeed}
              onToggleSpeed={() => setListenSpeed((prev) => (prev === 1 ? 1.15 : 1))}
              onPlay={playWordAudio}
              replayCount={replayCount}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="lj-muted" style={{ fontSize: 12.5 }}>
                {heardAudio
                  ? 'Meaning and text are veiled for independent Hibiki 響 T1 credit.'
                  : 'Play the audio first so playback is confirmed before earning Hibiki 響 T1 credit.'}
              </span>
              <button
                type="button"
                className="lj-kidx-pill-btn"
                onClick={() => setTextRevealed(true)}
              >
                Reveal meaning (assisted)
              </button>
            </div>
            {playbackFailed && (
              <div
                role="status"
                data-testid="word-prompt-playback-error"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 11px',
                  borderRadius: 10,
                  border: '1px solid rgba(253, 230, 138, 0.35)',
                  background: 'rgba(253, 230, 138, 0.08)',
                  color: '#fde68a',
                  fontSize: 12,
                }}
              >
                <span>{playbackFailed}</span>
                <button
                  type="button"
                  className="lj-kidx-pill-btn"
                  onClick={playWordAudio}
                >
                  Retry audio
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <h2>{w.meaning.replace(/ · [^·]*[ぁ-ヿ一-龯].*$/u, '')}</h2>
            <p className="lj-muted">
              Write in Japanese · {part} · {w.usage ? w.usage.register + ' · ' : ''}
              {requiresKana ? 'This spelling has multiple readings. Use kana.' : 'Kana or kanji.'}
            </p>
          </>
        )}
        {hintShown && !finish && (
          <div className="lj-clue" role="note" data-testid="living-word-clue">
            <span>
              {w.reading.length} hiragana · opens with <b lang="ja">「{w.reading[0]}…」</b>
            </span>
            {maskedFrame && <span lang="ja">Context: {maskedFrame}</span>}
          </div>
        )}
        <input
          aria-label="Japanese word"
          lang="ja"
          value={draft}
          disabled={!!result}
          placeholder="日本語で入力…"
          maxLength={100}
          autoComplete="off"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault();
              submit();
            }
          }}
        />
        {!result && (
          <>
            <div className="lj-inline">
              <button type="button" aria-expanded={keyboard} onClick={() => setKeyboard(!keyboard)}>
                Kana keyboard
              </button>
              {!hintShown && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('hint');
                    setHintShown(true);
                  }}
                >
                  <HelpCircle size={15} /> Ask AI.RI
                </button>
              )}
              <button
                type="button"
                className="lj-primary"
                disabled={!draft.trim()}
                onClick={() => submit()}
              >
                Check word
              </button>
            </div>
            {keyboard && (
              <div className="lj-keys">
                <HiraganaKeyboard
                  onChar={(c) => setDraft((s) => (s + c).slice(0, 100))}
                  onModifier={(m) => setDraft((s) => applyHiraganaModifier(s, m))}
                  onClear={() => setDraft('')}
                  onBackspace={() => setDraft((s) => s.slice(0, -1))}
                />
              </div>
            )}
          </>
        )}
        {result && (
          <div role="status" className="lj-result">
            {hibikiChip && (
              <div
                className="lj-kidx-hibiki-chip"
                data-testid="word-prompt-hibiki-chip"
                data-state={
                  hibikiChip.credited
                    ? 'credited'
                    : hibikiChip.assisted
                      ? 'assisted'
                      : 'failed'
                }
              >
                <Headphones size={12} />
                <span>{hibikiChip.badgeLabel}</span>
              </div>
            )}
            <strong>
              {finish
                ? result === 'match'
                  ? 'Matched · ' + log?.outcome
                  : 'Study example'
                : 'Needs review'}
            </strong>
            {finish ? (
              <>
                <p className="lj-jp" lang="ja">
                  {w.word} · {w.reading} <Audio text={w.reading} />
                </p>
                {w.usage && (
                  <p lang="ja">
                    {w.usage.frame} <Audio text={w.usage.frame} />
                  </p>
                )}
                <button
                  type="button"
                  className="lj-primary"
                  onClick={() => next(result === 'match')}
                >
                  Continue <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <div className="lj-inline">
                <button type="button" onClick={() => setResult(undefined)}>
                  Try again
                </button>
              </div>
            )}
          </div>
        )}
        {!finish && (
          <button type="button" onClick={() => submit(true)}>
            Study answer
          </button>
        )}
      </SpotlightGlowCard>
      <Coach {...{ save, update }} state={result} badge="Vocabulary" seed={w.word.charCodeAt(0)}>
        {finish
          ? '「' +
            w.word +
            '」 is read 「' +
            w.reading +
            '」. ' +
            (w.usage
              ? 'In a phrase, 「' + w.usage.frame + '」.'
              : 'The indexed sense here is "' + w.meaning + '".')
          : hintShown
            ? 'Start from the first sound 「' +
              w.reading[0] +
              '…」 (' +
              w.reading.length +
              ' hiragana).' +
              (maskedFrame ? ' Picture it inside 「' + maskedFrame + '」.' : '') +
              ' I logged this clue as assisted practice.'
            : result === 'review'
              ? 'That wording may be possible. I can only check the indexed word here. Try another form or compare the entry.'
              : 'Recall the whole expression from its meaning. I will keep this word separate from sentence work and kanji mastery.'}
      </Coach>
    </div>
  );
}

function HibikiVocabDrill({
  save,
  update,
  questions,
  speed,
  onToggleSpeed,
  exit,
}: LivingProps & {
  questions: HibikiIsolatedVocabQuestion[];
  speed: 1 | 1.15;
  onToggleSpeed: () => void;
  exit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [heardAudio, setHeardAudio] = useState(false);
  const [replayCount, setReplayCount] = useState(0);
  const [playbackFailed, setPlaybackFailed] = useState<string | null>(null);
  const [textRevealed, setTextRevealed] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [startedAt, setStartedAt] = useState(Date.now);
  const [outcome, setOutcome] = useState<HibikiOutcomeClassification | null>(null);
  const [creditedCount, setCreditedCount] = useState(0);
  const [assistedCount, setAssistedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const questionSeqRef = useRef(0);

  const q = questions[index];

  useEffect(() => {
    const unsub = subscribeJapaneseSpeechState((st) => {
      setSpeaking(st.active);
    });
    return () => unsub();
  }, []);

  const playQuestionAudio = (question: HibikiIsolatedVocabQuestion | undefined, pace: number) => {
    if (!question) return;
    const seq = ++questionSeqRef.current;
    setPlaybackFailed(null);
    speakJapanese(question.spokenText, {
      owner: 'kanji',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'isolated_vocab',
      fallbackText: question.fallbackText,
      rate: pace,
      prefsOverride: pace !== 1 ? { speedScale: pace } : undefined,
      onPlaybackStart: () => {
        if (questionSeqRef.current !== seq) return;
        setHeardAudio(true);
        setReplayCount((c) => c + 1);
        setPlaybackFailed(null);
      },
      onPlaybackFail: (reason) => {
        if (questionSeqRef.current !== seq) return;
        setPlaybackFailed(describeHibikiPlaybackFailure(reason));
      },
    });
  };

  // Auto-play the first clip right after the user clicks Start Listen First
  const didAutoStartRef = useRef(false);
  useEffect(() => {
    if (!didAutoStartRef.current && questions[0]) {
      didAutoStartRef.current = true;
      playQuestionAudio(questions[0], speed);
    }
  }, [questions, speed]);

  if (!q) {
    const total = questions.length;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return (
      <SpotlightGlowCard
        glowColor="blue"
        intensity="subtle"
        padding="lg"
        radius={18}
        className="lj-summary"
        data-testid="hibiki-vocab-drill-summary"
      >
        <div className="lj-kicker">Hibiki 響 · Level 1 Isolated Vocabulary</div>
        <h1>
          {creditedCount} of {total} audio-first credited
        </h1>
        <ProgressiveFluxBar
          progress={pct}
          label="Listening accuracy"
          sublabel={`${correctCount}/${total} correct · ${assistedCount} assisted`}
          tone={creditedCount === total ? 'emerald' : 'flux'}
          size="sm"
        />
        <p style={{ marginTop: 14 }}>
          Clean audio-first answers credit Hibiki T1 isolated vocabulary evidence on each constituent kanji.
          Text-assisted answers remain practice without independent listening credit.
        </p>
        <button type="button" className="lj-primary" onClick={exit}>
          Back to Kanji Index
        </button>
      </SpotlightGlowCard>
    );
  }

  const isAnswered = pickedIndex !== null;
  const isCorrect = isAnswered && pickedIndex === q.correctIndex;
  const progressPct = Math.round((index / Math.max(1, questions.length)) * 100);

  const handlePick = (choiceIdx: number) => {
    if (isAnswered) return;
    const right = choiceIdx === q.correctIndex;
    const now = Date.now();
    const elapsedMs = Math.max(0, now - startedAt);
    const classification = classifyHibikiListeningOutcome({
      correct: right,
      heardAudio,
      transcriptRevealedBeforeAnswer: textRevealed,
      level: 'isolated_vocab',
    });

    setPickedIndex(choiceIdx);
    setOutcome(classification);
    setTextRevealed(true);
    if (right) setCorrectCount((c) => c + 1);
    if (classification.credited) setCreditedCount((c) => c + 1);
    if (classification.assisted) setAssistedCount((c) => c + 1);

    update((prev) =>
      recordHibikiListeningOutcome(prev, {
        chars: q.kanjiChars,
        level: 'isolated_vocab',
        contextId: q.id,
        spokenText: q.spokenText,
        wordKey: q.wordKey,
        correct: right,
        heardAudio,
        transcriptRevealedBeforeAnswer: textRevealed,
        playbackSpeed: speed,
        elapsedMs,
        choiceCount: q.choiceCount,
        allowCreateProgress: true,
        nowMs: now,
      })
    );

    if (right) {
      playSound(classification.credited ? 'perfect' : 'correct');
    } else {
      playSound('wrong');
    }
  };

  const handleNext = () => {
    questionSeqRef.current += 1;
    const nextIdx = index + 1;
    setIndex(nextIdx);
    setPickedIndex(null);
    setOutcome(null);
    setTextRevealed(false);
    setHeardAudio(false);
    setReplayCount(0);
    setPlaybackFailed(null);
    setStartedAt(Date.now());
    const nextQ = questions[nextIdx];
    if (nextQ) {
      playQuestionAudio(nextQ, speed);
    } else {
      stopJapaneseSpeech();
    }
  };

  return (
    <div style={{ display: 'grid', gap: 14 }} data-testid="hibiki-vocab-drill">
      <div className="lj-heading">
        <div>
          <div className="lj-kicker">
            Hibiki 響 · Level 1 Isolated Word · {index + 1} / {questions.length}
          </div>
          <h1>Listen First</h1>
        </div>
        <button type="button" onClick={exit}>
          <ArrowLeft size={15} /> Back
        </button>
      </div>

      <ProgressiveFluxBar
        progress={progressPct}
        label="Hibiki listening session"
        sublabel={`${index + 1} / ${questions.length} · Target ${q.targetKanji}`}
        size="xs"
        tone="flux"
      />

      <div className="lj-stage">
        <SpotlightGlowCard
          glowColor={isAnswered ? (isCorrect ? 'emerald' : 'rose') : 'blue'}
          intensity="subtle"
          padding="lg"
          radius={18}
          className="lj-spot-panel"
        >
          <div className="lj-kicker">
            {isAnswered || textRevealed
              ? 'Transcript Revealed'
              : 'Audio Veiled · Choose the meaning you hear'}
          </div>

          <div style={{ margin: '10px 0 12px' }}>
            <HibikiWaveformBar
              speaking={speaking}
              label="VoiSona Ui spoken word"
              speed={speed}
              onToggleSpeed={onToggleSpeed}
              onPlay={() => playQuestionAudio(q, speed)}
              replayCount={replayCount}
            />
          </div>

          {!isAnswered && !textRevealed && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                <span className="lj-muted" style={{ fontSize: 12.5 }}>
                  {heardAudio
                    ? 'Select the matching meaning while text stays veiled to earn T1 Hibiki credit.'
                    : 'Tap Play to confirm audio playback before earning T1 Hibiki credit.'}
                </span>
                <button
                  type="button"
                  className="lj-kidx-pill-btn"
                  data-testid="hibiki-drill-reveal-btn"
                  onClick={() => setTextRevealed(true)}
                >
                  Reveal text (assisted)
                </button>
              </div>
              {playbackFailed && (
                <div
                  role="status"
                  data-testid="hibiki-drill-playback-error"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 11px',
                    borderRadius: 10,
                    marginBottom: 8,
                    border: '1px solid rgba(253, 230, 138, 0.35)',
                    background: 'rgba(253, 230, 138, 0.08)',
                    color: '#fde68a',
                    fontSize: 12,
                  }}
                >
                  <span>{playbackFailed}</span>
                  <button
                    type="button"
                    className="lj-kidx-pill-btn"
                    onClick={() => playQuestionAudio(q, speed)}
                  >
                    Retry audio
                  </button>
                </div>
              )}
            </>
          )}

          {(isAnswered || textRevealed) && (
            <div
              data-testid="hibiki-drill-revealed-word"
              style={{
                padding: '12px 14px',
                borderRadius: 13,
                background: '#050506',
                border: '1px solid rgba(34, 211, 238, 0.25)',
                marginBottom: 10,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 10 }}>
                <strong lang="ja" style={{ fontSize: 28, color: '#ecfeff' }}>
                  {q.word}
                </strong>
                <span lang="ja" style={{ fontSize: 16, color: '#67e8f9' }}>
                  {q.reading}
                </span>
              </div>
              <p className="lj-muted" style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                {q.meaning}
              </p>
            </div>
          )}

          <div className="lj-kidx-hibiki-choices" role="group" aria-label="Listening choices">
            {q.choices.map((choice, cIdx) => {
              const stateAttr = !isAnswered
                ? undefined
                : cIdx === q.correctIndex
                  ? 'correct'
                  : cIdx === pickedIndex
                    ? 'wrong'
                    : 'dim';
              return (
                <button
                  key={choice.id}
                  type="button"
                  className="lj-kidx-hibiki-choice"
                  data-testid={`hibiki-choice-${cIdx}`}
                  data-state={stateAttr}
                  disabled={isAnswered}
                  onClick={() => handlePick(cIdx)}
                >
                  <span>{choice.meaning}</span>
                  {isAnswered && (
                    <span lang="ja" style={{ display: 'block', fontSize: 12.5, opacity: 0.8, marginTop: 2 }}>
                      {choice.word} ({choice.reading})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {isAnswered && outcome && (
            <div role="status" className="lj-result" data-testid="hibiki-drill-result" style={{ marginTop: 14 }}>
              <div
                className="lj-kidx-hibiki-chip"
                data-state={
                  outcome.credited
                    ? 'credited'
                    : outcome.assisted
                      ? 'assisted'
                      : 'failed'
                }
              >
                <Headphones size={12} />
                <span>{outcome.badgeLabel}</span>
              </div>
              <strong>{isCorrect ? 'Recognized by ear' : 'Compare sound and meaning'}</strong>
              <p className="lj-muted" style={{ marginTop: 4 }}>
                {outcome.detailText}
              </p>
              <button
                type="button"
                className="lj-primary"
                data-testid="hibiki-drill-next-btn"
                style={{ marginTop: 10 }}
                onClick={handleNext}
              >
                {index + 1 >= questions.length ? 'View Summary' : 'Next word'} <ArrowRight size={15} />
              </button>
            </div>
          )}
        </SpotlightGlowCard>

        <Coach
          {...{ save, update }}
          badge="Hibiki 響"
          state={isAnswered ? (isCorrect ? 'match' : 'review') : 'guide'}
          seed={q.targetKanji.charCodeAt(0)}
          repeatSpeechJp={isAnswered ? q.spokenText : undefined}
        >
          {isAnswered
            ? `「${q.word}」 is read 「${q.reading}」 (${q.meaning}). Notice how the spoken syllables connect before matching the kanji in your head.`
            : textRevealed
              ? 'Text is revealed, so this item counts as assisted listening practice. Next word, try picking purely from sound first.'
              : 'Train your ear to recognize the whole spoken word before picturing the kanji. Replay as many times as you need.'}
        </Coach>
      </div>
    </div>
  );
}
