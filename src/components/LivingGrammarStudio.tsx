import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Compass,
  Eye,
  EyeOff,
  FolderOpen,
  Layers,
  Lock,
  Play,
  Puzzle,
  RotateCcw,
  Sliders,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  CONJUGATION_DRILLS,
  ORDER_BLUEPRINT_EXAMPLES,
  PARTICLE_LESSONS,
  PARTICLE_VERB_CONTRASTS,
  SANDBOX_PUZZLES,
  SLOT_ROLE_META,
  WORD_CLASS_BLOCKS,
} from '../data/livingGrammarData';
import {
  classifyKumiCategory,
  KUMI_CATEGORY_ORDER,
  type KumiCategory,
} from '../engine/kumiClassifier';
import {
  getTopGrammarWeaknesses,
  recordGrammarPractice,
} from '../engine/livingJapanese';
import { getSensesForGrammarTag } from '../engine/livingSenseEngine';
import { LIVING_MEDIUM_META } from '../data/livingSenseLexicon';
import { playSound } from '../engine/soundEngine';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import { Coach } from './LivingCompanion';
import {
  LivingConjugationForge,
  type ForgeViewTab,
} from './LivingConjugationForge';
import {
  LivingParticleVerbTrainer,
  type GrammarSenseiCue,
} from './LivingParticleVerbTrainer';
import { GlassFolderCard, type FolderFile } from './ui/GlassFolderCard';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import {
  GrammarAllocationBar,
  OdometerCounter,
  RetentionSemicircleGauge,
  SegmentedPillTabs,
  type GrammarAllocationEntry,
  type SegmentedPillTabItem,
} from './ui/LivingBentoWidgets';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';

export type GrammarStudioTab =
  | 'order'
  | 'contrast'
  | 'particles'
  | 'blocks'
  | 'conjugation'
  | 'forge'
  | 'sandbox';

type ConjFormKey = keyof (typeof CONJUGATION_DRILLS)[number]['forms'];
type ConjCategory =
  | 'All'
  | 'Irregular Verb'
  | 'Godan Verb'
  | 'Ichidan Verb'
  | 'い-Adjective'
  | 'な-Adjective';

const CONJ_FORM_LABELS: Array<{ key: ConjFormKey; label: string; jp: string }> = [
  { key: 'plain', label: 'Plain', jp: '辞書形' },
  { key: 'polite', label: 'Polite', jp: 'ます / です' },
  { key: 'negative', label: 'Negative', jp: 'ない' },
  { key: 'past', label: 'Past', jp: 'た / かった' },
  { key: 'request', label: 'Request / Link', jp: 'て / くて' },
  { key: 'potential', label: 'Potential', jp: '可能形' },
];

function getConjFormMeta(
  f: { key: ConjFormKey; label: string; jp: string },
  kind: (typeof CONJUGATION_DRILLS)[number]['kind']
): { label: string; jp: string } {
  if (f.key === 'potential' && (kind === 'い-Adjective' || kind === 'な-Adjective')) {
    return { label: 'Modifier / Nominal', jp: '連体・の / そう' };
  }
  return f;
}

const CONJ_CATEGORY_ITEMS: ReadonlyArray<SegmentedPillTabItem<ConjCategory>> = [
  { id: 'All', label: 'All', badge: CONJUGATION_DRILLS.length },
  { id: 'Irregular Verb', label: 'Irregular' },
  { id: 'Godan Verb', label: 'Godan' },
  { id: 'Ichidan Verb', label: 'Ichidan' },
  { id: 'い-Adjective', label: 'い-Adj' },
  { id: 'な-Adjective', label: 'な-Adj' },
];

function speakJp(text: string) {
  speakAiriVoice(text, {
    emotion: 'normal',
    voisonaPresetId: 'dictionary_crisp',
    force: true,
  });
}

function defaultCueForTab(tab: GrammarStudioTab): GrammarSenseiCue {
  if (tab === 'contrast') {
    return {
      jpLead: '動詞が助詞を決めるよ。比べてみよう。',
      enBody:
        'Same anchor noun, different verb, different particle. Tap any pair card to hear the contrast, then climb Steps 1 to 4.',
      badge: 'Particle x Verb',
      state: 'guide',
      speakJp: '駅にいる。駅で待つ。',
    };
  }
  if (tab === 'particles') {
    return {
      jpLead: '助詞は言葉の後ろに貼るタグだよ。',
      enBody:
        'Choose any of the 18 particle lessons on the rail, inspect the contrast trap, and lock in the Quick Check to verify recall.',
      badge: 'Particle Compass',
      state: 'guide',
      speakJp: '改札はどこですか。',
    };
  }
  if (tab === 'blocks') {
    return {
      jpLead: '五つのパーツで文を組み立てよう。',
      enBody:
        'Every Japanese sentence builds from Nouns, い-Adjectives, な-Adjectives, Verbs, and smart omission. Tap any example to inspect and hear it.',
      badge: 'Word Classes',
      state: 'study',
      speakJp: '静かなカフェで冷たい紅茶を飲む。',
    };
  }
  if (tab === 'conjugation') {
    return {
      jpLead: '語幹と変わるかなを比べよう。',
      enBody:
        'Verbs and adjectives inflect by class. Click any card in the 6-form matrix to hear it live, or launch Conjugation Forge for open-lexicon drills and sentence surgery.',
      badge: 'Conjugation Lab',
      state: 'study',
      speakJp: '待つ、待ちます、待たない、待った。',
    };
  }
  if (tab === 'forge') {
    return {
      jpLead: '作って、比べて、文を書き換えよう。',
      enBody:
        'Open-lexicon conjugation analyzer, 13-row tense and 10-row -ing studios, Form Forge, 54 contextual sentences, 38 Sentence Surgery drills, and the 10-module curriculum.',
      badge: 'Conjugation Forge',
      state: 'guide',
      speakJp: '駅で待っているよ。駅で待っています。',
    };
  }
  if (tab === 'sandbox') {
    return {
      jpLead: '日本語の語順でブロックを並べよう。',
      enBody:
        'Snap each tile into natural Japanese word order. Keep time and topic early, particles glued behind nouns, and the verb locked last.',
      badge: 'Build Sandbox',
      state: 'guide',
      speakJp: '今、図書館にいる。',
    };
  }
  return {
    jpLead: '動詞はいつでも一番最後だよ。',
    enBody:
      'Click any sentence block to X-ray its particle glue and pitch accent. Try flipping clauses to see how Japanese moves Time and Place while locking the verb at the end.',
    badge: 'SOV Architecture',
    state: 'guide',
    speakJp: '今、駅にいる。',
  };
}

const STUDIO_SCOPED_CSS = `
.lj-gs-root {
  display: grid;
  gap: 16px;
}

.lj-gs-hero {
  display: grid;
  gap: 14px;
  padding: 18px 20px;
  border-radius: var(--lj-radius, 18px);
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-gs-hero-top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.lj-gs-hero-copy {
  display: grid;
  gap: 4px;
  max-width: 760px;
}

.lj-gs-hero-copy h1 {
  margin: 0;
  letter-spacing: -0.02em;
}

.lj-gs-telemetry-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.lj-gs-stat-tile {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 13px;
  border-radius: 12px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-gs-stat-kicker {
  font: 600 10px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--sub);
}

.lj-gs-stat-val {
  display: flex;
  align-items: baseline;
  gap: 5px;
  font-size: 20px;
  font-weight: 700;
  color: var(--fg);
}

.lj-gs-stat-val small {
  font: 600 11px ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--sub);
  margin: 0;
}

/* Blueprint Dossier GlassFolder Shelf with Generous Top Headroom */
.lj-gs-shelf-wrap {
  display: grid;
  gap: 8px;
}

.lj-gs-shelf-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  position: relative;
  z-index: 2;
}

.lj-gs-folder-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  padding-top: 42px;
  padding-bottom: 6px;
  align-items: end;
}

/* 65/35 Desktop Studio Split */
.lj-gs-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  align-items: start;
  padding-bottom: 92px;
}

.lj-gs-workspace.is-forge-wide {
  grid-template-columns: minmax(0, 1fr) !important;
}

@media (min-width: 1120px) {
  .lj-gs-workspace:not(.is-forge-wide) {
    grid-template-columns: minmax(0, 65fr) minmax(320px, 35fr);
  }
}

.lj-gs-main-col {
  min-width: 0;
  display: grid;
  gap: 14px;
}

.lj-gs-sensei-col {
  min-width: 0;
  display: grid;
  gap: 14px;
}

@media (min-width: 1120px) {
  .lj-gs-sensei-col {
    position: sticky;
    top: 14px;
  }
  .lj-gs-sensei-col .living-companion .airi-rail-hero-split {
    flex-direction: column !important;
    align-items: stretch !important;
  }
}

.lj-gs-canvas-card {
  background: var(--lj-surface-1, #0a0a0c) !important;
  border-color: var(--lj-hairline, rgba(255, 255, 255, 0.08)) !important;
}

.lj-gs-subpanel {
  padding: 13px 15px;
  border-radius: 14px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-gs-rule-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 12px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--mint, #38bdf8);
  font-size: 13.5px;
  color: var(--fg);
}

.lj-gs-tile {
  background: var(--lj-surface-2, #111114) !important;
  border-color: var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

/* Interactive SOV X-Ray Controls & Blocks */
.lj-gs-sov-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lj-gs-verb-lock {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  font: 700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  background: rgba(251, 146, 60, 0.16);
  border: 1px solid rgba(251, 146, 60, 0.45);
  color: #fdba74;
}

.lj-screen .lj-gs-root button.lj-gs-order-slot {
  position: relative;
  display: grid;
  justify-items: start;
  align-content: start;
  text-align: left;
  gap: 5px;
  padding: 13px 14px;
  border-radius: 14px;
  background: var(--lj-surface-2, #111114);
  border: 1.5px solid color-mix(in srgb, var(--slot-color, #38bdf8) 42%, rgba(255, 255, 255, 0.08));
  transition: transform 0.22s ease, border-color 0.22s ease, opacity 0.25s ease, box-shadow 0.22s ease;
}

.lj-screen .lj-gs-root button.lj-gs-order-slot:hover {
  transform: translateY(-2px);
  border-color: var(--slot-color, #38bdf8);
}

.lj-screen .lj-gs-root button.lj-gs-order-slot.is-selected {
  border-color: var(--slot-color, #38bdf8);
  background: color-mix(in srgb, var(--slot-color, #38bdf8) 10%, var(--lj-surface-2, #111114));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--slot-color, #38bdf8) 40%, transparent);
}

.lj-screen .lj-gs-root button.lj-gs-order-slot.is-hidden-step {
  opacity: 0.22;
  transform: translateY(6px) scale(0.97);
}

.lj-screen .lj-gs-root button.lj-gs-order-slot.is-active-step {
  transform: translateY(-3px) scale(1.015);
  border-color: var(--slot-color, #38bdf8);
}

.lj-gs-slot-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.lj-gs-slot-idx {
  font: 700 10px ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--sub);
  opacity: 0.85;
}

/* Particle Glue X-Ray Inspector */
.lj-gs-xray-strip {
  display: grid;
  gap: 10px;
  padding: 13px 15px;
  border-radius: 14px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
}

.lj-gs-xray-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lj-gs-glue-equation {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lj-gs-glue-core {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 10px;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
  font-size: 16px;
  font-weight: 700;
  color: var(--fg);
}

.lj-gs-glue-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 700;
  background: color-mix(in srgb, var(--slot-color, #38bdf8) 16%, var(--lj-surface-3, #17171b));
  border: 1px solid color-mix(in srgb, var(--slot-color, #38bdf8) 55%, transparent);
  color: var(--slot-color, #7dd3fc);
}

.lj-gs-lex-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 9px;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
  color: var(--fg);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.lj-gs-register-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 12px;
  background: var(--lj-surface-3, #17171b);
  border: 1px solid var(--lj-hairline-strong, rgba(255, 255, 255, 0.14));
}

/* Conjugation 6-Form Interactive Matrix */
.lj-gs-conj-matrix {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 9px;
}

.lj-screen .lj-gs-root button.lj-gs-conj-row {
  display: grid;
  justify-items: stretch;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 12px;
  text-align: left;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-screen .lj-gs-root button.lj-gs-conj-row[aria-pressed="true"] {
  border-color: var(--mint, #38bdf8);
  background: color-mix(in srgb, var(--mint, #38bdf8) 10%, var(--lj-surface-2, #111114));
}

.lj-gs-conj-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font: 600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--sub);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.lj-gs-conj-row-form {
  font-size: 19px;
  font-weight: 700;
  color: var(--fg);
}

.lj-gs-conj-row-form em {
  font-style: normal;
  color: var(--mint, #7dd3fc);
}

.lj-gs-conj-row-meta {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--sub);
}

/* Traps Card in Right Rail */
.lj-gs-traps-card {
  display: grid;
  gap: 8px;
  padding: 13px 15px;
  border-radius: 16px;
  background: var(--lj-surface-1, #0a0a0c);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-gs-trap-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid rgba(251, 191, 36, 0.25);
}

/* Particle Split inside 65% canvas */
.lj-gs-particle-grid {
  display: grid;
  grid-template-columns: minmax(190px, 230px) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.lj-gs-particle-rail {
  display: grid;
  gap: 6px;
  max-height: 560px;
  overflow-y: auto;
  padding-right: 4px;
}

.lj-gs-sensei-fallback {
  display: grid;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--lj-surface-2, #111114);
  border: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

.lj-gs-sensei-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--lj-hairline, rgba(255, 255, 255, 0.08));
}

@media (max-width: 1180px) {
  .lj-gs-folder-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding-top: 72px;
  }
}

@media (max-width: 780px) {
  .lj-gs-telemetry-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .lj-gs-particle-grid {
    grid-template-columns: 1fr;
  }
  .lj-gs-particle-rail {
    max-height: 220px;
  }
}

@media (max-width: 560px) {
  .lj-gs-folder-grid {
    grid-template-columns: 1fr;
  }
}

/* Light Mode Legibility */
[data-theme="light"] .lj-gs-hero,
[data-theme="light"] .lj-gs-canvas-card,
[data-theme="light"] .lj-gs-traps-card {
  background: #ffffff !important;
  border-color: rgba(19, 40, 62, 0.14) !important;
}

[data-theme="light"] .lj-gs-stat-tile,
[data-theme="light"] .lj-gs-subpanel,
[data-theme="light"] .lj-gs-rule-banner,
[data-theme="light"] .lj-gs-xray-strip,
[data-theme="light"] .lj-gs-tile,
[data-theme="light"] .lj-gs-trap-row,
[data-theme="light"] .lj-gs-sensei-fallback,
[data-theme="light"] .lj-screen .lj-gs-root button.lj-gs-order-slot,
[data-theme="light"] .lj-screen .lj-gs-root button.lj-gs-conj-row {
  background: #f8fafc !important;
  border-color: rgba(19, 40, 62, 0.14);
}

[data-theme="light"] .lj-gs-glue-core,
[data-theme="light"] .lj-gs-lex-chip,
[data-theme="light"] .lj-gs-register-banner {
  background: #ffffff;
  border-color: rgba(19, 40, 62, 0.16);
  color: #0f172a;
}

[data-theme="light"] .lj-gs-verb-lock {
  background: rgba(234, 88, 12, 0.12);
  border-color: rgba(234, 88, 12, 0.35);
  color: #9a3412;
}

[data-theme="light"] .lj-gs-conj-row-form em {
  color: #0284c7;
}
`;

export function LivingGrammarStudio({
  initialTab = 'order',
  onStartFirstLesson,
  onLaunchRoute,
  onOpenExtractedArena,
  onActivityChange,
  recommendedTitle,
  recommendedRoute,
  save,
  update,
}: {
  initialTab?: GrammarStudioTab;
  onStartFirstLesson?: () => void;
  onLaunchRoute?: (routeId: string) => void;
  onOpenExtractedArena?: (
    arena: 'conjugation_arena' | 'sentence_forge' | 'particle_arena' | 'sense_arena'
  ) => void;
  onActivityChange?: (active: boolean) => void;
  recommendedTitle?: string;
  recommendedRoute?: { id: string; title: string };
  save?: PlayerSaveData;
  update?: Dispatch<SetStateAction<PlayerSaveData>>;
}) {
  const [tab, setTab] = useState<GrammarStudioTab>(initialTab);
  const [showDossiers, setShowDossiers] = useState(true);
  const [senseiCue, setSenseiCue] = useState<GrammarSenseiCue>(() =>
    defaultCueForTab(initialTab)
  );
  const [senseiSeed, setSenseiSeed] = useState(0);
  const previousInitialTab = useRef(initialTab);

  useEffect(() => {
    if (previousInitialTab.current === initialTab) return;
    previousInitialTab.current = initialTab;
    setTab(initialTab);
    setSenseiCue(defaultCueForTab(initialTab));
  }, [initialTab]);

  // SOV Order Lab state
  const [orderIdx, setOrderIdx] = useState(0);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [useAltOrder, setUseAltOrder] = useState(false);
  const [showRegisterPair, setShowRegisterPair] = useState(false);
  const [hideRoles, setHideRoles] = useState(false);
  const [revealedRoles, setRevealedRoles] = useState<Record<number, boolean>>({});
  const [buildStepCount, setBuildStepCount] = useState<number | null>(null);
  const buildTimerRef = useRef<number | null>(null);

  // Particle Compass state
  const [particleIdx, setParticleIdx] = useState(0);
  const [pickedQuiz, setPickedQuiz] = useState<Record<string, string>>({});

  // Conjugation Lab state
  const [conjCategory, setConjCategory] = useState<ConjCategory>('All');
  const [conjId, setConjId] = useState<string>(CONJUGATION_DRILLS[0].id);
  const [conjForm, setConjForm] = useState<ConjFormKey>('polite');
  const [forgeInitialView, setForgeInitialView] = useState<ForgeViewTab>('analyzer');
  const [forgeInitialWord, setForgeInitialWord] = useState<string | undefined>(undefined);

  // Build Sandbox state
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [placed, setPlaced] = useState<string[]>([]);
  const [puzzleStatus, setPuzzleStatus] = useState<'idle' | 'pass' | 'miss'>('idle');
  const [showSandboxHint, setShowSandboxHint] = useState(false);
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);
  useEffect(() => {
    onActivityChange?.(tab === 'sandbox' && placed.length > 0 && puzzleStatus !== 'pass');
    return () => onActivityChange?.(false);
  }, [onActivityChange, placed.length, puzzleStatus, tab]);

  // Real save mastery telemetry
  const savedQuizzes = save?.living?.grammar?.quizzes ?? {};
  const savedPuzzles = save?.living?.grammar?.puzzles ?? {};
  const solvedQuizCount = PARTICLE_LESSONS.filter((p) => Boolean(savedQuizzes[p.particle])).length;
  const solvedPuzzleCount = SANDBOX_PUZZLES.filter((p) => Boolean(savedPuzzles[p.id])).length;
  const totalContrastPairs = useMemo(
    () => PARTICLE_VERB_CONTRASTS.reduce((sum, g) => sum + g.pairs.length, 0),
    []
  );
  const solvedContrastCount = useMemo(
    () =>
      PARTICLE_VERB_CONTRASTS.reduce(
        (sum, g) => sum + g.pairs.filter((p) => Boolean(savedQuizzes[`pvc:${p.id}`])).length,
        0
      ),
    [savedQuizzes]
  );

  const quizPct = Math.round((solvedQuizCount / Math.max(1, PARTICLE_LESSONS.length)) * 100);
  const sandboxPct = Math.round((solvedPuzzleCount / Math.max(1, SANDBOX_PUZZLES.length)) * 100);
  const contrastPct = Math.round((solvedContrastCount / Math.max(1, totalContrastPairs)) * 100);
  const coreCombinedPct = Math.round(
    ((solvedQuizCount + solvedPuzzleCount) /
      Math.max(1, PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length)) *
      100
  );
  const fullStudioPct = Math.round(
    ((solvedQuizCount + solvedPuzzleCount + solvedContrastCount) /
      Math.max(1, PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length + totalContrastPairs)) *
      100
  );

  const activeTraps = useMemo(
    () => (save ? getTopGrammarWeaknesses(save, 3) : []),
    [save]
  );

  // Real 12-class grammatical allocation from save.living.learnedWords (or curated studio tokens if empty)
  const grammarAllocation = useMemo<{
    entries: GrammarAllocationEntry[];
    fromSave: boolean;
  }>(() => {
    const counts = new Map<KumiCategory, number>();
    for (const cat of KUMI_CATEGORY_ORDER) counts.set(cat, 0);

    const learnedKeys = Object.keys(save?.living?.learnedWords ?? {});
    if (learnedKeys.length > 0) {
      for (const word of learnedKeys) {
        const cat = classifyKumiCategory(word);
        counts.set(cat, (counts.get(cat) ?? 0) + 1);
      }
      return {
        fromSave: true,
        entries: KUMI_CATEGORY_ORDER.map((category) => ({
          category,
          count: counts.get(category) ?? 0,
        })),
      };
    }

    // Honest studio blueprint distribution when the player has 0 learnedWords logged yet
    for (const ex of ORDER_BLUEPRINT_EXAMPLES) {
      for (const tok of ex.tokens) {
        const cat = classifyKumiCategory(tok.coreWord || tok.text, tok.note, tok.role);
        counts.set(cat, (counts.get(cat) ?? 0) + 1);
      }
    }
    return {
      fromSave: false,
      entries: KUMI_CATEGORY_ORDER.map((category) => ({
        category,
        count: counts.get(category) ?? 0,
      })),
    };
  }, [save?.living?.learnedWords]);

  const filteredConjs =
    conjCategory === 'All'
      ? CONJUGATION_DRILLS
      : CONJUGATION_DRILLS.filter((c) => c.kind === conjCategory);
  const activeOrder = ORDER_BLUEPRINT_EXAMPLES[orderIdx];
  const activeParticle = PARTICLE_LESSONS[particleIdx];
  const activeConj =
    filteredConjs.find((c) => c.id === conjId) ?? filteredConjs[0] ?? CONJUGATION_DRILLS[0];
  const activeConjForm = activeConj.forms[conjForm];
  const activePuzzle = SANDBOX_PUZZLES[puzzleIdx];
  const particleQuizPick = pickedQuiz[activeParticle.particle];

  // Clear build animation timer safely
  useEffect(() => {
    return () => {
      if (buildTimerRef.current !== null) {
        window.clearInterval(buildTimerRef.current);
        buildTimerRef.current = null;
      }
    };
  }, []);

  function stopBuildAnimation() {
    if (buildTimerRef.current !== null) {
      window.clearInterval(buildTimerRef.current);
      buildTimerRef.current = null;
    }
    setBuildStepCount(null);
  }

  function pushSensei(cue: GrammarSenseiCue) {
    setSenseiCue(cue);
    setSenseiSeed((s) => s + 1);
  }

  function switchTab(nextTab: GrammarStudioTab, customCue?: GrammarSenseiCue) {
    stopBuildAnimation();
    setTab(nextTab);
    pushSensei(customCue ?? defaultCueForTab(nextTab));
  }

  function selectOrderExample(nextIdx: number) {
    stopBuildAnimation();
    const ex = ORDER_BLUEPRINT_EXAMPLES[nextIdx];
    setOrderIdx(nextIdx);
    setSelectedSlotIdx(0);
    setUseAltOrder(false);
    setShowRegisterPair(false);
    setRevealedRoles({});
    speakJp(ex.jpFull);
    pushSensei({
      jpLead: ex.jpFull,
      enBody: `"${ex.en}" Literal flow: ${ex.literal}. Click any block to inspect its particle glue and pitch accent.`,
      badge: 'SOV Blueprint',
      state: 'guide',
      speakJp: ex.jpFull,
    });
  }

  function triggerStepBuild() {
    stopBuildAnimation();
    const total = displayedOrderTokens.length;
    setBuildStepCount(1);
    playSound('uiClick');
    const firstTok = displayedOrderTokens[0];
    if (firstTok) speakJp(firstTok.reading || firstTok.text);

    let step = 1;
    buildTimerRef.current = window.setInterval(() => {
      step += 1;
      if (step <= total) {
        setBuildStepCount(step);
        setSelectedSlotIdx(step - 1);
        const tok = displayedOrderTokens[step - 1];
        if (tok) speakJp(tok.reading || tok.text);
      } else {
        stopBuildAnimation();
        const sentence =
          useAltOrder && activeOrder.altOrder ? activeOrder.altOrder.jpFull : activeOrder.jpFull;
        speakJp(sentence);
        pushSensei({
          jpLead: sentence,
          enBody: `Full sentence assembled! Notice how each slot snaps into place and the verb locks the meaning at the very end.`,
          badge: 'Step Build Complete',
          state: 'match',
          speakJp: sentence,
        });
      }
    }, 620);
  }

  const displayedOrderTokens = useMemo(() => {
    if (useAltOrder && activeOrder.altOrder) {
      return activeOrder.altOrder.indices.map((i) => activeOrder.tokens[i]).filter(Boolean);
    }
    return activeOrder.tokens;
  }, [activeOrder, useAltOrder]);

  const activeOrderJp =
    useAltOrder && activeOrder.altOrder ? activeOrder.altOrder.jpFull : activeOrder.jpFull;
  const activeOrderLiteral =
    useAltOrder && activeOrder.altOrder ? activeOrder.altOrder.literal : activeOrder.literal;
  const inspectedSlot =
    displayedOrderTokens[selectedSlotIdx] ?? displayedOrderTokens[0] ?? activeOrder.tokens[0];

  function resetPuzzle(nextIdx: number) {
    setPuzzleIdx(nextIdx);
    setPlaced([]);
    setPuzzleStatus('idle');
    setShowSandboxHint(false);
    const nextP = SANDBOX_PUZZLES[nextIdx];
    if (nextP) {
      pushSensei({
        jpLead: `パズル${nextIdx + 1}に挑戦しよう。`,
        enBody: `Build "${nextP.en}" in natural Japanese order. Remember: particles attach behind nouns and the verb lands last.`,
        badge: `Sandbox ${nextIdx + 1}/${SANDBOX_PUZZLES.length}`,
        state: 'guide',
      });
    }
  }

  function checkPuzzle() {
    const ok =
      placed.length === activePuzzle.correctOrder.length &&
      placed.every((t, i) => t === activePuzzle.correctOrder[i]);
    setPuzzleStatus(ok ? 'pass' : 'miss');
    playSound(ok ? 'correct' : 'wrong');
    if (ok) {
      speakJp(activePuzzle.fullJp);
      pushSensei({
        jpLead: `${activePuzzle.fullJp}。完璧だよ。`,
        enBody: `Exact Japanese order! ${activePuzzle.explanation}`,
        badge: 'Sandbox Cleared',
        state: 'match',
        speakJp: activePuzzle.fullJp,
      });
      if (update) {
        update((prev) => {
          const res = recordGrammarPractice(prev, {
            kind: 'puzzle',
            id: activePuzzle.id,
            trapTag: activePuzzle.trapTag,
          });
          if (res.xpAwarded > 0 || res.cooledTrapLabel) {
            setRewardBanner(
              [
                res.xpAwarded > 0 ? 'Pattern verified' : null,
                res.cooledTrapLabel ? `Trap cooled: ${res.cooledTrapLabel}` : null,
              ]
                .filter(Boolean)
                .join(' · ')
            );
          }
          return res.save;
        });
      }
    } else {
      speakAiriVoice('惜しいね。並び順をもう一度見てみよう。', {
        emotion: 'normal',
        voisonaPresetId: 'calm_miss',
        force: true,
      });
      pushSensei({
        jpLead: '惜しいね。語順をもう一度見てみよう。',
        enBody: `Check the verb/ending position first. ${activePuzzle.goalHint}`,
        badge: 'Adjust Order',
        state: 'correct',
      });
    }
  }

  function launchPracticeRoute(routeId?: string) {
    if (routeId && onLaunchRoute) {
      onLaunchRoute(routeId);
      return;
    }
    if (onStartFirstLesson) {
      onStartFirstLesson();
    }
  }

  function jumpToTrapFix(trapTag: string) {
    const pIdx = PARTICLE_LESSONS.findIndex((p) => p.trapTag === trapTag);
    if (pIdx >= 0) {
      setParticleIdx(pIdx);
      switchTab('particles', {
        jpLead: `${PARTICLE_LESSONS[pIdx].particle}を確認しよう。`,
        enBody: `Cooling your active trap: ${PARTICLE_LESSONS[pIdx].coreSense}. Solve the Quick Check below to cool it!`,
        badge: 'Trap Recovery',
        state: 'study',
        speakJp: PARTICLE_LESSONS[pIdx].examples[0]?.jp,
      });
      return;
    }
    const sbIdx = SANDBOX_PUZZLES.findIndex((p) => p.trapTag === trapTag);
    if (sbIdx >= 0) {
      setPuzzleIdx(sbIdx);
      setPlaced([]);
      setPuzzleStatus('idle');
      switchTab('sandbox');
    }
  }

  const labTabItems: ReadonlyArray<SegmentedPillTabItem<GrammarStudioTab>> = useMemo(() => {
    const referenceTabs: SegmentedPillTabItem<GrammarStudioTab>[] = [
      {
        id: 'order',
        label: 'Word Order (SOV)',
        icon: <Compass size={14} />,
        badge: ORDER_BLUEPRINT_EXAMPLES.length,
        testId: 'grammar-tab-order',
      },
      {
        id: 'particles',
        label: 'Particle Reference',
        icon: <Sparkles size={14} />,
        badge: `${solvedQuizCount}/${PARTICLE_LESSONS.length}`,
        testId: 'grammar-tab-particles',
      },
      {
        id: 'blocks',
        label: 'Nouns, Adj & Verbs',
        icon: <Layers size={14} />,
        badge: WORD_CLASS_BLOCKS.length,
        testId: 'grammar-tab-blocks',
      },
      {
        id: 'conjugation',
        label: 'Conjugation Reference',
        icon: <Sliders size={14} />,
        badge: CONJUGATION_DRILLS.length,
        testId: 'grammar-tab-conjugation',
      },
    ];
    if (onOpenExtractedArena) {
      // Standalone practice arenas replace redundant buried gameplay tabs
      return referenceTabs;
    }
    return [
      referenceTabs[0],
      {
        id: 'contrast',
        label: 'Particle × Verb',
        icon: <Sparkles size={14} />,
        badge: `${solvedContrastCount}/${totalContrastPairs}`,
        testId: 'grammar-tab-contrast',
      },
      referenceTabs[1],
      referenceTabs[2],
      referenceTabs[3],
      {
        id: 'forge',
        label: 'Conjugation Forge',
        icon: <Sparkles size={14} />,
        badge: 'New',
        testId: 'grammar-tab-forge',
      },
      {
        id: 'sandbox',
        label: 'Build Sandbox',
        icon: <Puzzle size={14} />,
        badge: `${solvedPuzzleCount}/${SANDBOX_PUZZLES.length}`,
        testId: 'grammar-tab-sandbox',
      },
    ];
  }, [onOpenExtractedArena, solvedContrastCount, totalContrastPairs, solvedQuizCount, solvedPuzzleCount]);

  // Blueprint GlassFolder dossiers
  const blueprintDossiers: Array<{
    id: string;
    label: string;
    kicker: string;
    meta: string;
    badge: string;
    progress: number;
    accentColor: string;
    art: 'aurora' | 'ember' | 'dusk' | 'verdant';
    seed: number;
    targetTab: GrammarStudioTab;
    files: FolderFile[];
  }> = useMemo(
    () => [
      {
        id: 'sov',
        label: 'SOV Blueprint',
        kicker: 'SYNTAX',
        meta: `${ORDER_BLUEPRINT_EXAMPLES.length} X-ray sentences`,
        badge: 'Verb-Final',
        progress: 100,
        accentColor: '#38bdf8',
        art: 'aurora',
        seed: 101,
        targetTab: 'order',
        files: [
          { id: 'ord_exist', name: 'Verb-Final Lock', jp: '今、駅にいる', meta: 'SOV', status: 'done' },
          { id: 'ord_wait', name: 'Clause Reorder', jp: '駅前で三時に待つ', meta: 'Flip', status: 'active' },
          { id: 'ord_keigo', name: 'Register Shift', jp: '資料を拝見しました', meta: 'Keigo', status: 'new' },
        ],
      },
      {
        id: 'particle_engine',
        label: 'Particle Engine',
        kicker: 'GLUE',
        meta: `${solvedQuizCount}/${PARTICLE_LESSONS.length} quizzes · ${solvedContrastCount}/${totalContrastPairs} contrasts`,
        badge: `${Math.round(((solvedQuizCount + solvedContrastCount) / (PARTICLE_LESSONS.length + totalContrastPairs)) * 100)}%`,
        progress: Math.round(
          ((solvedQuizCount + solvedContrastCount) /
            Math.max(1, PARTICLE_LESSONS.length + totalContrastPairs)) *
            100
        ),
        accentColor: '#f59e0b',
        art: 'ember',
        seed: 204,
        targetTab: 'contrast',
        files: [
          {
            id: 'contrast',
            name: 'に vs で Contrast',
            jp: '駅にいる / 駅で待つ',
            meta: `${solvedContrastCount}/${totalContrastPairs}`,
            status: solvedContrastCount === totalContrastPairs ? 'done' : 'active',
          },
          {
            id: 'particles',
            name: 'Particle Compass',
            jp: 'は・が・を・に・で',
            meta: `${solvedQuizCount}/${PARTICLE_LESSONS.length}`,
            status: solvedQuizCount === PARTICLE_LESSONS.length ? 'done' : 'active',
          },
          { id: 'blocks', name: 'Word Classes', jp: '名詞・形容詞・動詞', meta: '5 blocks', status: 'done' },
        ],
      },
      {
        id: 'conjugation',
        label: 'Conjugation Matrix',
        kicker: 'MORPHOLOGY',
        meta: `${CONJUGATION_DRILLS.length} stems × 6 live forms`,
        badge: 'Stem + Tail',
        progress: 100,
        accentColor: '#a78bfa',
        art: 'dusk',
        seed: 309,
        targetTab: 'conjugation',
        files: [
          { id: 'Godan Verb', name: 'Godan Verbs', jp: '待つ → 待ちます', meta: '五段', status: 'active' },
          { id: 'Ichidan Verb', name: 'Ichidan Verbs', jp: '食べる → 食べます', meta: '一段', status: 'done' },
          { id: 'い-Adjective', name: 'い & な Adjectives', jp: '冷たい / 静かな', meta: '形容詞', status: 'new' },
        ],
      },
      {
        id: 'sandboxes',
        label: 'Live Sandboxes',
        kicker: 'FORGE',
        meta: `${solvedPuzzleCount}/${SANDBOX_PUZZLES.length} sentences forged`,
        badge: `${sandboxPct}%`,
        progress: sandboxPct,
        accentColor: '#34d399',
        art: 'verdant',
        seed: 417,
        targetTab: 'sandbox',
        files: [
          {
            id: 'sb_1',
            name: 'Core SOV Forge',
            jp: '今図書館にいる',
            meta: savedPuzzles['sb_1'] ? '✓' : '#1',
            status: savedPuzzles['sb_1'] ? 'done' : 'active',
          },
          {
            id: 'sb_9',
            name: 'Nuance Traps',
            jp: '現金しか使えません',
            meta: savedPuzzles['sb_9'] ? '✓' : '#9',
            status: savedPuzzles['sb_9'] ? 'done' : 'new',
          },
          {
            id: 'sb_16',
            name: 'Business Keigo',
            jp: '資料を拝見しました',
            meta: savedPuzzles['sb_16'] ? '✓' : '#16',
            status: savedPuzzles['sb_16'] ? 'done' : 'new',
          },
        ],
      },
    ],
    [solvedQuizCount, solvedContrastCount, totalContrastPairs, solvedPuzzleCount, sandboxPct, savedPuzzles]
  );

  const primaryLessonLabel = recommendedRoute?.title ?? recommendedTitle;

  return (
    <div className="lj-grammar-studio lj-gs-root" data-testid="living-grammar-studio">
      <style>{STUDIO_SCOPED_CSS}</style>

      {/* Pitch-Black Obsidian Studio Header + Live Mastery Flux Bar + Odometer Telemetry */}
      <section className="lj-gs-hero">
        <div className="lj-gs-hero-top">
          <div className="lj-gs-hero-copy">
            <span className="lj-kicker">Sentence Architecture · 文の組み立て</span>
            <h1>Grammar &amp; Sentence Studio</h1>
            <span className="lj-muted">
              Deconstruct how Japanese sentences lock together: interactive SOV clause X-rays,
              particle-verb engines, live stem-tail conjugations, and hands-on sandboxes guided by
              AI.RI.
            </span>
            <div className="lj-inline" style={{ margin: '6px 0 0', gap: 8 }}>
              <span className="lj-pass-pill" data-testid="grammar-progress-pill">
                Quizzes {solvedQuizCount}/{PARTICLE_LESSONS.length} · Sandboxes {solvedPuzzleCount}/
                {SANDBOX_PUZZLES.length}
              </span>
              {rewardBanner && (
                <span className="lj-source-pill lj-source-exact" data-testid="grammar-reward-banner">
                  ✓ {rewardBanner}
                </span>
              )}
            </div>
          </div>

          <div className="lj-inline" style={{ margin: 0, gap: 8 }}>
            <button
              type="button"
              className="lj-mini-btn"
              data-testid="grammar-toggle-dossiers"
              aria-pressed={showDossiers}
              onClick={() => setShowDossiers((v) => !v)}
            >
              <FolderOpen size={14} />
              <span>{showDossiers ? 'Hide Blueprints' : 'Blueprint Dossiers'}</span>
            </button>
            {(onStartFirstLesson || (recommendedRoute && onLaunchRoute)) && (
              <button
                type="button"
                className="lj-primary"
                onClick={() => launchPracticeRoute(recommendedRoute?.id)}
              >
                {primaryLessonLabel
                  ? `Practice: ${primaryLessonLabel}`
                  : 'Practice Recommended Lesson'}{' '}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>

        <ProgressiveFluxBar
          progress={coreCombinedPct}
          size="md"
          tone={coreCombinedPct === 100 ? 'emerald' : 'flux'}
          label="Studio Architecture Mastery"
          sublabel={`Quizzes ${solvedQuizCount}/${PARTICLE_LESSONS.length} · Sandboxes ${solvedPuzzleCount}/${SANDBOX_PUZZLES.length} (${coreCombinedPct}%)`}
          data-testid="grammar-mastery-flux"
        />

        <div className="lj-gs-telemetry-row" data-testid="grammar-telemetry-strip">
          <div className="lj-gs-stat-tile">
            <span className="lj-gs-stat-kicker">Particle Quizzes</span>
            <div className="lj-gs-stat-val">
              <OdometerCounter value={solvedQuizCount} />
              <small>/ {PARTICLE_LESSONS.length}</small>
            </div>
          </div>
          <div className="lj-gs-stat-tile">
            <span className="lj-gs-stat-kicker">Build Sandboxes</span>
            <div className="lj-gs-stat-val">
              <OdometerCounter value={solvedPuzzleCount} />
              <small>/ {SANDBOX_PUZZLES.length}</small>
            </div>
          </div>
          <div className="lj-gs-stat-tile">
            <span className="lj-gs-stat-kicker">Verb Contrasts</span>
            <div className="lj-gs-stat-val">
              <OdometerCounter value={solvedContrastCount} />
              <small>/ {totalContrastPairs}</small>
            </div>
          </div>
          <div className="lj-gs-stat-tile">
            <span className="lj-gs-stat-kicker">Combined Mastery</span>
            <div className="lj-gs-stat-val">
              <OdometerCounter value={fullStudioPct} suffix="%" />
              <small>{activeTraps.length === 0 ? 'Traps clear' : `${activeTraps.length} active traps`}</small>
            </div>
          </div>
        </div>
      </section>

      {/* Grammar Blueprint Dossiers Shelf (Smoked Dark Obsidian GlassFolderCards) */}
      {showDossiers && (
        <section className="lj-gs-shelf-wrap" data-testid="grammar-blueprint-shelf">
          <div className="lj-gs-shelf-head">
            <span className="lj-kicker">
              Grammar Blueprint Dossiers · Hover to Fan Cards, Click to Launch Lab
            </span>
          </div>
          <div className="lj-gs-folder-grid">
            {blueprintDossiers.map((dossier) => {
              const isActive =
                tab === dossier.targetTab ||
                (dossier.id === 'particle_engine' && (tab === 'particles' || tab === 'blocks'));
              return (
                <GlassFolderCard
                  key={dossier.id}
                  label={dossier.label}
                  kicker={dossier.kicker}
                  meta={dossier.meta}
                  badge={dossier.badge}
                  progress={dossier.progress}
                  accentColor={dossier.accentColor}
                  active={isActive}
                  tone="dark"
                  adaptTheme
                  art={dossier.art}
                  seed={dossier.seed}
                  files={dossier.files}
                  maxWidth={270}
                  data-testid={`grammar-dossier-${dossier.id}`}
                  onPrimaryClick={() => {
                    playSound('uiClick');
                    switchTab(dossier.targetTab);
                  }}
                  onFileSelect={(file) => {
                    playSound('uiClick');
                    if (dossier.id === 'sov') {
                      const idx = ORDER_BLUEPRINT_EXAMPLES.findIndex((e) => e.id === file.id);
                      switchTab('order');
                      if (idx >= 0) selectOrderExample(idx);
                    } else if (dossier.id === 'particle_engine') {
                      if (file.id === 'particles') switchTab('particles');
                      else if (file.id === 'blocks') switchTab('blocks');
                      else switchTab('contrast');
                    } else if (dossier.id === 'conjugation') {
                      if (
                        file.id === 'Godan Verb' ||
                        file.id === 'Ichidan Verb' ||
                        file.id === 'い-Adjective'
                      ) {
                        setConjCategory(file.id);
                        const first = CONJUGATION_DRILLS.find((c) => c.kind === file.id);
                        if (first) setConjId(first.id);
                      }
                      switchTab('conjugation');
                    } else if (dossier.id === 'sandboxes') {
                      const sbIdx = SANDBOX_PUZZLES.findIndex((p) => p.id === file.id);
                      switchTab('sandbox');
                      if (sbIdx >= 0) resetPuzzle(sbIdx);
                    }
                  }}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Standalone Extracted Practice Arenas Launcher (Point 08 Compartmentalization) */}
      {onOpenExtractedArena && (
        <div
          data-testid="grammar-extracted-arenas-bar"
          className="rounded-[14px] border border-white/[0.09] bg-[#0a0c12]/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="space-y-0.5">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9aa5ba]">
              Reference Studio · Interactive Practice Lives in Dedicated Arenas
            </div>
            <div className="text-xs text-[#cbd5e1]">
              Inspect blueprints and conjugation tables below, or launch a full adaptive scored game:
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'conjugation_arena' as const, label: 'Conjugation Forge ↗', testId: 'grammar-launch-conjugation' },
                { id: 'sentence_forge' as const, label: 'Sentence Forge ↗', testId: 'grammar-launch-sentence' },
                { id: 'particle_arena' as const, label: 'Particle Arena ↗', testId: 'grammar-launch-particle' },
                { id: 'sense_arena' as const, label: 'Sense Drill ↗', testId: 'grammar-launch-sense' },
              ]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                data-testid={btn.testId}
                onClick={() => {
                  playSound('stageSelect');
                  onOpenExtractedArena(btn.id);
                }}
                className="px-3 py-1.5 rounded-[9px] border border-white/[0.11] bg-white/[0.04] hover:bg-white/[0.10] text-xs font-semibold text-white cursor-pointer"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reference Switcher via SegmentedPillTabs */}
      <SegmentedPillTabs
        items={labTabItems}
        value={labTabItems.some((item) => item.id === tab) ? tab : 'order'}
        onChange={(nextTab) => {
          playSound('uiClick');
          switchTab(nextTab);
        }}
        ariaLabel="Grammar reference modules"
        variant="glass"
        data-testid="grammar-lab-tabs"
      />

      {/* 65/35 Desktop Studio Workspace (Expands to full width on Conjugation Forge for wide tables!) */}
      <div className={`lj-gs-workspace${tab === 'forge' ? ' is-forge-wide' : ''}`}>
        <div className="lj-gs-main-col">
          {/* LAB 2: PARTICLE x VERB LAB */}
          {tab === 'contrast' && (
            <LivingParticleVerbTrainer
              save={save}
              update={update}
              onReward={(msg) => setRewardBanner(msg)}
              onSenseiCue={(cue) => pushSensei(cue)}
            />
          )}

          {/* LAB 1: INTERACTIVE WORD ORDER (SOV) X-RAY STAGE */}
          {tab === 'order' && (
            <SpotlightGlowCard
              glowColor="blue"
              intensity="subtle"
              padding="md"
              className="lj-gs-canvas-card"
              data-testid="grammar-order-stage"
            >
              <div className="lj-grammar-card">
                <div className="lj-gs-rule-banner">
                  <span>
                    <strong>Core Word-Order Pattern:</strong> In standard Japanese clauses, the
                    main verb or predicate lands at the end (casual speech occasionally inverts for
                    emphasis), and most phrases carry a particle behind them.
                  </span>
                  <span className="lj-gs-verb-lock">
                    <Lock size={10} /> Verb-Final Engine
                  </span>
                </div>

                {/* Slot Role Legend */}
                <div className="lj-slot-legend">
                  {(['time', 'topic', 'place', 'object', 'adj', 'verb', 'end'] as const).map(
                    (r) => (
                      <span
                        key={r}
                        className="lj-slot-badge"
                        style={{ '--slot-color': SLOT_ROLE_META[r].color } as CSSProperties}
                      >
                        <b>{SLOT_ROLE_META[r].label}</b>
                        <em lang="ja">{SLOT_ROLE_META[r].jp}</em>
                      </span>
                    )
                  )}
                </div>

                {/* 10 Curated Example Switcher */}
                <div className="lj-inline" style={{ margin: 0, gap: 6 }}>
                  {ORDER_BLUEPRINT_EXAMPLES.map((ex, i) => (
                    <button
                      key={ex.id}
                      type="button"
                      aria-pressed={orderIdx === i}
                      data-testid={`sov-example-${i}`}
                      onClick={() => selectOrderExample(i)}
                    >
                      {i + 1}.{' '}
                      {(() => {
                        const lbl = ex.en
                          .replace(/\.$/, '')
                          .replace(/^I’m /, '')
                          .replace(/^I’ll /, '');
                        return lbl.charAt(0).toUpperCase() + lbl.slice(1);
                      })()}
                    </button>
                  ))}
                </div>

                {/* Active SOV X-Ray Stage */}
                <div className="lj-order-stage">
                  <div className="lj-order-head">
                    <div>
                      <span className="lj-native-label">
                        Natural English {activeOrder.register ? `· ${activeOrder.register}` : ''}
                      </span>
                      <h2>{activeOrder.en}</h2>
                      <small className="lj-muted">
                        Literal Japanese flow: {activeOrderLiteral}
                      </small>
                    </div>
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-audio"
                      onClick={() => speakJp(activeOrderJp)}
                    >
                      <Volume2 size={17} /> <span>Hear full sentence</span>
                    </button>
                  </div>

                  {/* Interactive X-Ray Controls Bar */}
                  <div className="lj-gs-sov-controls">
                    {activeOrder.altOrder && (
                      <button
                        type="button"
                        className="lj-mini-btn"
                        data-testid="sov-alt-order-toggle"
                        aria-pressed={useAltOrder}
                        onClick={() => {
                          stopBuildAnimation();
                          const next = !useAltOrder;
                          setUseAltOrder(next);
                          setSelectedSlotIdx(0);
                          playSound('uiClick');
                          const nextJp = next ? activeOrder.altOrder!.jpFull : activeOrder.jpFull;
                          speakJp(nextJp);
                          pushSensei({
                            jpLead: nextJp,
                            enBody: next
                              ? activeOrder.altOrder!.note
                              : `Back to default flow (${activeOrder.jpFull}). Notice both orders stay grammatical because particles travel with their nouns.`,
                            badge: next ? 'Alternate Valid Order' : 'Default Order',
                            state: 'review',
                            speakJp: nextJp,
                          });
                        }}
                      >
                        <ArrowLeftRight size={13} />
                        <span>{useAltOrder ? 'Restore Default Order' : 'Flip Clauses (Valid Alt)'}</span>
                      </button>
                    )}

                    {activeOrder.registerPair && (
                      <button
                        type="button"
                        className="lj-mini-btn"
                        data-testid="sov-register-toggle"
                        aria-pressed={showRegisterPair}
                        onClick={() => {
                          const next = !showRegisterPair;
                          setShowRegisterPair(next);
                          playSound('uiClick');
                          if (next && activeOrder.registerPair) {
                            speakJp(activeOrder.registerPair.reading);
                            pushSensei({
                              jpLead: activeOrder.registerPair.jp,
                              enBody: activeOrder.registerPair.note,
                              badge: activeOrder.registerPair.label,
                              state: 'study',
                              speakJp: activeOrder.registerPair.reading,
                            });
                          }
                        }}
                      >
                        <Sparkles size={13} />
                        <span>
                          {showRegisterPair
                            ? `Hide ${activeOrder.registerPair.label}`
                            : `Compare ${activeOrder.registerPair.label}`}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="lj-mini-btn"
                      data-testid="sov-step-build-btn"
                      onClick={triggerStepBuild}
                    >
                      <Play size={13} />
                      <span>{buildStepCount !== null ? 'Building...' : 'Step-by-Step Build'}</span>
                    </button>

                    <button
                      type="button"
                      className="lj-mini-btn"
                      data-testid="sov-self-test-toggle"
                      aria-pressed={hideRoles}
                      onClick={() => {
                        const next = !hideRoles;
                        setHideRoles(next);
                        setRevealedRoles({});
                        pushSensei({
                          jpLead: next ? '役割を隠したよ。当ててみて。' : 'ラベルを戻したよ。',
                          enBody: next
                            ? 'Self-Test active! Try naming each block’s grammatical job before clicking to reveal it.'
                            : 'Role labels restored across all blocks.',
                          badge: next ? 'Self-Test ON' : 'Roles Visible',
                          state: 'guide',
                        });
                      }}
                    >
                      {hideRoles ? <Eye size={13} /> : <EyeOff size={13} />}
                      <span>{hideRoles ? 'Show Roles' : 'Hide Roles (Self-Test)'}</span>
                    </button>
                  </div>

                  {/* Clickable X-Ray Sentence Blocks */}
                  <div className="lj-order-blocks" data-testid="sov-order-blocks">
                    {displayedOrderTokens.map((tok, i) => {
                      const meta = SLOT_ROLE_META[tok.role];
                      const isLast = i === displayedOrderTokens.length - 1;
                      const isSelected = selectedSlotIdx === i;
                      const isHiddenByStep = buildStepCount !== null && i >= buildStepCount;
                      const isActiveStep = buildStepCount !== null && i === buildStepCount - 1;
                      const roleMasked = hideRoles && !revealedRoles[i];

                      return (
                        <button
                          key={`${activeOrder.id}_${tok.text}_${i}`}
                          type="button"
                          data-sfx="custom"
                          data-testid={`sov-block-${i}`}
                          className={`lj-order-slot lj-gs-order-slot${isSelected ? ' is-selected' : ''}${isHiddenByStep ? ' is-hidden-step' : ''}${isActiveStep ? ' is-active-step' : ''}`}
                          style={{ '--slot-color': meta.color } as CSSProperties}
                          onClick={() => {
                            setSelectedSlotIdx(i);
                            if (hideRoles) {
                              setRevealedRoles((prev) => ({ ...prev, [i]: true }));
                            }
                            speakJp(tok.reading || tok.text);
                            pushSensei({
                              jpLead: `${tok.text}（${tok.reading}）`,
                              enBody: tok.particleTag
                                ? `[${meta.label}] Core 「${tok.coreWord ?? tok.text}」 + glue 「${tok.particleTag}」. ${tok.particleNote ?? tok.note}`
                                : `[${meta.label}] ${tok.note}`,
                              badge: `${meta.label} · ${meta.jp}`,
                              state: 'study',
                              speakJp: tok.reading || tok.text,
                            });
                          }}
                        >
                          <div className="lj-gs-slot-top">
                            <span className="lj-order-role">
                              {roleMasked ? 'Tap to reveal' : meta.label}
                            </span>
                            {isLast && (tok.role === 'verb' || tok.role === 'end') ? (
                              <span className="lj-gs-verb-lock">
                                <Lock size={9} /> End Lock
                              </span>
                            ) : (
                              <span className="lj-gs-slot-idx">#{i + 1}</span>
                            )}
                          </div>
                          <strong lang="ja">{tok.text}</strong>
                          <span className="lj-order-reading" lang="ja">
                            {tok.reading}
                          </span>
                          <p>{roleMasked ? 'Click this block to reveal its role & glue breakdown.' : tok.note}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Casual vs Polite Contrast Strip */}
                  {showRegisterPair && activeOrder.registerPair && (
                    <div className="lj-gs-register-banner" data-testid="sov-register-panel">
                      <div>
                        <span className="lj-native-label" style={{ marginBottom: 2 }}>
                          {activeOrder.registerPair.label}
                        </span>
                        <div style={{ fontSize: 19, fontWeight: 700 }} lang="ja">
                          {activeOrder.registerPair.jp}
                        </div>
                        <small className="lj-muted">{activeOrder.registerPair.note}</small>
                      </div>
                      <button
                        type="button"
                        data-sfx="custom"
                        className="lj-audio"
                        onClick={() => speakJp(activeOrder.registerPair!.reading)}
                      >
                        <Volume2 size={15} /> <span>Hear</span>
                      </button>
                    </div>
                  )}

                  {/* Live Particle Glue Breakdown + LexiconWordPopover X-Ray Inspector */}
                  {inspectedSlot && (
                    <div
                      className="lj-gs-xray-strip"
                      data-testid="sov-xray-inspector"
                      style={
                        {
                          '--slot-color': SLOT_ROLE_META[inspectedSlot.role].color,
                        } as CSSProperties
                      }
                    >
                      <div className="lj-gs-xray-head">
                        <span className="lj-native-label" style={{ marginBottom: 0 }}>
                          Particle Glue Breakdown · Hover Word for Pitch &amp; Kanji Popover
                        </span>
                        <button
                          type="button"
                          data-sfx="custom"
                          className="lj-mini-btn"
                          onClick={() => speakJp(inspectedSlot.reading || inspectedSlot.text)}
                        >
                          <Volume2 size={13} /> Hear block
                        </button>
                      </div>

                      <div className="lj-gs-glue-equation">
                        {inspectedSlot.coreWord && (
                          <InteractiveLexiconToken
                            surface={inspectedSlot.coreWord}
                            reading={
                              inspectedSlot.particleTag
                                ? inspectedSlot.reading.replace(
                                    new RegExp(`${inspectedSlot.particleTag}$`),
                                    ''
                                  )
                                : inspectedSlot.reading
                            }
                            save={save}
                            dockMode="side"
                            className="lj-gs-glue-core"
                          />
                        )}
                        {inspectedSlot.coreWord && inspectedSlot.particleTag && (
                          <span className="lj-muted" style={{ fontWeight: 700 }}>
                            +
                          </span>
                        )}
                        {inspectedSlot.particleTag && (
                          <InteractiveLexiconToken
                            surface={inspectedSlot.particleTag}
                            reading={inspectedSlot.particleTag}
                            save={save}
                            dockMode="side"
                            className="lj-gs-glue-tag"
                          />
                        )}
                        <span className="lj-muted" style={{ fontSize: 13 }}>
                          {inspectedSlot.particleNote ?? inspectedSlot.note}
                        </span>
                      </div>

                      <div
                        className="lj-kicker-row"
                        style={{
                          paddingTop: 8,
                          borderTop: '1px solid var(--lj-hairline, rgba(255,255,255,0.08))',
                        }}
                      >
                        <small className="lj-muted">
                          Role guide: {SLOT_ROLE_META[inspectedSlot.role].hint}
                        </small>
                        {(onLaunchRoute || onStartFirstLesson) && (
                          <button
                            type="button"
                            className="lj-mini-btn"
                            data-testid="sov-practice-route-btn"
                            onClick={() => launchPracticeRoute(activeOrder.routeId)}
                          >
                            <span>
                              Practice in Conversation
                              {activeOrder.routeLabel ? `: ${activeOrder.routeLabel}` : ''}
                            </span>
                            <ArrowRight size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </SpotlightGlowCard>
          )}

          {/* LAB 3: PARTICLE COMPASS (18 QUIZZES) */}
          {tab === 'particles' && (
            <SpotlightGlowCard
              glowColor="blue"
              intensity="subtle"
              padding="md"
              className="lj-gs-canvas-card"
              data-testid="grammar-particles-lab"
            >
              <div className="lj-grammar-card">
                <ProgressiveFluxBar
                  progress={quizPct}
                  size="sm"
                  tone={quizPct === 100 ? 'emerald' : 'flux'}
                  label="Particle Compass Quiz Mastery"
                  sublabel={`${solvedQuizCount}/${PARTICLE_LESSONS.length} cleared (${quizPct}%)`}
                  data-testid="grammar-particles-flux"
                />

                <div className="lj-gs-particle-grid">
                  <div className="lj-gs-subpanel" style={{ padding: 10 }}>
                    <span className="lj-kicker" style={{ display: 'block', marginBottom: 8 }}>
                      Pick a Particle ({PARTICLE_LESSONS.length})
                    </span>
                    <div className="lj-rail lj-gs-particle-rail">
                      {PARTICLE_LESSONS.map((p, i) => (
                        <button
                          key={p.particle}
                          type="button"
                          aria-pressed={particleIdx === i}
                          onClick={() => {
                            setParticleIdx(i);
                            playSound('uiClick');
                            pushSensei({
                              jpLead: p.examples[0]?.jp ?? p.particle,
                              enBody: `${p.coreSense}. ${p.visualAnalogy}`,
                              badge: `Particle ${p.particle}`,
                              state: 'study',
                              speakJp: p.examples[0]?.jp ?? p.particle,
                            });
                          }}
                        >
                          <span lang="ja">{p.particle.split(' ')[0]}</span>
                          <span>
                            <strong lang="ja">{p.particle}</strong>
                            <small>{p.spoken}</small>
                          </span>
                          <strong>
                            {savedQuizzes[p.particle] || pickedQuiz[p.particle] === p.quiz.answer
                              ? '✓'
                              : '→'}
                          </strong>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="lj-grammar-card">
                    <div className="lj-kicker-row">
                      <h2 lang="ja" style={{ margin: 0 }}>
                        {activeParticle.particle}
                      </h2>
                      <span className="lj-pass-pill">{activeParticle.spoken}</span>
                    </div>
                    <p className="lj-grammar-sense">
                      <strong>Sense:</strong> {activeParticle.coreSense}
                    </p>
                    <p className="lj-muted" style={{ margin: 0 }}>
                      {activeParticle.visualAnalogy}
                    </p>

                    {activeParticle.contrastTitle &&
                      activeParticle.contrastRight &&
                      activeParticle.contrastWrong && (
                        <div className="lj-contrast-box">
                          <span className="lj-native-label">{activeParticle.contrastTitle}</span>
                          <div className="lj-contrast-grid">
                            <button
                              type="button"
                              data-sfx="custom"
                              className="lj-contrast-ok"
                              onClick={() => speakJp(activeParticle.contrastRight!.reading)}
                            >
                              <strong>✓ Natural</strong>
                              <span lang="ja">{activeParticle.contrastRight.jp}</span>
                              <small>{activeParticle.contrastRight.en}</small>
                            </button>
                            <div className="lj-contrast-bad">
                              <strong>× Watch Out</strong>
                              <span lang="ja">{activeParticle.contrastWrong.jp}</span>
                              <small>{activeParticle.contrastWrong.why}</small>
                            </div>
                          </div>
                        </div>
                      )}

                    <div className="lj-examples-list">
                      {activeParticle.examples.map((ex, i) => (
                        <div key={i} className="lj-example-row">
                          <div className="lj-example-main">
                            <div className="lj-example-jp" lang="ja">
                              {ex.jp}
                            </div>
                            <div className="lj-example-reading" lang="ja">
                              {ex.reading}
                            </div>
                            <div className="lj-example-en">{ex.en}</div>
                          </div>
                          <button
                            type="button"
                            data-sfx="custom"
                            className="lj-audio"
                            onClick={() => {
                              speakJp(ex.jp);
                              pushSensei({
                                jpLead: ex.jp,
                                enBody: `${ex.en} Listen to how 「${activeParticle.particle.split(' ')[0]}」 anchors the phrase.`,
                                badge: 'Voiced Example',
                                state: 'study',
                                speakJp: ex.jp,
                              });
                            }}
                          >
                            <Volume2 size={16} /> <span>Hear</span>
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="lj-mini-quiz lj-gs-subpanel">
                      <span className="lj-native-label">Quick Check</span>
                      <p style={{ margin: 0 }}>{activeParticle.quiz.promptEn}</p>
                      <div className="lj-quiz-sentence" lang="ja">
                        {activeParticle.quiz.before}
                        <span
                          className={`lj-quiz-blank ${
                            particleQuizPick === activeParticle.quiz.answer ? 'is-ok' : ''
                          }`}
                        >
                          {particleQuizPick || '＿'}
                        </span>
                        {activeParticle.quiz.after}
                      </div>
                      <div className="lj-inline" style={{ margin: 0 }}>
                        {activeParticle.quiz.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            data-sfx="custom"
                            aria-pressed={particleQuizPick === opt}
                            onClick={() => {
                              setPickedQuiz((prev) => ({
                                ...prev,
                                [activeParticle.particle]: opt,
                              }));
                              const ok = opt === activeParticle.quiz.answer;
                              playSound(ok ? 'correct' : 'wrong');
                              if (ok) {
                                const fullLine = `${activeParticle.quiz.before}${opt}${activeParticle.quiz.after}`;
                                speakJp(fullLine);
                                pushSensei({
                                  jpLead: `${fullLine}。正解。`,
                                  enBody: activeParticle.quiz.explain,
                                  badge: 'Quiz Cleared',
                                  state: 'match',
                                  speakJp: fullLine,
                                });
                                if (update) {
                                  update((prev) => {
                                    const res = recordGrammarPractice(prev, {
                                      kind: 'quiz',
                                      id: activeParticle.particle,
                                      trapTag: activeParticle.trapTag,
                                    });
                                    if (res.xpAwarded > 0 || res.cooledTrapLabel) {
                                      setRewardBanner(
                                        [
                                          res.xpAwarded > 0 ? 'Pattern verified' : null,
                                          res.cooledTrapLabel
                                            ? `Trap cooled: ${res.cooledTrapLabel}`
                                            : null,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')
                                      );
                                    }
                                    return res.save;
                                  });
                                }
                              } else {
                                speakJp(opt);
                                pushSensei({
                                  jpLead: `「${opt}」は少し違うよ。`,
                                  enBody: `Re-read the core sense: ${activeParticle.coreSense}.`,
                                  badge: 'Try Again',
                                  state: 'correct',
                                });
                              }
                            }}
                          >
                            <span lang="ja">{opt}</span>
                          </button>
                        ))}
                      </div>
                      {particleQuizPick && (
                        <p
                          className={
                            particleQuizPick === activeParticle.quiz.answer
                              ? 'lj-quiz-msg-ok'
                              : 'lj-quiz-msg-miss'
                          }
                        >
                          {particleQuizPick === activeParticle.quiz.answer ? (
                            <>✓ Correct. {activeParticle.quiz.explain}</>
                          ) : (
                            <>
                              × Not quite. Try another particle, checking whether it marks a topic,
                              object, destination, or action stage.
                            </>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </SpotlightGlowCard>
          )}

          {/* LAB 4: NOUNS, ADJ & VERBS */}
          {tab === 'blocks' && (
            <div className="lj-blocks-grid" data-testid="grammar-blocks-lab">
              {WORD_CLASS_BLOCKS.map((b) => (
                <SpotlightGlowCard
                  key={b.id}
                  glowColor="blue"
                  intensity="subtle"
                  padding="md"
                  className="lj-gs-canvas-card lj-block-card"
                  style={{ '--slot-color': b.color } as CSSProperties}
                >
                  <div className="lj-kicker-row">
                    <h3>{b.name}</h3>
                    <span
                      className="lj-slot-badge"
                      lang="ja"
                      style={{ '--slot-color': b.color } as CSSProperties}
                    >
                      {b.jp}
                    </span>
                  </div>
                  <p className="lj-muted" style={{ margin: '6px 0 10px' }}>
                    {b.rule}
                  </p>
                  <div className="lj-examples-list">
                    {b.examples.map((ex, i) => {
                      const cleanWord = ex.jp.split('→')[0].split('/')[0].trim();
                      const cleanReading = ex.reading.split('→')[0].split('/')[0].trim();
                      return (
                        <div key={i} className="lj-example-row">
                          <div className="lj-example-main">
                            <div className="lj-example-jp" lang="ja">
                              <InteractiveLexiconToken
                                surface={cleanWord}
                                reading={cleanReading}
                                save={save}
                                dockMode="side"
                              >
                                <span>{ex.jp}</span>
                              </InteractiveLexiconToken>
                            </div>
                            <div className="lj-example-reading" lang="ja">
                              {ex.reading}
                            </div>
                            <div className="lj-example-en">{ex.en}</div>
                          </div>
                          <button
                            type="button"
                            data-sfx="custom"
                            className="lj-audio"
                            onClick={() => {
                              speakJp(cleanReading || ex.jp);
                              pushSensei({
                                jpLead: ex.jp,
                                enBody: `[${b.name}] ${ex.en}. ${b.rule}`,
                                badge: `${b.name} · ${b.jp}`,
                                state: 'study',
                                speakJp: cleanReading || ex.jp,
                              });
                            }}
                          >
                            <Volume2 size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {(b.id === 'i_adj' || b.id === 'na_adj' || b.id === 'verb') && (
                    <div className="lj-inline" style={{ margin: '10px 0 0' }}>
                      <button
                        type="button"
                        className="lj-mini-btn"
                        onClick={() => {
                          const cat: ConjCategory =
                            b.id === 'i_adj'
                              ? 'い-Adjective'
                              : b.id === 'na_adj'
                                ? 'な-Adjective'
                                : 'Godan Verb';
                          setConjCategory(cat);
                          const match = CONJUGATION_DRILLS.find((c) => c.kind === cat);
                          if (match) setConjId(match.id);
                          switchTab('conjugation');
                        }}
                      >
                        Practice in Conjugation Lab <ArrowRight size={13} />
                      </button>
                    </div>
                  )}
                </SpotlightGlowCard>
              ))}
            </div>
          )}

          {/* LAB 5: CONJUGATION LAB (STEM + TAIL ENGINE & 6-FORM MATRIX) */}
          {tab === 'conjugation' && (
            <SpotlightGlowCard
              glowColor="purple"
              intensity="subtle"
              padding="md"
              className="lj-gs-canvas-card"
              data-testid="grammar-conjugation-lab"
            >
              <div className="lj-grammar-card">
                <div className="lj-gs-rule-banner">
                  <span>
                    <strong>Stem &amp; Tail Reference:</strong> Godan sound changes shift the final
                    kana row, ichidan drops る, and adjectives use modifiers/nominalizers rather than
                    verb potential forms. Open <strong>Conjugation Forge</strong> for live drills,
                    open-lexicon search, tense/-ing comparisons, and Sentence Surgery.
                  </span>
                  <button
                    type="button"
                    className="lj-primary"
                    data-testid="open-forge-from-conj-btn"
                    onClick={() => {
                      setForgeInitialWord(activeConj.base);
                      setForgeInitialView('analyzer');
                      switchTab('forge');
                    }}
                  >
                    Open in Forge <ArrowRight size={14} />
                  </button>
                </div>

                <SegmentedPillTabs
                  items={CONJ_CATEGORY_ITEMS}
                  value={conjCategory}
                  onChange={(cat) => {
                    setConjCategory(cat);
                    const nextList =
                      cat === 'All'
                        ? CONJUGATION_DRILLS
                        : CONJUGATION_DRILLS.filter((c) => c.kind === cat);
                    if (nextList[0] && !nextList.some((c) => c.id === conjId)) {
                      setConjId(nextList[0].id);
                    }
                  }}
                  size="sm"
                  variant="ink"
                  ariaLabel="Filter conjugation class"
                  data-testid="grammar-conj-filters"
                />

                <div
                  className="lj-inline"
                  style={{ maxHeight: 148, overflowY: 'auto', paddingBottom: 4, margin: 0 }}
                >
                  {filteredConjs.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-sfx="custom"
                      aria-pressed={activeConj.id === c.id}
                      onClick={() => {
                        setConjId(c.id);
                        const form = c.forms[conjForm];
                        speakJp(form.reading);
                        pushSensei({
                          jpLead: `${form.stem}${form.tail}（${form.reading}）`,
                          enBody: `${c.base} (${c.meaning}) · ${form.en}. ${form.tip}`,
                          badge: c.kind,
                          state: 'study',
                          speakJp: form.reading,
                        });
                      }}
                    >
                      <span lang="ja">{c.base}</span> ({c.meaning})
                    </button>
                  ))}
                </div>

                {/* Active Stem + Tail Spotlight */}
                <div className="lj-conj-spotlight lj-gs-subpanel">
                  <div className="lj-kicker-row">
                    <div className="lj-inline" style={{ margin: 0, gap: 8 }}>
                      <span className="lj-pass-pill">{activeConj.kind}</span>
                      <InteractiveLexiconToken
                        surface={activeConj.base}
                        reading={activeConj.reading}
                        save={save}
                        dockMode="side"
                        className="lj-gs-lex-chip"
                      />
                    </div>
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-audio"
                      onClick={() => speakJp(activeConjForm.reading)}
                    >
                      <Volume2 size={16} /> <span>Hear form</span>
                    </button>
                  </div>
                  <div className="lj-conj-morph" lang="ja">
                    <span className="lj-conj-stem">{activeConjForm.stem || '∅'}</span>
                    <span className="lj-conj-plus">+</span>
                    <span className="lj-conj-tail">{activeConjForm.tail}</span>
                  </div>
                  <div className="lj-example-reading" lang="ja" style={{ fontSize: 14 }}>
                    {activeConjForm.reading} · <strong>{activeConjForm.en}</strong>
                  </div>
                  <p className="lj-muted" style={{ margin: 0 }}>
                    {activeConjForm.tip}
                  </p>
                </div>

                {/* Interactive 6-Form Conjugation Matrix */}
                <div>
                  <span className="lj-native-label">
                    All 6 Live Forms · Click Any Card to Inspect &amp; Hear AI.RI
                  </span>
                  <div className="lj-gs-conj-matrix" data-testid="grammar-conj-matrix">
                    {CONJ_FORM_LABELS.map((rawF) => {
                      const f = getConjFormMeta(rawF, activeConj.kind);
                      const entry = activeConj.forms[rawF.key];
                      const active = conjForm === rawF.key;
                      return (
                        <button
                          key={rawF.key}
                          type="button"
                          data-sfx="custom"
                          aria-pressed={active}
                          className="lj-gs-conj-row"
                          onClick={() => {
                            setConjForm(rawF.key);
                            speakJp(entry.reading);
                            pushSensei({
                              jpLead: `${entry.stem}${entry.tail}`,
                              enBody: `[${f.label}] ${entry.en}. ${entry.tip}`,
                              badge: `${activeConj.base} · ${f.label}`,
                              state: 'study',
                              speakJp: entry.reading,
                            });
                          }}
                        >
                          <div className="lj-gs-conj-row-head">
                            <span>
                              {f.label} · <span lang="ja">{f.jp}</span>
                            </span>
                            <Volume2 size={12} />
                          </div>
                          <div className="lj-gs-conj-row-form" lang="ja">
                            {entry.stem}
                            <em>{entry.tail}</em>
                          </div>
                          <div className="lj-gs-conj-row-meta">
                            <span lang="ja">{entry.reading}</span> · {entry.en}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </SpotlightGlowCard>
          )}

          {/* LAB 5B: PRACTICAL CONJUGATION & SENTENCE FORGE */}
          {tab === 'forge' && (
            <LivingConjugationForge
              save={save}
              update={update}
              initialView={forgeInitialView}
              initialWord={forgeInitialWord}
              onReward={(msg) => setRewardBanner(msg)}
              onSenseiCue={(cue) => pushSensei(cue)}
            />
          )}

          {/* LAB 6: BUILD SANDBOX (16 PUZZLES) */}
          {tab === 'sandbox' && (
            <SpotlightGlowCard
              glowColor="emerald"
              intensity="subtle"
              padding="md"
              className="lj-gs-canvas-card"
              data-testid="grammar-sandbox"
            >
              <div className="lj-grammar-card">
                <ProgressiveFluxBar
                  progress={sandboxPct}
                  size="sm"
                  tone={sandboxPct === 100 ? 'emerald' : 'flux'}
                  label="Build Sandbox Mastery"
                  sublabel={`${solvedPuzzleCount}/${SANDBOX_PUZZLES.length} sentences forged (${sandboxPct}%)`}
                  data-testid="grammar-sandbox-flux"
                />

                <div className="lj-inline" style={{ margin: 0, gap: 6 }}>
                  {SANDBOX_PUZZLES.map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={puzzleIdx === i}
                      onClick={() => resetPuzzle(i)}
                    >
                      {savedPuzzles[p.id] ? '✓ ' : ''}Puzzle {i + 1}
                    </button>
                  ))}
                </div>

                <div>
                  <span className="lj-native-label">
                    Puzzle {puzzleIdx + 1} of {SANDBOX_PUZZLES.length} · Assemble in Japanese Order
                  </span>
                  <h2 style={{ margin: '4px 0 6px' }}>{activePuzzle.en}</h2>
                  <div className="lj-inline" style={{ margin: 0 }}>
                    <button
                      type="button"
                      className="lj-mini-btn"
                      onClick={() => setShowSandboxHint((v) => !v)}
                    >
                      {showSandboxHint ? 'Hide slot hint' : 'Show slot hint'}
                    </button>
                    {showSandboxHint && <span className="lj-muted">{activePuzzle.goalHint}</span>}
                  </div>
                </div>

                <div className="lj-line" lang="ja">
                  {placed.length === 0 ? (
                    <span>Click blocks below in Japanese order. AI.RI speaks each block!</span>
                  ) : (
                    placed.map((text, idx) => {
                      const tile = activePuzzle.tiles.find((t) => t.text === text);
                      const role = tile ? SLOT_ROLE_META[tile.role] : SLOT_ROLE_META.verb;
                      return (
                        <button
                          key={`${text}_${idx}`}
                          type="button"
                          style={{ borderColor: role.color }}
                          onClick={() => {
                            setPuzzleStatus('idle');
                            setPlaced((prev) => prev.filter((_, i) => i !== idx));
                          }}
                        >
                          {text}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="lj-inline lj-bank" lang="ja">
                  {activePuzzle.tiles.map((tile) => {
                    const used = placed.includes(tile.text);
                    const role = SLOT_ROLE_META[tile.role];
                    return (
                      <button
                        key={tile.text}
                        type="button"
                        data-sfx="custom"
                        disabled={used}
                        className="lj-sandbox-tile lj-gs-tile"
                        style={{ '--slot-color': role.color } as CSSProperties}
                        onClick={() => {
                          speakJp(tile.reading || tile.text);
                          setPuzzleStatus('idle');
                          setPlaced((prev) => [...prev, tile.text]);
                        }}
                      >
                        <span className="lj-sandbox-role">{role.label}</span>
                        <ruby>
                          {tile.text}
                          <rt>{tile.text !== tile.reading ? tile.reading : ''}</rt>
                        </ruby>
                        <small>{tile.sense}</small>
                      </button>
                    );
                  })}
                </div>

                <div className="lj-inline lj-actions">
                  <button
                    type="button"
                    className="lj-primary"
                    disabled={placed.length === 0}
                    onClick={checkPuzzle}
                  >
                    Check &amp; Speak <ArrowRight size={15} />
                  </button>
                  <button type="button" onClick={() => resetPuzzle(puzzleIdx)}>
                    <RotateCcw size={14} /> Reset
                  </button>
                  {puzzleStatus === 'pass' && (
                    <button
                      type="button"
                      className="lj-mini-btn"
                      onClick={() => {
                        const nextUnsolved = SANDBOX_PUZZLES.findIndex(
                          (p, idx) => idx !== puzzleIdx && !savedPuzzles[p.id]
                        );
                        resetPuzzle(
                          nextUnsolved >= 0 ? nextUnsolved : (puzzleIdx + 1) % SANDBOX_PUZZLES.length
                        );
                      }}
                    >
                      Next Puzzle <ArrowRight size={13} />
                    </button>
                  )}
                </div>

                {puzzleStatus !== 'idle' && (
                  <div
                    className={puzzleStatus === 'pass' ? 'lj-result' : 'lj-drill-error'}
                    role="status"
                  >
                    <strong>
                      {puzzleStatus === 'pass' ? (
                        <>
                          <Check size={14} style={{ display: 'inline', marginRight: 5 }} />
                          Exact Japanese order!
                        </>
                      ) : (
                        'Order needs one quick swap. Remember the verb or ending always closes the sentence.'
                      )}
                    </strong>
                    {puzzleStatus === 'pass' ? (
                      <p>{activePuzzle.explanation}</p>
                    ) : (
                      <p>Hint: {activePuzzle.goalHint}</p>
                    )}
                  </div>
                )}
              </div>
            </SpotlightGlowCard>
          )}

          {/* Contextual Senses & Collocations Bridge for Active Grammar Lab */}
          {(() => {
            const tagForTab =
              tab === 'particles'
                ? 'ni_vs_de'
                : tab === 'contrast'
                  ? 'particle_wa_ga'
                  : tab === 'conjugation'
                    ? 'adj_conjugation'
                    : tab === 'blocks'
                      ? 'desu_register'
                      : tab === 'sandbox'
                        ? 'te_form_request'
                        : 'nuance_contrast';
            const linkedSenses = getSensesForGrammarTag(tagForTab).slice(0, 4);
            if (linkedSenses.length === 0) return null;
            return (
              <div
                data-testid="grammar-linked-senses"
                className="mt-3 rounded-[14px] bg-[#0a0a0c] border border-white/[0.08] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                    Real-World Senses &amp; Collocations for This Pattern
                  </span>
                  <span className="text-[10px] font-mono text-[#64748b]">
                    Tap any chip to hear AI.RI
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {linkedSenses.map((sn) => {
                    const coll = sn.collocations[0];
                    const med = sn.contexts[0]?.medium;
                    return (
                      <button
                        key={sn.senseId}
                        type="button"
                        data-sfx="custom"
                        onClick={() => speakJp(coll?.reading || sn.reading)}
                        className="text-left rounded-[10px] bg-black/80 border border-white/[0.08] hover:border-[#38bdf8]/45 p-2.5 space-y-1 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-[var(--font-jp)] text-sm font-bold text-white" lang="ja">
                            {sn.lemma}
                          </span>
                          {med && (
                            <span className="text-[9.5px] font-mono text-[#94a3b8]">
                              {LIVING_MEDIUM_META[med].label}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#cbd5e1]">{sn.senseLabel}</div>
                        {coll && (
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6ee7b7]">
                            <span className="font-[var(--font-jp)]" lang="ja">{coll.jp}</span>
                            <Volume2 size={11} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        {/* RIGHT 35% STICKY AI.RI GRAMMAR SENSEI + TELEMETRY RAIL */}
        <aside className="lj-gs-sensei-col" data-testid="grammar-sensei-rail">
          <SpotlightGlowCard
            glowColor="purple"
            intensity="subtle"
            padding="sm"
            className="lj-gs-canvas-card"
            data-testid="grammar-sensei-card"
          >
            {save && update ? (
              <Coach
                save={save}
                update={update}
                state={senseiCue.state ?? 'guide'}
                badge={`AI.RI Sensei · ${senseiCue.badge}`}
                lead={senseiCue.jpLead}
                repeatSpeechJp={senseiCue.speakJp ?? senseiCue.jpLead}
                seed={senseiSeed}
              >
                {senseiCue.enBody}
              </Coach>
            ) : (
              <div className="lj-gs-sensei-fallback">
                <div className="lj-kicker-row">
                  <span className="lj-kicker">AI.RI Grammar Sensei</span>
                  <span className="lj-pass-pill">{senseiCue.badge}</span>
                </div>
                <strong lang="ja" style={{ fontSize: 16 }}>
                  {senseiCue.jpLead}
                </strong>
                <p className="lj-muted" style={{ margin: 0, fontSize: 13 }}>
                  {senseiCue.enBody}
                </p>
              </div>
            )}

            <div className="lj-gs-sensei-actions">
              <button
                type="button"
                data-sfx="custom"
                className="lj-mini-btn"
                onClick={() => speakJp(senseiCue.speakJp ?? senseiCue.jpLead)}
              >
                <Volume2 size={13} /> <span>Hear Sensei Cue</span>
              </button>
              {(onLaunchRoute || onStartFirstLesson) && (
                <button
                  type="button"
                  className="lj-mini-btn"
                  onClick={() =>
                    launchPracticeRoute(
                      tab === 'order' ? activeOrder.routeId : recommendedRoute?.id
                    )
                  }
                >
                  <span>Practice Live</span> <ArrowRight size={13} />
                </button>
              )}
            </div>
          </SpotlightGlowCard>

          {/* Active Grammar Traps Quick-Recovery Card (when present in save) */}
          {activeTraps.length > 0 && (
            <section className="lj-gs-traps-card" data-testid="grammar-active-traps">
              <span className="lj-kicker">Active Grammar Traps · Click to Cool</span>
              {activeTraps.map((trap) => (
                <div key={trap.tag} className="lj-gs-trap-row">
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: 13 }}>{trap.label}</strong>
                    <small className="lj-muted">
                      {trap.misses} miss{trap.misses === 1 ? '' : 'es'} logged
                    </small>
                  </div>
                  <button
                    type="button"
                    className="lj-mini-btn"
                    onClick={() => jumpToTrapFix(trap.tag)}
                  >
                    Cool Trap <ArrowRight size={12} />
                  </button>
                </div>
              ))}
            </section>
          )}

          {/* Grammar Mastery Semicircle Gauge */}
          <RetentionSemicircleGauge
            value={fullStudioPct}
            kicker="STUDIO READINESS"
            title="Grammar Precision"
            subtitle="Live quiz, sandbox, and particle contrast mastery"
            accentColor="#38bdf8"
            accentColorEnd="#a855f7"
            modes={[
              {
                id: 'overall',
                label: 'All',
                value: fullStudioPct,
                footnote: `${solvedQuizCount + solvedPuzzleCount + solvedContrastCount} of ${PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length + totalContrastPairs} studio drills mastered`,
              },
              {
                id: 'quizzes',
                label: 'Quizzes',
                value: quizPct,
                footnote: `${solvedQuizCount}/${PARTICLE_LESSONS.length} Particle Compass checks cleared`,
              },
              {
                id: 'sandboxes',
                label: 'Sandboxes',
                value: sandboxPct,
                footnote: `${solvedPuzzleCount}/${SANDBOX_PUZZLES.length} Build Sandbox puzzles solved`,
              },
              {
                id: 'contrasts',
                label: 'Contrasts',
                value: contrastPct,
                footnote: `${solvedContrastCount}/${totalContrastPairs} Particle × Verb sentences typed`,
              },
            ]}
            data-testid="grammar-readiness-gauge"
          />

          {/* 12-Class Grammar Taxonomy Allocation Bar */}
          <GrammarAllocationBar
            items={grammarAllocation.entries}
            kicker="TAXONOMY"
            title={
              grammarAllocation.fromSave ? 'Learned Word Classes' : 'Studio Blueprint Classes'
            }
            subtitle={
              grammarAllocation.fromSave
                ? '12-class balance across your mastered Living Japanese words'
                : '12-class balance across the 10 curated SOV blueprints'
            }
            totalLabel={grammarAllocation.fromSave ? 'words locked' : 'blueprint slots'}
            showZeroCategories={false}
            data-testid="grammar-allocation-bar"
          />
        </aside>
      </div>
    </div>
  );
}
