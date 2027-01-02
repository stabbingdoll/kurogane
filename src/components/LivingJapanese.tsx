import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowLeft, ArrowRight, Bookmark, BookOpen, Check, Clock3, Compass, Eye, EyeOff, Flame, HelpCircle, Layers, Library, MapPin, MessagesSquare, Network, Newspaper, Plus, RotateCcw, Sparkles, ChevronRight, Volume2 } from 'lucide-react';
import { HiraganaKeyboard } from './HiraganaKeyboard';
import { useLeaveExercise } from './ui/LeaveExerciseDialog';
import { applyHiraganaModifier } from '../utils/japanese';
import { instructions, allRoutes as routes, senses, type Route } from '../data/livingPlans';
import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import { ALL_IMMERSION_ENCOUNTERS } from '../data/livingImmersionAcademy';
import { labels, modelParts, modelText, progressFor, prompt, recommend,
  interval, formatRecallInterval, focusKanji, getGrammarCoachingCue, getTopGrammarWeaknesses,
  recordLiving, recordCompletedBuildDrill, noteAid, resumeLesson, skill, steps, type Step, type Submission } from '../engine/livingJapanese';
import { getRouteKanjiReadiness } from '../engine/livingBridge';
import { toggleSavedAiriNote } from '../engine/storage';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  buildDrillScopedCoachTip,
  buildDrillWalkthrough,
  buildLessonBriefing,
  evaluateBuildForgeAssembly,
  getDrillNewWordBriefings,
  getKnownLivingWords,
  getRouteDifficultyTier,
  getStepWordBank,
  tokenizeWithFurigana,
  type ForgeTile,
} from '../engine/livingBuildDrills';
import { renderWithBoostedKanji } from './ui/AiriCompanion';
import { buildAiriScenarioBriefing } from '../engine/livingAiriDirector';
import { getRouteContext2, getSensesForRoute } from '../engine/livingSenseEngine';
import { LIVING_MEDIUM_META } from '../data/livingSenseLexicon';
import {
  computeAdaptiveLivingThreshold,
  evaluateLivingTier1,
  evaluateLivingWithSmartGrader,
  type AxisRating,
  type LivingSmartEvalResult,
} from '../engine/livingSmartGrader';
import { arcs, episodes } from '../data/livingWorlds';
import { indexChars, routeKanji, wordBank, wordId, type Word } from '../engine/livingIndex';
import type { ObservatoryMainTab } from './observatory/ObservatoryStudio';
import { LivingIndex, FocusRow, WordPractice, useWordPreviews } from './LivingIndex';
import { LivingImmersionFeed } from './LivingImmersionFeed';
import { LivingGrammarStudio, type GrammarStudioTab } from './LivingGrammarStudio';
import { LivingSkillGraph } from './LivingSkillGraph';
import {
  KumiWordBuilder,
  classifyKumiToken,
  KUMI_CATEGORY_META,
  KUMI_CATEGORY_ORDER,
  type KumiCategory,
  type KumiToken,
} from './KumiWordBuilder';
import { PARTICLE_LESSONS, SANDBOX_PUZZLES, SLOT_ROLE_META } from '../data/livingGrammarData';
import {
  Audio,
  Coach,
  Scene,
  THINKING_VOICE_LINES,
  formatArcDisplay,
  formatPartnerRole,
  sanitizeLivingCopy,
  speakLivingOutcome,
  type LivingProps as Props,
} from './LivingCompanion';
import { DisplayTweakerToggle } from './ui/DisplayTweakerToggle';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import {
  LIVING_DESIGN_ACCENT_MAP,
  LivingDesignStudio,
  useLivingDesignPrefs,
} from './ui/LivingDesignStudio';
import { VoiceCastToggle } from './ui/VoiceCastToggle';
import { SoundToggle } from './ui/SoundToggle';
import { ThemeModeToggle } from './ui/ThemeModeToggle';
import { GlassFolderCard, type ArtPreset, type FolderFile } from './ui/GlassFolderCard';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';
import { PeakMasteryChart, type PeakMasterySeries } from './ui/PeakMasteryChart';
import {
  DailyCadenceStrip,
  GrammarAllocationBar,
  OdometerCounter,
  RetentionSemicircleGauge,
  SegmentedPillTabs,
  StudyHeatmap,
  type DailyCadencePoint,
  type StudyHeatmapCell,
} from './ui/LivingBentoWidgets';
import type { InspectedWordLexicon } from '../engine/lexiconInspector';
import type { PlayerSaveData } from '../types/kanji';
import { playSound } from '../engine/soundEngine';
import { speakAiriVoice, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import { HibikiWaveformBar } from './ui/HibikiWaveformBar';
import './living.css';

function FuriganaText({
  text,
  show,
  save,
  onInspectWord,
}: {
  text: string;
  show: boolean;
  save?: PlayerSaveData;
  onInspectWord?: (info: InspectedWordLexicon) => void;
}) {
  const tokens = useMemo(() => tokenizeWithFurigana(text), [text]);
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.isPunct) {
          return (
            <span key={i} className="lj-jp-punct">
              {tok.text}
            </span>
          );
        }
        const speakable = /[\u3040-\u30ff\u4e00-\u9faf]/.test(tok.text) && tok.text.trim().length > 0;
        if (!speakable) return <span key={i}>{tok.text}</span>;
        return (
          <InteractiveLexiconToken
            key={i}
            surface={tok.text}
            reading={tok.reading}
            showFurigana={show}
            save={save}
            dockMode="side"
            className="lj-ruby-speak"
            onWordClick={onInspectWord}
          />
        );
      })}
    </>
  );
}


const stamp = (at: number) => new Date(at).toLocaleString([], { month:'short',day:'numeric',hour:'numeric',minute:'2-digit' });
const order = (route: Route) => String(routes.indexOf(route) + 1).padStart(2,'0');
const find = (id: string) => routes.find(r => r.id === id) ?? routes[0];

function SenseList({ save, update, ids }: Props & { ids: string[] }) {
  const list=useWordPreviews(update,ids.join(' '));
  return <div className="lj-senses" ref={list}>{ids.map((id,i) => {
    const [word,reading,meaning] = senses[id];
    const seen = [...word].filter(ch => save.progress[ch]?.seenCount > 0);
    const key=wordId(word,reading);
    return <div key={i} data-lj-word={wordBank.has(key)?key:undefined}><span lang="ja"><b>{word}</b> {word !== reading && reading}</span>
      <span>{meaning}{seen.length > 0 && <small> · Seen in Forge {seen.join(' ')}</small>}</span></div>;
  })}</div>;
}

const routeTierIndex = (r: Route) => getRouteDifficultyTier(r).tier - 1;

function localDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shortDayLabel(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function Journal({save,update,accentHex}:{save:PlayerSaveData;update:Props['update'];accentHex:string}) {
  const [query,setQuery] = useState('');
  const [selectedGrammarCat, setSelectedGrammarCat] = useState<KumiCategory | null>(null);
  const now = Date.now();
  const vocab = Object.entries(save.living?.items ?? {}).filter(([key]) => wordBank.has(key));
  const topWeaknesses = getTopGrammarWeaknesses(save, 6);

  // 6-Axis Can-do Proficiency Portfolio (honest Practice provenance)
  const immersionItems = ALL_IMMERSION_ENCOUNTERS.map((s) => save.living?.items[`${s.id}/immersion`]);
  const immersionDone = immersionItems.filter((i) => i?.complete).length;
  const immersionSolo = immersionItems.filter((i) => i?.lastIndependent).length;
  const grammarQuizzesDone = Object.keys(save.living?.grammar?.quizzes ?? {}).length;
  const grammarPuzzlesDone = Object.keys(save.living?.grammar?.puzzles ?? {}).length;

  const portfolioAxes: Array<{
    title: string;
    subtitle: string;
    explored: number;
    unaided: number;
    total: number;
    attempts: number;
  }> = [
    ...([
      ['Formation (Build)', 'Word order & slot building', ['build'] as Step[]],
      ['Listening', 'Natural spoken audio comprehension', ['listen'] as Step[]],
      ['Interaction (Adapt & Reply)', 'Live conversational turns', ['change', 'reply'] as Step[]],
      ['Transfer (New Scene)', 'Applying patterns in fresh contexts', ['transfer'] as Step[]],
      ['Delayed Recall', 'FSRS spaced return verification', ['return'] as Step[]],
    ] as const).map(([title, subtitle, group]) => {
      const items = routes.flatMap((r) => group.map((s) => skill(save, r, s)));
      return {
        title,
        subtitle,
        explored: items.filter((s) => s?.complete).length,
        unaided: items.filter((s) => s?.lastIndependent).length,
        total: items.length,
        attempts: items.reduce((n, s) => n + (s?.attempts ?? 0), 0),
      };
    }),
    {
      title: 'Immersion & Grammar Lab',
      subtitle: `${immersionDone}/${ALL_IMMERSION_ENCOUNTERS.length} encounters · ${grammarQuizzesDone} quizzes · ${grammarPuzzlesDone} sandboxes`,
      explored: immersionDone + grammarQuizzesDone + grammarPuzzlesDone,
      unaided: immersionSolo + grammarQuizzesDone + grammarPuzzlesDone,
      total: ALL_IMMERSION_ENCOUNTERS.length + PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length,
      attempts: immersionItems.reduce((n, s) => n + (s?.attempts ?? 0), 0) + grammarQuizzesDone + grammarPuzzlesDone,
    },
  ];

  const tierPortfolio = [1, 2, 3, 4].map((t) => {
    const tierRoutes = routes.filter((r) => getRouteDifficultyTier(r).tier === t);
    const completed = tierRoutes.filter((r) => Boolean(skill(save, r, 'transfer')?.complete)).length;
    const independent = tierRoutes.filter((r) => Boolean(skill(save, r, 'transfer')?.lastIndependent)).length;
    return {
      tier: t,
      label:
        t === 1
          ? 'Tier 1 · Foundation'
          : t === 2
            ? 'Tier 2 · Daily Life'
            : t === 3
              ? 'Tier 3 · Everyday & Media'
              : 'Tier 4 · Register & Nuance',
      completed,
      independent,
      total: tierRoutes.length,
    };
  });

  // Real telemetry aggregates for Bento Analytics Dashboard (ZERO fabricated demo data!)
  const bentoAnalytics = useMemo(() => {
    const completedRoutesCount = routes.filter((r) => Boolean(skill(save, r, 'transfer')?.complete)).length;
    const allLivingItems = Object.values(save.living?.items ?? {});
    const attemptedItems = allLivingItems.length;
    const unaidedItems = allLivingItems.filter((it) => it.lastIndependent > 0).length;
    const livingUnaidedPct = attemptedItems > 0 ? Math.round((unaidedItems / attemptedItems) * 100) : 0;

    // FSRS recall readiness across scheduled routes
    let scheduledRecallRoutes = 0;
    let dueRecallRoutes = 0;
    for (const r of routes) {
      const st = progressFor(save, r, now);
      if (st.due > 0) {
        scheduledRecallRoutes += 1;
        if (st.next === 'return' && st.ready) dueRecallRoutes += 1;
      }
    }
    const fsrsStabilityPct =
      scheduledRecallRoutes > 0
        ? Math.round(((scheduledRecallRoutes - dueRecallRoutes) / scheduledRecallRoutes) * 100)
        : 0;

    // Kanji Forge real accuracy across save.progress
    const kanjiEntries = Object.values(save.progress ?? {});
    const seenKanjiCount = kanjiEntries.filter((k) => k.seenCount > 0).length;
    const masteredKanjiCount = kanjiEntries.filter((k) => k.mastered).length;
    const totalKanjiSeen = kanjiEntries.reduce((s, k) => s + (k.seenCount ?? 0), 0);
    const totalKanjiCorrect = kanjiEntries.reduce((s, k) => s + (k.correctCount ?? 0), 0);
    const kanjiAccPct =
      totalKanjiSeen > 0 ? Math.round((totalKanjiCorrect / totalKanjiSeen) * 100) : 0;

    // Bucket real timestamped events by calendar day
    const dayBuckets = new Map<string, { reps: number; xp: number; ok: number; evaluated: number }>();
    const bumpDay = (ts: number, reps: number, xp: number, ok: number, evaluated: number) => {
      if (!Number.isFinite(ts) || ts <= 0) return;
      const key = localDateKey(ts);
      const cur = dayBuckets.get(key) ?? { reps: 0, xp: 0, ok: 0, evaluated: 0 };
      cur.reps += reps;
      cur.xp += xp;
      cur.ok += ok;
      cur.evaluated += evaluated;
      dayBuckets.set(key, cur);
    };

    for (const ev of save.living?.history ?? []) {
      const passed =
        ev.outcome === 'independent' || ev.outcome === 'recovered' || ev.outcome === 'assisted';
      bumpDay(ev.timestamp, 1, ev.xp ?? 0, passed ? 1 : 0, 1);
    }
    for (const sess of save.sessions ?? []) {
      const reps = Math.max(1, sess.rounds ?? 1);
      const okEst = Math.round((Math.max(0, Math.min(100, sess.averageScore ?? 0)) / 100) * reps);
      bumpDay(sess.timestamp, reps, sess.xpEarned ?? 0, okEst, reps);
    }
    for (const ts of Object.values(save.living?.learnedWords ?? {})) {
      bumpDay(ts, 1, 0, 1, 0);
    }

    // 30-day DailyCadenceStrip (oldest -> today)
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const cadenceDays: DailyCadencePoint[] = [];
    let total30dReps = 0;
    let total30dXp = 0;
    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date(todayStart.getTime() - offset * 86_400_000);
      const key = localDateKey(d.getTime());
      const b = dayBuckets.get(key);
      const count = b?.reps ?? 0;
      total30dReps += count;
      total30dXp += b?.xp ?? 0;
      cadenceDays.push({
        dateLabel: shortDayLabel(d),
        count,
        accuracy:
          b && b.evaluated > 0 ? Math.round((b.ok / b.evaluated) * 100) : undefined,
      });
    }

    // 12-week Mon..Sun aligned StudyHeatmap (84 cells)
    const jsDay = todayStart.getDay(); // 0=Sun..6=Sat
    const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
    const currentWeekMonday = new Date(todayStart.getTime() - mondayOffset * 86_400_000);
    const heatmapStart = new Date(currentWeekMonday.getTime() - 11 * 7 * 86_400_000);
    const heatmapCells: StudyHeatmapCell[] = [];
    for (let i = 0; i < 84; i++) {
      const d = new Date(heatmapStart.getTime() + i * 86_400_000);
      const key = localDateKey(d.getTime());
      const b = dayBuckets.get(key);
      heatmapCells.push({
        date: key,
        label: shortDayLabel(d),
        count: b?.reps ?? 0,
      });
    }

    // PeakMasteryChart real multi-period series (All / 30D / 7D)
    const totalExploredAxes = portfolioAxes.reduce((s, a) => s + a.explored, 0);
    const totalPossibleAxes = portfolioAxes.reduce((s, a) => s + a.total, 0);
    const totalUnaidedAxes = portfolioAxes.reduce((s, a) => s + a.unaided, 0);
    const overallMasteryPct =
      totalPossibleAxes > 0 ? Math.round((totalExploredAxes / totalPossibleAxes) * 100) : 0;

    const last7 = cadenceDays.slice(-7);
    const total7dReps = last7.reduce((s, d) => s + d.count, 0);

    // 10 rolling 3-day buckets across 30 days of active reps
    const repBuckets30d: number[] = [];
    const repLabels30d: string[] = [];
    let runningReps = 0;
    for (let bIdx = 0; bIdx < 10; bIdx++) {
      let chunkReps = 0;
      const startOff = 29 - bIdx * 3;
      const endOff = Math.max(0, startOff - 2);
      for (let off = startOff; off >= endOff; off--) {
        const d = new Date(todayStart.getTime() - off * 86_400_000);
        chunkReps += dayBuckets.get(localDateKey(d.getTime()))?.reps ?? 0;
      }
      runningReps += chunkReps;
      const endDate = new Date(todayStart.getTime() - endOff * 86_400_000);
      repBuckets30d.push(runningReps);
      repLabels30d.push(shortDayLabel(endDate));
    }

    const peakSeriesByPeriod: Record<string, PeakMasterySeries> = {
      All: {
        data: portfolioAxes.map((ax) =>
          Math.round((ax.explored / Math.max(1, ax.total)) * 100)
        ),
        labels: portfolioAxes.map((ax) => ax.title.split(' ')[0]),
        value: overallMasteryPct,
        valueSuffix: '%',
        caption: `${completedRoutesCount}/${routes.length} routes cleared · ${totalUnaidedAxes} unaided steps`,
      },
      '30D': {
        data: repBuckets30d,
        labels: repLabels30d,
        value: total30dReps,
        valueSuffix: ' reps',
        caption:
          total30dReps > 0
            ? `Cumulative active reps across ${cadenceDays.filter((d) => d.count > 0).length} active days`
            : 'Complete Living lessons or Forge sessions to chart 30-day cadence',
      },
      '7D': {
        data: last7.map((d) => d.count),
        labels: last7.map((d) => d.dateLabel),
        value: total7dReps,
        valueSuffix: ' reps',
        caption:
          total7dReps > 0
            ? 'Daily Japanese recall & production reps (7d)'
            : 'Complete your first drill to chart 7-day cadence',
      },
    };

    // 12-Class Grammatical Mastery Allocation (strictly real acquired words!)
    const acquiredTokens = new Set<string>(Object.keys(save.living?.learnedWords ?? {}));
    for (const r of routes) {
      if (skill(save, r, 'build')?.complete) {
        for (const part of modelParts(r)) {
          const surface = part[0]?.trim();
          if (surface) acquiredTokens.add(surface);
        }
      }
    }
    for (const [key] of vocab) {
      const w = wordBank.get(key)?.word;
      if (w) acquiredTokens.add(w);
    }

    const catCounts = new Map<KumiCategory, number>();
    for (const cat of KUMI_CATEGORY_ORDER) catCounts.set(cat, 0);
    for (const tok of acquiredTokens) {
      const cls = classifyKumiToken(tok);
      catCounts.set(cls.category, (catCounts.get(cls.category) ?? 0) + 1);
    }
    const grammarAllocationItems = KUMI_CATEGORY_ORDER.map((cat) => ({
      category: cat,
      count: catCounts.get(cat) ?? 0,
    }));

    const totalLivingXp = allLivingItems.reduce((sum, it) => sum + (it.xp ?? 0), 0);

    return {
      completedRoutesCount,
      attemptedItems,
      unaidedItems,
      livingUnaidedPct,
      scheduledRecallRoutes,
      dueRecallRoutes,
      fsrsStabilityPct,
      seenKanjiCount,
      masteredKanjiCount,
      kanjiAccPct,
      cadenceDays,
      total30dReps,
      heatmapCells,
      peakSeriesByPeriod,
      grammarAllocationItems,
      acquiredWordCount: acquiredTokens.size,
      totalLivingXp,
    };
  }, [save, now, portfolioAxes, vocab]);

  const ids = useMemo(() => {
    const q = query.toLowerCase().trim();
    return Object.keys(senses).filter((id) => {
      const entry = senses[id];
      if (q && !entry.join(' ').toLowerCase().includes(q)) return false;
      if (selectedGrammarCat) {
        const cls = classifyKumiToken(entry[0], entry[2]);
        if (cls.category !== selectedGrammarCat) return false;
      }
      return true;
    });
  }, [query, selectedGrammarCat]);

  return (
    <div className="lj-journal-bento" data-testid="living-journal-bento">
      {/* Header + Honest Provenance Badge */}
      <div className="lj-journal-header">
        <div>
          <div className="lj-kicker">Living Japanese · Telemetry &amp; Skill Analytics</div>
          <h1>Can-do Proficiency &amp; Mastery Studio</h1>
        </div>
        <span
          className="lj-pass-pill"
          title="Self-paced practice evidence; not an official JLPT/CEFR certificate"
        >
          Practice · Self-Paced ({routes.length} routes)
        </span>
      </div>

      {/* Top Real-Data KPI Ribbon with Rolling Odometer Counters */}
      <div className="lj-journal-kpis" data-testid="journal-kpi-strip">
        <SpotlightGlowCard glowColor="blue" intensity="subtle" padding="sm">
          <div className="lj-journal-kpi-body">
            <span className="lj-journal-kpi-label">Routes Cleared</span>
            <strong className="lj-journal-kpi-val">
              <OdometerCounter
                value={bentoAnalytics.completedRoutesCount}
                suffix={`/${routes.length}`}
              />
            </strong>
            <span className="lj-journal-kpi-sub">
              {tierPortfolio.reduce((s, t) => s + t.independent, 0)} unaided transfers
            </span>
          </div>
        </SpotlightGlowCard>

        <SpotlightGlowCard glowColor="emerald" intensity="subtle" padding="sm">
          <div className="lj-journal-kpi-body">
            <span className="lj-journal-kpi-label">Unaided Precision</span>
            <strong className="lj-journal-kpi-val">
              <OdometerCounter value={bentoAnalytics.livingUnaidedPct} suffix="%" />
            </strong>
            <span className="lj-journal-kpi-sub">
              {bentoAnalytics.unaidedItems}/{bentoAnalytics.attemptedItems} attempted skills
            </span>
          </div>
        </SpotlightGlowCard>

        <SpotlightGlowCard glowColor="purple" intensity="subtle" padding="sm">
          <div className="lj-journal-kpi-body">
            <span className="lj-journal-kpi-label">Words Acquired</span>
            <strong className="lj-journal-kpi-val">
              <OdometerCounter value={bentoAnalytics.acquiredWordCount} />
            </strong>
            <span className="lj-journal-kpi-sub">
              {vocab.length} recalled · {save.living?.focus?.length ?? 0} kanji focus
            </span>
          </div>
        </SpotlightGlowCard>

        <SpotlightGlowCard glowColor="amber" intensity="subtle" padding="sm">
          <div className="lj-journal-kpi-body">
            <span className="lj-journal-kpi-label">30-Day Active Reps</span>
            <strong className="lj-journal-kpi-val">
              <OdometerCounter value={bentoAnalytics.total30dReps} />
            </strong>
            <span className="lj-journal-kpi-sub">
              {bentoAnalytics.cadenceDays.filter((d) => d.count > 0).length} active days · {bentoAnalytics.unaidedItems} unaided
            </span>
          </div>
        </SpotlightGlowCard>
      </div>

      {/* Bento Row 1: PeakMasteryChart + RetentionSemicircleGauge & DailyCadenceStrip */}
      <div className="lj-bento-hero-row">
        <PeakMasteryChart
          data-testid="journal-peak-mastery-chart"
          title="Living Mastery Trajectory"
          updatedText="Live FSRS & Living telemetry"
          seriesByPeriod={bentoAnalytics.peakSeriesByPeriod}
          periods={['All', '30D', '7D']}
          defaultPeriod="All"
          trend={bentoAnalytics.attemptedItems > 0 ? 'up' : 'none'}
          accent={accentHex}
          aspect="balanced"
          maxWidth={430}
        />

        <div className="lj-bento-hero-right">
          <RetentionSemicircleGauge
            data-testid="journal-retention-gauge"
            title="Recall Readiness"
            subtitle="Switch between Living unaided recall, FSRS stability, and Kanji Forge accuracy"
            kicker="FSRS · RETENTION"
            value={bentoAnalytics.livingUnaidedPct}
            modes={[
              {
                id: 'living',
                label: 'Living',
                value: bentoAnalytics.livingUnaidedPct,
                footnote: `${bentoAnalytics.unaidedItems}/${bentoAnalytics.attemptedItems} attempted Living skills unaided`,
              },
              {
                id: 'fsrs',
                label: 'FSRS',
                value: bentoAnalytics.fsrsStabilityPct,
                footnote:
                  bentoAnalytics.scheduledRecallRoutes > 0
                    ? `${bentoAnalytics.scheduledRecallRoutes - bentoAnalytics.dueRecallRoutes}/${bentoAnalytics.scheduledRecallRoutes} recalls stable · ${bentoAnalytics.dueRecallRoutes} due`
                    : 'Finish a route transfer to schedule FSRS recall',
              },
              {
                id: 'kanji',
                label: 'Kanji',
                value: bentoAnalytics.kanjiAccPct,
                footnote: `${bentoAnalytics.masteredKanjiCount} mastered · ${bentoAnalytics.seenKanjiCount} kanji seen`,
              },
            ]}
          />

          <DailyCadenceStrip
            data-testid="journal-daily-cadence"
            days={bentoAnalytics.cadenceDays}
            title="30-Day Study Cadence"
            subtitle="Real daily Living drills, recalls, and Forge rounds"
            kicker="CADENCE"
            headlineValue={bentoAnalytics.total30dReps}
            headlineSuffix=" reps"
            unitLabel="reps"
            accentColor="#38bdf8"
          />
        </div>
      </div>

      {/* Bento Row 2: 12-Class Grammar Allocation + 12-Week Study Heatmap */}
      <div className="lj-bento-mid-row">
        <GrammarAllocationBar
          data-testid="journal-grammar-allocation"
          items={bentoAnalytics.grammarAllocationItems}
          title="12-Class Japanese Grammar Mastery"
          subtitle="Click any class to filter expressions below"
          kicker="12-CLASS TAXONOMY"
          totalLabel="unique tokens"
          showZeroCategories
          selectedCategory={selectedGrammarCat}
          onSelectCategory={(cat) =>
            setSelectedGrammarCat((prev) => (prev === cat ? null : cat))
          }
        />

        <StudyHeatmap
          data-testid="journal-study-heatmap"
          cells={bentoAnalytics.heatmapCells}
          weeks={12}
          title="12-Week Activity Heatmap"
          subtitle="Real practice intensity across Living Japanese & Kanji Forge"
          kicker="CONSISTENCY"
          unitLabel="reps"
          accent="cyan"
        />
      </div>

      {/* Bento Row 3: Can-do Proficiency Portfolio + Interactive Words in Use */}
      <div className="lj-journal-lower">
        <SpotlightGlowCard glowColor="blue" intensity="subtle" padding="md" className="lj-spot-panel">
          <div className="lj-kicker-row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Can-do Proficiency Portfolio</h2>
            <span className="lj-muted" style={{ fontSize: 12 }}>
              6 learning axes
            </span>
          </div>
          <p className="lj-muted" style={{ marginTop: 4 }}>
            Explored includes studied examples. Unaided counts first answers without help, including independent retries after each route’s FSRS recall interval.
          </p>
          {topWeaknesses.length > 0 && (
            <div className="lj-card squircle-panel" style={{ marginBottom: 14, padding: 14 }}>
              <strong style={{ fontSize: 13 }}>Tracked Grammar &amp; Particle Traps</strong>
              <div className="lj-inline" style={{ marginTop: 8, gap: 6 }}>
                {topWeaknesses.map((w) => (
                  <span
                    key={w.tag}
                    className="lj-kicker"
                    title={w.tip}
                    style={{
                      border: '1px solid rgba(245,158,11,0.4)',
                      borderRadius: 999,
                      padding: '3px 9px',
                    }}
                  >
                    {w.label} · {w.misses - w.recoveries} active
                  </span>
                ))}
              </div>
              <small className="lj-muted" style={{ display: 'block', marginTop: 6 }}>
                {topWeaknesses[0].tip}
              </small>
            </div>
          )}
          <div data-testid="living-cando-portfolio">
            {portfolioAxes.map((ax) => (
              <div className="lj-meter" key={ax.title}>
                <strong>{ax.title}</strong>
                <small>
                  {ax.explored}/{ax.total} explored · {ax.unaided} unaided · {ax.attempts}{' '}
                  {ax.attempts === 1 ? 'try' : 'tries'} ({ax.subtitle})
                </small>
                <div>
                  <i style={{ width: `${Math.min(100, (ax.explored / Math.max(1, ax.total)) * 100)}%` }} />
                  <b style={{ width: `${Math.min(100, (ax.unaided / Math.max(1, ax.total)) * 100)}%` }} />
                </div>
              </div>
            ))}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 8,
                margin: '14px 0',
              }}
            >
              {tierPortfolio.map((tp) => (
                <div key={tp.tier} className="lj-card squircle-panel" style={{ padding: '10px 12px' }}>
                  <span className="lj-kicker">{tp.label}</span>
                  <strong style={{ display: 'block', fontSize: 17, marginTop: 4 }}>
                    {tp.completed}/{tp.total}{' '}
                    <small className="lj-muted" style={{ fontSize: 11 }}>
                      cleared
                    </small>
                  </strong>
                  <small className="lj-muted">{tp.independent} unaided transfer</small>
                </div>
              ))}
            </div>
            {(() => {
              const immQ = Object.values(save.living?.immersionQuestions ?? {});
              const immQClean = immQ.filter((q) => q.cleanPasses >= 1).length;
              const immQJp = immQ.filter((q) => q.jpOnly && q.cleanPasses >= 1).length;
              const immT = Object.values(save.living?.immersionTransfers ?? {});
              const immTClean = immT.filter((t) => t.cleanPasses >= 1).length;
              const conj = save.living?.grammar?.conjugation;
              return (
                <div
                  data-testid="living-journal-academy-stats"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                    gap: 8,
                    margin: '10px 0 14px',
                  }}
                >
                  <div className="lj-card squircle-panel" style={{ padding: '10px 12px' }}>
                    <span className="lj-kicker">JP Comprehension</span>
                    <strong style={{ display: 'block', fontSize: 17, marginTop: 4 }}>
                      {immQClean}{' '}
                      <small className="lj-muted" style={{ fontSize: 11 }}>
                        clean ({immQJp} JP-only)
                      </small>
                    </strong>
                    <small className="lj-muted">{immQ.length} questions answered</small>
                  </div>
                  <div className="lj-card squircle-panel" style={{ padding: '10px 12px' }}>
                    <span className="lj-kicker">Conversation Transfer</span>
                    <strong style={{ display: 'block', fontSize: 17, marginTop: 4 }}>
                      {immTClean}{' '}
                      <small className="lj-muted" style={{ fontSize: 11 }}>
                        cleared
                      </small>
                    </strong>
                    <small className="lj-muted">{immT.length} tasks attempted</small>
                  </div>
                  <div className="lj-card squircle-panel" style={{ padding: '10px 12px' }}>
                    <span className="lj-kicker">Conjugation Forge</span>
                    <strong style={{ display: 'block', fontSize: 17, marginTop: 4 }}>
                      {conj?.formCleanPasses ?? 0}{' '}
                      <small className="lj-muted" style={{ fontSize: 11 }}>
                        forms clean
                      </small>
                    </strong>
                    <small className="lj-muted">
                      {conj?.sentenceSolvedIds.length ?? 0} sentences · {conj?.surgerySolvedIds.length ?? 0} surgery · {conj?.completedModules.length ?? 0} modules
                    </small>
                  </div>
                </div>
              );
            })()}
          </div>
          <h3>Reverse recall</h3>
          <p>
            {vocab.length} {vocab.length === 1 ? 'word' : 'words'} tried ·{' '}
            {vocab.filter(([, s]) => s.lastIndependent).length} unaided ·{' '}
            {save.living?.focus?.length ?? 0} kanji selected
          </p>
          <h3>Recent attempts</h3>
          <div className="lj-log">
            {save.living?.history.slice(-8).reverse().map((event) => (
              <div key={event.id}>
                <span>
                  {event.activity === 'vocab'
                    ? 'Recall · ' + wordBank.get(event.itemId)?.word
                    : event.activity === 'immersion'
                      ? 'Immersion · ' +
                        (ALL_IMMERSION_ENCOUNTERS.find((s) => event.itemId === s.id + '/immersion')
                          ?.title ??
                          IMMERSION_SNIPPETS.find((s) => event.itemId === s.id + '/immersion')
                            ?.title ??
                          'Encounter')
                      : find(event.itemId.split('/')[0]).title + ' · ' + labels[event.activity]}
                  <small>
                    {stamp(event.timestamp)} · Try {event.attemptCount}
                    {event.aids.length > 0 && ' · ' + event.aids.join(', ')}
                  </small>
                </span>
                <span>
                  {event.outcome}
                  <small>{event.aids.length === 0 ? 'unaided' : 'assisted'}</small>
                </span>
              </div>
            ))}
          </div>
          {!save.living?.serial && <p className="lj-muted">Your first exercise will appear here.</p>}
        </SpotlightGlowCard>

        <SpotlightGlowCard glowColor="purple" intensity="subtle" padding="md" className="lj-spot-panel">
          <div className="lj-kicker-row">
            <h2 style={{ margin: 0 }}>Words in use</h2>
            <span className="lj-muted" style={{ fontSize: 12 }}>
              {ids.length} expressions
            </span>
          </div>
          <input
            type="search"
            aria-label="Search expressions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try 駅, えき or station"
          />
          {selectedGrammarCat && (
            <div className="lj-journal-cat-banner">
              <span>
                Filtered by{' '}
                <strong>
                  {KUMI_CATEGORY_META[selectedGrammarCat].title} (
                  {KUMI_CATEGORY_META[selectedGrammarCat].jp})
                </strong>
              </span>
              <button
                type="button"
                className="lj-mini-btn"
                onClick={() => setSelectedGrammarCat(null)}
              >
                Clear
              </button>
            </div>
          )}
          <SenseList ids={ids} {...{ save, update }} />
          {!ids.length && <p className="lj-muted">No matching expressions found.</p>}
        </SpotlightGlowCard>
      </div>
    </div>
  );
}

function shuffled(length: number) {
  const indices = Array.from({length},(_,i)=>i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [indices[i],indices[j]] = [indices[j],indices[i]];
  }
  if (indices.every((n,i) => n === i)) indices.push(indices.shift()!);
  return indices;
}

type ExerciseProps = Props & {
  route: Route;
  step: Step;
  advance: () => void;
  openGrammar: (tab?: GrammarStudioTab) => void;
  openCodex?: (char: string) => void;
  previous?: string;
  remember: (s: string) => void;
  pauseMs: Readonly<{ current: number }>;
  leavePending: boolean;
  waitUntilActive: () => Promise<boolean>;
};
function Exercise({save,update,route:r,step,advance,openGrammar,openCodex,previous,remember,pauseMs,leavePending,waitUntilActive}: ExerciseProps) {
  const build = step === 'build';
  const listen = step === 'listen';
  const [rawIncoming, rawGoal] = prompt(r, step, save);
  const incoming = sanitizeLivingCopy(rawIncoming);
  const goal = sanitizeLivingCopy(rawGoal);
  const partnerRole = formatPartnerRole(r);
  const savedChoice=skill(save,r,'change')?.choice;
  const branchOffset = savedChoice === 1 ? (r.world?.branchSplit ?? 2) : 0;
  const replyTo=previous || (savedChoice!==undefined?r.turns[0][2+branchOffset]:undefined);
  const [aids, setAids] = useState<Submission['aids']>(() => {
    const pending = save.living?.pending?.[r.id+'/'+step];
    return pending && Date.now()-pending.at < interval ? pending.aids : [];
  });
  const [started] = useState(Date.now);
  const [pauseAtStart] = useState(() => pauseMs.current);
  const [draft,setDraft] = useState('');
  const [heard,setHeard] = useState(false);
  const [listenSpeaking, setListenSpeaking] = useState(false);
  const [listenSpeed, setListenSpeed] = useState(1.0);
  const [listenReplayCount, setListenReplayCount] = useState(0);
  const [listenPlaybackFailed, setListenPlaybackFailed] = useState(false);
  const listenSpeakTimerRef = useRef<number | null>(null);

  const activeWeaknessKey = getTopGrammarWeaknesses(save, 3).map((w) => w.tag).join(',');
  // Rich Pre-Build Examples Briefing + AI.RI Guided Scenario Dossier + 5-Round Forge
  const briefing = useMemo(
    () => buildLessonBriefing(r, activeWeaknessKey ? activeWeaknessKey.split(',') : undefined),
    [r, activeWeaknessKey]
  );
  const dossier = useMemo(
    () => buildAiriScenarioBriefing(r, briefing, order(r)),
    [r, briefing]
  );
  const routeContext2 = useMemo(() => getRouteContext2(r.id), [r.id]);
  const routeSenses = useMemo(() => getSensesForRoute(r.id), [r.id]);
  const [contextRefOpen, setContextRefOpen] = useState(false);
  const routeReadiness = useMemo(() => getRouteKanjiReadiness(save, r), [save, r]);
  const activeRouteTrap = useMemo(() => getGrammarCoachingCue(save, r), [save, r]);
  const liveWarmupCoachBody = useMemo(() => {
    const lines = [dossier.coachBriefingBody];
    if (routeReadiness.totalKanji > 0 && routeReadiness.knownChars.length > 0) {
      const knownSample = routeReadiness.knownChars.slice(0, 5).join('・');
      const tail =
        routeReadiness.newChars.length > 0
          ? ` New here: 「${routeReadiness.newChars.slice(0, 3).join('」「')}」.`
          : ' Every kanji in this lesson is already familiar from Mode 1.';
      lines.push(
        `Kurogane sync: You know ${routeReadiness.knownChars.length}/${routeReadiness.totalKanji} kanji here (${knownSample}).${tail}`
      );
    }
    if (activeRouteTrap) {
      lines.push(`Trap watch: ${activeRouteTrap.label}. ${activeRouteTrap.tip}`);
    }
    return lines.join('\n');
  }, [dossier.coachBriefingBody, routeReadiness, activeRouteTrap]);
  // Step-specific Word Bank GUARANTEES 100% of active authored answer words (e.g. 南口) are clickable!
  // Shuffled per route+step so chips never sit in answer order.
  const stepWordBank = useMemo(
    () => getStepWordBank(r, step, briefing, save),
    [r, step, briefing, save]
  );
  const shuffledWordBank = useMemo(() => {
    if (stepWordBank.length <= 1) return stepWordBank;
    const orderIdx = shuffled(stepWordBank.length);
    return orderIdx.map((idx) => stepWordBank[idx]).filter(Boolean);
  }, [r.id, step, stepWordBank]);
  const [inspectedWord, setInspectedWord] = useState<InspectedWordLexicon | null>(null);
  const [replyRailIds, setReplyRailIds] = useState<string[]>([]);
  const [typedReplyFlag, setTypedReplyFlag] = useState(false);
  useEffect(() => {
    setInspectedWord(null);
    setReplyRailIds([]);
    setTypedReplyFlag(false);
    setListenReplayCount(0);
    setListenSpeaking(false);
    setListenPlaybackFailed(false);
    if (listenSpeakTimerRef.current) {
      window.clearTimeout(listenSpeakTimerRef.current);
      listenSpeakTimerRef.current = null;
    }
  }, [r.id, step]);

  // Context-aware 12-class Japanese grammatical tokens for Reply / Adapt / Transfer / Return
  const replyKumiTokens: KumiToken[] = useMemo(() => {
    const sentenceTokens = stepWordBank.map((w) => w.word);
    const stepLine = step !== 'build' && step !== 'listen' ? prompt(r, step, save) : undefined;
    const primaryTarget = stepLine?.[2];
    return shuffledWordBank.map((w, idx) => {
      const cls = classifyKumiToken(w.word, w.meaning, undefined, {
        sentenceTokens,
        targetSentence: primaryTarget,
        routeId: r.id,
      });
      return {
        id: `rw_${idx}_${w.word}`,
        jp: w.word,
        reading: w.reading || w.word,
        gloss: w.meaning,
        cat: cls.category,
        subcategory: cls.subcategory,
        contextualFunction: cls.contextualFunction,
        contextNote: cls.contextNote,
      };
    });
  }, [shuffledWordBank, stepWordBank, r, step, save]);
  // Default Furigana ON for Tier 1-2 beginners so unstudied kanji walls never overwhelm!
  const [showPromptFurigana, setShowPromptFurigana] = useState<boolean>(
    () => briefing.difficultyTier <= 2
  );
  // Interactive `?` Guide Arrow overlay driven by AI.RI + Literal JP Flow toggle
  const [guideOpen, setGuideOpen] = useState(false);
  const [showLiteralFlow, setShowLiteralFlow] = useState(true);
  const [audioDrillPeek, setAudioDrillPeek] = useState(false);

  const [revisiting] = useState(()=>!!skill(save,r,step));
  const [buildPhase, setBuildPhase] = useState<'examples' | 'forge'>(() =>
    build && !revisiting ? 'examples' : 'forge'
  );
  const [drillIdx, setDrillIdx] = useState(0);
  const drillStarted = useRef(started - pauseAtStart);
  const drillChecked = useRef(false);
  const [drillRoundSet, setDrillRoundSet] = useState(1);
  const [drillCompletedCount, setDrillCompletedCount] = useState(0);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [drillSuccessNote, setDrillSuccessNote] = useState<string | null>(null);
  const [drillPassedCurrent, setDrillPassedCurrent] = useState(false);
  const [placedTileIds, setPlacedTileIds] = useState<string[]>([]);
  // Per-drill walkthrough toggle: Drill 1 defaults ON, Drills 2-5 default OFF (1-tap ON anytime!)
  const [walkthroughOverride, setWalkthroughOverride] = useState<Record<number, boolean>>({});
  // Session-local learned words (merged with save.living.learnedWords + completed routes + Mode 1/2)
  const [sessionLearnedWords, setSessionLearnedWords] = useState<string[]>([]);
  const activeDrill = briefing.drills[drillIdx] ?? briefing.drills[0];
  const [shuffledDrillOrder, setShuffledDrillOrder] = useState<number[]>(() =>
    shuffled((briefing.drills[0]?.bankTiles.length ?? 1))
  );

  // Live learner word familiarity across save + earlier drills completed in this session
  const knownWords = useMemo(
    () => getKnownLivingWords(save, sessionLearnedWords),
    [save, sessionLearnedWords]
  );

  // Detect any brand-new / unstudied words appearing on THIS exact drill
  const activeNewWords = useMemo(
    () => (activeDrill ? getDrillNewWordBriefings(activeDrill, knownWords) : []),
    [activeDrill, knownWords]
  );

  // Generalized interactive video-game walkthrough for ANY drill (default ON for Drill 1; 1-tap ON for Drills 2-5)
  const activeWalkthrough = useMemo(
    () => (activeDrill ? buildDrillWalkthrough(r, activeDrill, knownWords) : null),
    [r, activeDrill, knownWords]
  );
  const inForge = build && buildPhase === 'forge';
  const walkthroughEnabledForDrill =
    drillIdx in walkthroughOverride ? walkthroughOverride[drillIdx] : drillIdx === 0;
  const walkthroughActive = Boolean(
    inForge && activeWalkthrough && !drillPassedCurrent && walkthroughEnabledForDrill
  );
  const walkthroughStepIdx = walkthroughActive ? placedTileIds.length : -1;
  const activeWalkthroughStep =
    walkthroughActive && activeWalkthrough && walkthroughStepIdx < activeWalkthrough.steps.length
      ? activeWalkthrough.steps[walkthroughStepIdx]
      : null;
  const walkthroughReadyToCheck = Boolean(
    walkthroughActive &&
      activeWalkthrough &&
      placedTileIds.length >= activeWalkthrough.steps.length
  );
  // Pick the first unused tile in the shuffled bank matching the current step's text
  // (cleanly handles duplicate identical tiles such as two 「に」 tiles without soft-locking)
  const spotlightTileId = useMemo(() => {
    if (!activeWalkthroughStep || !activeDrill) return null;
    for (const tileIndex of shuffledDrillOrder) {
      const candidate = activeDrill.bankTiles[tileIndex];
      if (!candidate || placedTileIds.includes(candidate.id)) continue;
      if (candidate.text === activeWalkthroughStep.tile.text) {
        return candidate.id;
      }
    }
    return activeWalkthroughStep.tile.id;
  }, [activeWalkthroughStep, activeDrill, shuffledDrillOrder, placedTileIds]);

  const drillScopedCoachBody = useMemo(
    () =>
      activeDrill
        ? buildDrillScopedCoachTip(r, activeDrill, drillIdx, briefing.drills.length, {
            knownWords,
            drillPassed: drillPassedCurrent,
          })
        : '',
    [r, activeDrill, drillIdx, briefing.drills.length, knownWords, drillPassedCurrent]
  );

  // Auto-voice AI.RI's guided scenario intro once when entering a fresh lesson Warmup
  const spokeIntroRouteRef = useRef<string>('');
  useEffect(() => {
    if (!build || buildPhase !== 'examples') return;
    if (spokeIntroRouteRef.current === r.id) return;
    spokeIntroRouteRef.current = r.id;
    speakAiriVoice(dossier.spokenIntroJp, {
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    });
  }, [build, buildPhase, r.id, dossier.spokenIntroJp]);

  // Step-by-step AI.RI voiceover during active walkthrough: speaks over each highlighted word!
  // On Step 0 speaks immediately; on Steps 1..N waits 720ms so the clicked tile's pronunciation finishes cleanly first.
  const lastSpokenStepRef = useRef<string>('');
  useEffect(() => {
    if (!walkthroughActive || !activeWalkthrough || leavePending) return;
    const stepKey = `${r.id}:${drillRoundSet}:${drillIdx}:${placedTileIds.length}`;
    if (lastSpokenStepRef.current === stepKey) return;
    lastSpokenStepRef.current = stepKey;

    const spokenText = walkthroughReadyToCheck
      ? activeWalkthrough.readyToCheckJp
      : placedTileIds.length === 0
        ? activeWalkthrough.introSpokenJp
        : activeWalkthroughStep?.spokenCueJp ?? '';
    if (!spokenText) return;

    const delayMs = placedTileIds.length === 0 ? 120 : 720;
    const timer = window.setTimeout(() => {
      speakAiriVoice(spokenText, {
        emotion: 'normal',
        voisonaPresetId: 'default_deadpan',
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    walkthroughActive,
    leavePending,
    activeWalkthrough,
    activeWalkthroughStep,
    walkthroughReadyToCheck,
    r.id,
    drillRoundSet,
    drillIdx,
    placedTileIds.length,
  ]);

  // When entering Drills 2-5 (non-audioFirst) with NEW unstudied words, AI.RI voices a brief intro over the first new word!
  const spokeNewWordsDrillRef = useRef<string>('');
  useEffect(() => {
    if (!inForge || walkthroughActive || drillPassedCurrent || !activeDrill || activeDrill.audioFirst) return;
    if (drillIdx === 0 || activeNewWords.length === 0) return;
    const key = `${r.id}:${drillRoundSet}:${drillIdx}`;
    if (spokeNewWordsDrillRef.current === key) return;
    spokeNewWordsDrillRef.current = key;
    speakAiriVoice(activeNewWords[0].spokenCueJp, {
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    });
  }, [inForge, walkthroughActive, drillPassedCurrent, activeDrill, drillIdx, activeNewWords, r.id, drillRoundSet]);

  // Sync audio-first peek, scroll position & reshuffle cleanly whenever moving to a new Build drill
  useEffect(() => {
    if (!build || !activeDrill) return;
    drillStarted.current = Date.now() - pauseMs.current;
    drillChecked.current = false;
    setShuffledDrillOrder(shuffled(activeDrill.bankTiles.length));
    setPlacedTileIds([]);
    setDrillError(null);
    setDrillSuccessNote(null);
    setDrillPassedCurrent(false);
    setAudioDrillPeek(false);
    if (buildPhase === 'forge') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (activeDrill.audioFirst) {
        speakAiriVoice(activeDrill.targetSentence, {
          emotion: 'normal',
          voisonaPresetId: 'dictionary_crisp',
        });
      }
    }
  }, [build, buildPhase, drillIdx, drillRoundSet, activeDrill]);

  const [wordBankOpen] = useState<boolean>(() => !build && !listen);
  const [indices] = useState(()=>shuffled(listen ? 3 : modelParts(r).length));
  const [feedback,setFeedback] = useState<LivingSmartEvalResult & {studied:boolean}>();
  const [evaluating,setEvaluating] = useState(false);
  const evalAbortRef = useRef<AbortController | null>(null);
  const [isolated,setIsolated] = useState(false);
  const [keyboard,setKeyboard] = useState(false);
  const finalTask = step === 'transfer' || step === 'return';
  const answer = build ? modelText(r) : draft;
  const adaptiveBar = computeAdaptiveLivingThreshold(r, step, save);
  const assisted = (aid: Submission['aids'][number]) => {
    const now = Date.now();
    setAids(old => [...new Set([...old,aid])]);
    update(prev => noteAid(prev,r,step,aid,now));
  };
  const finished = feedback?.verdict === 'match' || feedback?.studied;
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (feedback) result.current?.focus();
  },[feedback]);
  useEffect(() => () => {
    evalAbortRef.current?.abort();
    stopJapaneseSpeech();
  },[]);

  const placedTiles: ForgeTile[] = useMemo(() => {
    if (!activeDrill) return [];
    const byId = new Map(activeDrill.bankTiles.map((t) => [t.id, t]));
    return placedTileIds.map((id) => byId.get(id)).filter((t): t is ForgeTile => Boolean(t));
  }, [activeDrill, placedTileIds]);

  function checkCurrentBuildDrill() {
    if (!activeDrill || drillPassedCurrent || drillChecked.current) return;
    const evalRes = evaluateBuildForgeAssembly(r, activeDrill, placedTiles);

    if (evalRes.ok) {
      playSound(drillIdx === briefing.drills.length - 1 ? 'perfect' : 'correct');
      setDrillError(null);
      setDrillSuccessNote(evalRes.matchKind !== 'exact' ? (evalRes.feedbackEn ?? null) : null);
      setDrillPassedCurrent(true);
      const nextDone = drillCompletedCount + 1;
      setDrillCompletedCount(nextDone);
      // Record every tile in this completed drill as learned in session + persistent Living save!
      const learnedNow = activeDrill.correctTiles.map((t) => t.text);
      setSessionLearnedWords((prev) => [...new Set([...prev, ...learnedNow])]);
      drillChecked.current = true;
      const now = Date.now();
      const sub: Submission = {
        id: (save.living?.serial ?? 0) + 1, route: r, step: 'build',
        answer: modelText(r), now, elapsedMs: now - started - (pauseMs.current - pauseAtStart),
        drillElapsedMs: Math.max(0, now - pauseMs.current - drillStarted.current), aids, studied: false,
      };
      update(prev => recordCompletedBuildDrill(prev, sub, learnedNow, drillIdx, briefing.drills.length));
      // Speak the completed natural Japanese sentence in AI.RI's dictionary_crisp voice!
      speakAiriVoice(evalRes.assembledSentence, {
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        force: true,
      });

      if (drillIdx >= briefing.drills.length - 1 && !finished) {
        const evaluated = evaluateLivingTier1(r, 'build', modelText(r), save);
        setFeedback({ ...evaluated, studied: false });
      }
      return;
    }

    playSound('wrong');
    setDrillSuccessNote(null);
    setDrillError(
      evalRes.feedbackEn ??
        `Almost there, check the phrase order against the pattern 「${briefing.patternSkeleton}」.`
    );
    speakLivingOutcome('miss', drillIdx + placedTiles.length);
  }

  function advanceBuildDrill() {
    playSound('uiClick');
    if (drillIdx + 1 < briefing.drills.length) {
      setDrillIdx((i) => i + 1);
    } else {
      advance();
    }
  }

  function startExtraGrindSet() {
    playSound('choiceSelect');
    setFeedback(undefined);
    setDrillRoundSet((n) => n + 1);
    setDrillIdx(0);
    setDrillPassedCurrent(false);
    setDrillError(null);
  }

  async function submit(studied = false) {
    if (finished || evaluating || (!studied && (feedback || !answer.trim()))) return;

    evalAbortRef.current?.abort();
    const controller = new AbortController();
    evalAbortRef.current = controller;

    let evaluated: LivingSmartEvalResult;
    if (studied || build || listen) {
      evaluated = evaluateLivingTier1(r, step, answer, save);
    } else {
      const tier1 = evaluateLivingTier1(r, step, answer, save);
      if (!tier1.needsGeminiUpgrade) {
        evaluated = tier1;
      } else {
        setEvaluating(true);
        playSound('uiClick');
        // Speak AI.RI's thinking line aloud in AI.RI's calm default_deadpan voice!
        const thinkLine =
          THINKING_VOICE_LINES[(save.living?.serial ?? 0) % THINKING_VOICE_LINES.length];
        speakAiriVoice(thinkLine.jp, {
          emotion: 'normal',
          voisonaPresetId: 'default_deadpan',
        });
        try {
          evaluated = await evaluateLivingWithSmartGrader({
            route: r,
            step,
            input: answer,
            save,
            previousReply: replyTo,
            signal: controller.signal,
          });
        } finally {
          if (!controller.signal.aborted) {
            setEvaluating(false);
          }
        }
        if (!(await waitUntilActive()) || controller.signal.aborted) return;
      }
    }

    const now = Date.now();
    const sub: Submission = {
      id: (save.living?.serial ?? 0) + 1,
      route: r,
      step,
      answer,
      now,
      elapsedMs: now - started - (pauseMs.current - pauseAtStart),
      aids: studied ? [...aids, 'example'] : aids,
      studied,
      typedInput: !build && !listen && typedReplyFlag,
      ...(listen ? { heardAudio: heard } : {}),
      semanticOverride: !studied
        ? {
            verdict: evaluated.verdict,
            choice: evaluated.detectedBranch,
            note: evaluated.note,
          }
        : undefined,
    };
    update((prev) => recordLiving(prev, sub));
    setFeedback({ ...evaluated, studied });

    if (studied) {
      playSound('learned');
      speakAiriVoice('まずは、例文の形を見てみよう。次は自分で書けるよ。', {
        emotion: 'normal',
        voisonaPresetId: 'gentle_care',
      });
    } else if (evaluated.verdict === 'match') {
      playSound(aids.length === 0 && !build && evaluated.score >= 90 ? 'perfect' : 'correct');
      if (evaluated.airiJpLead) {
        speakAiriVoice(evaluated.airiJpLead, {
          emotion: evaluated.airiEmotion,
          voisonaPresetId: evaluated.airiPresetId,
        });
      } else {
        speakLivingOutcome('match', sub.id);
      }
    } else {
      playSound('wrong');
      if (evaluated.airiJpLead) {
        speakAiriVoice(evaluated.airiJpLead, {
          emotion: evaluated.airiEmotion,
          voisonaPresetId: evaluated.airiPresetId,
        });
      } else {
        speakLivingOutcome('miss', sub.id);
      }
    }
    if (step === 'change' && (studied || evaluated.verdict === 'match')) {
      remember(studied ? evaluated.example : answer);
    }
  }

  const axisBadge = (label: string, rating: AxisRating) => (
    <span className={`lj-axis lj-axis-${rating}`} key={label}>
      <i>{rating === 'pass' ? '✓' : rating === 'partial' ? '~' : '×'}</i>
      {label}
    </span>
  );

  const log = save.living?.history.at(-1);
  const transcript = aids.includes('transcript');
  const reveal = !!finished || aids.includes('coach');
  const visibleKanji=indexChars(finished ? (feedback.nativeAlternative || feedback.example) : build ? modelText(r) : listen ? transcript ? r.listen[0] : '' : incoming);

  // Live `?` Guide coaching text & pointing target key driven by AI.RI
  const guidePlan = build
    ? buildPhase === 'examples'
      ? {
          target: 'start_forge',
          jpLead: '……まずは例文から見てみよう。',
          enText: `1) Study the color-coded pattern slots and tap Hear on each example. 2) Tap any word chip to hear AI.RI. 3) Press Start ${briefing.drills.length}-Round Sentence Forge below.`,
        }
      : drillPassedCurrent
        ? {
            target: 'next_drill',
            jpLead: '……よし、次へ進めるよ。',
            enText: drillIdx + 1 < briefing.drills.length
              ? `Drill ${drillIdx + 1} is locked. Press Next Drill (${drillIdx + 2}/${briefing.drills.length}) to practice the next variation.`
              : `All ${briefing.drills.length} drills are done. Press Continue to Listening, or hit Grind More Drills for extra repetition.`,
          }
        : placedTileIds.length === 0
          ? {
              target: 'tile_bank',
              jpLead: '……下の単語をタップして並べてみて。',
              enText: activeDrill.audioFirst
                ? 'Press Hear target audio first, then tap the Japanese phrase tiles below in order.'
                : 'Tap the Japanese phrase tiles below in order (remember: the verb goes LAST). AI.RI reads each word aloud as you tap it.',
            }
          : {
              target: 'check_drill',
              jpLead: '……確認の準備ができたよ。',
              enText: `Press Check Drill ${drillIdx + 1}/${briefing.drills.length} to verify your sentence order and hear the full sentence spoken aloud.`,
            }
    : listen
      ? !heard && !transcript
        ? {
            target: 'listen_play',
            jpLead: '……まずは音を聴いてみよう。',
            enText: 'Press Play message to hear AI.RI speak the Japanese line before picking the answer.',
          }
        : finished
          ? {
              target: 'next_step',
              jpLead: '……聴き取れたね。次へ行こう。',
              enText: 'Press Continue to move on to replying in your own Japanese.',
            }
          : {
              target: 'listen_choices',
              jpLead: '……当てはまる言葉を選んで。',
              enText: 'Tap the option matching what you heard (each button reads itself aloud so you can compare), then press Check answer.',
            }
      : finished
        ? {
            target: 'next_step',
            jpLead: '……記録完了。次へ進もう。',
            enText: 'Read the target phrasing on the left (or click it to hear AI.RI), then press Continue to move forward.',
          }
        : draft.trim().length === 0
          ? {
              target: 'wordbank',
              jpLead: '……単語バンクの＋を押せば入るよ。',
              enText: 'Need a word? Tap or drag any magnetic block to hear AI.RI read it and snap it straight into your reply rail.',
            }
          : {
              target: 'check_answer',
              jpLead: '……準備ができたら送ってみて。',
              enText: 'Press Check answer directly below the builder (or hit Enter). AI.RI grades meaning, grammar, naturalness, and politeness; any natural Japanese works.',
            };

  return <div className="lj-stage lj-exercise">
    <SpotlightGlowCard
      glowColor={build ? 'blue' : listen ? 'emerald' : 'purple'}
      intensity="subtle"
      padding="md"
      className="lj-exercise-spot"
    >
      <div className="lj-kicker-row">
        <div className="lj-kicker">
          {build
            ? buildPhase === 'examples'
              ? `Warmup · Study Examples (${briefing.examples.length})`
              : `Sentence Forge · Drill ${drillIdx + 1}/${briefing.drills.length}${drillRoundSet > 1 ? ` · Grind Set #${drillRoundSet}` : ''}`
            : listen
              ? 'Listening Check'
              : step === 'return'
                ? revisiting
                  ? 'Recall Practice'
                  : 'Delayed Recall'
                : step === 'transfer'
                  ? revisiting
                    ? 'Situation Review'
                    : 'New Situation'
                  : r.id === 'notice'
                    ? 'Notice Board'
                    : 'Messages · ' + partnerRole}{' '}
          · {briefing.difficultyLabel}
        </div>
        <div className="lj-inline" style={{ margin: 0, gap: 6 }}>
          {!build && !listen && (
            <span className="lj-pass-pill" title={adaptiveBar.explanation} data-testid="living-adaptive-threshold">
              Pass ≥ {adaptiveBar.threshold}% · {adaptiveBar.tierLabel}
            </span>
          )}
          <button
            type="button"
            className={`lj-mini-btn lj-guide-btn ${guideOpen ? 'is-active' : ''}`}
            data-testid="living-guide-toggle"
            aria-pressed={guideOpen}
            title="Show interactive pointing arrow guide with AI.RI"
            onClick={() => {
              const nextOpen = !guideOpen;
              setGuideOpen(nextOpen);
              playSound('uiClick');
              if (nextOpen) {
                speakAiriVoice(guidePlan.jpLead, {
                  emotion: 'normal',
                  voisonaPresetId: 'default_deadpan',
                  force: true,
                });
              }
            }}
          >
            <HelpCircle size={13} />
            <span>{guideOpen ? 'Hide ?' : '? Guide'}</span>
          </button>
        </div>
      </div>

      {build && buildPhase === 'examples' ? (
        <div className="lj-warmup" data-testid="living-examples-warmup">
          {/* Compact Scenario Header & 4-Step Roadmap (Roleplay briefing lives inside AI.RI's bubble on the right: zero duplication!) */}
          <div className="lj-airi-dossier" data-testid="living-airi-dossier">
            <div className="lj-kicker-row">
              <span className="lj-goal-tag">
                <Sparkles size={13} />
                {dossier.scenarioCode}
              </span>
            </div>

            <div className="lj-dossier-title-row">
              <button
                type="button"
                data-sfx="custom"
                className="lj-speak-title-btn"
                title="Click to hear AI.RI pronounce the Japanese scenario title"
                onClick={() =>
                  speakAiriVoice(dossier.jpTitleReading || dossier.jpTitle, {
                    emotion: 'normal',
                    voisonaPresetId: 'dictionary_crisp',
                    force: true,
                  })
                }
              >
                <strong lang="ja">
                  <ruby>
                    {dossier.jpTitle}
                    <rt>{dossier.jpTitleReading !== dossier.jpTitle ? dossier.jpTitleReading : ''}</rt>
                  </ruby>
                </strong>
                <Volume2 size={15} />
              </button>
              <span className="lj-muted">{r.title}</span>
            </div>

            <ol className="lj-dossier-steps lj-dossier-steps-grid">
              {dossier.stepRoadmapLines.map((line, i) => (
                <li key={i}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <p>{line.replace(/^\d+\.\s*/, '')}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="lj-skeleton-banner">
            <div className="lj-kicker-row">
              <span className="lj-native-label" style={{ marginBottom: 0 }}>Visual Sentence Blueprint</span>
              <button
                type="button"
                className="lj-mini-btn"
                onClick={() => setShowLiteralFlow((v) => !v)}
              >
                {showLiteralFlow ? 'Hide literal order' : 'Show literal order'}
              </button>
            </div>
            <div className="lj-blueprint-slots" data-testid="living-slot-blueprint">
              {briefing.patternSlots.map((slot, i) => {
                const meta = SLOT_ROLE_META[slot.role];
                return (
                  <button
                    key={i}
                    type="button"
                    data-sfx="custom"
                    className="lj-blueprint-pill"
                    style={{ '--slot-color': meta.color } as React.CSSProperties}
                    title={`Hear 「${slot.word}」 (${slot.reading}): ${slot.gloss}`}
                    onClick={() =>
                      speakAiriVoice(slot.reading || slot.word, {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        speechKind: 'isolated_vocab',
                        force: true,
                      })
                    }
                  >
                    <small>{meta.label}</small>
                    <strong lang="ja">{slot.word}</strong>
                    {slot.reading !== slot.word && <span lang="ja">{slot.reading}</span>}
                  </button>
                );
              })}
            </div>
            {showLiteralFlow && (
              <div className="lj-literal-flow">
                <b>Japanese order:</b> {briefing.literalGloss}
              </div>
            )}
            <p>{sanitizeLivingCopy(r.tip)}</p>
            <button
              type="button"
              className="lj-mini-btn"
              style={{ justifySelf: 'start', marginTop: 4 }}
              onClick={() => openGrammar(briefing.grammarTopic)}
            >
              <Layers size={12} /> Open matching Grammar Lab card →
            </button>
          </div>

          <div className="lj-examples-list">
            {briefing.examples.map((ex, i) => (
              <div key={i} className="lj-example-row">
                <div className="lj-example-main">
                  <span className="lj-example-tag">{ex.tag}</span>
                  <div className="lj-example-jp" lang="ja">{ex.jp}</div>
                  <div className="lj-example-reading" lang="ja">{ex.reading}</div>
                  <div className="lj-example-en">{sanitizeLivingCopy(ex.en)}</div>
                  {showLiteralFlow && ex.literalFlow && (
                    <div className="lj-example-literal">JP flow: {ex.literalFlow}</div>
                  )}
                </div>
                <Audio text={ex.jp} label="Hear" />
              </div>
            ))}
          </div>

          <div className="lj-wordbank-block">
            <div className="lj-native-label">Key Words &amp; Particles in This Lesson (tap to hear AI.RI)</div>
            <div className="lj-word-chips">
              {briefing.keyWords.map((w) => (
                <button
                  key={w.word}
                  type="button"
                  data-sfx="custom"
                  className="lj-word-chip"
                  onClick={() =>
                    speakAiriVoice(w.reading || w.word, {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      speechKind: 'isolated_vocab',
                      force: true,
                    })
                  }
                >
                  <strong lang="ja">{w.word}</strong>
                  {w.reading !== w.word && <span lang="ja">{w.reading}</span>}
                  <em>{w.meaning}</em>
                </button>
              ))}
            </div>
          </div>

          {routeContext2 && (
            <div
              data-testid="living-route-context2"
              className="rounded-[12px] bg-[#070a0f] border border-white/[0.09] p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                  Contextual Usage &amp; Register Shift
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                  <span
                    className="px-2 py-0.5 rounded-full border"
                    style={{
                      color: LIVING_MEDIUM_META[routeContext2.medium].accent,
                      borderColor: `${LIVING_MEDIUM_META[routeContext2.medium].accent}4d`,
                      backgroundColor: `${LIVING_MEDIUM_META[routeContext2.medium].accent}14`,
                    }}
                  >
                    {LIVING_MEDIUM_META[routeContext2.medium].label} · {LIVING_MEDIUM_META[routeContext2.medium].jp}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-black border border-white/[0.1] text-[#cbd5e1]">
                    {routeContext2.socialDistance}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {routeContext2.collocationChunks.map((ck) => (
                  <button
                    key={ck.jp}
                    type="button"
                    data-sfx="custom"
                    onClick={() =>
                      speakAiriVoice(ck.reading || ck.jp, {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        force: true,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-black border border-white/[0.09] hover:border-[#34d399]/50 text-xs cursor-pointer transition-colors"
                  >
                    <strong className="font-[var(--font-jp)] text-white" lang="ja">{ck.jp}</strong>
                    <span className="text-[10.5px] text-[#94a3b8]">· {ck.en}</span>
                    <Volume2 size={11} className="text-[#34d399]" />
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() =>
                    speakAiriVoice(routeContext2.registerShift.fromReading || routeContext2.registerShift.fromJp, {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      force: true,
                    })
                  }
                  className="text-left rounded-[9px] bg-black/80 border border-white/[0.08] hover:border-[#38bdf8]/45 p-2.5 cursor-pointer"
                >
                  <div className="text-[9.5px] font-mono uppercase text-[#7dd3fc]">
                    {routeContext2.registerShift.fromLabel}
                  </div>
                  <div className="font-[var(--font-jp)] text-sm font-semibold text-white mt-0.5" lang="ja">
                    {routeContext2.registerShift.fromJp}
                  </div>
                </button>
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() =>
                    speakAiriVoice(routeContext2.registerShift.toReading || routeContext2.registerShift.toJp, {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      force: true,
                    })
                  }
                  className="text-left rounded-[9px] bg-black/80 border border-white/[0.08] hover:border-[#a78bfa]/45 p-2.5 cursor-pointer"
                >
                  <div className="text-[9.5px] font-mono uppercase text-[#c4b5fd]">
                    {routeContext2.registerShift.toLabel}
                  </div>
                  <div className="font-[var(--font-jp)] text-sm font-semibold text-white mt-0.5" lang="ja">
                    {routeContext2.registerShift.toJp}
                  </div>
                </button>
              </div>
              <p className="text-[11px] text-[#94a3b8] leading-snug">{routeContext2.registerShift.why}</p>

              {routeSenses.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.07]">
                  {routeSenses.slice(0, 4).map((sn) => (
                    <span
                      key={sn.senseId}
                      title={`${sn.nuanceNote}${sn.contrasts[0] ? ` | vs ${sn.contrasts[0].otherLemma}: ${sn.contrasts[0].difference}` : ''}`}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.03] border border-white/[0.09] text-[10.5px] text-[#cbd5e1]"
                    >
                      <strong className="font-[var(--font-jp)] text-white" lang="ja">{sn.lemma}</strong>
                      <span className="text-[#94a3b8]">{sn.senseLabel}</span>
                      {(sn.isKanaOnly || sn.kanaPreferred) && (
                        <span className="text-[9px] font-mono text-[#38bdf8]">かな</span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className={`lj-builder-action-bar ${guideOpen && guidePlan.target === 'start_forge' ? 'lj-guide-focus' : ''}`}>
            {guideOpen && guidePlan.target === 'start_forge' && (
              <span className="lj-guide-pointer" aria-hidden="true">
                <ArrowDown size={13} /> Click here first
              </span>
            )}
            <button
              type="button"
              data-testid="living-start-forge-btn"
              className="lj-primary"
              onClick={() => {
                playSound('choiceSelect');
                speakAiriVoice('よし、五問続けて組み立ててみよう。', {
                  emotion: 'normal',
                  voisonaPresetId: 'default_deadpan',
                });
                setBuildPhase('forge');
              }}
            >
              Start {briefing.drills.length}-Round Sentence Forge <ArrowRight size={16} />
            </button>
          </div>
        </div>
      ) : build ? (
        <div className="lj-forge-grind" data-testid="living-forge-grind">
          <div className="lj-forge-flux-wrap">
            <ProgressiveFluxBar
              data-testid="living-forge-flux-bar"
              progress={Math.round(
                ((drillIdx + (drillPassedCurrent ? 1 : 0)) / Math.max(1, briefing.drills.length)) * 100
              )}
              size="sm"
              tone={drillPassedCurrent && drillIdx >= briefing.drills.length - 1 ? 'emerald' : 'flux'}
              label={
                drillPassedCurrent
                  ? `Drill ${drillIdx + 1}/${briefing.drills.length} locked · ${activeDrill.label.split(' · ')[1] ?? 'Complete'}`
                  : `Sentence Forge · ${activeDrill.label}`
              }
              sublabel={`${drillIdx + (drillPassedCurrent ? 1 : 0)}/${briefing.drills.length}`}
              ariaLabel="Sentence Forge drill progress"
            />
          </div>
          <div className="lj-drill-strip">
            {briefing.drills.map((d, i) => (
              <span
                key={d.label}
                className={`lj-drill-pip ${i === drillIdx ? 'is-active' : i < drillIdx || drillPassedCurrent && i === drillIdx ? 'is-done' : ''}`}
              >
                {i < drillIdx || (drillPassedCurrent && i === drillIdx) ? '✓ ' : `${i + 1}. `}
                {d.label.split(' · ')[1]}
              </span>
            ))}
          </div>

          <div className="lj-kicker-row">
            {activeDrill.audioFirst && !audioDrillPeek ? (
              <div className="lj-inline" style={{ margin: 0 }}>
                <Audio text={activeDrill.targetSentence} label="Play Target Sentence" onPlay={() => {}} />
                <button
                  type="button"
                  className="lj-mini-btn"
                  onClick={() => setAudioDrillPeek(true)}
                >
                  <Eye size={12} /> Peek English cue
                </button>
              </div>
            ) : (
              <h2>{sanitizeLivingCopy(activeDrill.promptEn)}</h2>
            )}
            <div className="lj-inline">
              {inForge && !drillPassedCurrent && (
                <button
                  type="button"
                  data-testid="living-walkthrough-toggle"
                  className={`lj-mini-btn ${walkthroughActive ? 'is-walkthrough-on' : ''}`}
                  onClick={() => {
                    playSound('uiClick');
                    if (walkthroughActive) {
                      setWalkthroughOverride((prev) => ({ ...prev, [drillIdx]: false }));
                    } else {
                      setPlacedTileIds([]);
                      setDrillError(null);
                      lastSpokenStepRef.current = '';
                      setWalkthroughOverride((prev) => ({ ...prev, [drillIdx]: true }));
                    }
                  }}
                >
                  <Sparkles size={13} />
                  <span>
                    {walkthroughActive
                      ? 'Skip tutorial'
                      : drillIdx === 0
                        ? 'Replay walkthrough'
                        : 'Guide me'}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="lj-mini-btn"
                onClick={() => {
                  speakAiriVoice('例文、もう一回見てみよう。', {
                    emotion: 'normal',
                    voisonaPresetId: 'default_deadpan',
                  });
                  setBuildPhase('examples');
                }}
              >
                <BookOpen size={13} />
                <span>Review examples</span>
              </button>
            </div>
          </div>
          <div className="lj-inline" style={{ margin: '4px 0 8px', gap: 8 }}>
            <small className="lj-muted" style={{ margin: 0 }}>
              {activeDrill.difficultyTag}
              {drillIdx === 0 && (
                <> · Slots: {activeDrill.correctTiles.map((t) => SLOT_ROLE_META[t.slotRole].label).join(' ＋ ')}</>
              )}
              {drillIdx > 0 && drillIdx < 4 && !activeDrill.audioFirst && (
                <>
                  {' '}· {activeDrill.correctTiles.length} tiles
                  {!/decoy/i.test(activeDrill.difficultyTag) &&
                    activeDrill.bankTiles.some((t) => t.isDecoy) && (
                      <> · {activeDrill.bankTiles.filter((t) => t.isDecoy).length} decoy</>
                    )}
                </>
              )}
            </small>
            {activeDrill.targetedTrapTag && (
              <span className="lj-trap-pill" data-testid="living-forge-trap-badge">
                Trap Focus
              </span>
            )}
          </div>

          {!walkthroughActive && !drillPassedCurrent && activeNewWords.length > 0 && (
            <div className="lj-new-words-card" data-testid="living-new-words-card">
              <div className="lj-new-words-head">
                <span className="lj-new-words-badge">
                  <Sparkles size={12} />
                  {activeNewWords.length === 1
                    ? 'NEW WORD IN THIS DRILL'
                    : `${activeNewWords.length} NEW WORDS IN THIS DRILL`}
                </span>
                <button
                  type="button"
                  data-testid="living-start-drill-walkthrough"
                  className="lj-mini-btn is-walkthrough-on"
                  onClick={() => {
                    playSound('uiClick');
                    setPlacedTileIds([]);
                    setDrillError(null);
                    lastSpokenStepRef.current = '';
                    setWalkthroughOverride((prev) => ({ ...prev, [drillIdx]: true }));
                  }}
                >
                  <Sparkles size={12} /> Guide me step-by-step
                </button>
              </div>
              <div className="lj-new-words-list">
                {activeNewWords.map((nw) => (
                  <div
                    key={nw.tile.text}
                    className="lj-new-word-row"
                    style={{ ['--slot-color' as string]: SLOT_ROLE_META[nw.tile.slotRole].color }}
                  >
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-new-word-chip"
                      onClick={() =>
                        speakAiriVoice(nw.tile.reading || nw.tile.text, {
                          emotion: 'normal',
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'isolated_vocab',
                          force: true,
                        })
                      }
                    >
                      <span lang="ja" className="lj-nw-jp">{nw.tile.text}</span>
                      {nw.tile.reading && nw.tile.reading !== nw.tile.text && (
                        <span lang="ja" className="lj-nw-kana">{nw.tile.reading}</span>
                      )}
                      <Volume2 size={12} />
                    </button>
                    <div className="lj-nw-text">
                      <div className="lj-nw-meta">
                        <span className="lj-nw-role">{nw.wordClass}</span>
                        <span className="lj-nw-gloss">= &ldquo;{nw.meaningLabel}&rdquo;</span>
                      </div>
                      <p className="lj-nw-why">{renderWithBoostedKanji(nw.whyInSentence)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {walkthroughActive && activeWalkthrough && (
            <div
              className={`lj-walkthrough-banner ${walkthroughReadyToCheck ? 'is-ready' : ''}`}
              data-testid="living-drill1-walkthrough-banner"
              style={{
                ['--wt-color' as string]: activeWalkthroughStep
                  ? SLOT_ROLE_META[activeWalkthroughStep.tile.slotRole].color
                  : '#34d399',
              }}
            >
              <div className="lj-walkthrough-top">
                <div className="lj-walkthrough-badges">
                  <span className="lj-wt-step-pill">
                    <Sparkles size={12} />
                    {walkthroughReadyToCheck
                      ? 'AI.RI TUTORIAL · READY TO CHECK'
                      : `AI.RI TUTORIAL · TILE ${activeWalkthroughStep!.index + 1} OF ${activeWalkthroughStep!.total}`}
                  </span>
                  {activeWalkthroughStep && (
                    <span className="lj-wt-class-pill" data-testid="living-wt-word-class">
                      {activeWalkthroughStep.wordClass}
                    </span>
                  )}
                  {activeWalkthroughStep?.isNewWord && (
                    <span className="lj-wt-new-pill">New word</span>
                  )}
                </div>
                <div className="lj-wt-dots" aria-hidden="true">
                  {activeWalkthrough.steps.map((s) => (
                    <span
                      key={s.index}
                      className={`lj-wt-dot ${
                        s.index < placedTileIds.length
                          ? 'is-done'
                          : s.index === placedTileIds.length
                            ? 'is-current'
                            : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              {activeWalkthroughStep ? (
                <div className="lj-wt-body">
                  <div className="lj-wt-target-row">
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-wt-tile-preview"
                      onClick={() =>
                        speakAiriVoice(
                          activeWalkthroughStep.tile.reading || activeWalkthroughStep.tile.text,
                          {
                            emotion: 'normal',
                            voisonaPresetId: 'dictionary_crisp',
                            speechKind: 'isolated_vocab',
                            force: true,
                          }
                        )
                      }
                    >
                      <span className="lj-wt-jp" lang="ja">
                        {activeWalkthroughStep.tile.text}
                      </span>
                      {activeWalkthroughStep.tile.reading &&
                        activeWalkthroughStep.tile.reading !== activeWalkthroughStep.tile.text && (
                          <span className="lj-wt-kana" lang="ja">
                            {activeWalkthroughStep.tile.reading}
                          </span>
                        )}
                      <Volume2 size={13} />
                    </button>
                    <span className="lj-wt-equals">= &ldquo;{activeWalkthroughStep.meaningLabel}&rdquo;</span>
                  </div>
                  <p className="lj-wt-explain" data-testid="living-wt-explanation">
                    {renderWithBoostedKanji(activeWalkthroughStep.explanationEn)}
                  </p>
                </div>
              ) : (
                <div className="lj-wt-body">
                  <p className="lj-wt-explain" data-testid="living-wt-explanation">
                    {renderWithBoostedKanji(activeWalkthrough.readyToCheckEn)}
                  </p>
                </div>
              )}
            </div>
          )}

          <KumiWordBuilder
            mode="forge"
            title={`Magnetic Sentence Rail · Drill ${drillIdx + 1}/${briefing.drills.length}`}
            tokens={(() => {
              const correctSeq = activeDrill.correctTiles.map((t) => t.text);
              return shuffledDrillOrder
                .map((tileIndex) => activeDrill.bankTiles[tileIndex])
                .filter((t): t is ForgeTile => Boolean(t))
                .map((t) => {
                  const posInCorrect = correctSeq.indexOf(t.text);
                  const cls = classifyKumiToken(t.text, t.gloss, t.slotRole, {
                    prevWord: posInCorrect > 0 ? correctSeq[posInCorrect - 1] : undefined,
                    nextWord:
                      posInCorrect >= 0 && posInCorrect + 1 < correctSeq.length
                        ? correctSeq[posInCorrect + 1]
                        : undefined,
                    sentenceTokens: correctSeq,
                    targetSentence: activeDrill.targetSentence,
                    routeId: r.id,
                  });
                  return {
                    id: t.id,
                    jp: t.text,
                    reading: t.reading || t.text,
                    gloss: t.gloss,
                    cat: cls.category,
                    subcategory: cls.subcategory,
                    contextualFunction: cls.contextualFunction,
                    contextNote: cls.contextNote,
                    slotRole: t.slotRole,
                    isDecoy: t.isDecoy,
                  };
                });
            })()}
            railIds={placedTileIds}
            onChangeRailIds={(nextIds) => {
              setDrillError(null);
              setPlacedTileIds(nextIds);
            }}
            initialReadingMode={activeDrill.hideFuriganaByDefault ? 'kanji' : 'both'}
            blindColorsByDefault={activeDrill.hideFuriganaByDefault}
            save={save}
            onInspectWord={setInspectedWord}
            onOpenKanji={openCodex}
            disabled={drillPassedCurrent}
            inventoryTestId="living-forge-bank"
            resetTestId="living-forge-reset-btn"
            bankGuideClass={`${walkthroughActive ? 'lj-walkthrough-mode' : ''} ${
              guideOpen && guidePlan.target === 'tile_bank' ? 'lj-guide-focus' : ''
            }`.trim()}
            guidePointerText={
              guideOpen && guidePlan.target === 'tile_bank' && !walkthroughActive
                ? 'Tap or drag glowing blocks into the rail'
                : null
            }
            walkthrough={
              walkthroughActive && activeWalkthroughStep
                ? {
                    active: true,
                    spotlightTileId: spotlightTileId ?? null,
                    pointerLabel: activeWalkthroughStep.pointerLabel,
                    whyBubbleText: activeWalkthroughStep.whyBubbleText,
                    emptyPrompt: `Follow AI.RI's bubble and tap 「${activeWalkthroughStep.tile.text}」 below to snap piece 1 of ${activeWalkthroughStep.total}.`,
                  }
                : undefined
            }
          />

          {drillError && (
            <div className="lj-drill-error" role="alert">
              {drillError}
            </div>
          )}

          {!drillPassedCurrent ? (
            <div
              className={`lj-builder-action-bar ${(guideOpen && guidePlan.target === 'check_drill') || walkthroughReadyToCheck ? 'lj-guide-focus lj-wt-check-spotlight' : ''}`}
            >
              {walkthroughReadyToCheck ? (
                <span className="lj-guide-pointer lj-wt-check-arrow" data-testid="living-walkthrough-check-arrow" aria-hidden="true">
                  <ArrowDown size={13} /> Tap to verify &amp; hear AI.RI!
                </span>
              ) : (
                guideOpen && guidePlan.target === 'check_drill' && (
                  <span className="lj-guide-pointer" aria-hidden="true">
                    <ArrowDown size={13} /> Check your order
                  </span>
                )
              )}
              <button
                type="button"
                data-testid="living-check-drill-btn"
                className="lj-primary"
                disabled={placedTileIds.length === 0}
                onClick={checkCurrentBuildDrill}
              >
                Check Drill {drillIdx + 1}/{briefing.drills.length} <ArrowRight size={16} />
              </button>
              {!activeDrill.audioFirst && (
                <Audio text={activeDrill.targetSentence} label="Hear target" onPlay={() => assisted('example')} />
              )}
            </div>
          ) : (
            <div className="lj-result" data-testid="living-drill-passed" role="status">
              <div className="lj-result-top">
                <strong>
                  Drill {drillIdx + 1}/{briefing.drills.length} Locked ✓
                  {drillIdx >= briefing.drills.length - 1 ? ' · Sentence Forge Complete!' : ''}
                </strong>
                <span className="lj-source-pill lj-source-exact">
                  {drillCompletedCount} {drillCompletedCount === 1 ? 'sentence' : 'sentences'} forged
                </span>
              </div>
              <div lang="ja" className="lj-jp">
                {activeDrill.targetSentence} <Audio text={activeDrill.targetSentence} />
              </div>
              {drillSuccessNote && (
                <div className="lj-alt-order-note" data-testid="living-alt-order-note">
                  {drillSuccessNote}
                </div>
              )}
              <div className={`lj-builder-action-bar ${guideOpen && guidePlan.target === 'next_drill' ? 'lj-guide-focus' : ''}`}>
                <button
                  type="button"
                  data-testid={drillIdx + 1 < briefing.drills.length ? 'living-next-drill-btn' : 'living-finish-forge-btn'}
                  className="lj-primary"
                  onClick={drillIdx + 1 < briefing.drills.length ? advanceBuildDrill : advance}
                >
                  {drillIdx + 1 < briefing.drills.length
                    ? `Next Drill (${drillIdx + 2}/${briefing.drills.length})`
                    : 'Continue to Listening'}{' '}
                  <ArrowRight size={16} />
                </button>
                {drillIdx >= briefing.drills.length - 1 && (
                  <button
                    type="button"
                    data-testid="living-grind-more-btn"
                    onClick={() => {
                      speakAiriVoice('いいね。もう一周、身体に染み込ませよう。', {
                        emotion: 'happy',
                        voisonaPresetId: 'calm_correct',
                      });
                      startExtraGrindSet();
                    }}
                  >
                    <RotateCcw size={14} /> Grind 3 More
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : listen ? <>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h2>{sanitizeLivingCopy(r.listen[1])}</h2>
          {routeContext2 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-black border border-white/[0.1] text-[#94a3b8]">
              {LIVING_MEDIUM_META[routeContext2.medium].label} · {routeContext2.socialDistance}
            </span>
          )}
        </div>
        <div className={`lj-inline ${guideOpen && guidePlan.target === 'listen_play' ? 'lj-guide-focus' : ''}`}>
          {guideOpen && guidePlan.target === 'listen_play' && (
            <span className="lj-guide-pointer" aria-hidden="true">
              <ArrowDown size={13} /> Listen first
            </span>
          )}
          <div style={{ flex: '1 1 280px', minWidth: 240 }}>
            <HibikiWaveformBar
              speaking={listenSpeaking}
              label={heard ? 'Play again' : 'Play message'}
              speed={listenSpeed}
              replayCount={listenReplayCount}
              onToggleSpeed={() => setListenSpeed((s) => (s >= 1.1 ? 1.0 : 1.15))}
              onPlay={() => {
                setListenPlaybackFailed(false);
                setListenReplayCount((c) => c + 1);
                if (listenSpeakTimerRef.current) {
                  window.clearTimeout(listenSpeakTimerRef.current);
                  listenSpeakTimerRef.current = null;
                }
                speakAiriVoice(r.listen[0], {
                  emotion: 'normal',
                  voisonaPresetId: 'default_deadpan',
                  rate: listenSpeed,
                  force: true,
                  onPlaybackStart: () => {
                    setHeard(true);
                    setListenPlaybackFailed(false);
                    setListenSpeaking(true);
                    const estMs = Math.max(1600, Math.min(4800, Math.round((r.listen[0].length * 240) / listenSpeed)));
                    listenSpeakTimerRef.current = window.setTimeout(() => {
                      setListenSpeaking(false);
                      listenSpeakTimerRef.current = null;
                    }, estMs);
                  },
                  onPlaybackFail: () => {
                    setListenSpeaking(false);
                    setListenPlaybackFailed(true);
                  },
                });
              }}
            />
          </div>
          {!transcript && !feedback && <button onClick={()=>{assisted('transcript');speakAiriVoice('字幕を出しておいたよ。ゆっくり確認して。',{emotion:'normal',voisonaPresetId:'default_deadpan'});}}>Read transcript</button>}
        </div>
        {listenPlaybackFailed && !heard && !transcript && !feedback && (
          <small
            data-testid="living-listen-playback-error"
            style={{ display: 'block', marginTop: 6, color: '#fde68a' }}
          >
            Audio playback could not start. Retry Play message or open Read transcript (marks assisted) to continue.
          </small>
        )}
        {(transcript || finished) && (
          <p className="lj-jp" lang="ja">
            <FuriganaText text={r.listen[0]} show={showPromptFurigana} save={save} onInspectWord={setInspectedWord} />
          </p>
        )}
        {(transcript || finished) && routeContext2?.listeningNuanceCue && (
          <div
            data-testid="living-listening-nuance-cue"
            className="mt-2 rounded-[10px] bg-black/75 border border-[#34d399]/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#6ee7b7] mr-2">
                Spoken Cue
              </span>
              <span className="text-[#cbd5e1]">{routeContext2.listeningNuanceCue.spokenReductionNote}</span>
            </div>
            <button
              type="button"
              data-sfx="custom"
              onClick={() =>
                speakAiriVoice(
                  routeContext2.listeningNuanceCue.keyCueReading || routeContext2.listeningNuanceCue.keyCueJp,
                  { emotion: 'normal', voisonaPresetId: 'dictionary_crisp', force: true }
                )
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-[#34d399]/12 border border-[#34d399]/40 text-[#a7f3d0] text-[11px] cursor-pointer shrink-0"
            >
              <strong lang="ja">{routeContext2.listeningNuanceCue.keyCueJp}</strong>
              <span className="text-[#94a3b8]">({routeContext2.listeningNuanceCue.cueMeaning})</span>
              <Volume2 size={11} />
            </button>
          </div>
        )}
        {!heard && !transcript && !feedback && (
          <small className="lj-muted" style={{ display: 'block', marginTop: 8 }}>
            Press <strong>Play message</strong> (or <strong>Read transcript</strong>) to unlock the choices below.
          </small>
        )}
        <div className={`lj-inline lj-bank ${guideOpen && guidePlan.target === 'listen_choices' ? 'lj-guide-focus' : ''}`} lang="ja">{indices.map(i=>
          <button key={i} data-sfx="custom" aria-pressed={draft===r.listen[2+i]} disabled={!!feedback || (!heard && !transcript)}
            onClick={()=>{
              const choiceText = r.listen[2+i];
              setDraft(choiceText);
              // Speak the selected choice aloud in AI.RI's crisp dictionary voice!
              speakAiriVoice(choiceText, {
                emotion: 'normal',
                voisonaPresetId: 'dictionary_crisp',
                speechKind: 'isolated_vocab',
                force: true,
              });
            }}>{r.listen[2+i]}</button>)}</div>
      </> : <>
        <div className="lj-kicker-row" style={{ marginBottom: 4 }}>
          {step === 'reply' && replyTo && <div className="lj-history" lang="ja">{sanitizeLivingCopy(r.turns[0][0])}<br/>↳ {replyTo}</div>}
          <div className="flex items-center gap-1.5 ml-auto">
            {routeContext2 && (
              <button
                type="button"
                className="lj-mini-btn"
                data-testid="living-context-ref-toggle"
                onClick={() => {
                  if (!contextRefOpen && finalTask && !feedback) {
                    assisted('coach');
                  }
                  setContextRefOpen((v) => !v);
                }}
              >
                <Layers size={12} />
                <span>{contextRefOpen ? 'Hide Usage' : finalTask ? 'Usage Hint' : 'Register & Chunks'}</span>
              </button>
            )}
            <button
              type="button"
              className="lj-mini-btn"
              data-testid="living-furigana-toggle"
              onClick={() => setShowPromptFurigana((v) => !v)}
            >
              {showPromptFurigana ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>{showPromptFurigana ? 'ふりがな ON' : 'ふりがな OFF'}</span>
            </button>
          </div>
        </div>
        {contextRefOpen && routeContext2 && (
          <div
            className="mb-2 rounded-[10px] bg-black/80 border border-[#38bdf8]/30 p-2.5 space-y-1.5 text-xs"
            data-testid="living-forge-context-drawer"
          >
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7dd3fc]">
              {LIVING_MEDIUM_META[routeContext2.medium].label} · {routeContext2.socialDistance}
              {finalTask ? ' (counts as assisted)' : ''}
            </div>
            <div className="text-[11px] text-[#cbd5e1]">{routeContext2.registerShift.why}</div>
            {!finalTask && (
              <div className="flex flex-wrap gap-1.5">
                {routeContext2.collocationChunks.map((ck) => (
                  <button
                    key={ck.jp}
                    type="button"
                    data-sfx="custom"
                    onClick={() =>
                      speakAiriVoice(ck.reading || ck.jp, {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        force: true,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.1] text-[11px] text-white cursor-pointer"
                  >
                    <span lang="ja">{ck.jp}</span>
                    <Volume2 size={10} className="text-[#34d399]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="lj-jp" lang="ja">
          <FuriganaText text={incoming} show={showPromptFurigana} save={save} onInspectWord={setInspectedWord} />{' '}
          <Audio text={incoming} />
        </div>
        {finalTask ? <>
          <h2 lang="ja">
            <FuriganaText
              text={sanitizeLivingCopy((r.world?.goals ?? instructions[r.id])[step === 'transfer' ? 0 : 1])}
              show={showPromptFurigana}
              save={save}
              onInspectWord={setInspectedWord}
            />
          </h2>
          {!aids.includes('translation') && !feedback
            ? <button className="lj-mini-btn" onClick={()=>assisted('translation')}>Show English goal</button>
            : aids.includes('translation') && <p className="lj-goal-en">{goal}</p>}
        </> : <h2>{goal}</h2>}

        {/* Magnetic Kumi Word Inventory & Sentence Rail (hover docks to side; 1 click or drag snaps & speaks!) */}
        <KumiWordBuilder
          mode="reply"
          title={`Magnetic Word Inventory (${replyKumiTokens.length} helpers)`}
          tokens={replyKumiTokens}
          railIds={replyRailIds}
          onChangeRailIds={(nextIds) => {
            setReplyRailIds(nextIds);
            const joined = nextIds
              .map((id) => replyKumiTokens.find((t) => t.id === id)?.jp ?? '')
              .join('')
              .slice(0, 180);
            setDraft(joined);
          }}
          initialReadingMode="both"
          save={save}
          onInspectWord={setInspectedWord}
          onOpenKanji={openCodex}
          disabled={!!feedback || evaluating}
          collapsible
          defaultOpen={wordBankOpen}
          inventoryTestId="living-wordbank-chips"
          bankGuideClass={guideOpen && guidePlan.target === 'wordbank' ? 'lj-guide-focus' : ''}
        />

        <input aria-label="Japanese reply" lang="ja" placeholder="日本語で入力… (any natural phrasing works)" autoComplete="off"
          value={draft} maxLength={180} disabled={!!feedback || evaluating} onChange={e=>{ setDraft(e.target.value); setTypedReplyFlag(true); }}
          onKeyDown={e=>{ if(e.key==='Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault(); void submit();
          } }}/>
        <small>Natural Japanese accepted · Hover any block for Grammar, Lexicon &amp; Auras, tap or drag to snap · Smart grading with AI.RI.</small>
        {!feedback && !evaluating && keyboard && <div className="lj-keys">
          <HiraganaKeyboard onChar={ch=>setDraft(s=>(s+ch).slice(0,180))}
            onModifier={mod=>setDraft(s=>applyHiraganaModifier(s,mod))}
            onBackspace={()=>setDraft(s=>s.slice(0,-1))} onClear={()=>setDraft('')}/>
        </div>}
      </>}
      {!build && (evaluating ? (
        <div className="lj-eval-flux-card" data-testid="living-eval-loading" role="status" aria-live="polite">
          <ProgressiveFluxBar
            indeterminate
            tone="flux"
            size="md"
            sublabel="AI.RI Smart Grader"
            duration={4.8}
            phases={[
              { at: 0, label: 'AI.RI is reading your Japanese phrasing' },
              { at: 28, label: 'Checking particles, grammar, and word order' },
              { at: 62, label: 'Evaluating naturalness and politeness register' },
              { at: 88, label: 'Preparing tailored linguistic feedback' },
            ]}
            ariaLabel="AI.RI is evaluating your Japanese reply"
          />
        </div>
      ) : !feedback ? (
        <div className={`lj-builder-action-bar ${guideOpen && guidePlan.target === 'check_answer' ? 'lj-guide-focus' : ''}`} data-testid="living-builder-actions">
          <button
            type="button"
            className="lj-primary"
            disabled={!answer.trim() || evaluating}
            onClick={() => void submit()}
          >
            Check answer <ArrowRight size={16} />
          </button>
          {!listen && !reveal && (
            <button
              type="button"
              onClick={() => {
                assisted('coach');
                speakAiriVoice('ヒントを出すね。よく見てみて。', {
                  emotion: 'normal',
                  voisonaPresetId: 'default_deadpan',
                });
              }}
            >
              Ask AI.RI
            </button>
          )}
          <button type="button" onClick={() => void submit(true)}>
            Study answer
          </button>
          {!listen && (
            <button
              type="button"
              className="lj-bar-spacer"
              aria-expanded={keyboard}
              onClick={() => setKeyboard(!keyboard)}
            >
              {keyboard ? 'Hide keyboard' : 'Kana keyboard'}
            </button>
          )}
        </div>
      ) : <div className="lj-result" data-testid="living-eval-result" tabIndex={-1} ref={result} role="status">
        <div className="lj-result-top">
          <strong>
            {feedback.studied
              ? 'Study example'
              : finished
                ? `${feedback.band === 'native' ? 'Natural & Accurate' : 'Understood'} · ${feedback.score}%`
                : feedback.band === 'almost'
                  ? `Almost there · ${feedback.score}% (need ${feedback.threshold}%)`
                  : `Off-target · ${feedback.score}% (need ${feedback.threshold}%)`}
            {log ? ` · ${log.outcome}` : ''}
          </strong>
          {!feedback.studied && !listen && (
            <span className={`lj-source-pill lj-source-${feedback.source}`}>
              {feedback.source === 'gemini_live'
                ? `✦ ${feedback.modelLabel ?? 'Gemini'} · Smart Grade`
                : feedback.source === 'exact'
                  ? 'Exact Match'
                  : 'Local Linguistic Engine'}
            </span>
          )}
        </div>

        {!feedback.studied && !listen && (
          <div className="lj-axes" data-testid="living-eval-axes">
            {axisBadge('Meaning', feedback.checks.meaning)}
            {axisBadge('Grammar', feedback.checks.grammar)}
            {axisBadge('Naturalness', feedback.checks.naturalness)}
            {axisBadge(r.register + ' Register', feedback.checks.register)}
          </div>
        )}

        {!feedback.studied && feedback.whatYouSaid && (
          <p className="lj-backtrans">
            <b>What your Japanese said:</b> “{feedback.whatYouSaid}”
          </p>
        )}

        {(finished || feedback.nativeAlternative) && (
          <div className="lj-native-row">
            <span className="lj-native-label">
              {listen ? (finished ? 'Detail caught' : 'Answer detail') : finished ? 'Natural phrasing' : 'Target phrasing'}
            </span>
            <div lang="ja" className="lj-jp">
              {feedback.nativeAlternative || feedback.example}{' '}
              {!listen && <Audio text={feedback.nativeAlternative || feedback.example} />}
            </div>
          </div>
        )}

        {!feedback.studied && <p>{feedback.note}</p>}
        <div className={`lj-builder-action-bar ${guideOpen && guidePlan.target === 'next_step' ? 'lj-guide-focus' : ''}`}>
          {finished ? (
            <button
              type="button"
              className="lj-primary"
              data-testid="living-dock-continue-btn"
              onClick={advance}
            >
              {step === 'transfer' || step === 'return' ? 'Finish Lesson' : 'Next Step'} <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <button
                type="button"
                className="lj-primary"
                onClick={() => {
                  setFeedback(undefined);
                  if (listen) setDraft('');
                }}
              >
                Try again
              </button>
              {(step === 'change' || step === 'reply') && (
                <button type="button" onClick={() => void submit(true)}>
                  Study &amp; move on
                </button>
              )}
            </>
          )}
        </div>
      </div>)}
    </SpotlightGlowCard>

    {/* STICKY RIGHT COLUMN: AI.RI + Quick Action Buffer Dock (zero dead space, zero unnecessary scrolling!) */}
    <div className="lj-sticky-col">
      <Coach {...{save,update}}
        badge={guideOpen ? 'Guide Mode · AI.RI' : partnerRole+' · '+(r.world&&step==='change'?'Choose':labels[step])}
        state={guideOpen?'guide':feedback?.studied?'study':finished||drillPassedCurrent?'match':
          drillError||feedback?.verdict==='miss'?'correct':feedback?'review':'guide'}
        lead={
          guideOpen
            ? guidePlan.jpLead
            : build && buildPhase === 'examples'
              ? `……${dossier.jpTitle}。一緒に確認しよう。`
              : walkthroughActive && walkthroughReadyToCheck
                ? '全部並んだね。確認してみよう。'
                : walkthroughActive && activeWalkthroughStep
                  ? activeWalkthroughStep.jpLead
                  : !evaluating && feedback && !feedback.studied
                    ? feedback.airiJpLead
                    : undefined
        }
        repeatSpeechJp={
          guideOpen
            ? guidePlan.jpLead
            : build && buildPhase === 'examples'
              ? dossier.spokenIntroJp
              : walkthroughActive && walkthroughReadyToCheck && activeWalkthrough
                ? activeWalkthrough.readyToCheckJp
                : walkthroughActive && activeWalkthroughStep
                  ? activeWalkthroughStep.spokenCueJp
                  : !evaluating && feedback && !feedback.studied
                    ? feedback.airiJpLead
                    : build
                      ? activeDrill.targetSentence
                      : incoming
        }
        repeatSpeechPresetId={
          build && buildPhase === 'examples'
            ? 'default_deadpan'
            : !evaluating && feedback && !feedback.studied
              ? feedback.airiPresetId
              : 'default_deadpan'
        }
        thinking={evaluating}>
        {guideOpen
          ? guidePlan.enText
          : evaluating
            ? 'Checking your wording, particles, grammar, and tone...'
            : drillError
              ? drillError
              : build && buildPhase === 'examples'
                ? liveWarmupCoachBody
                : walkthroughActive && walkthroughReadyToCheck && activeWalkthrough
                  ? `1. All ${activeWalkthrough.steps.length} pieces are locked in order for "${activeWalkthrough.goalEn}".\n2. Tap the highlighted Check Drill ${drillIdx + 1} button to verify and hear AI.RI speak the full sentence.`
                  : walkthroughActive && activeWalkthroughStep && activeWalkthrough
                    ? `1. Goal: "${activeWalkthrough.goalEn}" (Step ${activeWalkthroughStep.index + 1} of ${activeWalkthroughStep.total}).\n2. Why 「${activeWalkthroughStep.tile.text}」 (${activeWalkthroughStep.wordClass}): ${activeWalkthroughStep.whyBubbleText}.\n3. Tap the glowing tile under the color bubble on the left to lock it in.`
                    : build
                      ? drillScopedCoachBody
                      : feedback && !feedback.studied
                        ? feedback.note
                        : reveal
                          ? sanitizeLivingCopy(r.tip)
                          : listen
                            ? !heard && !transcript
                              ? 'Listening: Press Play message to hear AI.RI speak the Japanese line, then choose the key detail you caught.'
                              : 'Listening: Compare the three choices aloud (each button speaks itself). Open Read transcript anytime for text support.'
                            : inspectedWord && !feedback
                              ? `Lexicon · 「${inspectedWord.surface}」${inspectedWord.reading !== inspectedWord.surface ? ` (${inspectedWord.reading})` : ''}: ${inspectedWord.meaning}.\nAI.RI's note: ${inspectedWord.airiNote}`
                              : finalTask
                                ? `Roleplay: Reply naturally in Japanese.\nAI.RI's note: Hover any block for its Lexicon meaning & Mode 1 Auras, or tap/drag magnetic blocks to hear AI.RI and snap them together.`
                                : `Roleplay: Read what they say and reply naturally in Japanese.\nAI.RI's note: Hover any block for its Lexicon meaning & Mode 1 Auras, or tap/drag magnetic blocks to hear AI.RI and snap them together.`}
      </Coach>

      {/* Dedicated Lesson Utilities & Context below AI.RI (no duplicated Check Answer CTAs!) */}
      <div className="lj-card squircle-panel lj-action-dock" data-testid="living-action-dock">
        <div className="lj-kicker-row">
          <span className="lj-native-label" style={{ marginBottom: 0 }}>Studio Tools</span>
          <span className="lj-muted" style={{ fontSize: 11 }}>{labels[step]}</span>
        </div>

        {/* Active cross-lesson grammar/particle trap coaching cue */}
        {(() => {
          const grammarCue = getGrammarCoachingCue(save, r);
          if (!grammarCue || feedback || build) return null;
          return (
            <div className="lj-prereq-warn" data-testid="living-grammar-cue" style={{ fontSize: 11.5 }}>
              <strong>Watch {grammarCue.label}:</strong> {grammarCue.tip}
            </div>
          );
        })()}

        {/* Bookmark AI.RI's Warmup Signature Note OR Graded Feedback directly into Codex Saved Notes */}
        {build && buildPhase === 'examples' && (() => {
          const primaryChar = (routeKanji.get(r.id) ?? [])[0] ?? '話';
          const kanjiMeta = KANJI_BY_CHAR[primaryChar];
          const noteText = sanitizeLivingCopy(dossier.signatureThought);
          const alreadySaved = (save.savedAiriNotes ?? []).some(
            (n) => n.routeId === r.id && n.text.trim() === noteText.trim()
          );
          return (
            <button
              type="button"
              data-testid="living-warmup-bookmark-btn"
              onClick={() => {
                playSound('uiClick');
                update((prev) =>
                  toggleSavedAiriNote(prev, {
                    char: primaryChar,
                    meaning: kanjiMeta?.meaning ?? r.title,
                    kind: 'living_note',
                    jpLead: `「${dossier.jpTitle}」`,
                    text: noteText,
                    routeId: r.id,
                    sourceLabel: `${r.title} · AI.RI’s Note`,
                  })
                );
              }}
              style={{ width: '100%', justifyContent: 'center', fontSize: 11.5 }}
            >
              <Bookmark size={13} fill={alreadySaved ? 'currentColor' : 'none'} />
              {alreadySaved ? 'AI.RI’s Note Saved to Codex' : `Save AI.RI’s Note to Codex (${primaryChar})`}
            </button>
          );
        })()}

        {/* Bookmark AI.RI's feedback/note/correction directly into Codex Saved Notes */}
        {feedback && !feedback.studied && (() => {
          const primaryChar = (routeKanji.get(r.id) ?? [])[0] ?? '話';
          const kanjiMeta = KANJI_BY_CHAR[primaryChar];
          const noteText = sanitizeLivingCopy(feedback.note);
          const alreadySaved = (save.savedAiriNotes ?? []).some(
            (n) => n.routeId === r.id && n.text.trim() === noteText.trim()
          );
          return (
            <button
              type="button"
              data-testid="living-bookmark-note-btn"
              onClick={() => {
                update((prev) =>
                  toggleSavedAiriNote(prev, {
                    char: primaryChar,
                    meaning: kanjiMeta?.meaning ?? r.title,
                    kind: 'living_note',
                    jpLead: feedback.airiJpLead ?? '「確認済み。」',
                    text: noteText,
                    routeId: r.id,
                    sourceLabel: `${r.title} · ${labels[step]}`,
                  })
                );
              }}
              style={{ width: '100%', justifyContent: 'center', fontSize: 11.5 }}
            >
              <Bookmark size={13} fill={alreadySaved ? 'currentColor' : 'none'} />
              {alreadySaved ? 'Saved to Codex Notes' : `Save AI.RI Note (${primaryChar})`}
            </button>
          );
        })()}

        <div className="lj-inline lj-dock-secondary-row" style={{ margin: 0, gap: 6 }}>
          {(build || reveal) && (
            <button type="button" className="lj-mini-btn" onClick={() => setIsolated(!isolated)}>
              <BookOpen size={13} /> {isolated ? 'Hide' : 'Explore'} phrases
            </button>
          )}
          <button type="button" className="lj-mini-btn" onClick={() => openGrammar(briefing.grammarTopic)}>
            <Layers size={13} /> Grammar Lab
          </button>
        </div>

        {isolated && (build || reveal) && (
          <SenseList {...{ save, update }} ids={[...new Set([...r.model.split(' '), ...r.world?.focus ?? []])]} />
        )}
      </div>

      <Scene routeId={r.id} title={r.title} register={r.register} />
      {visibleKanji.length>0 && <div className="lj-collect"><small>Tap to add kanji to your recall set</small>
        <FocusRow {...{save,update}} chars={visibleKanji}/></div>}
    </div>
  </div>;
}

type LessonFilterMode = 'tier' | 'in_progress' | 'ready' | 'due' | 'completed';

function Conversations({save,update,selected,select,choose,now,practice,onIndex,onGrammar,onImmersion}:Props & {
  selected:Route;select:(r:Route)=>void;choose:(r:Route)=>void;now:number;
  practice:(words:Word[])=>void;onIndex:()=>void;onGrammar:(tab?: GrammarStudioTab)=>void;onImmersion:()=>void;
}){
  const [lessonFilter, setLessonFilter] = useState<LessonFilterMode>('tier');
  const [openFolderIdx, setOpenFolderIdx] = useState<number | null>(null);
  const arc = routeTierIndex(selected);
  const world = formatArcDisplay(arc);
  const tierLessons = routes.filter((r) => routeTierIndex(r) === arc);
  const status = progressFor(save, selected, now);
  const chars = routeKanji.get(selected.id) ?? [];
  const deck = (selected.world?.focus ?? []).flatMap((id) => {
    const entry = senses[id];
    if (!entry) return [];
    const [form, kana] = entry;
    const word = wordBank.get(wordId(form, kana));
    return word ? [word] : [];
  });
  function switchWorld(i: number) {
    setLessonFilter('tier');
    const options = routes.filter((r) => routeTierIndex(r) === i);
    select(
      options.find((r) => {
        const s = progressFor(save, r, now);
        return s.next && s.ready;
      }) ?? options[0]
    );
  }
  const recommendedRoute = recommend(save, now);
  const recTier = getRouteDifficultyTier(recommendedRoute);
  const recProgress = progressFor(save, recommendedRoute, now);
  const recReadiness = getRouteKanjiReadiness(save, recommendedRoute);
  const selectedTier = getRouteDifficultyTier(selected);
  const selectedReadiness = getRouteKanjiReadiness(save, selected);
  const activeTraps = getTopGrammarWeaknesses(save, 3, now);

  // Separate "Resume where you left off" route from fresh recommended route so users always choose freely!
  const inProgressRoutes = routes.filter((r) => {
    const p = progressFor(save, r, now);
    return p.started && p.done < 6;
  });
  const lastPracticedRoute = (() => {
    const cur = routes.find((r) => r.id === save.living?.current);
    if (cur && progressFor(save, cur, now).started) return cur;
    return inProgressRoutes[0] ?? null;
  })();
  const lastPracticedProgress = lastPracticedRoute ? progressFor(save, lastPracticedRoute, now) : null;
  const lastPracticedTier = lastPracticedRoute ? getRouteDifficultyTier(lastPracticedRoute) : null;

  const dueRoutes = routes.filter((r) => {
    const p = progressFor(save, r, now);
    return p.next === 'return' && p.ready;
  });
  const readyRoutes = routes.filter((r) => {
    const p = progressFor(save, r, now);
    return p.missing.length === 0 && !skill(save, r, 'transfer')?.complete;
  });
  const completedRoutes = routes.filter((r) => Boolean(skill(save, r, 'transfer')?.complete));

  const displayedLessons =
    lessonFilter === 'in_progress'
      ? inProgressRoutes
      : lessonFilter === 'ready'
        ? readyRoutes
        : lessonFilter === 'due'
          ? dueRoutes
          : lessonFilter === 'completed'
            ? completedRoutes
            : tierLessons;

  const focusSet = new Set(save.living?.focus ?? []);
  const unqueuedNewChars = selectedReadiness.newChars.filter((ch) => !focusSet.has(ch));
  const learnedWordsCount = Object.keys(save.living?.learnedWords ?? {}).length;
  const arcAccents = ['#38bdf8', '#f59e0b', '#c084fc', '#fb7185'] as const;
  const nextStepLabel = status.next
    ? selected.world && status.next === 'change'
      ? 'Choose'
      : labels[status.next]
    : 'Review';

  return <>
    {/* Living Studio Main Menu Hub: Clear Choice Between Resume, Recommended, and Full Lesson Browser */}
    <div className="lj-home-hero" data-testid="living-studio-home-hero">
      <SpotlightGlowCard
        glowColor="blue"
        intensity="subtle"
        padding="none"
        className="lj-next-goal-spot"
        data-testid="living-next-goal-banner"
      >
        <div className="lj-home-hero-grid">
          <div className="lj-next-goal-info">
            <div className="lj-kicker-row">
              <span className="lj-goal-tag">
                <Compass size={13} />
                {lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6
                  ? 'Resume Where You Left Off'
                  : 'Recommended For Your Level'}
              </span>
              <span
                className={`lj-tier-badge lj-tier-${
                  lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6 && lastPracticedTier
                    ? lastPracticedTier.tier
                    : recTier.tier
                }`}
              >
                {lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6 && lastPracticedTier
                  ? lastPracticedTier.label
                  : recTier.label}
              </span>
            </div>
            {(() => {
              const spotlight =
                lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6
                  ? lastPracticedRoute
                  : recommendedRoute;
              const spotProg = progressFor(save, spotlight, now);
              const spotReadiness = getRouteKanjiReadiness(save, spotlight);
              return (
                <>
                  <h2>
                    Lesson {order(spotlight)}: {spotlight.title}
                  </h2>
                  <p className="lj-muted">
                    <span lang="ja" className="lj-goal-jp">{modelText(spotlight)}</span> · {spotlight.gloss}
                  </p>
                  <div className="lj-home-meta-strip">
                    <span className="lj-home-meta-pill is-progress">
                      {spotProg.started
                        ? `${spotProg.done}/6 steps done · Next: ${spotProg.next ? labels[spotProg.next] : 'Review'}`
                        : 'Fresh start · Step 1: Guided Build'}
                    </span>
                    <span className={`lj-home-meta-pill ${spotReadiness.readyToSpeak ? 'is-ready' : ''}`}>
                      {spotReadiness.summaryLabel}
                    </span>
                  </div>
                  <div className="lj-next-goal-cta">
                    <button
                      type="button"
                      data-testid="living-recommended-start-btn"
                      className="lj-primary"
                      onClick={() => choose(spotlight)}
                    >
                      {spotProg.started ? 'Continue Lesson' : 'Start Lesson'} <ArrowRight size={16} />
                    </button>
                    <Audio compact text={modelText(spotlight)} label="Preview audio" onPlay={() => {}} />
                    {spotlight.id !== recommendedRoute.id && (
                      <button
                        type="button"
                        className="lj-mini-btn"
                        onClick={() => {
                          select(recommendedRoute);
                          setLessonFilter('tier');
                        }}
                      >
                        <Compass size={13} /> Inspect Next Goal (#{order(recommendedRoute)})
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>

          {/* Right Side of Main Menu Hero: Clear Studio Overview with Rolling Odometer Counters */}
          <div className="lj-home-overview" data-testid="living-studio-overview">
            <div className="lj-home-overview-title">Your Living Studio Progress</div>
            <div className="lj-home-stats-grid">
              <div className="lj-home-stat">
                <strong>
                  <OdometerCounter value={completedRoutes.length} suffix={`/${routes.length}`} />
                </strong>
                <span>Lessons Done</span>
              </div>
              <div className="lj-home-stat">
                <strong>
                  <OdometerCounter value={inProgressRoutes.length} />
                </strong>
                <span>In Progress</span>
              </div>
              <div className="lj-home-stat">
                <strong>
                  <OdometerCounter value={dueRoutes.length} />
                </strong>
                <span>Recalls Due</span>
              </div>
              <div className="lj-home-stat">
                <strong>
                  <OdometerCounter value={learnedWordsCount} />
                </strong>
                <span>Words Learned</span>
              </div>
            </div>
            <div className="lj-home-quick-links">
              <button type="button" className="lj-mini-btn" onClick={() => onGrammar('order')}>
                <Layers size={13} /> Grammar Lab
              </button>
              <button type="button" className="lj-mini-btn" onClick={onImmersion}>
                <Newspaper size={13} /> i+1 Immersion
              </button>
              <button type="button" className="lj-mini-btn" onClick={onIndex}>
                <Library size={13} /> Kanji Index
              </button>
            </div>
          </div>
        </div>
      </SpotlightGlowCard>
    </div>

    {/* Adaptive Daily Pulse Strip: surfaces live FSRS due recalls & active grammar traps */}
    {(dueRoutes.length > 0 || activeTraps.length > 0) && (
      <div className="lj-adaptive-pulse" data-testid="living-adaptive-pulse">
        {dueRoutes.length > 0 && (
          <button
            type="button"
            className="lj-pulse-chip lj-pulse-due"
            onClick={() => choose(dueRoutes[0])}
          >
            <Flame size={13} />
            <span>
              <strong>{dueRoutes.length} FSRS Recall{dueRoutes.length > 1 ? 's' : ''} Due</strong> · {dueRoutes[0].title}
            </span>
            <ArrowRight size={13} />
          </button>
        )}
        {activeTraps.map((trap) => (
          <button
            key={trap.tag}
            type="button"
            className="lj-pulse-chip lj-pulse-trap"
            title={trap.tip}
            onClick={() => onGrammar(trap.tag === 'adj_conjugation' ? 'conjugation' : 'particles')}
          >
            <Sparkles size={12} />
            <span>
              Trap Watch: <strong>{trap.label}</strong>
            </span>
          </button>
        ))}
      </div>
    )}

    {/* 4 Smoked Dark Glass Tier Dossiers: Hover to peek, click to fan & select tier, click any sheet to launch */}
    <section className="lj-folder-section" aria-label="Living Japanese difficulty tiers">
      <div className="lj-folder-section-head">
        <span className="lj-kicker">Tier Dossiers · Click a folder to filter &amp; fan quick-launch sheets</span>
        <span className="lj-muted" style={{ fontSize: 12 }}>
          Active: {world.name} ({tierLessons.length} routes)
        </span>
      </div>
      <div
        className="lj-folder-grid"
        data-testid="living-tier-cards"
        data-has-open={openFolderIdx !== null ? 'true' : undefined}
      >
        {arcs.map((_, i) => {
          const wDisplay = formatArcDisplay(i);
          const arcRoutes = routes.filter((r) => routeTierIndex(r) === i);
          const arcDone = arcRoutes.filter((r) => skill(save, r, 'transfer')?.complete).length;
          const arcStarted = arcRoutes.filter((r) => {
            const p = progressFor(save, r, now);
            return p.started && !skill(save, r, 'transfer')?.complete;
          }).length;
          const donePct = Math.round((arcDone / Math.max(1, arcRoutes.length)) * 100);
          const artPresets: readonly ArtPreset[] = ['aurora', 'ember', 'dusk', 'verdant'];
          const kickers = [
            'TIER 1 · BEGINNER',
            'TIER 2 · DAILY LIFE',
            'TIER 3 · INTERMEDIATE',
            'TIER 4 · POLITE & PRO',
          ] as const;
          // Surface up to 4 priority routes inside the fanning dossier sheets (in-progress/due first!)
          const prioritized = [...arcRoutes].sort((a, b) => {
            const pa = progressFor(save, a, now);
            const pb = progressFor(save, b, now);
            const score = (r: Route, p: ReturnType<typeof progressFor>) =>
              p.next === 'return' && p.ready
                ? 4
                : p.started && !skill(save, r, 'transfer')?.complete
                  ? 3
                  : r.id === recommendedRoute.id
                    ? 2
                    : !skill(save, r, 'transfer')?.complete
                      ? 1
                      : 0;
            return score(b, pb) - score(a, pa);
          });
          const sheetRoutes = prioritized.slice(0, 4);
          const folderFiles: FolderFile[] = sheetRoutes.map((rt) => {
            const p = progressFor(save, rt, now);
            const done = Boolean(skill(save, rt, 'transfer')?.complete);
            const inProg = p.started && !done;
            const due = p.next === 'return' && p.ready;
            return {
              id: rt.id,
              name: `${order(rt)} ${rt.title}`,
              jp: modelText(rt),
              meta: done ? 'Done' : due ? 'Due' : inProg ? `${p.done}/6` : rt.band,
              status: done ? 'done' : inProg || due ? 'active' : 'new',
            };
          });
          const isOpen = openFolderIdx === i;
          return (
            <div key={wDisplay.name} className="lj-folder-cell" data-open={isOpen ? 'true' : undefined}>
              <GlassFolderCard
                data-testid={`living-tier-folder-${i + 1}`}
                tone="dark"
                adaptTheme
                art={artPresets[i]}
                seed={13 + i * 19}
                kicker={kickers[i]}
                label={wDisplay.name}
                badge={<span lang="ja">{wDisplay.title}</span>}
                meta={`${arcDone}/${arcRoutes.length} done${arcStarted > 0 ? ` · ${arcStarted} active` : ''}`}
                progress={donePct}
                accentColor={arcAccents[i]}
                active={lessonFilter === 'tier' && arc === i}
                open={isOpen}
                onOpenChange={(nextOpen) => setOpenFolderIdx(nextOpen ? i : null)}
                onPrimaryClick={() => {
                  playSound('uiClick');
                  switchWorld(i);
                }}
                files={folderFiles}
                onFileSelect={(file) => {
                  const target = arcRoutes.find((rt) => rt.id === file.id);
                  if (target) {
                    playSound('choiceSelect');
                    setOpenFolderIdx(null);
                    choose(target);
                  }
                }}
                maxWidth={292}
                appearDelay={i * 70}
              />
            </div>
          );
        })}
      </div>
    </section>

    {/* Smart Lesson Filter Bar: Sliding Dark-Glass Segmented Pills */}
    <div className="lj-filter-tabs-wrap">
      <SegmentedPillTabs<LessonFilterMode>
        data-testid="living-lesson-filters"
        ariaLabel="Filter lessons"
        size="sm"
        variant="subtle"
        value={lessonFilter}
        onChange={(nextFilter) => {
          playSound('uiClick');
          setLessonFilter(nextFilter);
        }}
        items={[
          { id: 'tier', label: world.name, badge: tierLessons.length },
          { id: 'in_progress', label: 'In Progress', badge: inProgressRoutes.length },
          { id: 'ready', label: 'Ready For Your Level', badge: readyRoutes.length },
          { id: 'due', label: 'Recall Due', badge: dueRoutes.length },
          { id: 'completed', label: 'Completed', badge: completedRoutes.length },
        ]}
      />
    </div>

    <div className="lj-stage">
      <div>
        <SpotlightGlowCard
          glowColor="blue"
          intensity="subtle"
          padding="md"
          className="lj-spot-panel"
          data-testid="living-selected-preview"
        >
          <Scene routeId={selected.id} title={selected.title} register={selected.register} />
          <div className="lj-kicker-row">
            <div className="lj-kicker">
              {(() => {
                const pRole = formatPartnerRole(selected);
                const label = pRole === 'Friend' && selected.register === 'Friends' ? 'Friends' : `${pRole} · ${selected.register}`;
                return `Lesson ${order(selected)} · ${label}`;
              })()}
            </div>
            <span className={`lj-tier-badge lj-tier-${selectedTier.tier}`}>{selectedTier.label}</span>
          </div>
          <h1>{selected.title}</h1>
          <p className="lj-muted">
            <span lang="ja" className="lj-goal-jp">{modelText(selected)}</span> · {selected.gloss}
          </p>

          {/* 6-Step Visual Progress Tracker so Users See Exactly What They Practiced & What Comes Next */}
          <div className="lj-step-roadmap" data-testid="living-selected-step-roadmap" aria-label="Lesson step progress">
            {steps.map((st) => {
              const done = Boolean(skill(save, selected, st)?.complete);
              const isNext = status.next === st;
              const lbl = selected.world && st === 'change' ? 'Choose' : labels[st];
              return (
                <span
                  key={st}
                  className={`lj-step-chip ${done ? 'is-done' : isNext ? 'is-next' : ''}`}
                >
                  {done ? <Check size={11} /> : null}
                  {lbl}
                </span>
              );
            })}
          </div>

          <div className="lj-readiness-row" data-testid="living-route-readiness">
            <span
              className={`lj-readiness-pill ${
                selectedReadiness.readyToSpeak ? 'is-ready' : ''
              }`}
            >
              <Check size={12} />
              <span>{selectedReadiness.summaryLabel}</span>
            </span>
            {status.started && (
              <span className="lj-readiness-pill is-practiced">
                Practiced before · {status.done}/6 steps
              </span>
            )}
            {selectedReadiness.newChars.length > 0 && (
              unqueuedNewChars.length > 0 ? (
                <button
                  type="button"
                  data-testid="living-queue-new-kanji-btn"
                  className="lj-mini-btn"
                  onClick={() => {
                    playSound('choiceSelect');
                    update((prev) =>
                      focusKanji(prev, [...(prev.living?.focus ?? []), ...unqueuedNewChars])
                    );
                  }}
                >
                  <Plus size={12} />
                  <span>Queue {unqueuedNewChars.length} in Mode 1 Focus</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="living-queue-new-kanji-btn"
                  className="lj-mini-btn"
                  aria-pressed="true"
                  title="Click to remove this lesson's new kanji from Mode 1 Focus"
                  onClick={() => {
                    playSound('uiClick');
                    const removeSet = new Set(selectedReadiness.newChars);
                    update((prev) =>
                      focusKanji(prev, (prev.living?.focus ?? []).filter((c) => !removeSet.has(c)))
                    );
                  }}
                >
                  <Check size={12} />
                  <span>All {selectedReadiness.newChars.length} in Focus</span>
                </button>
              )
            )}
          </div>
          {status.missing.length > 0 && (
            <div className="lj-prereq-warn" data-testid="living-prereq-warning">
              <strong>More advanced for now:</strong> We suggest trying{' '}
              {status.missing.map((id) => `Lesson ${order(find(id))} (${find(id).title})`).join(', ')} first so the sentence pattern feels natural.
            </div>
          )}
          <div className="lj-inline">
            <button className="lj-primary" data-testid="living-selected-start-btn" onClick={()=>choose(selected)}>
              {!status.ready || !status.next
                ? 'Practice again'
                : status.next === 'return'
                  ? 'Start FSRS Recall'
                  : status.started
                    ? `Continue (${nextStepLabel})`
                    : 'Start Lesson'}{' '}
              <ArrowRight size={16}/>
            </button>
            <Audio compact text={modelText(selected)} label="Hear model" onPlay={() => {}} />
            {deck.length>0 && <button className="lj-mini-btn" onClick={()=>practice(deck)}>Recall {deck.length} words</button>}
          </div>
          {!status.ready && <small>Next recall · {stamp(status.due)}. Repeating the lesson resets the {formatRecallInterval(status.scheduledInterval)} recall interval.</small>}
        </SpotlightGlowCard>
        <div className="lj-card squircle-panel">
          <div className="lj-heading"><strong>Lesson kanji</strong><button onClick={onIndex}>Index · {save.living?.focus?.length??0} selected <ChevronRight size={14}/></button></div>
          <small>Tap any character to add it to your recall set.</small>
          <FocusRow {...{save,update,chars}}/>
        </div>
      </div>
      <div>
        <SpotlightGlowCard glowColor="purple" intensity="subtle" padding="md" className="lj-spot-panel">
          <div className="lj-heading">
            <div className="lj-kicker">
              {lessonFilter === 'tier'
                ? `${world.name} · ${tierLessons.length} lessons`
                : lessonFilter === 'in_progress'
                  ? `In Progress Across All Tiers (${displayedLessons.length})`
                  : lessonFilter === 'ready'
                    ? `Ready For Your Level (${displayedLessons.length})`
                    : lessonFilter === 'due'
                      ? `FSRS Recalls Due (${displayedLessons.length})`
                      : `Completed Lessons (${displayedLessons.length})`}
            </div>
            <span className="lj-muted">
              {tierLessons.filter(r => progressFor(save, r, now).started).length} started · {tierLessons.filter(r => skill(save, r, 'transfer')?.complete).length} done
            </span>
          </div>
          {displayedLessons.length === 0 ? (
            <div className="lj-empty-filter">
              <p className="lj-muted" style={{ margin: '6px 0' }}>
                {lessonFilter === 'in_progress'
                  ? 'No lessons in progress yet. Pick any Ready lesson below to begin.'
                  : lessonFilter === 'due'
                    ? 'No FSRS recalls are due right now. Try a Ready lesson or browse by tier.'
                    : 'No lessons match this filter yet.'}
              </p>
              <button type="button" className="lj-mini-btn" onClick={() => setLessonFilter('ready')}>
                Show Ready Lessons
              </button>
            </div>
          ) : (
            <div className="lj-rail lj-rail-v2" data-testid="living-lesson-rail">{displayedLessons.map((r)=>{
              const progress=progressFor(save,r,now);
              const readiness=getRouteKanjiReadiness(save,r);
              const rTier = getRouteDifficultyTier(r);
              const isRec = r.id === recommendedRoute.id;
              const isComplete = Boolean(skill(save, r, 'transfer')?.complete);
              const isDue = progress.next === 'return' && progress.ready;
              const isInProg = progress.started && !isComplete;
              const isAdvanced = progress.missing.length > 0 && !progress.started;
              const statusTag = isDue
                ? { label: 'Recall Due', cls: 'is-due' }
                : isComplete
                  ? { label: 'Completed ✓', cls: 'is-done' }
                  : isInProg
                    ? { label: `In Progress · ${progress.done}/6`, cls: 'is-active' }
                    : isRec
                      ? { label: 'Next Goal', cls: 'is-rec' }
                      : isAdvanced
                        ? { label: `Needs #${order(find(progress.missing[0]))}`, cls: 'is-advanced' }
                        : { label: 'Ready', cls: 'is-ready' };
              return <button key={r.id} aria-pressed={selected===r} onClick={()=>select(r)} className="lj-rail-row">
                <span className="lj-rail-num">{order(r)}</span>
                <span className="lj-rail-main">
                  <span className="lj-rail-title-row">
                    <strong>{r.title}</strong>
                    {lessonFilter !== 'tier' && (
                      <small className={`lj-rail-tier lj-tier-${rTier.tier}`}>T{rTier.tier}</small>
                    )}
                  </span>
                  <span className="lj-rail-sub">
                    <span className="lj-rail-mini-bar" aria-hidden="true">
                      {steps.map((st) => (
                        <i key={st} className={skill(save, r, st)?.complete ? 'is-on' : ''} />
                      ))}
                    </span>
                    <small>
                      {readiness.totalKanji > 0
                        ? `${readiness.knownChars.length}/${readiness.totalKanji} kanji known`
                        : 'Kana-friendly'}
                    </small>
                  </span>
                </span>
                <span className={`lj-rail-status ${statusTag.cls}`}>{statusTag.label}</span>
              </button>;
            })}</div>
          )}
        </SpotlightGlowCard>
        <Coach {...{save,update}} badge={`Studio Guide · ${formatPartnerRole(selected)}`} lead="……どれから始める？">
          {status.next==='return' ? status.ready?`You let this lesson rest for its ${formatRecallInterval(status.scheduledInterval)} FSRS recall interval. I have a different situation ready.`
            :'I saved your progress. Choose another conversation while the recall is waiting.':
            (status.started
              ? `You already practiced ${status.done}/6 steps of "${selected.title}". Pick up right at ${nextStepLabel}, or choose any Ready lesson in the menu. `
              : selected.world
                ? 'Start with the guided phrase tiles, then practice listening and real replies at your own pace. '
                : 'Start with the guided phrase tiles, then write your own reply without them. ')+
            (status.missing.length
              ? `Note: this lesson is slightly ahead of your current tier. Try Lesson ${order(find(status.missing[0]))} ("${find(status.missing[0]).title}") first for an easier ramp.`
              : recReadiness.readyToSpeak && selected.id === recommendedRoute.id
                ? 'This lesson matches your current kanji familiarity cleanly.'
                : world.description)}
        </Coach>
      </div>
    </div>
  </>;
}

type View='stories'|'lesson'|'grammar'|'immersion'|'graph'|'journal'|'summary'|'index'|'words';
export function LivingJapanese({
  save,
  update,
  onBack,
  close,
  openCodex,
  openFudeDojo,
  openObservatory,
  initialRouteId,
  initialSnippetId,
  initialView,
  initialGrammarTab,
  initialIndexMode,
  initialListenFirst,
  onOpenExtractedArena,
}: Props & {
  onBack: () => void;
  close: () => void;
  openCodex: (ch: string) => void;
  openFudeDojo?: (ch: string) => void;
  openObservatory?: (tab?: ObservatoryMainTab) => void;
  initialRouteId?: string;
  initialSnippetId?: string;
  initialView?: View;
  initialGrammarTab?: GrammarStudioTab;
  initialIndexMode?: 'kanji' | 'words' | 'senses';
  initialListenFirst?: boolean;
  onOpenExtractedArena?: (arena: 'conjugation_arena' | 'sentence_forge' | 'particle_arena' | 'sense_arena') => void;
}) {
  const [now,setNow] = useState(Date.now);
  const {
    prefs: designPrefs,
    setPrefs: setDesignPrefs,
    updatePref: updateDesignPref,
    applyPreset: applyDesignPreset,
    resetPrefs: resetDesignPrefs,
    cssVars: designCssVars,
  } = useLivingDesignPrefs();
  const [spotlightCssVars, setSpotlightCssVars] = useState<React.CSSProperties>({});
  const combinedDesignVars = useMemo<React.CSSProperties>(
    () => ({ ...designCssVars, ...spotlightCssVars }),
    [designCssVars, spotlightCssVars]
  );
  const activeAccentHex =
    (LIVING_DESIGN_ACCENT_MAP[designPrefs.accent] ?? LIVING_DESIGN_ACCENT_MAP.ice).hex;
  const [route,setRoute] = useState(()=>{
    const deep = initialRouteId ? routes.find(r=>r.id===initialRouteId) : undefined;
    return deep ?? recommend(save,now);
  });
  const [selected,select]=useState<Route>(()=>{
    const deep = initialRouteId ? routes.find(r=>r.id===initialRouteId) : undefined;
    return deep ?? routes.find(r=>r.id===save.living?.current) ?? recommend(save,now);
  });
  const [step,setStep] = useState<Step>(() => {
    const deep = initialRouteId ? routes.find(r=>r.id===initialRouteId) : undefined;
    const target = deep ?? route;
    const plan = progressFor(save, target, now);
    return plan.ready && plan.next ? plan.next : 'build';
  });
  // ALWAYS land on the Studio Home main menu when clicking "Open studio" so learners choose
  // their own lesson cleanly instead of getting dropped into a session automatically!
  // Only deep-links (e.g. "Practice in Living" from Codex or Reflect Hub) open straight into a view.
  const initialSection = (): View => {
    if (initialSnippetId) return 'immersion';
    if (initialRouteId && routes.some(r => r.id === initialRouteId)) return 'lesson';
    if (initialView) return initialView;
    return 'stories';
  };
  const [viewPath, setViewPath] = useState<View[]>(() => [initialSection()]);
  const view = viewPath[viewPath.length - 1];
  const [wordsFinished, setWordsFinished] = useState(false);
  const [grammarInProgress, setGrammarInProgress] = useState(false);
  const [immersionInProgress, setImmersionInProgress] = useState(false);
  const pausedMs = useRef(0);
  const inProgress =
    view === 'lesson' || (view === 'words' && !wordsFinished) ||
    (view === 'grammar' && grammarInProgress) || (view === 'immersion' && immersionInProgress);
  const { requestLeave, leaveDialog, leavePending, waitUntilActive } = useLeaveExercise(
    inProgress,
    (duration) => { pausedMs.current += duration; }
  );

  function commitView(next: View, replace = view === 'lesson' || view === 'words' || view === 'summary') {
    if (view === next) return;
    setViewPath((path) => replace ? [...path.slice(0, -1), next] : [...path, next]);
    window.scrollTo(0, 0);
    stopJapaneseSpeech();
  }

  function setView(next: View) {
    if (view !== next) requestLeave(() => commitView(next), 'another Living Japanese section');
  }

  function goBack() {
    requestLeave(() => {
      if (viewPath.length === 1) {
        onBack();
      } else {
        setViewPath((path) => path.slice(0, -1));
        window.scrollTo(0, 0);
        stopJapaneseSpeech();
      }
    }, 'the previous screen');
  }

  function viewObservatory() {
    requestLeave(() => {
      if (inProgress) {
        setViewPath((path) => path.length > 1 ? path.slice(0, -1) : ['stories']);
      }
      openObservatory?.('pulse');
    }, 'the Observatory');
  }

  const [grammarTab, setGrammarTab] = useState<GrammarStudioTab>(initialGrammarTab ?? 'order');
  const openGrammarTab = (t: GrammarStudioTab = 'order') => {
    requestLeave(() => {
      setGrammarTab(t);
      commitView('grammar');
    }, 'Grammar Lab');
  };
  const [previous,remember]=useState('');
  const [deck,setDeck]=useState<Word[]>([]);
  const [preview,setPreview]=useState(false);
  const summary=progressFor(save,route,now);
  const next=recommend(save,now);
  const localNext=routes.find(r=>r.requires.includes(route.id)&&r.world?.arc===route.world?.arc&&progressFor(save,r,now).next==='build')??next;
  const exploredRoutesCount = routes.filter(r => skill(save, r, 'transfer')?.complete).length;
  const dueRecallRoute = routes.find(r => {
    const p = progressFor(save, r, now);
    return p.next === 'return' && p.ready;
  });
  const immersionReadCount = ALL_IMMERSION_ENCOUNTERS.filter(
    s => save.living?.items[`${s.id}/immersion`]?.complete
  ).length;
  const focusCount = save.living?.focus?.length ?? 0;
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),15000);
    return ()=>{window.clearInterval(timer);stopJapaneseSpeech()};
  },[]);
  function choose(r:Route,replayRecall=false) {
    if (view === 'lesson' && r.id === route.id) return;
    requestLeave(() => {
      const t=Date.now();
      const plan=progressFor(save,r,t);
      setNow(t);setRoute(r);select(r);
      update(prev=>resumeLesson(prev,r));
      setStep(replayRecall&&!plan.next?'return':plan.ready&&plan.next?plan.next:'build');
      remember('');
      if (view === 'lesson') window.scrollTo(0, 0);
      commitView('lesson');
    }, r.title);
  }
  function practice(words:Word[],isPreview=false){
    if(!words.length) return;
    requestLeave(() => {
      setDeck(words);setPreview(isPreview);setWordsFinished(false);commitView('words');
    }, 'Vocabulary Recall');
  }
  function advance(){
    setNow(Date.now());
    if(step==='transfer'||step==='return') {
      commitView('summary', true);
      playSound('kanjiAcquainted');
      speakLivingOutcome('summary', save.living?.serial ?? 0);
    } else {
      setStep(steps[steps.indexOf(step)+1]);
      window.scrollTo(0,0);
      stopJapaneseSpeech();
    }
  }
  const pageBreadcrumb =
    view === 'stories'
      ? 'Studio Home'
      : view === 'lesson'
        ? `Lesson ${order(route)}: ${route.title}`
        : view === 'summary'
          ? `Completed: ${route.title}`
          : view === 'grammar'
            ? 'Grammar Lab'
            : view === 'immersion'
              ? 'i+1 Immersion Feed'
              : view === 'index' || view === 'words'
                ? 'Kanji & Word Index'
                : view === 'graph'
                  ? 'Skill Graph'
                  : 'Journal';
  const activeNavTarget = selected ?? next;
  const isDedicatedLessonFocus = view === 'lesson' || view === 'summary';
  const canResumeLesson = progressFor(save, activeNavTarget, now).ready;

  return <section aria-label="Living Japanese" style={combinedDesignVars} className="lj lj-screen w-full max-w-[1540px] min-h-screen mx-auto px-4 sm:px-6 xl:px-8 py-3 sm:py-4 animate-fade-up">
    {leaveDialog}
    <header className="lj-top">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="lj-exit" onClick={goBack}>
          <ArrowLeft size={16}/> {isDedicatedLessonFocus ? 'Studio Home' : 'Back'}
        </button>
        <button type="button" className="lj-exit" onClick={() => requestLeave(close, 'the Hub')}>Exit to Hub</button>
      </div>
      <div className="lj-header-brand">
        <strong>Living Japanese <span lang="ja">生きた日本語</span></strong>
        <span className="lj-page-pill" data-testid="living-current-page-pill">{pageBreadcrumb}</span>
      </div>
      <div className="lj-settings">
        {openObservatory && (
          <button
            type="button"
            data-testid="living-open-observatory-btn"
            className="lj-mini-btn"
            onClick={viewObservatory}
            title="Open Unified Intelligence Observatory"
          >
            <Activity size={13} /> Observatory
          </button>
        )}
        <VoiceCastToggle popoverDirection="down" popoverAlign="right"/>
        <DisplayTweakerToggle popoverDirection="down" popoverAlign="right"/>
        <LivingDesignStudio
          prefs={designPrefs}
          onUpdatePref={updateDesignPref}
          onApplyPreset={applyDesignPreset}
          onReset={resetDesignPrefs}
          onRestoreDesignPrefs={setDesignPrefs}
          onSpotlightCssVarsChange={setSpotlightCssVars}
        />
        <SoundToggle/><ThemeModeToggle compact/>
      </div>
    </header>

    {/* Point 03: Hide studio chrome & peer tabs during Dedicated Full-Focus Active Lesson! */}
    {!isDedicatedLessonFocus && (
      <>
        {/* Compact Flagship Studio Telemetry Ribbon + Resume Active Lesson Action */}
        <div className="lj-telemetry-ribbon" data-testid="living-telemetry-ribbon">
          <div className="lj-tele-stat">
            <span className="lj-tele-label">Can-do Routes</span>
            <strong>
              <OdometerCounter value={exploredRoutesCount} suffix={`/${routes.length}`} />
            </strong>
            <div className="lj-tele-bar" aria-hidden="true">
              <i style={{ width: `${Math.round((exploredRoutesCount / routes.length) * 100)}%` }} />
            </div>
          </div>
          <button type="button" className="lj-tele-pill" onClick={() => setView('immersion')}>
            <Newspaper size={14} />
            <span>i+1 Feed</span>
            <strong>
              <OdometerCounter value={immersionReadCount} suffix={`/${ALL_IMMERSION_ENCOUNTERS.length}`} />
            </strong>
          </button>
          <button type="button" className="lj-tele-pill" onClick={() => setView('index')}>
            <Library size={14} />
            <span>Recall Focus</span>
            <strong>
              <OdometerCounter value={focusCount} suffix=" kanji" />
            </strong>
          </button>
          {canResumeLesson && (
            <button
              type="button"
              data-testid="living-resume-lesson-cta"
              className="lj-tele-pill lj-tele-due"
              onClick={() => choose(activeNavTarget)}
              title={`Enter dedicated full-focus session for ${activeNavTarget.title}`}
            >
              <MapPin size={14} />
              <span>
                {dueRecallRoute
                  ? `Recall Due: ${dueRecallRoute.title}`
                  : save.living?.current
                    ? `Resume: ${activeNavTarget.title}`
                    : `Start: ${activeNavTarget.title}`}
              </span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {/* Point 03: Two-zone navigation separating Playable Activities vs Supporting Reference (Active Lesson REMOVED from tabs!) */}
        <nav
          aria-label="Living Japanese sections"
          data-testid="living-studio-nav-tabs"
          className="rounded-[16px] border border-white/[0.08] bg-[#080a10]/90 p-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 mb-4"
        >
          <div data-testid="living-nav-activities" className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
              Activities
            </span>
            <button
              type="button"
              data-testid="living-tab-home"
              aria-current={view === 'stories' ? 'page' : undefined}
              onClick={() => {
                playSound('uiClick');
                setView('stories');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-all cursor-pointer ${
                view === 'stories'
                  ? 'bg-[#38bdf8]/18 border-[#38bdf8]/60 text-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <MessagesSquare size={14} />
              <span>Conversations</span>
            </button>
            <button
              type="button"
              data-testid="living-tab-immersion"
              aria-current={view === 'immersion' ? 'page' : undefined}
              onClick={() => {
                playSound('uiClick');
                setView('immersion');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-all cursor-pointer ${
                view === 'immersion'
                  ? 'bg-[#c084fc]/18 border-[#c084fc]/60 text-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba] hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <Newspaper size={14} />
              <span>Immersion Feed</span>
            </button>

            {onOpenExtractedArena && (
              <div
                data-testid="living-extracted-arena-links"
                className="flex flex-wrap items-center gap-1 sm:pl-2 sm:ml-1 sm:border-l border-white/[0.08]"
              >
                <button
                  type="button"
                  data-testid="living-jump-conjugation"
                  onClick={() => onOpenExtractedArena('conjugation_arena')}
                  className="px-2.5 py-1.5 rounded-[8px] border border-white/[0.08] bg-white/[0.025] hover:border-[#a78bfa]/55 text-[11px] font-medium text-[#cbd5e1] hover:text-white cursor-pointer"
                >
                  Conjugation Forge ↗
                </button>
                <button
                  type="button"
                  data-testid="living-jump-sentence"
                  onClick={() => onOpenExtractedArena('sentence_forge')}
                  className="px-2.5 py-1.5 rounded-[8px] border border-white/[0.08] bg-white/[0.025] hover:border-[#34d399]/55 text-[11px] font-medium text-[#cbd5e1] hover:text-white cursor-pointer"
                >
                  Sentence Forge ↗
                </button>
                <button
                  type="button"
                  data-testid="living-jump-particle"
                  onClick={() => onOpenExtractedArena('particle_arena')}
                  className="px-2.5 py-1.5 rounded-[8px] border border-white/[0.08] bg-white/[0.025] hover:border-[#f59e0b]/55 text-[11px] font-medium text-[#cbd5e1] hover:text-white cursor-pointer"
                >
                  Particle Arena ↗
                </button>
                <button
                  type="button"
                  data-testid="living-jump-sense"
                  onClick={() => onOpenExtractedArena('sense_arena')}
                  className="px-2.5 py-1.5 rounded-[8px] border border-white/[0.08] bg-white/[0.025] hover:border-[#c084fc]/55 text-[11px] font-medium text-[#cbd5e1] hover:text-white cursor-pointer"
                >
                  Sense Drill ↗
                </button>
              </div>
            )}
          </div>

          <div data-testid="living-nav-reference" className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#8f99ad]">
              Reference
            </span>
            {(
              [
                { id: 'grammar', label: 'Grammar Lab', icon: Layers, testId: 'living-tab-grammar' },
                { id: 'index', label: 'Kanji & Sense Index', icon: Library, testId: 'living-tab-index' },
                { id: 'graph', label: 'Skill Graph', icon: Network, testId: 'living-tab-graph' },
                { id: 'journal', label: 'Journal', icon: BookOpen, testId: 'living-tab-journal' },
              ] as const
            ).map(({ id, label, icon: Icon, testId }) => {
              const active = view === id || (id === 'index' && view === 'words');
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={testId}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    playSound('uiClick');
                    setView(id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-xs font-medium border transition-all cursor-pointer ${
                    active
                      ? 'bg-white/[0.12] border-white/[0.28] text-white font-semibold'
                      : 'bg-transparent border-white/[0.07] text-[#9aa5ba] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </>
    )}
    <div key={view} className="animate-fade-up">
      {view==='stories' && <Conversations {...{save,update,choose,selected,select,now,practice}} onIndex={()=>setView('index')} onGrammar={openGrammarTab} onImmersion={()=>setView('immersion')}/>}
      {view==='grammar' && (
        <LivingGrammarStudio
          save={save}
          update={update}
          onActivityChange={setGrammarInProgress}
          initialTab={grammarTab}
          recommendedTitle={next.title}
          recommendedRoute={{ id: next.id, title: next.title }}
          onStartFirstLesson={()=>choose(next)}
          onOpenExtractedArena={onOpenExtractedArena}
          onLaunchRoute={(routeId) => {
            const target = routes.find((rt) => rt.id === routeId) ?? next;
            choose(target);
          }}
        />
      )}
      {view==='immersion' && (
        <LivingImmersionFeed
          {...{save,update,openCodex}}
          initialSnippetId={initialSnippetId}
          onActivityChange={setImmersionInProgress}
          pauseMs={pausedMs}
          onOpenGrammarTab={(tab) => openGrammarTab(tab as Parameters<typeof openGrammarTab>[0])}
          onLaunchRoute={(routeId) => {
            const target = routes.find((rt) => rt.id === routeId) ?? next;
            choose(target);
          }}
        />
      )}
      {view==='graph' && <LivingSkillGraph save={save} now={now} choose={choose}/>}
      {view==='journal' && <Journal {...{save,update}} accentHex={activeAccentHex}/>}
      {view==='index' && (
        <LivingIndex
          {...{save,update,choose,openCodex,openFudeDojo}}
          start={practice}
          initialMode={initialIndexMode}
          initialListenFirst={initialListenFirst}
        />
      )}
      {view==='words' && <WordPractice {...{save,update,deck,preview}} exit={goBack} onComplete={() => setWordsFinished(true)} pauseMs={pausedMs}/>}
      {view==='lesson' && <>
        <div className="lj-lesson-title">
          <div className="lj-inline" style={{ margin: 0, gap: 10 }}>
            <button
              type="button"
              data-testid="living-back-to-studio-home"
              className="lj-mini-btn"
              onClick={goBack}
            >
              <ArrowLeft size={13} /> Back
            </button>
            <h1>{route.title}</h1>
            {step !== 'build' && (
              <button
                type="button"
                data-sfx="custom"
                data-testid="living-header-speak-model"
                className="lj-mini-btn lj-header-speak-pill"
                title="Click to hear AI.RI speak this lesson's core Japanese sentence"
                onClick={() =>
                  speakAiriVoice(modelText(route), {
                    emotion: 'normal',
                    voisonaPresetId: 'dictionary_crisp',
                    force: true,
                  })
                }
              >
                <Volume2 size={13} />
                <span lang="ja">{modelText(route)}</span>
              </button>
            )}
          </div>
          <div className="lj-kicker">{formatArcDisplay(routeTierIndex(route)).name} · {formatPartnerRole(route)} · {route.band}</div>
        </div>
        <div className="lj-progress">{steps.map(s=>
          <div key={s} aria-current={s===step?'step':undefined} data-done={skill(save,route,s)?.complete}>
            {skill(save,route,s)?.complete && <Check size={13}/>}{route.world&&s==='change'?'Choose':labels[s]}</div>)}</div>
        <Exercise {...{save,update,route,step,advance,previous,remember,openCodex,leavePending,waitUntilActive}} pauseMs={pausedMs} openGrammar={openGrammarTab} key={route.id+step}/>
      </>}
      {view==='summary' && <div className="lj-summary">
        <div className="lj-kicker">{formatArcDisplay(routeTierIndex(route)).name} · Session record</div>
        <h1>{route.title}</h1>
        <p className="lj-jp" lang="ja">{modelText(route)} <Audio text={modelText(route)}/></p>
        <Coach {...{save,update}} state="match">
          {'I recorded '+summary.done+' activities, '+summary.independent+' without help. '+(summary.due
            ? 'I have a different situation for you after the review interval. Let this one rest.'
            : 'Check the journal for the replies you needed help with.')}
        </Coach>
        {summary.due > 0 && <p className="lj-inline"><Clock3 size={17}/> Next recall · {stamp(summary.due)}</p>}
        <div className="lj-inline">
          {progressFor(save,localNext,now).ready && <button className="lj-primary" onClick={()=>choose(localNext)}>{localNext.title} <ArrowRight size={16}/></button>}
          <button onClick={()=>setView('graph')}>View skills</button><button onClick={goBack}>Finish</button>
        </div>
      </div>}
    </div>
    <footer>Practice edition · Original dialogue pending native review. Progress reflects demonstrated recall. No proficiency credentials are awarded.</footer>
  </section>;
}

export function LivingLaunch({save,open}:{save:PlayerSaveData;open:()=>void}){
  const completed = routes.filter(r=>skill(save,r,'transfer')?.complete).length;
  return <button className="lj lj-launch squircle-card squircle-card-interactive" data-testid="living-open" onClick={open}>
    <span className="lj-sign" lang="ja">話</span>
    <span><span className="lj-kicker">Conversations · {completed}/{routes.length}</span>
      <strong>Living Japanese <span lang="ja">生きた日本語</span></strong>
      <span>Build natural sentences, immerse with AI.RI, and weave in your kanji.</span></span>
    <span className="lj-cta">Open studio <ArrowRight size={17}/></span>
  </button>;
}
