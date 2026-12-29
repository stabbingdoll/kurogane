import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Clock,
  Compass,
  Eye,
  Headphones,
  Layers,
  PenTool,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  AURA3_CLASS_SPECS,
  type Aura3KanjiEvaluation,
  type Aura3MetricEvaluation,
  evaluateLiveKanjiAura3,
  loadAura2CardTuning,
} from '../engine/aura2Engine';
import {
  type AuraPrestigeRank,
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  createTierMap,
  type EssenceId,
  EVOLUTION_TIERS,
  type EvolutionTier,
  PRESTIGE_RANK_GROUPS,
} from '../engine/auraEssencePrototype';
import type { Aura3ReadinessState } from '../types/aura3';
import type { AiriOutfitId, KanjiProgress, PlayerSaveData } from '../types/kanji';
import { AuraEvolutionCard } from './ui/AuraEvolutionCard';
import './ui/aura3CardStyles.css';

// =============================================================================
// CONTRACT A — SHARED NAVIGATION & PROPS
// =============================================================================

export type AuraPracticeShortcutTarget =
  | { kind: 'mode1'; char: string; track?: 'english' | 'hiragana' | 'dual'; hardCrucible?: boolean }
  | { kind: 'rescue'; char: string }
  | { kind: 'living'; char: string; mode?: 'routes' | 'listen' | 'immersion' | 'senses' | 'index_listen' }
  | { kind: 'fude'; char: string }
  | { kind: 'kiwami'; char: string }
  | { kind: 'field_archive'; char: string }
  | { kind: 'observatory'; studio?: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' };

export interface AuraShowcaseModalProps {
  progressMap: Record<string, KanjiProgress>;
  save?: PlayerSaveData;
  initialChar?: string;
  initialAuraId?: EssenceId;
  airiOutfit?: AiriOutfitId;
  onClose: () => void;
  onInspectKanji?: (char: string) => void;
  onLaunchPractice?: (target: AuraPracticeShortcutTarget) => void;
}

// =============================================================================
// PLAIN-LANGUAGE LINGUISTIC IDENTITY & SAFE FALLBACKS
// (Reads optional core-engine fields if present; zero em-dashes in all copy.)
// =============================================================================

interface FallbackAuraCopy {
  centralQuestion: string;
  plainIdentity: string;
  defaultGlyph: string;
  practiceNote: string;
}

const FALLBACK_AURA_COPY: Record<EssenceId, FallbackAuraCopy> = {
  starlight: {
    centralQuestion: 'Do you know what this kanji means on its own?',
    plainIdentity: 'Character-level meaning recall, independent of pronunciation or sentence clues.',
    defaultGlyph: '星',
    practiceNote: 'Mode 1 Meaning Track builds core semantic coverage across days.',
  },
  sakura: {
    centralQuestion: 'Can you recognize this kanji across real words and contexts?',
    plainIdentity: 'Contextual vocabulary comprehension across distinct words, senses, and sentences.',
    defaultGlyph: '桜',
    practiceNote: 'Rescue Practice, Living Routes, and Immersion grow real contextual senses.',
  },
  aurora: {
    centralQuestion: 'Does the right answer come naturally without straining?',
    plainIdentity: 'Consistent, effortless recall speed compared within matching exercise types.',
    defaultGlyph: '光',
    practiceNote: 'Clean, unhurried fluency across separate days sharpens automatic recall.',
  },
  solaris: {
    centralQuestion: 'Can you count on getting it right, even when you think slowly?',
    plainIdentity: 'Reliable independent accuracy across sessions, regardless of response speed.',
    defaultGlyph: '陽',
    practiceNote: 'Steady independent recalls on separate study days build lasting consistency.',
  },
  redshift: {
    centralQuestion: 'Can you hold your ground when the question is genuinely hard?',
    plainIdentity: 'Performance under confusable distractors, dense grids, and advanced challenge formats.',
    defaultGlyph: '炎',
    practiceNote: 'Iron Crucible and tough reading or confuser drills prove true resilience.',
  },
  tsukiyomi: {
    centralQuestion: 'Do you know how to read this kanji inside real Japanese words?',
    plainIdentity: 'On and kun pronunciation mastery proven through actual words and unseen contexts.',
    defaultGlyph: '月',
    practiceNote: 'Mode 1 Hiragana Track and Rescue transfer drills cover everyday readings.',
  },
  hibiki: {
    centralQuestion: 'Do you recognize this word when you hear it spoken aloud?',
    plainIdentity: 'Listening-first auditory comprehension without relying on the written transcript.',
    defaultGlyph: '響',
    practiceNote: 'Living Listening studios train isolated words, short lines, and rich speech.',
  },
  mercury: {
    centralQuestion: 'Can you produce the Japanese word yourself without multiple choice?',
    plainIdentity: 'Active digital written production typed from memory rather than picked from tiles.',
    defaultGlyph: '鉄',
    practiceNote: 'Golden Forge typing and typed Living replies build true active output.',
  },
  eclipse: {
    centralQuestion: 'Did you mend a real personal weakness and keep it repaired?',
    plainIdentity: 'Kintsugi recovery story: earned strictly after documented struggle and clean comeback.',
    defaultGlyph: '蝕',
    practiceNote: 'Rescue Workshop repairs real misses; later clean reviews gild the seam.',
  },
  sumi: {
    centralQuestion: 'Can you reconstruct the whole kanji by hand from memory?',
    plainIdentity: 'Blind handwriting graduation from meaning or kana prompts without stroke guides.',
    defaultGlyph: '筆',
    practiceNote: 'Fude Dojo Blind Kanken exams build genuine physical recall.',
  },
  quasar: {
    centralQuestion: 'Does your knowledge transfer across different skills and new situations?',
    plainIdentity: 'Cross-channel versatility bridging recognition, reading, context, listening, and output.',
    defaultGlyph: '周',
    practiceNote: 'Combine multiple study modes and unfamiliar transfers to unite skill channels.',
  },
  singularity: {
    centralQuestion: 'Does this kanji survive real elapsed time between reviews?',
    plainIdentity: 'Observed long-horizon delayed recall measured in real days, months, and a full year.',
    defaultGlyph: '時',
    practiceNote: 'Return after real intervals from 18 hours to 365 days with clean recalls.',
  },
  kotodama: {
    centralQuestion: 'Can you understand this kanji through Japanese itself?',
    plainIdentity: 'Japanese-only comprehension with zero English crutches across clues and nuance.',
    defaultGlyph: '言',
    practiceNote: 'Living Japanese immersion and Japanese-only prompts grow direct intuition.',
  },
  celestial: {
    centralQuestion: 'Have all core skills matured together across a full year?',
    plainIdentity: 'Complete six-pillar synthesis crowned by Kiwami mastery. Eclipse is never mandatory.',
    defaultGlyph: '極',
    practiceNote: 'Balance meaning, reading, context, output, comprehension, retention, and Kiwami.',
  },
};

interface ExtendedSpecShape {
  centralQuestion?: string;
  plainIdentity?: string;
  practiceSources?: string[];
}

interface ExtendedDetailShape {
  plainNextMilestone?: string;
  tierHistory?: Partial<Record<EvolutionTier, number>>;
}

function getCentralQuestion(id: EssenceId): string {
  const spec = AURA3_CLASS_SPECS[id] as unknown as ExtendedSpecShape;
  return spec.centralQuestion?.trim() || FALLBACK_AURA_COPY[id].centralQuestion;
}

function getPlainIdentity(id: EssenceId): string {
  const spec = AURA3_CLASS_SPECS[id] as unknown as ExtendedSpecShape;
  return spec.plainIdentity?.trim() || FALLBACK_AURA_COPY[id].plainIdentity;
}

function getPlainMilestone(id: EssenceId, detail: Aura3MetricEvaluation): string {
  const ext = detail as unknown as ExtendedDetailShape;
  if (ext.plainNextMilestone?.trim()) return ext.plainNextMilestone.trim();
  if (detail.earnedTier >= 5) {
    return `Year-long ${CONDENSED_ESSENCES[id].name} Apex earned. Keep periodic reviews sharp.`;
  }
  return detail.nextRequirement.replace(/—/g, '·');
}

function buildPracticeShortcuts(
  id: EssenceId,
  char: string
): Array<{ label: string; sub: string; target: AuraPracticeShortcutTarget }> {
  switch (id) {
    case 'starlight':
      return [
        { label: 'Mode 1 Meaning', sub: 'Core recall', target: { kind: 'mode1', char, track: 'english' } },
        { label: 'Field Archive', sub: 'Collect words', target: { kind: 'field_archive', char } },
      ];
    case 'sakura':
      return [
        { label: 'Rescue Workshop', sub: 'Context cloze', target: { kind: 'rescue', char } },
        { label: 'Living Routes', sub: 'Real dialogue', target: { kind: 'living', char, mode: 'routes' } },
        { label: 'Immersion Feed', sub: 'Unseen lines', target: { kind: 'living', char, mode: 'immersion' } },
      ];
    case 'aurora':
      return [
        { label: 'Mode 1 Dual', sub: 'Fluid pace', target: { kind: 'mode1', char, track: 'dual' } },
        { label: 'Observatory', sub: 'Pace metrics', target: { kind: 'observatory', studio: 'B' } },
      ];
    case 'solaris':
      return [
        { label: 'Mode 1 Review', sub: 'Steady accuracy', target: { kind: 'mode1', char, track: 'dual' } },
        { label: 'Observatory', sub: 'Consistency log', target: { kind: 'observatory', studio: 'A' } },
      ];
    case 'redshift':
      return [
        { label: 'Hard Crucible', sub: 'Confuser traps', target: { kind: 'mode1', char, track: 'dual', hardCrucible: true } },
        { label: 'Kiwami Trial', sub: 'Peak pressure', target: { kind: 'kiwami', char } },
      ];
    case 'tsukiyomi':
      return [
        { label: 'Hiragana Track', sub: 'Readings', target: { kind: 'mode1', char, track: 'hiragana' } },
        { label: 'Living Senses', sub: 'Kana nuance', target: { kind: 'living', char, mode: 'senses' } },
      ];
    case 'hibiki':
      return [
        { label: 'Living Listening', sub: 'Audio-first', target: { kind: 'living', char, mode: 'listen' } },
        { label: 'Index Listen', sub: 'Targeted drill', target: { kind: 'living', char, mode: 'index_listen' } },
      ];
    case 'mercury':
      return [
        { label: 'Golden Forge', sub: 'Typed output', target: { kind: 'mode1', char, track: 'hiragana' } },
        { label: 'Living Replies', sub: 'Active typing', target: { kind: 'living', char, mode: 'routes' } },
      ];
    case 'eclipse':
      return [
        { label: 'Rescue Practice', sub: 'Repair seam', target: { kind: 'rescue', char } },
        { label: 'Mode 1 Verify', sub: 'Delayed check', target: { kind: 'mode1', char, track: 'dual' } },
      ];
    case 'sumi':
      return [
        { label: 'Fude Blind Exam', sub: 'No guides', target: { kind: 'fude', char } },
      ];
    case 'quasar':
      return [
        { label: 'Living Routes', sub: 'New transfer', target: { kind: 'living', char, mode: 'routes' } },
        { label: 'Living Listen', sub: 'Audio channel', target: { kind: 'living', char, mode: 'listen' } },
        { label: 'Fude Dojo', sub: 'Handwriting', target: { kind: 'fude', char } },
      ];
    case 'singularity':
      return [
        { label: 'Spaced Review', sub: 'Long gap test', target: { kind: 'mode1', char, track: 'dual' } },
        { label: 'Observatory', sub: 'Retention horizon', target: { kind: 'observatory', studio: 'C' } },
      ];
    case 'kotodama':
      return [
        { label: 'Immersion Feed', sub: 'JP-only reading', target: { kind: 'living', char, mode: 'immersion' } },
        { label: 'Living Senses', sub: 'JP nuance', target: { kind: 'living', char, mode: 'senses' } },
      ];
    case 'celestial':
      return [
        { label: 'Mode 3 Kiwami', sub: 'Synthesis exam', target: { kind: 'kiwami', char } },
        { label: 'Observatory', sub: '6-pillar check', target: { kind: 'observatory', studio: 'H' } },
      ];
  }
}

function formatShortDate(ts?: number): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return 'Date unrecorded';
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

function readinessMeta(state: Aura3ReadinessState): {
  label: string;
  chipClass: string;
  dotColor: string;
  barColor: string;
} {
  switch (state) {
    case 'sharp':
      return {
        label: 'Sharp',
        chipClass: 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200',
        dotColor: '#34d399',
        barColor: '#10b981',
      };
    case 'fading':
      return {
        label: 'Fading',
        chipClass: 'bg-amber-500/12 border-amber-400/35 text-amber-200',
        dotColor: '#fbbf24',
        barColor: '#f59e0b',
      };
    case 'rusty':
      return {
        label: 'Rusty',
        chipClass: 'bg-[#362016]/80 border-[#b47852]/50 text-[#e7c6a8]',
        dotColor: '#c98a5f',
        barColor: '#b47852',
      };
    default:
      return {
        label: 'Unearned',
        chipClass: 'bg-white/[0.04] border-white/[0.1] text-[#8d96a8]',
        dotColor: '#52525b',
        barColor: '#3f3f46',
      };
  }
}

function buildAiriArtifactNote(
  char: string,
  auraId: EssenceId,
  detail: Aura3MetricEvaluation
): string {
  const name = CONDENSED_ESSENCES[auraId].name;
  if (detail.earnedTier === 0) {
    return `AI.RI: ${char} has not awakened ${name} yet. ${FALLBACK_AURA_COPY[auraId].practiceNote}`;
  }
  if (detail.isHistoricalPreserved) {
    return `AI.RI: ${char} keeps its preserved ${name} T${detail.earnedTier} record. Fresh evidence will build its Aura 3.0 timeline cleanly.`;
  }
  if (detail.readinessState === 'rusty') {
    return `AI.RI: ${name} T${detail.earnedTier} stays permanently yours on ${char}, though readiness dipped to ${detail.readinessPct}%. One clean review restores sharpness.`;
  }
  if (detail.earnedTier === 5) {
    return `AI.RI: A full year of demonstrated ${name} on ${char}. ${detail.retentionSpanDays >= 365 ? `${Math.round(detail.retentionSpanDays)} days recorded.` : 'Apex milestone preserved.'}`;
  }
  if (auraId === 'hibiki') {
    return `AI.RI: ${name} T${detail.earnedTier} measures what you recognize by ear on ${char}. Readiness is ${detail.readinessPct}% today.`;
  }
  if (auraId === 'eclipse') {
    return `AI.RI: ${name} T${detail.earnedTier} records a real recovery seam on ${char}, not just clean reps. Readiness sits at ${detail.readinessPct}%.`;
  }
  return `AI.RI: ${char} holds ${name} T${detail.earnedTier} at ${detail.readinessPct}% readiness, ${detail.nextTierProgressPct}% toward the next step.`;
}

type ModalView = 'atlas' | 'holders' | 'portfolio';
type StatusFilter = 'all' | 'earned' | 'unearned';
type ReadinessFilter = 'all' | 'sharp' | 'fading' | 'rusty';
type AtlasSort = 'group' | 'earned_count' | 'highest_tier' | 'latest_earned';
type HolderSort = 'tier' | 'latest' | 'progress';

interface HolderRecord {
  char: string;
  tier: EvolutionTier;
  readinessState: Aura3ReadinessState;
  readinessPct: number;
  isHistoricalPreserved: boolean;
  nextTierProgressPct: number;
  earnedAt: number;
  meaning: string;
  reading: string;
}

interface AuraAtlasRow {
  id: EssenceId;
  rank: AuraPrestigeRank;
  holders: HolderRecord[];
  highestTier: EvolutionTier;
  latestEarnedAt: number;
  sharpCount: number;
  fadingCount: number;
  rustyCount: number;
  showcaseChar: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function AuraShowcaseModal({
  progressMap,
  save,
  initialChar,
  initialAuraId,
  onClose,
  onInspectKanji,
  onLaunchPractice,
}: AuraShowcaseModalProps) {
  const effectiveProgressMap = save?.progress ?? progressMap;
  const cardTuning = useMemo(() => loadAura2CardTuning(), []);

  const [view, setView] = useState<ModalView>(initialChar ? 'portfolio' : 'atlas');
  const [selectedAuraId, setSelectedAuraId] = useState<EssenceId>(initialAuraId ?? 'starlight');
  const [selectedChar, setSelectedChar] = useState<string>(initialChar ?? '');

  // Atlas filters
  const [groupFilter, setGroupFilter] = useState<AuraPrestigeRank | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [readinessFilter, setReadinessFilter] = useState<ReadinessFilter>('all');
  const [atlasSort, setAtlasSort] = useState<AtlasSort>('group');

  // Holder / Portfolio filters
  const [holderSearch, setHolderSearch] = useState('');
  const [holderTierFilter, setHolderTierFilter] = useState<EvolutionTier | 'all'>('all');
  const [holderReadinessFilter, setHolderReadinessFilter] = useState<ReadinessFilter>('all');
  const [holderSort, setHolderSort] = useState<HolderSort>('tier');
  const [portfolioSearch, setPortfolioSearch] = useState('');

  // Clearly labeled Stage Preview toggle (null = Live Earned!)
  const [previewTier, setPreviewTier] = useState<EvolutionTier | null>(null);
  // Visual-only resonance pulse toggle for Hibiki inspection
  const [hibikiPulseActive, setHibikiPulseActive] = useState<boolean>(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Evaluate every tracked kanji once using real saved progress
  const evaluationBundle = useMemo(() => {
    const evals = new Map<string, Aura3KanjiEvaluation>();
    const holdersByAura = {} as Record<EssenceId, HolderRecord[]>;
    const statsByAura = {} as Record<EssenceId, AuraAtlasRow>;

    for (const id of CONDENSED_ESSENCE_ORDER) {
      holdersByAura[id] = [];
    }

    let totalEvolvedKanji = 0;
    let totalAchievements = 0;
    let totalPrestige = 0;
    let sharpTotal = 0;
    let fadingTotal = 0;
    let rustyTotal = 0;
    const earnedChars: string[] = [];

    for (const [char, prog] of Object.entries(effectiveProgressMap)) {
      const ev = evaluateLiveKanjiAura3(char, prog);
      evals.set(char, ev);
      if (ev.activeAuraCount > 0) {
        totalEvolvedKanji += 1;
        totalPrestige += ev.prestigeScore;
        earnedChars.push(char);
      }

      const entry = KANJI_BY_CHAR[char];
      const meaning = entry?.meaning ?? '';
      const reading = entry?.kun?.[0] || entry?.on?.[0] || '';
      const peakEarnedMap = prog?.aura3?.peakEarnedAt;

      for (const id of CONDENSED_ESSENCE_ORDER) {
        const d = ev.details[id];
        if (d.earnedTier > 0) {
          totalAchievements += 1;
          if (d.readinessState === 'sharp') sharpTotal += 1;
          else if (d.readinessState === 'fading') fadingTotal += 1;
          else if (d.readinessState === 'rusty') rustyTotal += 1;

          holdersByAura[id].push({
            char,
            tier: d.earnedTier,
            readinessState: d.readinessState,
            readinessPct: d.readinessPct,
            isHistoricalPreserved: d.isHistoricalPreserved,
            nextTierProgressPct: d.nextTierProgressPct,
            earnedAt: peakEarnedMap?.[id] ?? 0,
            meaning,
            reading,
          });
        }
      }
    }

    for (const id of CONDENSED_ESSENCE_ORDER) {
      const list = holdersByAura[id].sort((a, b) => {
        if (b.tier !== a.tier) return b.tier - a.tier;
        if (b.earnedAt !== a.earnedAt) return b.earnedAt - a.earnedAt;
        return b.nextTierProgressPct - a.nextTierProgressPct;
      });
      const sharpCount = list.filter((h) => h.readinessState === 'sharp').length;
      const fadingCount = list.filter((h) => h.readinessState === 'fading').length;
      const rustyCount = list.filter((h) => h.readinessState === 'rusty').length;
      const latestEarnedAt = list.reduce((m, h) => Math.max(m, h.earnedAt), 0);

      statsByAura[id] = {
        id,
        rank: CONDENSED_ESSENCES[id].rank,
        holders: list,
        highestTier: list[0]?.tier ?? 0,
        latestEarnedAt,
        sharpCount,
        fadingCount,
        rustyCount,
        showcaseChar: list[0]?.char ?? FALLBACK_AURA_COPY[id].defaultGlyph,
      };
    }

    earnedChars.sort((a, b) => {
      const ea = evals.get(a)?.prestigeScore ?? 0;
      const eb = evals.get(b)?.prestigeScore ?? 0;
      return eb - ea;
    });

    return {
      evals,
      statsByAura,
      earnedChars,
      totalEvolvedKanji,
      totalAchievements,
      totalPrestige,
      sharpTotal,
      fadingTotal,
      rustyTotal,
    };
  }, [effectiveProgressMap]);

  // Keep selectedChar sensibly populated for the Inspector
  const activeChar = useMemo(() => {
    if (selectedChar && KANJI_BY_CHAR[selectedChar]) return selectedChar;
    const row = evaluationBundle.statsByAura[selectedAuraId];
    if (row.holders.length > 0) return row.holders[0].char;
    if (evaluationBundle.earnedChars.length > 0) return evaluationBundle.earnedChars[0];
    return FALLBACK_AURA_COPY[selectedAuraId].defaultGlyph;
  }, [selectedChar, selectedAuraId, evaluationBundle]);

  const activeEval = useMemo<Aura3KanjiEvaluation>(() => {
    const cached = evaluationBundle.evals.get(activeChar);
    if (cached) return cached;
    return evaluateLiveKanjiAura3(activeChar, effectiveProgressMap[activeChar]);
  }, [activeChar, evaluationBundle, effectiveProgressMap]);

  const activeDetail = activeEval.details[selectedAuraId];
  const activeDef = CONDENSED_ESSENCES[selectedAuraId];
  const activeEntry = KANJI_BY_CHAR[activeChar];
  const activeProgress = effectiveProgressMap[activeChar];
  const activeEarnedAt = activeProgress?.aura3?.peakEarnedAt?.[selectedAuraId] ?? 0;
  const activeTierHistory = (activeDetail as ExtendedDetailShape).tierHistory;

  // Filtered Atlas rows
  const filteredAtlasRows = useMemo(() => {
    const rows = CONDENSED_ESSENCE_ORDER.map((id) => evaluationBundle.statsByAura[id]).filter((row) => {
      if (groupFilter !== 'all' && row.rank !== groupFilter) return false;
      if (statusFilter === 'earned' && row.holders.length === 0) return false;
      if (statusFilter === 'unearned' && row.holders.length > 0) return false;
      if (readinessFilter === 'sharp' && row.sharpCount === 0) return false;
      if (readinessFilter === 'fading' && row.fadingCount === 0) return false;
      if (readinessFilter === 'rusty' && row.rustyCount === 0) return false;
      return true;
    });

    if (atlasSort === 'earned_count') {
      rows.sort((a, b) => b.holders.length - a.holders.length || a.rank - b.rank);
    } else if (atlasSort === 'highest_tier') {
      rows.sort((a, b) => b.highestTier - a.highestTier || b.holders.length - a.holders.length);
    } else if (atlasSort === 'latest_earned') {
      rows.sort((a, b) => b.latestEarnedAt - a.latestEarnedAt || b.highestTier - a.highestTier);
    }
    return rows;
  }, [evaluationBundle, groupFilter, statusFilter, readinessFilter, atlasSort]);

  // Filtered Holders inside the selected Aura
  const filteredHolders = useMemo(() => {
    const base = evaluationBundle.statsByAura[selectedAuraId].holders;
    const q = holderSearch.trim().toLowerCase();
    const list = base.filter((h) => {
      if (holderTierFilter !== 'all' && h.tier !== holderTierFilter) return false;
      if (holderReadinessFilter !== 'all' && h.readinessState !== holderReadinessFilter) return false;
      if (q) {
        const entry = KANJI_BY_CHAR[h.char];
        const hay = [
          h.char,
          h.meaning,
          h.reading,
          ...(entry?.allMeanings ?? []),
          ...(entry?.kun ?? []),
          ...(entry?.on ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (holderSort === 'latest') {
      list.sort((a, b) => b.earnedAt - a.earnedAt || b.tier - a.tier);
    } else if (holderSort === 'progress') {
      list.sort((a, b) => b.nextTierProgressPct - a.nextTierProgressPct || b.tier - a.tier);
    } else {
      list.sort((a, b) => b.tier - a.tier || b.earnedAt - a.earnedAt);
    }
    return list;
  }, [evaluationBundle, selectedAuraId, holderSearch, holderTierFilter, holderReadinessFilter, holderSort]);

  // Searchable Kanji list for Portfolio View
  const portfolioCandidates = useMemo(() => {
    const q = portfolioSearch.trim().toLowerCase();
    const source = q
      ? ALL_KANJI.filter((k) => {
          const hay = [k.char, k.meaning, ...k.allMeanings, ...k.kun, ...k.on].join(' ').toLowerCase();
          return hay.includes(q);
        }).slice(0, 36)
      : (evaluationBundle.earnedChars.length > 0
          ? evaluationBundle.earnedChars.slice(0, 28)
          : ['極', '星', '桜', '響', '鉄', '蝕', '筆', '言', '月', '光']
        )
          .map((ch) => KANJI_BY_CHAR[ch])
          .filter(Boolean);
    return source;
  }, [portfolioSearch, evaluationBundle]);

  const handleSelectAuraFromAtlas = (id: EssenceId, openHolders: boolean) => {
    setSelectedAuraId(id);
    const row = evaluationBundle.statsByAura[id];
    if (row.holders.length > 0) setSelectedChar(row.holders[0].char);
    if (openHolders) {
      setView('holders');
      setHolderTierFilter('all');
      setHolderReadinessFilter('all');
      setHolderSearch('');
    }
  };

  const handleOpenPortfolioForChar = (char: string) => {
    setSelectedChar(char);
    setView('portfolio');
  };

  const inspectDisplayTier: EvolutionTier = previewTier ?? activeDetail.earnedTier;
  const inspectReadiness = previewTier !== null ? undefined : activeDetail.readinessState;
  const activeRMeta = readinessMeta(activeDetail.readinessState);
  const shortcuts = buildPracticeShortcuts(selectedAuraId, activeChar);
  const isHibikiInspect = selectedAuraId === 'hibiki';

  return (
    <div
      data-testid="aura3-showcase-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Kurogane Aura 3.0 Artifact Atlas"
      onClick={onClose}
      className="aura3-gallery-backdrop fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 overflow-hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="aura3-gallery-shell w-full max-w-[1380px] h-[94vh] rounded-[20px] flex flex-col overflow-hidden text-white"
      >
        {/* TOP HEADER */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#050506]/90">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#7dd3fc]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Aura 3.0 · 14 Artifacts · 5 Prestige Groups</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 mt-0.5">
              <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-bold tracking-tight text-white">
                Artifact Atlas
              </h2>
              <span className="text-[11px] font-mono text-[#94a3b8]">
                {evaluationBundle.totalEvolvedKanji}/{ALL_KANJI.length.toLocaleString()} Kanji ·{' '}
                {evaluationBundle.totalAchievements} Earned ·{' '}
                <span className="text-[#fde68a]">{evaluationBundle.totalPrestige.toLocaleString()} Prestige</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Primary View Toggle */}
            <div className="flex items-center p-0.5 rounded-[10px] bg-white/[0.03] border border-white/[0.09]">
              <button
                type="button"
                onClick={() => setView('atlas')}
                className={`px-3 py-1.5 rounded-[8px] text-[11px] font-medium cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  view === 'atlas' || view === 'holders'
                    ? 'bg-white text-black font-semibold'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                14-Aura Atlas
              </button>
              <button
                type="button"
                onClick={() => setView('portfolio')}
                className={`px-3 py-1.5 rounded-[8px] text-[11px] font-medium cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  view === 'portfolio'
                    ? 'bg-white text-black font-semibold'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Kanji Portfolio
              </button>
            </div>

            {/* Clearly Labeled Stage Preview Toggle */}
            <div
              className={`flex items-center gap-0.5 p-0.5 rounded-[10px] border transition-colors ${
                previewTier !== null
                  ? 'bg-amber-500/10 border-amber-400/45'
                  : 'bg-white/[0.03] border-white/[0.09]'
              }`}
              title="Preview any visual stage without affecting real earned achievements"
            >
              <button
                type="button"
                onClick={() => setPreviewTier(null)}
                className={`px-2 py-1 rounded-[7px] font-mono text-[10px] cursor-pointer transition-colors ${
                  previewTier === null
                    ? 'bg-emerald-400 text-black font-bold'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                Live
              </button>
              {([1, 2, 3, 4, 5] as EvolutionTier[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPreviewTier(t)}
                  className={`px-1.5 py-1 rounded-[7px] font-mono text-[10px] cursor-pointer transition-colors ${
                    previewTier === t
                      ? 'bg-amber-400 text-black font-bold'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  T{t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Aura 3.0 Gallery"
              className="p-2 rounded-[10px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.1] text-[#a1a1aa] hover:text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Unmistakable Preview Mode Strip */}
        {previewTier !== null && (
          <div className="px-4 sm:px-6 py-1.5 bg-amber-500/10 border-b border-amber-400/25 flex items-center justify-between gap-2 text-[11px] font-mono text-amber-200 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" />
              STAGE PREVIEW: Displaying T{previewTier} ({EVOLUTION_TIERS[previewTier].name}) artwork only. Your saved earned tiers remain unchanged.
            </span>
            <button
              type="button"
              onClick={() => setPreviewTier(null)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-100 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Return to Live
            </button>
          </div>
        )}

        {/* MAIN SPLIT BODY: GALLERY / HOLDERS / PORTFOLIO + LIVE INSPECTOR */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT PRIMARY BROWSER */}
          <main className="flex-1 min-w-0 overflow-y-auto aura3-scroll p-4 sm:p-5 space-y-4">
            {/* VIEW 1: 14-AURA ATLAS */}
            {view === 'atlas' && (
              <>
                {/* Condition Summary Strip (Live Save) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#7f8899]">Earned Kanji</div>
                    <div className="text-lg font-mono font-bold text-white mt-0.5">
                      {evaluationBundle.totalEvolvedKanji}
                      <span className="text-xs font-normal text-[#6b7280]"> / {ALL_KANJI.length}</span>
                    </div>
                  </div>
                  <div className="rounded-[12px] border border-emerald-400/20 bg-emerald-500/[0.04] px-3 py-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300/80">Sharp Today</div>
                    <div className="text-lg font-mono font-bold text-emerald-200 mt-0.5">{evaluationBundle.sharpTotal}</div>
                  </div>
                  <div className="rounded-[12px] border border-amber-400/20 bg-amber-500/[0.04] px-3 py-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300/80">Fading</div>
                    <div className="text-lg font-mono font-bold text-amber-200 mt-0.5">{evaluationBundle.fadingTotal}</div>
                  </div>
                  <div className="rounded-[12px] border border-[#b47852]/35 bg-[#2a1911]/50 px-3 py-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#d9a882]">Rusty</div>
                    <div className="text-lg font-mono font-bold text-[#f2d2b6] mt-0.5">{evaluationBundle.rustyTotal}</div>
                  </div>
                </div>

                {/* Filter Bar */}
                <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-white/[0.07]">
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setGroupFilter('all')}
                      className={`px-2 py-1 rounded-[7px] font-mono text-[10px] cursor-pointer border ${
                        groupFilter === 'all'
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-white/[0.03] text-[#9ca3af] border-white/[0.08] hover:text-white'
                      }`}
                    >
                      All Groups
                    </button>
                    {PRESTIGE_RANK_GROUPS.map((g) => (
                      <button
                        key={g.rank}
                        type="button"
                        onClick={() => setGroupFilter(g.rank)}
                        className={`px-2 py-1 rounded-[7px] font-mono text-[10px] cursor-pointer border ${
                          groupFilter === g.rank
                            ? 'text-black font-bold'
                            : 'bg-white/[0.03] text-[#9ca3af] border-white/[0.08] hover:text-white'
                        }`}
                        style={
                          groupFilter === g.rank
                            ? { backgroundColor: g.accentHex, borderColor: g.accentHex }
                            : undefined
                        }
                      >
                        {g.roman}
                      </button>
                    ))}
                  </div>

                  <div className="h-4 w-px bg-white/[0.1] hidden sm:block" />

                  <select
                    aria-label="Filter by earned status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="px-2 py-1 rounded-[7px] bg-[#0b0c10] border border-white/[0.1] text-[11px] text-[#d4d4d8] outline-none cursor-pointer"
                  >
                    <option value="all">Status: All</option>
                    <option value="earned">Status: Earned</option>
                    <option value="unearned">Status: Unearned</option>
                  </select>

                  <select
                    aria-label="Filter by readiness"
                    value={readinessFilter}
                    onChange={(e) => setReadinessFilter(e.target.value as ReadinessFilter)}
                    className="px-2 py-1 rounded-[7px] bg-[#0b0c10] border border-white/[0.1] text-[11px] text-[#d4d4d8] outline-none cursor-pointer"
                  >
                    <option value="all">Readiness: All</option>
                    <option value="sharp">Has Sharp</option>
                    <option value="fading">Has Fading</option>
                    <option value="rusty">Has Rusty</option>
                  </select>

                  <select
                    aria-label="Sort Auras"
                    value={atlasSort}
                    onChange={(e) => setAtlasSort(e.target.value as AtlasSort)}
                    className="px-2 py-1 rounded-[7px] bg-[#0b0c10] border border-white/[0.1] text-[11px] text-[#d4d4d8] outline-none cursor-pointer ml-auto"
                  >
                    <option value="group">Sort: Prestige Group</option>
                    <option value="earned_count">Sort: Earned Count</option>
                    <option value="highest_tier">Sort: Highest Tier</option>
                    <option value="latest_earned">Sort: Latest Earned</option>
                  </select>
                </div>

                {/* Grouped Atlas when sorted by Prestige Group, else flat sorted grid */}
                {filteredAtlasRows.length === 0 ? (
                  <div className="rounded-[14px] border border-white/[0.08] bg-white/[0.02] p-8 text-center text-sm text-[#8d96a8]">
                    No Auras match those filters. Reset status or readiness filters to explore all 14 artifacts.
                  </div>
                ) : atlasSort === 'group' ? (
                  <div className="space-y-5">
                    {PRESTIGE_RANK_GROUPS.map((group) => {
                      const groupRows = filteredAtlasRows.filter((r) => r.rank === group.rank);
                      if (groupRows.length === 0) return null;
                      return (
                        <section key={group.rank} className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/[0.07]">
                            <div className="flex items-center gap-2">
                              <span
                                className="px-2 py-0.5 rounded font-mono text-[10px] font-bold"
                                style={{
                                  background: `${group.accentHex}1f`,
                                  color: group.accentHex,
                                  border: `1px solid ${group.accentHex}4d`,
                                }}
                              >
                                GROUP {group.roman}
                              </span>
                              <h3 className="text-sm font-semibold text-white">{group.title}</h3>
                            </div>
                            <span className="text-[11px] text-[#858e9e]">{group.subtitle}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                            {groupRows.map((row) => (
                              <AuraAtlasCard
                                key={row.id}
                                row={row}
                                previewTier={previewTier}
                                tuning={cardTuning}
                                selected={selectedAuraId === row.id}
                                onInspect={() => handleSelectAuraFromAtlas(row.id, false)}
                                onOpenHolders={() => handleSelectAuraFromAtlas(row.id, true)}
                              />
                            ))}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {filteredAtlasRows.map((row) => (
                      <AuraAtlasCard
                        key={row.id}
                        row={row}
                        previewTier={previewTier}
                        tuning={cardTuning}
                        selected={selectedAuraId === row.id}
                        onInspect={() => handleSelectAuraFromAtlas(row.id, false)}
                        onOpenHolders={() => handleSelectAuraFromAtlas(row.id, true)}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {/* VIEW 1B: HOLDER COLLECTION FOR SELECTED AURA */}
            {view === 'holders' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setView('atlas')}
                      className="p-1.5 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.1] text-[#d4d4d8] cursor-pointer"
                      aria-label="Back to 14-Aura Atlas"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: activeDef.primaryHex }}>
                        Holder Collection · Group {PRESTIGE_RANK_GROUPS[activeDef.rank - 1]?.roman}
                      </div>
                      <h3 className="text-base font-bold text-white">
                        {activeDef.name}{' '}
                        <span className="font-[var(--font-jp)] text-sm font-normal text-white/60">
                          {activeDef.jpName}
                        </span>{' '}
                        <span className="text-xs font-mono font-normal text-[#94a3b8]">
                          ({evaluationBundle.statsByAura[selectedAuraId].holders.length} Kanji)
                        </span>
                      </h3>
                    </div>
                  </div>
                </div>

                {/* Holder Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-[#71717a] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={holderSearch}
                      onChange={(e) => setHolderSearch(e.target.value)}
                      placeholder="Search kanji, kana, or meaning..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-[8px] bg-[#0b0c10] border border-white/[0.1] text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-white/30"
                    />
                  </div>
                  <select
                    value={holderTierFilter}
                    onChange={(e) =>
                      setHolderTierFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as EvolutionTier))
                    }
                    className="px-2 py-1.5 rounded-[8px] bg-[#0b0c10] border border-white/[0.1] text-[11px] text-[#d4d4d8] outline-none cursor-pointer"
                  >
                    <option value="all">Tier: All</option>
                    <option value="5">T5 Apex</option>
                    <option value="4">T4 Radiant</option>
                    <option value="3">T3 Resonant</option>
                    <option value="2">T2 Kindled</option>
                    <option value="1">T1 Flicker</option>
                  </select>
                  <select
                    value={holderReadinessFilter}
                    onChange={(e) => setHolderReadinessFilter(e.target.value as ReadinessFilter)}
                    className="px-2 py-1.5 rounded-[8px] bg-[#0b0c10] border border-white/[0.1] text-[11px] text-[#d4d4d8] outline-none cursor-pointer"
                  >
                    <option value="all">Readiness: All</option>
                    <option value="sharp">Sharp</option>
                    <option value="fading">Fading</option>
                    <option value="rusty">Rusty</option>
                  </select>
                  <select
                    value={holderSort}
                    onChange={(e) => setHolderSort(e.target.value as HolderSort)}
                    className="px-2 py-1.5 rounded-[8px] bg-[#0b0c10] border border-white/[0.1] text-[11px] text-[#d4d4d8] outline-none cursor-pointer"
                  >
                    <option value="tier">Sort: Highest Tier</option>
                    <option value="latest">Sort: Latest Earned</option>
                    <option value="progress">Sort: Next-Tier %</option>
                  </select>
                </div>

                {filteredHolders.length === 0 ? (
                  <div className="rounded-[14px] border border-white/[0.08] bg-white/[0.02] p-8 text-center space-y-2">
                    <div className="text-sm font-medium text-white">No earned kanji yet for {activeDef.name}</div>
                    <p className="text-xs text-[#8d96a8] max-w-md mx-auto">
                      {FALLBACK_AURA_COPY[selectedAuraId].practiceNote}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                    {filteredHolders.map((h) => {
                      const rm = readinessMeta(h.readinessState);
                      const isSel = selectedChar === h.char;
                      return (
                        <button
                          key={h.char}
                          type="button"
                          onClick={() => setSelectedChar(h.char)}
                          onDoubleClick={() => handleOpenPortfolioForChar(h.char)}
                          className={`aura3-obsidian-card text-left rounded-[12px] p-2.5 flex flex-col gap-2 cursor-pointer ${
                            isSel ? 'aura3-obsidian-card--selected' : ''
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <AuraEvolutionCard
                              char={h.char}
                              tiers={createTierMap({ [selectedAuraId]: previewTier ?? h.tier })}
                              tuning={cardTuning}
                              width={52}
                              height={66}
                              detailLevel="compact"
                              readinessState={previewTier !== null ? undefined : h.readinessState}
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-[11px] font-bold text-white">T{h.tier}</span>
                                <span
                                  className="text-[9px] font-mono px-1.5 py-0.5 rounded border"
                                  style={{
                                    borderColor: `${rm.dotColor}55`,
                                    color: rm.dotColor,
                                  }}
                                >
                                  {h.readinessPct}%
                                </span>
                              </div>
                              <div className="text-[11px] text-[#e4e4e7] truncate">{h.meaning || h.char}</div>
                              <div className="text-[10px] font-[var(--font-jp)] text-[#8b94a5] truncate">
                                {h.reading || 'no kana'}
                              </div>
                              {h.isHistoricalPreserved && (
                                <span className="inline-block text-[8.5px] font-mono uppercase px-1 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200">
                                  Preserved
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="aura3-progress-track">
                            <div
                              className="aura3-progress-fill"
                              style={{
                                width: `${Math.max(4, h.nextTierProgressPct)}%`,
                                backgroundColor: activeDef.primaryHex,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: PER-KANJI 14-AURA PORTFOLIO DOSSIER */}
            {view === 'portfolio' && (
              <div className="space-y-4">
                {/* Searchable Kanji Selector */}
                <div className="space-y-2 pb-3 border-b border-white/[0.08]">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-[#71717a] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={portfolioSearch}
                        onChange={(e) => setPortfolioSearch(e.target.value)}
                        placeholder="Jump to any kanji, reading, or meaning..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-[8px] bg-[#0b0c10] border border-white/[0.1] text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-white/30"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {portfolioCandidates.map((k) => {
                      const ev = evaluationBundle.evals.get(k.char);
                      const isSel = activeChar === k.char;
                      return (
                        <button
                          key={k.char}
                          type="button"
                          onClick={() => setSelectedChar(k.char)}
                          className={`px-2 py-1 rounded-[7px] font-[var(--font-kanji)] text-sm cursor-pointer border inline-flex items-center gap-1 transition-colors ${
                            isSel
                              ? 'bg-white text-black border-white font-bold'
                              : 'bg-white/[0.03] text-[#e4e4e7] border-white/[0.09] hover:bg-white/[0.08]'
                          }`}
                        >
                          <span>{k.char}</span>
                          {ev && ev.activeAuraCount > 0 && (
                            <span
                              className={`text-[9px] font-mono ${isSel ? 'text-black/70' : 'text-[#7dd3fc]'}`}
                            >
                              {ev.activeAuraCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Portfolio Summary Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-white/[0.08] bg-white/[0.02] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="font-[var(--font-kanji)] text-4xl leading-none text-white">
                      {activeChar}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {activeEntry?.meaning ?? 'Kanji Portfolio'}
                        {activeEntry?.jlpt && (
                          <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.07] text-[#cbd5e1]">
                            {activeEntry.jlpt}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-[var(--font-jp)] text-[#94a3b8] mt-0.5">
                        {activeEntry
                          ? [...activeEntry.kun.slice(0, 2), ...activeEntry.on.slice(0, 2)].join(' · ')
                          : 'No catalog metadata'}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                    <span className="text-[#cbd5e1]">
                      <strong className="text-white">{activeEval.activeAuraCount}</strong> / 14 Auras
                    </span>
                    <span className="text-[#fde68a]">{activeEval.prestigeScore} Prestige</span>
                    <span className={`px-2 py-0.5 rounded-full border ${activeRMeta.chipClass}`}>
                      Overall {activeEval.overallReadinessPct}%
                    </span>
                  </div>
                </div>

                {/* 14-Aura Grid grouped by Prestige Rank */}
                <div className="space-y-4">
                  {PRESTIGE_RANK_GROUPS.map((group) => (
                    <section key={group.rank} className="space-y-2">
                      <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em]">
                        <span style={{ color: group.accentHex }}>Group {group.roman}</span>
                        <span className="text-white/75">{group.title}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                        {group.auraIds.map((id) => {
                          const def = CONDENSED_ESSENCES[id];
                          const det = activeEval.details[id];
                          const rm = readinessMeta(det.readinessState);
                          const isSel = selectedAuraId === id;
                          const shownTier = previewTier ?? det.earnedTier;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setSelectedAuraId(id)}
                              className={`aura3-obsidian-card text-left rounded-[12px] p-2.5 flex items-center gap-3 cursor-pointer ${
                                isSel ? 'aura3-obsidian-card--selected' : ''
                              }`}
                            >
                              <AuraEvolutionCard
                                char={activeChar}
                                tiers={createTierMap({ [id]: shownTier })}
                                tuning={cardTuning}
                                width={50}
                                height={64}
                                detailLevel="compact"
                                readinessState={previewTier !== null ? undefined : det.readinessState}
                                audioActive={id === 'hibiki' && hibikiPulseActive}
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-semibold text-white truncate">
                                    {def.name}{' '}
                                    <span className="font-[var(--font-jp)] font-normal opacity-55">
                                      {def.jpName}
                                    </span>
                                  </span>
                                  <span className="font-mono text-[10px] font-bold" style={{ color: det.earnedTier > 0 ? def.secondaryHex : '#71717a' }}>
                                    T{det.earnedTier}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${rm.chipClass}`}>
                                    {det.earnedTier > 0 ? `${rm.label} ${det.readinessPct}%` : 'Unearned'}
                                  </span>
                                  {det.isHistoricalPreserved && (
                                    <span className="text-[8.5px] font-mono uppercase px-1 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200">
                                      Preserved
                                    </span>
                                  )}
                                </div>
                                <div className="aura3-progress-track">
                                  <div
                                    className="aura3-progress-fill"
                                    style={{
                                      width: `${Math.max(det.earnedTier > 0 ? 6 : 2, det.nextTierProgressPct)}%`,
                                      backgroundColor: det.earnedTier > 0 ? def.primaryHex : '#3f3f46',
                                    }}
                                  />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            )}
          </main>

          {/* RIGHT INSPECTED ARTIFACT DETAIL PANEL */}
          <aside className="w-full lg:w-[376px] xl:w-[400px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#060609]/95 overflow-y-auto aura3-scroll p-4 sm:p-5 space-y-4">
            {/* Hero Interactive Artifact */}
            <div className="flex flex-col items-center gap-3">
              <AuraEvolutionCard
                char={activeChar}
                meaning={activeEntry?.meaning ?? ''}
                reading={activeEntry?.kun?.[0] || activeEntry?.on?.[0] || ''}
                tiers={createTierMap({ [selectedAuraId]: inspectDisplayTier })}
                tuning={cardTuning}
                width={204}
                height={256}
                detailLevel="inspect"
                readinessState={inspectReadiness}
                audioActive={isHibikiInspect && hibikiPulseActive}
              />

              <div className="text-center space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: activeDef.primaryHex }}>
                  <span>Group {PRESTIGE_RANK_GROUPS[activeDef.rank - 1]?.roman}</span>
                  <span>·</span>
                  <span>{activeDef.colorTag}</span>
                </div>
                <h3 className="font-[var(--font-display)] text-lg font-bold text-white">
                  {activeDef.name}{' '}
                  <span className="font-[var(--font-jp)] font-normal text-white/60 text-base">
                    {activeDef.jpName}
                  </span>
                </h3>
                <p className="text-[11px] text-[#9aa4b5] leading-snug">
                  {activeChar}
                  {activeEntry ? ` · ${activeEntry.meaning}` : ''}
                </p>
              </div>

              {/* Hibiki Live Cymatic Pulse Preview Button */}
              {isHibikiInspect && (
                <button
                  type="button"
                  onClick={() => setHibikiPulseActive((v) => !v)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-mono cursor-pointer border transition-colors ${
                    hibikiPulseActive
                      ? 'bg-cyan-400/20 border-cyan-300/60 text-cyan-100'
                      : 'bg-white/[0.04] border-white/[0.12] text-[#cbd5e1] hover:bg-white/[0.08]'
                  }`}
                  title="Visual preview of Hibiki responding to live listening playback"
                >
                  {hibikiPulseActive ? (
                    <span className="inline-flex items-end gap-[2px] h-3">
                      <span className="aura3-audio-bar bg-cyan-300" style={{ animationDelay: '0ms' }} />
                      <span className="aura3-audio-bar bg-amber-200" style={{ animationDelay: '180ms' }} />
                      <span className="aura3-audio-bar bg-cyan-300" style={{ animationDelay: '340ms' }} />
                    </span>
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                  )}
                  <span>{hibikiPulseActive ? 'Resonance Preview On' : 'Pulse Resonance Preview'}</span>
                </button>
              )}
            </div>

            {/* PERMANENT ACHIEVEMENT vs PRESENT READINESS (strictly separated!) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[12px] border border-white/[0.09] bg-white/[0.025] p-3 space-y-1">
                <div className="flex items-center gap-1 text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#94a3b8]">
                  <Award className="w-3 h-3 text-[#fde68a]" />
                  Earned Peak
                </div>
                <div className="font-mono text-base font-bold text-white">
                  T{activeDetail.earnedTier}{' '}
                  <span className="text-[11px] font-normal text-[#a1a1aa]">
                    {EVOLUTION_TIERS[activeDetail.earnedTier].name}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-[#7f8899]">
                  {activeDetail.earnedTier > 0 ? formatShortDate(activeEarnedAt) : 'Not earned yet'}
                </div>
                {activeDetail.isHistoricalPreserved && (
                  <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    Preserved
                  </span>
                )}
              </div>

              <div className="rounded-[12px] border border-white/[0.09] bg-white/[0.025] p-3 space-y-1">
                <div className="flex items-center gap-1 text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#94a3b8]">
                  <Clock className="w-3 h-3" style={{ color: activeRMeta.dotColor }} />
                  Recall Today
                </div>
                <div className="font-mono text-base font-bold" style={{ color: activeRMeta.dotColor }}>
                  {activeDetail.earnedTier > 0 ? `${activeDetail.readinessPct}%` : 'N/A'}
                </div>
                <div className="text-[10px] font-mono text-[#a1a1aa]">{activeRMeta.label}</div>
                <div className="aura3-progress-track mt-1">
                  <div
                    className="aura3-progress-fill"
                    style={{
                      width: `${activeDetail.earnedTier > 0 ? activeDetail.readinessPct : 0}%`,
                      backgroundColor: activeRMeta.barColor,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Evolution Timeline (T1 -> T5) */}
            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.02] p-3 space-y-2">
              <div className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#94a3b8]">
                Evolution Timeline (T1 to T5)
              </div>
              <div className="flex items-center justify-between gap-1">
                {([1, 2, 3, 4, 5] as EvolutionTier[]).map((t) => {
                  const reached = activeDetail.earnedTier >= t;
                  const histTs =
                    activeTierHistory?.[t] ?? (t === activeDetail.earnedTier && activeEarnedAt > 0 ? activeEarnedAt : 0);
                  return (
                    <div key={t} className="flex-1 flex flex-col items-center gap-1">
                      <div
                        className="w-full h-1.5 rounded-full transition-colors"
                        style={{
                          backgroundColor: reached ? activeDef.primaryHex : 'rgba(255,255,255,0.08)',
                        }}
                      />
                      <span
                        className={`text-[9.5px] font-mono ${reached ? 'text-white font-semibold' : 'text-[#5b6270]'}`}
                        title={histTs > 0 ? `T${t} earned ${formatShortDate(histTs)}` : `T${t} ${EVOLUTION_TIERS[t].name}`}
                      >
                        T{t}
                      </span>
                      <span className="text-[8px] font-mono text-[#6b7280] leading-none h-2.5">
                        {histTs > 0 ? new Date(histTs).toISOString().slice(2, 7) : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Central Question & Linguistic Identity */}
            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
              <div className="text-[9.5px] font-mono uppercase tracking-[0.14em]" style={{ color: activeDef.primaryHex }}>
                Central Question
              </div>
              <p className="text-[12.5px] font-medium text-white leading-snug">
                {getCentralQuestion(selectedAuraId)}
              </p>
              <p className="text-[11px] text-[#9aa4b5] leading-relaxed">
                {getPlainIdentity(selectedAuraId)}
              </p>
            </div>

            {/* Recorded Evidence & Next Milestone */}
            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.02] p-3 space-y-2.5">
              <div>
                <div className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#94a3b8]">
                  Recorded Evidence
                </div>
                <p className="text-[11px] font-mono text-[#d4d4d8] mt-1 leading-relaxed break-words">
                  {activeDetail.formulaSummary.replace(/—/g, '·')}
                </p>
              </div>
              <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                <div className="flex items-center justify-between text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#94a3b8]">
                  <span>{activeDetail.earnedTier >= 5 ? 'Apex Complete' : `Next Step (T${activeDetail.earnedTier + 1})`}</span>
                  <span className="text-white">{activeDetail.nextTierProgressPct}%</span>
                </div>
                <div className="aura3-progress-track">
                  <div
                    className="aura3-progress-fill"
                    style={{
                      width: `${Math.max(activeDetail.earnedTier >= 5 ? 100 : 3, activeDetail.nextTierProgressPct)}%`,
                      backgroundColor: activeDef.primaryHex,
                    }}
                  />
                </div>
                <p className="text-[11px] text-[#cbd5e1] leading-snug">
                  {getPlainMilestone(selectedAuraId, activeDetail)}
                </p>
              </div>
            </div>

            {/* AI.RI Evidence-Grounded Artifact Note */}
            <div className="rounded-[12px] border border-sky-400/20 bg-sky-500/[0.04] px-3 py-2.5 text-[11px] text-[#dbeafe] leading-relaxed">
              {buildAiriArtifactNote(activeChar, selectedAuraId, activeDetail)}
            </div>

            {/* Clickable Practice Shortcuts */}
            <div className="space-y-2">
              <div className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#94a3b8]">
                Develop This Aura
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {shortcuts.map((sc) => (
                  <button
                    key={sc.label}
                    type="button"
                    disabled={!onLaunchPractice}
                    onClick={() => {
                      if (!onLaunchPractice) return;
                      onLaunchPractice(sc.target);
                    }}
                    className={`w-full rounded-[10px] border px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                      onLaunchPractice
                        ? 'bg-white/[0.035] hover:bg-white/[0.08] border-white/[0.1] hover:border-white/[0.22] cursor-pointer'
                        : 'bg-white/[0.02] border-white/[0.06] opacity-55 cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ShortcutIcon target={sc.target} color={activeDef.primaryHex} />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white truncate">{sc.label}</div>
                        <div className="text-[10px] text-[#8d96a8] truncate">{sc.sub}</div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Secondary Navigation Actions */}
            <div className="flex items-center gap-2 pt-1">
              {view !== 'portfolio' && (
                <button
                  type="button"
                  onClick={() => handleOpenPortfolioForChar(activeChar)}
                  className="flex-1 px-3 py-2 rounded-[10px] bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-xs text-white cursor-pointer transition-colors"
                >
                  Open {activeChar} Portfolio
                </button>
              )}
              {onInspectKanji && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectKanji(activeChar);
                  }}
                  className="flex-1 px-3 py-2 rounded-[10px] bg-white text-black hover:bg-zinc-200 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Inspect in Codex
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SUBCOMPONENTS
// =============================================================================

function ShortcutIcon({ target, color }: { target: AuraPracticeShortcutTarget; color: string }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  if (target.kind === 'living' && (target.mode === 'listen' || target.mode === 'index_listen')) {
    return <Headphones className={cls} style={{ color }} />;
  }
  if (target.kind === 'fude') {
    return <PenTool className={cls} style={{ color }} />;
  }
  if (target.kind === 'kiwami') {
    return <Award className={cls} style={{ color }} />;
  }
  return <Sparkles className={cls} style={{ color }} />;
}

interface AuraAtlasCardProps {
  row: AuraAtlasRow;
  previewTier: EvolutionTier | null;
  tuning: ReturnType<typeof loadAura2CardTuning>;
  selected: boolean;
  onInspect: () => void;
  onOpenHolders: () => void;
}

function AuraAtlasCard({
  row,
  previewTier,
  tuning,
  selected,
  onInspect,
  onOpenHolders,
}: AuraAtlasCardProps) {
  const def = CONDENSED_ESSENCES[row.id];
  const shownTier: EvolutionTier = previewTier ?? row.highestTier;
  const topHolder = row.holders[0];
  const readiness = previewTier !== null ? undefined : topHolder?.readinessState;

  return (
    <div
      onClick={onInspect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onInspect();
        }
      }}
      className={`aura3-obsidian-card rounded-[14px] p-3.5 flex flex-col gap-3 cursor-pointer outline-none ${
        selected ? 'aura3-obsidian-card--selected' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <AuraEvolutionCard
          char={row.showcaseChar}
          tiers={createTierMap({ [row.id]: shownTier })}
          tuning={tuning}
          width={76}
          height={96}
          detailLevel="gallery"
          readinessState={readiness}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[13.5px] font-bold text-white truncate">
              {def.name}{' '}
              <span className="font-[var(--font-jp)] text-xs font-normal text-white/55">
                {def.jpName}
              </span>
            </span>
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
              style={{
                background: `${def.primaryHex}18`,
                color: row.highestTier > 0 ? def.secondaryHex : '#9ca3af',
                border: `1px solid ${def.primaryHex}38`,
              }}
            >
              {row.highestTier > 0 ? `Max T${row.highestTier}` : 'T0'}
            </span>
          </div>
          <p className="text-[11px] text-[#cbd5e1] leading-snug line-clamp-2">
            {getCentralQuestion(row.id)}
          </p>
          <p className="text-[10px] text-[#7f8899] truncate">{def.colorTag}</p>
        </div>
      </div>

      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center gap-1.5 flex-wrap">
          {row.holders.length === 0 ? (
            <span className="text-[#71717a]">Not yet earned</span>
          ) : (
            <>
              <span className="text-white/90">{row.holders.length} earned</span>
              {row.sharpCount > 0 && (
                <span className="text-emerald-300">{row.sharpCount} sharp</span>
              )}
              {row.fadingCount > 0 && (
                <span className="text-amber-300">{row.fadingCount} fading</span>
              )}
              {row.rustyCount > 0 && (
                <span className="text-[#e7c6a8]">{row.rustyCount} rusty</span>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenHolders();
          }}
          className="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] text-[#e4e4e7] cursor-pointer shrink-0 transition-colors"
        >
          Holders
        </button>
      </div>
    </div>
  );
}
