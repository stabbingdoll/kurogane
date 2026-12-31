import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  Download,
  Feather,
  Flame,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  addFieldArchiveEntries,
  applyFieldArchiveEnrichment,
  buildFieldMeaningChoices,
  exportFieldArchiveAsTsv,
  extractFieldArchiveCandidates,
  FIELD_ARCHIVE_SAMPLE_PRESETS,
  FIELD_ARCHIVE_SOURCES,
  formatFieldDueLabel,
  getFieldArchiveRetentionForecast,
  getFieldArchiveStats,
  getFieldEntryRetrievabilityPct,
  previewFieldArchiveIntervals,
  recordFieldArchiveReview,
  removeFieldArchiveEntry,
  restoreRemovedFieldArchiveEntry,
  setFieldArchiveRetentionTarget,
  updateFieldArchivePersonalNote,
  type ExtractedFieldCandidate,
  type FieldArchiveEntry,
  type FieldArchiveGeminiEnrichment,
  type FieldArchiveRating,
  type FieldArchiveSourceTag,
} from '../engine/fieldArchiveEngine';
import { ALLOWED_RETENTION_TARGETS } from '../engine/fsrs45';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { inspectJapaneseWord } from '../engine/lexiconInspector';
import { getLivingMatchesForWord } from '../engine/livingBridge';
import { tokenizeWithFurigana } from '../engine/livingBuildDrills';
import { setAiriPreferredOutfit } from '../engine/storage';
import { playSound } from '../engine/soundEngine';
import { romajiToHiragana, katakanaToHiragana } from '../utils/japanese';
import { speakAiriVoice, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import { useLeaveExercise } from './ui/LeaveExerciseDialog';
import type { AiriSpeechPacket } from '../engine/airiFormula';
import type { PlayerSaveData } from '../types/kanji';
import type { ObservatoryMainTab } from './observatory/ObservatoryStudio';
import { AiriCompanion } from './ui/AiriCompanion';
import { DisplayTweakerToggle } from './ui/DisplayTweakerToggle';
import GlowingEffect from './ui/GlowingEffect';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import { PitchAccentBadge } from './ui/PitchAccentBadge';
import { SoundToggle } from './ui/SoundToggle';
import { ThemeModeToggle } from './ui/ThemeModeToggle';
import { VoiceCastToggle } from './ui/VoiceCastToggle';
import './fieldArchive.css';

type ArchiveTab = 'collection' | 'intake' | 'study' | 'recap';
type CollectionFilter = 'all' | 'due' | 'learning' | 'mastered';
type StudyPhase = 'deconstruct' | 'recall' | 'context';

interface FieldArchiveStudioProps {
  save: PlayerSaveData;
  update: Dispatch<SetStateAction<PlayerSaveData>>;
  onBack: () => void;
  close: () => void;
  openCodex: (char: string) => void;
  openLiving?: (target: { routeId?: string; snippetId?: string }) => void;
  openObservatory?: (tab?: ObservatoryMainTab) => void;
  initialTab?: 'collection' | 'intake' | 'study';
}

function InteractiveSentenceLine({
  text,
  save,
  openCodex,
  blankSurface,
  revealed,
}: {
  text: string;
  save: PlayerSaveData;
  openCodex: (ch: string) => void;
  blankSurface?: string;
  revealed?: boolean;
}) {
  const tokens = useMemo(() => tokenizeWithFurigana(text), [text]);

  if (blankSurface && !revealed && text.includes(blankSurface)) {
    const [before, ...rest] = text.split(blankSurface);
    const after = rest.join(blankSurface);
    return (
      <span className="fa-sentence-inline" lang="ja">
        <InteractiveSentenceLine text={before} save={save} openCodex={openCodex} />
        <span className="fa-cloze-blank" aria-label="Missing target word">
          「　　」
        </span>
        <InteractiveSentenceLine text={after} save={save} openCodex={openCodex} />
      </span>
    );
  }

  return (
    <span className="fa-sentence-inline" lang="ja">
      {tokens.map((tok, idx) => {
        if (tok.isPunct) {
          // Trailing punctuation right after a non-punct token is rendered glued to that token below
          if (idx > 0 && !tokens[idx - 1].isPunct) return null;
          return (
            <span key={idx} className="fa-punct">
              {tok.text}
            </span>
          );
        }
        const trailingPunct = tokens[idx + 1]?.isPunct ? tokens[idx + 1].text : null;
        const isTarget = Boolean(blankSurface && tok.text === blankSurface);
        const speakable = /[\u3040-\u30ff\u4e00-\u9faf]/.test(tok.text);
        const node = !speakable ? (
          <span>{tok.text}</span>
        ) : (
          <InteractiveLexiconToken
            surface={tok.text}
            reading={tok.reading}
            showFurigana
            save={save}
            onOpenKanji={openCodex}
            className={`fa-word-token ${isTarget ? 'is-target' : ''}`}
          />
        );
        if (trailingPunct) {
          return (
            <span key={idx} className="fa-token-cluster">
              {node}
              <span className="fa-punct">{trailingPunct}</span>
            </span>
          );
        }
        return <span key={idx}>{node}</span>;
      })}
    </span>
  );
}

export function FieldArchiveStudio({
  save,
  update,
  onBack,
  close,
  openCodex,
  openLiving,
  openObservatory,
  initialTab,
}: FieldArchiveStudioProps) {
  const [tab, setTab] = useState<ArchiveTab>(() => {
    if (initialTab === 'intake') return 'intake';
    if (initialTab === 'study') {
      const hasDue = (save.fieldArchive?.entries ?? []).some(
        (e) => e.srs.state === 'new' || e.srs.dueAt <= Date.now()
      );
      return hasDue ? 'study' : 'collection';
    }
    return 'collection';
  });
  const [studyOrigin, setStudyOrigin] = useState<'collection' | 'intake'>('collection');
  const [intakeFromCollection, setIntakeFromCollection] = useState(false);
  const [filter, setFilter] = useState<CollectionFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<FieldArchiveSourceTag | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState(Date.now);

  // Undo delete toast & inline margin-note editing
  const [undoDeleted, setUndoDeleted] = useState<FieldArchiveEntry | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Intake Desk state
  const [pasteInput, setPasteInput] = useState('');
  const [sourceTag, setSourceTag] = useState<FieldArchiveSourceTag>('NHK / News');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [customEdits, setCustomEdits] = useState<
    Record<string, { reading?: string; meaning?: string; personalNote?: string }>
  >({});

  // Guided Study session state
  const [studyQueueIds, setStudyQueueIds] = useState<string[]>(() => {
    if (initialTab !== 'study') return [];
    const nowTs = Date.now();
    return (save.fieldArchive?.entries ?? [])
      .filter((e) => e.srs.state === 'new' || e.srs.dueAt <= nowTs)
      .map((e) => e.id);
  });
  const [studyCursor, setStudyCursor] = useState(0);
  const [studyPhase, setStudyPhase] = useState<StudyPhase>('deconstruct');
  const [recallUnlocked, setRecallUnlocked] = useState(false);
  const [studyStartedAt, setStudyStartedAt] = useState(Date.now);
  const { requestLeave, leavePending, leaveDialog } = useLeaveExercise(tab === 'study', (pausedMs) => {
    setStudyStartedAt((startedAt) => startedAt + pausedMs);
  });
  const [readingDraft, setReadingDraft] = useState('');
  const [readingChecked, setReadingChecked] = useState<'idle' | 'ok' | 'miss'>('idle');
  const [readingAttempts, setReadingAttempts] = useState(0);
  const [pickedMeaning, setPickedMeaning] = useState<string | null>(null);
  const [meaningWrongOnce, setMeaningWrongOnce] = useState(false);
  const [contextRevealed, setContextRevealed] = useState(false);
  const [contextCheck, setContextCheck] = useState<'idle' | 'ok' | 'miss' | 'peek'>('idle');
  const [contextDraft, setContextDraft] = useState('');
  const [requeueCounts, setRequeueCounts] = useState<Record<string, number>>({});
  const [enrichingId, setEnrichingId] = useState<string | null>(null);
  const [enrichNotice, setEnrichNotice] = useState<string | null>(null);
  const [reviewedCountThisRun, setReviewedCountThisRun] = useState(0);
  const [runXpStart, setRunXpStart] = useState(save.totalXp);
  const [runRequeuedTotal, setRunRequeuedTotal] = useState(0);
  const [runKanjiSynced, setRunKanjiSynced] = useState<string[]>([]);
  const lastAutoSpokenStudyKeyRef = useRef<string>('');

  const buildExampleFallback = (entry: FieldArchiveEntry): string | undefined => {
    const reading = entry.reading?.trim();
    if (!reading || !entry.exampleSentenceJp) return undefined;
    if (entry.surface && entry.surface !== reading && entry.exampleSentenceJp.includes(entry.surface)) {
      return entry.exampleSentenceJp.split(entry.surface).join(reading);
    }
    return reading;
  };

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearInterval(id);
      stopJapaneseSpeech();
    };
  }, []);

  const entries = save.fieldArchive?.entries ?? [];
  const stats = useMemo(() => getFieldArchiveStats(save, now), [save, now]);
  const desiredRetention = save.fieldArchive?.desiredRetention ?? 0.9;
  const retentionForecast = useMemo(
    () => getFieldArchiveRetentionForecast(save, now),
    [save, now]
  );

  function handleExportTsv() {
    if (entries.length === 0) return;
    playSound('choiceSelect');
    const tsv = exportFieldArchiveAsTsv(save);
    const blob = new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kurogane-field-archive-${new Date().toISOString().slice(0, 10)}.tsv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setEnrichNotice(`Exported ${entries.length} specimens as Anki/Yomitan TSV.`);
  }

  const dueEntries = useMemo(
    () => entries.filter((e) => e.srs.state === 'new' || e.srs.dueAt <= now),
    [entries, now]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === 'due' && !(e.srs.state === 'new' || e.srs.dueAt <= now)) return false;
      if (filter === 'learning' && e.srs.state === 'mastered') return false;
      if (filter === 'mastered' && e.srs.state !== 'mastered') return false;
      if (sourceFilter !== 'all' && e.sourceTag !== sourceFilter) return false;
      if (!q) return true;
      return (
        e.surface.includes(q) ||
        e.reading.includes(q) ||
        e.romaji.toLowerCase().includes(q) ||
        e.meaning.toLowerCase().includes(q) ||
        (e.personalNote?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [entries, filter, sourceFilter, searchQuery, now]);

  const extractedCandidates: ExtractedFieldCandidate[] = useMemo(
    () => extractFieldArchiveCandidates(pasteInput, save),
    [pasteInput, save]
  );

  useEffect(() => {
    if (!undoDeleted) return;
    const t = window.setTimeout(() => setUndoDeleted(null), 6500);
    return () => window.clearTimeout(t);
  }, [undoDeleted]);

  useEffect(() => {
    if (extractedCandidates.length === 0) {
      setSelectedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const c of extractedCandidates) {
      next[c.id] = !c.alreadySaved;
    }
    setSelectedIds(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasteInput]);

  const activeStudyEntry: FieldArchiveEntry | null = useMemo(() => {
    if (tab !== 'study' || studyQueueIds.length === 0) return null;
    const id = studyQueueIds[studyCursor];
    return entries.find((e) => e.id === id) ?? null;
  }, [tab, studyQueueIds, studyCursor, entries]);

  // Single authoritative auto-speak hook for Guided Study: guarantees AI.RI speaks the
  // opening word even when launching straight from Daily Commissions (initialTab === 'study')
  // AND passes verified kana fallbackText so VoiSona Ui never falls back to older TTS!
  useEffect(() => {
    if (tab !== 'study' || !activeStudyEntry) {
      lastAutoSpokenStudyKeyRef.current = '';
      return;
    }
    const cardKey = `${activeStudyEntry.id}:${studyCursor}:${reviewedCountThisRun}`;
    if (lastAutoSpokenStudyKeyRef.current === cardKey) return;
    lastAutoSpokenStudyKeyRef.current = cardKey;

    const surface = activeStudyEntry.surface.trim();
    const reading = activeStudyEntry.reading.trim();
    if (reading && surface && surface !== reading) {
      speakAiriVoice(`${surface}。読み方は、${reading}。`, {
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'sentence',
        fallbackText: `${reading}。読み方は、${reading}。`,
      });
    } else if (reading || surface) {
      speakAiriVoice(reading || surface, {
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'isolated_vocab',
        fallbackText: reading || undefined,
      });
    }
  }, [tab, activeStudyEntry, studyCursor, reviewedCountThisRun]);

  const activeStudyInspection = useMemo(
    () =>
      activeStudyEntry
        ? inspectJapaneseWord(activeStudyEntry.surface, activeStudyEntry.reading, save)
        : null,
    [activeStudyEntry, save]
  );

  const activeLivingMatches = useMemo(
    () =>
      activeStudyEntry
        ? getLivingMatchesForWord(activeStudyEntry.surface, activeStudyEntry.kanjiChars)
        : { routes: [], snippets: [] },
    [activeStudyEntry]
  );

  const meaningChoices = useMemo(
    () => (activeStudyEntry ? buildFieldMeaningChoices(activeStudyEntry) : []),
    [activeStudyEntry]
  );

  function resetCardState() {
    setStudyPhase('deconstruct');
    setRecallUnlocked(false);
    setStudyStartedAt(Date.now());
    setReadingDraft('');
    setReadingChecked('idle');
    setReadingAttempts(0);
    setPickedMeaning(null);
    setMeaningWrongOnce(false);
    setContextRevealed(false);
    setContextCheck('idle');
    setContextDraft('');
    setEnrichNotice(null);
  }

  function launchStudy(ids: string[]) {
    if (ids.length === 0) return;
    if (tab === 'collection' || tab === 'intake') setStudyOrigin(tab);
    playSound('choiceSelect');
    setStudyQueueIds(ids);
    setStudyCursor(0);
    setRequeueCounts({});
    setRunXpStart(save.totalXp);
    setRunRequeuedTotal(0);
    setRunKanjiSynced([]);
    resetCardState();
    setReviewedCountThisRun(0);
    lastAutoSpokenStudyKeyRef.current = '';
    setTab('study');
  }

  function hideStudy() {
    setStudyQueueIds([]);
    setTab(studyOrigin);
  }

  function goBack() {
    if (tab === 'study') {
      requestLeave(hideStudy, studyOrigin === 'intake' ? 'Collect from Text' : 'the Collection');
    } else if (tab === 'recap') {
      setTab(studyOrigin);
    } else if (tab === 'intake' && intakeFromCollection) {
      setTab('collection');
    } else {
      onBack();
    }
  }

  function openIntake() {
    requestLeave(() => {
      if (tab === 'study') setStudyQueueIds([]);
      setIntakeFromCollection(tab !== 'intake');
      setTab('intake');
    }, 'Collect from Text');
  }

  function openFromArchive(action: () => void, destination: string) {
    requestLeave(() => {
      if (tab === 'study') hideStudy();
      action();
    }, destination);
  }

  function handleCommitCandidates(andStudyNow = false) {
    const chosen = extractedCandidates.filter((c) => selectedIds[c.id]);
    if (chosen.length === 0) return;
    playSound('kanjiAcquainted');

    const payload = chosen.map((c) => {
      const ed = customEdits[c.id];
      return {
        surface: c.surface,
        reading: ed?.reading?.trim() || c.reading,
        meaning: ed?.meaning?.trim() || c.meaning,
        register: c.register,
        sourceTag,
        sourceSentence: c.sourceSentence,
        usageNote: c.usageNote,
        kanjiInsight: c.kanjiInsight,
        exampleSentenceJp: c.exampleSentenceJp,
        exampleSentenceEn: c.exampleSentenceEn,
        personalNote: ed?.personalNote,
      };
    });

    update((prev) => addFieldArchiveEntries(prev, payload, Date.now()));
    const savedIds = chosen.map((c) => c.id);
    setPasteInput('');
    setCustomEdits({});

    if (andStudyNow) {
      setStudyOrigin('intake');
      setStudyQueueIds(savedIds);
      setStudyCursor(0);
      setRequeueCounts({});
      setRunXpStart(save.totalXp);
      setRunRequeuedTotal(0);
      setRunKanjiSynced([]);
      resetCardState();
      setReviewedCountThisRun(0);
      lastAutoSpokenStudyKeyRef.current = '';
      setTab('study');
    } else {
      setTab('collection');
      speakAiriVoice('採集帳に記録したよ。', {
        emotion: 'happy',
        voisonaPresetId: 'calm_correct',
      });
    }
  }

  async function handleGeminiEnrich(entry: FieldArchiveEntry) {
    if (enrichingId) return;
    playSound('uiClick');
    setEnrichingId(entry.id);
    setEnrichNotice(null);
    try {
      const res = await fetch('/api/field-archive/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surface: entry.surface,
          reading: entry.reading,
          meaning: entry.meaning,
          sourceTag: entry.sourceTag,
          sourceSentence: entry.sourceSentence ?? entry.exampleSentenceJp,
        }),
      });
      const json = (await res.json()) as Partial<FieldArchiveGeminiEnrichment> & {
        ok?: boolean;
        modelLabel?: string;
        reason?: string;
      };
      if (json.ok && json.meaning && json.nuanceNote) {
        update((prev) =>
          applyFieldArchiveEnrichment(prev, entry.id, {
            reading: json.reading || entry.reading,
            meaning: json.meaning || entry.meaning,
            register: (json.register as FieldArchiveEntry['register']) || entry.register,
            nuanceNote: json.nuanceNote || entry.usageNote,
            kanjiInsight: json.kanjiInsight || entry.kanjiInsight,
            exampleSentenceJp: json.exampleSentenceJp || entry.exampleSentenceJp,
            exampleSentenceEn: json.exampleSentenceEn || entry.exampleSentenceEn,
          })
        );
        playSound('correct');
        setEnrichNotice(`AI.RI Deep Analysis synced (${json.modelLabel || 'Gemini'}).`);
        speakAiriVoice('解析完了。ニュアンスと例文を更新したよ。', {
          emotion: 'happy',
          voisonaPresetId: 'calm_correct',
        });
      } else {
        setEnrichNotice('Gemini unavailable right now. Your offline breakdown remains active.');
      }
    } catch {
      setEnrichNotice('Could not reach Gemini. Offline database remains active.');
    } finally {
      setEnrichingId(null);
    }
  }

  function handleCheckReading() {
    if (!activeStudyEntry) return;
    const raw = readingDraft.trim();
    if (!raw) return;
    const converted = katakanaToHiragana(romajiToHiragana(raw)).replace(/\s+/g, '');
    const target = katakanaToHiragana(activeStudyEntry.reading).replace(/\s+/g, '');
    if (converted === target || raw === activeStudyEntry.surface) {
      playSound('correct');
      setReadingChecked('ok');
      speakAiriVoice(activeStudyEntry.reading, {
        emotion: 'happy',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'isolated_vocab',
        force: true,
      });
    } else {
      playSound('wrong');
      setReadingAttempts((n) => n + 1);
      setReadingChecked('miss');
      speakAiriVoice('ん、読みをもう一度確認しよう。', {
        emotion: 'normal',
        voisonaPresetId: 'calm_miss',
      });
    }
  }

  function handleCheckContext() {
    if (!activeStudyEntry) return;
    const raw = contextDraft.trim();
    setContextRevealed(true);
    if (!raw) {
      setContextCheck('peek');
      playSound('uiClick');
      speakAiriVoice(activeStudyEntry.exampleSentenceJp, {
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'sentence',
        fallbackText: buildExampleFallback(activeStudyEntry),
        force: true,
      });
      return;
    }
    const converted = katakanaToHiragana(romajiToHiragana(raw)).replace(/\s+/g, '');
    const targetReading = katakanaToHiragana(activeStudyEntry.reading).replace(/\s+/g, '');
    const ok = raw === activeStudyEntry.surface || converted === targetReading;
    if (ok) {
      setContextCheck('ok');
      playSound('correct');
      speakAiriVoice(activeStudyEntry.exampleSentenceJp, {
        emotion: 'happy',
        voisonaPresetId: 'dictionary_crisp',
        speechKind: 'sentence',
        fallbackText: buildExampleFallback(activeStudyEntry),
        force: true,
      });
    } else {
      setContextCheck('miss');
      playSound('wrong');
      speakAiriVoice(`惜しいね。ここは、${activeStudyEntry.reading}。`, {
        emotion: 'normal',
        voisonaPresetId: 'calm_miss',
        fallbackText: activeStudyEntry.reading,
        force: true,
      });
    }
  }

  function handleSubmitRating(rating: FieldArchiveRating) {
    if (!activeStudyEntry) return;
    const elapsed = Date.now() - studyStartedAt;
    const readingPassedFirstTry = readingChecked === 'ok' && readingAttempts === 0;
    const contextPassedFirstTry = contextCheck === 'ok';
    const revealedBeforeAnswer = contextCheck === 'peek' || (contextRevealed && contextCheck !== 'ok');
    const hadMistakeBeforeRating = readingAttempts > 0 || readingChecked === 'miss' || contextCheck === 'miss';
    const selfRatedOnly = !readingPassedFirstTry && !contextPassedFirstTry;
    playSound(rating === 'again' ? 'wrong' : rating === 'easy' ? 'perfect' : 'correct');
    update((prev) =>
      recordFieldArchiveReview(prev, activeStudyEntry.id, rating, elapsed, Date.now(), {
        readingPassedFirstTry,
        contextPassedFirstTry,
        revealedBeforeAnswer,
        hadMistakeBeforeRating,
        selfRatedOnly,
        typedInput: readingDraft.trim().length > 0 || contextDraft.trim().length > 0,
      })
    );
    setReviewedCountThisRun((c) => c + 1);
    setRunKanjiSynced((prev) => [...new Set([...prev, ...activeStudyEntry.kanjiChars])]);

    let nextQueue = studyQueueIds;
    if (rating === 'again' && (requeueCounts[activeStudyEntry.id] ?? 0) < 2) {
      nextQueue = [...studyQueueIds, activeStudyEntry.id];
      setStudyQueueIds(nextQueue);
      setRequeueCounts((prev) => ({
        ...prev,
        [activeStudyEntry.id]: (prev[activeStudyEntry.id] ?? 0) + 1,
      }));
      setRunRequeuedTotal((n) => n + 1);
    }

    if (studyCursor + 1 < nextQueue.length) {
      const nextIdx = studyCursor + 1;
      setStudyCursor(nextIdx);
      resetCardState();
    } else {
      setStudyQueueIds([]);
      setTab('recap');
      speakAiriVoice('採集復習、完了。見事。', {
        emotion: 'happy',
        voisonaPresetId: 'rare_praise',
      });
    }
  }

  // Keyboard shortcuts during Guided Study (1/2/3/4 FSRS rate once context revealed, R hear audio)
  useEffect(() => {
    if (tab !== 'study' || !activeStudyEntry || leavePending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest('dialog'))) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        speakAiriVoice(
          studyPhase === 'context'
            ? activeStudyEntry.exampleSentenceJp
            : activeStudyEntry.reading || activeStudyEntry.surface,
          {
            emotion: 'normal',
            voisonaPresetId: 'dictionary_crisp',
            speechKind: studyPhase === 'context' ? 'sentence' : 'isolated_vocab',
            fallbackText:
              studyPhase === 'context'
                ? buildExampleFallback(activeStudyEntry)
                : activeStudyEntry.reading || undefined,
            force: true,
          }
        );
        return;
      }
      if (studyPhase === 'context' && contextRevealed) {
        if (e.key === '1') { e.preventDefault(); handleSubmitRating('again'); }
        if (e.key === '2') { e.preventDefault(); handleSubmitRating('hard'); }
        if (e.key === '3') { e.preventDefault(); handleSubmitRating('good'); }
        if (e.key === '4') { e.preventDefault(); handleSubmitRating('easy'); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const recommendedRating: FieldArchiveRating = useMemo(() => {
    const readMiss = readingAttempts > 0 || readingChecked === 'miss';
    const meanMiss = meaningWrongOnce;
    const ctxMiss = contextCheck === 'miss';
    if ((readMiss && meanMiss) || (ctxMiss && readMiss)) return 'again';
    if (readMiss || meanMiss || ctxMiss || contextCheck === 'peek') return 'hard';
    if (readingChecked === 'ok' && pickedMeaning === activeStudyEntry?.meaning && contextCheck === 'ok') {
      return 'easy';
    }
    return 'good';
  }, [readingAttempts, readingChecked, meaningWrongOnce, contextCheck, pickedMeaning, activeStudyEntry]);

  const pageLabel =
    tab === 'collection'
      ? 'Collection'
      : tab === 'intake'
        ? 'Intake Desk'
        : tab === 'recap'
          ? 'Session Recap'
          : activeStudyEntry
            ? studyPhase === 'context' && !contextRevealed
              ? 'Study · Context Cloze'
              : `Study · ${activeStudyEntry.surface}`
            : 'Guided Study';

  const airiStudySpeech: AiriSpeechPacket = useMemo(() => {
    if (!activeStudyEntry) {
      return {
        mood: 'idle_deadpan',
        archetype: 'origami',
        contextClass: 'session_start',
        jpLead: '……採集した言葉を確認しよう。',
        enBody:
          'Paste a headline, X post, or specific kanji into the Intake Desk. Every word links directly to your Mode 1 kanji, Auras, and FSRS schedule.',
        tag: 'Field Archive',
      };
    }
    if (studyPhase === 'deconstruct') {
      return {
        mood: 'explain_holo',
        archetype: 'mashiro',
        contextClass: 'unseen_first_contact',
        jpLead: `${activeStudyEntry.surface}。読み方は、${activeStudyEntry.reading}。`,
        enBody: `1. Register & usage: ${activeStudyEntry.usageNote}\n2. Kanji structure: ${activeStudyEntry.kanjiInsight}${
          activeStudyEntry.personalNote ? `\nAI.RI's note: Your margin note: "${activeStudyEntry.personalNote}"` : ''
        }`,
        tag: `1/3 · Deconstruct (${activeStudyEntry.sourceTag})`,
      };
    }
    if (studyPhase === 'recall') {
      const meaningOk = pickedMeaning === activeStudyEntry.meaning;
      const bothOk = readingChecked === 'ok' && meaningOk;
      return {
        mood: bothOk
          ? 'quiet_approve'
          : readingChecked === 'miss' || (pickedMeaning && !meaningOk)
            ? 'quiet_sigh'
            : 'thinking_scan',
        archetype: 'origami',
        contextClass: 'partial_meaning_expand',
        jpLead: bothOk
          ? '正解。読みも意味も、ちゃんと定着しているね。'
          : readingChecked === 'ok' && !meaningOk
            ? '読みは正解。次は意味を選んでみよう。'
            : readingChecked === 'miss' && readingAttempts >= 2
              ? `惜しいね。正しい読みは、${activeStudyEntry.reading}。`
              : readingChecked === 'miss'
                ? '惜しいね。最初の音から思い出してみて。'
                : '……読み方と意味を思い出してみて。',
        enBody:
          readingChecked === 'miss' && readingAttempts >= 2
            ? `The verified reading for 「${activeStudyEntry.surface}」 is 「${activeStudyEntry.reading}」 (${activeStudyEntry.romaji}). Lock the meaning below, then move to real context.`
            : readingChecked === 'miss'
              ? `Hint: 「${activeStudyEntry.surface}」 has ${activeStudyEntry.reading.length} kana and starts with 「${activeStudyEntry.reading[0]}…」. Try once more before revealing.`
              : bothOk
                ? `Both reading and meaning are locked. Advance to real context to finish your FSRS check.`
                : `Prove active recall on 「${activeStudyEntry.surface}」: type the hiragana reading (romaji auto-converts) and select its exact meaning.`,
        tag: '2/3 · Active Recall',
      };
    }
    return {
      mood: contextCheck === 'ok' ? 'quiet_approve' : contextCheck === 'miss' ? 'quiet_sigh' : 'aura_focus',
      archetype: 'rei',
      contextClass: 'steady_climb',
      jpLead:
        contextCheck === 'ok'
          ? '計算通り。文脈の中でしっかり使えたね。'
          : contextCheck === 'miss'
            ? `惜しいね。正しい形は「${activeStudyEntry.reading}」。`
            : contextRevealed
              ? '文脈を確認したら、正直な記憶間隔を選ぼう。'
              : '……実際の文の中で、空欄に入る言葉を思い浮かべて。',
      enBody: contextRevealed
        ? `1. Hover any surrounding word in the sentence for full Lexicon & Mode 1 Aura cards.\n2. Rate your recall honestly (keys 1-4). Recommended from this run: ${recommendedRating.toUpperCase()}.`
        : `1. Type the missing word (kanji, hiragana, or romaji) or click Reveal & Hear to inspect it honestly.\n2. Hover surrounding words for Lexicon & Mode 1 Aura context.`,
      tag: '3/3 · Context & FSRS',
    };
  }, [activeStudyEntry, studyPhase, readingChecked, readingAttempts, pickedMeaning, contextRevealed, contextCheck, recommendedRating]);

  const selectedCandidateCount = extractedCandidates.filter((c) => selectedIds[c.id]).length;

  return (
    <section
      aria-label="Field Archive"
      className="fa fa-screen max-w-[1260px] min-h-screen mx-auto px-4 sm:px-6 py-3 sm:py-4 animate-fade-up"
    >
      {leaveDialog}
      <header className="fa-top">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="fa-exit" onClick={goBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <button type="button" className="fa-exit" onClick={() => requestLeave(close, 'the Hub')}>
            Exit to Hub
          </button>
        </div>
        <div className="fa-brand">
          <strong>
            Field Archive <span lang="ja">言葉の採集</span>
          </strong>
          <span className="fa-page-pill" data-testid="field-archive-page-pill">
            {pageLabel}
          </span>
        </div>
        <div className="fa-settings">
          {openObservatory && (
            <button
              type="button"
              data-testid="field-open-observatory-btn"
              className="fa-mini-btn"
              onClick={() => openFromArchive(() => openObservatory('pulse'), 'the Observatory')}
              title="Open Unified Intelligence Observatory"
            >
              <Activity size={13} /> Observatory
            </button>
          )}
          <span className="fa-kicker">{stats.due} FSRS due</span>
          <VoiceCastToggle popoverDirection="down" popoverAlign="right" />
          <DisplayTweakerToggle popoverDirection="down" popoverAlign="right" />
          <SoundToggle />
          <ThemeModeToggle compact />
        </div>
      </header>

      <nav className="fa-nav" aria-label="Field Archive views">
        <button
          type="button"
          data-testid="field-tab-collection"
          aria-pressed={tab === 'collection'}
          onClick={() => requestLeave(() => {
            if (tab === 'study') setStudyQueueIds([]);
            setTab('collection');
          }, 'the Collection')}
        >
          <BookOpen size={15} /> Collection ({stats.total})
        </button>
        <button
          type="button"
          data-testid="field-tab-intake"
          aria-pressed={tab === 'intake'}
          onClick={openIntake}
        >
          <Feather size={15} /> Collect from Text
        </button>
        <button
          type="button"
          data-testid="field-tab-study"
          aria-pressed={tab === 'study'}
          disabled={entries.length === 0}
          onClick={() => {
            if (tab === 'study' && studyQueueIds.length <= 1 && dueEntries.length > 1) {
              requestLeave(() => launchStudy(dueEntries.slice(0, 12).map((e) => e.id)), 'the Due Queue');
              return;
            }
            if (activeStudyEntry) {
              setTab('study');
            } else {
              const targetIds = (dueEntries.length > 0 ? dueEntries : entries)
                .slice(0, 12)
                .map((e) => e.id);
              launchStudy(targetIds);
            }
          }}
        >
          <Flame size={15} /> Guided Study {stats.due > 0 ? `(${stats.due} due)` : ''}
        </button>
      </nav>

      {undoDeleted && (
        <div className="fa-undo-toast" role="status" data-testid="field-undo-toast">
          <span>
            Removed <strong lang="ja">「{undoDeleted.surface}」</strong> from your archive.
          </span>
          <div className="fa-inline-actions">
            <button
              type="button"
              data-testid="field-undo-delete-btn"
              className="fa-mini-btn is-primary"
              onClick={() => {
                playSound('choiceSelect');
                update((prev) => restoreRemovedFieldArchiveEntry(prev, undoDeleted));
                setUndoDeleted(null);
              }}
            >
              Undo
            </button>
            <button
              type="button"
              className="fa-mini-btn"
              onClick={() => setUndoDeleted(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {tab === 'collection' && enrichNotice && (
        <div className="fa-notice" style={{ marginBottom: 12 }} role="status">
          {enrichNotice}
        </div>
      )}

      {/* ================================================================
          VIEW 1: COLLECTION & FSRS REVIEW DESK (DEFAULT LANDING VIEW)
         ================================================================ */}
      {tab === 'collection' && (
        <div className="fa-body animate-fade-up" data-testid="field-archive-collection">
          <div className="fa-hero squircle-panel">
            <GlowingEffect targetId="field-archive-hero" targetLabel="Field Archive · Review Desk" />
            <div className="fa-hero-left">
              <div className="fa-kicker-row">
                <span className="fa-badge-accent">
                  <Feather size={12} /> Personal Immersion Notebook
                </span>
                <span className="fa-badge-soft">FSRS · Viterbi · Aura 3.0 Synced</span>
              </div>
              <h1>
                {stats.total === 0
                  ? 'Collect real Japanese from your own reading.'
                  : stats.due > 0
                    ? `${stats.due} collected ${stats.due === 1 ? 'word is' : 'words are'} ready for FSRS review.`
                    : 'Your Field Archive is caught up.'}
              </h1>
              <p className="fa-muted">
                Paste headlines from NHK, posts from X, lines from novels, or specific kanji. Kurogane deconstructs them offline against 13,651 words and 2,227 kanji, bridges your Mode 1 Auras, voices them with AI.RI, and schedules true spaced repetition.
              </p>
              <div className="fa-hero-actions">
                <button
                  type="button"
                  data-testid="field-collect-cta"
                  className="fa-primary"
                  onClick={openIntake}
                >
                  <Plus size={16} /> Collect Words / Paste Text
                </button>
                {stats.total > 0 && (
                  <button
                    type="button"
                    data-testid="field-review-due-cta"
                    className={stats.due > 0 ? 'fa-accent-btn' : 'fa-secondary'}
                    onClick={() =>
                      launchStudy(
                        (dueEntries.length > 0 ? dueEntries : entries).slice(0, 12).map((e) => e.id)
                      )
                    }
                  >
                    <Flame size={15} />
                    {stats.due > 0 ? `Review ${stats.due} Due` : 'Practice Archive'}
                    <ArrowRight size={15} />
                  </button>
                )}
                {stats.total > 0 && (
                  <button
                    type="button"
                    data-testid="field-export-tsv-btn"
                    className="fa-secondary"
                    title="Export your archive for Anki or Yomitan"
                    onClick={handleExportTsv}
                  >
                    <Download size={14} /> Export TSV
                  </button>
                )}
              </div>

              <div className="fa-retention-bar" data-testid="field-retention-selector">
                <span className="fa-kicker">FSRS-4.5 Target Retention:</span>
                <div className="fa-inline-actions" role="radiogroup" aria-label="Desired memory retention">
                  {ALLOWED_RETENTION_TARGETS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={desiredRetention === r}
                      data-testid={`field-retention-${Math.round(r * 100)}`}
                      className={`fa-filter-pill ${desiredRetention === r ? 'is-active' : ''}`}
                      onClick={() => {
                        playSound('uiClick');
                        update((prev) => setFieldArchiveRetentionTarget(prev, r));
                      }}
                    >
                      {Math.round(r * 100)}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="fa-hero-stats">
              <div className="fa-stat-box">
                <strong>{stats.due}</strong>
                <span>Due Now</span>
              </div>
              <div className="fa-stat-box">
                <strong>{stats.total}</strong>
                <span>Collected</span>
              </div>
              <div className="fa-stat-box">
                <strong>{stats.mastered}</strong>
                <span>Mastered</span>
              </div>
              <div className="fa-stat-box">
                <strong>{stats.kanjiBridged}</strong>
                <span>Kanji Linked</span>
              </div>
            </div>

            {entries.length > 0 && (
              <div className="fa-forecast-strip" data-testid="field-retention-forecast">
                <div className="fa-forecast-head">
                  <span className="fa-kicker">7-Day Memory Retention &amp; Due Forecast</span>
                  <span className="fa-muted" style={{ fontSize: 11.5 }}>
                    Target {Math.round(desiredRetention * 100)}% · Power-law FSRS-4.5
                  </span>
                </div>
                <div className="fa-forecast-bars">
                  {(() => {
                    const maxDue = Math.max(1, ...retentionForecast.map((d) => d.dueCount));
                    return retentionForecast.map((day) => {
                      const pctH = Math.max(12, Math.round((day.dueCount / maxDue) * 100));
                      return (
                        <div key={day.dayOffset} className="fa-forecast-col">
                          <span className="fa-forecast-due">{day.dueCount}</span>
                          <div className="fa-forecast-track">
                            <span
                              className={`fa-forecast-fill ${day.dayOffset === 0 && day.dueCount > 0 ? 'is-today' : ''}`}
                              style={{ height: `${day.dueCount === 0 ? 8 : pctH}%` }}
                            />
                          </div>
                          <span className="fa-forecast-lbl">{day.label}</span>
                          <span className="fa-forecast-ret">R {day.avgRetrievabilityPct}%</span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </div>

          {entries.length > 0 && (
            <>
              <div className="fa-toolbar">
                <div className="fa-filter-pills" role="tablist" aria-label="Filter Field Archive by status">
                  {(
                    [
                      ['all', `All (${entries.length})`],
                      ['due', `Due (${stats.due})`],
                      ['learning', `Learning (${stats.learning})`],
                      ['mastered', `Mastered (${stats.mastered})`],
                    ] as Array<[CollectionFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={filter === key}
                      className={`fa-filter-pill ${filter === key ? 'is-active' : ''}`}
                      onClick={() => setFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                  <select
                    aria-label="Filter by source"
                    className="fa-source-select"
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value as FieldArchiveSourceTag | 'all')}
                  >
                    <option value="all">All Sources</option>
                    {FIELD_ARCHIVE_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="fa-search-wrap">
                  <Search size={14} />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search kanji, kana, meaning..."
                  />
                </label>
              </div>

              <div className="fa-grid" data-testid="field-archive-grid">
                {filteredEntries.map((entry) => {
                  const dueLabel = formatFieldDueLabel(entry, now);
                  const isDue = entry.srs.state === 'new' || entry.srs.dueAt <= now;
                  const insp = inspectJapaneseWord(entry.surface, entry.reading, save);
                  return (
                    <article
                      key={entry.id}
                      data-testid={`field-card-${entry.id}`}
                      className="fa-specimen squircle-card"
                    >
                      <div className="fa-spec-head">
                        <div className="fa-spec-word-block">
                          <button
                            type="button"
                            data-sfx="custom"
                            className="fa-spec-jp-btn"
                            title={`Hear AI.RI pronounce ${entry.surface}`}
                            onClick={() =>
                              speakAiriVoice(entry.reading || entry.surface, {
                                emotion: 'normal',
                                voisonaPresetId: 'dictionary_crisp',
                                speechKind: 'isolated_vocab',
                                force: true,
                              })
                            }
                          >
                            <ruby lang="ja">
                              {entry.surface}
                              <rt>{entry.reading !== entry.surface ? entry.reading : ''}</rt>
                            </ruby>
                            <Volume2 size={14} />
                          </button>
                          <span className="fa-spec-romaji">{entry.romaji}</span>
                          <PitchAccentBadge word={entry.surface} reading={entry.reading} compact />
                        </div>
                        <div style={{ display: 'grid', justifyItems: 'end', gap: 4 }}>
                          <span
                            className={`fa-due-pill ${
                              entry.srs.state === 'mastered'
                                ? 'is-mastered'
                                : isDue
                                  ? 'is-due'
                                  : 'is-scheduled'
                            }`}
                          >
                            {entry.srs.state === 'mastered' ? 'Mastered ✓' : dueLabel}
                          </span>
                          {entry.srs.reps > 0 && (
                            <span className="fa-ret-pill" title="Current FSRS-4.5 predicted retrievability">
                              R {getFieldEntryRetrievabilityPct(entry, now)}%
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="fa-spec-meaning">{entry.meaning}</div>
                      <p className="fa-spec-note">{entry.usageNote}</p>

                      {editingNoteId === entry.id ? (
                        <div className="fa-note-edit">
                          <input
                            type="text"
                            aria-label={`Personal note for ${entry.surface}`}
                            value={noteDraft}
                            maxLength={240}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                update((prev) =>
                                  updateFieldArchivePersonalNote(prev, entry.id, noteDraft)
                                );
                                setEditingNoteId(null);
                              }
                            }}
                            placeholder="Where you saw it, nuance, mnemonic..."
                          />
                          <button
                            type="button"
                            className="fa-mini-btn is-primary"
                            onClick={() => {
                              update((prev) =>
                                updateFieldArchivePersonalNote(prev, entry.id, noteDraft)
                              );
                              setEditingNoteId(null);
                            }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="fa-mini-btn"
                            onClick={() => setEditingNoteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : entry.personalNote ? (
                        <button
                          type="button"
                          className="fa-spec-margin-note"
                          title="Click to edit your personal note"
                          onClick={() => {
                            setEditingNoteId(entry.id);
                            setNoteDraft(entry.personalNote ?? '');
                          }}
                        >
                          Note: {entry.personalNote}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="fa-spec-add-note"
                          onClick={() => {
                            setEditingNoteId(entry.id);
                            setNoteDraft('');
                          }}
                        >
                          + Add margin note
                        </button>
                      )}

                      {insp.kanjiDetails.length > 0 && (
                        <div className="fa-spec-kanji-row">
                          {insp.kanjiDetails.map((kd) => (
                            <button
                              key={kd.char}
                              type="button"
                              className={`fa-kanji-mini ${
                                kd.masteredInMode1
                                  ? 'is-mastered'
                                  : kd.seenInMode1
                                    ? 'is-practiced'
                                    : ''
                              }`}
                              title={`${kd.char} (${kd.meaning}) · Click to inspect in Codex`}
                              onClick={() => openCodex(kd.char)}
                            >
                              <strong lang="ja">{kd.char}</strong>
                              <span>{kd.meaning}</span>
                              {kd.topAuras[0] && (
                                <em style={{ color: kd.topAuras[0].secondaryHex }}>
                                  T{kd.topAuras[0].tier}
                                </em>
                              )}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="fa-spec-foot">
                        <div className="fa-spec-tags">
                          <span className="fa-tag">{entry.sourceTag}</span>
                          <span className="fa-tag">{entry.register}</span>
                          {entry.geminiEnriched ? (
                            <span className="fa-tag is-gemini">
                              <Sparkles size={10} /> AI.RI Deep
                            </span>
                          ) : (
                            <span className="fa-tag">Offline DB</span>
                          )}
                        </div>
                        <div className="fa-spec-actions">
                          <button
                            type="button"
                            className="fa-mini-btn is-primary"
                            onClick={() => launchStudy([entry.id])}
                          >
                            Study <ArrowRight size={12} />
                          </button>
                          <button
                            type="button"
                            className="fa-mini-btn"
                            disabled={enrichingId === entry.id}
                            title="Optional on-demand AI.RI Deep Analysis (Gemini)"
                            onClick={() => void handleGeminiEnrich(entry)}
                          >
                            <Sparkles size={12} />
                            {enrichingId === entry.id ? 'Analyzing...' : 'Deep'}
                          </button>
                          <button
                            type="button"
                            className="fa-mini-btn is-danger"
                            aria-label={`Remove ${entry.surface}`}
                            onClick={() => {
                              playSound('uiClick');
                              setUndoDeleted(entry);
                              update((prev) => removeFieldArchiveEntry(prev, entry.id));
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}

          {entries.length === 0 && (
            <div className="fa-empty-presets squircle-panel">
              <div className="fa-kicker">Try pasting a real specimen right away</div>
              <div className="fa-preset-row">
                {FIELD_ARCHIVE_SAMPLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`field-sample-${p.id}`}
                    className="fa-preset-card"
                    onClick={() => {
                      setPasteInput(p.text);
                      setSourceTag(p.sourceTag);
                      openIntake();
                    }}
                  >
                    <span className="fa-tag">{p.label}</span>
                    <strong lang="ja">{p.text}</strong>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          VIEW 2: INTAKE DESK (PASTE NEWS, X POSTS, WORDS, OR KANJI)
         ================================================================ */}
      {tab === 'intake' && (
        <div className="fa-intake animate-fade-up" data-testid="field-archive-intake">
          <div className="fa-intake-card squircle-panel">
            <div className="fa-kicker-row">
              <span className="fa-badge-accent">
                <Feather size={12} /> Specimen Intake Desk
              </span>
              <span className="fa-badge-soft">0ms Offline Extraction · Optional Gemini Deep Later</span>
            </div>
            <h2>Paste Japanese words, kanji, headlines, or social posts</h2>
            <p className="fa-muted">
              Drop a single kanji, a comma-separated list, or an entire NHK / X sentence. Kurogane automatically extracts the key vocabulary, maps your Mode 1 kanji familiarity &amp; Auras, and preserves the original sentence as real study context.
            </p>

            <div className="fa-source-row" role="radiogroup" aria-label="Source provenance">
              <span className="fa-kicker">Source:</span>
              {FIELD_ARCHIVE_SOURCES.map((src) => (
                <button
                  key={src}
                  type="button"
                  aria-pressed={sourceTag === src}
                  className={`fa-filter-pill ${sourceTag === src ? 'is-active' : ''}`}
                  onClick={() => setSourceTag(src)}
                >
                  {src}
                </button>
              ))}
            </div>

            <textarea
              data-testid="field-intake-textarea"
              className="fa-textarea"
              lang="ja"
              rows={4}
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder="Example: 円安と物価高が続き、家計への影響が懸念されている。  Or paste words like: 曖昧, 余韻, 推し活"
            />

            <div className="fa-sample-strip">
              <span className="fa-kicker">Quick samples:</span>
              {FIELD_ARCHIVE_SAMPLE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="fa-mini-btn"
                  onClick={() => {
                    setPasteInput(p.text);
                    setSourceTag(p.sourceTag);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {extractedCandidates.length > 0 && (
            <div className="fa-extracted squircle-panel" data-testid="field-extracted-list">
              <div className="fa-extracted-head">
                <div>
                  <div className="fa-kicker">
                    Extracted Specimens ({selectedCandidateCount}/{extractedCandidates.length} selected)
                  </div>
                  <small className="fa-muted">
                    Tap any word to hear AI.RI pronounce it. Edit any reading, meaning, or personal note before saving.
                  </small>
                </div>
                <div className="fa-hero-actions">
                  <button
                    type="button"
                    data-testid="field-save-only-btn"
                    className="fa-secondary"
                    disabled={selectedCandidateCount === 0}
                    onClick={() => handleCommitCandidates(false)}
                  >
                    <Plus size={15} /> Save to Archive ({selectedCandidateCount})
                  </button>
                  <button
                    type="button"
                    data-testid="field-save-and-study-btn"
                    className="fa-primary"
                    disabled={selectedCandidateCount === 0}
                    onClick={() => handleCommitCandidates(true)}
                  >
                    Save &amp; Study Now <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              <div className="fa-candidate-grid">
                {extractedCandidates.map((cand) => {
                  const checked = Boolean(selectedIds[cand.id]);
                  const ed = customEdits[cand.id] ?? {};
                  return (
                    <div
                      key={cand.id}
                      data-testid={`field-candidate-${cand.id}`}
                      className={`fa-candidate ${checked ? 'is-selected' : ''}`}
                    >
                      <div className="fa-cand-top">
                        <label className="fa-cand-check">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [cand.id]: e.target.checked,
                              }))
                            }
                          />
                          <span className="fa-cand-surface" lang="ja">
                            {cand.surface}
                          </span>
                        </label>
                        <button
                          type="button"
                          data-sfx="custom"
                          className="fa-mini-btn"
                          onClick={() =>
                            speakAiriVoice(ed.reading || cand.reading, {
                              emotion: 'normal',
                              voisonaPresetId: 'dictionary_crisp',
                              speechKind: 'isolated_vocab',
                              force: true,
                            })
                          }
                        >
                          <Volume2 size={12} /> <span lang="ja">{ed.reading || cand.reading}</span>
                        </button>
                        <span className="fa-tag">{cand.register}</span>
                        {cand.alreadySaved && <span className="fa-tag is-saved">In Archive</span>}
                        {!cand.inOfflineDatabase && (
                          <span className="fa-tag is-custom">Custom · Edit or Gemini later</span>
                        )}
                      </div>

                      <div className="fa-cand-fields">
                        <input
                          type="text"
                          aria-label={`Reading for ${cand.surface}`}
                          value={ed.reading ?? cand.reading}
                          onChange={(e) =>
                            setCustomEdits((prev) => ({
                              ...prev,
                              [cand.id]: { ...prev[cand.id], reading: e.target.value },
                            }))
                          }
                          placeholder="Hiragana reading"
                        />
                        <input
                          type="text"
                          aria-label={`Meaning for ${cand.surface}`}
                          value={ed.meaning ?? cand.meaning}
                          onChange={(e) =>
                            setCustomEdits((prev) => ({
                              ...prev,
                              [cand.id]: { ...prev[cand.id], meaning: e.target.value },
                            }))
                          }
                          placeholder="English meaning"
                        />
                        <input
                          type="text"
                          className="fa-cand-note-input"
                          data-testid={`field-note-input-${cand.id}`}
                          aria-label={`Personal note for ${cand.surface}`}
                          maxLength={240}
                          value={ed.personalNote ?? ''}
                          onChange={(e) =>
                            setCustomEdits((prev) => ({
                              ...prev,
                              [cand.id]: { ...prev[cand.id], personalNote: e.target.value },
                            }))
                          }
                          placeholder="Optional margin note (where you saw it, memory hook...)"
                        />
                      </div>

                      <p className="fa-cand-insight">{cand.kanjiInsight}</p>

                      {cand.kanjiDetails.length > 0 && (
                        <div className="fa-spec-kanji-row">
                          {cand.kanjiDetails.map((kd) => (
                            <span
                              key={kd.char}
                              className={`fa-kanji-mini ${
                                kd.masteredInMode1
                                  ? 'is-mastered'
                                  : kd.seenInMode1
                                    ? 'is-practiced'
                                    : ''
                              }`}
                            >
                              <strong lang="ja">{kd.char}</strong>
                              <span>{kd.meaning}</span>
                              <em>{kd.seenInMode1 ? `M1 ${kd.mode1AccuracyPct}%` : kd.jlpt}</em>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          VIEW 3: GUIDED 3-PHASE NAVIGATION STUDY (DECONSTRUCT -> RECALL -> CONTEXT + FSRS)
         ================================================================ */}
      {tab === 'study' && activeStudyEntry && (
        <div className="fa-study-layout animate-fade-up" data-testid="field-archive-study">
          <div className="fa-study-main squircle-panel">
            <div className="fa-kicker-row">
              <div className="fa-inline-actions">
                <button
                  type="button"
                  className="fa-mini-btn"
                  onClick={goBack}
                >
                  <ArrowLeft size={12} /> {studyOrigin === 'intake' ? 'Collect from Text' : 'Collection'}
                </button>
                {studyQueueIds.length <= 1 && dueEntries.length > 1 && (
                  <button
                    type="button"
                    data-testid="field-switch-due-queue-btn"
                    className="fa-mini-btn is-primary"
                    onClick={() => requestLeave(() => launchStudy(dueEntries.slice(0, 12).map((e) => e.id)), 'the Due Queue')}
                  >
                    Switch to Due Queue ({dueEntries.length})
                  </button>
                )}
              </div>
              <span className="fa-kicker">
                Specimen {studyCursor + 1}/{studyQueueIds.length} · {activeStudyEntry.sourceTag} · {activeStudyEntry.register}
              </span>
              {reviewedCountThisRun > 0 && (
                <span className="fa-badge-soft">{reviewedCountThisRun} logged</span>
              )}
            </div>

            <div className="fa-phase-bar">
              {(
                [
                  ['deconstruct', '1. Deconstruct & Bridge', true],
                  ['recall', '2. Active Recall', true],
                  ['context', '3. Context & FSRS', recallUnlocked],
                ] as Array<[StudyPhase, string, boolean]>
              ).map(([p, lbl, unlocked]) => (
                <button
                  key={p}
                  type="button"
                  disabled={!unlocked}
                  title={!unlocked ? 'Complete Active Recall first before rating FSRS' : undefined}
                  className={`fa-phase-pip ${studyPhase === p ? 'is-active' : ''}`}
                  onClick={() => setStudyPhase(p)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* PHASE 1: DECONSTRUCT & MODE 1 KANJI/AURA BRIDGE */}
            {studyPhase === 'deconstruct' && (
              <div className="fa-phase-body" data-testid="field-phase-deconstruct">
                <div className="fa-study-word-hero">
                  <button
                    type="button"
                    data-sfx="custom"
                    className="fa-study-word-btn"
                    onClick={() =>
                      speakAiriVoice(activeStudyEntry.reading || activeStudyEntry.surface, {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        speechKind: 'isolated_vocab',
                        force: true,
                      })
                    }
                  >
                    <ruby lang="ja">
                      {activeStudyEntry.surface}
                      <rt>
                        {activeStudyEntry.reading !== activeStudyEntry.surface
                          ? activeStudyEntry.reading
                          : ''}
                      </rt>
                    </ruby>
                    <Volume2 size={20} />
                  </button>
                  <div className="fa-study-meaning">{activeStudyEntry.meaning}</div>
                  <div className="fa-spec-romaji">{activeStudyEntry.romaji}</div>
                  <div style={{ marginTop: 6 }}>
                    <PitchAccentBadge
                      word={activeStudyEntry.surface}
                      reading={activeStudyEntry.reading}
                    />
                  </div>
                </div>

                {activeStudyInspection && activeStudyInspection.kanjiDetails.length > 0 && (
                  <div className="fa-study-section">
                    <div className="fa-kicker">Component Kanji · Mode 1 &amp; Aura 3.0 Bridge</div>
                    <div className="fa-kanji-bridge-grid">
                      {activeStudyInspection.kanjiDetails.map((kd) => {
                        const kRaw = KANJI_BY_CHAR[kd.char];
                        const isCompound = activeStudyInspection.kanjiDetails.length >= 2;
                        const compoundOn = kRaw?.on?.[0]
                          ? katakanaToHiragana(kRaw.on[0].replace(/[-・.]/g, '').trim())
                          : '';
                        const shownReading =
                          isCompound && compoundOn && !activeStudyEntry.reading.includes(kd.primaryReading)
                            ? `${compoundOn} (on)`
                            : kd.primaryReading || kd.char;
                        return (
                        <div key={kd.char} className="fa-bridge-tile">
                          <button
                            type="button"
                            data-sfx="custom"
                            className="fa-bridge-glyph"
                            title={`Hear AI.RI pronounce ${kd.char} (${compoundOn || kd.primaryReading})`}
                            onClick={() => {
                              const kanjiKana = (isCompound && compoundOn) || kd.primaryReading || '';
                              speakAiriVoice(
                                kanjiKana ? `${kd.char}。読み方は、${kanjiKana}。` : kd.char,
                                {
                                  emotion: 'normal',
                                  voisonaPresetId: 'dictionary_crisp',
                                  speechKind: kanjiKana ? 'sentence' : 'isolated_vocab',
                                  fallbackText: kanjiKana ? `${kanjiKana}。` : undefined,
                                  force: true,
                                }
                              );
                            }}
                          >
                            <span lang="ja">{kd.char}</span>
                          </button>
                          <div className="fa-bridge-meta">
                            <div className="fa-bridge-top">
                              <strong>{kd.meaning}</strong>
                              <span className="fa-tag">{kd.jlpt}</span>
                              <span className="fa-tag">
                                {kd.masteredInMode1
                                  ? 'Mode 1 Mastered'
                                  : kd.seenInMode1
                                    ? `Mode 1 · ${kd.mode1AccuracyPct}%`
                                    : 'New in Mode 1'}
                              </span>
                            </div>
                            <div className="fa-bridge-sub">
                              <span lang="ja">Reading: {shownReading}</span>
                              {kd.topAuras.map((a) => (
                                <span
                                  key={a.type}
                                  className="fa-aura-tag"
                                  style={{ borderColor: `${a.primaryHex}88`, color: a.secondaryHex }}
                                >
                                  <Sparkles size={9} /> {a.name} T{a.tier}
                                </span>
                              ))}
                              <button
                                type="button"
                                className="fa-mini-btn"
                                onClick={() => openCodex(kd.char)}
                              >
                                Codex
                              </button>
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="fa-study-section">
                  <div className="fa-kicker-row">
                    <span className="fa-kicker">Real-World Context (Hover Any Word for Lexicon)</span>
                    <button
                      type="button"
                      data-sfx="custom"
                      className="fa-mini-btn"
                      onClick={() =>
                        speakAiriVoice(activeStudyEntry.exampleSentenceJp, {
                          emotion: 'normal',
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'sentence',
                          fallbackText: buildExampleFallback(activeStudyEntry),
                          force: true,
                        })
                      }
                    >
                      <Volume2 size={12} /> Hear sentence
                    </button>
                  </div>
                  <div className="fa-context-box">
                    <InteractiveSentenceLine
                      text={activeStudyEntry.exampleSentenceJp}
                      save={save}
                      openCodex={openCodex}
                      blankSurface={activeStudyEntry.surface}
                      revealed
                    />
                    <p className="fa-context-en">{activeStudyEntry.exampleSentenceEn}</p>
                  </div>
                </div>

                {openLiving &&
                  (activeLivingMatches.routes.length > 0 ||
                    activeLivingMatches.snippets.length > 0) && (
                    <div className="fa-study-section" data-testid="field-living-bridge">
                      <div className="fa-kicker">Also in Living Japanese</div>
                      <div className="fa-spec-kanji-row">
                        {activeLivingMatches.routes.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            className="fa-mini-btn"
                            onClick={() => openFromArchive(() => openLiving({ routeId: r.id }), 'Living Japanese')}
                          >
                            {r.title} · {r.band} <ArrowRight size={11} />
                          </button>
                        ))}
                        {activeLivingMatches.snippets.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className="fa-mini-btn"
                            onClick={() => openFromArchive(() => openLiving({ snippetId: s.id }), 'Living Japanese')}
                          >
                            Immersion: {s.title} <ArrowRight size={11} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                {enrichNotice && <div className="fa-notice">{enrichNotice}</div>}

                <div className="fa-study-actions">
                  <button
                    type="button"
                    data-testid="field-next-to-recall"
                    className="fa-primary"
                    onClick={() => {
                      playSound('choiceSelect');
                      setStudyPhase('recall');
                    }}
                  >
                    Continue to Active Recall <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    data-testid="field-gemini-enrich-btn"
                    className="fa-secondary"
                    disabled={enrichingId === activeStudyEntry.id}
                    onClick={() => void handleGeminiEnrich(activeStudyEntry)}
                  >
                    <Sparkles size={14} />
                    {enrichingId === activeStudyEntry.id
                      ? 'AI.RI Analyzing...'
                      : activeStudyEntry.geminiEnriched
                        ? 'Refresh AI.RI Deep Analysis'
                        : 'AI.RI Deep Analysis (Gemini)'}
                  </button>
                </div>
              </div>
            )}

            {/* PHASE 2: ACTIVE READING & MEANING RECALL */}
            {studyPhase === 'recall' && (
              <div className="fa-phase-body" data-testid="field-phase-recall">
                <div className="fa-recall-prompt">
                  <span className="fa-kicker">Recall reading &amp; meaning without peeking</span>
                  <div className="fa-recall-surface" lang="ja">
                    {activeStudyEntry.surface}
                  </div>
                </div>

                <div className="fa-study-section">
                  <label className="fa-kicker" htmlFor="fa-reading-input">
                    1. Type the Japanese hiragana reading (romaji auto-converts)
                  </label>
                  <div className="fa-reading-row">
                    <input
                      id="fa-reading-input"
                      data-testid="field-reading-input"
                      type="text"
                      lang="ja"
                      value={readingDraft}
                      onChange={(e) => {
                        setReadingDraft(e.target.value);
                        setReadingChecked('idle');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCheckReading();
                        }
                      }}
                      placeholder="e.g. bukkadaka or ぶっかだか"
                    />
                    <button
                      type="button"
                      data-testid="field-check-reading-btn"
                      className="fa-secondary"
                      onClick={handleCheckReading}
                    >
                      Check
                    </button>
                  </div>
                  {readingDraft.trim() && (
                    <small className="fa-muted" lang="ja">
                      Preview: {katakanaToHiragana(romajiToHiragana(readingDraft.trim()))}
                    </small>
                  )}
                  {readingChecked === 'ok' && (
                    <div className="fa-recall-ok">
                      <Check size={14} /> Clean reading locked: 「{activeStudyEntry.reading}」
                    </div>
                  )}
                  {readingChecked === 'miss' && (
                    <div className="fa-recall-miss">
                      {readingAttempts >= 2 ? (
                        <>Target reading: 「{activeStudyEntry.reading}」 ({activeStudyEntry.romaji})</>
                      ) : (
                        <>
                          Not quite. Hint: {activeStudyEntry.reading.length} kana starting with{' '}
                          <strong lang="ja">「{activeStudyEntry.reading[0]}…」</strong>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="fa-study-section">
                  <div className="fa-kicker">2. Match the exact meaning</div>
                  <div className="fa-choice-grid">
                    {meaningChoices.map((choice) => {
                      const isCorrect = choice === activeStudyEntry.meaning;
                      const isPicked = pickedMeaning === choice;
                      return (
                        <button
                          key={choice}
                          type="button"
                          data-testid={isCorrect ? 'field-meaning-correct' : 'field-meaning-choice'}
                          className={`fa-choice-btn ${
                            isPicked && isCorrect
                              ? 'is-ok'
                              : isPicked && !isCorrect
                                ? 'is-miss'
                                : pickedMeaning && isCorrect
                                  ? 'is-ok'
                                  : ''
                          }`}
                          onClick={() => {
                            setPickedMeaning(choice);
                            if (!isCorrect) setMeaningWrongOnce(true);
                            playSound(isCorrect ? 'correct' : 'wrong');
                            if (isCorrect) {
                              speakAiriVoice(activeStudyEntry.reading, {
                                emotion: 'happy',
                                voisonaPresetId: 'dictionary_crisp',
                                speechKind: 'isolated_vocab',
                                force: true,
                              });
                            }
                          }}
                        >
                          {choice}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="fa-study-actions">
                  <button
                    type="button"
                    data-testid="field-next-to-context"
                    className="fa-primary"
                    onClick={() => {
                      playSound('choiceSelect');
                      setRecallUnlocked(true);
                      setStudyPhase('context');
                    }}
                  >
                    Navigate in Context <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}

            {/* PHASE 3: NAVIGATE IN CONTEXT + FSRS SPACED REPETITION RATING */}
            {studyPhase === 'context' && (
              <div className="fa-phase-body" data-testid="field-phase-context">
                <div className="fa-study-section">
                  <div className="fa-kicker-row">
                    <span className="fa-kicker">
                      {contextRevealed
                        ? `Context Confirmed · 「${activeStudyEntry.surface}」`
                        : 'Complete the missing word from context'}
                    </span>
                    <button
                      type="button"
                      data-sfx="custom"
                      className="fa-mini-btn"
                      onClick={() =>
                        speakAiriVoice(activeStudyEntry.exampleSentenceJp, {
                          emotion: 'normal',
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'sentence',
                          fallbackText: buildExampleFallback(activeStudyEntry),
                          force: true,
                        })
                      }
                    >
                      <Volume2 size={12} /> Hear full sentence
                    </button>
                  </div>
                  <div className="fa-context-box is-large">
                    <InteractiveSentenceLine
                      text={activeStudyEntry.exampleSentenceJp}
                      save={save}
                      openCodex={openCodex}
                      blankSurface={activeStudyEntry.surface}
                      revealed={contextRevealed}
                    />
                    <p className="fa-context-en">{activeStudyEntry.exampleSentenceEn}</p>
                  </div>

                  {!contextRevealed ? (
                    <div className="fa-reading-row" style={{ marginTop: 10 }}>
                      <input
                        type="text"
                        data-testid="field-context-input"
                        lang="ja"
                        value={contextDraft}
                        onChange={(e) => setContextDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCheckContext();
                          }
                        }}
                        placeholder="Type the missing kanji, hiragana, or romaji..."
                      />
                      <button
                        type="button"
                        data-testid="field-reveal-context-btn"
                        className="fa-secondary"
                        onClick={handleCheckContext}
                      >
                        {contextDraft.trim() ? 'Check & Hear' : 'Reveal & Hear'}
                      </button>
                    </div>
                  ) : (
                    contextCheck !== 'idle' && (
                      <div
                        data-testid="field-context-feedback"
                        className={
                          contextCheck === 'ok'
                            ? 'fa-recall-ok'
                            : contextCheck === 'miss'
                              ? 'fa-recall-miss'
                              : 'fa-muted'
                        }
                      >
                        {contextCheck === 'ok' ? (
                          <>
                            <Check size={14} /> Exact context recall: 「{activeStudyEntry.surface}」 ({activeStudyEntry.reading})
                          </>
                        ) : contextCheck === 'miss' ? (
                          <>
                            You entered “{contextDraft.trim()}”. Expected 「{activeStudyEntry.surface}」 ({activeStudyEntry.reading}). Rate honestly below.
                          </>
                        ) : (
                          <>Revealed without typing. Rate honestly below so FSRS schedules accurately.</>
                        )}
                      </div>
                    )
                  )}
                </div>

                <div className="fa-study-section">
                  <div className="fa-kicker-row">
                    <span className="fa-kicker">
                      <Clock3 size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                      Lock FSRS Interval (keys 1-4)
                    </span>
                    {!contextRevealed && (
                      <span className="fa-badge-soft">Reveal context above first</span>
                    )}
                  </div>
                  {(() => {
                    const intervals = previewFieldArchiveIntervals(
                      activeStudyEntry.srs,
                      now,
                      save.fieldArchive?.desiredRetention ?? 0.9
                    );
                    return (
                      <div className="fa-fsrs-grid" data-testid="field-fsrs-ratings">
                        {(
                          [
                            ['again', 'Again', intervals.again, 'is-again'],
                            ['hard', 'Hard', intervals.hard, 'is-hard'],
                            ['good', 'Good', intervals.good, 'is-good'],
                            ['easy', 'Easy', intervals.easy, 'is-easy'],
                          ] as Array<[FieldArchiveRating, string, string, string]>
                        ).map(([rKey, lbl, ivl, cls], idx) => (
                          <button
                            key={rKey}
                            type="button"
                            disabled={!contextRevealed}
                            data-testid={`field-rate-${rKey}`}
                            className={`fa-fsrs-btn ${cls} ${
                              contextRevealed && recommendedRating === rKey ? 'is-recommended' : ''
                            }`}
                            onClick={() => handleSubmitRating(rKey)}
                          >
                            <strong>
                              {idx + 1}. {lbl}
                              {contextRevealed && recommendedRating === rKey ? ' ★' : ''}
                            </strong>
                            <span>{ivl}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>

          <aside className="fa-study-rail">
            <AiriCompanion
              speech={airiStudySpeech}
              outfit={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
              onSelectOutfit={(o) => update((prev) => setAiriPreferredOutfit(prev, o))}
              reactionNonce={
                reviewedCountThisRun * 100 +
                (studyPhase === 'deconstruct' ? 1 : studyPhase === 'recall' ? 2 : 3) +
                (readingChecked === 'idle' ? 0 : 10) +
                (contextRevealed ? 20 : 0)
              }
              responseMode="offline"
              layout="rail"
              repeatSpeechJp={activeStudyEntry.exampleSentenceJp}
              repeatSpeechPresetId="dictionary_crisp"
            />
          </aside>
        </div>
      )}
      {/* ================================================================
          VIEW 4: STUDY SESSION RECAP (CLEAN COMPLETION SUMMARY)
         ================================================================ */}
      {tab === 'recap' && (
        <div className="fa-recap squircle-panel animate-fade-up" data-testid="field-archive-recap">
          <div className="fa-badge-accent">
            <Check size={12} /> Archive Session Complete
          </div>
          <h1>
            {reviewedCountThisRun} {reviewedCountThisRun === 1 ? 'review' : 'reviews'} locked into memory.
          </h1>
          <p className="fa-muted">
            Your FSRS intervals, Viterbi HMM observations, and Mode 1 focus kanji have been updated automatically.
          </p>
          <div className="fa-recap-stats">
            <div className="fa-stat-box">
              <strong>{stats.mastered}</strong>
              <span>Mastered Total</span>
            </div>
            <div className="fa-stat-box">
              <strong>{reviewedCountThisRun}</strong>
              <span>Ratings Logged</span>
            </div>
            <div className="fa-stat-box">
              <strong>{runRequeuedTotal}</strong>
              <span>Re-queued</span>
            </div>
            <div className="fa-stat-box">
              <strong>{runKanjiSynced.length}</strong>
              <span>Kanji Synced</span>
            </div>
          </div>
          {runKanjiSynced.length > 0 && (
            <div className="fa-spec-kanji-row">
              {runKanjiSynced.slice(0, 12).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  className="fa-kanji-mini is-practiced"
                  onClick={() => openCodex(ch)}
                >
                  <strong lang="ja">{ch}</strong>
                  <span>{KANJI_BY_CHAR[ch]?.meaning ?? ''}</span>
                </button>
              ))}
            </div>
          )}
          <div className="fa-hero-actions">
            <button type="button" className="fa-primary" onClick={() => setTab('collection')}>
              Return to Collection <ArrowRight size={15} />
            </button>
            <button type="button" className="fa-secondary" onClick={openIntake}>
              <Plus size={15} /> Collect More Text
            </button>
            {openObservatory && (
              <button type="button" className="fa-secondary" onClick={() => openObservatory('pulse')}>
                <Activity size={15} /> Observatory
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
