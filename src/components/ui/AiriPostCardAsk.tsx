import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, MessageSquare, Send, Sparkles, Volume2 } from 'lucide-react';
import { CONFUSABLE_TWIN_CLUSTERS } from '../../data/kanjiStructureGraph';
import { getUnifiedReadings } from '../../data/sentenceEngine';
import {
  type AiriPointContext,
  POS_TAG_META,
  summarizeTargetPosTags,
} from '../../engine/airi/airiTacticalEconomy';
import {
  calmExclamations,
  stripEmDashes,
} from '../../engine/airi/airiVoiceValidator';
import { formatAiriModelLabel } from '../../engine/airi/airiModelMeta';
import {
  AIRI_ASK_READY_LINES,
  AIRI_ASK_THINKING_LINES,
  AIRI_CODEX_BOOKMARK_LINES,
  pickFreshAiriVoiceLine,
} from '../../engine/airiLivingVoices';
import { playSound } from '../../engine/soundEngine';
import { KanjiEntry, KanjiProgress, Mode2WordMemory, SavedAiriNote } from '../../types/kanji';
import { kanaToRomaji } from '../../utils/japanese';
import { speakAiriVoice } from '../../utils/japaneseSpeech';

export interface AiriPostCardRoundContext {
  mode: string;
  outcomeLabel: string;
  wrongChoices?: string[];
  hintsUsed?: number;
  elapsedMs?: number;
  survivalMode?: boolean;
  livesLeft?: number;
}

interface AiriPostCardAskProps {
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  mode2WordMemory?: Record<string, Mode2WordMemory>;
  roundSummary?: AiriPostCardRoundContext;
  pointEconomy?: AiriPointContext;
  savedNotes?: SavedAiriNote[];
  onToggleSaveNote?: (
    note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }
  ) => void;
  compact?: boolean;
  defaultExpanded?: boolean;
}

interface AskReplyState {
  jpLead: string;
  answer: string;
  modelLabel: string;
  thinkingLevel?: string;
  isLiveGemini: boolean;
  questionAsked: string;
}

const HEROINE_DISPLAY: Record<'kuroha' | 'shiori' | 'hina', string> = {
  kuroha: 'Kuroha',
  shiori: 'Shiori',
  hina: 'Hina',
};

function renderJpSpans(text: string) {
  const parts = text.split(/(「[^」]+」|[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]+)/g);
  return parts.map((part, i) => {
    if (!part) return null;
    const isJp = /[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]/.test(part);
    if (!isJp) return part;
    const isBracketed = part.startsWith('「') && part.endsWith('」');
    const inner = isBracketed ? part.slice(1, -1) : part;
    let speakTarget = inner;
    const nextSeg = parts[i + 1] ?? '';
    const nextNextSeg = parts[i + 2] ?? '';
    if (
      isBracketed &&
      /^\s*\(\s*$/.test(nextSeg) &&
      /^[\u3040-\u30ffー・]+$/.test(nextNextSeg.trim())
    ) {
      speakTarget = nextNextSeg.trim().split('・')[0] || inner;
    }
    return (
      <button
        key={i}
        type="button"
        data-sfx="custom"
        lang="ja"
        title={`Click to hear AI.RI pronounce 「${inner}」`}
        onClick={(e) => {
          e.stopPropagation();
          speakAiriVoice(speakTarget, {
            emotion: 'normal',
            voisonaPresetId: 'dictionary_crisp',
            speechKind: 'isolated_vocab',
            fallbackText: speakTarget !== inner ? speakTarget : undefined,
            force: true,
          });
        }}
        className={`kurogane-inline-jp group inline-flex items-center gap-0.5 font-[var(--font-jp)] font-semibold text-white align-baseline leading-tight transition-colors cursor-pointer ${
          isBracketed
            ? 'mx-[1px] px-1.5 py-[1px] rounded-[5px] bg-white/[0.08] hover:bg-[#38bdf8]/22 border border-white/[0.12] hover:border-[#38bdf8]/55'
            : 'mx-[1px] rounded-[4px] px-0.5 hover:bg-[#38bdf8]/18'
        }`}
      >
        <span>{inner}</span>
        {isBracketed && (
          <Volume2 className="w-2.5 h-2.5 text-[#7dd3fc] opacity-60 group-hover:opacity-100 shrink-0" />
        )}
      </button>
    );
  });
}

function buildOfflineAskFallback(
  kanji: KanjiEntry,
  question: string,
  posTags: string[],
  readings: string[],
  twins: string[],
  sharedCastName?: string,
  sharedCastWord?: string
): { jpLead: string; answer: string } {
  const q = question.toLowerCase();
  const primaryEx = kanji.examples[0];
  const secondaryEx = kanji.examples[1];
  const primaryReading = readings[0] ? `${readings[0]} (${kanaToRomaji(readings[0])})` : '';

  if (q.includes('sentence') || q.includes('example')) {
    const wordNote = primaryEx
      ? `Anchor 「${kanji.char}」 inside 「${primaryEx.word}」 (${primaryEx.reading}, "${primaryEx.english}")`
      : `Anchor 「${kanji.char}」 through its core sense "${kanji.meaning}"`;
    const extra = secondaryEx
      ? `, and notice how it shifts in 「${secondaryEx.word}」 (${secondaryEx.reading}, "${secondaryEx.english}").`
      : '.';
    return {
      jpLead: '……実例で確認。',
      answer: `${wordNote}${extra} Saying the full word aloud locks the reading ${primaryReading || 'naturally'} faster than memorizing English labels alone.`,
    };
  }

  if (q.includes('twin') || q.includes('similar') || q.includes('confus')) {
    const twinLine =
      twins.length > 0
        ? `Watch out for look-alike shapes like ${twins.slice(0, 3).map((t) => `「${t}」`).join(' and ')}.`
        : `Keep 「${kanji.char}」 anchored to its core role (${posTags.join(', ')}) so nearby meanings do not blur together.`;
    return {
      jpLead: '……形、よく見て。',
      answer: `${twinLine} 「${kanji.char}」 specifically means ${kanji.allMeanings.slice(0, 4).join(', ')}${primaryEx ? `, as seen in 「${primaryEx.word}」 (${primaryEx.reading}).` : '.'}`,
    };
  }

  const castNote =
    sharedCastName && sharedCastWord
      ? ` You already encountered it with ${sharedCastName} in 「${sharedCastWord}」.`
      : '';

  return {
    jpLead: '……整理しておく。',
    answer: `「${kanji.char}」 functions primarily as ${posTags.join(' / ')} and covers: ${kanji.allMeanings.slice(0, 5).join(', ')}. ${primaryReading ? `Listen for ${primaryReading}` : 'Keep the core image concrete'}${primaryEx ? ` in 「${primaryEx.word}」 (${primaryEx.reading}, "${primaryEx.english}")` : ''}.${castNote}`,
  };
}

/**
 * Interactive Post-Card & Codex "Ask AI.RI" Q&A Module.
 * Uses the upgraded deep-thinking POST /api/airi/ask endpoint with full live round context,
 * calm deadpan thinking shimmer, and an accurate instant offline fallback if Gemini is offline.
 */
export function AiriPostCardAsk({
  kanji,
  progress,
  mode2WordMemory,
  roundSummary,
  pointEconomy,
  savedNotes = [],
  onToggleSaveNote,
  compact = false,
  defaultExpanded = false,
}: AiriPostCardAskProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [customInput, setCustomInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<AskReplyState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Reset Q&A cleanly when switching kanji
  useEffect(() => {
    abortRef.current?.abort();
    setLoading(false);
    setReply(null);
    setCustomInput('');
    if (!defaultExpanded) setExpanded(false);
  }, [kanji.char, defaultExpanded]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const readings = useMemo(() => getUnifiedReadings(kanji, 5), [kanji]);
  const posSummary = useMemo(
    () => summarizeTargetPosTags(kanji.allMeanings.slice(0, 4), kanji),
    [kanji]
  );
  const visualTwins = useMemo(() => {
    const set = new Set<string>();
    for (const cluster of CONFUSABLE_TWIN_CLUSTERS) {
      if (cluster.includes(kanji.char)) {
        for (const ch of cluster) {
          if (ch !== kanji.char) set.add(ch);
        }
      }
    }
    return Array.from(set).slice(0, 4);
  }, [kanji.char]);

  const sharedCast = useMemo(() => {
    if (!mode2WordMemory) return undefined;
    const matches = Object.values(mode2WordMemory)
      .filter((m) => m.targetChar === kanji.char && m.attempts > 0)
      .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
    const top = matches[0];
    if (!top) return undefined;
    return {
      heroineName: HEROINE_DISPLAY[top.characterId],
      word: top.word,
      reading: top.reading,
      meaning: top.meaning,
      wasClean: top.cleanSolves > 0 && top.wrongCount === 0,
    };
  }, [mode2WordMemory, kanji.char]);

  const quickChips = useMemo(() => {
    const chips: Array<{ label: string; question: string }> = [
      {
        label: 'How to remember',
        question: `How can I reliably remember 「${kanji.char}」 (${kanji.meaning}) and its meanings without mixing it up?`,
      },
      {
        label: 'Nuance & POS',
        question: `Explain the nuances and grammatical usage (${posSummary.tags.join(', ')}) of 「${kanji.char}」 in everyday Japanese.`,
      },
      {
        label: 'Natural example',
        question: `Give me a vivid everyday Japanese phrase or sentence using 「${kanji.char}」 with its reading and meaning.`,
      },
    ];
    if (roundSummary?.wrongChoices && roundSummary.wrongChoices.length > 0) {
      chips.unshift({
        label: 'Why I slipped',
        question: `I clicked "${roundSummary.wrongChoices[0]}" by mistake for 「${kanji.char}」. Help me separate them permanently.`,
      });
    } else if (visualTwins.length > 0) {
      chips.push({
        label: `vs ${visualTwins[0]}`,
        question: `How do I quickly tell 「${kanji.char}」 apart from look-alike kanji like 「${visualTwins.slice(0, 2).join('」 and 「')}」?`,
      });
    }
    return chips.slice(0, 4);
  }, [kanji.char, kanji.meaning, posSummary.tags, roundSummary?.wrongChoices, visualTwins]);

  const submitQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;
    playSound('uiClick');
    const thinkLine = pickFreshAiriVoiceLine('ask_think', AIRI_ASK_THINKING_LINES);
    speakAiriVoice(thinkLine.text, {
      emotion: thinkLine.emotion,
      voisonaPresetId: thinkLine.voisonaPresetId,
    });
    setExpanded(true);
    setLoading(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const fallback = buildOfflineAskFallback(
      kanji,
      q,
      posSummary.tags,
      readings,
      visualTwins,
      sharedCast?.heroineName,
      sharedCast?.word
    );

    try {
      const res = await fetch('/api/airi/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          char: kanji.char,
          jlpt: kanji.jlpt,
          category: kanji.category,
          allMeanings: kanji.allMeanings.slice(0, 8),
          posTags: posSummary.tags,
          readings: {
            spoken: readings.slice(0, 4),
            kun: kanji.kun.slice(0, 3),
            on: kanji.on.slice(0, 3),
          },
          exampleWords: kanji.examples.slice(0, 4).map((e) => ({
            word: e.word,
            reading: e.reading,
            meaning: e.english,
          })),
          visualTwins,
          roundSummary,
          sharedCastDetail: sharedCast,
          playerHistory: progress
            ? {
                seenCount: progress.seenCount,
                correctCount: progress.correctCount,
                streak: progress.streak,
                mastered: progress.mastered,
                mode1Losses: progress.mode1LossCount ?? 0,
              }
            : { seenCount: 0 },
          pointEconomy: pointEconomy
            ? {
                currentPoints: pointEconomy.currentPoints,
                startingPoints: pointEconomy.startingPoints,
                spentThisSession: pointEconomy.spentThisSession,
                momentumMult: pointEconomy.momentumMult,
                hintlessStreak: pointEconomy.hintlessStreak,
                playstyle: pointEconomy.playstyle,
              }
            : undefined,
          question: q,
        }),
      });

      const data = res.ok
        ? ((await res.json()) as {
            ok?: boolean;
            fallback?: boolean;
            model?: string;
            thinkingLevel?: string;
            jpLead?: string;
            answer?: string;
          })
        : null;

      if (controller.signal.aborted) return;

      if (data && data.ok && !data.fallback && data.answer) {
        setReply({
          jpLead: stripEmDashes(data.jpLead || '……確認済み。'),
          answer: calmExclamations(stripEmDashes(data.answer)),
          modelLabel: formatAiriModelLabel(data.model),
          thinkingLevel: data.thinkingLevel,
          isLiveGemini: true,
          questionAsked: q,
        });
        const readyLine = pickFreshAiriVoiceLine('ask_ready', AIRI_ASK_READY_LINES);
        speakAiriVoice(readyLine.text, {
          emotion: readyLine.emotion,
          voisonaPresetId: readyLine.voisonaPresetId,
        });
      } else {
        setReply({
          jpLead: fallback.jpLead,
          answer: fallback.answer,
          modelLabel: 'Offline Briefing',
          isLiveGemini: false,
          questionAsked: q,
        });
        const readyLine = pickFreshAiriVoiceLine('ask_ready', AIRI_ASK_READY_LINES);
        speakAiriVoice(readyLine.text, {
          emotion: readyLine.emotion,
          voisonaPresetId: readyLine.voisonaPresetId,
        });
      }
      setCustomInput('');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setReply({
        jpLead: fallback.jpLead,
        answer: fallback.answer,
        modelLabel: 'Offline Briefing',
        isLiveGemini: false,
        questionAsked: q,
      });
      setCustomInput('');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  return (
    <div
      data-testid="airi-post-card-ask"
      className={`rounded-[14px] border border-[#38bdf8]/28 bg-[#070b14]/92 ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
          <span className="text-xs font-semibold text-white truncate">
            Ask AI.RI about 「<span className="font-[var(--font-jp)]" lang="ja">{kanji.char}</span>」
          </span>
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider bg-[#38bdf8]/12 border border-[#38bdf8]/30 text-[#7dd3fc] shrink-0">
            Gemini Deep Q&amp;A
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {posSummary.tags.map((tag) => {
            const meta = POS_TAG_META[tag];
            return (
              <span
                key={tag}
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold border ${meta.bgClass} ${meta.borderClass}`}
                style={{ color: meta.colorHex }}
              >
                {meta.tag}
              </span>
            );
          })}
          {!expanded && (
            <button
              type="button"
              data-testid="airi-ask-expand-btn"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] text-[10px] font-mono text-[#7dd3fc] bg-[#38bdf8]/10 hover:bg-[#38bdf8]/20 border border-[#38bdf8]/30 cursor-pointer"
            >
              <MessageSquare className="w-3 h-3" />
              Open
            </button>
          )}
        </div>
      </div>

      {/* Smart 1-Click Quick-Question Chips */}
      <div className="flex flex-wrap gap-1.5">
        {quickChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            data-sfx="custom"
            disabled={loading}
            onClick={() => void submitQuestion(chip.question)}
            className="px-2.5 py-1 rounded-[8px] text-[11px] font-medium bg-white/[0.04] hover:bg-[#38bdf8]/16 border border-white/[0.10] hover:border-[#38bdf8]/45 text-[#cbd5e1] hover:text-white transition-colors cursor-pointer disabled:opacity-45"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Expandable Free-Text Input */}
      {expanded && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion(customInput);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            data-testid="airi-ask-input"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            disabled={loading}
            maxLength={220}
            placeholder={`Ask AI.RI anything about 「${kanji.char}」 (${kanji.meaning})...`}
            className="flex-1 min-w-0 px-3 py-2 rounded-[10px] bg-black/55 border border-white/[0.12] focus:border-[#38bdf8]/55 focus:outline-none text-xs text-white placeholder:text-[#6d7688]"
          />
          <button
            type="submit"
            data-testid="airi-ask-submit-btn"
            data-sfx="custom"
            disabled={loading || !customInput.trim()}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 disabled:opacity-40 border border-[#38bdf8]/45 text-[#bae6fd] cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      )}

      {/* Calm Deadpan Thinking State */}
      {loading && (
        <div
          data-testid="airi-ask-loading"
          className="rounded-[10px] border border-[#38bdf8]/30 bg-[#0b1322]/85 p-3 space-y-2 animate-fade-up"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-[var(--font-jp)] text-xs font-semibold text-[#7dd3fc]" lang="ja">
              ……少し整理する。
            </span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="airi-think-dot" />
              <span className="airi-think-dot" />
              <span className="airi-think-dot" />
            </span>
          </div>
          <p className="text-[11px] text-[#94a3b8]">
            AI.RI is composing a deep breakdown with your round context.
          </p>
          <div className="space-y-1.5" aria-hidden="true">
            <div className="h-2 w-[88%] rounded-full airi-shimmer-bar" />
            <div className="h-2 w-[66%] rounded-full airi-shimmer-bar" />
          </div>
        </div>
      )}

      {/* Rendered Reply */}
      {!loading && reply && (() => {
        const isSaved = savedNotes.some(
          (n) => n.char === kanji.char && n.text.trim() === reply.answer.trim()
        );
        const fullModelLabel = `${reply.modelLabel}${
          reply.isLiveGemini && reply.thinkingLevel && reply.thinkingLevel !== 'NONE'
            ? ` · ${reply.thinkingLevel}`
            : ''
        }`;
        return (
          <div
            data-testid="airi-ask-reply"
            className="rounded-[10px] border border-[#38bdf8]/28 bg-[#0b111d]/92 p-3 space-y-1.5 animate-fade-up"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                data-sfx="custom"
                title="Replay AI.RI's Japanese line"
                onClick={() =>
                  speakAiriVoice(reply.jpLead, {
                    emotion: 'normal',
                    voisonaPresetId: 'default_deadpan',
                    force: true,
                  })
                }
                className="inline-flex items-center gap-1 font-[var(--font-jp)] text-xs font-semibold text-[#7dd3fc] hover:text-[#bae6fd] cursor-pointer"
                lang="ja"
              >
                <Volume2 className="w-3 h-3 shrink-0 opacity-80" />
                <span>{reply.jpLead}</span>
              </button>
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider border ${
                    reply.isLiveGemini
                      ? 'bg-[#38bdf8]/14 border-[#38bdf8]/38 text-[#bae6fd]'
                      : 'bg-white/[0.04] border-white/[0.10] text-[#8f99ad]'
                  }`}
                >
                  {fullModelLabel}
                </span>
                {onToggleSaveNote && (
                  <button
                    type="button"
                    data-testid="airi-ask-save-btn"
                    data-sfx="custom"
                    aria-pressed={isSaved}
                    title={
                      isSaved
                        ? 'Saved to Kanji Codex (click to remove)'
                        : 'Save this reply to your Kanji Codex for future review'
                    }
                    onClick={() => {
                      playSound(isSaved ? 'uiClick' : 'choiceSelect');
                      if (!isSaved) {
                        const savedLine = pickFreshAiriVoiceLine(
                          'codex_bookmark',
                          AIRI_CODEX_BOOKMARK_LINES
                        );
                        speakAiriVoice(savedLine.text, {
                          emotion: savedLine.emotion,
                          voisonaPresetId: savedLine.voisonaPresetId,
                        });
                      }
                      onToggleSaveNote({
                        char: kanji.char,
                        meaning: kanji.meaning,
                        kind: 'ask_reply',
                        jpLead: reply.jpLead,
                        text: reply.answer,
                        questionAsked: reply.questionAsked,
                        modelLabel: fullModelLabel,
                      });
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-mono font-semibold border transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-[#f5d076]/20 border-[#f5d076]/55 text-[#fde68a]'
                        : 'bg-white/[0.05] hover:bg-[#f5d076]/15 border-white/[0.12] hover:border-[#f5d076]/45 text-[#cbd5e1] hover:text-[#fde68a]'
                    }`}
                  >
                    <Bookmark className={`w-2.5 h-2.5 ${isSaved ? 'fill-current' : ''}`} />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>
                )}
              </div>
            </div>
            <p className="text-xs leading-[1.65] text-[#e2e8f0] break-words">
              {renderJpSpans(reply.answer)}
            </p>
          </div>
        );
      })()}
    </div>
  );
}
