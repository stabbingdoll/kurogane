import { ArrowRight } from 'lucide-react';
import type { PlayerSaveData } from '../types/kanji';
import GlowingEffect from './ui/GlowingEffect';
import './living.css';

const TOTAL_LIVING_ROUTES = 60;
const TOTAL_IMMERSION_SNIPPETS = 60;

/**
 * Lightweight Noir hub launcher for Living Japanese Studio.
 * Kept separate from LivingJapanese.tsx so the full Living Studio + Immersion Feed
 * code-splits into its own lazy chunk on demand.
 */
export function LivingLaunch({ save, open }: { save: PlayerSaveData; open: () => void }) {
  const items = save.living?.items ?? {};
  const completed = Object.entries(items).filter(
    ([key, val]) => key.endsWith('/transfer') && val.complete
  ).length;
  const immersionRead = Object.entries(items).filter(
    ([key, val]) => key.endsWith('/immersion') && val.complete
  ).length;
  const focusCount = save.living?.focus?.length ?? 0;
  const activeTraps = Object.values(save.living?.grammarWeaknesses ?? {}).filter(
    (w) => w.misses > w.recoveries
  ).length;

  return (
    <button
      className="lj lj-launch squircle-card squircle-card-interactive"
      data-testid="living-open"
      onClick={open}
    >
      <GlowingEffect targetId="hub-living-launch" targetLabel="Main Menu · Living Japanese Studio" />
      <span className="lj-sign" lang="ja">
        話
      </span>
      <span>
        <span className="lj-kicker">
          Conversations · {completed}/{TOTAL_LIVING_ROUTES}
          {immersionRead > 0 ? ` · ${immersionRead}/${TOTAL_IMMERSION_SNIPPETS} i+1` : ` · +${TOTAL_IMMERSION_SNIPPETS} i+1 Feed`}
          {focusCount > 0 ? ` · ${focusCount} focus` : ''}
          {activeTraps > 0 ? ` · ${activeTraps} trap${activeTraps > 1 ? 's' : ''}` : ''}
        </span>
        <strong>
          Living Japanese <span lang="ja">生きた日本語</span>
        </strong>
        <span>
          Speak real Japanese, train FSRS spaced recall, read i+1 feeds, and sync directly with Mode 1 &amp; Auras.
        </span>
      </span>
      <span className="lj-cta">
        Open studio <ArrowRight size={17} />
      </span>
    </button>
  );
}
