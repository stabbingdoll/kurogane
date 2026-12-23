import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StarterCharacterId } from './src/data/characterWorlds/sceneManifest';
import {
  DEFAULT_AIRI_FALLBACK_MODELS,
  DEFAULT_AIRI_FALLBACK_TIMEOUT_MS,
  DEFAULT_AIRI_GEMINI_MODEL,
  DEFAULT_AIRI_PRIMARY_TIMEOUT_MS,
  formatAiriModelLabel,
} from './src/engine/airi/airiModelMeta';
import {
  buildSpoilerFilterFromLists,
  calmExclamations,
  hasBannedCliche,
  stripEmDashes,
} from './src/engine/airi/airiVoiceValidator';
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
  const AIRI_FALLBACK_CACHE_TTL_MS = 60 * 1000;

  const AIRI_METRICS = {
    primaryHits: 0,
    fallbackHits: 0,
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
    '- BE GENUINELY ALIVE & ORIGINAL: Author fresh, natural, conversational dialogue directly from the raw structured telemetry in the payload. Never sound like a dry dictionary entry or canned form letter. Vary your phrasing, cadence, and JP lead naturally to fit the exact kanji, board choices, and moment.',
    '- Trade Intensity for Specificity: cite the exact kanji, exact clicked wrong tile and its real owner kanji, live distractors visible on activeWrongPool, exact compound word, shared-cast sighting with Kuroha/Shiori/Hina, or exact player pattern (fast slip speed, hesitation, combo, slump, late-night hour).',
    '- NEVER use em-dashes (—), en-dashes (–), or double hyphens (--). Use periods, commas, colons, or question marks only.',
    '- NEVER use cheerleader fluff, corporate email tone, or exclamation marks in English prose. Banned phrases include "Great job", "Awesome", "You got this", "Keep it up", "Take your time with...", "recorded a new resonance tier", "stroke composite", "meaning-bearing radical".',
    '- NEVER mention stroke counts or textbook radical breakdowns.',
    '- Keep responses concise, natural, and talkative with real substance: 2 to 3 crisp sentences in enBody (under 360 characters).',
    '',
    'PEDAGOGICAL & GROUND-TRUTH ACCURACY:',
    '- 100% GROUND TRUTH: Use ONLY verified facts supplied in the JSON turn payload (kanji, category, kanjiReadings, exampleWords, activeTargets, lockedTargets, remainingTargets, activeWrongPool, clickedChoiceInfo, liveBoardTrap, sharedCastDetail, behaviorSummary). NEVER invent meanings, fake readings, or unverified kanji.',
    '- DEDUCTIVE HINTS (coaching_step_1..4): NEVER output dry textbook definitions or dictionary labels. Guide the player to reason toward the answer through a vivid real-world scene, concrete everyday contrast, or a pointed question in Ai.ri\'s calm conversational voice. Follow coachingFocus (Step 1: vivid scene/riddle; Step 2: real spoken word/reading bridge; Step 3: contrast against real activeWrongPool distractors or visual trap on THIS board; Step 4: sharp final narrowing clue). Never repeat clues already listed in priorHintsGiven.',
    '- SEMANTIC SIMILARITY HONESTY (targetRelation):',
    '  * If targetRelation is "close_nuances", NEVER call the answers "distinct meanings". Explicitly explain they share the same core idea and differ only slightly in English phrasing or nuance.',
    '  * If targetRelation is "related_meanings", explain they branch from a connected idea.',
    '  * Only when targetRelation is "distinct_meanings" state that the answers point to genuinely different senses.',
    '- CARD OPENINGS (session_start / card_open): Greet the specific kanji naturally using concrete telemetry (unseen first contact, recurring leech, shared-cast memory with Kuroha/Shiori/Hina, live visual twin trap on the board, multi-meaning count + honest targetRelation, or late-night check). Make every card feel observed by a live companion.',
    '- PARTIAL LOCK (partial_correct_choice): Confirm the locked meaning cleanly in enBody, and also output "nextTileText" (1 to 2 crisp deductive sentences pointing toward the remaining unchosen meaning(s), honoring targetRelation honestly with ZERO spoilers).',
    '- WRONG CHOICE (wrong_choice / wrong_last_attempt): Explain why clickedChoice does not fit using clickedChoiceInfo (owner kanji / trap / domain) when provided. Call out fast slips (<1.3s) with dry Tsukiko precision. On isLastAttempt=true, stay steady and help narrow the remaining sense without spoiling.',
    '- ROUND CLOSING (card_resolved_clean / card_resolved_partial / card_lost_or_skipped): Write a specialized closing remark grounded in what actually happened on this card (clean recall, speed, comeback after slips, hints used, partial lock, or calm reset on loss). Anchor one verified reading or word from the payload. If auraMilestone is present, weave it naturally into Ai.ri\'s voice without system-log jargon.',
    '- ZERO SPOILERS: Whenever allowSpoilers is false, NEVER output any word or inflected stem from forbidden inside enBody or nextTileText. NEVER mention any meaning in remainingTargets directly.',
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
    const defaultLevel = isLiteModel ? 'NONE' : primaryModel.startsWith('gemini-4') ? 'LOW' : 'MEDIUM';
    const thinkingLevel = isLiteModel
      ? 'NONE'
      : rawLevel === 'LOW' || rawLevel === 'MEDIUM' || rawLevel === 'HIGH'
        ? rawLevel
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
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: Boolean(cfg.apiKey),
      model: cfg.primaryModel,
      modelLabel: formatAiriModelLabel(cfg.primaryModel),
      thinkingLevel: cfg.thinkingLevel,
      primaryTimeoutMs: cfg.primaryTimeoutMs,
      fallbackTimeoutMs: cfg.fallbackTimeoutMs,
      fallbackModels: cfg.fallbackList,
      cacheSize: AIRI_HINT_CACHE.size,
      metrics: {
        primaryHits: AIRI_METRICS.primaryHits,
        fallbackHits: AIRI_METRICS.fallbackHits,
        cacheHits: AIRI_METRICS.cacheHits,
        offlineFallbacks: AIRI_METRICS.offlineFallbacks,
        avgLatencyMs: getAvgLatencyMs(),
      },
      reason: cfg.apiKey ? 'configured' : 'missing_api_key',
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

    if (!char) {
      res.status(400).json({ ok: false, error: 'Missing char.' });
      return;
    }

    // Serve cached coaching hints only when explicitly allowed (skip cache if client toggled live refresh!)
    const skipCache = Boolean(body.skipCache);
    const isCacheableEvent = event.startsWith('coaching_step_') && !skipCache;
    const sharedHeroineKey = sharedCastDetail?.heroineName || '';
    const trapKey = liveBoardTrap?.twinChar || '';
    const cacheKey = isCacheableEvent
      ? `${cfg.primaryModel}|v2|${cfg.thinkingLevel}|${event}|${char}|${remainingTargets.join(',')}|${targetRelation}|${sharedHeroineKey}|${trapKey}`
      : '';
    if (isCacheableEvent && cacheKey) {
      const hit = AIRI_HINT_CACHE.get(cacheKey);
      if (hit && Date.now() - hit.cachedAt < hit.ttlMs) {
        AIRI_METRICS.cacheHits += 1;
        res.json({
          ok: true,
          cached: true,
          model: hit.model,
          primaryModel: cfg.primaryModel,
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
      kanji: char,
      jlpt: jlpt || undefined,
      category: category || undefined,
      sessionProgress: sessionProgress || undefined,
      kanjiReadings,
      exampleWords: exampleWords.length > 0 ? exampleWords : undefined,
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
      attemptsLeft,
      isLastAttempt,
      hintsRevealed,
      coachingFocus: coachingFocus || undefined,
      priorHintsGiven: priorHintsGiven.length > 0 ? priorHintsGiven : undefined,
      behaviorSummary,
      roundOutcome,
      auraMilestone: auraMilestone || undefined,
      forgeDisplayText: forgeDisplayText || undefined,
      allowSpoilers,
      forbidden: allowSpoilers ? [] : forbidden,
    });

    const modelChain = Array.from(new Set([cfg.primaryModel, ...cfg.fallbackList]));
    let lastFailureReason = 'rate_limited_or_api_error';
    let primaryFailureReason = '';

    try {
      const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });

      const mapThinkingLevel = (lvl: string) => {
        if (lvl === 'HIGH') return ThinkingLevel.HIGH;
        if (lvl === 'LOW') return ThinkingLevel.LOW;
        return ThinkingLevel.MEDIUM;
      };

      const runCandidate = async (candidateModel: string, retryNote?: string) => {
        const supportsThinkingConfig =
          candidateModel.startsWith('gemini-3.8') ||
          candidateModel.startsWith('gemini-3.7') ||
          candidateModel.startsWith('gemini-3.6') ||
          candidateModel.startsWith('gemini-3-flash') ||
          candidateModel.startsWith('gemini-4') ||
          (candidateModel.startsWith('gemini-3.5-flash') && !candidateModel.includes('lite'));
        const isPrimary = candidateModel === cfg.primaryModel;
        const effectiveLevel = supportsThinkingConfig
          ? !isPrimary
            ? 'LOW'
            : candidateModel.startsWith('gemini-4') && !process.env.AIRI_GEMINI_THINKING_LEVEL
              ? 'LOW'
              : cfg.thinkingLevel
          : 'NONE';

        const promptBody = retryNote
          ? `Live turn telemetry (ground truth only):\n${turnContext}\n\nCorrection for retry: ${retryNote}\nAuthor fresh, original Ai.ri Shirokami dialogue in strict JSON only. Remember: jpLead is short Japanese, enBody (and nextTileText if partial_correct_choice) MUST be written in clear English prose.`
          : `Live turn telemetry (ground truth only):\n${turnContext}\n\nAuthor a fresh, natural, board-aware response as Ai.ri Shirokami for this exact moment. Keep 100% factual ground truth, zero em-dashes, and zero spoilers when allowSpoilers is false. Remember: jpLead is short Japanese, enBody (and nextTileText if partial_correct_choice) MUST be written in clear English prose. Return strict JSON only.`;

        const startedAt = Date.now();
        const response = await ai.models.generateContent({
          model: candidateModel,
          contents: promptBody,
          config: {
            systemInstruction: AIRI_LIVE_SYSTEM_INSTRUCTION,
            abortSignal: AbortSignal.timeout(
              isPrimary ? cfg.primaryTimeoutMs : cfg.fallbackTimeoutMs
            ),
            responseMimeType: 'application/json',
            temperature: retryNote ? 0.45 : 0.78,
            maxOutputTokens: 1024,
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
        const cleanEn = calmExclamations(stripEmDashes(parsed.enBody)).slice(0, 440);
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
        const isPrimary = candidateModel === cfg.primaryModel;
        const maxAttemptsForModel = isPrimary ? 2 : 1;
        let retryNote: string | undefined;

        for (let attempt = 0; attempt < maxAttemptsForModel; attempt++) {
          try {
            const { rawText, latencyMs, effectiveLevel } = await runCandidate(
              candidateModel,
              retryNote
            );
            const checked = validateCandidateJson(rawText);
            if (!checked.ok) {
              lastFailureReason = checked.reason;
              if (isPrimary && attempt + 1 < maxAttemptsForModel) {
                retryNote =
                  checked.reason.includes('non_english')
                    ? 'CRITICAL: Your draft wrote enBody or nextTileText in Japanese. Write enBody and nextTileText in natural English prose (only quote kanji/words inside 「...」).'
                    : checked.reason.includes('spoiler')
                      ? `Your draft leaked a forbidden target stem (${forbidden.join(', ')}). Rephrase purely deductively without using any forbidden word or stem.`
                      : checked.reason.includes('synonym')
                        ? 'targetRelation is close_nuances: do NOT call these "distinct meanings"; explain they share one core idea.'
                        : 'Your draft contained a banned cliché, echoed the offline text, or returned invalid JSON. Write fresh deadpan English Ai.ri prose in strict JSON.';
                continue;
              }
              if (isPrimary && !primaryFailureReason) {
                primaryFailureReason = checked.reason;
              }
              break;
            }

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
              AIRI_HINT_CACHE.set(cacheKey, {
                jpLead: checked.jpLead,
                enBody: checked.enBody,
                model: candidateModel,
                thinkingLevel: effectiveLevel,
                usedFallbackModel: !isPrimary,
                cachedAt: Date.now(),
                ttlMs: isPrimary ? AIRI_PRIMARY_CACHE_TTL_MS : AIRI_FALLBACK_CACHE_TTL_MS,
              });
            }

            res.json({
              ok: true,
              cached: false,
              model: candidateModel,
              primaryModel: cfg.primaryModel,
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
            const msg = err instanceof Error ? err.message : '';
            const isAbort =
              err instanceof Error &&
              (err.name === 'TimeoutError' || err.name === 'AbortError' || msg.includes('aborted'));
            lastFailureReason = msg.includes('429')
              ? 'rate_limited_429'
              : msg.includes('503') || msg.includes('UNAVAILABLE')
                ? 'high_demand_503'
                : isAbort
                  ? 'timeout'
                  : 'api_error_fallback';
            if (isPrimary && !primaryFailureReason) {
              primaryFailureReason = lastFailureReason;
            }
            // Do not waste another 10s retrying a timeout or 429 on the same model
            break;
          }
        }
      }

      AIRI_METRICS.offlineFallbacks += 1;
      res.json({
        ok: false,
        fallback: true,
        model: cfg.primaryModel,
        primaryModel: cfg.primaryModel,
        thinkingLevel: cfg.thinkingLevel,
        usedFallbackModel: false,
        reason: primaryFailureReason || lastFailureReason,
      });
    } catch {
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
    }
  };

  app.post('/api/airi/respond', handleAiriServerRespond);
  app.post('/api/airi/hint', handleAiriServerRespond);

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
