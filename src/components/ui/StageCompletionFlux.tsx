import type { CSSProperties } from 'react';
import { STAGE_METADATA } from '../../data/kanjiCatalog';
import type { StageNumber } from '../../types/kanji';
import { ProgressiveFluxBar } from './ProgressiveFluxBar';
import './stageCompletionFlux.css';

interface StageCompletionFluxProps {
  stage: StageNumber;
  acquainted: number;
  seen: number;
  total: number;
}

export function StageCompletionFlux({ stage, acquainted, seen, total }: StageCompletionFluxProps) {
  const { title, accentHex } = STAGE_METADATA[stage];
  const completion = Math.round((acquainted / total) * 100);

  return (
    <div
      className="stage-completion-flux"
      data-seen={seen > 0 || undefined}
      style={{ '--stage-flux-accent': accentHex } as CSSProperties}
    >
      <ProgressiveFluxBar
        progress={completion}
        showLabel={false}
        label=""
        size="xs"
        ariaLabel={`${title} kanji progress`}
      />
    </div>
  );
}
