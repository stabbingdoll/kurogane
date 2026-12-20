import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  HelpCircle,
  Layers,
  Moon,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { ALL_KANJI, getKanjiByChar } from '../../data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES, LEXICON_TOTAL_COUNT } from '../../data/lexiconIndex';
import { ALL_AURA_TYPES } from '../../engine/auras';
import { type ResolvedTheme, useColorMode } from '../../engine/colorMode';
import { useDevModeUnlocked } from '../../engine/devAuth';
import { playSound } from '../../engine/soundEngine';
import {
  DEFAULT_NEON_CONFIG,
  DEFAULT_NEON_LIGHT_PALETTE,
  persistEffectsState,
  triggerNeonReplay,
  updateNeonConfig,
  updateNeonPaletteForTheme,
  useProfile2Effects,
} from '../../engine/profile2EffectsStore';
import { isKanjiAcquainted } from '../../engine/scoring';
import { type UiSkinId } from '../../engine/uiSkin';
import { type PlayerSaveData } from '../../types/kanji';
import { containsKanji } from '../../utils/japanese';
import { SkinSwitcherBar } from '../SkinSwitcherBar';
import { AppGuideModal } from './AppGuideModal';
import GlowingEffect from './GlowingEffect';
import NeonKatakanaPreloader, {
  DEFAULT_NEON_KATAKANA_PALETTE,
  type NeonKatakanaPalette,
} from './NeonKatakanaPreloader';
import { SoundToggle } from './SoundToggle';
import { ThemeModeToggle } from './ThemeModeToggle';

const WORD_PRESETS: Array<{ word: string; label: string; caption: string; kicker: string; tag: string }> = [
  { word: '黒鉄', label: 'kurogane', caption: 'forged', kicker: '鉄 / kurogane-os', tag: 'Kurogane' },
  { word: '鉄', label: 'iron kanji', caption: 'mastered', kicker: '鉄 / stage-i', tag: 'Single Kanji' },
  { word: '極', label: 'kiwami trial', caption: 'sealed', kicker: '極 / mastery', tag: 'Kiwami' },
  { word: '漢字', label: 'kanji forge', caption: 'ready', kicker: '漢 / lexicon', tag: 'Kanji' },
  { word: '美少女', label: 'bishoujo', caption: 'awakened', kicker: '美 / story-vn', tag: 'Bishoujo' },
  { word: '鍛錬', label: 'training', caption: 'begin', kicker: '鍛 / crucible', tag: 'Training' },
  { word: 'ウィンドウ', label: 'window', caption: 'open', kicker: '窓 / mado-os', tag: 'Original' },
];

const DARK_PALETTE_PRESETS: Array<{ name: string; dot: string; palette: NeonKatakanaPalette }> = [
  {
    name: 'Cyber Original',
    dot: '#22c8ff',
    palette: { ...DEFAULT_NEON_KATAKANA_PALETTE },
  },
  {
    name: 'Kurogane Crimson',
    dot: '#ff3b4e',
    palette: {
      background: '#050505',
      glow: '#ff3b4e',
      core: '#ffd6db',
      accent: '#f5d076',
      haze: '#4a0814',
    },
  },
  {
    name: 'Cosmic Violet',
    dot: '#a855f7',
    palette: {
      background: '#030014',
      glow: '#a855f7',
      core: '#f3e8ff',
      accent: '#e59cff',
      haze: '#2e0a5e',
    },
  },
  {
    name: 'Noir Chrome',
    dot: '#e4e4e7',
    palette: {
      background: '#050505',
      glow: '#d4d4d8',
      core: '#ffffff',
      accent: '#f5d076',
      haze: '#27272a',
    },
  },
  {
    name: 'Emerald Matrix',
    dot: '#2ec486',
    palette: {
      background: '#020806',
      glow: '#2ec486',
      core: '#d1fae5',
      accent: '#68e6b0',
      haze: '#063b27',
    },
  },
];

const LIGHT_PALETTE_PRESETS: Array<{ name: string; dot: string; palette: NeonKatakanaPalette }> = [
  {
    name: 'Ceramic Cobalt',
    dot: '#1d4ed8',
    palette: { ...DEFAULT_NEON_LIGHT_PALETTE },
  },
  {
    name: 'Sumi Crimson',
    dot: '#e11d48',
    palette: {
      background: '#ffffff',
      glow: '#e11d48',
      core: '#09090b',
      accent: '#0f172a',
      haze: '#ffe4e6',
    },
  },
  {
    name: 'Gallery Ink',
    dot: '#0f172a',
    palette: {
      background: '#ffffff',
      glow: '#334155',
      core: '#020617',
      accent: '#2563eb',
      haze: '#e2e8f0',
    },
  },
  {
    name: 'Sakura Prism',
    dot: '#7c3aed',
    palette: {
      background: '#ffffff',
      glow: '#7c3aed',
      core: '#1e1b4b',
      accent: '#db2777',
      haze: '#f3e8ff',
    },
  },
  {
    name: 'Jade Paper',
    dot: '#059669',
    palette: {
      background: '#ffffff',
      glow: '#059669',
      core: '#064e3b',
      accent: '#0284c7',
      haze: '#d1fae5',
    },
  },
];

interface BannerShowcaseItem {
  id: string;
  kind: 'brand' | 'word' | 'kanji';
  word: string;
  label: string;
  caption: string;
  kicker: string;
  codexChar: string | null;
}

function buildLearnedBannerSlides(
  save: PlayerSaveData | undefined,
  brandWord: string,
  brandLabel: string,
  brandCaption: string,
  brandKicker: string
): BannerShowcaseItem[] {
  const brandSlide: BannerShowcaseItem = {
    id: 'brand',
    kind: 'brand',
    word: brandWord || '黒鉄',
    label: brandLabel || 'kurogane',
    caption: brandCaption || 'forged',
    kicker: brandKicker || '鉄 / kurogane-os',
    codexChar: null,
  };

  if (!save) return [brandSlide];

  // 1. Collect actual learned WORDS (Mode 2 solved words + Mode 1 Golden Forge discovered lexicon words)
  const wordSlides: BannerShowcaseItem[] = [];
  const seenWords = new Set<string>([brandSlide.word]);

  const mode2Solved = Object.values(save.mode2WordMemory ?? {})
    .filter((m) => m.correctCount > 0 && m.word)
    .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));

  for (const m of mode2Solved) {
    if (seenWords.has(m.word)) continue;
    seenWords.add(m.word);
    const shortMeaning = m.meaning.split('/')[0].split(',')[0].trim().slice(0, 22);
    wordSlides.push({
      id: `m2-${m.wordKey}`,
      kind: 'word',
      word: m.word,
      label: shortMeaning || 'learned word',
      caption: m.reading || 'word',
      kicker: 'LEARNED WORD · CLICK FOR CODEX',
      codexChar:
        (m.targetChar && getKanjiByChar(m.targetChar) ? m.targetChar : null) ||
        Array.from(m.word).find((ch) => containsKanji(ch) && Boolean(getKanjiByChar(ch))) ||
        null,
    });
    if (wordSlides.length >= 16) break;
  }

  if (save.discoveredWordIds && save.discoveredWordIds.length > 0) {
    const discoveredSet = new Set(save.discoveredWordIds);
    for (const entry of ALL_LEXICON_ENTRIES) {
      if (!discoveredSet.has(entry.id)) continue;
      if (seenWords.has(entry.word)) continue;
      seenWords.add(entry.word);
      const shortMeaning = entry.meaning.split('/')[0].split(',')[0].trim().slice(0, 22);
      wordSlides.push({
        id: `lex-${entry.id}`,
        kind: 'word',
        word: entry.word,
        label: shortMeaning || 'forged word',
        caption: entry.reading || 'word',
        kicker: 'FORGED WORD · CLICK FOR CODEX',
        codexChar:
          Array.from(entry.word).find((ch) => containsKanji(ch) && Boolean(getKanjiByChar(ch))) ||
          null,
      });
      if (wordSlides.length >= 24) break;
    }
  }

  // 2. Collect actual learned KANJI (acquainted / mastered / answered correctly)
  const kanjiSlides: BannerShowcaseItem[] = [];
  const learnedKanji = ALL_KANJI.filter((k) => {
    const p = save.progress[k.char];
    return Boolean(p && (isKanjiAcquainted(p) || p.correctCount > 0 || p.mastered));
  }).sort((a, b) => {
    const pa = save.progress[a.char];
    const pb = save.progress[b.char];
    return (pb?.lastSeenAt ?? 0) - (pa?.lastSeenAt ?? 0);
  });

  for (const k of learnedKanji) {
    if (seenWords.has(k.char)) continue;
    seenWords.add(k.char);
    const shortMeaning = (k.allMeanings[0] ?? k.meaning ?? 'kanji').slice(0, 22);
    const reading = k.kun[0] || k.on[0] || 'kanji';
    kanjiSlides.push({
      id: `kanji-${k.char}`,
      kind: 'kanji',
      word: k.char,
      label: shortMeaning,
      caption: reading,
      kicker: 'LEARNED KANJI · CLICK FOR CODEX',
      codexChar: k.char,
    });
    if (kanjiSlides.length >= 20) break;
  }

  // Interleave smoothly: 黒鉄 -> learned word -> learned kanji -> learned word -> learned kanji...
  const result: BannerShowcaseItem[] = [brandSlide];
  const maxPairs = Math.max(wordSlides.length, kanjiSlides.length);
  for (let i = 0; i < maxPairs; i++) {
    if (wordSlides[i]) result.push(wordSlides[i]);
    if (kanjiSlides[i]) result.push(kanjiSlides[i]);
  }
  return result;
}

export interface NeonKatakanaTopBannerProps {
  save?: PlayerSaveData;
  unlockedAuraTypes?: number;
  activeSkin?: UiSkinId;
  onSelectSkin?: (skin: UiSkinId) => void;
  onOpenCodex?: (focusChar?: string | null) => void;
  onOpenAuraShowcase?: () => void;
}

/**
 * Interactive Hero Cyberpunk Neon Banner at the VERY TOP of Profile 2's main menu:
 * - Cycles through 黒鉄 + the player's actual learned Words & learned Kanji
 * - Clicking the big banner opens Codex & Lexicon (focused on the displayed kanji/word)
 * - Clicking the "黒鉄 KUROGANE" pill opens Auras & UI Profiles right on the banner
 * - Houses the sleek [System | Light | Dark] Theme Toggle right at the top-right!
 */
export const NeonKatakanaTopBanner: React.FC<NeonKatakanaTopBannerProps> = ({
  save,
  unlockedAuraTypes = 0,
  activeSkin,
  onSelectSkin,
  onOpenCodex,
  onOpenAuraShowcase,
}) => {
  const { resolvedTheme } = useColorMode();
  const devUnlocked = useDevModeUnlocked();
  const { state, runtime } = useProfile2Effects();
  const config = state.neon;
  const activePalette = config.palettes[resolvedTheme];
  const isLight = resolvedTheme === 'light';

  const [slideIndex, setSlideIndex] = useState(0);
  const [kuroganeMenuOpen, setKuroganeMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const slides = useMemo(
    () =>
      buildLearnedBannerSlides(
        save,
        config.word,
        config.label,
        config.caption,
        config.kicker
      ),
    [save, config.word, config.label, config.caption, config.kicker]
  );

  const useRotation = config.cycleLearned && slides.length > 1;
  const safeIndex = useRotation ? slideIndex % slides.length : 0;
  const activeSlide = slides[safeIndex] ?? slides[0];

  // Close Kurogane quick menu when clicking outside
  useEffect(() => {
    if (!kuroganeMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setKuroganeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [kuroganeMenuOpen]);

  const stepSlide = (delta: number) => {
    if (slides.length <= 1) {
      triggerNeonReplay();
      return;
    }
    setSlideIndex((prev) => (prev + delta + slides.length) % slides.length);
  };

  const learnedWordCount = useMemo(
    () => slides.filter((s) => s.kind === 'word').length,
    [slides]
  );
  const learnedKanjiCount = useMemo(
    () => slides.filter((s) => s.kind === 'kanji').length,
    [slides]
  );

  return (
    <div
      data-testid="profile2-neon-katakana-top-banner"
      className={`relative mb-5 rounded-[8px] border ${
        isLight ? 'border-slate-200 bg-white' : 'border-white/[0.12] bg-black'
      }`}
    >
      <GlowingEffect targetId="top-banner" targetLabel="Neon Top Banner" />

      {/* TOP-LEFT OVERLAY: Clickable "黒鉄 KUROGANE" Brand Pill -> Reveals Auras & UI Profiles */}
      <div
        ref={menuRef}
        className="absolute top-3 left-3 z-30 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          data-testid="banner-kurogane-menu-btn"
          onClick={(e) => {
            e.stopPropagation();
            setKuroganeMenuOpen((o) => !o);
          }}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-md text-xs font-semibold transition-all cursor-pointer shadow-lg ${
            isLight
              ? 'bg-white/90 hover:bg-white border-slate-300/90 text-slate-900'
              : 'bg-black/68 hover:bg-black/88 border-white/20 text-white'
          }`}
          title="Click Kurogane for Auras & UI Profiles"
        >
          <span
            data-keep-dark="true"
            data-keep-white="true"
            className="w-5 h-5 rounded-full bg-[#0f172a] border border-white/25 inline-flex items-center justify-center font-[var(--font-kanji)] text-[11px] text-white"
          >
            鉄
          </span>
          <span className="tracking-wide">KUROGANE</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
              isLight ? 'bg-slate-100 text-slate-600' : 'bg-white/10 text-[#d8b4fe]'
            }`}
          >
            {devUnlocked ? 'Auras · Profiles' : 'Auras · Codex'}
          </span>
        </button>

        {/* Integrated Kurogane Popover: Auras + Codex + Profiles */}
        {kuroganeMenuOpen && (
          <div
            data-testid="banner-kurogane-popover"
            className={`absolute top-11 left-0 z-50 w-[348px] max-w-[calc(100vw-2.5rem)] rounded-[10px] border p-3.5 shadow-2xl backdrop-blur-xl space-y-3 ${
              isLight
                ? 'bg-white/98 border-slate-200 text-slate-900'
                : 'bg-[#09090d]/96 border-white/[0.16] text-white'
            }`}
          >
            <div
              className={`flex items-center justify-between gap-2 pb-2 border-b ${
                isLight ? 'border-slate-200' : 'border-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#a855f7]" />
                <span className="text-xs font-semibold">Kurogane · Auras &amp; Profiles</span>
              </div>
              <button
                type="button"
                onClick={() => setKuroganeMenuOpen(false)}
                aria-label="Close Kurogane menu"
                className={`p-1 rounded opacity-70 hover:opacity-100 cursor-pointer ${
                  isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/10 text-white'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {onOpenAuraShowcase && (
                <button
                  type="button"
                  data-testid="banner-open-auras-btn"
                  onClick={() => {
                    setKuroganeMenuOpen(false);
                    onOpenAuraShowcase();
                  }}
                  className={`squircle-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold border cursor-pointer ${
                    isLight
                      ? 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-slate-900'
                      : 'bg-gradient-to-r from-[#a855f7]/20 to-[#38bdf8]/18 hover:from-[#a855f7]/30 hover:to-[#38bdf8]/26 border-[#c084fc]/35 text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#a855f7]" />
                  <span>Auras</span>
                  <span className="font-mono text-[11px] opacity-80">
                    {unlockedAuraTypes}/{ALL_AURA_TYPES.length}
                  </span>
                </button>
              )}

              {onOpenCodex && (
                <button
                  type="button"
                  data-testid="banner-open-codex-btn"
                  onClick={() => {
                    setKuroganeMenuOpen(false);
                    onOpenCodex(null);
                  }}
                  className={`squircle-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold border cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-900'
                      : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-white'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#d97706]" />
                  <span>Codex ({LEXICON_TOTAL_COUNT.toLocaleString()})</span>
                </button>
              )}
            </div>

            {devUnlocked && activeSkin && onSelectSkin && (
              <div
                className={`space-y-1.5 pt-2 border-t ${
                  isLight ? 'border-slate-200' : 'border-white/[0.08]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider opacity-70">
                  <Layers className="w-3 h-3" />
                  <span>UI Profiles &amp; Saved Checkpoints (Dev)</span>
                </div>
                <SkinSwitcherBar
                  activeSkin={activeSkin}
                  onSelectSkin={(next) => {
                    onSelectSkin(next);
                    setKuroganeMenuOpen(false);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* TOP-RIGHT OVERLAY: Quick ? Guide + Sound FX Toggle + Sleek Theme Toggler ([System | Light | Dark]) */}
      <div
        className="absolute top-3 right-3 z-30 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          data-testid="open-app-guide-btn"
          data-sfx="custom"
          aria-label="How Kurogane works — open guide"
          title="How Kurogane Works · Quick Guide"
          onClick={() => {
            playSound('modalOpen');
            setKuroganeMenuOpen(false);
            setGuideOpen(true);
          }}
          className={`inline-flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-md transition-colors cursor-pointer ${
            isLight
              ? 'bg-white/90 hover:bg-white border-slate-300/90 text-slate-800 shadow-sm'
              : 'bg-black/70 hover:bg-black/90 border-white/20 text-[#e4e4e7] hover:text-white shadow-lg'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
        </button>
        <SoundToggle />
        <ThemeModeToggle compact />
      </div>

      {guideOpen && <AppGuideModal onClose={() => setGuideOpen(false)} />}

      {/* BOTTOM-CENTER / RIGHT SUBTLE LEARNED-ROTATION CONTROLS */}
      <div
        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {useRotation && (
          <div
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border backdrop-blur-md text-[10px] font-mono shadow-sm ${
              isLight
                ? 'bg-white/85 border-slate-300/80 text-slate-700'
                : 'bg-black/65 border-white/15 text-[#d4d4d8]'
            }`}
          >
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              aria-label="Previous learned kanji or word"
              className="p-0.5 hover:opacity-100 opacity-75 cursor-pointer"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <span className="px-1 whitespace-nowrap">
              {activeSlide.kind === 'brand'
                ? `KUROGANE · ${learnedWordCount}W ${learnedKanjiCount}K`
                : activeSlide.kind === 'word'
                  ? `WORD ${safeIndex}/${slides.length - 1}`
                  : `KANJI ${safeIndex}/${slides.length - 1}`}
            </span>
            <button
              type="button"
              onClick={() => stepSlide(1)}
              aria-label="Next learned kanji or word"
              className="p-0.5 hover:opacity-100 opacity-75 cursor-pointer"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* CLICKABLE CYBERPUNK NEON STAGE -> Seamless Kanji-to-Kanji Morph & Click to Open Codex */}
      <div
        className="rounded-[inherit] overflow-hidden cursor-pointer"
        title={
          activeSlide.codexChar
            ? `Click to inspect 「${activeSlide.word}」 in Codex & Lexicon`
            : 'Click to open Codex & 6,022 Lexicon'
        }
      >
        <NeonKatakanaPreloader
          key={`${runtime.neonReplayKey}-${resolvedTheme}-${config.loop ? 'loop' : 'once'}`}
          word={activeSlide.word}
          label={activeSlide.label}
          caption={activeSlide.caption}
          kicker=""
          hintText="click for codex & lexicon"
          hideTopRightHud
          palette={activePalette}
          lightSurface={isLight}
          durationMs={config.durationMs}
          density={config.density}
          loop={config.loop}
          hud={config.hud}
          interactive={config.interactive}
          height={`${config.heightPx}px`}
          onCycleEnd={() => {
            if (useRotation) {
              setSlideIndex((prev) => (prev + 1) % slides.length);
            }
          }}
          onGateClick={
            onOpenCodex
              ? () => {
                  playSound('modalOpen');
                  setKuroganeMenuOpen(false);
                  onOpenCodex(activeSlide.codexChar);
                }
              : undefined
          }
        >
          <div
            className={`w-full h-full flex flex-col items-center justify-center gap-3 text-center p-6 ${
              isLight ? 'bg-white text-slate-900' : 'bg-[#060608] text-white'
            }`}
          >
            <div className="text-[11px] font-mono uppercase tracking-[0.22em] opacity-65">
              Gate Opened · Slit Reveal Complete
            </div>
            <div className="font-[var(--font-jp)] text-5xl font-bold" lang="ja">
              {activeSlide.word}
            </div>
            <button
              type="button"
              onClick={triggerNeonReplay}
              data-keep-white={!isLight ? undefined : 'true'}
              className={`mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-xs font-semibold cursor-pointer ${
                isLight
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-white text-black hover:bg-white/90'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Replay Banner
            </button>
          </div>
        </NeonKatakanaPreloader>
      </div>
    </div>
  );
};

/**
 * Bottom editor panel controlling the live Neon Kanji / Katakana Banner at the top of Profile 2,
 * housed inside the collapsible Dev Only section.
 */
export const NeonKatakanaBottomEditor: React.FC = () => {
  const { resolvedTheme, setPreference } = useColorMode();
  const { state } = useProfile2Effects();
  const config = state.neon;
  const [editTheme, setEditTheme] = useState<ResolvedTheme>(resolvedTheme);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeEditTheme = editTheme;
  const activePalette = config.palettes[activeEditTheme];
  const palettePresets = activeEditTheme === 'light' ? LIGHT_PALETTE_PRESETS : DARK_PALETTE_PRESETS;

  const switchEditTheme = (theme: ResolvedTheme) => {
    setEditTheme(theme);
    setPreference(theme);
  };

  const applyWordPreset = (preset: (typeof WORD_PRESETS)[number]) => {
    updateNeonConfig({
      word: preset.word,
      label: preset.label,
      caption: preset.caption,
      kicker: preset.kicker,
      cycleLearned: false,
    });
    triggerNeonReplay();
  };

  const handleSave = () => {
    persistEffectsState(true);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleCopyConfig = () => {
    navigator.clipboard?.writeText(JSON.stringify(config, null, 2)).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleReset = () => {
    updateNeonConfig({
      word: DEFAULT_NEON_CONFIG.word,
      label: DEFAULT_NEON_CONFIG.label,
      caption: DEFAULT_NEON_CONFIG.caption,
      kicker: DEFAULT_NEON_CONFIG.kicker,
      durationMs: DEFAULT_NEON_CONFIG.durationMs,
      density: DEFAULT_NEON_CONFIG.density,
      heightPx: DEFAULT_NEON_CONFIG.heightPx,
      loop: DEFAULT_NEON_CONFIG.loop,
      hud: DEFAULT_NEON_CONFIG.hud,
      interactive: DEFAULT_NEON_CONFIG.interactive,
      cycleLearned: true,
    });
    updateNeonPaletteForTheme('dark', { ...DEFAULT_NEON_KATAKANA_PALETTE });
    updateNeonPaletteForTheme('light', { ...DEFAULT_NEON_LIGHT_PALETTE });
    triggerNeonReplay();
  };

  return (
    <section
      data-testid="profile2-neon-katakana-sandbox"
      className="relative mt-5 profile2-outline-box rounded-[8px] bg-[#08080a] border border-white/[0.10] p-5 sm:p-6 space-y-4"
    >
      <GlowingEffect targetId="bottom-banner-editor" targetLabel="Banner Editor" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#a1a1aa]">
            <Sparkles className="w-3 h-3 text-[#22c8ff]" />
            Top Banner Editor · Dark &amp; Light Palettes
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-white mt-0.5">
            Neon Kanji / Katakana Banner Editor
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Dark / Light Theme Edit Switch */}
          <div className="inline-flex items-center rounded-[6px] border border-white/[0.12] bg-black p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => switchEditTheme('dark')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] cursor-pointer transition-colors ${
                activeEditTheme === 'dark'
                  ? 'bg-white/18 text-white font-semibold'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              <Moon className="w-3 h-3" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => switchEditTheme('light')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] cursor-pointer transition-colors ${
                activeEditTheme === 'light'
                  ? 'bg-white/18 text-white font-semibold'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              <Sun className="w-3 h-3" />
              Light
            </button>
          </div>

          <button
            type="button"
            onClick={triggerNeonReplay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-xs font-medium text-white cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Replay
          </button>
          <button
            type="button"
            onClick={handleSave}
            data-keep-white="true"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold cursor-pointer"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {savedNotice ? 'Saved!' : 'Save'}
          </button>
          <button
            type="button"
            onClick={handleCopyConfig}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs text-[#e4e4e7] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#68e6b0]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'JSON'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] text-xs text-[#a1a1aa] hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Kanji / Text & Presets */}
        <div className="lg:col-span-5 rounded-[8px] border border-white/[0.08] bg-[#0b0b0e] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
              Kanji / Word &amp; Labels
            </span>
            <button
              type="button"
              onClick={() => updateNeonConfig({ cycleLearned: !config.cycleLearned })}
              className={`px-2 py-0.5 rounded-[5px] text-[10px] font-mono border cursor-pointer ${
                config.cycleLearned
                  ? 'bg-[#0284c7]/20 border-[#38bdf8]/45 text-[#38bdf8] font-semibold'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
              }`}
            >
              Cycle Learned: {config.cycleLearned ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {WORD_PRESETS.map((p) => (
              <button
                key={p.word}
                type="button"
                onClick={() => applyWordPreset(p)}
                className={`px-2.5 py-1 rounded-[6px] text-xs border transition-colors cursor-pointer ${
                  config.word === p.word && !config.cycleLearned
                    ? 'bg-white/15 border-white/35 text-white font-semibold'
                    : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.10] text-[#d4d4d8]'
                }`}
              >
                <span className="font-[var(--font-jp)] mr-1" lang="ja">
                  {p.word}
                </span>
                <span className="text-[10px] text-[#8d98ad]">{p.tag}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <label className="block space-y-1 col-span-2">
              <span className="text-[11px] text-[#a1a1aa]">Anchor Brand Kanji / Word</span>
              <input
                type="text"
                value={config.word}
                onChange={(e) => updateNeonConfig({ word: e.target.value })}
                placeholder="Type any kanji, e.g. 鉄 or 黒鉄"
                className="w-full px-3 py-1.5 rounded-[6px] bg-black border border-white/[0.14] text-sm text-white font-[var(--font-jp)] focus:outline-none focus:border-white/40"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#a1a1aa]">Top Decode Label</span>
              <input
                type="text"
                value={config.label}
                onChange={(e) => updateNeonConfig({ label: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.14] text-xs text-white font-mono focus:outline-none focus:border-white/40"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#a1a1aa]">Bottom Caption</span>
              <input
                type="text"
                value={config.caption}
                onChange={(e) => updateNeonConfig({ caption: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.14] text-xs text-white font-mono focus:outline-none focus:border-white/40"
              />
            </label>
          </div>
        </div>

        {/* Middle: Colors & Palette Presets */}
        <div className="lg:col-span-4 rounded-[8px] border border-white/[0.08] bg-[#0b0b0e] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
              {activeEditTheme === 'light' ? 'Light Mode Palette' : 'Dark Mode Palette'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {palettePresets.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => updateNeonPaletteForTheme(activeEditTheme, { ...preset.palette })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] bg-white/[0.04] hover:bg-white/[0.11] border border-white/[0.10] text-[#e4e4e7] cursor-pointer"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: preset.dot }} />
                {preset.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 pt-1">
            {(
              [
                { key: 'background', title: 'Background' },
                { key: 'glow', title: 'Neon Glow' },
                { key: 'core', title: 'Hot Core' },
                { key: 'accent', title: 'Accent / Glitch' },
                { key: 'haze', title: 'Floor Haze' },
              ] as Array<{ key: keyof NeonKatakanaPalette; title: string }>
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.10] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-[#e4e4e7] truncate">{item.title}</div>
                  <div className="text-[10px] font-mono text-[#7c869b]">{activePalette[item.key]}</div>
                </div>
                <input
                  type="color"
                  value={activePalette[item.key]}
                  onChange={(e) =>
                    updateNeonPaletteForTheme(activeEditTheme, { [item.key]: e.target.value })
                  }
                  className="w-6 h-6 rounded border border-white/20 bg-transparent p-0 cursor-pointer shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Right: Speed, Rain Density, Height & Playback Toggles */}
        <div className="lg:col-span-3 rounded-[8px] border border-white/[0.08] bg-[#0b0b0e] p-4 space-y-3">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
            Speed, Size &amp; Playback
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#d4d4d8]">Load Speed</span>
              <span className="font-mono tabular-nums text-white">{(config.durationMs / 1000).toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={800}
              max={8000}
              step={200}
              value={config.durationMs}
              onChange={(e) => updateNeonConfig({ durationMs: Number(e.target.value) })}
              className="w-full accent-white h-1.5 rounded-lg cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#d4d4d8]">Data Rain Density</span>
              <span className="font-mono tabular-nums text-white">{config.density.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={config.density}
              onChange={(e) => updateNeonConfig({ density: Number(e.target.value) })}
              className="w-full accent-white h-1.5 rounded-lg cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#d4d4d8]">Banner Height</span>
              <span className="font-mono tabular-nums text-white">{config.heightPx}px</span>
            </div>
            <input
              type="range"
              min={180}
              max={520}
              step={10}
              value={config.heightPx}
              onChange={(e) => updateNeonConfig({ heightPx: Number(e.target.value) })}
              className="w-full accent-white h-1.5 rounded-lg cursor-pointer"
            />
          </label>

          <div className="space-y-1.5 pt-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => updateNeonConfig({ loop: !config.loop })}
              className={`w-full px-2.5 py-1.5 rounded-[6px] border text-left flex items-center justify-between cursor-pointer ${
                config.loop
                  ? 'bg-white/15 border-white/35 text-white font-medium'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#d4d4d8]'
              }`}
            >
              <span>Playback Mode</span>
              <span className="font-mono text-[10px]">{config.loop ? 'LOOP' : 'ONE-SHOT OPEN'}</span>
            </button>

            <button
              type="button"
              onClick={() => updateNeonConfig({ hud: !config.hud })}
              className={`w-full px-2.5 py-1.5 rounded-[6px] border text-left flex items-center justify-between cursor-pointer ${
                config.hud
                  ? 'bg-white/15 border-white/35 text-white font-medium'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
              }`}
            >
              <span>HUD Corners</span>
              <span className="font-mono text-[10px]">{config.hud ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => updateNeonConfig({ interactive: !config.interactive })}
              className={`w-full px-2.5 py-1.5 rounded-[6px] border text-left flex items-center justify-between cursor-pointer ${
                config.interactive
                  ? 'bg-white/15 border-white/35 text-white font-medium'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
              }`}
            >
              <span>Cursor Scatter</span>
              <span className="font-mono text-[10px]">{config.interactive ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
