import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  Brain,
  CheckCircle2,
  Flame,
  Heart,
  History,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { STAGE_METADATA } from '../data/kanjiCatalog';
import {
  AIRI_ARCHETYPE_LABELS,
  AIRI_MOOD_META,
  getAiriSpriteUrl,
} from '../engine/airiFormula';
import {
  buildAiriRoundCompleteSpokenLine,
  sanitizeJpLeadForSpeech,
} from '../engine/airiVoiceDirector';
import {
  getJapaneseSpeechLiveState,
  speakAiriVoice,
  subscribeJapaneseSpeechState,
} from '../utils/japaneseSpeech';
import {
  CRUCIBLE_BADGES,
  type CrucibleBadgeId,
} from '../engine/airi/airiTacticalEconomy';
import { evaluateLiveKanjiAura3, loadAura2CardTuning } from '../engine/aura2Engine';
import { CONDENSED_ESSENCE_ORDER, CONDENSED_ESSENCES, getMaxTier } from '../engine/auraEssencePrototype';
import { computeMasteryPortfolio } from '../engine/portfolioEngine';
import { evaluateDailyRituals } from '../engine/ritualEngine';
import type { PlayerSaveData } from '../types/kanji';
import type { LedgerEventV2 } from '../types/lifelongProfile';
import type { ObservatoryMainTab } from './observatory/ObservatoryStudio';
import { computeMode1SessionGrade } from '../engine/mode1SmartEngine';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../engine/scoring';
import { playGradeSound } from '../engine/soundEngine';
import { COGNITIVE_STATES } from '../engine/viterbiCognitiveEngine';
import {
  AiriDebriefSnapshot,
  AiriOutfitId,
  GameMode,
  KanjiEntry,
  KanjiProgress,
  SessionResultItem,
  StageNumber,
} from '../types/kanji';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import GlowingEffect from './ui/GlowingEffect';

export interface RoundSurvivalMeta {
  survivalMode?: boolean;
  survivalCleared?: boolean;
  survivalLivesLeft?: number;
  survivalMaxLives?: number;
  crucibleBadgesEarned?: string[];
}

interface RoundSummaryProps {
  stage: StageNumber;
  mode: GameMode;
  results: SessionResultItem[];
  progressMap: Record<string, KanjiProgress>;
  save: PlayerSaveData;
  ledgerEvents?: readonly LedgerEventV2[];
  promotion?: React.ReactNode;
  dailyStreak: number;
  strugglingCount?: number;
  airiDebrief?: AiriDebriefSnapshot;
  airiOutfit?: AiriOutfitId;
  survivalMeta?: RoundSurvivalMeta;
  onOpenSessionHistory?: () => void;
  onOpenObservatory?: (tab?: ObservatoryMainTab) => void;
  onStartSpecialized?: () => void;
  onRetryMissedKanji?: (missedKanji: KanjiEntry[]) => void;
  onLaunchSurvivalCrucible?: () => void;
  onPlayAgain: () => void;
  onBack?: () => void;
  onReturnToMenu: () => void;
  onInspectKanji: (char: string) => void;
}

const MODE_TITLES: Record<GameMode, string> = {
  mode1: 'Mode 1 · Meaning & Active Recall Forge',
  mode2: 'Mode 2 · Sentence Fill 「　」',
  mode2_5: 'Mode 2.5 · Match Kanji to Sentence',
  mode3: 'Mode 3 · Kiwami Mastery Trial',
  fude_dojo: 'Mode 4 · Fude Calligraphy Dojo 「筆道場」',
  specialized: 'Rescue Workshop',
  conjugation_arena: 'Conjugation Forge',
  sentence_forge: 'Sentence Forge',
  particle_arena: 'Particle & Grammar Arena',
  sense_arena: 'Sense & Nuance Drill',
  talking_airi: 'Talking with AI.RI',
};

export function RoundSummary({
  stage,
  mode,
  results,
  progressMap,
  save,
  ledgerEvents = [],
  promotion,
  dailyStreak,
  strugglingCount = 0,
  airiDebrief,
  airiOutfit = 'tactical_operator',
  survivalMeta,
  onOpenSessionHistory,
  onOpenObservatory,
  onStartSpecialized,
  onRetryMissedKanji,
  onLaunchSurvivalCrucible,
  onPlayAgain,
  onBack,
  onReturnToMenu,
  onInspectKanji,
}: RoundSummaryProps) {
  const stageMeta = STAGE_METADATA[stage];
  const isSpecialized = mode === 'specialized';
  const maxPerCard = isSpecialized ? 125 : 100;
  const totalPoints = results.reduce((sum, r) => sum + r.score, 0);
  const avgScore = results.length > 0 ? Math.round(totalPoints / results.length) : 0;
  const perfectCount = results.filter((r) => !r.lost && r.score >= (isSpecialized ? 100 : 95)).length;
  const recoveredCount = isSpecialized
    ? results.filter(r => !r.lost && !r.skipped && r.score > 0 && r.wrongAttempts > 0 && !r.hintsUsed).length
    : 0;

  const skippedCount = results.filter((r) => r.skipped).length;
  const completedCount = results.length - skippedCount;
  const allSkipped = results.length > 0 && skippedCount === results.length;
  const unaidedCount = results.filter(
    (r) => !r.lost && !r.skipped && (!isSpecialized || r.score > 0) && r.wrongAttempts === 0 && r.hintsUsed === 0
  ).length;
  const unaidedPct = results.length > 0 ? Math.round((unaidedCount / results.length) * 100) : 0;
  const forgeEntriesTotal = results.reduce((sum, r) => sum + (r.forgeEntriesCount ?? 0), 0);

  const dailyRituals = useMemo(() => evaluateDailyRituals(save, ledgerEvents), [save, ledgerEvents]);
  const portfolio = useMemo(() => computeMasteryPortfolio(save, ledgerEvents), [save, ledgerEvents]);
  const auraSkillsSummary = useMemo(() => {
    const labels = new Set<string>();
    if (mode === 'mode1') {
      labels.add('Starlight (Meaning)');
      if (results.some((r) => !('kanaWord' in r) && r.promptType === 'hiragana')) {
        labels.add('Tsukiyomi (Reading)');
      }
      if (forgeEntriesTotal > 0) labels.add('Mercury (Typed Forge)');
      labels.add('Solaris (Consistency)');
    } else if (mode === 'specialized') {
      labels.add('Sakura (Context)');
      if (recoveredCount > 0) labels.add('Eclipse (Recovery)');
    } else if (mode === 'fude_dojo') {
      labels.add('Sumi (Handwriting)');
    } else if (mode === 'mode3') {
      labels.add('Celestial (Kiwami)');
      labels.add('Redshift (Challenge)');
    }
    const hibikiSeen = results.some((r) => !('kanaWord' in r) && (progressMap[r.kanji.char]?.aura3?.hibiki.cleanCount ?? 0) > 0);
    if (hibikiSeen) labels.add('Hibiki (Listening)');
    return Array.from(labels);
  }, [mode, results, forgeEntriesTotal, recoveredCount, progressMap]);

  const gradeReport = computeMode1SessionGrade(results);
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);
  const [liveSpeech, setLiveSpeech] = useState(() => getJapaneseSpeechLiveState());
  const spokeRoundRef = useRef(false);

  useEffect(() => {
    return subscribeJapaneseSpeechState(setLiveSpeech);
  }, []);

  useEffect(() => {
    playGradeSound(gradeReport.grade);
  }, [gradeReport.grade]);

  // Speak AI.RI's end-of-round voice debrief once when the summary screen opens!
  useEffect(() => {
    if (spokeRoundRef.current || results.length === 0) return;
    spokeRoundRef.current = true;
    const hour = new Date().getHours();
    const isLateNight = hour >= 23 || hour < 5;
    const spoken = buildAiriRoundCompleteSpokenLine({
      grade: gradeReport.grade,
      lostCount: gradeReport.lostCount,
      totalCards: results.length,
      survivalMode: survivalMeta?.survivalMode,
      survivalCleared: survivalMeta?.survivalCleared,
      isLateNight,
    });
    const timer = window.setTimeout(() => {
      speakAiriVoice(spoken.text, {
        emotion: spoken.emotion,
        voisonaPresetId: spoken.voisonaPresetId,
      });
    }, 260);
    return () => {
      window.clearTimeout(timer);
    };
  }, [
    gradeReport.grade,
    gradeReport.lostCount,
    results.length,
    survivalMeta?.survivalMode,
    survivalMeta?.survivalCleared,
  ]);

  const summarySpeakingAnimClass = liveSpeech.active
    ? liveSpeech.emotion === 'happy'
      ? 'airi-anim-speaking-happy'
      : liveSpeech.emotion === 'alert'
        ? 'airi-anim-speaking-alert'
        : liveSpeech.emotion === 'whisper'
          ? 'airi-anim-speaking-whisper'
          : 'airi-anim-speaking-normal'
    : null;

  const renderSummaryVoiceTag = () => {
    if (!liveSpeech.lastVoiceLabel) return null;
    return (
      <span
        data-testid="summary-airi-voice-tag"
        data-voice-engine={liveSpeech.lastEngine ?? 'neural'}
        data-voice-emotion={liveSpeech.lastEmotion ?? 'normal'}
        data-voice-preset={liveSpeech.lastPresetId ?? ''}
        title={`Last spoken voice (${(liveSpeech.lastEngine ?? 'neural').toUpperCase()} · ${liveSpeech.lastPresetId ?? liveSpeech.lastEmotion ?? 'normal'}): ${liveSpeech.lastVoiceLabel}`}
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9.5px] font-[var(--font-jp)] border shrink-0 transition-all ${
          liveSpeech.lastEmotion === 'happy'
            ? 'bg-[#10b981]/14 border-[#34d399]/40 text-[#a7f3d0]'
            : liveSpeech.lastEmotion === 'alert'
              ? 'bg-[#fb7185]/14 border-[#fb7185]/45 text-[#fecdd3]'
              : liveSpeech.lastEmotion === 'whisper'
                ? 'bg-[#a855f7]/14 border-[#c4b5fd]/40 text-[#e9d5ff]'
                : liveSpeech.lastEngine === 'voisona'
                  ? 'bg-[#c084fc]/14 border-[#c084fc]/45 text-[#f3e8ff]'
                  : 'bg-[#f472b6]/12 border-[#f472b6]/38 text-[#fbcfe8]'
        }`}
        lang="ja"
      >
        <Volume2 className={`w-2.5 h-2.5 shrink-0 ${liveSpeech.active ? 'animate-pulse' : 'opacity-80'}`} />
        <span className="max-w-[220px] truncate">{liveSpeech.lastVoiceLabel}</span>
      </span>
    );
  };

  const acquaintedNow = results.filter((r) => 'kanji' in r && isKanjiAcquainted(progressMap[r.kanji.char])).length;
  const mode3ReadyNow = results.filter((r) => 'kanji' in r && isKanjiMode3Eligible(progressMap[r.kanji.char])).length;
  const missedKanjiForDrill = useMemo(() => {
    const seen = new Set<string>();
    const list: KanjiEntry[] = [];
    for (const r of results) {
      if ('kanaWord' in r) continue;
      if ((r.lost || r.wrongAttempts > 0 || r.skipped) && !seen.has(r.kanji.char)) {
        seen.add(r.kanji.char);
        list.push(r.kanji);
      }
    }
    return list;
  }, [results]);
  const showSpecializedBanner =
    !isSpecialized && strugglingCount >= SPECIALIZED_UNLOCK_THRESHOLD && Boolean(onStartSpecialized);

  return (
    <div
      data-testid="round-summary-2-0"
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-9 animate-fade-up"
    >
      <div className="relative squircle-panel p-6 sm:p-8 bg-[#060609]/95 border border-white/[0.11] space-y-6">
        <GlowingEffect targetId="summary-main-panel" targetLabel="Session Report · Main Panel" />

        {/* Neon Top Hairline */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-6 right-6 h-[1.5px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${gradeReport.accentHex}, #a855f7, transparent)`,
          }}
        />

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div className="flex items-center gap-4 min-w-0">
            <div
              data-testid="session-grade-badge"
              className="w-16 h-16 rounded-[12px] border flex flex-col items-center justify-center shrink-0 shadow-lg"
              style={{
                borderColor: `${gradeReport.accentHex}70`,
                background: `radial-gradient(circle at 30% 25%, ${gradeReport.accentHex}28, rgba(6,6,10,0.96))`,
              }}
            >
              <span
                className="font-mono text-3xl font-black leading-none"
                style={{ color: gradeReport.accentHex }}
              >
                {gradeReport.grade}
              </span>
              <span className="text-[9px] font-mono uppercase tracking-wider text-[#a1a1aa] mt-0.5">
                Grade
              </span>
            </div>

            <div className="min-w-0">
              <div className="text-xs text-[#9aa5ba] flex flex-wrap items-center gap-2 mb-1">
                <span>{isSpecialized ? 'Adaptive Rescue' : stageMeta.title}</span>
                <span aria-hidden="true">·</span>
                <span>{MODE_TITLES[mode]}</span>
                {!airiDebrief && renderSummaryVoiceTag()}
              </div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold text-white">
                {isSpecialized
                  ? 'Rescue Workshop · Blitz Complete'
                  : allSkipped
                    ? 'Session Ended · Cards Skipped'
                    : mode === 'fude_dojo' && skippedCount > 0
                      ? `${completedCount} Written · ${skippedCount} Skipped`
                      : gradeReport.gradeLabel}
              </h1>
              <div className="text-xs font-mono text-[#8d98ad] mt-1 flex flex-wrap items-center gap-2">
                {skippedCount > 0 && (
                  <span
                    data-testid="summary-skipped-pill"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/15 text-[#cbd5e1]"
                  >
                    {skippedCount} skipped (not counted as completed)
                  </span>
                )}
                {isSpecialized && (
                  <span
                    data-testid="specialized-saved-pill"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/15 text-zinc-200"
                  >
                    {unaidedCount}/{results.length} clean
                    {recoveredCount > 0 && ` · ${recoveredCount} recovered`}
                    {` · ${strugglingCount} flagged`}
                  </span>
                )}
                <span>{gradeReport.avgMisses.toFixed(2)} avg misses/round</span>
                {gradeReport.lostCount > 0 && (
                  <span className="text-[#fb7185]">· {gradeReport.lostCount} lost</span>
                )}
                {gradeReport.speedBonusTotal > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#7dd3fc]">
                    · <Zap className="w-3 h-3" />+{gradeReport.speedBonusTotal} Speed pts
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onBack && (
              <button type="button" onClick={onBack} className="squircle-btn inline-flex items-center gap-2 border border-white/12 bg-white/[0.05] px-4 py-2.5 text-sm text-[#cfd6e3] hover:text-white cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            )}
            <button
              type="button"
              data-testid="summary-return-menu-btn"
              onClick={onReturnToMenu}
              className="relative squircle-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm text-[#cfd6e3] hover:text-white bg-white/[0.05] hover:bg-white/[0.10] border border-white/12 whitespace-nowrap cursor-pointer"
            >
              <GlowingEffect targetId="summary-menu-btn" targetLabel="Session Report · Exit to Hub" />
              {onBack ? 'Exit to Hub' : <><ArrowLeft className="w-4 h-4" /> Main Menu</>}
            </button>
            {(!isSpecialized || strugglingCount > 0) && (
              <button
                type="button"
                data-testid="summary-play-again-btn"
                onClick={onPlayAgain}
                className="relative squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-white/[0.10] hover:bg-white/[0.18] border border-white/25 hover:border-white/40 whitespace-nowrap cursor-pointer transition-all"
              >
                <GlowingEffect targetId="summary-again-btn" targetLabel="Session Report · Play Again" />
                <RotateCcw className="w-4 h-4" />
                {isSpecialized ? `Next Rescue Batch (${strugglingCount} left)` : 'Play Again'}
              </button>
            )}
          </div>
        </div>

        {/* Iron Crucible Survival Lives Mode Outcome & Unlocked Badges Banner */}
        {survivalMeta?.survivalMode && (
          <div
            data-testid="round-summary-survival-banner"
            className={`rounded-[16px] border p-4 sm:p-5 space-y-3 ${
              survivalMeta.survivalCleared
                ? 'bg-[#071813]/92 border-[#34d399]/45'
                : 'bg-[#1a0910]/92 border-[#fb7185]/45'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Heart
                  className={`w-5 h-5 ${
                    survivalMeta.survivalCleared
                      ? 'fill-[#34d399] text-[#34d399]'
                      : 'text-[#fb7185]'
                  }`}
                />
                <div>
                  <div
                    className={`font-[var(--font-display)] text-base sm:text-lg font-bold ${
                      survivalMeta.survivalCleared ? 'text-[#6ee7b7]' : 'text-[#fda4af]'
                    }`}
                  >
                    {survivalMeta.survivalCleared
                      ? 'Iron Crucible Survival Cleared'
                      : 'Iron Crucible Fallen · 0 Hearts Remaining'}
                  </div>
                  <div className="text-xs font-mono text-[#cbd5e1]">
                    {survivalMeta.survivalLivesLeft ?? 0} / {survivalMeta.survivalMaxLives ?? 5} hearts left
                    {' · '}
                    {results.length} card{results.length === 1 ? '' : 's'} fought
                  </div>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 border border-white/10">
                {Array.from({ length: survivalMeta.survivalMaxLives ?? 5 }, (_, i) => {
                  const alive = i < (survivalMeta.survivalLivesLeft ?? 0);
                  return (
                    <Heart
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        alive ? 'fill-[#fb7185] text-[#fb7185]' : 'text-white/20'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {survivalMeta.crucibleBadgesEarned && survivalMeta.crucibleBadgesEarned.length > 0 && (
              <div className="pt-2 border-t border-white/[0.08] space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#fde68a]">
                  Crucible Badges Earned ({survivalMeta.crucibleBadgesEarned.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {survivalMeta.crucibleBadgesEarned.map((bId) => {
                    const meta = CRUCIBLE_BADGES[bId as CrucibleBadgeId];
                    if (!meta) return null;
                    return (
                      <div
                        key={bId}
                        data-testid={`earned-badge-${bId}`}
                        className="rounded-[10px] border px-3 py-1.5 flex items-center gap-2 bg-black/45"
                        style={{ borderColor: `${meta.accentHex}60` }}
                      >
                        <Award className="w-4 h-4 shrink-0" style={{ color: meta.accentHex }} />
                        <div className="text-xs">
                          <div className="font-semibold text-white">
                            {meta.name}{' '}
                            <span
                              className="font-[var(--font-jp)] text-[11px]"
                              style={{ color: meta.accentHex }}
                              lang="ja"
                            >
                              {meta.jpTitle}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#9aa5ba]">{meta.description}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Smart 1-Click Follow-Up Drills Bar */}
        {(missedKanjiForDrill.length > 0 && onRetryMissedKanji) ||
        (mode === 'mode1' && onLaunchSurvivalCrucible) ? (
          <div
            data-testid="smart-followup-drills"
            className="rounded-[14px] bg-[#070b14]/92 border border-[#38bdf8]/28 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm text-[#cbd5e1]">
              <Target className="w-4 h-4 text-[#38bdf8] shrink-0" />
              <span>
                <strong className="text-white">Smart Follow-Up Drills:</strong> Jump straight into your exact weak spots or test your streak in Survival.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {missedKanjiForDrill.length > 0 && onRetryMissedKanji && (
                <button
                  type="button"
                  data-testid="drill-retry-missed-btn"
                  onClick={() => onRetryMissedKanji(missedKanjiForDrill)}
                  className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#38bdf8]/18 hover:bg-[#38bdf8]/28 border border-[#38bdf8]/50 text-[#bae6fd] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry {missedKanjiForDrill.length} Missed Kanji
                </button>
              )}
              {mode === 'mode1' && onLaunchSurvivalCrucible && (
                <button
                  type="button"
                  data-testid="drill-launch-survival-btn"
                  onClick={onLaunchSurvivalCrucible}
                  className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#fb7185]/16 hover:bg-[#fb7185]/26 border border-[#fb7185]/50 text-[#fda4af] whitespace-nowrap cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5 fill-current" />
                  Enter Iron Crucible (5 ♥)
                </button>
              )}
            </div>
          </div>
        ) : null}

        {/* Project AI.RI Saved Session Debrief Card */}
        {airiDebrief && (
          <div
            data-testid="round-summary-airi-debrief"
            className="relative rounded-[16px] border border-[#38bdf8]/30 bg-[#070b14]/95 p-4 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4"
          >
            <GlowingEffect targetId="summary-airi-debrief" targetLabel="Session Report · AI.RI Debrief" />
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3.5 min-w-0 flex-1">
              <div
                className="relative shrink-0 flex items-center justify-center transition-[width,height] duration-200"
                style={{
                  width: 'clamp(92px, calc(6.75rem * var(--kurogane-chibi-scale, 1)), 176px)',
                  height: 'clamp(92px, calc(6.75rem * var(--kurogane-chibi-scale, 1)), 176px)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-1 rounded-full blur-lg"
                  style={{ background: AIRI_MOOD_META[airiDebrief.mood].auraColor }}
                />
                <img
                  src={getAiriSpriteUrl(airiDebrief.outfitId ?? airiOutfit, airiDebrief.mood)}
                  alt="AI.RI session debrief chibi"
                  className={`relative z-10 w-full h-full object-contain ${
                    summarySpeakingAnimClass ?? AIRI_MOOD_META[airiDebrief.mood].animClass
                  }`}
                />
              </div>
              <div className="min-w-0 flex-1 text-center sm:text-left space-y-1">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="font-[var(--font-jp)] text-xs font-semibold text-white" lang="ja">
                    白神 アイリ · AI.RI Debrief
                  </span>
                  {airiDebrief.tag && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono border"
                      style={{
                        borderColor: `${AIRI_MOOD_META[airiDebrief.mood].accentHex}50`,
                        backgroundColor: `${AIRI_MOOD_META[airiDebrief.mood].accentHex}15`,
                        color: AIRI_MOOD_META[airiDebrief.mood].accentHex,
                      }}
                    >
                      {airiDebrief.tag}
                    </span>
                  )}
                  <span
                    className="text-[10px] font-mono opacity-75"
                    style={{ color: AIRI_ARCHETYPE_LABELS[airiDebrief.archetype].color }}
                  >
                    {AIRI_ARCHETYPE_LABELS[airiDebrief.archetype].name}
                  </span>
                  {renderSummaryVoiceTag()}
                </div>
                <button
                  type="button"
                  data-testid="summary-airi-replay-voice"
                  onClick={() => {
                    const cleanLead = sanitizeJpLeadForSpeech(airiDebrief.jpLead);
                    if (cleanLead) {
                      speakAiriVoice(cleanLead, {
                        emotion: gradeReport.lostCount === 0 ? 'happy' : 'normal',
                        voisonaPresetId:
                          gradeReport.grade === 'S'
                            ? 'rare_praise'
                            : gradeReport.lostCount === 0
                              ? 'calm_correct'
                              : 'gentle_care',
                        force: true,
                      });
                    }
                  }}
                  title="Tap to hear AI.RI speak this closing line again"
                  className="group inline-flex items-center gap-1.5 font-[var(--font-jp)] text-sm font-semibold hover:brightness-115 transition-all cursor-pointer"
                  style={{ color: AIRI_MOOD_META[airiDebrief.mood].accentHex }}
                  lang="ja"
                >
                  <span>{airiDebrief.jpLead}</span>
                  <Volume2 className="w-3.5 h-3.5 opacity-65 group-hover:opacity-100 shrink-0" />
                </button>
                <p className="text-xs sm:text-sm text-[#d7dfec] leading-relaxed">
                  {airiDebrief.enBody}
                </p>
              </div>
            </div>

            {onOpenSessionHistory && (
              <button
                type="button"
                data-testid="summary-open-history-btn"
                onClick={onOpenSessionHistory}
                className="squircle-btn shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/35 text-[#7dd3fc] whitespace-nowrap cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                Session History
              </button>
            )}
          </div>
        )}

        {/* Key Metrics Strip (Obsidian Noir + Glowing Borders · Capability-First) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="relative rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4">
            <GlowingEffect targetId="summary-metric-unaided" targetLabel="Session Report · Clean Unaided" />
            <div className="text-xs text-[#8994a9]">Clean Unaided</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#7dd3fc] mt-1">
              {unaidedCount}
              <span className="text-sm text-[#7f899e] font-normal"> / {results.length}</span>
            </div>
          </div>

          <div className="relative rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4">
            <GlowingEffect targetId="summary-metric-avg" targetLabel="Session Report · Accuracy" />
            <div className="text-xs text-[#8994a9]">Average Score</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white mt-1">
              {avgScore}
              <span className="text-sm text-[#7f899e] font-normal"> / {maxPerCard}</span>
            </div>
          </div>

          <div className="relative rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4">
            <GlowingEffect targetId="summary-metric-perfect" targetLabel="Session Report · Flawless" />
            <div className="text-xs text-[#8994a9]">
              {isSpecialized ? 'Clean Passes' : 'Flawless Cards'}
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#68e6b0] mt-1">
              {isSpecialized ? unaidedCount : perfectCount}
              <span className="text-sm text-[#7f899e] font-normal"> / {results.length}</span>
            </div>
          </div>

          <div className="relative rounded-[14px] bg-[#07070b] border border-white/[0.09] p-4">
            <GlowingEffect targetId="summary-metric-acq" targetLabel="Session Report · Acquainted" />
            <div className="text-xs text-[#8994a9]">
              {isSpecialized ? 'Flagged Remaining' : 'Acquainted in Set'}
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#9bb0d4] mt-1">
              {isSpecialized ? (
                <span className={strugglingCount === 0 ? 'text-[#68e6b0]' : 'text-[#fbbf24]'}>
                  {strugglingCount}
                </span>
              ) : (
                <>
                  {acquaintedNow}
                  <span className="text-sm text-[#7f899e] font-normal"> / {results.length}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Capability & Daily Ritual Impact (Pure Visible XP Cutover) */}
        <div
          data-testid="capability-ritual-ledger"
          className="relative rounded-[16px] bg-[#07070b] border border-[#38bdf8]/25 p-4 sm:p-5 space-y-4"
        >
          <GlowingEffect targetId="summary-capability-ledger" targetLabel="Session Report · Capability Impact" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#7dd3fc] font-semibold inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                Capability &amp; Daily Ritual Impact
              </div>
              <div className="text-xs text-[#98a3b8] mt-0.5 font-mono tabular-nums">
                {dailyRituals.daySealed
                  ? 'Daily Seal Complete ✓'
                  : `${dailyRituals.completedCount}/3 Daily Commissions`}{' '}
                · {Math.max(dailyRituals.cadenceStreakDays, dailyStreak)}d cadence · 休 {dailyRituals.restSeals}/3 seals
              </div>
            </div>
            {onOpenObservatory && (
              <button
                type="button"
                data-testid="summary-open-observatory-btn"
                onClick={() => onOpenObservatory('pulse')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-[#e2e8f0] text-black border border-white/80 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Activity className="w-3.5 h-3.5" />
                Open Intelligence Observatory
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/[0.06] text-xs">
            <div>
              <div className="text-[#8994a9]">Unaided Rate</div>
              <div className="font-mono tabular-nums text-[#7dd3fc] font-semibold mt-0.5">
                {unaidedPct}% clean
              </div>
            </div>
            <div>
              <div className="text-[#8994a9]">Golden Forge</div>
              <div className="font-mono tabular-nums text-[#f5d076] font-semibold mt-0.5">
                {forgeEntriesTotal} typed
              </div>
            </div>
            <div>
              <div className="text-[#8994a9]">Waymarks</div>
              <div className="font-mono tabular-nums text-[#34d399] font-semibold mt-0.5">
                {portfolio.claimedWaymarksCount}/{portfolio.waymarks.length}
                {portfolio.unclaimedWaymarksCount > 0 ? ` (+${portfolio.unclaimedWaymarksCount} ready)` : ''}
              </div>
            </div>
            <div>
              <div className="text-[#8994a9]">Kiwami Ready</div>
              <div className="font-mono tabular-nums text-[#c084fc] font-semibold mt-0.5">
                {mode3ReadyNow} in set
              </div>
            </div>
          </div>
          {promotion}
        </div>

        {/* Specialized Lesson Unlocked Callout */}
        {showSpecializedBanner && (
          <div className="rounded-[14px] bg-[#07070b] border border-[#f59e0b]/40 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm text-[#fde68a]">
              <Flame className="w-4 h-4 shrink-0 text-[#fb923c]" />
              <span>
                Specialized Rescue ready: {strugglingCount} flagged kanji are queued for visual memory lock-in &amp; timed sprint.
              </span>
            </div>
            <button
              type="button"
              onClick={onStartSpecialized}
              className="squircle-btn px-4 py-2 text-xs font-semibold text-[#0c0e14] bg-gradient-to-r from-[#f59e0b] to-[#fde047] hover:brightness-105 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Specialized Rescue
            </button>
          </div>
        )}

        {mode3ReadyNow > 0 && mode !== 'mode3' && (
          <div className="rounded-[14px] bg-[#d9a441]/[0.08] border border-[#d9a441]/30 px-4 py-3.5 flex items-center gap-3 text-sm text-[#f2d085]">
            <Sparkles className="w-4 h-4 shrink-0 text-[#d9a441]" />
            <span>
              {mode3ReadyNow} kanji from this round now meet the high-score threshold for Mode 3 Kiwami Mastery!
            </span>
          </div>
        )}

        {/* Per-Kanji Breakdown with Live Aura 3.0 Evolving Cards & Viterbi State */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-[var(--font-display)] text-base font-medium text-[#dce3f0]">
              Round Breakdown (click any kanji to inspect Aura 3.0 stack, readiness &amp; lexicon)
            </h2>
            {auraSkillsSummary.length > 0 && (
              <span
                data-testid="round-summary-aura3-skills"
                className="text-[11px] font-mono text-[#a5b4fc]"
              >
                Skills developed: {auraSkillsSummary.join(' · ')}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {results.map((item, idx) => {
              if ('kanaWord' in item) return (
                <div key={idx} className="squircle-card bg-[#07070b] border border-white/[0.09] p-3.5 flex items-center justify-between gap-3">
                  <div><strong lang="ja" className="text-xl">{item.kanaWord.surface}</strong>
                    <p className="text-sm text-zinc-300">{item.kanaWord.meaning}</p></div>
                  <span className="text-xs font-mono">{item.ratingLabel} · {item.score}/{item.maxScore}</span>
                </div>
              );
              const p = progressMap[item.kanji.char];
              const aura2 = evaluateLiveKanjiAura3(item.kanji.char, p);
              const vState = COGNITIVE_STATES[aura2.viterbi.currentState];
              const dominantEssence = aura2.dominantAuraId
                ? CONDENSED_ESSENCES[aura2.dominantAuraId]
                : null;
              const peakTier = getMaxTier(aura2.tiers);
              const isMastered = p?.mastered;
              const cardMax = item.maxScore ?? maxPerCard;
              const hibikiTier = aura2.tiers.hibiki;
              const nextEvoTarget =
                CONDENSED_ESSENCE_ORDER.map((id) => aura2.details[id]).find((d) => d.earnedTier < 5 && d.earnedTier > 0) ??
                aura2.details.starlight;
              const nextEvoHint = nextEvoTarget
                ? `${CONDENSED_ESSENCES[nextEvoTarget.id].name} T${nextEvoTarget.earnedTier + 1}: ${
                    (nextEvoTarget as { plainNextMilestone?: string }).plainNextMilestone ?? nextEvoTarget.nextRequirement
                  }`
                : '';

              return (
                <button
                  key={`${item.kanji.char}_${idx}`}
                  type="button"
                  onClick={() => onInspectKanji(item.kanji.char)}
                  className="relative squircle-card squircle-card-interactive bg-[#07070b] border border-white/[0.09] hover:border-white/[0.22] p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer min-w-0"
                >
                  <GlowingEffect targetId="summary-kanji-card" targetLabel="Session Report · Kanji Card" />
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="shrink-0">
                      <AuraEvolutionCard
                        char={item.kanji.char}
                        tiers={aura2.tiers}
                        tuning={cardTuning}
                        width={54}
                        height={68}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-white capitalize truncate">
                          {item.testedMeanings && item.testedMeanings.length > 0
                            ? item.testedMeanings.join(' / ')
                            : item.kanji.meaning}
                        </span>
                        {isMastered && <Award className="w-3.5 h-3.5 text-[#d9a441] shrink-0" />}

                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-mono font-semibold"
                          style={{
                            borderColor: `${vState.accentHex}55`,
                            backgroundColor: `${vState.accentHex}16`,
                            color: vState.accentHex,
                          }}
                        >
                          <Brain className="w-2.5 h-2.5" />
                          {vState.code}
                        </span>
                        {aura2.activeAuraCount > 0 && dominantEssence ? (
                          <span
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded-full border"
                            style={{
                              borderColor: `${dominantEssence.primaryHex}55`,
                              backgroundColor: `${dominantEssence.primaryHex}18`,
                              color: dominantEssence.secondaryHex,
                            }}
                          >
                            {dominantEssence.name} T{peakTier}
                            {aura2.activeAuraCount > 1 ? ` +${aura2.activeAuraCount - 1}` : ''}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-[#7c869b]">
                            T0 Hollow Vessel
                          </span>
                        )}
                        {hibikiTier > 0 && (
                          <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded-full border border-[#06b6d4]/50 bg-[#06b6d4]/15 text-[#a5f3fc]">
                            響 T{hibikiTier}
                          </span>
                        )}
                        {aura2.overallReadinessState !== 'unearned' && (
                          <span
                            className={`text-[9.5px] font-mono capitalize ${
                              aura2.overallReadinessState === 'sharp'
                                ? 'text-[#34d399]'
                                : aura2.overallReadinessState === 'fading'
                                  ? 'text-[#fbbf24]'
                                  : 'text-[#fb7185]'
                            }`}
                          >
                            {aura2.overallReadinessState} {aura2.overallReadinessPct}%
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[#8d98ad] truncate mt-1">
                        {item.detailNote ??
                          `${item.ratingLabel}${
                            item.questionVariant === 'select-all' ? ' · Select-All' : ''
                          }${
                            (item.forgeEntriesCount ?? 0) > 0
                              ? ` · Forge ${item.forgeEntriesCount}×`
                              : ''
                          }`}
                      </div>
                      {nextEvoHint && (
                        <div className="text-[10px] font-mono text-[#7c869b] truncate mt-0.5">
                          Next: {nextEvoHint}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        item.lost
                          ? 'text-[#fb7185]'
                          : (item.xpEarned ?? item.score) >= 60
                            ? 'text-[#f5d076]'
                            : item.score >= (isSpecialized ? 100 : 95)
                              ? 'text-[#68e6b0]'
                              : item.score >= 55
                                ? 'text-[#e5b355]'
                                : 'text-[#9ad8ff]'
                      }`}
                    >
                      {item.score} pts
                    </div>
                    <div className="font-mono text-[10px] text-[#7c869b] tabular-nums">
                      {item.score}/{cardMax} pts
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
