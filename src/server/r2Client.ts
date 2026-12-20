import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { BetaSceneKey } from '../data/betaMode2Mock';
import { ALL_STARTER_SCENES, R2_CDN_BASE_URL, type StarterCharacterId } from '../data/characterWorlds/sceneManifest';

export interface R2ServerConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}

export type R2EnvCheckResult =
  | { configured: true; config: R2ServerConfig; missing: [] }
  | { configured: false; missing: string[]; invalid?: string[] };

export interface AllowlistedLocalSceneUpload {
  id: string;
  characterId: StarterCharacterId;
  title: string;
  localSceneKey: BetaSceneKey;
  fileName: string;
  r2ObjectKey: string;
}

export const R2_MANIFEST_KEY = 'scenes/manifest.json';

export const ALLOWLISTED_CHIBI_FILENAMES = [
  'chibi_cel_kuroha_thinking.png',
  'chibi_cel_kuroha_moyamoya.png',
  'chibi_cel_kuroha_yoyuu.png',
  'chibi_cel_kuroha_doya.png',
  'chibi_cel_kuroha_sparkle.png',
  'chibi_cel_kuroha_explain.png',
  'chibi_cel_kuroha_kirakira.png',
  'chibi_cel_shiori_thinking.png',
  'chibi_cel_shiori_panic.png',
  'chibi_cel_shiori_doya.png',
  'chibi_cel_shiori_blush.png',
  'chibi_cel_shiori_explain.png',
  'chibi_cel_shiori_kirakira.png',
  'chibi_cel_hina_thinking.png',
  'chibi_cel_hina_flustered.png',
  'chibi_cel_hina_peace.png',
  'chibi_cel_hina_hype.png',
  'chibi_cel_hina_explain.png',
  'chibi_cel_hina_kirakira.png',
] as const;

/**
 * Strict static allowlist mapping every local bundled scene key to its exact
 * image filename under src/assets/images/. Prevents any user-controlled path input.
 */
export const LOCAL_SCENE_FILENAMES: Partial<Record<BetaSceneKey, string>> = {
  // Shiori (43)
  shiori_pc: 'px_shiori_pc_night_1797653770722.jpg',
  shiori_bookoff: 'px_shiori_bookoff_cute_1797654512774.jpg',
  shiori_girly: 'px_shiori_girly_walk_1797653775554.jpg',
  shiori_konbini: 'px_shiori_konbini_midnight_1797653775338.jpg',
  shiori_dual_proofs: 'px_shiori_dual_proofs_1797664035811.jpg',
  shiori_snes_boss: 'px_shiori_snes_boss_1797663380780.jpg',
  shiori_cables: 'px_shiori_cables_1797667705308.jpg',
  shiori_rain_blinds: 'px_shiori_rain_blinds_new_1797668860929.jpg',
  shiori_akiba_case: 'px_shiori_akiba_case_1797663380693.jpg',
  shiori_bargain_bin: 'px_shiori_bargain_bin_1797664037489.jpg',
  shiori_boxset: 'px_shiori_boxset_1797667703915.jpg',
  shiori_guidebook: 'px_shiori_guidebook_1797668861723.jpg',
  shiori_tensai_notes: 'px_shiori_tensai_notes_1797663382955.jpg',
  shiori_chalkboard: 'px_shiori_chalkboard_1797663382972.jpg',
  shiori_library_stack: 'px_shiori_library_stack_1797664038013.jpg',
  shiori_glasses_push: 'px_shiori_glasses_push_clean_1797668896844.jpg',
  shiori_stargaze: 'px_shiori_stargaze_1797667710315.jpg',
  shiori_kettle_cup: 'px_shiori_kettle_cup_1797663386199.jpg',
  shiori_3min_wait: 'px_shiori_3min_wait_1797667706289.jpg',
  shiori_self_checkout: 'px_shiori_self_checkout_1797664042511.jpg',
  shiori_window_air: 'px_shiori_window_air_1797668863853.jpg',
  shiori_vending_glow: 'px_shiori_vending_glow_1797664042091.jpg',
  shiori_style2_mirror: 'px_shiori_style2_mirror_1797663387536.jpg',
  shiori_compliment_blush: 'px_shiori_compliment_blush_fixed_1797668858862.jpg',
  shiori_park_bench: 'px_shiori_park_bench_1797664048333.jpg',
  shiori_pc_tower: 'Gemini_Generated_Image__20__f6f40fae.jpeg',
  shiori_bottom_shelf: 'Gemini_Generated_Image__19__89109474.jpeg',
  shiori_laundromat: 'Gemini_Generated_Image__18__a452380d.jpeg',
  shiori_backstreet: 'Gemini_Generated_Image__16__dff9544d.jpeg',
  shiori_stationery: 'Gemini_Generated_Image__6__cd01ac1c.jpeg',
  shiori_server_crt: 'Gemini_Generated_Image__10__3ed909e5.jpeg',
  shiori_flea_market: 'Gemini_Generated_Image__9__fb6667a6.jpeg',
  shiori_comp_lab: 'Gemini_Generated_Image__17__12567b90.jpeg',
  shiori_sakura_station: 'Gemini_Generated_Image__8__5e8f4f5d.jpeg',
  shiori_cake_cafe: 'Gemini_Generated_Image__7__ab05b387.jpeg',
  shiori_riverside_dusk: 'Gemini_Generated_Image__5__9df0cd50.jpeg',
  shiori_sakura_camera: 'Gemini_Generated_Image__4__90163761.jpeg',
  shiori_harbor_soda: 'Gemini_Generated_Image__1__9a8c3eab.jpeg',
  shiori_shrine_ema: 'Gemini_Generated_Image__2__b179dac2.jpeg',
  shiori_diner_coding: 'Gemini_Generated_Image__12__fb5a3d9f.jpeg',
  shiori_night_train: 'Gemini_Generated_Image__13__1fb42db6.jpeg',
  shiori_junk_shop: 'Gemini_Generated_Image__14__058fb00f.jpeg',
  shiori_game_center: 'Gemini_Generated_Image__11__62e6d052.jpeg',
  // Kuroha (12)
  ramen: 'kurogane_cast_ramen_pixel_1797635129894.jpg',
  shrine: 'px_shrine_kuroha_1797635718031.jpg',
  festival: 'px_fireworks_kuroha_1797635724505.jpg',
  konbini: 'px_konbini_kuroha_1797635722203.jpg',
  classroom: 'px_classroom_sunset_kuroha_1797636140543.jpg',
  snow: 'px_snow_street_kuroha_1797636145700.jpg',
  kuroha_tea_pour: 'px_kuroha_tea_pour_1797668288004.jpg',
  kuroha_fountain_letter: 'px_kuroha_fountain_letter_1797668291426.jpg',
  kuroha_maple_bridge: 'px_kuroha_maple_bridge_1797668293128.jpg',
  kuroha_parasol_walk: 'px_kuroha_parasol_walk_1797668295602.jpg',
  kuroha_black_cat: 'px_kuroha_black_cat_1797668296693.jpg',
  kuroha_gate_beep: 'px_kuroha_gate_beep_1797668298236.jpg',
  // Hina (46)
  hina_cafe: 'px_hina_cafe_photo_1797648663397.jpg',
  hina_battery: 'px_hina_battery_panic_1797648664546.jpg',
  hina_karaoke: 'px_hina_karaoke_pop_1797648665996.jpg',
  hina_gate: 'px_hina_station_gate_1797648667728.jpg',
  hina_cheers_drinks: 'px_hina_cheers_drinks_1797669871003.jpg',
  hina_crepe_walk: 'px_hina_crepe_walk_1797669872721.jpg',
  hina_ferris_sunset: 'px_hina_ferris_sunset_1797669874260.jpg',
  hina_aquarium_blue: 'px_hina_aquarium_blue_1797669875483.jpg',
  hina_winter_lights: 'px_hina_winter_lights_1797669877687.jpg',
  hina_harajuku_selfie: 'px_hina_harajuku_selfie_1797677501036.jpg',
  hina_mall_bags: 'px_hina_mall_bags_1797677503413.jpg',
  hina_movie_lobby: 'px_hina_movie_lobby_1797677504532.jpg',
  hina_bday_cake: 'px_hina_bday_cake_1797677506324.jpg',
  hina_folding_umbrella: 'px_hina_folding_umbrella_1797677508911.jpg',
  hina_sakura_stroll: 'px_hina_sakura_stroll_1797677508229.jpg',
  hina_qr_exchange: 'Gemini_Generated_Image__43__a509f463.jpeg',
  hina_seat_shuffle: 'Gemini_Generated_Image__44__6a1180d9.jpeg',
  hina_powerbank_share: 'Gemini_Generated_Image__49__ee18214b.jpeg',
  hina_study_cafe: 'Gemini_Generated_Image__51__77637102.jpeg',
  hina_train_sunset: 'Gemini_Generated_Image__38__e6311c3a.jpeg',
  hina_line_sticker: 'Gemini_Generated_Image__40__b1e431ce.jpeg',
  hina_stories_bench: 'Gemini_Generated_Image__41__c3b145f7.jpeg',
  hina_filter_check: 'Gemini_Generated_Image__39__46e9f310.jpeg',
  hina_line_walk: 'Gemini_Generated_Image__42__dfe8a5d6.jpeg',
  hina_lunch_laugh: 'Gemini_Generated_Image__45__e005121e.jpeg',
  hina_bench_video: 'Gemini_Generated_Image__46__9e6d5f6a.jpeg',
  hina_desk_circle: 'Gemini_Generated_Image__47__7471a63c.jpeg',
  hina_culture_fest: 'Gemini_Generated_Image__48__00251204.jpeg',
  hina_walk_home: 'Gemini_Generated_Image__50__89c5d40f.jpeg',
  hina_summer_pool: 'Gemini_Generated_Image__25__32609118.jpeg',
  hina_latte_reel: 'Gemini_Generated_Image__34__a70c67b1.jpeg',
  hina_viral_react: 'Gemini_Generated_Image__32__cb06b815.jpeg',
  hina_morning_mirror: 'Gemini_Generated_Image__35__302dafa5.jpeg',
  hina_shibuya_meetup: 'Gemini_Generated_Image__31__5b36423a.jpeg',
  hina_catch_express: 'Gemini_Generated_Image__33__3c3b666d.jpeg',
  hina_map_point: 'Gemini_Generated_Image__36__23764413.jpeg',
  hina_hallway_charger: 'Gemini_Generated_Image__37__cc5a8df7.jpeg',
  hina_bowling_strike: 'Gemini_Generated_Image__21__0398f2b7.jpeg',
  hina_seaside_train: 'Gemini_Generated_Image__22__2d2b5cb5.jpeg',
  hina_beach_watermelon: 'Gemini_Generated_Image__23__0f3bb243.jpeg',
  hina_purikura_booth: 'Gemini_Generated_Image__24__950b04db.jpeg',
  hina_matsuri_fireworks: 'Gemini_Generated_Image__26__28ba24fd.jpeg',
  hina_konbini_icecream: 'Gemini_Generated_Image__27__001e9103.jpeg',
  hina_aquarium_jellyfish: 'Gemini_Generated_Image__29__909b4852.jpeg',
  hina_rooftop_fan: 'Gemini_Generated_Image__30__d487f255.jpeg',
  hina_batting_cage: 'Gemini_Generated_Image__28__421156ba.jpeg',
};

const ACCOUNT_ID_RE = /^[a-z0-9]{16,64}$/i;
const BUCKET_NAME_RE = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;

export function getR2ConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): R2EnvCheckResult {
  const accountId = (env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (env.R2_BUCKET_NAME || '').trim();

  const missing: string[] = [];
  if (!accountId) missing.push('R2_ACCOUNT_ID');
  if (!accessKeyId) missing.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missing.push('R2_SECRET_ACCESS_KEY');
  if (!bucketName) missing.push('R2_BUCKET_NAME');

  if (missing.length > 0) {
    return { configured: false, missing };
  }

  const invalid: string[] = [];
  if (!ACCOUNT_ID_RE.test(accountId)) invalid.push('R2_ACCOUNT_ID');
  if (!BUCKET_NAME_RE.test(bucketName)) invalid.push('R2_BUCKET_NAME');

  if (invalid.length > 0) {
    return { configured: false, missing: [], invalid };
  }

  return {
    configured: true,
    missing: [],
    config: { accountId, accessKeyId, secretAccessKey, bucketName },
  };
}

export function getAllowlistedLocalSceneUploads(
  scope: 'all' | StarterCharacterId = 'all'
): AllowlistedLocalSceneUpload[] {
  const scenes =
    scope === 'all'
      ? [...ALL_STARTER_SCENES.shiori, ...ALL_STARTER_SCENES.kuroha, ...ALL_STARTER_SCENES.hina]
      : ALL_STARTER_SCENES[scope];

  const uploads: AllowlistedLocalSceneUpload[] = [];
  for (const scene of scenes) {
    if (!scene.localSceneKey) continue;
    const fileName = LOCAL_SCENE_FILENAMES[scene.localSceneKey];
    if (!fileName) continue;
    uploads.push({
      id: scene.id,
      characterId: scene.characterId,
      title: scene.title,
      localSceneKey: scene.localSceneKey,
      fileName,
      r2ObjectKey: scene.r2ObjectKey,
    });
  }
  return uploads;
}

export function isAllowlistedSceneObjectKey(objectKey: string): boolean {
  const clean = objectKey.replace(/^\/+/, '');
  const all = [
    ...ALL_STARTER_SCENES.shiori,
    ...ALL_STARTER_SCENES.kuroha,
    ...ALL_STARTER_SCENES.hina,
  ];
  return all.some((s) => s.r2ObjectKey === clean);
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeS3Path(bucketName: string, objectKey?: string): string {
  const segments = [encodeRfc3986(bucketName)];
  if (objectKey) {
    for (const seg of objectKey.replace(/^\/+/, '').split('/')) {
      segments.push(encodeRfc3986(seg));
    }
  }
  return `/${segments.join('/')}`;
}

export interface SignedR2RequestParams {
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE';
  config: R2ServerConfig;
  objectKey?: string;
  query?: Record<string, string>;
  payloadHash: string;
  contentType?: string;
  cacheControl?: string;
  now?: Date;
}

export interface SignedR2RequestResult {
  url: string;
  headers: Record<string, string>;
}

/**
 * Pure AWS Signature V4 (AWS4-HMAC-SHA256) request signer for Cloudflare R2 S3 REST API.
 */
export function signR2Request(params: SignedR2RequestParams): SignedR2RequestResult {
  const { method, config, objectKey, query, payloadHash, contentType, cacheControl } = params;
  const now = params.now ?? new Date();
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // YYYYMMDDTHHMMSSZ
  const dateStamp = iso.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = encodeS3Path(config.bucketName, objectKey);

  const queryEntries = Object.entries(query ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const canonicalQueryString = queryEntries
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const headerMap: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': iso,
  };
  if (contentType) headerMap['content-type'] = contentType;
  if (cacheControl) headerMap['cache-control'] = cacheControl;

  const sortedHeaderKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headerMap[k].trim()}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    iso,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    Authorization: authorization,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': iso,
  };
  if (contentType) headers['Content-Type'] = contentType;
  if (cacheControl) headers['Cache-Control'] = cacheControl;

  const url = `https://${host}${canonicalUri}${canonicalQueryString ? `?${canonicalQueryString}` : ''}`;
  return { url, headers };
}

async function r2Fetch(
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE',
  config: R2ServerConfig,
  opts: {
    objectKey?: string;
    query?: Record<string, string>;
    body?: Buffer | string;
    contentType?: string;
    cacheControl?: string;
  } = {}
): Promise<Response> {
  const bodyBuf =
    opts.body === undefined
      ? undefined
      : Buffer.isBuffer(opts.body)
        ? opts.body
        : Buffer.from(opts.body, 'utf8');
  const payloadHash = sha256Hex(bodyBuf ?? '');
  const signed = signR2Request({
    method,
    config,
    objectKey: opts.objectKey,
    query: opts.query,
    payloadHash,
    contentType: opts.contentType,
    cacheControl: opts.cacheControl,
  });

  return fetch(signed.url, {
    method,
    headers: signed.headers,
    body: bodyBuf ? new Uint8Array(bodyBuf) : undefined,
  });
}

export async function fetchR2ManifestServer(
  config: R2ServerConfig
): Promise<{ ok: boolean; keys: string[]; status: number; error?: string }> {
  const res = await r2Fetch('GET', config, { objectKey: R2_MANIFEST_KEY });
  if (res.status === 404) {
    return { ok: true, keys: [], status: 404 };
  }
  if (!res.ok) {
    return {
      ok: false,
      keys: [],
      status: res.status,
      error: `Cloudflare R2 returned HTTP ${res.status} while reading ${R2_MANIFEST_KEY}.`,
    };
  }
  const json = (await res.json()) as unknown;
  const raw = Array.isArray(json)
    ? json
    : json && typeof json === 'object'
      ? ((json as { keys?: unknown; uploaded?: unknown }).keys ??
          (json as { uploaded?: unknown }).uploaded ??
          [])
      : [];
  const keys = Array.isArray(raw)
    ? [...new Set(raw.filter((v): v is string => typeof v === 'string').map((s) => s.trim().replace(/^\/+/, '')))]
        .filter(Boolean)
        .sort()
    : [];
  return { ok: true, keys, status: 200 };
}

export async function verifyR2Connection(config: R2ServerConfig): Promise<{
  connected: boolean;
  manifestKeys: string[];
  status: number;
  error?: string;
}> {
  const listRes = await r2Fetch('GET', config, {
    query: { 'list-type': '2', 'max-keys': '1' },
  });
  if (!listRes.ok) {
    return {
      connected: false,
      manifestKeys: [],
      status: listRes.status,
      error: `Cloudflare R2 auth/bucket check failed with HTTP ${listRes.status}. Double-check R2_ACCOUNT_ID, R2_BUCKET_NAME, and Object Read & Write permissions on your R2 API token.`,
    };
  }
  const manifest = await fetchR2ManifestServer(config);
  return {
    connected: true,
    manifestKeys: manifest.keys,
    status: 200,
  };
}

export async function uploadLocalScenesToR2(
  config: R2ServerConfig,
  scope: 'all' | StarterCharacterId = 'all',
  imagesDir = path.resolve(process.cwd(), 'src/assets/images'),
  removeKeys: string[] = []
): Promise<{
  ok: boolean;
  uploadedCount: number;
  removedCount: number;
  totalLocalCount: number;
  manifestKeys: string[];
  publicCdnSampleUrl: string | null;
  publicCdnReachable: boolean;
  error?: string;
}> {
  const uploads = getAllowlistedLocalSceneUploads(scope);
  const existing = await fetchR2ManifestServer(config);
  if (!existing.ok) {
    return {
      ok: false,
      uploadedCount: 0,
      removedCount: 0,
      totalLocalCount: uploads.length,
      manifestKeys: [],
      publicCdnSampleUrl: null,
      publicCdnReachable: false,
      error: existing.error,
    };
  }

  const liveKeys = new Set<string>(existing.keys);
  let removedCount = 0;
  for (const rawKey of removeKeys) {
    const cleanKey = rawKey.trim().replace(/^\/+/, '');
    if (!isAllowlistedSceneObjectKey(cleanKey)) continue;
    const delRes = await r2Fetch('DELETE', config, { objectKey: cleanKey });
    if (delRes.ok || delRes.status === 404) {
      liveKeys.delete(cleanKey);
      removedCount += 1;
    }
  }
  const baseDirResolved = path.resolve(imagesDir);
  const publicAistudioDir = path.resolve(process.cwd(), 'public/assets/aistudio');
  let uploadedCount = 0;

  for (const item of uploads) {
    if (item.fileName.includes('..') || item.fileName.includes('/') || item.fileName.includes('\\')) {
      throw new Error(`Refused unsafe file path for ${item.id}`);
    }
    const primaryFile = path.resolve(baseDirResolved, item.fileName);
    const secondaryFile = path.resolve(publicAistudioDir, item.fileName);
    if (
      !primaryFile.startsWith(baseDirResolved + path.sep) ||
      !secondaryFile.startsWith(publicAistudioDir + path.sep)
    ) {
      throw new Error(`Refused unsafe file path for ${item.id}`);
    }
    let bytes: Buffer | null = null;
    try {
      bytes = await fs.readFile(primaryFile);
    } catch {
      try {
        bytes = await fs.readFile(secondaryFile);
      } catch {
        // Already migrated to R2 and removed locally
        if (liveKeys.has(item.r2ObjectKey)) {
          continue;
        }
        throw new Error(`Missing local scene file ${item.fileName} for ${item.id}`);
      }
    }
    const contentType = item.fileName.endsWith('.png')
      ? 'image/png'
      : item.fileName.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';

    const putRes = await r2Fetch('PUT', config, {
      objectKey: item.r2ObjectKey,
      body: bytes,
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    });

    if (!putRes.ok) {
      return {
        ok: false,
        uploadedCount,
        removedCount,
        totalLocalCount: uploads.length,
        manifestKeys: [...liveKeys].sort(),
        publicCdnSampleUrl: null,
        publicCdnReachable: false,
        error: `Failed uploading ${item.r2ObjectKey} (HTTP ${putRes.status}). Check that the R2 API token has Object Read & Write permission.`,
      };
    }

    liveKeys.add(item.r2ObjectKey);
    uploadedCount += 1;
  }

  const sortedKeys = [...liveKeys].sort();
  const manifestBody = JSON.stringify(
    {
      updatedAt: new Date().toISOString(),
      total: sortedKeys.length,
      keys: sortedKeys,
    },
    null,
    2
  );

  const manifestPut = await r2Fetch('PUT', config, {
    objectKey: R2_MANIFEST_KEY,
    body: manifestBody,
    contentType: 'application/json',
    cacheControl: 'no-cache',
  });

  if (!manifestPut.ok) {
    return {
      ok: false,
      uploadedCount,
      removedCount,
      totalLocalCount: uploads.length,
      manifestKeys: sortedKeys,
      publicCdnSampleUrl: null,
      publicCdnReachable: false,
      error: `Uploaded images, but failed writing ${R2_MANIFEST_KEY} (HTTP ${manifestPut.status}).`,
    };
  }

  // Verify the first uploaded scene is reachable on the public R2 CDN URL
  const rawCdn = (process.env.VITE_R2_CDN_URL || '').trim();
  const cdnBase = (/^https:\/\/[a-z0-9.-]+/i.test(rawCdn) ? rawCdn : R2_CDN_BASE_URL).replace(/\/+$/, '');
  const sampleKey = uploads[0]?.r2ObjectKey ?? sortedKeys[0] ?? null;
  const publicCdnSampleUrl = sampleKey ? `${cdnBase}/${sampleKey}` : null;
  let publicCdnReachable = false;
  if (publicCdnSampleUrl) {
    try {
      const head = await fetch(publicCdnSampleUrl, { method: 'HEAD' });
      publicCdnReachable = head.ok;
    } catch {
      publicCdnReachable = false;
    }
  }

  return {
    ok: true,
    uploadedCount,
    removedCount,
    totalLocalCount: uploads.length,
    manifestKeys: sortedKeys,
    publicCdnSampleUrl,
    publicCdnReachable,
  };
}

export async function fetchR2SceneObjectServer(
  config: R2ServerConfig,
  objectKey: string
): Promise<{ ok: boolean; status: number; body?: Buffer; contentType?: string }> {
  if (!isAllowlistedSceneObjectKey(objectKey)) {
    return { ok: false, status: 404 };
  }
  const res = await r2Fetch('GET', config, { objectKey });
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const arrBuf = await res.arrayBuffer();
  return {
    ok: true,
    status: 200,
    body: Buffer.from(arrBuf),
    contentType: res.headers.get('content-type') || 'image/jpeg',
  };
}

function unescapeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export interface R2ListedObject {
  key: string;
  size: number;
  lastModified?: string;
}

export async function listR2ObjectsServer(
  config: R2ServerConfig,
  prefix = ''
): Promise<{ ok: boolean; objects: R2ListedObject[]; status: number; error?: string }> {
  const cleanPrefix = prefix.replace(/^\/+/, '');
  const objects: R2ListedObject[] = [];
  let continuationToken: string | undefined;

  for (let page = 0; page < 20; page += 1) {
    const query: Record<string, string> = {
      'list-type': '2',
      'max-keys': '500',
    };
    if (cleanPrefix) query.prefix = cleanPrefix;
    if (continuationToken) query['continuation-token'] = continuationToken;

    const res = await r2Fetch('GET', config, { query });
    if (!res.ok) {
      return {
        ok: false,
        objects: [],
        status: res.status,
        error: `Cloudflare R2 list failed with HTTP ${res.status}.`,
      };
    }

    const xml = await res.text();
    const contentRe = /<Contents>([\s\S]*?)<\/Contents>/g;
    let match: RegExpExecArray | null;
    while ((match = contentRe.exec(xml)) !== null) {
      const block = match[1];
      const keyMatch = /<Key>([\s\S]*?)<\/Key>/.exec(block);
      const sizeMatch = /<Size>(\d+)<\/Size>/.exec(block);
      const modMatch = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(block);
      if (keyMatch) {
        objects.push({
          key: unescapeXmlEntities(keyMatch[1]),
          size: sizeMatch ? Number(sizeMatch[1]) : 0,
          lastModified: modMatch ? unescapeXmlEntities(modMatch[1]) : undefined,
        });
      }
    }

    const isTruncated = /<IsTruncated>true<\/IsTruncated>/i.test(xml);
    const nextTokenMatch = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml);
    if (isTruncated && nextTokenMatch) {
      continuationToken = unescapeXmlEntities(nextTokenMatch[1]);
    } else {
      break;
    }
  }

  return { ok: true, objects, status: 200 };
}

export async function renameR2SceneObjectServer(
  config: R2ServerConfig,
  sourceKey: string,
  targetKey: string,
  deleteSource = true
): Promise<{ ok: boolean; status: number; error?: string }> {
  const cleanSource = sourceKey.trim().replace(/^\/+/, '');
  const cleanTarget = targetKey.trim().replace(/^\/+/, '');

  if (!isAllowlistedSceneObjectKey(cleanTarget)) {
    return { ok: false, status: 400, error: `Target key is not allowlisted: ${cleanTarget}` };
  }
  if (cleanSource.includes('..') || !/^(scenes\/)?(shiori|kuroha|hina)\//i.test(cleanSource)) {
    return { ok: false, status: 400, error: `Invalid source key: ${cleanSource}` };
  }

  const getRes = await r2Fetch('GET', config, { objectKey: cleanSource });
  if (!getRes.ok) {
    return {
      ok: false,
      status: getRes.status,
      error: `Failed reading ${cleanSource} (HTTP ${getRes.status}).`,
    };
  }
  const bytes = Buffer.from(await getRes.arrayBuffer());
  const contentType =
    getRes.headers.get('content-type') ||
    (cleanTarget.endsWith('.png')
      ? 'image/png'
      : cleanTarget.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg');

  const putRes = await r2Fetch('PUT', config, {
    objectKey: cleanTarget,
    body: bytes,
    contentType,
    cacheControl: 'public, max-age=31536000, immutable',
  });
  if (!putRes.ok) {
    return {
      ok: false,
      status: putRes.status,
      error: `Failed writing ${cleanTarget} (HTTP ${putRes.status}).`,
    };
  }

  if (deleteSource && cleanSource !== cleanTarget) {
    await r2Fetch('DELETE', config, { objectKey: cleanSource });
  }

  return { ok: true, status: 200 };
}

export async function rebuildR2ManifestFromBucketServer(
  config: R2ServerConfig
): Promise<{ ok: boolean; keys: string[]; status: number; error?: string }> {
  const listed = await listR2ObjectsServer(config, 'scenes/');
  if (!listed.ok) {
    return { ok: false, keys: [], status: listed.status, error: listed.error };
  }
  const allowlistedKeys = listed.objects
    .map((o) => o.key)
    .filter((k) => isAllowlistedSceneObjectKey(k))
    .sort();

  const manifestBody = JSON.stringify(
    {
      updatedAt: new Date().toISOString(),
      total: allowlistedKeys.length,
      keys: allowlistedKeys,
    },
    null,
    2
  );

  const putRes = await r2Fetch('PUT', config, {
    objectKey: R2_MANIFEST_KEY,
    body: manifestBody,
    contentType: 'application/json',
    cacheControl: 'no-cache',
  });
  if (!putRes.ok) {
    return {
      ok: false,
      keys: allowlistedKeys,
      status: putRes.status,
      error: `Failed updating ${R2_MANIFEST_KEY} (HTTP ${putRes.status}).`,
    };
  }

  return { ok: true, keys: allowlistedKeys, status: 200 };
}

export async function uploadLocalChibisToR2(
  config: R2ServerConfig,
  imagesDir = path.resolve(process.cwd(), 'src/assets/images')
): Promise<{
  ok: boolean;
  uploadedCount: number;
  keys: string[];
  error?: string;
}> {
  const baseDirResolved = path.resolve(imagesDir);
  const uploadedKeys: string[] = [];
  let uploadedCount = 0;

  for (const fileName of ALLOWLISTED_CHIBI_FILENAMES) {
    const filePath = path.resolve(baseDirResolved, fileName);
    if (!filePath.startsWith(baseDirResolved + path.sep)) {
      throw new Error(`Refused unsafe chibi path for ${fileName}`);
    }
    const bytes = await fs.readFile(filePath);
    const objectKey = `chibis/${fileName}`;
    const putRes = await r2Fetch('PUT', config, {
      objectKey,
      body: bytes,
      contentType: 'image/png',
      cacheControl: 'public, max-age=31536000, immutable',
    });
    if (!putRes.ok) {
      return {
        ok: false,
        uploadedCount,
        keys: uploadedKeys,
        error: `Failed uploading ${objectKey} (HTTP ${putRes.status}).`,
      };
    }
    uploadedKeys.push(objectKey);
    uploadedCount += 1;
  }

  return { ok: true, uploadedCount, keys: uploadedKeys };
}


