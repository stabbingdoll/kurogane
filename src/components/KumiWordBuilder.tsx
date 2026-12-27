import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  Eye,
  EyeOff,
  GripHorizontal,
  Languages,
  RotateCcw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  classifyKumiCategory,
  classifyKumiToken,
  computeKumiTileWidthPx,
  formatKumiRomaji,
  KUMI_CATEGORY_META,
  KUMI_CATEGORY_ORDER,
  type KumiCategory,
  type KumiReadingMode,
  type KumiToken,
} from '../engine/kumiClassifier';
import {
  inspectJapaneseWord,
  type InspectedWordLexicon,
} from '../engine/lexiconInspector';
import { playSound } from '../engine/soundEngine';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import { LexiconHoverPortalCard } from './ui/LexiconWordPopover';
import './kumiWords.css';

export {
  classifyKumiCategory,
  classifyKumiToken,
  KUMI_CATEGORY_META,
  KUMI_CATEGORY_ORDER,
  type KumiCategory,
  type KumiReadingMode,
  type KumiToken,
};

const ZOOM_STEPS = [1, 1.15, 1.3, 1.45] as const;
const ZOOM_STORAGE_KEY = 'kurogane_kumi_word_zoom';

const READING_MODES: Array<{ id: KumiReadingMode; label: string }> = [
  { id: 'both', label: 'Furigana + Romaji' },
  { id: 'furi', label: 'Furigana only' },
  { id: 'kanji', label: 'JP only' },
];

function loadSavedZoom(): (typeof ZOOM_STEPS)[number] {
  try {
    const raw = Number(localStorage.getItem(ZOOM_STORAGE_KEY));
    if (raw === 1 || raw === 1.15 || raw === 1.3 || raw === 1.45) return raw;
    if (raw === 1.2) return 1.15;
    if (raw === 1.4) return 1.45;
  } catch {
    // ignore storage errors
  }
  return 1;
}

export interface KumiWalkthroughSpotlight {
  active: boolean;
  spotlightTileId: string | null;
  pointerLabel?: string;
  whyBubbleText?: string;
  emptyPrompt?: string;
}

interface KumiWordBuilderProps {
  /** 'forge' uses recessed sockets for placed blocks; 'reply' lets you snap/drag words freely */
  mode: 'forge' | 'reply';
  title?: string;
  tokens: KumiToken[];
  /** Ordered IDs currently snapped onto the magnetic sentence rail */
  railIds: string[];
  /** Callback when the ordered rail sequence changes (click snap, drag reorder, detach, undo, reset) */
  onChangeRailIds: (nextIds: string[]) => void;
  /** Optional default reading display override (e.g. Drill 5 hides furigana initially) */
  initialReadingMode?: KumiReadingMode;
  /** Optional default neutral monochrome tiles (e.g. Drill 5 Fluency Lock removes color crutches) */
  blindColorsByDefault?: boolean;
  /** Live Kurogane save data for Mode 1 Kanji & Aura 2.0 side inspector */
  save?: PlayerSaveData;
  /** Called whenever a word is clicked/inspected so AI.RI stays contextually aware */
  onInspectWord?: (info: InspectedWordLexicon) => void;
  /** Called when user clicks Codex inside the side-docked Lexicon card */
  onOpenKanji?: (char: string) => void;
  /** Optional Drill 1 walkthrough spotlight integration */
  walkthrough?: KumiWalkthroughSpotlight;
  /** Disables rail mutation (e.g. after drill passed or reply submitted) */
  disabled?: boolean;
  /** Optional custom data-testid for the inventory container */
  inventoryTestId?: string;
  /** Optional custom data-testid for the reset button */
  resetTestId?: string;
  /** Optional collapsible toggle for reply mode */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Optional custom guide focus class */
  bankGuideClass?: string;
  /** Optional guide pointer text */
  guidePointerText?: string | null;
}

export function KumiWordBuilder({
  mode,
  title,
  tokens,
  railIds,
  onChangeRailIds,
  initialReadingMode = 'both',
  blindColorsByDefault = false,
  save,
  onInspectWord,
  onOpenKanji,
  walkthrough,
  disabled = false,
  inventoryTestId,
  resetTestId,
  collapsible = false,
  defaultOpen = true,
  bankGuideClass = '',
  guidePointerText = null,
}: KumiWordBuilderProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [zoom, setZoom] = useState<(typeof ZOOM_STEPS)[number]>(loadSavedZoom);
  const [readingMode, setReadingMode] = useState<KumiReadingMode>(initialReadingMode);
  const [blindColors, setBlindColors] = useState<boolean>(blindColorsByDefault);
  const [activeCategory, setActiveCategory] = useState<KumiCategory | 'all'>('all');
  const [lastSnappedId, setLastSnappedId] = useState<string | null>(null);

  // Sync reading mode & color-blind default whenever drill/exercise shifts
  useEffect(() => {
    setReadingMode(initialReadingMode);
  }, [initialReadingMode]);

  useEffect(() => {
    setBlindColors(blindColorsByDefault);
  }, [blindColorsByDefault]);

  // Reset category filter cleanly when exercise token set changes or walkthrough activates
  const tokenSignature = useMemo(() => tokens.map((t) => t.id).join('|'), [tokens]);
  useEffect(() => {
    setActiveCategory('all');
  }, [tokenSignature]);

  useEffect(() => {
    if (walkthrough?.active) {
      setActiveCategory('all');
    }
  }, [walkthrough?.active]);

  // Pointer drag state
  const railRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [dragVisual, setDragVisual] = useState<{
    token: KumiToken;
    fromRailIdx: number | null;
    x: number;
    y: number;
    insertIdx: number | null;
  } | null>(null);

  // Side-docked Lexicon + Grammatical Metadata hover inspector (NEVER covers clickable answers!)
  const [hoveredLex, setHoveredLex] = useState<{
    token: KumiToken;
    anchorRect: DOMRect;
    shellRect: DOMRect;
  } | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const clearHoverCloseTimer = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHoverCloseTimer(), []);

  const tokenById = useMemo(() => {
    const map = new Map<string, KumiToken>();
    for (const t of tokens) map.set(t.id, t);
    return map;
  }, [tokens]);

  const railTokens = useMemo(
    () =>
      railIds
        .map((id) => tokenById.get(id))
        .filter((t): t is KumiToken => Boolean(t)),
    [railIds, tokenById]
  );

  // Dynamically compute ONLY categories present in this exercise (0 empty placeholders!)
  const presentGroups = useMemo(() => {
    const groups = new Map<KumiCategory, KumiToken[]>();
    for (const t of tokens) {
      const list = groups.get(t.cat);
      if (list) list.push(t);
      else groups.set(t.cat, [t]);
    }
    return KUMI_CATEGORY_ORDER.filter((cat) => (groups.get(cat)?.length ?? 0) > 0).map(
      (cat) => ({
        cat,
        meta: KUMI_CATEGORY_META[cat],
        items: groups.get(cat)!,
      })
    );
  }, [tokens]);

  const visibleGroups = useMemo(() => {
    if (activeCategory === 'all') return presentGroups;
    const filtered = presentGroups.filter((g) => g.cat === activeCategory);
    return filtered.length > 0 ? filtered : presentGroups;
  }, [presentGroups, activeCategory]);

  const sentenceTokenTexts = useMemo(() => tokens.map((t) => t.jp), [tokens]);

  const inspectTokenWithContext = (token: KumiToken, railIdx?: number | null) => {
    const prevWord =
      typeof railIdx === 'number' && railIdx > 0
        ? railTokens[railIdx - 1]?.jp
        : railTokens.length > 0
          ? railTokens[railTokens.length - 1]?.jp
          : undefined;
    return inspectJapaneseWord(token.jp, token.reading, save, {
      prevWord,
      sentenceTokens: sentenceTokenTexts,
    });
  };

  const hoveredInfo = useMemo(
    () => (hoveredLex ? inspectTokenWithContext(hoveredLex.token) : null),
    [hoveredLex, save, sentenceTokenTexts, railTokens]
  );

  const hoveredGrammarBadge = useMemo(() => {
    if (!hoveredLex) return undefined;
    const tok = hoveredLex.token;
    const meta = KUMI_CATEGORY_META[tok.cat];
    return {
      categoryTitle: meta.title,
      categoryJp: meta.jp,
      dotColor: meta.dotColor,
      subcategory: tok.subcategory,
      contextualFunction: tok.contextualFunction,
      contextNote: tok.contextNote,
    };
  }, [hoveredLex]);

  const cycleZoom = () => {
    playSound('uiClick');
    const nextIdx = (ZOOM_STEPS.indexOf(zoom) + 1) % ZOOM_STEPS.length;
    const next = ZOOM_STEPS[nextIdx];
    setZoom(next);
    try {
      localStorage.setItem(ZOOM_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const cycleReadingMode = () => {
    playSound('uiClick');
    const idx = READING_MODES.findIndex((m) => m.id === readingMode);
    setReadingMode(READING_MODES[(idx + 1) % READING_MODES.length].id);
  };

  const speakToken = (token: KumiToken) => {
    speakAiriVoice(token.reading || token.jp, {
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'isolated_vocab',
      force: true,
    });
  };

  const showFuri = readingMode === 'both' || readingMode === 'furi';
  const showRomaji = readingMode === 'both';

  function computeInsertIndex(
    clientX: number,
    clientY: number,
    fromRailIdx: number | null
  ): number | null {
    const railEl = railRef.current;
    if (!railEl) return null;
    const railRect = railEl.getBoundingClientRect();
    const pad = 42;
    const insideRail =
      clientX >= railRect.left - pad &&
      clientX <= railRect.right + pad &&
      clientY >= railRect.top - pad &&
      clientY <= railRect.bottom + pad;
    if (!insideRail) return null;

    const tileNodes = Array.from(railEl.querySelectorAll<HTMLElement>('.kumi-rail-tile'));
    if (tileNodes.length === 0) return 0;

    // Scan remaining tiles (excluding dragged origin) so every drop onto a neighbor cleanly reorders!
    for (let i = 0; i < tileNodes.length; i++) {
      if (fromRailIdx !== null && i === fromRailIdx) continue;
      const r = tileNodes[i].getBoundingClientRect();
      const midX = r.left + r.width / 2;
      const sameRow = Math.abs(clientY - (r.top + r.height / 2)) < Math.max(r.height, 64);
      if (sameRow && clientX < midX) return i;
      if (!sameRow && clientY < r.top) return i;
    }
    return tileNodes.length;
  }

  const snapInventoryToken = (token: KumiToken) => {
    if (disabled) return;
    if (
      walkthrough?.active &&
      walkthrough.spotlightTileId &&
      walkthrough.spotlightTileId !== token.id
    ) {
      return;
    }
    if (mode === 'forge' && railIds.includes(token.id)) return;
    setHoveredLex(null);
    playSound('choiceSelect');
    speakToken(token);
    if (onInspectWord) {
      onInspectWord(inspectTokenWithContext(token));
    }
    setLastSnappedId(token.id);
    onChangeRailIds([...railIds, token.id]);
  };

  const detachRailToken = (fromRailIdx: number) => {
    if (disabled) return;
    setHoveredLex(null);
    playSound('uiClick');
    const next = railIds.filter((_, i) => i !== fromRailIdx);
    setLastSnappedId(null);
    onChangeRailIds(next);
  };

  function handleTilePointerDown(
    e: React.PointerEvent<HTMLButtonElement>,
    token: KumiToken,
    fromRailIdx: number | null
  ) {
    if (e.button !== 0 || disabled) return;
    if (
      walkthrough?.active &&
      fromRailIdx === null &&
      walkthrough.spotlightTileId &&
      walkthrough.spotlightTileId !== token.id
    ) {
      return;
    }
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    let isDragging = false;
    let currentInsertIdx: number | null = null;

    const onMove = (mv: PointerEvent) => {
      const dx = mv.clientX - startX;
      const dy = mv.clientY - startY;
      if (!isDragging && Math.hypot(dx, dy) > 7) {
        isDragging = true;
        setHoveredLex(null);
        playSound('uiHover');
      }
      if (isDragging) {
        const nextIdx = computeInsertIndex(mv.clientX, mv.clientY, fromRailIdx);
        if (nextIdx !== currentInsertIdx) {
          currentInsertIdx = nextIdx;
          if (nextIdx !== null) playSound('typingKey');
        }
        setDragVisual({
          token,
          fromRailIdx,
          x: mv.clientX,
          y: mv.clientY,
          insertIdx: nextIdx,
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setDragVisual(null);

      if (!isDragging) {
        // Crisp 1-click magnetic snap OR detach!
        if (fromRailIdx !== null) {
          detachRailToken(fromRailIdx);
        } else {
          snapInventoryToken(token);
        }
        return;
      }

      // Drag drop resolution
      if (currentInsertIdx !== null) {
        const next = [...railIds];
        let targetIdx = currentInsertIdx;
        if (fromRailIdx !== null) {
          next.splice(fromRailIdx, 1);
          if (fromRailIdx < targetIdx) targetIdx -= 1;
        } else if (mode === 'forge') {
          const existingIdx = next.indexOf(token.id);
          if (existingIdx !== -1) {
            next.splice(existingIdx, 1);
            if (existingIdx < targetIdx) targetIdx -= 1;
          }
        }
        next.splice(Math.max(0, Math.min(next.length, targetIdx)), 0, token.id);
        playSound('choiceSelect');
        speakToken(token);
        if (onInspectWord) {
          onInspectWord(inspectTokenWithContext(token, targetIdx));
        }
        setLastSnappedId(token.id);
        onChangeRailIds(next);
      } else if (fromRailIdx !== null) {
        // Pulled off the rail -> magnetic detach!
        playSound('uiClick');
        setLastSnappedId(null);
        onChangeRailIds(railIds.filter((_, i) => i !== fromRailIdx));
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function handleTileHoverEnter(el: HTMLElement, token: KumiToken) {
    if (dragVisual) return;
    clearHoverCloseTimer();
    const anchorRect = el.getBoundingClientRect();
    const shellRect = (shellRef.current ?? el).getBoundingClientRect();
    setHoveredLex({ token, anchorRect, shellRect });
  }

  function handleTileHoverLeave() {
    clearHoverCloseTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setHoveredLex(null);
    }, 150);
  }

  const activeReadingLabel =
    READING_MODES.find((m) => m.id === readingMode)?.label ?? 'Furigana + Romaji';

  return (
    <div
      ref={shellRef}
      className="kumi-shell"
      data-blind-colors={blindColors ? 'true' : undefined}
      data-testid={mode === 'reply' ? 'living-wordbank-scaffold' : 'kumi-forge-shell'}
      style={{ ['--kumi-scale' as string]: zoom }}
    >
      {/* Top Bar: Title + Zoom + Reading Mode + Color Toggle + Undo/Reset */}
      <div className="kumi-topbar">
        <div className="kumi-title-group">
          <span className="kumi-badge-glyph" lang="ja" aria-hidden="true">
            組
          </span>
          <span className="kumi-title-text">
            {title ?? (mode === 'forge' ? 'Magnetic Sentence Rail' : 'Magnetic Word Inventory')}
          </span>
          <span className="kumi-rail-count">
            {railTokens.length} {railTokens.length === 1 ? 'block' : 'blocks'}
          </span>
        </div>

        <div className="kumi-controls">
          <button
            type="button"
            data-testid="kumi-zoom-btn"
            className={`kumi-ctrl-btn ${zoom > 1 ? 'is-zoomed' : ''}`}
            title="Zoom word blocks (1× / 1.15× / 1.3× / 1.45×)"
            onClick={cycleZoom}
          >
            {zoom >= 1.45 ? <ZoomOut size={13} /> : <ZoomIn size={13} />}
            <span>{zoom === 1 ? 'Zoom A+' : `Zoom ${zoom}×`}</span>
          </button>

          <button
            type="button"
            data-testid="kumi-reading-mode-btn"
            className="kumi-ctrl-btn"
            title="Cycle furigana & romaji display"
            onClick={cycleReadingMode}
          >
            <Languages size={13} />
            <span>{activeReadingLabel}</span>
          </button>

          <button
            type="button"
            data-testid="kumi-color-toggle"
            className={`kumi-ctrl-btn ${blindColors ? 'is-active-toggle' : ''}`}
            title={
              blindColors
                ? 'Category colors muted for independent recall (click to show colors)'
                : 'Hide grammatical category colors for blind recall'
            }
            onClick={() => {
              playSound('uiClick');
              setBlindColors((v) => !v);
            }}
          >
            {blindColors ? <EyeOff size={12} /> : <Eye size={12} />}
            <span>{blindColors ? 'Blind Colors' : 'Colors ON'}</span>
          </button>

          {railIds.length > 0 && !disabled && (
            <>
              <button
                type="button"
                aria-label="Undo last block"
                className="kumi-ctrl-btn"
                onClick={() => {
                  playSound('uiClick');
                  setLastSnappedId(null);
                  onChangeRailIds(railIds.slice(0, -1));
                }}
              >
                <Undo2 size={13} />
              </button>
              <button
                type="button"
                aria-label="Reset rail"
                data-testid={resetTestId ?? 'kumi-reset-rail-btn'}
                className="kumi-ctrl-btn"
                onClick={() => {
                  playSound('uiClick');
                  setLastSnappedId(null);
                  onChangeRailIds([]);
                }}
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            </>
          )}

          {collapsible && (
            <button
              type="button"
              className="kumi-ctrl-btn"
              onClick={() => {
                playSound('uiClick');
                setOpen((v) => !v);
              }}
            >
              <span>{open ? 'Hide' : 'Show'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Prominent Magnetic Sentence Assembly Canvas */}
      <div className="kumi-rail-section">
        <div
          ref={railRef}
          className={`kumi-rail-wrap ${dragVisual?.insertIdx !== null && dragVisual ? 'is-drop-active' : ''}`}
          data-testid={mode === 'forge' ? 'kumi-forge-rail' : 'kumi-reply-rail'}
          lang="ja"
        >
          {railTokens.length === 0 && !(dragVisual && dragVisual.insertIdx !== null) ? (
            <div className="kumi-rail-empty">
              <GripHorizontal size={16} aria-hidden="true" />
              <span>
                {walkthrough?.active && walkthrough.emptyPrompt
                  ? walkthrough.emptyPrompt
                  : 'Tap or drag magnetic blocks below to build your Japanese sentence (AI.RI speaks each word!)'}
              </span>
            </div>
          ) : (
            <>
              {railTokens.map((tok, idx) => {
                const showCaretBefore = dragVisual?.insertIdx === idx;
                const isDragOrigin = dragVisual?.fromRailIdx === idx;
                const isJustSnapped =
                  lastSnappedId === tok.id && idx === railTokens.length - 1;
                const romaji = formatKumiRomaji(tok.jp, tok.reading, tok.cat);
                const tileW = computeKumiTileWidthPx(tok.jp);
                const isLongJp = Array.from(tok.jp.trim()).length >= 7;
                return (
                  <Fragment key={`${tok.id}_${idx}`}>
                    {showCaretBefore && <span className="kumi-insertion-caret" aria-hidden="true" />}
                    <button
                      type="button"
                      data-sfx="custom"
                      data-cat={tok.cat}
                      data-long-jp={isLongJp ? 'true' : undefined}
                      disabled={disabled}
                      style={{ ['--kumi-tile-w' as string]: `${tileW}px` }}
                      className={`kumi-tile kumi-rail-tile ${isJustSnapped ? 'kumi-snap-pop' : ''} ${
                        isDragOrigin ? 'is-dragging-source' : ''
                      }`}
                      title="Click to detach or drag to reorder"
                      onPointerDown={(e) => handleTilePointerDown(e, tok, idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          detachRailToken(idx);
                        }
                      }}
                      onMouseEnter={(e) => handleTileHoverEnter(e.currentTarget, tok)}
                      onMouseLeave={handleTileHoverLeave}
                    >
                      {showFuri && (
                        <span className="kumi-tile-furi">{tok.reading || tok.jp}</span>
                      )}
                      <span className="kumi-tile-jp">{tok.jp}</span>
                      {showRomaji && romaji && (
                        <span
                          className="kumi-tile-romaji"
                          data-compact={romaji.length >= 9 ? 'true' : undefined}
                        >
                          {romaji}
                        </span>
                      )}
                    </button>
                  </Fragment>
                );
              })}
              {dragVisual?.insertIdx === railTokens.length && (
                <span className="kumi-insertion-caret" aria-hidden="true" />
              )}
            </>
          )}
        </div>

        {/* Live Assembled Reading Preview */}
        {railTokens.length > 0 && (
          <div className="kumi-rail-preview">
            <span>
              Assembled:{' '}
              <strong className="kumi-rail-preview-jp" lang="ja">
                {railTokens.map((t) => t.jp).join('')}
              </strong>
            </span>
            {showRomaji ? (
              <span className="kumi-rail-preview-romaji">
                {railTokens.map((t) => formatKumiRomaji(t.jp, t.reading, t.cat)).join(' · ')}
              </span>
            ) : showFuri ? (
              <span lang="ja">{railTokens.map((t) => t.reading || t.jp).join(' · ')}</span>
            ) : null}
          </div>
        )}
      </div>

      {/* Dynamic Reflowing Word Inventory with Category Filter Chips & Bounded Scroll */}
      {open && (
        <div
          className={`kumi-inventory-card ${activeCategory !== 'all' ? 'is-filtered' : ''} ${bankGuideClass}`.trim()}
          data-testid={inventoryTestId ?? (mode === 'forge' ? 'living-forge-bank' : 'living-wordbank-chips')}
        >
          {guidePointerText && (
            <span className="lj-guide-pointer" aria-hidden="true">
              <ArrowDown size={13} /> {guidePointerText}
            </span>
          )}

          {/* Dynamic Category Filter Chips (shows ONLY categories present in this exercise!) */}
          <div
            className="kumi-filter-bar"
            role="tablist"
            aria-label="Filter word inventory by grammatical category"
            data-testid="kumi-category-filters"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              data-testid="kumi-filter-all"
              className={`kumi-filter-chip ${activeCategory === 'all' ? 'is-active' : ''}`}
              style={{ ['--chip-accent' as string]: '#38bdf8' }}
              onClick={() => {
                playSound('uiClick');
                setActiveCategory('all');
              }}
            >
              <span>All</span>
              <span className="kumi-filter-count">({tokens.length})</span>
            </button>

            {presentGroups.map(({ cat, meta, items }) => {
              const isSelected = activeCategory === cat;
              const accent = blindColors ? '#94a3b8' : meta.dotColor;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`kumi-filter-${cat}`}
                  className={`kumi-filter-chip ${isSelected ? 'is-active' : ''}`}
                  style={{ ['--chip-accent' as string]: accent }}
                  title={`${meta.title} (${meta.jp}) · ${meta.description}`}
                  onClick={() => {
                    playSound('uiClick');
                    setActiveCategory((prev) => (prev === cat ? 'all' : cat));
                  }}
                >
                  <span
                    className="kumi-filter-dot"
                    style={{ background: accent, color: accent }}
                  />
                  <span>{meta.shortTitle}</span>
                  <span className="kumi-filter-count">({items.length})</span>
                </button>
              );
            })}
          </div>

          {/* Bounded Scroll Region holding Naturally Reflowing Category Sections */}
          <div
            className="kumi-inventory-scroll"
            data-testid="kumi-inventory-scroll"
            onScroll={() => setHoveredLex(null)}
          >
            <div className="kumi-inventory-flow">
              {visibleGroups.map(({ cat, meta, items }) => {
                const accent = blindColors ? 'rgba(148, 163, 184, 0.45)' : meta.dotColor;
                return (
                  <section
                    key={cat}
                    className="kumi-group-section"
                    data-cat={cat}
                    data-testid={`kumi-group-${cat}`}
                    style={{ ['--grp-accent' as string]: accent }}
                  >
                    <div className="kumi-group-head">
                      <span className="kumi-group-head-left">
                        <span
                          className="kumi-filter-dot"
                          style={{ background: accent, color: accent }}
                          aria-hidden="true"
                        />
                        <span>{meta.title}</span>
                      </span>
                      <span lang="ja">{meta.jp}</span>
                    </div>
                    <div className="kumi-group-tiles">
                      {items.map((tok) => {
                        const isUsed = mode === 'forge' && railIds.includes(tok.id);
                        const isSpotlight = Boolean(
                          walkthrough?.active &&
                            walkthrough.spotlightTileId === tok.id &&
                            !isUsed
                        );
                        const isDimmed = Boolean(
                          walkthrough?.active && !isUsed && !isSpotlight
                        );
                        const romaji = formatKumiRomaji(tok.jp, tok.reading, tok.cat);
                        const tileW = computeKumiTileWidthPx(tok.jp);
                        const isLongJp = Array.from(tok.jp.trim()).length >= 7;
                        return (
                          <div
                            key={tok.id}
                            className={`lj-tile-wrap ${isSpotlight ? 'is-spotlight' : ''} ${
                              isDimmed ? 'is-dimmed' : ''
                            }`}
                          >
                            {isSpotlight && walkthrough?.pointerLabel && (
                              <div
                                className="lj-tile-bubble"
                                data-testid="living-walkthrough-arrow"
                                aria-hidden="true"
                              >
                                <span className="lj-tile-bubble-head">
                                  {walkthrough.pointerLabel}
                                </span>
                                {walkthrough.whyBubbleText && (
                                  <span className="lj-tile-bubble-why">
                                    {walkthrough.whyBubbleText}
                                  </span>
                                )}
                                <span className="lj-tile-bubble-caret">
                                  <ArrowDown size={12} />
                                </span>
                              </div>
                            )}
                            <button
                              type="button"
                              data-sfx="custom"
                              data-testid={mode === 'forge' ? `forge-tile-${tok.id}` : `kumi-word-${tok.jp}`}
                              data-word={tok.jp}
                              data-cat={tok.cat}
                              data-long-jp={isLongJp ? 'true' : undefined}
                              data-spotlight={isSpotlight ? 'true' : 'false'}
                              data-dimmed={isDimmed ? 'true' : 'false'}
                              disabled={disabled || isUsed || isDimmed}
                              style={{ ['--kumi-tile-w' as string]: `${tileW}px` }}
                              className={`kumi-tile ${isUsed ? 'is-used' : ''} ${
                                isSpotlight ? 'is-spotlight' : ''
                              } ${isDimmed ? 'is-dimmed' : ''}`}
                              onPointerDown={(e) => handleTilePointerDown(e, tok, null)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  snapInventoryToken(tok);
                                }
                              }}
                              onMouseEnter={(e) => handleTileHoverEnter(e.currentTarget, tok)}
                              onMouseLeave={handleTileHoverLeave}
                              onFocus={(e) => handleTileHoverEnter(e.currentTarget, tok)}
                              onBlur={handleTileHoverLeave}
                            >
                              {showFuri && (
                                <span className="kumi-tile-furi" lang="ja">
                                  {tok.reading || tok.jp}
                                </span>
                              )}
                              <span className="kumi-tile-jp" lang="ja">
                                {tok.jp}
                              </span>
                              {showRomaji && romaji && (
                                <span
                                  className="kumi-tile-romaji"
                                  data-compact={romaji.length >= 9 ? 'true' : undefined}
                                >
                                  {romaji}
                                </span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Floating Drag Ghost Portal */}
      {dragVisual &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="kumi-tile kumi-drag-ghost"
            data-cat={dragVisual.token.cat}
            data-blind-colors={blindColors ? 'true' : undefined}
            data-long-jp={Array.from(dragVisual.token.jp.trim()).length >= 7 ? 'true' : undefined}
            style={{
              left: dragVisual.x,
              top: dragVisual.y,
              ['--kumi-scale' as string]: zoom,
              ['--kumi-tile-w' as string]: `${computeKumiTileWidthPx(dragVisual.token.jp)}px`,
            }}
          >
            {showFuri && (
              <span className="kumi-tile-furi" lang="ja">
                {dragVisual.token.reading || dragVisual.token.jp}
              </span>
            )}
            <span className="kumi-tile-jp" lang="ja">
              {dragVisual.token.jp}
            </span>
            {showRomaji && (
              <span
                className="kumi-tile-romaji"
                data-compact={
                  formatKumiRomaji(
                    dragVisual.token.jp,
                    dragVisual.token.reading,
                    dragVisual.token.cat
                  ).length >= 9
                    ? 'true'
                    : undefined
                }
              >
                {formatKumiRomaji(
                  dragVisual.token.jp,
                  dragVisual.token.reading,
                  dragVisual.token.cat
                )}
              </span>
            )}
          </div>,
          document.body
        )}

      {/* Side-Docked Hover Lexicon + Grammatical Class & Contextual Function + Aura 2.0 Inspector */}
      {hoveredLex && hoveredInfo && (
        <LexiconHoverPortalCard
          info={hoveredInfo}
          anchorRect={hoveredLex.anchorRect}
          avoidRect={hoveredLex.shellRect}
          dockMode="side"
          grammarBadge={hoveredGrammarBadge}
          onOpenKanji={onOpenKanji}
          onMouseEnter={clearHoverCloseTimer}
          onMouseLeave={handleTileHoverLeave}
        />
      )}
    </div>
  );
}
