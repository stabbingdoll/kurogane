import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Sparkles, Volume2 } from 'lucide-react';
import {
  inspectJapaneseWord,
  type InspectedWordLexicon,
} from '../../engine/lexiconInspector';
import { speakAiriVoice } from '../../utils/japaneseSpeech';
import type { PlayerSaveData } from '../../types/kanji';
import { PitchAccentBadge } from './PitchAccentBadge';

interface InteractiveLexiconTokenProps {
  surface: string;
  reading?: string;
  showFurigana?: boolean;
  showRomaji?: boolean;
  romajiOverride?: string;
  save?: PlayerSaveData;
  className?: string;
  /** Optional click hook (e.g., to append word in Word Bank or notify AI.RI) */
  onWordClick?: (info: InspectedWordLexicon) => void;
  /** Optional hook to jump straight to a kanji inside Codex */
  onOpenKanji?: (char: string) => void;
  /** When true, suppresses hover/click meaning reveals (e.g., hidden target in Mode 1 before reveal) */
  disablePopover?: boolean;
  /** Optional custom children inside the button (defaults to ruby/surface text) */
  children?: React.ReactNode;
}

/**
 * Interactive Japanese Word / Kanji Token with Hover + Click Lexicon & Live Aura 2.0 Popover.
 *
 * - Hovering any word inside Living Japanese or Mode 1 sentences opens a crisp floating
 *   Lexicon & Kanji Aura card showing full meaning, reading, Mode 1 mastery, and live Aura tiers.
 * - Clicking speaks the word via VoiSona `Ui` (`dictionary_crisp`) and invokes optional `onWordClick`.
 * - Clicking any component kanji chip inside the popover has `Ui` / AI.RI pronounce and introduce that kanji!
 */
const LEX_POPOVER_OPEN_EVENT = 'kurogane:lex-popover-open';
let nextLexPopoverId = 1;

export function InteractiveLexiconToken({
  surface,
  reading,
  showFurigana = false,
  showRomaji = false,
  romajiOverride,
  save,
  className = 'lj-ruby-speak',
  onWordClick,
  onOpenKanji,
  disablePopover = false,
  children,
}: InteractiveLexiconTokenProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const instanceIdRef = useRef<number>(0);
  if (instanceIdRef.current === 0) {
    instanceIdRef.current = nextLexPopoverId++;
  }
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    placeAbove: true,
  });

  const info = useMemo(
    () => (open ? inspectJapaneseWord(surface, reading, save) : null),
    [open, surface, reading, save]
  );

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cardWidth = 310;
    const vw = window.innerWidth;
    const clampedLeft = Math.max(
      12,
      Math.min(vw - cardWidth - 12, rect.left + rect.width / 2 - cardWidth / 2)
    );
    const placeAbove = rect.top > 260;
    setPos({
      top: placeAbove ? rect.top - 10 : rect.bottom + 10,
      left: clampedLeft,
      placeAbove,
    });
  };

  const openCard = () => {
    if (disablePopover) return;
    clearCloseTimer();
    window.dispatchEvent(
      new CustomEvent<number>(LEX_POPOVER_OPEN_EVENT, { detail: instanceIdRef.current })
    );
    updatePosition();
    setOpen(true);
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 150);
  };

  useEffect(() => {
    const onOtherOpen = (ev: Event) => {
      const otherId = (ev as CustomEvent<number>).detail;
      if (otherId !== instanceIdRef.current) {
        clearCloseTimer();
        setOpen(false);
      }
    };
    window.addEventListener(LEX_POPOVER_OPEN_EVENT, onOtherOpen);
    return () => window.removeEventListener(LEX_POPOVER_OPEN_EVENT, onOtherOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (triggerRef.current?.contains(t) || popoverRef.current?.contains(t)) return;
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
  }, [open]);

  useEffect(() => () => clearCloseTimer(), []);

  const handleTriggerClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const resolved = inspectJapaneseWord(surface, reading, save);
    speakAiriVoice(resolved.spokenJp, {
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'isolated_vocab',
      force: true,
    });
    if (onWordClick) {
      // Close popover after click-to-insert / action so neighboring Word Bank chips stay 100% unobstructed!
      clearCloseTimer();
      setOpen(false);
      onWordClick(resolved);
      return;
    }
    if (!disablePopover) {
      window.dispatchEvent(
        new CustomEvent<number>(LEX_POPOVER_OPEN_EVENT, { detail: instanceIdRef.current })
      );
      updatePosition();
      setOpen(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-sfx="custom"
        data-testid="lexicon-hover-token"
        data-word={surface}
        className={className}
        onMouseEnter={openCard}
        onMouseLeave={scheduleClose}
        onFocus={openCard}
        onBlur={scheduleClose}
        onClick={handleTriggerClick}
      >
        {children ?? (
          <>
            {showFurigana && reading && reading !== surface ? (
              <ruby>
                {surface}
                <rt>{reading}</rt>
              </ruby>
            ) : (
              <span>{surface}</span>
            )}
            {showRomaji && (
              <span className="block text-[10px] font-mono text-[#8fa4c8] mt-0.5 leading-none">
                {romajiOverride ?? ''}
              </span>
            )}
          </>
        )}
      </button>

      {open &&
        info &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="tooltip"
            data-testid="lexicon-word-popover"
            className="kurogane-lex-popover"
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              transform: pos.placeAbove ? 'translateY(-100%)' : 'none',
              zIndex: 9999,
            }}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
          >
            <div className="kurogane-lex-head">
              <div className="kurogane-lex-word-block">
                <span className="kurogane-lex-jp" lang="ja">
                  {info.surface}
                </span>
                {info.reading && info.reading !== info.surface && (
                  <span className="kurogane-lex-kana" lang="ja">
                    {info.reading}
                  </span>
                )}
                {info.romaji && (
                  <span className="kurogane-lex-romaji">{info.romaji}</span>
                )}
              </div>
              <div className="kurogane-lex-head-actions">
                <span className="kurogane-lex-role">{info.roleLabel}</span>
                <button
                  type="button"
                  data-sfx="custom"
                  className="kurogane-lex-audio-btn"
                  title={`Hear Ui pronounce ${info.surface}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    speakAiriVoice(info.spokenJp, {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      speechKind: 'isolated_vocab',
                      force: true,
                    });
                  }}
                >
                  <Volume2 size={13} />
                </button>
              </div>
            </div>

            <div className="kurogane-lex-meaning">{info.meaning}</div>

            <div style={{ marginBottom: 8 }}>
              <PitchAccentBadge word={info.surface} reading={info.reading} compact />
            </div>

            {info.exampleFrame && (
              <div
                className="kurogane-lex-frame"
                style={{
                  fontSize: '12px',
                  padding: '5px 8px',
                  borderRadius: '8px',
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.2)',
                  marginBottom: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                }}
              >
                <span lang="ja" style={{ opacity: 0.92 }}>
                  例: {info.exampleFrame}
                </span>
                <button
                  type="button"
                  data-sfx="custom"
                  className="kurogane-lex-audio-btn"
                  title="Hear natural usage frame"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakAiriVoice(info.exampleFrame!, {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      speechKind: 'sentence',
                      force: true,
                    });
                  }}
                >
                  <Volume2 size={11} />
                </button>
              </div>
            )}

            {info.kanjiDetails.length > 0 && (
              <div className="kurogane-lex-kanji-list">
                {info.kanjiDetails.map((kd) => (
                  <div key={kd.char} className="kurogane-lex-kanji-row">
                    <button
                      type="button"
                      data-sfx="custom"
                      data-testid={`lexicon-kanji-chip-${kd.char}`}
                      className="kurogane-lex-kanji-glyph"
                      title={`Click to hear AI.RI / Ui speak 「${kd.char}」 (${kd.primaryReading})`}
                      onClick={(e) => {
                        e.stopPropagation();
                        speakAiriVoice(
                          `${kd.char}。読み方は、${kd.primaryReading || kd.char}。`,
                          {
                            emotion: 'normal',
                            voisonaPresetId: 'dictionary_crisp',
                            speechKind: 'sentence',
                            force: true,
                          }
                        );
                      }}
                    >
                      <span lang="ja">{kd.char}</span>
                    </button>
                    <div className="kurogane-lex-kanji-meta">
                      <div className="kurogane-lex-kanji-top">
                        <strong>{kd.meaning}</strong>
                        <span className="kurogane-lex-jlpt">{kd.jlpt}</span>
                        <span
                          className={`kurogane-lex-status ${
                            kd.masteredInMode1
                              ? 'is-mastered'
                              : kd.seenInMode1
                                ? 'is-practiced'
                                : 'is-unseen'
                          }`}
                        >
                          {kd.masteredInMode1
                            ? 'Mode 1 Mastered'
                            : kd.seenInMode1
                              ? `Mode 1 · ${kd.mode1AccuracyPct}%`
                              : 'Unseen'}
                        </span>
                      </div>
                      <div className="kurogane-lex-auras">
                        {kd.topAuras.length > 0 ? (
                          kd.topAuras.map((a) => (
                            <span
                              key={a.type}
                              className="kurogane-lex-aura-pill"
                              style={{
                                borderColor: `${a.primaryHex}88`,
                                color: a.secondaryHex,
                                background: `${a.primaryHex}1f`,
                              }}
                            >
                              <Sparkles size={9} /> {a.name} T{a.tier}
                            </span>
                          ))
                        ) : (
                          <span className="kurogane-lex-aura-dim">
                            {kd.primaryReading ? `Reading: ${kd.primaryReading}` : 'No Aura yet'}
                          </span>
                        )}
                        {onOpenKanji && (
                          <button
                            type="button"
                            className="kurogane-lex-codex-link"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpen(false);
                              onOpenKanji(kd.char);
                            }}
                          >
                            <BookOpen size={10} /> Codex
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="kurogane-lex-airi-note">
              <span className="kurogane-lex-airi-tag">AI.RI</span>
              <span>{info.airiNote}</span>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
