# Kurogane · Living Japanese implementation review

**Experimental branch** `codex-exp`

**Preview** [Open Kurogane](http://localhost:3001/) → Profile 2 (Noir) → Living Japanese

**Delivery** Learning integrity changes and the Making Plans practice route from the [revised roadmap](JAPANESE_PROFICIENCY_ROADMAP.md).

## What the learner can do

Start with 今、駅にいる。 Tap the words in order, explore how 駅 and に work together, listen to a different location, then write back to a friend. In a later task the learner reads a notice about a changed meeting point and sends the new place and time to someone else. The last lessons switch to polite commitments and indirect counterproposals.

| Lesson | Communicative goal | Example focus |
| --- | --- | --- |
| 01 | Say where you are | 駅にいる and an omitted subject |
| 02 | Ask for a landmark | 改札はどこですか and どちら |
| 03 | Pick a waiting spot | 駅前で待つ and 待ってる |
| 04 | Set an arrival time | Time and destination with に |
| 05 | Invite a friend | 会わない？ and 会おう |
| 06 | Stay in touch | 着いたら and who sends a message |
| 07 | Explain a delay | Duration, a delayed train and ので |
| 08 | Read a change of plan | Old and new arrangements in a notice |
| 09 | Switch to polite replies | ご連絡します and polite invitations |
| 10 | Offer an alternative | 難しいのですが and いかがでしょうか |

The route contains 60 activities. Each lesson has guided assembly, a listening question, two written turns, a new situation and a separate recall prompt after 18 hours. There are 74 sense and expression entries and 142 authored answers across the 40 written prompts, before spelling variants. These are original practice materials with native review pending.

## How practice works

- **Route** recommends a due recall, an available lesson in progress or the next lesson whose prerequisites have been explored. The graph allows deliberate practice in any lesson. Repeating the route before the first recall moves the check to 18 hours after the latest practice. The graph warns about this and displays the due time.
- **Skill graph** shows dependencies, activity outcomes, attempts and unaided evidence per lesson. The launcher counts lessons explored through the new situation. Each lesson has a separate sixth recall activity. Reopening a completed recall uses the same prompt and labels it as practice.
- **Journal** shows coverage, attempts and unaided completions by activity, recent outcomes, help used and XP. Search expressions by Japanese, reading or gloss. Characters seen in existing kanji practice are identified in the phrase list.
- **Ai.ri** gives authored explanations offline. Listening uses the existing Japanese voice path. A text transcript is available if playback fails. The last two prompts start in Japanese with an optional English goal. No microphone, pronunciation assessment, live Gemini call or new voice provider is involved.
- **Writing** supports the kana keyboard, Japanese input methods, full-width numbers, punctuation, kana, kanji, and authored alternatives for omission, word order and register. Enter avoids submission during IME composition. Targeted corrections cover common mistakes. A learner can study a correction and try another situation. Unsupported wording receives **Needs review**. The matcher cannot judge arbitrary Japanese.
- **Practice rewards** use 12 base XP for an independent match or 4 for assisted or recovered work, with the current rank multiplier. Assembly is guided. Only the first successful solve per activity pays. Studying a model, an error and an uncertain reply award zero. A successful answer can update the daily streak. Studio activity alone cannot issue a rank, kanji seal or proficiency credential.

## Learning integrity and compatibility

| Area | Change |
| --- | --- |
| Retention | Separate meaning, reading, context and reverse clocks distinguish exposure from a clean retrieval. Growth requires a clean answer after at least 18 hours and is capped by the observed interval. A legacy aggregate timestamp alone cannot prove a tested facet. |
| Recognition | Hints, Study First, partial boards and recovered answers cannot generate a clean full-board observation. On an unaided partial board, explicitly locked subtargets can still count. Assisted answers cannot retire reading or meaning blindspots. |
| Viterbi and Aura | A versioned checkpoint carries forward and best-path scores, elapsed-time state and streak information across the 32-observation window. Live replay starts from the same prior. The upper two cognitive states require spaced evidence. Hint-assisted solves cannot establish a clean spaced streak. Historical aggregates remain estimates. |
| Ai.ri context | Promotion practice uses the standard word outcome, XP, Bayesian update and reverse eligibility. Replaying the same drawn context card cannot score it twice. New promotion memories reuse their authored context in reverse practice or use a whole-word reading cue. Normal Mode 2 and 2.5 sessions still use their existing screens and entry points. |
| Difficulty and Type-Bar | Instrumented rounds use pace relative to task par. Promotion requires a separate clean-repetition counter, live readiness and a validated reading and practiced word. Old successful-solve totals cannot substitute for clean repetitions. Some players may need fresh clean reps before their next trial. Existing crests remain. |
| Kiwami | The drawing must be complete and independently verified. Guide and stroke-order playback count as help. A seal also needs at least 85 overall, sufficient reading points and first-try synthesis. A high score with incomplete writing cannot issue a seal. |

The expansion leaves the protected classic profile components and rank thresholds intact. No changes were made to the existing scene packs, Rescue art, server or dependency manifest for this work.

## Saves and replay

- The existing player save gains an optional `living` record, version 1. Content is `plans.2` with rubric version 1. Stable lesson and activity IDs survive reordering. The journal keeps the latest 120 events. Per-activity totals, earned XP and independent timestamps survive journal rollover.
- A monotonically increasing event ID rejects duplicates and stale callbacks. Pending hints, English goals and transcripts survive reload. The entered reply stays in memory only. Progress is restored from the save, including whether the next answer is a retry.
- Profiles with at least 300 progress records use a compact local representation with shared field names and observation patterns. Timestamps, pace, stability, word memory and posterior checkpoints round-trip. Plain JSON exports and the previous packed format remain readable. Unreadable or unsupported local profiles pause autosave. A storage warning offers export if the browser cannot save.
- A synthetic full-catalog test with 32 recent observations per character and older history summarized went from 7,107,959 to 3,264,323 serialized characters. This measurement describes one fixture. Browser quotas, other site storage and vocabulary history vary.

## Verification

| Check | Result |
| --- | --- |
| `npm.cmd run lint` | Exit 0 |
| `npx.cmd tsx --test src/engine/engine.test.ts` | Exit 0, 64 passed, zero skipped or failed |
| `npm.cmd run build` | Exit 0. Vite warned about future native configuration loading of `__dirname` and large bundles. |
| `git diff --check` | Clean |

**In the browser** I entered from the Noir hub on a separate test origin on port 3001. I completed the five immediate activities of lessons 01, 02 and 08 and tested part of 03. I checked the phone layout at 390 × 844, light and dark presentation, the skill graph, journal, phrase help, keyboard, listening controls, transcripts, particle and politeness corrections, typed variants, Japanese-only instructions and English support. I also checked that the normal hub still shows Mode 2.0 and 2.5.

- The assisted reply 午後二時に東口で会おう！ earned 4 XP. The summary showed two unaided activities. Replaying the already credited station sentence earned zero and the hub still showed 64 XP after reload.
- The transcript and Ai.ri help persisted through reload. 東口はどちらですか。 was accepted independently on a different task. A later coach-assisted answer earned 4 XP.
- 入口のところで待ってるね。 went to review. Reload left the draft empty. 入口で待つよ。 then earned 4 recovered XP. The personal preview was opened without submitting an answer.

**In automated tests and in-memory probes** I exercised all ten routes and delayed variants using controlled timestamps, journal rollover, duplicate submissions, old and damaged saves, promotion replay, reverse eligibility, relative pace, drawing rules and posterior equivalence through the 33rd and 42nd observations. Seven rapid answers kept stability at one day and the current state at S3. The 11-stroke shortfall still scored 85 in the fixture and earned no seal.

## What still needs human validation

- Native editorial review of readings, naturalness, register, alternatives, translations and TTS alignment remains open. The 4,454 catalog example slots passed structural checks for the blank and whole reading. Only 14 slots use the small set of authored promotion lines. The rest use a dictionary lookup, which offers limited context. A structural check cannot verify a gloss or collocation.
- Timing safeguards are conservative. Fitting and evaluating a retention model needs real delayed learner data. Automated time advances verify the rules, and a real 18-hour retention study remains outstanding.
- Playback controls and transcript behavior were tested. Audible voice quality and a physical-device Japanese IME session were not verified. The development browser reported Vite hot-reload WebSocket errors, so the preview was refreshed manually.
- The later curriculum arcs, broader media library and advanced portfolio remain future work. The first practice route has no formal assessment approval.

## File guide

| Responsibility | Files |
| --- | --- |
| Entry, exercises, graph and journal | [App.tsx](src/App.tsx), [LivingJapanese.tsx](src/components/LivingJapanese.tsx), [living.css](src/components/living.css) |
| Lesson content, evaluation, scheduling and events | [livingPlans.ts](src/data/livingPlans.ts), [livingJapanese.ts](src/engine/livingJapanese.ts) |
| Persistence and types | [storage.ts](src/engine/storage.ts), [kanji.ts](src/types/kanji.ts) |
| Retrieval, practice and difficulty | [retrieval.ts](src/engine/retrieval.ts), [Mode1Arena.tsx](src/components/Mode1Arena.tsx), [mode1SmartEngine.ts](src/engine/mode1SmartEngine.ts), [mode2Psychometrics.ts](src/engine/mode2Psychometrics.ts), [mode2AdaptiveEngine.ts](src/engine/mode2AdaptiveEngine.ts) |
| Context and reverse reuse | [promotionTraining.ts](src/engine/promotionTraining.ts), [promotionContext.ts](src/engine/promotionContext.ts), [mode2SmartEngine.ts](src/engine/mode2SmartEngine.ts) |
| Cognitive state and Aura | [viterbiCognitiveEngine.ts](src/engine/viterbiCognitiveEngine.ts), [aura2Engine.ts](src/engine/aura2Engine.ts) |
| Writing and seals | [Mode3Arena.tsx](src/components/Mode3Arena.tsx), [StrokePracticePad.tsx](src/components/StrokePracticePad.tsx), [scoring.ts](src/engine/scoring.ts) |
| Regression suite | [engine.test.ts](src/engine/engine.test.ts) |
