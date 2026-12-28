/**
 * Server-side Triple Japanese Anime / Vocaloid-Style TTS Engine for Kurogane Kanji.
 *
 * 1. Priority #1 — Local VoiSona Talk REST API (127.0.0.1:32766, e.g. licensed `Ui` / 雨衣):
 *    - Lossless raw `.wav` synthesis backed by permanent `.kurogane-tts-cache/voisona-ui/` disk cache.
 *    - Serves pre-baked/cached `Ui` `.wav` clips at 0ms even when VoiSona Talk Editor is closed!
 *    - Supports 9+ user-editable Mood Presets persisted in `.kurogane-voisona-presets.json`.
 *    - Enforces official VoiSona Talk Japanese prosody & TSML XML input sanitization.
 * 2. Priority #2 — Local VOICEVOX (127.0.0.1:50021) / AivisSpeech (127.0.0.1:10101) Bridge.
 * 3. Priority #3 — Zero-Install Free Neural Seiyuu Synthesizer (@andresaya/edge-tts, ja-JP-NanamiNeural).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_KANJI } from '../data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import {
  type AiriVoiceEmotion,
  getPrimarySpokenJapaneseReading,
  resolveVoicevoxStyleForEmotion,
} from '../engine/airiVoiceDirector';
import {
  JP_NEURAL_PRESETS,
  type JpNeuralPresetId,
  type JpVoiceEngineMode,
  type JpVoiceServerStatus,
  rankVoicevoxSpeakers,
  type VoicevoxSpeakerOption,
} from '../engine/jpVoiceCatalog';
import {
  buildStyleWeightsArray,
  createDefaultVoiSonaPresetStore,
  inferVoiSonaSpeechKind,
  normalizeVoiSonaPresetStore,
  sanitizeTextForVoiSonaTalk,
  sanitizeVoiSonaPreset,
  VOISONA_STYLE_KEYS,
  type VoiSonaPresetDefinition,
  type VoiSonaPresetStoreData,
  type VoiSonaSpeechKind,
} from '../engine/voisonaPresets';

export interface CachedAudioClip {
  buffer: Buffer;
  contentType: 'audio/mpeg' | 'audio/wav';
  engine: 'voisona' | 'neural' | 'voicevox';
  voiceLabel: string;
  presetId?: string;
}

interface VoicevoxProbeState {
  checkedAt: number;
  available: boolean;
  engineLabel?: 'VOICEVOX' | 'AivisSpeech';
  baseUrl?: string;
  speakers: VoicevoxSpeakerOption[];
  recommendedId: number | null;
}

export interface VoiSonaProbeState {
  checkedAt: number;
  configured: boolean;
  available: boolean;
  baseUrl?: string;
  voiceName?: string;
  voiceVersion?: string;
  displayName?: string;
  styleNames: string[];
}

interface VoiSonaEnvConfig {
  enabled: boolean;
  configured: boolean;
  baseUrl: string;
  user: string;
  pass: string;
  preferredVoiceName: string;
  preferredVoiceVersion: string;
}

const MAX_MEM_CACHE = 420;
const PROBE_TTL_MS = 20_000;
const VOISONA_POSITIVE_PROBE_TTL_MS = 30_000;
const VOISONA_NEGATIVE_PROBE_TTL_MS = 3_000;
const VOISONA_DEFAULT_VOICE_NAME = 'ui_ja_JP';
const VOISONA_DEFAULT_VOICE_VERSION = '2.0.0';
const VOISONA_DEFAULT_DISPLAY_NAME = '雨衣 (Ui)';

const SINGLE_KANJI_RE = /^[\u4e00-\u9faf\u3400-\u4dbf]$/;
const SPECIAL_SYMBOL_READINGS: Record<string, string> = {
  '々': 'くりかえし',
  '〆': 'しめ',
  'ヶ': 'か',
};

interface KanjiSpokenIndex {
  singleKanjiToKana: Map<string, string>;
  kanaToSingleKanji: Map<string, string[]>;
  wordToKana: Map<string, string>;
  kanaToWords: Map<string, string[]>;
}

let cachedKanjiSpokenIndex: KanjiSpokenIndex | null = null;

function getKanjiSpokenIndex(): KanjiSpokenIndex {
  if (cachedKanjiSpokenIndex) return cachedKanjiSpokenIndex;
  const singleKanjiToKana = new Map<string, string>();
  const kanaToSingleKanji = new Map<string, string[]>();
  const wordToKana = new Map<string, string>();
  const kanaToWords = new Map<string, string[]>();

  const pushReverse = (map: Map<string, string[]>, kana: string, surface: string) => {
    const arr = map.get(kana);
    if (!arr) map.set(kana, [surface]);
    else if (!arr.includes(surface) && arr.length < 4) arr.push(surface);
  };

  for (const k of ALL_KANJI) {
    const reading = getPrimarySpokenJapaneseReading(k).trim();
    if (reading) {
      singleKanjiToKana.set(k.char, reading);
      pushReverse(kanaToSingleKanji, reading, k.char);
    }
    for (const ex of k.examples ?? []) {
      const w = ex.word?.trim();
      const r = ex.reading?.trim();
      if (w && r) {
        if (!wordToKana.has(w)) wordToKana.set(w, r);
        pushReverse(kanaToWords, r, w);
      }
    }
  }
  for (const entry of ALL_LEXICON_ENTRIES) {
    const w = entry.word?.trim();
    const r = entry.reading?.trim();
    if (w && r) {
      if (!wordToKana.has(w)) wordToKana.set(w, r);
      pushReverse(kanaToWords, r, w);
    }
  }

  cachedKanjiSpokenIndex = { singleKanjiToKana, kanaToSingleKanji, wordToKana, kanaToWords };
  return cachedKanjiSpokenIndex;
}

/**
 * Resolves bare single kanji (including bound/rare Joyo kanji that VoiSona Talk's built-in
 * morphological analyzer rejects with `state: "failed"`), special symbols (`々`/`〆`), and
 * fallback kana readings so 100% of Kurogane's 2,227 kanji, 13,651 words, and pasted
 * Field Archive entries synthesize cleanly via VoiSona Talk `Ui` without ever falling back
 * to older TTS engines.
 */
export function resolveVoiSonaSpeakableText(
  sanitizedText: string,
  kind: VoiSonaSpeechKind
): { primaryText: string; fallbackKanaText: string | null; strippedSymbolText: string | null } {
  const trimmed = sanitizedText.trim();
  if (!trimmed) return { primaryText: '', fallbackKanaText: null, strippedSymbolText: null };

  const idx = getKanjiSpokenIndex();

  if (SPECIAL_SYMBOL_READINGS[trimmed]) {
    return {
      primaryText: SPECIAL_SYMBOL_READINGS[trimmed],
      fallbackKanaText: null,
      strippedSymbolText: null,
    };
  }

  // Single bare kanji in isolated_vocab mode: resolve primary text directly to Kurogane's canonical
  // Japanese kana reading (safe for bound kanji + Wave A), while keeping the bare kanji surface as
  // an alternate cache-lookup candidate so pre-baked kanji WAVs (e.g. `水.wav`) still hit at 0ms!
  if (kind === 'isolated_vocab' && SINGLE_KANJI_RE.test(trimmed)) {
    const canonical = idx.singleKanjiToKana.get(trimmed);
    if (canonical) {
      return { primaryText: canonical, fallbackKanaText: null, strippedSymbolText: trimmed };
    }
  }

  // Sentence opening with bare single kanji + 。読み方は、... (e.g. `曖。読み方は、あい。`):
  // prepare a guaranteed-safe fallback using the announced kana reading directly!
  const readingIntroMatch = trimmed.match(/^([\u4e00-\u9faf\u3400-\u4dbf])。読み方は、([\u3040-\u30ffー]+)。?$/);
  if (readingIntroMatch) {
    const [, bareKanji, announcedKana] = readingIntroMatch;
    const resolvedKanjiKana = idx.singleKanjiToKana.get(bareKanji) || announcedKana;
    return {
      primaryText: trimmed,
      fallbackKanaText: `${resolvedKanjiKana}。読み方は、${announcedKana}。`,
      strippedSymbolText: `${announcedKana}。`,
    };
  }

  // Multi-char isolated vocab: preserve kanji surface first for natural pitch accent,
  // and prepare a verified kana fallback from the lexicon/kanji catalog if VoiSona rejects it.
  if (kind === 'isolated_vocab') {
    const lexReading = idx.wordToKana.get(trimmed);
    if (lexReading && lexReading !== trimmed) {
      return {
        primaryText: trimmed,
        fallbackKanaText: lexReading,
        strippedSymbolText: null,
      };
    }
  }

  // Longest-match lexicon word replacement first, then per-kanji reading replacement
  // so compound words like 読み方 / 物価高 / 推し活 stay natural instead of shattering char-by-char!
  let replacedAny = false;
  let kanaResolved = '';
  let pos = 0;
  while (pos < trimmed.length) {
    let matchedWord = false;
    const maxLen = Math.min(6, trimmed.length - pos);
    for (let len = maxLen; len >= 2; len--) {
      const slice = trimmed.slice(pos, pos + len);
      const wordRead = idx.wordToKana.get(slice);
      if (wordRead && wordRead !== slice) {
        kanaResolved += wordRead;
        pos += len;
        replacedAny = true;
        matchedWord = true;
        break;
      }
    }
    if (matchedWord) continue;

    const ch = trimmed[pos];
    if (SPECIAL_SYMBOL_READINGS[ch]) {
      kanaResolved += SPECIAL_SYMBOL_READINGS[ch];
      replacedAny = true;
    } else if (SINGLE_KANJI_RE.test(ch)) {
      const kRead = idx.singleKanjiToKana.get(ch);
      if (kRead) {
        kanaResolved += kRead;
        replacedAny = true;
      } else {
        kanaResolved += ch;
      }
    } else {
      kanaResolved += ch;
    }
    pos += 1;
  }

  // Symbol-stripped clean fallback (removes pasted social/news symbols like ・ / ～ / () / # / @ / emojis
  // that VoiSona Talk ja_JP analyzer can reject with HTTP 400 or state="failed")
  const stripForVoiSona = (input: string): string =>
    sanitizeTextForVoiSonaTalk(
      input
        .replace(/[～〜]/g, 'ー')
        .replace(/[・／/（）()［］\[\]｛｝{}＿_#@★☆♪♫※→←↑↓⇒⇔◆◇■□●○▲△▼▽]/g, kind === 'sentence' ? '、' : '')
        .replace(/[^\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf0-9０-９A-Za-z、。？！ー…]/g, ''),
      kind
    );

  const fallbackKanaClean = replacedAny && kanaResolved !== trimmed ? stripForVoiSona(kanaResolved) : null;
  const strippedPrimary = stripForVoiSona(trimmed);
  const strippedSymbolText =
    strippedPrimary && strippedPrimary !== trimmed && strippedPrimary !== fallbackKanaClean
      ? strippedPrimary
      : null;

  return {
    primaryText: trimmed,
    fallbackKanaText: fallbackKanaClean && fallbackKanaClean !== trimmed ? fallbackKanaClean : null,
    strippedSymbolText,
  };
}

/**
 * Deterministic cache key shared between live `JpTtsServerEngine` and `scripts/bakeVoiSonaUi.ts`
 * so any batch-baked lossless `.wav` clip is immediately a 0ms cache HIT in Kurogane.
 */
export function buildVoiSonaWavCacheKey(params: {
  voiceName: string;
  voiceVersion: string;
  sanitizedText: string;
  speed: number;
  intonation: number;
  pitch: number;
  alp: number;
  huskiness: number;
  volume: number;
  styleWeights: readonly number[];
}): string {
  const parts = [
    'voisona_v1',
    params.voiceName,
    params.voiceVersion,
    params.speed.toFixed(2),
    params.intonation.toFixed(2),
    params.pitch.toFixed(1),
    params.alp.toFixed(2),
    params.huskiness.toFixed(2),
    params.volume.toFixed(2),
    params.styleWeights.map((w) => w.toFixed(3)).join(','),
    params.sanitizedText,
  ];
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32);
}

export class JpTtsServerEngine {
  private readonly cacheDir: string;
  private readonly voisonaCacheDir: string;
  private readonly voisonaPresetsPath: string;
  private readonly memCache = new Map<string, CachedAudioClip>();
  private readonly inflightVoiSona = new Map<string, Promise<CachedAudioClip>>();
  /** Serializes live VoiSona Talk REST calls so rapid clicks never hit HTTP 409 queue limits. */
  private voisonaTaskChain: Promise<void> = Promise.resolve();
  private probeCache: VoicevoxProbeState | null = null;
  private voisonaProbeCache: VoiSonaProbeState | null = null;
  private voisonaPresetsCache: VoiSonaPresetStoreData | null = null;
  private voisonaCacheCountSnapshot = { checkedAt: 0, count: 0 };

  constructor(cacheDir: string, voisonaPresetsPath?: string) {
    this.cacheDir = cacheDir;
    this.voisonaCacheDir = path.join(cacheDir, 'voisona-ui');
    this.voisonaPresetsPath =
      voisonaPresetsPath ?? path.resolve(path.dirname(cacheDir), '.kurogane-voisona-presets.json');
  }

  private ensureDir(dir: string): void {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    } catch {
      // Non-fatal: in-memory cache still works
    }
  }

  getVoiSonaCacheDir(): string {
    return this.voisonaCacheDir;
  }

  getVoiSonaEnvConfig(): VoiSonaEnvConfig {
    const enabledRaw = (process.env.VOISONA_ENABLED ?? '').trim().toLowerCase();
    const enabled = enabledRaw === '1' || enabledRaw === 'true' || enabledRaw === 'yes';
    const rawUrl = (process.env.VOISONA_BASE_URL ?? 'http://localhost:32766').trim();
    const safeUrl = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(rawUrl)
      ? rawUrl.replace(/\/+$/, '')
      : 'http://localhost:32766';
    const user = (process.env.VOISONA_USER ?? '').trim();
    const pass = (process.env.VOISONA_PASS ?? '').trim();
    const preferredVoiceName = (process.env.VOISONA_VOICE_NAME ?? '').trim();
    const preferredVoiceVersion = (process.env.VOISONA_VOICE_VERSION ?? '').trim();
    const configured = enabled && Boolean(user) && Boolean(pass);
    return {
      enabled,
      configured,
      baseUrl: safeUrl,
      user,
      pass,
      preferredVoiceName,
      preferredVoiceVersion,
    };
  }

  private buildVoiSonaAuthHeader(cfg: VoiSonaEnvConfig): string {
    return `Basic ${Buffer.from(`${cfg.user}:${cfg.pass}`).toString('base64')}`;
  }

  getVoiSonaPresetStore(): VoiSonaPresetStoreData {
    if (this.voisonaPresetsCache) return this.voisonaPresetsCache;
    try {
      if (fs.existsSync(this.voisonaPresetsPath)) {
        const raw = fs.readFileSync(this.voisonaPresetsPath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<VoiSonaPresetStoreData>;
        this.voisonaPresetsCache = normalizeVoiSonaPresetStore(parsed);
        return this.voisonaPresetsCache;
      }
    } catch {
      // Fall back to clean defaults if preset file is malformed
    }
    this.voisonaPresetsCache = createDefaultVoiSonaPresetStore();
    return this.voisonaPresetsCache;
  }

  saveVoiSonaPresetStore(raw: Partial<VoiSonaPresetStoreData>): VoiSonaPresetStoreData {
    const normalized = normalizeVoiSonaPresetStore(raw);
    this.voisonaPresetsCache = normalized;
    try {
      fs.writeFileSync(
        this.voisonaPresetsPath,
        `${JSON.stringify(normalized, null, 2)}\n`,
        'utf8'
      );
    } catch {
      // Non-fatal: still active in memory
    }
    return normalized;
  }

  resetVoiSonaPresetStore(): VoiSonaPresetStoreData {
    const fresh = createDefaultVoiSonaPresetStore();
    return this.saveVoiSonaPresetStore(fresh);
  }

  private countVoiSonaCachedFiles(): number {
    const now = Date.now();
    if (now - this.voisonaCacheCountSnapshot.checkedAt < 10_000) {
      return this.voisonaCacheCountSnapshot.count;
    }
    try {
      if (!fs.existsSync(this.voisonaCacheDir)) {
        this.voisonaCacheCountSnapshot = { checkedAt: now, count: 0 };
        return 0;
      }
      const files = fs.readdirSync(this.voisonaCacheDir);
      const count = files.filter((f) => f.endsWith('.wav') && !f.includes('.tmp.')).length;
      this.voisonaCacheCountSnapshot = { checkedAt: now, count };
      return count;
    } catch {
      return this.voisonaCacheCountSnapshot.count;
    }
  }

  async probeVoiSona(forceRefresh = false): Promise<VoiSonaProbeState> {
    const cfg = this.getVoiSonaEnvConfig();
    const now = Date.now();
    if (!cfg.configured) {
      this.voisonaProbeCache = {
        checkedAt: now,
        configured: false,
        available: false,
        styleNames: [...VOISONA_STYLE_KEYS],
      };
      return this.voisonaProbeCache;
    }

    const ttl = this.voisonaProbeCache?.available
      ? VOISONA_POSITIVE_PROBE_TTL_MS
      : VOISONA_NEGATIVE_PROBE_TTL_MS;
    if (
      !forceRefresh &&
      this.voisonaProbeCache &&
      now - this.voisonaProbeCache.checkedAt < ttl
    ) {
      return this.voisonaProbeCache;
    }

    const auth = this.buildVoiSonaAuthHeader(cfg);
    try {
      const res = await fetch(`${cfg.baseUrl}/api/talk/v1/voices`, {
        method: 'GET',
        headers: { Authorization: auth },
        signal: AbortSignal.timeout(3500),
      });
      if (!res.ok) {
        throw new Error(`VoiSona /voices HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        items?: Array<{
          voice_name?: string;
          voice_version?: string;
          display_names?: Array<{ language?: string; name?: string }>;
          languages?: string[];
        }>;
      };
      const items = Array.isArray(json.items) ? json.items : [];
      if (items.length === 0) {
        throw new Error('No voices installed in VoiSona Talk');
      }

      const chosen =
        (cfg.preferredVoiceName
          ? items.find((v) => v.voice_name === cfg.preferredVoiceName)
          : undefined) ??
        items.find((v) => /ui/i.test(v.voice_name ?? '')) ??
        items[0];

      const voiceName = chosen.voice_name || VOISONA_DEFAULT_VOICE_NAME;
      const voiceVersion =
        cfg.preferredVoiceVersion || chosen.voice_version || VOISONA_DEFAULT_VOICE_VERSION;

      let styleNames: string[] = [...VOISONA_STYLE_KEYS];
      let displayNames = chosen.display_names ?? [];

      try {
        const detailRes = await fetch(
          `${cfg.baseUrl}/api/talk/v1/voices/${encodeURIComponent(voiceName)}/${encodeURIComponent(voiceVersion)}`,
          {
            method: 'GET',
            headers: { Authorization: auth },
            signal: AbortSignal.timeout(1500),
          }
        );
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as {
            style_names?: string[];
            display_names?: Array<{ language?: string; name?: string }>;
          };
          if (Array.isArray(detail.style_names) && detail.style_names.length > 0) {
            styleNames = detail.style_names;
          }
          if (Array.isArray(detail.display_names) && detail.display_names.length > 0) {
            displayNames = detail.display_names;
          }
        }
      } catch {
        // Keep default style order if detail lookup fails
      }

      const jpName = displayNames.find((d) => d.language === 'ja_JP')?.name;
      const enName = displayNames.find((d) => d.language === 'en_US')?.name;
      const displayName =
        jpName && enName && jpName !== enName
          ? `${jpName} (${enName})`
          : jpName || enName || voiceName;

      this.voisonaProbeCache = {
        checkedAt: now,
        configured: true,
        available: true,
        baseUrl: cfg.baseUrl,
        voiceName,
        voiceVersion,
        displayName,
        styleNames,
      };
      return this.voisonaProbeCache;
    } catch {
      this.voisonaProbeCache = {
        checkedAt: now,
        configured: true,
        available: false,
        baseUrl: cfg.baseUrl,
        voiceName: cfg.preferredVoiceName || VOISONA_DEFAULT_VOICE_NAME,
        voiceVersion: cfg.preferredVoiceVersion || VOISONA_DEFAULT_VOICE_VERSION,
        displayName: VOISONA_DEFAULT_DISPLAY_NAME,
        styleNames: [...VOISONA_STYLE_KEYS],
      };
      return this.voisonaProbeCache;
    }
  }

  private getCandidateVoicevoxUrls(): Array<{
    url: string;
    label: 'VOICEVOX' | 'AivisSpeech';
  }> {
    const custom = process.env.VOICEVOX_URL?.trim();
    const list: Array<{ url: string; label: 'VOICEVOX' | 'AivisSpeech' }> = [];
    if (custom && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(custom)) {
      list.push({ url: custom.replace(/\/+$/, ''), label: 'VOICEVOX' });
    }
    list.push({ url: 'http://127.0.0.1:50021', label: 'VOICEVOX' });
    list.push({ url: 'http://127.0.0.1:10101', label: 'AivisSpeech' });
    return list;
  }

  async probeVoicevox(forceRefresh = false): Promise<VoicevoxProbeState> {
    const now = Date.now();
    if (!forceRefresh && this.probeCache && now - this.probeCache.checkedAt < PROBE_TTL_MS) {
      return this.probeCache;
    }

    for (const candidate of this.getCandidateVoicevoxUrls()) {
      try {
        const res = await fetch(`${candidate.url}/speakers`, {
          method: 'GET',
          signal: AbortSignal.timeout(700),
        });
        if (!res.ok) continue;
        const json = (await res.json()) as Array<{
          name?: string;
          styles?: Array<{ id?: number; name?: string }>;
        }>;
        if (!Array.isArray(json) || json.length === 0) continue;
        const ranked = rankVoicevoxSpeakers(json);
        if (ranked.length === 0) continue;

        this.probeCache = {
          checkedAt: now,
          available: true,
          engineLabel: candidate.label,
          baseUrl: candidate.url,
          speakers: ranked.slice(0, 60),
          recommendedId: ranked[0]?.id ?? null,
        };
        return this.probeCache;
      } catch {
        // Local VOICEVOX / AivisSpeech not running on this port — try next
      }
    }

    this.probeCache = {
      checkedAt: now,
      available: false,
      speakers: [],
      recommendedId: null,
    };
    return this.probeCache;
  }

  async getStatus(forceRefresh = false): Promise<JpVoiceServerStatus> {
    const [vs, vv] = await Promise.all([
      this.probeVoiSona(forceRefresh),
      this.probeVoicevox(forceRefresh),
    ]);
    const presetStore = this.getVoiSonaPresetStore();
    return {
      voisonaConfigured: vs.configured,
      voisonaAvailable: vs.available,
      voisonaBaseUrl: vs.baseUrl,
      voisonaVoiceName: vs.voiceName,
      voisonaVoiceVersion: vs.voiceVersion,
      voisonaDisplayName: vs.displayName,
      voisonaStyleNames: vs.styleNames,
      voisonaPresetCount: Object.keys(presetStore.presets).length,
      voisonaCacheCount: this.countVoiSonaCachedFiles(),
      neuralAvailable: true,
      voicevoxAvailable: vv.available,
      voicevoxEngineLabel: vv.engineLabel,
      voicevoxBaseUrl: vv.baseUrl,
      voicevoxSpeakers: vv.speakers,
      recommendedVoicevoxId: vv.recommendedId,
      cacheEntries: this.memCache.size,
    };
  }

  private buildCacheKey(parts: string[]): string {
    return crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32);
  }

  private readCacheFromDir(
    dir: string,
    key: string,
    ext: 'mp3' | 'wav',
    engine: 'voisona' | 'neural' | 'voicevox',
    voiceLabel: string,
    presetId?: string
  ): CachedAudioClip | null {
    const memKey = `${engine}:${key}`;
    const mem = this.memCache.get(memKey);
    if (mem) return mem;

    try {
      const filePath = path.join(dir, `${key}.${ext}`);
      if (fs.existsSync(filePath)) {
        const buffer = fs.readFileSync(filePath);
        if (buffer.length > 64) {
          const clip: CachedAudioClip = {
            buffer,
            contentType: ext === 'wav' ? 'audio/wav' : 'audio/mpeg',
            engine,
            voiceLabel,
            presetId,
          };
          this.setMemCache(memKey, clip);
          return clip;
        }
      }
    } catch {
      // Ignore disk cache read errors
    }
    return null;
  }

  private setMemCache(key: string, clip: CachedAudioClip): void {
    if (this.memCache.size >= MAX_MEM_CACHE) {
      const oldest = this.memCache.keys().next().value;
      if (oldest) this.memCache.delete(oldest);
    }
    this.memCache.set(key, clip);
  }

  private writeCacheToDir(
    dir: string,
    key: string,
    ext: 'mp3' | 'wav',
    clip: CachedAudioClip
  ): void {
    this.setMemCache(`${clip.engine}:${key}`, clip);
    try {
      this.ensureDir(dir);
      const filePath = path.join(dir, `${key}.${ext}`);
      fs.writeFileSync(filePath, clip.buffer);
    } catch {
      // Non-fatal
    }
  }

  resolveVoiSonaPreset(params: {
    voisonaPresetId?: string;
    owner?: 'airi' | 'kanji';
    emotion: AiriVoiceEmotion;
    presetOverride?: Partial<VoiSonaPresetDefinition>;
  }): VoiSonaPresetDefinition {
    const store = this.getVoiSonaPresetStore();

    if (params.presetOverride && typeof params.presetOverride === 'object') {
      const fallbackId =
        params.presetOverride.id ||
        params.voisonaPresetId ||
        (params.owner === 'kanji' ? store.eventRouting.dictionary : store.eventRouting.idle_hint);
      return sanitizeVoiSonaPreset(params.presetOverride, fallbackId);
    }

    if (params.voisonaPresetId && params.voisonaPresetId in store.presets) {
      return store.presets[params.voisonaPresetId];
    }

    if (params.owner === 'kanji') {
      const dictId = store.eventRouting.dictionary;
      if (dictId && dictId in store.presets) return store.presets[dictId];
    }

    const mappedEventId =
      params.emotion === 'happy'
        ? store.eventRouting.correct
        : params.emotion === 'alert'
          ? store.eventRouting.crucible_alert
          : params.emotion === 'whisper'
            ? store.eventRouting.late_night
            : store.eventRouting.idle_hint;

    return (
      store.presets[mappedEventId] ??
      store.presets.default_deadpan ??
      Object.values(store.presets)[0]
    );
  }

  private enqueueVoiSonaTask<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.voisonaTaskChain.then(fn, fn);
    this.voisonaTaskChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async synthesizeVoiSonaDirect(params: {
    text: string;
    fallbackText?: string;
    preset: VoiSonaPresetDefinition;
    speedScale?: number;
    pitchOffset?: number;
    speechKind?: VoiSonaSpeechKind;
    owner?: 'airi' | 'kanji';
    skipCacheWrite?: boolean;
  }): Promise<{ clip: CachedAudioClip; cached: boolean; cachePath: string }> {
    const kind = inferVoiSonaSpeechKind(params.text, params.owner, params.speechKind);
    const sanitizedRaw = sanitizeTextForVoiSonaTalk(params.text, kind);
    const sanitizedCallerFallback = params.fallbackText
      ? sanitizeTextForVoiSonaTalk(params.fallbackText, kind)
      : '';
    if (!sanitizedRaw && !sanitizedCallerFallback) {
      throw new Error('Sanitized VoiSona text is empty');
    }

    const { primaryText, fallbackKanaText, strippedSymbolText } = resolveVoiSonaSpeakableText(
      sanitizedRaw || sanitizedCallerFallback,
      kind
    );

    // Build deduplicated VoiSona-first candidate chain so rare/non-Joyo kanji or pasted symbols
    // from Field Archive ALWAYS retry inside VoiSona Ui (never dropping to older TTS engines!).
    const candidates: string[] = [];
    const pushCandidate = (t: string | null | undefined) => {
      const clean = (t ?? '').trim();
      if (clean && !candidates.includes(clean)) candidates.push(clean);
    };
    pushCandidate(primaryText);
    pushCandidate(sanitizedCallerFallback);
    pushCandidate(fallbackKanaText);
    pushCandidate(strippedSymbolText);

    // Last-resort pure kana extraction if caller fallback wasn't pure kana
    const pureKanaOnly = sanitizeTextForVoiSonaTalk(
      (sanitizedCallerFallback || fallbackKanaText || primaryText).replace(
        /[^\u3040-\u30ffー、。？！…]/g,
        ''
      ),
      kind
    );
    pushCandidate(pureKanaOnly);

    // Pass 1: check permanent lossless WAV cache across ALL candidates BEFORE attempting live synthesis
    // or throwing offline. This guarantees that if a word's kana reading (e.g. `ちりょう`) or stripped
    // form is already pre-baked, VoiSona Ui serves it at 0ms even when VoiSona Talk Editor is closed!
    if (!params.skipCacheWrite) {
      const cfg = this.getVoiSonaEnvConfig();
      const probe = await this.probeVoiSona(false);
      const voiceName = probe.voiceName || cfg.preferredVoiceName || VOISONA_DEFAULT_VOICE_NAME;
      const voiceVersion =
        probe.voiceVersion || cfg.preferredVoiceVersion || VOISONA_DEFAULT_VOICE_VERSION;
      const displayName = probe.displayName || VOISONA_DEFAULT_DISPLAY_NAME;
      const styleNames = probe.styleNames.length > 0 ? probe.styleNames : [...VOISONA_STYLE_KEYS];
      const gp = params.preset.global_parameters;
      const styleWeights = buildStyleWeightsArray(params.preset.styles, styleNames);
      const voiceLabel = `VoiSona · ${displayName} · ${params.preset.label}`;
      const speedMult = typeof params.speedScale === 'number' ? params.speedScale : 1.0;
      const pitchTrim = typeof params.pitchOffset === 'number' ? params.pitchOffset : 0;

      const tryCacheLookup = (text: string, sMult: number, pTrim: number): { clip: CachedAudioClip; cachePath: string } | null => {
        const effSpeed = Math.max(0.2, Math.min(5.0, Number((gp.speed * sMult).toFixed(2))));
        const effPitch = Math.max(-600, Math.min(600, Number((gp.pitch + pTrim * 15).toFixed(1))));
        const cacheKey = buildVoiSonaWavCacheKey({
          voiceName,
          voiceVersion,
          sanitizedText: text,
          speed: effSpeed,
          intonation: gp.intonation,
          pitch: effPitch,
          alp: gp.alp,
          huskiness: gp.huskiness,
          volume: gp.volume,
          styleWeights,
        });
        const hit = this.readCacheFromDir(
          this.voisonaCacheDir,
          cacheKey,
          'wav',
          'voisona',
          voiceLabel,
          params.preset.id
        );
        return hit ? { clip: hit, cachePath: path.join(this.voisonaCacheDir, `${cacheKey}.wav`) } : null;
      };

      const cacheOnlyCandidates: string[] = [...candidates];
      if (kind === 'isolated_vocab') {
        const idx = getKanjiSpokenIndex();
        const revKanji = idx.kanaToSingleKanji.get(sanitizedRaw) ?? [];
        const revWords = idx.kanaToWords.get(sanitizedRaw) ?? [];
        for (const c of [...revKanji, ...revWords]) {
          if (c && !cacheOnlyCandidates.includes(c)) cacheOnlyCandidates.push(c);
        }
      }

      for (const cand of cacheOnlyCandidates) {
        const exactHit = tryCacheLookup(cand, speedMult, pitchTrim);
        if (exactHit) {
          return { clip: exactHit.clip, cached: true, cachePath: exactHit.cachePath };
        }
      }

      // If VoiSona Talk Editor is currently offline and the user nudged speed/pitch sliders,
      // check the canonical pre-baked (1.0x, 0 pitch) WAVs so we still serve genuine Ui audio!
      if (!probe.available && (Math.abs(speedMult - 1.0) > 0.001 || pitchTrim !== 0)) {
        for (const cand of cacheOnlyCandidates) {
          const baseHit = tryCacheLookup(cand, 1.0, 0);
          if (baseHit) {
            return { clip: baseHit.clip, cached: true, cachePath: baseHit.cachePath };
          }
        }
      }
    }

    let lastErr: unknown = null;
    for (let i = 0; i < candidates.length; i += 1) {
      try {
        return await this.synthesizeVoiSonaSanitized({
          ...params,
          sanitizedText: candidates[i],
        });
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTextSynthesisFailure =
          /VoiSona synthesis (failed|canceled)/i.test(msg) ||
          /VoiSona POST HTTP 400/i.test(msg) ||
          /VoiSona returned empty WAV/i.test(msg) ||
          /Sanitized VoiSona text is empty/i.test(msg);
        if (!isTextSynthesisFailure) {
          throw err;
        }
      }
    }
    throw lastErr ?? new Error('VoiSona synthesis failed for all candidates');
  }

  private async synthesizeVoiSonaSanitized(params: {
    sanitizedText: string;
    preset: VoiSonaPresetDefinition;
    speedScale?: number;
    pitchOffset?: number;
    skipCacheWrite?: boolean;
  }): Promise<{ clip: CachedAudioClip; cached: boolean; cachePath: string }> {
    const cfg = this.getVoiSonaEnvConfig();
    let probe = await this.probeVoiSona(false);
    const voiceName = probe.voiceName || cfg.preferredVoiceName || VOISONA_DEFAULT_VOICE_NAME;
    const voiceVersion =
      probe.voiceVersion || cfg.preferredVoiceVersion || VOISONA_DEFAULT_VOICE_VERSION;
    const displayName = probe.displayName || VOISONA_DEFAULT_DISPLAY_NAME;
    const styleNames = probe.styleNames.length > 0 ? probe.styleNames : [...VOISONA_STYLE_KEYS];
    const sanitizedText = params.sanitizedText;
    if (!sanitizedText) {
      throw new Error('Sanitized VoiSona text is empty');
    }

    const gp = params.preset.global_parameters;
    const speedMult = typeof params.speedScale === 'number' ? params.speedScale : 1.0;
    const pitchTrim = typeof params.pitchOffset === 'number' ? params.pitchOffset : 0;
    const effectiveSpeed = Math.max(
      0.2,
      Math.min(5.0, Number((gp.speed * speedMult).toFixed(2)))
    );
    const effectivePitch = Math.max(
      -600,
      Math.min(600, Number((gp.pitch + pitchTrim * 15).toFixed(1)))
    );
    const styleWeights = buildStyleWeightsArray(params.preset.styles, styleNames);

    const cacheKey = buildVoiSonaWavCacheKey({
      voiceName,
      voiceVersion,
      sanitizedText,
      speed: effectiveSpeed,
      intonation: gp.intonation,
      pitch: effectivePitch,
      alp: gp.alp,
      huskiness: gp.huskiness,
      volume: gp.volume,
      styleWeights,
    });
    const cachePath = path.join(this.voisonaCacheDir, `${cacheKey}.wav`);
    const voiceLabel = `VoiSona · ${displayName} · ${params.preset.label}`;

    // Always check permanent lossless disk cache FIRST (0ms even if VoiSona Editor is closed!)
    if (!params.skipCacheWrite) {
      const hit = this.readCacheFromDir(
        this.voisonaCacheDir,
        cacheKey,
        'wav',
        'voisona',
        voiceLabel,
        params.preset.id
      );
      if (hit) {
        return { clip: hit, cached: true, cachePath };
      }
    }

    // Before declaring VoiSona offline on a cache miss, do a fresh live probe if our negative
    // cache is >1.2s old (handles opening VoiSona Talk Editor after launching Kurogane or brief startup lag!)
    if (cfg.configured && !probe.available && Date.now() - probe.checkedAt >= 1200) {
      probe = await this.probeVoiSona(true);
    }

    if (!cfg.configured || !probe.available) {
      throw new Error('VoiSona Talk REST API is offline');
    }

    // Share one synthesis request if identical clip is already in-flight
    const existing = this.inflightVoiSona.get(cacheKey);
    if (existing) {
      const clip = await existing;
      return { clip, cached: false, cachePath };
    }

    const runSynthesis = (): Promise<CachedAudioClip> =>
      this.enqueueVoiSonaTask(async (): Promise<CachedAudioClip> => {
        // Re-check disk cache once it's our turn in the serial queue
        if (!params.skipCacheWrite) {
          const lateHit = this.readCacheFromDir(
            this.voisonaCacheDir,
            cacheKey,
            'wav',
            'voisona',
            voiceLabel,
            params.preset.id
          );
          if (lateHit) return lateHit;
        }

        this.ensureDir(this.voisonaCacheDir);
        const tmpPath = path.join(
          this.voisonaCacheDir,
          `${cacheKey}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}.wav`
        );
        const auth = this.buildVoiSonaAuthHeader(cfg);

        try {
          const payload = JSON.stringify({
            text: sanitizedText,
            language: 'ja_JP',
            voice_name: voiceName,
            voice_version: voiceVersion,
            destination: 'file',
            output_file_path: tmpPath,
            can_overwrite_file: true,
            force_enqueue: true,
            global_parameters: {
              speed: effectiveSpeed,
              intonation: gp.intonation,
              pitch: effectivePitch,
              alp: gp.alp,
              huskiness: gp.huskiness,
              volume: gp.volume,
              style_weights: styleWeights,
            },
          });

          let postRes: Response | null = null;
          const retryDelaysMs = [200, 420, 750];
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
            postRes = await fetch(`${cfg.baseUrl}/api/talk/v1/speech-syntheses`, {
              method: 'POST',
              headers: {
                Authorization: auth,
                'Content-Type': 'application/json',
              },
              body: payload,
              signal: AbortSignal.timeout(12_000),
            });
            if ((postRes.status === 409 || postRes.status === 503) && attempt < retryDelaysMs.length) {
              await new Promise((r) => setTimeout(r, retryDelaysMs[attempt]));
              continue;
            }
            break;
          }

          if (!postRes || !postRes.ok) {
            const errTxt = postRes ? await postRes.text().catch(() => '') : '';
            throw new Error(
              `VoiSona POST HTTP ${postRes?.status ?? 0}: ${errTxt.slice(0, 180)}`
            );
          }

          const postData = (await postRes.json()) as { uuid?: string };
          const uuid = postData.uuid;
          if (!uuid) {
            throw new Error('VoiSona synthesis missing uuid');
          }

          const deadline = Date.now() + 18_000;
          let succeeded = false;
          while (Date.now() < deadline) {
            await new Promise((r) => setTimeout(r, 80));
            const pollRes = await fetch(
              `${cfg.baseUrl}/api/talk/v1/speech-syntheses/${encodeURIComponent(uuid)}`,
              {
                method: 'GET',
                headers: { Authorization: auth },
                signal: AbortSignal.timeout(4000),
              }
            );
            if (!pollRes.ok) {
              throw new Error(`VoiSona poll HTTP ${pollRes.status}`);
            }
            const stateObj = (await pollRes.json()) as { state?: string };
            if (stateObj.state === 'succeeded') {
              succeeded = true;
              break;
            }
            if (stateObj.state === 'failed' || stateObj.state === 'canceled') {
              throw new Error(`VoiSona synthesis ${stateObj.state}`);
            }
          }

          if (!succeeded || !fs.existsSync(tmpPath)) {
            throw new Error('VoiSona synthesis timed out or produced no WAV file');
          }

          const buffer = fs.readFileSync(tmpPath);
          if (buffer.length < 128) {
            throw new Error('VoiSona returned empty WAV file');
          }

          if (!params.skipCacheWrite) {
            try {
              fs.renameSync(tmpPath, cachePath);
              this.voisonaCacheCountSnapshot.checkedAt = 0;
            } catch {
              // If another worker already wrote cachePath, remove our tmp copy cleanly
              fs.rmSync(tmpPath, { force: true });
            }
          } else {
            fs.rmSync(tmpPath, { force: true });
          }

          const clip: CachedAudioClip = {
            buffer,
            contentType: 'audio/wav',
            engine: 'voisona',
            voiceLabel,
            presetId: params.preset.id,
          };
          if (!params.skipCacheWrite) {
            this.setMemCache(`voisona:${cacheKey}`, clip);
          }
          return clip;
        } catch (err) {
          try {
            if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true });
          } catch {
            // Ignore cleanup errors
          }
          throw err;
        }
      });

    const promise = runSynthesis();
    this.inflightVoiSona.set(cacheKey, promise);
    try {
      const clip = await promise;
      return { clip, cached: false, cachePath };
    } finally {
      this.inflightVoiSona.delete(cacheKey);
    }
  }

  private async synthesizeVoicevox(params: {
    baseUrl: string;
    speakerId: number;
    voiceLabel: string;
    text: string;
    speedScale: number;
    pitchOffset: number;
    emotion: AiriVoiceEmotion;
  }): Promise<CachedAudioClip> {
    const qUrl = `${params.baseUrl}/audio_query?text=${encodeURIComponent(params.text)}&speaker=${params.speakerId}`;
    const qRes = await fetch(qUrl, {
      method: 'POST',
      signal: AbortSignal.timeout(4500),
    });
    if (!qRes.ok) {
      throw new Error(`VOICEVOX audio_query HTTP ${qRes.status}`);
    }
    const query = (await qRes.json()) as Record<string, unknown>;
    const emotionSpeedMult =
      params.emotion === 'alert' ? 1.03 : params.emotion === 'whisper' ? 0.96 : 1.0;
    query.speedScale = Math.max(0.7, Math.min(1.35, params.speedScale * emotionSpeedMult));
    query.pitchScale = Math.max(-0.12, Math.min(0.15, params.pitchOffset * 0.015));
    query.intonationScale =
      params.emotion === 'happy' ? 1.12 : params.emotion === 'whisper' ? 0.96 : 1.05;
    query.volumeScale = params.emotion === 'whisper' ? 0.95 : 1.0;
    query.prePhonemeLength = 0.04;
    query.postPhonemeLength = 0.07;

    const sUrl = `${params.baseUrl}/synthesis?speaker=${params.speakerId}`;
    const sRes = await fetch(sUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'audio/wav' },
      body: JSON.stringify(query),
      signal: AbortSignal.timeout(6500),
    });
    if (!sRes.ok) {
      throw new Error(`VOICEVOX synthesis HTTP ${sRes.status}`);
    }
    const arrBuf = await sRes.arrayBuffer();
    const buffer = Buffer.from(arrBuf);
    if (buffer.length < 128) {
      throw new Error('VOICEVOX returned empty audio');
    }
    return {
      buffer,
      contentType: 'audio/wav',
      engine: 'voicevox',
      voiceLabel: params.voiceLabel,
    };
  }

  private async synthesizeNeural(params: {
    presetId: JpNeuralPresetId;
    text: string;
    speedScale: number;
    pitchOffset: number;
    emotion: AiriVoiceEmotion;
  }): Promise<CachedAudioClip> {
    const preset = JP_NEURAL_PRESETS[params.presetId] ?? JP_NEURAL_PRESETS.yuki_soft;
    const emotionPitchDelta =
      params.emotion === 'happy'
        ? 6
        : params.emotion === 'alert'
          ? 4
          : params.emotion === 'whisper'
            ? -5
            : 0;
    const emotionRateDelta =
      params.emotion === 'alert' ? 4 : params.emotion === 'whisper' ? -6 : 0;
    const totalPitchHz = Math.max(
      -20,
      Math.min(48, preset.synthPitchHz + params.pitchOffset * 4 + emotionPitchDelta)
    );
    const speedDeltaPct = Math.round((params.speedScale - 1.0) * 80);
    const totalRatePct = Math.max(
      -30,
      Math.min(25, preset.synthRatePct + speedDeltaPct + emotionRateDelta)
    );

    const pitchStr = `${totalPitchHz >= 0 ? '+' : ''}${totalPitchHz}Hz`;
    const rateStr = `${totalRatePct >= 0 ? '+' : ''}${totalRatePct}%`;

    const { EdgeTTS } = await import('@andresaya/edge-tts');
    const tts = new EdgeTTS();
    await tts.synthesize(params.text, preset.edgeVoice, {
      pitch: pitchStr,
      rate: rateStr,
    });
    const buffer = tts.toBuffer();
    if (!buffer || buffer.length < 128) {
      throw new Error('EdgeTTS returned empty buffer');
    }
    return {
      buffer,
      contentType: 'audio/mpeg',
      engine: 'neural',
      voiceLabel: `${preset.label} (${preset.jpLabel})`,
    };
  }

  async synthesize(params: {
    text: string;
    fallbackText?: string;
    engineMode: JpVoiceEngineMode;
    neuralPresetId: JpNeuralPresetId;
    voicevoxSpeakerId: number | null;
    speedScale: number;
    pitchOffset: number;
    emotion?: AiriVoiceEmotion;
    voisonaPresetId?: string;
    voisonaPresetOverride?: Partial<VoiSonaPresetDefinition>;
    owner?: 'airi' | 'kanji';
    speechKind?: VoiSonaSpeechKind;
  }): Promise<{
    clip: CachedAudioClip;
    cached: boolean;
    resolvedEmotion: AiriVoiceEmotion;
    resolvedPresetId?: string;
  }> {
    const cleanText = params.text.trim().slice(0, 180);
    const cleanFallbackText = params.fallbackText?.trim().slice(0, 180) || undefined;
    const speed = Math.max(0.75, Math.min(1.25, Number(params.speedScale.toFixed(2))));
    const pitch = Math.max(-4, Math.min(6, Math.round(params.pitchOffset)));
    const emotion: AiriVoiceEmotion =
      params.emotion === 'happy' ||
      params.emotion === 'alert' ||
      params.emotion === 'whisper'
        ? params.emotion
        : 'normal';

    // 1. Priority #1: Local VoiSona Talk (Ui) lossless WAV bridge & permanent cache
    if (params.engineMode === 'auto' || params.engineMode === 'voisona') {
      const vsCfg = this.getVoiSonaEnvConfig();
      if (vsCfg.configured || fs.existsSync(this.voisonaCacheDir)) {
        const preset = this.resolveVoiSonaPreset({
          voisonaPresetId: params.voisonaPresetId,
          owner: params.owner,
          emotion,
          presetOverride: params.voisonaPresetOverride,
        });
        try {
          const result = await this.synthesizeVoiSonaDirect({
            text: cleanText,
            fallbackText: cleanFallbackText,
            preset,
            speedScale: speed,
            pitchOffset: pitch,
            speechKind: params.speechKind,
            owner: params.owner,
            skipCacheWrite: Boolean(params.voisonaPresetOverride),
          });
          return {
            clip: result.clip,
            cached: result.cached,
            resolvedEmotion: emotion,
            resolvedPresetId: preset.id,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          // Only invalidate probe cache on true connection/offline failures,
          // never on an isolated text synthesis error!
          const isConnectivityError =
            /offline|ECONNREFUSED|fetch failed|timed out|timeout|network/i.test(msg);
          if (vsCfg.configured && isConnectivityError) {
            this.voisonaProbeCache = null;
          }
          if (params.engineMode === 'voisona') {
            throw new Error('VoiSona Talk is not currently running on localhost.');
          }
        }
      }
    }

    // 2. Priority #2: Local VOICEVOX / AivisSpeech
    if (params.engineMode === 'auto' || params.engineMode === 'voicevox') {
      const vv = await this.probeVoicevox(false);
      if (vv.available && vv.baseUrl) {
        const chosenSpeaker = resolveVoicevoxStyleForEmotion(
          vv.speakers,
          params.voicevoxSpeakerId,
          emotion
        );
        if (chosenSpeaker) {
          const vvKey = this.buildCacheKey([
            'vv_v2',
            vv.engineLabel ?? 'VOICEVOX',
            String(chosenSpeaker.id),
            emotion,
            String(speed),
            String(pitch),
            cleanText,
          ]);
          const hit = this.readCacheFromDir(
            this.cacheDir,
            vvKey,
            'wav',
            'voicevox',
            chosenSpeaker.displayName
          );
          if (hit) {
            return { clip: hit, cached: true, resolvedEmotion: emotion };
          }
          try {
            const clip = await this.synthesizeVoicevox({
              baseUrl: vv.baseUrl,
              speakerId: chosenSpeaker.id,
              voiceLabel: chosenSpeaker.displayName,
              text: cleanText,
              speedScale: speed,
              pitchOffset: pitch,
              emotion,
            });
            this.writeCacheToDir(this.cacheDir, vvKey, 'wav', clip);
            return { clip, cached: false, resolvedEmotion: emotion };
          } catch {
            this.probeCache = null;
          }
        }
      }
    }

    // 3. Priority #3: Free Neural Seiyuu Synthesizer
    const presetId: JpNeuralPresetId =
      params.neuralPresetId in JP_NEURAL_PRESETS ? params.neuralPresetId : 'yuki_soft';
    const preset = JP_NEURAL_PRESETS[presetId];
    const neuralKey = this.buildCacheKey([
      'neural_v2',
      preset.id,
      preset.edgeVoice,
      emotion,
      String(speed),
      String(pitch),
      cleanText,
    ]);
    const hit = this.readCacheFromDir(
      this.cacheDir,
      neuralKey,
      'mp3',
      'neural',
      `${preset.label} (${preset.jpLabel})`
    );
    if (hit) {
      return { clip: hit, cached: true, resolvedEmotion: emotion };
    }

    const clip = await this.synthesizeNeural({
      presetId,
      text: cleanText,
      speedScale: speed,
      pitchOffset: pitch,
      emotion,
    });
    this.writeCacheToDir(this.cacheDir, neuralKey, 'mp3', clip);
    return { clip, cached: false, resolvedEmotion: emotion };
  }
}
