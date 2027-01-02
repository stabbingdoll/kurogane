# Kurogane codebase map

A task-oriented index of the active app. Open the row for the feature you are changing, then follow its imports and relevant tests. Paths are relative to the repository. This is a navigation reference; product direction and project conventions remain in AGENTS.md.

## Quick orientation

- App entry and screen routing: `src/main.tsx`, `src/App.tsx`. Main hub: `src/components/StageHub.tsx`, `src/components/ReflectStageHub.tsx`, `src/components/skins/`.
- Frontend: `src/components/` (UI), `src/engine/` (logic and learning state), `src/data/` (authored content), `src/types/` (contracts), `src/utils/` (common helpers).
- Local backend: `server.ts` (Express API + Vite), `src/server/` (speech and R2 helpers). Build: `vite.config.ts`, `package.json`.
- Player data lives in IndexedDB with a local fallback and portable archives. Curriculum catalogs are mostly separate TypeScript data modules, not player database records.
- Active identity: AI.RI. Mode 2/2.5 and prototype character worlds are legacy compatibility paths, not active curriculum.

## Feature entry points

| Task | Start with | Follow into |
|---|---|---|
| Rescue Workshop layout and recipe controls | `src/components/RescueSentenceWorkshop.tsx`, `src/components/rescueWorkshop.css`, `src/components/RescueRadialDifficultyDial.tsx` | `src/types/rescueWorkshop.ts`, `src/components/RescueLexicon.tsx`, `src/components/RescueDictionaryDrawer.tsx` |
| Rescue Gemini prompts, difficulty, length, reading | `src/engine/rescueDifficulty.ts` (getRescueRecipeGuidance), `src/types/rescueWorkshop.ts` (level descriptions) | `server.ts` (/api/rescue/workshop-generate, workshop-refine, transfer-generate), `src/engine/rescueWorkshopEngine.ts` |
| Rescue saved sentences, edits, feedback | `src/engine/rescueCollectionEngine.ts` (saveRescueSentenceVariant, updateRescueSentenceFeedback, summarizeFeedbackForGemini) | `src/components/RescueSentenceWorkshop.tsx`, `src/types/rescueWorkshop.ts`, `src/engine/storage.ts`, `src/engine/profileMerge.ts` |
| Rescue queue and eligibility | `src/engine/specializedSmartEngine.ts` (collectUnifiedRescueCandidates, getRescueCandidateReasons) | `src/engine/rescueCollectionEngine.ts`, `src/App.tsx`, `src/components/SpecializedLessonArena.tsx` |
| Rescue exercise deck, practice and Blitz | `src/components/RescueExerciseDeck.tsx`, `src/engine/rescueDeck.ts` (planRescueDeck, confirmRescueLaunch) | `src/components/RescuePracticeStage.tsx`, `src/components/SpecializedLessonArena.tsx`, `src/components/RescueSprintTile.tsx`, `src/engine/rescueAttempt.ts`, `src/engine/specializedSmartEngine.ts` |
| Living Japanese lessons and route progression | `src/components/LivingJapanese.tsx`, `src/data/livingPlans.ts` (allRoutes) | `src/data/livingWorlds.ts`, `src/data/livingExpansions.ts`, `src/data/livingUpperRoutes.ts`, `src/data/livingRouteContext2.ts`, `src/engine/livingJapanese.ts` |
| Living sense-level vocabulary and contextual checks | `src/components/LivingSenseStudio.tsx`, `src/data/livingSenseLexicon.ts`, `src/engine/livingSenseEngine.ts` (searchSenseLexicon, buildSenseCheckQuestion) | `src/components/LivingIndex.tsx`, `src/engine/livingJapanese.ts` (recordSenseCheck, restoreLiving), `src/engine/lexiconInspector.ts`, `src/components/ui/LexiconWordPopover.tsx` |
| Living Grammar Lab, conjugation, sentence building | `src/components/LivingGrammarStudio.tsx`, `src/components/LivingConjugationForge.tsx`, `src/data/livingGrammarData.ts`, `src/data/livingConjugationCurriculum.ts`, `src/components/KumiWordBuilder.tsx` | `src/engine/japaneseConjugator.ts`, `src/engine/livingConjugationForge.ts`, `src/components/LivingParticleVerbTrainer.tsx`, `src/engine/livingBuildDrills.ts`, `src/engine/kumiClassifier.ts`, `src/components/LivingSkillGraph.tsx` |
| Living listening, adaptation, reply, transfer and grading | `src/components/LivingJapanese.tsx`, `src/engine/livingSmartGrader.ts` | `src/engine/livingAiriDirector.ts`, `src/data/livingPlans.ts`, `src/data/livingRouteContext2.ts`, `src/engine/livingJapanese.ts`, `server.ts` (/api/living/evaluate) |
| Living immersion, reading and word discovery | `src/components/LivingImmersionFeed.tsx`, `src/components/LivingImmersionReader.tsx`, `src/data/livingImmersionData.ts`, `src/data/livingImmersionExpansion.ts`, `src/data/livingImmersionQuestionUpgrades.ts`, `src/data/livingImmersionAcademy/` | `src/engine/livingImmersion.ts`, `src/engine/livingBridge.ts`, `src/engine/fieldArchiveEngine.ts` |
| Field Archive and custom words | `src/components/FieldArchiveStudio.tsx`, `src/engine/fieldArchiveEngine.ts` | `src/components/FieldArchiveLaunch.tsx`, `src/engine/lexiconInspector.ts`, `server.ts` (/api/field-archive/enrich) |
| Kanji Forge (Mode 1), Discovery, Hiragana/Katakana, Typing Bar 2.0, Session-Only Lumen & Supernova | `src/components/Mode1Arena.tsx`, `src/components/Mode1KanaPanel.tsx`, `src/engine/mode1KanaEngine.ts`, `src/data/kanaCurriculum.ts`, `src/engine/universalLumenEngine.ts` (SessionLumenBank), `src/components/ui/LumenSupernovaOverlay.ts`, `src/engine/kanjiNuanceEngine.ts`, `src/engine/nuanceGeminiEngine.ts`, `src/engine/mode1ActiveRecall.ts`, `src/engine/lumenStakesEngine.ts`, `src/engine/mode1SmartEngine.ts` | `src/data/kanjiReadingCoverage.ts`, `src/components/GoldenTypingBar.tsx`, `src/engine/typingForge.ts`, `src/engine/airi/airiTacticalEconomy.ts`, `src/components/ui/LumenIcon.tsx`, `src/components/ui/UniversalLumenShopBar.tsx`, `src/engine/lumenAlchemySeal.ts`, `src/components/ui/lumenAlchemyShader.ts`, `src/engine/scheduler.ts`, `src/engine/storage.ts` |
| Extracted Standalone Practice Arenas (Conjugation, Sentence Forge, Particles, Sense & Nuance) | `src/components/ConjugationArena.tsx`, `src/components/SentenceForgeArena.tsx`, `src/components/ParticleGrammarArena.tsx`, `src/components/SenseNuanceArena.tsx`, `src/components/ui/PracticeSessionShell.tsx` | `src/engine/japaneseConjugator.ts`, `src/engine/livingConjugationForge.ts`, `src/engine/livingSenseEngine.ts`, `src/engine/livingJapanese.ts` (recordGrammarPractice, recordConjugationForgeOutcome, recordSenseCheck, canonical classifiers), `src/engine/universalLumenEngine.ts`, `src/components/ui/UniversalLumenShopBar.tsx` |
| Talking with AI.RI (Free & Goal Gemini conversations + transcript-grounded teacher reports) | `src/components/TalkingWithAiriArena.tsx`, `src/engine/airiChatEngine.ts` | `server.ts` (/api/airi/chat-turn, /api/airi/chat-analyze), `src/engine/universalLumenEngine.ts`, `src/engine/storage.ts`, `src/engine/profileMerge.ts` |
| Mode 3 Kiwami and Mode 4 Fude handwriting (Fude-native recognizer, Custom Kanji Picker & Saved Hints) | `src/components/Mode3Arena.tsx`, `src/components/FudeDojoArena.tsx`, `src/components/StrokePracticePad.tsx`, `src/engine/fudeNativeRecognizer.ts`, `src/engine/fudeSavedHints.ts` | `src/engine/scoring.ts`, `src/engine/fudeDojoEngine.ts`, `src/engine/kanjiStrokeEngine.ts`, `src/engine/fudePronunciationDrill.ts`, `src/engine/nuanceGeminiEngine.ts`, `src/engine/storage.ts` |
| Auras (individually paced Aura 3.0), Superimposer, memory and adaptive scheduling | `src/engine/aura2Engine.ts`, `src/engine/aura3Evidence.ts`, `src/engine/globalAuraConfigStore.ts`, `src/components/ui/AuraEvolutionCard.tsx`, `src/components/ui/SolarisMockSandbox.tsx` | `src/engine/fsrs45.ts`, `src/engine/retrieval.ts`, `src/engine/viterbiCognitiveEngine.ts`, `src/engine/kanjiFacetTracker.ts`, `src/engine/scheduler.ts`, `src/components/KanjiAuraFrame.tsx`, `src/components/AuraShowcaseModal.tsx` |
| AI.RI persona, hints, Q&A and intelligence | `src/components/ui/AiriCompanion.tsx`, `src/engine/airiFormula.ts`, `src/engine/airi/airiAgentEngine.ts` | `src/engine/airi/airiGroundTruthContext.ts`, `src/engine/airi/airiVoiceValidator.ts`, `src/engine/airi/airiMemoryProfile.ts`, `src/engine/airi/airiModelRouter.ts`, `server.ts` (/api/airi/respond, hint, ask) |
| Voice / VoiSona Ui / tap-to-speak | `src/utils/japaneseSpeech.ts`, `src/server/jpTtsServer.ts` | `src/engine/voisonaPresets.ts`, `src/engine/airiVoiceDirector.ts`, `src/engine/rescueSpeech.ts`, `src/components/ui/VoiceCastToggle.tsx`, `src/components/ui/VoiSonaPresetStudioModal.tsx`, `server.ts` (/api/tts/ja, status, voisona/presets) |
| Observatory analytics, graphs & AI.RI Weekly Learning Report | `src/components/observatory/ObservatoryStudio.tsx`, `src/components/observatory/AiriWeeklyReportModal.tsx`, `src/engine/weeklyReportEngine.ts`, `src/engine/observatoryAnalytics.ts` | `src/components/observatory/ObservatoryStudiosAtoD.tsx`, `src/components/observatory/ObservatoryStudiosEtoH.tsx`, `src/components/observatory/ObservatoryCharts.tsx`, `src/engine/observatoryQueries.ts`, `src/engine/airiAnalystEngine.ts` |
| Daily/Weekly EXP meter, 2D hourly heatmap, main-page Activity Feed & 12-Arena Hub | `src/components/skins/OgProfile2Hub.tsx`, `src/components/observatory/ObservatoryLaunchCard.tsx`, `src/components/observatory/HourlyStudyHeatmap.tsx`, `src/components/ui/ArenaShowcaseCard.tsx`, `src/components/ui/arenaShowcaseCard.css` | `src/engine/hourlyHeatmapEngine.ts`, `src/engine/hubArenaIntelligence.ts`, `src/engine/ritualEngine.ts`, `src/engine/learningLedger.ts`, `src/engine/portfolioEngine.ts`, `src/components/observatory/ObservatoryStudio.tsx` |
| Profile storage, backups, recovery, merge | `src/engine/storage.ts`, `src/engine/liveSave.ts`, `src/engine/lifelongIdb.ts`, `src/engine/profileArchive.ts`, `src/engine/profileMerge.ts` | `src/types/kanji.ts`, `src/types/lifelongProfile.ts`, `src/engine/hlcClock.ts`, `src/components/ui/ProfileVaultModal.tsx` |
| Learning evidence and data attribution | `src/engine/learningLedger.ts`, `src/engine/skillUriRegistry.ts`, `src/engine/storage.ts` | `src/types/lifelongProfile.ts`, `src/engine/liveSave.ts`, `src/engine/profileMerge.ts`, `src/engine/observatoryQueries.ts` |
| Back, exit confirmation, game navigation | `src/App.tsx`, `src/engine/exerciseNavigation.ts`, `src/components/ui/LeaveExerciseDialog.tsx` | Relevant exercise screen |
| Feedback Studio / QuickNote | `src/components/ui/FeedbackStudioModal.tsx`, `src/engine/feedbackStudio.ts`, `src/components/ui/QuickNoteOverlay.tsx`, `src/engine/quickNoteStore.ts` | Rescue sentence-specific feedback has its own collection engine (see above). |
| Visual styling and shared UI | `src/index.css`, `src/components/ui/TierBadge.tsx`, `src/components/ui/tierBadge.css`, `src/components/ui/livingUiPrimitives.css`, `src/components/ui/ProgressiveFluxBar.tsx`, `src/components/ui/FluxVolumeSlider.tsx`, `src/components/ui/StageCompletionFlux.tsx` | `src/components/ui/SpotlightGlowCard.tsx`, `src/components/ui/GlassFolderCard.tsx`, `src/engine/colorMode.ts`, `src/engine/uiSkin.ts`, feature CSS |

## Content navigation

| Content | Entry point |
|---|---|
| Kanji catalog and stage assignment | `src/data/kanjiCatalog.ts`, `src/data/joyoStagePlacement.ts`; stage and raw catalog files in `src/data/`. |
| Hiragana & Katakana curriculum (Mode 1 Kana tracks) | `src/data/kanaCurriculum.ts` (104 Hiragana, 118 Katakana, visual-twin confusers, 24 sentence challenges). |
| General vocabulary index | `src/data/lexiconIndex.ts` aggregates lexicon packs in `src/data/lexicon*.ts`. |
| Living vocabulary and nuance | `src/data/livingSenseLexicon.ts`, `src/data/livingUsageExpansion.ts`, `src/data/livingPlans.ts`. |
| Living lesson-specific context | `src/data/livingRouteContext2.ts` keyed by route ID; lesson definitions in `src/data/livingPlans.ts` and expansion files. |
| Grammar/inflections | `src/data/livingGrammarData.ts`. |
| Reading/immersion content | `src/data/livingImmersionData.ts`, `src/data/livingImmersionExpansion.ts`. |
| Rescue authored/older sentence content | `src/data/rescueCuratedSentences.ts`, `src/engine/rescueSentenceEngine.ts`; current player-generated collection in `src/engine/rescueCollectionEngine.ts`. |
| Legacy Mode 2/worlds | `src/components/Mode2Workspace.tsx`, `src/data/characterWorlds/`, `src/data/betaMode2Mock.ts`, legacy mode engines. Historical compatibility. |

## Cross-cutting call paths

- **Generated Rescue sentence:** Workshop UI → generateWorkshopSentences/refineWorkshopSentence in rescueWorkshopEngine → Express workshop endpoint → getRescueRecipeGuidance and selected difficulty description → returned sentence → rescueCollectionEngine → player save. Refine and transfer use separate API handlers.
- **Exercise completion:** arena/lesson component → relevant outcome function in feature engine or storage → ledger drafts → App/LiveSaveWriter → commitSaveMutation + LifelongVault → Observatory snapshot. Raw evidence and progress are related but different records.
- **Learning profile compatibility:** restore/normalize in storage and feature engine → archive construction/validation in profileArchive → multi-profile convergence in profileMerge → vault persistence in lifelongIdb. Each feature field can need handling in more than one path.
- **AI.RI voice:** UI or feature engine → japaneseSpeech → /api/tts/ja → jpTtsServer and local VoiSona presets/cache (fallbacks exist).
- **Living sense check:** LivingSenseStudio → buildSenseCheckQuestion → recordSenseCheck → learnedSenses and ledger draft → C4 sense bands in Observatory. Regular lesson records use livingJapanese as well.

## Backend routes to search in server.ts

| Area | Literal route |
|---|---|
| Companion | /api/airi/status, /api/airi/respond, /api/airi/hint, /api/airi/ask, /api/airi/nuance, /api/airi/chat-turn, /api/airi/chat-analyze |
| Rescue | /api/rescue/workshop-generate, /api/rescue/workshop-refine, /api/rescue/transfer-generate; older /api/rescue/generate-sentences |
| Living | /api/living/evaluate |
| Archive | /api/field-archive/enrich |
| Observatory | /api/observatory/analyze |
| Speech | /api/tts/status, /api/tts/ja, /api/tts/voisona/presets, /api/tts/voisona/presets/reset |
| R2 asset utilities | /api/r2/status, /api/r2/manifest, /api/r2/scene/:characterId/:fileName, /api/r2/list, /api/r2/upload-local, /api/r2/rename, /api/r2/rebuild-manifest, /api/r2/upload-chibis |

## Testing shortcuts

- Main engine regression suite: `src/engine/engine.test.ts` (search test titles for the feature).
- Unified cross-platform preflight (all 14 `src/**/*.test.ts` suites + `tsc --noEmit` + `vite build`): `npm run verify` (`scripts/verify-preflight.mjs`).
- Focused suites: `src/engine/hubMoonshot.test.ts`, `src/engine/jan1BigUpdate.test.ts`, `src/engine/improvements2027.test.ts`, `src/engine/betterment2.test.ts`, `src/engine/integralPlaytestUpdate.test.ts`, `src/engine/aura3.test.ts`, `src/engine/conjugationForge.test.ts`, `src/engine/advancedImmersion.test.ts`, `src/engine/lumenAlchemySeal.test.ts`, `src/engine/rescueDeck.test.ts`, `src/engine/rescueDifficulty.test.ts`, `src/engine/exerciseNavigation.test.ts`, `src/engine/stageFlux.test.ts`.
- Windows PowerShell: `npm.cmd run lint`, `npm.cmd run build`, `npx.cmd --no-install tsx --test src/engine/engine.test.ts`.
- A focused example: `npx.cmd --no-install tsx --test src/engine/rescueDifficulty.test.ts`. Existing project verification and quota conventions are described in AGENTS.md.
- Main local UI: localhost:3000. Separate QA origin may use port 3001.

Historical implementation notes in root Markdown and scratch reports can explain past decisions, but the current source is the navigation ground truth.
