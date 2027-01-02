import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Play, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import {
  evaluateDrawnStroke,
  evaluateWholeKanjiDrawing,
  getCachedKanjiStrokes,
  KANJIVG_VIEWBOX_SIZE,
  loadKanjiVgStrokeMap,
  loadStrokeGuidePreference,
  resolveInitialGuideVisibility,
  sampleKanjiVgStroke,
  saveStrokeGuidePreference,
  STROKE_GUIDE_CHANGE_EVENT,
  StrokeEvaluationResult,
  StrokeFiveMetrics,
  StrokePoint,
  StrokeStrictness,
  WholeKanjiEvaluation,
} from '../engine/kanjiStrokeEngine';
import { playSound } from '../engine/soundEngine';

function userPointsToSvgPath(pts: readonly StrokePoint[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    const p = pts[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.1).toFixed(1)} ${p.y.toFixed(1)}`;
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export interface StrokeCompletionSummary {
  kanjiChar: string;
  strokeCount: number;
  avgAccuracy: number;
  mistakes: number;
  backwardsCount: number;
  wrongOrderCount: number;
  usedGhost: boolean;
  strictness: StrokeStrictness;
  wholeEval?: WholeKanjiEvaluation;
}

export interface StrokeEventFeedback {
  accepted: boolean;
  strokeIndex: number;
  totalStrokes: number;
  accuracy: number;
  status: StrokeEvaluationResult['status'];
  feedback: string;
  matchedLaterStrokeNum?: number;
}

interface StrokePracticePadProps {
  kanjiChar: string;
  targetStrokes: number;
  initialShowGhost?: boolean;
  /** Scaffolding mode: guided (full + active dot), ghost (outline), start_dot (start cue), blind (pure recall) */
  strictness?: StrokeStrictness;
  /** Optional live Aura 2.0 accent hex for reactive calligraphy halo & completed ink glow */
  auraAccentHex?: string;
  auraSecondaryHex?: string;
  auraTier?: number;
  /** True during Blind Kanken Exam: locks blind mode, hides Guide/Play/Undo/Clear, disables start-dot & auto-demo peeking */
  examMode?: boolean;
  /** True when the pad should stop accepting strokes (e.g., 3-strike exam failure) */
  disabled?: boolean;
  /** Whether to show the glowing reactive Aura halo (true for graduated kanji & Blind Exams; calm ink frame for ungraduated drills) */
  showAuraHalo?: boolean;
  onStrokeStatsChange?: (stats: {
    strokeCount: number;
    totalStrokes: number;
    usedGhost: boolean;
    avgAccuracy?: number;
    mistakes?: number;
    isComplete?: boolean;
  }) => void;
  onStrokeEvaluated?: (ev: StrokeEventFeedback) => void;
  onComplete?: (summary: StrokeCompletionSummary) => void;
  compact?: boolean;
  /** Increment to cleanly reset the pad for another rep on the same kanji */
  resetKey?: number;
}

const CANVAS_SCALE = 3; // 327x327 internal pixels = exact 3x of KanjiVG 109x109 coordinate space
const CANVAS_PX = KANJIVG_VIEWBOX_SIZE * CANVAS_SCALE;

/**
 * KanjiVG-Powered Japanese Calligraphy & Stroke-Order Verification Pad.
 * Verifies every stroke's exact order, direction (detecting backwards & out-of-order draws),
 * and geometric shape against official MEXT/KanjiVG stroke vectors, with animated playback,
 * progressive scaffolding, auto-demo coaching after 2 misses, and a reactive Aura 2.0 halo!
 */
export function StrokePracticePad({
  kanjiChar,
  targetStrokes,
  initialShowGhost = true,
  strictness: propStrictness,
  auraAccentHex = '#e63946',
  auraSecondaryHex = '#f5efe6',
  auraTier = 0,
  examMode = false,
  disabled = false,
  showAuraHalo = true,
  onStrokeStatsChange,
  onStrokeEvaluated,
  onComplete,
  compact = false,
  resetKey = 0,
}: StrokePracticePadProps) {
  const effectiveStrictness: StrokeStrictness = examMode
    ? 'blind'
    : (propStrictness ?? (initialShowGhost ? 'guided' : 'blind'));

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<StrokePoint[] | null>(null);
  const [rejectedFlashStroke, setRejectedFlashStroke] = useState<StrokePoint[] | null>(null);
  const rejectTimerRef = useRef<number | null>(null);

  // Loaded KanjiVG SVG paths for this character
  const [kanjiPaths, setKanjiPaths] = useState<string[] | null>(() =>
    getCachedKanjiStrokes(kanjiChar)
  );
  const [loadingVectors, setLoadingVectors] = useState<boolean>(
    () => !getCachedKanjiStrokes(kanjiChar)
  );

  // Verification progress state (retains player's ACTUAL drawn ink!)
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [strokeAccuracies, setStrokeAccuracies] = useState<number[]>([]);
  const [strokeMetricsList, setStrokeMetricsList] = useState<StrokeFiveMetrics[]>([]);
  const [acceptedUserStrokes, setAcceptedUserStrokes] = useState<StrokePoint[][]>([]);
  const [displayedUserStrokes, setDisplayedUserStrokes] = useState<StrokePoint[][]>([]);
  const [compareRef, setCompareRef] = useState<boolean>(false);
  const [lastWholeEval, setLastWholeEval] = useState<WholeKanjiEvaluation | null>(null);
  const [mistakes, setMistakes] = useState<number>(0);
  const [backwardsCount, setBackwardsCount] = useState<number>(0);
  const [wrongOrderCount, setWrongOrderCount] = useState<number>(0);
  const [consecutiveMissesOnStroke, setConsecutiveMissesOnStroke] = useState<number>(0);
  const [completedFired, setCompletedFired] = useState<boolean>(false);

  // Freehand fallback (only if KanjiVG somehow failed to load offline)
  const [fallbackStrokes, setFallbackStrokes] = useState<StrokePoint[][]>([]);

  // Guide visibility toggle — remembers user's manual ON/OFF choice across cards, reps, modes & reloads!
  const [showGuide, setShowGuide] = useState<boolean>(() =>
    resolveInitialGuideVisibility({
      examMode,
      strictness: effectiveStrictness,
      savedPref: loadStrokeGuidePreference(),
    })
  );
  const [everUsedGhost, setEverUsedGhost] = useState<boolean>(() =>
    resolveInitialGuideVisibility({
      examMode,
      strictness: effectiveStrictness,
      savedPref: loadStrokeGuidePreference(),
    })
  );

  // Stable callback refs so inline parent handlers never trigger effect re-run loops
  const onStrokeStatsChangeRef = useRef(onStrokeStatsChange);
  onStrokeStatsChangeRef.current = onStrokeStatsChange;
  const onStrokeEvaluatedRef = useRef(onStrokeEvaluated);
  onStrokeEvaluatedRef.current = onStrokeEvaluated;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Live feedback pill
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'neutral' | 'ok' | 'warn' | 'complete';
    text: string;
  } | null>(null);

  // Stroke animation state (full Play Order OR single-stroke coaching auto-demo)
  const [animMode, setAnimMode] = useState<'none' | 'all' | 'single'>('none');
  const [animStrokeIdx, setAnimStrokeIdx] = useState<number>(0);
  const [animProgress, setAnimProgress] = useState<number>(0); // 0..1 within animStrokeIdx
  const animRafRef = useRef<number | null>(null);

  // Load KanjiVG strokes lazily (cached globally after first fetch)
  useEffect(() => {
    let cancelled = false;
    const cached = getCachedKanjiStrokes(kanjiChar);
    if (cached) {
      setKanjiPaths(cached);
      setLoadingVectors(false);
      return;
    }
    setLoadingVectors(true);
    loadKanjiVgStrokeMap().then((map) => {
      if (cancelled) return;
      setKanjiPaths(map[kanjiChar] ?? null);
      setLoadingVectors(false);
    });
    return () => {
      cancelled = true;
    };
  }, [kanjiChar]);

  // Pre-sample all KanjiVG strokes into 32-pt normalized polylines once per kanji
  const sampledStrokes = useMemo<StrokePoint[][]>(() => {
    if (!kanjiPaths || kanjiPaths.length === 0) return [];
    return kanjiPaths.map((d) => sampleKanjiVgStroke(d, 32));
  }, [kanjiPaths]);

  const effectiveTotalStrokes =
    kanjiPaths && kanjiPaths.length > 0 ? kanjiPaths.length : Math.max(1, targetStrokes);

  const isComplete =
    kanjiPaths && kanjiPaths.length > 0
      ? completedCount >= kanjiPaths.length
      : fallbackStrokes.length >= targetStrokes;

  const avgAccuracy = useMemo(() => {
    if (strokeAccuracies.length === 0) return 0;
    return Math.round(
      strokeAccuracies.reduce((sum, v) => sum + v, 0) / strokeAccuracies.length
    );
  }, [strokeAccuracies]);

  // Sync manual Guide ON/OFF preference across any simultaneously mounted StrokePracticePad instances
  useEffect(() => {
    if (examMode || typeof window === 'undefined') return;
    const onPrefChange = (ev: Event) => {
      const next = (ev as CustomEvent<boolean>).detail;
      if (typeof next === 'boolean') {
        setShowGuide(next);
        if (next) setEverUsedGhost(true);
      }
    };
    window.addEventListener(STROKE_GUIDE_CHANGE_EVENT, onPrefChange);
    return () => window.removeEventListener(STROKE_GUIDE_CHANGE_EVENT, onPrefChange);
  }, [examMode]);

  // Reset pad cleanly whenever kanji, strictness, or resetKey changes (preserving saved Guide OFF/ON memory!)
  useEffect(() => {
    if (animRafRef.current) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (rejectTimerRef.current) {
      window.clearTimeout(rejectTimerRef.current);
      rejectTimerRef.current = null;
    }
    activeStrokeRef.current = null;
    setRejectedFlashStroke(null);
    setCompletedCount(0);
    setStrokeAccuracies([]);
    setAcceptedUserStrokes([]);
    setDisplayedUserStrokes([]);
    setStrokeMetricsList([]);
    setLastWholeEval(null);
    setCompareRef(false);
    setMistakes(0);
    setBackwardsCount(0);
    setWrongOrderCount(0);
    setConsecutiveMissesOnStroke(0);
    setCompletedFired(false);
    setFallbackStrokes([]);
    setAnimMode('none');
    setAnimStrokeIdx(0);
    setAnimProgress(0);
    setFeedbackBanner(null);
    const showInit = resolveInitialGuideVisibility({
      examMode,
      strictness: effectiveStrictness,
      savedPref: loadStrokeGuidePreference(),
    });
    setShowGuide(showInit);
    setEverUsedGhost(showInit);
  }, [kanjiChar, effectiveStrictness, examMode, resetKey]);

  // Notify parent whenever verified stroke stats change (via stable ref — never loops on inline callbacks!)
  useEffect(() => {
    const count =
      kanjiPaths && kanjiPaths.length > 0 ? completedCount : fallbackStrokes.length;
    onStrokeStatsChangeRef.current?.({
      strokeCount: count,
      totalStrokes: effectiveTotalStrokes,
      usedGhost: everUsedGhost,
      avgAccuracy,
      mistakes,
      isComplete,
    });
  }, [
    kanjiChar,
    resetKey,
    completedCount,
    fallbackStrokes.length,
    effectiveTotalStrokes,
    kanjiPaths,
    everUsedGhost,
    avgAccuracy,
    mistakes,
    isComplete,
  ]);

  // Animated stroke playback loop (Full Order OR Single Stroke Coaching)
  const startAnimation = useCallback(
    (mode: 'all' | 'single', startIdx: number) => {
      if (!kanjiPaths || kanjiPaths.length === 0) return;
      if (animRafRef.current) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      const safeStart = Math.max(0, Math.min(kanjiPaths.length - 1, startIdx));
      const endIdx = mode === 'single' ? safeStart : kanjiPaths.length - 1;
      setAnimMode(mode);
      setAnimStrokeIdx(safeStart);
      setAnimProgress(0);

      const strokeDurationMs = mode === 'single' ? 620 : 470;
      const pauseBetweenMs = 150;
      let curIdx = safeStart;
      let phaseStart = performance.now();

      const tick = (now: number) => {
        const elapsed = now - phaseStart;
        if (elapsed <= strokeDurationMs) {
          const p = Math.min(1, elapsed / strokeDurationMs);
          // Smooth ease-out-cubic brush motion
          const eased = 1 - Math.pow(1 - p, 2.2);
          setAnimStrokeIdx(curIdx);
          setAnimProgress(eased);
          animRafRef.current = requestAnimationFrame(tick);
        } else if (elapsed <= strokeDurationMs + pauseBetweenMs) {
          setAnimStrokeIdx(curIdx);
          setAnimProgress(1);
          animRafRef.current = requestAnimationFrame(tick);
        } else {
          if (curIdx < endIdx) {
            curIdx += 1;
            phaseStart = now;
            setAnimStrokeIdx(curIdx);
            setAnimProgress(0);
            animRafRef.current = requestAnimationFrame(tick);
          } else {
            setAnimMode('none');
            animRafRef.current = null;
          }
        }
      };

      animRafRef.current = requestAnimationFrame(tick);
    },
    [kanjiPaths]
  );

  useEffect(() => {
    return () => {
      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
      if (rejectTimerRef.current) window.clearTimeout(rejectTimerRef.current);
    };
  }, []);

  // Draw live active pointer stroke & temporary crimson rejected flash on HTML5 canvas
  const redrawCanvas = useCallback(
    (currentStroke: StrokePoint[] | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const paintCurve = (pts: StrokePoint[], color: string, shadow: string, widthPx: number) => {
        if (pts.length === 0) return;
        ctx.save();
        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = color;
        ctx.lineWidth = widthPx;
        ctx.shadowColor = shadow;
        ctx.shadowBlur = compact ? 5 : 8;

        if (pts.length === 1) {
          ctx.arc(
            pts[0].x * CANVAS_SCALE,
            pts[0].y * CANVAS_SCALE,
            widthPx / 2,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = color;
          ctx.fill();
          ctx.restore();
          return;
        }

        ctx.moveTo(pts[0].x * CANVAS_SCALE, pts[0].y * CANVAS_SCALE);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = ((pts[i].x + pts[i + 1].x) / 2) * CANVAS_SCALE;
          const midY = ((pts[i].y + pts[i + 1].y) / 2) * CANVAS_SCALE;
          ctx.quadraticCurveTo(
            pts[i].x * CANVAS_SCALE,
            pts[i].y * CANVAS_SCALE,
            midX,
            midY
          );
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x * CANVAS_SCALE, last.y * CANVAS_SCALE);
        ctx.stroke();
        ctx.restore();
      };

      // Fallback mode strokes if vectors unavailable
      if (!kanjiPaths || kanjiPaths.length === 0) {
        for (const s of fallbackStrokes) {
          paintCurve(s, '#f5efe6', auraAccentHex, compact ? 11 : 14);
        }
      }

      // Rejected flash stroke (crimson)
      if (rejectedFlashStroke && rejectedFlashStroke.length > 0) {
        paintCurve(
          rejectedFlashStroke,
          'rgba(251, 113, 133, 0.85)',
          'rgba(244, 63, 94, 0.6)',
          compact ? 10 : 12
        );
      }

      // Active live ink stroke
      if (currentStroke && currentStroke.length > 0) {
        paintCurve(
          currentStroke,
          '#ffffff',
          auraAccentHex,
          compact ? 11.5 : 14.5
        );
      }
    },
    [auraAccentHex, compact, fallbackStrokes, kanjiPaths, rejectedFlashStroke]
  );

  useEffect(() => {
    redrawCanvas(activeStrokeRef.current);
  }, [redrawCanvas]);

  // Convert pointer event into exact KanjiVG 0..109 coordinates
  const getKanjiVgPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * KANJIVG_VIEWBOX_SIZE,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * KANJIVG_VIEWBOX_SIZE,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isComplete || disabled) return;
    // Cancel any running full playback so user can draw immediately
    if (animMode === 'all' && animRafRef.current) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
      setAnimMode('none');
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not have an active pointerId
    }
    const pt = getKanjiVgPoint(e);
    activeStrokeRef.current = [pt];
    redrawCanvas(activeStrokeRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    const pt = getKanjiVgPoint(e);
    const prev = activeStrokeRef.current[activeStrokeRef.current.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.45) {
      activeStrokeRef.current.push(pt);
      redrawCanvas(activeStrokeRef.current);
    }
  };

  const handlePointerUp = () => {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    redrawCanvas(null);

    if (finished.length === 0) return;

    // Fallback path if KanjiVG JSON isn't present
    if (!kanjiPaths || kanjiPaths.length === 0 || sampledStrokes.length === 0) {
      setFallbackStrokes((prev) => [...prev, finished]);
      return;
    }

    if (completedCount >= sampledStrokes.length) return;

    // Betterment 2.0 #10: Honor all 4 distinct strictness modes (guided / ghost / start_dot / blind)
    // instead of collapsing Ghost & Start-Dot into Guided or Blind!
    const activeEvalStrictness: StrokeStrictness = examMode
      ? 'blind'
      : showGuide
        ? effectiveStrictness
        : effectiveStrictness === 'start_dot'
          ? 'start_dot'
          : 'blind';

    const evalRes = evaluateDrawnStroke({
      userPoints: finished,
      kanjiPaths,
      expectedIndex: completedCount,
      strictness: activeEvalStrictness,
      priorAcceptedStrokes: acceptedUserStrokes,
    });

    onStrokeEvaluatedRef.current?.({
      accepted: evalRes.accepted,
      strokeIndex: completedCount,
      totalStrokes: sampledStrokes.length,
      accuracy: evalRes.accuracy,
      status: evalRes.status,
      feedback: evalRes.feedback,
      matchedLaterStrokeNum: evalRes.matchedLaterStrokeNum,
    });

    if (evalRes.accepted) {
      const nextCount = completedCount + 1;
      const nextAccList = [...strokeAccuracies, evalRes.accuracy];
      const nextUserStrokes = [...acceptedUserStrokes, finished];
      // Owner Jan 1 clarification: auto-tidy visually in Guided & Ghost ONLY; Blind/Start-Dot preserve raw user ink!
      const nextDisplayedStrokes = [
        ...displayedUserStrokes,
        evalRes.tidiedPoints ?? finished,
      ];
      const nextMetricsList = [
        ...strokeMetricsList,
        evalRes.fiveMetrics ?? {
          coverage: evalRes.accuracy,
          shape: evalRes.accuracy,
          placement: evalRes.accuracy,
          proportions: evalRes.accuracy,
          order: 100,
        },
      ];
      setCompletedCount(nextCount);
      setStrokeAccuracies(nextAccList);
      setAcceptedUserStrokes(nextUserStrokes);
      setDisplayedUserStrokes(nextDisplayedStrokes);
      setStrokeMetricsList(nextMetricsList);
      setConsecutiveMissesOnStroke(0);
      setRejectedFlashStroke(null);

      if (nextCount >= sampledStrokes.length) {
        const wholeEval = evaluateWholeKanjiDrawing({
          acceptedUserStrokes: nextUserStrokes,
          kanjiPaths,
          strokeMetrics: nextMetricsList,
          strokeAccuracies: nextAccList,
          mistakes,
        });
        setLastWholeEval(wholeEval);
        playSound(wholeEval.overallScore >= 85 ? 'perfect' : 'correct', { combo: 2 });
        setFeedbackBanner({
          tone: 'complete',
          text: `Complete 「${kanjiChar}」 · ${wholeEval.overallScore}% (${wholeEval.coachingTip})`,
        });
        if (!completedFired) {
          setCompletedFired(true);
          onCompleteRef.current?.({
            kanjiChar,
            strokeCount: sampledStrokes.length,
            avgAccuracy: wholeEval.overallScore,
            mistakes,
            backwardsCount,
            wrongOrderCount,
            usedGhost: everUsedGhost,
            strictness: showGuide ? effectiveStrictness : 'blind',
            wholeEval,
          });
        }
      } else {
        playSound('uiClick');
        setFeedbackBanner({
          tone: 'ok',
          text: `Stroke ${nextCount}/${sampledStrokes.length} locked (${evalRes.accuracy}%)`,
        });
      }
    } else {
      // Rejected stroke: flash crimson + helpful order/direction cue (auto-demo only when Guide is ON!)
      playSound('wrong');
      const nextMissStreak = consecutiveMissesOnStroke + 1;
      setMistakes((m) => m + 1);
      if (evalRes.status === 'backwards') setBackwardsCount((b) => b + 1);
      if (evalRes.status === 'wrong_order') setWrongOrderCount((w) => w + 1);
      setConsecutiveMissesOnStroke(nextMissStreak);

      setRejectedFlashStroke(finished);
      if (rejectTimerRef.current) window.clearTimeout(rejectTimerRef.current);
      rejectTimerRef.current = window.setTimeout(() => {
        setRejectedFlashStroke(null);
      }, 460);

      setFeedbackBanner({
        tone: 'warn',
        text:
          !examMode && showGuide && nextMissStreak >= 2
            ? `${evalRes.feedback} Watch stroke #${completedCount + 1} replay.`
            : evalRes.feedback,
      });

      if (!examMode && showGuide && nextMissStreak >= 2) {
        startAnimation('single', completedCount);
      }
    }
  };

  const handleUndo = () => {
    if (kanjiPaths && kanjiPaths.length > 0) {
      if (completedCount === 0) return;
      setCompletedCount((c) => Math.max(0, c - 1));
      setStrokeAccuracies((prev) => prev.slice(0, -1));
      setAcceptedUserStrokes((prev) => prev.slice(0, -1));
      setDisplayedUserStrokes((prev) => prev.slice(0, -1));
      setStrokeMetricsList((prev) => prev.slice(0, -1));
      setLastWholeEval(null);
      setConsecutiveMissesOnStroke(0);
      setCompletedFired(false);
      setFeedbackBanner(null);
    } else {
      setFallbackStrokes((prev) => prev.slice(0, -1));
    }
  };

  const handleClear = () => {
    setCompletedCount(0);
    setStrokeAccuracies([]);
    setAcceptedUserStrokes([]);
    setDisplayedUserStrokes([]);
    setStrokeMetricsList([]);
    setLastWholeEval(null);
    setCompareRef(false);
    setMistakes(0);
    setBackwardsCount(0);
    setWrongOrderCount(0);
    setConsecutiveMissesOnStroke(0);
    setCompletedFired(false);
    setFallbackStrokes([]);
    setRejectedFlashStroke(null);
    setFeedbackBanner(null);
  };

  const toggleGuide = () => {
    playSound('uiClick');
    setShowGuide((prev) => {
      const next = !prev;
      saveStrokeGuidePreference(next);
      if (next) setEverUsedGhost(true);
      return next;
    });
  };

  const handlePlayOrder = () => {
    setEverUsedGhost(true);
    playSound('uiClick');
    startAnimation('all', 0);
  };

  const sizePx = compact ? 228 : 296;
  const shownCount =
    kanjiPaths && kanjiPaths.length > 0 ? completedCount : fallbackStrokes.length;
  const progressRatio = Math.min(1, shownCount / Math.max(1, effectiveTotalStrokes));

  // Active stroke start point & direction arrow (for Guided & Start-Dot cues)
  const activeStrokePts =
    !isComplete && sampledStrokes[completedCount] && sampledStrokes[completedCount].length > 0
      ? sampledStrokes[completedCount]
      : null;
  const activeStartPt = activeStrokePts ? activeStrokePts[0] : null;
  const activeDirPt =
    activeStrokePts && activeStrokePts.length > 4
      ? activeStrokePts[Math.min(5, activeStrokePts.length - 1)]
      : null;

  // Animated brush tip point during Play Order / Single-Stroke Auto-Demo
  const animTipPt = useMemo<StrokePoint | null>(() => {
    if (animMode === 'none') return null;
    const pts = sampledStrokes[animStrokeIdx];
    if (!pts || pts.length === 0) return null;
    const idx = Math.min(pts.length - 1, Math.round(animProgress * (pts.length - 1)));
    return pts[idx];
  }, [animMode, animProgress, animStrokeIdx, sampledStrokes]);

  // Reactive Aura Halo strength (intensifies smoothly as strokes lock in!)
  const haloStrength = isComplete
    ? 0.62
    : Math.min(0.48, 0.14 + auraTier * 0.05 + progressRatio * 0.28);

  const savedGuidePref = loadStrokeGuidePreference();
  const showActiveHighlight =
    !examMode &&
    !isComplete &&
    animMode === 'none' &&
    showGuide &&
    effectiveStrictness === 'guided';

  // If the user explicitly toggled Guide OFF, keep start-dots hidden too until they toggle Guide back ON!
  const showStartDot =
    !examMode &&
    !isComplete &&
    animMode === 'none' &&
    activeStartPt !== null &&
    (showActiveHighlight ||
      (savedGuidePref !== false &&
        (effectiveStrictness === 'start_dot' || consecutiveMissesOnStroke >= 1)));

  return (
    <div className="flex flex-col items-center gap-2.5">
      {/* Live Reactive Aura Halo Frame (glowing for graduated kanji & Blind Exams; clean study ink frame for ungraduated drills) */}
      <div
        className="relative p-[2px] rounded-[24px] transition-all duration-300"
        style={
          showAuraHalo
            ? {
                background: isComplete
                  ? `linear-gradient(135deg, ${auraAccentHex}, ${auraSecondaryHex}, ${auraAccentHex})`
                  : `linear-gradient(135deg, ${auraAccentHex}${Math.round(haloStrength * 255)
                      .toString(16)
                      .padStart(2, '0')}, rgba(255,255,255,0.12), ${auraSecondaryHex}${Math.round(
                      haloStrength * 180
                    )
                      .toString(16)
                      .padStart(2, '0')})`,
                boxShadow: isComplete
                  ? `0 0 32px -4px ${auraAccentHex}88, 0 0 14px -2px ${auraSecondaryHex}55`
                  : `0 0 ${Math.round(14 + progressRatio * 22)}px -6px ${auraAccentHex}${Math.round(
                      haloStrength * 220
                    )
                      .toString(16)
                      .padStart(2, '0')}`,
              }
            : {
                background: isComplete
                  ? 'linear-gradient(135deg, rgba(148,163,184,0.55), rgba(248,250,252,0.45), rgba(148,163,184,0.55))'
                  : 'linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.06))',
              }
        }
      >
        <div
          className="relative overflow-hidden rounded-[22px] bg-[#0a0c12] shadow-[inset_0_2px_20px_rgba(0,0,0,0.82)] select-none touch-none"
          style={{ width: sizePx, height: sizePx }}
        >
          {/* Ambient internal Aura wash breathing subtly with stroke accuracy (only when Aura Halo active!) */}
          {showAuraHalo && (
            <div
              className="absolute inset-0 pointer-events-none transition-opacity duration-500"
              style={{
                opacity: isComplete ? 0.24 : 0.06 + progressRatio * 0.14,
                background: `radial-gradient(circle at 50% 50%, ${auraAccentHex}55 0%, transparent 72%)`,
              }}
            />
          )}

          {/* Layer 1 + 2: Exact 109x109 KanjiVG Grid, Guides, Completed Calligraphic Ink & Demo */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox={`0 0 ${KANJIVG_VIEWBOX_SIZE} ${KANJIVG_VIEWBOX_SIZE}`}
            aria-hidden="true"
          >
            {/* Traditional 4-quadrant calligraphy crosshair grid */}
            <line
              x1="54.5"
              y1="6"
              x2="54.5"
              y2="103"
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3 3"
              strokeWidth="0.65"
            />
            <line
              x1="6"
              y1="54.5"
              x2="103"
              y2="54.5"
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3 3"
              strokeWidth="0.65"
            />
            <rect
              x="7"
              y="7"
              width="95"
              height="95"
              rx="6"
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="0.65"
            />

            {/* KanjiVG Blueprint Paths (NEVER rendered during active blind examMode!) */}
            {kanjiPaths &&
              !examMode &&
              (showGuide || animMode === 'all') &&
              kanjiPaths.map((d, idx) => {
                if (idx < completedCount && animMode === 'none') return null;
                const isNext = idx === completedCount && showActiveHighlight;
                return (
                  <path
                    key={`bp-${idx}`}
                    d={d}
                    fill="none"
                    stroke={
                      isNext
                        ? `${auraAccentHex}aa`
                        : effectiveStrictness === 'ghost'
                          ? 'rgba(255,255,255,0.11)'
                          : 'rgba(255,255,255,0.15)'
                    }
                    strokeWidth={isNext ? 4.3 : 3.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={isNext ? '3.5 3' : undefined}
                  />
                );
              })}

            {/* Optional Reference Overlay when Compare Reference is toggled ON */}
            {kanjiPaths &&
              compareRef &&
              isComplete &&
              kanjiPaths.map((d, idx) => (
                <path
                  key={`cmp-ref-${idx}`}
                  d={d}
                  fill="none"
                  stroke="#38bdf8"
                  strokeOpacity={0.38}
                  strokeWidth={3.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="2.5 2.5"
                />
              ))}

            {/* Completed Player Strokes (auto-tidied in Guided/Ghost; exact raw user handwriting preserved in Blind/Start-Dot!) */}
            {kanjiPaths &&
              animMode !== 'all' &&
              displayedUserStrokes.slice(0, completedCount).map((pts, idx) => {
                const userD = userPointsToSvgPath(pts);
                if (!userD) return null;
                return (
                  <g key={`done-${idx}`}>
                    <path
                      d={userD}
                      fill="none"
                      stroke={auraAccentHex}
                      strokeOpacity={isComplete ? 0.55 : 0.28}
                      strokeWidth={6.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={userD}
                      fill="none"
                      stroke={isComplete ? '#ffffff' : '#f5f0e8'}
                      strokeWidth={4.1}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}

            {/* Animated Playback Strokes (▶ Play Order OR Single-Stroke Coaching Auto-Replay) */}
            {kanjiPaths &&
              animMode !== 'none' &&
              kanjiPaths.map((d, idx) => {
                if (animMode === 'single' && idx !== animStrokeIdx) return null;
                if (animMode === 'all' && idx > animStrokeIdx) return null;
                const isDrawingNow = idx === animStrokeIdx;
                return (
                  <path
                    key={`anim-${idx}`}
                    d={d}
                    fill="none"
                    stroke={isDrawingNow ? '#38bdf8' : '#f5f0e8'}
                    strokeWidth={isDrawingNow ? 4.8 : 4.1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={isDrawingNow ? Math.max(0, 100 - animProgress * 100) : 0}
                  />
                );
              })}

            {/* Moving Luminous Brush Tip during Animation */}
            {animTipPt && (
              <g>
                <circle
                  cx={animTipPt.x}
                  cy={animTipPt.y}
                  r={4.2}
                  fill="#38bdf8"
                  fillOpacity={0.35}
                />
                <circle cx={animTipPt.x} cy={animTipPt.y} r={2.2} fill="#ffffff" />
              </g>
            )}

            {/* Pulsing Numbered Start Dot + Subtle Direction Tick for Next Stroke */}
            {showStartDot && activeStartPt && (
              <g>
                {activeDirPt &&
                  Math.hypot(activeDirPt.x - activeStartPt.x, activeDirPt.y - activeStartPt.y) >
                    1.5 && (
                    <line
                      x1={activeStartPt.x}
                      y1={activeStartPt.y}
                      x2={
                        activeStartPt.x +
                        ((activeDirPt.x - activeStartPt.x) /
                          Math.hypot(
                            activeDirPt.x - activeStartPt.x,
                            activeDirPt.y - activeStartPt.y
                          )) *
                          9.5
                      }
                      y2={
                        activeStartPt.y +
                        ((activeDirPt.y - activeStartPt.y) /
                          Math.hypot(
                            activeDirPt.x - activeStartPt.x,
                            activeDirPt.y - activeStartPt.y
                          )) *
                          9.5
                      }
                      stroke={auraAccentHex}
                      strokeWidth={1.7}
                      strokeLinecap="round"
                      strokeOpacity={0.85}
                    />
                  )}
                <circle
                  cx={activeStartPt.x}
                  cy={activeStartPt.y}
                  r={6.4}
                  fill={auraAccentHex}
                  fillOpacity={0.22}
                />
                <circle
                  cx={activeStartPt.x}
                  cy={activeStartPt.y}
                  r={4.1}
                  fill={auraAccentHex}
                  stroke="#ffffff"
                  strokeWidth={0.9}
                />
                <text
                  x={activeStartPt.x}
                  y={activeStartPt.y + 0.4}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize="5"
                  fontWeight="700"
                  fontFamily="ui-monospace, monospace"
                >
                  {completedCount + 1}
                </text>
              </g>
            )}
          </svg>

          {/* Fallback glyph ghost ONLY if KanjiVG JSON is unavailable */}
          {!kanjiPaths && !loadingVectors && showGuide && (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none select-none font-[var(--font-kanji)] text-white/[0.11]"
              style={{ fontSize: compact ? '148px' : '188px', lineHeight: 1 }}
              aria-hidden="true"
            >
              {kanjiChar}
            </div>
          )}

          {/* Layer 3: Interactive Pointer Drawing Canvas */}
          <canvas
            ref={canvasRef}
            width={CANVAS_PX}
            height={CANVAS_PX}
            data-testid="stroke-canvas"
            data-kanji={kanjiChar}
            data-expected-stroke={completedCount}
            data-total-strokes={effectiveTotalStrokes}
            data-complete={isComplete ? 'true' : 'false'}
            data-exam-mode={examMode ? 'true' : 'false'}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative z-10 w-full h-full ${
              isComplete || disabled ? 'cursor-default' : 'cursor-crosshair'
            }`}
          />

          {/* Top-right Verified KanjiVG / Blind Exam Micro-Badge */}
          <div className="absolute top-2 right-2.5 z-20 pointer-events-none flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-white/45">
            {isComplete ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#10b981]/20 border border-[#34d399]/40 text-[#6ee7b7]">
                <Sparkles className="w-2.5 h-2.5" />
                {avgAccuracy}%
              </span>
            ) : examMode ? (
              <span className="px-1.5 py-0.5 rounded bg-[#e63946]/20 border border-[#e63946]/45 text-[#fda4af]">
                EXAM · BLIND
              </span>
            ) : loadingVectors ? (
              <span>Loading strokes...</span>
            ) : kanjiPaths ? (
              <span>KanjiVG</span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Live Stroke Verification Coaching Pill */}
      {feedbackBanner && (
        <div
          data-testid="stroke-feedback-banner"
          className={`max-w-[320px] text-center px-3 py-1 rounded-[10px] border text-[11px] font-medium leading-snug ${
            feedbackBanner.tone === 'complete'
              ? 'bg-[#052e16]/80 border-[#34d399]/45 text-[#6ee7b7]'
              : feedbackBanner.tone === 'warn'
                ? 'bg-[#2a0c14]/85 border-[#fb7185]/45 text-[#fda4af]'
                : 'bg-white/[0.04] border-white/[0.10] text-[#cbd5e1]'
          }`}
        >
          {feedbackBanner.text}
        </div>
      )}

      {/* Five-Metric Breakdown Pills (after completion) */}
      {isComplete && lastWholeEval && (
        <div
          data-testid="stroke-five-metrics"
          className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-mono"
        >
          {(
            [
              ['COV', lastWholeEval.fiveMetrics.coverage],
              ['SHP', lastWholeEval.fiveMetrics.shape],
              ['POS', lastWholeEval.fiveMetrics.placement],
              ['PRP', lastWholeEval.fiveMetrics.proportions],
              ['ORD', lastWholeEval.fiveMetrics.order],
            ] as const
          ).map(([lbl, val]) => (
            <span
              key={lbl}
              className={`px-1.5 py-0.5 rounded border tabular-nums ${
                val >= 85
                  ? 'bg-[#052e16]/70 border-[#34d399]/35 text-[#6ee7b7]'
                  : val >= 68
                    ? 'bg-white/[0.04] border-white/[0.12] text-[#cbd5e1]'
                    : 'bg-[#2a0c14]/75 border-[#fb7185]/40 text-[#fda4af]'
              }`}
            >
              {lbl} {val}
            </span>
          ))}
        </div>
      )}

      {/* Stroke Counter & Calligraphy Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <div className="font-mono tabular-nums text-[#b5bfd3]">
          Strokes:{' '}
          <span
            data-testid="stroke-count-value"
            className={
              isComplete
                ? 'text-[#68e6b0] font-semibold'
                : 'text-white font-semibold'
            }
          >
            {shownCount}
          </span>{' '}
          / {effectiveTotalStrokes}
          {isComplete && (
            <span className="ml-1.5 text-[#68e6b0]">
              · {lastWholeEval ? `${lastWholeEval.overallScore}%` : 'Verified'}
            </span>
          )}
        </div>

        {isComplete && kanjiPaths && kanjiPaths.length > 0 && (
          <button
            type="button"
            data-testid="stroke-pad-compare-ref-toggle"
            aria-pressed={compareRef}
            onClick={() => {
              playSound('uiClick');
              setCompareRef((v) => !v);
            }}
            className={`squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 border whitespace-nowrap cursor-pointer transition-colors ${
              compareRef
                ? 'bg-[#38bdf8]/20 border-[#38bdf8]/50 text-[#7dd3fc]'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/12 text-[#d5dce8]'
            }`}
          >
            {compareRef ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            Compare Ref
          </button>
        )}

        {!examMode && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {kanjiPaths && kanjiPaths.length > 0 && (
              <button
                type="button"
                data-testid="stroke-play-order"
                onClick={handlePlayOrder}
                className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/35 text-[#7dd3fc] whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                Play Order
              </button>
            )}
            <button
              type="button"
              data-testid="stroke-toggle-guide"
              data-guide-visible={showGuide ? 'true' : 'false'}
              aria-pressed={showGuide}
              title={
                showGuide
                  ? 'Hide stroke guide (remembered across kanji & sessions until turned back on)'
                  : 'Guide is off (remembered). Click to show stroke guides again.'
              }
              onClick={toggleGuide}
              className={`squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 border whitespace-nowrap cursor-pointer transition-colors ${
                showGuide
                  ? 'bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-[#d5dce8]'
                  : 'bg-[#f59e0b]/12 hover:bg-[#f59e0b]/22 border-[#f59e0b]/40 text-[#fde68a]'
              }`}
            >
              {showGuide ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showGuide ? 'Hide Guide' : 'Guide Off'}
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={shownCount === 0}
              aria-label="Undo last stroke"
              className="squircle-btn inline-flex items-center gap-1 px-2 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 border border-white/10 text-[#d5dce8] whitespace-nowrap cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={shownCount === 0 && mistakes === 0}
              aria-label="Clear stroke canvas"
              className="squircle-btn inline-flex items-center gap-1 px-2 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 border border-white/10 text-[#d5dce8] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
