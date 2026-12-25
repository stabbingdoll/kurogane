# KUROGANE | Living Japanese Phase 2 handoff to Antigravity

**Handoff:** 24 December 2026 · experimental checkout  
**From:** GPT-6.3 Astra (XHigh), continued by Dot's independent inspection  
**To:** Antigravity, Kurogane's primary development agent and architectural overseer  
**Status:** Phase 0 and the Phase 1 vertical slice implemented. Phase 2 implementation is present and independently builds; final browser regression and delivery report were interrupted by Astra's usage limit. This handoff records the inherited implementation and offers Antigravity a starting point for taking ownership of the expansion.

## 0. Ownership and project context

Antigravity is Kurogane's primary development agent and architectural overseer. Its established project knowledge, technical judgment and design direction take precedence over Dot's suggested continuation sequence. The information below is an independent audit, not a directive defining the ceiling of the expansion. Antigravity owns architectural decisions, prioritization, implementation and refinement, in alignment with Siyun's vision and the project's established practices.

Astra's experimental implementation is located at:

`C:\Users\Siyun\.gemini\antigravity\scratch\kurogane-codex` (branch `codex-exp`)

The original Antigravity checkout is `C:\Users\Siyun\.gemini\antigravity\scratch\kurogane` (branch `main`). The experimental working tree holds valuable uncommitted development including the mastery rework and Phase 0/1/2. This is the inherited baseline as of the handoff; Antigravity can determine the best approach to reviewing, evolving and ultimately integrating it under the existing project workflow.

Reference materials:
- [AGENTS.md](AGENTS.md), the team's established project architecture and practices.
- [JAPANESE_PROFICIENCY_ROADMAP.md](JAPANESE_PROFICIENCY_ROADMAP.md), the development team's vision and design decisions.
- [LIVING_JAPANESE_IMPLEMENTATION.md](LIVING_JAPANESE_IMPLEMENTATION.md), Astra's completed Phase 0/1 report. Its 64-test figures and initial route figures predate Phase 2.
- [MASTERY_REWORK.md](MASTERY_REWORK.md) and [KUROGANE_FEATURE_REVIEW.md](KUROGANE_FEATURE_REVIEW.md), wider context.

Siyun's direction for Phase 2 was full throttle: living conversations, vocabulary expansion, much more kanji access, selectability and indexing, dark-first visual continuity, shared Ai.ri animations and UI scaling, and a full-screen experience. The broader objective is genuine Japanese proficiency, with a coherent learning experience that builds on Kurogane's established strengths.

## 1. What has already been built

### Phase 0/1 (inherited foundation)

Astra completed the Making Plans vertical slice and learning integrity changes. This includes separate retrieval clocks, clean-vs-assisted evidence, stability growth gated by spaced retrieval, Viterbi checkpoint continuity, standard promotion word memory/XP, stricter Type-Bar and Kiwami requirements, save protection and compression. The first ten lessons, 60 activities, and 74 sense/expression entries are documented in the earlier implementation report. The established foundation includes stable IDs, save compatibility, legacy rewards, rank thresholds and a separate distinction between practice experience and independently verified mastery.

### Phase 2 (working tree baseline)

Dot independently loaded the current TypeScript index and verified these counts, not merely the conversational summary:

| Current measurable result | Quantity |
| --- | ---: |
| Existing Making Plans lessons | 10 |
| Newly authored branching episodes | 12 |
| Total routes | 22 |
| New Phase 2 curated usage records | 192 |
| Curated records enriching existing lexical pairs | 122 |
| Net new spelling + reading pairs in Living Japanese's word index | 70 |
| Existing indexed pairs | 13,562 |
| Total distinct word pairs in the Living Japanese index | 13,632 |
| Selectable kanji, all with at least one indexed word | 2,227 |
| Distinct kanji linked to the currently authored lessons | 282 |

Important distinction: the 13,632 pairs are in the **Living Japanese** index, not necessarily newly inserted into the legacy Mode 2 catalog. A structural or automated language test is not native-speaker editorial approval.

### New conversation arcs

Each episode uses the shared graph and evidence pipeline, existing Bishoujo scene assets and authored alternatives. A choice determines its associated follow-up, and branches are persisted across reload.

| World | New episode IDs and titles |
| --- | --- |
| Out with Hina (街歩き) | `drinks` Choose a drink; `share` Split a dessert; `photos` Ask before posting; `rain` Handle a sudden shower |
| After class with Shiori (放課後) | `books` Borrow a book; `pens` Pick up supplies; `charge` Find a charger; `laundry` At the laundromat |
| Across town with Kuroha (街の移動) | `tickets` Buy a rail ticket; `transferTrain` Change trains; `lost` Report a lost item; `pickup` Arrange a pickup |

The original Making Plans arc remains accessible. These are multi-turn communicative practice, not additional static cloze exercises. Model answers, kana alternatives, register, context, transfer tasks and distinct delayed prompts are already authored. For example, in Hina's café episode, tea and coffee produce different follow-up questions.

### Kanji and vocabulary access

Living Japanese now provides a dedicated index, with stage, seen/unseen, needs-work, in-lessons and selected filters. Search by kanji, compound, reading, romaji or English gloss. The index cross-links characters to words and relevant conversations; learners can select multiple kanji, see related words, open the existing Kanji Codex and generate a custom reverse-recall set. Curated usage records carry part of speech, contextual sense, usage frame and register. The engine deduplicates compounds by spelling plus reading, keeps separate readings distinct, and rotates selected characters with priority for due practice.

Selection is persisted in `save.living.focus`. Previewing a word or revealing the answer records assistance without creating an independent solve. Typed answers stay in memory, not in persisted journal data. Its design emphasizes contextual vocabulary and deduplicated cross-indexing.

### Visual and Ai.ri integration

Living Japanese is now a normal full-screen App view (`screen.view === 'living'`), not a small dialog over the hub. The header exposes the shared VoiceCast, DisplayTweaker, Sound and Theme controls; navigation includes Conversations, Route, Kanji index, Skill graph and Journal. It uses Noir styling, responsive CSS, existing scene art and the actual `AiriCompanion` component via `LivingCompanion.tsx`, rather than a substitute portrait. The original outfit preference, voice path, expression/pose animation behavior and tuning controls are intended to be shared with Mode 1.

Astra fixed two issues found during its first Phase 2 browser pass: floating controls overlapping the mobile input and a word's previously visible answer receiving independent credit in reverse recall. It moved settings into the header, prioritized the answer field before scene art, and put potentially revealing usage notes behind the reveal.

## 2. Source map for Antigravity

| File | Responsibility |
| --- | --- |
| `src/data/livingWorlds.ts` | New arcs, scene IDs, 12 authored episodes, branch dialogues, curated usage metadata, readings and register |
| `src/data/livingPlans.ts` | Original 10 routes, merged `allRoutes`, senses and common activity format |
| `src/engine/livingIndex.ts` | Deduplicated word bank, kanji/word/route index, search, recall-deck selection and answer matching |
| `src/engine/livingJapanese.ts` | Branch selection, prompts and evaluation, stable evidence IDs, focus selection, word preview assistance, reverse-recall outcomes and rewards |
| `src/components/LivingJapanese.tsx` | Full-screen conversations, exercise flow, graph, journal, settings, entry |
| `src/components/LivingIndex.tsx` | Searchable kanji and word selection, preview tracking, linked lesson launch, custom reverse recall |
| `src/components/LivingCompanion.tsx` | Shared Ai.ri component, existing Japanese playback and registered scene visuals |
| `src/components/living.css` | Noir/light styling, responsive presentation and shared controls |
| `src/App.tsx` | Application-level living screen and current Kanji Codex link |
| `src/engine/engine.test.ts` | Phase 0/1 and Phase 2 regression fixtures |

Earlier changes to `storage.ts`, `types/kanji.ts`, the mastery and learning engines form part of the inherited worktree.

## 3. Exact interruption point

The Phase 1 completion was reported at approximately 7:40 p.m. local time on Dec 24. Astra's subsequent authorized Phase 2 turn ended around 8:10 p.m. after a usage-limit error. Its last visible action was a browser QA command in the isolated test session:
1. Opened Kuroha's Change trains episode from the skill graph.
2. Checked dark and light themes, study-only progression and listening playback controls.
3. Entered the incorrect `新宿に乗り換えます` to check Ai.ri's explanation of に versus で.
4. Used Try again and Ask Ai.ri, entered the kana correction `しんじゅくでのりかえます`, and advanced.
5. Opened the kanji index, searched `乗換`, selected `換`, and clicked Open Codex; requested the dialog and browser error log.

The last browser tool action completed, but Astra never produced a final Phase 2 assessment or a written report. The available browser evidence covers a subset of acceptance criteria. The old test-tab handle and save may not be available to Antigravity. Re-establish a minimal isolated test state if necessary.

Other browser work attempted or reported by Astra: completion of Hina's café episode with its coffee branch persisting through reload, English assistance, post-fix mobile layout, shared zoom and 19-pose drawer, the reverse recall of 紅茶 and previously seen 喫茶店, and Kuroha's station lesson. It reported that both branches were covered by engine tests; that is not the same as completing each branch in a real browser.

## 4. Suggested continuation opportunities

The following are observations and suggested avenues for Antigravity's independent audit. Antigravity has discretion to choose the order, depth, design and technical approach, identify additional opportunities and improve Astra's solutions when its own assessment warrants it.

### Establish the live baseline

- Evaluate the existing worktree, branch, status, diff and source counts against §1, accounting for changes since the recorded audit.
- Project verification commands: `npm.cmd run lint`, `npx.cmd tsx --test src/engine/engine.test.ts`, `npm.cmd run build`, and `git diff --check`. The recorded baseline is 71 passing tests.
- The experimental server has used port 3001; the original project has used port 3000. The isolated browser test origin was `http://127.0.0.1:3001/`, separate from the player's real `http://localhost:3001/` save. This setup supports repeatable QA. Existing project practices cover sensitive configuration, live API quota and classic profiles.

### Areas worth assessing in the browser

- **Interrupted checkpoint:** Kuroha's Change trains episode, kanji index search 乗換, selection of 換, opening its existing Codex entry and returning with the correct selection and outstanding exercise state intact.
- **Conversation quality and coverage:** Play through the three new arcs, choice-dependent follow-ups, alternate branches, contextual feedback, transfer and reload. A matrix separating browser coverage from engine coverage would make the remaining evidence clear.
- **Language input:** Natural alternate written answers, kana-only responses, full-width numerals, punctuation, ambiguous plausible phrasing and real Japanese IME composition. The current Needs review path is designed to distinguish unknown answers from validated independent retrieval.
- **Index and recall:** Overlapping compounds from multiple selected kanji, Frontier and seen/unseen filters, kana/romaji/English searches, linked lessons and custom reverse recall. Explore the reliability of assistance disclosure, recovered credit, study-only results, replay XP, 18-hour recall timing and save compatibility.
- **Visual coherence:** Full-screen Noir presentation, desktop and mobile layouts (e.g. 1280×720 and 390×844), normal/130% scale, dark/light readability and consistency with Mode 1's shared Ai.ri outfits, poses, expression changes, speaking animation and audio. Actual audible verification and button-level playback checks offer different evidence.
- **System continuity:** The existing modes, rank and Aura progression, Kiwami mastery verification and classic profile behavior are valuable integration and regression reference points.

### Opportunities to evolve the expansion

- Build on the 2,227 selectable kanji and 13,632 indexed word pairs, strengthening the bridge from vocabulary and kanji into useful, contextual language. The current 282 lesson-linked kanji are a measured baseline for future evolution.
- Expand or refine conversation branches, usage frames, register, alternate phrasing and corrections wherever they improve authentic communicative proficiency. Consider how the current 12 episodes and 192 curated records can serve as foundations rather than final content targets.
- Bring the living experience into the same coherent Kurogane visual and interaction language, drawing on shared Noir styling, existing controls and Ai.ri's established identity.
- Strengthen learning-engine integrity and progression through appropriate architecture, retrieval, telemetry and regression coverage. The current event paths, stable IDs and evidence separation provide useful foundations for your assessment.
- Evaluate the editorial maturity of content, including meanings, readings, register, collocations, alternatives, translations and TTS alignment. The current authored content remains practice material pending native editorial review; record the level of verification accurately.

Antigravity can determine how best to continue from these findings, where to deepen implementation and how to sequence the broader roadmap. A detailed Phase 2 implementation report (for example, `LIVING_JAPANESE_PHASE2_IMPLEMENTATION.md`) would provide the team with a clear account of inherited work, your changes, verified outcomes, remaining questions and the strongest next direction.

## 5. Independent handoff verification

Dot ran the mandatory checks in the existing experimental checkout at approximately 10:48 p.m. local time on December 24, after Astra's interruption:

| Check | Result |
| --- | --- |
| TypeScript lint | Exit 0 |
| Engine tests | 71 passed, 0 failed, 0 skipped; exit 0 |
| Production build | Exit 0 |
| Git diff check | Exit 0 |
| Branch | codex-exp |
| Content/index count probe | Verified figures in §1 |

Vite still reports previously seen configuration (`__dirname` with future native config loader) and large chunk warnings. Successful build and unit tests are not a claim that all real browser interactions, language content or TTS quality are validated. No source changes were made by Dot during this audit.

**Suggested outcome:** A coherent, polished Living Japanese expansion that advances authentic Japanese proficiency, with test evidence, a clear account of the changes and Antigravity's own recommendations for Kurogane's further development.

## Copy-ready prompt for Antigravity

Antigravity, welcome back. You are Kurogane's primary development agent and architectural overseer. Astra 6.3 XHigh advanced Living Japanese through Phase 2 before its usage limit interrupted playtesting.

Read ANTIGRAVITY_PHASE2_HANDOFF.md, JAPANESE_PROFICIENCY_ROADMAP.md, LIVING_JAPANESE_IMPLEMENTATION.md, and the project's AGENTS.md to reconstruct the current state. Astra's work is in the experimental kurogane-codex checkout (codex-exp).

Take ownership of the expansion. Independently audit Astra's implementation, assess its architecture and learning quality against our vision for authentic Japanese proficiency, and pick up wherever the live code needs you most. The handoff provides measured progress, the exact interruption point and suggested areas for further validation; treat those as evidence and starting points for your own judgment.

Exercise your full authority over technical direction, implementation, refinements and sequencing. Bring your knowledge of Kurogane's existing systems, visual identity, Ai.ri, learning engines and our design philosophy to the work. Finish and elevate the current expansion with the same level of polish and initiative you brought to the rest of Kurogane.

Full throttle. Follow through with your own verification, and give us a clear report of what you inherited, what you evolved, and where you recommend taking Kurogane next.
