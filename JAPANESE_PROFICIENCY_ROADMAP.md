# KUROGANE | Living Japanese proficiency expansion

**Working title:** 黒鉄 · 生きた日本語 (Living Japanese)  
**Date:** 2026-12-24 · **Workspace:** `codex-exp` · **Status:** Development-team-revised product direction and implementation proposal, not an approved implementation.  
**Audience:** Siyun, Astra, and future Kurogane development agents.

> **North star:** Kurogane should teach the learner to use Japanese, not simply recognize Japanese characters. Kanji is the foundation. Communicating naturally, understanding unfamiliar Japanese media, and producing language independently are the destination.

This brief builds on [KUROGANE_FEATURE_REVIEW.md](KUROGANE_FEATURE_REVIEW.md), [MASTERY_REWORK.md](MASTERY_REWORK.md), and Dot's December 24 source-level mathematical audit. It deliberately does not prescribe a release number, commit code, or replace the established game. The proposed features, thresholds, content quantities, and phase boundaries require review before implementation.

## 1. Product transformation

Kurogane already has a sophisticated adaptive kanji engine, a visual identity, a cast of companions, and a mastery system. The next direction should turn that foundation into a **Japanese-language learning RPG**. The player should acquire usable language, not a disconnected inventory of meanings, glyphs, or canned translations. Learners with a basic grasp of kanji and Japanese should be able to enter the new mode immediately. It should begin with simple, memorable, high-impact sentences that are forgiving to learn and immediately useful.

### Target abilities

- Build original, well-formed Japanese sentences to express an intention, instead of selecting a missing kanji from a prewritten sentence. Start with accessible, enjoyable sentence-building activities so learners develop a foundation in how Japanese sentences are formed.
- Understand and use words in their real senses, grammatical constructions, collocations, and social contexts. Teach kana-only vocabulary, particles, endings, and common expressions even when they contain no target kanji. Connect known kanji to the kana, particles, words and natural expressions they commonly pair with.
- Communicate naturally in person and online: casual texting, neutral everyday Japanese, polite customer/service interactions, workplace language, and appropriate register changes. Progress beyond basic everyday Japanese.
- Understand native-paced speech, including reductions, omitted elements, fillers, backchannels, repairs, turn-taking, rhythm, and intonation.
- Read signs, instructions, messages, articles, manga, novels, and Japanese-only games without depending on English translation. Progress toward understanding natural spoken dialogue, videos, and lyrics in legitimately accessible Japanese media.
- Speak and write with increasing fluency, idiomaticity, and context sensitivity; make and maintain authentic Japanese-speaking relationships. Aim for sophisticated, natural Japanese that goes beyond routine foreign-language learner usage.


**Near-native ability is a long-term aspiration, not a guarantee.** A player should have a believable path toward communicating spontaneously and sounding natural to native Japanese speakers, including appropriate phrasing and clear pronunciation. Whether someone recognizes a nonnative accent is subjective and not an appropriate mandatory pass/fail test. Regional accents, individual style, and multilingual identity are not errors. Kurogane should never claim native proficiency or a guaranteed time-to-fluency merely from XP, kanji counts, or algorithmic estimates. 

### What this is not

- Not a larger pile of kanji or an additional vocabulary list with no meaningful use.
- Not a grammar encyclopedia, a generic chat bot, or a new collection of disconnected mini-games.
- Not 偽日本語: plausible-looking generated language without reliable grammatical, lexical, contextual, or cultural grounding.
- Not a replacement of existing Mode 1–4, the 12-rank mastery system, Bishoujo worlds, Ai.ri, or Aura 2.0.
- Not a promise to implement all speech, media, AI, and grammar systems in a single patch.

### Success definition

The learner can handle an encounter that the game has **never shown before**, without translations or answer tiles, using previously acquired language in a new context. A learner who recognizes 駅, understands 駅前, and can spontaneously say 「着いたら連絡してね」 has demonstrated more than three separate memorized definitions. The interface should make that competence visible. Build toward this progression from basic to advanced, using culturally familiar Japanese expressions to make the language more memorable while teaching their appropriate context and register.

## 2. What we have and why it is insufficient

The experimental branch has 2,227 kanji (2,136 Jōyō + 91 Frontier), 13,562 indexed spelling/reading pairs, 1,500 companion-path entries, 13 Aura classes, and 12 mastery ranks. Existing engines do meaningful work:

| Existing system | Value for the expansion | Boundary to address |
|---|---|---|
| Mode 1 and dual immersion | Meaning/readings, specific version blindspots, recall | Multiple-choice recognition is not sentence production |
| Golden Active Recall Forge | Typed words and readings, exact/fuzzy distinction | A word alone does not prove grammar or appropriate usage |
| Mode 2 / 2.5 | Context, vocabulary, sentence blanks, reverse recall | Learners mostly select answers, not create messages |
| Kiwami | Combined reading, writing and context challenge | A kanji seal cannot certify comprehensive language ability |
| Fude Dojo | Geometric stroke verification | Handwriting and typing are useful but not conversational proficiency |
| FSRS-style estimation, Bayesian tracking, EWMA, Viterbi | Personalized review priorities, uncertainty and latent state | Recognition evidence can inflate estimated language competence |
| Ai.ri, Lumen and Bishoujo scenes | Personalized coaching, game economy and memorable situations | Need reliable grammar, register and usage evidence |
| XP, rank, Auras | Persistent, rewarding progression | Avoid conflating game rewards with actual language ability |

**Development-team direction for Mode 2 and 2.5:** Both modes remain as they are, in the same sections of the main screen. The new expansion is the primary development and language-learning focus. Existing Mode 2/2.5 data can support aid, specialized redemption and Crucible activities involving kanji the learner has already learned.

### Critical mathematical and content audit, reproduced on the current code

The following results came from controlled in-memory probes of the experimental code, without changing source or player saves. Existing 43 automated tests, lint and production builds passed, so the new regression suite must cover what the old tests miss.

| Priority | Reproduced finding | Principal source(s) | Required correction |
|---|---|---|---|
| P0 | Seven correct repetitions of 駅, 5 seconds apart, pushed Mode 1 stability from 1 day to its 365-day cap; the latent model reached S5 after four. Career verification did not occur. | `mode1SmartEngine.ts`, `viterbiCognitiveEngine.ts` | Treat massed practice as short-term fluency, not evidence of year-long retention. Fit or calibrate memory updates using actual elapsed time. |
| P0 | After 30 days, Mode 1 retrievability was 0.409. One contextual answer restored it to 1.000 without retesting meaning/reading. | `storage.ts`, `mode1SmartEngine.ts`, `mode2Psychometrics.ts` | Separate relevant timestamps and evidence by skill; transfer only explicitly supported evidence. |
| P0 | Five hinted first-try observations over five days counted as five HMM clean streak events and four clean spaced reviews; Solaris T2 and Singularity T1 appeared. | `viterbiCognitiveEngine.ts`, `aura2Engine.ts` | Distinguish assisted practice from independent evidence in every downstream consumer. |
| P0 | Ai.ri context training awarded 68 XP versus 9 for a standard six-option new Mode 2 exercise; it also created no word memory or Mode 2 Bayesian update. | `promotionTraining.ts`, `storage.ts`, `masteryXp.ts` | Use the same canonical scoring/evidence pipeline for equivalent exercises. Word memories must be eligible for reverse practice when the criteria are met. |
| P1 | A player hitting par on 18 options (5.99 s) missed Enhanced No-Aid's fixed 4.2 s cutoff while a six-option player at par (3.42 s) qualified. | `mode2Psychometrics.ts`, `mode2AdaptiveEngine.ts` | Normalize speed with equivalent task par and account for reading length, device friction, and accessibility. |
| P0 | Perfect Kiwami reading and synthesis plus an 11-stroke shortfall still produced 85/100 and a seal, because drawing had a five-point floor. UI permits progressing after at least one accepted stroke. | `scoring.ts`, `Mode3Arena.tsx` | Require minimum independent competence per essential skill, including genuine completed writing. |
| P1 | Type-Bar's nominal clean-rep requirement uses all successful solves, including recovered ones. | `mode2AdaptiveEngine.ts`, `storage.ts` | Define and count qualifying clean repetitions separately from eventual success. |
| P1 | HMM replays only the latest 32 events with a fixed starting prior; prior historical trajectory is not represented by a saved posterior checkpoint. | `storage.ts`, `viterbiCognitiveEngine.ts` | Persist a versioned compact summary/checkpoint of older evidence; test a 33rd event and long-term recovery. |
| P0 | Promotion sentence templates can teach incorrect language, including 「夕暮れの道で美しいに気づいて足を止めた。」 and 「窓の外を見ながら早速を静かに思い出した。」 | `sentenceEngine.ts`, `promotionTraining.ts` | Curate and validate grammar, sense, collocation, register, reading, translation and distractors together. |
| P1 | Current Mode 2 candidate pools expose 4,054 distinct indexed spelling/reading pairs, 29.9% of the lexicon; the general lexicon fallback contributes zero additional slots under the default selection limit. | `mode2SmartEngine.ts`, `lexiconIndex.ts` | Add deliberate coverage and context generation for validated vocabulary, not just expand the raw index. |

Do not invalidate previously earned legacy crests or remove existing learning history to correct the model. Version any new evidence semantics and migrate conservatively. Preserve the current behavior of the protected profiles. Existing kanji rank thresholds remain intact unless Siyun explicitly approves changes.

## 3. Proposed language architecture: the Living Japanese Studio

The primary unit of progress becomes an **action the learner can accomplish**. The existing kanji catalog remains a rich foundation; all new language activities should reuse the learner's knowledge and lead back into it.

Rather than launching five independent modes immediately, ship a single integrated **Living Japanese Studio** inside Noir. Its daily route is selected by Ai.ri. Individual disciplines can be opened from the same hub. Names below are working names.

| Discipline | What the player does | Independent evidence |
|---|---|---|
| Language foundations | Discover words, senses, particles, sentence patterns, and connections between kana and kanji | Identify meaning; retrieve form from intention; understand examples |
| Sentence Forge | Build, transform, and write messages without tiles | Meaning fulfilled, morphology/syntax correct, context-sensitive expression |
| Living Conversation | Respond in writing with appropriate Japanese over several turns | Task completion, turn relevance, register, clarification, recovery |
| Listening (Ai.ri TTS) | Listen to Japanese through Ai.ri's existing text-to-speech and understand the expressions being taught | Comprehension and understanding of meaning |
| Media Immersion | Read or listen to unseen realistic content; extract chunks; use them in new situations | Main idea/detail, inference, transfer, reduced aid dependence |

The studio should include a learn/play distinction: a guided session permits discovery and remediation; an independent challenge tests transfer. Both are enjoyable and useful. Only qualifying evidence updates real proficiency milestones.

### Proposed player experience: one Japanese expression through the system

**Situation:** A friend asks where to meet tomorrow and how to stay in contact. This is a progression example, not the starting difficulty. The learner should first become comfortable with very basic sentence formation using nouns, adverbs and other foundational elements, then gradually move to more complex structures.

1. **Encounter.** Hina texts an illustrated casual exchange: 「明日、駅前で会わない？」 The learner hears the Japanese, then optionally reveals reading/meaning and identifies the intent.
2. **Explore.** Ai.ri explains that 駅前 is the place, で marks where the action occurs, 明日 is time, and 会わない？ functions as an invitation in this context. Contrast with 駅に着く (arriving at the station), rather than memorizing a universal particle-to-English translation.
3. **Construct.** Assemble the invitation from phrase chunks, then without tiles. Change tomorrow to Saturday, change the place, or respond rather than repeating verbatim.
4. **Transform.** Send an appropriate response to a friend: 「いいね。駅に着いたら連絡するね。」 Then express a similar intention politely to an unfamiliar person: 「駅に着いたらご連絡します。」
5. **Listen.** Hear Ai.ri's existing TTS read a Japanese sentence describing a meeting time/place. Identify the important information.
6. **Converse.** If the meeting is delayed, write an appropriate follow-up or suggest another time. Judge communicative success, not whether the response matches a single canned string.
7. **Transfer.** After a real interval, complete a different meeting scenario with unfamiliar names, places, and times. This tests whether the particle, conditional and phrases generalize.

All Japanese examples in this section are original illustrative proposals, not sourced recordings or released exercises. They still need native-speaker editorial review before becoming scored content.

## 4. Curriculum: teach how Japanese works at sentence and discourse level

Organize the curriculum by **communicative tasks and prerequisite skills**, with an internal language graph rather than a rigid kanji-count ladder. A learner with extensive kanji recognition may still need beginner sentence formation; a fluent speaker may need independent reading. Diagnose each separately.

The Japan Foundation's [JF Standard](https://www.jfstandard.jpf.go.jp/summaryen/ja/render.do) is the external reference for task-based Can-do objectives, communicative competence, and sociolinguistic/pragmatic competence. Use it as a design guide, not an official certification or a forced mapping of Kurogane ranks to CEFR/JLPT levels. Kurogane's existing difficulty stages can remain content bands.

| Layer | Demonstrable task | Concepts introduced | Example challenge |
|---|---|---|---|
| Foundation | Introduce oneself; ask a simple question; understand directions and time | Kana, morae, basic particles, です/ます, plain vs polite, nouns, verbs, adjectives | Ask where a shop is and understand the answer |
| Daily independence | Make plans, order, request, explain a simple problem | Verb groups and conjugations, tense, negation, て-form, desire, permission, request, relative clauses | Move a reservation or ask a friend to meet |
| Social fluency | Tell a story, react, explain preferences, navigate misunderstandings | と思う, の/んだ, conditionals, transitivity pairs, emphasis, omission, contractions, counters | Explain why you were late and suggest a new plan |
| Media independence | Follow a scene, game quest, work chat or article; discuss it | Modality, passive/causative, complex clauses, cohesion, discourse markers, inference | Summarize a new game quest in Japanese |
| Advanced nuance | Discuss abstract topics, interpret implication and switch register naturally | Honorifics/humble forms, hedging, indirect refusal, humor, idiom, slang, social distance, dialect exposure | Negotiate, disagree politely, and paraphrase naturally |

These bands are proposed Kurogane curriculum stages, not a guaranteed correspondence to proficiency exams. Each band should use multiple scenarios and novel assessment variants.

### Grammar should be a playable skill graph

- Each grammar node stores a stable ID, communicative function, required forms/slots, compatible grammatical categories, constraints, prerequisites, register, common confusions, positive examples, anti-examples and accepted alternatives.
- Teach clusters that learners actually need together: は vs が, に vs で, ている as progressive/resultative depending on verb, あげる/くれる/もらう perspective, 自動詞/他動詞, causative/passive, and polite/plain transformations.
- Teach connective structures and complete utterances, not isolated English labels. Include how subjects are omitted when context establishes them and when ambiguity requires clarification.
- Include particles and frequent kana-only expressions in the lexicon without trying to force a kanji focus.
- A sentence task must permit multiple correct natural responses whenever they fulfill the same intent. Avoid declaring one native Japanese variant the only answer.
- Make the language skill graph dynamic and visible to the learner, with detailed tracking and informative telemetry showing how their Japanese develops across skills, not just how many items they completed.

### Vocabulary must become usage-aware

A word is not simply a spelling, reading and English gloss. Introduce a stable sense-level layer linked to existing word IDs:

- lemma, reading, written variants, kana-preferred forms, POS and inflection group;
- separate senses, frequency by register/domain where reliable, typical collocations and particle frames;
- natural phrasing, semantic contrasts, politeness, social relationship and medium (spoken/chat/written);
- example/counterexample pairs with verified readings, translation and provenance;
- source review status and confidence; explicit labels for invented teaching examples, editorial examples, and licensed authentic excerpts.

Example: teach 「写真を撮る」 as a usable chunk, not simply 撮 = take. Teach 「気になる」 vs 「気にする」 and the social context of 「お疲れさまです」, rather than treating each as a generic dictionary translation. The learner should retrieve whole chunks and recombine them, then learn when not to use them.

Do not rewrite existing lexicon IDs or insert entries in a way that changes saved discovery references. Build a stable mapping/migration layer and audit the prior vocabulary expansion plan before adding new words.

## 5. Authentic Japanese and source quality

Authenticity is a **content pipeline and evaluation process**, not a claim that a model always speaks like a native Japanese person. Keep contemporary language and genre distinctions. Casual X/LINE/chat, real conversation, formal Japanese, gaming/anime speech, and song language should be separately labeled. Fictional character speech and lyrics may be stylized; learners must not assume everything heard in entertainment is appropriate in daily life.

### Source strategy (research references first, licensing separate)

| Source / resource | Potential educational use | Integration consideration |
|---|---|---|
| [NINJAL BCCWJ](https://clrd.ninjal.ac.jp/bccwj/en/) | Written register, frequency, morphology and collocations | Corpus access and commercial use terms must be verified; access does not imply redistribution rights |
| [NINJAL Everyday Japanese Conversation (CEJC)](https://www.ninjal.ac.jp/english/research/cr-project/project-3/institute/spoken-language/) | Actual speech, turn-taking, fillers, spontaneous language and register | Verify corpus agreement, consent, attribution and audio/video restrictions before ingesting anything |
| [Japan Foundation Irodori](https://www.irodori.jpf.go.jp/en/about.html) and [JF Can-do](https://www.kyozai.jpf.go.jp/kyozai/help/about/jfscando/en/render.do) | Real-life curriculum and assessment design | Use as references. Check [Irodori terms](https://www.irodori.jpf.go.jp/en/privacy.html) before adapting or distributing content |
| [OJAD](https://www.gavo.t.u-tokyo.ac.jp/ojad/eng/pages/home) | Research/reference for Tokyo Japanese pitch accent and contextual prosody | Verify permitted use of data/audio; do not copy or automate ingestion without rights |
| Consenting native Japanese speakers, licensed recordings, original reviewed dialogue | Diverse voices, age/register, natural conversational examples and evaluation | Secure consent, rights, speaker metadata and native editorial review |
| Public Japanese media, user-authorized examples | Personal comprehension practice and cultural context | Public availability is not permission to reproduce copyrighted content; use links, commentary, appropriately licensed material or user-authorized files |

For song comprehension, teach grammar, vocabulary and listening strategies independently using original or appropriately licensed spoken examples. Support user-authorized audio/material for personal study under applicable rights; do not fetch, reproduce, reconstruct, distribute or embed protected songs or substitute copies. Any required licenses for media, quotations, recordings, or voice use must be established before shipping. The same distinction applies to copyrighted game/anime dialogue and online posts. Do not scrape or retain private conversations, impersonate speakers, or collect personal data unnecessarily.

### Quality gate

Every learning item has a review state: draft → linguistically reviewed → audio/text aligned if relevant → approved for practice → approved for assessment. AI can propose candidates or feedback, but high-stakes assessment items require verified ground truth and native review. Do not teach generated placeholders or use unverified content to award mastery. A useful validation suite should cover:

- grammatical category agreement and morphology; no adjective dropped into a noun slot;
- meaning, collocation, particle frame and register in a specific context;
- kana/kanji and reading consistency; irregular compounds and whole-word readings instead of fabricated character splits;
- well-aligned translation, speaker intent, visual and scene continuity;
- no answer leakage, ambiguous distractors or unjustified rejection of valid alternatives;
- source, license, dialect and reviewer provenance.

For example, the current generated 「美しいに気づいて」 is unsuitable as a scored sentence. An original candidate for editorial review is 「夕暮れの景色があまりにも美しくて、足を止めた。」. Likewise, teach 早速 in a plausible action such as 「早速、予約した。」 rather than treating it as an object noun.

## 6. New learning mechanics

### 6.1 Sentence Forge: constructive output

Use existing Forge's active recall philosophy, not just its string matcher. The learner receives an intention or situation and produces language through levels of support:

1. Guided explanation: show form, role, reading and meaning.
2. Phrase assembly: arrange meaningful chunks; fill particles or endings.
3. Inflection and transformation: select the correct form and transform a sentence for time, politeness, person or intent.
4. Typed composition: express the intention without tiles. Accept valid alternate order, omission and paraphrase.
5. Open transfer: generate an original response to a new scenario, possibly across several turns.

Separate **intent/task success**, grammar, lexical sense/collocation, register, and intelligibility/readability. Feedback identifies exactly which skill is missing. A valid but slightly less idiomatic response should receive credit and an optional natural alternative. A grammatical answer that misses the intended task should not pass. Classify uncertain judgments as review/practice rather than false or certified. Deterministic checks for constrained tasks should live offline and use approved alternatives. Optional AI evaluation may provide explanations and support open output, with confidence and grounded references; model output alone cannot certify native fluency.

### 6.2 Conversation

Ai.ri can step in after a learner requests help or reaches an appropriate review moment. Preserve her established persona: observant, restrained, substantive, with no generic praise or upfront smiling. She should explain why a sentence sounds stiff, ambiguous or rude, and offer a different register, not force a word-for-word translation. The learner can disable English support gradually while still having a recovery path.

### 6.3 Listening support through Ai.ri

Use Ai.ri's existing TTS for Japanese audio and instruction. The intended learner already has foundational pronunciation knowledge, so this expansion does not include speaking practice, pronunciation training or spoken assessment. Keep the focus on understanding, sentence formation and authentic written Japanese.

## 7. Unified evidence and scheduling (proposed, not implemented)

The current 12 mastery ranks already separate explicit achievements from game XP. Extend that philosophy: **do not create another prestige ladder until the language evidence is coherent**. A learner can have high kanji mastery and still be a beginner in conversation.

Suggested knowledge units: character, word sense, multiword expression, grammar function, discourse/register skill, and Can-do task. Represent relationships explicitly in a directed skill graph. A known reading can support a sentence; it cannot automatically prove production or listening.

### Canonical event contract

All modes should eventually emit the same versioned event shape. A candidate schema:

```ts
type EvidenceEvent = {
  id: string; timestamp: number; activity: string; itemId: string;
  skillsTested: Array<{ id: string; facet: string }>;
  outcome: "independent" | "assisted" | "recovered" | "partial" | "failed" | "studied" | "uncertain";
  attemptCount: number; aids: string[]; elapsedMs?: number; parMs?: number;
  contentRevision: string; rubricRevision: string;
  taskSuccess?: boolean; reviewStatus: "practice" | "verified";
}
```

This is a conceptual interface, not a migration contract. Implement idempotently; validate evidence at capture and apply only relevant skill updates. An answer should be recorded once rather than duplicating mastery when multiple subsystems consume it. Separate last exposure from last meaningful tested retrieval for each facet. Retain enough history, or a mathematically valid versioned posterior checkpoint, for reproducible longitudinal estimates. Do not retroactively certify abilities from old aggregate counters.

### Memory model correction

Current Mode 1/2 Beta-Binomial and EWMA diagnostics are useful. The FSRS-style retention function is R(t,S)=1/(1+t/(9S)); for a chosen target retrievability r, its corresponding interval is t=9S(1/r−1). This follows mathematically from the current curve, but does not validate the growth rules or imply a fixed optimal target.

- Keep short-term practice gains separate from long-term retention, and require meaningful elapsed intervals for consolidation credit. Repeated copies of a prompt must not rapidly increase evidence for remembering it days later.
- Evaluate a fitted FSRS implementation or a rigorously tested time-dependent alternative rather than inventing additional uncalibrated multipliers. See [FSRS algorithm background](https://github.com/open-spaced-repetition/free-spaced-repetition-scheduler). Keep Kurogane's multimodal HMM and UI if they add value, but calibrate observations and transfer effects.
- Retain separate facet clocks for recognition, reading, usage, sentence production, and listening. Cross-facet inference is optional, bounded and explicitly labeled as an estimate, never silent verification.
- Treat HMM forward posterior versus Viterbi best path and entropy-derived confidence as diagnostics. Model confidence is not validated proficiency. Test priors, normalized transition rows, long gaps, history truncation, missed/assisted outcomes, and sensitivity to choice density.
- Scheduler should combine due-item urgency with missing prerequisites, uncertainty, learner goals, and an appropriate discovery/exposure budget. Respect the 18-hour, 7-day and 30-day career evidence semantics and show due times; do not steer learners into needless resets. Support deliberate practice while clearly distinguishing it from delayed assessment.
- Use task-specific response time par / actual pace ratio rather than an absolute speed gate for every modality. Do not reward guessing or penalize thoughtful production and accessibility needs.
- Evaluate retention prediction on blinded delayed outcomes using calibration plots, Brier score/negative log-likelihood and holdout learners/items. Compare simpler baselines. Numerical thresholds should be proposals until data supports them.

### Proficiency rules and telemetry

Show a dynamic, multidimensional skill graph and informative telemetry instead of a single language-level percentage. Suggested facets: vocabulary comprehension, grammar/formation, reading, listening, written interaction, register/pragmatics, and production transfer. A Can-do becomes estimated-ready or independently demonstrated only when multiple suitably distinct tasks support it, including a delayed or novel test for retention where appropriate.

Rubric example for a scenario: intent fulfilled (essential), grammaticality (0–4), lexical naturalness (0–4), register appropriateness (0–4), and communication clarity (0–4). Require the essential task outcome and relevant minimum facet standards; do not hide a failed core skill behind a high average. Score assisted/rehearsal results transparently, without equating them to independent mastery. These proposed dimensions and numbers are starting points for native-speaker calibration, not production thresholds.

Use **Can-do cards** as visible milestones, e.g. “I can arrange an outing in casual Japanese,” with recent evidence, weak components, delayed retest status and examples. Avoid creating an official JLPT/CEFR equivalence from game progress. Track transfer accuracy on unseen tasks, recall after time, independent completion, register selection, listening comprehension without transcript, and learner-reported ability in real Japanese situations. Long-term evidence should include real people, not only synthetic perfect answers.

## 8. Recommended roadmap

Astra should first inspect source contracts and propose an execution plan. All quantities below are suggested scope controls and should change if QA or native content quality requires it.

| Phase | Scope | Exit condition |
|---|---|---|
| 0 · Learning integrity | Reproduce and address audit findings; shared evidence contract, stable IDs, separate clocks/clean outcomes, calibrated stability, canonical word/XP path, Kiwami/Type-Bar gates, regression fixtures. | No demonstrated inflation/false certification in the repro cases; old saves and gameplay remain valid; 43+ existing tests and new regressions pass. |
| 1 · Sentence Forge vertical slice | One polished end-to-end “making plans” route; 8–12 communicative functions, about 30–50 reviewed sense-level items and expressions, roughly 40–60 authored/reviewed exercises with unseen variants. Include particles, conjugation, constrained construction, independent typing, Ai.ri feedback, XP and delayed recall. | A learner with basic Japanese knowledge can understand, construct, transform, answer and transfer expressions without English tiles; multiple valid Japanese responses work. |
| 2 · Living Conversations and vocabulary | Reuse the same graph and event pipeline for additional daily-life arcs; curate POS, senses, collocations and register; use existing Bishoujo personalities and world art; add targeted vocabulary breadth based on genuine use. | Multi-turn objectives with valid alternate replies and accurate remediation; no silent generative ground-truth errors; integrated reverse recall. |
| 3 · Listening support | Use Ai.ri's existing TTS to support comprehension of Japanese words, phrases and sentences. No speaking or pronunciation study in this expansion. | Audio aligns with reviewed Japanese text and supports understanding. |
| 4 · Immersion studio | Media-oriented reading, in-game menus and dialogue, cultural/pragmatic interpretation, unfamiliar material and learner-authorized sources. | Evidence of novel content understanding rather than memorized lines; robust source provenance and no unauthorized protected content. |
| 5 · Advanced proficiency | Expanded conversational register, discourse, native-speaker feedback and real-world Can-do portfolio, with learner research and calibration. | Independent task completion across skills with delayed/novel verification; human-reviewed language quality and honest proficiency labels. |

**Recommended next actual release: Phase 0 plus a narrow vertical slice of Phase 1.** The biggest risk is building an ambitious conversation UI on top of evidence and sentences we already know can be wrong. Do not turn this into a multi-month engine rewrite with no playable delivery. Fix the blocking integrity issues; then ship one complete, genuinely useful language experience from encounter to independent transfer. Iterate from actual experience.

## 9. Acceptance tests for the first release

### Technical and evidence regressions

- Seven rapid repeated correct meaning answers cannot claim year-long stability or count as seven independent delayed recalls. Compare massed versus genuinely spaced scenarios.
- A context solve does not reset a separate reading/meaning clock; eligible transfer is explicit and limited.
- Hints, study-first, partial and recovered outcomes never masquerade as independent evidence. A genuinely assisted solve can still earn practice rewards.
- An equivalent context exercise through Ai.ri and Mode 2 uses the same canonical word memory/evidence and XP rules. Verify Mode 2.5 eligibility, save round trips, and deduplication.
- Keep Mode 2 and 2.5 intact on the main screen. Use their existing data for specialized Crucible and redemption support where the relevant kanji has already been learned; the new expansion remains the primary focus.
- Compare equally accurate players at equivalent relative par across choice counts; enhanced difficulty and score should not be biased toward arbitrary grid size.
- Type-Bar requires real qualifying reps, and Kiwami cannot certify missing essential writing even with perfect other sections.
- The 33rd HMM event and compact save round trip do not discard relevant older evidence; migration preserves earned cosmetic/rank records. No duplicate rewards on replay.
- New document and content revisions are versioned; stable word/sense/grammar IDs survive content additions.

### Language and experience regressions

- Given several different correct Japanese responses, each fulfilling the intended task and register, the system accepts appropriate variants and explains distinctions.
- Correctly reject meaningful errors such as using the wrong particle for a location vs destination, or incorrect conjugation. Offer an understandable explanation and an unaided retry using a *different* example.
- Test entirely kana-only expressions, inflection, omission, punctuation, IME input, common spellings, and unknown/review-needed responses. No English-only or answer-tile dependency for final transfer.
- Test naturalness, collocation, register, and translation with a native reviewer. No staged exercise reaches assessment until all fields pass.
- Complete an original interaction with changed time, place and partner; after the interval, respond to a novel situation without hints. Include both recognition and production tests, then check actual retention.
- Check keyboard, mobile, light/dark mode, audio accessibility, input latency and separate test saves. Keep protected classic profiles, Noir aesthetics and clear Rescue artwork intact.
- Existing mandatory gates: `npm.cmd run lint`, `npx.cmd tsx --test src/engine/engine.test.ts`, `npm.cmd run build`. Use mocked optional generated help during QA; do not call the live Gemini endpoints unless the owner explicitly requests a live test.


---

**Decision to protect:** Kurogane's strongest identity is a serious cognitive learning engine wrapped in an expressive Japanese RPG, with a companion who remembers and reacts to what the learner actually did. Keep the visual appeal and depth, but make every reward increasingly correspond to an ability the player can carry into the real Japanese-speaking world.

