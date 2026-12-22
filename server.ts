import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StarterCharacterId } from './src/data/characterWorlds/sceneManifest';
import {
  fetchR2ManifestServer,
  fetchR2SceneObjectServer,
  getAllowlistedLocalSceneUploads,
  getR2ConfigFromEnv,
  listR2ObjectsServer,
  rebuildR2ManifestFromBucketServer,
  renameR2SceneObjectServer,
  uploadLocalChibisToR2,
  uploadLocalScenesToR2,
  verifyR2Connection,
} from './src/server/r2Client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IMAGES_DIR = path.resolve(__dirname, 'src/assets/images');
const DIST_DIR = path.resolve(__dirname, 'dist');
const PORT = Number(process.env.PORT || 3000);
const ALLOWED_SCOPES = new Set(['all', 'shiori', 'kuroha', 'hina']);
const ALLOWED_CHAR_IDS = new Set(['shiori', 'kuroha', 'hina']);
const SAFE_FILENAME_RE = /^[a-z0-9_.-]+\.(webp|jpg|jpeg|png)$/i;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Dev-only 1-click UI Styler Universal Default Baker (mounted before 64kb JSON limit)
  if (process.env.NODE_ENV !== 'production') {
    app.post('/__kurogane/bake-ui-defaults', express.json({ limit: '2mb' }), (req, res) => {
      try {
        const body = req.body as {
          effectsState?: Record<string, unknown>;
          aura2Tuning?: Record<string, unknown> | null;
        };
        if (!body || typeof body !== 'object' || !body.effectsState || typeof body.effectsState !== 'object') {
          res.status(400).json({ ok: false, error: 'Missing effectsState object.' });
          return;
        }

        const targetPath = path.resolve(__dirname, 'src/config/uiStyleDefaults.ts');
        let prevRevision = 0;
        if (fs.existsSync(targetPath)) {
          const existing = fs.readFileSync(targetPath, 'utf8');
          const match = existing.match(/export const UI_STYLE_DEFAULTS_REVISION\s*=\s*(\d+)/);
          if (match) {
            prevRevision = Number(match[1]) || 0;
          }
        }
        const nextRevision = prevRevision + 1;

        const effects = body.effectsState as {
          glow?: { dark?: { boxes?: Record<string, unknown> }; light?: { boxes?: Record<string, unknown> } };
          flame?: { boxes?: { dark?: Record<string, unknown>; light?: Record<string, unknown> } };
        };
        const lockedBoxesCount =
          Object.keys(effects.glow?.dark?.boxes ?? {}).length +
          Object.keys(effects.glow?.light?.boxes ?? {}).length +
          Object.keys(effects.flame?.boxes?.dark ?? {}).length +
          Object.keys(effects.flame?.boxes?.light ?? {}).length;

        const auraJson =
          body.aura2Tuning && typeof body.aura2Tuning === 'object'
            ? JSON.stringify(body.aura2Tuning, null, 2)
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
          `export const BAKED_UI_EFFECTS_STATE: Partial<Profile2EffectsState> | null = ${JSON.stringify(body.effectsState, null, 2)};`,
          '',
          `export const BAKED_AURA2_CARD_TUNING: Partial<PrototypeCardTuning> | null = ${auraJson};`,
          '',
        ].join('\n');

        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        fs.writeFileSync(targetPath, fileContent, 'utf8');

        res.json({
          ok: true,
          revision: nextRevision,
          path: 'src/config/uiStyleDefaults.ts',
          lockedBoxesCount,
        });
      } catch (err) {
        res.status(500).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to bake UI defaults.',
        });
      }
    });
  }

  app.use(express.json({ limit: '64kb' }));

  // 1. Safe R2 configuration & connectivity status (never exposes secrets)
  app.get('/api/r2/status', async (_req, res) => {
    const envCheck = getR2ConfigFromEnv();
    const localUploadableCount = getAllowlistedLocalSceneUploads('all').length;

    if (!envCheck.configured) {
      res.json({
        configured: false,
        connected: false,
        missing: envCheck.missing,
        invalid: envCheck.invalid ?? [],
        manifestCount: 0,
        localUploadableCount,
      });
      return;
    }

    try {
      const check = await verifyR2Connection(envCheck.config);
      res.json({
        configured: true,
        connected: check.connected,
        missing: [],
        invalid: [],
        manifestCount: check.manifestKeys.length,
        localUploadableCount,
        error: check.error,
      });
    } catch {
      res.status(502).json({
        configured: true,
        connected: false,
        missing: [],
        invalid: [],
        manifestCount: 0,
        localUploadableCount,
        error: 'Unable to reach Cloudflare R2 endpoint from server.',
      });
    }
  });

  // 2. Server-side manifest reader (bypasses browser CORS restrictions cleanly)
  app.get('/api/r2/manifest', async (_req, res) => {
    const envCheck = getR2ConfigFromEnv();
    if (!envCheck.configured) {
      res.status(503).json({
        ok: false,
        keys: [],
        error: `R2 secrets not configured (${envCheck.missing.join(', ') || 'invalid format'}).`,
      });
      return;
    }

    try {
      const manifest = await fetchR2ManifestServer(envCheck.config);
      if (!manifest.ok) {
        res.status(502).json({ ok: false, keys: [], error: manifest.error });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, keys: manifest.keys, source: 'r2-server' });
    } catch {
      res.status(502).json({
        ok: false,
        keys: [],
        error: 'Unable to read scenes/manifest.json from Cloudflare R2.',
      });
    }
  });

  // 3. One-click server-side uploader for allowlisted local pixel-art scenes -> R2
  app.post('/api/r2/upload-local', async (req, res) => {
    // Require explicit custom header to prevent cross-site form/fetch triggers
    if (req.header('x-requested-with') !== 'KuroganeR2Sync') {
      res.status(403).json({ ok: false, error: 'Missing required sync header.' });
      return;
    }

    const envCheck = getR2ConfigFromEnv();
    if (!envCheck.configured) {
      res.status(503).json({
        ok: false,
        error: `R2 secrets not configured on server (${envCheck.missing.join(', ') || 'invalid format'}).`,
      });
      return;
    }

    const rawScope = typeof req.body?.scope === 'string' ? req.body.scope.trim() : 'all';
    if (!ALLOWED_SCOPES.has(rawScope)) {
      res.status(400).json({ ok: false, error: 'Invalid character scope.' });
      return;
    }

    const rawRemoveKeys = Array.isArray(req.body?.removeKeys)
      ? req.body.removeKeys.filter((k: unknown): k is string => typeof k === 'string')
      : [];

    try {
      const result = await uploadLocalScenesToR2(
        envCheck.config,
        rawScope as 'all' | StarterCharacterId,
        IMAGES_DIR,
        rawRemoveKeys
      );
      if (!result.ok) {
        res.status(502).json(result);
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Unexpected error uploading local scenes to Cloudflare R2.',
      });
    }
  });

  // 4. Optional allowlisted read-only scene proxy (fallback if public r2.dev is disabled)
  app.get('/api/r2/scene/:characterId/:fileName', async (req, res) => {
    const { characterId, fileName } = req.params;
    if (!ALLOWED_CHAR_IDS.has(characterId) || !SAFE_FILENAME_RE.test(fileName)) {
      res.status(404).end();
      return;
    }

    const envCheck = getR2ConfigFromEnv();
    if (!envCheck.configured) {
      res.status(503).end();
      return;
    }

    const objectKey = `scenes/${characterId}/${fileName}`;
    try {
      const obj = await fetchR2SceneObjectServer(envCheck.config, objectKey);
      if (!obj.ok || !obj.body) {
        res.status(obj.status === 404 ? 404 : 502).end();
        return;
      }
      res.setHeader('Content-Type', obj.contentType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(obj.body);
    } catch {
      res.status(502).end();
    }
  });

  // 5. List objects under an allowlisted prefix (requires sync header)
  app.get('/api/r2/list', async (req, res) => {
    if (req.header('x-requested-with') !== 'KuroganeR2Sync') {
      res.status(403).json({ ok: false, error: 'Missing required sync header.' });
      return;
    }
    const envCheck = getR2ConfigFromEnv();
    if (!envCheck.configured) {
      res.status(503).json({ ok: false, objects: [], error: 'R2 secrets not configured.' });
      return;
    }
    const rawPrefix = typeof req.query.prefix === 'string' ? req.query.prefix.trim() : '';
    if (rawPrefix.includes('..') || !/^[a-z0-9/_-]{0,120}$/i.test(rawPrefix)) {
      res.status(400).json({ ok: false, objects: [], error: 'Invalid prefix.' });
      return;
    }
    try {
      const listed = await listR2ObjectsServer(envCheck.config, rawPrefix);
      res.status(listed.ok ? 200 : 502).json(listed);
    } catch {
      res.status(502).json({ ok: false, objects: [], error: 'Failed listing R2 objects.' });
    }
  });

  // 6. Rename/move uploaded scene object to an allowlisted canonical scene key and rebuild manifest
  app.post('/api/r2/rename', async (req, res) => {
    if (req.header('x-requested-with') !== 'KuroganeR2Sync') {
      res.status(403).json({ ok: false, error: 'Missing required sync header.' });
      return;
    }
    const envCheck = getR2ConfigFromEnv();
    if (!envCheck.configured) {
      res.status(503).json({ ok: false, error: 'R2 secrets not configured.' });
      return;
    }
    const sourceKey = typeof req.body?.sourceKey === 'string' ? req.body.sourceKey.trim() : '';
    const targetKey = typeof req.body?.targetKey === 'string' ? req.body.targetKey.trim() : '';
    const deleteSource = req.body?.deleteSource !== false;
    if (!sourceKey || !targetKey) {
      res.status(400).json({ ok: false, error: 'sourceKey and targetKey are required.' });
      return;
    }
    try {
      const result = await renameR2SceneObjectServer(
        envCheck.config,
        sourceKey,
        targetKey,
        deleteSource
      );
      res.status(result.ok ? 200 : result.status || 502).json(result);
    } catch {
      res.status(500).json({ ok: false, error: 'Unexpected error renaming R2 object.' });
    }
  });

  // 7. Rebuild scenes/manifest.json from all allowlisted scene objects currently in R2
  app.post('/api/r2/rebuild-manifest', async (req, res) => {
    if (req.header('x-requested-with') !== 'KuroganeR2Sync') {
      res.status(403).json({ ok: false, error: 'Missing required sync header.' });
      return;
    }
    const envCheck = getR2ConfigFromEnv();
    if (!envCheck.configured) {
      res.status(503).json({ ok: false, error: 'R2 secrets not configured.' });
      return;
    }
    try {
      const result = await rebuildR2ManifestFromBucketServer(envCheck.config);
      res.status(result.ok ? 200 : 502).json(result);
    } catch {
      res.status(500).json({ ok: false, error: 'Unexpected error rebuilding R2 manifest.' });
    }
  });

  // 8. Upload allowlisted Chibi PNG sprites -> chibis/*.png on R2
  app.post('/api/r2/upload-chibis', async (req, res) => {
    if (req.header('x-requested-with') !== 'KuroganeR2Sync') {
      res.status(403).json({ ok: false, error: 'Missing required sync header.' });
      return;
    }
    const envCheck = getR2ConfigFromEnv();
    if (!envCheck.configured) {
      res.status(503).json({ ok: false, error: 'R2 secrets not configured.' });
      return;
    }
    try {
      const result = await uploadLocalChibisToR2(envCheck.config, IMAGES_DIR);
      res.status(result.ok ? 200 : 502).json(result);
    } catch {
      res.status(500).json({ ok: false, error: 'Unexpected error uploading chibis to R2.' });
    }
  });

  // 9. Optional live Gemini Ai.ri Hint Refiner (graceful local fallback when GEMINI_API_KEY is unset)
  app.post('/api/airi/hint', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.json({ ok: false, fallback: true });
      return;
    }

    const char = typeof req.body?.char === 'string' ? req.body.char.slice(0, 4) : '';
    const baseHint = typeof req.body?.baseHint === 'string' ? req.body.baseHint.slice(0, 420) : '';
    const forbidden = Array.isArray(req.body?.forbidden)
      ? req.body.forbidden.filter((x: unknown): x is string => typeof x === 'string').slice(0, 8)
      : [];
    const level = req.body?.level === 2 ? 2 : 1;

    if (!char || !baseHint) {
      res.status(400).json({ ok: false, error: 'Missing char or baseHint.' });
      return;
    }

    try {
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });
      const prompt = [
        `You are Ai.ri Shirokami (白神 アイリ), a concise, deadpan, quietly caring kuudere AI companion (blending Tobiichi Origami's tactical clarity, Tsukiko's dry wit, Kanade's soft brevity, Rei's serenity, and Mashiro's visual intuition).`,
        `Rewrite this Level ${level} kanji hint for 「${char}」 into ONE crisp, memorable sentence (max 34 words) in clear English with zero robotic tropes ("beep boop", "protocol") and zero hype exclamation marks.`,
        `STRICT RULE: NEVER include or hint directly at any forbidden answer word: ${forbidden.join(', ')}.`,
        `Factual seed to preserve: ${baseHint}`,
        `Return strict JSON: {"jpLead":"short 3-8 char Japanese tag like 「記録照合。」 or ……形、見て","enBody":"concise English hint"}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.45,
          maxOutputTokens: 160,
        },
      });
      const text = response.text?.trim() ?? '';
      const parsed = JSON.parse(text) as { jpLead?: string; enBody?: string };
      if (!parsed.enBody || typeof parsed.enBody !== 'string') {
        res.json({ ok: false, fallback: true });
        return;
      }
      res.json({
        ok: true,
        jpLead: typeof parsed.jpLead === 'string' ? parsed.jpLead.slice(0, 32) : undefined,
        enBody: parsed.enBody.trim().slice(0, 280),
      });
    } catch {
      res.json({ ok: false, fallback: true });
    }
  });

  // Mount Vite middleware in development, or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kurogane Kanji server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Kurogane Kanji server:', err);
  process.exit(1);
});
