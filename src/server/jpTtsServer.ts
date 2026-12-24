/**
 * Server-side Dual Japanese Anime / Vocaloid-Style TTS Engine for Kurogane Kanji.
 *
 * 1. Local VOICEVOX (127.0.0.1:50021) / AivisSpeech (127.0.0.1:10101) Bridge:
 *    Auto-detects installed genuine anime voicebanks (Nekotsuka Bii, Amehare Hau,
 *    NurseRobot Type-T, SAYO, Kasukabe Tsumugi, Zundamon, etc.) with 0 API cost.
 * 2. Zero-Install Free Neural Seiyuu Synthesizer (@andresaya/edge-tts, ja-JP-NanamiNeural):
 *    Tuned with Yuki Soft / Ai.ri Kuudere / Hina Seiyuu presets, backed by a 2-tier
 *    in-memory LRU + persistent `.kurogane-tts-cache/` disk cache so repeat plays take 0ms!
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  type AiriVoiceEmotion,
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

interface CachedAudioClip {
  buffer: Buffer;
  contentType: 'audio/mpeg' | 'audio/wav';
  engine: 'neural' | 'voicevox';
  voiceLabel: string;
}

interface VoicevoxProbeState {
  checkedAt: number;
  available: boolean;
  engineLabel?: 'VOICEVOX' | 'AivisSpeech';
  baseUrl?: string;
  speakers: VoicevoxSpeakerOption[];
  recommendedId: number | null;
}

const MAX_MEM_CACHE = 320;
const PROBE_TTL_MS = 20_000;

export class JpTtsServerEngine {
  private readonly cacheDir: string;
  private readonly memCache = new Map<string, CachedAudioClip>();
  private probeCache: VoicevoxProbeState | null = null;

  constructor(cacheDir: string) {
    this.cacheDir = cacheDir;
  }

  private ensureCacheDir(): void {
    try {
      if (!fs.existsSync(this.cacheDir)) {
        fs.mkdirSync(this.cacheDir, { recursive: true });
      }
    } catch {
      // Non-fatal: in-memory cache still works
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
    const vv = await this.probeVoicevox(forceRefresh);
    return {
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

  private readCache(
    key: string,
    ext: 'mp3' | 'wav',
    engine: 'neural' | 'voicevox',
    voiceLabel: string
  ): CachedAudioClip | null {
    const mem = this.memCache.get(key);
    if (mem) return mem;

    try {
      const filePath = path.join(this.cacheDir, `${key}.${ext}`);
      if (fs.existsSync(filePath)) {
        const buffer = fs.readFileSync(filePath);
        if (buffer.length > 64) {
          const clip: CachedAudioClip = {
            buffer,
            contentType: ext === 'wav' ? 'audio/wav' : 'audio/mpeg',
            engine,
            voiceLabel,
          };
          this.setMemCache(key, clip);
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

  private writeCache(key: string, ext: 'mp3' | 'wav', clip: CachedAudioClip): void {
    this.setMemCache(key, clip);
    try {
      this.ensureCacheDir();
      const filePath = path.join(this.cacheDir, `${key}.${ext}`);
      fs.writeFileSync(filePath, clip.buffer);
    } catch {
      // Non-fatal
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
    engineMode: JpVoiceEngineMode;
    neuralPresetId: JpNeuralPresetId;
    voicevoxSpeakerId: number | null;
    speedScale: number;
    pitchOffset: number;
    emotion?: AiriVoiceEmotion;
  }): Promise<{
    clip: CachedAudioClip;
    cached: boolean;
    resolvedEmotion: AiriVoiceEmotion;
  }> {
    const cleanText = params.text.trim().slice(0, 140);
    const speed = Math.max(0.75, Math.min(1.25, Number(params.speedScale.toFixed(2))));
    const pitch = Math.max(-4, Math.min(6, Math.round(params.pitchOffset)));
    const emotion: AiriVoiceEmotion =
      params.emotion === 'happy' ||
      params.emotion === 'alert' ||
      params.emotion === 'whisper'
        ? params.emotion
        : 'normal';

    // 1. Try local VOICEVOX / AivisSpeech first when enabled ('auto' or 'voicevox')
    //    Automatically shifts emotional style within the SAME selected character bank!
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
          const hit = this.readCache(vvKey, 'wav', 'voicevox', chosenSpeaker.displayName);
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
            this.writeCache(vvKey, 'wav', clip);
            return { clip, cached: false, resolvedEmotion: emotion };
          } catch {
            // Fall through cleanly to Free Neural Seiyuu if VOICEVOX closed mid-session
            this.probeCache = null;
          }
        }
      }
    }

    // 2. Free Neural Seiyuu Synthesizer (Yuki Soft / Ai.ri Kuudere / Hina Seiyuu / Nanami Tokyo)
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
    const hit = this.readCache(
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
    this.writeCache(neuralKey, 'mp3', clip);
    return { clip, cached: false, resolvedEmotion: emotion };
  }
}
