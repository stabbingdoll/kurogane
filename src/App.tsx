import { useCallback, useEffect, useState } from 'react';
import { KANJI_BY_STAGE, STAGE_METADATA } from './data/kanjiCatalog';
import {
  selectMode1RoundQueue,
  selectMode2Queue,
  selectMode3Queue,
} from './engine/scheduler';
import {
  applyMode1Outcome,
  applyMode2Outcome,
  applyMode3Outcome,
  applySessionCompletion,
  createEmptySaveData,
  loadPlayerSave,
  savePlayerSave,
} from './engine/storage';
import {
  ContextSentence,
  GameMode,
  KanjiEntry,
  PlayerSaveData,
  RoundResultItem,
  StageNumber,
} from './types/kanji';
import { KanjiCodexModal } from './components/KanjiCodexModal';
import { Mode1Arena } from './components/Mode1Arena';
import { Mode2Arena } from './components/Mode2Arena';
import { Mode3Arena } from './components/Mode3Arena';
import { RoundSummary } from './components/RoundSummary';
import { StageHub } from './components/StageHub';

type ActiveScreen =
  | { view: 'hub' }
  | { view: 'mode1'; stage: StageNumber; queue: KanjiEntry[]; roundCount: number }
  | {
      view: 'mode2' | 'mode2_5';
      stage: StageNumber;
      queue: Array<{ kanji: KanjiEntry; sentence: ContextSentence }>;
      roundCount: number;
    }
  | { view: 'mode3'; stage: StageNumber; queue: KanjiEntry[]; roundCount: number }
  | {
      view: 'summary';
      stage: StageNumber;
      mode: GameMode;
      results: RoundResultItem[];
      roundCount: number;
    };

export default function App() {
  const [save, setSave] = useState<PlayerSaveData>(() => loadPlayerSave());
  const [selectedStage, setSelectedStage] = useState<StageNumber>(() => loadPlayerSave().lastPlayedStage);
  const [screen, setScreen] = useState<ActiveScreen>({ view: 'hub' });
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexChar, setCodexChar] = useState<string | null>(null);

  // Persist locally on every save update
  useEffect(() => {
    savePlayerSave(save);
  }, [save]);

  // Mirror state for accessibility & automated checks
  useEffect(() => {
    if (screen.view === 'hub') {
      document.body.dataset.state = 'title';
    } else if (screen.view === 'summary') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen.view]);

  const startMode = useCallback(
    (stage: StageNumber, mode: GameMode, roundCount: number) => {
      const stageKanji = KANJI_BY_STAGE[stage];
      setSelectedStage(stage);

      if (mode === 'mode1') {
        const queue = selectMode1RoundQueue(stageKanji, save.progress, roundCount);
        setScreen({ view: 'mode1', stage, queue, roundCount });
        return;
      }

      if (mode === 'mode2' || mode === 'mode2_5') {
        const queue = selectMode2Queue(stageKanji, save.progress, roundCount);
        if (queue.length === 0) return;
        setScreen({ view: mode, stage, queue, roundCount });
        return;
      }

      if (mode === 'mode3') {
        const queue = selectMode3Queue(stageKanji, save.progress, Math.max(1, roundCount));
        if (queue.length === 0) return;
        setScreen({ view: 'mode3', stage, queue, roundCount });
      }
    },
    [save.progress]
  );

  // Support ?autostart=1 to jump straight into Stage 1 Mode 1 gameplay
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const st: StageNumber = 1;
      const queue = selectMode1RoundQueue(
        KANJI_BY_STAGE[st],
        save.progress,
        STAGE_METADATA[st].defaultRounds
      );
      setScreen({
        view: 'mode1',
        stage: st,
        queue,
        roundCount: STAGE_METADATA[st].defaultRounds,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enter key on hub starts Mode 1 for selected stage
  useEffect(() => {
    if (screen.view !== 'hub' || codexOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        startMode(selectedStage, 'mode1', STAGE_METADATA[selectedStage].defaultRounds);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen.view, codexOpen, selectedStage, startMode]);

  const handleMode1Answer = useCallback(
    (params: {
      char: string;
      score: number;
      wrongAttempts: number;
      hintsUsed: number;
      skipped: boolean;
    }) => {
      setSave((prev) => applyMode1Outcome(prev, params));
    },
    []
  );

  const handleMode2Answer = useCallback(
    (params: { char: string; sentenceId: string; score: number; skipped: boolean }) => {
      setSave((prev) => applyMode2Outcome(prev, params));
    },
    []
  );

  const handleMode3Mastery = useCallback(
    (params: { char: string; score: number; masteryEarned: boolean }) => {
      setSave((prev) => applyMode3Outcome(prev, params));
    },
    []
  );

  const handleFinishSession = useCallback(
    (stage: StageNumber, mode: GameMode, roundCount: number, results: RoundResultItem[]) => {
      const totalPoints = results.reduce((s, r) => s + r.score, 0);
      const averageScore = results.length > 0 ? Math.round(totalPoints / results.length) : 0;
      const perfectCount = results.filter((r) => r.score >= 95).length;

      setSave((prev) =>
        applySessionCompletion(prev, {
          stage,
          mode,
          rounds: results.length,
          averageScore,
          perfectCount,
          totalPoints,
        })
      );

      setScreen({ view: 'summary', stage, mode, results, roundCount });
    },
    []
  );

  const handleExportSave = () => {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kurogane-kanji-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSave = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PlayerSaveData>;
      if (!parsed || typeof parsed !== 'object' || !parsed.progress) return false;
      const merged: PlayerSaveData = {
        version: 1,
        progress: parsed.progress,
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        totalSessionsCompleted:
          typeof parsed.totalSessionsCompleted === 'number' ? parsed.totalSessionsCompleted : 0,
        lastPlayedStage:
          parsed.lastPlayedStage === 1 ||
          parsed.lastPlayedStage === 2 ||
          parsed.lastPlayedStage === 3 ||
          parsed.lastPlayedStage === 4
            ? parsed.lastPlayedStage
            : 1,
      };
      setSave(merged);
      return true;
    } catch {
      return false;
    }
  };

  const handleResetProgress = () => {
    const empty = createEmptySaveData();
    setSave(empty);
    savePlayerSave(empty);
  };

  return (
    <div className="metallic-canvas min-h-screen text-[#e8ecf2]">
      <main className="relative z-10 min-h-screen">
        {screen.view === 'hub' && (
          <StageHub
            save={save}
            selectedStage={selectedStage}
            onSelectStage={setSelectedStage}
            onStartMode={startMode}
            onOpenCodex={() => {
              setCodexChar(null);
              setCodexOpen(true);
            }}
            onExportSave={handleExportSave}
            onImportSave={handleImportSave}
            onResetProgress={handleResetProgress}
          />
        )}

        {screen.view === 'mode1' && (
          <Mode1Arena
            stage={screen.stage}
            queue={screen.queue}
            onRecordAnswer={handleMode1Answer}
            onFinishSession={(results) =>
              handleFinishSession(screen.stage, 'mode1', screen.roundCount, results)
            }
            onExitToMenu={() => setScreen({ view: 'hub' })}
          />
        )}

        {(screen.view === 'mode2' || screen.view === 'mode2_5') && (
          <Mode2Arena
            stage={screen.stage}
            variant={screen.view}
            queue={screen.queue}
            progressMap={save.progress}
            onRecordAnswer={handleMode2Answer}
            onFinishSession={(results) =>
              handleFinishSession(screen.stage, screen.view, screen.roundCount, results)
            }
            onExitToMenu={() => setScreen({ view: 'hub' })}
          />
        )}

        {screen.view === 'mode3' && (
          <Mode3Arena
            stage={screen.stage}
            queue={screen.queue}
            onRecordMastery={handleMode3Mastery}
            onFinishSession={(results) =>
              handleFinishSession(screen.stage, 'mode3', screen.roundCount, results)
            }
            onExitToMenu={() => setScreen({ view: 'hub' })}
          />
        )}

        {screen.view === 'summary' && (
          <RoundSummary
            stage={screen.stage}
            mode={screen.mode}
            results={screen.results}
            progressMap={save.progress}
            onPlayAgain={() => startMode(screen.stage, screen.mode, screen.roundCount)}
            onReturnToMenu={() => setScreen({ view: 'hub' })}
            onInspectKanji={(char) => {
              setCodexChar(char);
              setCodexOpen(true);
            }}
          />
        )}
      </main>

      {codexOpen && (
        <KanjiCodexModal
          progressMap={save.progress}
          initialSelectedChar={codexChar}
          onClose={() => setCodexOpen(false)}
        />
      )}
    </div>
  );
}
