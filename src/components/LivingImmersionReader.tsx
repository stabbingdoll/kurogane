import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Keyboard,
  Languages,
  Maximize2,
  MessageSquare,
  Minimize2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { PlayerSaveData } from '../types/kanji';
import type {
  ImmersionEncounter,
  ImmersionQuestion,
} from '../types/livingImmersion';
import {
  evaluateTransferAttempt,
  evaluateTypedImmersionAnswer,
  IMMERSION_QUESTION_KIND_META,
  tokenizeImmersionLine,
  type ImmersionCalibration,
} from '../engine/livingImmersion';
import {
  recordImmersion,
  recordImmersionQuestionOutcome,
  recordImmersionTransferOutcome,
} from '../engine/livingJapanese';
import { playSound } from '../engine/soundEngine';
import {
  speakAiriVoice,
  speakJapanese,
  stopJapaneseSpeech,
  subscribeJapaneseSpeechState,
} from '../utils/japaneseSpeech';
import { allRoutes as livingRoutes } from '../data/livingPlans';
import { HiraganaKeyboard } from './HiraganaKeyboard';
import { sanitizeLivingCopy } from './LivingCompanion';
import { FluxVolumeSlider } from './ui/FluxVolumeSlider';
import { HibikiWaveformBar } from './ui/HibikiWaveformBar';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';

export interface ImmersionQuestionOutcomePayload {
  encounterId: string;
  questionId: string;
  questionKind: ImmersionQuestion['kind'];
  correct: boolean;
  usedEnglish: boolean;
  usedFurigana: boolean;
  audioFirst?: boolean;
  heardAudio?: boolean;
  transcriptRevealedBeforeAnswer?: boolean;
  typedInput?: boolean;
  assessedWords?: string[];
  elapsedMs: number;
  playbackSpeed?: number;
  choiceCount?: number;
  now?: number;
}

export interface ImmersionTransferOutcomePayload {
  encounterId: string;
  transferId: string;
  passed: boolean;
  assisted: boolean;
  typedInput: boolean;
  assessedWords?: string[];
  elapsedMs: number;
  now?: number;
}

export interface LivingImmersionReaderProps {
  encounter: ImmersionEncounter;
  calibration: ImmersionCalibration;
  save: PlayerSaveData;
  update: (updater: (prev: PlayerSaveData) => PlayerSaveData) => void;
  openCodex: (ch: string) => void;
  onClose: () => void;
  onNextEncounter?: () => void;
  onLaunchRoute?: (routeId: string) => void;
  onOpenGrammarTab?: (tab?: string) => void;
  onRecordQuestionOutcome?: (payload: ImmersionQuestionOutcomePayload) => void;
  onRecordTransferOutcome?: (payload: ImmersionTransferOutcomePayload) => void;
}

function formatGrammarTagLabel(tag: string): string {
  const map: Record<string, string> = {
    ni_vs_de: 'に vs で',
    wa_vs_ga: 'は vs が',
    particle_wa_ga: 'は vs が',
    desu_register: 'Polite / Casual',
    te_form_request: 'て-form Requests',
    made_vs_madeni: 'まで vs までに',
    adj_conjugation: 'Adjective Forms',
    te_auxiliaries: 'て Auxiliaries',
    giving_receiving: 'あげる / くれる / もらう',
    comparison_yori: 'より / ほど',
    keigo_register: 'Keigo Register',
    nuance_contrast: 'Nuance & Framing',
    counters: 'Counters',
  };
  if (map[tag]) return map[tag];
  return tag.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatRouteLabel(routeId: string): string {
  return livingRoutes.find((r) => r.id === routeId)?.title ?? routeId.replace(/_/g, ' ');
}

function applyModifier(text: string, mod: 'dakuten' | 'handakuten' | 'small'): string {
  if (!text) return text;
  const last = text[text.length - 1];
  const rest = text.slice(0, -1);
  const dakuten: Record<string, string> = {
    か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご',
    さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ',
    た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど',
    は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ',
    が: 'か', ぎ: 'き', ぐ: 'く', げ: 'け', ご: 'こ',
    ざ: 'さ', じ: 'し', ず: 'す', ぜ: 'せ', ぞ: 'そ',
    だ: 'た', ぢ: 'ち', づ: 'つ', で: 'て', ど: 'と',
    ば: 'は', び: 'ひ', ぶ: 'ふ', べ: 'へ', ぼ: 'ほ',
  };
  const handakuten: Record<string, string> = {
    は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ',
    ぱ: 'は', ぴ: 'ひ', ぷ: 'ふ', ぺ: 'へ', ぽ: 'ほ',
  };
  const small: Record<string, string> = {
    や: 'ゃ', ゆ: 'ゅ', よ: 'ょ', つ: 'っ', あ: 'ぁ', い: 'ぃ', う: 'ぅ', え: 'ぇ', お: 'ぉ',
    ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', っ: 'つ', ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お',
  };
  const map = mod === 'dakuten' ? dakuten : mod === 'handakuten' ? handakuten : small;
  return rest + (map[last] ?? last);
}

/**
 * Dedicated Pitch-Black #050506 Noir Full Immersion Reader & Comprehension Studio.
 * Supports wide publication reading, P.S. #1 real playback confirmation, multi-question
 * JP-first stepper (MCQ + typed JP), evidence highlighting, and AI.RI Conversation Transfer.
 */
export const LivingImmersionReader: React.FC<LivingImmersionReaderProps> = ({
  encounter,
  calibration,
  save,
  update,
  openCodex,
  onClose,
  onNextEncounter,
  onLaunchRoute,
  onOpenGrammarTab,
  onRecordQuestionOutcome,
  onRecordTransferOutcome,
}) => {
  const [focusMode, setFocusMode] = useState(Boolean(encounter.isLongForm));
  const [fontSizePx, setFontSizePx] = useState(encounter.isLongForm ? 19 : 21);
  const [showFurigana, setShowFurigana] = useState(false);
  // Owner-confirmed default: natural English support ON unless in explicit JP-Only Challenge or Listen-First mode
  const [jpOnlyChallenge, setJpOnlyChallenge] = useState(false);
  const [showEnglish, setShowEnglish] = useState(encounter.modalityFocus !== 'listening');
  const [listenFirst, setListenFirst] = useState(encounter.modalityFocus === 'listening');
  const [speechSpeed, setSpeechSpeed] = useState<1 | 1.15>(1);
  const [heardAudio, setHeardAudio] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState<string | null>(null);
  const [replayCount, setReplayCount] = useState(0);
  const [clipSpeaking, setClipSpeaking] = useState(false);
  const [speakingLineIdx, setSpeakingLineIdx] = useState<number | null>(null);
  const [transcriptRevealed, setTranscriptRevealed] = useState(false);

  const [panelTab, setPanelTab] = useState<'questions' | 'transfer'>('questions');
  const [qIdx, setQIdx] = useState(0);
  const [qAnswers, setQAnswers] = useState<
    Record<string, { pickedIdx?: number; typedText?: string; correct: boolean; feedbackJp: string; feedbackEn: string }>
  >({});
  const [typedQDraft, setTypedQDraft] = useState('');
  const [showQKeyboard, setShowQKeyboard] = useState(false);

  // Conversation Transfer state
  const [transferDraft, setTransferDraft] = useState('');
  const [showTransferKeyboard, setShowTransferKeyboard] = useState(false);
  const [transferRevealSample, setTransferRevealSample] = useState(false);
  const [transferResult, setTransferResult] = useState<{
    passed: boolean;
    matchedKeywords: string[];
    feedbackJp: string;
    feedbackEn: string;
  } | null>(null);
  const [deepReviewLoading, setDeepReviewLoading] = useState(false);
  const [deepReviewNote, setDeepReviewNote] = useState<string | null>(null);

  const seqRunIdRef = useRef(0);
  const seqQueueRef = useRef<{ lines: string[]; idx: number; runId: number; sawActive: boolean; speed: number } | null>(null);
  const startedAtRef = useRef(Date.now());

  const currentQuestion: ImmersionQuestion | undefined = encounter.questions[qIdx];
  const currentQState = currentQuestion ? qAnswers[currentQuestion.id] : undefined;
  // Keep audio-first transcript veiled across multi-question encounters until
  // the learner explicitly reveals it OR finishes every question in the encounter.
  const isVeiled =
    listenFirst &&
    !transcriptRevealed &&
    Object.keys(qAnswers).length < Math.max(1, encounter.questions.length);
  const newTargetSet = useMemo(() => new Set(calibration.newTargetKanji), [calibration.newTargetKanji]);

  const activeEvidenceQuote = currentQState ? currentQuestion?.evidenceQuoteJp?.trim() : '';

  useEffect(() => {
    setQIdx(0);
    setQAnswers({});
    setTypedQDraft('');
    setTransferDraft('');
    setTransferResult(null);
    setTransferRevealSample(false);
    setDeepReviewNote(null);
    setListenFirst(encounter.modalityFocus === 'listening');
    setHeardAudio(false);
    setPlaybackFailed(null);
    setReplayCount(0);
    setTranscriptRevealed(false);
    setClipSpeaking(false);
    setSpeakingLineIdx(null);
    startedAtRef.current = Date.now();
    seqRunIdRef.current += 1;
    seqQueueRef.current = null;
    stopJapaneseSpeech();
  }, [encounter.id, encounter.modalityFocus]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.closest('[data-testid="quick-note-overlay"]'))) {
        target.blur();
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const unsub = subscribeJapaneseSpeechState((st) => {
      const q = seqQueueRef.current;
      if (!q || q.runId !== seqRunIdRef.current) return;
      if (st.active) {
        q.sawActive = true;
        setClipSpeaking(true);
        setSpeakingLineIdx(q.idx);
        return;
      }
      if (q.sawActive && !st.active) {
        const nextIdx = q.idx + 1;
        if (nextIdx < q.lines.length) {
          q.idx = nextIdx;
          q.sawActive = false;
          setSpeakingLineIdx(nextIdx);
          const ok = speakJapanese(q.lines[nextIdx], {
            owner: 'airi',
            emotion: 'normal',
            voisonaPresetId: 'dictionary_crisp',
            speechKind: 'sentence',
            rate: q.speed,
            prefsOverride: q.speed !== 1 ? { speedScale: q.speed } : undefined,
            onPlaybackStart: () => {
              setHeardAudio(true);
              setPlaybackFailed(null);
            },
            onPlaybackFail: () => {
              setPlaybackFailed('Audio playback could not start. You can retry playback or reveal the text to continue.');
              seqQueueRef.current = null;
              setClipSpeaking(false);
              setSpeakingLineIdx(null);
            },
          });
          if (!ok) {
            seqQueueRef.current = null;
            setClipSpeaking(false);
            setSpeakingLineIdx(null);
          }
        } else {
          seqQueueRef.current = null;
          setClipSpeaking(false);
          setSpeakingLineIdx(null);
        }
      }
    });
    return () => {
      unsub();
      seqRunIdRef.current += 1;
      seqQueueRef.current = null;
    };
  }, []);

  // P.S. #1 REAL PLAYBACK CONFIRMATION: never set heardAudio optimistically on click!
  const handlePlayClip = useCallback(() => {
    const lines = encounter.lines.map((l) => l.jp.trim()).filter(Boolean);
    if (lines.length === 0) return;
    const runId = seqRunIdRef.current + 1;
    seqRunIdRef.current = runId;
    seqQueueRef.current = {
      lines,
      idx: 0,
      runId,
      sawActive: false,
      speed: speechSpeed,
    };
    setReplayCount((c) => c + 1);
    setPlaybackFailed(null);
    setClipSpeaking(true);
    setSpeakingLineIdx(0);
    const ok = speakJapanese(lines[0], {
      owner: 'airi',
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'sentence',
      rate: speechSpeed,
      prefsOverride: speechSpeed !== 1 ? { speedScale: speechSpeed } : undefined,
      onPlaybackStart: () => {
        setHeardAudio(true);
        setPlaybackFailed(null);
      },
      onPlaybackFail: () => {
        setPlaybackFailed('Audio playback could not start. You can retry playback or reveal the text to continue.');
        seqQueueRef.current = null;
        setClipSpeaking(false);
        setSpeakingLineIdx(null);
      },
    });
    if (!ok) {
      setPlaybackFailed('Audio playback could not start. You can retry playback or reveal the text to continue.');
      seqQueueRef.current = null;
      setClipSpeaking(false);
      setSpeakingLineIdx(null);
    }
  }, [encounter.lines, speechSpeed]);

  const handlePlaySingleLine = (jp: string, idx: number) => {
    seqRunIdRef.current += 1;
    seqQueueRef.current = null;
    setClipSpeaking(false);
    setSpeakingLineIdx(idx);
    speakAiriVoice(jp, {
      force: true,
      emotion: 'normal',
      voisonaPresetId: 'dictionary_crisp',
      speechKind: 'sentence',
      rate: speechSpeed,
      onPlaybackStart: () => {
        setHeardAudio(true);
        setPlaybackFailed(null);
      },
      onPlaybackFail: () => {
        setPlaybackFailed('Audio playback could not start. You can retry playback or reveal the text to continue.');
        setSpeakingLineIdx(null);
      },
    });
    window.setTimeout(() => setSpeakingLineIdx((cur) => (cur === idx ? null : cur)), 2500);
  };

  const commitQuestionOutcome = (q: ImmersionQuestion, correct: boolean, typedInput: boolean) => {
    const elapsedMs = Math.max(0, Date.now() - startedAtRef.current);
    const payload: ImmersionQuestionOutcomePayload = {
      encounterId: encounter.id,
      questionId: q.id,
      questionKind: q.kind,
      correct,
      usedEnglish: showEnglish,
      usedFurigana: showFurigana || (listenFirst && transcriptRevealed),
      audioFirst: listenFirst,
      heardAudio,
      transcriptRevealedBeforeAnswer: transcriptRevealed || showFurigana || showEnglish,
      typedInput,
      assessedWords: q.assessedWords,
      elapsedMs,
      playbackSpeed: speechSpeed,
      choiceCount: q.optionsJp?.length,
      now: Date.now(),
    };

    if (onRecordQuestionOutcome) {
      onRecordQuestionOutcome(payload);
    } else {
      update((prev) => {
        let next = recordImmersionQuestionOutcome(prev, payload);
        if (q.id === encounter.questions[0]?.id) {
          // Audio-first Hibiki evidence is already recorded once by recordImmersionQuestionOutcome above.
          next = recordImmersion(next, encounter.id, {
            id: (next.living?.serial ?? 0) + 1,
            now: payload.now ?? Date.now(),
            correct,
            usedTranslation: payload.usedEnglish,
            usedFurigana: payload.usedFurigana,
            elapsedMs,
            audioFirst: false,
            playbackSpeed: speechSpeed,
          });
        }
        return next;
      });
    }

    playSound(correct ? (showEnglish || showFurigana ? 'correct' : 'perfect') : 'wrong');
  };

  const handlePickMcq = (idx: number) => {
    if (!currentQuestion || currentQState) return;
    const correct = idx === currentQuestion.correctIndex;
    setQAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        pickedIdx: idx,
        correct,
        feedbackJp: currentQuestion.explanationJp,
        feedbackEn: currentQuestion.explanationEn,
      },
    }));
    commitQuestionOutcome(currentQuestion, correct, false);
  };

  const handleSubmitTypedQuestion = () => {
    if (!currentQuestion || currentQState) return;
    const res = evaluateTypedImmersionAnswer(currentQuestion, typedQDraft);
    const correct = res.verdict === 'match';
    setQAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        typedText: typedQDraft,
        correct,
        feedbackJp: res.feedbackJp,
        feedbackEn: res.feedbackEn,
      },
    }));
    commitQuestionOutcome(currentQuestion, correct, true);
  };

  const handleSubmitTransfer = () => {
    const task = encounter.conversationTransfer;
    if (!task) return;
    const res = evaluateTransferAttempt(task, transferDraft);
    setTransferResult(res);
    const elapsedMs = Math.max(0, Date.now() - startedAtRef.current);
    const payload: ImmersionTransferOutcomePayload = {
      encounterId: encounter.id,
      transferId: task.id,
      passed: res.passed,
      assisted: transferRevealSample,
      typedInput: true,
      assessedWords: task.assessedWords,
      elapsedMs,
      now: Date.now(),
    };
    if (onRecordTransferOutcome) {
      onRecordTransferOutcome(payload);
    } else {
      update((prev) => recordImmersionTransferOutcome(prev, payload));
    }
    playSound(res.passed ? 'perfect' : 'wrong');
  };

  const handleDeepReview = async () => {
    const task = encounter.conversationTransfer;
    if (!task || !transferDraft.trim() || deepReviewLoading) return;
    setDeepReviewLoading(true);
    setDeepReviewNote(null);
    try {
      const resp = await fetch('/api/living/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: task.goalJp,
          scenario: task.scenarioEn,
          sample: task.sampleReplyJp,
          answer: transferDraft,
          register: task.register,
        }),
      });
      if (!resp.ok) throw new Error('offline');
      const data = (await resp.json()) as { feedbackEn?: string; feedback?: string; note?: string };
      setDeepReviewNote(
        (data.feedbackEn || data.feedback || data.note || 'AI.RI reviewed your reply.').replace(/—/g, ', ')
      );
    } catch {
      setDeepReviewNote('Offline mode: AI.RI deep review endpoint is unavailable. Offline feedback remains active.');
    } finally {
      setDeepReviewLoading(false);
    }
  };

  const clearedCount = encounter.questions.filter((q) => qAnswers[q.id]?.correct).length;
  const progressPct =
    encounter.questions.length > 0
      ? Math.round((Object.keys(qAnswers).length / encounter.questions.length) * 100)
      : 0;

  return createPortal(
    <div
      data-testid="living-immersion-full-reader"
      role="dialog"
      aria-modal="true"
      aria-label={`Full Immersion Reader: ${encounter.title}`}
      className="fixed inset-0 z-[80] bg-[#050506]/97 backdrop-blur-xl overflow-y-auto text-white"
    >
      <div
        className={`mx-auto px-4 sm:px-6 pt-5 pb-28 space-y-5 ${
          focusMode ? 'max-w-4xl' : 'max-w-7xl'
        }`}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.10]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              data-testid="immersion-reader-close-btn"
              className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.10] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Feed
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                <span>{encounter.band}</span>
                <span>·</span>
                <span>{encounter.genre.replace(/_/g, ' ')}</span>
                {encounter.isLongForm && (
                  <span className="px-1.5 py-0.5 rounded bg-[#a855f7]/20 border border-[#a855f7]/40 text-[#e9d5ff]">
                    Long-Form
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-xl font-bold truncate mt-0.5">
                {encounter.titleJp ? (
                  <>
                    <span className="font-[var(--font-jp)] mr-2" lang="ja">
                      {encounter.titleJp}
                    </span>
                    <span className="text-xs font-normal text-[#94a3b8]">{encounter.title}</span>
                  </>
                ) : (
                  encounter.title
                )}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-xs inline-flex items-center gap-1.5 cursor-pointer"
              title="Toggle wide publication focus layout"
            >
              {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{focusMode ? 'Split View' : 'Focus Mode'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close full reader"
              className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <ProgressiveFluxBar
          progress={progressPct}
          label="Comprehension Progress"
          sublabel={`${clearedCount}/${encounter.questions.length} correct · ${calibration.knownPct}% known kanji`}
          tone="flux"
          size="sm"
          ariaLabel="Full reader comprehension progress"
        />

        {/* Reader Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0a0a0e] border border-white/[0.08] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={listenFirst}
              onClick={() => {
                const next = !listenFirst;
                setListenFirst(next);
                setTranscriptRevealed(false);
                if (next) {
                  setShowFurigana(false);
                  setShowEnglish(false);
                }
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                listenFirst
                  ? 'bg-[#06b6d4]/20 border-[#22d3ee]/60 text-[#a5f3fc]'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#cbd5e1]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Listen First · 響</span>
            </button>
            <button
              type="button"
              aria-pressed={showFurigana}
              onClick={() => setShowFurigana((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                showFurigana
                  ? 'bg-white/[0.12] border-white/[0.25] text-white'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#cbd5e1]'
              }`}
            >
              {showFurigana ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showFurigana ? 'Hide Reading' : 'Furigana'}</span>
            </button>
            <button
              type="button"
              data-testid="immersion-jp-only-toggle"
              aria-pressed={jpOnlyChallenge}
              onClick={() => {
                const next = !jpOnlyChallenge;
                setJpOnlyChallenge(next);
                setShowEnglish(!next);
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                jpOnlyChallenge
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#cbd5e1]'
              }`}
              title="Switch to independent JP-only comprehension (hides English until feedback)"
            >
              <span>{jpOnlyChallenge ? 'JP-Only Challenge: ON' : 'JP-Only Challenge'}</span>
            </button>
            <button
              type="button"
              aria-pressed={showEnglish}
              onClick={() => {
                const next = !showEnglish;
                setShowEnglish(next);
                if (next) setJpOnlyChallenge(false);
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                showEnglish
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#cbd5e1]'
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{showEnglish ? 'Hide English' : 'English (assisted)'}</span>
            </button>
          </div>

          <div className="w-full sm:w-52">
            <FluxVolumeSlider
              label="Text Size"
              value={fontSizePx}
              min={15}
              max={26}
              step={1}
              size="xs"
              showScale={false}
              formatValue={(v) => `${Math.round(v)}px`}
              onChange={setFontSizePx}
              data-testid="immersion-reader-fontsize-slider"
            />
          </div>
        </div>

        {/* Main Content Grid */}
        <div
          className={`grid gap-5 items-start ${
            focusMode ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          {/* Passage / Listening Stage */}
          <SpotlightGlowCard
            glowColor="blue"
            intensity="subtle"
            padding="lg"
            radius={18}
            className={focusMode ? 'w-full' : 'lg:col-span-7'}
          >
            <div className="space-y-4">
              {playbackFailed && (
                <div
                  role="alert"
                  data-testid="immersion-reader-playback-error"
                  className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
                    {playbackFailed}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePlayClip}
                      className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 cursor-pointer"
                    >
                      Retry audio
                    </button>
                    <button
                      type="button"
                      onClick={() => setTranscriptRevealed(true)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    >
                      Reveal text
                    </button>
                  </div>
                </div>
              )}

              {isVeiled ? (
                <div className="space-y-3 py-4">
                  <HibikiWaveformBar
                    speaking={clipSpeaking}
                    label={`Play spoken clip (${encounter.lines.length} ${encounter.lines.length === 1 ? 'line' : 'lines'})`}
                    speed={speechSpeed}
                    onToggleSpeed={() => setSpeechSpeed((s) => (s === 1 ? 1.15 : 1))}
                    onPlay={handlePlayClip}
                    replayCount={replayCount}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8]">
                    <span>
                      {heardAudio
                        ? 'Audio confirmed. Answer below while veiled for independent Hibiki credit.'
                        : 'Press Play to listen before answering. Audio credit requires confirmed playback.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTranscriptRevealed(true)}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-white cursor-pointer"
                    >
                      Reveal text (assisted)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#94a3b8]">
                      {encounter.author} · {encounter.metaTag}
                    </span>
                    <button
                      type="button"
                      onClick={handlePlayClip}
                      className="px-2.5 py-1 rounded-lg bg-[#06b6d4]/15 hover:bg-[#06b6d4]/25 border border-[#22d3ee]/40 text-xs text-[#a5f3fc] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Play all ({speechSpeed}×)</span>
                    </button>
                  </div>

                  {encounter.lines.map((line, li) => {
                    const isEvidence =
                      Boolean(activeEvidenceQuote) && line.jp.includes(activeEvidenceQuote!);
                    const tokens = tokenizeImmersionLine(line.jp, encounter.highlights, newTargetSet);
                    return (
                      <div
                        key={li}
                        data-evidence-line={isEvidence ? 'true' : undefined}
                        className={`rounded-xl border p-4 transition-colors ${
                          isEvidence
                            ? 'bg-emerald-500/10 border-emerald-400/50'
                            : speakingLineIdx === li
                              ? 'bg-[#0e1520] border-[#38bdf8]/50'
                              : 'bg-[#0b0b10] border-white/[0.08]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0 flex-1">
                            {line.speaker && (
                              <div className="text-[11px] font-mono text-[#7dd3fc]" lang="ja">
                                {sanitizeLivingCopy(line.speaker)}
                              </div>
                            )}
                            <p
                              className="font-[var(--font-jp)] leading-[1.85] text-white"
                              style={{ fontSize: `${fontSizePx}px` }}
                              lang="ja"
                            >
                              {tokens.map((tok, ti) =>
                                tok.isHighlight ? (
                                  <button
                                    key={ti}
                                    type="button"
                                    onClick={() =>
                                      speakAiriVoice(tok.word?.reading ?? tok.text, {
                                        force: true,
                                        emotion: 'normal',
                                        voisonaPresetId: 'dictionary_crisp',
                                        speechKind: 'isolated_vocab',
                                      })
                                    }
                                    className={`inline px-1 mx-0.5 rounded cursor-pointer border-b ${
                                      tok.hasNewKanji
                                        ? 'text-[#7dd3fc] border-[#38bdf8]/60 bg-[#38bdf8]/10'
                                        : 'text-white border-white/25 hover:bg-white/10'
                                    }`}
                                    title={`Hear 「${tok.text}」${tok.word?.meaning ? `: ${tok.word.meaning}` : ''}`}
                                  >
                                    {tok.text}
                                  </button>
                                ) : (
                                  <span key={ti}>{tok.text}</span>
                                )
                              )}
                            </p>
                            {showFurigana && (
                              <p className="font-[var(--font-jp)] text-xs text-[#a5b4fc]" lang="ja">
                                {line.reading}
                              </p>
                            )}
                            {showEnglish && (
                              <p className="text-sm text-[#cbd5e1] leading-relaxed">{line.en}</p>
                            )}
                            {isEvidence && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300 pt-1">
                                <CheckCircle2 className="w-3 h-3" /> Evidence quote highlighted
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePlaySingleLine(line.jp, li)}
                            aria-label={`Play line ${li + 1}`}
                            className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-[#94a3b8] hover:text-white shrink-0 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Jump-Link Footer */}
              {((encounter.linkedRouteIds?.length ?? 0) > 0 ||
                (encounter.linkedGrammarTags?.length ?? 0) > 0 ||
                calibration.allKanji.length > 0) && (
                <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center gap-2 text-xs">
                  {encounter.linkedRouteIds?.slice(0, 3).map((rid) => (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => onLaunchRoute?.(rid)}
                      className="px-2.5 py-1 rounded-lg bg-[#34d399]/12 border border-[#34d399]/35 text-[#a7f3d0] hover:bg-[#34d399]/22 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3" /> {formatRouteLabel(rid)}
                    </button>
                  ))}
                  {encounter.linkedGrammarTags?.slice(0, 3).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onOpenGrammarTab?.(tag)}
                      className="px-2.5 py-1 rounded-lg bg-[#a855f7]/12 border border-[#a855f7]/35 text-[#e9d5ff] hover:bg-[#a855f7]/22 cursor-pointer"
                    >
                      {formatGrammarTagLabel(tag)}
                    </button>
                  ))}
                  {calibration.newTargetKanji.slice(0, 5).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => openCodex(ch)}
                      className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] font-[var(--font-jp)] text-[#7dd3fc] cursor-pointer"
                      lang="ja"
                      title={`Inspect ${ch} in Codex`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </SpotlightGlowCard>

          {/* Right Panel: Multi-Question JP-First Stepper & Conversation Transfer */}
          <div className={`space-y-4 ${focusMode ? 'w-full' : 'lg:col-span-5'}`}>
            {/* Panel Mode Tabs */}
            <div className="flex items-center gap-2 p-1 rounded-xl bg-[#0a0a0e] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setPanelTab('questions')}
                data-testid="reader-tab-questions"
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  panelTab === 'questions' ? 'bg-white text-black' : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                Comprehension ({Object.keys(qAnswers).length}/{encounter.questions.length})
              </button>
              {encounter.conversationTransfer && (
                <button
                  type="button"
                  onClick={() => setPanelTab('transfer')}
                  data-testid="reader-tab-transfer"
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    panelTab === 'transfer' ? 'bg-white text-black' : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Conversation Transfer
                </button>
              )}
            </div>

            {panelTab === 'questions' && currentQuestion && (
              <div className="rounded-2xl bg-[#0a0a0e] border border-white/[0.10] p-5 space-y-4">
                {/* Question Stepper Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {encounter.questions.map((q, idx) => {
                      const st = qAnswers[q.id];
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => {
                            setQIdx(idx);
                            setTypedQDraft('');
                          }}
                          className={`w-7 h-7 rounded-lg font-mono text-xs border cursor-pointer ${
                            idx === qIdx
                              ? 'bg-[#38bdf8] text-black border-[#38bdf8] font-bold'
                              : st?.correct
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                                : st
                                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                                  : 'bg-white/[0.04] border-white/[0.10] text-[#94a3b8]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/35 text-[10px] font-mono text-[#bae6fd]">
                    {IMMERSION_QUESTION_KIND_META[currentQuestion.kind].jpLabel} ·{' '}
                    {IMMERSION_QUESTION_KIND_META[currentQuestion.kind].label}
                  </span>
                </div>

                {/* Question Prompt (JP-first!) */}
                <div className="space-y-1">
                  <h3 className="font-[var(--font-jp)] text-base sm:text-lg font-semibold leading-relaxed" lang="ja">
                    {sanitizeLivingCopy(currentQuestion.promptJp)}
                  </h3>
                  {showFurigana && currentQuestion.promptReading && (
                    <p className="font-[var(--font-jp)] text-xs text-[#a5b4fc]" lang="ja">
                      {currentQuestion.promptReading}
                    </p>
                  )}
                  {showEnglish && (
                    <p className="text-xs text-[#94a3b8]">{currentQuestion.promptEn}</p>
                  )}
                </div>

                {currentQuestion.format === 'mcq_jp' && currentQuestion.optionsJp ? (
                  <div className="space-y-2">
                    {currentQuestion.optionsJp.map((optJp, oi) => {
                      const picked = currentQState?.pickedIdx === oi;
                      const isRight = oi === currentQuestion.correctIndex;
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={Boolean(currentQState)}
                          onClick={() => handlePickMcq(oi)}
                          className={`w-full text-left rounded-xl border p-3.5 text-sm font-[var(--font-jp)] transition-colors flex items-start justify-between gap-2 ${
                            !currentQState
                              ? 'bg-[#111116] hover:bg-[#1a1a22] border-white/[0.10] text-white cursor-pointer'
                              : isRight
                                ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-50 ring-1 ring-emerald-400/40'
                                : picked
                                  ? 'bg-rose-500/20 border-rose-400/80 text-rose-50 ring-1 ring-rose-400/40'
                                  : 'bg-[#09090c] border-white/[0.06] text-[#64748b] opacity-70'
                          }`}
                          lang="ja"
                        >
                          <div className="min-w-0">
                            <div>{sanitizeLivingCopy(optJp)}</div>
                            {showFurigana && currentQuestion.optionsReading?.[oi] && (
                              <div className="text-[11px] text-[#a5b4fc] mt-0.5">
                                {currentQuestion.optionsReading[oi]}
                              </div>
                            )}
                            {showEnglish && currentQuestion.optionsEn?.[oi] && (
                              <div className="text-xs font-sans text-[#94a3b8] mt-0.5">
                                {currentQuestion.optionsEn[oi]}
                              </div>
                            )}
                          </div>
                          {currentQState && isRight && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                          )}
                          {currentQState && picked && !isRight && (
                            <X className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <textarea
                      value={typedQDraft}
                      disabled={Boolean(currentQState)}
                      onChange={(e) => setTypedQDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' && !e.shiftKey) || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
                          e.preventDefault();
                          handleSubmitTypedQuestion();
                        }
                      }}
                      rows={2}
                      placeholder="日本語で短く答えてみよう... (Enter で確認)"
                      className="w-full rounded-xl bg-[#050507] border border-white/[0.14] px-3 py-2.5 text-sm font-[var(--font-jp)] text-white placeholder:text-[#64748b] focus:border-[#38bdf8] outline-none"
                      lang="ja"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowQKeyboard((v) => !v)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Keyboard className="w-3.5 h-3.5" />
                        <span>{showQKeyboard ? 'Hide Kana Pad' : 'Kana Pad'}</span>
                      </button>
                      {!currentQState && (
                        <button
                          type="button"
                          onClick={handleSubmitTypedQuestion}
                          className="px-4 py-1.5 rounded-lg bg-[#38bdf8] hover:brightness-110 text-black text-xs font-semibold cursor-pointer"
                        >
                          Check Answer
                        </button>
                      )}
                    </div>
                    {showQKeyboard && !currentQState && (
                      <HiraganaKeyboard
                        onChar={(ch) => setTypedQDraft((s) => s + ch)}
                        onModifier={(mod) => setTypedQDraft((s) => applyModifier(s, mod))}
                        onBackspace={() => setTypedQDraft((s) => s.slice(0, -1))}
                        onClear={() => setTypedQDraft('')}
                      />
                    )}
                  </div>
                )}

                {currentQState && (
                  <div
                    className={`rounded-xl border p-3.5 space-y-1.5 text-xs ${
                      currentQState.correct
                        ? 'bg-emerald-500/10 border-emerald-400/40'
                        : 'bg-rose-500/10 border-rose-400/40'
                    }`}
                  >
                    <div className="font-semibold flex items-center justify-between gap-2">
                      {(() => {
                        const savedQ = save.living?.immersionQuestions?.[`${encounter.id}/${currentQuestion.id}`];
                        const label = !currentQState.correct
                          ? 'Review the evidence line'
                          : (savedQ?.practiceRepeats ?? 0) > 0 && savedQ?.cleanPasses === 1
                            ? 'Already mastered · extra practice logged'
                            : savedQ?.hasFailed && (savedQ?.cleanPasses ?? 0) === 0
                              ? 'Recovered practice logged'
                              : 'Understood · Verified';
                        return (
                          <span className={currentQState.correct ? 'text-emerald-200' : 'text-rose-200'}>
                            {label}
                          </span>
                        );
                      })()}
                      <span className="font-mono text-[10px] text-[#94a3b8]">AI.RI</span>
                    </div>
                    <p className="font-[var(--font-jp)] text-[#f1f5f9] leading-relaxed" lang="ja">
                      {sanitizeLivingCopy(currentQState.feedbackJp)}
                    </p>
                    <p className="text-[#cbd5e1] leading-relaxed">
                      {sanitizeLivingCopy(currentQState.feedbackEn)}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      {!currentQState.correct && (
                        <button
                          type="button"
                          onClick={() => {
                            setQAnswers((prev) => {
                              const next = { ...prev };
                              delete next[currentQuestion.id];
                              return next;
                            });
                            setTypedQDraft('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.16] text-white text-xs font-medium cursor-pointer"
                        >
                          Try again
                        </button>
                      )}
                      {qIdx < encounter.questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setQIdx((i) => i + 1);
                            setTypedQDraft('');
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          Next Question <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : encounter.conversationTransfer ? (
                        <button
                          type="button"
                          onClick={() => setPanelTab('transfer')}
                          className="px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          Conversation Transfer <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : onNextEncounter ? (
                        <button
                          type="button"
                          onClick={onNextEncounter}
                          className="px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          Next Encounter <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {panelTab === 'transfer' && encounter.conversationTransfer && (
              <div className="rounded-2xl bg-[#0a0a0e] border border-white/[0.10] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#a5f3fc]">
                    AI.RI Conversation Transfer
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.12] text-[10px] font-mono">
                    {encounter.conversationTransfer.register} · {encounter.conversationTransfer.partnerRole}
                  </span>
                </div>

                <div className="space-y-1 text-sm">
                  <p className="font-[var(--font-jp)] text-white leading-relaxed" lang="ja">
                    {sanitizeLivingCopy(encounter.conversationTransfer.scenarioJp)}
                  </p>
                  <p className="text-xs text-[#94a3b8]">{encounter.conversationTransfer.scenarioEn}</p>
                </div>

                <div className="rounded-xl bg-[#050507] border border-white/[0.08] p-3 text-xs space-y-1">
                  <div className="text-[10px] font-mono uppercase text-[#7dd3fc]">Your Goal</div>
                  <p className="font-[var(--font-jp)] text-white" lang="ja">
                    {sanitizeLivingCopy(encounter.conversationTransfer.goalJp)}
                  </p>
                  <p className="text-[#94a3b8]">{encounter.conversationTransfer.goalEn}</p>
                </div>

                <textarea
                  value={transferDraft}
                  onChange={(e) => setTransferDraft(e.target.value)}
                  rows={3}
                  placeholder="あなたの返答を日本語で入力..."
                  className="w-full rounded-xl bg-[#050507] border border-white/[0.14] px-3 py-2.5 text-sm font-[var(--font-jp)] text-white placeholder:text-[#64748b] focus:border-[#38bdf8] outline-none"
                  lang="ja"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTransferKeyboard((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      <span>Kana Pad</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferRevealSample((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-xs cursor-pointer"
                    >
                      {transferRevealSample ? 'Hide Sample' : 'Reveal Sample (assisted)'}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!transferDraft.trim() || deepReviewLoading}
                      onClick={handleDeepReview}
                      className="px-3 py-1.5 rounded-lg bg-[#a855f7]/20 hover:bg-[#a855f7]/30 border border-[#a855f7]/45 text-xs text-[#e9d5ff] inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{deepReviewLoading ? 'Reviewing...' : 'Ask AI.RI (Deep Review)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitTransfer}
                      className="px-4 py-1.5 rounded-lg bg-white text-black text-xs font-semibold cursor-pointer"
                    >
                      Check Reply
                    </button>
                  </div>
                </div>

                {showTransferKeyboard && (
                  <HiraganaKeyboard
                    onChar={(ch) => setTransferDraft((s) => s + ch)}
                    onModifier={(mod) => setTransferDraft((s) => applyModifier(s, mod))}
                    onBackspace={() => setTransferDraft((s) => s.slice(0, -1))}
                    onClear={() => setTransferDraft('')}
                  />
                )}

                {transferRevealSample && (
                  <div className="rounded-xl bg-[#0e1018] border border-white/[0.10] p-3 text-xs space-y-1">
                    <div className="font-mono text-[10px] text-amber-300">Sample Reply (assisted)</div>
                    <p className="font-[var(--font-jp)] text-white" lang="ja">
                      {encounter.conversationTransfer.sampleReplyJp}
                    </p>
                    <p className="text-[#94a3b8]">{encounter.conversationTransfer.sampleReplyEn}</p>
                  </div>
                )}

                {transferResult && (
                  <div
                    className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                      transferResult.passed
                        ? 'bg-emerald-500/10 border-emerald-400/40'
                        : 'bg-amber-500/10 border-amber-400/40'
                    }`}
                  >
                    <div className="font-semibold">
                      {(() => {
                        const savedT = save.living?.immersionTransfers?.[`${encounter.id}/${encounter.conversationTransfer.id}`];
                        if (!transferResult.passed) return 'Refine Your Reply';
                        if ((savedT?.practiceRepeats ?? 0) > 0 && savedT?.cleanPasses === 1) {
                          return 'Already mastered · extra practice logged';
                        }
                        if (savedT?.hasFailed && (savedT?.cleanPasses ?? 0) === 0) {
                          return 'Recovered practice logged';
                        }
                        return 'Transfer Complete';
                      })()}
                    </div>
                    <p className="font-[var(--font-jp)]" lang="ja">
                      {transferResult.feedbackJp}
                    </p>
                    <p className="text-[#cbd5e1]">{transferResult.feedbackEn}</p>
                  </div>
                )}

                {deepReviewNote && (
                  <div className="rounded-xl border border-[#a855f7]/35 bg-[#a855f7]/10 p-3 text-xs text-[#f3e8ff]">
                    <strong>AI.RI:</strong> {deepReviewNote}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
