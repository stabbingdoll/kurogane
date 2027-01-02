import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, Type, X } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import {
  DISPLAY_PRESETS,
  isDisplayPrefsCustomized,
  JP_FONT_META,
  JpFontStyleId,
  resetDisplayPrefs,
  updateDisplayPrefs,
  useDisplayPrefs,
} from '../../engine/displayPrefs';
import { playSound } from '../../engine/soundEngine';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import './livingUiPrimitives.css';

interface DisplayTweakerToggleProps {
  /** 'down' opens below the button (top bars), 'up' opens above the button (bottom floating pill) */
  popoverDirection?: 'down' | 'up';
  /** 'right' aligns popover right edge to button, 'left' aligns left edge to button */
  popoverAlign?: 'left' | 'right';
  /** Optional labeled pill style for bottom floating launcher */
  variant?: 'icon' | 'pill';
  className?: string;
}

export const DisplayTweakerToggle: React.FC<DisplayTweakerToggleProps> = ({
  popoverDirection = 'down',
  popoverAlign = 'right',
  variant = 'icon',
  className = '',
}) => {
  const prefs = useDisplayPrefs();
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const customized = isDisplayPrefsCustomized(prefs);

  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const posClasses =
    popoverDirection === 'up'
      ? popoverAlign === 'left'
        ? 'bottom-11 left-0'
        : 'bottom-11 right-0'
      : popoverAlign === 'left'
        ? 'top-10 left-0'
        : 'top-10 right-0';

  const uiPct = Math.round(prefs.uiScale * 100);
  const kanjiPct = Math.round(prefs.kanjiScale * 100);
  const textPct = Math.round(prefs.textScale * 100);
  const answerPct = Math.round(prefs.mode1AnswerScale * 100);
  const chibiPct = Math.round(prefs.chibiScale * 100);

  return (
    <div ref={rootRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        data-testid="display-tweaker-toggle"
        data-sfx="custom"
        aria-expanded={open}
        aria-label="Customize UI zoom, Kanji size, and font"
        title="UI & Kanji Size Tweaker (Zoom · Kanji Boost · Font)"
        onClick={() => {
          playSound(open ? 'modalClose' : 'uiClick');
          setOpen((v) => !v);
        }}
        className={
          variant === 'pill'
            ? `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border backdrop-blur-md text-xs font-mono font-semibold transition-all cursor-pointer shadow-lg ${
                isLight
                  ? open || customized
                    ? 'bg-white border-sky-400 text-sky-700'
                    : 'bg-white/90 hover:bg-white border-slate-300 text-slate-700'
                  : open || customized
                    ? 'bg-[#070b14]/92 border-[#38bdf8]/55 text-[#7dd3fc] shadow-[0_0_18px_-6px_rgba(56,189,248,0.65)]'
                    : 'bg-black/75 hover:bg-black/90 border-white/18 text-[#cfd6e3] hover:text-white'
              }`
            : `relative inline-flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-md transition-colors cursor-pointer ${
                isLight
                  ? open || customized
                    ? 'bg-sky-50 hover:bg-sky-100 border-sky-400 text-sky-700 shadow-sm'
                    : 'bg-white/90 hover:bg-white border-slate-300/90 text-slate-800 shadow-sm'
                  : open || customized
                    ? 'bg-[#091322]/90 hover:bg-[#0d1c30] border-[#38bdf8]/55 text-[#7dd3fc] shadow-lg'
                    : 'bg-black/70 hover:bg-black/90 border-white/20 text-[#e4e4e7] hover:text-white shadow-lg'
              }`
        }
      >
        <Type className="w-3.5 h-3.5 shrink-0" />
        {variant === 'pill' && (
          <span>
            Aa{customized ? ` · ${kanjiPct}%` : ''}
          </span>
        )}
        {variant === 'icon' && customized && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#38bdf8]"
          />
        )}
      </button>

      {open && (
        <div
          data-testid="display-tweaker-popover"
          role="dialog"
          aria-label="Display & Kanji Size Tweaker"
          style={{ fontSize: '14px' }}
          className={`absolute ${posClasses} z-50 w-[332px] max-w-[calc(100vw-2rem)] max-h-[82vh] overflow-y-auto rounded-[16px] border p-4 shadow-2xl backdrop-blur-xl space-y-3 animate-fade-up ${
            isLight
              ? 'bg-white/98 border-slate-200 text-slate-900'
              : 'bg-[#070910]/96 border-white/[0.16] text-white'
          }`}
        >
          {/* Header */}
          <div className={`flex items-center justify-between gap-2 pb-2 border-b ${isLight ? 'border-slate-200' : 'border-white/[0.08]'}`}>
            <div className="flex items-center gap-2 min-w-0">
              <Type className={`w-4 h-4 shrink-0 ${isLight ? 'text-sky-600' : 'text-[#38bdf8]'}`} />
              <div className="min-w-0">
                <div className={`text-[13px] font-bold leading-tight truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Display &amp; Kanji Sizer
                </div>
                <div className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-[#8f99ad]'}`}>
                  Saves automatically for your screen
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {customized && (
                <button
                  type="button"
                  data-testid="display-tweaker-reset"
                  data-sfx="custom"
                  title="Reset display settings to default"
                  onClick={() => {
                    playSound('uiClick');
                    resetDisplayPrefs();
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-[7px] text-[10px] font-mono border cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                      : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.10] text-[#9aa5ba] hover:text-white'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
              <button
                type="button"
                aria-label="Close Display Tweaker"
                onClick={() => setOpen(false)}
                className={`p-1 rounded-[7px] cursor-pointer ${
                  isLight
                    ? 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
                    : 'hover:bg-white/10 text-[#9aa5ba] hover:text-white'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 4 Instant Presets */}
          <div className="grid grid-cols-4 gap-1.5">
            {DISPLAY_PRESETS.map((preset) => {
              const active =
                Math.abs(prefs.uiScale - preset.prefs.uiScale) < 0.01 &&
                Math.abs(prefs.kanjiScale - preset.prefs.kanjiScale) < 0.01 &&
                Math.abs(prefs.textScale - preset.prefs.textScale) < 0.01 &&
                Math.abs(prefs.mode1AnswerScale - preset.prefs.mode1AnswerScale) < 0.01 &&
                Math.abs(prefs.chibiScale - preset.prefs.chibiScale) < 0.01 &&
                prefs.jpFont === preset.prefs.jpFont;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`display-preset-${preset.id}`}
                  data-sfx="custom"
                  onClick={() => {
                    playSound('choiceSelect');
                    updateDisplayPrefs(preset.prefs);
                  }}
                  className={`py-1.5 px-1 rounded-[8px] border text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                    isLight
                      ? active
                        ? 'bg-sky-100 border-sky-500 text-sky-900'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                      : active
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8]/55 text-[#7dd3fc]'
                        : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#a7b2c6]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Flux Loading-Bar Draggable Sliders */}
          <div className="lui-scope space-y-3">
            {/* Slider 1: Overall UI Zoom */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                aria-label="Decrease UI zoom"
                onClick={() => updateDisplayPrefs({ uiScale: prefs.uiScale - 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <div className="flex-1 min-w-0">
                <FluxVolumeSlider
                  label="UI Zoom"
                  value={uiPct}
                  min={85}
                  max={130}
                  step={5}
                  unityMark={100}
                  size="sm"
                  showBoostBadge={false}
                  showScale={false}
                  fluxFrom="#1d6ffb"
                  fluxTo="#74e1ff"
                  data-testid="display-ui-scale-slider"
                  readoutTestId="display-ui-scale-val"
                  onChange={(pct) => updateDisplayPrefs({ uiScale: pct / 100 })}
                  onDoubleClickReset={() => updateDisplayPrefs({ uiScale: 1.0 })}
                />
              </div>
              <button
                type="button"
                aria-label="Increase UI zoom"
                onClick={() => updateDisplayPrefs({ uiScale: prefs.uiScale + 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Slider 2: Kanji & Japanese Text Boost */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                aria-label="Decrease Kanji size"
                onClick={() => updateDisplayPrefs({ kanjiScale: prefs.kanjiScale - 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <div className="flex-1 min-w-0">
                <FluxVolumeSlider
                  label="Kanji & Japanese Size"
                  value={kanjiPct}
                  min={100}
                  max={150}
                  step={5}
                  unityMark={100}
                  size="sm"
                  showBoostBadge={false}
                  showScale={false}
                  fluxFrom="#059669"
                  fluxTo="#68e6b0"
                  data-testid="display-kanji-scale-slider"
                  readoutTestId="display-kanji-scale-val"
                  onChange={(pct) => updateDisplayPrefs({ kanjiScale: pct / 100 })}
                  onDoubleClickReset={() => updateDisplayPrefs({ kanjiScale: 1.0 })}
                />
              </div>
              <button
                type="button"
                aria-label="Increase Kanji size"
                onClick={() => updateDisplayPrefs({ kanjiScale: prefs.kanjiScale + 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Slider 3: Hint & Body Copy Size */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                aria-label="Decrease body text size"
                onClick={() => updateDisplayPrefs({ textScale: prefs.textScale - 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <div className="flex-1 min-w-0">
                <FluxVolumeSlider
                  label="Hints & Body Text"
                  value={textPct}
                  min={90}
                  max={130}
                  step={5}
                  unityMark={100}
                  size="sm"
                  showBoostBadge={false}
                  showScale={false}
                  fluxFrom="#d97706"
                  fluxTo="#fde68a"
                  data-testid="display-text-scale-slider"
                  readoutTestId="display-text-scale-val"
                  onChange={(pct) => updateDisplayPrefs({ textScale: pct / 100 })}
                  onDoubleClickReset={() => updateDisplayPrefs({ textScale: 1.0 })}
                />
              </div>
              <button
                type="button"
                aria-label="Increase body text size"
                onClick={() => updateDisplayPrefs({ textScale: prefs.textScale + 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Slider 4: Mode 1 Answer Choice Size */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                data-testid="display-answer-scale-minus"
                aria-label="Decrease Mode 1 answer size"
                onClick={() => updateDisplayPrefs({ mode1AnswerScale: prefs.mode1AnswerScale - 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <div className="flex-1 min-w-0">
                <FluxVolumeSlider
                  label="Mode 1 Answer Size"
                  value={answerPct}
                  min={85}
                  max={180}
                  step={5}
                  unityMark={100}
                  size="sm"
                  showBoostBadge={false}
                  showScale={false}
                  fluxFrom="#0891b2"
                  fluxTo="#67e8f9"
                  data-testid="display-answer-scale-slider"
                  readoutTestId="display-answer-scale-val"
                  onChange={(pct) => updateDisplayPrefs({ mode1AnswerScale: pct / 100 })}
                  onDoubleClickReset={() => updateDisplayPrefs({ mode1AnswerScale: 1.0 })}
                />
              </div>
              <button
                type="button"
                data-testid="display-answer-scale-plus"
                aria-label="Increase Mode 1 answer size"
                onClick={() => updateDisplayPrefs({ mode1AnswerScale: prefs.mode1AnswerScale + 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Slider 5: Chibi Companion Size (AI.RI + Mode 2 Bishoujo Chibis) */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                aria-label="Decrease chibi size"
                onClick={() => updateDisplayPrefs({ chibiScale: prefs.chibiScale - 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <div className="flex-1 min-w-0">
                <FluxVolumeSlider
                  label="Chibi Companion Size"
                  value={chibiPct}
                  min={80}
                  max={200}
                  step={5}
                  unityMark={100}
                  size="sm"
                  showBoostBadge={false}
                  showScale={false}
                  fluxFrom="#7c3aed"
                  fluxTo="#d8b4fe"
                  data-testid="display-chibi-scale-slider"
                  readoutTestId="display-chibi-scale-val"
                  onChange={(pct) => updateDisplayPrefs({ chibiScale: pct / 100 })}
                  onDoubleClickReset={() => updateDisplayPrefs({ chibiScale: 1.0 })}
                />
              </div>
              <button
                type="button"
                aria-label="Increase chibi size"
                onClick={() => updateDisplayPrefs({ chibiScale: prefs.chibiScale + 0.05 })}
                className={`mb-0.5 p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.09] text-[#d4d4d8]'}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Japanese Kanji Font Family */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className={`font-semibold ${isLight ? 'text-slate-800' : 'text-[#dce3f0]'}`}>Kanji Font Style</span>
              <label className={`inline-flex items-center gap-1.5 text-[10px] cursor-pointer select-none ${isLight ? 'text-slate-600' : 'text-[#9aa5ba]'}`}>
                <input
                  type="checkbox"
                  checked={prefs.crispWeight}
                  onChange={(e) => updateDisplayPrefs({ crispWeight: e.target.checked })}
                  className="accent-[#38bdf8] cursor-pointer"
                />
                <span>Bold Strokes</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['noto', 'ud_gothic', 'mincho', 'rounded'] as JpFontStyleId[]).map((fid) => {
                const meta = JP_FONT_META[fid];
                const active = prefs.jpFont === fid;
                return (
                  <button
                    key={fid}
                    type="button"
                    data-testid={`display-font-${fid}`}
                    data-sfx="custom"
                    onClick={() => {
                      playSound('uiClick');
                      updateDisplayPrefs({ jpFont: fid });
                    }}
                    className={`px-2.5 py-1.5 rounded-[8px] border text-left transition-colors cursor-pointer ${
                      isLight
                        ? active
                          ? 'bg-sky-100 border-sky-500 text-sky-950'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                        : active
                          ? 'bg-[#38bdf8]/16 border-[#38bdf8]/55 text-white'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.08] text-[#9aa5ba]'
                    }`}
                  >
                    <div
                      className="text-[11px] font-semibold truncate"
                      style={{ fontFamily: meta.jpStack }}
                    >
                      漢 · {meta.label}
                    </div>
                    <div className="text-[9px] opacity-75 truncate">{meta.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Readability Preview */}
          <div className={`rounded-[10px] border px-3 py-2 space-y-1 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-white/[0.09] bg-black/45'}`}>
            <div className={`text-[9px] font-mono uppercase tracking-[0.14em] ${isLight ? 'text-slate-500' : 'text-[#7c869b]'}`}>
              Live Kanji &amp; Hint Preview
            </div>
            <div
              className={`font-[var(--font-jp)] text-sm leading-snug ${isLight ? 'text-slate-900' : 'text-white'}`}
              lang="ja"
            >
              電車 (でんしゃ) · 教室で漢字を学ぶ
            </div>
            <p className={`text-xs leading-snug ${isLight ? 'text-slate-600' : 'text-[#b4bfd2]'}`}>
              Pairs with 「室」 (room) in 「教室」 · classroom.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
