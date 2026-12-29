import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  ExternalLink,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildFieldArchiveCandidateFromRescue,
  buildFullRescueDictionary,
  RESCUE_GENRE_META,
  RESCUE_GENRE_ORDER,
  type RescueDictionaryStatus,
  type RescueDictionaryWord,
} from '../engine/rescueDictionaryEngine';
import { playSound } from '../engine/soundEngine';
import type { KanjiEntry, PlayerSaveData, RescueGenre } from '../types/kanji';
import { getPrimarySpokenJapaneseReading } from '../engine/airiVoiceDirector';
import { RescueToken } from './RescueLexicon';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import { PitchAccentBadge } from './ui/PitchAccentBadge';

interface RescueDictionaryDrawerProps {
  open: boolean;
  onClose: () => void;
  flaggedKanji: KanjiEntry[];
  save: PlayerSaveData;
  onSaveWordToFieldArchive?: (
    candidate: ReturnType<typeof buildFieldArchiveCandidateFromRescue>
  ) => void;
  onOpenLivingRoute?: (routeId: string) => void;
  onOpenLivingSnippet?: (snippetId: string) => void;
  onOpenCodexKanji?: (char: string) => void;
}

export function RescueDictionaryDrawer({
  open,
  onClose,
  flaggedKanji,
  save,
  onSaveWordToFieldArchive,
  onOpenLivingRoute,
  onOpenLivingSnippet,
  onOpenCodexKanji,
}: RescueDictionaryDrawerProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RescueDictionaryStatus>('all');
  const [genreFilter, setGenreFilter] = useState<'all' | RescueGenre>('all');
  const [justArchived, setJustArchived] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        playSound('modalClose');
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const records = useMemo(
    () => buildFullRescueDictionary(flaggedKanji, save),
    [flaggedKanji, save]
  );

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records
      .filter((rec) => statusFilter === 'all' || rec.status === statusFilter)
      .map((rec) => {
        const matchingWords = rec.words.filter((w) => {
          if (genreFilter !== 'all' && w.genre !== genreFilter) return false;
          if (!q) return true;
          return (
            w.word.includes(q) ||
            w.reading.includes(q) ||
            w.romaji.toLowerCase().includes(q) ||
            w.meaning.toLowerCase().includes(q) ||
            w.registerTag.includes(q) ||
            rec.kanji.char.includes(q) ||
            rec.kanji.meaning.toLowerCase().includes(q)
          );
        });
        const kanjiMatches =
          !q ||
          rec.kanji.char.includes(q) ||
          rec.kanji.meaning.toLowerCase().includes(q);
        return {
          ...rec,
          words: matchingWords,
          keep: matchingWords.length > 0 || (genreFilter === 'all' && kanjiMatches),
        };
      })
      .filter((rec) => rec.keep);
  }, [records, query, statusFilter, genreFilter]);

  const totalWordsCount = useMemo(
    () => records.reduce((sum, r) => sum + r.words.length, 0),
    [records]
  );

  if (!open) return null;

  const handleSpeakWord = (word: RescueDictionaryWord) => {
    speakAiriVoice(word.reading || word.word, {
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'isolated_vocab',
      fallbackText: word.reading,
      force: true,
    });
  };

  const handleArchiveWord = (kanji: KanjiEntry, word: RescueDictionaryWord) => {
    if (!onSaveWordToFieldArchive) return;
    playSound('correct');
    const cand = buildFieldArchiveCandidateFromRescue({ kanji, word, genre: word.genre });
    onSaveWordToFieldArchive(cand);
    setJustArchived((prev) => ({ ...prev, [word.word]: true }));
  };

  return (
    <div
      data-testid="rescue-dictionary-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={() => {
        playSound('modalClose');
        onClose();
      }}
    >
      <div
        className="w-full max-w-2xl h-full bg-[#06070a] border-l border-white/[0.1] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#090a0f]">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[#38bdf8]">
              <BookOpen className="w-3.5 h-3.5" />
              AI.RI Rescue Dictionary · 実践語彙辞書
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5 truncate">
              {records.length} Flagged Kanji · {totalWordsCount} Real-World &amp; Netizen Words
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('modalClose');
              onClose();
            }}
            className="p-2 rounded-[8px] bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.09] text-[#cbd5e1] hover:text-white cursor-pointer"
            aria-label="Close Rescue Dictionary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="px-5 py-3.5 border-b border-white/[0.07] space-y-2.5 bg-[#07080d]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search kanji, kana, romaji, meaning, or ネット / 報道..."
              className="w-full pl-9 pr-3 py-2 rounded-[8px] bg-black/70 border border-white/[0.1] text-xs sm:text-sm text-white placeholder:text-[#64748b] focus:outline-none focus:border-[#38bdf8]/60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Status' },
                { id: 'due', label: 'Due' },
                { id: 'recurring', label: 'Recurring' },
                { id: 'repaired', label: 'Repaired' },
              ] as const
            ).map((st) => {
              const active = statusFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    playSound('uiClick');
                    setStatusFilter(st.id);
                  }}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-mono border cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-black border-white font-semibold'
                      : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.09] text-[#94a3b8]'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}

            <span className="mx-1 text-white/15">|</span>

            <button
              type="button"
              onClick={() => {
                playSound('uiClick');
                setGenreFilter('all');
              }}
              className={`px-2 py-1 rounded-[6px] text-[11px] font-mono border cursor-pointer ${
                genreFilter === 'all'
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-[#7dd3fc]'
                  : 'bg-white/[0.03] border-white/[0.08] text-[#94a3b8] hover:text-white'
              }`}
            >
              All Genres
            </button>
            {RESCUE_GENRE_ORDER.map((g) => {
              const meta = RESCUE_GENRE_META[g];
              const active = genreFilter === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    playSound('uiClick');
                    setGenreFilter(g);
                  }}
                  className="px-2 py-1 rounded-[6px] text-[11px] font-mono border cursor-pointer transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: `${meta.accentHex}24`,
                          borderColor: `${meta.accentHex}80`,
                          color: meta.accentHex,
                        }
                      : {
                          backgroundColor: 'rgba(255,255,255,0.03)',
                          borderColor: 'rgba(255,255,255,0.08)',
                          color: '#94a3b8',
                        }
                  }
                >
                  {meta.jpTag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Kanji + Words List */}
        <div className="flex-1 overflow-y-auto px-5 pt-4 pb-24 space-y-4">
          {filteredRecords.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#64748b]">
              No matching Rescue Dictionary entries for your filter.
            </div>
          ) : (
            filteredRecords.map((rec) => {
              const genresCovered = Object.keys(rec.history?.genresPassed ?? {}).length;
              const statusTone =
                rec.status === 'recurring'
                  ? 'text-[#fb7185] border-[#fb7185]/40 bg-[#fb7185]/10'
                  : rec.status === 'repaired'
                    ? 'text-[#34d399] border-[#34d399]/40 bg-[#34d399]/10'
                    : 'text-[#fbbf24] border-[#fbbf24]/40 bg-[#fbbf24]/10';
              return (
                <div
                  key={rec.kanji.char}
                  className="rounded-[12px] bg-[#0b0c12] border border-white/[0.08] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          speakAiriVoice(
                            getPrimarySpokenJapaneseReading(rec.kanji) || rec.kanji.char,
                            {
                              voisonaPresetId: 'dictionary_crisp',
                              speechKind: 'isolated_vocab',
                              fallbackText: getPrimarySpokenJapaneseReading(rec.kanji),
                              force: true,
                            }
                          );
                        }}
                        className="w-12 h-12 rounded-[10px] bg-black border border-white/[0.12] hover:border-[#38bdf8]/60 flex items-center justify-center font-[var(--font-kanji)] text-2xl font-bold text-white cursor-pointer shrink-0"
                        lang="ja"
                        title="Hear pronunciation"
                      >
                        {rec.kanji.char}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white capitalize">
                            {rec.kanji.meaning}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase border ${statusTone}`}
                          >
                            {rec.status}
                          </span>
                          <span className="text-[10px] font-mono text-[#64748b]">
                            {genresCovered}/6 genres cleared
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94a3b8] truncate mt-0.5">
                          {rec.kanji.allMeanings.slice(0, 4).join(' · ')}
                        </div>
                      </div>
                    </div>

                    {onOpenCodexKanji && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound('uiClick');
                          onOpenCodexKanji(rec.kanji.char);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-[6px] text-[11px] font-mono text-[#94a3b8] hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] cursor-pointer shrink-0"
                      >
                        Codex
                      </button>
                    )}
                  </div>

                  {/* Word Rows */}
                  <div className="space-y-2">
                    {rec.words.map((w) => {
                      const gMeta = RESCUE_GENRE_META[w.genre];
                      const archived = w.inFieldArchive || Boolean(justArchived[w.word]);
                      return (
                        <div
                          key={`${rec.kanji.char}-${w.word}`}
                          className="rounded-[8px] bg-black/60 border border-white/[0.07] px-3 py-2.5 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                              <RescueToken surface={w.word} reading={w.reading} sense={w.meaning}
                                save={save} onPronounce={() => handleSpeakWord(w)}
                                className="inline-flex items-center gap-1.5 text-left group cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5 text-[#38bdf8] group-hover:scale-110 transition-transform shrink-0" />
                                <ruby
                                  className="font-[var(--font-jp)] text-base font-semibold text-white"
                                  lang="ja"
                                >
                                  {w.word}
                                  <rt className="text-[10px] text-[#7dd3fc] font-normal">
                                    {w.reading}
                                  </rt>
                                </ruby>
                              </RescueToken>
                              <PitchAccentBadge word={w.word} reading={w.reading} compact />
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono border"
                                style={{
                                  color: gMeta.accentHex,
                                  borderColor: `${gMeta.accentHex}45`,
                                  backgroundColor: `${gMeta.accentHex}14`,
                                }}
                              >
                                {w.registerTag}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {w.livingRouteId && onOpenLivingRoute && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound('uiClick');
                                    onOpenLivingRoute(w.livingRouteId!);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[10px] font-mono text-[#7dd3fc] bg-[#38bdf8]/10 hover:bg-[#38bdf8]/20 border border-[#38bdf8]/30 cursor-pointer"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Living
                                </button>
                              )}
                              {!w.livingRouteId && w.livingSnippetId && onOpenLivingSnippet && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound('uiClick');
                                    onOpenLivingSnippet(w.livingSnippetId!);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[10px] font-mono text-[#7dd3fc] bg-[#38bdf8]/10 hover:bg-[#38bdf8]/20 border border-[#38bdf8]/30 cursor-pointer"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Immersion
                                </button>
                              )}
                              {onSaveWordToFieldArchive && (
                                <button
                                  type="button"
                                  disabled={archived}
                                  onClick={() => handleArchiveWord(rec.kanji, w)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[10px] font-mono border cursor-pointer disabled:cursor-default transition-colors ${
                                    archived
                                      ? 'text-[#34d399] bg-[#34d399]/12 border-[#34d399]/35'
                                      : 'text-[#e2e8f0] bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.12]'
                                  }`}
                                >
                                  {archived ? (
                                    <>
                                      <BookmarkCheck className="w-3 h-3" />
                                      Archived
                                    </>
                                  ) : (
                                    <>
                                      <BookmarkPlus className="w-3 h-3" />
                                      + Archive
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="text-xs text-[#e2e8f0] font-medium">{w.meaning}</div>
                          <div className="text-[11px] text-[#94a3b8] leading-snug">{w.usageNote}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
