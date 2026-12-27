import React, { useEffect, useState } from 'react';
import { ArrowRight, Bookmark, Sparkles, Volume2 } from 'lucide-react';
import type { AiriOutfitId } from '../../types/kanji';
import type {
  ActiveLaunchTarget,
  AiriAnalystBriefing,
  AnalystFocusPacket,
  BreakthroughMemoryV1,
} from '../../types/lifelongProfile';
import { AIRI_MOOD_META, getAiriSpriteUrl } from '../../engine/airiFormula';
import {
  sanitizeGeminiAnalystResponse,
  type BriefingHorizon,
} from '../../engine/airiAnalystEngine';
import {
  getJapaneseSpeechLiveState,
  speakAiriVoice,
  subscribeJapaneseSpeechState,
} from '../../utils/japaneseSpeech';
import { SpotlightGlowCard } from '../ui/SpotlightGlowCard';

interface AiriAnalystDockProps {
  outfitId: AiriOutfitId;
  briefing: AiriAnalystBriefing;
  activePacket: AnalystFocusPacket | null;
  activeHorizon: BriefingHorizon;
  onSelectHorizon: (h: BriefingHorizon) => void;
  onClearFocus: () => void;
  onLaunch: (target: ActiveLaunchTarget) => void;
  breakthroughMemories: BreakthroughMemoryV1[];
}

export const AiriAnalystDock: React.FC<AiriAnalystDockProps> = ({
  outfitId,
  briefing,
  activePacket,
  activeHorizon,
  onSelectHorizon,
  onClearFocus,
  onLaunch,
  breakthroughMemories,
}) => {
  const [liveSpeech, setLiveSpeech] = useState(() => getJapaneseSpeechLiveState());
  const [geminiOverride, setGeminiOverride] = useState<AiriAnalystBriefing | null>(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [memoriesOpen, setMemoriesOpen] = useState(false);

  useEffect(() => subscribeJapaneseSpeechState(setLiveSpeech), []);

  // Reset optional Gemini override whenever user selects a new focus/horizon
  useEffect(() => {
    setGeminiOverride(null);
    setGeminiError(null);
  }, [briefing.focusId]);

  const shown = geminiOverride ?? briefing;
  const moodMeta = AIRI_MOOD_META[shown.mood] ?? AIRI_MOOD_META.explain_holo;

  const handleSpeak = () => {
    speakAiriVoice(shown.jpLead, {
      emotion: shown.mood === 'reluctant_praise' || shown.mood === 'quiet_approve' ? 'happy' : 'normal',
      voisonaPresetId: shown.voisonaPresetId,
      force: true,
    });
  };

  const handleRequestDeepGemini = async () => {
    if (geminiLoading) return;
    setGeminiLoading(true);
    setGeminiError(null);
    try {
      const payloadPacket: AnalystFocusPacket = activePacket ?? {
        focusId: briefing.focusId,
        studio: 'pulse',
        title: `${activeHorizon.toUpperCase()} Intelligence Briefing`,
        summaryMetrics: Object.fromEntries(briefing.evidenceChips.map((c, i) => [`m${i + 1}`, c])),
        sampleSize: 1,
        provenance: 'recorded',
        confidenceNote: briefing.enUncertainty,
      };
      const res = await fetch('/api/observatory/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packet: payloadPacket }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        analysis?: { jpLead?: string; enMeaning?: string; enUncertainty?: string };
        reason?: string;
      };
      if (json.ok && json.analysis) {
        setGeminiOverride(sanitizeGeminiAnalystResponse(json.analysis, briefing));
      } else {
        setGeminiError('Offline deterministic analysis active (Gemini endpoint unavailable).');
      }
    } catch {
      setGeminiError('Offline deterministic analysis active.');
    } finally {
      setGeminiLoading(false);
    }
  };

  return (
    <aside className="obs-dock" data-testid="airi-analyst-dock" aria-label="AI.RI Resident Intelligence Analyst">
      <SpotlightGlowCard glowColor="blue" intensity="subtle" padding="md">
        {/* Header + Live Voice Pill */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7dd3fc]">
              Resident Intelligence Analyst
            </div>
            <div className="font-[var(--font-jp)] text-sm font-bold flex items-center gap-2 mt-0.5" lang="ja">
              <span>白神 アイリ · AI.RI</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] obs-muted">
                主任解析官
              </span>
            </div>
          </div>
          {liveSpeech.lastVoiceLabel && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#c084fc]/14 border border-[#c084fc]/35 text-[#e9d5ff] truncate max-w-[140px]">
              {liveSpeech.lastVoiceLabel}
            </span>
          )}
        </div>

        {/* Always-Available Period Briefing Switcher */}
        <div className="flex items-center gap-1.5 flex-wrap pt-3">
          {(['daily', 'weekly', 'monthly', 'lifetime'] as const).map((h) => (
            <button
              key={h}
              type="button"
              data-testid={`analyst-period-${h}`}
              onClick={() => {
                onClearFocus();
                onSelectHorizon(h);
              }}
              className={`obs-pill-tab !py-1 !px-2.5 !text-[11px] ${
                !activePacket && activeHorizon === h ? 'is-active' : ''
              }`}
            >
              {h.charAt(0).toUpperCase() + h.slice(1)}
            </button>
          ))}
        </div>

        {/* Animated AI.RI Sprite + Voiced Japanese Lead */}
        <div className="flex items-start gap-3.5 mt-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-1 rounded-full blur-lg opacity-80"
              style={{ background: moodMeta.auraColor }}
            />
            <img
              src={getAiriSpriteUrl(outfitId, shown.mood)}
              alt="AI.RI Resident Intelligence Analyst"
              className={`relative z-10 w-full h-full object-contain ${
                liveSpeech.active ? 'airi-anim-speaking-normal' : moodMeta.animClass
              }`}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            {activePacket && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#f5d076] truncate">
                  Focus · {activePacket.vizId ?? activePacket.studio.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={onClearFocus}
                  className="text-[10px] font-mono obs-muted hover:text-white underline cursor-pointer"
                >
                  Reset
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="analyst-speak-btn"
              data-sfx="custom"
              onClick={handleSpeak}
              className="group text-left font-[var(--font-jp)] text-sm font-semibold leading-snug hover:brightness-115 cursor-pointer flex items-start gap-1.5"
              style={{ color: moodMeta.accentHex }}
              lang="ja"
            >
              <span>{shown.jpLead}</span>
              <Volume2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${liveSpeech.active ? 'animate-pulse' : 'opacity-70 group-hover:opacity-100'}`} />
            </button>

            <div className="flex flex-wrap gap-1">
              {shown.evidenceChips.map((chip, i) => (
                <span
                  key={i}
                  className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-[10px] font-mono obs-muted"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Observed Analysis + Uncertainty / Honesty Disclosure */}
        <div className="mt-4 space-y-2.5 text-xs leading-relaxed">
          <div className="obs-evidence-box rounded-xl bg-white/[0.03] border border-white/[0.08] p-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#38bdf8] mb-1">
              Evidence Interpretation ({shown.source === 'gemini_deep' ? 'Gemini Deep' : 'Offline · 0 ms'})
            </div>
            <p>{shown.enMeaning}</p>
          </div>

          <div className="obs-uncertainty-box rounded-xl bg-amber-500/[0.06] border border-amber-500/20 p-2.5 text-[11px] obs-muted">
            <strong className="text-amber-200 font-mono text-[10px] uppercase mr-1.5">Uncertainty:</strong>
            {shown.enUncertainty.replace(/^Uncertainty:\s*/i, '')}
          </div>
        </div>

        {/* 1-Click Recommended Action + Optional Gemini Deep Analysis */}
        <div className="mt-4 space-y-2">
          {shown.recommendedAction && (
            <button
              type="button"
              data-testid="analyst-recommended-action-btn"
              onClick={() => onLaunch(shown.recommendedAction!.target)}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white text-black font-semibold text-xs hover:bg-[#e2e8f0] transition-colors cursor-pointer"
            >
              <span className="truncate">{shown.recommendedAction.label}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}

          <button
            type="button"
            data-testid="analyst-gemini-deep-btn"
            disabled={geminiLoading}
            onClick={() => void handleRequestDeepGemini()}
            className="obs-dock-action-secondary w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-[11px] font-mono obs-muted hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
            <span>{geminiLoading ? 'Synthesizing Deep Analysis...' : 'Optional Gemini Deep Analysis'}</span>
          </button>
          {geminiError && <p className="text-[10px] font-mono text-amber-300">{geminiError}</p>}
        </div>
      </SpotlightGlowCard>

      {/* Verified AI.RI Breakthrough Memories Card */}
      <div className="obs-card space-y-2.5">
        <button
          type="button"
          onClick={() => setMemoriesOpen((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 text-[#f5d076]" />
            AI.RI Breakthrough Memories ({breakthroughMemories.length})
          </span>
          <span className="text-[10px] font-mono obs-muted">{memoriesOpen ? 'Hide' : 'Open'}</span>
        </button>

        {memoriesOpen && (
          <div className="space-y-2 max-h-60 overflow-y-auto pt-1">
            {breakthroughMemories.length === 0 ? (
              <p className="text-[11px] obs-muted">
                Verified breakthroughs (claimed Waymarks, Weekly Synthesis completions, Kintsugi repairs) are permanently archived here.
              </p>
            ) : (
              breakthroughMemories.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#f5d076]">{m.title}</span>
                    <span className="text-[10px] font-mono obs-muted">{m.studyDay}</span>
                  </div>
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => speakAiriVoice(m.airiJp, { emotion: 'happy', voisonaPresetId: 'rare_praise', force: true })}
                    className="text-left font-[var(--font-jp)] text-[11px] text-[#7dd3fc] hover:underline cursor-pointer"
                    lang="ja"
                  >
                    {m.airiJp}
                  </button>
                  <p className="text-[11px] obs-muted">{m.airiEn}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
