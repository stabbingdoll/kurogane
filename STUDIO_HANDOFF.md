# Kurogane Kanji — Studio Handoff Remarks (2026-12-21)

This document captures everything built, refined, and verified since the last GitHub push (`dfc8b00`) so **Studio** (or any incoming AI session) has 100% up-to-date context and can pick up seamlessly with zero guesswork.

---

## 1. Current Repository State

- **Sync status:** All features below are **committed and pushed to `origin/main`** (verified via `tsc --noEmit`, `vite build`, and live browser QA with 0 console errors) so Studio can take over cleanly from the latest `main`.
- **Push Policy Going Forward:** Keep future experimental edits local until the user asks to push to GitHub.
- **Production Aura/Save Safety:** `src/engine/auras.ts`, `src/engine/storage.ts`, and `src/components/KanjiCodexModal.tsx` are **100% untouched**. All Aura 2.0 work is strictly isolated inside the `Dev Only` (`1101`) sandbox.

---

## 2. Summary of Everything Built Since `dfc8b00`

### A. 50-Sound *MiSide × Frutiger Aero* Custom Synth Audio Engine
- **Files:** `src/engine/soundEngine.ts`, `src/components/ui/SoundLabPanel.tsx`, wired across `Mode1Arena.tsx`, `Mode2Workspace.tsx`, `Mode25IntegratedPanel.tsx`, `SpecializedLessonArena.tsx`, `Mode3Arena.tsx`, `Mode2PromotionGateModal.tsx`, `RankUpCelebrationOverlay.tsx`, `RoundSummary.tsx`, `ThemeModeToggle.tsx`, `OgProfile2Hub.tsx`.
- **Context:** The user tested Lyria and ElevenLabs SFX (`lyria_sfx_prompts.txt`, `kurogane_sfx_master_list.txt`) and found them inconsistent, then asked us to synthesize a bespoke **MiSide (Umeerai nostalgic warm lo-fi synthwave + subtle tape flutter) × Frutiger Aero (crystal glassy shimmer)** audio suite directly in Web Audio. The user loved our synth output way more than ElevenLabs.
- **Features:**
  - 50 distinct procedural sound events covering UI clicks/toggles, escalating Win Streaks (1–5), Loss Streaks (1–3), evolving Bonus Escalations (1–5), Learning Milestones (`kanjiFirstSeen`, `kanjiAcquainted`, `kanjiMastered`, `specializedRescue`, `kiwamiSeal`), Aura & Multi-Aura Triggers, Mastery Rank-Up, Typing Bar, and Modals.
  - **Live Audition Lab:** Inside `Dev Only` (`1101`) → **`Sound Lab (50)`**, with 4 live persisted tone sliders: `Master Volume`, `Aero Shimmer Reverb`, `MiSide Tape Nostalgia`, and `Glassy Brightness`.

### B. 6-Tab Password-Locked `Dev Only` Vault (`1101`) + 3D Warp Carousel
- **Files:** `src/components/skins/OgProfile2Hub.tsx`, `src/components/ui/WarpCarousel.tsx`, `src/components/ui/WarpCarouselSandbox.tsx`.
- Integrated Louis Studios' WebGL2 **Warp Carousel** into the Dev Vault (extended with `hollowValue`, `hollowStrokeWidth`, `neonIntensity`, `contourColor`, and `onFrontCardClick`), alongside organized 6-tab navigation:
  `Aura Evolution Card` · `3D Warp Sandbox` · `Sound Lab (50)` · `Button Sandbox` · `Neon Banner` · `UI Profiles`.

### C. Aura 2.0 v4.5 — Vertical 5-Rank Prestige & Pokémon Secret-Rare Holo Studio (Active Focus!)
- **Files (Strictly Isolated):**
  - `src/engine/auraEssencePrototype.ts`
  - `src/components/ui/AuraEvolutionCard.tsx`
  - `src/components/ui/AuraEvolutionSandbox.tsx`
- **Design Vision Co-Created With User:**
  1. **Living Kanji Card Evolution (Tier 0 → Tier 5):** Every Kanji card starts as an **Empty Vessel (T0)** (minimal contour + hollow white Kanji outline) and progressively fills with vibrant living B-spline color meshes, glowing neon Kanji typography, physical materials, optical effects, and holographic foil as mastery & Auras grow.
  2. **Zero Color Overlap + Cosmic / Elemental Naming:** Eliminated pale-yellow duplicates (`Kintsugi`/`Solaris`/`Scribe`), kept `Sakura`, and renamed all 10 Auras into a clean cosmic/elemental system.
  3. **5 Vertical Prestige Ranks + Anti-Diminishing-Returns Chroma Hierarchy:**
     Each Rank owns a **separate visual channel** so stacking multiple Auras never turns into muddy soup and every new Rank produces an unmistakable, rewarding visual leap:
     - **RANK I · Stellar Color Splash** (`BASE COLOR CANVAS`): `Starlight` (Cobalt Blue + starfield), `Sakura` (Rose-Magenta + petals), `Aurora` (Northern Lights Jade-Teal + swaying curtains + rotating cyber-dial).
     - **RANK II · Energy & Flare Phenomena** (`LIGHT & FLARE LAYER`): `Solaris` (Fiery Molten Orange + solar corona shockwaves), `Redshift` (Cosmic Crimson + cursor-reactive horizontal anamorphic cinema lens flare & bokeh ring).
     - **RANK III · Physical Real-Object Materials** (`PHYSICAL SUBSTRATE`):
       - **`Mercury · 水銀鏡` (Liquid Chrome)** — *User favorite!* Pre-baked anisotropic brushed titanium grain, sweeping cursor-reactive specular chrome reflection band, machined metallic bevel rim, and engraved liquid-chrome Kanji.
       - **`Eclipse · 金環蝕` (Black & 24K Gold)** — Pitch-black ceramic obsidian core, blazing 24K annular solar eclipse ring, tilt-glinting molten gold kintsugi veins, and rising golden embers.
     - **RANK IV · Cosmic Optical Anomalies** (`OPTICAL DISTORTION`): `Quasar` (Ultraviolet + true RGB chromatic aberration split + telemetry crosshair & ghost echo glyph), `Singularity` (Black Hole event-horizon void core + tilted golden-violet accretion halo).
     - **RANK V · Sovereign Endgame** (`SECRET-RARE HOLO FOIL`):
       - **`Celestial · 極 · 天極` (Japanese Pokémon Secret-Rare / Tera-ex Holo Overhaul)** — Built directly from user-uploaded Japanese Pokémon Holo / V / Tera ex / VSTAR reference cards:
         - Thick sculpted silver-rainbow prismatic outer border frame with machined inner dark/light bezel.
         - Pre-baked etched concentric guilloché/topographic Secret-Rare foil ridges + diagonal micro-diffraction grating (`getPokemonHoloTextureCanvas()`).
         - Multi-band diagonal Pokémon V-card rainbow diffraction sweeps (`color-dodge` + `screen`) + sharp specular light streaks responding to 3D cursor tilt.
         - Faceted Tera-crystal prismatic corner shards with neon facet edges.
         - 22 twinkling 4-point `✦` holo starburst glints that flare brightly as the moving light beam crosses them.
         - Stamped iridescent chrome-rainbow Kanji with crisp white specular rim + `極` crest.
  4. **Independent Per-Aura Tiers (0–5) & Interactive Controls:**
     - Sticky Hero Card with smooth **3D physical mouse tilt** (`perspective(900px) rotateX/rotateY`) + real pointer specular light tracking.
     - Individual **`0 · T1 · T2 · T3 · T4 · T5`** selector buttons on every one of the 10 Auras arranged vertically by Rank I → Rank V.
     - 12 live auto-saved sliders (`kurogane_aura_prototype_v4`), 1-click showcase presets (`Celestial Pokémon Holo`, `All 5 Ranks Stacked (Zero Mud!)`, `Mercury Metal`, `Eclipse Black-Gold`, `Hybrid: Mercury T4 + Redshift T5`, etc.), `3D Warp Ring` preview toggle, and 10-card bottom Codex shelf.

---

## 3. Recommended Next Steps for Studio

1. **Polish & User Sign-Off on Aura 2.0 Prototype (Dev Vault):**
   - Review any remaining visual polish tweaks the user wants on individual Ranks (e.g., tuning `Eclipse`, `Singularity`, `Aurora`, or `Celestial` holo contrast/foil intensity, or adding Light Mode card backdrop polish if desired).
   - Finalize the exact **gameplay unlock / progression rules** mapping each of the 10 Cosmic Auras (`Rank I` → `Rank V`) and their `T1–T5` levels to live player stats in `storage.ts` / `auras.ts`.
2. **Production Integration (ONLY once user approves):**
   - Migrate the approved 10-Aura 5-Rank architecture into `src/engine/auras.ts` (preserving backwards-compatible save migration in `src/engine/storage.ts`).
   - Replace the legacy Codex Kanji tiles in `src/components/KanjiCodexModal.tsx` with `AuraEvolutionCard` (using lightweight compact rendering + hover inspection modal for full 3D tilt/holo Hero Card!).
   - Wire Aura Tier-Up celebrations into Mode 1, Mode 2, Mode 2.5, Specialized Rescue, and Mode 3 using the new `soundEngine.ts` Aura harmonics.
3. **Commit & Push to GitHub (ONLY when user explicitly says to push):**
   - Remove or exclude untracked `package-lock.json` and scratch prompt `.txt` files unless the user wants them committed, verify `npm.cmd run lint` and `npm.cmd run build`, then commit cleanly to `main`.
