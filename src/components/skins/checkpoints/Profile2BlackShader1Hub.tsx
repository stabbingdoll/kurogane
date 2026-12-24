import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Compass,
  Copy,
  Download,
  Flame,
  Layers,
  Lock,
  PenTool,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { ALL_STARTER_WORDS } from '../../../data/characterWorlds/characterWorlds';
import { ALL_KANJI, KANJI_BY_STAGE, STAGE_METADATA, STAGE_ORDER } from '../../../data/kanjiCatalog';
import { LEXICON_TOTAL_COUNT } from '../../../data/lexiconIndex';
import { ALL_AURA_TYPES, evaluateKanjiAuras } from '../../../engine/auras';
import { getMasteryRank } from '../../../engine/masteryXp';
import { getEligibleMode25Memories } from '../../../engine/mode2SmartEngine';
import { getStrugglingKanji } from '../../../engine/scheduler';
import {
  isKanjiAcquainted,
  isKanjiMode3Eligible,
  SPECIALIZED_UNLOCK_THRESHOLD,
} from '../../../engine/scoring';
import { UiSkinId } from '../../../engine/uiSkin';
import { GameMode, PlayerSaveData, StageNumber } from '../../../types/kanji';
import { Mode2WorkspaceTab } from '../../Mode2Workspace';
import { SkinSwitcherBar } from '../../SkinSwitcherBar';
import {
  DEFAULT_SHADER_TUNING,
  SHADER_TUNING_PRESETS,
  ShaderAnimation,
  ShaderTuningParams,
} from '../../ui/ShaderAnimation';

interface Profile2BlackShader1HubProps {
  save: PlayerSaveData;
  selectedStage: StageNumber;
  onSelectStage: (stage: StageNumber) => void;
  onStartMode: (stage: StageNumber, mode: GameMode, roundCount: number) => void;
  onOpenMode2Workspace: (initialTab: Mode2WorkspaceTab) => void;
  onStartSpecialized: () => void;
  onOpenCodex: () => void;
  onOpenAuraShowcase: () => void;
  onExportSave: () => void;
  onImportSave: (jsonText: string) => boolean;
  onResetProgress: () => void;
  activeSkin: UiSkinId;
  onSelectSkin: (skin: UiSkinId) => void;
}

const ROUNDS_STORAGE_KEY = 'kurogane_stage_rounds_v1';
const SHADER_TUNING_STORAGE_KEY = 'kurogane_profile2_bs1_shader_tuning_v1';

function loadSavedShaderTuning(): ShaderTuningParams {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_SHADER_TUNING;
    const raw = window.localStorage.getItem(SHADER_TUNING_STORAGE_KEY);
    if (!raw) return DEFAULT_SHADER_TUNING;
    const parsed = JSON.parse(raw) as Partial<ShaderTuningParams>;
    return {
      zoom: Number.isFinite(parsed.zoom) ? Number(parsed.zoom) : DEFAULT_SHADER_TUNING.zoom,
      cellSize: Number.isFinite(parsed.cellSize) ? Number(parsed.cellSize) : DEFAULT_SHADER_TUNING.cellSize,
      speed: Number.isFinite(parsed.speed) ? Number(parsed.speed) : DEFAULT_SHADER_TUNING.speed,
      brightness: Number.isFinite(parsed.brightness) ? Number(parsed.brightness) : DEFAULT_SHADER_TUNING.brightness,
      lineWidth: Number.isFinite(parsed.lineWidth) ? Number(parsed.lineWidth) : DEFAULT_SHADER_TUNING.lineWidth,
      chromaSplit: Number.isFinite(parsed.chromaSplit) ? Number(parsed.chromaSplit) : DEFAULT_SHADER_TUNING.chromaSplit,
      colorR: Number.isFinite(parsed.colorR) ? Number(parsed.colorR) : DEFAULT_SHADER_TUNING.colorR,
      colorG: Number.isFinite(parsed.colorG) ? Number(parsed.colorG) : DEFAULT_SHADER_TUNING.colorG,
      colorB: Number.isFinite(parsed.colorB) ? Number(parsed.colorB) : DEFAULT_SHADER_TUNING.colorB,
      contrast: Number.isFinite(parsed.contrast) ? Number(parsed.contrast) : DEFAULT_SHADER_TUNING.contrast,
      opacity: Number.isFinite(parsed.opacity) ? Number(parsed.opacity) : DEFAULT_SHADER_TUNING.opacity,
      durationMs: Number.isFinite(parsed.durationMs) ? Number(parsed.durationMs) : DEFAULT_SHADER_TUNING.durationMs,
      continuousLoop: typeof parsed.continuousLoop === 'boolean' ? parsed.continuousLoop : DEFAULT_SHADER_TUNING.continuousLoop,
      blendMode: parsed.blendMode === 'normal' ? 'normal' : 'screen',
    };
  } catch {
    return DEFAULT_SHADER_TUNING;
  }
}

function rgbMultipliersToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.max(0, Math.min(255, Math.round((v / 1.5) * 255)));
  return (
    '#' +
    [toByte(r), toByte(g), toByte(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function hexToRgbMultipliers(hex: string): { colorR: number; colorG: number; colorB: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return {
    colorR: Number(((r / 255) * 1.5).toFixed(2)),
    colorG: Number(((g / 255) * 1.5).toFixed(2)),
    colorB: Number(((b / 255) * 1.5).toFixed(2)),
  };
}

function loadSavedStageRounds(): Partial<Record<StageNumber, number>> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(ROUNDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const allowed = new Set([5, 10, 12, 15, 20]);
    const clean: Partial<Record<StageNumber, number>> = {};
    for (const st of STAGE_ORDER) {
      const val = Number((parsed as Record<string, unknown>)[String(st)]);
      if (allowed.has(val)) clean[st] = val;
    }
    return clean;
  } catch {
    return {};
  }
}

export function Profile2BlackShader1Hub({
  save,
  selectedStage,
  onSelectStage,
  onStartMode,
  onOpenMode2Workspace,
  onStartSpecialized,
  onOpenCodex,
  onOpenAuraShowcase,
  onExportSave,
  onImportSave,
  onResetProgress,
  activeSkin,
  onSelectSkin,
}: Profile2BlackShader1HubProps) {
  const stageMeta = STAGE_METADATA[selectedStage];
  const [customRounds, setCustomRounds] = useState<Partial<Record<StageNumber, number>>>(() =>
    loadSavedStageRounds()
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [shaderTuning, setShaderTuning] = useState<ShaderTuningParams>(() => loadSavedShaderTuning());
  const [tunerOpen, setTunerOpen] = useState(false);
  const [livePreviewInTuner, setLivePreviewInTuner] = useState(false);
  const [copiedPreset, setCopiedPreset] = useState(false);
  const [shaderBurst, setShaderBurst] = useState<{ stage: StageNumber; key: number } | null>(null);
  const burstSeqRef = useRef(0);
  const burstTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateTuning = (patch: Partial<ShaderTuningParams>) => {
    setShaderTuning((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(SHADER_TUNING_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const triggerSingleBurst = (st: StageNumber) => {
    // Pause continuous preview so the one-shot burst ALWAYS replays visibly from t = 0
    setLivePreviewInTuner(false);
    burstSeqRef.current += 1;
    const nextKey = burstSeqRef.current;
    setShaderBurst({ stage: st, key: nextKey });
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    // Unmount cleanly right after the single burst finishes
    const clearAfterMs = Math.max(450, Math.round(shaderTuning.durationMs / Math.max(0.3, shaderTuning.speed)) + 160);
    burstTimerRef.current = window.setTimeout(() => {
      setShaderBurst((curr) => (curr?.key === nextKey ? null : curr));
      burstTimerRef.current = null;
    }, clearAfterMs);
  };

  const handleStagePress = (st: StageNumber) => {
    onSelectStage(st);
    if (!shaderTuning.continuousLoop) {
      triggerSingleBurst(st);
    }
  };

  const handleCopyTuning = () => {
    const payload = JSON.stringify(shaderTuning, null, 2);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(payload).catch(() => {});
    }
    setCopiedPreset(true);
    window.setTimeout(() => setCopiedPreset(false), 1800);
  };

  const handleSelectRounds = (stage: StageNumber, count: number) => {
    setCustomRounds((prev) => {
      const next = { ...prev, [stage]: count };
      try {
        window.localStorage.setItem(ROUNDS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore private-mode storage errors
      }
      return next;
    });
  };

  const activeRoundCount = customRounds[selectedStage] ?? stageMeta.defaultRounds;

  const strugglingKanji = useMemo(
    () => getStrugglingKanji(ALL_KANJI, save.progress),
    [save.progress]
  );
  const specializedUnlocked = strugglingKanji.length >= SPECIALIZED_UNLOCK_THRESHOLD;

  const rankInfo = useMemo(() => getMasteryRank(save.totalXp), [save.totalXp]);

  const globalStats = useMemo(() => {
    let seen = 0;
    let acquainted = 0;
    let evolved = 0;
    let mastered = 0;
    const unlockedAuraTypes = new Set<string>();
    for (const k of ALL_KANJI) {
      const p = save.progress[k.char];
      if (!p) continue;
      if (p.seenCount > 0) seen++;
      if (isKanjiAcquainted(p)) acquainted++;
      const auraProf = evaluateKanjiAuras(p);
      if (auraProf.isEvolved) {
        evolved++;
        for (const a of auraProf.auras) unlockedAuraTypes.add(a.type);
      }
      if (p.mastered) mastered++;
    }
    return { seen, acquainted, evolved, mastered, unlockedAuraTypes: unlockedAuraTypes.size };
  }, [save.progress]);

  const stageStats = useMemo(() => {
    const map = {} as Record<
      StageNumber,
      {
        total: number;
        seen: number;
        acquainted: number;
        mode3Ready: number;
        unsealedEligible: number;
        mastered: number;
      }
    >;
    STAGE_ORDER.forEach((st) => {
      const list = KANJI_BY_STAGE[st];
      let seen = 0;
      let acquainted = 0;
      let mode3Ready = 0;
      let unsealedEligible = 0;
      let mastered = 0;
      for (const k of list) {
        const p = save.progress[k.char];
        if (!p) continue;
        if (p.seenCount > 0) seen++;
        if (isKanjiAcquainted(p)) acquainted++;
        if (isKanjiMode3Eligible(p)) {
          mode3Ready++;
          if (!p.mastered) unsealedEligible++;
        }
        if (p.mastered) mastered++;
      }
      map[st] = { total: list.length, seen, acquainted, mode3Ready, unsealedEligible, mastered };
    });
    return map;
  }, [save.progress]);

  const activeStats = stageStats[selectedStage];
  const mode3Unlocked = activeStats.mode3Ready >= 1;
  const allEligibleSealed = activeStats.unsealedEligible === 0 && activeStats.mastered > 0;
  const mode2SolvedWordCount = useMemo(
    () => Object.values(save.mode2WordMemory ?? {}).filter((m) => m.correctCount > 0).length,
    [save.mode2WordMemory]
  );
  const earnedMode25Count = useMemo(() => getEligibleMode25Memories(save).length, [save]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportSave(String(reader.result ?? ''));
      setImportNotice(ok ? 'Save file imported.' : 'Invalid save file format.');
      window.setTimeout(() => setImportNotice(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const roundOptions = [5, 10, 12, 15, 20];

  return (
    <div data-testid="profile2-black-shader-1-hub" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 animate-fade-up">
      {/* Compact Brand Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div className="flex items-center gap-3.5">
          <svg
            width="40"
            height="40"
            viewBox="0 0 42 42"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1"
              y="1"
              width="40"
              height="40"
              rx="12"
              fill="url(#kuroganeEmblem)"
              stroke="rgba(255,255,255,0.14)"
            />
            <text
              x="21"
              y="28"
              textAnchor="middle"
              fill="#f3f6fc"
              fontSize="21"
              fontFamily="Shippori Mincho, Noto Sans JP, serif"
              fontWeight="600"
            >
              鉄
            </text>
            <defs>
              <linearGradient id="kuroganeEmblem" x1="0" y1="0" x2="42" y2="42">
                <stop offset="0%" stopColor="#262c3a" />
                <stop offset="100%" stopColor="#13161f" />
              </linearGradient>
            </defs>
          </svg>
          <div>
            <h1 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-white">
              Kurogane Kanji
            </h1>
            <p className="text-xs sm:text-sm text-[#8f99ad]">
              {ALL_KANJI.length.toLocaleString()} Kanji · {LEXICON_TOTAL_COUNT.toLocaleString()}-Word Manuscript Lexicon · Offline Local Progress
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="open-aura-showcase-btn"
            onClick={onOpenAuraShowcase}
            className="squircle-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#f5ecff] bg-gradient-to-r from-[#a855f7]/18 to-[#38bdf8]/16 hover:from-[#a855f7]/28 hover:to-[#38bdf8]/24 border border-[#c084fc]/35 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#c084fc]" />
            <span>Auras</span>
            <span className="font-mono text-xs text-[#d8b4fe] tabular-nums">
              {globalStats.unlockedAuraTypes}/{ALL_AURA_TYPES.length}
            </span>
          </button>

          <button
            type="button"
            data-testid="open-codex-btn"
            onClick={onOpenCodex}
            className="squircle-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#e6ecf6] bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#f5d076]" />
            Codex &amp; {LEXICON_TOTAL_COUNT.toLocaleString()} Lexicon
          </button>

          <SkinSwitcherBar activeSkin={activeSkin} onSelectSkin={onSelectSkin} />
        </div>
      </div>

      {/* Mastery Rank & Long-Term Progress Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 my-5">
        {/* Mastery Rank Progress Card */}
        <div
          data-testid="mastery-rank-card"
          className="lg:col-span-5 squircle-card px-4 py-3.5 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-[0.12em] text-[#98a3b8]">
                Mastery Rank {rankInfo.rankIndex + 1} / 12
              </div>
              <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                <span
                  className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-white"
                  style={{ color: rankInfo.accentHex }}
                >
                  {rankInfo.title}
                </span>
                <span className="font-[var(--font-jp)] text-xs text-[#9aa5ba]" lang="ja">
                  {rankInfo.japaneseTitle}
                </span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono tabular-nums text-sm font-semibold text-[#f5d076]">
                {rankInfo.currentXp.toLocaleString()} XP
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#8d98ad]">
                {save.dailyStreak > 0 ? `${save.dailyStreak}d streak` : 'Day 1'}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(rankInfo.progressPct, rankInfo.currentXp > 0 ? 4 : 0)}%`,
                  background: `linear-gradient(90deg, ${rankInfo.accentHex}, #f5d076)`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8994a9]">
              <span>{rankInfo.progressPct}% to next rank</span>
              <span>Next: {rankInfo.nextRankXp.toLocaleString()} XP</span>
            </div>
          </div>
        </div>

        {/* 3 Companion Mastery Counters */}
        <div className="lg:col-span-7 grid grid-cols-3 gap-3">
          <div className="squircle-card px-3.5 sm:px-4 py-3.5 flex flex-col justify-between">
            <div className="text-xs text-[#8994a9]">Kanji Seen / Acq</div>
            <div className="font-mono tabular-nums text-lg sm:text-2xl font-semibold text-white mt-1">
              {globalStats.seen}
              <span className="text-xs font-normal text-[#68e6b0] ml-1.5">
                ({globalStats.acquainted} acq)
              </span>
            </div>
            <div className="text-[11px] text-[#788296] mt-0.5 font-mono tabular-nums">
              of {ALL_KANJI.length.toLocaleString()} Kanji
            </div>
          </div>

          <div className="squircle-card px-3.5 sm:px-4 py-3.5 flex flex-col justify-between">
            <div className="text-xs text-[#8994a9]">Lexicon &amp; Auras</div>
            <div className="font-mono tabular-nums text-lg sm:text-2xl font-semibold text-[#9ad8ff] mt-1">
              {save.discoveredWordIds.length}
              <span className="text-xs font-normal text-[#788296]">
                {' '}
                / {LEXICON_TOTAL_COUNT.toLocaleString()}
              </span>
            </div>
            <div className="text-[11px] text-[#8d98ad] mt-0.5 font-mono tabular-nums">
              {globalStats.evolved} living glyph auras
            </div>
          </div>

          <div className="squircle-card px-3.5 sm:px-4 py-3.5 flex flex-col justify-between">
            <div className="text-xs text-[#8994a9]">Kiwami Seals 「極」</div>
            <div className="font-mono tabular-nums text-lg sm:text-2xl font-semibold text-[#f3cf7c] mt-1">
              {globalStats.mastered}
            </div>
            <div className="text-[11px] text-[#788296] mt-0.5 font-mono tabular-nums">
              {save.totalSessionsCompleted} sessions logged
            </div>
          </div>
        </div>
      </div>

      {/* DYNAMIC SPECIALIZED LESSON BANNER (Appears automatically when 5+ Kanji are repeatedly missed) */}
      {specializedUnlocked && (
        <div
          data-testid="specialized-lesson-banner"
          className="mb-5 squircle-panel p-4 sm:p-5 border-[#eab308]/45 bg-gradient-to-r from-[#1d1914] via-[#181c26] to-[#121e1c] animate-pop"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#facc15] fill-current shrink-0" />
                <h2 className="font-[var(--font-display)] text-base sm:text-lg font-semibold text-[#fef08a]">
                  Specialized Lesson Ready · Visual Memory &amp; Timed Sprint
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#cfd8e8] leading-relaxed">
                Our smart tracker gathered{' '}
                <span className="font-mono font-semibold text-[#fde047]">
                  {strugglingKanji.length} repeatedly missed kanji
                </span>{' '}
                ({strugglingKanji.slice(0, 6).map((k) => k.char).join(' ')}
                {strugglingKanji.length > 6 ? '…' : ''}). Lock them in with animated visual scenes, then race a 10-kanji simple sentence sprint for bonus points!
              </p>
            </div>

            <button
              type="button"
              data-testid="start-specialized-btn"
              onClick={onStartSpecialized}
              className="squircle-btn px-5 py-3 text-sm font-semibold text-[#0c0e14] bg-gradient-to-r from-[#eab308] to-[#facc15] hover:brightness-105 shadow-lg shadow-[#eab308]/25 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              Start Specialized Lesson
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Stage Selector (Left) + Stage Mode Deck (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: 5 Freely Selectable Difficulty Stages */}
        <div className="lg:col-span-5 flex flex-col gap-2.5" role="tablist" aria-label="Difficulty stages">
          <div className="text-xs text-[#8f99ad]">
            Choose any difficulty stage freely ({ALL_KANJI.length.toLocaleString()} Kanji total)
          </div>

          {STAGE_ORDER.map((st) => {
            const meta = STAGE_METADATA[st];
            const stats = stageStats[st];
            const isSelected = selectedStage === st;
            const isBursting = shaderBurst?.stage === st;
            const isContinuous =
              !isBursting && isSelected && (shaderTuning.continuousLoop || (tunerOpen && livePreviewInTuner));
            const isShaderPlaying = isBursting || isContinuous;
            const pct = Math.round((stats.acquainted / stats.total) * 100);

            return (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`profile2-stage-btn-${st}`}
                onClick={() => handleStagePress(st)}
                className={`squircle-card squircle-card-interactive relative overflow-hidden w-full p-4 text-left cursor-pointer ${
                  isSelected ? 'opacity-100' : 'opacity-85 hover:opacity-100'
                }`}
              >
                {/* Live Tunable Chromatic Cell Shader: Strict Single One-Shot Burst on Click (or Continuous Loop when enabled) */}
                {isShaderPlaying && (
                  <span
                    key={isBursting ? `burst-${shaderBurst.key}` : `continuous-${st}`}
                    data-testid={`profile2-stage-shader-${st}`}
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 z-0 ${
                      shaderTuning.blendMode === 'screen' ? 'mix-blend-screen' : ''
                    }`}
                    style={{ opacity: shaderTuning.opacity }}
                  >
                    <ShaderAnimation
                      variant="explosive"
                      tuning={shaderTuning}
                      oneShot={isBursting}
                      className="w-full h-full"
                    />
                  </span>
                )}

                <div className={`relative z-10 ${isShaderPlaying ? 'drop-shadow-[0_1px_6px_rgba(0,0,0,0.98)]' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-[var(--font-display)] text-base font-semibold text-white whitespace-nowrap">
                          {meta.title}
                        </span>
                        <span className="font-[var(--font-jp)] text-xs text-[#8d98ad] whitespace-nowrap" lang="ja">
                          {meta.japaneseTitle}
                        </span>
                      </div>
                      <p className="text-xs text-[#9aa5ba] mt-0.5 leading-snug">{meta.subtitle}</p>
                    </div>

                    <span className="font-mono tabular-nums text-xs text-[#cfd6e3] shrink-0">
                      {stats.total} kanji
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#8994a9]">
                    <span>{meta.strokeProfile}</span>
                    <span className="font-mono tabular-nums text-[#cfd6e3]">
                      {stats.acquainted}/{stats.total} acq · {meta.mode1ChoiceCount} opt
                    </span>
                  </div>

                  <div className="mt-2 h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(pct, stats.seen > 0 ? 4 : 0)}%`,
                        backgroundColor: meta.accentHex,
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Selected Stage Training Deck (Modes 1, 2, 2.5, 3) */}
        <div className="lg:col-span-7 squircle-panel p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
            <div>
              <div className="text-xs text-[#9aa5ba]">
                {stageMeta.strokeProfile} · {activeStats.total} Kanji
              </div>
              <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white mt-0.5">
                {stageMeta.title}
              </h2>
            </div>

            {/* Round Length Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8994a9]">Rounds</span>
              <div className="flex items-center gap-1 p-1 rounded-[12px] bg-[#0e1118] border border-white/[0.08]">
                {roundOptions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={activeRoundCount === n}
                    onClick={() => handleSelectRounds(selectedStage, n)}
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-[8px] transition-colors cursor-pointer ${
                      activeRoundCount === n
                        ? 'bg-white/14 text-white font-semibold'
                        : 'text-[#8994a9] hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* MODE 1: Primary Entry CTA */}
          <div className="profile2-outline-box rounded-[18px] bg-[#131722] border border-[#e05246]/30 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-[#e05246] shrink-0" />
                  <h3 className="font-[var(--font-display)] text-base sm:text-lg font-semibold text-white whitespace-nowrap">
                    Mode 1 · Meaning Challenge
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#9aa5ba] leading-relaxed">
                  {stageMeta.mode1ChoiceCount} scaled choices mixing rotating nuances &amp; Select-All multi-meaning rounds, plus the{' '}
                  <span className="text-[#f5d076] font-medium">Golden Active Recall Forge</span> on zero-hint first guesses.
                </p>
                <div className="text-xs text-[#7c869b] pt-0.5 font-mono tabular-nums">
                  {activeStats.seen} / {activeStats.total} seen · {activeRoundCount} rounds · {stageMeta.mode1ChoiceCount} choices
                </div>
              </div>

              <button
                type="button"
                data-start="true"
                onClick={() => onStartMode(selectedStage, 'mode1', activeRoundCount)}
                className="squircle-btn px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#d4473c] to-[#e05b46] hover:brightness-110 shadow-lg shadow-[#e05246]/25 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Mode 1
              </button>
            </div>
          </div>

          {/* MODE 2.0 & MODE 2.5 (LIVE MAINFRAME) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="profile2-outline-box rounded-[18px] bg-[#121620] border border-[#7dd3fc]/22 p-4 flex flex-col justify-between gap-3.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h3 className="font-[var(--font-display)] text-[15px] font-semibold text-white flex items-center gap-1.5 whitespace-nowrap">
                    <Layers className="w-4 h-4 text-[#7dd3fc] shrink-0" />
                    Mode 2.0 · Living Context
                  </h3>
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  Bishoujo story sentences with adaptive difficulty, baseline-to-VN scaling, Type-Bar Promotion Trials, and Mode-2-exclusive Auras.
                </p>
                <div className="text-[11px] text-[#8fa4c6] mt-2 font-mono tabular-nums">
                  {mode2SolvedWordCount} solved · {ALL_STARTER_WORDS.length.toLocaleString()} bishoujo words · {globalStats.acquainted} Mode 1 kanji synced
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="launch-mode2-play-btn"
                  onClick={() => onOpenMode2Workspace('play')}
                  className="squircle-btn flex-1 py-2.5 px-3.5 text-xs font-semibold bg-[#222c40] hover:bg-[#2b3852] border border-[#7dd3fc]/30 text-white whitespace-nowrap cursor-pointer"
                >
                  Play Mode 2.0
                </button>
                <button
                  type="button"
                  data-testid="launch-mode2-worlds-btn"
                  onClick={() => onOpenMode2Workspace('worlds')}
                  className="squircle-btn inline-flex items-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-[#dce3f0] whitespace-nowrap cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-[#f5d076]" />
                  Worlds
                </button>
              </div>
            </div>

            <div className="profile2-outline-box rounded-[18px] bg-[#121620] border border-[#22d3ee]/22 p-4 flex flex-col justify-between gap-3.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h3 className="font-[var(--font-display)] text-[15px] font-semibold text-white flex items-center gap-1.5 whitespace-nowrap">
                    <Sparkles className="w-4 h-4 text-[#22d3ee] shrink-0" />
                    Mode 2.5 · Reverse Match
                  </h3>
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  Match a standalone kanji back to your earned bishoujo sentences, summon companion hints, and awaken Resonance Echo.
                </p>
                <div className="text-[11px] text-[#7bc7d4] mt-2 font-mono tabular-nums">
                  {earnedMode25Count > 0
                    ? `${earnedMode25Count} earned sentence${earnedMode25Count === 1 ? '' : 's'} ready`
                    : 'Solve a Mode 2.0 sentence to start earning reverse cards'}
                </div>
              </div>

              <button
                type="button"
                data-testid="launch-mode25-btn"
                onClick={() => onOpenMode2Workspace('mode25')}
                className="squircle-btn w-full py-2.5 px-4 text-xs font-semibold bg-[#182c32] hover:bg-[#203b44] border border-[#22d3ee]/30 text-[#d7f7fb] whitespace-nowrap cursor-pointer"
              >
                Play Mode 2.5
              </button>
            </div>
          </div>

          {/* MODE 4: FUDE CALLIGRAPHY DOJO 「筆道場」 */}
          <div className="profile2-outline-box rounded-[18px] bg-[#131722] border border-[#e63946]/35 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <PenTool className="w-4 h-4 text-[#e63946] shrink-0" />
                  <h3 className="font-[var(--font-display)] text-[15px] sm:text-base font-semibold text-[#fecaca] whitespace-nowrap">
                    Mode 4 · Fude Calligraphy Dojo 「筆道場」
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-[#e63946]/18 border border-[#e63946]/40 text-[10px] font-mono text-[#fda4af]">
                    KanjiVG · Sumi 墨流 Aura
                  </span>
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  Smart stroke-order &amp; direction verification across all 2,227 kanji. Grind repeatedly with progressive Guided → Ghost → Blind recall, Endless mode, and awaken Rank III Sumi liquid ink auras.
                </p>
              </div>
              <button
                type="button"
                data-testid="enter-fude-dojo-btn"
                onClick={() => onStartMode(selectedStage, 'fude_dojo', 10)}
                className="squircle-btn px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-gradient-to-r from-[#e63946] to-[#f43f5e] text-white hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter Fude Dojo 筆
              </button>
            </div>
          </div>

          {/* MODE 3: KIWAMI MASTERY CRUCIBLE */}
          <div className="profile2-outline-box rounded-[18px] bg-[#131722] border border-[#d9a441]/30 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#d9a441] shrink-0" />
                  <h3 className="font-[var(--font-display)] text-[15px] sm:text-base font-semibold text-[#f3cf7c] whitespace-nowrap">
                    Mode 3 · Kiwami Mastery Trial 「極」
                  </h3>
                  {!mode3Unlocked && <Lock className="w-3.5 h-3.5 text-[#8d98ad] shrink-0" />}
                </div>
                <p className="text-xs text-[#9aa5ba] leading-relaxed">
                  3-phase crucible testing multi-pronunciation Reading Shifts, Stroke Craft accuracy, and Zero-Aid Synthesis. Triggers after ≥85% in Mode 1 &amp; ≥80% across Mode 2 sentences.
                </p>
                <div data-testid="mode3-eligibility-summary" className="text-[11px] text-[#9a8d6b] pt-0.5 font-mono tabular-nums">
                  {allEligibleSealed
                    ? `All eligible kanji sealed · ${activeStats.mastered} mastered`
                    : mode3Unlocked
                      ? `${activeStats.unsealedEligible} unsealed eligible · ${activeStats.mastered} mastered`
                      : 'Reach ≥85% avg (3× right) in Mode 1 & ≥80% across 2 sentences in Mode 2'}
                </div>
              </div>

              <button
                type="button"
                data-testid="enter-mode3-btn"
                disabled={!mode3Unlocked}
                onClick={() =>
                  onStartMode(
                    selectedStage,
                    'mode3',
                    Math.min(5, allEligibleSealed ? activeStats.mode3Ready : activeStats.unsealedEligible)
                  )
                }
                className="squircle-btn px-5 py-2.5 text-xs font-semibold bg-gradient-to-r from-[#c49234] to-[#e0b254] text-[#0c0e14] hover:brightness-105 disabled:opacity-30 disabled:text-[#c7d0e0] disabled:from-[#232836] disabled:to-[#232836] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
              >
                {!mode3Unlocked
                  ? 'Locked'
                  : allEligibleSealed
                    ? 'Replay Mastered Trial'
                    : 'Enter Kiwami Trial'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Local Data Footer */}
      <footer className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-[#7c869b]">
        <div>
          All progress saves automatically in your browser. Press Enter to start Mode 1 anytime.
          {!specializedUnlocked && strugglingKanji.length > 0 && (
            <span className="ml-2.5 text-[#d9a441] font-mono tabular-nums">
              · Focus tracker: {strugglingKanji.length}/{SPECIALIZED_UNLOCK_THRESHOLD} toward Specialized Lesson
            </span>
          )}
          {importNotice && <span className="ml-3 text-[#68e6b0]">{importNotice}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="open-shader-tuner-btn"
            onClick={() => setTunerOpen((o) => !o)}
            className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 border whitespace-nowrap cursor-pointer ${
              tunerOpen
                ? 'bg-white/15 border-white/35 text-white font-semibold'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.12] text-[#e4e4e7] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {tunerOpen ? 'Close Shader Tuner' : 'Tune Shader Animation'}
          </button>

          <button
            type="button"
            onClick={onExportSave}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[#a7b2c6] hover:text-white whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Save
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[#a7b2c6] hover:text-white whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Save
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Import local save JSON"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-[#f06464]/15 border border-white/[0.07] text-[#a7b2c6] hover:text-[#f06464] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-[#f06464]/12 border border-[#f06464]/35 px-2.5 py-1 rounded-[12px]">
              <span className="text-[#f09b9b]">Erase all local data?</span>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="px-2 py-0.5 rounded bg-[#f06464] text-white font-medium"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-0.5 rounded bg-white/10 text-[#d5dce8]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </footer>

      {/* FLOATING LIVE SHADER TUNER PANEL (Bottom-Right so Left Stage Buttons Stay 100% Visible Live!) */}
      {tunerOpen && (
        <aside
          data-testid="profile2-shader-tuner"
          aria-label="Live Shader Animation Tuner"
          className="fixed bottom-4 right-4 z-50 w-[340px] max-w-[calc(100vw-2rem)] max-h-[84vh] overflow-y-auto rounded-[18px] profile2-outline-box bg-[#08080a]/96 backdrop-blur-xl p-4 shadow-2xl space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.09]">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-white" />
              <div>
                <div className="text-xs font-semibold text-white">Shader Animation Tuner</div>
                <div className="text-[10px] text-[#a1a1aa]">
                  Changes apply live on the Stage buttons
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTunerOpen(false)}
              aria-label="Close Shader Tuner"
              className="p-1 rounded-lg hover:bg-white/10 text-[#a1a1aa] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Live Stage Preview Card inside Tuner (Click to Replay Single Burst!) */}
          <button
            type="button"
            onClick={() => triggerSingleBurst(selectedStage)}
            className="relative h-16 w-full rounded-[12px] overflow-hidden border border-white/15 bg-black flex items-center justify-center cursor-pointer group"
          >
            <span
              key={shaderBurst ? `preview-burst-${shaderBurst.key}` : 'preview-loop'}
              className={`absolute inset-0 ${shaderTuning.blendMode === 'screen' ? 'mix-blend-screen' : ''}`}
              style={{ opacity: shaderTuning.opacity }}
            >
              <ShaderAnimation
                variant="explosive"
                tuning={shaderTuning}
                oneShot={Boolean(shaderBurst)}
                className="w-full h-full"
              />
            </span>
            <span className="relative z-10 text-xs font-semibold text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.95)]">
              {shaderBurst
                ? `Bursting Once · Stage ${['I', 'II', 'III', 'IV', 'V'][selectedStage - 1]}`
                : `Live Preview · Click to Replay Burst`}
            </span>
          </button>

          {/* Custom RGB Color Controls + Quick Color Swatches */}
          <div className="space-y-2 pt-1 pb-2 border-b border-white/[0.08]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                Custom RGB Tint
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#d4d4d8] cursor-pointer">
                <span>Pick</span>
                <input
                  type="color"
                  value={rgbMultipliersToHex(shaderTuning.colorR, shaderTuning.colorG, shaderTuning.colorB)}
                  onChange={(e) => updateTuning(hexToRgbMultipliers(e.target.value))}
                  className="w-6 h-5 rounded border border-white/20 bg-transparent p-0 cursor-pointer"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'White', r: 1.0, g: 1.0, b: 1.0, dot: '#ffffff' },
                { label: 'Violet', r: 1.1, g: 0.45, b: 1.7, dot: '#a855f7' },
                { label: 'Crimson', r: 1.7, g: 0.35, b: 0.45, dot: '#f43f5e' },
                { label: 'Cyan', r: 0.35, g: 1.35, b: 1.7, dot: '#22d3ee' },
                { label: 'Gold', r: 1.6, g: 1.2, b: 0.35, dot: '#f5d076' },
                { label: 'Sakura', r: 1.6, g: 0.65, b: 1.15, dot: '#f472b6' },
              ].map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  onClick={() => updateTuning({ colorR: sw.r, colorG: sw.g, colorB: sw.b })}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-white/[0.04] hover:bg-white/[0.12] border border-white/[0.10] text-[#e4e4e7] cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sw.dot }} />
                  {sw.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-0.5">
              {[
                { label: 'R', key: 'colorR' as const, accent: '#f87171' },
                { label: 'G', key: 'colorG' as const, accent: '#4ade80' },
                { label: 'B', key: 'colorB' as const, accent: '#60a5fa' },
              ].map((ch) => (
                <label key={ch.key} className="block space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span style={{ color: ch.accent }}>{ch.label}</span>
                    <span className="text-white tabular-nums">{shaderTuning[ch.key].toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2.0}
                    step={0.05}
                    value={shaderTuning[ch.key]}
                    onChange={(e) => updateTuning({ [ch.key]: Number(e.target.value) })}
                    className="w-full h-1.5 rounded-lg cursor-pointer"
                    style={{ accentColor: ch.accent }}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* 1-Click Presets */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">Quick Presets</div>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(SHADER_TUNING_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => updateTuning(preset.params)}
                  className="px-2.5 py-1.5 rounded-[9px] text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.11] border border-white/[0.10] text-[#e4e4e7] hover:text-white transition-colors cursor-pointer text-left truncate"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-2.5 pt-1">
            {[
              {
                label: 'Zoom (Lower = Bigger)',
                key: 'zoom' as const,
                min: 0.2,
                max: 2.6,
                step: 0.05,
                fmt: (v: number) => `${v.toFixed(2)}×`,
              },
              {
                label: 'Cell Size / Spacing',
                key: 'cellSize' as const,
                min: 0.1,
                max: 1.4,
                step: 0.02,
                fmt: (v: number) => v.toFixed(2),
              },
              {
                label: 'Speed',
                key: 'speed' as const,
                min: 0.1,
                max: 2.5,
                step: 0.05,
                fmt: (v: number) => `${v.toFixed(2)}×`,
              },
              {
                label: 'Brightness',
                key: 'brightness' as const,
                min: 0.3,
                max: 3.5,
                step: 0.05,
                fmt: (v: number) => `${Math.round(v * 100)}%`,
              },
              {
                label: 'Line Glow Thickness',
                key: 'lineWidth' as const,
                min: 0.001,
                max: 0.03,
                step: 0.0005,
                fmt: (v: number) => v.toFixed(4),
              },
              {
                label: 'RGB Color Split',
                key: 'chromaSplit' as const,
                min: 0,
                max: 0.09,
                step: 0.002,
                fmt: (v: number) => v.toFixed(3),
              },
              {
                label: 'Contrast',
                key: 'contrast' as const,
                min: 0.4,
                max: 2.2,
                step: 0.05,
                fmt: (v: number) => `${v.toFixed(2)}`,
              },
              {
                label: 'Transparency (Opacity)',
                key: 'opacity' as const,
                min: 0.1,
                max: 1.0,
                step: 0.05,
                fmt: (v: number) => `${Math.round(v * 100)}%`,
              },
              {
                label: 'Burst Duration',
                key: 'durationMs' as const,
                min: 600,
                max: 5000,
                step: 100,
                fmt: (v: number) => `${(v / 1000).toFixed(1)}s`,
              },
            ].map((s) => (
              <label key={s.key} className="block space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#d4d4d8]">{s.label}</span>
                  <span className="font-mono tabular-nums text-white">{s.fmt(shaderTuning[s.key])}</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={shaderTuning[s.key]}
                  onChange={(e) => updateTuning({ [s.key]: Number(e.target.value) })}
                  className="w-full accent-white h-1.5 rounded-lg cursor-pointer"
                />
              </label>
            ))}
          </div>

          {/* Toggles: Live Preview, Always Loop, Blend Mode */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            <button
              type="button"
              onClick={() => setLivePreviewInTuner((v) => !v)}
              className={`px-2.5 py-1.5 rounded-[9px] border cursor-pointer transition-colors ${
                livePreviewInTuner
                  ? 'bg-white/15 border-white/35 text-white font-medium'
                  : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
              }`}
            >
              Live on Stage: {livePreviewInTuner ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => updateTuning({ continuousLoop: !shaderTuning.continuousLoop })}
              className={`px-2.5 py-1.5 rounded-[9px] border cursor-pointer transition-colors ${
                shaderTuning.continuousLoop
                  ? 'bg-white/15 border-white/35 text-white font-medium'
                  : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
              }`}
            >
              Always Loop: {shaderTuning.continuousLoop ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() =>
                updateTuning({ blendMode: shaderTuning.blendMode === 'screen' ? 'normal' : 'screen' })
              }
              className="px-2.5 py-1.5 rounded-[9px] border bg-white/[0.04] border-white/[0.10] text-[#e4e4e7] hover:text-white cursor-pointer"
            >
              Blend: {shaderTuning.blendMode}
            </button>
            <button
              type="button"
              onClick={() => triggerSingleBurst(selectedStage)}
              className="px-2.5 py-1.5 rounded-[9px] border bg-white/[0.10] border-white/25 text-white hover:bg-white/20 cursor-pointer font-medium"
            >
              Replay Burst (1×)
            </button>
          </div>

          {/* Footer: Copy Values & Reset */}
          <div className="flex items-center gap-2 pt-2 border-t border-white/[0.09]">
            <button
              type="button"
              onClick={handleCopyTuning}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[10px] bg-white text-black hover:bg-white/90 text-xs font-semibold cursor-pointer"
            >
              {copiedPreset ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedPreset ? 'Copied JSON!' : 'Copy Preset Values'}</span>
            </button>
            <button
              type="button"
              onClick={() => updateTuning(DEFAULT_SHADER_TUNING)}
              className="px-3 py-2 rounded-[10px] bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-xs text-[#d4d4d8] cursor-pointer"
            >
              Reset
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
