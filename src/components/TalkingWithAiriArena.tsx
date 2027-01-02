import React, { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  CheckCircle2,
  Compass,
  History,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  Volume2,
  AlertCircle,
} from 'lucide-react';
import {
  AIRI_CHAT_GOALS,
  buildAiriChatHint,
  buildAiriOpeningTurn,
  computeAiriTurnLumenReward,
  pickAiriAssignedGoal,
  requestAiriChatAnalysis,
  requestAiriChatTurn,
  saveAiriConversationReport,
  type AiriChatGoalScenario,
  type AiriChatLevel,
  type AiriChatMode,
} from '../engine/airiChatEngine';
import { getAiriSpriteUrl } from '../engine/airiFormula';
import { playSound } from '../engine/soundEngine';
import {
  createSessionLumenBank,
  earnSessionLumen,
  spendSessionLumen,
  UNIVERSAL_LUMEN_SCHEDULES,
  type SessionLumenBank,
  type UniversalLumenHintSpec,
} from '../engine/universalLumenEngine';
import type {
  AiriConversationReportV1,
  AiriChatTurnRecordV1,
  AiriMoodId,
  PlayerSaveData,
} from '../types/kanji';
import { isJapaneseSpeechSupported, speakAiriVoice } from '../utils/japaneseSpeech';
import { PracticeSessionHeader } from './ui/PracticeSessionShell';
import { KuroBadge } from './ui/TierBadge';
import { UniversalLumenShopBar } from './ui/UniversalLumenShopBar';

export interface TalkingWithAiriArenaProps {
  save: PlayerSaveData;
  update: Dispatch<SetStateAction<PlayerSaveData>>;
  initialMode?: AiriChatMode;
  initialGoalId?: string;
  onBack: () => void;
}

/**
 * Talking with AI.RI — Dedicated Gemini-Powered Japanese Text Conversation Mode (Point 05).
 * Supports Free Conversation and AI.RI-Assigned Goal Scenarios, default-ON English
 * translation toggle, VoiSona Ui tap-to-speak audio, Session-Only Lumen phrase nudges
 * (with Point 01 supernova bursts), and strictly transcript-grounded post-chat teacher reports.
 */
export function TalkingWithAiriArena({
  save,
  update,
  initialMode = 'goal',
  initialGoalId,
  onBack,
}: TalkingWithAiriArenaProps) {
  const [phase, setPhase] = useState<'setup' | 'chat' | 'report'>('setup');
  const [mode, setMode] = useState<AiriChatMode>(initialMode);
  const [level, setLevel] = useState<AiriChatLevel>('beginner');
  const [selectedGoal, setSelectedGoal] = useState<AiriChatGoalScenario>(() => {
    if (initialGoalId) {
      const found = AIRI_CHAT_GOALS.find((g) => g.id === initialGoalId);
      if (found) return found;
    }
    return pickAiriAssignedGoal(save);
  });
  const [showEnglish, setShowEnglish] = useState(true);
  const [viewingHistoryReport, setViewingHistoryReport] = useState<AiriConversationReportV1 | null>(null);

  // Live chat state
  const [transcript, setTranscript] = useState<AiriChatTurnRecordV1[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [airiMood, setAiriMood] = useState<AiriMoodId>('idle_deadpan');
  const [providerLabel, setProviderLabel] = useState<string>('Gemini Ready');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [goalProgressNote, setGoalProgressNote] = useState<string | null>(null);
  const [goalAchieved, setGoalAchieved] = useState(false);
  const [usedHintIds, setUsedHintIds] = useState<Set<string>>(new Set());
  const [assistedTurnsCount, setAssistedTurnsCount] = useState(0);
  const [rewardedLumenTurnsCount, setRewardedLumenTurnsCount] = useState(0);
  const [independentAssessedCount, setIndependentAssessedCount] = useState(0);
  const [partialRewardedCount, setPartialRewardedCount] = useState(0);
  const [chatHints, setChatHints] = useState<Array<{ title: string; text: string }>>([]);
  const [deltaBanner, setDeltaBanner] = useState<{ delta: number; label: string; key: number } | null>(null);
  const [sessionReportId, setSessionReportId] = useState<string>(() => `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const [lumenBank, setLumenBank] = useState<SessionLumenBank>(() =>
    createSessionLumenBank({ modeId: 'talking_airi', difficulty: 'beginner' })
  );
  const [finalReport, setFinalReport] = useState<AiriConversationReportV1 | null>(null);

  const feedEndRef = useRef<HTMLDivElement>(null);
  const activeOutfit = save.airiMemory?.preferredOutfit ?? 'tactical_operator';
  const savedReports = save.airiConversations ?? [];

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript.length, sending]);

  const startChat = (overrideMode?: AiriChatMode, overrideGoal?: AiriChatGoalScenario) => {
    playSound('stageSelect');
    const chosenMode = overrideMode ?? mode;
    const chosenGoal = overrideGoal ?? selectedGoal;
    setMode(chosenMode);
    if (overrideGoal) setSelectedGoal(overrideGoal);
    const opener = buildAiriOpeningTurn({
      mode: chosenMode,
      level,
      goal: chosenMode === 'goal' ? chosenGoal : null,
    });
    const freshId = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const completedReports = savedReports.filter(
      (r) => r.analysisStatus === 'completed' && (r.validJapaneseTurnCount ?? 0) > 0
    ).length;
    const learnedSenseCount = Object.values(save.living?.learnedSenses ?? {}).filter((s) => s.cleanPasses > 0).length;
    const masteredKanjiCount = Object.values(save.progress ?? {}).filter((p) => p.mastered).length;
    const familiarityScore = Math.min(
      1,
      completedReports * 0.14 + learnedSenseCount * 0.025 + masteredKanjiCount * 0.01
    );
    const chatUnfamiliarRatio = Math.max(0.05, Math.min(1, 1 - familiarityScore));
    setSessionReportId(freshId);
    setLumenBank(
      createSessionLumenBank({
        modeId: 'talking_airi',
        difficulty: level,
        unfamiliarRatio: chatUnfamiliarRatio,
        sessionId: freshId,
      })
    );
    setTranscript([opener]);
    setDraft('');
    setSending(false);
    setAnalyzing(false);
    setAiriMood('idle_deadpan');
    setStatusNotice(null);
    setGoalProgressNote(chosenMode === 'goal' ? chosenGoal.objectiveEn : null);
    setGoalAchieved(false);
    setUsedHintIds(new Set());
    setAssistedTurnsCount(0);
    setRewardedLumenTurnsCount(0);
    setIndependentAssessedCount(0);
    setPartialRewardedCount(0);
    setChatHints([]);
    setDeltaBanner(null);
    setFinalReport(null);
    setViewingHistoryReport(null);
    setPhase('chat');
  };

  const handleAssignGoal = () => {
    playSound('uiClick');
    const assigned = pickAiriAssignedGoal(save, level);
    setSelectedGoal(assigned);
    setMode('goal');
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || sending || analyzing) return;
    playSound('uiClick');
    const hadHintThisTurn = usedHintIds.size > 0;
    if (hadHintThisTurn) {
      setAssistedTurnsCount((c) => c + 1);
    }
    const userTurn: AiriChatTurnRecordV1 = {
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      role: 'user',
      textJp: text,
      ts: Date.now(),
      ...(hadHintThisTurn ? { assisted: true } : {}),
    };
    const nextTranscript = [...transcript, userTurn];
    setTranscript(nextTranscript);
    setDraft('');
    setSending(true);
    setStatusNotice(null);

    const reply = await requestAiriChatTurn({
      mode,
      level,
      goal: mode === 'goal' ? selectedGoal : null,
      transcript: nextTranscript,
      userText: text,
      userTurnId: userTurn.id,
      assisted: hadHintThisTurn,
    });

    setSending(false);
    setAiriMood(reply.mood);
    setProviderLabel(reply.provider === 'gemini' ? `Gemini · ${reply.modelLabel}` : 'Gemini Unavailable');
    if (reply.error) setStatusNotice(reply.error);
    if (reply.goalProgressNoteEn) setGoalProgressNote(reply.goalProgressNoteEn);
    if (reply.provider === 'gemini' && reply.goalAchieved && reply.turnAssessment?.meaningful) {
      setGoalAchieved(true);
    }

    const airiTurn: AiriChatTurnRecordV1 = {
      id: `airi_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      role: 'airi',
      textJp: reply.replyJp,
      textEn: reply.replyEn,
      ts: Date.now(),
    };
    setTranscript((prev) => [
      ...prev.map((t) =>
        t.id === userTurn.id && reply.turnAssessment
          ? { ...t, turnAssessment: reply.turnAssessment }
          : t
      ),
      airiTurn,
    ]);
    // Reset per-turn session Lumen hints so learner can request a fresh scaffold on the new turn
    setUsedHintIds(new Set());

    // Earn session-local Lumen strictly from grounded per-turn assessment (NEVER script presence!)
    const lumenReward = computeAiriTurnLumenReward({
      assessment: reply.turnAssessment,
      provider: reply.provider,
      priorRewardedTurns: rewardedLumenTurnsCount,
      priorIndependentCount: independentAssessedCount,
      priorPartialRewardedCount: partialRewardedCount,
    });
    if (lumenReward.amount > 0) {
      setRewardedLumenTurnsCount((c) => c + 1);
      if (reply.turnAssessment?.category === 'meaningful_independent') {
        setIndependentAssessedCount((c) => c + 1);
      } else if (reply.turnAssessment?.category === 'partial_learning') {
        setPartialRewardedCount((c) => c + 1);
      }
      setLumenBank((prev) => {
        const res = earnSessionLumen(prev, {
          txId: `chat_earn_${userTurn.id}`,
          amount: lumenReward.amount,
        });
        if (res.ok && res.delta > 0) {
          setDeltaBanner({ delta: res.delta, label: lumenReward.label, key: Date.now() });
        }
        return res.bank;
      });
    }
  };

  const handlePurchaseChatHint = (hint: UniversalLumenHintSpec): boolean => {
    if (usedHintIds.has(hint.id) || sending) return false;
    const txId = `chat_hint_${transcript.length}_${hint.id}`;
    const res = spendSessionLumen(lumenBank, { txId, amount: hint.cost });
    if (!res.ok || res.duplicate) return false;
    setLumenBank(res.bank);
    setDeltaBanner({ delta: -hint.cost, label: hint.shortLabel, key: Date.now() });
    const nextUsed = new Set(usedHintIds);
    nextUsed.add(hint.id);
    setUsedHintIds(nextUsed);
    const content = buildAiriChatHint({
      hintId: hint.id,
      level,
      goal: mode === 'goal' ? selectedGoal : null,
    });
    setChatHints((prev) => [...prev.slice(-2), content]);
    return true;
  };

  const runAnalysisForReport = async (opts: {
    reportId: string;
    reportMode: AiriChatMode;
    reportLevel: AiriChatLevel;
    reportGoal: AiriChatGoalScenario | null;
    reportTranscript: readonly AiriChatTurnRecordV1[];
    reportAssistedCount: number;
  }) => {
    setAnalyzing(true);
    const report = await requestAiriChatAnalysis({
      mode: opts.reportMode,
      level: opts.reportLevel,
      goal: opts.reportGoal,
      transcript: opts.reportTranscript,
      reportId: opts.reportId,
      assistedTurnsCount: opts.reportAssistedCount,
    });
    setAnalyzing(false);
    setFinalReport(report);
    setViewingHistoryReport(null);
    update((prev) => saveAiriConversationReport(prev, report));
    setPhase('report');
  };

  const handleEndAndAnalyze = async () => {
    if (analyzing || sending) return;
    playSound('modeLaunch');
    await runAnalysisForReport({
      reportId: sessionReportId,
      reportMode: mode,
      reportLevel: level,
      reportGoal: mode === 'goal' ? selectedGoal : null,
      reportTranscript: transcript,
      reportAssistedCount: assistedTurnsCount,
    });
  };

  const handleRetryUnavailableReport = async (rep: AiriConversationReportV1) => {
    if (analyzing) return;
    playSound('uiClick');
    const matchedGoal =
      rep.mode === 'goal' && rep.goalTitle
        ? AIRI_CHAT_GOALS.find((g) => g.title === rep.goalTitle) ?? null
        : null;
    await runAnalysisForReport({
      reportId: rep.id,
      reportMode: rep.mode,
      reportLevel: rep.level,
      reportGoal: matchedGoal,
      reportTranscript: rep.transcript,
      reportAssistedCount: rep.assistedTurnsCount ?? 0,
    });
  };

  const activeReport = viewingHistoryReport ?? finalReport;
  const userTurnCount = transcript.filter((t) => t.role === 'user').length;

  return (
    <div className="min-h-screen bg-[#050506] text-white pb-16">
      <PracticeSessionHeader
        title="Talking with AI.RI"
        jpTitle="AI.RI会話スタジオ"
        accentHex="#f472b6"
        lumenBalance={phase === 'chat' ? lumenBank.balance : undefined}
        onBack={phase === 'chat' ? () => setPhase('setup') : onBack}
        backLabel={phase === 'chat' ? 'Setup' : 'Hub'}
        showEnglish={showEnglish}
        onToggleEnglish={() => setShowEnglish((v) => !v)}
      />

      {phase === 'report' && activeReport ? (
        <div
          data-testid="talking-airi-report"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up"
        >
          <div className="rounded-[20px] border border-white/[0.10] bg-[#090b10]/95 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <img
                  src={getAiriSpriteUrl(activeOutfit, 'quiet_approve')}
                  alt="AI.RI Teacher Review"
                  className="w-16 h-16 object-contain shrink-0 rounded-xl bg-white/[0.03] border border-white/[0.08] p-1"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <KuroBadge
                      size="xs"
                      tone={activeReport.provider === 'gemini' ? 'ultra' : 'slate'}
                      contentClassName="font-mono uppercase font-bold"
                    >
                      {activeReport.provider === 'gemini'
                        ? `Gemini Teacher Report · ${activeReport.modelLabel ?? 'Gemini'}`
                        : 'Offline Transcript Report'}
                    </KuroBadge>
                    <span className="text-[11px] font-mono text-[#9aa5ba]">
                      {activeReport.userTurnCount} your messages · {activeReport.level}
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold text-white">
                    {activeReport.mode === 'goal' && activeReport.goalTitle
                      ? `Goal Review: ${activeReport.goalTitle}`
                      : 'Free Conversation Review'}
                  </h2>
                </div>
              </div>
              {activeReport.mode === 'goal' && activeReport.goalStatus && (
                <KuroBadge
                  size="sm"
                  tone={activeReport.goalStatus === 'achieved' ? 'emerald' : 'amber'}
                  data-testid="talking-airi-goal-status"
                  contentClassName="font-mono font-bold uppercase"
                >
                  Goal: {activeReport.goalStatus.replace('_', ' ')}
                </KuroBadge>
              )}
            </div>

            {/* AI.RI Closing Remark */}
            <div className="rounded-[14px] border border-pink-400/25 bg-[#150b14]/70 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-pink-300">
                  AI.RI Shirokami
                </span>
                {isJapaneseSpeechSupported() && activeReport.airiClosingJp && (
                  <button
                    type="button"
                    onClick={() =>
                      speakAiriVoice(activeReport.airiClosingJp, { emotion: 'normal', force: true })
                    }
                    className="p-1 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-pink-200 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="font-[var(--font-jp)] text-sm text-white" lang="ja">
                {activeReport.airiClosingJp}
              </p>
              <p className="text-xs text-[#cbd5e1]">{activeReport.airiClosingEn}</p>
            </div>

            {/* Honest Unavailable Analysis Banner + Retry + Preserved Transcript (Section C) */}
            {activeReport.analysisStatus === 'unavailable' ? (
              <div
                data-testid="talking-airi-unavailable-report"
                className="rounded-[14px] border border-amber-400/35 bg-amber-500/10 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-mono uppercase font-bold text-amber-200">
                    <AlertCircle className="w-4 h-4" />
                    <span>Live Teacher Analysis Unavailable</span>
                  </div>
                  <button
                    type="button"
                    data-testid="talking-airi-retry-analysis"
                    disabled={analyzing}
                    onClick={() => handleRetryUnavailableReport(activeReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-amber-400 text-[#1c1102] font-bold text-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />
                    <span>{analyzing ? 'Retrying...' : 'Retry Live Analysis'}</span>
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-amber-100/90">
                  {activeReport.overallSummaryEn}
                </p>
                {activeReport.analysisError && (
                  <div className="text-[11px] font-mono text-amber-200/75">
                    Detail: {activeReport.analysisError}
                  </div>
                )}
                {activeReport.transcript.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-amber-400/20 max-h-60 overflow-y-auto pr-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-amber-200/80">
                      Preserved Full Transcript ({activeReport.transcript.length} turns)
                    </div>
                    {activeReport.transcript.map((turn) => (
                      <div
                        key={turn.id}
                        className="rounded-[9px] bg-black/45 border border-white/[0.08] px-3 py-2 text-xs"
                      >
                        <span className="font-mono text-[10px] uppercase mr-2 text-[#9aa5ba]">
                          {turn.role === 'user' ? 'You:' : 'AI.RI:'}
                        </span>
                        <span className="font-[var(--font-jp)] text-white" lang="ja">
                          {turn.textJp}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
            <>
            {/* Overall & Goal Evaluation */}
            <div className="space-y-2">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#8f99ad]">
                Personalized Summary
              </h3>
              <p className="text-sm leading-relaxed text-[#e2e8f0]">{activeReport.overallSummaryEn}</p>
              {activeReport.goalSummaryEn && (
                <p className="text-xs text-emerald-200/90 bg-emerald-500/10 border border-emerald-400/25 rounded-[10px] px-3 py-2">
                  {activeReport.goalSummaryEn}
                </p>
              )}
            </div>

            {/* Structured Transcript-Grounded Contribution Assessment (Separate from Goal Status) */}
            {activeReport.assessmentSummary && activeReport.analysisStatus !== 'empty' && (
              <div
                data-testid="talking-airi-assessment-summary"
                data-earned-tier={activeReport.assessmentSummary.earnedTier}
                data-earned-xp={activeReport.assessmentSummary.earnedXp}
                className="rounded-[14px] border border-white/[0.10] bg-white/[0.025] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#cbd5e1]">
                    Transcript-Grounded Contribution Assessment
                  </span>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <KuroBadge
                      size="xs"
                      tone={activeReport.assessmentSummary.earnedXp > 0 ? 'emerald' : 'slate'}
                      data-testid="talking-airi-earned-xp"
                      contentClassName="font-mono"
                    >
                      +{activeReport.assessmentSummary.earnedXp} XP
                    </KuroBadge>
                    <KuroBadge
                      size="xs"
                      tone={
                        activeReport.assessmentSummary.earnedTier === 'E5_FAR_TRANSFER'
                          ? 'ultra'
                          : activeReport.assessmentSummary.earnedTier === 'E3_PRODUCTION'
                            ? 'cyan'
                            : activeReport.assessmentSummary.earnedTier === 'E1_SCAFFOLDED'
                              ? 'amber'
                              : 'slate'
                      }
                      data-testid="talking-airi-earned-tier"
                      contentClassName="font-mono"
                    >
                      {activeReport.assessmentSummary.earnedTier === 'E5_FAR_TRANSFER'
                        ? 'Sustained Transfer (E5)'
                        : activeReport.assessmentSummary.earnedTier === 'E3_PRODUCTION'
                          ? 'Japanese Production (E3)'
                          : activeReport.assessmentSummary.earnedTier === 'E1_SCAFFOLDED'
                            ? 'Scaffolded Practice (E1)'
                            : 'No Mastery Credit'}
                    </KuroBadge>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="rounded-[9px] border border-white/[0.07] bg-black/30 px-2.5 py-2">
                    <div className="text-[10px] text-[#8f99ad]">Independent</div>
                    <div className="text-sm font-bold text-emerald-300">
                      {activeReport.assessmentSummary.independentMeaningfulCount}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-black/30 px-2.5 py-2">
                    <div className="text-[10px] text-[#8f99ad]">Assisted</div>
                    <div className="text-sm font-bold text-sky-300">
                      {activeReport.assessmentSummary.assistedMeaningfulCount}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-black/30 px-2.5 py-2">
                    <div className="text-[10px] text-[#8f99ad]">Partial</div>
                    <div className="text-sm font-bold text-amber-300">
                      {activeReport.assessmentSummary.partialLearningCount}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-black/30 px-2.5 py-2">
                    <div className="text-[10px] text-[#8f99ad]">No Skill</div>
                    <div className="text-sm font-bold text-rose-300">
                      {activeReport.assessmentSummary.noSkillCount}
                    </div>
                  </div>
                </div>
                {activeReport.assessmentSummary.turnAssessments.length > 0 && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {activeReport.assessmentSummary.turnAssessments.map((ta) => (
                      <div
                        key={ta.turnId}
                        data-testid="chat-turn-assessment"
                        data-turn-id={ta.turnId}
                        data-category={ta.category}
                        className="rounded-[9px] border border-white/[0.07] bg-black/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-[var(--font-jp)] text-white truncate" lang="ja">
                            「{ta.quotedUserText}」
                          </div>
                          <div className="text-[11px] text-[#9aa5ba]">{ta.reasonEn}</div>
                        </div>
                        <KuroBadge
                          size="xs"
                          tone={
                            ta.category === 'meaningful_independent'
                              ? 'emerald'
                              : ta.category === 'assisted'
                                ? 'cyan'
                                : ta.category === 'partial_learning'
                                  ? 'amber'
                                  : 'crimson'
                          }
                          contentClassName="font-mono uppercase"
                        >
                          {ta.category.replace(/_/g, ' ')}
                        </KuroBadge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quoted Strengths */}
            {activeReport.quotedStrengths.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                  What Worked Well (Quoted From Your Messages)
                </h3>
                <div className="space-y-2">
                  {activeReport.quotedStrengths.map((item, i) => (
                    <div
                      key={i}
                      data-testid="chat-report-strength"
                      className="rounded-[12px] border border-emerald-400/25 bg-emerald-500/8 px-4 py-3 space-y-1"
                    >
                      <div className="font-[var(--font-jp)] text-sm font-semibold text-white" lang="ja">
                        「{item.quotedUserText}」
                      </div>
                      <p className="text-xs text-[#d1fae5]">{item.explanationEn}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Objective Corrections vs Natural Stylistic Alternatives */}
            {activeReport.analysisStatus !== 'empty' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-rose-300">
                  Objective Corrections ({activeReport.corrections.length})
                </h3>
                {activeReport.corrections.length === 0 ? (
                  <p className="text-xs text-[#8f99ad] rounded-[11px] border border-white/[0.07] bg-white/[0.02] p-3">
                    {(activeReport.validJapaneseTurnCount ?? 0) === 0
                      ? 'No meaningful Japanese utterances were confirmed for grammar review.'
                      : 'No objective grammar or usage mistakes detected in your messages.'}
                  </p>
                ) : (
                  activeReport.corrections.map((c, i) => (
                    <div
                      key={i}
                      data-testid="chat-report-correction"
                      className="rounded-[12px] border border-rose-400/30 bg-rose-500/10 p-3 space-y-1"
                    >
                      <div className="font-[var(--font-jp)] text-xs text-rose-200" lang="ja">
                        You wrote: 「{c.quotedUserText}」
                      </div>
                      {c.suggestedJp && (
                        <div className="font-[var(--font-jp)] text-sm font-bold text-white" lang="ja">
                          Correction: {c.suggestedJp}
                        </div>
                      )}
                      <p className="text-xs text-[#ffe4e6]">{c.explanationEn}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#7dd3fc]">
                  Natural Native Alternatives ({activeReport.naturalAlternatives.length})
                </h3>
                {activeReport.naturalAlternatives.length === 0 ? (
                  <p className="text-xs text-[#8f99ad] rounded-[11px] border border-white/[0.07] bg-white/[0.02] p-3">
                    {(activeReport.validJapaneseTurnCount ?? 0) === 0
                      ? 'Write meaningful Japanese to receive stylistic alternatives.'
                      : 'No alternative rewrites needed for your Japanese lines.'}
                  </p>
                ) : (
                  activeReport.naturalAlternatives.map((alt, i) => (
                    <div
                      key={i}
                      data-testid="chat-report-alternative"
                      className="rounded-[12px] border border-[#38bdf8]/30 bg-[#38bdf8]/10 p-3 space-y-1"
                    >
                      <div className="font-[var(--font-jp)] text-xs text-[#bae6fd]" lang="ja">
                        You wrote: 「{alt.quotedUserText}」
                      </div>
                      {alt.suggestedJp && (
                        <div className="font-[var(--font-jp)] text-sm font-bold text-white" lang="ja">
                          Even more natural: {alt.suggestedJp}
                        </div>
                      )}
                      <p className="text-xs text-[#e0f2fe]">{alt.explanationEn}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
            )}

            {/* Vocabulary Observed & Next Step */}
            {activeReport.vocabularyObserved.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#8f99ad]">
                  Japanese Vocabulary You Used
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {activeReport.vocabularyObserved.map((w) => (
                    <span
                      key={w}
                      className="px-2.5 py-1 rounded-full border border-white/[0.12] bg-white/[0.04] font-[var(--font-jp)] text-xs text-white"
                      lang="ja"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              </div>
            )}
            </>
            )}

            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs text-[#dce3f0]">
              <strong className="text-[#7dd3fc] font-mono uppercase mr-2">Next Focus:</strong>
              {activeReport.nextFocusEn}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-[11px] border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-sm font-medium text-[#dce3f0] cursor-pointer"
              >
                Return to Hub
              </button>
              <button
                type="button"
                data-testid="talking-airi-new-chat-btn"
                onClick={() => {
                  setViewingHistoryReport(null);
                  setPhase('setup');
                }}
                className="px-5 py-2.5 rounded-[11px] font-bold text-sm bg-gradient-to-r from-[#ec4899] to-[#f472b6] text-white cursor-pointer"
              >
                Start Another Conversation
              </button>
            </div>
          </div>
        </div>
      ) : phase === 'setup' ? (
        <div
          data-testid="talking-airi-setup"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up"
        >
          <div className="rounded-[20px] border border-white/[0.10] bg-[#090b10]/95 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <img
                  src={getAiriSpriteUrl(activeOutfit, 'explain_holo')}
                  alt="AI.RI Shirokami"
                  className="w-16 h-16 object-contain shrink-0 rounded-xl bg-white/[0.03] border border-white/[0.08] p-1"
                />
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-pink-300">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Gemini-Powered Live Japanese Texting
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                    Talking with AI.RI
                  </h2>
                  <p className="text-sm text-[#9aa5ba] mt-1 max-w-2xl">
                    Have a real back-and-forth Japanese text conversation with AI.RI. Chat freely or
                    take on an assigned goal, then finish whenever you like for a personalized
                    transcript-grounded teacher report.
                  </p>
                </div>
              </div>
            </div>

            {/* Free vs Goal Mode Selector */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="talking-mode-goal"
                onClick={() => setMode('goal')}
                className={`rounded-[15px] p-4 text-left border transition-all cursor-pointer ${
                  mode === 'goal'
                    ? 'bg-pink-500/16 border-pink-400/65 text-white'
                    : 'bg-white/[0.025] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-white">
                  <Target className="w-4 h-4 text-pink-300" />
                  <span>AI.RI Goal Scenario</span>
                </div>
                <p className="text-xs text-[#9aa5ba] mt-1">
                  Practice with a clear conversational objective adapted to your level, then review whether you achieved it.
                </p>
              </button>

              <button
                type="button"
                data-testid="talking-mode-free"
                onClick={() => setMode('free')}
                className={`rounded-[15px] p-4 text-left border transition-all cursor-pointer ${
                  mode === 'free'
                    ? 'bg-[#38bdf8]/16 border-[#38bdf8]/65 text-white'
                    : 'bg-white/[0.025] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-white">
                  <Compass className="w-4 h-4 text-[#7dd3fc]" />
                  <span>Free Conversation</span>
                </div>
                <p className="text-xs text-[#9aa5ba] mt-1">
                  Talk about anything on your mind in Japanese with zero script constraints.
                </p>
              </button>
            </div>

            {/* Level Selector */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                AI.RI Japanese Level
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'beginner' as const, label: 'Beginner (N5-N4)', sub: 'Short & clear Japanese' },
                    { id: 'intermediate' as const, label: 'Intermediate (N3)', sub: 'Natural everyday cadence' },
                    { id: 'natural' as const, label: 'Natural (N2-N1)', sub: 'Authentic nuance & idioms' },
                  ]
                ).map((lv) => (
                  <button
                    key={lv.id}
                    type="button"
                    data-testid={`talking-level-${lv.id}`}
                    onClick={() => setLevel(lv.id)}
                    className={`rounded-[10px] p-3 text-left border cursor-pointer ${
                      level === lv.id
                        ? 'bg-white/[0.12] border-white/40 text-white'
                        : 'bg-white/[0.025] border-white/[0.08] text-[#9aa5ba]'
                    }`}
                  >
                    <div className="text-xs font-bold text-white">{lv.label}</div>
                    <div className="text-[10.5px] opacity-75 mt-0.5">{lv.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Goal Picker when Goal mode is active */}
            {mode === 'goal' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                    Choose Scenario or Let AI.RI Assign One
                  </span>
                  <button
                    type="button"
                    data-testid="talking-assign-goal-btn"
                    onClick={handleAssignGoal}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-pink-400/45 bg-pink-500/14 hover:bg-pink-500/24 text-[11px] font-semibold text-pink-200 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Let AI.RI Assign My Goal</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {AIRI_CHAT_GOALS.map((g) => {
                    const active = selectedGoal.id === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        data-testid={`talking-goal-${g.id}`}
                        onClick={() => {
                          setSelectedGoal(g);
                          setLevel(g.level);
                        }}
                        className={`rounded-[12px] p-3 text-left border cursor-pointer transition-all ${
                          active
                            ? 'bg-pink-500/16 border-pink-400/65 text-white'
                            : 'bg-white/[0.025] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-white">{g.title}</span>
                          <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/[0.07] text-pink-200">
                            {g.level}
                          </span>
                        </div>
                        <div className="font-[var(--font-jp)] text-[11px] text-pink-200/80 mt-0.5" lang="ja">
                          {g.jpTitle}
                        </div>
                        <p className="text-[11px] text-[#8f99ad] mt-1 leading-snug">
                          {g.objectiveEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-[#9aa5ba]">
                {savedReports.length > 0
                  ? `${savedReports.length} saved report${savedReports.length === 1 ? '' : 's'} in your archive`
                  : 'End anytime to receive your personalized report'}
              </div>
              <button
                type="button"
                data-testid="talking-airi-start-btn"
                onClick={() => startChat()}
                style={{
                  background: 'linear-gradient(135deg, #db2777 0%, #f472b6 100%)',
                }}
                className="px-6 py-3 rounded-[12px] font-bold text-sm text-white hover:brightness-110 inline-flex items-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>
                  {mode === 'goal' ? `Start "${selectedGoal.title}" →` : 'Start Free Chat with AI.RI →'}
                </span>
              </button>
            </div>
          </div>

          {/* Past Saved Conversation Reports */}
          {savedReports.length > 0 && (
            <div className="rounded-[18px] border border-white/[0.09] bg-[#090b10]/90 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#9aa5ba]">
                <History className="w-3.5 h-3.5 text-pink-300" />
                <span>Saved Conversation Reports ({savedReports.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {savedReports.slice(0, 6).map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    data-testid={`saved-chat-report-${rep.id}`}
                    onClick={() => {
                      setViewingHistoryReport(rep);
                      setPhase('report');
                    }}
                    className="rounded-[12px] border border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.06] p-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {rep.goalTitle || 'Free Conversation'}
                      </span>
                      <span className="text-[10px] font-mono text-[#7c869b]">
                        {new Date(rep.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9aa5ba] mt-1 line-clamp-2">
                      {rep.overallSummaryEn}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* LIVE TEXTING ARENA */
        <div
          data-testid="talking-airi-chat"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-4 animate-fade-up"
        >
          {/* Active Goal & AI.RI Status Strip */}
          <div className="rounded-[16px] border border-white/[0.10] bg-[#0a0c12]/95 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={getAiriSpriteUrl(activeOutfit, airiMood)}
                alt="AI.RI Live Avatar"
                className="w-12 h-12 object-contain shrink-0 rounded-xl bg-white/[0.03] border border-white/[0.08] p-0.5"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-white">AI.RI Shirokami</span>
                  <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono border border-white/[0.12] bg-white/[0.04] text-[#9aa5ba]">
                    {providerLabel}
                  </span>
                  {goalAchieved && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-mono bg-emerald-500/18 border border-emerald-400/45 text-emerald-200">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Goal Reached
                    </span>
                  )}
                </div>
                {mode === 'goal' ? (
                  <p className="text-xs text-pink-200/90 mt-0.5">
                    <strong>Goal:</strong> {selectedGoal.title} — {goalProgressNote ?? selectedGoal.objectiveEn}
                  </p>
                ) : (
                  <p className="text-xs text-[#9aa5ba] mt-0.5">
                    Free Japanese conversation · {level} level
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              data-testid="talking-airi-end-btn"
              disabled={analyzing || sending}
              onClick={handleEndAndAnalyze}
              className="px-4 py-2 rounded-[10px] border border-pink-400/50 bg-pink-500/18 hover:bg-pink-500/28 text-xs font-bold text-pink-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
            >
              {analyzing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing Transcript...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>End &amp; Get Report ({userTurnCount})</span>
                </>
              )}
            </button>
          </div>

          {statusNotice && (
            <div className="rounded-[11px] border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{statusNotice}</span>
            </div>
          )}

          {/* Chat Message Thread */}
          <div
            data-testid="talking-airi-messages"
            className="rounded-[18px] border border-white/[0.09] bg-[#07090e]/95 p-4 sm:p-5 min-h-[340px] max-h-[480px] overflow-y-auto space-y-3.5"
          >
            {transcript.map((turn) => {
              const isUser = turn.role === 'user';
              return (
                <div
                  key={turn.id}
                  data-testid={isUser ? 'chat-bubble-user' : 'chat-bubble-airi'}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-[15px] px-4 py-3 space-y-1 border ${
                      isUser
                        ? 'bg-[#0e2238] border-[#38bdf8]/40 text-white rounded-br-[4px]'
                        : 'bg-[#12101a] border-pink-400/25 text-white rounded-bl-[4px]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-[var(--font-jp)] text-sm sm:text-[15px] leading-relaxed" lang="ja">
                        {turn.textJp}
                      </p>
                      {!isUser && isJapaneseSpeechSupported() && (
                        <button
                          type="button"
                          title="Listen to AI.RI"
                          onClick={() =>
                            speakAiriVoice(turn.textJp, { emotion: 'normal', force: true })
                          }
                          className="p-1 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-pink-200 shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {!isUser && showEnglish && turn.textEn && (
                      <p className="text-xs text-[#9aa5ba] leading-snug pt-0.5 border-t border-white/[0.06]">
                        {turn.textEn}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-[14px] border border-pink-400/25 bg-[#12101a] px-4 py-2.5 text-xs text-pink-200 inline-flex items-center gap-2">
                  <span className="animate-pulse">AI.RI is typing...</span>
                </div>
              </div>
            )}
            <div ref={feedEndRef} />
          </div>

          {/* Revealed Lumen Phrase Nudges */}
          {chatHints.length > 0 && (
            <div className="space-y-1.5">
              {chatHints.map((h, i) => (
                <div
                  key={i}
                  data-testid="talking-airi-revealed-hint"
                  className="rounded-[11px] border border-pink-400/30 bg-pink-500/10 px-3.5 py-2 text-xs"
                >
                  <span className="font-mono text-[10px] uppercase text-pink-200 mr-2">
                    {h.title}:
                  </span>
                  <span className="text-[#f8fafc]">{h.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Composer */}
          <form onSubmit={handleSend} className="flex items-center gap-2.5">
            <input
              type="text"
              data-testid="talking-airi-input"
              disabled={sending || analyzing}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Reply to AI.RI in Japanese (hiragana, katakana, or kanji)..."
              className="flex-1 px-4 py-3.5 rounded-[13px] bg-[#0a0c12] border border-white/[0.14] text-sm sm:text-base font-[var(--font-jp)] text-white placeholder-[#64748b] focus:outline-none focus:border-pink-400"
            />
            <button
              type="submit"
              data-testid="talking-airi-send-btn"
              disabled={!draft.trim() || sending || analyzing}
              className="px-5 py-3.5 rounded-[13px] font-bold text-sm bg-gradient-to-r from-[#db2777] to-[#f472b6] text-white hover:brightness-110 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>

          {/* Session-Local Lumen Scaffolding Bar (triggers Point 01 Supernova!) */}
          <UniversalLumenShopBar
            balance={lumenBank.balance}
            hints={UNIVERSAL_LUMEN_SCHEDULES.talking_airi.hints}
            usedHintIds={usedHintIds}
            deltaBanner={deltaBanner}
            onPurchaseHint={handlePurchaseChatHint}
            compact
          />
        </div>
      )}
    </div>
  );
}
