import React, { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Palette,
  RefreshCw,
  Volume2,
  Zap,
} from 'lucide-react';
import { RescueLine } from './RescueLexicon';
import type { PlayerSaveData } from '../types/kanji';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  KANJI_READING_KIND_META,
  type KanjiReadingKind,
  type RescueBlitzFormat,
  type RescuePracticeConfig,
  type SavedRescueSentenceV1,
} from '../types/rescueWorkshop';
import { buildRescueDictionaryForKanji } from '../engine/rescueDictionaryEngine';
import {
  buildPracticeDrillDeck,
  evaluatePracticeTypedAnswer,
  type PracticeDrillCard,
} from '../engine/specializedSmartEngine';
import { playSound } from '../engine/soundEngine';
import { katakanaToHiragana, romajiToHiragana } from '../utils/japanese';
import { RescueSprintTile } from './RescueSprintTile';
import { KanjiReadingVisualizer } from './KanjiReadingVisualizer';

interface RescuePracticeStageProps {
  sentences: SavedRescueSentenceV1[];
  config: RescuePracticeConfig;
  ordered: boolean;
  hidden: boolean;
  save: PlayerSaveData;
  targetBlitzFormat: RescueBlitzFormat;
  canEnterBlitz: boolean;
  onEnterBlitz: () => void;
  onBackToWorkshop: () => void;
  onSpeakText: (textJp: string, fallbackKana: string, key: string) => void;
  activeSpokenKey: string | null;
  onAiriNote?: (line: string) => void;
}

const READING_LEGEND_ORDER: readonly KanjiReadingKind[] = ['on', 'kun', 'irregular'];

/**
 * Untimed, zero-algorithm-credit Pre-Blitz Practice Mode.
 * Deliberately NEVER calls any persistence, FSRS, ledger, or recallStats mutator.
 */
export const RescuePracticeStage: React.FC<RescuePracticeStageProps> = ({
  sentences,
  config,
  ordered, hidden, save,
  targetBlitzFormat,
  canEnterBlitz,
  onEnterBlitz,
  onBackToWorkshop,
  onSpeakText,
  activeSpokenKey,
  onAiriNote,
}) => {
  const [shuffled, setShuffled] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Date.now() % 100_000);
  const [cardIdx, setCardIdx] = useState<number>(0);
  const [highlightReadings, setHighlightReadings] = useState<boolean>(config.highlightReadings);
  const [tileStates, setTileStates] = useState<Record<string, 'idle' | 'hit' | 'miss' | 'dim'>>({});
  const [typedInput, setTypedInput] = useState<string>('');
  const [typedError, setTypedError] = useState<boolean>(false);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [showVisualizer, setShowVisualizer] = useState(false);

  const deck = useMemo(
    () =>
      buildPracticeDrillDeck({
        sentences,
        config: { ...config, highlightReadings },
        allKanjiPool: ALL_KANJI,
        seed: shuffleSeed,
        preserveOrder: ordered && !shuffled,
      }),
    [sentences, config, highlightReadings, shuffleSeed, ordered, shuffled]
  );

  const activeCard: PracticeDrillCard | null = deck[cardIdx] ?? deck[0] ?? null;

  const activeKanjiEntry = useMemo(
    () => (activeCard?.targetKanji ? KANJI_BY_CHAR[activeCard.targetKanji] ?? null : null),
    [activeCard]
  );

  const dictWords = useMemo(
    () => (activeKanjiEntry ? buildRescueDictionaryForKanji(activeKanjiEntry, undefined, 6) : []),
    [activeKanjiEntry]
  );

  const resetCardState = useCallback(() => {
    setTileStates({});
    setTypedInput('');
    setTypedError(false);
    setRevealed(false);
    setShowVisualizer(false);
  }, []);

  const handleSelectTile = useCallback(
    (tileId: string) => {
      if (!activeCard || revealed) return;
      const tile = activeCard.tiles.find((t) => t.id === tileId);
      if (!tile || tileStates[tileId] === 'miss') return;
      if (tile.isCorrect) {
        playSound('choiceSelect');
        const nextStates: Record<string, 'idle' | 'hit' | 'miss' | 'dim'> = {};
        for (const t of activeCard.tiles) {
          nextStates[t.id] = t.id === tileId ? 'hit' : tileStates[t.id] === 'miss' ? 'miss' : 'dim';
        }
        setTileStates(nextStates);
        setRevealed(true);
        setCompletedCount((c) => c + 1);
        onAiriNote?.('「確認。……練習だから、記録は動かないよ。」');
      } else {
        playSound('wrong');
        setTileStates((prev) => ({ ...prev, [tileId]: 'miss' }));
        onAiriNote?.('「違うね。ゆっくり、文脈を見て。」');
      }
    },
    [activeCard, revealed, tileStates, onAiriNote]
  );

  const handleCheckTyped = useCallback(() => {
    if (!activeCard || revealed) return;
    const ok = evaluatePracticeTypedAnswer(typedInput, activeCard);
    if (ok) {
      playSound('choiceSelect');
      setTypedError(false);
      setRevealed(true);
      setCompletedCount((c) => c + 1);
      onAiriNote?.('「合ってる。……焦らず、次へ進もう。」');
    } else {
      playSound('wrong');
      setTypedError(true);
      onAiriNote?.('「もう少し。形か読みを確かめて。」');
    }
  }, [activeCard, revealed, typedInput, onAiriNote]);

  const handleNext = useCallback(() => {
    playSound('uiClick');
    resetCardState();
    if (cardIdx + 1 >= deck.length) {
      setShuffled(true);
      setShuffleSeed((s) => s + 137);
      setCardIdx(0);
    } else {
      setCardIdx((i) => i + 1);
    }
  }, [cardIdx, deck.length, resetCardState]);

  const handleReshuffle = useCallback(() => {
    playSound('uiClick');
    resetCardState();
    setShuffled(true);
    setShuffleSeed((s) => s + 97);
    setCardIdx(0);
  }, [resetCardState]);

  if (!activeCard) {
    return (
      <div className="rounded-[16px] bg-[#07080c] border border-white/[0.08] p-6 text-center space-y-3">
        <p className="text-sm text-white">No saved sentences available for practice yet.</p>
        <button
          type="button"
          onClick={onBackToWorkshop}
          className="px-4 py-2 rounded-[9px] bg-[#38bdf8] text-[#050507] text-xs font-bold cursor-pointer"
        >
          Back to Workshop
        </button>
      </div>
    );
  }

  const kanaLivePreview =
    config.answerScript === 'kana' && /^[A-Za-z\s'-]+$/.test(typedInput.trim()) && typedInput.trim()
      ? katakanaToHiragana(romajiToHiragana(typedInput.trim().toLowerCase().replace(/\s+/g, '')))
      : '';

  const formatLabel =
    targetBlitzFormat === 'format2_transfer'
      ? 'Format 2 · Transfer'
      : targetBlitzFormat === 'reading_challenge'
        ? 'Reading Challenge'
        : 'Format 1 · Cloze';

  const targetReadingColor = (() => {
    if (!highlightReadings || !activeCard.targetKanji) return '#38bdf8';
    const whole = activeCard.constituentReadings.find((c) => c.isWholeWordIrregular);
    if (whole) return KANJI_READING_KIND_META.irregular.colorHex;
    const hit = activeCard.constituentReadings.find((c) => c.char === activeCard.targetKanji);
    return hit ? KANJI_READING_KIND_META[hit.readingType].colorHex : '#38bdf8';
  })();

  return (
    <div data-testid="rescue-practice-stage" className="min-w-0 space-y-3.5">
      {/* Top Non-Scoring Status Bar */}
      <div className="rounded-[14px] bg-[#07080c] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            data-testid="practice-no-credit-badge"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono bg-[#34d399]/12 border border-[#34d399]/40 text-[#a7f3d0]"
          >
            Untimed Practice · Learning Engines Paused
          </span>
          <span className="text-[11px] font-mono text-[#94a3b8]">
            Drill {cardIdx + 1} / {deck.length} · Done {completedCount}
          </span>
          <span className="text-[10.5px] font-mono text-[#64748b] uppercase">
            {config.answerScript} · {config.inputMode} · {activeCard.effectiveBlankScope.replace('_', ' ')}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="practice-toggle-reading-colors"
            onClick={() => {
              playSound('uiClick');
              setHighlightReadings((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[10.5px] font-mono border cursor-pointer transition-colors ${
              highlightReadings
                ? 'bg-[#a78bfa]/15 border-[#a78bfa]/50 text-[#ede9fe]'
                : 'bg-black border-white/[0.1] text-[#94a3b8] hover:text-white'
            }`}
          >
            <Palette className="w-3 h-3" />
            Reading Colors {highlightReadings ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={handleReshuffle}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-black border border-white/[0.1] text-[10.5px] font-mono text-[#cbd5e1] hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Shuffle
          </button>

          {canEnterBlitz && (
            <button
              type="button"
              data-testid="practice-enter-blitz-btn"
              onClick={() => {
                playSound('stageSelect');
                onEnterBlitz();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[9px] bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#050507] text-[11px] font-bold cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              Enter Timed Blitz ({formatLabel})
            </button>
          )}
        </div>
      </div>

      {/* Reading Color Legend when Highlighting is ON */}
      {highlightReadings && (
        <div
          data-testid="practice-reading-legend"
          className="flex flex-wrap items-center gap-2 px-1 text-[10.5px] font-mono"
        >
          <span className="text-[#64748b] uppercase tracking-[0.12em]">Colors:</span>
          {READING_LEGEND_ORDER.map((kind) => {
            const meta = KANJI_READING_KIND_META[kind];
            return (
              <span
                key={kind}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border"
                style={{
                  color: meta.colorHex,
                  borderColor: meta.borderRgba,
                  backgroundColor: meta.bgRgba,
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: meta.colorHex }} />
                {meta.label} ({meta.jp})
              </span>
            );
          })}
        </div>
      )}

      {/* Main Untimed Fill-in-the-Blank Prompt Card */}
      <div className="rounded-[16px] bg-[#050507] border border-white/[0.09] p-5 sm:p-6 text-center space-y-3.5">
        <div className="flex items-center justify-center gap-2 flex-wrap text-[11px] font-mono text-[#94a3b8]">
          <span>
            {config.answerScript === 'kana'
              ? activeCard.effectiveBlankScope === 'full_word'
                ? `Type or select the contextual kana reading for 「${activeCard.promptBlankDisplay}」`
                : `Type or select the contextual kana reading for 「${activeCard.targetKanji}」`
              : activeCard.effectiveBlankScope === 'full_word'
                ? 'Fill in the missing full word'
                : 'Fill in the missing kanji'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#cbd5e1]">
            Lv.{activeCard.sentence.difficulty}{revealed && ` · ${activeCard.vocabSurface}`}
          </span>
        </div>

        <div
          className="text-2xl sm:text-3xl font-[var(--font-jp)] font-semibold text-white leading-relaxed break-words"
          lang="ja"
        >
          <span>{activeCard.promptPrefix}</span>
          <span
            className={`inline-flex items-center justify-center mx-1 px-3 min-w-[2.2em] rounded-[9px] border font-bold ${
              revealed
                ? 'bg-[#34d399]/16 border-[#34d399]/65 text-[#ecfdf5]'
                : 'bg-white/[0.04] border-white/25'
            }`}
            style={
              !revealed && highlightReadings
                ? { borderColor: `${targetReadingColor}95`, color: targetReadingColor }
                : undefined
            }
          >
            {revealed
              ? config.answerScript === 'kana'
                ? activeCard.sentence.isKanaOnly ? activeCard.expectedAnswer : `${activeCard.promptBlankDisplay} (${activeCard.expectedAnswer})`
                : activeCard.expectedAnswer
              : config.answerScript === 'kana'
                ? activeCard.promptBlankDisplay
                : activeCard.effectiveBlankScope === 'full_word'
                  ? '＿＿＿＿'
                  : '□'}
          </span>
          <span>{activeCard.promptSuffix}</span>
        </div>

        <div className="text-sm text-[#cbd5e1]">{activeCard.sentence.english}</div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#7dd3fc]/85">
          {revealed && <>
            <span className="text-base text-white"><RescueLine item={activeCard.sentence} save={save} hidden={hidden}
              onPlay={() => onSpeakText(activeCard.sentence.sentenceJp, activeCard.sentence.fullHiragana, `pr-${activeCard.id}`)}/></span>
            <span>{activeCard.sentence.contextNote}</span>
          </>}
          <button
            type="button"
            onClick={() =>
              onSpeakText(
                activeCard.sentence.sentenceJp,
                activeCard.sentence.fullHiragana,
                `pr-${activeCard.id}`
              )
            }
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-mono text-[10.5px] cursor-pointer ${
              activeSpokenKey === `pr-${activeCard.id}`
                ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-white'
                : 'bg-white/[0.05] border-white/[0.1] text-[#7dd3fc] hover:text-white'
            }`}
          >
            <Volume2 className="w-3 h-3" />
            {revealed ? 'Hear' : 'Audio hint'}
          </button>
        </div>

        {/* Reading-Color Constituent Breakdown (revealed cleanly after answering or Reveal) */}
        {revealed && highlightReadings && activeCard.constituentReadings.length > 0 && (
          <div
            data-testid="practice-constituent-chips"
            className="flex flex-wrap justify-center gap-1.5 pt-2"
          >
            {activeCard.constituentReadings.map((cr, ci) => {
              const meta = KANJI_READING_KIND_META[cr.readingType];
              return (
                <button type="button" onClick={() => onSpeakText(cr.char, cr.reading, `part-${ci}`)}
                  key={`${cr.char}-${ci}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] border text-xs font-[var(--font-jp)]"
                  style={{
                    borderColor: meta.borderRgba,
                    backgroundColor: meta.bgRgba,
                  }}
                >
                  <span className="text-white font-bold" lang="ja">
                    {cr.char}
                  </span>
                  {cr.isWholeWordIrregular && <span className="text-white/40 text-[10px]">→</span>}
                  <span style={{ color: meta.colorHex }} lang="ja">
                    {cr.reading}
                  </span>
                  <span className="text-[9px] font-mono opacity-80" style={{ color: meta.colorHex }}>
                    {cr.isWholeWordIrregular ? '熟字訓 · whole word' : meta.jp}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Interaction: Select Tiles OR Typed Input */}
      {config.inputMode === 'select' ? (
        <div
          className={`grid gap-2.5 ${
            config.answerScript === 'kana' || activeCard.effectiveBlankScope === 'full_word'
              ? 'grid-cols-2 sm:grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-5'
          }`}
        >
          {activeCard.tiles.map((tile, idx) => (
            <RescueSprintTile
              key={tile.id}
              id={tile.id}
              label={tile.label}
              hotkeyLabel={idx < 9 ? String(idx + 1) : idx === 9 ? '0' : undefined}
              state={tileStates[tile.id] ?? 'idle'}
              isReadingMode={
                config.answerScript === 'kana' || activeCard.effectiveBlankScope === 'full_word'
              }
              disabled={revealed || tileStates[tile.id] === 'miss'}
              onSelect={handleSelectTile}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-[14px] bg-[#07080c] border border-white/[0.09] p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              data-testid="practice-type-input"
              value={typedInput}
              disabled={revealed}
              onChange={(e) => {
                setTypedInput(e.target.value);
                setTypedError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (revealed) handleNext();
                  else handleCheckTyped();
                }
              }}
              placeholder={
                config.answerScript === 'kana'
                  ? 'Type hiragana or romaji…'
                  : 'Type the exact kanji or word...'
              }
              className={`flex-1 min-w-[200px] px-3.5 py-2.5 rounded-[9px] bg-black border text-sm font-[var(--font-jp)] text-white placeholder-[#64748b] focus:outline-none ${
                typedError
                  ? 'border-[#fb7185]/70'
                  : revealed
                    ? 'border-[#34d399]/60'
                    : 'border-white/[0.14] focus:border-[#38bdf8]/65'
              }`}
              lang="ja"
            />
            {!revealed && (
              <button
                type="button"
                data-testid="practice-check-btn"
                onClick={handleCheckTyped}
                className="px-4 py-2.5 rounded-[9px] bg-white text-[#050507] text-xs font-bold cursor-pointer hover:bg-[#e2e8f0]"
              >
                Check
              </button>
            )}
          </div>
          {kanaLivePreview && !revealed && (
            <div className="text-xs font-mono text-[#7dd3fc]">
              Kana preview: <span className="font-[var(--font-jp)] text-white">{kanaLivePreview}</span>
            </div>
          )}
          {typedError && !revealed && (
            <div className="text-xs text-[#fecdd3]">
              Not quite. Check the sentence context or click Reveal Answer.
            </div>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {!revealed ? (
          <button
            type="button"
            data-testid="practice-reveal-btn"
            onClick={() => {
              setRevealed(true);
              playSound('uiClick');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-black border border-white/[0.12] text-xs font-mono text-[#cbd5e1] hover:text-white cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Reveal Answer
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#6ee7b7]">
            <Check className="w-3.5 h-3.5" />
            Answer: <strong className="font-[var(--font-jp)] text-white">{activeCard.expectedAnswer}</strong>
          </span>
        )}

        <button
          type="button"
          data-testid="practice-next-btn"
          onClick={handleNext}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-white text-[#050507] text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-[#e2e8f0]"
        >
          <span>{cardIdx + 1 >= deck.length ? 'Reshuffle Deck' : 'Next Drill'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Collapsible Verified Reading Visualizer */}
      {activeKanjiEntry && (
        <div className="space-y-1.5 pt-1">
          <button
            type="button"
            aria-expanded={showVisualizer}
            onClick={() => setShowVisualizer((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-1.5 rounded-[9px] bg-[#07080c] border border-white/[0.08] text-[11px] font-mono text-[#cbd5e1] cursor-pointer hover:border-white/20"
          >
            <span>{revealed ? 'Verified reading map' : showVisualizer ? 'Hide reading hint' : 'Reveal reading hint'}</span>
            {showVisualizer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showVisualizer && (
            <KanjiReadingVisualizer
              kanji={activeKanjiEntry}
              words={dictWords}
              focusedWord={activeCard.vocabSurface}
              focusedWordReading={activeCard.sentence.vocabReading}
              focusedConstituents={activeCard.constituentReadings}
              onSpeak={onSpeakText}
              activeSpokenKey={activeSpokenKey}
              compact
            />
          )}
        </div>
      )}
    </div>
  );
};
