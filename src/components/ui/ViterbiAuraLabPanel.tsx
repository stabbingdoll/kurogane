import React, { useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  Clock,
  Cpu,
  Database,
  Flame,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  AURA2_CLASS_SPECS,
  type Aura2KanjiEvaluation,
  computeBatchAura2Summary,
} from '../../engine/aura2Engine';
import {
  CONDENSED_ESSENCES,
  PRESTIGE_RANK_GROUPS,
} from '../../engine/auraEssencePrototype';
import { useColorMode } from '../../engine/colorMode';
import { playAuraUnlockSound, playSound } from '../../engine/soundEngine';
import { loadPlayerSave } from '../../engine/storage';
import {
  COGNITIVE_STATES,
  type CognitiveObservation,
} from '../../engine/viterbiCognitiveEngine';
import { type KanjiProgress } from '../../types/kanji';

const DAY_MS = 86_400_000;

export interface ViterbiPresetJourney {
  id: string;
  label: string;
  char: string;
  build: (baseTs: number) => { observations: CognitiveObservation[]; nowOffsetDays: number };
}

export const VITERBI_PRESET_JOURNEYS: ViterbiPresetJourney[] = [
  {
    id: 'lucky_guess',
    label: 'Lucky Slow Guess',
    char: '訪',
    build: (baseTs) => ({
      observations: [
        {
          timestamp: baseTs,
          mode: 'mode1',
          correct: true,
          wrongAttempts: 0,
          lost: false,
          usedHint: false,
          paceRatio: 2.35,
          choiceCount: 6,
        },
      ],
      nowOffsetDays: 0,
    }),
  },
  {
    id: 'slip_vs_lapse',
    label: 'Slip Forgiveness (S5)',
    char: '線',
    build: (baseTs) => ({
      observations: [
        { timestamp: baseTs + 0 * DAY_MS, mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.78, choiceCount: 12 },
        { timestamp: baseTs + 1 * DAY_MS, mode: 'mode2', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.74, choiceCount: 12 },
        { timestamp: baseTs + 3 * DAY_MS, mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.68, choiceCount: 12 },
        { timestamp: baseTs + 7 * DAY_MS, mode: 'mode2', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.64, choiceCount: 12 },
        { timestamp: baseTs + 14 * DAY_MS, mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.62, choiceCount: 16 },
        { timestamp: baseTs + 21 * DAY_MS, mode: 'mode1', correct: false, wrongAttempts: 2, lost: true, usedHint: false, paceRatio: 0.92, choiceCount: 12 },
      ],
      nowOffsetDays: 21,
    }),
  },
  {
    id: 'kintsugi_comeback',
    label: 'Eclipse 24K Comeback',
    char: '蝕',
    build: (baseTs) => ({
      observations: [
        { timestamp: baseTs + 0 * DAY_MS, mode: 'mode1', correct: false, wrongAttempts: 3, lost: true, usedHint: false, paceRatio: 2.1, choiceCount: 8 },
        { timestamp: baseTs + 0.1 * DAY_MS, mode: 'mode1', correct: false, wrongAttempts: 3, lost: true, usedHint: false, paceRatio: 1.95, choiceCount: 8 },
        { timestamp: baseTs + 0.5 * DAY_MS, mode: 'rescue', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.92, choiceCount: 6 },
        { timestamp: baseTs + 1.5 * DAY_MS, mode: 'rescue', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.85, choiceCount: 6 },
        { timestamp: baseTs + 4 * DAY_MS, mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.76, choiceCount: 12 },
        { timestamp: baseTs + 8 * DAY_MS, mode: 'mode2', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.71, choiceCount: 12 },
        { timestamp: baseTs + 14 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.68, choiceCount: 64 },
      ],
      nowOffsetDays: 14,
    }),
  },
  {
    id: 'mercury_forge',
    label: 'Mercury Liquid Chrome',
    char: '鉄',
    build: (baseTs) => ({
      observations: [
        { timestamp: baseTs + 0 * DAY_MS, mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.82, choiceCount: 12 },
        { timestamp: baseTs + 1 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.76, choiceCount: 64 },
        { timestamp: baseTs + 3 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.7, choiceCount: 64 },
        { timestamp: baseTs + 7 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.65, choiceCount: 64 },
        { timestamp: baseTs + 14 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.6, choiceCount: 64 },
        { timestamp: baseTs + 24 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.58, choiceCount: 64 },
      ],
      nowOffsetDays: 24,
    }),
  },
  {
    id: 'sovereign_celestial',
    label: 'Sovereign Celestial T5 「極」',
    char: '極',
    build: (baseTs) => ({
      observations: [
        { timestamp: baseTs + 0 * DAY_MS, mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.72, choiceCount: 16, isHardCrucible: true },
        { timestamp: baseTs + 1 * DAY_MS, mode: 'mode2', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.68, choiceCount: 16, isHardCrucible: true },
        { timestamp: baseTs + 3 * DAY_MS, mode: 'mode25', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.65, choiceCount: 16, isHardCrucible: true },
        { timestamp: baseTs + 7 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.62, choiceCount: 64, isHardCrucible: true },
        { timestamp: baseTs + 13 * DAY_MS, mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.6, choiceCount: 16, isHardCrucible: true },
        { timestamp: baseTs + 21 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.58, choiceCount: 64, isHardCrucible: true },
        { timestamp: baseTs + 31 * DAY_MS, mode: 'mode2', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.56, choiceCount: 16, isHardCrucible: true },
        { timestamp: baseTs + 45 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.55, choiceCount: 64, isHardCrucible: true },
        { timestamp: baseTs + 62 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.54, choiceCount: 64, isHardCrucible: true },
        { timestamp: baseTs + 85 * DAY_MS, mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.54, choiceCount: 64, isHardCrucible: true },
        { timestamp: baseTs + 110 * DAY_MS, mode: 'kiwami', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.53, choiceCount: 64, isHardCrucible: true },
        { timestamp: baseTs + 135 * DAY_MS, mode: 'kiwami', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.52, choiceCount: 64, isHardCrucible: true },
        { timestamp: baseTs + 160 * DAY_MS, mode: 'kiwami', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.5, choiceCount: 64, isHardCrucible: true },
      ],
      nowOffsetDays: 160,
    }),
  },
];

interface ViterbiAuraLabPanelProps {
  evaluation: Aura2KanjiEvaluation;
  observations: CognitiveObservation[];
  simDayOffset: number;
  inspectingLiveProgress: KanjiProgress | null;
  soundEnabled: boolean;
  onAppendObservation: (obs: Omit<CognitiveObservation, 'timestamp'>) => void;
  onAdvanceDays: (days: number) => void;
  onLoadJourney: (journey: ViterbiPresetJourney) => void;
  onResetSim: () => void;
  onInspectLiveKanji: (char: string, progress: KanjiProgress | null) => void;
}

export const ViterbiAuraLabPanel: React.FC<ViterbiAuraLabPanelProps> = ({
  evaluation,
  observations,
  simDayOffset,
  inspectingLiveProgress,
  soundEnabled,
  onAppendObservation,
  onAdvanceDays,
  onLoadJourney,
  onResetSim,
  onInspectLiveKanji,
}) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const [savePreviewOpen, setSavePreviewOpen] = useState(false);

  const liveSaveSnapshot = useMemo(() => {
    if (!savePreviewOpen) return null;
    try {
      const save = loadPlayerSave();
      const entries = Object.values(save.progress).filter(
        (kp) => (kp.seenCount || 0) + (kp.mode2Attempts || 0) > 0
      );
      entries.sort((a, b) => (b.kanjiXp || 0) - (a.kanjiXp || 0));
      const bench = computeBatchAura2Summary(save.progress, Date.now());
      return { entries: entries.slice(0, 18), bench, totalTracked: entries.length };
    } catch {
      return null;
    }
  }, [savePreviewOpen]);

  const v = evaluation.viterbi;
  const curStateMeta = COGNITIVE_STATES[v.currentState];

  const emitEvent = (
    obs: Omit<CognitiveObservation, 'timestamp'>,
    sfx: 'correct' | 'wrong' | 'forge' | 'rescue' | 'kiwami'
  ) => {
    onAppendObservation(obs);
    if (!soundEnabled) return;
    if (sfx === 'wrong') playSound('wrong');
    else if (sfx === 'forge') playSound('forgeAccept');
    else if (sfx === 'rescue') playSound('kanjiRescued');
    else if (sfx === 'kiwami') playAuraUnlockSound(true);
    else playSound('correct');
  };

  return (
    <div data-testid="viterbi-engine-lab" className="space-y-4">
      {/* Preset Cognitive Journeys + Live Save Bridge */}
      <div
        className={`rounded-[9px] border p-3.5 space-y-2.5 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.09]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#38bdf8]">
            <Brain className="w-3.5 h-3.5" />
            Viterbi HMM × FSRS Live Cognitive Simulator (Zero Manual Cheats!)
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-toggle-live-save"
              onClick={() => {
                if (soundEnabled) playSound('uiClick');
                setSavePreviewOpen((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-[10px] font-mono cursor-pointer ${
                savePreviewOpen
                  ? 'bg-[#a855f7]/20 border-[#a855f7]/55 text-[#e9d5ff]'
                  : 'bg-white/[0.04] border-white/[0.12] text-[#cbd5e1] hover:text-white'
              }`}
            >
              <Database className="w-3 h-3" />
              {savePreviewOpen ? 'Hide My Save Bridge' : 'Preview My Real Save'}
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-reset-sim"
              onClick={() => {
                if (soundEnabled) playSound('modalClose');
                onResetSim();
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border border-white/[0.12] bg-white/[0.04] text-[10px] font-mono text-[#a1a1aa] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset to S0
            </button>
          </div>
        </div>

        {/* 1-Click Scenario Journeys */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono opacity-60 mr-1">SCENARIOS:</span>
          {VITERBI_PRESET_JOURNEYS.map((j) => (
            <button
              key={j.id}
              type="button"
              data-sfx="custom"
              data-testid={`viterbi-journey-${j.id}`}
              onClick={() => {
                if (soundEnabled) playSound('stageSelect');
                onLoadJourney(j);
              }}
              className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                isLight
                  ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  : 'bg-white/[0.04] hover:bg-white/[0.11] border-white/[0.10] text-[#e4e4e7]'
              }`}
            >
              {j.label}
            </button>
          ))}
        </div>

        {/* Optional Read-Only Real Save Bridge Preview */}
        {savePreviewOpen && liveSaveSnapshot && (
          <div className="rounded-[7px] border border-[#a855f7]/35 bg-[#a855f7]/10 p-3 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="text-[#e9d5ff]">
                READ-ONLY LEGACY SAVE BRIDGE · {liveSaveSnapshot.totalTracked} Kanji decoded in{' '}
                {liveSaveSnapshot.bench.elapsedMs}ms ({liveSaveSnapshot.bench.avgMicrosPerKanji}{' '}
                µs/kanji)
              </span>
              {inspectingLiveProgress && (
                <button
                  type="button"
                  onClick={() => onInspectLiveKanji(evaluation.char, null)}
                  className="underline text-[#cbd5e1] cursor-pointer"
                >
                  Exit Save Inspect
                </button>
              )}
            </div>
            {liveSaveSnapshot.entries.length === 0 ? (
              <p className="opacity-75 text-[11px]">
                No trained Kanji in localStorage yet — play a quick Mode 1/2 round or use the
                simulator buttons below!
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {liveSaveSnapshot.entries.map((kp) => (
                  <button
                    key={kp.char}
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      if (soundEnabled) playSound('choiceSelect');
                      onInspectLiveKanji(kp.char, kp);
                    }}
                    className={`px-2 py-1 rounded-[5px] border font-[var(--font-jp)] text-xs cursor-pointer ${
                      inspectingLiveProgress?.char === kp.char
                        ? 'bg-[#a855f7] border-[#e9d5ff] text-white font-bold'
                        : 'bg-black/45 border-white/15 text-white hover:border-[#c084fc]'
                    }`}
                  >
                    {kp.char}{' '}
                    <span className="font-mono text-[9.5px] opacity-75">{kp.seenCount ?? 0} seen</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Interactive Gameplay Event Injectors */}
        <div className="pt-2 border-t border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono opacity-70">
            <span>SIMULATE REAL GAMEPLAY EVENT (T = Day +{simDayOffset.toFixed(1)}d):</span>
            <span>{observations.length} observations logged</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-m1-fast"
              onClick={() =>
                emitEvent(
                  { mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.72, choiceCount: 10 },
                  'correct'
                )
              }
              className="px-2.5 py-1 rounded-[6px] border border-[#38bdf8]/40 bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 text-[11px] font-medium text-[#bae6fd] cursor-pointer"
            >
              + Mode 1 Fast Hit
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-slow-guess"
              onClick={() =>
                emitEvent(
                  { mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 2.3, choiceCount: 6 },
                  'correct'
                )
              }
              className="px-2.5 py-1 rounded-[6px] border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] text-[11px] text-[#cbd5e1] cursor-pointer"
            >
              + Slow Lucky Guess
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-m2-context"
              onClick={() =>
                emitEvent(
                  { mode: 'mode2', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.84, choiceCount: 12 },
                  'correct'
                )
              }
              className="px-2.5 py-1 rounded-[6px] border border-[#f472b6]/40 bg-[#f472b6]/15 hover:bg-[#f472b6]/25 text-[11px] font-medium text-[#fbcfe8] cursor-pointer"
            >
              + Mode 2 Context
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-crucible"
              onClick={() =>
                emitEvent(
                  { mode: 'mode1', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.78, choiceCount: 16, isHardCrucible: true },
                  'correct'
                )
              }
              className="px-2.5 py-1 rounded-[6px] border border-[#f43f5e]/45 bg-[#f43f5e]/15 hover:bg-[#f43f5e]/25 text-[11px] font-medium text-[#fecdd3] cursor-pointer"
            >
              + Crucible 16-Opt
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-typebar"
              onClick={() =>
                emitEvent(
                  { mode: 'typebar', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.72, choiceCount: 64 },
                  'forge'
                )
              }
              className="px-2.5 py-1 rounded-[6px] border border-[#e2e8f0]/45 bg-[#e2e8f0]/15 hover:bg-[#e2e8f0]/25 text-[11px] font-semibold text-white cursor-pointer"
            >
              + Type-Bar Forge (Mercury)
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-loss"
              onClick={() =>
                emitEvent(
                  { mode: 'mode1', correct: false, wrongAttempts: 3, lost: true, usedHint: false, paceRatio: 1.9, choiceCount: 10 },
                  'wrong'
                )
              }
              className="px-2.5 py-1 rounded-[6px] border border-red-500/45 bg-red-500/15 hover:bg-red-500/25 text-[11px] font-medium text-red-200 cursor-pointer"
            >
              + Miss / Loss
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-rescue"
              onClick={() =>
                emitEvent(
                  { mode: 'rescue', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.88, choiceCount: 6 },
                  'rescue'
                )
              }
              className="px-2.5 py-1 rounded-[6px] border border-[#fbbf24]/45 bg-[#fbbf24]/15 hover:bg-[#fbbf24]/25 text-[11px] font-medium text-[#fef08a] cursor-pointer"
            >
              + Specialized Rescue (Eclipse)
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-advance-7d"
              onClick={() => {
                if (soundEnabled) playSound('uiClick');
                onAdvanceDays(7);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#c084fc]/40 bg-[#c084fc]/15 hover:bg-[#c084fc]/25 text-[11px] font-medium text-[#e9d5ff] cursor-pointer"
            >
              <Clock className="w-3 h-3" />
              +7 Days (FSRS Decay)
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="viterbi-ev-kiwami"
              onClick={() =>
                emitEvent(
                  { mode: 'kiwami', correct: true, wrongAttempts: 0, lost: false, usedHint: false, paceRatio: 0.62, choiceCount: 64, isHardCrucible: true },
                  'kiwami'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#67e8f9]/55 bg-gradient-to-r from-[#38bdf8]/25 via-[#c084fc]/25 to-[#fbbf24]/25 hover:brightness-125 text-[11px] font-semibold text-white cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#fde047]" />
              + Mode 3 Kiwami 「極」
            </button>
          </div>
        </div>
      </div>

      {/* Live Viterbi HMM Telemetry & Posterior Distribution */}
      <div
        className={`rounded-[9px] border p-4 space-y-3 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.09]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5" style={{ color: curStateMeta.accentHex }} />
            <span className="text-xs font-semibold">
              Viterbi Decoded State:{' '}
              <span style={{ color: curStateMeta.accentHex }}>
                {curStateMeta.code} · {curStateMeta.name} ({curStateMeta.jpName})
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.10]">
              E[S]={v.expectedMastery.toFixed(2)}
            </span>
            <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.10]">
              H(S)={v.stateEntropyBits.toFixed(2)}b
            </span>
            <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.10]">
              FSRS S={v.coupledFsrsStabilityDays.toFixed(1)}d · R={Math.round(v.currentRetrievability * 100)}%
            </span>
            <span className="px-2 py-0.5 rounded bg-[#fbbf24]/15 border border-[#fbbf24]/40 text-[#fde047] font-bold">
              PRESTIGE {evaluation.prestigeScore}
            </span>
          </div>
        </div>

        {/* Diagnostic Status Pills (Slip / Lapse / Comeback) */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
          {v.slipDetected && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/45 text-[#bae6fd] font-mono">
              <Zap className="w-3 h-3" /> CARELESS SLIP FORGIVEN (S{v.currentState} HELD)
            </span>
          )}
          {v.lapseDetected && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 font-mono">
              <ShieldAlert className="w-3 h-3" /> GENUINE LAPSE DETECTED — RESCUE RECOMMENDED
            </span>
          )}
          {v.comebackDetected && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#fbbf24]/20 border border-[#fbbf24]/55 text-[#fef08a] font-mono">
              <Flame className="w-3 h-3" /> KINTSUGI COMEBACK VERIFIED (+{v.comebackMagnitude} STATES)
            </span>
          )}
          <span className="text-[#9aa5ba]">{evaluation.recommendedAction}</span>
        </div>

        {/* 6-State Forward Posterior Bars P(S_t = s | O_{1:t}) */}
        <div className="grid grid-cols-6 gap-2 pt-1">
          {COGNITIVE_STATES.map((st) => {
            const prob = v.posteriorProbs[st.id];
            const pct = Math.round(prob * 100);
            const isMap = v.currentState === st.id;
            return (
              <div
                key={st.id}
                className={`rounded-[7px] border p-2 space-y-1.5 ${
                  isMap
                    ? 'bg-white/[0.06]'
                    : isLight
                      ? 'bg-white border-slate-200'
                      : 'bg-black/40 border-white/[0.07]'
                }`}
                style={isMap ? { borderColor: st.accentHex } : undefined}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span style={{ color: st.accentHex }} className="font-bold">
                    {st.code}
                  </span>
                  <span className="tabular-nums opacity-85">{pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(2, pct)}%`, background: st.accentHex }}
                  />
                </div>
                <div className="text-[9px] opacity-65 truncate">{st.name}</div>
              </div>
            );
          })}
        </div>

        {/* Optimal Viterbi Backtraced Path q_1* -> ... -> q_T* */}
        {v.viterbiPath.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-1 text-[10px] font-mono">
            <span className="inline-flex items-center gap-1 text-[#7c869b] mr-1">
              <Activity className="w-3 h-3" />
              VITERBI MAP PATH q*:
            </span>
            {v.viterbiPath.slice(-16).map((s, idx) => {
              const sm = COGNITIVE_STATES[s];
              return (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="opacity-35">→</span>}
                  <span
                    className="px-1.5 py-0.5 rounded border font-semibold"
                    style={{
                      color: sm.accentHex,
                      borderColor: `${sm.accentHex}55`,
                      background: `${sm.accentHex}16`,
                    }}
                  >
                    S{s}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* Auto-Computed 5-Group Aura 3.0 Breakdown */}
      <div
        className={`rounded-[9px] border p-4 space-y-3 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.09]'
        }`}
      >
        <div className="text-[10px] font-mono uppercase tracking-wider opacity-75">
          Engine-Driven Aura 3.0 Class Outputs (Computed Automatically From Active Evidence × Viterbi × FSRS)
        </div>
        <div className="space-y-2.5">
          {PRESTIGE_RANK_GROUPS.map((group) => (
            <div
              key={group.rank}
              className={`rounded-[8px] border p-2.5 space-y-1.5 ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#060609] border-white/[0.08]'
              }`}
              style={{ borderLeftWidth: 3, borderLeftColor: group.accentHex }}
            >
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span style={{ color: group.accentHex }} className="font-bold">
                  RANK {group.roman} · {group.title.toUpperCase()}
                </span>
                <span className="opacity-60">{group.layerChannel}</span>
              </div>
              <div className="space-y-1.5">
                {group.auraIds.map((id) => {
                  const def = CONDENSED_ESSENCES[id];
                  const m = evaluation.details[id];
                  const spec = AURA2_CLASS_SPECS[id];
                  return (
                    <div
                      key={id}
                      className="rounded-[6px] border border-white/[0.07] bg-white/[0.02] px-2.5 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: def.primaryHex }}
                          />
                          <span className="font-semibold truncate">{def.name}</span>
                          <span className="text-[10px] font-mono opacity-65 truncate hidden sm:inline">
                            {m.formulaSummary}
                          </span>
                        </div>
                        <span
                          className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0"
                          style={
                            m.tier > 0
                              ? { background: `${def.primaryHex}28`, color: def.secondaryHex }
                              : { background: 'rgba(255,255,255,0.06)', color: '#7c869b' }
                          }
                        >
                          {m.tier > 0 ? `T${m.tier}` : 'LOCKED'}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${m.tier === 5 ? 100 : Math.max(2, m.nextTierProgressPct)}%`,
                            background: `linear-gradient(90deg, ${def.primaryHex}, ${def.secondaryHex})`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[9.5px] opacity-65 gap-2">
                        <span className="truncate">Next: {m.nextRequirement}</span>
                        <span className="font-mono shrink-0">
                          +{spec.prestigeWeightPerTier} pts/tier
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
