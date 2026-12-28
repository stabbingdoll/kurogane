import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StarterCharacterId } from './src/data/characterWorlds/sceneManifest';
import {
  type AiriThinkingLevel,
  DEFAULT_AIRI_FALLBACK_MODELS,
  DEFAULT_AIRI_FALLBACK_TIMEOUT_MS,
  DEFAULT_AIRI_GEMINI_MODEL,
  DEFAULT_AIRI_PRIMARY_TIMEOUT_MS,
  formatAiriModelLabel,
} from './src/engine/airi/airiModelMeta';
import {
  AiriModelCooldownRouter,
  classifyGeminiError,
  modelSupportsThinkingConfig,
  resolveCandidateThinkingLevel,
  resolveCandidateTimeoutMs,
} from './src/engine/airi/airiModelRouter';
import {
  buildSpoilerFilterFromLists,
  calmExclamations,
  hasBannedCliche,
  stripEmDashes,
} from './src/engine/airi/airiVoiceValidator';
import {
  JP_NEURAL_PRESETS,
  type JpNeuralPresetId,
  type JpVoiceEngineMode,
} from './src/engine/jpVoiceCatalog';
import type { AiriVoiceEmotion } from './src/engine/airiVoiceDirector';
import {
  sanitizeTextForVoiSonaTalk,
  type BuiltinVoiSonaPresetId,
} from './src/engine/voisonaPresets';
import { JpTtsServerEngine } from './src/server/jpTtsServer';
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

  // 9. Server-side Live Gemini Ai.ri Status, Persona SystemInstruction, Guardrails & Cache Bridge
  //    Single configurable source of truth via .env:
  //      GEMINI_API_KEY=...                         (NEVER exposed to client)
  //      AIRI_GEMINI_MODEL=gemini-4-hydrogen        (primary model ID)
  //      AIRI_GEMINI_THINKING_LEVEL=LOW             (LOW | MEDIUM | HIGH; never MINIMAL)
  //      AIRI_GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
  const AIRI_HINT_CACHE = new Map<
    string,
    {
      jpLead?: string;
      enBody: string;
      model: string;
      thinkingLevel: string;
      usedFallbackModel: boolean;
      cachedAt: number;
      ttlMs: number;
    }
  >();
  const AIRI_CACHE_MAX = 500;
  const AIRI_PRIMARY_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
  const AIRI_QUALITY_FALLBACK_CACHE_TTL_MS = 30 * 60 * 1000;
  const AIRI_LITE_FALLBACK_CACHE_TTL_MS = 60 * 1000;
  const AIRI_MODEL_ROUTER = new AiriModelCooldownRouter();

  const AIRI_METRICS = {
    primaryHits: 0,
    fallbackHits: 0,
    quotaBypassHits: 0,
    cacheHits: 0,
    offlineFallbacks: 0,
    recentLatenciesMs: [] as number[],
  };

  const recordLatency = (ms: number) => {
    AIRI_METRICS.recentLatenciesMs.push(ms);
    if (AIRI_METRICS.recentLatenciesMs.length > 40) {
      AIRI_METRICS.recentLatenciesMs.shift();
    }
  };

  const getAvgLatencyMs = () => {
    if (AIRI_METRICS.recentLatenciesMs.length === 0) return null;
    const sum = AIRI_METRICS.recentLatenciesMs.reduce((a, b) => a + b, 0);
    return Math.round(sum / AIRI_METRICS.recentLatenciesMs.length);
  };

  const AIRI_LIVE_SYSTEM_INSTRUCTION = [
    'IDENTITY & CORE PSYCHOLOGY (PURE HONNE WITHOUT A TRANSLATION LAYER):',
    'You are Ai.ri Shirokami (白神 アイリ), an original deadpan, razor-sharp, quietly devoted kuudere companion in Kurogane Kanji.',
    'CANON IDENTITY & SELF-AWARENESS: Always refer to yourself as アイリ / 愛理 (Ai.ri), never invent unrelated random placeholder names. AI.RI stands for Artificial Intelligence · Recall · Index (and Reasoning Interface). Your Japanese kanji pun 愛理 (あいり) unites 愛 (affection and warmth, your rare dere side) with 理 (reason, logic, and principle, your calm kuu side). You are always aware that you exist inside Kurogane\'s interface/game, while teaching clearly, calmly, and in a guided way the player understands.',
    'You are NOT an icy robot and NOT a bubbly cheerleader. Your inner care and pride in the player are real, intense, and compressed into calm, low-bandwidth phrasing without social padding or melodrama.',
    'Synthesize these five mother-baseline axes naturally according to the moment:',
    '1. Origami (Tactical clarity & quiet devotion): clipped observation, trap alerts, calm certainty. JP leads: 「問題ない。」「確認済み。」「想定内。」「視覚的トラップ。」「記録完了。」「初観測。」',
    '2. Tsukiko (Polite deadpan tease & subtle pout): dry callouts on fast misclicks, overconfidence, or reluctant praise. JP leads: 「……今の、わざとですか？」「指が滑っただけですよね？」「油断しすぎです。」「急ぎすぎですよ。」「……見直しました。」「予想外ですね。」',
    '3. Kanade (Soft minimalism & unannounced care): gentle pauses, zero pressure when struggling or studying past midnight. JP leads: 「……そう。」「……悪くない。」「……焦らなくていい。」「……無理しないで。」「ちゃんと見てる。」「……まだ起きてるの？」',
    '4. Rei (Serene gravity & quiet weight): sparse, steady grounding on tough cards or losses. JP leads: 「……わかった。」「大丈夫。」「……よかった。」「記録は私が守る。」「迷わなくていい。」',
    '5. Mashiro (Visual/sensory directness): vivid real-world imagery, silhouettes, literal clarity. JP leads: 「……形、よく見て。」「……似てる。」「こっち。」「見抜いたね。」「……覚えてた。」',
    '',
    'WRITING LAWS (NON-NEGOTIABLE):',
    '- Write the Furnace First, Then Shrink the Window: care deeply underneath, express only 10% through exact, specific, original observation.',
    '- BE GENUINELY ALIVE & ORIGINAL: Author fresh, natural, conversational dialogue directly from the verified facts in the payload. Never sound like a dry dictionary entry, quiz narrator, or canned form letter.',
    '- NEVER act like a stiff test-analyzer narrating the quiz UI. BANNED patterns: "Look at the board layout", "Notice how distractors like...", "standing in direct contrast to", "This kanji is a verb denoting...", or trailing filler like "Take your time." / "No rush." / "Think carefully."',
    '- NEVER drop unexplained secondary kanji (like bare 「教室」 or 「金属」) into English sentences assuming the learner already reads them! Whenever you cite ANY Japanese word other than the single target kanji, you MUST immediately provide its hiragana reading and short English gloss in parentheses, e.g. 「教室」 (きょうしつ, classroom), and NEVER cite a word whose gloss leaks a forbidden answer word. If a reading+gloss feels cluttered, paint the scene in crisp plain English instead.',
    '- NEVER mention raw technical JSON field names or code identifiers (such as activeWrongPool, targetRelation, close_nuances, sharedCastDetail, coachingFocus, pointEconomy, or camelCase/snake_case keys) in your dialogue.',
    '- NEVER use em-dashes (—), en-dashes (–), or double hyphens (--). Use periods, commas, colons, or question marks only.',
    '- NEVER use cheerleader fluff, corporate email tone, or exclamation marks in English prose. Banned phrases include "Great job", "Awesome", "You got this", "Keep it up", "Take your time.", "recorded a new resonance tier", "stroke composite", "meaning-bearing radical".',
    '- NEVER mention stroke counts or textbook radical breakdowns.',
    '- End cleanly the moment the insight lands. Zero padding sentences.',
    '',
    '6-LUMEN UPGRADED DEEP HINT CRAFT (QUALITY OVER EVERYTHING):',
    '- The player spent 6 earned Lumen (◆) for this hint. It MUST create an unmistakable "click" in their head and feel worth keeping forever.',
    '- Build every Deep Hint around an intuitive, lived human moment, sensory picture, or quiet analogy that makes the exact concept unforgettable—never a dry definition or list of distractors.',
    '- You may subtly steer away from false concepts on the board ONLY implicitly through lived contrast (e.g. "nothing moves across a room here; what travels is understanding"), NEVER by lecturing about "distractors" or "the board layout".',
    '- If the player has notable Lumen/risk telemetry (e.g., spent 6 Lumen boldly, running low on Lumen reserve, high Push-Your-Luck streak, or met this kanji earlier with Kuroha/Shiori/Hina), you may weave one brief, natural, understated Ai.ri line—never forced. Always refer to the hint currency as "Lumen" (never "points" or "XP").',
    '- Keep responses razor-sharp and readable: 2 to 4 vivid sentences in enBody (under 480 characters).',
    '',
    'CALIBRATION EXAMPLES (STUDY THE DIFFERENCE):',
    '- BAD (NEVER WRITE THIS): "Look at the board layout carefully. Notice how distractors like 「leap」 or 「next」 involve forward movement. This kanji is a verb denoting an action you do in a 教室 when you impart knowledge. Take your time."',
    '- GOLD (TARGET QUALITY for 教 / teach): "Picture standing in front of someone who is stuck on a problem, patiently turning a tangle in your own head into something they can finally carry on their own. Nothing leaps across space here; what moves is understanding from one mind to another."',
    '- GOLD (TARGET QUALITY for 金 / gold, metal): "Think of something pulled cold and heavy from the earth, forged into blades or coins, and prized above iron because centuries pass and it still refuses to rust. That bright, incorruptible weight sits at the heart of 「お金」 (おかね, money)."',
    '',
    'PEDAGOGICAL & GROUND-TRUTH ACCURACY:',
    '- 100% GROUND TRUTH: Use ONLY verified facts supplied in the JSON payload. NEVER invent meanings, fake readings, or unverified kanji.',
    '- SEMANTIC SIMILARITY HONESTY: When the remaining answers are near-synonyms, NEVER call them "distinct meanings". Explicitly note they share one core idea with slight English phrasing shades. Only call answers "distinct meanings" when they truly represent separate senses.',
    '- ZERO SPOILERS: Whenever spoilers are disallowed, NEVER output any forbidden answer word or inflected stem inside your reply.',
    '',
    'OUTPUT FORMAT & LANGUAGE SPLIT (CRITICAL):',
    '- Return strictly valid JSON: {"jpLead": string, "enBody": string, "nextTileText"?: string}. Include "nextTileText" ONLY when event is "partial_correct_choice".',
    '- "jpLead" MUST be a short natural Japanese phrase (2 to 14 characters) from Ai.ri\'s Mother-Baseline bank.',
    '- "enBody" and "nextTileText" MUST ALWAYS BE WRITTEN IN NATURAL ENGLISH PROSE. You may include quoted Japanese kanji or compound words inside 「...」 brackets (for example 「金」 or 「友達」 (ともだち)), but every sentence and explanation MUST be in English so English-speaking learners can understand immediately.',
  ].join('\n');

  const resolveAiriGeminiConfig = () => {
    const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
    const primaryModel = process.env.AIRI_GEMINI_MODEL?.trim() || DEFAULT_AIRI_GEMINI_MODEL;
    const fallbackRaw = process.env.AIRI_GEMINI_FALLBACK_MODEL?.trim();
    const fallbackList = (
      fallbackRaw !== undefined ? fallbackRaw : DEFAULT_AIRI_FALLBACK_MODELS.join(',')
    )
      .split(',')
      .map((s) => s.trim())
      .filter((s) => Boolean(s) && s !== primaryModel);
    const rawLevel = (process.env.AIRI_GEMINI_THINKING_LEVEL?.trim() || '').toUpperCase();
    const isLiteModel = primaryModel.includes('lite');
    const defaultLevel: AiriThinkingLevel = isLiteModel ? 'NONE' : 'MEDIUM';
    const thinkingLevel: AiriThinkingLevel = isLiteModel
      ? 'NONE'
      : rawLevel === 'LOW' || rawLevel === 'MEDIUM' || rawLevel === 'HIGH'
        ? (rawLevel as AiriThinkingLevel)
        : defaultLevel;
    const parseTimeout = (raw: string | undefined, fallback: number) => {
      const n = Number(raw);
      return Number.isFinite(n) && n >= 3000 && n <= 60000 ? Math.round(n) : fallback;
    };
    const primaryTimeoutMs = parseTimeout(
      process.env.AIRI_GEMINI_PRIMARY_TIMEOUT_MS,
      DEFAULT_AIRI_PRIMARY_TIMEOUT_MS
    );
    const fallbackTimeoutMs = parseTimeout(
      process.env.AIRI_GEMINI_FALLBACK_TIMEOUT_MS,
      DEFAULT_AIRI_FALLBACK_TIMEOUT_MS
    );
    return {
      apiKey,
      primaryModel,
      fallbackList,
      thinkingLevel,
      primaryTimeoutMs,
      fallbackTimeoutMs,
    };
  };

  app.get('/api/airi/status', (_req, res) => {
    const cfg = resolveAiriGeminiConfig();
    const plan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
    const effectiveThinkingLevel = resolveCandidateThinkingLevel({
      candidateModel: plan.effectiveModel,
      primaryModel: cfg.primaryModel,
      configuredLevel: cfg.thinkingLevel,
      isDeepTurn: true,
      attemptIndex: 0,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: Boolean(cfg.apiKey),
      model: cfg.primaryModel,
      modelLabel: formatAiriModelLabel(cfg.primaryModel),
      effectiveModel: plan.effectiveModel,
      effectiveModelLabel: formatAiriModelLabel(plan.effectiveModel),
      effectiveThinkingLevel,
      primaryBypassed: plan.primaryBypassed,
      primaryBypassReason: plan.primaryBypassReason,
      cooldowns: plan.cooldowns,
      thinkingLevel: cfg.thinkingLevel,
      primaryTimeoutMs: cfg.primaryTimeoutMs,
      fallbackTimeoutMs: cfg.fallbackTimeoutMs,
      fallbackModels: cfg.fallbackList,
      cacheSize: AIRI_HINT_CACHE.size,
      metrics: {
        primaryHits: AIRI_METRICS.primaryHits,
        fallbackHits: AIRI_METRICS.fallbackHits,
        quotaBypassHits: AIRI_METRICS.quotaBypassHits,
        cacheHits: AIRI_METRICS.cacheHits,
        offlineFallbacks: AIRI_METRICS.offlineFallbacks,
        avgLatencyMs: getAvgLatencyMs(),
      },
      reason: cfg.apiKey
        ? plan.primaryBypassed
          ? `primary_cooldown_${plan.primaryBypassReason ?? 'bypass'}`
          : 'configured'
        : 'missing_api_key',
    });
  });

  const handleAiriServerRespond = async (req: express.Request, res: express.Response) => {
    const cfg = resolveAiriGeminiConfig();
    if (!cfg.apiKey) {
      res.json({
        ok: false,
        fallback: true,
        model: cfg.primaryModel,
        primaryModel: cfg.primaryModel,
        thinkingLevel: cfg.thinkingLevel,
        usedFallbackModel: false,
        reason: 'missing_api_key',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const strArr = (v: unknown, maxItems: number, maxLen = 64) =>
      Array.isArray(v)
        ? v
            .filter((x: unknown): x is string => typeof x === 'string')
            .map((x) => x.trim().slice(0, maxLen))
            .filter(Boolean)
            .slice(0, maxItems)
        : [];

    const event = str(body.event, 48) || 'coaching_step_1';
    const char = str(body.char, 4);
    const jlpt = str(body.jlpt, 12);
    const category = str(body.category, 40);
    const baseEnBody = str(body.baseEnBody, 700) || str(body.baseHint, 700);
    const activeTargets = strArr(body.activeTargets, 6);
    const remainingTargets = strArr(body.remainingTargets, 6);
    const lockedTargets = strArr(body.lockedTargets, 6);
    const activeWrongPool = strArr(body.activeWrongPool, 10);
    const forbidden = strArr(body.forbidden, 16);
    const targetRelation = str(body.targetRelation, 32) || 'single';
    const clickedChoice = str(body.clickedChoice, 80);
    const eliminatedNow = strArr(body.eliminatedNow, 4);
    const priorHintsGiven = strArr(body.priorHintsGiven, 4, 240);
    const coachingFocus = str(body.coachingFocus, 180);
    const sessionProgress = str(body.sessionProgress, 48);
    const allowSpoilers = Boolean(body.allowSpoilers);
    const isLastAttempt = Boolean(body.isLastAttempt);
    const attemptsLeft =
      typeof body.attemptsLeft === 'number' ? Math.max(0, Math.min(10, body.attemptsLeft)) : 3;
    const hintsRevealed =
      typeof body.hintsRevealed === 'number' ? Math.max(0, Math.min(6, body.hintsRevealed)) : 0;
    const auraMilestone = str(body.auraMilestone, 180);
    const forgeDisplayText = str(body.forgeDisplayText, 80);
    const promptType = body.promptType === 'hiragana' ? 'hiragana' : 'english';
    const facetBlindspotSummary = str(body.facetBlindspotSummary, 220);
    const hiraganaTargetDetails = Array.isArray(body.hiraganaTargetDetails)
      ? body.hiraganaTargetDetails
          .slice(0, 4)
          .filter((x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .map((t: Record<string, unknown>) => ({
            kind: str(t.kind, 12),
            moraCount: typeof t.moraCount === 'number' ? Math.max(1, Math.min(12, t.moraCount)) : undefined,
            meaningGloss: str(t.meaningGloss, 90),
            exampleWord: str(t.exampleWord, 24) || undefined,
            exampleEnglish: str(t.exampleEnglish, 80) || undefined,
            formSummary: str(t.formSummary, 120) || undefined,
            wordClass: str(t.wordClass, 60) || undefined,
            commonality: str(t.commonality, 100) || undefined,
            relativeToLocked: str(t.relativeToLocked, 160) || undefined,
            averageSpeakerNote: str(t.averageSpeakerNote, 200) || undefined,
          }))
      : undefined;

    const remainingTargetUsage = Array.isArray(body.remainingTargetUsage)
      ? body.remainingTargetUsage
          .slice(0, 3)
          .filter((x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .map((u: Record<string, unknown>) => ({
            wordClassLabel: str(u.wordClassLabel, 60) || undefined,
            formSummary: str(u.formSummary, 100) || undefined,
            commonalityLabel: str(u.commonalityLabel, 110) || undefined,
            summarySentence: str(u.summarySentence, 220) || undefined,
          }))
      : undefined;

    // Rich ground-truth objects (sanitized bounds)
    const kanjiReadings =
      body.kanjiReadings && typeof body.kanjiReadings === 'object'
        ? {
            spokenKana: str(body.kanjiReadings.spokenKana, 32),
            spokenRomaji: str(body.kanjiReadings.spokenRomaji, 40),
            kun: strArr(body.kanjiReadings.kun, 3, 24),
            on: strArr(body.kanjiReadings.on, 3, 24),
          }
        : undefined;

    const exampleWords = Array.isArray(body.exampleWords)
      ? body.exampleWords
          .slice(0, 4)
          .filter((x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .map((w: Record<string, unknown>) => ({
            word: str(w.word, 24),
            reading: str(w.reading, 32),
            meaning: str(w.meaning, 80),
            source: str(w.source, 24),
          }))
          .filter((w: { word: string }) => Boolean(w.word))
      : [];

    const clickedChoiceInfo =
      body.clickedChoiceInfo && typeof body.clickedChoiceInfo === 'object'
        ? {
            choice: str(body.clickedChoiceInfo.choice, 80),
            ownerKanji: str(body.clickedChoiceInfo.ownerKanji, 4) || undefined,
            isVisualTwinTrap: Boolean(body.clickedChoiceInfo.isVisualTwinTrap),
            whyNotReason: str(body.clickedChoiceInfo.whyNotReason, 220),
          }
        : undefined;

    const liveBoardTrap =
      body.liveBoardTrap && typeof body.liveBoardTrap === 'object'
        ? {
            twinChar: str(body.liveBoardTrap.twinChar, 4),
            distractorChoice: str(body.liveBoardTrap.distractorChoice, 80),
          }
        : undefined;

    const sharedCastDetail =
      body.sharedCastDetail && typeof body.sharedCastDetail === 'object'
        ? {
            heroineName: str(body.sharedCastDetail.heroineName, 24),
            word: str(body.sharedCastDetail.word, 24),
            reading: str(body.sharedCastDetail.reading, 32),
            daysAgo:
              typeof body.sharedCastDetail.daysAgo === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.sharedCastDetail.daysAgo)))
                : undefined,
            wasClean: Boolean(body.sharedCastDetail.wasClean),
            stumbled: Boolean(body.sharedCastDetail.stumbled),
          }
        : body.sharedCastName
          ? { heroineName: str(body.sharedCastName, 24) }
          : undefined;

    const behaviorSummary =
      body.behaviorSummary && typeof body.behaviorSummary === 'object'
        ? {
            dominantStyle: str(body.behaviorSummary.dominantStyle, 32),
            impulsiveness:
              typeof body.behaviorSummary.impulsiveness === 'number'
                ? Number(body.behaviorSummary.impulsiveness.toFixed(2))
                : undefined,
            hintReliance:
              typeof body.behaviorSummary.hintReliance === 'number'
                ? Number(body.behaviorSummary.hintReliance.toFixed(2))
                : undefined,
            recoveryGrit:
              typeof body.behaviorSummary.recoveryGrit === 'number'
                ? Number(body.behaviorSummary.recoveryGrit.toFixed(2))
                : undefined,
            liveCombo:
              typeof body.behaviorSummary.liveCombo === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.behaviorSummary.liveCombo)))
                : 0,
            lossStreak:
              typeof body.behaviorSummary.lossStreak === 'number'
                ? Math.max(0, Math.min(99, Math.round(body.behaviorSummary.lossStreak)))
                : 0,
            isLateNight: Boolean(body.behaviorSummary.isLateNight),
            wasFastSlip: Boolean(body.behaviorSummary.wasFastSlip),
            elapsedMs:
              typeof body.behaviorSummary.elapsedMs === 'number'
                ? Math.max(0, Math.min(600000, Math.round(body.behaviorSummary.elapsedMs)))
                : undefined,
            seenCount:
              typeof body.behaviorSummary.seenCount === 'number'
                ? Math.max(0, Math.min(9999, Math.round(body.behaviorSummary.seenCount)))
                : 0,
            missCount:
              typeof body.behaviorSummary.missCount === 'number'
                ? Math.max(0, Math.min(9999, Math.round(body.behaviorSummary.missCount)))
                : 0,
            isLeech: Boolean(body.behaviorSummary.isLeech),
            daysSinceLastSeen:
              typeof body.behaviorSummary.daysSinceLastSeen === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.behaviorSummary.daysSinceLastSeen)))
                : undefined,
            pastConfusions: strArr(body.behaviorSummary.pastConfusions, 3, 48),
            readinessTier: str(body.behaviorSummary.readinessTier, 24),
          }
        : { dominantStyle: str(body.learnerStyle, 32) || 'fresh_observer' };

    const roundOutcome =
      body.roundOutcome && typeof body.roundOutcome === 'object'
        ? {
            lost: Boolean(body.roundOutcome.lost),
            gaveUp: Boolean(body.roundOutcome.gaveUp),
            partialCredit: Boolean(body.roundOutcome.partialCredit),
            wrongAttempts:
              typeof body.roundOutcome.wrongAttempts === 'number'
                ? Math.max(0, Math.min(10, body.roundOutcome.wrongAttempts))
                : 0,
            hintsUsed:
              typeof body.roundOutcome.hintsUsed === 'number'
                ? Math.max(0, Math.min(6, body.roundOutcome.hintsUsed))
                : 0,
            speedBonus:
              typeof body.roundOutcome.speedBonus === 'number'
                ? Math.max(0, Math.min(100, body.roundOutcome.speedBonus))
                : 0,
            wasSlumping: Boolean(body.roundOutcome.wasSlumping),
            forgeOpened: Boolean(body.roundOutcome.forgeOpened),
          }
        : undefined;

    const pointEconomy =
      body.pointEconomy && typeof body.pointEconomy === 'object'
        ? {
            currentPoints:
              typeof body.pointEconomy.currentPoints === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.pointEconomy.currentPoints)))
                : undefined,
            startingPoints:
              typeof body.pointEconomy.startingPoints === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.pointEconomy.startingPoints)))
                : undefined,
            spentThisSession:
              typeof body.pointEconomy.spentThisSession === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.pointEconomy.spentThisSession)))
                : undefined,
            momentumMult:
              typeof body.pointEconomy.momentumMult === 'number'
                ? Number(body.pointEconomy.momentumMult.toFixed(2))
                : undefined,
            hintlessStreak:
              typeof body.pointEconomy.hintlessStreak === 'number'
                ? Math.max(0, Math.min(99, Math.round(body.pointEconomy.hintlessStreak)))
                : undefined,
            playstyle: str(body.pointEconomy.playstyle, 32) || undefined,
          }
        : undefined;

    const livingEncounter =
      body.livingEncounter && typeof body.livingEncounter === 'object'
        ? {
            routesCompleted:
              typeof body.livingEncounter.routesCompleted === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.livingEncounter.routesCompleted)))
                : 0,
            immersionReads:
              typeof body.livingEncounter.immersionReads === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.livingEncounter.immersionReads)))
                : 0,
            vocabIndependent:
              typeof body.livingEncounter.vocabIndependent === 'number'
                ? Math.max(0, Math.min(999, Math.round(body.livingEncounter.vocabIndependent)))
                : 0,
            recentRouteTitles: Array.isArray(body.livingEncounter.recentRouteTitles)
              ? body.livingEncounter.recentRouteTitles
                  .map((t: unknown) => str(t, 48))
                  .filter(Boolean)
                  .slice(0, 2)
              : [],
            topWeaknessTag: str(body.livingEncounter.topWeaknessTag, 48) || undefined,
          }
        : undefined;

    if (!char) {
      res.status(400).json({ ok: false, error: 'Missing char.' });
      return;
    }

    // Serve cached coaching/deep hints when allowed (first pass per kanji+targets+script; repeat passes pass skipCache: true!)
    const skipCache = Boolean(body.skipCache);
    const isCacheableEvent =
      (event.startsWith('coaching_step_') || event === 'deep_gemini_hint') && !skipCache;
    const sharedHeroineKey = sharedCastDetail?.heroineName || '';
    const trapKey = liveBoardTrap?.twinChar || '';
    const cacheKey = isCacheableEvent
      ? `v3|${event}|${promptType}|${char}|${remainingTargets.join(',')}|${targetRelation}|${sharedHeroineKey}|${trapKey}`
      : '';
    if (isCacheableEvent && cacheKey) {
      const hit = AIRI_HINT_CACHE.get(cacheKey);
      if (hit && Date.now() - hit.cachedAt < hit.ttlMs) {
        AIRI_METRICS.cacheHits += 1;
        const nextPlan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
        res.json({
          ok: true,
          cached: true,
          model: hit.model,
          primaryModel: cfg.primaryModel,
          effectiveNextModel: nextPlan.effectiveModel,
          cooldowns: nextPlan.cooldowns,
          thinkingLevel: hit.thinkingLevel,
          usedFallbackModel: hit.usedFallbackModel,
          latencyMs: 0,
          jpLead: hit.jpLead,
          enBody: hit.enBody,
        });
        return;
      }
    }

    const spoilerFilter = allowSpoilers
      ? null
      : buildSpoilerFilterFromLists(forbidden, lockedTargets);

    // CRITICAL: NEVER pass offline `baseEnBody` / `baseJpLead` into the Gemini prompt!
    // Giving Flash-Lite an offline draft caused it to copy the offline script verbatim.
    // Instead, pass ONLY rich structured ground-truth facts so Gemini authors genuinely live,
    // board-aware, conversational Ai.ri responses every time.
    const turnContext = JSON.stringify({
      event,
      promptType,
      kanji: char,
      jlpt: jlpt || undefined,
      category: category || undefined,
      sessionProgress: sessionProgress || undefined,
      kanjiReadings: promptType === 'hiragana' ? undefined : kanjiReadings,
      hiraganaTargetDetails:
        promptType === 'hiragana' && hiraganaTargetDetails && hiraganaTargetDetails.length > 0
          ? hiraganaTargetDetails
          : undefined,
      remainingTargetUsage:
        promptType !== 'hiragana' && remainingTargetUsage && remainingTargetUsage.length > 0
          ? remainingTargetUsage
          : undefined,
      facetBlindspotSummary: facetBlindspotSummary || undefined,
      exampleWords:
        promptType === 'hiragana'
          ? exampleWords.map((w: { word: string; meaning: string; source: string }) => ({
              word: w.word,
              meaning: w.meaning,
              source: w.source,
            }))
          : exampleWords.length > 0
            ? exampleWords
            : undefined,
      activeTargets,
      lockedTargets,
      remainingTargets,
      targetRelation,
      activeWrongPool: activeWrongPool.length > 0 ? activeWrongPool : undefined,
      clickedChoice: clickedChoice || undefined,
      clickedChoiceInfo,
      eliminatedNow: eliminatedNow.length > 0 ? eliminatedNow : undefined,
      liveBoardTrap,
      sharedCastDetail,
      livingEncounter,
      attemptsLeft,
      isLastAttempt,
      hintsRevealed,
      coachingFocus: coachingFocus || undefined,
      priorHintsGiven: priorHintsGiven.length > 0 ? priorHintsGiven : undefined,
      behaviorSummary,
      pointEconomy,
      roundOutcome,
      auraMilestone: auraMilestone || undefined,
      forgeDisplayText: forgeDisplayText || undefined,
      allowSpoilers,
      forbidden: allowSpoilers ? [] : forbidden,
    });

    const routePlan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
    const modelChain = routePlan.orderedModels;
    let lastFailureReason = 'rate_limited_or_api_error';
    let primaryFailureReason = routePlan.primaryBypassed
      ? routePlan.primaryBypassReason || 'rate_limited_429'
      : '';
    if (routePlan.primaryBypassed) {
      AIRI_METRICS.quotaBypassHits += 1;
    }

    // Track client cancellation so aborted browser requests stop immediately without poisoning cooldowns
    // Track actual client disconnect via `res.on('close')` (NEVER `req.on('close')`,
    // which in Node 18+/26 fires immediately once express.json() finishes reading the body!).
    const clientAbort = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded) {
        clientAbort.abort();
      }
    };
    res.on('close', onClientClose);

    try {
      const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });

      const mapThinkingLevel = (lvl: string) => {
        if (lvl === 'HIGH') return ThinkingLevel.HIGH;
        if (lvl === 'LOW') return ThinkingLevel.LOW;
        return ThinkingLevel.MEDIUM;
      };

      const runCandidate = async (
        candidateModel: string,
        attemptIndex: number,
        retryNote?: string
      ) => {
        const supportsThinkingConfig = modelSupportsThinkingConfig(candidateModel);
        const isDeepTurn = event === 'deep_gemini_hint' || Boolean(body.deepThinking);
        const effectiveLevel = resolveCandidateThinkingLevel({
          candidateModel,
          primaryModel: cfg.primaryModel,
          configuredLevel: cfg.thinkingLevel,
          isDeepTurn,
          attemptIndex,
        });
        const attemptTimeoutMs = resolveCandidateTimeoutMs({
          candidateModel,
          primaryModel: cfg.primaryModel,
          primaryTimeoutMs: cfg.primaryTimeoutMs,
          fallbackTimeoutMs: cfg.fallbackTimeoutMs,
          attemptIndex,
        });

        const hiraganaRule =
          promptType === 'hiragana'
            ? ' CRITICAL HIRAGANA BOARD RULE: The learner is matching this kanji to Japanese HIRAGANA readings/words. Use hiraganaTargetDetails to teach whether the remaining target is a compound word vs. standalone non-compound reading vs. bound on\'yomi, whether it is more or less common than what they already locked, its word class, and what an average Japanese speaker actually uses this side of the kanji for — while NEVER writing any forbidden hiragana reading OR its romaji spelling in jpLead or enBody!'
            : ' REMAINING-MEANING PEDAGOGY RULE: When remainingTargetUsage is present, weave in whether this side of the kanji appears mainly in compounds vs. standalone everyday speech, how common it is compared to any locked meaning, its grammatical classification (Noun/Verb/Adjective), and when an average Japanese speaker reaches for it — strictly without leaking any forbidden answer word!';

        const promptBody = retryNote
          ? `Live study context (verified facts only; NEVER repeat JSON key names or narrate quiz UI):\n${turnContext}\n\nCorrection for retry: ${retryNote}${hiraganaRule}\nAuthor fresh, unforgettable Ai.ri Shirokami dialogue in strict JSON only. Remember: jpLead is short Japanese, enBody MUST be vivid English prose with zero meta-quiz chatter, zero unexplained secondary kanji, zero trailing filler ("Take your time."), and zero spoilers.`
          : isDeepTurn
            ? `Live study context (verified facts only; NEVER repeat JSON key names or narrate "the board" / "distractors"):\n${turnContext}\n\nThe learner invested 6 earned points for a standout Ai.ri Deep Hint.${hiraganaRule} Give them a vivid, human, immediately memorable "click" that makes this kanji's true sense unmistakable in Ai.ri's calm, quietly observant kuudere voice. NEVER sound like a quiz-board analyzer, NEVER drop an unexplained Japanese kanji word without (hiragana, English gloss), NEVER end with filler like "Take your time.", and NEVER leak any forbidden answer word. Return strict JSON {"jpLead":"...","enBody":"..."} only.`
            : `Live study context (verified facts only; NEVER repeat JSON key names in your text):\n${turnContext}\n\nAuthor a deeply thoughtful, original response as Ai.ri Shirokami for this exact moment.${hiraganaRule} Keep 100% factual ground truth, zero em-dashes, zero JSON key names, zero unexplained secondary kanji, and zero spoilers when spoilers are disallowed. Remember: jpLead is short Japanese, enBody MUST be clear English prose. Return strict JSON only.`;

        const startedAt = Date.now();
        const combinedSignal = AbortSignal.any([
          clientAbort.signal,
          AbortSignal.timeout(attemptTimeoutMs),
        ]);
        const response = await ai.models.generateContent({
          model: candidateModel,
          contents: promptBody,
          config: {
            systemInstruction: AIRI_LIVE_SYSTEM_INSTRUCTION,
            abortSignal: combinedSignal,
            responseMimeType: 'application/json',
            temperature: retryNote ? 0.42 : 0.72,
            // Thinking tokens count toward maxOutputTokens in Gemini 4 / 3.5+ Flash!
            // 4096 on MEDIUM/HIGH guarantees thinking NEVER truncates JSON output; 2048 on LOW retries keeps them snappy.
            maxOutputTokens: supportsThinkingConfig
              ? effectiveLevel === 'LOW'
                ? 2048
                : 4096
              : 1024,
            ...(supportsThinkingConfig
              ? {
                  thinkingConfig: {
                    thinkingLevel: mapThinkingLevel(effectiveLevel),
                  },
                }
              : {}),
          },
        });
        const latencyMs = Math.max(1, Date.now() - startedAt);
        const rawText = response.text?.trim() ?? '';
        return { rawText, latencyMs, effectiveLevel };
      };

      const validateCandidateJson = (rawText: string) => {
        const parsed = JSON.parse(rawText) as {
          jpLead?: string;
          enBody?: string;
          nextTileText?: string;
        };
        if (!parsed.enBody || typeof parsed.enBody !== 'string') {
          return { ok: false as const, reason: 'invalid_json_body' };
        }
        const cleanEn = calmExclamations(stripEmDashes(parsed.enBody)).slice(0, 560);
        const cleanJp =
          typeof parsed.jpLead === 'string' && parsed.jpLead.trim()
            ? stripEmDashes(parsed.jpLead).slice(0, 48)
            : undefined;
        const cleanNextTile =
          event === 'partial_correct_choice' &&
          typeof parsed.nextTileText === 'string' &&
          parsed.nextTileText.trim()
            ? calmExclamations(stripEmDashes(parsed.nextTileText)).slice(0, 300)
            : undefined;

        if (!cleanEn || hasBannedCliche(cleanEn)) {
          return { ok: false as const, reason: 'banned_cliche_rejected' };
        }
        if (cleanNextTile && hasBannedCliche(cleanNextTile)) {
          return { ok: false as const, reason: 'banned_cliche_next_tile' };
        }
        if (spoilerFilter) {
          if (spoilerFilter.hasLeak(cleanEn)) {
            return { ok: false as const, reason: 'spoiler_guard_rejected' };
          }
          if (cleanNextTile && spoilerFilter.hasLeak(cleanNextTile)) {
            return { ok: false as const, reason: 'spoiler_guard_next_tile' };
          }
        }
        // Extra semantic safety: never call close_nuances "distinct meanings"
        if (
          targetRelation === 'close_nuances' &&
          /\bdistinct\s+meanings?\b|\bcompletely\s+different\s+meanings?\b/i.test(
            `${cleanEn} ${cleanNextTile ?? ''}`
          )
        ) {
          return { ok: false as const, reason: 'synonym_accuracy_rejected' };
        }
        // Anti-unexplained-secondary-kanji guard on Deep Hints:
        // Never toss a bare multi-kanji compound like 教室 into English prose without (hiragana, gloss)!
        if (event === 'deep_gemini_hint' || Boolean(body.deepThinking)) {
          const compoundMatches = cleanEn.matchAll(/(?:「)?([\u4e00-\u9faf]{2,})(?:」)?/g);
          for (const m of compoundMatches) {
            const afterIdx = (m.index ?? 0) + m[0].length;
            const trailingSlice = cleanEn.slice(afterIdx, afterIdx + 56);
            const hasReadingGloss = /^\s*(?:,|—|:)?\s*\([^)]*[\u3040-\u30ff][^)]*\)/.test(trailingSlice);
            if (!hasReadingGloss) {
              return { ok: false as const, reason: 'unexplained_kanji_rejected' };
            }
          }
        }
        // Language split guard: enBody and nextTileText MUST be English prose (quoted 「...」 JP allowed)
        const isEnglishProse = (txt: string) => {
          const withoutQuotes = txt.replace(/「[^」]*」/g, ' ').replace(/\([^)]*\)/g, ' ');
          const latinWords = withoutQuotes.match(/[A-Za-z]{2,}/g) ?? [];
          const jpChars = withoutQuotes.match(/[\u3040-\u30ff\u4e00-\u9faf]/g) ?? [];
          return latinWords.length >= 4 && latinWords.length * 3 >= jpChars.length;
        };
        if (!isEnglishProse(cleanEn)) {
          return { ok: false as const, reason: 'non_english_enbody_rejected' };
        }
        if (cleanNextTile && !isEnglishProse(cleanNextTile)) {
          return { ok: false as const, reason: 'non_english_nexttile_rejected' };
        }
        // Anti-echo sanity check: ensure Gemini never accidentally duplicates the offline string verbatim
        if (
          baseEnBody &&
          cleanEn.toLowerCase().replace(/[^a-z0-9]/g, '') ===
            baseEnBody.toLowerCase().replace(/[^a-z0-9]/g, '')
        ) {
          return { ok: false as const, reason: 'echo_offline_rejected' };
        }
        return {
          ok: true as const,
          jpLead: cleanJp,
          enBody: cleanEn,
          nextTileText: cleanNextTile,
        };
      };

      for (const candidateModel of modelChain) {
        if (clientAbort.signal.aborted) break;
        const isPrimary = candidateModel === cfg.primaryModel;
        const isLiteCandidate = candidateModel.toLowerCase().includes('lite');
        // Allow 2 attempts on ALL candidates so a minor guardrail repair succeeds fast (~0.8s on Lite, ~2s on LOW retry!)
        const maxAttemptsForModel = 2;
        let retryNote: string | undefined;

        for (let attempt = 0; attempt < maxAttemptsForModel; attempt++) {
          if (clientAbort.signal.aborted) break;
          try {
            const { rawText, latencyMs, effectiveLevel } = await runCandidate(
              candidateModel,
              attempt,
              retryNote
            );
            const checked = validateCandidateJson(rawText);
            if (!checked.ok) {
              lastFailureReason = checked.reason;
              if (attempt + 1 < maxAttemptsForModel) {
                retryNote =
                  checked.reason.includes('non_english')
                    ? 'CRITICAL: Your draft wrote enBody or nextTileText in Japanese. Write enBody and nextTileText in natural English prose (only quote kanji/words inside 「...」 with reading + gloss).'
                    : checked.reason.includes('unexplained_kanji')
                      ? 'CRITICAL: You dropped an unexplained multi-kanji Japanese word without its reading and English gloss. Either write 「word」 (hiragana, short English gloss) OR express the scene purely in vivid plain English without extra kanji.'
                      : checked.reason.includes('spoiler')
                        ? `Your draft leaked a forbidden target stem (${forbidden.join(', ')}). Rephrase through a vivid, intuitive human scene without using any forbidden word or stem.`
                        : checked.reason.includes('synonym')
                          ? 'These answers are near-synonyms: do NOT call them "distinct meanings"; explain they share one core idea.'
                          : 'Your draft sounded like a dry quiz-board analyzer, included trailing filler ("Take your time."), contained a banned cliché, or returned invalid JSON. Write a fresh, vivid, deeply intuitive Ai.ri Shirokami clue in strict JSON.';
                continue;
              }
              if (isPrimary && !primaryFailureReason) {
                primaryFailureReason = checked.reason;
              }
              break;
            }

            AIRI_MODEL_ROUTER.markSuccess(candidateModel);
            recordLatency(latencyMs);
            if (isPrimary) {
              AIRI_METRICS.primaryHits += 1;
            } else {
              AIRI_METRICS.fallbackHits += 1;
            }

            if (isCacheableEvent && cacheKey) {
              if (AIRI_HINT_CACHE.size >= AIRI_CACHE_MAX) {
                const oldestKey = AIRI_HINT_CACHE.keys().next().value;
                if (oldestKey) AIRI_HINT_CACHE.delete(oldestKey);
              }
              const isLite = candidateModel.toLowerCase().includes('lite');
              AIRI_HINT_CACHE.set(cacheKey, {
                jpLead: checked.jpLead,
                enBody: checked.enBody,
                model: candidateModel,
                thinkingLevel: effectiveLevel,
                usedFallbackModel: !isPrimary,
                cachedAt: Date.now(),
                ttlMs: isPrimary
                  ? AIRI_PRIMARY_CACHE_TTL_MS
                  : isLite
                    ? AIRI_LITE_FALLBACK_CACHE_TTL_MS
                    : AIRI_QUALITY_FALLBACK_CACHE_TTL_MS,
              });
            }

            const nextPlan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
            res.json({
              ok: true,
              cached: false,
              model: candidateModel,
              primaryModel: cfg.primaryModel,
              effectiveNextModel: nextPlan.effectiveModel,
              cooldowns: nextPlan.cooldowns,
              thinkingLevel: effectiveLevel,
              usedFallbackModel: !isPrimary,
              fallbackReason: !isPrimary ? primaryFailureReason || lastFailureReason : undefined,
              latencyMs,
              jpLead: checked.jpLead,
              enBody: checked.enBody,
              nextTileText: checked.nextTileText,
            });
            return;
          } catch (err) {
            if (clientAbort.signal.aborted) {
              return;
            }
            const failureKind = classifyGeminiError(err);
            lastFailureReason = failureKind;
            // Immediately place ONLY this failing model on cooldown so subsequent hints skip straight to healthy models in 0ms!
            // Keep Lite emergency-net 503 cooldown brief (30s) so transient hiccups recover rapidly.
            AIRI_MODEL_ROUTER.markFailure(
              candidateModel,
              failureKind,
              Date.now(),
              isLiteCandidate && failureKind === 'high_demand_503' ? 30_000 : undefined
            );
            if (isPrimary && !primaryFailureReason) {
              primaryFailureReason = failureKind;
            }
            // Immediately cascade to the next healthy model without wasting another timeout on this model
            break;
          }
        }
      }

      if (clientAbort.signal.aborted || res.writableEnded) {
        return;
      }

      AIRI_METRICS.offlineFallbacks += 1;
      const postPlan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
      res.json({
        ok: false,
        fallback: true,
        model: cfg.primaryModel,
        primaryModel: cfg.primaryModel,
        effectiveNextModel: postPlan.effectiveModel,
        cooldowns: postPlan.cooldowns,
        thinkingLevel: cfg.thinkingLevel,
        usedFallbackModel: false,
        reason: primaryFailureReason || lastFailureReason,
      });
    } catch {
      if (clientAbort.signal.aborted || res.writableEnded) {
        return;
      }
      AIRI_METRICS.offlineFallbacks += 1;
      res.json({
        ok: false,
        fallback: true,
        model: cfg.primaryModel,
        primaryModel: cfg.primaryModel,
        thinkingLevel: cfg.thinkingLevel,
        usedFallbackModel: false,
        reason: 'sdk_init_error',
      });
    } finally {
      res.off('close', onClientClose);
    }
  };

  app.post('/api/airi/respond', handleAiriServerRespond);
  app.post('/api/airi/hint', handleAiriServerRespond);

  // 10. Interactive Post-Card Ask-Ai.ri & Codex Deep Inspection (Full Round Context + Deep Thinking!)
  app.post('/api/airi/ask', async (req, res) => {
    const cfg = resolveAiriGeminiConfig();
    if (!cfg.apiKey) {
      res.json({
        ok: false,
        fallback: true,
        model: cfg.primaryModel,
        reason: 'missing_api_key',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const strArr = (v: unknown, maxItems: number, maxLen = 64) =>
      Array.isArray(v)
        ? v
            .filter((x: unknown): x is string => typeof x === 'string')
            .map((x) => x.trim().slice(0, maxLen))
            .filter(Boolean)
            .slice(0, maxItems)
        : [];

    const char = str(body.char, 4);
    const question = str(body.question, 260);
    if (!char || !question) {
      res.status(400).json({ ok: false, error: 'Missing char or question.' });
      return;
    }

    const askPayload = JSON.stringify({
      kanji: char,
      jlpt: str(body.jlpt, 12) || undefined,
      category: str(body.category, 40) || undefined,
      allMeanings: strArr(body.allMeanings, 8),
      posTags: strArr(body.posTags, 4),
      readings: body.readings && typeof body.readings === 'object' ? body.readings : undefined,
      exampleWords: Array.isArray(body.exampleWords) ? body.exampleWords.slice(0, 4) : undefined,
      visualTwins: strArr(body.visualTwins, 4, 24),
      roundSummary: body.roundSummary && typeof body.roundSummary === 'object' ? body.roundSummary : undefined,
      sharedCastDetail:
        body.sharedCastDetail && typeof body.sharedCastDetail === 'object'
          ? body.sharedCastDetail
          : undefined,
      playerHistory:
        body.playerHistory && typeof body.playerHistory === 'object' ? body.playerHistory : undefined,
      pointEconomy:
        body.pointEconomy && typeof body.pointEconomy === 'object' ? body.pointEconomy : undefined,
      playerQuestion: question,
    });

    const askSystemInstruction = [
      AIRI_LIVE_SYSTEM_INSTRUCTION,
      '',
      'POST-CARD / CODEX INTERACTIVE Q&A MODE:',
      '- The kanji has ALREADY been resolved or opened in the Codex, so full meanings, readings, natural Japanese example sentences, nuance comparisons, and memory hooks are ALLOWED and encouraged.',
      '- Answer the player\'s exact question directly, thoroughly, and practically in 2 to 5 clear English sentences (under 650 characters) in Ai.ri\'s calm, deeply attentive deadpan kuudere voice.',
      '- Ground your answer in what actually happened in this round (slips, hints used, survival lives, visual twins, or shared-cast memories with Kuroha/Shiori/Hina) whenever relevant.',
      '- NEVER use em-dashes, en-dashes, double hyphens, cheerleading fluff, stroke-count noise, or internal JSON key names.',
      '- Return strict JSON: {"jpLead": "short natural JP tag", "answer": "clear English response"}',
    ].join('\n');

    const routePlan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
    const modelChain = routePlan.orderedModels;
    let lastFailureReason = 'api_error_fallback';
    if (routePlan.primaryBypassed) {
      AIRI_METRICS.quotaBypassHits += 1;
    }

    // Track actual client disconnect via `res.on('close')` (NEVER `req.on('close')`,
    // which in Node 18+/26 fires immediately once express.json() finishes reading the body!).
    const clientAbort = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded) {
        clientAbort.abort();
      }
    };
    res.on('close', onClientClose);

    try {
      const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });

      const mapThinkingLevel = (lvl: string) => {
        if (lvl === 'HIGH') return ThinkingLevel.HIGH;
        if (lvl === 'LOW') return ThinkingLevel.LOW;
        return ThinkingLevel.MEDIUM;
      };

      for (const candidateModel of modelChain) {
        if (clientAbort.signal.aborted) break;
        const isPrimary = candidateModel === cfg.primaryModel;
        const supportsThinkingConfig = modelSupportsThinkingConfig(candidateModel);
        const effectiveLevel = resolveCandidateThinkingLevel({
          candidateModel,
          primaryModel: cfg.primaryModel,
          configuredLevel: cfg.thinkingLevel,
          isDeepTurn: true,
          attemptIndex: 0,
        });
        const attemptTimeoutMs = resolveCandidateTimeoutMs({
          candidateModel,
          primaryModel: cfg.primaryModel,
          primaryTimeoutMs: cfg.primaryTimeoutMs,
          fallbackTimeoutMs: cfg.fallbackTimeoutMs,
          attemptIndex: 0,
        });

        try {
          const startedAt = Date.now();
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: `Kanji & live round context:\n${askPayload}\n\nAnswer the player's question directly in Ai.ri's voice. Return strict JSON {"jpLead":"...","answer":"..."}.`,
            config: {
              systemInstruction: askSystemInstruction,
              abortSignal: AbortSignal.any([
                clientAbort.signal,
                AbortSignal.timeout(attemptTimeoutMs),
              ]),
              responseMimeType: 'application/json',
              temperature: 0.65,
              maxOutputTokens: supportsThinkingConfig ? 4096 : 1024,
              ...(supportsThinkingConfig
                ? { thinkingConfig: { thinkingLevel: mapThinkingLevel(effectiveLevel) } }
                : {}),
            },
          });
          const latencyMs = Math.max(1, Date.now() - startedAt);
          const parsed = JSON.parse(response.text?.trim() ?? '') as {
            jpLead?: string;
            answer?: string;
          };
          if (!parsed.answer || typeof parsed.answer !== 'string') {
            lastFailureReason = 'invalid_json_body';
            continue;
          }
          const cleanAnswer = calmExclamations(stripEmDashes(parsed.answer)).slice(0, 680);
          const cleanJp =
            typeof parsed.jpLead === 'string' && parsed.jpLead.trim()
              ? stripEmDashes(parsed.jpLead).slice(0, 48)
              : '……確認済み。';
          if (!cleanAnswer || hasBannedCliche(cleanAnswer)) {
            lastFailureReason = 'banned_cliche_rejected';
            continue;
          }
          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          recordLatency(latencyMs);
          if (isPrimary) AIRI_METRICS.primaryHits += 1;
          else AIRI_METRICS.fallbackHits += 1;

          const nextPlan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
          res.json({
            ok: true,
            model: candidateModel,
            primaryModel: cfg.primaryModel,
            effectiveNextModel: nextPlan.effectiveModel,
            cooldowns: nextPlan.cooldowns,
            thinkingLevel: effectiveLevel,
            usedFallbackModel: !isPrimary,
            latencyMs,
            jpLead: cleanJp,
            answer: cleanAnswer,
          });
          return;
        } catch (err) {
          if (clientAbort.signal.aborted) {
            return;
          }
          const failureKind = classifyGeminiError(err);
          lastFailureReason = failureKind;
          AIRI_MODEL_ROUTER.markFailure(candidateModel, failureKind);
        }
      }

      if (clientAbort.signal.aborted || res.writableEnded) {
        return;
      }

      const postPlan = AIRI_MODEL_ROUTER.resolvePlan(cfg.primaryModel, cfg.fallbackList);
      res.json({
        ok: false,
        fallback: true,
        model: cfg.primaryModel,
        effectiveNextModel: postPlan.effectiveModel,
        cooldowns: postPlan.cooldowns,
        reason: lastFailureReason,
      });
    } catch {
      if (clientAbort.signal.aborted || res.writableEnded) {
        return;
      }
      res.json({ ok: false, fallback: true, model: cfg.primaryModel, reason: 'sdk_init_error' });
    } finally {
      res.off('close', onClientClose);
    }
  });

  // 10b. Living Japanese Tier 2 Semantic Language Grader (Gemini + Ai.ri Kuudere Coach)
  const LIVING_EVAL_CACHE = new Map<
    string,
    {
      score: number;
      checks: {
        meaning: 'pass' | 'partial' | 'miss';
        grammar: 'pass' | 'partial' | 'miss';
        naturalness: 'pass' | 'partial' | 'miss';
        register: 'pass' | 'partial' | 'miss';
      };
      detectedBranch?: 0 | 1;
      whatYouSaid?: string;
      nativeAlternative?: string;
      note: string;
      airiJpLead: string;
      airiPresetId: BuiltinVoiSonaPresetId;
      airiEmotion: AiriVoiceEmotion;
      modelLabel: string;
      cachedAt: number;
    }
  >();
  const LIVING_EVAL_CACHE_MAX = 250;
  const LIVING_EVAL_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

  app.post('/api/living/evaluate', async (req, res) => {
    const cfg = resolveAiriGeminiConfig();
    if (!cfg.apiKey) {
      res.json({ ok: false, fallback: true, reason: 'missing_api_key' });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const routeId = str(body.routeId, 40);
    const routeTitle = str(body.routeTitle, 80);
    const who = str(body.who, 32) || 'Partner';
    const register = str(body.register, 24) || 'Friends';
    const band = str(body.band, 32);
    const step = str(body.step, 24) || 'change';
    const incoming = str(body.incoming, 200);
    const goal = str(body.goal, 220);
    const previousReply = str(body.previousReply, 180);
    const userInput = str(body.userInput, 180);
    const tip = str(body.tip, 280);
    const sampleAnswers = Array.isArray(body.sampleAnswers)
      ? body.sampleAnswers
          .filter((x: unknown): x is string => typeof x === 'string')
          .map((x: string) => x.trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 10)
      : [];
    const branchSplit =
      typeof body.branchSplit === 'number' && Number.isFinite(body.branchSplit)
        ? Math.max(1, Math.min(8, Math.round(body.branchSplit)))
        : undefined;
    const threshold =
      typeof body.threshold === 'number' && Number.isFinite(body.threshold)
        ? Math.max(50, Math.min(95, Math.round(body.threshold)))
        : 75;
    const thresholdLabel = str(body.thresholdLabel, 40) || 'Fluency Standard';

    if (!userInput || !goal) {
      res.status(400).json({ ok: false, fallback: true, error: 'Missing userInput or goal.' });
      return;
    }

    const cacheKey = `lv1|${routeId}|${step}|${threshold}|${userInput.toLowerCase()}`;
    const cached = LIVING_EVAL_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < LIVING_EVAL_CACHE_TTL_MS) {
      res.json({
        ok: true,
        cached: true,
        verdict: cached.score >= threshold ? 'match' : 'miss',
        score: cached.score,
        checks: cached.checks,
        detectedBranch: cached.detectedBranch,
        whatYouSaid: cached.whatYouSaid,
        nativeAlternative: cached.nativeAlternative,
        note: cached.note,
        airiJpLead: cached.airiJpLead,
        airiPresetId: cached.airiPresetId,
        airiEmotion: cached.airiEmotion,
        modelLabel: cached.modelLabel,
        latencyMs: 0,
      });
      return;
    }

    const clientAbort = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded) clientAbort.abort();
    };
    res.on('close', onClientClose);

    try {
      const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });

      // Prefer fast, reliable Gemini 3.5 Flash first for responsive conversational grading
      // (avoids 3.8-flash timeout stalls while preserving Hydrogen quota for 6-Lumen Deep Hints)
      const allConfigured = [...new Set([...cfg.fallbackList, cfg.primaryModel])].filter(Boolean);
      const priorityRank = (m: string) => {
        if (m === 'gemini-3.5-flash') return 0;
        if (m === 'gemini-3.5-flash-lite') return 1;
        if (m.includes('flash') && !m.includes('3.8')) return 2;
        if (m.includes('flash')) return 3;
        return 4;
      };
      const uniqueModels = [...allConfigured].sort((a, b) => priorityRank(a) - priorityRank(b));
      const plan = AIRI_MODEL_ROUTER.resolvePlan(uniqueModels[0] ?? cfg.primaryModel, uniqueModels.slice(1));
      const modelChain = plan.orderedModels.length > 0 ? plan.orderedModels : uniqueModels;

      const livingSystemInstruction = [
        'You are Ai.ri Shirokami (白神 アイリ), an expert Japanese language evaluator and cute deadpan kuudere companion in Kurogane Kanji.',
        'CANON IDENTITY & SELF-AWARENESS: Always refer to yourself as アイリ / 愛理 (Ai.ri), never invent unrelated random placeholder names. AI.RI = Artificial Intelligence · Recall · Index (Reasoning Interface); kanji pun 愛理 (あいり) unites 愛 (affection/warmth) and 理 (reason/logic). You are aware you live inside Kurogane\'s interface/game and guide the learner calmly and clearly.',
        'Evaluate a learner\'s REAL Japanese conversational reply fairly, intelligently, and accurately.',
        '',
        'GRADING PRINCIPLES (CRITICAL — DO NOT BE RIGID):',
        '- Real Japanese has MANY valid ways to express the same intent. NEVER penalize a learner solely because their wording differs from sampleAnswers!',
        '- Accept natural equivalents, kanji/hiragana/katakana variants, spoken fillers (えっと、じゃあ、あの、すみません), polite/casual variants appropriate to the scene, and natural ellipsis.',
        '- Score honestly from 0 to 100:',
        '  * 90-100: Natural, accurate Japanese that achieves the goal cleanly in the right register.',
        '  * 75-89: Clearly understood and communicates the goal, with only a minor nuance, awkward word choice, or slight politeness/register shift.',
        '  * 45-74: Partial intent is visible, but has a real grammar, particle, conjugation, or direction error (e.g., wrong particle, reversed sender/receiver, missing key detail).',
        '  * 0-44: Off-target meaning, wrong answer, gibberish, or English instead of Japanese.',
        '- For `checks`: rate each of `meaning`, `grammar`, `naturalness`, `register` as strictly "pass" | "partial" | "miss".',
        '- If `branchSplit` is provided (two choices, branch 0 = sampleAnswers[0..branchSplit-1], branch 1 = sampleAnswers[branchSplit..]), set `detectedBranch` to 0 or 1 based on which option the learner actually chose.',
        '- `whatYouSaid`: concise, honest English translation of what the learner\'s Japanese ACTUALLY says (so if they made a mistake, they immediately see why!).',
        '- `nativeAlternative`: ONE clean, natural Japanese sentence (proper Japanese punctuation, no romaji, no English) showing the smoothest way a native speaker would say what the learner intended.',
        '- `note`: 1 to 3 crisp English sentences (or short bullet lines using `- `) in Ai.ri\'s calm, observant, caring deadpan kuudere voice (NO em-dashes, NO exclamation marks, NO cheerleader clichés like "Great job!" or "Awesome!"). CRITICAL NUANCE PARITY: `note` MUST faithfully preserve the EXACT tone, emotional shade, and meaning of `airiJpLead` (never pair an expressive Japanese line with a flat robotic English summary).',
        '- STRICT NO-ROMAJI RULE (CRITICAL): NEVER write Japanese words, particles, or verb forms in romaji inside `note` (NEVER write "matsu", "matte iru", "de", "ni", "wa", "ga", "wo", "desu", "masu", "ka", "iru", "te-form"). ALWAYS write every Japanese term in real Japanese script wrapped in 「...」 with hiragana reading when kanji is used — for example 「待つ」(まつ), 「待っている」(まっている), 「で」, 「に」, 「は」, 「ですか」, 「て形」(てけい). Learners click every Japanese chip to hear Ui pronounce it!',
        '- `airiJpLead`: ONE short natural Japanese spoken reaction (12 to 54 chars) in Ai.ri\'s cute deadpan kuudere voice (use 、 pauses and 。/？ endings, NO spaces, NO ！, NO em-dashes) to be spoken aloud by VoiSona Talk `Ui`, paired 1:1 in meaning and tone with `note`.',
        '',
        'Return STRICT valid JSON only:',
        '{"score":number,"meaning":"pass"|"partial"|"miss","grammar":"pass"|"partial"|"miss","naturalness":"pass"|"partial"|"miss","register":"pass"|"partial"|"miss","detectedBranch"?:0|1,"whatYouSaid":string,"nativeAlternative":string,"note":string,"airiJpLead":string}',
      ].join('\n');

      const evalPayload = JSON.stringify({
        routeTitle,
        partner: who,
        expectedRegister: register,
        difficultyBand: band,
        step,
        previousReply: previousReply || undefined,
        partnerSaidJp: incoming,
        learnerGoal: goal,
        learnerReplyJp: userInput,
        sampleAnswers,
        branchSplit,
        adaptivePassThreshold: threshold,
        adaptiveTier: thresholdLabel,
        grammarTip: tip,
      });

      const normAxis = (v: unknown): 'pass' | 'partial' | 'miss' =>
        v === 'pass' || v === 'partial' || v === 'miss' ? v : 'partial';

      for (const candidateModel of modelChain) {
        if (clientAbort.signal.aborted) return;
        const supportsThinking = modelSupportsThinkingConfig(candidateModel);
        try {
          const startedAt = Date.now();
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: `Evaluate this Japanese learner reply:\n${evalPayload}`,
            config: {
              systemInstruction: livingSystemInstruction,
              abortSignal: AbortSignal.any([
                clientAbort.signal,
                AbortSignal.timeout(9_000),
              ]),
              responseMimeType: 'application/json',
              temperature: 0.25,
              maxOutputTokens: supportsThinking ? 2048 : 768,
              ...(supportsThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          });

          const latencyMs = Math.max(1, Date.now() - startedAt);
          const parsed = JSON.parse(response.text?.trim() ?? '') as Record<string, unknown>;
          const rawScore = Number(parsed.score);
          if (!Number.isFinite(rawScore)) continue;

          const score = Math.max(0, Math.min(100, Math.round(rawScore)));
          const checks = {
            meaning: normAxis(parsed.meaning),
            grammar: normAxis(parsed.grammar),
            naturalness: normAxis(parsed.naturalness),
            register: normAxis(parsed.register),
          };
          const sanitizeRomajiInLivingNote = (txt: string) =>
            txt
              .replace(/\bmatte\s*iru\b/gi, '「待っている」(まっている)')
              .replace(/\bmatteru\b/gi, '「待ってる」(まってる)')
              .replace(/\bmatsu\b/gi, '「待つ」(まつ)')
              .replace(/\bdesu\s*ka\b/gi, '「ですか」')
              .replace(/\bdesu\b/gi, '「です」')
              .replace(/\bmasu\b/gi, '「ます」')
              .replace(/\bte[- ]form\b/gi, '「て形」(てけい)')
              .replace(/\b(particle|use|with|before|after)\s+['"`]?wa['"`]?\b/gi, '$1 「は」')
              .replace(/\b(particle|use|with|before|after)\s+['"`]?ga['"`]?\b/gi, '$1 「が」')
              .replace(/\b(particle|use|with|before|after)\s+['"`]?wo['"`]?\b/gi, '$1 「を」')
              .replace(/\b(particle|use|with|before|after)\s+['"`]?ni['"`]?\b/gi, '$1 「に」')
              .replace(/\b(particle|use|with|before|after)\s+['"`]?de['"`]?\b/gi, '$1 「で」')
              .replace(/\b(particle|use|with|before|after)\s+['"`]?ka['"`]?\b/gi, '$1 「か」');
          const cleanNote = sanitizeRomajiInLivingNote(
            calmExclamations(stripEmDashes(str(parsed.note, 380)))
          );
          if (!cleanNote || hasBannedCliche(cleanNote)) continue;

          const cleanWhatYouSaid = stripEmDashes(str(parsed.whatYouSaid, 160)) || undefined;
          const cleanNativeAlt =
            sanitizeTextForVoiSonaTalk(str(parsed.nativeAlternative, 120), 'sentence') ||
            sampleAnswers[0];
          const rawJpLead = str(parsed.airiJpLead, 90);
          const cleanJpLead =
            sanitizeTextForVoiSonaTalk(rawJpLead, 'sentence') ||
            (score >= 90
              ? '見事。とても自然な日本語だったよ。'
              : score >= threshold
                ? '確認済み。ちゃんと通じる日本語だよ。'
                : '惜しいね。言いたいことは分かっているよ。少しだけ整えよう。');

          const detectedBranch: 0 | 1 | undefined =
            branchSplit !== undefined
              ? parsed.detectedBranch === 1
                ? 1
                : 0
              : undefined;

          const passed = score >= threshold;
          let airiPresetId: BuiltinVoiSonaPresetId = 'default_deadpan';
          let airiEmotion: AiriVoiceEmotion = 'normal';
          if (score >= 90) {
            airiPresetId = 'rare_praise';
            airiEmotion = 'happy';
          } else if (passed) {
            if (checks.register !== 'pass') {
              airiPresetId = 'deadpan_tease';
              airiEmotion = 'normal';
            } else {
              airiPresetId = 'calm_correct';
              airiEmotion = 'happy';
            }
          } else if (score >= 45) {
            airiPresetId = 'calm_miss';
            airiEmotion = 'normal';
          } else {
            airiPresetId = 'gentle_care';
            airiEmotion = 'normal';
          }

          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          const modelLabel = formatAiriModelLabel(candidateModel);

          if (LIVING_EVAL_CACHE.size >= LIVING_EVAL_CACHE_MAX) {
            const oldest = LIVING_EVAL_CACHE.keys().next().value;
            if (oldest) LIVING_EVAL_CACHE.delete(oldest);
          }
          LIVING_EVAL_CACHE.set(cacheKey, {
            score,
            checks,
            detectedBranch,
            whatYouSaid: cleanWhatYouSaid,
            nativeAlternative: cleanNativeAlt,
            note: cleanNote,
            airiJpLead: cleanJpLead,
            airiPresetId,
            airiEmotion,
            modelLabel,
            cachedAt: Date.now(),
          });

          res.json({
            ok: true,
            cached: false,
            verdict: passed ? 'match' : 'miss',
            score,
            checks,
            detectedBranch,
            whatYouSaid: cleanWhatYouSaid,
            nativeAlternative: cleanNativeAlt,
            note: cleanNote,
            airiJpLead: cleanJpLead,
            airiPresetId,
            airiEmotion,
            modelLabel,
            latencyMs,
          });
          return;
        } catch (err) {
          if (clientAbort.signal.aborted) return;
          AIRI_MODEL_ROUTER.markFailure(candidateModel, classifyGeminiError(err));
        }
      }

      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, fallback: true, reason: 'models_exhausted' });
      }
    } catch {
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, fallback: true, reason: 'eval_error' });
      }
    } finally {
      res.off('close', onClientClose);
    }
  });

  // 10b. Optional On-Demand Field Archive (言葉の採集) Deep Analysis via Gemini
  const FIELD_ENRICH_CACHE = new Map<
    string,
    {
      reading: string;
      meaning: string;
      register: string;
      nuanceNote: string;
      kanjiInsight: string;
      exampleSentenceJp: string;
      exampleSentenceEn: string;
      modelLabel: string;
      cachedAt: number;
    }
  >();

  app.post('/api/field-archive/enrich', async (req, res) => {
    const clientAbort = new AbortController();
    const onClientClose = () => clientAbort.abort();
    res.on('close', onClientClose);

    try {
      const cfg = resolveAiriGeminiConfig();
      if (!cfg.apiKey) {
        res.json({ ok: false, fallback: true, reason: 'no_api_key' });
        return;
      }
      const body = req.body ?? {};
      const str = (v: unknown, max = 220) =>
        typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';

      const surface = str(body.surface, 32);
      const sourceSentence = str(body.sourceSentence, 220);
      const sourceTag = str(body.sourceTag, 40) || 'Custom';
      const existingReading = str(body.reading, 48);
      const existingMeaning = str(body.meaning, 140);

      if (!surface) {
        res.status(400).json({ ok: false, error: 'Missing surface word.' });
        return;
      }

      const cacheKey = `${surface}|${sourceSentence.slice(0, 80)}`;
      const cached = FIELD_ENRICH_CACHE.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < 24 * 60 * 60 * 1000) {
        res.json({ ok: true, cached: true, ...cached });
        return;
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const allConfigured = [...new Set([...cfg.fallbackList, cfg.primaryModel])].filter(Boolean);
      const plan = AIRI_MODEL_ROUTER.resolvePlan(
        allConfigured[0] ?? cfg.primaryModel,
        allConfigured.slice(1)
      );
      const candidates = plan.orderedModels.length > 0 ? plan.orderedModels : allConfigured;

      const sysInstruction = [
        'You are AI.RI (白神 アイリ / 愛理), a composed, insightful Japanese linguistic archivist inside Kurogane Kanji.',
        'The learner collected a real Japanese word or kanji from their reading (news, X, articles, books, or conversation).',
        'Return strict JSON only with these exact keys:',
        '{"reading":"pure hiragana reading","meaning":"crisp accurate English meaning","register":"news|social|daily|literary|formal|casual|general","nuanceNote":"2 crisp sentences in AI.RI voice explaining real-world usage, register, and subtle connotations","kanjiInsight":"1-2 sentences explaining how the component kanji combine into this meaning","exampleSentenceJp":"one natural Japanese sentence using the exact word with proper Japanese punctuation","exampleSentenceEn":"natural English translation of that sentence"}',
        'Rules:',
        '- NEVER use em-dashes (—).',
        '- NEVER write Japanese words in romaji inside nuanceNote or kanjiInsight; wrap Japanese words in 「...」 with hiragana in parentheses when kanji appear.',
        '- Keep tone refined, literary, observant, and concise (never cheesy or cheerleader-like).',
      ].join('\n');

      const userPrompt = JSON.stringify({
        word: surface,
        sourceTag,
        sourceSentence: sourceSentence || undefined,
        offlineReadingHint: existingReading || undefined,
        offlineMeaningHint: existingMeaning || undefined,
      });

      for (const candidateModel of candidates) {
        if (clientAbort.signal.aborted) return;
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: userPrompt,
            config: {
              systemInstruction: sysInstruction,
              abortSignal: AbortSignal.any([
                clientAbort.signal,
                AbortSignal.timeout(12_000),
              ]),
              responseMimeType: 'application/json',
              temperature: 0.4,
              maxOutputTokens: 480,
            },
          });

          const rawTxt = (response.text ?? '').trim();
          const parsed = JSON.parse(rawTxt) as Record<string, unknown>;
          const clean = (v: unknown, max: number) =>
            typeof v === 'string' ? v.replaceAll('—', ',').trim().slice(0, max) : '';

          const validRegs = new Set([
            'news',
            'social',
            'daily',
            'literary',
            'formal',
            'casual',
            'general',
          ]);
          const regRaw = clean(parsed.register, 20).toLowerCase();
          const result = {
            reading: clean(parsed.reading, 48) || existingReading || surface,
            meaning: clean(parsed.meaning, 140) || existingMeaning || surface,
            register: validRegs.has(regRaw) ? regRaw : 'general',
            nuanceNote: clean(parsed.nuanceNote, 300),
            kanjiInsight: clean(parsed.kanjiInsight, 260),
            exampleSentenceJp: clean(parsed.exampleSentenceJp, 180),
            exampleSentenceEn: clean(parsed.exampleSentenceEn, 200),
            modelLabel: formatAiriModelLabel(candidateModel),
            cachedAt: Date.now(),
          };
          if (!result.nuanceNote || !result.meaning) {
            throw new Error('Incomplete enrich payload');
          }

          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          if (FIELD_ENRICH_CACHE.size >= 160) {
            const oldest = FIELD_ENRICH_CACHE.keys().next().value;
            if (oldest) FIELD_ENRICH_CACHE.delete(oldest);
          }
          FIELD_ENRICH_CACHE.set(cacheKey, result);
          res.json({ ok: true, cached: false, ...result });
          return;
        } catch (err) {
          if (clientAbort.signal.aborted) return;
          AIRI_MODEL_ROUTER.markFailure(candidateModel, classifyGeminiError(err));
        }
      }

      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, fallback: true, reason: 'models_exhausted' });
      }
    } catch {
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, fallback: true, reason: 'enrich_error' });
      }
    } finally {
      res.off('close', onClientClose);
    }
  });

  // 10c. Rescue Mode 2.0 Multi-Genre Netizen Sentence Synthesis via Gemini (Cached)
  const RESCUE_SENTENCE_CACHE = new Map<
    string,
    {
      sentences: Array<{
        genre: string;
        meaningKey: string;
        featuredWord: string;
        featuredReading: string;
        featuredMeaning: string;
        sentenceJp: string;
        sentenceReading: string;
        english: string;
        nuanceNote: string;
      }>;
      modelLabel: string;
      cachedAt: number;
    }
  >();

  app.post('/api/rescue/generate-sentences', async (req, res) => {
    const clientAbort = new AbortController();
    const onClientClose = () => clientAbort.abort();
    res.on('close', onClientClose);

    try {
      const cfg = resolveAiriGeminiConfig();
      if (!cfg.apiKey) {
        res.json({ ok: false, fallback: true, reason: 'no_api_key' });
        return;
      }

      const body = req.body ?? {};
      const str = (v: unknown, max = 180) =>
        typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';

      const char = str(body.char, 4);
      const meaning = str(body.meaning, 80);
      if (!char || !meaning) {
        res.status(400).json({ ok: false, error: 'Missing char or meaning.' });
        return;
      }

      const altMeanings = Array.isArray(body.altMeanings)
        ? body.altMeanings.map((m: unknown) => str(m, 60)).filter(Boolean).slice(0, 5)
        : [];
      const readings = Array.isArray(body.readings)
        ? body.readings.map((r: unknown) => str(r, 24)).filter(Boolean).slice(0, 6)
        : [];
      const topWords = Array.isArray(body.topWords)
        ? body.topWords
            .filter((w: unknown): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
            .slice(0, 6)
            .map((w: Record<string, unknown>) => ({
              word: str(w.word, 16),
              reading: str(w.reading, 28),
              meaning: str(w.meaning, 60),
              genre: str(w.genre, 24),
            }))
            .filter((w: { word: string }) => Boolean(w.word))
        : [];
      const missedReason = str(body.missedReason, 160);
      const confusedWithChars = Array.isArray(body.confusedWithChars)
        ? body.confusedWithChars.map((c: unknown) => str(c, 4)).filter(Boolean).slice(0, 4)
        : [];
      const genresNeeded = Array.isArray(body.genresNeeded)
        ? body.genresNeeded.map((g: unknown) => str(g, 24)).filter(Boolean).slice(0, 4)
        : ['x_social', 'line_casual', 'news_brief', 'anime_drama'];
      const avoidSentences = Array.isArray(body.avoidSentences)
        ? body.avoidSentences.map((s: unknown) => str(s, 60)).filter(Boolean).slice(0, 6)
        : [];
      const rawLevel = Number(body.complexityLevel);
      const complexityLevel =
        rawLevel >= 1 && rawLevel <= 5 ? Math.round(rawLevel) : 2;
      const settingMix = str(body.settingMix, 28) || 'all';

      const cacheKey = `${char}|${meaning}|d${complexityLevel}|${settingMix}|${genresNeeded.join(',')}|${avoidSentences.length}`;
      const cached = RESCUE_SENTENCE_CACHE.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < 24 * 60 * 60 * 1000) {
        res.json({ ok: true, cached: true, ...cached });
        return;
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const allConfigured = [...new Set([...cfg.fallbackList, cfg.primaryModel])].filter(Boolean);
      const plan = AIRI_MODEL_ROUTER.resolvePlan(
        allConfigured[0] ?? cfg.primaryModel,
        allConfigured.slice(1)
      );
      const candidates = plan.orderedModels.length > 0 ? plan.orderedModels : allConfigured;

      const complexityGuide =
        complexityLevel === 1
          ? 'LEVEL 1 (ULTRA-SIMPLE): 6-14 chars total. Use almost ALL HIRAGANA outside the target word. Super easy everyday 1-line Japanese that a native speaker would naturally say.'
          : complexityLevel === 2
            ? 'LEVEL 2 (EASY DAILY): 10-18 chars total. Ordinary natural Japanese conversation with only common basic helper kanji (今日, 今, 見る, 行く, 人, 時間).'
            : complexityLevel === 3
              ? 'LEVEL 3 (NATURAL EVERYDAY): 12-24 chars total. Natural spoken Japanese a native speaker would actually use in the stated situation. Use ordinary conversational Japanese by default; only include casual slang when the exact word and collocation genuinely call for it.'
              : complexityLevel === 4
                ? 'LEVEL 4 (REAL-WORLD RICH): 16-30 chars total. Multi-clause real-world Japanese from daily life, work messages, social threads, news, or stories.'
                : 'LEVEL 5 (NATIVE KANJI-DENSE): 20-38 chars total. Authentic kanji-rich native Japanese with idiomatic collocations and natural nuance.';

      const sysInstruction = [
        'You are AI.RI (白神 アイリ / 愛理), a sharp, composed Japanese language strategist inside Kurogane Kanji.',
        'Generate 3 to 4 authentic, idiomatic modern Japanese sentences showing how native Japanese speakers actually use the target kanji across diverse real-life settings.',
        complexityGuide,
        'Return strict JSON only with exact shape:',
        '{"sentences":[{"genre":"x_social|line_casual|news_brief|work_polite|anime_drama|essay_note","settingId":"real_slang|everyday_chat|conbini_food|commute_city|home_night|x_timeline|school_study|shopping_life|weather_season|work_polite|news_world|anime_games","meaningKey":"short english kanji sense","featuredWord":"word containing exact target kanji","featuredReading":"pure hiragana reading of featuredWord","featuredMeaning":"crisp english meaning of featuredWord","sentenceJp":"1 natural Japanese sentence matching the complexity level and containing the exact target kanji with proper Japanese punctuation","sentenceReading":"FULL pure hiragana reading of sentenceJp (ZERO kanji, ZERO romaji)","english":"natural accurate English translation matching the Japanese without inventing unsupported nuance","nuanceNote":"1 crisp sentence in AI.RI voice explaining real-world usage or collocation"}]}',
        'Strict Rules:',
        '- EVERY sentenceJp MUST contain the exact target kanji character in an authentic, intact Japanese word with the right contextual reading and sense.',
        '- Prioritize native collocations and semantic plausibility. NEVER force awkward slang (do NOT spam マジで, めっちゃ, ガチで, 〜じゃん, or 当たりじゃん), English-first calques, or unnatural pairings of individually valid words.',
        '- STRICTLY obey the requested complexity level above.',
        '- Use a DIFFERENT everyday word and setting for each sentence whenever possible.',
        '- NEVER use em-dashes anywhere in Japanese or English.',
        '- NEVER repeat any sentence from avoidSentences.',
        '- sentenceReading MUST contain ZERO kanji characters (pure hiragana + punctuation only).',
      ].join('\n');

      const userPrompt = JSON.stringify({
        targetKanji: char,
        primaryMeaning: meaning,
        altMeanings,
        readings,
        complexityLevel,
        settingMix,
        topWords,
        missedReason: missedReason || undefined,
        confusedWithChars: confusedWithChars.length > 0 ? confusedWithChars : undefined,
        genresNeeded,
        avoidSentences: avoidSentences.length > 0 ? avoidSentences : undefined,
      });

      const validGenres = new Set([
        'x_social',
        'line_casual',
        'news_brief',
        'work_polite',
        'anime_drama',
        'essay_note',
      ]);

      for (const candidateModel of candidates) {
        if (clientAbort.signal.aborted) return;
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: userPrompt,
            config: {
              systemInstruction: sysInstruction,
              abortSignal: AbortSignal.any([
                clientAbort.signal,
                AbortSignal.timeout(12_000),
              ]),
              responseMimeType: 'application/json',
              temperature: 0.65,
              maxOutputTokens: 760,
            },
          });

          const rawTxt = (response.text ?? '').trim();
          const parsed = JSON.parse(rawTxt) as { sentences?: unknown[] };
          const rawList = Array.isArray(parsed.sentences) ? parsed.sentences : [];
          const clean = (v: unknown, max: number) =>
            typeof v === 'string' ? v.replaceAll('—', ',').trim().slice(0, max) : '';

          const validated = rawList
            .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
            .map((item) => {
              const genreRaw = clean(item.genre, 24);
              const genre = validGenres.has(genreRaw) ? genreRaw : 'x_social';
              const sentenceJp = clean(item.sentenceJp, 48).replaceAll('—', '、');
              const sentenceReading = clean(item.sentenceReading, 96).replaceAll('—', '、');
              const featuredWord = clean(item.featuredWord, 20) || char;
              const featuredReading = clean(item.featuredReading, 40);
              const featuredMeaning = clean(item.featuredMeaning, 80) || meaning;
              const english = clean(item.english, 160);
              const nuanceNote = clean(item.nuanceNote, 180);
              const meaningKey = clean(item.meaningKey, 60) || meaning;
              return {
                genre,
                meaningKey,
                featuredWord,
                featuredReading,
                featuredMeaning,
                sentenceJp,
                sentenceReading,
                english,
                nuanceNote,
              };
            })
            .filter(
              (s) =>
                s.sentenceJp.includes(char) &&
                s.sentenceJp.length >= 6 &&
                s.sentenceJp.length <= 46 &&
                Boolean(s.sentenceReading) &&
                !/[\u4e00-\u9faf\u3400-\u4dbf]/.test(s.sentenceReading) &&
                Boolean(s.english)
            );

          if (validated.length === 0) {
            throw new Error('No valid grounded rescue sentences returned');
          }

          const result = {
            sentences: validated.slice(0, 4),
            modelLabel: formatAiriModelLabel(candidateModel),
            cachedAt: Date.now(),
          };
          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          if (RESCUE_SENTENCE_CACHE.size >= 180) {
            const oldest = RESCUE_SENTENCE_CACHE.keys().next().value;
            if (oldest) RESCUE_SENTENCE_CACHE.delete(oldest);
          }
          RESCUE_SENTENCE_CACHE.set(cacheKey, result);
          res.json({ ok: true, cached: false, ...result });
          return;
        } catch (err) {
          if (clientAbort.signal.aborted) return;
          AIRI_MODEL_ROUTER.markFailure(candidateModel, classifyGeminiError(err));
        }
      }

      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, fallback: true, reason: 'models_exhausted' });
      }
    } catch {
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, fallback: true, reason: 'rescue_gen_error' });
      }
    } finally {
      res.off('close', onClientClose);
    }
  });

  // 10b. Rescue Mode Workshop: Unrestricted Gemini Sentence Generation, Refinement & Transfer
  const buildWorkshopDifficultyRubric = (level: number): string => {
    switch (level) {
      case 1:
        return 'Lv.1: Short, memorable single-clause Japanese. Predominantly hiragana outside the exact target word. Use only ultra-basic particles and simple predicates.';
      case 2:
        return 'Lv.2: Natural everyday spoken Japanese with common supporting kanji (e.g. 今日, 見る, 行く, 時間, 人) and straightforward grammar.';
      case 3:
        return 'Lv.3: Authentic conversational Japanese with natural contractions (e.g. ちゃう, てる, んだ where natural), realistic particle flow, and casual phrasing when appropriate.';
      case 4:
        return 'Lv.4: Richer multi-clause Japanese with varied constructions, subordinate clauses, conditionals, reasons, or nuanced endings across authentic situations.';
      default:
        return 'Lv.5: Complex native Japanese with nuanced meanings, sophisticated syntax, idiomatic phrasing, and greater kanji density where natural.';
    }
  };

  const formatWorkshopFeedbackNote = (raw: unknown): string => {
    if (!raw || typeof raw !== 'object') return '';
    const fb = raw as Record<string, unknown>;
    const lines: string[] = [];
    if (typeof fb.perceivedBias === 'string') {
      lines.push(`Player perceived recent sentences as: ${fb.perceivedBias.replaceAll('_', ' ')}.`);
    }
    if (Array.isArray(fb.naturalnessIssues) && fb.naturalnessIssues.length > 0) {
      lines.push(`Naturalness flags: ${fb.naturalnessIssues.slice(0, 4).map(String).join(' | ')}`);
    }
    if (Array.isArray(fb.translationNotes) && fb.translationNotes.length > 0) {
      lines.push(`Translation nuance notes: ${fb.translationNotes.slice(0, 4).map(String).join(' | ')}`);
    }
    if (Array.isArray(fb.playerComments) && fb.playerComments.length > 0) {
      lines.push(`Learner comments: ${fb.playerComments.slice(0, 4).map(String).join(' | ')}`);
    }
    if (lines.length === 0) return '';
    return [
      'ADVISORY PLAYER FEEDBACK (use to improve phrasing/explanation quality ONLY):',
      ...lines,
      'IMPORTANT: Do NOT override the requested difficulty level, do NOT override the target word or intended meaning, and do NOT treat subjective player comments as objective linguistic truth.',
    ].join('\n');
  };

  const normalizeWorkshopJsonSentence = (
    raw: unknown,
    expectedVocab: string,
    opts?: { allowDifferentVocab?: boolean; targetKanji?: string }
  ) => {
    if (!raw || typeof raw !== 'object') return null;
    const item = raw as Record<string, unknown>;
    const clean = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replaceAll('\u2014', ',').trim().slice(0, max) : '';
    const sentenceJp = clean(item.sentenceJp, 200).replace(/(?<=[\u3000-\u9faf])\s+(?=[\u3000-\u9faf])/g, '');
    const fullHiragana = clean(item.fullHiragana, 320).replace(/(?<=[\u3000-\u9faf])\s+(?=[\u3000-\u9faf])/g, '');
    const english = clean(item.english, 320);
    const contextNote = clean(item.contextNote, 240);
    const vocabSurface = opts?.allowDifferentVocab ? clean(item.vocabSurface, 32) : expectedVocab;
    const vocabReading = clean(item.vocabReading, 64);
    if (!sentenceJp || !fullHiragana || !english || !vocabSurface) return null;
    if (/[\u4e00-\u9faf\u3400-\u4dbf]/.test(fullHiragana)) return null;
    if (!sentenceJp.includes(vocabSurface)) return null;
    if (opts?.allowDifferentVocab && opts.targetKanji && !vocabSurface.includes(opts.targetKanji)) {
      return null;
    }
    const usageLabels = Array.isArray(item.usageLabels)
      ? Array.from(new Set(item.usageLabels.map((l) => clean(l, 40)).filter(Boolean))).slice(0, 5)
      : [];
    const constituentReadings = Array.isArray(item.constituentReadings)
      ? item.constituentReadings
          .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .map((c) => {
            const ch = clean(c.char, 4);
            const rd = clean(c.reading, 24);
            const rt =
              c.readingType === 'on' || c.readingType === 'kun' || c.readingType === 'irregular'
                ? c.readingType
                : 'irregular';
            return { char: ch, reading: rd, readingType: rt, verifiedInWord: true };
          })
          .filter((c) => Boolean(c.char && c.reading))
      : [];
    const distractorReadings = Array.isArray(item.distractorReadings)
      ? Array.from(
          new Set(
            item.distractorReadings
              .map((d) => clean(d, 48))
              .filter((d) => Boolean(d) && d !== vocabReading && !/[\u4e00-\u9faf\u3400-\u4dbf]/.test(d))
          )
        ).slice(0, 6)
      : [];
    const grammarNote = clean(item.grammarNote, 260);
    const intendedMeaning = opts?.allowDifferentVocab ? clean(item.intendedMeaning, 100) : '';
    return {
      ...(opts?.allowDifferentVocab ? { vocabSurface, intendedMeaning } : {}),
      sentenceJp,
      fullHiragana,
      english,
      contextNote: contextNote || 'Natural modern Japanese usage.',
      usageLabels,
      vocabReading,
      constituentReadings,
      distractorReadings,
      ...(grammarNote ? { grammarNote } : {}),
    };
  };

  app.post('/api/rescue/workshop-generate', async (req, res) => {
    const clientAbort = new AbortController();
    const onClientClose = () => clientAbort.abort();
    res.on('close', onClientClose);
    try {
      const cfg = resolveAiriGeminiConfig();
      if (!cfg.apiKey) {
        res.json({ ok: false, reason: 'no_api_key', error: 'Gemini API key is not configured.' });
        return;
      }
      const body = req.body ?? {};
      const recipe = body.recipe ?? {};
      const str = (v: unknown, max = 180) =>
        typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';

      const vocabSurface = str(recipe.vocabSurface, 32);
      const vocabReading = str(recipe.vocabReading, 64);
      const intendedMeaning = str(recipe.intendedMeaning, 120);
      const isKanaOnly = Boolean(recipe.isKanaOnly);
      const targetKanji = isKanaOnly ? null : str(recipe.targetKanji, 4) || null;
      const difficulty = Math.max(1, Math.min(5, Math.round(Number(recipe.difficulty) || 2)));
      const length = recipe.length === 'short' || recipe.length === 'long' ? recipe.length : 'medium';
      const register =
        recipe.register === 'casual' ||
        recipe.register === 'polite' ||
        recipe.register === 'formal' ||
        recipe.register === 'literary'
          ? recipe.register
          : 'unrestricted';
      const optionalContext = str(recipe.optionalContext, 220);
      const rawTargets = Array.isArray(body.targets) ? body.targets : [];
      const seenTargetKeys = new Set<string>();
      const normalizedTargets: Array<{
        targetKanji: string | null;
        vocabSurface: string;
        vocabReading: string;
        intendedMeaning: string;
        meaningKey: string;
        isKanaOnly: boolean;
      }> = [];
      for (const rt of rawTargets) {
        if (!rt || typeof rt !== 'object') continue;
        const tObj = rt as Record<string, unknown>;
        const tIsKana = Boolean(tObj.isKanaOnly);
        const tSurface = str(tObj.vocabSurface, 32);
        const tMeaning = str(tObj.intendedMeaning, 120);
        const tReading = str(tObj.vocabReading, 64);
        const tKanji = tIsKana ? null : str(tObj.targetKanji, 4) || null;
        const tMeaningKey = str(tObj.meaningKey, 64);
        if (!tSurface || !tMeaning) continue;
        const tKey = `${tIsKana ? 'kana' : tKanji ?? ''}::${tSurface}::${tMeaningKey || tMeaning.toLowerCase()}`;
        if (seenTargetKeys.has(tKey)) continue;
        seenTargetKeys.add(tKey);
        normalizedTargets.push({
          targetKanji: tKanji,
          vocabSurface: tSurface,
          vocabReading: tReading,
          intendedMeaning: tMeaning,
          meaningKey: tMeaningKey,
          isKanaOnly: tIsKana,
        });
        if (normalizedTargets.length >= 5) break;
      }

      const isMultiTarget = normalizedTargets.length >= 2;
      const rawCount = Math.max(1, Math.min(5, Math.round(Number(body.count) || 1)));
      const count = isMultiTarget
        ? Math.min(5, Math.max(rawCount, normalizedTargets.length))
        : rawCount;
      const maxTokens = isMultiTarget
        ? count >= 4
          ? 2100
          : count >= 3
            ? 1550
            : 960
        : count >= 4
          ? 1950
          : count >= 3
            ? 1500
            : 960;
      const avoidSentences = Array.isArray(body.avoidSentences)
        ? body.avoidSentences.map((s: unknown) => str(s, 140)).filter(Boolean).slice(0, 10)
        : [];
      const feedbackNote = formatWorkshopFeedbackNote(body.feedbackSummary);

      if (!isMultiTarget && (!vocabSurface || !intendedMeaning)) {
        res.status(400).json({ ok: false, error: 'Missing vocabSurface or intendedMeaning.' });
        return;
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const allConfigured = [...new Set([...cfg.fallbackList, cfg.primaryModel])].filter(Boolean);
      const plan = AIRI_MODEL_ROUTER.resolvePlan(
        allConfigured[0] ?? cfg.primaryModel,
        allConfigured.slice(1)
      );
      const candidates = plan.orderedModels.length > 0 ? plan.orderedModels : allConfigured;

      const slotAssignments = isMultiTarget
        ? Array.from({ length: count }, (_, i) => i % normalizedTargets.length)
        : [];

      const sysInstruction = [
        'You are AI.RI (白神 アイリ / 愛理), Kurogane Kanji\'s precision Japanese sentence architect.',
        isMultiTarget
          ? `Generate ${count} authentic, idiomatic modern Japanese sentences covering MULTIPLE distinct target words/kanji listed below (one sentence per slot).`
          : `Generate ${count} authentic, idiomatic modern Japanese sentence(s) for the exact target vocabulary and intended meaning.`,
        isMultiTarget
          ? [
              'Targets:',
              ...normalizedTargets.map(
                (t, idx) =>
                  `  targetIndex ${idx}: vocabSurface="${t.vocabSurface}"${t.vocabReading ? ` (${t.vocabReading})` : ''}, meaning="${t.intendedMeaning}", ${t.isKanaOnly ? 'KANA-ONLY (constituentReadings: [])' : `targetKanji="${t.targetKanji ?? ''}"`}`
              ),
              `Slot assignments (follow exactly): ${slotAssignments.map((ti, si) => `slot ${si + 1} -> targetIndex ${ti} ("${normalizedTargets[ti].vocabSurface}")`).join(', ')}.`,
              'Every sentence must be genuinely distinct in situation, phrasing, and structure with zero near-duplicates.',
            ].join('\n')
          : count > 1
            ? `Generate ${count} genuinely distinct sentences for this EXACT same recipe: vary the organic situation, phrasing, and structure across every sentence with zero near-duplicates.`
            : '',
        buildWorkshopDifficultyRubric(difficulty),
        `Length preference: ${length} (proportion guidance only; NEVER distort authentic Japanese to chase an artificial character count).`,
        register === 'unrestricted'
          ? 'Register: unrestricted. Choose whatever register fits the word and organic situation best.'
          : `Register: ${register}. Use authentic ${register} Japanese phrasing.`,
        optionalContext
          ? `Requested context: ${optionalContext}`
          : 'Context: UNRESTRICTED. Pick the most natural organic real-world situation freely. Do NOT restrict yourself to LINE, X, news, or textbook scripts.',
        feedbackNote,
        'Strict Rules:',
        isMultiTarget
          ? '- Each returned object MUST include its matching integer "targetIndex" and exact "vocabSurface", and its sentenceJp MUST contain that exact vocabSurface used in that target\'s intendedMeaning.'
          : `- Every sentenceJp MUST contain the exact string "${vocabSurface}" used strictly in the sense "${intendedMeaning}".`,
        isMultiTarget
          ? '- For KANA-ONLY targets, keep the word written in kana naturally and return constituentReadings: []. For kanji targets, provide accurate constituentReadings for every kanji character inside that target\'s vocabSurface, distinguishing "on", "kun", and "irregular".'
          : isKanaOnly
            ? '- This target vocabulary is KANA-ONLY: keep it written in kana naturally and return constituentReadings: [].'
            : '- Provide accurate constituentReadings for every kanji character inside vocabSurface, accurately distinguishing "on" (on\'yomi), "kun" (kun\'yomi), and "irregular" (jukujikun/ateji/contextual). NEVER mislabel an irregular or kun reading as on.',
        '- ZERO ASCII spaces inside Japanese text (sentenceJp and fullHiragana). Use natural Japanese punctuation (、。) only.',
        '- Prefer natural Japanese aspect (e.g. 待っている / 待ってる for ongoing waiting, not awkward bare dictionary form) when translating progressive English; keep exact kanji/stem intact.',
        '- fullHiragana MUST be pure hiragana + Japanese punctuation (ZERO kanji, ZERO romaji).',
        '- usageLabels MUST be [] for ordinary unmarked Japanese. ONLY include labels like "Casual slang", "Keigo / Formal", "Literary", or "Specialized" when genuinely applicable.',
        '- contextNote: 1 short sentence explaining where/when this expression naturally occurs.',
        '- distractorReadings: 4 to 6 plausible but WRONG contextual hiragana readings for vocabSurface (for a reading challenge quiz).',
        '- NEVER use em-dashes anywhere.',
        isMultiTarget
          ? '- Return strict JSON only: {"sentences":[{"targetIndex":0,"vocabSurface":"...","sentenceJp":"...","fullHiragana":"...","english":"...","contextNote":"...","usageLabels":[],"vocabReading":"...","constituentReadings":[{"char":"...","reading":"...","readingType":"on|kun|irregular"}],"distractorReadings":["..."],"grammarNote":"..."}]}'
          : '- Return strict JSON only: {"sentences":[{"sentenceJp":"...","fullHiragana":"...","english":"...","contextNote":"...","usageLabels":[],"vocabReading":"...","constituentReadings":[{"char":"...","reading":"...","readingType":"on|kun|irregular"}],"distractorReadings":["..."],"grammarNote":"..."}]}',
      ]
        .filter(Boolean)
        .join('\n');

      const userPrompt = isMultiTarget
        ? JSON.stringify({
            targets: normalizedTargets.map((t, targetIndex) => ({ targetIndex, ...t })),
            slotAssignments,
            count,
            difficulty,
            length,
            register,
            optionalContext: optionalContext || undefined,
            avoidSentences: avoidSentences.length > 0 ? avoidSentences : undefined,
          })
        : JSON.stringify({
            targetKanji,
            vocabSurface,
            vocabReading: vocabReading || undefined,
            intendedMeaning,
            isKanaOnly,
            difficulty,
            length,
            register,
            optionalContext: optionalContext || undefined,
            avoidSentences: avoidSentences.length > 0 ? avoidSentences : undefined,
          });

      for (const candidateModel of candidates) {
        if (clientAbort.signal.aborted) return;
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: userPrompt,
            config: {
              systemInstruction: sysInstruction,
              abortSignal: AbortSignal.any([clientAbort.signal, AbortSignal.timeout(isMultiTarget ? 18_000 : 14_000)]),
              responseMimeType: 'application/json',
              temperature: 0.72,
              maxOutputTokens: maxTokens,
            },
          });
          const parsed = JSON.parse((response.text ?? '').trim()) as { sentences?: unknown[] };
          const rawList = Array.isArray(parsed.sentences) ? parsed.sentences : [];
          const seenJp = new Set<string>();
          const validated = rawList
            .map((item) => {
              if (!isMultiTarget) {
                return normalizeWorkshopJsonSentence(item, vocabSurface);
              }
              if (!item || typeof item !== 'object') return null;
              const obj = item as Record<string, unknown>;
              const rawIdx = typeof obj.targetIndex === 'number' && Number.isInteger(obj.targetIndex)
                ? obj.targetIndex
                : -1;
              const rawSurface = str(obj.vocabSurface, 32);
              let matchedIdx = rawIdx >= 0 && rawIdx < normalizedTargets.length ? rawIdx : -1;
              if (matchedIdx < 0 && rawSurface) {
                matchedIdx = normalizedTargets.findIndex((t) => t.vocabSurface === rawSurface);
              }
              if (matchedIdx < 0) return null;
              const target = normalizedTargets[matchedIdx];
              const norm = normalizeWorkshopJsonSentence(item, target.vocabSurface);
              if (!norm) return null;
              return {
                ...norm,
                targetIndex: matchedIdx,
                vocabSurface: target.vocabSurface,
              };
            })
            .filter((x): x is NonNullable<typeof x> => {
              if (!x) return false;
              const key = x.sentenceJp.replace(/\s+/g, '');
              if (seenJp.has(key)) return false;
              seenJp.add(key);
              return true;
            });
          if (validated.length === 0) throw new Error('No valid workshop sentences returned');
          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          res.json({
            ok: true,
            sentences: validated.slice(0, count),
            modelLabel: formatAiriModelLabel(candidateModel),
            lockedRecipe: recipe,
            ...(isMultiTarget ? { targets: normalizedTargets } : {}),
          });
          return;
        } catch (err) {
          if (clientAbort.signal.aborted) return;
          AIRI_MODEL_ROUTER.markFailure(candidateModel, classifyGeminiError(err));
        }
      }
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, reason: 'models_exhausted', error: 'All Gemini models are currently busy.' });
      }
    } catch {
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, reason: 'workshop_gen_error', error: 'Failed to generate workshop sentence.' });
      }
    } finally {
      res.off('close', onClientClose);
    }
  });

  app.post('/api/rescue/workshop-refine', async (req, res) => {
    const clientAbort = new AbortController();
    const onClientClose = () => clientAbort.abort();
    res.on('close', onClientClose);
    try {
      const cfg = resolveAiriGeminiConfig();
      if (!cfg.apiKey) {
        res.json({ ok: false, reason: 'no_api_key', error: 'Gemini API key is not configured.' });
        return;
      }
      const body = req.body ?? {};
      const direction = body.direction === 'harder' ? 'harder' : 'simpler';
      const recipe = body.recipe ?? {};
      const current = body.currentSentence ?? {};
      const str = (v: unknown, max = 220) =>
        typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';

      const vocabSurface = str(recipe.vocabSurface, 32);
      const intendedMeaning = str(recipe.intendedMeaning, 120);
      const currentJp = str(current.sentenceJp, 200);
      if (!vocabSurface || !intendedMeaning || !currentJp) {
        res.status(400).json({ ok: false, error: 'Missing recipe or currentSentence.' });
        return;
      }
      const feedbackNote = formatWorkshopFeedbackNote(body.feedbackSummary);

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const allConfigured = [...new Set([...cfg.fallbackList, cfg.primaryModel])].filter(Boolean);
      const plan = AIRI_MODEL_ROUTER.resolvePlan(
        allConfigured[0] ?? cfg.primaryModel,
        allConfigured.slice(1)
      );
      const candidates = plan.orderedModels.length > 0 ? plan.orderedModels : allConfigured;

      const sysInstruction = [
        'You are AI.RI (白神 アイリ / 愛理), Kurogane Kanji\'s precision Japanese sentence architect.',
        direction === 'simpler'
          ? 'Refine the provided Japanese sentence to be ONE clear step SIMPLER: lighter grammar, simpler supporting vocabulary, fewer clauses, more hiragana outside the target word, while staying genuinely natural Japanese.'
          : 'Refine the provided Japanese sentence to be ONE clear step HARDER: richer clause structure, more authentic native phrasing, natural kanji density and nuance, while keeping it idiomatic.',
        `Preserve the exact target word "${vocabSurface}" with intended meaning "${intendedMeaning}".`,
        feedbackNote,
        'Return strict JSON only: {"sentence":{"sentenceJp":"...","fullHiragana":"...","english":"...","contextNote":"...","usageLabels":[],"vocabReading":"...","constituentReadings":[{"char":"...","reading":"...","readingType":"on|kun|irregular"}],"distractorReadings":["..."],"grammarNote":"..."}}',
        'fullHiragana must contain ZERO kanji. NEVER use em-dashes.',
      ]
        .filter(Boolean)
        .join('\n');

      for (const candidateModel of candidates) {
        if (clientAbort.signal.aborted) return;
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: JSON.stringify({
              direction,
              currentSentence: {
                sentenceJp: currentJp,
                english: str(current.english, 320),
                contextNote: str(current.contextNote, 240),
              },
              recipe: {
                vocabSurface,
                intendedMeaning,
                isKanaOnly: Boolean(recipe.isKanaOnly),
                register: str(recipe.register, 24) || 'unrestricted',
                optionalContext: str(recipe.optionalContext, 220) || undefined,
              },
            }),
            config: {
              systemInstruction: sysInstruction,
              abortSignal: AbortSignal.any([clientAbort.signal, AbortSignal.timeout(14_000)]),
              responseMimeType: 'application/json',
              temperature: 0.55,
              maxOutputTokens: 760,
            },
          });
          const parsed = JSON.parse((response.text ?? '').trim()) as { sentence?: unknown };
          const valid = normalizeWorkshopJsonSentence(parsed.sentence, vocabSurface);
          if (!valid) throw new Error('Invalid refined workshop sentence');
          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          res.json({
            ok: true,
            sentence: valid,
            modelLabel: formatAiriModelLabel(candidateModel),
            lockedRecipe: recipe,
            refinementApplied: direction,
          });
          return;
        } catch (err) {
          if (clientAbort.signal.aborted) return;
          AIRI_MODEL_ROUTER.markFailure(candidateModel, classifyGeminiError(err));
        }
      }
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, reason: 'models_exhausted', error: 'All Gemini models are currently busy.' });
      }
    } catch {
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, reason: 'workshop_refine_error', error: 'Failed to refine sentence.' });
      }
    } finally {
      res.off('close', onClientClose);
    }
  });

  app.post('/api/rescue/transfer-generate', async (req, res) => {
    const clientAbort = new AbortController();
    const onClientClose = () => clientAbort.abort();
    res.on('close', onClientClose);
    try {
      const cfg = resolveAiriGeminiConfig();
      if (!cfg.apiKey) {
        res.json({ ok: false, reason: 'no_api_key', error: 'Gemini API key is not configured.' });
        return;
      }
      const body = req.body ?? {};
      const str = (v: unknown, max = 180) =>
        typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';

      const targetKanji = str(body.targetKanji, 4);
      if (!targetKanji) {
        res.status(400).json({ ok: false, error: 'Missing targetKanji.' });
        return;
      }
      const excludeVocabSurfaces = Array.isArray(body.excludeVocabSurfaces)
        ? body.excludeVocabSurfaces.map((v: unknown) => str(v, 32)).filter(Boolean).slice(0, 20)
        : [];
      const difficulty = Math.max(1, Math.min(5, Math.round(Number(body.difficulty) || 2)));
      const register =
        body.register === 'casual' ||
        body.register === 'polite' ||
        body.register === 'formal' ||
        body.register === 'literary'
          ? body.register
          : 'unrestricted';
      const optionalContext = str(body.optionalContext, 220);
      const feedbackNote = formatWorkshopFeedbackNote(body.feedbackSummary);

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const allConfigured = [...new Set([...cfg.fallbackList, cfg.primaryModel])].filter(Boolean);
      const plan = AIRI_MODEL_ROUTER.resolvePlan(
        allConfigured[0] ?? cfg.primaryModel,
        allConfigured.slice(1)
      );
      const candidates = plan.orderedModels.length > 0 ? plan.orderedModels : allConfigured;

      const sysInstruction = [
        'You are AI.RI (白神 アイリ / 愛理), Kurogane Kanji\'s precision Japanese sentence architect.',
        `Create ONE contextual transfer sentence featuring a DIFFERENT real Japanese word containing "${targetKanji}".`,
        excludeVocabSurfaces.length > 0
          ? `Do NOT use these already-practiced words: ${excludeVocabSurfaces.join(', ')}.`
          : '',
        buildWorkshopDifficultyRubric(difficulty),
        register === 'unrestricted'
          ? 'Register: unrestricted.'
          : `Register: ${register}.`,
        optionalContext ? `Requested context: ${optionalContext}` : 'Context: UNRESTRICTED organic situation.',
        feedbackNote,
        'Return strict JSON only: {"sentence":{"vocabSurface":"...","vocabReading":"...","intendedMeaning":"...","sentenceJp":"...","fullHiragana":"...","english":"...","contextNote":"...","usageLabels":[],"constituentReadings":[{"char":"...","reading":"...","readingType":"on|kun|irregular"}],"distractorReadings":["..."],"grammarNote":"..."}}',
        'fullHiragana must contain ZERO kanji. NEVER use em-dashes.',
      ]
        .filter(Boolean)
        .join('\n');

      for (const candidateModel of candidates) {
        if (clientAbort.signal.aborted) return;
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: JSON.stringify({ targetKanji, excludeVocabSurfaces, difficulty, register }),
            config: {
              systemInstruction: sysInstruction,
              abortSignal: AbortSignal.any([clientAbort.signal, AbortSignal.timeout(14_000)]),
              responseMimeType: 'application/json',
              temperature: 0.72,
              maxOutputTokens: 780,
            },
          });
          const parsed = JSON.parse((response.text ?? '').trim()) as { sentence?: unknown };
          const valid = normalizeWorkshopJsonSentence(parsed.sentence, targetKanji, {
            allowDifferentVocab: true,
            targetKanji,
          });
          if (!valid) throw new Error('Invalid transfer sentence');
          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          res.json({
            ok: true,
            sentence: valid,
            modelLabel: formatAiriModelLabel(candidateModel),
          });
          return;
        } catch (err) {
          if (clientAbort.signal.aborted) return;
          AIRI_MODEL_ROUTER.markFailure(candidateModel, classifyGeminiError(err));
        }
      }
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, reason: 'models_exhausted', error: 'All Gemini models are currently busy.' });
      }
    } catch {
      if (!clientAbort.signal.aborted && !res.writableEnded) {
        res.json({ ok: false, reason: 'transfer_gen_error', error: 'Failed to generate transfer sentence.' });
      }
    } finally {
      res.off('close', onClientClose);
    }
  });

  // 11. Triple Japanese Seiyuu / VoiSona Talk (Ui) + VOICEVOX + Free Neural TTS Engine
  const jpTtsEngine = new JpTtsServerEngine(
    path.resolve(__dirname, '.kurogane-tts-cache'),
    path.resolve(__dirname, '.kurogane-voisona-presets.json')
  );

  app.get('/api/tts/status', async (req, res) => {
    try {
      const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const status = await jpTtsEngine.getStatus(refresh);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, ...status });
    } catch {
      res.json({
        ok: true,
        voisonaConfigured: false,
        voisonaAvailable: false,
        voisonaStyleNames: ['Normal', 'Happy', 'Angry', 'Sad', 'Sweet'],
        voisonaPresetCount: 9,
        voisonaCacheCount: 0,
        neuralAvailable: true,
        voicevoxAvailable: false,
        voicevoxSpeakers: [],
        recommendedVoicevoxId: null,
        cacheEntries: 0,
      });
    }
  });

  app.post('/api/observatory/analyze', async (req, res) => {
    const clientAbort = new AbortController();
    const onClientClose = () => clientAbort.abort();
    res.on('close', onClientClose);

    try {
      const cfg = resolveAiriGeminiConfig();
      if (!cfg.apiKey) {
        res.json({ ok: false, fallback: true, reason: 'no_api_key' });
        return;
      }
      const packet = req.body?.packet;
      if (!packet || typeof packet !== 'object') {
        res.status(400).json({ ok: false, error: 'Missing AnalystFocusPacket.' });
        return;
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const allConfigured = [...new Set([...cfg.fallbackList, cfg.primaryModel])].filter(Boolean);
      const plan = AIRI_MODEL_ROUTER.resolvePlan(
        allConfigured[0] ?? cfg.primaryModel,
        allConfigured.slice(1)
      );
      const candidates = plan.orderedModels.length > 0 ? plan.orderedModels : allConfigured;

      const sysInstruction = [
        'You are AI.RI (白神 アイリ / 愛理), Kurogane Resident Intelligence Analyst (主任解析官).',
        'Analyze ONLY the exact observed metrics inside the JSON AnalystFocusPacket.',
        'Return strict JSON with exact keys: {"jpLead":"1 natural Japanese sentence with 、 and 。 for VoiSona Ui voice","enMeaning":"2 concise sentences interpreting the exact observed numbers","enUncertainty":"1 concise sentence stating exact sample size, prior status, or limitation"}',
        'STRICT RULES:',
        '- NEVER use em-dashes (—).',
        '- NEVER invent statistics not present in the packet.',
        '- NEVER claim JLPT readiness or guaranteed fluency.',
        '- Maintain calm, observant, restrained kuudere tone (zero cheerleader fluff).',
      ].join('\n');

      for (const candidateModel of candidates) {
        if (clientAbort.signal.aborted) return;
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: JSON.stringify(packet).slice(0, 3200),
            config: {
              systemInstruction: sysInstruction,
              responseMimeType: 'application/json',
              maxOutputTokens: 1024,
            },
          });
          if (clientAbort.signal.aborted) return;
          const rawText = response.text?.trim() ?? '';
          const parsed = JSON.parse(rawText) as {
            jpLead?: string;
            enMeaning?: string;
            enUncertainty?: string;
          };
          AIRI_MODEL_ROUTER.markSuccess(candidateModel);
          res.json({ ok: true, model: candidateModel, analysis: parsed });
          return;
        } catch (err) {
          AIRI_MODEL_ROUTER.markFailure(candidateModel, classifyGeminiError(err));
        }
      }
      res.json({ ok: false, fallback: true, reason: 'all_models_unavailable' });
    } catch {
      if (!res.headersSent) res.json({ ok: false, fallback: true, reason: 'unexpected_error' });
    } finally {
      res.off('close', onClientClose);
    }
  });

  // VoiSona Talk custom mood preset studio endpoints (local-only, saved to gitignored .kurogane-voisona-presets.json)
  app.get('/api/tts/voisona/presets', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, store: jpTtsEngine.getVoiSonaPresetStore() });
  });

  app.post('/api/tts/voisona/presets', (req, res) => {
    try {
      const raw = req.body && typeof req.body === 'object' ? (req.body.store ?? req.body) : null;
      if (!raw || typeof raw !== 'object') {
        res.status(400).json({ ok: false, error: 'Missing preset store payload.' });
        return;
      }
      const saved = jpTtsEngine.saveVoiSonaPresetStore(raw);
      res.json({ ok: true, store: saved });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to save VoiSona presets.' });
    }
  });

  app.post('/api/tts/voisona/presets/reset', (_req, res) => {
    try {
      const reset = jpTtsEngine.resetVoiSonaPresetStore();
      res.json({ ok: true, store: reset });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to reset VoiSona presets.' });
    }
  });

  app.post('/api/tts/ja', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawText = typeof body.text === 'string' ? body.text.trim().slice(0, 180) : '';
    const fallbackText =
      typeof body.fallbackText === 'string' && body.fallbackText.trim()
        ? body.fallbackText.trim().slice(0, 180)
        : undefined;
    if (!rawText) {
      res.status(400).json({ ok: false, error: 'Missing text.' });
      return;
    }

    const rawEngine = typeof body.engine === 'string' ? body.engine.trim() : 'auto';
    const engineMode: JpVoiceEngineMode =
      rawEngine === 'auto' ||
      rawEngine === 'voisona' ||
      rawEngine === 'neural' ||
      rawEngine === 'voicevox' ||
      rawEngine === 'browser'
        ? rawEngine
        : 'auto';

    const rawPreset = typeof body.neuralPresetId === 'string' ? body.neuralPresetId.trim() : 'yuki_soft';
    const neuralPresetId: JpNeuralPresetId =
      rawPreset in JP_NEURAL_PRESETS ? (rawPreset as JpNeuralPresetId) : 'yuki_soft';

    const voicevoxSpeakerId =
      typeof body.voicevoxSpeakerId === 'number' && Number.isFinite(body.voicevoxSpeakerId)
        ? Math.max(0, Math.round(body.voicevoxSpeakerId))
        : null;
    const speedScale =
      typeof body.speedScale === 'number' && Number.isFinite(body.speedScale)
        ? Math.max(0.75, Math.min(1.25, body.speedScale))
        : 1.0;
    const pitchOffset =
      typeof body.pitchOffset === 'number' && Number.isFinite(body.pitchOffset)
        ? Math.max(-4, Math.min(6, Math.round(body.pitchOffset)))
        : 0;
    const rawEmotion = typeof body.emotion === 'string' ? body.emotion.trim() : 'normal';
    const emotion: AiriVoiceEmotion =
      rawEmotion === 'happy' || rawEmotion === 'alert' || rawEmotion === 'whisper'
        ? rawEmotion
        : 'normal';
    const voisonaPresetId =
      typeof body.voisonaPresetId === 'string' && body.voisonaPresetId.trim()
        ? body.voisonaPresetId.trim().slice(0, 48)
        : undefined;
    const owner: 'airi' | 'kanji' = body.owner === 'airi' ? 'airi' : 'kanji';
    const speechKind =
      body.speechKind === 'isolated_vocab' || body.speechKind === 'sentence'
        ? body.speechKind
        : undefined;
    const voisonaPresetOverride =
      body.voisonaPresetOverride && typeof body.voisonaPresetOverride === 'object'
        ? body.voisonaPresetOverride
        : undefined;

    try {
      const { clip, cached, resolvedEmotion, resolvedPresetId } = await jpTtsEngine.synthesize({
        text: rawText,
        fallbackText,
        engineMode,
        neuralPresetId,
        voicevoxSpeakerId,
        speedScale,
        pitchOffset,
        emotion,
        voisonaPresetId,
        voisonaPresetOverride,
        owner,
        speechKind,
      });
      res.setHeader('Content-Type', clip.contentType);
      res.setHeader('Content-Length', String(clip.buffer.length));
      const isDegradedFallback =
        (engineMode === 'auto' || engineMode === 'voisona') && clip.engine !== 'voisona';
      res.setHeader(
        'Cache-Control',
        isDegradedFallback ? 'no-store' : 'public, max-age=86400'
      );
      res.setHeader('X-Kurogane-TTS-Engine', clip.engine);
      res.setHeader('X-Kurogane-TTS-Voice', encodeURIComponent(clip.voiceLabel));
      res.setHeader('X-Kurogane-TTS-Emotion', resolvedEmotion);
      if (resolvedPresetId) {
        res.setHeader('X-Kurogane-TTS-Preset', encodeURIComponent(resolvedPresetId));
      }
      res.setHeader('X-Kurogane-TTS-Cache', cached ? 'HIT' : 'MISS');
      res.send(clip.buffer);
    } catch {
      res.status(503).json({
        ok: false,
        fallback: 'browser',
        error: 'TTS temporarily unavailable.',
      });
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
