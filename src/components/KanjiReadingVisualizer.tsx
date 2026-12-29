import React, { useMemo } from 'react';
import { Volume2 } from 'lucide-react';
import type { KanjiEntry } from '../types/kanji';
import {
  KANJI_READING_KIND_META,
  type ConstituentKanjiReading,
  type KanjiReadingKind,
} from '../types/rescueWorkshop';
import {
  buildAccurateKanjiReadingMap,
  type ClassifiedKanjiReadingItem,
  type RescueDictionaryWord,
} from '../engine/rescueDictionaryEngine';

interface KanjiReadingVisualizerProps {
  kanji: KanjiEntry;
  words: RescueDictionaryWord[];
  /** Optional focused word for showing its constituent kanji reading breakdown strip */
  focusedWord?: string;
  focusedWordReading?: string;
  focusedConstituents?: ConstituentKanjiReading[];
  onSpeak?: (textJp: string, fallbackKana: string, key: string) => void;
  activeSpokenKey?: string | null;
  compact?: boolean;
}

const GROUP_ORDER: readonly KanjiReadingKind[] = ['on', 'kun', 'irregular'];

function renderTintedWord(word: string, targetChar: string, colorHex: string) {
  return Array.from(word).map((ch, idx) =>
    ch === targetChar ? (
      <span key={idx} style={{ color: colorHex }} className="font-bold">
        {ch}
      </span>
    ) : (
      <span key={idx} className="text-white/90">
        {ch}
      </span>
    )
  );
}

export const KanjiReadingVisualizer: React.FC<KanjiReadingVisualizerProps> = ({
  kanji,
  words,
  focusedWord,
  focusedWordReading,
  focusedConstituents,
  onSpeak,
  activeSpokenKey,
  compact = false,
}) => {
  const breakdown = useMemo(
    () => buildAccurateKanjiReadingMap(kanji, words),
    [kanji, words]
  );

  const nonEmptyGroups = GROUP_ORDER.filter((g) => breakdown[g].length > 0);
  const showCompoundStrip =
    Boolean(focusedWord && focusedConstituents && focusedConstituents.length > 0);

  return (
    <div
      data-testid="kanji-reading-visualizer"
      className={`rounded-[12px] bg-[#07080c] border border-white/[0.08] ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3.5'
      }`}
    >
      {/* Header + Color Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="font-[var(--font-kanji)] text-base font-bold text-white"
            lang="ja"
          >
            「{kanji.char}」
          </span>
          <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#94a3b8]">
            Verified Reading Map
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
          {GROUP_ORDER.map((kind) => {
            const meta = KANJI_READING_KIND_META[kind];
            return (
              <span
                key={kind}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border"
                style={{
                  color: meta.colorHex,
                  borderColor: meta.borderRgba,
                  backgroundColor: meta.bgRgba,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: meta.colorHex }}
                />
                {meta.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Focused Compound Breakdown Strip */}
      {showCompoundStrip && focusedWord && focusedConstituents && (
        <div
          data-testid="compound-reading-breakdown"
          className="rounded-[9px] bg-black/75 border border-white/[0.08] px-3 py-2 flex flex-wrap items-center gap-2"
        >
          <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#64748b] mr-1">
            In 「{focusedWord}」
            {focusedWordReading ? ` (${focusedWordReading})` : ''}:
          </span>
          {focusedConstituents.map((c, idx) => {
            const meta = KANJI_READING_KIND_META[c.readingType];
            return (
              <React.Fragment key={`${c.char}-${idx}`}>
                {idx > 0 && <span className="text-white/25 font-mono text-xs">+</span>}
                <button type="button"
                  data-testid={c.isWholeWordIrregular ? 'whole-word-irregular-chip' : undefined}
                  onClick={() => onSpeak?.(c.char, c.reading, `rv-part-${idx}`)}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] border text-xs font-[var(--font-jp)]"
                  style={{
                    borderColor: meta.borderRgba,
                    backgroundColor: meta.bgRgba,
                  }}
                >
                  <span className="text-white font-bold" lang="ja">
                    {c.char}
                  </span>
                  {c.isWholeWordIrregular && (
                    <span className="text-white/40 text-[10px]">→</span>
                  )}
                  <span style={{ color: meta.colorHex }} lang="ja">
                    {c.reading}
                  </span>
                  <span className="text-[9px] font-mono opacity-80" style={{ color: meta.colorHex }}>
                    {c.isWholeWordIrregular ? '熟字訓 · whole word' : meta.jp}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Color-Coded Reading Buckets (ONLY verified word applications shown) */}
      <div className={`grid grid-cols-1 ${compact ? 'gap-2' : 'md:grid-cols-2 gap-2.5'}`}>
        {nonEmptyGroups.map((kind) => {
          const meta = KANJI_READING_KIND_META[kind];
          const items: ClassifiedKanjiReadingItem[] = breakdown[kind];
          return (
            <div
              key={kind}
              className="rounded-[10px] bg-black/60 border border-white/[0.07] p-2.5 space-y-2"
            >
              <div
                className="text-[10px] font-mono uppercase tracking-[0.12em] flex items-center justify-between"
                style={{ color: meta.colorHex }}
              >
                <span>
                  {meta.label} · {meta.jp}
                </span>
                <span className="opacity-70">{items.length}</span>
              </div>
              <div className="space-y-1.5">
                {items.map((item) => {
                  const spKey = `rv-${kind}-${item.reading}`;
                  const active = activeSpokenKey === spKey;
                  return (
                    <div
                      key={`${kind}-${item.reading}`}
                      className="rounded-[7px] bg-white/[0.025] border border-white/[0.06] px-2.5 py-1.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSpeak?.(
                              item.reading.replace(/[.・-]/g, ''),
                              item.reading.replace(/[.・-]/g, ''),
                              spKey
                            )
                          }
                          className="inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                        >
                          <Volume2
                            className={`w-3 h-3 ${active ? 'animate-pulse' : ''}`}
                            style={{ color: meta.colorHex }}
                          />
                          <span
                            className="font-[var(--font-jp)] text-sm font-bold"
                            style={{ color: meta.colorHex }}
                            lang="ja"
                          >
                            {item.reading}
                          </span>
                          <span className="text-[10px] font-mono text-[#64748b]">
                            {item.romaji}
                          </span>
                        </button>
                        {item.sampleWords.length === 0 && (
                          <span className="text-[9.5px] font-mono text-[#64748b]">
                            No verified sample yet
                          </span>
                        )}
                      </div>

                      {item.sampleWords.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.sampleWords.map((sw) => {
                            const wKey = `rv-w-${sw.word}`;
                            const isSwActive = activeSpokenKey === wKey;
                            return (
                              <button
                                key={sw.word}
                                type="button"
                                onClick={() => onSpeak?.(sw.word, sw.reading, wKey)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-[11px] font-[var(--font-jp)] cursor-pointer transition-colors ${
                                  isSwActive
                                    ? 'bg-white/[0.12] border-white/30'
                                    : 'bg-black/70 hover:bg-white/[0.06] border-white/[0.08]'
                                }`}
                                title={`${sw.reading}: ${sw.meaning}`}
                              >
                                <span lang="ja">
                                  {renderTintedWord(sw.word, kanji.char, meta.colorHex)}
                                </span>
                                <span className="text-[9.5px] text-[#94a3b8]" lang="ja">
                                  {sw.reading}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
