import { AuraEvolutionCard } from './AuraEvolutionCard';
import { loadAura2CardTuning } from '../../engine/aura2Engine';
import { getAiriSpriteUrl } from '../../engine/airiFormula';
import { trialSize, type Milestone } from '../../engine/masteryCareer';
import type { AiriOutfitId } from '../../types/kanji';
import React, { useEffect } from 'react';
import { ArrowRight, Sparkles, X, Zap } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import { MasteryRankProfile } from '../../engine/masteryRanks';
import { AIRI_RANK_UP_LINES, pickFreshAiriVoiceLine } from '../../engine/airiLivingVoices';
import { speakAiriVoice } from '../../utils/japaneseSpeech';
import { playRankUpSound } from '../../engine/soundEngine';
import { MasteryRankCrest } from './MasteryRankCrest';

interface RankUpCelebrationOverlayProps {
  fromProfile: MasteryRankProfile;
  toProfile: MasteryRankProfile;
  isPreview?: boolean;
  moment?: Milestone;
  outfit?: AiriOutfitId;
  onDismiss: () => void;
}

/**
 * Cinematic promotion record, replayable from the journal after a claim.
 */
export const RankUpCelebrationOverlay: React.FC<RankUpCelebrationOverlayProps> = ({
  fromProfile,
  toProfile,
  isPreview = false,
  moment, outfit = 'tactical_operator',
  onDismiss,
}) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const accent = isLight ? toProfile.lightAccentHex : toProfile.accentHex;
  const major = !!trialSize(toProfile.rankNumber);
  const tuning = React.useMemo(() => loadAura2CardTuning(), []);

  useEffect(() => {
    playRankUpSound(toProfile.rankNumber);
    const rankLine = pickFreshAiriVoiceLine('rank_up', AIRI_RANK_UP_LINES);
    const timer = window.setTimeout(() => {
      speakAiriVoice(rankLine.text, {
        emotion: rankLine.emotion,
        voisonaPresetId: rankLine.voisonaPresetId,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [toProfile.rankNumber]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  return (
    <div
      data-testid="rank-up-celebration-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Rank Promotion: ${toProfile.title}`}
      onClick={onDismiss}
      className={`fixed inset-0 z-[200] flex items-center justify-center p-4 backdrop-blur-xl animate-fade-up ${
        isLight ? 'bg-slate-950/45' : 'bg-black/84'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-lg rounded-[14px] border max-h-[94dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-8 text-center shadow-2xl animate-pop ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#07070c] border-white/15 text-white'
        }`}
        style={{
          boxShadow: isLight
            ? `0 24px 80px -20px ${accent}55, 0 0 0 1px ${accent}33`
            : `0 0 90px -15px ${accent}66, inset 0 1px 0 rgba(255,255,255,0.16)`,
        }}
      >
        {/* Top & Bottom Neon Laser Accent Hairlines */}
        <div
          className="pointer-events-none absolute top-0 inset-x-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent}, ${toProfile.secondaryHex}, transparent)`,
          }}
        />
        <div
          className="pointer-events-none absolute bottom-0 inset-x-0 h-[1px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent}88, transparent)`,
          }}
        />

        {/* Ambient Radial Holographic Glow */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[240px] rounded-full blur-3xl opacity-30"
          style={{
            background: `radial-gradient(circle, ${accent}, ${toProfile.secondaryHex} 50%, transparent 75%)`,
          }}
        />

        {/* Close Button */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close promotion overlay"
          className={`absolute top-3.5 right-3.5 p-1.5 rounded-lg cursor-pointer transition-colors ${
            isLight
              ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              : 'text-[#a1a1aa] hover:text-white hover:bg-white/10'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Cyber Telemetry Header */}
        <div className="relative z-10 inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[10px] font-mono uppercase tracking-[0.22em]"
          style={{
            borderColor: `${accent}55`,
            backgroundColor: `${accent}${isLight ? '14' : '1c'}`,
            color: accent,
          }}
        >
          <Sparkles className="w-3 h-3" />
          <span>{isPreview ? 'Rank Promotion FX Preview' : major ? 'Promotion trial cleared' : 'Mastery rank earned'}</span>
        </div>

        {/* Rank Transition Pill */}
        <div className="relative z-10 mt-3 flex items-center justify-center gap-2 text-xs font-mono opacity-80">
          <span>
            RANK {String(fromProfile.rankNumber).padStart(2, '0')} · {fromProfile.japaneseTitle}
          </span>
          <ArrowRight className="w-3.5 h-3.5" style={{ color: accent }} />
          <span className="font-bold" style={{ color: accent }}>
            RANK {String(toProfile.rankNumber).padStart(2, '0')} · {toProfile.tierBand.toUpperCase()}
          </span>
        </div>

        {/* Expanding Shockwave + Procedural Giant Crest */}
        <div className="relative z-10 my-6 flex items-center justify-center">
          <span
            className="pointer-events-none absolute w-36 h-36 rounded-full border"
            style={{
              borderColor: `${accent}66`,
              animation: 'kuroganeRankShockwave 2.1s cubic-bezier(0.16, 1, 0.3, 1) infinite',
            }}
          />
          <span
            className="pointer-events-none absolute w-36 h-36 rounded-full border"
            style={{
              borderColor: `${toProfile.secondaryHex}44`,
              animation: 'kuroganeRankShockwave 2.1s cubic-bezier(0.16, 1, 0.3, 1) 0.7s infinite',
            }}
          />
          <div aria-hidden="true" className="rank-depart">
            <MasteryRankCrest profile={fromProfile} size="xl" animated={false} />
          </div>
          {major && <div aria-hidden="true" className="rank-rays" style={{ color: accent }}>
            {Array.from({ length: 24 }, (_, i) =>
              <i key={i} style={{ transform: `rotate(${i * 15}deg) translateY(-96px)`, height: i % 2 ? 12 : 25 }} />)}
          </div>}
          <div className={major ? 'rank-ascend major' : 'rank-ascend'}>
            <MasteryRankCrest profile={toProfile} size="xl" animated />
          </div>
        </div>

        {moment?.char && moment.tiers && <div className="flex items-center text-left gap-3 justify-center mb-3">
          <AuraEvolutionCard char={moment.char} tiers={moment.tiers} tuning={tuning}
            upgradeBurstKey={moment.at} width={52} height={66} compact />
          <div className="text-xs">
            <b className="tracking-wide" style={{ color: accent }}>「{moment.char}」 · {moment.aura ?? 'First record'}</b>
            <div className="mt-1 opacity-75">Aura preserved at promotion</div>
          </div>
        </div>}

        {/* Promoted Title & Japanese Inscription */}
        <div className="relative z-10 space-y-1">
          <div
            className="font-[var(--font-jp)] text-sm tracking-[0.35em] font-semibold"
            lang="ja"
            style={{ color: accent }}
          >
            {toProfile.japaneseTitle}
          </div>
          <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight">
            {toProfile.title}
          </h2>
          <p className={`text-xs max-w-sm mx-auto pt-1 leading-relaxed ${isLight ? 'text-slate-600' : 'text-[#a1a1aa]'}`}>
            {toProfile.loreNote}
          </p>
        </div>

        {moment && <div className={`rank-memory ${major ? 'major' : ''} relative z-10 flex items-center gap-3 text-left mt-4`}>
          <img className="w-20 h-24 object-contain shrink-0" alt="AI.RI"
            src={getAiriSpriteUrl(outfit, moment.rank === 12 ? 'shared_memory' : major ? 'solemn_vow' : 'quiet_approve')} />
          <div><div className="text-[11px] tracking-widest uppercase" style={{ color: accent }}>
            AI.RI · {new Date(moment.at).toLocaleDateString()} {moment.aura && ' · ' + moment.aura}
          </div>
          <p className="text-sm leading-relaxed mt-1">{moment.line}</p>
          </div>
        </div>}
        <div
          className={`relative z-10 mt-5 rounded-[10px] border p-3.5 text-left ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.04] border-white/[0.12]'
          }`}
          style={{ borderColor: `${accent}44` }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: accent }}>
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>{isPreview ? 'Crest preview' : 'Crest collected'} · {toProfile.perkTitle}</span>
          </div>
          <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-slate-600' : 'text-[#cfd6e3]'}`}>
            {toProfile.perkSummary}
          </p>
        </div>

        {/* Dismiss CTA */}
        <button
          type="button"
          onClick={onDismiss}
          data-keep-dark="true"
          data-keep-white="true"
          className="relative z-10 mt-5 w-full py-2.5 px-5 rounded-full text-xs font-semibold uppercase tracking-[0.16em] text-white cursor-pointer transition-transform active:scale-[0.98]"
          style={{
            background: `linear-gradient(90deg, ${accent}, ${toProfile.secondaryHex})`,
            boxShadow: `0 8px 26px -6px ${accent}88`,
          }}
        >
          {isPreview ? 'Close Preview' : 'Continue Forging'}
        </button>
      </div>
    </div>
  );
};
