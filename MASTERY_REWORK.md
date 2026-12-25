# Kurogane Kanji · Mastery progression rework

**Experimental copy · `codex-exp` · 24 December 2026**  
This describes the working tree based on `0ed59a`. The rework has not been committed, pushed or deployed.

## What players will notice

XP raises the account level every 2,000 points. The level starts at 1 and has no fixed ceiling. The previous ladder gave out its highest title at 60,000 XP. A fresh player who earns that much now reaches Level 31 and keeps the rank they have actually claimed.

On the Noir dashboard, use **Train with Ai.ri** for a short session or **Rank journal** to inspect requirements, select rewards and replay a promotion. The main button changes to **Enter Kiwami**, **Begin trial** or **Claim rank** when appropriate. The game waits for the player to accept a promotion. There is no mid-card rank popup, daily XP cap, required streak or rank demotion.

For example, a player who solves the meaning of 駅 and then recognizes えき unaided has paired both answers. After at least 18 hours away from 駅, a clean answer on either facet verifies the character. Repeated answers that afternoon still count as practice. They cannot add another verified kanji.

## 1. Levels, ranks and perks

Each row gives the **cumulative** requirements to enter that rank. Rank II requires a completed session with at least one round and positive total points. A dash means there is no separate requirement. The trial column shows correct answers required out of cards drawn.

| Rank | Title | Japanese | Verified | Production | Context | 7 days | 30 days | Seals | Trial |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| I | First Spark | 火花 | — | — | — | — | — | — | — |
| II | Blue Flame | 青い炎 | — | — | — | — | — | — | — |
| III | Crimson Lotus | 紅蓮 | 10 | — | — | — | — | — | — |
| IV | Tempered Steel | 鍛鋼 | 30 | — | — | — | — | — | 4/5 |
| V | Silver Blade | 銀の刃 | 60 | 10 | — | — | — | — | — |
| VI | Peerless Sword | 天下無双の刀 | 89 | 15 | 20 | — | — | — | — |
| VII | Crescent Moon | 三日月 | 178 | 20 | 50 | 25 | — | — | 6/7 |
| VIII | Midnight Sun | 白夜 | 267 | 45 | 80 | 80 | — | — | — |
| IX | Starfall | 流星 | 356 | 75 | 125 | 150 | — | — | — |
| X | Daybreak | 暁 | 534 | 125 | 200 | 225 | — | 10 | 8/9 |
| XI | Solar Crown | 日輪 | 890 | 225 | 320 | 400 | 100 | 35 | — |
| XII | Eternal Kurogane | 久遠の黒鉄 | 1,424 | 400 | 600 | 800 | 356 | 100 | 10/12 |

The figures 89 and 356 correspond to an Act and a stage. Players may combine stages, including Frontier. Clearing Rank XII leaves separate completion goals for the 2,136 Jōyō and 91 Frontier characters. The rank bar averages each current requirement's completion fraction, capped at one per goal. At 100%, a required trial or the claim itself can still be pending.

**XP perks.** Global bonuses from I through XII are 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 42 and 50 percent. The highest earned bonus for the current activity adds to the global percentage. Changing the equipped crest retains the perks.

| Rank | Specialty unlocked or improved |
| --- | --- |
| III | Mode 2.5 +10% |
| IV | Golden Forge +15% |
| V | Mode 1 +10% |
| VI | Mode 2 +15% |
| VII | Specialized Rescue +20% |
| VIII | Golden Forge increases to +20% |
| IX | Modes 2 and 2.5 increase to +18% each |
| X | Mode 3 +25% |

Fude receives the global bonus independently of Forge. General round summaries use the XP credited since the session began, including writing, Forge and applicable multipliers. The per-card score is labeled in points. Zero XP stays zero. Mode 2 and 2.5 show account level changes separately from the mastery rank. The two protected classic hub files were left untouched and still show their archived XP ladder.

## 2. What the game records

- **Verification** requires a correct meaning and reading on independent first attempts. A third qualifying retrieval must occur at least 18 hours after the most recent recorded encounter with that character. Hints, misses, partial solves and Study First requeues cannot certify it. Recorded practice restarts the interval without erasing earned evidence.
- **Longer recall** counts successful retrievals at least 7 or 30 days after the original verification, with the same 18-hour gap. A qualifying 30-day recall can also satisfy the 7-day check.
- **Production** counts distinct characters with a qualifying Forge submission, a passed Type-Bar test with typed input, or flawless blind writing. Fuzzy Forge matches and guided tracing do not qualify.
- **Context** counts distinct characters solved on the first attempt in Mode 2 without a hint or romaji, or in Mode 2.5 without a hint. Different words featuring one character cannot multiply its contribution to the same count.
- **Kiwami** uses actual mastered flags. Mode 3 still requires three correct Mode 1 answers averaging at least 85, two correct Mode 2 answers averaging at least 80 and two distinct solved sentence IDs. The seal requires 85 points.
- **Recovery** records an unaided retrieval after an earlier miss. It contributes to an optional title. Neither failure nor Iron Crucible participation is required for account promotion.

These measures are independent. For example, a character may count toward production before verification. The existing learning formulas, Aura tier formulas, Lumen economy and Kiwami scoring remain in place.

## 3. Training and trials

Ai.ri plans up to six distinct exercises for ordinary training. She prioritizes due reviews, missing requirements, weak readings and prior mistakes. The planner considers the selected stage and can draw from the wider catalog. If a required Kiwami seal is available, the button opens a real Mode 3 trial. Otherwise the planner can prepare missing prerequisites.

Meaning and reading exercises use the existing question builders. Context exercises use sentence blanks. Typed production uses the Forge evaluator. Answers update normal progress, XP and Aura state. Mixed practice currently appears under Mode 1 in session history.

Major promotions draw distinct verified characters. Rank IV tests meanings and readings. Ranks VII, X and XII also include context and typed production. The pass mark is 80% rounded up. **Rehearse trial** records practice without granting a pass. After a failed trial, missed characters receive priority. A passed trial survives a reload before claiming. Repeated claims cannot duplicate a rank.

## 4. Ai.ri, Aura and rewards

- Ai.ri uses the chosen outfit, prior encounters, missed readings, elapsed time and actual answers for offline coaching. The new flow requires no live Gemini request.
- Aura telemetry supplies estimated recall strength and lapse signals to training. A tier increase appears after the exercise. The player can select an active Aura as their signature. Estimated knowledge and Aura tiers alone cannot award a rank.
- A ceremony transitions from the previous crest to the next. Major trials add a radial light effect and distinct Ai.ri reactions. The journal stores the rank, date, featured character, Aura tiers, signature and Ai.ri line for replay when available. The final memory can draw on the earliest recorded character, a recovery, the first recorded seal and the strongest current Aura card.
- Equippable titles include **Jōyō archivist** for all official characters, **Frontier explorer** for all Frontier characters, **Second wind** for 25 recoveries, **Crucible survivor** for one survival clear, **Wordsmith** for 50 productions, **Keeper of time** for 30 month-later recalls, **Kiwami adept** for 10 seals and **Ink master** for 10 Sumi holders.
- The dashboard, journal and eligible session summaries expose the new controls. Specialized Rescue stays clear of the companion panel. The new crest and memory transitions respect reduced-motion preferences.

## 5. Saves and migration

Older saves keep XP, existing kanji progress, mastered flags and the previous XP title as a legacy crest. The higher of legacy and certified ranks determines available XP perks. The new verified ladder starts at First Spark because the older rolling history cannot establish every independent response. A player can re-equip the legacy crest after a new promotion.

The optional `career` record has its own schema version, currently 1. It stores per-character evidence, current and legacy rank, trial state, retry characters, cosmetics and up to 11 promotion memories. The enclosing save stays at version 5.

At 300 tracked characters the local save encoder starts packing repeated field names and omitting default values. JSON exports keep their expanded format. An on-screen warning offers **Export save** if browser storage fails. Export before switching to an older build, which may not understand packed progress. Keep the original save separate from test runs.

## Implementation map

All paths below are relative to the repository root. The rework touches 21 source files.

| Files | Responsibility |
| --- | --- |
| `src/engine/masteryCareer.ts` (new) | Evidence, migration, levels, requirements, trial records and claims |
| `src/engine/promotionTraining.ts` (new) | Training selection, exercise builders, scoring, coaching and promotion memories |
| `src/engine/masteryXp.ts`, `src/engine/masteryRanks.ts` | Archived and new names, crests, perks, progress and shared Aura telemetry |
| `src/engine/storage.ts`, `src/types/kanji.ts` | Outcome tracking, save structure, local encoding and restoration |
| `src/App.tsx` | Session XP reconciliation, navigation, claim and replay handling, storage warning |
| `src/components/ui/PromotionStudio.tsx`, `src/components/ui/promotion.css` (new) | Dashboard, training cards, trials, journal, equipment, responsive styles and motion |
| `src/components/ui/Profile2TelemetryStrip.tsx`, `src/components/ui/TelemetryCommandModal.tsx` | Rank progress, perks, goals, level and trial status |
| `src/components/ui/RankUpCelebrationOverlay.tsx` | Crest transition, promotion card and Ai.ri memory |
| `src/components/Mode1Arena.tsx` | Study First evidence exclusion |
| `src/components/Mode2Workspace.tsx`, `src/components/Mode25IntegratedPanel.tsx` | Account levels, rank state and access from both session reports |
| `src/components/RoundSummary.tsx` | Credited XP, points, level progress and training access |
| `src/components/skins/OgProfile2Hub.tsx`, `src/components/skins/OgProfile3Hub.tsx`, `src/components/ReflectStageHub.tsx`, `src/components/StageHub.tsx` | New progression displays and shared telemetry |
| `src/engine/engine.test.ts` | Eight additional regression tests, bringing the suite from 35 to 43 |

## Verification and remaining checks

Run from the experimental workspace in PowerShell.

```powershell
npm.cmd run lint
npx.cmd tsx --test src/engine/engine.test.ts
npm.cmd run build
```

The implementation passed type checking, all 43 tests and the production build. Vite reported its existing configuration-loader and bundle-size warnings. The added tests cover migration, spacing, claims, trial persistence, scheduling, independent evidence, perks and save round trips.

Additional in-memory checks generated four exercise types across all 2,227 characters and rendered the app, dashboard and promotion components. These checks establish structural validity. They do not certify every Japanese gloss or the appearance of the interactive layout.

| Illustrative stress run | Simulated day reaching XII | Training cards | Simulated Kiwami seals |
| --- | ---: | ---: | ---: |
| Perfect training answers | 118 | 6,453 | 100 |
| 20% chance of a miss per training answer | 197 | 11,184 | 100 |

Each run allowed up to ten sessions per simulated day. The script supplied successful Mode 3 outcomes when eligible and reloaded synthetic saves. These are examples, not estimates for a particular learner. The perfect run's packed save measured about 1.03 million characters versus 4.77 million in expanded form.

### Ranking playtest results

Browser permissions worked on retry. The first training run scored 4/6 for 296 XP. Ai.ri identified 二 and 四 and both returned first. After claiming Blue Flame and equipping Aurora, replay preserved the original Starlight memory and XP across reload.

Separate synthetic saves supplied elapsed review time and higher-rank prerequisites. A delayed 十 review completed the tenth verification and crossed level 2. All four major trials passed through the UI. Rank IV failed at 0/5, returned the same five cards and passed at 4/5. The claim survived reload. VII scored 6/7, X scored 9/9 and XII scored 12/12. Daybreak persisted at 3,045 XP and the final rank at 3,755 XP. All twelve previews ran. Major ranks showed extra ring effects. At 390 × 844 the Rank IV ceremony required scrolling.

The highest priority is reviewing trial sentences and English glosses. One dusk scene asked learners to notice 早朝, and 行列 had a scene-specific translation in an unrelated sentence. Other findings include beginner guidance at XII, unclear distinctions between equipped and remembered Auras, inconsistent counts of 13 types and 17 paths, and a Rank I to I preview. Long-term pacing, reduced motion and the full cross-mode checklist below still need separate verification.

### Repeating the browser checks

The normal preview is [localhost on port 3001](http://localhost:3001/). The [isolated test origin](http://127.0.0.1:3001/) uses separate browser storage on the same server. Confirm the test origin has no personal progress before answering cards.

1. In the desktop app, open **Settings → Browser → Agent permissions**. Review the exact test origin and allow **Browse** when prompted. Keep download and upload settings unchanged. See [OpenAI browser settings](https://learn.chatgpt.com/docs/reference/settings).
2. If the current chat retains a denial, keep it and try the same test origin in a new chat. See [OpenAI’s troubleshooting guidance](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app).
3. If the preview server needs starting, run the following from the experimental copy only.

```powershell
$env:PORT=3001
npm.cmd run dev
```

4. Complete a scored training session, claim Blue Flame, reload and check the journal. Replay the ceremony and verify that XP, rank and history stay unchanged.
5. On a disposable advanced save, rehearse a trial, fail one, confirm missed characters return, then pass and reload before claiming. Verify the recorded Aura card and equipped crest after another reload.
6. Verify Mode 1, Mode 2, Mode 2.5 and Kiwami summaries, the Fude payout and the unobstructed Rescue scene. Check small screens, keyboard navigation, light and dark themes and reduced motion. Avoid live Gemini controls during automated QA.
