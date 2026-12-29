import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Eye,
  EyeOff,
  Hammer,
  Layers,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  CONJUGATION_CURRICULUM_MODULES,
  ENGLISH_ING_COUNTERPARTS,
  ENGLISH_JAPANESE_TENSE_MATRIX,
  FORM_FORGE_PRESETS,
  SENTENCE_FORGE_CHALLENGES,
  SENTENCE_SURGERY_DRILLS,
  SUBJECT_QUESTION_GUIDE,
  TE_FORM_FAMILY,
  type SurgeryTransformKind,
} from '../data/livingConjugationCurriculum';
import {
  buildConjugationVocabularyIndex,
  buildPolarityAspectMatrix,
  buildSubjectQuestionParadigm,
  conjugateLexeme,
  getConjugationIndexStats,
  parseCustomConjugationWord,
  searchConjugationLexicon,
  WORD_CLASS_META,
  type AmbiguousCandidate,
  type ConjugationFormKey,
  type ConjugationFormResult,
  type ConjugationLexeme,
  type ConjugationWordClass,
} from '../engine/japaneseConjugator';
import {
  buildFormDrillQueue,
  buildSentenceDrillQueue,
  buildSurgeryDrillQueue,
  computeSpanDiff,
  gradeFormForgeAttempt,
  gradeSentenceForgeAttempt,
  gradeSentenceSurgeryAttempt,
  summarizeConjugationProgress,
  type ForgeGradeResult,
} from '../engine/livingConjugationForge';
import { recordConjugationForgeOutcome } from '../engine/livingJapanese';
import { playSound } from '../engine/soundEngine';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import type { GrammarSenseiCue } from './LivingParticleVerbTrainer';
import {
  OdometerCounter,
  SegmentedPillTabs,
  type SegmentedPillTabItem,
} from './ui/LivingBentoWidgets';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';

export type ForgeViewTab =
  | 'analyzer'
  | 'tense_ing'
  | 'form_forge'
  | 'sentence_forge'
  | 'surgery'
  | 'curriculum';

interface LivingConjugationForgeProps {
  save?: PlayerSaveData;
  update?: Dispatch<SetStateAction<PlayerSaveData>>;
  initialView?: ForgeViewTab;
  initialWord?: string;
  onSenseiCue?: (cue: GrammarSenseiCue) => void;
  onReward?: (msg: string) => void;
}

const FORGE_TAB_ITEMS: ReadonlyArray<SegmentedPillTabItem<ForgeViewTab>> = [
  { id: 'analyzer', label: 'Word Analyzer', icon: <Search size={13} />, testId: 'forge-tab-analyzer' },
  { id: 'tense_ing', label: 'Tense & -ing', icon: <Compass size={13} />, badge: 23, testId: 'forge-tab-tense' },
  { id: 'form_forge', label: 'Form Forge', icon: <Hammer size={13} />, testId: 'forge-tab-form' },
  { id: 'sentence_forge', label: 'Sentence Forge', icon: <Layers size={13} />, badge: SENTENCE_FORGE_CHALLENGES.length, testId: 'forge-tab-sentence' },
  { id: 'surgery', label: 'Sentence Surgery', icon: <Scissors size={13} />, badge: SENTENCE_SURGERY_DRILLS.length, testId: 'forge-tab-surgery' },
  { id: 'curriculum', label: '10-Module Syllabus', icon: <BookOpen size={13} />, badge: CONJUGATION_CURRICULUM_MODULES.length, testId: 'forge-tab-curriculum' },
];

const CLASS_FILTER_ITEMS: ReadonlyArray<SegmentedPillTabItem<ConjugationWordClass | 'all'>> = [
  { id: 'all', label: 'All' },
  { id: 'godan', label: 'Godan' },
  { id: 'ichidan', label: 'Ichidan' },
  { id: 'suru', label: 'する' },
  { id: 'kuru', label: '来る' },
  { id: 'i_adj', label: 'い-Adj' },
  { id: 'na_adj', label: 'な-Adj' },
  { id: 'noun_copula', label: 'Noun' },
];

const SURGERY_KIND_LABELS: Record<SurgeryTransformKind | 'all', string> = {
  all: 'All Transforms',
  tense: 'Tense',
  polarity: 'Polarity',
  politeness: 'Politeness',
  aspect: 'Aspect',
  plan_intent: 'Plan & Intent',
  request_prohibition: 'Request / Rule',
  obligation: 'Obligation',
  voice: 'Voice',
  conditional: 'Conditionals',
  adjective_noun: 'Adj & Noun',
};

const COMPARE_FORM_OPTIONS: Array<{ key: ConjugationFormKey; label: string }> = [
  { key: 'plain_nonpast', label: 'Plain' },
  { key: 'polite_nonpast', label: 'Polite' },
  { key: 'plain_neg', label: 'Negative' },
  { key: 'plain_past', label: 'Past' },
  { key: 'te', label: 'て / くて / で' },
  { key: 'te_iru', label: 'ている' },
  { key: 'te_iru_casual', label: 'てる (casual)' },
  { key: 'tai', label: 'たい' },
  { key: 'potential', label: 'Potential' },
  { key: 'volitional', label: 'Volitional' },
  { key: 'cond_tara', label: 'たら' },
  { key: 'cond_ba', label: 'ば' },
  { key: 'cond_to', label: 'と' },
  { key: 'cond_nara', label: 'なら' },
  { key: 'passive', label: 'Passive' },
  { key: 'causative', label: 'Causative' },
  { key: 'causative_passive', label: 'Causative-Passive' },
  { key: 'attributive', label: 'Modifier' },
  { key: 'adverbial', label: 'Adverbial' },
  { key: 'nominal_no', label: 'Nominal の' },
  { key: 'nominal_koto', label: 'Nominal こと' },
];

const FORGE_SCOPED_CSS = `
.lj-cf-root {
  display: grid;
  gap: 14px;
}

.lj-cf-header {
  display: grid;
  gap: 12px;
  padding: 16px 18px;
  border-radius: 16px;
  background: #050506;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.lj-cf-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}

.lj-cf-kpi {
  padding: 10px 12px;
  border-radius: 12px;
  background: #0a0a0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: grid;
  gap: 2px;
}

.lj-cf-kpi-label {
  font: 600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #94a3b8;
}

.lj-cf-kpi-val {
  font-size: 19px;
  font-weight: 700;
  color: #f8fafc;
  display: flex;
  align-items: baseline;
  gap: 5px;
}

.lj-cf-kpi-val small {
  font: 600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #64748b;
}

.lj-cf-panel {
  display: grid;
  gap: 13px;
  padding: 16px;
  border-radius: 16px;
  background: #050506;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.lj-cf-card {
  display: grid;
  gap: 8px;
  padding: 13px 14px;
  border-radius: 13px;
  background: #0a0a0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.lj-cf-search-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.lj-cf-input {
  flex: 1 1 200px;
  min-width: 0;
  padding: 9px 12px;
  border-radius: 10px;
  background: #0f0f13;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f8fafc;
  font-size: 14px;
  outline: none;
}

.lj-cf-input:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
}

.lj-cf-word-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 156px;
  overflow-y: auto;
  padding-right: 4px;
}

.lj-cf-word-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 9px;
  background: #111114;
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #e2e8f0;
  font-size: 12.5px;
  cursor: pointer;
}

.lj-cf-word-chip[aria-pressed="true"] {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.14);
  color: #ffffff;
}

.lj-cf-morph-stage {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 3px;
  padding: 18px 14px;
  border-radius: 14px;
  background: #08080b;
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: clamp(26px, 4.2vw, 38px);
  font-weight: 800;
  letter-spacing: 0.02em;
}

.lj-cf-m-stem {
  color: #f8fafc;
}

.lj-cf-m-changed {
  color: #fbbf24;
  text-decoration: underline;
  text-decoration-color: rgba(251, 191, 36, 0.55);
  text-underline-offset: 6px;
  padding: 0 2px;
}

.lj-cf-m-tail {
  color: #38bdf8;
}

.lj-cf-matrix-wrap {
  overflow-x: auto;
}

.lj-cf-table {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
  font-size: 12.5px;
  word-break: normal;
  overflow-wrap: break-word;
}

.lj-cf-table th,
.lj-cf-table td {
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  text-align: left;
  vertical-align: top;
}

.lj-cf-table th {
  font: 600 10px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #94a3b8;
  background: #0d0d11;
  white-space: nowrap;
}

.lj-cf-table td[lang="ja"] {
  white-space: nowrap;
}

.lj-cf-table.is-prose-matrix td[lang="ja"],
.lj-cf-table.is-prose-matrix .lj-cf-cell-btn {
  white-space: normal;
  min-width: 210px;
}

.lj-cf-cell-btn {
  width: 100%;
  text-align: left;
  background: transparent;
  border: none;
  padding: 2px 0;
  color: #f8fafc;
  cursor: pointer;
  display: grid;
  gap: 3px;
  white-space: nowrap;
}

.lj-cf-cell-btn:hover {
  color: #7dd3fc;
}

.lj-cf-diff-same {
  color: #cbd5e1;
}

.lj-cf-diff-rem {
  color: #fda4af;
  background: rgba(244, 63, 94, 0.16);
  border-radius: 5px;
  padding: 1px 4px;
  text-decoration: line-through;
}

.lj-cf-diff-add {
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.16);
  border-radius: 5px;
  padding: 1px 4px;
  font-weight: 700;
}

.lj-cf-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font: 600 10px ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.05em;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
}

.lj-cf-feedback-ok {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #d1fae5;
  display: grid;
  gap: 5px;
}

.lj-cf-feedback-miss {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(244, 63, 94, 0.1);
  border: 1px solid rgba(244, 63, 94, 0.4);
  color: #ffe4e6;
  display: grid;
  gap: 5px;
}

.lj-cf-compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 10px;
}

.lj-screen .lj-cf-root button.lj-cf-compare-card {
  display: grid;
  justify-items: stretch;
  align-content: start;
  gap: 6px;
  width: 100%;
  padding: 14px 15px;
  text-align: left;
  border-radius: 13px;
  background: #0a0a0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #f8fafc;
  cursor: pointer;
}

.lj-screen .lj-cf-root button.lj-cf-compare-card:hover {
  border-color: rgba(56, 189, 248, 0.45);
  background: #0e1218;
}

.lj-cf-chip-bank {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lj-cf-morpheme-btn {
  padding: 7px 13px;
  border-radius: 10px;
  background: #14141a;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f8fafc;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.lj-cf-morpheme-btn:hover:not(:disabled) {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
}

.lj-cf-morpheme-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

@media (max-width: 780px) {
  .lj-cf-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

[data-theme="light"] .lj-cf-header,
[data-theme="light"] .lj-cf-panel {
  background: #ffffff;
  border-color: rgba(19, 40, 62, 0.14);
}

[data-theme="light"] .lj-cf-card,
[data-theme="light"] .lj-cf-kpi,
[data-theme="light"] .lj-cf-morph-stage {
  background: #f8fafc;
  border-color: rgba(19, 40, 62, 0.14);
}

[data-theme="light"] .lj-cf-input,
[data-theme="light"] .lj-cf-word-chip,
[data-theme="light"] .lj-cf-morpheme-btn {
  background: #ffffff;
  border-color: rgba(19, 40, 62, 0.18);
  color: #0f172a;
}

[data-theme="light"] .lj-cf-m-stem,
[data-theme="light"] .lj-cf-kpi-val,
[data-theme="light"] .lj-cf-cell-btn {
  color: #0f172a;
}

[data-theme="light"] .lj-cf-table th {
  background: #f1f5f9;
  color: #475569;
}

[data-theme="light"] .lj-cf-table td,
[data-theme="light"] .lj-cf-table th {
  border-color: rgba(19, 40, 62, 0.12);
}
`;

function speakJp(text: string) {
  speakAiriVoice(text, {
    emotion: 'normal',
    voisonaPresetId: 'dictionary_crisp',
    force: true,
  });
}

function renderMorphText(f: ConjugationFormResult) {
  if (!f.applicable) return <span className="lj-muted">N/A for this class</span>;
  return (
    <span lang="ja">
      <span className="lj-cf-m-stem">{f.stem}</span>
      {f.changedKana && <span className="lj-cf-m-changed">{f.changedKana}</span>}
      {f.tail && <span className="lj-cf-m-tail">{f.tail}</span>}
    </span>
  );
}

export function LivingConjugationForge({
  save,
  update,
  initialView = 'analyzer',
  initialWord,
  onSenseiCue,
  onReward,
}: LivingConjugationForgeProps) {
  const [view, setView] = useState<ForgeViewTab>(initialView);
  const [jpOnly, setJpOnly] = useState(false);

  // Open vocabulary index across all 4 sources (zero arbitrary caps)
  const vocabIndex = useMemo(() => buildConjugationVocabularyIndex(save), [save]);
  const indexStats = useMemo(() => getConjugationIndexStats(vocabIndex), [vocabIndex]);
  const progress = useMemo(() => summarizeConjugationProgress(save), [save]);

  // Analyzer state
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<ConjugationWordClass | 'all'>('all');
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [selectedLexeme, setSelectedLexeme] = useState<ConjugationLexeme>(() => {
    if (initialWord) {
      const found = vocabIndex.find((x) => x.surface === initialWord);
      if (found) return found;
    }
    return vocabIndex.find((x) => x.surface === '待つ') ?? vocabIndex[0];
  });
  const [ambigCandidates, setAmbigCandidates] = useState<AmbiguousCandidate[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [customReading, setCustomReading] = useState('');
  const [customMeaning, setCustomMeaning] = useState('');
  const [spotlightKey, setSpotlightKey] = useState<ConjugationFormKey>('polite_nonpast');
  const [compareKeys, setCompareKeys] = useState<ConjugationFormKey[]>(['plain_nonpast', 'te_iru', 'plain_past']);

  // Tense & -ing state
  const [tenseGroup, setTenseGroup] = useState<'all' | 'present' | 'past' | 'future'>('all');

  // Form Forge state
  const [presetId, setPresetId] = useState<string>(FORM_FORGE_PRESETS[0].id);
  const [formInputMode, setFormInputMode] = useState<'type' | 'chips'>('type');
  const [formIdx, setFormIdx] = useState(0);
  const [formAnswer, setFormAnswer] = useState('');
  const [formHintOpen, setFormHintOpen] = useState(false);
  const [formGrade, setFormGrade] = useState<ForgeGradeResult | null>(null);
  const formStartRef = useRef<number>(Date.now());

  // Sentence Forge state
  const [sfModuleFilter, setSfModuleFilter] = useState<string>('all');
  const [sfBandFilter, setSfBandFilter] = useState<string>('all');
  const [sfMode, setSfMode] = useState<'type' | 'tiles'>('type');
  const [sfIdx, setSfIdx] = useState(0);
  const [sfAnswer, setSfAnswer] = useState('');
  const [sfTilesPlaced, setSfTilesPlaced] = useState<string[]>([]);
  const [sfHintOpen, setSfHintOpen] = useState(false);
  const [sfGrade, setSfGrade] = useState<ForgeGradeResult | null>(null);
  const sfStartRef = useRef<number>(Date.now());

  // Sentence Surgery state
  const [sgKindFilter, setSgKindFilter] = useState<SurgeryTransformKind | 'all'>('all');
  const [sgModuleFilter, setSgModuleFilter] = useState<string>('all');
  const [sgIdx, setSgIdx] = useState(0);
  const [sgAnswer, setSgAnswer] = useState('');
  const [sgGrade, setSgGrade] = useState<ForgeGradeResult | null>(null);
  const sgStartRef = useRef<number>(Date.now());

  // Curriculum state
  const [activeModIdx, setActiveModIdx] = useState(0);
  const [modPick, setModPick] = useState<Record<string, number>>({});

  // Sync external initialWord if launched from reference tab
  useEffect(() => {
    if (!initialWord) return;
    const match = vocabIndex.find((x) => x.surface === initialWord);
    if (match) {
      setSelectedLexeme(match);
      const parsed = parseCustomConjugationWord(match.surface, match.reading, match.wordClass, match.meaning);
      setAmbigCandidates(parsed.ambiguousCandidates);
    }
  }, [initialWord, vocabIndex]);

  const searchMatches = useMemo(
    () =>
      searchConjugationLexicon(vocabIndex, searchQuery, {
        wordClass: classFilter,
      }),
    [vocabIndex, searchQuery, classFilter]
  );
  const visibleMatches = showAllMatches ? searchMatches : searchMatches.slice(0, 48);

  const conjMap = useMemo(() => conjugateLexeme(selectedLexeme), [selectedLexeme]);
  const spotlightForm = conjMap[spotlightKey] ?? conjMap.plain_nonpast;
  const polarityMatrix = useMemo(() => buildPolarityAspectMatrix(selectedLexeme), [selectedLexeme]);
  const subjectParadigm = useMemo(() => buildSubjectQuestionParadigm(selectedLexeme), [selectedLexeme]);

  // Queues
  const formQueue = useMemo(
    () =>
      buildFormDrillQueue(vocabIndex, {
        presetId,
        customLexeme: presetId === 'custom_selected' ? selectedLexeme : undefined,
      }),
    [vocabIndex, presetId, selectedLexeme]
  );
  const activeFormItem = formQueue[formIdx] ?? formQueue[0];

  const sentenceQueue = useMemo(
    () =>
      buildSentenceDrillQueue({
        moduleId: sfModuleFilter,
        band: sfBandFilter === 'all' ? 'all' : (sfBandFilter as typeof SENTENCE_FORGE_CHALLENGES[number]['band']),
      }),
    [sfModuleFilter, sfBandFilter]
  );
  const activeSentence = sentenceQueue[sfIdx] ?? sentenceQueue[0];

  const surgeryQueue = useMemo(
    () =>
      buildSurgeryDrillQueue({
        kind: sgKindFilter,
        moduleId: sgModuleFilter,
      }),
    [sgKindFilter, sgModuleFilter]
  );
  const activeSurgery = surgeryQueue[sgIdx] ?? surgeryQueue[0];

  const activeModule = CONJUGATION_CURRICULUM_MODULES[activeModIdx] ?? CONJUGATION_CURRICULUM_MODULES[0];
  const savedConj = save?.living?.grammar?.conjugation;

  const filteredTenseRows = useMemo(
    () =>
      tenseGroup === 'all'
        ? ENGLISH_JAPANESE_TENSE_MATRIX
        : ENGLISH_JAPANESE_TENSE_MATRIX.filter((r) => r.group === tenseGroup),
    [tenseGroup]
  );

  function selectWord(lex: ConjugationLexeme) {
    setSelectedLexeme(lex);
    const parsed = parseCustomConjugationWord(lex.surface, lex.reading, lex.wordClass, lex.meaning);
    setAmbigCandidates(parsed.ambiguousCandidates);
    const forms = conjugateLexeme(lex);
    if (!forms[spotlightKey].applicable) {
      setSpotlightKey('plain_nonpast');
    }
    speakJp(lex.reading);
    onSenseiCue?.({
      jpLead: `${lex.surface}（${lex.reading}）`,
      enBody: `${WORD_CLASS_META[lex.wordClass].label}: ${WORD_CLASS_META[lex.wordClass].summary}`,
      badge: WORD_CLASS_META[lex.wordClass].shortLabel,
      state: 'study',
      speakJp: lex.reading,
    });
  }

  function handleCustomParse() {
    if (!customInput.trim()) return;
    const { lexeme, ambiguousCandidates } = parseCustomConjugationWord(
      customInput,
      customReading || undefined,
      undefined,
      customMeaning || undefined
    );
    setSelectedLexeme(lexeme);
    setAmbigCandidates(ambiguousCandidates);
    setSpotlightKey('polite_nonpast');
    speakJp(lexeme.reading);
    onSenseiCue?.({
      jpLead: `${lexeme.surface}（${lexeme.reading}）`,
      enBody: ambiguousCandidates.length > 0
        ? `Class ambiguity detected! Pick the exact reading/class below (${ambiguousCandidates.map((c) => `${c.surface}: ${c.wordClass}`).join(' vs ')}).`
        : `Parsed as ${WORD_CLASS_META[lexeme.wordClass].label}. You can override the class anytime.`,
      badge: 'Custom Word',
      state: 'guide',
      speakJp: lexeme.reading,
    });
  }

  function submitFormForge() {
    if (!activeFormItem) return;
    const elapsedMs = Math.max(400, Date.now() - formStartRef.current);
    const result = gradeFormForgeAttempt(activeFormItem.lexeme, activeFormItem.formKey, formAnswer);
    setFormGrade(result);
    playSound(result.correct ? 'correct' : 'wrong');
    speakJp(result.correct ? result.expectedReading : result.feedbackJp);
    onSenseiCue?.({
      jpLead: result.feedbackJp,
      enBody: result.feedbackEn,
      badge: result.correct ? 'Form Cleared' : 'Adjust Form',
      state: result.correct ? 'match' : 'correct',
      speakJp: result.expectedReading,
    });
    if (update) {
      update((prev) =>
        recordConjugationForgeOutcome(prev, {
          kind: 'form',
          itemId: activeFormItem.id,
          wordSurface: activeFormItem.lexeme.surface,
          wordClass: activeFormItem.lexeme.wordClass,
          formKey: activeFormItem.formKey,
          correct: result.correct,
          assisted: formHintOpen || formInputMode === 'chips',
          typedInput: formInputMode === 'type',
          jpOnly,
          elapsedMs,
        })
      );
    }
    if (result.correct && !formHintOpen && formInputMode === 'type') {
      onReward?.(`Form verified: ${activeFormItem.lexeme.surface}`);
    }
  }

  function submitSentenceForge() {
    if (!activeSentence) return;
    const candidate = sfMode === 'tiles' ? sfTilesPlaced.join('') : sfAnswer;
    const elapsedMs = Math.max(500, Date.now() - sfStartRef.current);
    const result = gradeSentenceForgeAttempt(activeSentence, candidate);
    setSfGrade(result);
    playSound(result.correct ? 'correct' : 'wrong');
    speakJp(result.correct ? activeSentence.sampleReading : result.feedbackJp);
    onSenseiCue?.({
      jpLead: result.feedbackJp,
      enBody: result.feedbackEn,
      badge: result.correct ? 'Sentence Forged' : 'Check Structure',
      state: result.correct ? 'match' : 'correct',
      speakJp: activeSentence.sampleReading,
    });
    if (update) {
      update((prev) =>
        recordConjugationForgeOutcome(prev, {
          kind: 'sentence',
          itemId: activeSentence.id,
          wordSurface: activeSentence.wordSurface,
          wordClass: activeSentence.wordClass,
          formKey: activeSentence.formKey,
          moduleId: activeSentence.moduleId,
          correct: result.correct,
          assisted: sfHintOpen,
          typedInput: sfMode === 'type',
          jpOnly,
          elapsedMs,
        })
      );
    }
    if (result.correct) {
      onReward?.(`Sentence solved: ${activeSentence.id}`);
    }
  }

  function submitSurgery() {
    if (!activeSurgery) return;
    const elapsedMs = Math.max(500, Date.now() - sgStartRef.current);
    const result = gradeSentenceSurgeryAttempt(activeSurgery, sgAnswer);
    setSgGrade(result);
    playSound(result.correct ? 'correct' : 'wrong');
    speakJp(result.correct ? activeSurgery.targetReading : result.feedbackJp);
    onSenseiCue?.({
      jpLead: result.feedbackJp,
      enBody: result.feedbackEn,
      badge: result.correct ? 'Surgery Clean' : 'Check Diff',
      state: result.correct ? 'match' : 'correct',
      speakJp: activeSurgery.targetReading,
    });
    if (update) {
      update((prev) =>
        recordConjugationForgeOutcome(prev, {
          kind: 'surgery',
          itemId: activeSurgery.id,
          wordSurface: activeSurgery.wordSurface,
          wordClass: activeSurgery.wordClass,
          formKey: activeSurgery.formKey,
          moduleId: activeSurgery.moduleId,
          correct: result.correct,
          assisted: false,
          typedInput: true,
          jpOnly,
          elapsedMs,
        })
      );
    }
    if (result.correct) {
      onReward?.(`Surgery clean: ${activeSurgery.goalLabel}`);
    }
  }

  function handleCurriculumCheck(optionIdx: number) {
    const chk = activeModule.check;
    setModPick((prev) => ({ ...prev, [activeModule.id]: optionIdx }));
    const ok = optionIdx === chk.correctIndex;
    playSound(ok ? 'correct' : 'wrong');
    speakJp(ok ? chk.explanationJp : chk.optionsReading[optionIdx] || chk.optionsJp[optionIdx]);
    onSenseiCue?.({
      jpLead: ok ? chk.explanationJp : 'もう一度比べてみよう。',
      enBody: chk.explanationEn,
      badge: ok ? `Module ${activeModule.number} Cleared` : 'Try Again',
      state: ok ? 'match' : 'correct',
      speakJp: chk.explanationJp,
    });
    if (update) {
      update((prev) =>
        recordConjugationForgeOutcome(prev, {
          kind: 'curriculum_check',
          itemId: chk.id,
          wordSurface: chk.wordSurface,
          wordClass: chk.wordClass,
          formKey: chk.formKey,
          moduleId: activeModule.id,
          correct: ok,
          assisted: false,
          typedInput: false,
          jpOnly,
          elapsedMs: 4000,
        })
      );
    }
  }

  return (
    <div className="lj-cf-root" data-testid="living-conjugation-forge">
      <style>{FORGE_SCOPED_CSS}</style>

      {/* Top Noir Header + Live KPI Strip */}
      <section className="lj-cf-header">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ display: 'grid', gap: 3 }}>
            <span className="lj-kicker">Practical Conjugation &amp; Sentence Forge · 活用・文作り</span>
            <h2 style={{ margin: 0, fontSize: 22, letterSpacing: '-0.02em' }}>
              Surgical Morphology, Tense, -ing &amp; Sentence Lab
            </h2>
            <small className="lj-muted">
              Open index of {indexStats.total.toLocaleString()} eligible words (zero hard caps) plus custom word parsing,
              10-module sentence syllabus, {SENTENCE_FORGE_CHALLENGES.length} sentence challenges, and {SENTENCE_SURGERY_DRILLS.length} surgery drills.
            </small>
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="lj-mini-btn"
              data-testid="forge-jp-only-toggle"
              aria-pressed={jpOnly}
              onClick={() => setJpOnly((v) => !v)}
            >
              {jpOnly ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{jpOnly ? 'JP-First ON' : 'EN Support ON'}</span>
            </button>
          </div>
        </div>

        <ProgressiveFluxBar
          progress={Math.round(((progress.sentencesSolved + progress.surgerySolved + progress.modulesChecked) / (SENTENCE_FORGE_CHALLENGES.length + SENTENCE_SURGERY_DRILLS.length + CONJUGATION_CURRICULUM_MODULES.length)) * 100)}
          size="sm"
          tone="emerald"
          label="Conjugation & Sentence Forge Progress"
          sublabel={`${progress.sentencesSolved}/${SENTENCE_FORGE_CHALLENGES.length} sentences · ${progress.surgerySolved}/${SENTENCE_SURGERY_DRILLS.length} surgery · ${progress.modulesChecked}/${progress.moduleTotal} modules`}
          data-testid="forge-mastery-flux"
        />

        <div className="lj-cf-kpi-grid">
          <div className="lj-cf-kpi">
            <span className="lj-cf-kpi-label">Open Index</span>
            <div className="lj-cf-kpi-val">
              <OdometerCounter value={indexStats.total} />
              <small>words</small>
            </div>
          </div>
          <div className="lj-cf-kpi">
            <span className="lj-cf-kpi-label">Form Recall</span>
            <div className="lj-cf-kpi-val">
              <OdometerCounter value={progress.cleanPasses} />
              <small>/ {progress.totalAttempts} ({progress.accuracyPct}%)</small>
            </div>
          </div>
          <div className="lj-cf-kpi">
            <span className="lj-cf-kpi-label">Sentences Forged</span>
            <div className="lj-cf-kpi-val">
              <OdometerCounter value={progress.sentencesSolved} />
              <small>/ {SENTENCE_FORGE_CHALLENGES.length}</small>
            </div>
          </div>
          <div className="lj-cf-kpi">
            <span className="lj-cf-kpi-label">Surgery Drills</span>
            <div className="lj-cf-kpi-val">
              <OdometerCounter value={progress.surgerySolved} />
              <small>/ {SENTENCE_SURGERY_DRILLS.length}</small>
            </div>
          </div>
        </div>
      </section>

      {/* Internal Forge Studio Tabs */}
      <SegmentedPillTabs
        items={FORGE_TAB_ITEMS}
        value={view}
        onChange={(next) => {
          playSound('uiClick');
          setView(next);
        }}
        size="sm"
        variant="glass"
        ariaLabel="Conjugation Forge views"
        data-testid="forge-view-tabs"
      />

      {/* VIEW 1: OPEN WORD ANALYZER */}
      {view === 'analyzer' && (
        <div className="lj-cf-panel" data-testid="forge-analyzer-view">
          <div className="lj-cf-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="lj-native-label" style={{ marginBottom: 0 }}>
                Open Lexicon Search ({searchMatches.length.toLocaleString()} {searchMatches.length === 1 ? 'match' : 'matches'}) · Drills + Senses + Field Archive + Lexicon
              </span>
              <span className="lj-cf-badge">
                Previewing is study exposure (E0)
              </span>
            </div>

            <div className="lj-cf-search-row">
              <input
                type="text"
                className="lj-cf-input"
                data-testid="forge-word-search"
                placeholder="Search kanji, kana, romaji, or meaning (e.g. 帰る, kaeru, wait, quiet, する)..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowAllMatches(false);
                }}
              />
              {searchQuery && (
                <button type="button" className="lj-mini-btn" onClick={() => setSearchQuery('')}>
                  <X size={13} /> Clear
                </button>
              )}
            </div>

            <SegmentedPillTabs
              items={CLASS_FILTER_ITEMS}
              value={classFilter}
              onChange={(c) => {
                setClassFilter(c);
                setShowAllMatches(false);
              }}
              size="sm"
              variant="ink"
              ariaLabel="Filter by word class"
            />

            <div className="lj-cf-word-grid">
              {visibleMatches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selectedLexeme.id === item.id}
                  className="lj-cf-word-chip"
                  onClick={() => selectWord(item)}
                >
                  <strong lang="ja">{item.surface}</strong>
                  <span style={{ color: '#94a3b8', fontSize: 11 }}>{WORD_CLASS_META[item.wordClass].shortLabel}</span>
                </button>
              ))}
              {searchMatches.length > visibleMatches.length && (
                <button
                  type="button"
                  className="lj-mini-btn"
                  onClick={() => setShowAllMatches(true)}
                >
                  Show all {searchMatches.length.toLocaleString()} matches
                </button>
              )}
            </div>

            {/* Custom Word Parser */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <input
                type="text"
                className="lj-cf-input"
                data-testid="forge-custom-word-input"
                placeholder="Custom word (e.g. 帰る, 料理する)"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                style={{ flex: '1 1 200px' }}
              />
              <input
                type="text"
                className="lj-cf-input"
                placeholder="Reading (opt.)"
                value={customReading}
                onChange={(e) => setCustomReading(e.target.value)}
                style={{ flex: '1 1 150px' }}
              />
              <input
                type="text"
                className="lj-cf-input"
                placeholder="Meaning (opt.)"
                value={customMeaning}
                onChange={(e) => setCustomMeaning(e.target.value)}
                style={{ flex: '1 1 160px' }}
              />
              <button
                type="button"
                className="lj-primary"
                data-testid="forge-custom-parse-btn"
                onClick={handleCustomParse}
              >
                <Plus size={14} /> Analyze
              </button>
            </div>
          </div>

          {/* Class Disambiguation Banner */}
          {(ambigCandidates.length > 0 || selectedLexeme.confidence === 'heuristic') && (
            <div className="lj-cf-card" data-testid="forge-disambiguator" style={{ borderColor: 'rgba(251, 191, 36, 0.4)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ color: '#fde68a', fontSize: 13 }}>
                  Transparent Class Disambiguator · Override anytime
                </strong>
                <span className="lj-cf-badge">{selectedLexeme.confidence}</span>
              </div>
              {ambigCandidates.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                  {ambigCandidates.map((cand) => (
                    <button
                      key={`${cand.surface}:${cand.wordClass}`}
                      type="button"
                      className="lj-cf-word-chip"
                      aria-pressed={selectedLexeme.surface === cand.surface && selectedLexeme.wordClass === cand.wordClass}
                      onClick={() => {
                        const parsed = parseCustomConjugationWord(cand.surface, cand.reading, cand.wordClass, cand.meaning);
                        setSelectedLexeme(parsed.lexeme);
                        speakJp(cand.reading);
                      }}
                    >
                      <strong lang="ja">{cand.surface}</strong>
                      <span>({WORD_CLASS_META[cand.wordClass].shortLabel}: {cand.meaning})</span>
                    </button>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {(['godan', 'ichidan', 'suru', 'kuru', 'i_adj', 'na_adj', 'noun_copula'] as ConjugationWordClass[]).map((wc) => (
                  <button
                    key={wc}
                    type="button"
                    className="lj-mini-btn"
                    aria-pressed={selectedLexeme.wordClass === wc}
                    onClick={() => {
                      const updated = parseCustomConjugationWord(selectedLexeme.surface, selectedLexeme.reading, wc, selectedLexeme.meaning);
                      setSelectedLexeme(updated.lexeme);
                    }}
                  >
                    {WORD_CLASS_META[wc].shortLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Changed-Kana Morphology Spotlight */}
          <SpotlightGlowCard glowColor="blue" intensity="subtle" padding="md">
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center' }}>
                  <span className="lj-pass-pill" style={{ borderColor: WORD_CLASS_META[selectedLexeme.wordClass].accent }}>
                    {WORD_CLASS_META[selectedLexeme.wordClass].label}
                    {selectedLexeme.godanEnding ? ` (-${selectedLexeme.godanEnding})` : ''}
                  </span>
                  <span className="lj-cf-badge">{spotlightForm.label}</span>
                  {spotlightForm.isConstruction && (
                    <span className="lj-cf-badge" style={{ color: '#a78bfa' }}>Construction</span>
                  )}
                  {selectedLexeme.exception !== 'none' && (
                    <span className="lj-cf-badge" style={{ color: '#fbbf24' }}>Exception: {selectedLexeme.exception}</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="lj-audio" onClick={() => speakJp(spotlightForm.reading || selectedLexeme.reading)}>
                    <Volume2 size={15} /> Hear
                  </button>
                  <button
                    type="button"
                    className="lj-mini-btn"
                    onClick={() => {
                      setPresetId('custom_selected');
                      setFormIdx(0);
                      setFormAnswer('');
                      setFormGrade(null);
                      setView('form_forge');
                    }}
                  >
                    Drill this word <ArrowRight size={13} />
                  </button>
                </div>
              </div>

              <div className="lj-cf-morph-stage" data-testid="forge-morph-spotlight">
                {renderMorphText(spotlightForm)}
              </div>

              <div style={{ textAlign: 'center', display: 'grid', gap: 3 }}>
                <div style={{ fontSize: 14, color: '#cbd5e1' }}>
                  <span lang="ja">{spotlightForm.reading}</span>
                  {!jpOnly && <> · <strong>{spotlightForm.meaningHint}</strong></>}
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  <span className="lj-cf-m-stem">Unchanged stem</span> · <span className="lj-cf-m-changed">Changed kana</span> · <span className="lj-cf-m-tail">Attached tail</span>
                </div>
                <p className="lj-muted" style={{ margin: '4px auto 0', maxWidth: 680, fontSize: 12.5 }}>
                  {spotlightForm.notes}
                </p>
              </div>
            </div>
          </SpotlightGlowCard>

          {/* 4x4 Plain / Polite / Progressive / Polarity Matrix */}
          <div className="lj-cf-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="lj-native-label" style={{ marginBottom: 0 }}>
                Polarity &amp; Aspect Matrix · Click Any Cell to Spotlight &amp; Hear
              </span>
              <span className="lj-cf-badge">{selectedLexeme.surface} ({selectedLexeme.reading})</span>
            </div>
            <div className="lj-cf-matrix-wrap">
              <table className="lj-cf-table" data-testid="forge-4x4-matrix">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Nonpast Aff.</th>
                    <th>Nonpast Neg.</th>
                    <th>Past Aff.</th>
                    <th>Past Neg.</th>
                  </tr>
                </thead>
                <tbody>
                  {polarityMatrix.map((row) => (
                    <tr key={row.rowId}>
                      <td>
                        <strong>{row.label}</strong>
                        <div style={{ fontSize: 10.5, color: '#94a3b8' }} lang="ja">{row.jpLabel}</div>
                      </td>
                      {[row.nonpastAff, row.nonpastNeg, row.pastAff, row.pastNeg].map((cell, ci) => (
                        <td key={ci}>
                          {cell && cell.applicable ? (
                            <button
                              type="button"
                              className="lj-cf-cell-btn"
                              onClick={() => {
                                setSpotlightKey(cell.key);
                                speakJp(cell.reading);
                              }}
                            >
                              {renderMorphText(cell)}
                              <span style={{ fontSize: 10.5, color: '#94a3b8' }} lang="ja">{cell.reading}</span>
                            </button>
                          ) : (
                            <span className="lj-muted">N/A</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Side-by-Side Form Comparator */}
          <div className="lj-cf-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="lj-native-label" style={{ marginBottom: 0 }}>
                Side-by-Side Form Comparator (Select up to 4)
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {COMPARE_FORM_OPTIONS.map((opt) => {
                const active = compareKeys.includes(opt.key);
                const applicable = conjMap[opt.key]?.applicable;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className="lj-mini-btn"
                    disabled={!applicable}
                    aria-pressed={active}
                    onClick={() => {
                      setCompareKeys((prev) =>
                        prev.includes(opt.key)
                          ? prev.length > 1 ? prev.filter((k) => k !== opt.key) : prev
                          : [...prev.slice(-3), opt.key]
                      );
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="lj-cf-compare-grid">
              {compareKeys.map((ck) => {
                const f = conjMap[ck];
                if (!f) return null;
                return (
                  <button
                    key={ck}
                    type="button"
                    className="lj-cf-compare-card"
                    onClick={() => {
                      if (f.applicable) {
                        setSpotlightKey(ck);
                        speakJp(f.reading);
                      }
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="lj-cf-badge">{f.label}</span>
                      {f.applicable && <Volume2 size={12} />}
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 700, whiteSpace: 'nowrap' }}>{renderMorphText(f)}</div>
                    <small className="lj-muted" lang="ja">{f.reading}</small>
                    {!jpOnly && <small className="lj-muted">{f.meaningHint}</small>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subject / Topic / Question Paradigm */}
          <div className="lj-cf-card">
            <span className="lj-native-label" style={{ marginBottom: 0 }}>
              Subject &amp; Question Paradigm · Japanese Does NOT Conjugate by Person!
            </span>
            <small className="lj-muted">
              Notice how the verb/predicate stays identical across I, You, He/She, We, and They. Natural speech omits pronouns whenever context is clear.
            </small>
            <div className="lj-cf-matrix-wrap">
              <table className="lj-cf-table" data-testid="forge-subject-paradigm">
                <thead>
                  <tr>
                    <th>Subject / Context</th>
                    <th>Affirmative</th>
                    <th>Negative</th>
                    <th>Polite Q</th>
                    <th>Invitation Neg. Q</th>
                    <th>Casual Neg. Q</th>
                  </tr>
                </thead>
                <tbody>
                  {subjectParadigm.map((row) => (
                    <tr key={row.personLabel}>
                      <td>
                        <strong>{row.personLabel}</strong>
                        <div style={{ fontSize: 10, color: '#94a3b8' }}>{row.pronounNote}</div>
                      </td>
                      <td lang="ja">{row.affNonpast}</td>
                      <td lang="ja">{row.negNonpast}</td>
                      <td lang="ja">{row.politeQuestion}</td>
                      <td lang="ja">{row.invitationNegQ}</td>
                      <td lang="ja">{row.casualNegQ}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: ENGLISH TENSE & "-ING" COUNTERPARTS STUDIO */}
      {view === 'tense_ing' && (
        <div className="lj-cf-panel" data-testid="forge-tense-ing-view">
          <div className="lj-cf-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="lj-native-label" style={{ marginBottom: 0 }}>
                13-Row English Tense &amp; Aspect to Natural Japanese Matrix
              </span>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {(['all', 'present', 'past', 'future'] as const).map((g) => (
                  <button key={g} type="button" className="lj-mini-btn" aria-pressed={tenseGroup === g} onClick={() => setTenseGroup(g)}>
                    {g.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="lj-cf-matrix-wrap">
              <table className="lj-cf-table is-prose-matrix" data-testid="forge-tense-matrix">
                <thead>
                  <tr>
                    <th>English Concept</th>
                    <th>Natural Japanese</th>
                    <th>Japanese Structure</th>
                    <th>Explanation</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTenseRows.map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.englishConcept}</strong></td>
                      <td>
                        <button type="button" className="lj-cf-cell-btn" onClick={() => speakJp(row.reading)}>
                          <strong lang="ja">{row.jpExample}</strong>
                          <span style={{ fontSize: 10.5, color: '#94a3b8' }} lang="ja">{row.reading}</span>
                          {!jpOnly && <span style={{ fontSize: 11, color: '#cbd5e1' }}>{row.enTranslation}</span>}
                        </button>
                      </td>
                      <td><span className="lj-cf-badge">{row.japaneseStructure}</span></td>
                      <td style={{ fontSize: 11.5, color: '#cbd5e1' }}>
                        {row.explanation}
                        {row.nearbyAlternative && (
                          <div style={{ marginTop: 4, color: '#7dd3fc' }} lang="ja">
                            Alt: {row.nearbyAlternative.jp} ({row.nearbyAlternative.nuance})
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lj-cf-card">
            <span className="lj-native-label" style={{ marginBottom: 0 }}>
              10-Row English "-ing" Counterparts Cluster (Not Just One Continuous Form!)
            </span>
            <div className="lj-cf-matrix-wrap">
              <table className="lj-cf-table is-prose-matrix" data-testid="forge-ing-matrix">
                <thead>
                  <tr>
                    <th>English Function</th>
                    <th>Japanese Equivalent</th>
                    <th>Pattern</th>
                    <th>What You Discover</th>
                  </tr>
                </thead>
                <tbody>
                  {ENGLISH_ING_COUNTERPARTS.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.englishFunction}</strong>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>"{row.englishExample}"</div>
                      </td>
                      <td>
                        <button type="button" className="lj-cf-cell-btn" onClick={() => speakJp(row.reading)}>
                          <strong lang="ja">{row.jpExample}</strong>
                          <span style={{ fontSize: 10.5, color: '#94a3b8' }} lang="ja">{row.reading}</span>
                        </button>
                      </td>
                      <td><span className="lj-cf-badge">{row.structureLabel}</span></td>
                      <td style={{ fontSize: 11.5, color: '#cbd5e1' }}>
                        {row.discoveryNote}
                        {row.contrastPair && (
                          <div style={{ marginTop: 4, color: '#fcd34d' }}>
                            Contrast: <span lang="ja">{row.contrastPair.jp}</span> ({row.contrastPair.nuance})
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lj-cf-card">
            <span className="lj-native-label" style={{ marginBottom: 0 }}>
              て-Form Family (9 Everyday Power Patterns)
            </span>
            <div className="lj-cf-compare-grid">
              {TE_FORM_FAMILY.map((item) => (
                <button key={item.id} type="button" className="lj-cf-compare-card" onClick={() => speakJp(item.reading)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="lj-cf-badge">{item.pattern}</span>
                    <Volume2 size={12} />
                  </div>
                  <strong style={{ fontSize: 13 }}>{item.label}</strong>
                  <div lang="ja" style={{ fontSize: 14, color: '#f8fafc' }}>{item.jpExample}</div>
                  {!jpOnly && <small className="lj-muted">{item.en}</small>}
                  {item.contractionNote && <small style={{ color: '#fbbf24' }}>Contraction: {item.contractionNote}</small>}
                </button>
              ))}
            </div>
          </div>

          <div className="lj-cf-card">
            <span className="lj-native-label" style={{ marginBottom: 0 }}>
              Question Formation &amp; Natural Short Answers
            </span>
            <div className="lj-cf-compare-grid">
              {SUBJECT_QUESTION_GUIDE.map((q) => (
                <button key={q.id} type="button" className="lj-cf-compare-card" onClick={() => speakJp(q.reading)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="lj-cf-badge">{q.label}</span>
                    <span className="lj-cf-badge">{q.register}</span>
                  </div>
                  <div lang="ja" style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>{q.jpExample}</div>
                  <small className="lj-muted" lang="ja">Reply: {q.naturalShortAnswer}</small>
                  {!jpOnly && <small className="lj-muted">{q.note}</small>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: FORM FORGE (TYPED OR GUIDED CHIP ASSEMBLY) */}
      {view === 'form_forge' && activeFormItem && (
        <div className="lj-cf-panel" data-testid="forge-form-practice-view">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {FORM_FORGE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="lj-mini-btn"
                aria-pressed={presetId === p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setFormIdx(0);
                  setFormAnswer('');
                  setFormGrade(null);
                  setFormHintOpen(false);
                  formStartRef.current = Date.now();
                }}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              className="lj-mini-btn"
              aria-pressed={presetId === 'custom_selected'}
              onClick={() => {
                setPresetId('custom_selected');
                setFormIdx(0);
                setFormAnswer('');
                setFormGrade(null);
                formStartRef.current = Date.now();
              }}
            >
              Active word: {selectedLexeme.surface}
            </button>
          </div>

          <SpotlightGlowCard glowColor="purple" intensity="subtle" padding="md">
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="lj-pass-pill">
                  {formIdx + 1} / {formQueue.length} · {WORD_CLASS_META[activeFormItem.lexeme.wordClass].shortLabel}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="lj-mini-btn" aria-pressed={formInputMode === 'type'} onClick={() => setFormInputMode('type')}>
                    Type Japanese
                  </button>
                  <button type="button" className="lj-mini-btn" aria-pressed={formInputMode === 'chips'} onClick={() => setFormInputMode('chips')}>
                    Guided Chips
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 4 }}>
                <span className="lj-native-label">Base Word &amp; Target Form</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 10 }}>
                  <strong lang="ja" style={{ fontSize: 30 }}>{activeFormItem.lexeme.surface}</strong>
                  <span lang="ja" className="lj-muted">({activeFormItem.lexeme.reading})</span>
                  <ArrowRight size={18} className="lj-muted" />
                  <span className="lj-cf-badge" style={{ fontSize: 12.5, color: '#7dd3fc' }}>
                    {conjugateLexeme(activeFormItem.lexeme)[activeFormItem.formKey].label}
                  </span>
                  <button type="button" className="lj-audio" onClick={() => speakJp(activeFormItem.lexeme.reading)}>
                    <Volume2 size={14} /> Hear base
                  </button>
                </div>
                {!jpOnly && (
                  <small className="lj-muted">Goal: {activeFormItem.clueEn}</small>
                )}
              </div>

              {formInputMode === 'type' ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="lj-cf-input"
                    data-testid="forge-form-input"
                    lang="ja"
                    placeholder="Type the conjugated Japanese form..."
                    value={formAnswer}
                    onChange={(e) => setFormAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitFormForge();
                    }}
                  />
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  <div className="lj-cf-card" lang="ja" style={{ minHeight: 46, fontSize: 20, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>{formAnswer || <span className="lj-muted" style={{ fontSize: 13 }}>Tap morpheme chips below to assemble...</span>}</span>
                    {formAnswer && (
                      <button type="button" className="lj-mini-btn" onClick={() => setFormAnswer('')}>
                        <RotateCcw size={12} /> Clear
                      </button>
                    )}
                  </div>
                  <div className="lj-cf-chip-bank">
                    {activeFormItem.kanaChips.map((chip, idx) => (
                      <button
                        key={`${chip}_${idx}`}
                        type="button"
                        className="lj-cf-morpheme-btn"
                        lang="ja"
                        onClick={() => setFormAnswer((prev) => `${prev}${chip}`)}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <button type="button" className="lj-primary" data-testid="forge-form-submit" onClick={submitFormForge}>
                  Check Form <ArrowRight size={14} />
                </button>
                <button type="button" className="lj-mini-btn" onClick={() => setFormHintOpen((v) => !v)}>
                  {formHintOpen ? 'Hide Hint' : 'Study Hint'}
                </button>
                <button
                  type="button"
                  className="lj-mini-btn"
                  onClick={() => {
                    setFormIdx((i) => (i + 1) % formQueue.length);
                    setFormAnswer('');
                    setFormGrade(null);
                    setFormHintOpen(false);
                    formStartRef.current = Date.now();
                  }}
                >
                  Next Item <ArrowRight size={13} />
                </button>
              </div>

              {formHintOpen && (
                <div className="lj-cf-card" style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  {conjugateLexeme(activeFormItem.lexeme)[activeFormItem.formKey].notes}
                </div>
              )}

              {formGrade && (
                <div className={formGrade.correct ? 'lj-cf-feedback-ok' : 'lj-cf-feedback-miss'} data-testid="forge-form-feedback" role="status">
                  <strong lang="ja">{formGrade.feedbackJp}</strong>
                  <span>{formGrade.feedbackEn}</span>
                  {formGrade.diffSpans && !formGrade.correct && (
                    <div lang="ja" style={{ fontSize: 16, marginTop: 4 }}>
                      {formGrade.diffSpans.map((sp, i) => (
                        <span key={i} className={sp.kind === 'removed' ? 'lj-cf-diff-rem' : sp.kind === 'added' ? 'lj-cf-diff-add' : 'lj-cf-diff-same'}>
                          {sp.text}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </SpotlightGlowCard>
        </div>
      )}

      {/* VIEW 4: CONTEXTUAL SENTENCE FORGE (54 CHALLENGES) */}
      {view === 'sentence_forge' && activeSentence && (
        <div className="lj-cf-panel" data-testid="forge-sentence-view">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <select
              className="lj-cf-input"
              style={{ flex: '0 1 230px' }}
              value={sfModuleFilter}
              onChange={(e) => {
                setSfModuleFilter(e.target.value);
                setSfIdx(0);
                setSfAnswer('');
                setSfTilesPlaced([]);
                setSfGrade(null);
              }}
            >
              <option value="all">All 10 Modules ({SENTENCE_FORGE_CHALLENGES.length})</option>
              {CONJUGATION_CURRICULUM_MODULES.map((m) => (
                <option key={m.id} value={m.id}>{m.number}. {m.titleEn}</option>
              ))}
            </select>
            <select
              className="lj-cf-input"
              style={{ flex: '0 1 170px' }}
              value={sfBandFilter}
              onChange={(e) => {
                setSfBandFilter(e.target.value);
                setSfIdx(0);
                setSfAnswer('');
                setSfTilesPlaced([]);
                setSfGrade(null);
              }}
            >
              <option value="all">All Bands</option>
              <option value="Foundation">Foundation</option>
              <option value="Everyday">Everyday</option>
              <option value="Social">Social</option>
              <option value="Media/Advanced">Media/Advanced</option>
            </select>
            <button type="button" className="lj-mini-btn" aria-pressed={sfMode === 'type'} onClick={() => setSfMode('type')}>
              Type Sentence
            </button>
            <button type="button" className="lj-mini-btn" aria-pressed={sfMode === 'tiles'} onClick={() => setSfMode('tiles')}>
              Tile Assembly
            </button>
          </div>

          <SpotlightGlowCard glowColor="emerald" intensity="subtle" padding="md">
            <div style={{ display: 'grid', gap: 11 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="lj-pass-pill">{sfIdx + 1} / {sentenceQueue.length}</span>
                  <span className="lj-cf-badge">{activeSentence.band}</span>
                  <span className="lj-cf-badge">{activeSentence.register}</span>
                  {savedConj?.sentenceSolvedIds?.includes(activeSentence.id) && (
                    <span className="lj-cf-badge" style={{ color: '#6ee7b7' }}><Check size={11} /> Solved</span>
                  )}
                  {!savedConj?.sentenceSolvedIds?.includes(activeSentence.id) &&
                    savedConj?.recoveredItemIds?.includes(`sentence:${activeSentence.id}`) && (
                      <span className="lj-cf-badge" style={{ color: '#fbbf24' }}>Recovered</span>
                    )}
                </div>
                <button type="button" className="lj-audio" onClick={() => speakJp(activeSentence.situationJp)}>
                  <Volume2 size={14} /> Hear context
                </button>
              </div>

              <div className="lj-cf-card">
                <div lang="ja" style={{ fontSize: 15, color: '#f8fafc', fontWeight: 600 }}>{activeSentence.situationJp}</div>
                {!jpOnly && <small className="lj-muted">{activeSentence.situationEn}</small>}
                <div lang="ja" style={{ fontSize: 16, color: '#7dd3fc', fontWeight: 700, marginTop: 4 }}>{activeSentence.promptJp}</div>
                {!jpOnly && <small style={{ color: '#cbd5e1' }}>{activeSentence.promptEn}</small>}
              </div>

              {sfMode === 'type' ? (
                <input
                  type="text"
                  className="lj-cf-input"
                  data-testid="forge-sentence-input"
                  lang="ja"
                  placeholder="Write your natural Japanese sentence..."
                  value={sfAnswer}
                  onChange={(e) => setSfAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitSentenceForge();
                  }}
                />
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  <div className="lj-cf-card" lang="ja" style={{ minHeight: 46, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    {sfTilesPlaced.length === 0 ? (
                      <span className="lj-muted" style={{ fontSize: 13 }}>Click tiles below in natural Japanese order...</span>
                    ) : (
                      sfTilesPlaced.map((tok, i) => (
                        <button
                          key={`${tok}_${i}`}
                          type="button"
                          className="lj-cf-morpheme-btn"
                          style={{ borderColor: '#38bdf8' }}
                          onClick={() => setSfTilesPlaced((prev) => prev.filter((_, idx) => idx !== i))}
                        >
                          {tok}
                        </button>
                      ))
                    )}
                  </div>
                  <div className="lj-cf-chip-bank">
                    {activeSentence.tokens.slice().reverse().map((tok, i) => {
                      const used = sfTilesPlaced.includes(tok);
                      return (
                        <button
                          key={`${tok}_${i}`}
                          type="button"
                          disabled={used}
                          className="lj-cf-morpheme-btn"
                          lang="ja"
                          onClick={() => {
                            speakJp(tok);
                            setSfTilesPlaced((prev) => [...prev, tok]);
                          }}
                        >
                          {tok}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="lj-primary" data-testid="forge-sentence-submit" onClick={submitSentenceForge}>
                  Check Sentence <ArrowRight size={14} />
                </button>
                <button type="button" className="lj-mini-btn" onClick={() => setSfHintOpen((v) => !v)}>
                  {sfHintOpen ? 'Hide Hint' : 'Hint'}
                </button>
                <button
                  type="button"
                  className="lj-mini-btn"
                  onClick={() => {
                    setSfIdx((i) => (i + 1) % sentenceQueue.length);
                    setSfAnswer('');
                    setSfTilesPlaced([]);
                    setSfGrade(null);
                    setSfHintOpen(false);
                    sfStartRef.current = Date.now();
                  }}
                >
                  Next Challenge <ArrowRight size={13} />
                </button>
              </div>

              {sfHintOpen && (
                <div className="lj-cf-card" style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  {activeSentence.hint}
                </div>
              )}

              {sfGrade && (
                <div className={sfGrade.correct ? 'lj-cf-feedback-ok' : 'lj-cf-feedback-miss'} data-testid="forge-sentence-feedback" role="status">
                  <strong lang="ja">{sfGrade.feedbackJp}</strong>
                  <span>{sfGrade.feedbackEn}</span>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
                    <span lang="ja" style={{ fontSize: 14 }}>Model: {activeSentence.sampleJp}</span>
                    <button type="button" className="lj-mini-btn" onClick={() => speakJp(activeSentence.sampleReading)}>
                      <Volume2 size={12} /> Hear
                    </button>
                  </div>
                </div>
              )}
            </div>
          </SpotlightGlowCard>
        </div>
      )}

      {/* VIEW 5: SENTENCE SURGERY LAB (38 TRANSFORMATION DRILLS) */}
      {view === 'surgery' && activeSurgery && (
        <div className="lj-cf-panel" data-testid="forge-surgery-view">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <select
              className="lj-cf-input"
              style={{ flex: '0 1 200px' }}
              value={sgKindFilter}
              onChange={(e) => {
                setSgKindFilter(e.target.value as SurgeryTransformKind | 'all');
                setSgIdx(0);
                setSgAnswer('');
                setSgGrade(null);
              }}
            >
              {Object.entries(SURGERY_KIND_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>{lbl}</option>
              ))}
            </select>
            <select
              className="lj-cf-input"
              style={{ flex: '0 1 220px' }}
              value={sgModuleFilter}
              onChange={(e) => {
                setSgModuleFilter(e.target.value);
                setSgIdx(0);
                setSgAnswer('');
                setSgGrade(null);
              }}
            >
              <option value="all">All Modules</option>
              {CONJUGATION_CURRICULUM_MODULES.map((m) => (
                <option key={m.id} value={m.id}>{m.number}. {m.titleEn}</option>
              ))}
            </select>
          </div>

          <SpotlightGlowCard glowColor="blue" intensity="subtle" padding="md">
            <div style={{ display: 'grid', gap: 11 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="lj-pass-pill">{sgIdx + 1} / {surgeryQueue.length}</span>
                  <span className="lj-cf-badge">{activeSurgery.goalLabel}</span>
                  {savedConj?.surgerySolvedIds?.includes(activeSurgery.id) && (
                    <span className="lj-cf-badge" style={{ color: '#6ee7b7' }}><Check size={11} /> Solved</span>
                  )}
                  {!savedConj?.surgerySolvedIds?.includes(activeSurgery.id) &&
                    savedConj?.recoveredItemIds?.includes(`surgery:${activeSurgery.id}`) && (
                      <span className="lj-cf-badge" style={{ color: '#fbbf24' }}>Recovered</span>
                    )}
                </div>
                <button type="button" className="lj-audio" onClick={() => speakJp(activeSurgery.sourceReading)}>
                  <Volume2 size={14} /> Hear source
                </button>
              </div>

              <div className="lj-cf-card">
                <span className="lj-native-label" style={{ marginBottom: 0 }}>Source Sentence</span>
                <div lang="ja" style={{ fontSize: 22, fontWeight: 700, color: '#f8fafc' }}>{activeSurgery.sourceJp}</div>
                {!jpOnly && <small className="lj-muted">{activeSurgery.sourceEn}</small>}
              </div>

              <div style={{ display: 'grid', gap: 3 }}>
                <div lang="ja" style={{ fontSize: 14.5, color: '#7dd3fc', fontWeight: 700 }}>
                  <Scissors size={13} style={{ display: 'inline', marginRight: 5 }} />
                  {activeSurgery.instructionJp}
                </div>
                {!jpOnly && <small className="lj-muted">{activeSurgery.instructionEn}</small>}
              </div>

              <input
                type="text"
                className="lj-cf-input"
                data-testid="forge-surgery-input"
                lang="ja"
                placeholder="Type the transformed Japanese sentence..."
                value={sgAnswer}
                onChange={(e) => setSgAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitSurgery();
                }}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="lj-primary" data-testid="forge-surgery-submit" onClick={submitSurgery}>
                  Check Surgery <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  className="lj-mini-btn"
                  onClick={() => {
                    setSgIdx((i) => (i + 1) % surgeryQueue.length);
                    setSgAnswer('');
                    setSgGrade(null);
                    sgStartRef.current = Date.now();
                  }}
                >
                  Next Drill <ArrowRight size={13} />
                </button>
              </div>

              {sgGrade && (
                <div className={sgGrade.correct ? 'lj-cf-feedback-ok' : 'lj-cf-feedback-miss'} data-testid="forge-surgery-feedback" role="status">
                  <strong lang="ja">{sgGrade.feedbackJp}</strong>
                  <span>{sgGrade.feedbackEn}</span>
                  <div className="lj-cf-card" style={{ marginTop: 4 }}>
                    <span className="lj-native-label" style={{ marginBottom: 0 }}>
                      Surgical Span Diff ({activeSurgery.sourceJp} → {activeSurgery.targetJp})
                    </span>
                    <div lang="ja" style={{ fontSize: 18, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                      {computeSpanDiff(activeSurgery.sourceJp, activeSurgery.targetJp).map((sp, i) => (
                        <span key={i} className={sp.kind === 'removed' ? 'lj-cf-diff-rem' : sp.kind === 'added' ? 'lj-cf-diff-add' : 'lj-cf-diff-same'}>
                          {sp.text}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </SpotlightGlowCard>
        </div>
      )}

      {/* VIEW 6: 10-MODULE CURRICULUM EXPLORER */}
      {view === 'curriculum' && (
        <div className="lj-cf-panel" data-testid="forge-curriculum-view">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CONJUGATION_CURRICULUM_MODULES.map((m, i) => {
              const done = Boolean(savedConj?.completedModules?.includes(m.id));
              return (
                <button
                  key={m.id}
                  type="button"
                  className="lj-cf-word-chip"
                  aria-pressed={activeModIdx === i}
                  onClick={() => setActiveModIdx(i)}
                >
                  <span>{done ? '✓ ' : ''}{m.number}.</span>
                  <span>{m.titleEn}</span>
                </button>
              );
            })}
          </div>

          <SpotlightGlowCard glowColor="purple" intensity="subtle" padding="md">
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <span className="lj-kicker">Module {activeModule.number} of 10 · {activeModule.band}</span>
                  <h3 style={{ margin: '2px 0' }}>
                    {activeModule.titleEn} <span lang="ja" className="lj-muted" style={{ fontSize: 15 }}>({activeModule.titleJp})</span>
                  </h3>
                  <p className="lj-muted" style={{ margin: 0, fontSize: 13 }}>{activeModule.summary}</p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="lj-mini-btn"
                    onClick={() => {
                      setSfModuleFilter(activeModule.id);
                      setSfBandFilter('all');
                      setSfIdx(0);
                      setView('sentence_forge');
                    }}
                  >
                    Sentence Drills <ArrowRight size={12} />
                  </button>
                  <button
                    type="button"
                    className="lj-mini-btn"
                    onClick={() => {
                      setSgModuleFilter(activeModule.id);
                      setSgKindFilter('all');
                      setSgIdx(0);
                      setView('surgery');
                    }}
                  >
                    Surgery Drills <ArrowRight size={12} />
                  </button>
                </div>
              </div>

              <div className="lj-cf-card">
                <span className="lj-native-label" style={{ marginBottom: 0 }}>Key Takeaways</span>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4, fontSize: 13, color: '#e2e8f0' }}>
                  {activeModule.keyTakeaways.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>

              <div className="lj-cf-compare-grid">
                {activeModule.examples.map((ex, i) => (
                  <button key={i} type="button" className="lj-cf-compare-card" onClick={() => speakJp(ex.reading)}>
                    <div lang="ja" style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>{ex.jp}</div>
                    {!jpOnly && <small style={{ color: '#cbd5e1' }}>{ex.en}</small>}
                    <small className="lj-muted">{ex.note}</small>
                  </button>
                ))}
              </div>

              {activeModule.contrastTrap && (
                <div className="lj-cf-card" style={{ borderColor: 'rgba(244, 63, 94, 0.35)' }}>
                  <span className="lj-native-label" style={{ marginBottom: 0, color: '#fda4af' }}>Watch Out Trap</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                    <span className="lj-cf-diff-rem" lang="ja">× {activeModule.contrastTrap.wrongJp}</span>
                    <ArrowLeftRight size={14} className="lj-muted" />
                    <span className="lj-cf-diff-add" lang="ja">✓ {activeModule.contrastTrap.rightJp}</span>
                  </div>
                  <small className="lj-muted">{activeModule.contrastTrap.why}</small>
                </div>
              )}

              {/* Interactive Module Check */}
              <div className="lj-cf-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={13} style={{ color: '#a78bfa' }} />
                  <span className="lj-native-label" style={{ marginBottom: 0 }}>Module Check</span>
                </div>
                <div lang="ja" style={{ fontSize: 15, fontWeight: 600, color: '#f8fafc' }}>{activeModule.check.promptJp}</div>
                {!jpOnly && <small className="lj-muted">{activeModule.check.promptEn}</small>}
                <div style={{ display: 'grid', gap: 6 }}>
                  {activeModule.check.optionsJp.map((opt, idx) => {
                    const picked = modPick[activeModule.id];
                    const isSelected = picked === idx;
                    const isRight = idx === activeModule.check.correctIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        className="lj-cf-word-chip"
                        aria-pressed={isSelected}
                        style={{
                          justifyContent: 'space-between',
                          padding: '9px 12px',
                          borderColor: isSelected ? (isRight ? '#10b981' : '#f43f5e') : undefined,
                        }}
                        onClick={() => handleCurriculumCheck(idx)}
                      >
                        <span lang="ja">{opt}</span>
                        {isSelected && <span>{isRight ? '✓' : '×'}</span>}
                      </button>
                    );
                  })}
                </div>
                {modPick[activeModule.id] !== undefined && (
                  <div className={modPick[activeModule.id] === activeModule.check.correctIndex ? 'lj-cf-feedback-ok' : 'lj-cf-feedback-miss'}>
                    <strong lang="ja">{activeModule.check.explanationJp}</strong>
                    <span>{activeModule.check.explanationEn}</span>
                  </div>
                )}
              </div>
            </div>
          </SpotlightGlowCard>
        </div>
      )}
    </div>
  );
}
