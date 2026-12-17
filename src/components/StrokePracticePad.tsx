import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, RotateCcw, Undo2 } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface StrokePracticePadProps {
  kanjiChar: string;
  targetStrokes: number;
  initialShowGhost?: boolean;
  onStrokeStatsChange?: (stats: { strokeCount: number; usedGhost: boolean }) => void;
  compact?: boolean;
}

/**
 * Interactive dark-slate Kanji writing & stroke-count practice canvas.
 * Tracks individual strokes cleanly via Pointer Events for mouse, touch, or stylus.
 */
export function StrokePracticePad({
  kanjiChar,
  targetStrokes,
  initialShowGhost = true,
  onStrokeStatsChange,
  compact = false,
}: StrokePracticePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const activeStrokeRef = useRef<Point[] | null>(null);
  const [showGhost, setShowGhost] = useState(initialShowGhost);
  const [everUsedGhost, setEverUsedGhost] = useState(initialShowGhost);

  // Reset pad when target kanji changes
  useEffect(() => {
    setStrokes([]);
    activeStrokeRef.current = null;
    setShowGhost(initialShowGhost);
    setEverUsedGhost(initialShowGhost);
  }, [kanjiChar, initialShowGhost]);

  useEffect(() => {
    onStrokeStatsChange?.({ strokeCount: strokes.length, usedGhost: everUsedGhost });
  }, [strokes.length, everUsedGhost, onStrokeStatsChange]);

  const drawAll = (allStrokes: Point[][], currentStroke: Point[] | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const renderStroke = (pts: Point[]) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#f2f5fa';
      ctx.lineWidth = compact ? 5.5 : 7;
      ctx.shadowColor = 'rgba(224, 82, 70, 0.25)';
      ctx.shadowBlur = 4;

      if (pts.length === 1) {
        ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = '#f2f5fa';
        ctx.fill();
        return;
      }

      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    };

    for (const s of allStrokes) {
      renderStroke(s);
    }
    if (currentStroke) {
      renderStroke(currentStroke);
    }
  };

  useEffect(() => {
    drawAll(strokes, activeStrokeRef.current);
  });

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalPoint(e);
    activeStrokeRef.current = [pt];
    drawAll(strokes, activeStrokeRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    const pt = getLocalPoint(e);
    activeStrokeRef.current.push(pt);
    drawAll(strokes, activeStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (finished.length > 0) {
      setStrokes((prev) => [...prev, finished]);
    }
  };

  const handleUndo = () => {
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setStrokes([]);
  };

  const toggleGhost = () => {
    setShowGhost((prev) => {
      const next = !prev;
      if (next) setEverUsedGhost(true);
      return next;
    });
  };

  const exactMatch = strokes.length === targetStrokes;
  const sizePx = compact ? 220 : 280;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="relative overflow-hidden rounded-[22px] bg-[#0c0f15] border border-white/10 shadow-[inset_0_2px_18px_rgba(0,0,0,0.75)] select-none touch-none"
        style={{ width: sizePx, height: sizePx }}
      >
        {/* Traditional 4-quadrant calligraphy crosshair grid */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" strokeWidth="0.6" />
          <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" strokeWidth="0.6" />
          <rect x="8" y="8" width="84" height="84" rx="6" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.6" />
        </svg>

        {/* Optional Ghost Kanji Guide */}
        {showGhost && (
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none select-none font-[var(--font-kanji)] text-white/[0.11]"
            style={{ fontSize: compact ? '148px' : '188px', lineHeight: 1 }}
            aria-hidden="true"
          >
            {kanjiChar}
          </div>
        )}

        <canvas
          ref={canvasRef}
          width={320}
          height={320}
          data-testid="stroke-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative z-10 w-full h-full cursor-crosshair"
        />
      </div>

      {/* Stroke Counter & Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
        <div className="font-mono tabular-nums text-[#b5bfd3]">
          Strokes:{' '}
          <span
            className={
              exactMatch
                ? 'text-[#68e6b0] font-semibold'
                : strokes.length > targetStrokes
                  ? 'text-[#f06464] font-semibold'
                  : 'text-white font-semibold'
            }
          >
            {strokes.length}
          </span>{' '}
          / {targetStrokes}
          {exactMatch && <span className="ml-1.5 text-[#68e6b0]">· Exact</span>}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleGhost}
            className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[#d5dce8] whitespace-nowrap"
          >
            {showGhost ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showGhost ? 'Hide Guide' : 'Show Guide'}
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            aria-label="Undo last stroke"
            className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 border border-white/10 text-[#d5dce8] whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokes.length === 0}
            aria-label="Clear stroke canvas"
            className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 border border-white/10 text-[#d5dce8] whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
