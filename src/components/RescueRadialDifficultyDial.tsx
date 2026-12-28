import React, { useCallback, useRef } from 'react';
import {
  RESCUE_WORKSHOP_DIFFICULTY_SPECS,
  type RescueWorkshopDifficulty,
} from '../types/rescueWorkshop';
import { playSound } from '../engine/soundEngine';

interface RescueRadialDifficultyDialProps {
  value: RescueWorkshopDifficulty;
  onChange: (level: RescueWorkshopDifficulty) => void;
  locked?: boolean;
  size?: number;
}

const LEVELS: readonly RescueWorkshopDifficulty[] = [1, 2, 3, 4, 5];

// Arc geometry spanning 240 degrees (-120deg to +120deg around top center)
const START_DEG = -210;
const END_DEG = 30;
const SPAN_DEG = END_DEG - START_DEG; // 240deg
const SECTOR_DEG = SPAN_DEG / 5; // 48deg per level
const GAP_DEG = 3.5;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const RescueRadialDifficultyDial: React.FC<RescueRadialDifficultyDialProps> = ({
  value,
  onChange,
  locked = false,
  size = 216,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const cx = size / 2;
  const cy = size / 2 + 8;
  const rOuter = size * 0.44;
  const rInner = size * 0.305;
  const activeSpec = RESCUE_WORKSHOP_DIFFICULTY_SPECS[value];

  const selectLevel = useCallback(
    (lvl: RescueWorkshopDifficulty) => {
      if (locked || lvl === value) return;
      playSound('uiClick');
      onChange(lvl);
    },
    [locked, value, onChange]
  );

  const pickFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (locked || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const dx = clientX - (rect.left + (cx / size) * rect.width);
      const dy = clientY - (rect.top + (cy / size) * rect.height);
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      // Normalize into [-240..120] so START_DEG (-210) to END_DEG (30) is contiguous
      if (deg > 90) deg -= 360;
      const clamped = Math.max(START_DEG, Math.min(END_DEG - 0.01, deg));
      const idx = Math.floor((clamped - START_DEG) / SECTOR_DEG);
      const lvl = LEVELS[Math.max(0, Math.min(4, idx))];
      selectLevel(lvl);
    },
    [locked, cx, cy, size, selectLevel]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (locked) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectLevel(Math.min(5, value + 1) as RescueWorkshopDifficulty);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      selectLevel(Math.max(1, value - 1) as RescueWorkshopDifficulty);
    } else if (/^[1-5]$/.test(e.key)) {
      e.preventDefault();
      selectLevel(Number(e.key) as RescueWorkshopDifficulty);
    }
  };

  // Compute subtle needle angle for active level center
  const needleAngle = START_DEG + (value - 0.5) * SECTOR_DEG;
  const needleTip = polarToCartesian(cx, cy, rInner - 5, needleAngle);

  return (
    <div
      data-testid="rescue-radial-dial"
      className={`flex flex-col items-center select-none ${locked ? 'opacity-75' : ''}`}
    >
      <div
        role="radiogroup"
        aria-label="Sentence Difficulty Level 1 to 5"
        tabIndex={locked ? -1 : 0}
        onKeyDown={handleKeyDown}
        className="relative outline-none focus-visible:ring-1 focus-visible:ring-white/30 rounded-full"
        style={{ width: size, height: Math.round(size * 0.86) }}
      >
        <svg
          ref={svgRef}
          width={size}
          height={Math.round(size * 0.86)}
          viewBox={`0 0 ${size} ${Math.round(size * 0.86)}`}
          className={locked ? 'cursor-not-allowed' : 'cursor-pointer touch-none'}
          onPointerDown={(e) => {
            if (locked) return;
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            pickFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current || locked) return;
            pickFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          {/* Subtle obsidian outer ring track */}
          <circle
            cx={cx}
            cy={cy}
            r={rOuter + 5}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
          />

          {/* 5 Radial Difficulty Arc Sectors */}
          {LEVELS.map((lvl, idx) => {
            const spec = RESCUE_WORKSHOP_DIFFICULTY_SPECS[lvl];
            const sDeg = START_DEG + idx * SECTOR_DEG + GAP_DEG / 2;
            const eDeg = START_DEG + (idx + 1) * SECTOR_DEG - GAP_DEG / 2;
            const midDeg = (sDeg + eDeg) / 2;
            const labelPos = polarToCartesian(cx, cy, (rOuter + rInner) / 2, midDeg);
            const isSelected = value === lvl;
            const isPassed = lvl <= value;

            return (
              <g
                key={lvl}
                data-testid={`radial-dial-lvl-${lvl}`}
                role="radio"
                aria-checked={isSelected}
                aria-label={`Level ${lvl}: ${spec.shortLabel}`}
                onClick={(e) => {
                  e.stopPropagation();
                  selectLevel(lvl);
                }}
              >
                <path
                  d={describeArc(cx, cy, rOuter, rInner, sDeg, eDeg)}
                  fill={
                    isSelected
                      ? spec.accentHex
                      : isPassed
                        ? `${spec.accentHex}38`
                        : 'rgba(255,255,255,0.045)'
                  }
                  stroke={
                    isSelected
                      ? '#ffffff'
                      : isPassed
                        ? `${spec.accentHex}85`
                        : 'rgba(255,255,255,0.1)'
                  }
                  strokeWidth={isSelected ? 1.5 : 1}
                  style={{ transition: 'fill 160ms ease, stroke 160ms ease' }}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isSelected ? 700 : 600}
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                  fill={isSelected ? '#050507' : isPassed ? '#f8fafc' : '#94a3b8'}
                  style={{ pointerEvents: 'none' }}
                >
                  {lvl}
                </text>
              </g>
            );
          })}

          {/* Center Pitch-Dark Hub + Pointer Dot */}
          <circle
            cx={cx}
            cy={cy}
            r={rInner - 10}
            fill="#07080c"
            stroke={`${activeSpec.accentHex}55`}
            strokeWidth="1.2"
          />
          <circle
            cx={needleTip.x}
            cy={needleTip.y}
            r="3.2"
            fill={activeSpec.accentHex}
          />
        </svg>

        {/* Center Readout Overlay */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
          style={{ paddingTop: 14 }}
        >
          <span
            className="font-mono text-2xl font-bold tracking-tight leading-none"
            style={{ color: activeSpec.accentHex }}
          >
            Lv.{value}
          </span>
          <span className="text-[11px] font-[var(--font-jp)] text-white mt-1">
            {activeSpec.jpTag}
          </span>
          <span className="text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#94a3b8] mt-0.5">
            {locked ? 'LOCKED' : activeSpec.shortLabel}
          </span>
        </div>
      </div>

      {/* Rubric description directly under dial */}
      <p className="text-[11px] text-[#cbd5e1] text-center max-w-[280px] leading-snug -mt-1">
        {activeSpec.summary}
      </p>
    </div>
  );
};
