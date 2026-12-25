# Kurogane Kanji | Product and feature review

**Experimental edition · `codex-exp` · Default Noir experience**

Kurogane Kanji is a browser-based Japanese learning game built around a question that a flashcard score alone cannot answer. **What can you actually do with a character after the prompt disappears?** You can recognize its meaning, read it in a word, choose it in a sentence, type it from memory, draw it without a guide and return days later to see what stuck.

The game presents that practice as a collection of illustrated stories, short challenges and personal milestones. Ai.ri guides individual turns and recommends what to work on next. Kuroha, Hina and Shiori give vocabulary recurring settings and voices. Each kanji has a learning record and a visual card that evolves with use. A separate account rank recognizes work across the collection.

This review describes the experimental working copy. The public site and archived skins can differ. Counts come from the local catalog and regression tests. Learning estimates are game mechanics, not independent measurements of proficiency.

[Learning loop](#learning-loop) · [Curriculum](#curriculum) · [Activities](#activities) · [Ai.ri](#airi) · [Learning engines](#learning-engines) · [Progression](#progression) · [Auras](#auras) · [Studio tools](#studio-tools) · [Technical design](#technical-design) · [Review findings](#review-findings)

## Learning loop

| Learner goal | Where to start | What the game looks for |
| --- | --- | --- |
| Get a short, targeted session | Train with Ai.ri | Due reviews, previous misses and missing rank requirements |
| Meet a new character | Mode 1 · Kanji Forge | English senses and Japanese readings |
| Understand a word in use | Mode 2 · Story Fill | The character that completes a word in a scene |
| Recognize the right situation | Mode 2.5 · Reverse Recall | The sentence that fits a supplied character |
| Repair a persistent mistake | Specialized Situational Rescue | Recognition across timed situations and distractors |
| Verify combined skills | Mode 3 · Kiwami | Reading shifts, drawing and sentence interpretation |
| Learn handwriting | Mode 4 · Fude Dojo | Ordered strokes, then reproduction from a prompt |
| Decide what to practice next | Codex, session history, telemetry and rank journal | Gaps by character, skill, activity and time |

### One character through the system

Imagine learning **駅**. This example illustrates the rules. Actual cards depend on the queue and available words.

1. Pick **station** in a meaning round. That answer can earn XP and improve the character's recognition record. The game still has a reason to ask for the reading.
2. Recognize **えき** without help. Two correct Mode 1 answers meet the game's *acquainted* threshold. Clean first attempts on both facets also establish the pair needed for delayed verification.
3. Complete **［ ］前** in a sentence about meeting in front of the station. A first-try solve without a hint or romaji can establish context evidence. Earned word memories supply future reverse questions.
4. Produce a reading or word in the Golden Forge. A qualifying exact response can establish production evidence. Guided handwriting offers another way to study the shape.
5. Return after at least **18 hours since the last recorded encounter with 駅**. A clean qualifying retrieval can now verify it for rank progress. Practicing it sooner restarts the waiting interval. The player can study other characters in the meantime.
6. Later, meet the separate Kiwami requirements and attempt a seal. Return after longer intervals for the seven-day and thirty-day retention goals.

A learner can therefore gain a level today, earn a reading Aura, and still be waiting for tomorrow's verification. Those indicators answer different questions.

## Curriculum

### Character catalog

The catalog contains **2,227 characters**. Each of the six core stages contains **356 Jōyō kanji**, divided into four Acts of 89. Together they cover 2,136 Jōyō characters. Frontier adds 91 optional characters. Stages organize content and can be combined for rank credit.

| Stage | Focus |
| --- | --- |
| I · Awakening | Numbers, time, common verbs and basic building blocks |
| II · Living Pulse | School, city life, feelings and everyday compounds |
| III · Civic & Story | Work, travel, news and narrative language |
| IV · Deep Media | Fiction, psychology, strategy and subculture |
| V · Discourse & Lore | Formal writing, law, essays and idiomatic vocabulary |
| VI · Jōyō Apex | Remaining characters in the core inventory |
| ★ Frontier | Additional fantasy, café, anime and subculture vocabulary |

### Living Lexicon

The index contains **13,562 entries** across three editorial domains.

| Domain | Entries | Examples of coverage |
| --- | ---: | --- |
| Daily & Core | 10,525 | Daily routines, travel, work, technology, messaging and current affairs |
| Shinto & Tradition | 1,440 | Shrines, seasonal customs and traditional vocabulary |
| Anime & Manuscript | 1,597 | Fiction, games, fandom and genre language |

A dictionary record links an ID, written form, kana reading, romaji, English gloss, domain, constituent kanji and stage references. For example, **一人** links **ひとり**, *hitori* and *one person*. The index supports lookup from a character or stage. A compound can appear under several characters, so adding their individual word counts would overstate the inventory.

The general index, companion paths and sentence cards overlap. **Do not add the 1,500 path entries to 13,562.** A lexicon entry need not have a dedicated illustration, example sentence, audio recording, grammatical label or register note. The sentence engine also builds contexts from word data and templates.

### Companion worlds

| Companion | Path entries | Scene records | Typical situations |
| --- | ---: | ---: | --- |
| Kuroha | 600 | 70 | Tea, shrines, seasonal etiquette and polite interactions with modern technology |
| Shiori | 500 | 73 | Computers, games, books, late-night errands and technical interests |
| Hina | 400 | 52 | Cafés, LINE messages, shopping, karaoke and getting around the city |

The world data adds a companion, topic pillar and tier to the word record. Paths can share vocabulary. A word can return in a different speaker's situation, giving the learner another route to remember it. There are **195 scene records**, of which the regression suite identifies **159 as generated**. Scene records and individually illustrated word cards are different counts. Remote artwork availability was not audited here.

## Activities

### Mode 1 · Kanji Forge

The learner chooses English meanings, hiragana readings and words, or a dual mix. Some boards have several valid answers. The player commits one selection at a time, receives feedback and continues until the target set is resolved or the round ends. This exposes partial knowledge, such as recognizing one common meaning while missing a second sense.

- **Setup** offers 5, 8, 10, 12, 15 or 20 rounds, configurable choice density and difficulty, plus a recommended preset.
- **Focus** can favor adaptive practice, new discoveries, spaced review, weak characters or gaps between English and Japanese performance.
- **Feedback** distinguishes clean answers, partial progress, mistakes, skipped cards and study-first returns. Summaries show results, pace, XP and a grade.
- **Golden Active Recall Forge** switches from selection to typing. The evaluator accepts up to two readings and two words, distinguishing native kanji, kana, exact romaji and fuzzy matches. A close spelling can help learning without certifying production.
- **Iron Crucible** adds five hearts, recovery through clean streaks, a ×1.45 XP multiplier and six badges. Survival is optional for account progression.

### Mode 2 · Story Fill

Enter a companion world, mix the three paths or choose Full Jōyō context practice. Sessions have a defined end and a graded summary. The learner reads a sentence with a missing character in the featured word, examines the situation and selects the best fit. Japanese text, readings, translations, hints and scene art provide different amounts of support depending on the chosen settings.

The workspace connects the character record to **word-level memory**. It tracks attempts, accuracy, clean solves, misses and whether a word qualifies for reverse practice. Sorting, study plans, companion-specific clues and repeat drills let the learner focus on weak vocabulary. The adaptive engine distinguishes struggling, baseline, speed-calibration and enhanced unaided practice.

**Type-Bar promotion** is a local skill check. The game examines stage XP, clean repetitions and distinct words, adjusting word requirements to available material. The learner supplies a reading and a practiced word. This progression is independent of the twelve account ranks.

### Mode 2.5 · Reverse Recall

The prompt direction changes. The learner sees the target character and chooses among **four or six candidate sentences** with blanks. Previously earned Mode 2 words supply the pool. A clean solve or sufficient accumulated word accuracy can unlock a memory. The reverse queue checks that it has at least one correct answer.

The learner makes a first attempt before choosing “I don't know.” Four candidates allow two attempts and six allow three. A lost round gives zero points and XP. Hard mode removes companion help. History-based hints, graded summaries and a rematch for lost items support another pass.

### Specialized Situational Rescue

Once the hub identifies **five struggling characters**, Rescue offers focused practice. The diagnostic considers repeated errors, skips, weak recall estimates and recent misses. A timed sentence sprint uses a 10- or 12-character grid. The learner finds the character that fits the situation. The scene remains unobstructed, with no companion banter covering the artwork. The engine checks for matching story material and provides fallback presentation when assets are unavailable.

### Mode 3 · Kiwami Mastery Trial

Eligibility belongs to a single kanji. It requires at least three correct Mode 1 answers averaging 85 or better, two correct Mode 2 answers averaging 80 or better, and two distinct solved sentence IDs.

| Phase | Maximum | Task |
| --- | ---: | --- |
| Pronunciation Shift | 50 | Resolve readings in different words. First attempts matter. |
| Stroke Craft | 20 | Draw the character. Stroke-count error and ghost-guide use affect points. |
| Synthesis | 30 | Interpret the character in a complete sentence. |

A score of **85/100** earns the **極 Kiwami seal**. A player's collection can contain sealed, learning and unseen characters at the same time. The drawing component here scores differently from Fude's detailed stroke practice.

### Mode 4 · Fude Calligraphy Dojo

The writing queue can target spaced handwriting review, known but unwritten characters, stroke trouble or new material. Practice progresses from a full guide to a ghost outline and then a starting dot. Learners can also fix the scaffold level. The guide preference survives a reload.

The stroke engine converts KanjiVG reference paths into sampled points and compares the player's stroke with the expected stroke under the selected strictness. Three practice repetitions form the readiness benchmark. The **Blind Kanken Exam** prompts with meaning, hiragana or a mix, hides the reference and imposes a three-strike limit. Blind graduation unlocks the Sumi path. Flawless blind work can also count toward account production.

A standalone **pronunciation typing bar** lets learners retrieve readings during writing practice. This checks typed Japanese. Speech playback supplies a model to listen to. The game does not grade a learner's spoken accent.

## Ai.ri

**白神 アイリ (Ai.ri)** is the recurring coach. Her role is to notice a specific gap, give a useful clue and remember what happened. Her tone is restrained and matter-of-fact. Rare expressions and warmer lines are reserved for earned moments. Seven outfits and nineteen expression states support animated reactions.

### During and after a card

- The local dialogue engine builds a reference from the current board, accepted meanings, readings and remaining targets. It distinguishes a near-synonym from a genuinely missing sense.
- Ai.ri can react to partial answers, wrong choices, hesitation, streaks, comebacks, skipped cards, tracing and entry into typed recall. Complete Japanese chips can be tapped for playback. A masked fragment stays silent.
- Round debriefs summarize results and can replay voice feedback. Players can save useful hints and search their notes in the Codex.
- Between sessions, the training planner uses prior mistakes, elapsed time, weak facets and promotion goals. Ceremony memories can refer to the first character encountered, a recovery, a seal or a particularly strong card.

### Lumen and help

Lumen (◆) is the session's help budget. Starting resources vary with stage, length, difficulty, choice density and the mix of unfamiliar or weak content. Spending it is a choice between attempting another retrieval and asking for a more informative cue.

| Action | Cost | Purpose |
| --- | ---: | --- |
| Sense Map & POS | 2 ◆ | Narrow the meaning or grammatical role |
| Scene Deduction | 3 ◆ | Connect the target to a situation |
| Word & Sound | 4 ◆ | Use a related word, sound shape or reading clue |
| Cut 2 Decoys | 4 ◆ | Reduce the candidate set |
| Upgraded Gemini Hint | 6 ◆ | Request an additional generated explanation from the server |

Clues change with the answer track and advance through increasingly specific passes. The duplicate guard refunds exhausted hints. Clean streaks build Momentum. The third-hint bonus can remove two decoys. **Study First & Re-Queue** returns 4 ◆ and brings the card back. **Trace-to-Recharge** can restore 4 or 5 ◆ through stroke work. Assisted practice remains useful even when it cannot certify an unaided retrieval.

### Local coaching, generated help and speech

Ordinary reactions, standard hints and rank coaching run locally. Two optional actions use the Gemini backend, the upgraded hint and the post-card **Ask Ai.ri** question box. The server routes requests across configured models and temporarily backs off unavailable or quota-limited models. Live availability depends on the server and provider.

Japanese playback is a separate system. It can use local VOICEVOX or AivisSpeech, server-assisted neural synthesis with caching, or the browser's speech voices. The voice director selects normal, happy, alert or occasional whisper delivery, and the active voice tag shows the selected style. English answer tiles can trigger the Japanese reading of the associated character. For instance, choosing *five* for 五 can play **ご**.

## Learning engines

### From an answer to the next queue

| Layer | What it records or computes | Why it matters |
| --- | --- | --- |
| Question construction | Target senses, readings, vocabulary, sentence blanks and distractors | The same character can be tested from different directions. |
| Facet tracking | Meaning coverage, Japanese reading coverage and unresolved targets | A strong English result can coexist with a weak reading. |
| Round evaluation | Outcome, attempts, hint use, choice count, elapsed time and active difficulty | A fast guess, a guided recovery and a clean first answer carry different weight. |
| Word memory | Attempts and clean solves for specific words, past sentences and reverse eligibility | Seeing a familiar character inside a new compound remains a distinct task. |
| Memory estimates | Smoothed recall, recent misses, pace, stability and time since review | The queue can revisit weak or fading material while preserving room for discovery. |
| Cognitive state and Auras | A sequence of observations, probable state and uncertainty | Card effects reflect several kinds of evidence. |
| Career evidence | Distinct characters meeting explicit criteria, dated recalls, passed trials and seals | Promotions can be explained and audited independently of the estimates. |

### How the estimates work

**Accuracy and recency.** Mode 1 and contextual practice maintain separate performance records. A beta-binomial estimate uses `α / (α + β)` so the first answer does not produce absolute certainty. Exponentially weighted moving averages give recent misses and pace more influence. The struggle diagnostic also checks skip patterns, repeated failures and low averages.

**Choice difficulty and speed.** The scoring engines use the size of a choice set and a reference response time. The information measure `log₂(K)` gives two bits for four choices and four bits for sixteen. Sentence tasks also account for reading load. Mode 1 reserves its speed bonus of up to 20 points for clean, unaided first attempts. Session points, XP and rank evidence have different rules.

**Spacing.** The project uses an FSRS-style forgetting curve. With elapsed days `t` and stability in days `S`, estimated retrievability is `R = 1 / (1 + t / (9S))`. When stability is ten days, the estimate after ten days is 90%. At thirty days it is 75%. The queue can use this to prioritize review. Rank evidence still requires a real answer after the qualifying interval.

**Cognitive state.** A six-state hidden Markov model weighs outcomes, aid, pace, candidate difficulty, production and spacing. The Viterbi decoder estimates the most likely sequence through those states. The engine also estimates a probability distribution and its uncertainty using Shannon entropy.

| State | Interpretation in the game |
| --- | --- |
| S0 · Unseen Vessel | Little or no recorded evidence |
| S1 · Fragile Trace | Unstable or recently lapsed |
| S2 · Recognition | Can identify the target with cues |
| S3 · Fluent Recall | More consistent, efficient retrieval |
| S4 · Deep Consolidation | Evidence persists across reviews |
| S5 · Sovereign Mastery | Strongest modeled state |

Older progress can supply synthesized observations for Aura evaluation. A state estimate is neither a Kiwami seal nor a rank award. The model has no direct view of study outside the app, and response speed can reflect device or input friction.

## Progression

### Five ways to read progress

| Indicator | Scope | What changes it |
| --- | --- | --- |
| Points and session grade | Round or session | Accuracy, attempts, aids, pace and mode rules |
| XP and level | Account | Credited XP, including earned bonuses. Level = 1 + floor(XP / 2,000). |
| Mastery rank | Account | Distinct qualifying achievements, required trials and deliberate claims |
| Aura class and tier | Individual kanji | The kind and strength of practice evidence |
| Kiwami seal | Individual kanji | Passing the three-phase Mode 3 trial |

The dashboard offers **Train with Ai.ri** for up to six distinct exercises. The next action can change to **Enter Kiwami**, **Begin trial** or **Claim rank**. Practice can draw from beyond the selected stage. Players can pursue requirements in parallel and keep practicing after the final rank. There is no required daily streak, daily XP cap or rank demotion.

### The twelve ranks

Requirements are cumulative. Each number counts distinct qualifying characters in that category. A dash indicates no separate minimum. The same character may contribute to several columns.

| Rank | Title | Verified | Production | Context | 7-day | 30-day | Seals | Trial |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| I | First Spark | — | — | — | — | — | — | — |
| II | Blue Flame | — | — | — | — | — | — | — |
| III | Crimson Lotus | 10 | — | — | — | — | — | — |
| IV | Tempered Steel | 30 | — | — | — | — | — | 4/5 |
| V | Silver Blade | 60 | 10 | — | — | — | — | — |
| VI | Peerless Sword | 89 | 15 | 20 | — | — | — | — |
| VII | Crescent Moon | 178 | 20 | 50 | 25 | — | — | 6/7 |
| VIII | Midnight Sun | 267 | 45 | 80 | 80 | — | — | — |
| IX | Starfall | 356 | 75 | 125 | 150 | — | — | — |
| X | Daybreak | 534 | 125 | 200 | 225 | — | 10 | 8/9 |
| XI | Solar Crown | 890 | 225 | 320 | 400 | 100 | 35 | — |
| XII | Eternal Kurogane | 1,424 | 400 | 600 | 800 | 356 | 100 | 10/12 |

- **Blue Flame** requires a completed session with at least one round and positive total points.
- **Verified** means independent, clean meaning and reading retrievals followed by another qualifying retrieval after the 18-hour gap. Hinted answers, partial solves and study-first requeues cannot certify a character.
- **Production** accepts qualifying Forge input, a passed Type-Bar check with typed input or flawless blind writing.
- **Context** accepts a first-try Mode 2 solution without hints or romaji, or a first-try Mode 2.5 solution without hints.
- **Retention** measures time from original verification. The 18-hour gap still applies. A qualifying thirty-day recall can satisfy both long-term checks.
- **Seals** use the actual Mode 3 mastery record. Repeated wins on one character do not multiply the seal count.

The progress bar averages the completion fractions for current requirements, capping each at 100%. A full bar can still leave a trial or claim outstanding. For detailed perk values and migration rules, see the [mastery rework notes](MASTERY_REWORK.md).

### Trials, ceremonies and rewards

Major trials sample distinct verified characters. Rank IV tests meanings and readings. VII, X and XII add context and typing. The pass threshold is 80% rounded up. Rehearsal records practice without awarding a pass. Failed characters receive priority on retry. A successful trial remains claimable after reloading.

The promotion ceremony changes the crest, displays a featured character and preserves an Aura memory with an Ai.ri line. Major promotions add radial light effects. The **Rank journal** supports replay, crest selection, Aura signatures, titles and milestone history. Replaying a ceremony does not pay XP again.

Global XP bonuses rise from zero to 50%. Specialty perks cover Forge, Modes 1 through 3, reverse recall and Rescue. Changing the displayed crest preserves earned perks. Optional titles reward recovery, production, survival, long-term recall, blind writing, seals and Jōyō or Frontier completion.

## Auras

Aura 2.0 turns a kanji's learning history into a collectible card. Each of the **13 defined classes** can develop through five tiers. The rendering system combines a base color, light, material, optical effects and rare holographic finishes. The table describes what each class rewards. Exact thresholds vary by tier.

| Layer | Aura | Evidence it highlights |
| --- | --- | --- |
| Base | Starlight | Consistent basic recall and stability |
| Base | Sakura | Vocabulary and sentence fluency in Modes 2 and 2.5 |
| Base | Aurora | Fast, accurate answers relative to expected time |
| Light | Solaris | Sustained error-free streaks |
| Light | Redshift | Clean performance against dense choice sets or high difficulty |
| Light | Tsukiyomi | Japanese reading coverage, including on and kun readings |
| Material | Mercury | Typed production in Forge and Type-Bar challenges |
| Material | Eclipse | Recovery after genuine difficulty or a lapse |
| Material | Sumi | Graduation through blind calligraphy |
| Optical | Quasar | Unaided performance across recognition and context |
| Optical | Singularity | Retention across longer intervals and vocabulary depth |
| Optical | Kotodama | Balanced meanings, Japanese readings and real words |
| Holographic | Celestial | Kiwami, advanced cognitive state and combined Aura development |

A **live card** reflects current evidence. A **signature** is the player's selected visual identity. A **ceremony memory** records the moment of promotion. For example, selecting Aurora today can leave Starlight visible in yesterday's replay. This distinction matters when reviewing the journal.

## Studio tools

| Surface | Player use |
| --- | --- |
| Noir dashboard | Choose a stage, configure an activity, see XP and rank goals, launch training or inspect a promotion. |
| Kanji Codex | Look up characters, inspect readings and meanings, check learning status and Kiwami readiness, browse related words and search saved Ai.ri hints. |
| Aura Showcase | Compare evolved cards and inspect the practice behind their effects. |
| Telemetry Command Center | Review ranks, character coverage, vocabulary, Auras, Kiwami progress and logs in separate views. |
| Session history | Filter by activity and revisit results and character highlights. The save retains up to 120 sessions. |
| Study plan | Inspect the remaining repetitions, vocabulary breadth or typing work for a character. |
| Round summary | Review accuracy, misses, grades, credited XP, relevant level changes and debriefs. Available details differ by activity. |
| App guide and display settings | Learn controls, switch light or dark presentation, scale interface text, kanji and companion art independently, adjust weight and choose Japanese typefaces. |
| Sound and voice controls | Manage interaction sounds, spoken Japanese, voice selection and replay. The sound-effects engine is separate from speech synthesis. |
| Input aids | Use the on-screen hiragana keyboard, supported romaji conversion, Japanese text entry and pointer-based stroke practice. |
| Save controls | Export a portable copy or import a previous save. Back up current progress before replacing it. |

**Personalization and development tools.** Noir is the default profile. Alternate skins, protected historical profiles, effects editors, audio and Aura labs, and visual sandboxes also exist in the project. Some are development-only or legacy surfaces. Archived profiles may show the older XP ladder. Use Noir for evaluating the current mastery design.

## Technical design

The browser runs a React and TypeScript application bundled with Vite and styled with Tailwind CSS. The app root selects the active workspace, coordinates the save and displays shared modals. Mode components collect answers. Engine modules evaluate them and update character, word and career records. The dashboard and summaries read those records.

### What depends on a connection?

| Capability | Runtime dependency |
| --- | --- |
| Core question logic, scoring, scheduling, rank coaching and local hints | Browser and loaded app data |
| Progress, history and preferences | Browser storage for the current origin |
| Scene illustrations | Remote Cloudflare R2 assets where configured |
| Stroke reference data | KanjiVG path data loaded by the stroke engine |
| Japanese speech | Available local voice engine, server synthesis or browser voices |
| Generated hints and post-card questions | Express backend, configured Gemini access and provider availability |

A static deployment can serve the learning client. It does not itself run the Express services. Local scoring and coaching do not guarantee that every illustration, voice or first load will work offline. The experimental server uses [localhost on port 3001](http://localhost:3001/).

### Save behavior

The game stores a packed save under `kurogane_kanji_save_v1` in local browser storage. Normalization handles older records. Saved information includes character progress, word memory, observations, sessions, career evidence, milestones, Ai.ri preferences and up to 300 saved notes. Several display and practice preferences use separate storage keys.

A browser profile, hostname or port change can make progress appear absent. For example, localhost and 127.0.0.1 have separate storage even on the same port. Use export and import when moving progress. Clearing site data can remove the local record. No account-based cloud synchronization was identified in the reviewed save flow.

### Implementation map

| Area | Starting points |
| --- | --- |
| Navigation and persistence | [App](src/App.tsx), [save operations](src/engine/storage.ts), [shared types](src/types/kanji.ts) |
| Content | [Catalog](src/data/kanjiCatalog.ts), [lexicon](src/data/lexiconIndex.ts), [worlds](src/data/characterWorlds/characterWorlds.ts), [sentences](src/data/sentenceEngine.ts) |
| Recognition | [Mode 1](src/engine/mode1SmartEngine.ts), [facets](src/engine/kanjiFacetTracker.ts), [Forge](src/engine/typingForge.ts) |
| Context and reverse practice | [Queue builder](src/engine/mode2SmartEngine.ts), [adaptive plan](src/engine/mode2AdaptiveEngine.ts), [performance estimates](src/engine/mode2Psychometrics.ts) |
| Rescue and Kiwami | [Rescue](src/engine/specializedSmartEngine.ts), [scheduler](src/engine/scheduler.ts), [scoring](src/engine/scoring.ts) |
| Writing | [Dojo](src/engine/fudeDojoEngine.ts), [stroke evaluator](src/engine/kanjiStrokeEngine.ts), [pronunciation](src/engine/fudePronunciationDrill.ts) |
| Coaching | [Ai.ri dialogue](src/engine/airiFormula.ts), [Lumen](src/engine/airi/airiTacticalEconomy.ts), [voice direction](src/engine/airiVoiceDirector.ts) |
| Inference and cards | [Viterbi decoder](src/engine/viterbiCognitiveEngine.ts), [Aura 2.0](src/engine/aura2Engine.ts), [card renderer](src/components/ui/AuraEvolutionCard.tsx) |
| Account progression | [Career](src/engine/masteryCareer.ts), [ranks](src/engine/masteryRanks.ts), [XP](src/engine/masteryXp.ts), [training](src/engine/promotionTraining.ts), [journal](src/components/ui/PromotionStudio.tsx) |
| Optional services | [Express server](server.ts), [Japanese TTS](src/server/jpTtsServer.ts), [browser playback](src/utils/japaneseSpeech.ts) |
| Regression coverage | [Engine test suite](src/engine/engine.test.ts) |

## Review findings

**Strongest feature.** The same character can move from a meaning question to a story, then to typed recall, handwriting and a delayed check. The game retains enough separate evidence to tell a learner who recognizes a word from one who can reproduce it. That distinction is most useful when the next recommended action makes the missing skill obvious.

### Priorities for the next review

| Priority | Observation | Suggested acceptance check |
| --- | --- | --- |
| 1 · Language quality | Trial templates can produce implausible Japanese or carry an English gloss from an unrelated scene. One dusk sentence described noticing 早朝, meaning early morning. | Review sentence, reading, translation, target and distractors together. Reject ambiguous or implausible cards. |
| 2 · Progress clarity | An extra encounter can restart the 18-hour interval. A full bar can still require a trial or claim. | A returning learner can identify the eligible time and next action without reading a formula. |
| 3 · Coaching | The highest rank can still receive introductory guidance. | At Rank XII, prioritize actual retention gaps, seals or unfinished collection goals. |
| 4 · Aura and ceremony clarity | One screen counted 13 Aura types while another advertised 17 paths. The first preview showed Rank I moving to itself. | Reconcile labels with the class definitions, distinguish equipped and remembered Auras, and give the initial crest its own introduction. |
| 5 · Layout and access | The earned Rank IV ceremony required scrolling at 390 × 844. | Check long Japanese text, action visibility, keyboard navigation, reduced motion and both color themes. |
| 6 · Coverage and pacing | Scene records outnumber generated assets. Simulated saves can verify gates but cannot establish how real learners experience months of practice. | Audit missing art and follow learners across the first day, first week and first month. |

**Review scope.** This document combines source inspection, catalog counts, regression tests and the [recorded ranking playtest](MASTERY_REWORK.md). The earlier playtest used isolated saves for delayed and advanced conditions. It covered the four major promotion trials, replay, persistence, Ai.ri feedback and Aura memories. This review did not independently validate every translation, test live Gemini or voice availability, or measure educational outcomes.
