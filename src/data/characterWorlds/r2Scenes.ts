import {
  ALL_STARTER_SCENES,
  CharacterSceneSpec,
  R2_CDN_BASE_URL,
  SceneLighting,
  StarterCharacterId,
} from './sceneManifest';

export const R2_MANIFEST_OBJECT_KEY = 'scenes/manifest.json';
export const R2_SYNC_STORAGE_KEY = 'kurogane_r2_live_keys_v1';

export interface R2ScenePromptSpec {
  id: string;
  index: number;
  characterId: StarterCharacterId;
  title: string;
  pillar: string;
  outfitRule: string;
  lighting: SceneLighting;
  r2ObjectKey: string;
  targetR2Url: string;
  aspectRatio: '16:9';
  status: 'generated' | 'queued-r2';
  recommendedRefImage: string;
  prompt: string;
}

export interface R2SyncResult {
  ok: boolean;
  keys: string[];
  manifestUrl: string;
  error?: string;
}

/**
 * Resolves the active Cloudflare R2 public CDN URL.
 * Supports overriding via VITE_R2_CDN_URL while remaining safe in Node tests.
 */
export function getR2BaseUrl(): string {
  const envUrl =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_R2_CDN_URL;
  const trimmed = typeof envUrl === 'string' ? envUrl.trim() : '';
  if (/^https:\/\/[a-z0-9.-]+/i.test(trimmed)) {
    return trimmed.replace(/\/+$/, '');
  }
  return R2_CDN_BASE_URL.replace(/\/+$/, '');
}

/**
 * Joins the R2 CDN base URL and object key cleanly without duplicate slashes.
 */
export function buildR2SceneUrl(r2ObjectKey: string, baseUrl = getR2BaseUrl()): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanKey = r2ObjectKey.replace(/^\/+/, '');
  return `${cleanBase}/${cleanKey}`;
}

export function loadCachedR2LiveKeys(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(R2_SYNC_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string' && v.length > 0));
  } catch {
    return new Set();
  }
}

export function saveCachedR2LiveKeys(keys: Iterable<string>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const unique = [...new Set(keys)].sort();
    window.localStorage.setItem(R2_SYNC_STORAGE_KEY, JSON.stringify(unique));
  } catch {
    // Ignore private-mode storage failures
  }
}

/**
 * Parses scenes/manifest.json payloads from Cloudflare R2.
 * Accepts string[], { keys: string[] }, or { uploaded: string[] }.
 */
export function parseR2ManifestPayload(payload: unknown): string[] {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as { keys?: unknown; uploaded?: unknown }).keys ??
          (payload as { uploaded?: unknown }).uploaded ??
          [])
      : [];
  if (!Array.isArray(rawList)) return [];
  const normalized = new Set<string>();
  for (const item of rawList) {
    if (typeof item === 'string') {
      const clean = item.trim().replace(/^\/+/, '');
      if (clean) normalized.add(clean);
    }
  }
  return [...normalized].sort();
}

export interface R2UploadResult {
  ok: boolean;
  uploadedCount: number;
  totalLocalCount: number;
  manifestKeys: string[];
  publicCdnSampleUrl: string | null;
  publicCdnReachable: boolean;
  error?: string;
}

/**
 * Fetches scenes/manifest.json — first via same-origin /api/r2/manifest (no CORS needed),
 * then falling back to the public Cloudflare R2 CDN URL when running statically.
 */
export async function fetchR2LiveManifest(baseUrl = getR2BaseUrl()): Promise<R2SyncResult> {
  const manifestUrl = buildR2SceneUrl(R2_MANIFEST_OBJECT_KEY, baseUrl);
  const env =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, unknown> }).env
      : undefined;
  const allowLocalApi = Boolean(env?.DEV || env?.VITE_ENABLE_R2_API === 'true');

  if (typeof window !== 'undefined' && allowLocalApi) {
    try {
      const apiRes = await fetch('/api/r2/manifest', { cache: 'no-store' });
      if (apiRes.ok) {
        const json = await apiRes.json();
        const keys = parseR2ManifestPayload(json);
        return { ok: true, keys, manifestUrl: '/api/r2/manifest' };
      }
    } catch {
      // Fall through to public CDN URL
    }
  }

  try {
    const res = await fetch(manifestUrl, { cache: 'no-store' });
    if (!res.ok) {
      return {
        ok: false,
        keys: [],
        manifestUrl,
        error:
          res.status === 404
            ? 'No scenes/manifest.json uploaded to R2 yet. Click Upload Local Art to R2 to publish your scenes.'
            : `R2 returned HTTP ${res.status}. Check that public bucket access and CORS allow GET.`,
      };
    }
    const json = await res.json();
    const keys = parseR2ManifestPayload(json);
    return { ok: true, keys, manifestUrl };
  } catch {
    return {
      ok: false,
      keys: [],
      manifestUrl,
      error:
        'Could not reach R2 manifest (check server R2 secrets or bucket CORS policy).',
    };
  }
}

/**
 * Uploads all allowlisted bundled local pixel-art scenes directly to Cloudflare R2
 * through the server-side /api/r2/upload-local route (secrets stay strictly on the server).
 */
export async function uploadLocalScenesToR2ViaApi(
  scope: 'all' | StarterCharacterId = 'all'
): Promise<R2UploadResult> {
  try {
    const res = await fetch('/api/r2/upload-local', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'KuroganeR2Sync',
      },
      body: JSON.stringify({ scope }),
    });
    const data = (await res.json()) as Partial<R2UploadResult>;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        uploadedCount: data.uploadedCount ?? 0,
        totalLocalCount: data.totalLocalCount ?? 0,
        manifestKeys: data.manifestKeys ?? [],
        publicCdnSampleUrl: data.publicCdnSampleUrl ?? null,
        publicCdnReachable: Boolean(data.publicCdnReachable),
        error: data.error || `Upload failed with HTTP ${res.status}.`,
      };
    }
    return {
      ok: true,
      uploadedCount: data.uploadedCount ?? 0,
      totalLocalCount: data.totalLocalCount ?? 0,
      manifestKeys: data.manifestKeys ?? [],
      publicCdnSampleUrl: data.publicCdnSampleUrl ?? null,
      publicCdnReachable: Boolean(data.publicCdnReachable),
    };
  } catch {
    return {
      ok: false,
      uploadedCount: 0,
      totalLocalCount: 0,
      manifestKeys: [],
      publicCdnSampleUrl: null,
      publicCdnReachable: false,
      error: 'Could not reach the Kurogane upload server route.',
    };
  }
}

const CHARACTER_IDENTITY_BLOCKS: Record<StarterCharacterId, string> = {
  shiori:
    'Shiori (栞), an 18-year-old Japanese shut-in otaku girl with messy shoulder-length black hair, dark tired under-eye shadows (kuma), dark gray-brown eyes, slender petite build, and quiet shy expression',
  kuroha:
    'Kuroha (クロハ), a poised Japanese teenage girl with long dark ink-black twin-tails tied with crimson-black lace ribbons, calm ruby-garnet eyes, and serene refined expression',
  hina:
    'Hina (陽菜), a cheerful popular Japanese high school girl with warm chestnut-brown layered hair, bright amber-brown eyes, subtle coral lip tint, and natural sunlit smile',
};

const OUTFIT_DETAIL_MAP: Record<string, string> = {
  'At-Home (No Glasses)':
    'NO glasses; bare-faced at home wearing an oversized faded gray zip hoodie slipping slightly off one shoulder over a retro dark graphic tee and shorts',
  'Style 1 Outside (Glasses ON)':
    'wearing thin round burgundy-brown wire glasses, oversized olive-gray layered parka/cardigan over a muted graphic tee, worn canvas shoulder bag',
  'Style 2 Outside (Feminine Attempt)':
    'wearing thin round burgundy-brown wire glasses, a soft cream knit cardigan over a modest pleated midi skirt, self-consciously tugging her sleeve with a faint blush',
  'Classic Gothic Lolita (EGL)':
    'wearing refined black-and-burgundy Classic Gothic Lolita dress with delicate lace cuffs, velvet ribbon collar, and understated antique brooch',
  'Winter EGL Coat & Scarf':
    'wearing a tailored charcoal-black winter Gothic Lolita wool coat with lace trim, burgundy cashmere scarf, and lace-trimmed gloves',
  'Seasonal Shrine EGL':
    'wearing classic dark-navy and crimson Gothic Lolita coordinate with neat hair ribbons, respectful posture suitable for a Shinto shrine',
  'Evening Festival EGL':
    'wearing elegant dark-crimson lace-accented summer Gothic coordinate with hair ribbon and small woven drawstring pouch',
  'Modern Casual JK':
    'wearing trendy modern Tokyo casual JK outfit: cream cropped cardigan over a soft blouse, plaid mini skirt or wide-leg denim, holding her coral smartphone',
  'School Blazer & Ribbon':
    'wearing crisp Japanese high school navy blazer over white shirt, coral-plaid ribbon tie, and leather school tote with cute charm',
  'Weekend Mall Coordinate':
    'wearing stylish Shibuya weekend outfit: pastel knit top, denim jacket or light trench, crossbody mini bag, and coral smartphone',
};

const LIGHTING_ATMOSPHERE_MAP: Record<SceneLighting, string> = {
  night: 'deep midnight navy shadows with soft monitor/lantern rim glow and quiet late-night stillness',
  twilight: 'cool indigo twilight sky fading into soft rose-violet horizon light',
  sunset: 'warm golden-hour amber sunset casting long nostalgic shadows across Tokyo streets',
  daylight: 'crisp soft daytime natural light with gentle dappled shadows and clean air',
  rain: 'moody rainy-day blue-gray light with shimmering wet pavement reflections and window droplets',
  neon: 'vibrant Tokyo evening neon signage reflections in magenta, amber, and cyan on dark surfaces',
  warm: 'cozy warm tungsten indoor lighting with rich wooden tones and soft amber highlights',
};

const RECOMMENDED_REF_IMAGES: Record<StarterCharacterId, string> = {
  shiori: 'src/assets/images/px_shiori_bookoff_cute_1797654512774.jpg',
  kuroha: 'src/assets/images/kurogane_cast_ramen_pixel_1797635129894.jpg',
  hina: 'src/assets/images/px_hina_cafe_photo_1797648663397.jpg',
};

export function buildScenePromptSpec(
  scene: CharacterSceneSpec,
  baseUrl = getR2BaseUrl()
): R2ScenePromptSpec {
  const identity = CHARACTER_IDENTITY_BLOCKS[scene.characterId];
  const outfit = OUTFIT_DETAIL_MAP[scene.outfitRule] || scene.outfitRule;
  const lighting = LIGHTING_ATMOSPHERE_MAP[scene.lighting];
  const prompt = [
    'High-detail lo-fi Japanese indie anime pixel art scene (16:9 widescreen, rich 16-bit/32-bit modern pixel art matching a cozy Tokyo ramen-shop visual novel aesthetic, crisp pixel edges, subtle dithering, expressive eyes).',
    `Subject: ${identity}, ${outfit}.`,
    `Scene & Action: ${scene.title} (${scene.pillar} daily-life moment in Japan).`,
    `Lighting & Mood: ${lighting}.`,
    'Composition: cinematic unobstructed 16:9 wide shot, character clearly framed with rich environmental storytelling props. Strictly NO text overlays, NO speech bubbles, NO UI frames, NO watermarks.',
  ].join(' ');

  return {
    id: scene.id,
    index: scene.index,
    characterId: scene.characterId,
    title: scene.title,
    pillar: scene.pillar,
    outfitRule: scene.outfitRule,
    lighting: scene.lighting,
    r2ObjectKey: scene.r2ObjectKey,
    targetR2Url: buildR2SceneUrl(scene.r2ObjectKey, baseUrl),
    aspectRatio: '16:9',
    status: scene.status,
    recommendedRefImage: RECOMMENDED_REF_IMAGES[scene.characterId],
    prompt,
  };
}

export function buildR2BatchManifest(
  scope: 'all' | StarterCharacterId = 'all',
  includeGenerated = false
) {
  const scenes =
    scope === 'all'
      ? [...ALL_STARTER_SCENES.shiori, ...ALL_STARTER_SCENES.kuroha, ...ALL_STARTER_SCENES.hina]
      : ALL_STARTER_SCENES[scope];

  const filtered = includeGenerated ? scenes : scenes.filter((s) => s.status === 'queued-r2');

  return {
    schemaVersion: 1,
    app: 'Kurogane Kanji — Mode 2 Character Worlds',
    r2CdnBaseUrl: getR2BaseUrl(),
    r2ManifestObjectKey: R2_MANIFEST_OBJECT_KEY,
    scope,
    totalScenes: filtered.length,
    scenes: filtered.map((s) => buildScenePromptSpec(s)),
  };
}

/**
 * Generates a standalone Node.js ESM script (kurogane-r2-sync.mjs) that:
 * 1. Reads the exported kurogane-r2-prompts-*.json manifest
 * 2. Skips any r2ObjectKey already present in the Cloudflare R2 bucket
 * 3. Generates missing 16:9 lo-fi pixel art scenes via @google/genai
 * 4. Converts them to crisp .webp via sharp and uploads directly to R2
 * 5. Updates scenes/manifest.json on R2 so Kurogane loads them automatically
 */
export function buildR2GeneratorScript(): string {
  return `#!/usr/bin/env node
/**
 * Kurogane Mode 2 — Automated Gemini -> Cloudflare R2 Scene Generator & Uploader
 *
 * Prerequisites:
 *   npm install @google/genai @aws-sdk/client-s3 sharp
 *
 * Required environment variables (keep in your local shell, never commit secrets):
 *   GEMINI_API_KEY         Your Gemini API key
 *   R2_ACCOUNT_ID          Your Cloudflare Account ID
 *   R2_ACCESS_KEY_ID       Cloudflare R2 S3 Access Key ID
 *   R2_SECRET_ACCESS_KEY   Cloudflare R2 S3 Secret Access Key
 *   R2_BUCKET_NAME         Your R2 bucket name
 *
 * Usage:
 *   node kurogane-r2-sync.mjs kurogane-r2-prompts-shiori.json --limit=6
 *   node kurogane-r2-sync.mjs kurogane-r2-prompts-all.json --limit=20
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { S3Client, HeadObjectCommand, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const manifestFile = process.argv[2];
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.split('=')[1]) : 10;
const modelName = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';

if (!manifestFile) {
  console.error('Usage: node kurogane-r2-sync.mjs <prompts-manifest.json> [--limit=10]');
  process.exit(1);
}

const requiredEnv = [
  'GEMINI_API_KEY',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
];
for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(\`Missing required env var: \${key}\`);
    process.exit(1);
  }
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const bucket = process.env.R2_BUCKET_NAME;
const s3 = new S3Client({
  region: 'auto',
  endpoint: \`https://\${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com\`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

async function existsInR2(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function readRemoteManifest(manifestKey) {
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: manifestKey }));
    const text = await res.Body.transformToString();
    const parsed = JSON.parse(text);
    return new Set(Array.isArray(parsed) ? parsed : parsed.keys || []);
  } catch {
    return new Set();
  }
}

async function generateSceneBuffer(scene) {
  const contents = [];
  // Attach local character reference image automatically if running from project root
  try {
    const refPath = path.resolve(scene.recommendedRefImage);
    const refBytes = await fs.readFile(refPath);
    contents.push({
      inlineData: {
        mimeType: refPath.endsWith('.png') ? 'image/png' : 'image/jpeg',
        data: refBytes.toString('base64'),
      },
    });
  } catch {
    // Reference image optional if running outside repo root
  }

  contents.push(
    \`Use the attached image strictly as character face, hair, and lo-fi pixel art style reference. \${scene.prompt}\`
  );

  const response = await ai.models.generateContent({
    model: modelName,
    contents,
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: '16:9' },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts || [];
  const imgPart = parts.find((p) => p.inlineData?.data);
  if (!imgPart?.inlineData?.data) {
    throw new Error(\`No image bytes returned for \${scene.id}\`);
  }

  const rawBuf = Buffer.from(imgPart.inlineData.data, 'base64');
  return sharp(rawBuf).resize(1280, 720, { fit: 'cover' }).webp({ quality: 88 }).toBuffer();
}

async function main() {
  const manifest = JSON.parse(await fs.readFile(manifestFile, 'utf8'));
  const remoteManifestKey = manifest.r2ManifestObjectKey || 'scenes/manifest.json';
  const liveKeys = await readRemoteManifest(remoteManifestKey);

  let generatedCount = 0;
  for (const scene of manifest.scenes) {
    if (generatedCount >= limit) break;
    const alreadyExists = liveKeys.has(scene.r2ObjectKey) || (await existsInR2(scene.r2ObjectKey));
    if (alreadyExists) {
      liveKeys.add(scene.r2ObjectKey);
      console.log(\`[SKIP] Already in R2: \${scene.r2ObjectKey}\`);
      continue;
    }

    console.log(\`[GEN] #\${scene.index} \${scene.title} -> \${scene.r2ObjectKey}\`);
    const webpBuf = await generateSceneBuffer(scene);
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: scene.r2ObjectKey,
        Body: webpBuf,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    liveKeys.add(scene.r2ObjectKey);
    generatedCount += 1;
    console.log(\`[UP]  Uploaded \${scene.r2ObjectKey} (\${(webpBuf.length / 1024).toFixed(1)} KB)\`);
  }

  // Publish updated scenes/manifest.json so Kurogane discovers all live R2 scenes immediately
  const updatedPayload = JSON.stringify(
    { updatedAt: new Date().toISOString(), keys: [...liveKeys].sort() },
    null,
    2
  );
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: remoteManifestKey,
      Body: updatedPayload,
      ContentType: 'application/json',
      CacheControl: 'no-cache',
    })
  );
  console.log(\`[DONE] Synced \${generatedCount} new scene(s). Total live keys in \${remoteManifestKey}: \${liveKeys.size}\`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`;
}
