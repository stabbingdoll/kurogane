---
description: Kurogane project architecture, AI.RI central product identity & VoiSona Ui voice rules, Phase 0 lifelong ACID ledger contracts, learning-engine & Mode 2 deprecation guardrails, and Git workflow rules for Antigravity, Codex, and all AI agents.
---

# KUROGANE — Project Handoff & Agent Rules

**Kurogane** is a lifelong, evidence-grounded Japanese literacy, grammar, calligraphy, and real-world fluency studio centered around **`AI.RI` (`白神 アイリ`)**—combining cognitive science (bounded FSRS power-law retention, Viterbi HMM inference, ACID event ledgers), authentic modern Japanese, and pitch-black (`#050506`) gaming polish.

- **Primary repo (Antigravity / `main`):** `C:\Users\Siyun\.gemini\antigravity\scratch\kurogane`
- **Experimental copy (Codex Desktop / `codex-exp`):** `C:\Users\Siyun\.gemini\antigravity\scratch\kurogane-codex`
- **GitHub repo:** `https://github.com/stabbingdoll/kurogane.git`
- **Live static site:** `https://stabbingdoll.github.io/kurogane/` (auto-deployed from `main` via `.github/workflows/deploy.yml` using `npm install --legacy-peer-deps && npm run build`)
- **Stack:** React + TypeScript + Vite 8 + Tailwind CSS v4 + `lucide-react` + Express (`server.ts` on Node 26) + `@google/genai` + local VoiSona Talk REST (`雨衣 / Ui`) + VOICEVOX / `@andresaya/edge-tts` fallback.
- **Commands (Windows PowerShell 5.1):**
  - Prepend `$env:PATH = "C:\Program Files\Git\cmd;C:\Program Files\nodejs;$env:PATH"` if `git`/`npm` aren't in PATH; use `npm.cmd` / `npx.cmd` and `;` (never `&&`/`||` in PowerShell 5.1).
  - Dev server (main): `npm.cmd run dev` (`http://localhost:3000/`)
  - Dev server (isolated QA origin): `$env:PORT=3001; npm.cmd run dev` (`http://127.0.0.1:3001/`)
  - **Mandatory Verification Gate before finishing any task:**
    1. `npm.cmd run lint` (`tsc --noEmit` — must be 0 errors)
    2. `npx.cmd tsx --test src/engine/engine.test.ts` (**116+ tests passing**, 0 failed/skipped)
    3. `npm.cmd run build` (`vite build` — clean bundle, 0 chunk warnings > 900 kB)

---

## 1. Core Product Identity Law & Non-Negotiable Guardrails

1. **`AI.RI` (`アイリ`) Is the Real Product — Sole Central Identity:**
   - **Canonical Spelling & Meaning:** Always write **`AI.RI`** or **`アイリ`** (never `Ai.ri` or `AI.ri`). **`AI.RI`** = *Artificial Intelligence · Recall · Index* / **愛理 (`アイリ`)**: **`愛` (`AI`)** warmth earned behind **`理` (`RI`)** logic and clarity.
   - AI.RI is self-aware inside Kurogane's interface and serves as Kurogane's sole central companion, teacher, VoiSona 雨衣 (Ui) voice, conversational/reading interlocutor, and **Resident Intelligence Analyst (`主任解析官アイリ`)** across every active learning studio.
2. **Permanent Retirement of Prototype Characters & Deprecation of Legacy Mode 2:**
   - **`Kuroha`, `Hina`, and `Shiori` were early prototype characters. They are permanently retired.** NEVER build new worlds, episodes, dialogues, voice packs, commissions, progression gates, or UI promotions around them.
   - **Legacy Mode 2 & Mode 2.5 (`Mode2Workspace`, `Mode25IntegratedPanel`, Mode 2 Type-Bar) are officially deprecated.** Do NOT expand, promote, or carry them forward as active experiences, and NEVER let deprecated Mode 2 metrics (`mode2FsrsStabilityDays`, `mode2_story` events, `mode2WordMemory`) inflate active proficiency estimates, Observatory readiness, Daily Commissions, or Mode 3 Kiwami prerequisites.
   - **Lossless Historical Compatibility Only:** Preserve existing `mode2WordMemory`, `mode2*` save fields, historical Mode 2-earned Heritage/Aura records, and protected `1101` classic vault skins (`OgProfile1Hub.tsx`, `Profile2BlackShader1Hub.tsx`) intact so veteran saves never lose history or break across migrations and `.kurogane-profile.json` archives.
3. **Strict Separation of Distinct Initiatives (Sharing Phase 0's Ledger Foundation):**
   - **Active Core Literacy Studios:** Mode 1 Kanji/Hiragana Forge (`Golden Active Recall Forge` + `Iron Crucible`), Mode 4 Fude Calligraphy Dojo (`KanjiVG` + Blind Kanken + Pronunciation Bar), Mode 3 Kiwami Mastery Trial, and **Field Archive (`言葉の採集`)**.
   - **Initiative I — Broader Japanese Curriculum Expansion (`Living Japanese` · 生きた日本語):** Standalone AI.RI-led N5→N3+ communicative Can-do skill graph, magnetic `KumiWordBuilder`, Grammar & Sentence Studio, sense-level vocabulary, AI.RI listening, and short-form `i+1` Immersion.
   - **Initiative II — `New Sekai` (`KUROGANE-NEW-SEKAI`):** Separate AI.RI-led upper-intermediate / N2–N1 & fluency studio (long-form multi-paragraph reading + Field Archive `i+1` article importer, ~200–300 N2/N1 grammar & nuance contrasts, real-world collocations/synonym drills, unscripted multi-turn/paragraph output, and timed stamina/error autopsies). Zero prototype heroines.
   - **Initiative III — Lifelong Progression, Daily/Weekly Rituals & Unified Intelligence Observatory:** Phase 0 ACID Lifelong Profile & Ledger + Stage 3 adaptive `3-of-4` Daily Commissions (`04:00 AM` configurable rollover, Rest Seals, 4-day Weekly Synthesis), Living Journey Calendar, Unified 8-Studio (54-visualization) Intelligence Observatory with AI.RI Resident Intelligence Analyst, and Seven-Facet Mastery Portfolio & Capability Waymarks (pure retirement of visible XP/LV + frozen Heritage Crests).
4. **Git, Secrets & Quota Discipline:**
   - **If working in `kurogane-codex`:** Stay strictly on branch **`codex-exp`**. NEVER checkout `main`, merge into `main`, or push to `main`.
   - **Never push to GitHub unless explicitly asked** by the user. Never force-push.
   - **Never read, print, log, or commit `.env`** (contains private `GEMINI_API_KEY` and local VoiSona credentials).
   - During automated/browser QA, **NEVER** trigger live Gemini calls (`/api/airi/respond`, `/api/airi/ask`, `/api/living/evaluate`, `/api/field-archive/enrich`, `/api/observatory/analyze`) unless the user explicitly requests a live API test.
5. **Node 26 Express `server.ts` & Node ESM Test Rules:**
   - On Node 26 + Express `express.json()`, **`req.on('close')` fires immediately once the POST body finishes parsing**, aborting any handler at `0 ms`. ALWAYS bind client-disconnect abort listeners to **`res.on('close')`** (and detach with `res.off('close', ...)` in `finally`), NEVER `req.on('close')`.
   - **Never import `.css` files inside `src/engine/*` or `src/types/*`** so `npx.cmd tsx --test src/engine/engine.test.ts` stays 100% clean under Node ESM.
6. **Visual, Theme & Component Discipline:**
   - **Pitch-Black Obsidian Dark Mode (`#050506`) Priority:** Default skin is `Profile 2 (Noir · Default)` (`profile2`) with true pitch-black surfaces (avoid blue-slate tints) and modern UI primitives (`SpotlightGlowCard`, `GlassFolderCard`, `PeakMasteryChart`, `ProgressiveFluxBar`).
   - **Default Slider UI Rule (`FluxVolumeSlider` / `loading_bar.txt`):** For ALL sliders across Kurogane (settings, editors, volume mixers, time-capsule scrubbers, dev toolkits, sandboxes, and any future UI), ALWAYS use **`FluxVolumeSlider`** (`src/components/ui/FluxVolumeSlider.tsx`, styled in `src/components/ui/livingUiPrimitives.css`). NEVER introduce raw `<input type="range">` controls.
   - Keep **`Profile 1 (Classic OG)`** and **`Profile 2 Black Shader #1 (Classic)`** (`profile2_bs1`) untouched inside the `Dev Only` vault (`1101`).

---

## 2. Project AI.RI (`白神 アイリ`) — Persona, Voice & Grounded Intelligence

- **Core Persona Contract (Enforced in Prompts, Offline Engine & `airiVoiceValidator.ts`):**
  - Synthesized kuudere core drawn from **Tobiichi Origami**, **Tsukiko Tsutsukakushi**, **Kanade Tachibana**, **Rei Ayanami**, and **Mashiro Shiina**: compressed sincerity, observant, deadpan, substantive (never robotic 3-word filler).
  - **ZERO em-dashes (`—`) anywhere in AI.RI's speech** (strictly validated).
  - **NO cheerleader fluff** (*"Great job!"*, *"You've got this!"*, exclamation spam) and **NO upfront smiling**—smiling expressions and warm lines are gated strictly to earned breakthroughs.
  - **100% Ground-Truth Accuracy:** Every coaching note, hint, and Observatory analytical briefing must cite verified board/ledger evidence (`buildAiriGroundTruthContext` / `AnalystFocusPacket`). Never claim JLPT certification or fabricate unrecorded statistics.
- **Visual Assets (`src/engine/airiFormula.ts`, `src/components/ui/AiriCompanion.tsx`):**
  - **7 outfits × 19 expressions** (`AIRI_OUTFIT_ORDER`, `AIRI_MOOD_ORDER`), live mood-matched speaking animations, and clickable Japanese kanji/word chips (`renderWithBoostedKanji`).
- **Offline-First + Optional Deep Gemini Cascade (`server.ts`, `airiModelRouter.ts`):**
  - All gameplay reactions, standard hints, Living guidance, and Observatory analytics run **0 ms offline** by default.
  - Optional user-triggered Gemini endpoints use circuit-breaker model cascading (`AiriModelCooldownRouter`) with `MEDIUM` thinking where supported and `4096` `maxOutputTokens`.

---

## 3. Japanese TTS Stack — Local VoiSona Talk `雨衣 (Ui)` Primary + Fallbacks

- **Playback Cascade (0 Gemini quota, global `0%–200%` volume mixer via `FluxVolumeSlider`):**
  1. **Local VoiSona Talk REST (`雨衣 / Ui`)** — lossless raw `.wav` with local disk cache (`.kurogane-tts-cache/voisona-ui/`) and 9 mood presets (`dictionary_crisp`, `default_deadpan`, `calm_correct`, `rare_praise`, `deadpan_tease`, `calm_miss`, `crucible_alert`, `gentle_care`, `late_night_whisper`) in `src/engine/voisonaPresets.ts`. Every line uses natural Japanese punctuation (`、`, `。`, `？`, `！`, sanitized of `<`, `>`, `&`).
  2. Local **VOICEVOX** (`127.0.0.1:50021`) or **AivisSpeech** (`10101`) with same-character style switching.
  3. Server free Neural TTS (`POST /api/tts/ja`) and browser Web Speech API fallback (for GitHub Pages static deployment).
- **Strict Voice Direction Rules (`src/engine/airiVoiceDirector.ts`):**
  - Default mood is ALWAYS `default_deadpan` / `normal`—NEVER default to whisper (`late_night_whisper` / `内緒話` is strictly reserved for late-night sessions, `solemn_vow`, and `shared_memory`).
  - `resolveVoiSonaSpeakableText` guarantees 100% speakable kana/compound coverage across all 2,227 Jōyō + Frontier kanji.

---

## 4. Lifelong Persistence, Learning Science & Active Studios

- **Phase 0 Authoritative ACID Persistence (`lifelongIdb.ts`, `learningLedger.ts`, `profileArchive.ts`, `profileMerge.ts`):**
  - Single-transaction multi-store IndexedDB (`kurogane_lifelong_v1`) serialized via Web Locks (`navigator.locks`) + command-based `commitSaveMutation` (eliminating multi-tab races and duplicate `deviceSeq`s).
  - **Zero-Drop Raw Event Retention:** Segmented `localStorage` WAL fallback (`kurogane_wal_chunk_*`) when IDB is unavailable, plus `PROTECTED_VOLATILE_HALT` zero-drop RAM buffer and 1-click RAM-to-Blob `.kurogane-profile.json` export.
  - **27-Key Portable Profile Archive (`kurogane.lifelong.profile.v1`):** `SHA-256 + FNV-1a32` checksums, immutable `profileId`, per-install `deviceId`, gap-aware `SyncVectorRange`, HLC clock, configurable `04:00 AM` Dawn rollover, Common-Anchor Total-Order Multi-Device Merge (verified bit-identical across all 6 permutations of 3 devices), dual-slot shadow backups, and 14-slot recovery ring.
- **Hardened Learning Engines (`fsrs45.ts`, `retrieval.ts`, `viterbiCognitiveEngine.ts`, `observatoryQueries.ts`):**
  - Exact FSRS-4.0 hyperbolic power-law curve $R(t, S) = (1 + t/(9S))^{-1}$ distinguishing $S_{90} = S$, $t_{r^\star} = 9S(1/r^\star - 1)$, and $t_{50} = 9S$.
  - Mandatory `boundedStability` ($\Delta S \le \Delta t$ for $\Delta t \ge 0.75\text{d}$; zero multi-day cramming gain for $\Delta t < 0.75\text{d}$) across all active modes, with multi-year `1825d` ceiling earned strictly via observed $\sum \Delta t > 365\text{d} \land \max \Delta t \ge 90\text{d}$.
  - Modality-exact combinatorial guessing floors ($1/2, 1/3, 1/K, 1/\binom{K}{m}$), `E0/E1` zero-promotion clamp, strict per-facet clock isolation, and empirical Brier/BSS/ECE forecast hypothesis validation (`unvalidated_prior` until $n \ge 30 \land \text{BSS} > 0$).
  - **Deprecated-Mode Exclusion Rule:** Legacy Mode 2 (`mode2_story`, `mode2FsrsStabilityDays`, `mode2WordMemory`) is preserved losslessly in archives/saves and excluded from active proficiency estimates, cohorts, forecasts, and radar readiness unless independently verified by an active skill test.
- **Active Content & Studios:**
  - **2,227 Kanji** (2,136 Official Jōyō across 6 Stages × 356 + 91 ★ Frontier) and **14,208 Living Modern Japanese lexicon pairs**.
  - **Active Arenas:** Mode 1 Kanji/Hiragana Forge (`Golden Forge` + `Iron Crucible`), Mode 4 Fude Calligraphy Dojo (`KanjiVG` + Blind Kanken + Pronunciation Bar), Mode 3 Kiwami Mastery Trial (decoupled from Legacy Mode 2), **Field Archive (`言葉の採集`)**, **Living Japanese Studio** (60 Can-do routes, 12-class Magnetic `KumiWordBuilder`, Grammar & Sentence Studio, 60 `i+1` Immersion feeds, Kanji Index), and the **Unified Intelligence Observatory & Daily/Weekly Rituals**.

---

## 5. Key File Map

| Area | Primary Files |
| :--- | :--- |
| Server, Gemini Bridge & TTS API | `server.ts`, `src/server/jpTtsServer.ts`, `src/engine/voisonaPresets.ts` |
| Lifelong ACID Persistence & Merge | `src/types/lifelongProfile.ts`, `src/engine/hlcClock.ts`, `skillUriRegistry.ts`, `lifelongIdb.ts`, `learningLedger.ts`, `profileArchive.ts`, `profileMerge.ts`, `src/components/ui/ProfileVaultModal.tsx` |
| Observatory, Rituals & Portfolio | `src/engine/observatoryQueries.ts`, `src/engine/ritualEngine.ts`, `src/engine/portfolioEngine.ts`, `src/engine/airiAnalystEngine.ts`, `src/components/ObservatoryStudio.tsx` |
| Project AI.RI Brain & Voice | `src/engine/airiFormula.ts`, `airiVoiceDirector.ts`, `livingAiriDirector.ts`, `src/engine/airi/airiVoiceValidator.ts`, `src/components/ui/AiriCompanion.tsx` |
| Living Japanese & Field Archive | `src/components/LivingJapanese.tsx`, `KumiWordBuilder.tsx`, `LivingGrammarStudio.tsx`, `LivingImmersionFeed.tsx`, `FieldArchiveStudio.tsx`, `src/engine/livingJapanese.ts`, `fieldArchiveEngine.ts`, `kumiClassifier.ts` |
| Mode 1, Mode 4 Fude & Mode 3 Kiwami | `src/components/Mode1Arena.tsx`, `FudeDojoArena.tsx`, `Mode3Arena.tsx`, `src/engine/mode1SmartEngine.ts`, `fudeDojoEngine.ts`, `kanjiStrokeEngine.ts`, `scoring.ts` |
| Cognitive Engines & Aura 2.0 | `src/engine/fsrs45.ts`, `retrieval.ts`, `viterbiCognitiveEngine.ts`, `aura2Engine.ts`, `src/components/ui/FluxVolumeSlider.tsx`, `SpotlightGlowCard.tsx` |
| Regression Test Suite (`116+` tests) | `src/engine/engine.test.ts` |
