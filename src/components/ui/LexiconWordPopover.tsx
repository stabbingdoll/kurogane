import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Sparkles, Volume2 } from 'lucide-react';
import {
  inspectJapaneseWord,
  type InspectedWordLexicon,
} from '../../engine/lexiconInspector';
import { KUMI_CATEGORY_META } from '../../engine/kumiClassifier';
import { speakAiriVoice } from '../../utils/japaneseSpeech';
import type { PlayerSaveData } from '../../types/kanji';
import { PitchAccentBadge } from './PitchAccentBadge';

export type LexiconDockMode = 'auto' | 'side' | 'inline';

interface InteractiveLexiconTokenProps {
  /** Optional contextual sense and per-kanji detail for a selected study word. */
  sense?: string;
  kanjiNote?: (char: string) => React.ReactNode;
  pronunciation?: (char: string) => string | undefined;
  triggerProps?: Pick<React.ButtonHTMLAttributes<HTMLButtonElement>, 'draggable' | 'onDragStart' | 'onDragEnd' | 'aria-pressed' | 'aria-label' | 'title'> & { 'data-testid'?: string };
  onPronounce?: () => void;
  surface: string;
  reading?: string;
  showFurigana?: boolean;
  showRomaji?: boolean;
  romajiOverride?: string;
  save?: PlayerSaveData;
  className?: string;
  /** 'side' docks cleanly off to the side margin so clickable answers are never covered */
  dockMode?: LexiconDockMode;
  /** Optional click hook (e.g., to append word in Word Bank or notify AI.RI) */
  onWordClick?: (info: InspectedWordLexicon) => void;
  /** Optional hook to jump straight to a kanji inside Codex */
  onOpenKanji?: (char: string) => void;
  /** When true, suppresses hover/click meaning reveals (e.g., hidden target in Mode 1 before reveal) */
  disablePopover?: boolean;
  /** Optional custom children inside the button (defaults to ruby/surface text) */
  children?: React.ReactNode;
}

export interface ComputedDockPosition {
  top: number;
  left: number;
  placeAbove: boolean;
  docked: 'side' | 'inline';
}

/**
 * Computes non-overlapping placement for the Lexicon + Aura 2.0 + Pitch Accent card.
 * In `'side'` mode, prioritizes open left/right side margins beside the exercise/word-bank
 * panel so clickable Japanese word chips are NEVER covered!
 */
export function computeLexiconCardPosition(
  anchorRect: DOMRect,
  avoidRect: DOMRect | null,
  dockMode: LexiconDockMode = 'auto',
  viewportW: number = typeof window !== 'undefined' ? window.innerWidth : 1440,
  viewportH: number = typeof window !== 'undefined' ? window.innerHeight : 900
): ComputedDockPosition {
  const cardWidth = 312;
  const estCardHeight = 330;
  const pad = 16;

  if (dockMode === 'side' && avoidRect) {
    const clampedTop = Math.max(
      16,
      Math.min(viewportH - estCardHeight - pad, anchorRect.top - 14)
    );

    // 1. Prefer wide open LEFT margin beside the stage/card (zero overlap with anything!)
    if (avoidRect.left >= cardWidth + pad + 8) {
      return {
        top: clampedTop,
        left: Math.max(pad, avoidRect.left - cardWidth - 16),
        placeAbove: false,
        docked: 'side',
      };
    }

    // 2. Next prefer RIGHT side beside the word bank / exercise card (never covers clickable chips!)
    if (viewportW - avoidRect.right >= cardWidth + pad + 8) {
      return {
        top: clampedTop,
        left: Math.min(viewportW - cardWidth - pad, avoidRect.right + 16),
        placeAbove: false,
        docked: 'side',
      };
    }

    // 3. Narrow desktop/tablet fallback: dock cleanly BELOW the whole answer container
    const belowTop = avoidRect.bottom + 10;
    if (belowTop + 180 <= viewportH) {
      return {
        top: belowTop,
        left: Math.max(
          pad,
          Math.min(viewportW - cardWidth - pad, avoidRect.left + (avoidRect.width - cardWidth) / 2)
        ),
        placeAbove: false,
        docked: 'side',
      };
    }
  }

  // Standard inline above/below placement (e.g. Mode 1 / Codex / mobile)
  const clampedLeft = Math.max(
    12,
    Math.min(viewportW - cardWidth - 12, anchorRect.left + anchorRect.width / 2 - cardWidth / 2)
  );
  const placeAbove = anchorRect.top > 260;
  return {
    top: placeAbove ? anchorRect.top - 10 : anchorRect.bottom + 10,
    left: clampedLeft,
    placeAbove,
    docked: 'inline',
  };
}

export interface LexiconGrammarBadge {
  categoryTitle: string;
  categoryJp: string;
  dotColor: string;
  subcategory?: string;
  contextualFunction?: string;
  contextNote?: string;
}

interface LexiconHoverPortalCardProps {
  kanjiNote?: InteractiveLexiconTokenProps['kanjiNote'];
  pronunciation?: InteractiveLexiconTokenProps['pronunciation'];
  info: InspectedWordLexicon;
  anchorRect: DOMRect;
  avoidRect?: DOMRect | null;
  dockMode?: LexiconDockMode;
  grammarBadge?: LexiconGrammarBadge;
  onOpenKanji?: (char: string) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onClose?: () => void;
  cardRef?: React.RefObject<HTMLDivElement | null>;
}

/**
 * Reusable portal-rendered Lexicon + Pitch Accent + Mode 1 Aura 2.0 + AI.RI inspector card.
 * Used both by InteractiveLexiconToken and KumiWordBuilder magnetic tiles.
 */
export function LexiconHoverPortalCard({
  info,
  kanjiNote, pronunciation,
  anchorRect,
  avoidRect = null,
  dockMode = 'side',
  grammarBadge,
  onOpenKanji,
  onMouseEnter,
  onMouseLeave,
  onClose,
  cardRef,
}: LexiconHoverPortalCardProps) {
  if (typeof document === 'undefined') return null;

  const pos = computeLexiconCardPosition(anchorRect, avoidRect, dockMode);
  const resolvedBadge: LexiconGrammarBadge | undefined =
    grammarBadge ??
    (info.grammarCategory && KUMI_CATEGORY_META[info.grammarCategory]
      ? {
          categoryTitle: KUMI_CATEGORY_META[info.grammarCategory].title,
          categoryJp: KUMI_CATEGORY_META[info.grammarCategory].jp,
          dotColor: KUMI_CATEGORY_META[info.grammarCategory].dotColor,
          subcategory: info.grammarSubcategory,
          contextualFunction: info.contextualFunction,
          contextNote: info.contextNote,
        }
      : undefined);

  return createPortal(
    <div
      ref={cardRef}
      role="tooltip"
      data-testid="lexicon-word-popover"
      data-docked={pos.docked}
      className="kurogane-lex-popover"
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        maxHeight: kanjiNote ? Math.max(100, pos.placeAbove ? pos.top - 12 : window.innerHeight - pos.top - 12) : 'calc(100vh - 32px)',
        overflowY: 'auto',
        transform: pos.placeAbove ? 'translateY(-100%)' : 'none',
        zIndex: 9999,
      }}
      onFocus={onMouseEnter}
      onBlur={onMouseLeave}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="kurogane-lex-head" style={{ flexWrap: 'wrap', rowGap: '6px' }}>
        <div
          className="kurogane-lex-word-block"
          style={{ flex: '1 1 auto', minWidth: 'max-content', maxWidth: '100%' }}
        >
          <span
            className="kurogane-lex-jp"
            lang="ja"
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            {info.surface}
          </span>
          {info.reading && info.reading !== info.surface && (
            <span className="kurogane-lex-kana" lang="ja" style={{ whiteSpace: 'nowrap' }}>
              {info.reading}
            </span>
          )}
          {info.romaji && (
            <span className="kurogane-lex-romaji" style={{ whiteSpace: 'nowrap' }}>
              {info.romaji}
            </span>
          )}
        </div>
        <div
          className="kurogane-lex-head-actions"
          style={{
            flexShrink: 1,
            maxWidth: '100%',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            marginLeft: 'auto',
          }}
        >
          <span
            className="kurogane-lex-role"
            style={{ maxWidth: '100%', whiteSpace: 'normal', lineHeight: 1.25 }}
          >
            {info.roleLabel}
          </span>
          <button
            type="button"
            data-sfx="custom"
            className="kurogane-lex-audio-btn"
            title={`Hear AI.RI pronounce ${info.surface}`}
            onClick={(e) => {
              e.stopPropagation();
              speakAiriVoice(info.spokenJp, {
                emotion: 'normal',
                voisonaPresetId: 'dictionary_crisp',
                speechKind: 'isolated_vocab',
                fallbackText: info.reading || undefined,
                force: true,
              });
            }}
          >
            <Volume2 size={13} />
          </button>
        </div>
      </div>

      <div className="kurogane-lex-meaning">{info.meaning}</div>

      {resolvedBadge && (
        <div
          data-testid="lexicon-grammar-context"
          className="kurogane-lex-grammar-ctx"
          style={{ ['--lex-gram-accent' as string]: resolvedBadge.dotColor }}
        >
          <div className="kurogane-lex-grammar-head">
            <span className="kurogane-lex-grammar-dot" aria-hidden="true" />
            <span className="kurogane-lex-grammar-title">{resolvedBadge.categoryTitle}</span>
            <span lang="ja" className="kurogane-lex-grammar-jp">{resolvedBadge.categoryJp}</span>
            {resolvedBadge.subcategory && (
              <span className="kurogane-lex-grammar-sub">· {resolvedBadge.subcategory}</span>
            )}
          </div>
          {(resolvedBadge.contextualFunction || resolvedBadge.contextNote) && (
            <div className="kurogane-lex-grammar-fn">
              {resolvedBadge.contextualFunction || resolvedBadge.contextNote}
            </div>
          )}
        </div>
      )}

      <div style={{ marginBottom: 8 }}>
        <PitchAccentBadge word={info.surface} reading={info.reading} compact />
      </div>

      {info.exampleFrame && (
        <div className="kurogane-lex-frame">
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

      {info.senseCards && info.senseCards.length > 0 && (
        <div
          data-testid="lexicon-sense-cards"
          style={{
            marginBottom: 8,
            padding: '7px 9px',
            borderRadius: 9,
            background: 'rgba(56, 189, 248, 0.06)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            display: 'grid',
            gap: 5,
            fontSize: 11,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9.5, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#7dd3fc' }}>
              Contextual Sense{info.senseCards.length > 1 ? `s (${info.senseCards.length})` : ''}
            </span>
            {info.senseCards[0].primaryMedium && (
              <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9.5, color: '#94a3b8' }}>
                {info.senseCards[0].primaryMedium}
              </span>
            )}
          </div>
          {info.senseCards.slice(0, 2).map((sc) => (
            <div key={sc.senseId} style={{ display: 'grid', gap: 2 }}>
              <div style={{ color: '#f8fafc', fontWeight: 600 }}>
                {sc.senseLabel}
                {sc.isKanaOnly && (
                  <span style={{ marginLeft: 5, fontSize: 9, color: '#38bdf8', fontFamily: 'ui-monospace, monospace' }}>
                    かな
                  </span>
                )}
              </div>
              {sc.topCollocation && (
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakAiriVoice(sc.topCollocation!.reading || sc.topCollocation!.jp, {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      force: true,
                    });
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    color: '#a7f3d0',
                    cursor: 'pointer',
                    fontSize: 11,
                  }}
                >
                  <span lang="ja">{sc.topCollocation.jp}</span>
                  <span style={{ color: '#94a3b8' }}>· {sc.topCollocation.en}</span>
                  <Volume2 size={10} />
                </button>
              )}
              {sc.contrastHint && (
                <div style={{ color: '#c4b5fd', fontSize: 10.5, lineHeight: 1.3 }}>
                  {sc.contrastHint}
                </div>
              )}
            </div>
          ))}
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
                title={`Click to hear AI.RI speak 「${kd.char}」 (${pronunciation?.(kd.char) || kd.primaryReading})`}
                onClick={(e) => {
                  e.stopPropagation();
                  const contextual = pronunciation?.(kd.char);
                  const kanjiKana = kd.primaryReading || '';
                  speakAiriVoice(
                    contextual || (kanjiKana ? `${kd.char}。読み方は、${kanjiKana}。` : kd.char),
                    {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      speechKind: !contextual && kanjiKana ? 'sentence' : 'isolated_vocab',
                      fallbackText: contextual || (kanjiKana ? `${kanjiKana}。` : undefined),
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
                  {!kanjiNote && <span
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
                  </span>}
                </div>
                {kanjiNote?.(kd.char)}
                <div className="kurogane-lex-auras">
                  {kd.topAuras.length > 0 ? (
                    kd.topAuras.map((a) => {
                      const readinessColor =
                        a.readinessState === 'sharp'
                          ? '#34d399'
                          : a.readinessState === 'fading'
                            ? '#fbbf24'
                            : a.readinessState === 'rusty'
                              ? '#fb7185'
                              : null;
                      const readinessShort =
                        a.readinessState && a.readinessState !== 'unearned'
                          ? `${a.readinessState[0].toUpperCase()}${a.readinessState.slice(1)}${
                              typeof a.readinessPct === 'number' ? ` ${a.readinessPct}%` : ''
                            }`
                          : null;
                      return (
                        <span
                          key={a.type}
                          className="kurogane-lex-aura-pill"
                          title={
                            readinessShort
                              ? `${a.name} Earned T${a.tier} · Readiness ${readinessShort}${a.isHistoricalPreserved ? ' (Preserved Legacy)' : ''}`
                              : `${a.name} T${a.tier}`
                          }
                          style={{
                            borderColor: `${a.primaryHex}88`,
                            color: a.secondaryHex,
                            background: `${a.primaryHex}1f`,
                          }}
                        >
                          <Sparkles size={9} /> {a.name} T{a.tier}
                          {readinessColor && readinessShort && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                marginLeft: 3,
                                color: readinessColor,
                                fontSize: 9,
                              }}
                            >
                              <span
                                aria-hidden="true"
                                style={{
                                  width: 5,
                                  height: 5,
                                  borderRadius: '999px',
                                  backgroundColor: readinessColor,
                                }}
                              />
                              {typeof a.readinessPct === 'number' ? `${a.readinessPct}%` : ''}
                            </span>
                          )}
                        </span>
                      );
                    })
                  ) : (
                    <span className="kurogane-lex-aura-dim">
                      {!kanjiNote && kd.primaryReading ? `Reading: ${kd.primaryReading}` : 'No Aura yet'}
                    </span>
                  )}
                  {onOpenKanji && (
                    <button
                      type="button"
                      className="kurogane-lex-codex-link"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose?.();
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
        <span>{kanjiNote ? 'Select the speaker for the word, or a kanji to hear its reading.' : info.airiNote}</span>
      </div>
    </div>,
    document.body
  );
}

/**
 * Interactive Japanese Word / Kanji Token with Side-Docked Hover + Click Lexicon & Live Aura 2.0 Popover.
 */
const LEX_POPOVER_OPEN_EVENT = 'kurogane:lex-popover-open';
let nextLexPopoverId = 1;

export function InteractiveLexiconToken({
  surface,
  sense, kanjiNote, pronunciation, triggerProps, onPronounce,
  reading,
  showFurigana = false,
  showRomaji = false,
  romajiOverride,
  save,
  className = 'lj-ruby-speak',
  dockMode = 'auto',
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
  const [rects, setRects] = useState<{ anchor: DOMRect; avoid: DOMRect | null; resolvedDock: LexiconDockMode } | null>(
    null
  );

  const info = useMemo(
    () => {
      if (!open) return null;
      const inspected = inspectJapaneseWord(surface, reading, save);
      return sense ? { ...inspected, meaning: sense, exampleFrame: undefined } : inspected;
    },
    [open, surface, reading, save, sense]
  );

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const captureRects = () => {
    const el = triggerRef.current;
    if (!el) return;
    const anchor = el.getBoundingClientRect();
    const avoidContainer = el.closest(
      '.kumi-shell, .lj-scaffold-bar, .lj-card, .fa-study-main, .rw-panel, .rw-session'
    ) as HTMLElement | null;
    const inLivingOrField = Boolean(el.closest('.lj-screen, .fa-screen'));
    const resolvedDock: LexiconDockMode =
      dockMode === 'auto' ? (inLivingOrField ? 'side' : 'inline') : dockMode;
    setRects({
      anchor,
      avoid: avoidContainer ? avoidContainer.getBoundingClientRect() : null,
      resolvedDock,
    });
  };

  const openCard = () => {
    if (disablePopover) return;
    clearCloseTimer();
    window.dispatchEvent(
      new CustomEvent<number>(LEX_POPOVER_OPEN_EVENT, { detail: instanceIdRef.current })
    );
    captureRects();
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
    if (disablePopover) { setOpen(false); return; }
    const onScrollOrResize = () => captureRects();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (popoverRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
        setOpen(false);
      }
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
  }, [open, disablePopover]);

  useEffect(() => () => clearCloseTimer(), []);

  const handleTriggerClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const resolved = inspectJapaneseWord(surface, reading, save);
    if (onPronounce) onPronounce();
    else speakAiriVoice(resolved.spokenJp, {
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'isolated_vocab',
      fallbackText: resolved.reading || undefined,
      force: true,
    });
    if (onWordClick) {
      clearCloseTimer();
      setOpen(false);
      onWordClick(resolved);
      return;
    }
    if (!disablePopover) {
      window.dispatchEvent(
        new CustomEvent<number>(LEX_POPOVER_OPEN_EVENT, { detail: instanceIdRef.current })
      );
      captureRects();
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
        {...triggerProps}
        onDragStart={e => { setOpen(false); triggerProps?.onDragStart?.(e); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' && open && popoverRef.current) {
            e.preventDefault();
            popoverRef.current.querySelector('button')?.focus();
          }
        }}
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

      {open && !disablePopover && info && rects && (
        <LexiconHoverPortalCard
          info={info}
          kanjiNote={kanjiNote} pronunciation={pronunciation}
          anchorRect={rects.anchor}
          avoidRect={rects.avoid}
          dockMode={rects.resolvedDock}
          onOpenKanji={onOpenKanji}
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleClose}
          onClose={() => setOpen(false)}
          cardRef={popoverRef}
        />
      )}
    </>
  );
}
