import React, { useCallback, useMemo, useState } from 'react';
import {
  Crosshair, Layers, SlidersHorizontal, GraduationCap, Timer, Search,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  History,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type { KanjiEntry, PlayerSaveData } from '../types/kanji';
import {
  DEFAULT_RESCUE_PRACTICE_CONFIG,
  RESCUE_LENGTH_OPTIONS,
  RESCUE_REGISTER_OPTIONS,
  RESCUE_WORKSHOP_DIFFICULTY_SPECS,
  type RescueBatchTarget,
  type RescueBlitzFormat,
  type RescueNaturalnessRating,
  type RescuePracticeConfig,
  type RescueSentenceLength,
  type RescueSentenceRecipe,
  type RescueSentenceRegister,
  type RescueTranslationAccuracyRating,
  type RescueWorkshopDifficulty,
  type SavedRescueSentenceV1,
} from '../types/rescueWorkshop';
import { buildRescueDictionaryForKanji } from '../engine/rescueDictionaryEngine';
import { ALL_KANJI } from '../data/kanjiCatalog';
import {
  buildRescueSenseKey,
  collectWorkshopAccessibleKanji,
  deleteRescueSentenceVariant,
  evaluateFormat2TransferUnlock,
  evaluateReadingChallengeUnlock,
  findEligibleBlitzSentences,
  findMatchingSavedSentences,
  findTransferSavedSentencesForKanji,
  isValidPureKanaReading,
  matchesLockedRecipe,
  normalizeWorkshopMeaningKey,
  restoreRescueSentenceRevision,
  saveRescueSentenceVariant,
  summarizeFeedbackForGemini,
  updateRescueSentenceFeedback,
  validateAndEditRescueSentenceVariant,
} from '../engine/rescueCollectionEngine';
import {
  generateTransferSentence,
  generateWorkshopSentences,
  refineWorkshopSentence,
} from '../engine/rescueWorkshopEngine';
import { analyzeCompoundConstituentReadings } from '../engine/rescueDictionaryEngine';
import { getWorkshopAiriLine, getRescueCandidateReasons, RESCUE_CANDIDATE_REASON_LABELS } from '../engine/specializedSmartEngine';
import { playSound } from '../engine/soundEngine';
import { katakanaToHiragana } from '../utils/japanese';
import { RescueRadialDifficultyDial } from './RescueRadialDifficultyDial';
import { KanjiReadingVisualizer } from './KanjiReadingVisualizer';

interface RescueSentenceWorkshopProps {
  companion: React.ReactNode;
  focusChars?: string[];
  flaggedKanji: KanjiEntry[];
  save: PlayerSaveData;
  onUpdateSave: (updater: (prev: PlayerSaveData) => PlayerSaveData) => void;
  onSpeakText: (textJp: string, fallbackKana: string, key: string) => void;
  activeSpokenKey: string | null;
  onAiriSay: (line: string) => void;
  onLaunchBlitz: (params: {
    format: RescueBlitzFormat;
    lockedRecipe: RescueSentenceRecipe;
    sentences: SavedRescueSentenceV1[];
  }) => void;
  onLaunchPractice?: (params: {
    config: RescuePracticeConfig;
    lockedRecipe: RescueSentenceRecipe;
    targetBlitzFormat: RescueBlitzFormat;
    practiceSentences: SavedRescueSentenceV1[];
    blitzSentences: SavedRescueSentenceV1[];
  }) => void;
  gridSize: 10 | 12;
  onGridSizeChange: (size: 10 | 12) => void;
}

export const RescueSentenceWorkshop: React.FC<RescueSentenceWorkshopProps> = ({
  companion,
  focusChars,
  flaggedKanji,
  save,
  onUpdateSave,
  onSpeakText,
  activeSpokenKey,
  onAiriSay,
  onLaunchBlitz,
  onLaunchPractice,
  gridSize,
  onGridSizeChange,
}) => {
  const library = useMemo(() => (save.rescueSentences?.items ?? [])
    .filter(item => !item.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt), [save.rescueSentences]);
  const defaultKanji = flaggedKanji[0];
  const firstSaved = defaultKanji ? library.find(s => s.targetKanji === defaultKanji.char) : library[0];
  // Initialize once. A save, edit or queue clearance must never steer the learner
  // to a different sense while the Workshop is open.
  const [selectedChar, setSelectedChar] = useState(firstSaved?.targetKanji ?? defaultKanji?.char ?? '');
  const [isKanaOnly, setIsKanaOnly] = useState(firstSaved?.isKanaOnly ?? false);
  const [customVocabSurface, setCustomVocabSurface] = useState(firstSaved?.vocabSurface ?? '');
  const [customVocabReading, setCustomVocabReading] = useState(firstSaved?.vocabReading ?? '');
  const [customMeaning, setCustomMeaning] = useState(firstSaved?.intendedMeaning ?? '');
  const [savedMeaningKey, setSavedMeaningKey] = useState<string | undefined>(firstSaved?.meaningKey);
  const [difficulty, setDifficulty] = useState<RescueWorkshopDifficulty>(firstSaved?.difficulty ?? 2);
  const [length, setLength] = useState<RescueSentenceLength>(firstSaved?.recipe.length ?? 'medium');
  const [register, setRegister] = useState<RescueSentenceRegister>(firstSaved?.recipe.register ?? 'unrestricted');
  const [optionalContext, setOptionalContext] = useState(firstSaved?.recipe.optionalContext ?? '');
  const [showAllDifficulties, setShowAllDifficulties] = useState(false);
  const [training, setTraining] = useState<'practice' | 'blitz'>('practice');

  const [generating, setGenerating] = useState<boolean>(false);
  const [batchCount, setBatchCount] = useState<1 | 3 | 5>(1);
  const [batchTargets, setBatchTargets] = useState<RescueBatchTarget[]>([]);
  const [practiceConfig, setPracticeConfig] = useState<RescuePracticeConfig>(
    DEFAULT_RESCUE_PRACTICE_CONFIG
  );
  const [practiceTargetFormat, setPracticeTargetFormat] =
    useState<RescueBlitzFormat>('format1_cloze');
  const [mixOtherSavedWords, setMixOtherSavedWords] = useState<boolean>(false);
  const [refiningId, setRefiningId] = useState<string | null>(null);
  const [generatingTransfer, setGeneratingTransfer] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [selectedSentenceId, setSelectedSentenceId] = useState<string | null>(firstSaved?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editJp, setEditJp] = useState<string>('');
  const [editHira, setEditHira] = useState<string>('');
  const [editEn, setEditEn] = useState<string>('');
  const [revisionsOpenId, setRevisionsOpenId] = useState<string | null>(null);
  const [feedbackOpenId, setFeedbackOpenId] = useState<string | null>(null);
  const [feedbackDraftComment, setFeedbackDraftComment] = useState<string>('');
  const [showVisualizer, setShowVisualizer] = useState<boolean>(false);
  const [kanjiSearch, setKanjiSearch] = useState<string>('');
  const [kanjiScope, setKanjiScope] = useState<'all' | 'queue' | 'saved'>('all');

  const accessible = useMemo(
    () => collectWorkshopAccessibleKanji(save, flaggedKanji, ALL_KANJI),
    [save, flaggedKanji]
  );

  const savedKanji = accessible.savedLibrary.filter(k => accessible.savedCountByChar[k.char] > 0);
  const savedKana = library.filter(s => s.isKanaOnly);
  const scopedKanjiList = kanjiScope === 'queue' ? accessible.flagged
    : kanjiScope === 'saved' ? savedKanji : accessible.combined;
  const activeKanji = accessible.combined.find(k => k.char === selectedChar) ??
    ALL_KANJI.find(k => k.char === selectedChar) ?? accessible.combined[0];
  const reasons = activeKanji && !isKanaOnly
    ? getRescueCandidateReasons(activeKanji.char, save, focusChars)
    : [];

  const q = kanjiSearch.trim().toLowerCase();
  const filteredKanjiList = !q ? scopedKanjiList : scopedKanjiList.filter(k =>
    [k.char, k.meaning, ...k.kun, ...k.on].some(v => v.toLowerCase().includes(q)) ||
    library.some(item => item.targetKanji === k.char &&
      [item.vocabSurface, item.vocabReading, item.intendedMeaning].some(v => v.toLowerCase().includes(q)))
  );

  const dictionaryWords = useMemo(
    () => (activeKanji && !isKanaOnly ? buildRescueDictionaryForKanji(activeKanji, save, 8) : []),
    [activeKanji, isKanaOnly, save]
  );

  const effectiveWord = useMemo(() => {
    const surface = customVocabSurface.trim() ||
      (isKanaOnly ? 'やっぱり' : dictionaryWords[0]?.word ?? activeKanji?.char ?? '');
    const dictionary = dictionaryWords.find(w => w.word === surface);
    return {
      surface,
      reading: katakanaToHiragana(customVocabReading.trim() || (isKanaOnly ? surface : dictionary?.reading ?? '')),
      meaning: customMeaning.trim() || (isKanaOnly ? 'as expected / after all' : dictionary?.meaning ?? activeKanji?.meaning ?? ''),
    };
  }, [isKanaOnly, customVocabSurface, customVocabReading, customMeaning, dictionaryWords, activeKanji]);

  const activeRecipe: RescueSentenceRecipe = useMemo(
    () => ({
      targetKanji: isKanaOnly ? null : activeKanji?.char ?? null,
      vocabSurface: effectiveWord.surface,
      vocabReading: effectiveWord.reading,
      intendedMeaning: effectiveWord.meaning,
      meaningKey: savedMeaningKey ?? normalizeWorkshopMeaningKey(effectiveWord.meaning),
      isKanaOnly,
      length,
      difficulty,
      register,
      optionalContext: optionalContext.trim(),
    }),
    [isKanaOnly, activeKanji, effectiveWord, savedMeaningKey, length, difficulty, register, optionalContext]
  );

  const activeSenseKey = useMemo(
    () => buildRescueSenseKey(activeRecipe.targetKanji, activeRecipe.vocabSurface, activeRecipe.meaningKey),
    [activeRecipe]
  );

  function chooseWord(surface: string, reading: string, meaning: string, key?: string) {
    setCustomVocabSurface(surface);
    setCustomVocabReading(reading);
    setCustomMeaning(meaning);
    setSavedMeaningKey(key);
    setSelectedSentenceId(null);
    setErrorMsg(null);
    setStatusNotice(null);
    setFeedbackOpenId(null);
    setRevisionsOpenId(null);
    setEditingId(null);
  }

  function restoreRecipe(s: SavedRescueSentenceV1) {
    if (s.targetKanji) setSelectedChar(s.targetKanji);
    setIsKanaOnly(s.isKanaOnly);
    chooseWord(s.vocabSurface, s.vocabReading, s.intendedMeaning, s.meaningKey);
    setDifficulty(s.difficulty);
    setLength(s.recipe.length);
    setRegister(s.recipe.register);
    setOptionalContext(s.recipe.optionalContext);
    setSelectedSentenceId(s.id);
  }

  function chooseTarget(char: string | null) {
    const existing = library.find(s => char ? s.targetKanji === char : s.isKanaOnly);
    if (existing) return restoreRecipe(existing);
    if (char) setSelectedChar(char);
    setIsKanaOnly(char === null);
    chooseWord('', '', '');
  }

  // Group only truly identical recipes. A localized dictionary gloss is not
  // an identifier and should never have to be typed back from memory.
  const recipes = useMemo(() => {
    const seen = new Set<string>();
    return library.filter(s => {
      if (isKanaOnly ? !s.isKanaOnly : s.targetKanji !== activeKanji?.char) return false;
      const key = JSON.stringify([s.senseKey, s.vocabReading, s.difficulty,
        s.recipe.length, s.recipe.register, s.recipe.optionalContext]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [library, isKanaOnly, activeKanji]);

  const isMultiTargetBatch = batchTargets.length >= 2;
  const effectiveBatchCount = isMultiTargetBatch
    ? Math.min(5, Math.max(batchCount, batchTargets.length))
    : batchCount;
  const activeTargetInBatch = useMemo(
    () =>
      batchTargets.some(
        (t) => buildRescueSenseKey(t.targetKanji, t.vocabSurface, t.meaningKey) === activeSenseKey
      ),
    [batchTargets, activeSenseKey]
  );

  const handleAddBatchTarget = useCallback(() => {
    if (!activeRecipe.vocabSurface || !activeRecipe.intendedMeaning) {
      setErrorMsg('Choose or enter a vocabulary word and intended meaning before queueing.');
      return;
    }
    if (activeRecipe.vocabReading && !isValidPureKanaReading(activeRecipe.vocabReading)) {
      setErrorMsg('Vocabulary reading must contain only kana (no kanji, letters, or numbers).');
      return;
    }
    const key = buildRescueSenseKey(
      activeRecipe.targetKanji,
      activeRecipe.vocabSurface,
      activeRecipe.meaningKey
    );
    if (batchTargets.some((t) => buildRescueSenseKey(t.targetKanji, t.vocabSurface, t.meaningKey) === key)) {
      setStatusNotice(`「${activeRecipe.vocabSurface}」 is already in your batch queue.`);
      return;
    }
    if (batchTargets.length >= 5) {
      setErrorMsg('Batch queue holds up to 5 targets. Remove one to add another.');
      return;
    }
    const nextTarget: RescueBatchTarget = {
      targetKanji: activeRecipe.targetKanji,
      vocabSurface: activeRecipe.vocabSurface,
      vocabReading: activeRecipe.vocabReading,
      intendedMeaning: activeRecipe.intendedMeaning,
      meaningKey: activeRecipe.meaningKey,
      isKanaOnly: activeRecipe.isKanaOnly,
    };
    setBatchTargets((prev) => [...prev, nextTarget]);
    setErrorMsg(null);
    setStatusNotice(`Queued 「${nextTarget.vocabSurface}」 (${batchTargets.length + 1}/5) for multi-target batch.`);
    playSound('uiClick');
  }, [activeRecipe, batchTargets]);

  const handleRemoveBatchTarget = useCallback((senseKeyToRemove: string) => {
    playSound('uiClick');
    setBatchTargets((prev) =>
      prev.filter(
        (t) => buildRescueSenseKey(t.targetKanji, t.vocabSurface, t.meaningKey) !== senseKeyToRemove
      )
    );
  }, []);

  const handleClearBatchTargets = useCallback(() => {
    playSound('uiClick');
    setBatchTargets([]);
  }, []);

  // Collection browsing (may include other levels/parameters when "All Levels" is toggled)
  const matchingSaved = useMemo(() => findMatchingSavedSentences(save, activeRecipe, {
    includeAllDifficulties: showAllDifficulties,
  }).filter(s => !activeRecipe.vocabReading || s.vocabReading === activeRecipe.vocabReading)
    .sort((a,b) => Number(matchesLockedRecipe(b, activeRecipe)) - Number(matchesLockedRecipe(a, activeRecipe))),
    [save, activeRecipe, showAllDifficulties]);
  // STRICT Blitz eligibility: MUST match locked recipe (senseKey, difficulty, length, register, optionalContext)
  // AND contain a playable target span! Browsing "All Levels" NEVER injects mismatched sentences into Blitz!
  const eligibleBlitzSentences = useMemo(
    () => findEligibleBlitzSentences(save, activeRecipe),
    [save, activeRecipe]
  );

  const recipeFilter = useMemo(
    () => ({
      difficulty: activeRecipe.difficulty,
      length: activeRecipe.length,
      register: activeRecipe.register,
      optionalContext: activeRecipe.optionalContext,
    }),
    [activeRecipe.difficulty, activeRecipe.length, activeRecipe.register, activeRecipe.optionalContext]
  );

  const transferCached = useMemo(
    () =>
      !isKanaOnly && activeKanji
        ? findTransferSavedSentencesForKanji(
            save,
            activeKanji.char,
            activeRecipe.vocabSurface,
            recipeFilter
          )
        : [],
    [isKanaOnly, activeKanji, save, activeRecipe.vocabSurface, recipeFilter]
  );

  const format2Status = useMemo(
    () =>
      evaluateFormat2TransferUnlock(
        save,
        isKanaOnly ? null : activeKanji?.char ?? null,
        activeRecipe.vocabSurface,
        recipeFilter
      ),
    [save, isKanaOnly, activeKanji, activeRecipe.vocabSurface, recipeFilter]
  );

  const readingChallengeStatus = useMemo(
    () =>
      evaluateReadingChallengeUnlock(
        save,
        isKanaOnly ? null : activeKanji?.char ?? null,
        activeRecipe.vocabSurface
      ),
    [save, isKanaOnly, activeKanji, activeRecipe.vocabSurface]
  );

  const activeConstituents = useMemo(() => {
    if (isKanaOnly || !effectiveWord.surface || !effectiveWord.reading) return [];
    return analyzeCompoundConstituentReadings(effectiveWord.surface, effectiveWord.reading);
  }, [isKanaOnly, effectiveWord.surface, effectiveWord.reading]);

  const selectedSentence = useMemo(
    () => matchingSaved.find((s) => s.id === selectedSentenceId) ?? matchingSaved[0] ?? null,
    [matchingSaved, selectedSentenceId]
  );

  const handleGenerate = useCallback(async () => {
    if (!isMultiTargetBatch) {
      if (!activeRecipe.vocabSurface || !activeRecipe.intendedMeaning) {
        setErrorMsg('Choose or enter a vocabulary word and intended meaning first.');
        return;
      }
      if (activeRecipe.vocabReading && !isValidPureKanaReading(activeRecipe.vocabReading)) {
        setErrorMsg('Vocabulary reading must contain only kana (no kanji, letters, or numbers).');
        return;
      }
    }
    setGenerating(true);
    setErrorMsg(null);
    setStatusNotice(null);
    playSound('uiClick');

    const feedbackSummary = summarizeFeedbackForGemini(save, activeRecipe);
    const avoidSentences = isMultiTargetBatch
      ? (() => {
          const targetKeys = new Set(
            batchTargets.map((t) =>
              buildRescueSenseKey(t.targetKanji, t.vocabSurface, t.meaningKey)
            )
          );
          return (save.rescueSentences?.items ?? [])
            .filter((it) => !it.deletedAt && targetKeys.has(it.senseKey))
            .map((s) => s.sentenceJp)
            .slice(0, 10);
        })()
      : matchingSaved.map((s) => s.sentenceJp).slice(0, 8);

    const res = await generateWorkshopSentences({
      recipe: activeRecipe,
      ...(isMultiTargetBatch ? { targets: batchTargets } : {}),
      count: effectiveBatchCount,
      avoidSentences,
      feedbackSummary,
    });

    setGenerating(false);
    if (!res.ok || res.sentences.length === 0) {
      setErrorMsg(res.error ?? 'Gemini could not generate a sentence right now.');
      return;
    }

    let firstCreatedId: string | null = null;
    let savedCount = 0;
    const coveredTargets = new Set<string>();
    onUpdateSave((prev) => {
      let curSave = prev;
      for (const gen of res.sentences) {
        const targetRecipe: RescueSentenceRecipe =
          isMultiTargetBatch && gen.matchedTarget
            ? {
                ...activeRecipe,
                targetKanji: gen.matchedTarget.targetKanji,
                vocabSurface: gen.matchedTarget.vocabSurface,
                vocabReading: gen.matchedTarget.vocabReading || gen.vocabReading,
                intendedMeaning: gen.matchedTarget.intendedMeaning,
                meaningKey: gen.matchedTarget.meaningKey,
                isKanaOnly: gen.matchedTarget.isKanaOnly,
              }
            : { ...activeRecipe, vocabReading: activeRecipe.vocabReading || gen.vocabReading };
        coveredTargets.add(targetRecipe.vocabSurface);
        const { save: nextSave, saved } = saveRescueSentenceVariant(curSave, {
          recipe: targetRecipe,
          sentenceJp: gen.sentenceJp,
          fullHiragana: gen.fullHiragana,
          english: gen.english,
          contextNote: gen.contextNote,
          usageLabels: gen.usageLabels,
          constituentReadings: gen.constituentReadings,
          distractorReadings: gen.distractorReadings,
          grammarNote: gen.grammarNote,
          modelLabel: res.modelLabel,
        });
        if (!firstCreatedId) firstCreatedId = saved.id;
        if (nextSave !== curSave) savedCount += 1;
        curSave = nextSave;
      }
      return curSave;
    });
    if (firstCreatedId) setSelectedSentenceId(firstCreatedId);
    if (!isMultiTargetBatch && !activeRecipe.vocabReading) setCustomVocabReading(res.sentences[0].vocabReading);
    const total = savedCount || res.sentences.length;
    setStatusNotice(
      isMultiTargetBatch
        ? `Saved ${total} variant${total === 1 ? '' : 's'} across ${coveredTargets.size} target${coveredTargets.size === 1 ? '' : 's'} (${res.modelLabel ?? 'Gemini'}). No passive mastery awarded.`
        : `Saved ${total} variant${total === 1 ? '' : 's'} to your collection (${res.modelLabel ?? 'Gemini'}). No passive mastery awarded.`
    );
    onAiriSay(getWorkshopAiriLine('generated', Date.now()));
    playSound('choiceSelect');
  }, [activeRecipe, batchTargets, isMultiTargetBatch, effectiveBatchCount, save, matchingSaved, onUpdateSave, onAiriSay]);

  const handleRefine = useCallback(
    async (sentence: SavedRescueSentenceV1, direction: 'simpler' | 'harder') => {
      setRefiningId(sentence.id);
      setErrorMsg(null);
      setStatusNotice(null);
      playSound('uiClick');

      const feedbackSummary = summarizeFeedbackForGemini(save, activeRecipe);
      const res = await refineWorkshopSentence({
        direction,
        currentSentence: sentence,
        // Always keep locked recipe untouched!
        recipe: sentence.recipe,
        feedbackSummary,
      });

      setRefiningId(null);
      if (!res.ok || res.sentences.length === 0) {
        setErrorMsg(res.error ?? 'Refinement failed.');
        return;
      }

      const refined = res.sentences[0];
      let createdId: string | null = null;
      onUpdateSave((prev) => {
        const { save: nextSave, saved } = saveRescueSentenceVariant(prev, {
          recipe: sentence.recipe,
          sentenceJp: refined.sentenceJp,
          fullHiragana: refined.fullHiragana,
          english: refined.english,
          contextNote: refined.contextNote,
          usageLabels: refined.usageLabels,
          constituentReadings: refined.constituentReadings,
          distractorReadings: refined.distractorReadings,
          grammarNote: refined.grammarNote,
          refinementApplied: direction,
          modelLabel: res.modelLabel,
        });
        createdId = saved.id;
        return nextSave;
      });
      if (createdId) setSelectedSentenceId(createdId);
      setStatusNotice(
        `Added ${direction === 'simpler' ? 'simpler' : 'harder'} variant. Your locked recipe stays Lv.${sentence.recipe.difficulty}.`
      );
      onAiriSay(
        getWorkshopAiriLine(
          direction === 'simpler' ? 'refined_simpler' : 'refined_harder',
          Date.now()
        )
      );
    },
    [save, activeRecipe, onUpdateSave, onAiriSay]
  );

  const handleGenerateTransfer = useCallback(async () => {
    if (!activeKanji) return;
    setGeneratingTransfer(true);
    setErrorMsg(null);
    playSound('uiClick');

    const excluded = Array.from(
      new Set([
        activeRecipe.vocabSurface,
        ...transferCached.map((s) => s.vocabSurface),
      ])
    );
    const res = await generateTransferSentence({
      targetKanji: activeKanji.char,
      excludeVocabSurfaces: excluded,
      difficulty,
      register,
      optionalContext,
      feedbackSummary: summarizeFeedbackForGemini(save, activeRecipe),
    });

    setGeneratingTransfer(false);
    if (!res.ok || res.sentences.length === 0) {
      setErrorMsg(res.error ?? 'Could not generate a transfer sentence right now.');
      return;
    }

    const gen = res.sentences[0];
    const transferSurface = gen.transferVocabSurface || activeRecipe.vocabSurface;
    const transferMeaning = gen.transferIntendedMeaning || activeKanji.meaning;
    const transferRecipe: RescueSentenceRecipe = {
      targetKanji: activeKanji.char,
      vocabSurface: transferSurface,
      vocabReading: gen.vocabReading,
      intendedMeaning: transferMeaning,
      meaningKey: normalizeWorkshopMeaningKey(transferMeaning),
      isKanaOnly: false,
      length,
      difficulty,
      register,
      optionalContext: optionalContext.trim(),
    };
    onUpdateSave((prev) =>
      saveRescueSentenceVariant(prev, {
        recipe: transferRecipe,
        sentenceJp: gen.sentenceJp,
        fullHiragana: gen.fullHiragana,
        english: gen.english,
        contextNote: gen.contextNote,
        usageLabels: gen.usageLabels,
        constituentReadings: gen.constituentReadings,
        distractorReadings: gen.distractorReadings,
        grammarNote: gen.grammarNote,
        modelLabel: res.modelLabel,
      }).save
    );
    setStatusNotice(`Saved new transfer sentence using 「${transferSurface}」.`);
    onAiriSay(getWorkshopAiriLine('saved', Date.now()));
  }, [activeKanji, activeRecipe, transferCached, difficulty, register, optionalContext, save, length, onUpdateSave, onAiriSay]);

  const beginEdit = (s: SavedRescueSentenceV1) => {
    setEditingId(s.id);
    setEditJp(s.sentenceJp);
    setEditHira(s.fullHiragana);
    setEditEn(s.english);
  };

  const commitEdit = (id: string) => {
    let editError: string | undefined;
    let didSave = false;
    onUpdateSave((prev) => {
      const res = validateAndEditRescueSentenceVariant(prev, id, {
        sentenceJp: editJp,
        fullHiragana: editHira,
        english: editEn,
      });
      if (!res.ok) {
        editError = res.error ?? 'Invalid edit.';
        return prev;
      }
      didSave = true;
      return res.save;
    });
    if (!didSave && editError) {
      setErrorMsg(editError);
      return;
    }
    setErrorMsg(null);
    setEditingId(null);
    setStatusNotice('Edited sentence saved. Previous version preserved in Revisions.');
    playSound('choiceSelect');
  };

  const saveFeedbackPatch = (
    id: string,
    patch: {
      perceivedDifficulty?: RescueWorkshopDifficulty;
      naturalness?: RescueNaturalnessRating;
      translationAccuracy?: RescueTranslationAccuracyRating;
      comment?: string;
    }
  ) => {
    onUpdateSave((prev) => updateRescueSentenceFeedback(prev, id, patch));
    onAiriSay(getWorkshopAiriLine('feedback_saved', Date.now()));
    playSound('uiClick');
  };

  const diffSpec = RESCUE_WORKSHOP_DIFFICULTY_SPECS[difficulty];

  return (
    <div data-testid="rescue-workshop" className="rw-workshop">
      <div className="rw-left">
        <section className="rw-panel rw-target">
          <div className="rw-row">
            <h2><Crosshair />Target &amp; Vocabulary</h2>
            <button type="button" data-testid="workshop-kana-only-toggle" className="rw-pill"
              aria-pressed={isKanaOnly}
              onClick={() => chooseTarget(isKanaOnly ? selectedChar || accessible.combined[0]?.char || '待' : null)}>
              Kana only{savedKana.length ? ` · ${savedKana.length}` : ''}
            </button>
          </div>
          <div className="rw-row">
            {!isKanaOnly && <div className="rw-tabs">
              {(['all','queue','saved'] as const).map(id => {
                const items = id === 'queue' ? accessible.flagged : id === 'saved' ? savedKanji : accessible.combined;
                return <button key={id} type="button" data-testid={`workshop-scope-${id}`}
                  aria-pressed={kanjiScope === id}
                  onClick={() => {
                    playSound('uiClick');
                    setKanjiScope(id);
                    setKanjiSearch('');
                    if (items.length && !items.some(k => k.char === activeKanji?.char)) chooseTarget(items[0].char);
                  }}>
                  {id === 'all' ? 'All' : id === 'queue' ? 'Queue' : 'Saved'} ({items.length})
                </button>;
              })}
            </div>}
            <button type="button" className="rw-pill" data-testid="workshop-add-batch-target"
              disabled={batchTargets.length >= 5 && !activeTargetInBatch} onClick={handleAddBatchTarget}
              title="Queue up to five different words or kanji in one Gemini batch">
              {activeTargetInBatch ? <Check size={14} /> : <Plus size={14} />}
              {activeTargetInBatch ? 'In batch' : 'Add to batch'} ({batchTargets.length}/5)
            </button>
          </div>

          {!isKanaOnly && <>
            <label className="rw-search"><Search size={15}/>
              <input aria-label="Filter targets" value={kanjiSearch} onChange={e => setKanjiSearch(e.target.value)}
                placeholder="Filter kanji, saved words or meanings…" />
            </label>
            <div className="rw-kanji">
              {filteredKanjiList.map(k => {
                const count = accessible.savedCountByChar[k.char] ?? 0;
                const why = getRescueCandidateReasons(k.char, save, focusChars);
                return <button key={k.char} type="button" lang="ja" data-testid={`workshop-kanji-${k.char}`}
                  aria-pressed={activeKanji?.char === k.char}
                  title={[k.meaning, ...why.map(r => RESCUE_CANDIDATE_REASON_LABELS[r]), count ? `${count} saved` : ''].filter(Boolean).join(' · ')}
                  onClick={() => { playSound('uiClick'); chooseTarget(k.char); }}>
                  {k.char}{count > 0 && <sup>{count}</sup>}
                </button>;
              })}
              {!filteredKanjiList.length && <p>{q ? 'No matching targets.' : kanjiScope === 'queue'
                ? 'No active flags. Your saved sentences are still available.' : 'No saved kanji here yet.'}</p>}
            </div>
            <div className="rw-reasons">
              <strong lang="ja">{activeKanji?.char}</strong>
              {reasons.map(reason => <span key={reason}>{RESCUE_CANDIDATE_REASON_LABELS[reason]}</span>)}
              {!reasons.length && <span>{recipes.length ? 'Saved collection' : 'History'}</span>}
            </div>
          </>}

          {!!recipes.length && <label className="rw-saved">
            <BookmarkCheck size={15} /><span>Saved recipes</span>
            <select aria-label="Saved words and recipes" data-testid="workshop-saved-recipes"
              value={recipes.find(s => matchesLockedRecipe(s, activeRecipe))?.id ?? ''}
              onChange={e => {
                const item = recipes.find(s => s.id === e.target.value);
                if (item) restoreRecipe(item);
              }}>
              <option value="" disabled>Choose a saved sense ({recipes.length})</option>
              {recipes.map(s => <option key={s.id} value={s.id}>
                {s.vocabSurface} · {s.vocabReading} · {s.intendedMeaning} · Lv.{s.difficulty} · {s.recipe.length} · {s.recipe.register}{s.recipe.optionalContext && ` · ${s.recipe.optionalContext}`}
              </option>)}
            </select>
          </label>}

          {!!dictionaryWords.length && <div className="rw-words">
            {dictionaryWords.map(word => (
              <button key={`${word.word}:${word.reading}:${word.meaning}`} type="button" title={`${word.word} · ${word.reading} · ${word.meaning}`}
                aria-pressed={effectiveWord.surface === word.word && effectiveWord.reading === word.reading &&
                  effectiveWord.meaning === word.meaning}
                onClick={() => chooseWord(word.word, word.reading, word.meaning)}>
                <strong lang="ja">{word.word}</strong><span>{word.meaning}</span>
              </button>
            ))}
          </div>}
          <div className="rw-fields">
            <input aria-label="Word" lang="ja" data-testid="workshop-vocab-input"
              value={customVocabSurface} placeholder={`Word · ${effectiveWord.surface}`}
              onChange={e => {
                const surface = e.target.value;
                const match = dictionaryWords.find(w => w.word === surface);
                chooseWord(surface, match?.reading ?? '', match?.meaning ?? '');
              }}/>
            <input aria-label="Reading" lang="ja" data-testid="workshop-reading-input"
              value={customVocabReading} placeholder={`Reading · ${effectiveWord.reading}`}
              onChange={e => { setCustomVocabReading(e.target.value); setSavedMeaningKey(undefined); }}/>
            <input aria-label="Intended meaning" data-testid="workshop-meaning-input"
              value={customMeaning} placeholder={`Intended meaning · ${effectiveWord.meaning}`}
              onChange={e => { setCustomMeaning(e.target.value); setSavedMeaningKey(undefined); }}/>
          </div>
        </section>
        <section className="rw-panel rw-recipe">
          <h2><SlidersHorizontal />Recipe Settings</h2>
          <RescueRadialDifficultyDial value={difficulty} onChange={setDifficulty} size={158} />
          <div className="rw-setting"><span>Length</span><div className="rw-tabs">
            {RESCUE_LENGTH_OPTIONS.map(opt => <button type="button" key={opt.id}
              aria-pressed={length === opt.id} onClick={() => { playSound('uiClick'); setLength(opt.id); }}>
              {opt.label}
            </button>)}
          </div></div>
          <label className="rw-setting"><span>Register</span>
            <select value={register} onChange={e => setRegister(e.target.value as RescueSentenceRegister)}>
              {RESCUE_REGISTER_OPTIONS.map(r => <option key={r.id} value={r.id}>{r.label} ({r.jp})</option>)}
            </select>
          </label>
          <label className="rw-setting"><span>Context</span>
            <input data-testid="workshop-context-input" value={optionalContext}
              onChange={e => setOptionalContext(e.target.value)} placeholder="Optional · unrestricted if blank" />
          </label>
        </section>
          {/* Color-Coded Kanji Reading Visualizer */}
          {!isKanaOnly && activeKanji && (
            <div className="space-y-1.5">
              <button
              type="button" aria-expanded={showVisualizer} className="rw-map"
              onClick={() => setShowVisualizer(v => !v)}>
              <span>Reading map · {activeKanji.char}</span>
              {showVisualizer ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              {showVisualizer && (
                <KanjiReadingVisualizer
                  kanji={activeKanji}
                  words={dictionaryWords}
                  focusedWord={effectiveWord.surface}
                  focusedWordReading={effectiveWord.reading}
                  focusedConstituents={activeConstituents}
                  onSpeak={onSpeakText}
                  activeSpokenKey={activeSpokenKey}
                  compact
                />
              )}
            </div>
          )}
        </div>

        <div className="rw-right">
          {companion}
          <section className="rw-panel rw-collection">
            <div className="rw-row">
              <h2><Layers />Personal Sentence Collection</h2>
              <div className="rw-meta">
                <button type="button" className="rw-pill" aria-pressed={showAllDifficulties}
                  onClick={() => setShowAllDifficulties(v => !v)}>
                  {showAllDifficulties ? 'All levels' : `Lv.${difficulty} only`}
                </button>
                <span style={{ color: diffSpec.accentHex }}>Lv.{difficulty} · {diffSpec.jpTag}</span>
                <span>{matchingSaved.length} saved</span>
              </div>
            </div>
            <div className="rw-row rw-actions">
              <div className="rw-sense" title={activeSenseKey}>
                <strong lang="ja">{effectiveWord.surface}</strong>
                <span lang="ja">{effectiveWord.reading}</span>
                <span>{effectiveWord.meaning}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex items-center rounded-[8px] bg-[#07080c] border border-white/[0.1] p-0.5"
                  role="group"
                  aria-label="Batch generation count"
                >
                  {([1, 3, 5] as const).map((cnt) => {
                    const belowTargetFloor = isMultiTargetBatch && cnt < batchTargets.length;
                    const isSelectedCount = effectiveBatchCount === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        data-testid={`workshop-batch-count-${cnt}`}
                        disabled={belowTargetFloor}
                        title={
                          belowTargetFloor
                            ? `At least ${batchTargets.length} sentences required (1 per queued target)`
                            : `Generate ×${cnt} in one Gemini request`
                        }
                        onClick={() => {
                          playSound('uiClick');
                          setBatchCount(cnt);
                        }}
                        className={`px-2 py-1 rounded-[6px] text-[10.5px] font-mono cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                          isSelectedCount
                            ? 'bg-[#38bdf8]/22 text-white font-bold'
                            : 'text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        ×{cnt}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  data-testid="workshop-generate-btn"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="rw-primary"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {generating
                    ? effectiveBatchCount > 1
                      ? `Generating ×${effectiveBatchCount}...`
                      : 'Generating...'
                    : isMultiTargetBatch
                      ? `Generate ×${effectiveBatchCount} (${batchTargets.length} targets)`
                      : effectiveBatchCount > 1
                        ? `Generate ×${effectiveBatchCount}`
                        : 'Generate with Gemini'}
                </button>
              </div>
            </div>

            {batchTargets.length > 0 && (
              <div
                data-testid="workshop-batch-queue"
                className="rounded-[10px] bg-black/80 border border-[#38bdf8]/25 px-3 py-2 flex flex-wrap items-center gap-1.5"
              >
                <span className="text-[10.5px] font-mono text-[#7dd3fc] mr-1">
                  Batch: {batchTargets.length}/5 target{batchTargets.length === 1 ? '' : 's'}
                </span>
                {batchTargets.map((t) => {
                  const key = buildRescueSenseKey(t.targetKanji, t.vocabSurface, t.meaningKey);
                  return (
                    <span
                      key={key}
                      data-testid={`workshop-batch-pill-${t.vocabSurface}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/40 text-[11px] font-[var(--font-jp)] text-white"
                      lang="ja"
                    >
                      <span className="text-[#7dd3fc] text-[10px] font-mono">
                        {t.isKanaOnly ? 'かな' : t.targetKanji}
                      </span>
                      <span className="text-white/40">·</span>
                      <span>{t.vocabSurface}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${t.vocabSurface} from batch`}
                        onClick={() => handleRemoveBatchTarget(key)}
                        className="ml-0.5 text-[#94a3b8] hover:text-[#fecdd3] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
                <button
                  type="button"
                  data-testid="workshop-batch-clear"
                  onClick={handleClearBatchTargets}
                  className="ml-auto text-[10px] font-mono text-[#94a3b8] hover:text-white underline-offset-2 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-[9px] bg-[#fb7185]/12 border border-[#fb7185]/40 px-3 py-2 text-xs text-[#fecdd3]">
                {errorMsg}
              </div>
            )}
            {statusNotice && (
              <div className="rounded-[9px] bg-[#34d399]/10 border border-[#34d399]/35 px-3 py-2 text-xs text-[#a7f3d0] flex items-center gap-2">
                <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{statusNotice}</span>
              </div>
            )}

            {/* Empty State: Explicitly NO unsolicited presets */}
            {matchingSaved.length === 0 ? (
              <div data-testid="workshop-empty-state" className="rw-empty">
                <Layers size={26} />
                <strong>No saved sentences for {effectiveWord.surface} at {showAllDifficulties ? 'any level' : `level ${difficulty}`}.</strong>
                <p>{recipes.length ? 'Choose a saved recipe on the left or generate a new sentence.' :
                  'Choose your recipe, then generate a sentence to add it here.'}</p>
              </div>
            ) : (
              <div className="rw-deck">
                {matchingSaved.length > 1 && <div className="rw-row">
                  <label className="rw-sentence-picker">
                    <span>{matchingSaved.findIndex(s => s.id === selectedSentence?.id) + 1} / {matchingSaved.length}</span>
                    <select aria-label="Browse saved sentences" value={selectedSentence?.id}
                      onChange={e => setSelectedSentenceId(e.target.value)}>
                      {matchingSaved.map(s => <option key={s.id} value={s.id}>Lv.{s.difficulty} · {s.sentenceJp}</option>)}
                    </select>
                  </label>
                </div>}
                {selectedSentence && (() => {
                  const s = selectedSentence;
                  const isEditing = editingId === s.id;
                  const showRevs = revisionsOpenId === s.id;
                  const showFb = feedbackOpenId === s.id;
                  const spec = RESCUE_WORKSHOP_DIFFICULTY_SPECS[s.difficulty];

                  return (
                    <div
                      key={s.id}
                      data-testid={`saved-sentence-card-${s.id}`}
                      className="rw-card"
                    >
                      {/* Top Meta Strip */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-mono border"
                            style={{
                              color: spec.accentHex,
                              borderColor: `${spec.accentHex}50`,
                              backgroundColor: `${spec.accentHex}14`,
                            }}
                          >
                            Lv.{s.difficulty}
                          </span>
                          {s.refinementApplied && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#a78bfa]/15 border border-[#a78bfa]/40 text-[#ddd6fe]">
                              Refined: {s.refinementApplied}
                            </span>
                          )}
                          {/* Usage labels rendered ONLY when genuinely applicable */}
                          {s.usageLabels.map((lbl) => (
                            <span
                              key={lbl}
                              className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#fbbf24]/12 border border-[#fbbf24]/35 text-[#fde68a]"
                            >
                              {lbl}
                            </span>
                          ))}
                          {!matchesLockedRecipe(s, activeRecipe) && (
                            <>
                              <span
                                data-testid={`browse-only-badge-${s.id}`}
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] border border-white/[0.15] text-[#cbd5e1]"
                              >
                                Browse Only · Lv.{s.difficulty} / {s.recipe.length} / {s.recipe.register}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  restoreRecipe(s);
                                }}
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#38bdf8]/14 border border-[#38bdf8]/40 text-[#7dd3fc] hover:text-white cursor-pointer"
                              >
                                Match Recipe
                              </button>
                            </>
                          )}
                          {s.recallStats.clozePasses >= 1 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#34d399]/14 border border-[#34d399]/40 text-[#6ee7b7]">
                              <Check className="w-2.5 h-2.5" />
                              Clean {s.recallStats.clozePasses}x
                            </span>
                          )}
                          {(s.recallStats.recoveredPasses ?? 0) >= 1 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#f59e0b]/14 border border-[#f59e0b]/40 text-[#fde68a]">
                              Recovered {s.recallStats.recoveredPasses}x
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            title="Hear sentence with AI.RI"
                            onClick={() =>
                              onSpeakText(s.sentenceJp, s.fullHiragana || s.sentenceJp, `ws-${s.id}`)
                            }
                            className="p-1.5 rounded-[7px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[#38bdf8] cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Edit Japanese or English"
                            onClick={() => (isEditing ? setEditingId(null) : beginEdit(s))}
                            className="p-1.5 rounded-[7px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[#cbd5e1] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Revision history"
                            onClick={() => setRevisionsOpenId(showRevs ? null : s.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[10px] font-mono text-[#94a3b8] cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            {s.revisions.length}
                          </button>
                          <button
                            type="button"
                            title="Sentence feedback"
                            onClick={() => {
                              setFeedbackOpenId(showFb ? null : s.id);
                              setFeedbackDraftComment(s.feedback?.comment ?? '');
                            }}
                            className={`p-1.5 rounded-[7px] border cursor-pointer ${
                              s.feedback
                                ? 'bg-[#38bdf8]/15 border-[#38bdf8]/45 text-[#7dd3fc]'
                                : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08] text-[#94a3b8]'
                            }`}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete variant"
                            onClick={() => onUpdateSave((prev) => deleteRescueSentenceVariant(prev, s.id))}
                            className="p-1.5 rounded-[7px] bg-white/[0.04] hover:bg-[#fb7185]/20 border border-white/[0.08] text-[#94a3b8] hover:text-[#fecdd3] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Content or Inline Manual Editor */}
                      {isEditing ? (
                        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editJp}
                            onChange={(e) => setEditJp(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-[7px] bg-black border border-[#38bdf8]/45 text-sm font-[var(--font-jp)] text-white"
                            lang="ja"
                          />
                          <input
                            type="text"
                            value={editHira}
                            onChange={(e) => setEditHira(e.target.value)}
                            placeholder="Pure hiragana reading"
                            className="w-full px-2.5 py-1.5 rounded-[7px] bg-black border border-white/[0.12] text-xs font-[var(--font-jp)] text-[#7dd3fc]"
                            lang="ja"
                          />
                          <input
                            type="text"
                            value={editEn}
                            onChange={(e) => setEditEn(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-[7px] bg-black border border-white/[0.12] text-xs text-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => commitEdit(s.id)}
                              className="px-3 py-1 rounded-[7px] bg-[#34d399] text-[#050507] text-xs font-bold cursor-pointer"
                            >
                              Save Revision
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1 rounded-[7px] bg-white/[0.06] text-xs text-[#cbd5e1] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="rw-copy">
                          <p lang="ja">{s.sentenceJp}</p>
                          <p lang="ja">{s.fullHiragana}</p>
                          <p>{s.english}</p>
                          {s.contextNote && <p>{s.contextNote}</p>}
                        </div>
                      )}

                      {/* Make simpler / Make harder quick refinement bar */}
                      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/[0.06]" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          data-testid={`refine-simpler-${s.id}`}
                          disabled={refiningId === s.id}
                          onClick={() => handleRefine(s, 'simpler')}
                          className="px-2.5 py-1 rounded-[7px] bg-white/[0.04] hover:bg-[#34d399]/15 border border-white/[0.1] hover:border-[#34d399]/50 text-[11px] font-mono text-[#cbd5e1] hover:text-white cursor-pointer disabled:opacity-50"
                        >
                          {refiningId === s.id ? 'Refining...' : 'Make simpler'}
                        </button>
                        <button
                          type="button"
                          data-testid={`refine-harder-${s.id}`}
                          disabled={refiningId === s.id}
                          onClick={() => handleRefine(s, 'harder')}
                          className="px-2.5 py-1 rounded-[7px] bg-white/[0.04] hover:bg-[#fb7185]/15 border border-white/[0.1] hover:border-[#fb7185]/50 text-[11px] font-mono text-[#cbd5e1] hover:text-white cursor-pointer disabled:opacity-50"
                        >
                          {refiningId === s.id ? 'Refining...' : 'Make harder'}
                        </button>
                        <span className="text-[10px] font-mono text-[#64748b] ml-auto">
                          Locked recipe · Lv.{activeRecipe.difficulty}
                        </span>
                      </div>

                      {/* Revision History Drawer */}
                      {showRevs && (
                        <div
                          className="rounded-[9px] bg-black/90 border border-white/[0.08] p-2.5 space-y-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#94a3b8]">
                            Preserved Revisions ({s.revisions.length})
                          </div>
                          {s.revisions.length === 0 ? (
                            <p className="text-[11px] text-[#64748b]">No previous edits recorded yet.</p>
                          ) : (
                            s.revisions.map((rev, ri) => (
                              <div
                                key={`${rev.editedAt}-${ri}`}
                                className="flex items-start justify-between gap-2 text-[11px] border-t border-white/[0.06] pt-1.5"
                              >
                                <div className="min-w-0">
                                  <div className="text-white/90 font-[var(--font-jp)]" lang="ja">
                                    {rev.prevJapanese}
                                  </div>
                                  <div className="text-[#94a3b8]">{rev.prevEnglish}</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSave((prev) =>
                                      restoreRescueSentenceRevision(prev, s.id, ri)
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[10px] font-mono text-[#7dd3fc] shrink-0 cursor-pointer"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" />
                                  Restore
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {/* Per-Sentence Feedback Drawer */}
                      {showFb && (
                        <div
                          data-testid={`feedback-panel-${s.id}`}
                          className="rounded-[9px] bg-black/90 border border-white/[0.09] p-3 space-y-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7dd3fc]">
                            Your Feedback (advisory only, never overrides Lv.{s.recipe.difficulty})
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-mono text-[#94a3b8] mr-1">Perceived:</span>
                            {([1, 2, 3, 4, 5] as RescueWorkshopDifficulty[]).map((lvl) => (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => saveFeedbackPatch(s.id, { perceivedDifficulty: lvl })}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                                  s.feedback?.perceivedDifficulty === lvl
                                    ? 'bg-[#38bdf8] text-[#050507] border-[#38bdf8] font-bold'
                                    : 'bg-white/[0.04] border-white/[0.1] text-[#cbd5e1]'
                                }`}
                              >
                                {lvl}
                              </button>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-mono text-[#94a3b8] mr-1">Naturalness:</span>
                            {(['natural', 'slightly_stiff', 'unnatural'] as const).map((nat) => (
                              <button
                                key={nat}
                                type="button"
                                onClick={() => saveFeedbackPatch(s.id, { naturalness: nat })}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                                  s.feedback?.naturalness === nat
                                    ? 'bg-[#a78bfa]/25 border-[#a78bfa] text-white'
                                    : 'bg-white/[0.04] border-white/[0.1] text-[#cbd5e1]'
                                }`}
                              >
                                {nat.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-mono text-[#94a3b8] mr-1">English:</span>
                            {(['accurate', 'minor_nuance', 'inaccurate'] as const).map((acc) => (
                              <button
                                key={acc}
                                type="button"
                                onClick={() => saveFeedbackPatch(s.id, { translationAccuracy: acc })}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                                  s.feedback?.translationAccuracy === acc
                                    ? 'bg-[#34d399]/20 border-[#34d399] text-white'
                                    : 'bg-white/[0.04] border-white/[0.1] text-[#cbd5e1]'
                                }`}
                              >
                                {acc.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={feedbackDraftComment}
                              onChange={(e) => setFeedbackDraftComment(e.target.value)}
                              placeholder="Optional correction or comment..."
                              className="flex-1 px-2.5 py-1 rounded-[7px] bg-black border border-white/[0.1] text-[11px] text-white placeholder-[#64748b]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                saveFeedbackPatch(s.id, { comment: feedbackDraftComment })
                              }
                              className="px-2.5 py-1 rounded-[7px] bg-white text-black text-[10.5px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </section>
          <section className="rw-panel rw-training">
            <div className="rw-row">
              <h2><GraduationCap />Training</h2>
              <div className="rw-tabs" aria-label="Training mode">
                <button type="button" aria-pressed={training === 'practice'} onClick={() => setTraining('practice')}>
                  <GraduationCap size={16} /> Practice
                </button>
                <button type="button" aria-pressed={training === 'blitz'} onClick={() => setTraining('blitz')}>
                  <Timer size={15} /> Timed Blitz
                </button>
              </div>
            </div>
          {training === 'practice' && onLaunchPractice && (() => {
            const batchTargetKeys = isMultiTargetBatch
              ? new Set(
                  batchTargets.map((t) =>
                    buildRescueSenseKey(t.targetKanji, t.vocabSurface, t.meaningKey)
                  )
                )
              : null;
            const batchPoolSentences = batchTargetKeys
              ? (save.rescueSentences?.items ?? []).filter(
                  (it) =>
                    !it.deletedAt &&
                    batchTargetKeys.has(it.senseKey) &&
                    it.difficulty === activeRecipe.difficulty
                )
              : [];
            const otherKanjiSentences =
              !isKanaOnly && activeKanji
                ? (save.rescueSentences?.items ?? []).filter(
                    (it) =>
                      !it.deletedAt &&
                      !it.isKanaOnly &&
                      it.vocabSurface.includes(activeKanji.char) &&
                      it.difficulty === activeRecipe.difficulty &&
                      it.id !== undefined
                  )
                : [];
            const practicePool = (() => {
              if (isMultiTargetBatch && batchPoolSentences.length > 0) {
                const byId = new Map<string, SavedRescueSentenceV1>();
                for (const s of batchPoolSentences) byId.set(s.id, s);
                return Array.from(byId.values());
              }
              if (mixOtherSavedWords && otherKanjiSentences.length > eligibleBlitzSentences.length) {
                const byId = new Map<string, SavedRescueSentenceV1>();
                for (const s of eligibleBlitzSentences) byId.set(s.id, s);
                for (const s of otherKanjiSentences) byId.set(s.id, s);
                return Array.from(byId.values());
              }
              return eligibleBlitzSentences.length > 0 ? eligibleBlitzSentences : matchingSaved;
            })();
            const nextFormat = (practiceTargetFormat === 'format2_transfer' && !format2Status.unlocked) ||
              (practiceTargetFormat === 'reading_challenge' && !readingChallengeStatus.unlocked)
              ? 'format1_cloze' : practiceTargetFormat;
            const targetBlitzSentences = nextFormat === 'format2_transfer' ? transferCached : eligibleBlitzSentences;
            return (
              <div data-testid="workshop-practice-card" className="rw-practice">
                <div className="rw-row rw-launch">
                  <p>{isMultiTargetBatch ? `${batchTargets.length} targets · ` : ''}Untimed · No mastery credit</p>
                  <button
                    type="button"
                    data-testid="workshop-launch-practice"
                    disabled={practicePool.length === 0}
                    onClick={() => {
                      if (practicePool.length === 0) return;
                      playSound('stageSelect');
                      onLaunchPractice({
                        config: { ...practiceConfig },
                        lockedRecipe: { ...activeRecipe },
                        targetBlitzFormat: nextFormat,
                        practiceSentences: practicePool,
                        blitzSentences: targetBlitzSentences,
                      });
                    }}
                    className="rw-primary"
                  >
                    Start Practice ({practicePool.length})
                  </button>
                </div>

                <div className="rw-options">
                  <div className="min-w-0 space-y-1">
                    <div className="text-[#64748b] uppercase">Fill Target</div>
                    <div className="grid grid-cols-2 gap-1">
                      {(['kanji', 'kana'] as const).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          data-testid={`practice-opt-script-${sc}`}
                          onClick={() => setPracticeConfig((p) => ({ ...p, answerScript: sc }))}
                          className={`py-1 rounded-[6px] border capitalize cursor-pointer ${
                            practiceConfig.answerScript === sc
                              ? 'bg-[#a78bfa]/20 border-[#a78bfa]/60 text-white'
                              : 'bg-black border-white/[0.08] text-[#94a3b8]'
                          }`}
                        >
                          {sc}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[#64748b] uppercase">Input Style</div>
                    <div className="grid grid-cols-2 gap-1">
                      {([
                        { id: 'select' as const, label: 'Select' },
                        { id: 'type' as const, label: 'Type' },
                      ]).map((im) => (
                        <button
                          key={im.id}
                          type="button"
                          data-testid={`practice-opt-input-${im.id}`}
                          onClick={() => setPracticeConfig((p) => ({ ...p, inputMode: im.id }))}
                          className={`py-1 rounded-[6px] border cursor-pointer ${
                            practiceConfig.inputMode === im.id
                              ? 'bg-[#a78bfa]/20 border-[#a78bfa]/60 text-white'
                              : 'bg-black border-white/[0.08] text-[#94a3b8]'
                          }`}
                        >
                          {im.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[#64748b] uppercase">Blank Scope</div>
                    <div className="grid grid-cols-2 gap-1">
                      {([
                        { id: 'kanji_only' as const, label: 'Kanji' },
                        { id: 'full_word' as const, label: 'Full Word' },
                      ]).map((bs) => (
                        <button
                          key={bs.id}
                          type="button"
                          data-testid={`practice-opt-scope-${bs.id}`}
                          onClick={() => setPracticeConfig((p) => ({ ...p, blankScope: bs.id }))}
                          className={`py-1 rounded-[6px] border cursor-pointer ${
                            practiceConfig.blankScope === bs.id
                              ? 'bg-[#a78bfa]/20 border-[#a78bfa]/60 text-white'
                              : 'bg-black border-white/[0.08] text-[#94a3b8]'
                          }`}
                        >
                          {bs.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rw-extra">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={practiceConfig.highlightReadings}
                      onChange={(e) =>
                        setPracticeConfig((p) => ({ ...p, highlightReadings: e.target.checked }))
                      }
                      className="accent-[#a78bfa]"
                    />
                    <span>Color-code readings (On / Kun / Irregular)</span>
                  </label>
                  {!isKanaOnly && otherKanjiSentences.length > eligibleBlitzSentences.length && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={mixOtherSavedWords}
                        onChange={(e) => setMixOtherSavedWords(e.target.checked)}
                        className="accent-[#34d399]"
                      />
                      <span>Mix other saved words for 「{activeKanji?.char}」 (Lv.{activeRecipe.difficulty})</span>
                    </label>
                  )}
                  <label className="inline-flex items-center gap-1.5 ml-auto text-[10.5px] font-mono text-[#94a3b8]">
                    <span>Next Blitz:</span>
                    <select
                      value={nextFormat}
                      onChange={(e) => setPracticeTargetFormat(e.target.value as RescueBlitzFormat)}
                      className="px-2 py-0.5 rounded bg-black border border-white/[0.1] text-white"
                    >
                      <option value="format1_cloze">Format 1 · Cloze</option>
                      {format2Status.unlocked && (
                        <option value="format2_transfer">Format 2 · Transfer</option>
                      )}
                      {readingChallengeStatus.unlocked && (
                        <option value="reading_challenge">Reading Challenge</option>
                      )}
                    </select>
                  </label>
                </div>
              </div>
            );
          })()}

          {training === 'blitz' && <div className="rw-blitz">
            <div className="rw-row">
              <p><Lock size={13} /> Recipe locks at launch · {activeRecipe.length} · {activeRecipe.register}</p>
              <div className="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-[#94a3b8]">
                <span>Grid:</span>
                {([10, 12] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onGridSizeChange(sz)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      gridSize === sz
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-white'
                        : 'bg-black border-white/[0.09] text-[#94a3b8]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Format 1: Uniform Timed Cloze (STRICTLY eligibleBlitzSentences matching locked recipe!) */}
              <button
                type="button"
                data-testid="workshop-launch-format1"
                disabled={eligibleBlitzSentences.length === 0}
                onClick={() => {
                  if (eligibleBlitzSentences.length === 0) return;
                  playSound('stageSelect');
                  onAiriSay(getWorkshopAiriLine('recipe_locked', Date.now()));
                  onLaunchBlitz({
                    format: 'format1_cloze',
                    lockedRecipe: { ...activeRecipe },
                    sentences: eligibleBlitzSentences,
                  });
                }}
                className="min-w-0 flex flex-col justify-between rounded-[11px] border border-[#38bdf8]/45 bg-[#09121a] hover:bg-[#0d1c29] p-3 text-left space-y-1.5 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <div className="space-y-1.5 w-full">
                  <div className="flex items-center justify-between text-[#38bdf8]">
                    <span className="text-xs font-bold">Format 1 · Cloze</span>
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#cbd5e1] leading-snug">
                    Uniform timed kanji cloze strictly matching your locked recipe.
                  </p>
                </div>
                <div className="text-[10px] font-mono text-[#7dd3fc] pt-1">
                  {eligibleBlitzSentences.length > 0
                    ? `${eligibleBlitzSentences.length} eligible (Lv.${activeRecipe.difficulty})`
                    : `0 matching Lv.${activeRecipe.difficulty} / ${activeRecipe.length} / ${activeRecipe.register}`}
                </div>
              </button>

              {/* Format 2: Contextual Transfer */}
              <div
                className={`min-w-0 flex flex-col justify-between rounded-[11px] border p-3 text-left space-y-1.5 ${
                  format2Status.unlocked
                    ? 'border-[#34d399]/45 bg-[#081713]'
                    : 'border-white/[0.08] bg-black/60 opacity-80'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${format2Status.unlocked ? 'text-[#34d399]' : 'text-[#94a3b8]'}`}>
                      Format 2 · Transfer
                    </span>
                    {format2Status.unlocked ? (
                      <Unlock className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                    )}
                  </div>
                  <p className="text-[10.5px] text-[#94a3b8] leading-snug">
                    {format2Status.reason}
                  </p>
                </div>
                {format2Status.unlocked && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {transferCached.length > 0 ? (
                      <button
                        type="button"
                        data-testid="workshop-launch-format2"
                        onClick={() => {
                          playSound('stageSelect');
                          onLaunchBlitz({
                            format: 'format2_transfer',
                            lockedRecipe: { ...activeRecipe },
                            sentences: transferCached,
                          });
                        }}
                        className="px-2.5 py-1 rounded-[6px] bg-[#34d399] text-[#050507] text-[10.5px] font-bold cursor-pointer"
                      >
                        Launch ({transferCached.length})
                      </button>
                    ) : null}
                    <button
                      type="button"
                      data-testid="workshop-generate-transfer"
                      disabled={generatingTransfer}
                      onClick={handleGenerateTransfer}
                      className="px-2 py-1 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-mono text-white cursor-pointer"
                    >
                      {generatingTransfer ? 'Generating...' : '+ Transfer Sentence'}
                    </button>
                  </div>
                )}
              </div>

              {/* Advanced Reading Challenge (STRICTLY eligibleBlitzSentences!) */}
              <button
                type="button"
                data-testid="workshop-launch-reading"
                disabled={!readingChallengeStatus.unlocked || eligibleBlitzSentences.length === 0}
                onClick={() => {
                  if (!readingChallengeStatus.unlocked || eligibleBlitzSentences.length === 0) return;
                  playSound('stageSelect');
                  onLaunchBlitz({
                    format: 'reading_challenge',
                    lockedRecipe: { ...activeRecipe },
                    sentences: eligibleBlitzSentences,
                  });
                }}
                className={`min-w-0 flex flex-col justify-between rounded-[11px] border p-3 text-left space-y-1.5 transition-colors ${
                  readingChallengeStatus.unlocked && eligibleBlitzSentences.length > 0
                    ? 'border-[#a78bfa]/50 bg-[#110d1b] hover:bg-[#191329] cursor-pointer'
                    : 'border-white/[0.08] bg-black/60 opacity-75 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      readingChallengeStatus.unlocked ? 'text-[#c4b5fd]' : 'text-[#94a3b8]'
                    }`}
                  >
                    Reading Challenge
                  </span>
                  {readingChallengeStatus.unlocked ? (
                    <Unlock className="w-3.5 h-3.5 text-[#a78bfa]" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-[#64748b]" />
                  )}
                </div>
                <p className="text-[10.5px] text-[#94a3b8] leading-snug">
                  {readingChallengeStatus.reason}
                </p>
              </button>
            </div>
          </div>}
          </section>
        </div>
      </div>
  );
};
