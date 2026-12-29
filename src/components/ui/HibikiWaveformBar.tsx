import { Pause, Play, RotateCcw } from 'lucide-react';

export interface HibikiWaveformBarProps {
  speaking: boolean;
  label?: string;
  speed?: number;
  onToggleSpeed?: () => void;
  onPlay?: () => void;
  replayCount?: number;
  compact?: boolean;
  className?: string;
}

const BAR_HEIGHTS = [
  0.26, 0.44, 0.68, 0.38, 0.82, 0.96, 0.54, 0.76, 0.42, 0.88,
  0.64, 0.34, 0.92, 0.72, 0.48, 0.84, 0.58, 0.36, 0.78, 0.98,
  0.62, 0.40, 0.86, 0.52, 0.32, 0.74, 0.90, 0.46, 0.66, 0.30,
] as const;

const HIBIKI_WAVEFORM_CSS = `
.hibiki-wave-bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 15px;
  background: #050506;
  border: 1px solid rgba(34, 211, 238, 0.22);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.04),
    0 8px 28px rgba(0, 0, 0, 0.45);
  overflow: hidden;
  transition: border-color 220ms ease, box-shadow 220ms ease;
}

.hibiki-wave-bar[data-speaking="true"] {
  border-color: rgba(34, 211, 238, 0.58);
  box-shadow:
    inset 0 0 24px rgba(6, 182, 212, 0.12),
    0 0 22px rgba(6, 182, 212, 0.18),
    0 0 12px rgba(253, 230, 138, 0.08);
}

.hibiki-wave-bar[data-compact="true"] {
  gap: 9px;
  padding: 8px 11px;
  border-radius: 12px;
}

.hibiki-wave-play {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid rgba(34, 211, 238, 0.42);
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.22), rgba(5, 5, 6, 0.94));
  color: #ecfeff;
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: transform 150ms ease, border-color 180ms ease, background 180ms ease;
}

.hibiki-wave-bar[data-compact="true"] .hibiki-wave-play {
  min-height: 30px;
  padding: 0 10px;
  font-size: 11.5px;
}

.hibiki-wave-play:hover {
  border-color: #22d3ee;
  background: linear-gradient(135deg, rgba(34, 211, 238, 0.34), rgba(6, 182, 212, 0.14));
  transform: translateY(-1px);
}

.hibiki-wave-play:focus-visible {
  outline: 2px solid #22d3ee;
  outline-offset: 2px;
}

.hibiki-wave-stage {
  position: relative;
  flex: 1 1 auto;
  min-width: 84px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hibiki-wave-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(165, 243, 252, 0.85);
}

.hibiki-wave-meta-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hibiki-wave-glyph {
  color: #fde68a;
  font-size: 12px;
  font-weight: 700;
}

.hibiki-wave-track {
  position: relative;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 0 4px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.05);
  overflow: hidden;
}

.hibiki-wave-bar[data-compact="true"] .hibiki-wave-track {
  height: 24px;
  gap: 2px;
}

.hibiki-wave-axis {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.25), rgba(253, 230, 138, 0.22), transparent);
  pointer-events: none;
}

.hibiki-wave-pillar {
  position: relative;
  z-index: 1;
  flex: 1 1 0;
  min-width: 2px;
  height: calc(var(--hb-h, 0.5) * 100%);
  border-radius: 999px;
  background: linear-gradient(180deg, #fde68a 0%, #22d3ee 48%, #06b6d4 100%);
  opacity: 0.34;
  transform: scaleY(0.42);
  transform-origin: center;
  transition: opacity 220ms ease, transform 220ms ease;
}

.hibiki-wave-bar[data-speaking="true"] .hibiki-wave-pillar {
  opacity: 0.96;
  animation: hibikiResonate var(--hb-dur, 900ms) ease-in-out var(--hb-delay, 0ms) infinite alternate;
  box-shadow: 0 0 8px rgba(34, 211, 238, 0.35);
}

.hibiki-wave-scanline {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -18%;
  width: 18%;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(34, 211, 238, 0.08) 45%,
    rgba(253, 230, 138, 0.55) 85%,
    rgba(34, 211, 238, 0.85) 100%
  );
  opacity: 0;
  pointer-events: none;
  z-index: 2;
}

.hibiki-wave-bar[data-speaking="true"] .hibiki-wave-scanline {
  opacity: 1;
  animation: hibikiScan 1.9s cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.hibiki-wave-controls {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.hibiki-wave-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  background: rgba(17, 17, 20, 0.92);
  border: 1px solid rgba(253, 230, 138, 0.28);
  color: #fde68a;
  font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  white-space: nowrap;
}

button.hibiki-wave-pill {
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
}

button.hibiki-wave-pill:hover {
  border-color: #fde68a;
  background: rgba(253, 230, 138, 0.14);
}

button.hibiki-wave-pill:focus-visible {
  outline: 2px solid #fde68a;
  outline-offset: 2px;
}

.hibiki-wave-replays {
  border-color: rgba(255, 255, 255, 0.14);
  color: rgba(226, 232, 240, 0.85);
}

@keyframes hibikiResonate {
  0% {
    transform: scaleY(0.26);
    opacity: 0.62;
  }
  100% {
    transform: scaleY(1);
    opacity: 1;
  }
}

@keyframes hibikiScan {
  0% {
    transform: translateX(0%);
  }
  100% {
    transform: translateX(660%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hibiki-wave-bar[data-speaking="true"] .hibiki-wave-pillar,
  .hibiki-wave-bar[data-speaking="true"] .hibiki-wave-scanline {
    animation: none !important;
  }
  .hibiki-wave-bar[data-speaking="true"] .hibiki-wave-pillar {
    transform: scaleY(0.76);
    opacity: 0.9;
  }
  .hibiki-wave-bar[data-speaking="true"] .hibiki-wave-scanline {
    opacity: 0;
  }
  .hibiki-wave-bar,
  .hibiki-wave-play,
  .hibiki-wave-pillar {
    transition: none !important;
  }
}

[data-theme="light"] .hibiki-wave-bar {
  background: #0b1219;
  border-color: rgba(6, 182, 212, 0.42);
}
`;

export function HibikiWaveformBar({
  speaking,
  label = 'Play spoken clip',
  speed = 1.0,
  onToggleSpeed,
  onPlay,
  replayCount = 0,
  compact = false,
  className = '',
}: HibikiWaveformBarProps) {
  const speedText = `${speed.toFixed(speed % 1 === 0 ? 1 : 2)}×`;
  const bars = compact ? BAR_HEIGHTS.slice(0, 18) : BAR_HEIGHTS;
  const playLabel = speaking ? 'Playing' : replayCount > 0 ? 'Replay' : 'Play';

  return (
    <div
      className={`hibiki-wave-bar ${className}`.trim()}
      data-speaking={speaking ? 'true' : 'false'}
      data-compact={compact ? 'true' : 'false'}
      data-testid="hibiki-waveform-bar"
      role="region"
      aria-label={label}
    >
      <style>{HIBIKI_WAVEFORM_CSS}</style>

      {onPlay && (
        <button
          type="button"
          data-sfx="custom"
          className="hibiki-wave-play"
          data-testid="hibiki-waveform-play-btn"
          aria-label={replayCount > 0 ? `Replay audio: ${label}` : `Play audio: ${label}`}
          onClick={onPlay}
        >
          {speaking ? (
            <Pause size={compact ? 12 : 14} />
          ) : replayCount > 0 ? (
            <RotateCcw size={compact ? 12 : 14} />
          ) : (
            <Play size={compact ? 12 : 14} />
          )}
          <span>{playLabel}</span>
        </button>
      )}

      <div className="hibiki-wave-stage">
        {!compact && (
          <div className="hibiki-wave-meta">
            <span className="hibiki-wave-meta-label">
              <span className="hibiki-wave-glyph" lang="ja">
                響
              </span>
              <span>{speaking ? 'Listening resonance active' : label}</span>
            </span>
            <span>{replayCount > 0 ? 'Audio heard' : 'Audio veiled'}</span>
          </div>
        )}

        <div className="hibiki-wave-track" aria-hidden="true">
          <div className="hibiki-wave-axis" />
          <div className="hibiki-wave-scanline" />
          {bars.map((height, idx) => (
            <span
              key={idx}
              className="hibiki-wave-pillar"
              style={{
                ['--hb-h' as string]: String(height),
                ['--hb-delay' as string]: `${(idx * 55) % 420}ms`,
                ['--hb-dur' as string]: `${620 + (idx % 5) * 140}ms`,
              }}
            />
          ))}
        </div>
      </div>

      <div className="hibiki-wave-controls">
        {replayCount > 0 && (
          <span
            className="hibiki-wave-pill hibiki-wave-replays"
            data-testid="hibiki-replay-count"
            aria-label={`Replayed ${replayCount} times`}
          >
            {replayCount}× played
          </span>
        )}
        {onToggleSpeed ? (
          <button
            type="button"
            className="hibiki-wave-pill"
            data-testid="hibiki-speed-toggle"
            aria-label={`Speech speed ${speedText}. Click to toggle pace.`}
            onClick={onToggleSpeed}
          >
            {speedText}
          </button>
        ) : (
          <span className="hibiki-wave-pill">{speedText}</span>
        )}
      </div>
    </div>
  );
}
