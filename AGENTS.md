---
description: Kurogane Kanji project architecture, design preferences, learning-engine contracts, and workflow guardrails for all AI agents and Studio sessions.
---

# Kurogane Kanji — Project Handoff & Agent Rules

**Kurogane Kanji** is a Japanese kanji & vocabulary learning web app with VN / Bishoujo / gacha-grade gaming polish designed for otakus and gamers.

- **Local repo:** `C:\Users\Siyun\.gemini\antigravity\scratch\kurogane`
- **GitHub repo:** `https://github.com/stabbingdoll/kurogane.git` (`main` branch)
- **Live site:** `https://stabbingdoll.github.io/kurogane/` (auto-deployed from `main` via `.github/workflows/deploy.yml` using `npm install --legacy-peer-deps && npm run build`)
- **Sync status:** **Viterbi HMM × Aura 2.0** is now **LIVE across the entire game** and pushed to `origin/main` (persisted `viterbiHistory` logs in `storage.ts`, live evolving `AuraEvolutionCard` in Mode 1, Mode 3, Specialized Rescue, Kanji Codex Atlas & Dossier, Aura 2.0 5-Rank Showcase, Telemetry Command Center, plus the `Viterbi Engine Sim` inside `Dev Only` `1101`).
- **Stack:** React + TypeScript + Vite + Tailwind CSS + `lucide-react` (zero external animation/audio bloat: WebGL shader, WebGL2 3D Warp Carousel, 2D canvas neon banner, 2D physical-material/holographic Aura card renderer, CSS glow borders, and 50-sound Web Audio synthesizer are all self-contained).
- **Commands (Windows PowerShell 5.1):**
  - Prepend `$env:PATH = "C:\Program Files\Git\cmd;C:\Program Files\nodejs;$env:PATH"` if `git`/`npm` aren't in PATH; use `npm.cmd` and `;` (never `&&`/`||` in PowerShell 5.1).
  - Dev server: `npm.cmd run dev` (`http://localhost:3000/`)
  - Typecheck: `npm.cmd run lint` (`tsc --noEmit`)
  - Production build: `npm.cmd run build` (`vite build`)

---

## 1. Core User Preferences & Non-Negotiable Rules

1. **Terminology & Vibe:**
   - Refer to the characters (Kuroha, Hina, Shiori) in **UI copy** as **Bishoujo** (or companions), **never "Heroine"** (internal code identifiers can stay as-is).
   - Tone: crisp, tactile, gamified cyberpunk-noir / gacha polish backed by **real cognitive science & math** — never fake or arbitrary numbers.
2. **Git & Push Discipline:**
   - **Never push to GitHub unless explicitly asked** (keep local experiments on `http://localhost:3000/` first).
   - **Never force-push** and do not commit untracked `package-lock.json` unless `package.json` dependencies intentionally changed.
   - Always verify `npm.cmd run lint` and `npm.cmd run build` pass cleanly before committing/pushing.
3. **Aura 2.0 + Viterbi HMM Production Architecture (LIVE):**
   - `src/engine/viterbiCognitiveEngine.ts` + `src/engine/aura2Engine.ts` are now the active production Aura & Cognitive Mastery backbone (`storage.ts` records compact `viterbiHistory` across all 8 gameplay outcome recorders, and `evaluateLiveKanjiAura2` seamlessly bridges any legacy saves).
   - Mode 1, Mode 3, Specialized Rescue, Kanji Codex (`KanjiCodexModal.tsx`), `AuraShowcaseModal.tsx`, and `masteryRanks.ts` all render/compute live **Viterbi × Aura 2.0** cards & prestige scores.
4. **Preserved UI Checkpoints:**
   - Keep **`Profile 1 (Classic OG)`** and **`Profile 2 Black Shader #1 (Classic)`** (`profile2_bs1`) untouched inside the Dev Only vault as historical checkpoints.
   - Keep `Profile 2 (Noir · Default)` (`profile2`) as the default main menu (`kurogane_ui_skin_v3` in `src/engine/uiSkin.ts`).
5. **External Media / R2 Assets:**
   - Mode 2 / Starter World scene artwork and character art live on **Cloudflare R2** (external URLs) — keep the git repo lightweight; do not commit large image packs.
   - Never cover scene artwork with text overlays, badges, or dark scrims (especially in Specialized Rescue).
6. **No Girl Icons / Chibi Clutter Where Removed:**
   - Keep girl icons removed from the kanji/learned sections and **skip girls/mascots/banter entirely in Specialized Rescue**.

---

## 2. UI & Visual Architecture

- **Default Main Menu (`src/components/skins/OgProfile2Hub.tsx`, `src/engine/uiSkin.ts`):**
  - Pitch-black obsidian aesthetic with subtle white-gray gradient box outlines (`8px` crisp box corners on panels; **squircle** rounded-pill choices for interactive answers).
  - **Top Cyberpunk Neon Banner (`src/components/ui/NeonKatakanaSandbox.tsx`, `NeonKatakanaPreloader.tsx`):**
    - Seamless rain-persistent canvas that cycles `黒鉄` + the player's actual learned Words & Kanji in-place (no full animation reset on transitions).
    - Clicking the banner opens **Codex & 6,022 Lexicon** focused on the shown kanji/word.
    - Top-left: minimal `鉄 KUROGANE` pill (clicking opens Auras / Codex / Dev Profiles popover). **Do not** re-add the `Auras · Codex` sub-badge or bottom `< KANJI X/Y >` pill — the user explicitly removed both.
    - Top-right: **`?` Quick Guide** (`AppGuideModal.tsx`) · **Sound Toggle** (`SoundToggle.tsx`) · **`[System | Light | Dark]` Theme Toggle** (`ThemeModeToggle.tsx`).
  - **4-Card Clickable Telemetry Strip (`Profile2TelemetryStrip.tsx` + `TelemetryCommandModal.tsx`):**
    - Mastery Rank (with evolving SVG crest from `MasteryRankCrest.tsx`), Kanji Seen/Acq, Lexicon & Auras, and Kiwami Seals — all clickable to open a 4-tab Command Center modal.
  - **Interactive Effects (`profile2EffectsStore.ts`, `GlowingEffect.tsx`, `FlameButton.tsx`, `ShaderAnimation.tsx`):**
    - Mouse-tracking conic glow borders (`GlowingEffect`), directional hover lights (`FlameHoverCard` / `FlameInteractiveTile`) with fade-out slider so glow never sticks after mouse leave, and one-shot WebGL stage-click cell burst (`ShaderAnimation`, tuned defaults in `profile2EffectsStore.ts` + dedicated bright Light Mode variant with zero dark blotches).
    - Every effect supports **Dark + Light theme presets**, **per-box lock-in/customization**, and **saved user color presets**.
  - **Dark / Light / System Theming (`src/engine/colorMode.ts`, `src/index.css`):**
    - Every surface, modal, lesson arena, banner, hover light, and shader must remain high-contrast and clean in both Dark and Light modes.
  - **Password-Locked `Dev Only` Vault (`1101`) — 6 Tabs (`src/engine/devAuth.ts`, `DevOnlyPinModal.tsx`, `OgProfile2Hub.tsx`):**
    1. **`Aura Evolution Card`** (`AuraEvolutionSandbox.tsx`) — Aura 2.0 v4.5 Vertical 5-Rank Prestige & Pokémon Secret-Rare Holo Studio (isolated prototype).
    2. **`3D Warp Sandbox`** (`WarpCarouselSandbox.tsx` + `WarpCarousel.tsx`) — WebGL2 3D Warp Carousel sandbox.
    3. **`Sound Lab (50)`** (`SoundLabPanel.tsx`) — Live 50-sound *MiSide × Frutiger Aero* synth audition board + 4 studio sliders (`Master Volume`, `Aero Shimmer Reverb`, `MiSide Tape Nostalgia`, `Glassy Brightness`).
    4. **`Button Sandbox`** (`ButtonSandboxPack.tsx`) — Metallic, Primitive, Apple Tahoe Liquid Glass, Flame & Shader button prototypes.
    5. **`Neon Banner`** — Live editor for the top cyberpunk katakana banner.
    6. **`UI Profiles`** (`SkinSwitcherBar.tsx`) — Preserved UI skin checkpoints + draggable `GlobalEffectsEditor.tsx` & Inspect Box element picker.

---

## 3. Aura 2.0 Prototype Architecture (Dev-Only — Strictly Isolated)

- **Files:** `src/engine/auraEssencePrototype.ts`, `src/components/ui/AuraEvolutionCard.tsx`, `src/components/ui/AuraEvolutionSandbox.tsx`.
- **Core Concept:** Every Kanji card begins as an **Empty Vessel (Tier 0)** — minimal contour outline + hollow white Kanji stroke — and physically evolves through **5 Independent Tiers (T1–T5)** across **10 Zero-Overlap Cosmic & Physical-Material Auras** organized into **5 Vertical Prestige Ranks**, each owning a **dedicated visual channel** to eliminate diminishing returns when multiple Auras stack:
  - **RANK I · Stellar Color Splash** (`BASE COLOR CANVAS`):
    - **Starlight · 星光** (*Cobalt Blue*) — Cobalt B-spline bloom + drifting starfield.
    - **Sakura · 桜星** (*Sakura Rose*) — Rose-magenta bloom + drifting sakura petals.
    - **Aurora · 極翠** (*Northern Teal*) — Swaying vertical Northern Lights curtains + rotating precision cyber-dial ring.
  - **RANK II · Energy & Flare Phenomena** (`LIGHT & FLARE LAYER`):
    - **Solaris · 太陽嵐** (*Molten Orange*) — Deep volcanic molten orange + expanding solar corona shockwaves.
    - **Redshift · 赤方偏移** (*Cosmic Crimson*) — Blood-obsidian crimson + cursor-reactive horizontal anamorphic cinema lens flare & bokeh ring.
  - **RANK III · Physical Real-Object Materials** (`PHYSICAL SUBSTRATE`):
    - **Mercury · 水銀鏡** (*Liquid Chrome*) — Brushed titanium anisotropic grain, sweeping cursor-reactive specular chrome reflection band, machined metallic bevel rim, and engraved liquid-chrome Kanji.
    - **Eclipse · 金環蝕** (*Black & 24K Gold*) — Pitch-black obsidian ceramic core, blazing 24K annular solar eclipse ring, tilt-glinting molten gold kintsugi veins, and rising gold embers.
  - **RANK IV · Cosmic Optical Anomalies** (`OPTICAL DISTORTION`):
    - **Quasar · 紫外線** (*Ultraviolet*) — Royal ultraviolet nebula + true RGB chromatic aberration split + telemetry crosshair & ghost echo glyph.
    - **Singularity · 事象地平** (*Black Hole*) — Gravitational event-horizon void core + tilt-reactive golden-violet accretion halo.
  - **RANK V · Sovereign Endgame** (`SECRET-RARE HOLO FOIL`):
    - **Celestial · 極 · 天極** (*Holographic Prism*) — Full Japanese Pokémon Secret-Rare / Tera-ex holographic overhaul: sculpted silver-rainbow prismatic outer border frame with machined inner bezel, pre-baked etched concentric guilloché/topographic foil ridges, multi-band diagonal rainbow diffraction light sweeps, Tera-crystal geometric corner shards, twinkling 4-point `✦` holo starbursts, and stamped iridescent chrome-rainbow Kanji + `極` crest.
- **Anti-Diminishing-Returns Rule:** In `buildPerTierStudioGrid()`, when Rank I/II color Auras are stacked with Rank III–V Auras, Ranks I–II keep `1.15×` base canvas dominance while Ranks III–V express their full identity through dedicated physical substrate, optical distortion, and holographic foil overlay channels (zero muddy gray soup!).
- **Physical 3D Mouse Tilt:** `AuraEvolutionCard` applies smooth `perspective(900px) rotateX/rotateY` tilt (`tilt3D` toggle) synced with real specular light vectors (`ptr.curX`, `ptr.curY`), with 12 auto-saved sliders (`kurogane_aura_prototype_v4`).

---

## 4. Learning Engines & Game Modes

All training modes use real psychometric math (**FSRS stability/retrievability**, **Beta–Binomial Bayesian recall estimation**, **EWMA error velocity**, **Shannon choice-count scaling**, **Hick–Hyman reaction-time speed par**, and **Pretesting**):

- **Mode 1 · Meaning Challenge (`src/engine/mode1SmartEngine.ts`, `src/components/Mode1Arena.tsx`, `RoundSummary.tsx`):**
  - Full customizable pre-game setup (Stage `I–V`, `5–20` rounds, `Guided / Adaptive Smart / Hard Crucible +35% XP`, `Stage / 12 / 16` choices, `Smart FSRS / Weak Rescue / New Discovery / Spaced Retention`, Select-All toggle).
  - Pretesting rule: **`I Don't Know` / Give Up only unlocks after at least 1 real attempt** (never a free skip on turn 1).
  - Strict attempt caps with real consequences (**0 pts / 0 XP** on loss), failure tracking, and accurate **S–F** session grading.
  - Answer buttons use clean **squircle hover-light tiles** with **no option numbers** and **no "X options" header text**.
- **Mode 2.0 · Living Context & Mode 2.5 · Reverse Match (`src/engine/mode2SmartEngine.ts`, `mode2Psychometrics.ts`, `mode2AdaptiveEngine.ts`, `Mode2Workspace.tsx`, `Mode25IntegratedPanel.tsx`):**
  - Bounded customizable sessions (not infinite), randomized answers, real loss mechanics, S–F grading, Type-Bar Promotion Trials (`Mode2PromotionGateModal.tsx`, `GoldenTypingBar.tsx`), and 152 unique personality-tailored Bishoujo hints in `src/data/hints/`.
- **Specialized Situational Rescue (`src/engine/specializedSmartEngine.ts`, `src/components/SpecializedLessonArena.tsx`, `src/engine/scoring.ts`):**
  - Connected to failing kanji flagged across **both Mode 1 & Mode 2**.
  - **Mnemonics are scrapped.** Failing kanji are tied to real Mode 2 situational sentences & scenes.
  - **Coverage note:** 720 / 1,410 kanji (51.1%) currently have Mode 2 / Starter World R2 scene artwork; 690 (48.9%) do not yet. Pictured struggling kanji are prioritized first; non-pictured kanji show a clean sentence-only layout.
  - Scene artwork is displayed **full 16:9 and completely uncovered** (no overlaid badges, titles, or dark gradients).
  - No girls/mascots/chibi banter in Specialized Rescue.
- **Mastery Ranks 1–12 (`src/engine/masteryRanks.ts`, `RankUpCelebrationOverlay.tsx`, `storage.ts`):**
  - Real active gameplay perks (`+4%` → `+50%` XP Resonance multiplier, speed/combo perks) wired into `storage.ts` + automatic live Rank-Up Celebration FX.
- **Mode 3 · Kiwami Mastery Trial:** Unlocked via Mode 1 (`>=85%`) & Mode 2 (`>=80%`) benchmarks.

---

## 5. Audio System (`src/engine/soundEngine.ts` + `SoundLabPanel.tsx`)

- **50-Sound *MiSide × Frutiger Aero* Custom Web Audio Synth Engine** (user strongly preferred our procedural synth over ElevenLabs/Lyria!):
  - Inspired by Umeerai's *MiSide* nostalgic warm lo-fi synthwave / liminal tape-flutter tones fused with crisp glassy *Frutiger Aero* crystal bells & shimmering reverb.
  - Includes escalating **Win Streaks (1–5)**, **Loss Streaks (1–3)**, evolving **Bonus Escalation Tiers (1–5)**, **Learning Progression** (`kanjiFirstSeen`, `kanjiAcquainted`, `kanjiMastered`, `specializedRescue`, `kiwamiSeal`), **Aura Triggers & Multi-Aura Harmonics**, **Mastery Rank-Up Fanfare**, **Typing Bar**, and **UI Micro-Interactions**.
  - Live-tunable in `Dev Only` → **`Sound Lab (50)`** with 4 persisted sliders (`Master Volume`, `Aero Shimmer Reverb`, `MiSide Tape Nostalgia`, `Glassy Brightness`).
  - Wired globally in `src/App.tsx` (respects `data-sfx="custom"` to avoid double-firing) and across every mode/modal (`Mode1Arena`, `Mode2Workspace`, `Mode25IntegratedPanel`, `SpecializedLessonArena`, `Mode3Arena`, `Mode2PromotionGateModal`, `RankUpCelebrationOverlay`, `RoundSummary`, `ThemeModeToggle`, `OgProfile2Hub`). No TTS yet (by user request).

---

## 6. Key File Map

| Area | Primary Files |
| :--- | :--- |
| App root & global audio/theme | `src/App.tsx`, `src/index.css`, `src/engine/colorMode.ts`, `src/engine/soundEngine.ts` |
| Skins & default Noir hub | `src/engine/uiSkin.ts`, `src/components/skins/OgProfile2Hub.tsx`, `src/components/SkinSwitcherBar.tsx` |
| Neon Banner & `?` Guide | `src/components/ui/NeonKatakanaSandbox.tsx`, `NeonKatakanaPreloader.tsx`, `AppGuideModal.tsx` |
| Visual FX & `1101` Dev Vault | `src/engine/devAuth.ts`, `profile2EffectsStore.ts`, `src/components/ui/GlobalEffectsEditor.tsx`, `GlowingEffect.tsx`, `FlameButton.tsx`, `ShaderAnimation.tsx` |
| **Aura 2.0 Prototype (Isolated)** | `src/engine/auraEssencePrototype.ts`, `src/components/ui/AuraEvolutionCard.tsx`, `src/components/ui/AuraEvolutionSandbox.tsx` |
| **3D Warp & 50-Sound Lab (Dev)** | `src/components/ui/WarpCarousel.tsx`, `src/components/ui/WarpCarouselSandbox.tsx`, `src/components/ui/SoundLabPanel.tsx` |
| Telemetry & Mastery Ranks | `src/engine/masteryRanks.ts`, `src/components/ui/Profile2TelemetryStrip.tsx`, `TelemetryCommandModal.tsx`, `MasteryRankCrest.tsx`, `RankUpCelebrationOverlay.tsx` |
| Mode 1 / 2 / 2.5 / Rescue | `src/engine/mode1SmartEngine.ts`, `mode2SmartEngine.ts`, `mode2Psychometrics.ts`, `specializedSmartEngine.ts`, `scoring.ts`, `storage.ts` |
| Bishoujo Hints | `src/data/hints/kurohaSceneHints.ts`, `hinaSceneHints.ts`, `shioriSceneHints.ts`, `mode2BishoujoHints.ts` |
| Studio Handoff Remarks | `STUDIO_HANDOFF.md`, `AGENTS.md` |
