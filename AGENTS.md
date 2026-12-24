---
description: Kurogane Kanji project architecture, Project Ai.ri personality & voice rules, learning-engine contracts, TTS/Gemini backend guardrails, and Git workflow rules for Antigravity, Codex, and all AI agents.
---

# Kurogane Kanji — Project Handoff & Agent Rules

**Kurogane Kanji** is a Japanese kanji, reading, calligraphy, and living-vocabulary training studio with VN / Bishoujo / gacha-grade gaming polish backed by real cognitive science.

- **Primary repo (Antigravity / `main`):** `C:\Users\Siyun\.gemini\antigravity\scratch\kurogane`
- **Experimental copy (Codex Desktop / `codex-exp`):** `C:\Users\Siyun\.gemini\antigravity\scratch\kurogane-codex`
- **GitHub repo:** `https://github.com/stabbingdoll/kurogane.git`
- **Live static site:** `https://stabbingdoll.github.io/kurogane/` (auto-deployed from `main` via `.github/workflows/deploy.yml` using `npm install --legacy-peer-deps && npm run build`)
- **Stack:** React + TypeScript + Vite 8 + Tailwind CSS v4 + `lucide-react` + Express (`server.ts` on Node 26) + `@google/genai` + `@andresaya/edge-tts` + local VOICEVOX/AivisSpeech bridge.
- **Commands (Windows PowerShell 5.1):**
  - Prepend `$env:PATH = "C:\Program Files\Git\cmd;C:\Program Files\nodejs;$env:PATH"` if `git`/`npm` aren't in PATH; use `npm.cmd` / `npx.cmd` and `;` (never `&&`/`||` in PowerShell 5.1).
  - Dev server (main): `npm.cmd run dev` (`http://localhost:3000/`)
  - Dev server (Codex copy, separate `localStorage`): `$env:PORT=3001; npm.cmd run dev` (`http://localhost:3001/`)
  - **Mandatory Verification Gate before finishing any task:**
    1. `npm.cmd run lint` (`tsc --noEmit` — must be 0 errors)
    2. `npx.cmd tsx --test src/engine/engine.test.ts` (**35/35** tests passing)
    3. `npm.cmd run build` (`vite build` — clean bundle)

---

## 1. Non-Negotiable Rules & Safety Guardrails

1. **Git & Branch Discipline:**
   - **If working in `kurogane-codex`:** Stay strictly on branch **`codex-exp`**. NEVER checkout `main`, merge into `main`, or push to `main`.
   - **Never push to GitHub unless explicitly asked** by the user. Never force-push.
   - **Never read, print, log, or commit `.env`** (contains private `GEMINI_API_KEY`).
   - Do not commit untracked `package-lock.json` unless `package.json` dependencies intentionally changed.
2. **Zero Gemini Quota Waste During Automated QA:**
   - During browser or automated verification, NEVER click **Upgraded Gemini Hint** (`airi-shop-deep_gemini`) or call `/api/airi/respond` / `/api/airi/ask` unless the user explicitly requests a live Gemini test.
3. **Node 26 Express `server.ts` Critical Rule:**
   - On Node 26 + Express `express.json()`, **`req.on('close')` fires immediately once the POST body finishes parsing**, aborting any handler at `0 ms`. ALWAYS bind client-disconnect abort listeners to **`res.on('close')`** (and remove them with `res.off('close', ...)` in `finally`), NEVER `req.on('close')`.
4. **Terminology & Visual Discipline:**
   - Refer to Kuroha, Hina, and Shiori in **UI copy** as **Bishoujo** (or companions), **never "Heroine"** (internal code identifiers can stay as-is).
   - Keep **Specialized Situational Rescue** free of girl icons, chibi banter, and overlays over 16:9 scene artwork.
   - Keep **`Profile 1 (Classic OG)`** and **`Profile 2 Black Shader #1 (Classic)`** (`profile2_bs1`) untouched in the `Dev Only` vault (`1101`). Default skin is `Profile 2 (Noir · Default)` (`profile2`).
   - Mode 2 / Starter World scene art lives on **Cloudflare R2** — do not commit large image packs into git.

---

## 2. Project Ai.ri (`白神 アイリ`) — Personality, Hint Economy & Gemini Architecture

- **Core Persona Contract (Strictly Enforced in Prompts, Offline Engine & Validators):**
  - Synthesized kuudere core drawn from **Tobiichi Origami**, **Tsukiko Tsutsukakushi**, **Kanade Tachibana**, **Rei Ayanami**, and **Mashiro Shiina**: compressed sincerity, zero performative fluff, observant, deadpan, and **talkative with real substance** (not a robotic 3-word template).
  - **ZERO em-dashes (`—`) anywhere in Ai.ri's speech** (enforced by `src/engine/airi/airiVoiceValidator.ts`).
  - **NO cheerleader filler** (*"Great job!"*, *"You've got this!"*, *"Take your time."*, exclamation spam) and **NO upfront smiling** — smiling chibis/lines are gated to rare earned moments only.
  - **100% Ground-Truth Accuracy:** Every hint, wrong-answer explanation, and skip reveal must tie strictly to the active board's verified kanji meanings/readings (`buildAiriGroundTruthContext` in `src/engine/airiFormula.ts`), distinguishing near-synonyms (`内`: *within/inside*) from genuinely distinct meanings.
- **Visual Assets (`src/engine/airiFormula.ts`, `src/components/ui/AiriCompanion.tsx`):**
  - **7 outfits × 19 expressions** (`AIRI_OUTFIT_ORDER`, `AIRI_MOOD_ORDER`), with live mood-matched speaking animations (`airi-anim-speaking-*`) and interactive clickable Japanese kanji/word chips (`renderWithBoostedKanji`).
  - Masked cloze fragments (`「あん + [ ? ]」`) and partial onsets (`「し…」`) render as plain inline pills without speaker buttons so only complete pronounceable words are tap-to-speak.
- **Offline-First + Optional Deep Gemini Cascade (`server.ts`, `src/engine/airi/airiModelMeta.ts`, `airiModelRouter.ts`):**
  - All instant turn reactions, choice feedback, and standard shop hints run **0 ms offline** by default.
  - **✦ Upgraded Deep Gemini Hint (`6 ◆`)** and **Post-Card Ask-Ai.ri (`AiriPostCardAsk.tsx`)** call `/api/airi/respond` and `/api/airi/ask` with per-model quota/503 circuit-breaker cooldowns (`AiriModelCooldownRouter`) cascading:
    `gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` (`MEDIUM` thinking where supported, `4096` `maxOutputTokens` so thinking never truncates JSON).
- **Lumen (`◆`) Push-Your-Luck Economy & Escalating Non-Duplicate Hints (`src/engine/airi/airiTacticalEconomy.ts`, `src/engine/kanjiFacetTracker.ts`, `Mode1Arena.tsx`):**
  - Adaptive starting Lumen pool calibrated to stage, round count, difficulty, choice density, and unseen/weak ratios; hintless Momentum streaks, **3rd-hint auto-clear (2 decoys)** bonus, **Study First & Re-Queue (+4 ◆)**, **Trace-to-Recharge (+4/+5 ◆)**, and **Iron Crucible Survival (5 ♥ · ×1.45 XP · 6 Crucible Badges)**.
  - All offline shop buttons (**Sense Map / Meaning Hook**, **Scene Clue / Word Bridge**, **Word Link / Sound Shape**) track `focusTarget` and escalate cleanly across Passes 0 → 1 → 2 (`buildMaskedCompoundClue`, `buildPhoneticShapeClue`, `buildBroadHiraganaHook`) with a **universal duplicate guard + automatic Lumen refund** if a button has exhausted every distinct angle.

---

## 3. Dual VOICEVOX + Neural Seiyuu Japanese TTS (`airiVoiceDirector.ts`, `jpTtsServer.ts`, `japaneseSpeech.ts`)

- **Playback Cascade (0 Gemini quota):**
  1. Local **VOICEVOX** (`127.0.0.1:50021`) or **AivisSpeech** (`10101`) — automatic **same-character style switching** across 4 emotions (e.g., `ナースロボ＿タイプＴ`: `normal`→`ノーマル`, `happy`→`楽々`, `alert`→`恐怖`, `whisper`→`内緒話`).
  2. Server free Neural Seiyuu (`POST /api/tts/ja` via `ja-JP-NanamiNeural` with disk + client `AudioBuffer` cache and Web Audio formant + airy high-shelf sculpting for `Yuki Soft · 歌愛風`).
  3. Browser Web Speech API fallback (for GitHub Pages static deployment).
- **Strict Voice Direction Rules (`src/engine/airiVoiceDirector.ts`):**
  - **Default mood is ALWAYS `normal` (`ノーマル`)** for hints, explanations, and normal misses — **NEVER default to ASMR `whisper` (`内緒話`)** (reserved strictly for `midnight_coffee`, `solemn_vow`, `shared_memory`, and late-night session completions).
  - **Real Japanese Choice Callouts:** Clicking any English or Hiragana choice resolves its authentic Japanese reading (`五`/`"five"` → `ご`, `先`/`"ahead"` → `さき`, wrong `"sea"` → `海` → `うみ`) via `resolveSpokenJapaneseForChoice` — never awkward English katakana.
  - **Wired Gameplay Voice Hooks:** Opening line, right/partial/wrong choice callouts, **3×/5×/8+ streaks & comebacks**, shop hint quips, Golden Active Recall Forge entries, Give Up reveals, Study First, Trace completion, 14s hesitation nudge, notable card opens (final card / leech / shared-cast), 19-pose preview drawer, and **End-of-Round Debrief (`RoundSummary.tsx`)** with clickable replay.
  - **Live Header Tag:** Both `AiriCompanion.tsx` (`airi-active-voice-tag`) and `RoundSummary.tsx` (`summary-airi-voice-tag`) display the persistent mood-colored VOICEVOX voice+style pill (`🔊 猫使ビィ (ノーマル)` / `🔊 ナースロボ＿タイプＴ (楽々)`).

---

## 4. Kanji Catalog, Living Lexicon & All Game Modes

- **Complete Official Jōyō Catalog (`src/data/kanjiCatalog.ts`, `joyoCompleteRaw.ts`, `joyoStagePlacement.ts`):**
  - **2,136 Official Jōyō kanji** distributed evenly across **6 balanced Stages (356 kanji each, 4 Acts × 89)** + **91 ★ Frontier** bonus kanji = **2,227 total kanji**.
- **Living Modern Japanese Lexicon (`src/data/lexiconIndex.ts`, `lexiconModernLiving.ts`):**
  - **13,562 verified Japanese words** (`10,525` daily · `1,440` shinto · `1,597` anime), cross-indexed by kanji and stage.
  - `lexiconModernLiving.ts` prioritizes living contemporary Japanese (everyday travel/life, X/LINE, Niconico/VTuber/anime/gaming fandom, JP news/economy/work) right behind Heroine Path words, with archaic/obscure JMdict junk purged and regression-tested.
- **Learning Modes:**
  - **Mode 1 (`Mode1Arena.tsx`, `mode1SmartEngine.ts`, `kanjiFacetTracker.ts`):** Strict single-choice-at-a-time flow across **English Meanings**, **Hiragana Readings & Words**, and **Dual Immersion Mix** (tracks single-version blindspots where a learner knows English but not readings or vice-versa), plus **Recommended Setup Preset**, **Golden Active Recall Forge (`GoldenTypingBar.tsx`)**, and **Iron Crucible Survival**.
  - **Mode 2.0 & 2.5 (`Mode2Workspace.tsx`, `Mode25IntegratedPanel.tsx`):** Bounded customizable sessions across Kuroha (600 words), Shiori (500), and Hina (400) = 1,500 curated words & 195 scenes, with Type-Bar Promotion Trials and 152 Bishoujo hints.
  - **Mode 3 · Kiwami Mastery Trial (`Mode3Arena.tsx`):** High-stakes mastery verification.
  - **Mode 4 · Fude Calligraphy Dojo (`FudeDojoArena.tsx`, `fudeDojoEngine.ts`, `kanjiStrokeEngine.ts`, `StrokePracticePad.tsx`, `FudePronunciationBar.tsx`):** Real **KanjiVG** stroke verification, progressive practice drill scaffolding with persistent `localStorage` Guide toggle (`Guide Off` remembered), standalone **Pronunciation Typing Bar**, and **Blind Kanken Exam** (meaning/hiragana-only writing that awakens Rank III Sumi calligraphy auras only upon true blind graduation).
  - **Specialized Situational Rescue (`SpecializedLessonArena.tsx`):** Real Mode 2 situational sentences for failing kanji (no mnemonics, no girls/mascots, uncovered 16:9 scene art).
- **Viterbi HMM × Aura 2.0 (`viterbiCognitiveEngine.ts`, `aura2Engine.ts`, `auraEssencePrototype.ts`, `AuraEvolutionCard.tsx`):**
  - Live production cognitive state & 5-rank physical-material/holographic aura evolution across all modes, Kanji Codex, Showcase, and Telemetry Command Center, paired with the 50-sound *MiSide × Frutiger Aero* Web Audio synth (`soundEngine.ts`).

---

## 5. Key File Map

| Area | Primary Files |
| :--- | :--- |
| Server, Gemini Bridge & TTS API | `server.ts`, `src/server/jpTtsServer.ts`, `src/server/r2Client.ts` |
| App Root, Audio, Theme & Save | `src/App.tsx`, `src/index.css`, `src/engine/storage.ts`, `soundEngine.ts`, `colorMode.ts` |
| Project Ai.ri Brain & UI | `src/engine/airiFormula.ts`, `src/engine/airi/airiModelMeta.ts`, `airiModelRouter.ts`, `airiTacticalEconomy.ts`, `airiVoiceValidator.ts`, `src/components/ui/AiriCompanion.tsx`, `AiriPostCardAsk.tsx` |
| VOICEVOX & Neural TTS | `src/engine/airiVoiceDirector.ts`, `src/engine/jpVoiceCatalog.ts`, `src/utils/japaneseSpeech.ts`, `src/components/ui/VoiceCastToggle.tsx` |
| Kanji Catalog & Living Lexicon | `src/data/kanjiCatalog.ts`, `joyoCompleteRaw.ts`, `joyoStagePlacement.ts`, `lexiconIndex.ts`, `lexiconModernLiving.ts`, `lexiconJoyoExpansion.ts` |
| Mode 1 & Hiragana Facets | `src/components/Mode1Arena.tsx`, `RoundSummary.tsx`, `src/engine/mode1SmartEngine.ts`, `kanjiFacetTracker.ts` |
| Mode 4 Fude Dojo & KanjiVG | `src/components/FudeDojoArena.tsx`, `StrokePracticePad.tsx`, `FudePronunciationBar.tsx`, `src/engine/fudeDojoEngine.ts`, `kanjiStrokeEngine.ts`, `fudePronunciationDrill.ts` |
| Mode 2 / 2.5 / Rescue / Mode 3 | `src/components/Mode2Workspace.tsx`, `Mode25IntegratedPanel.tsx`, `SpecializedLessonArena.tsx`, `Mode3Arena.tsx`, `src/engine/mode2SmartEngine.ts` |
| Viterbi × Aura 2.0 & Skins | `src/engine/viterbiCognitiveEngine.ts`, `aura2Engine.ts`, `auraEssencePrototype.ts`, `src/components/ui/AuraEvolutionCard.tsx`, `src/components/skins/OgProfile2Hub.tsx` |
| Regression Test Suite (35 tests) | `src/engine/engine.test.ts` |
