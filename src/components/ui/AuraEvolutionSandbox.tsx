import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Brain,
  Check,
  Copy,
  Layers,
  Play,
  RotateCcw,
  Shuffle,
  Sliders,
  Sparkles,
  Square,
  Volume2,
  Wand2,
} from 'lucide-react';
import { ALL_KANJI, getKanjiByChar } from '../../data/kanjiCatalog';
import { evaluateKanjiAura2 } from '../../engine/aura2Engine';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  createEmptyTierMap,
  createTierMap,
  DEFAULT_PROTOTYPE_TUNING,
  type EssenceId,
  type EssenceTierMap,
  EVOLUTION_TIERS,
  type EvolutionTier,
  getActiveEssences,
  getMaxTier,
  MULTI_AURA_PRESETS,
  PRESTIGE_RANK_GROUPS,
  type PrototypeCardTuning,
  resolveDominantStackColors,
} from '../../engine/auraEssencePrototype';
import { useColorMode } from '../../engine/colorMode';
import { playAuraUnlockSound, playSound } from '../../engine/soundEngine';
import { type CognitiveObservation } from '../../engine/viterbiCognitiveEngine';
import { type KanjiProgress } from '../../types/kanji';
import { AuraEvolutionCard, buildPerTierWarpCard } from './AuraEvolutionCard';
import GlowingEffect from './GlowingEffect';
import {
  VITERBI_PRESET_JOURNEYS,
  ViterbiAuraLabPanel,
  type ViterbiPresetJourney,
} from './ViterbiAuraLabPanel';
import WarpCarousel from './WarpCarousel';

const STORAGE_KEY = 'kurogane_aura_prototype_v4';

function loadSavedTuning(): PrototypeCardTuning {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_PROTOTYPE_TUNING };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROTOTYPE_TUNING };
    return { ...DEFAULT_PROTOTYPE_TUNING, ...(JSON.parse(raw) as Partial<PrototypeCardTuning>) };
  } catch {
    return { ...DEFAULT_PROTOTYPE_TUNING };
  }
}

function playTierSound(nextTier: EvolutionTier, activeCount: number) {
  if (nextTier === 0) playSound('modalClose');
  else if (nextTier === 1) playSound('kanjiFirstSeen');
  else if (nextTier === 2) playSound('kanjiAcquainted');
  else if (nextTier === 3) playSound('auraTrigger');
  else if (nextTier === 4) playSound('kanjiMastered');
  else playAuraUnlockSound(activeCount >= 2);
}

const MINI_CODEX_SHELF: Array<{
  char: string;
  tag: string;
  tiers: Partial<EssenceTierMap>;
}> = [
  { char: '未', tag: '0 · Hollow', tiers: {} },
  { char: '訪', tag: 'I · Starlight', tiers: { starlight: 5 } },
  { char: '桜', tag: 'I · Sakura', tiers: { sakura: 5 } },
  { char: '線', tag: 'I · Aurora', tiers: { aurora: 5 } },
  { char: '炎', tag: 'II · Solaris', tiers: { solaris: 5 } },
  { char: '敬', tag: 'II · Redshift', tiers: { redshift: 5 } },
  { char: '鉄', tag: 'III · Mercury', tiers: { mercury: 5 } },
  { char: '蝕', tag: 'III · Eclipse', tiers: { eclipse: 5 } },
  { char: '周', tag: 'IV · Quasar', tiers: { quasar: 5 } },
  { char: '極', tag: 'V · Celestial', tiers: { celestial: 5 } },
];

/**
 * Isolated Dev-Only Prototype v4: 10 Cosmic & Physical-Material Auras arranged in 5 Vertical Prestige Ranks.
 * Features zero color overlap, physical 3D tilt, brushed-chrome Mercury specular reflections,
 * black-ceramic 24K Eclipse veins, Aurora curtains, Redshift cinema lens flare, Quasar RGB aberration,
 * Singularity event horizon, and Celestial 3D holographic rainbow foil.
 * Strictly sandbox-only — zero modifications to src/engine/auras.ts or player saves.
 */
export const AuraEvolutionSandbox: React.FC = () => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [char, setChar] = useState<string>('極');
  const [controlMode, setControlMode] = useState<'viterbi' | 'manual'>('viterbi');
  const [tiers, setTiers] = useState<EssenceTierMap>(() =>
    createTierMap({ celestial: 5 })
  );
  const simBaseTsRef = useRef<number>(Date.now() - 160 * 86_400_000);
  const [simObservations, setSimObservations] = useState<CognitiveObservation[]>(() => {
    const defJourney = VITERBI_PRESET_JOURNEYS.find((j) => j.id === 'sovereign_celestial')!;
    return defJourney.build(simBaseTsRef.current).observations;
  });
  const [simDayOffset, setSimDayOffset] = useState<number>(160);
  const [inspectingLiveProgress, setInspectingLiveProgress] = useState<KanjiProgress | null>(null);
  const [viewMode, setViewMode] = useState<'hero' | 'warp_ring'>('hero');
  const [warpTierIdx, setWarpTierIdx] = useState<EvolutionTier>(5);
  const [tuning, setTuning] = useState<PrototypeCardTuning>(() => loadSavedTuning());
  const [upgradeBurstKey, setUpgradeBurstKey] = useState(0);
  const [autoRunning, setAutoRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const timersRef = useRef<number[]>([]);

  const viterbiEvaluation = useMemo(
    () =>
      evaluateKanjiAura2({
        char: char || '極',
        progress: inspectingLiveProgress ?? undefined,
        observations: inspectingLiveProgress ? undefined : simObservations,
        nowMs: inspectingLiveProgress
          ? Date.now()
          : simBaseTsRef.current + simDayOffset * 86_400_000,
      }),
    [char, inspectingLiveProgress, simObservations, simDayOffset]
  );

  const effectiveTiers = controlMode === 'viterbi' ? viterbiEvaluation.tiers : tiers;

  const handleAppendObservation = (obs: Omit<CognitiveObservation, 'timestamp'>) => {
    setInspectingLiveProgress(null);
    const nextDay = simDayOffset + 0.05;
    const nextObs: CognitiveObservation = {
      ...obs,
      timestamp: Math.round(simBaseTsRef.current + nextDay * 86_400_000),
    };
    setSimDayOffset(nextDay);
    setSimObservations((prev) => [...prev, nextObs]);
    if (obs.correct && !obs.lost) {
      setUpgradeBurstKey((k) => k + 1);
    }
  };

  const handleAdvanceDays = (days: number) => {
    setInspectingLiveProgress(null);
    setSimDayOffset((d) => Number((d + days).toFixed(2)));
  };

  const handleLoadJourney = (journey: ViterbiPresetJourney) => {
    setInspectingLiveProgress(null);
    const base = Date.now() - 180 * 86_400_000;
    simBaseTsRef.current = base;
    const built = journey.build(base);
    setChar(journey.char);
    setSimObservations(built.observations);
    setSimDayOffset(built.nowOffsetDays);
    setUpgradeBurstKey((k) => k + 1);
  };

  const handleResetSim = () => {
    setInspectingLiveProgress(null);
    simBaseTsRef.current = Date.now();
    setSimObservations([]);
    setSimDayOffset(0);
  };

  const handleInspectLiveKanji = (kanjiChar: string, progress: KanjiProgress | null) => {
    setChar(kanjiChar);
    setInspectingLiveProgress(progress);
    if (progress) setUpgradeBurstKey((k) => k + 1);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tuning));
    } catch {
      // ignore storage errors
    }
  }, [tuning]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const clearAutoTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setAutoRunning(false);
  };

  const catalogEntry = useMemo(() => getKanjiByChar(char[0] || ''), [char]);
  const meaning = catalogEntry?.allMeanings[0] ?? catalogEntry?.meaning ?? 'Custom Kanji';
  const reading = catalogEntry ? catalogEntry.kun[0] || catalogEntry.on[0] || '' : '';

  const activeList = useMemo(
    () =>
      getActiveEssences(effectiveTiers).sort((a, b) => {
        if (b.tier !== a.tier) return b.tier - a.tier;
        return CONDENSED_ESSENCES[b.id].rank - CONDENSED_ESSENCES[a.id].rank;
      }),
    [effectiveTiers]
  );
  const peakTier = getMaxTier(effectiveTiers);
  const peakRank = useMemo(() => {
    let maxR = 0;
    for (const item of activeList) {
      const r = CONDENSED_ESSENCES[item.id].rank;
      if (r > maxR) maxR = r;
    }
    return maxR;
  }, [activeList]);
  const peakRankGroup = useMemo(
    () => PRESTIGE_RANK_GROUPS.find((g) => g.rank === peakRank) ?? null,
    [peakRank]
  );
  const tierMeta = EVOLUTION_TIERS[peakTier];
  const domCols = resolveDominantStackColors(effectiveTiers);

  const setAuraTier = (id: EssenceId, nextTier: EvolutionTier) => {
    clearAutoTimers();
    const prevTier = tiers[id];
    const nextMap: EssenceTierMap = { ...tiers, [id]: nextTier };
    setTiers(nextMap);
    if (nextTier > prevTier) {
      setUpgradeBurstKey((k) => k + 1);
    }
    if (tuning.soundEnabled) {
      playTierSound(nextTier, getActiveEssences(nextMap).length);
    }
  };

  const handleGlobalStep = (delta: 1 | -1) => {
    clearAutoTimers();
    const active = getActiveEssences(tiers);
    if (active.length === 0 && delta > 0) {
      setAuraTier('mercury', 1);
      return;
    }
    let upgraded = false;
    const nextMap = { ...tiers };
    for (const item of active) {
      const nextVal = Math.max(0, Math.min(5, item.tier + delta)) as EvolutionTier;
      if (nextVal > item.tier) upgraded = true;
      nextMap[item.id] = nextVal;
    }
    setTiers(nextMap);
    if (upgraded || (delta > 0 && peakTier === 5)) {
      setUpgradeBurstKey((k) => k + 1);
    }
    if (tuning.soundEnabled) {
      playTierSound(getMaxTier(nextMap), getActiveEssences(nextMap).length);
    }
  };

  const handleRunFullJourney = () => {
    clearAutoTimers();
    setAutoRunning(true);
    setViewMode('hero');
    const targetIds: EssenceId[] =
      activeList.length > 0 ? activeList.map((x) => x.id) : ['mercury', 'redshift'];
    const targetCap: Partial<EssenceTierMap> = {};
    for (const id of targetIds) {
      targetCap[id] = tiers[id] > 0 ? tiers[id] : 5;
    }
    setTiers(createEmptyTierMap());
    const steps: EvolutionTier[] = [1, 2, 3, 4, 5];
    steps.forEach((stepLvl, idx) => {
      const tid = window.setTimeout(() => {
        const nextMap = createEmptyTierMap();
        for (const id of targetIds) {
          const cap = targetCap[id] ?? 5;
          nextMap[id] = Math.min(cap, stepLvl) as EvolutionTier;
        }
        setTiers(nextMap);
        setUpgradeBurstKey((k) => k + 1);
        if (tuning.soundEnabled) playTierSound(stepLvl, targetIds.length);
        if (stepLvl === 5) setAutoRunning(false);
      }, (idx + 1) * 1150);
      timersRef.current.push(tid);
    });
  };

  const handleRandomMix = () => {
    clearAutoTimers();
    const pickCount = 2 + Math.floor(Math.random() * 2);
    const shuffled = [...CONDENSED_ESSENCE_ORDER]
      .sort(() => Math.random() - 0.5)
      .slice(0, pickCount);
    const nextMap = createEmptyTierMap();
    shuffled.forEach((id, idx) => {
      nextMap[id] = (
        idx === 0 ? 4 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 3)
      ) as EvolutionTier;
    });
    const randomKanji = ALL_KANJI[Math.floor(Math.random() * ALL_KANJI.length)];
    if (randomKanji) setChar(randomKanji.char);
    setTiers(nextMap);
    setUpgradeBurstKey((k) => k + 1);
    if (tuning.soundEnabled) playAuraUnlockSound(true);
  };

  const handleRandomKanji = () => {
    const pick = ALL_KANJI[Math.floor(Math.random() * ALL_KANJI.length)];
    if (pick) {
      setChar(pick.char);
      if (tuning.soundEnabled) playSound('choiceSelect');
    }
  };

  const updateTuning = (patch: Partial<PrototypeCardTuning>) => {
    setTuning((prev) => ({ ...prev, ...patch }));
  };

  const warpCardsAllTiers = useMemo(
    () =>
      ([0, 1, 2, 3, 4, 5] as EvolutionTier[]).map((t) =>
        buildPerTierWarpCard({
          char: char || '鉄',
          meaning,
          reading,
          tiers: effectiveTiers,
          previewTier: t,
          tuning,
        })
      ),
    [char, meaning, reading, effectiveTiers, tuning]
  );

  const handleCopyJson = () => {
    navigator.clipboard
      ?.writeText(
        JSON.stringify(
          {
            char,
            controlMode,
            tiers: effectiveTiers,
            viterbi: controlMode === 'viterbi' ? viterbiEvaluation.viterbi : undefined,
            tuning,
          },
          null,
          2
        )
      )
      .catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      data-testid="dev-aura-evolution-sandbox"
      className={`relative rounded-[8px] border p-5 sm:p-6 space-y-5 ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#08080a] border-white/[0.10] text-white'
      }`}
    >
      <GlowingEffect targetId="dev-aura-evolution" targetLabel="Aura 2.0 Vertical Prestige Studio" />

      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${
          isLight ? 'border-slate-200' : 'border-white/[0.08]'
        }`}
      >
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#e2e8f0]">
            <Wand2 className="w-3.5 h-3.5 text-[#38bdf8]" />
            Isolated Prototype v4 (Sandbox Only) · 5 Vertical Prestige Ranks · 10 Cosmic &amp; Physical Auras
          </div>
          <h3 className="text-sm sm:text-base font-semibold mt-0.5">
            Aura 2.0 Prestige Studio · Reflective Mercury Metal · Black-Gold Eclipse · 3D Holo Foil
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Control Driver Switch: Viterbi HMM Engine vs Manual Mixer */}
          <div
            className={`inline-flex items-center rounded-[7px] border p-0.5 text-xs ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-black border-white/[0.12]'
            }`}
          >
            <button
              type="button"
              data-sfx="custom"
              data-testid="aura-mode-viterbi"
              onClick={() => {
                playSound('uiClick');
                setControlMode('viterbi');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] cursor-pointer transition-colors ${
                controlMode === 'viterbi'
                  ? 'bg-[#38bdf8] text-black font-semibold'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              Viterbi Engine Sim
            </button>
            <button
              type="button"
              data-sfx="custom"
              data-testid="aura-mode-manual"
              onClick={() => {
                playSound('uiClick');
                setControlMode('manual');
              }}
              className={`px-2.5 py-1 rounded-[5px] cursor-pointer transition-colors ${
                controlMode === 'manual'
                  ? isLight
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'bg-white text-black font-semibold'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              Manual Mixer
            </button>
          </div>

          <div
            className={`inline-flex items-center rounded-[7px] border p-0.5 text-xs ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-black border-white/[0.12]'
            }`}
          >
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                playSound('uiClick');
                setViewMode('hero');
              }}
              className={`px-2.5 py-1 rounded-[5px] cursor-pointer transition-colors ${
                viewMode === 'hero'
                  ? isLight
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'bg-white text-black font-semibold'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              Hero Card
            </button>
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                playSound('uiClick');
                setViewMode('warp_ring');
              }}
              className={`px-2.5 py-1 rounded-[5px] cursor-pointer transition-colors ${
                viewMode === 'warp_ring'
                  ? isLight
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'bg-white text-black font-semibold'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              3D Warp Ring
            </button>
          </div>

          <button
            type="button"
            data-sfx="custom"
            onClick={handleCopyJson}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border text-xs cursor-pointer ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                : 'bg-white/[0.05] hover:bg-white/[0.10] border-white/[0.12] text-[#e4e4e7]'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'JSON'}
          </button>

          <button
            type="button"
            data-sfx="custom"
            onClick={() => {
              playSound('uiClick');
              setTuning({ ...DEFAULT_PROTOTYPE_TUNING });
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border text-xs cursor-pointer ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.08] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Sliders
          </button>
        </div>
      </div>

      {/* Main Split: Sticky Hero Card (Left) & Vertical 5-Rank Prestige Mixer + Sliders (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT STAGE (sticky on desktop so card stays visible while scrolling Ranks I -> V!) */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 flex flex-col items-center gap-4">
          {viewMode === 'hero' ? (
            <div className="w-full rounded-[12px] border border-white/[0.10] bg-[#040406] px-6 py-7 flex flex-col items-center justify-center relative overflow-hidden">
              {peakTier > 0 && (
                <>
                  <div
                    className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 w-56 h-5 rounded-full blur-xl transition-all duration-700"
                    style={{
                      background: `radial-gradient(ellipse at center, #ffffff, ${domCols.primaryHex} 55%, transparent 100%)`,
                      opacity: Math.min(0.9, 0.24 + peakTier * 0.13 * tuning.vibrancy),
                    }}
                  />
                  <div
                    className="pointer-events-none absolute bottom-32 left-1/2 -translate-x-1/2 w-56 h-5 rounded-full blur-xl transition-all duration-700"
                    style={{
                      background: `radial-gradient(ellipse at center, #ffffff, ${domCols.secondaryHex} 55%, transparent 100%)`,
                      opacity: Math.min(0.84, 0.18 + peakTier * 0.12 * tuning.vibrancy),
                    }}
                  />
                </>
              )}

              <AuraEvolutionCard
                char={char || '極'}
                meaning={meaning}
                reading={reading}
                tiers={effectiveTiers}
                tuning={tuning}
                upgradeBurstKey={upgradeBurstKey}
                width={276}
                height={346}
                onClick={() => {
                  if (controlMode === 'viterbi') {
                    handleAppendObservation({
                      mode: 'mode1',
                      correct: true,
                      wrongAttempts: 0,
                      lost: false,
                      usedHint: false,
                      paceRatio: 0.72,
                      choiceCount: 12,
                    });
                    if (tuning.soundEnabled) playSound('correct');
                  } else {
                    handleGlobalStep(1);
                  }
                }}
              />

              <p className="mt-3 text-[10.5px] font-mono text-[#7c869b] text-center">
                {tuning.tilt3D
                  ? 'Move cursor across card for 3D tilt & metallic reflection · Click to +1'
                  : '3D Tilt paused · Click card to step active Auras +1'}
              </p>

              {/* Live Active Recipe Readout */}
              <div className="mt-3 w-full rounded-[8px] border border-white/[0.08] bg-white/[0.02] p-3 text-left space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="px-2 py-0.5 rounded-full border text-[10px] font-semibold"
                      style={{
                        borderColor:
                          peakTier === 0 ? 'rgba(255,255,255,0.22)' : `${domCols.primaryHex}88`,
                        color: peakTier === 0 ? '#a1a1aa' : domCols.secondaryHex,
                        background:
                          peakTier === 0 ? 'rgba(255,255,255,0.04)' : `${domCols.primaryHex}1c`,
                      }}
                    >
                      PEAK T{peakTier} · {tierMeta.name.toUpperCase()}
                    </span>
                    {peakRankGroup && (
                      <span
                        className="px-2 py-0.5 rounded-full border text-[10px] font-semibold"
                        style={{
                          borderColor: `${peakRankGroup.accentHex}70`,
                          color: peakRankGroup.accentHex,
                          background: `${peakRankGroup.accentHex}16`,
                        }}
                      >
                        RANK {peakRankGroup.roman}
                      </span>
                    )}
                  </div>
                  <span className="text-[#9aa5ba]">{activeList.length} / 10 Active</span>
                </div>

                <div className="text-[11px] text-[#e4e4e7] leading-snug">
                  <span className="text-[#7c869b] font-mono text-[10px] mr-1.5">STACK:</span>
                  {activeList.length === 0
                    ? 'Empty Vessel (All Auras at T0 · Hollow White Kanji)'
                    : activeList
                        .map(
                          (x) =>
                            `${CONDENSED_ESSENCES[x.id].name} T${x.tier}`
                        )
                        .join(' + ')}
                </div>

                <div className="text-[11px] text-[#a1a1aa] leading-snug">
                  <span className="text-[#7c869b] font-mono text-[10px] mr-1.5">MATERIAL/FX:</span>
                  {activeList.length === 0
                    ? 'Contour Only'
                    : activeList.map((x) => CONDENSED_ESSENCES[x.id].signatureFxName).join(' · ')}
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full rounded-[12px] border border-white/[0.10] bg-[#050508] overflow-hidden">
              <WarpCarousel
                cards={warpCardsAllTiers}
                index={warpTierIdx}
                onIndexChange={(idx) => {
                  setWarpTierIdx((idx % 6) as EvolutionTier);
                  if (tuning.soundEnabled) playSound('choiceSelect');
                }}
                autoplay={false}
                warp={1}
                step={1}
                background="#050508"
                ariaLabel="6-Tier Multi-Aura Warp Ring"
                style={{ minHeight: 420, height: 420, aspectRatio: 'auto' }}
              />
              <div className="px-4 py-2.5 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-[#a1a1aa]">
                <span>Warp Preview Tier {warpTierIdx}</span>
                <span>{activeList.length} Auras Active</span>
              </div>
            </div>
          )}

          {/* Global Convenience Controls + Kanji Picker */}
          <div
            className={`w-full rounded-[9px] border p-3.5 space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.09]'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-sfx="custom"
                onClick={() => handleGlobalStep(1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] text-xs font-semibold cursor-pointer shadow-sm"
                style={{
                  background: `linear-gradient(135deg, ${domCols.primaryHex}, ${domCols.secondaryHex})`,
                  color: '#050508',
                }}
              >
                <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" />
                All Active +1
              </button>

              <button
                type="button"
                data-sfx="custom"
                onClick={() => handleGlobalStep(-1)}
                disabled={peakTier === 0}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] border text-xs cursor-pointer disabled:opacity-40 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800'
                    : 'bg-white/[0.05] hover:bg-white/[0.10] border-white/[0.12] text-[#e4e4e7]'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
                -1
              </button>

              <button
                type="button"
                data-sfx="custom"
                onClick={autoRunning ? clearAutoTimers : handleRunFullJourney}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] border text-xs font-semibold cursor-pointer ${
                  autoRunning
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                    : 'bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border-[#38bdf8]/40 text-[#bae6fd]'
                }`}
              >
                {autoRunning ? (
                  <Square className="w-3 h-3 fill-current" />
                ) : (
                  <Play className="w-3 h-3 fill-current" />
                )}
                {autoRunning ? 'Stop' : 'Animate 0→5'}
              </button>

              <button
                type="button"
                data-sfx="custom"
                onClick={handleRandomMix}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] border border-[#c084fc]/40 bg-[#c084fc]/15 hover:bg-[#c084fc]/25 text-xs font-semibold text-[#e9d5ff] cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Surprise Mix
              </button>
            </div>

            {/* Kanji Row */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/[0.06]">
              <span className="font-mono text-[10px] uppercase tracking-wider opacity-65">
                Kanji:
              </span>
              <input
                type="text"
                value={char}
                onChange={(e) => setChar(e.target.value.slice(0, 2))}
                placeholder="鉄"
                className={`w-12 px-1.5 py-1 rounded-[6px] border text-center text-sm font-[var(--font-jp)] font-semibold focus:outline-none ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900'
                    : 'bg-black border-white/[0.16] text-white'
                }`}
              />
              <button
                type="button"
                data-sfx="custom"
                onClick={handleRandomKanji}
                className={`px-2 py-1 rounded-[6px] border text-[11px] cursor-pointer ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800'
                    : 'bg-white/[0.05] hover:bg-white/[0.10] border-white/[0.12] text-[#e4e4e7]'
                }`}
              >
                Random
              </button>
              {['鉄', '蝕', '敬', '線', '周', '桜', '極'].map((presetCh) => (
                <button
                  key={presetCh}
                  type="button"
                  data-sfx="custom"
                  onClick={() => {
                    setChar(presetCh);
                    if (tuning.soundEnabled) playSound('choiceSelect');
                  }}
                  className={`w-7 h-7 rounded-[6px] border font-[var(--font-jp)] text-xs cursor-pointer ${
                    char === presetCh
                      ? 'bg-white/20 border-white/50 text-white font-semibold'
                      : isLight
                        ? 'bg-white border-slate-200 text-slate-700'
                        : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  {presetCh}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT CONTROLS: VITERBI ENGINE LAB OR MANUAL 5-RANK PRESTIGE MIXER + 12 SLIDERS */}
        <div className="lg:col-span-7 space-y-4">
          {controlMode === 'viterbi' ? (
            <ViterbiAuraLabPanel
              evaluation={viterbiEvaluation}
              observations={simObservations}
              simDayOffset={simDayOffset}
              inspectingLiveProgress={inspectingLiveProgress}
              soundEnabled={tuning.soundEnabled}
              onAppendObservation={handleAppendObservation}
              onAdvanceDays={handleAdvanceDays}
              onLoadJourney={handleLoadJourney}
              onResetSim={handleResetSim}
              onInspectLiveKanji={handleInspectLiveKanji}
            />
          ) : (
            <>
          {/* Quick Presets */}
          <div
            className={`rounded-[9px] border p-3.5 flex flex-wrap items-center gap-1.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.09]'
            }`}
          >
            <span className="text-[10px] font-mono uppercase tracking-wider opacity-60 mr-1">
              SHOWCASE:
            </span>
            {MULTI_AURA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-sfx="custom"
                data-testid={`aura-preset-${preset.id}`}
                onClick={() => {
                  clearAutoTimers();
                  setChar(preset.char);
                  const nextMap = createTierMap(preset.tiers);
                  setTiers(nextMap);
                  if (getMaxTier(nextMap) > 0) setUpgradeBurstKey((k) => k + 1);
                  if (tuning.soundEnabled) {
                    playTierSound(getMaxTier(nextMap), getActiveEssences(nextMap).length);
                  }
                }}
                className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                    : 'bg-white/[0.04] hover:bg-white/[0.11] border-white/[0.10] text-[#e4e4e7]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* VERTICAL 5-RANK PRESTIGE HIERARCHY — INDEPENDENT 0..5 TIERS PER AURA */}
          <div
            data-testid="aura-vertical-rank-list"
            className={`rounded-[9px] border p-4 space-y-4 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.09]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span className="text-[10px] font-mono uppercase tracking-wider opacity-80">
                  Vertical Prestige Hierarchy (Rank I → Rank V · Individual 0–5 Tiers)
                </span>
              </div>
              <button
                type="button"
                data-sfx="custom"
                onClick={() => {
                  clearAutoTimers();
                  setTiers(createEmptyTierMap());
                  if (tuning.soundEnabled) playSound('modalClose');
                }}
                className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.12] text-[10px] font-mono text-[#a1a1aa] hover:text-white cursor-pointer"
              >
                Clear All to T0
              </button>
            </div>

            <div className="space-y-3.5">
              {PRESTIGE_RANK_GROUPS.map((group) => (
                <div
                  key={group.rank}
                  data-testid={`aura-rank-group-${group.rank}`}
                  className={`rounded-[9px] border p-3 space-y-2 ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#060609] border-white/[0.08]'
                  }`}
                  style={{
                    borderLeftWidth: 3,
                    borderLeftColor: group.accentHex,
                  }}
                >
                  {/* Rank Header + Dedicated Chroma Channel Badge (anti-diminishing-returns!) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/[0.06]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider"
                        style={{
                          background: `${group.accentHex}20`,
                          color: group.accentHex,
                          border: `1px solid ${group.accentHex}55`,
                        }}
                      >
                        RANK {group.roman}
                      </span>
                      <span className="text-xs font-semibold">{group.title}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.09] text-[9px] font-mono tracking-wider text-[#cbd5e1]">
                        {group.layerChannel}
                      </span>
                    </div>
                    <span className="text-[10px] opacity-65">{group.subtitle}</span>
                  </div>

                  {/* Auras inside this Rank stacked cleanly */}
                  <div className="space-y-2">
                    {group.auraIds.map((id) => {
                      const def = CONDENSED_ESSENCES[id];
                      const cur = tiers[id];
                      const active = cur > 0;
                      return (
                        <div
                          key={id}
                          className={`rounded-[8px] border p-2.5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                            active
                              ? 'shadow-sm'
                              : isLight
                                ? 'bg-slate-50 border-slate-200 opacity-85'
                                : 'bg-white/[0.02] border-white/[0.07] opacity-80 hover:opacity-100'
                          }`}
                          style={
                            active
                              ? {
                                  borderColor: `${def.primaryHex}aa`,
                                  background: `${def.primaryHex}16`,
                                }
                              : undefined
                          }
                        >
                          {/* Aura Identity + Signature Material/FX */}
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className="w-4 h-4 rounded-full mt-0.5 shrink-0 border border-white/35"
                              style={{
                                background:
                                  id === 'celestial'
                                    ? 'conic-gradient(from 0deg, #38bdf8, #a855f7, #f43f5e, #fbbf24, #34d399, #38bdf8)'
                                    : id === 'eclipse'
                                      ? 'radial-gradient(circle, #050507 42%, #f59e0b 75%, #fde047 100%)'
                                      : `linear-gradient(135deg, ${def.primaryHex}, ${def.secondaryHex})`,
                                boxShadow: active ? `0 0 11px ${def.primaryHex}` : undefined,
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold">{def.name}</span>
                                <span className="font-[var(--font-jp)] text-[11px] opacity-70">
                                  {def.jpName}
                                </span>
                                <span
                                  className="text-[9.5px] font-mono px-1.5 py-0.2 rounded border opacity-90"
                                  style={{
                                    borderColor: `${def.primaryHex}45`,
                                    color: def.secondaryHex,
                                    background: `${def.primaryHex}12`,
                                  }}
                                >
                                  {def.colorTag}
                                </span>
                              </div>
                              <div className="text-[10.5px] opacity-80 leading-snug mt-0.5">
                                <span className="font-medium text-white/90">
                                  {def.signatureFxName}
                                </span>{' '}
                                <span className="opacity-65">· {def.earnConcept}</span>
                              </div>
                            </div>
                          </div>

                          {/* Independent 0 · T1 · T2 · T3 · T4 · T5 Buttons */}
                          <div className="flex items-center gap-1 shrink-0">
                            {([0, 1, 2, 3, 4, 5] as EvolutionTier[]).map((lvl) => {
                              const selected = cur === lvl;
                              return (
                                <button
                                  key={lvl}
                                  type="button"
                                  data-sfx="custom"
                                  data-testid={`aura-${id}-t${lvl}`}
                                  onClick={() => setAuraTier(id, lvl)}
                                  className={`w-8 py-1 rounded-[5px] border text-[10px] font-mono cursor-pointer transition-all ${
                                    selected
                                      ? lvl === 0
                                        ? isLight
                                          ? 'bg-slate-800 border-slate-800 text-white font-bold'
                                          : 'bg-white/20 border-white/45 text-white font-bold'
                                        : 'font-bold text-black'
                                      : isLight
                                        ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-200'
                                        : 'bg-black/50 border-white/[0.09] text-[#8994a9] hover:text-white hover:border-white/25'
                                  }`}
                                  style={
                                    selected && lvl > 0
                                      ? {
                                          background: `linear-gradient(135deg, ${def.primaryHex}, ${def.secondaryHex})`,
                                          borderColor: def.secondaryHex,
                                        }
                                      : undefined
                                  }
                                >
                                  {lvl === 0 ? '0' : `T${lvl}`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
            </>
          )}

          {/* 12 LIVE MATERIAL, OPTICAL & LAYER TUNING SLIDERS */}
          <div
            className={`rounded-[9px] border p-4 space-y-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.09]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider opacity-65">
                <Sliders className="w-3 h-3" />
                Material Reflection &amp; Optical FX Sliders (Auto-Saved)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-sfx="custom"
                  data-testid="aura-toggle-tilt3d"
                  onClick={() => updateTuning({ tilt3D: !tuning.tilt3D })}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border font-mono text-[10px] cursor-pointer ${
                    tuning.tilt3D
                      ? 'bg-[#e2e8f0]/15 border-[#e2e8f0]/50 text-white font-semibold'
                      : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  3D Tilt: {tuning.tilt3D ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => updateTuning({ minimalCard: !tuning.minimalCard })}
                  className={`px-2 py-0.5 rounded-[5px] border font-mono text-[10px] cursor-pointer ${
                    tuning.minimalCard
                      ? 'bg-[#38bdf8]/15 border-[#38bdf8]/45 text-[#38bdf8] font-semibold'
                      : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
                  }`}
                >
                  Minimal: {tuning.minimalCard ? 'ON' : 'INFO'}
                </button>
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => updateTuning({ soundEnabled: !tuning.soundEnabled })}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border font-mono text-[10px] cursor-pointer ${
                    tuning.soundEnabled
                      ? 'bg-[#34d399]/15 border-[#34d399]/45 text-[#34d399] font-semibold'
                      : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
                  }`}
                >
                  <Volume2 className="w-3 h-3" />
                  SFX
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
              {(
                [
                  {
                    key: 'metallicReflection',
                    label: 'Metallic & Holo Reflection (Mercury/Eclipse/Celestial)',
                    value: tuning.metallicReflection,
                    min: 0,
                    max: 1.8,
                    step: 0.05,
                    display: `${Math.round(tuning.metallicReflection * 100)}%`,
                  },
                  {
                    key: 'vibrancy',
                    label: 'Mesh Color Vibrancy',
                    value: tuning.vibrancy,
                    min: 0.2,
                    max: 1.6,
                    step: 0.05,
                    display: `${Math.round(tuning.vibrancy * 100)}%`,
                  },
                  {
                    key: 'blendSpread',
                    label: 'Multi-Aura Blend Spread',
                    value: tuning.blendSpread,
                    min: 0,
                    max: 1,
                    step: 0.05,
                    display: `${Math.round(tuning.blendSpread * 100)}%`,
                  },
                  {
                    key: 'neonGlow',
                    label: 'Kanji Neon Glow',
                    value: tuning.neonGlow,
                    min: 0,
                    max: 1.8,
                    step: 0.05,
                    display: `${Math.round(tuning.neonGlow * 100)}%`,
                  },
                  {
                    key: 'lensFlareIntensity',
                    label: 'Lens Flare & Solar Corona (Redshift/Solaris)',
                    value: tuning.lensFlareIntensity,
                    min: 0,
                    max: 1.8,
                    step: 0.05,
                    display: `${Math.round(tuning.lensFlareIntensity * 100)}%`,
                  },
                  {
                    key: 'chromaticAberration',
                    label: 'RGB Chromatic Aberration (Quasar)',
                    value: tuning.chromaticAberration,
                    min: 0,
                    max: 1.8,
                    step: 0.05,
                    display: `${Math.round(tuning.chromaticAberration * 100)}%`,
                  },
                  {
                    key: 'rainbowSpeed',
                    label: 'Spectral Rainbow Speed (Celestial)',
                    value: tuning.rainbowSpeed,
                    min: 0,
                    max: 2.5,
                    step: 0.1,
                    display: `${tuning.rainbowSpeed.toFixed(1)}×`,
                  },
                  {
                    key: 'voidContrast',
                    label: 'Event-Horizon & Eclipse Core Depth',
                    value: tuning.voidContrast,
                    min: 0,
                    max: 1,
                    step: 0.05,
                    display: `${Math.round(tuning.voidContrast * 100)}%`,
                  },
                  {
                    key: 'foilAndMotes',
                    label: 'Aurora Curtains, Petals & Motes',
                    value: tuning.foilAndMotes,
                    min: 0,
                    max: 1.5,
                    step: 0.05,
                    display: `${Math.round(tuning.foilAndMotes * 100)}%`,
                  },
                  {
                    key: 'contourOpacity',
                    label: 'Card Contour Outline',
                    value: tuning.contourOpacity,
                    min: 0,
                    max: 1,
                    step: 0.05,
                    display: `${Math.round(tuning.contourOpacity * 100)}%`,
                  },
                  {
                    key: 'hollowStroke',
                    label: 'Tier 0 Hollow Kanji Stroke',
                    value: tuning.hollowStroke,
                    min: 0.8,
                    max: 3.2,
                    step: 0.1,
                    display: `${tuning.hollowStroke.toFixed(1)}px`,
                  },
                  {
                    key: 'breathSpeed',
                    label: 'Living Gradient Drift',
                    value: tuning.breathSpeed,
                    min: 0,
                    max: 2.5,
                    step: 0.1,
                    display: `${tuning.breathSpeed.toFixed(1)}×`,
                  },
                ] as const
              ).map((s) => (
                <label key={s.key} className="block space-y-1">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <span className="truncate">{s.label}</span>
                    <span
                      className="font-mono tabular-nums shrink-0"
                      style={{ color: domCols.primaryHex }}
                    >
                      {s.display}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={s.value}
                    onChange={(e) => updateTuning({ [s.key]: Number(e.target.value) })}
                    className="w-full accent-[#38bdf8] h-1.5 rounded-lg cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 10-CARD PRESTIGE CODEX SHELF PREVIEW */}
      <div
        className={`rounded-[10px] border p-4 space-y-3 ${
          isLight ? 'bg-slate-950 border-slate-800 text-white' : 'bg-[#040406] border-white/[0.09]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#38bdf8]">
            <Sparkles className="w-3.5 h-3.5" />
            Vertical Prestige Codex Shelf (Rank I → Rank V) · Click Any Card to Inspect &amp; Mix
          </div>
          <span className="text-[10px] font-mono text-[#7c869b]">
            Hollow → Starlight · Sakura · Aurora → Solaris · Redshift → Mercury · Eclipse → Quasar → Celestial
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5 justify-items-center">
          {MINI_CODEX_SHELF.map((card) => (
            <div key={card.char + card.tag} className="flex flex-col items-center gap-1.5">
              <AuraEvolutionCard
                char={card.char}
                tiers={createTierMap(card.tiers)}
                tuning={tuning}
                width={84}
                height={106}
                compact
                onClick={() => {
                  clearAutoTimers();
                  setChar(card.char);
                  const nextMap = createTierMap(card.tiers);
                  setTiers(nextMap);
                  if (getMaxTier(nextMap) > 0) setUpgradeBurstKey((k) => k + 1);
                  if (tuning.soundEnabled) playSound('choiceSelect');
                }}
              />
              <span className="text-[9.5px] font-mono text-[#9aa5ba] text-center">{card.tag}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
