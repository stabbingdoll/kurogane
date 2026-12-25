# Kurogane · Living Japanese Phase 2 Implementation & Overseer Report

**Branch:** `codex-exp` (`C:\Users\Siyun\.gemini\antigravity\scratch\kurogane-codex`)  
**Preview:** `http://localhost:3001/` (QA isolated on `http://127.0.0.1:3001/`)  
**Status:** Phase 0, Phase 1, and Phase 2 complete, independently audited, elevated, and live-verified by Antigravity.

---

## 1. Inherited Baseline from Astra 6.3 XHigh (Verified)

Astra's Phase 0/1/2 foundation was sound and mathematically disciplined:
- **Phase 0 (Learning Integrity & Mastery Rework):** Separate retrieval clocks (`retrieval.ts`), clean-vs-assisted evidence separation, spaced stability caps, Viterbi posterior checkpoints across the 32-event window, canonical Ai.ri context / promotion word memory & XP (`promotionTraining.ts`, `promotionContext.ts`), stricter Kiwami and Type-Bar gates, and compact save packing.
- **Phase 1 (Making Plans Vertical Slice):** 10 progressive routes, 60 activities, 74 sense/expression entries, guided assembly, listening, transformations, independent Japanese transfer, and 18-hour delayed recall (`livingPlans.ts`, `livingJapanese.ts`).
- **Phase 2 (Living Worlds, Kanji Index & Full-Screen Noir):**
  - 12 branching episodes across **Out with Hina (街歩き)**, **After class with Shiori (放課後)**, and **Across town with Kuroha (街の移動)** = **22 total routes**.
  - Full-screen `screen.view === 'living'` studio (`LivingJapanese.tsx`, `LivingIndex.tsx`, `LivingCompanion.tsx`, `living.css`) wired to Kurogane's shared `AiriCompanion`, `VoiceCastToggle`, `DisplayTweakerToggle`, `SoundToggle`, `ThemeModeToggle`, and `KanjiCodexModal`.
  - Baseline passed `tsc --noEmit`, `71/71` unit tests, and `vite build` cleanly before Astra's usage limit interrupted final browser playtesting.

---

## 2. Independent Audit Findings & Antigravity Elevations

After a full source-level audit and two live browser playtests on `http://127.0.0.1:3001/`, Antigravity resolved every functional, linguistic, audio, and visual gap found:

### A. Language Authenticity & Branch Evaluation Architecture
1. **Explicit `branchSplit` Branch Routing (`src/data/livingWorlds.ts`, `src/engine/livingJapanese.ts`, `src/components/LivingJapanese.tsx`):**
   - Replaced the brittle `alternatives.slice(2)` / `choice * 2` assumption with explicit `branch0` / `branch1` lists and `world.branchSplit`, fixing both branch classification and `lj-history` quote lookup when branches have >2 accepted variants.
2. **Expanded Natural Spoken & Polite Japanese Variants + Contrasts (`src/data/livingWorlds.ts`, `src/engine/livingJapanese.ts`):**
   - Added natural polite/casual equivalents across all 12 Phase 2 episodes (e.g., `紅茶にします`, `アイスティーにする`, `コーヒーにします`, `ミルクを入れてください`, `氷抜きにして`, `写真を撮っていい`, `撮ってもいいですか`, `載せないでください`, `傘貸して`, `明日返します`, `急行に乗り換えます`, `次の駅で降りる予定です`, `スマホを電車に忘れました`, `電車の中に財布を忘れました`, `学生証でいいですか`, etc.).
   - Added **17 new curated usage records** (bringing Phase 2 curated usage records from **192 → 209** and total deduplicated Living Japanese indexed word pairs from **13,632 → 13,644**, with 100% all-kana equivalence verified across every branch).
   - Updated `normalize()` to cleanly ignore Japanese wave dash (`〜`/`～`), ellipsis (`…`), and interpunct (`・`), and strengthened particle contrast checks (`電車で忘れました` → explains `に` vs `で`; `各駅停車で乗ります` → explains `に` for boarding).

### B. Listening, Reverse Recall & Kurogane System Continuity
3. **0.8× Slow Listening Playback (`src/components/LivingJapanese.tsx`, `src/components/LivingCompanion.tsx`):**
   - Added a **`0.8× slower`** playback button right alongside `Play message` on Listening steps, wired through VOICEVOX / Neural TTS (`rate: 0.78`) with `data-sfx="custom"` so UI clicks never talk over Japanese audio.
4. **Reverse Recall Progressive Clue (`Ask Ai.ri`) & Live Index Metrics (`src/components/LivingIndex.tsx`):**
   - Added a progressive **`Ask Ai.ri`** clue inside Reverse Recall (`WordPrompt`) showing mora count, opening kana (`「こ…」`), and a spoiler-safe masked context frame (`「[ ? ]を注文する」`), transparently logged as `aids: ['coach']` (`assisted`, never falsely `independent`).
   - Updated the Kanji Index header to display the exact live `wordBank.size` (**`13,644 indexed word pairs`** instead of the legacy `LEXICON_TOTAL_COUNT`), added live Kurogane mastery/seen status dots onto the 2,227-kanji grid, and guarded `kanjiWords.get(active)?.length ?? 0` and `Journal` route lookups.
5. **Kurogane Sound Effects, Multi-Archetype Ai.ri & Living VOICEVOX Feedback (`src/components/LivingCompanion.tsx`, `src/components/LivingJapanese.tsx`, `src/components/LivingIndex.tsx`):**
   - Replaced hardcoded `archetype: 'rei'` and static 5-line leads with multi-archetype Ai.ri synthesis (Origami / Tsukiko / Mashiro / Kanade / Rei — zero em-dashes, no cheerleader filler, no upfront smiling).
   - Wired Kurogane's *MiSide × Frutiger Aero* sound engine (`perfect`, `correct`, `wrong`, `choiceSelect`, `learned`, `hint`, `kanjiAcquainted`) + short mood-synced VOICEVOX responses (`happy` on matches/summaries, `normal` on calm corrections — never ASMR whisper default).
6. **Noir Visual Continuity & Light Mode Contrast Fixes (`src/components/living.css`, `src/components/ui/DisplayTweakerToggle.tsx`, `VoiceCastToggle.tsx`, `AiriCompanion.tsx`):**
   - Added Kurogane's signature `<GlowingEffect />` mouse-tracking borders across `LivingLaunch`, Exercise, Conversations hero, Skill Graph detail, Kanji Index detail, and Reverse Recall cards.
   - Fixed **Light Mode contrast bugs** caught in live QA: `DisplayTweakerToggle` popover no longer renders white-on-white in Light Mode; `VoiceCastToggle` header pill, Ai.ri's `猫使ビィ (ノーマル)` pill, emote badge (`ヒント展開`), and speech bubble are now high-contrast in both Light and Dark themes.
   - Added `word-break: keep-all; overflow-wrap: break-word; line-break: strict;` on Japanese exercise prompts (`h2[lang="ja"]`) and raised `.lj-settings` popover z-index (`60`) so popovers never clip behind panels.

---

## 3. Verification Matrix

### Automated Suite & Hygiene
| Check | Result |
| --- | --- |
| `npm.cmd run lint` (`tsc --noEmit`) | **Exit 0** (0 errors) |
| `npx.cmd tsx --test src/engine/engine.test.ts` | **72 passed, 0 failed, 0 skipped** |
| `npm.cmd run build` (`vite build`) | **Exit 0** (`883 ms`) |
| `git diff --check` | **Clean** |

### Live Browser QA (`http://127.0.0.1:3001/`, 0 `/api/airi/respond` calls, 0 runtime JS errors)
| Flow Tested | Verified Outcome |
| --- | --- |
| Interrupted checkpoint: Kuroha `Change trains` (`Build` → `Listen` → `Choose` wrong `新宿に乗り換えます` → `に`/`で` correction → kana `しんじゅくでのりかえます` → `Reply` `急行に乗ります`) | **Passed** (`+4`, `+12`, `+4`, `+12` XP; `/api/tts/ja` HTTP `200`) |
| Kanji Index `乗換` → select `換` → `Open Codex` → close Codex | **Passed** (`換` selection preserved cleanly on return) |
| Hina `Choose a drink` (`0.8× slower` listening + polite wave-dash branch `コーヒーにします〜` → milk follow-up `コーヒーね。ミルクはどうする？`) | **Passed** (`/api/tts/ja` HTTP `200`, exact branch-1 transition) |
| Kanji Index live count & Reverse Recall `Ask Ai.ri` clue (`紅茶` → `4 hiragana · opens with 「こ…」` + `Context: [ ? ]を注文する` → `こうちゃ`) | **Passed** (`13,644 indexed word pairs`, `Matched · assisted`, never falsely independent) |
| Light Mode + `DisplayTweakerToggle` popover + `VoiceCastToggle` + `AiriCompanion` voice pill & speech bubble | **Passed** (crisp dark-on-light contrast, zero blank white box) |
| Mobile `390×844` & Desktop `1280×720` Dark Mode Noir presentation | **Passed** (clean wrap, zero horizontal overflow) |

*Editorial status note:* All 22 routes and 209 curated usage records are original practice material (`reviewStatus: 'practice'`), structurally and all-kana regression-tested, pending native-speaker editorial sign-off before formal proficiency certification.

---

## 4. Recommended Next Steps for Kurogane

1. **Merge `codex-exp` cleanly into `main` (Checkpoint Release):** Phase 0 + Phase 1 + Phase 2 are verified, non-breaking (legacy saves & classic profiles intact), and ready for an intentional review-and-merge commit onto `main` whenever Siyun gives the green light.
2. **Phase 3 — Voiced Bishoujo Cast & Listening Immersion:** Assign distinct VOICEVOX speaker profiles to **Kuroha**, **Hina**, and **Shiori** (so each companion speaks her own lines in Living Japanese *and* Mode 2/2.5 with her own character voice!) and add an **Audio-First Listening Challenge** mode where kanji stay hidden until you comprehend the spoken Japanese.
3. **Phase 4 — "i+1" Real-World Immersion Reader & Bundle Code-Splitting:** Build a short-form X/LINE/News/Anime snippet reader powered by the 13,644-word Living Modern Japanese index (targeting kanji the learner knows + 1–2 new targets), paired with Vite `React.lazy` code-splitting to cut the `3.7 MB` single JS bundle below `650 KB` initial load.
