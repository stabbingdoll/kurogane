import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const ROOT_DIR = import.meta.dirname;

export default defineConfig(() => {
  return {
    base: './',
    build: {
      chunkSizeWarningLimit: 900,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
              { name: 'vendor-icons', test: /node_modules[\\/]lucide-react[\\/]/, priority: 25 },
              { name: 'data-lexicon', test: /src[\\/]data[\\/]lexicon/, priority: 24 },
              { name: 'data-worlds-sentences', test: /src[\\/]data[\\/]characterWorlds[\\/](sentenceLibrary|bespokeSentences|baselineSentences|sceneVisualAudit)/, priority: 24 },
              { name: 'data-worlds', test: /src[\\/]data[\\/]characterWorlds[\\/]/, priority: 22 },
              { name: 'data-kanji', test: /src[\\/]data[\\/](joyo|stage\d|kanjiCatalog|expansionKanji|airiKanjiPersonaDb)/, priority: 22 },
              { name: 'data-living-immersion-base', test: /src[\\/]data[\\/](livingImmersionData|livingImmersionExpansion|livingImmersionQuestionUpgrades)/, priority: 24 },
              { name: 'data-living-immersion-academy', test: /src[\\/]data[\\/]livingImmersionAcademy[\\/]/, priority: 24 },
              { name: 'data-living-grammar', test: /src[\\/]data[\\/](livingGrammarData|livingConjugationCurriculum)/, priority: 24 },
              { name: 'data-living', test: /src[\\/]data[\\/]living/, priority: 20 },
              { name: 'living-conjugation-engine', test: /src[\\/]engine[\\/](japaneseConjugator|livingConjugationForge)/, priority: 18 },
              { name: 'living-engine', test: /src[\\/]engine[\\/]living/, priority: 17 },
              { name: 'observatory-engine', test: /src[\\/]engine[\\/](observatory|ritual|portfolio|airiAnalyst)/, priority: 17 },
              { name: 'observatory-studio', test: /src[\\/]components[\\/]observatory[\\/]/, priority: 16 },
              { name: 'living-immersion-studio', test: /src[\\/]components[\\/](LivingImmersionFeed|LivingImmersionReader)/, priority: 16 },
              { name: 'living-grammar-studio', test: /src[\\/]components[\\/](LivingGrammarStudio|LivingConjugationForge|LivingParticleVerbTrainer)/, priority: 16 },
              { name: 'living-studio', test: /src[\\/]components[\\/]Living/, priority: 15 },
              { name: 'kintsugi-patterns', test: /src[\\/]utils[\\/](kintsugiPorcelainGraph|kintsugiSdf)/, priority: 15 },
            ],
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      // Dev-only endpoint: lets the draggable UI Effects Studio bake live
      // localStorage customizations directly into src/config/uiStyleDefaults.ts
      // so git push ships them as the universal default for all visitors.
      {
        name: 'kurogane-bake-ui-defaults',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/__kurogane/bake-ui-defaults', (req, res, next) => {
            if (req.method !== 'POST') {
              return next();
            }

            const chunks: Buffer[] = [];
            let totalBytes = 0;
            const MAX_BYTES = 2 * 1024 * 1024;

            req.on('data', (chunk: Buffer) => {
              totalBytes += chunk.length;
              if (totalBytes <= MAX_BYTES) {
                chunks.push(chunk);
              }
            });

            req.on('end', () => {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');

              if (totalBytes > MAX_BYTES) {
                res.statusCode = 413;
                res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
                return;
              }

              try {
                const rawBody = Buffer.concat(chunks).toString('utf8');
                const parsed = JSON.parse(rawBody) as {
                  effectsState?: Record<string, unknown>;
                  aura2Tuning?: Record<string, unknown> | null;
                  livingDesignPrefs?: Record<string, unknown> | null;
                  livingSpotlightPrefs?: Record<string, unknown> | null;
                };

                if (!parsed || typeof parsed !== 'object' || !parsed.effectsState || typeof parsed.effectsState !== 'object') {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ ok: false, error: 'Missing effectsState object' }));
                  return;
                }

                const targetPath = path.resolve(ROOT_DIR, 'src/config/uiStyleDefaults.ts');
                let prevRevision = 0;
                if (fs.existsSync(targetPath)) {
                  const existing = fs.readFileSync(targetPath, 'utf8');
                  const match = existing.match(/export const UI_STYLE_DEFAULTS_REVISION\s*=\s*(\d+)/);
                  if (match) {
                    prevRevision = Number(match[1]) || 0;
                  }
                }
                const nextRevision = prevRevision + 1;

                const effects = parsed.effectsState as {
                  glow?: { dark?: { boxes?: Record<string, unknown> }; light?: { boxes?: Record<string, unknown> } };
                  flame?: { boxes?: { dark?: Record<string, unknown>; light?: Record<string, unknown> } };
                };
                const lockedBoxesCount =
                  Object.keys(effects.glow?.dark?.boxes ?? {}).length +
                  Object.keys(effects.glow?.light?.boxes ?? {}).length +
                  Object.keys(effects.flame?.boxes?.dark ?? {}).length +
                  Object.keys(effects.flame?.boxes?.light ?? {}).length;

                const auraJson =
                  parsed.aura2Tuning && typeof parsed.aura2Tuning === 'object'
                    ? JSON.stringify(parsed.aura2Tuning, null, 2)
                    : 'null';
                const livingDesignJson =
                  parsed.livingDesignPrefs && typeof parsed.livingDesignPrefs === 'object'
                    ? JSON.stringify(parsed.livingDesignPrefs, null, 2)
                    : 'null';
                const livingSpotlightJson =
                  parsed.livingSpotlightPrefs && typeof parsed.livingSpotlightPrefs === 'object'
                    ? JSON.stringify(parsed.livingSpotlightPrefs, null, 2)
                    : 'null';

                const fileContent = [
                  '/**',
                  ' * Universal Default UI Styler Configuration (Committed to Git & Deployed to All Users).',
                  ' *',
                  ` * Baked from Kurogane UI Effects Studio — Revision #${nextRevision} (${new Date().toISOString()}).`,
                  ' */',
                  "import type { Profile2EffectsState } from '../engine/profile2EffectsStore';",
                  "import type { PrototypeCardTuning } from '../engine/auraEssencePrototype';",
                  '',
                  `export const UI_STYLE_DEFAULTS_REVISION = ${nextRevision};`,
                  '',
                  `export const BAKED_UI_EFFECTS_STATE: Partial<Profile2EffectsState> | null = ${JSON.stringify(parsed.effectsState, null, 2)};`,
                  '',
                  `export const BAKED_AURA2_CARD_TUNING: Partial<PrototypeCardTuning> | null = ${auraJson};`,
                  '',
                  `export const BAKED_LIVING_DESIGN_PREFS: Record<string, unknown> | null = ${livingDesignJson};`,
                  '',
                  `export const BAKED_LIVING_SPOTLIGHT_PREFS: Record<string, unknown> | null = ${livingSpotlightJson};`,
                  '',
                ].join('\n');

                fs.mkdirSync(path.dirname(targetPath), { recursive: true });
                fs.writeFileSync(targetPath, fileContent, 'utf8');

                res.statusCode = 200;
                res.end(
                  JSON.stringify({
                    ok: true,
                    revision: nextRevision,
                    path: 'src/config/uiStyleDefaults.ts',
                    lockedBoxesCount,
                  })
                );
              } catch (err) {
                res.statusCode = 500;
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: err instanceof Error ? err.message : 'Failed to bake UI defaults',
                  })
                );
              }
            });
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
