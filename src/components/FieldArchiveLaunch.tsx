import { ArrowRight } from 'lucide-react';
import { getFieldArchiveStats } from '../engine/fieldArchiveEngine';
import type { PlayerSaveData } from '../types/kanji';
import GlowingEffect from './ui/GlowingEffect';
import './fieldArchive.css';

/**
 * Editorial hub launcher for Field Archive (言葉の採集), placed directly above Living Japanese.
 * Kept lightweight so the full Field Archive Studio lazy-loads on demand.
 */
export function FieldArchiveLaunch({ save, open }: { save: PlayerSaveData; open: () => void }) {
  const stats = getFieldArchiveStats(save);

  return (
    <button
      className="fa fa-launch squircle-card squircle-card-interactive"
      data-testid="field-archive-open"
      onClick={open}
    >
      <GlowingEffect targetId="hub-field-archive-launch" targetLabel="Main Menu · Field Archive" />
      <span className="fa-seal" lang="ja">
        採
      </span>
      <span className="fa-launch-copy">
        <span className="fa-kicker">
          {stats.total === 0
            ? 'Personal Immersion · Paste News, X, Books & Kanji'
            : `${stats.total} collected · ${stats.due} FSRS due · ${stats.mastered} mastered${
                stats.kanjiBridged > 0 ? ` · ${stats.kanjiBridged} kanji linked` : ''
              }`}
        </span>
        <strong>
          Field Archive <span lang="ja">言葉の採集</span>
        </strong>
        <span>
          Collect real Japanese words and kanji from headlines, X posts, and reading. Study them with FSRS memory, AI.RI, and Ui.
        </span>
      </span>
      <span className="fa-cta">
        Open archive <ArrowRight size={17} />
      </span>
    </button>
  );
}
