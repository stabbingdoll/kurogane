/**
 * Resumable Lossless RAW WAV Batch Pre-Baker for VoiSona Talk `Ui` (雨衣 / ui_ja_JP).
 *
 * Uses the exact same `JpTtsServerEngine` cache directory (`.kurogane-tts-cache/voisona-ui/`),
 * preset store (`.kurogane-voisona-presets.json`), prosody sanitizer, and SHA-256 cache keys
 * as Kurogane's live server, so every pre-baked clip is immediately a 0ms cache HIT!
 *
 * Usage:
 *   npm run tts:bake:ui -- --wave=a --dry-run
 *   npm run tts:bake:ui -- --wave=a
 *   npm run tts:bake:ui -- --wave=a --limit=25
 *   npm run tts:bake:ui -- --wave=b
 *   npm run tts:bake:ui -- --wave=c
 *   npm run tts:bake:ui -- --wave=all
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_KANJI } from '../src/data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES } from '../src/data/lexiconIndex';
import { IMMERSION_SNIPPETS } from '../src/data/livingImmersionData';
import { routes as livingRoutes } from '../src/data/livingPlans';
import { usage as livingUsage } from '../src/data/livingWorlds';
import {
  getAllAiriLivingBakeItems,
} from '../src/engine/airiLivingVoices';
import { getFieldArchiveCuratedBakeItems } from '../src/engine/fieldArchiveEngine';
import { getRescueModeBakeItems } from '../src/engine/rescueSentenceEngine';
import {
  AIRI_MOOD_VOICE_MAP,
  getPrimarySpokenJapaneseReading,
  pickAiriShopBuyVoiceLine,
} from '../src/engine/airiVoiceDirector';
import type { AiriShopActionId } from '../src/engine/airi/airiTacticalEconomy';
import {
  BUILTIN_VOISONA_PRESET_ORDER,
  sanitizeTextForVoiSonaTalk,
  type VoiSonaSpeechKind,
} from '../src/engine/voisonaPresets';
import { JpTtsServerEngine } from '../src/server/jpTtsServer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

interface BakeItem {
  text: string;
  fallbackText?: string;
  presetId: string;
  owner: 'airi' | 'kanji';
  speechKind: VoiSonaSpeechKind;
  wave: 'a' | 'b' | 'c' | 'rescue';
}

function parseArgs() {
  const args = process.argv.slice(2);
  let wave: 'a' | 'b' | 'c' | 'rescue' | 'all' = 'a';
  let dryRun = false;
  let limit = Infinity;

  for (const arg of args) {
    if (arg.startsWith('--wave=')) {
      const val = arg.slice('--wave='.length).toLowerCase();
      if (val === 'a' || val === 'b' || val === 'c' || val === 'rescue' || val === 'all') {
        wave = val;
      }
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--limit=')) {
      const n = Number(arg.slice('--limit='.length));
      if (Number.isFinite(n) && n > 0) limit = Math.floor(n);
    }
  }
  return { wave, dryRun, limit };
}

function collectWaveItems(
  targetWave: 'a' | 'b' | 'c' | 'rescue' | 'all',
  engine: JpTtsServerEngine
): BakeItem[] {
  const store = engine.getVoiSonaPresetStore();
  const items: BakeItem[] = [];
  const seen = new Set<string>();

  const push = (
    text: string,
    presetId: string,
    owner: 'airi' | 'kanji',
    speechKind: VoiSonaSpeechKind,
    wave: 'a' | 'b' | 'c' | 'rescue',
    fallbackText?: string
  ) => {
    const sanitized = sanitizeTextForVoiSonaTalk(text, speechKind);
    if (!sanitized) return;
    const dedupKey = `${presetId}|${speechKind}|${sanitized}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    items.push({ text: sanitized, fallbackText, presetId, owner, speechKind, wave });
  };

  const includeA = targetWave === 'a' || targetWave === 'all';
  const includeB = targetWave === 'b' || targetWave === 'all';
  const includeC = targetWave === 'c' || targetWave === 'all';
  const includeRescue = targetWave === 'rescue' || targetWave === 'all';

  if (includeA) {
    // 1. All 9+ VoiSona preset preview lines
    for (const pid of BUILTIN_VOISONA_PRESET_ORDER) {
      const p = store.presets[pid];
      if (p?.previewText) {
        push(p.previewText, p.id, pid === 'dictionary_crisp' ? 'kanji' : 'airi', 'sentence', 'a');
      }
    }

    // 1b. All full-sentence living Ai.ri voice lines (chibi taps, 7 outfits, hints, Mode 3, Fude, Rescue, Rank-Up, Ask Q&A, History)
    for (const line of getAllAiriLivingBakeItems()) {
      push(line.text, line.voisonaPresetId, 'airi', 'sentence', 'a');
    }

    // 2. All 19 Ai.ri mood pose lines (38+ lines)
    for (const profile of Object.values(AIRI_MOOD_VOICE_MAP)) {
      for (const line of profile.poseLines) {
        push(line, profile.voisonaPresetId, 'airi', 'sentence', 'a');
      }
    }

    // 3. Shop buy callouts
    const shopActions: AiriShopActionId[] = [
      'sense_map',
      'scene_clue',
      'word_sound',
      'rule_out',
      'deep_gemini',
    ];
    for (const action of shopActions) {
      for (let s = 0; s < 3; s++) {
        const line = pickAiriShopBuyVoiceLine(action, s);
        push(line.text, line.voisonaPresetId, 'airi', 'sentence', 'a');
      }
    }

    // 4. Field Archive curated modern news/social/literary words & sentences
    for (const fa of getFieldArchiveCuratedBakeItems()) {
      push(fa.text, store.eventRouting.dictionary, 'airi', fa.speechKind, 'a');
    }

    // 5. All 2,227 Jōyō & Frontier kanji primary spoken Japanese readings
    for (const k of ALL_KANJI) {
      const reading = getPrimarySpokenJapaneseReading(k);
      if (reading) {
        push(reading, store.eventRouting.dictionary, 'kanji', 'isolated_vocab', 'a');
      }
    }
  }

  if (includeB) {
    // 1. All kanji example words (spoken via their verified reading for unambiguous pronunciation)
    for (const k of ALL_KANJI) {
      for (const ex of k.examples ?? []) {
        const spoken = ex.reading?.trim() || ex.word?.trim();
        if (spoken) {
          push(spoken, store.eventRouting.dictionary, 'kanji', 'isolated_vocab', 'b');
        }
      }
    }

    // 2. All Phase 4 i+1 Immersion snippets (28 snippets, 61 lines + highlighted terms)
    for (const snip of IMMERSION_SNIPPETS) {
      for (const line of snip.lines) {
        push(line.jp, store.eventRouting.dictionary, 'kanji', 'sentence', 'b');
      }
      for (const term of snip.highlights) {
        push(term, store.eventRouting.dictionary, 'kanji', 'isolated_vocab', 'b');
      }
    }

    // 3. Living Japanese routes (all 22 routes: listening scripts, incoming prompts & curated usage frames)
    for (const ep of livingRoutes) {
      if (ep.listen?.[0]) {
        push(ep.listen[0], store.eventRouting.dictionary, 'kanji', 'sentence', 'b');
      }
      for (const turn of [...(ep.turns ?? []), ...(ep.transfer ?? [])]) {
        if (turn?.[0]) {
          push(turn[0], store.eventRouting.dictionary, 'kanji', 'sentence', 'b');
        }
      }
      if (ep.world?.otherReply?.[0]) {
        push(ep.world.otherReply[0], store.eventRouting.dictionary, 'kanji', 'sentence', 'b');
      }
    }
    for (const u of Object.values(livingUsage)) {
      if (u?.reading) {
        push(u.reading, store.eventRouting.dictionary, 'kanji', 'isolated_vocab', 'b');
      }
      if (u?.frame) {
        push(u.frame, store.eventRouting.dictionary, 'kanji', 'sentence', 'b');
      }
    }
  }

  if (includeC) {
    // Full 13,562-entry Living Modern Japanese lexicon (deduplicated by reading)
    for (const entry of ALL_LEXICON_ENTRIES) {
      const spoken = entry.reading?.trim() || entry.word?.trim();
      if (spoken) {
        push(spoken, store.eventRouting.dictionary, 'kanji', 'isolated_vocab', 'c');
      }
    }
  }

  if (includeRescue) {
    // Rescue Mode 2.0 dictionary words, pure-kana fallbacks & Lv.1-3 everyday/slang sentences
    for (const ri of getRescueModeBakeItems(ALL_KANJI)) {
      push(ri.text, store.eventRouting.dictionary, 'airi', ri.speechKind, 'rescue', ri.fallbackText);
    }
  }

  return items;
}

async function main() {
  const { wave, dryRun, limit } = parseArgs();
  const engine = new JpTtsServerEngine(
    path.resolve(ROOT_DIR, '.kurogane-tts-cache'),
    path.resolve(ROOT_DIR, '.kurogane-voisona-presets.json')
  );

  const probe = await engine.probeVoiSona(true);
  const items = collectWaveItems(wave, engine);

  console.log('============================================================');
  console.log('  Kurogane VoiSona Talk (Ui) Lossless WAV Batch Pre-Baker');
  console.log('============================================================');
  console.log(`Wave:         ${wave.toUpperCase()}${Number.isFinite(limit) ? ` (limit=${limit})` : ''}`);
  console.log(`VoiSona API:  ${probe.available ? `CONNECTED (${probe.displayName} · ${probe.voiceName}@${probe.voiceVersion})` : 'OFFLINE'}`);
  console.log(`Cache dir:    ${engine.getVoiSonaCacheDir()}`);
  console.log(`Total items:  ${items.length} unique clips (deduplicated)`);

  if (dryRun) {
    console.log('[DRY RUN] No audio synthesized. Run without --dry-run to start baking.');
    return;
  }

  if (!probe.available) {
    console.error('ERROR: VoiSona Talk REST API is not reachable. Open VoiSona Talk Editor with REST API enabled first.');
    process.exit(1);
  }

  let hits = 0;
  let baked = 0;
  let failed = 0;
  let totalBytes = 0;
  const startedAt = Date.now();

  for (let i = 0; i < items.length; i++) {
    if (baked >= limit) break;
    const item = items[i];
    const preset = engine.resolveVoiSonaPreset({
      voisonaPresetId: item.presetId,
      owner: item.owner,
      emotion: 'normal',
    });

    try {
      const res = await engine.synthesizeVoiSonaDirect({
        text: item.text,
        fallbackText: item.fallbackText,
        preset,
        speedScale: 1.0,
        pitchOffset: 0,
        speechKind: item.speechKind,
        owner: item.owner,
      });
      totalBytes += res.clip.buffer.length;
      if (res.cached) {
        hits += 1;
      } else {
        baked += 1;
      }

      if ((baked + hits) % 10 === 0 || baked === limit || i === items.length - 1) {
        const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
        const rate = baked > 0 ? elapsedSec / baked : 0;
        const remainingToDo = Math.min(limit - baked, items.length - 1 - i);
        const etaMin = rate > 0 ? ((remainingToDo * rate) / 60).toFixed(1) : '0.0';
        const mb = (totalBytes / (1024 * 1024)).toFixed(1);
        console.log(
          `[${i + 1}/${items.length}] baked=${baked} cached=${hits} failed=${failed} | ${mb} MB | ~${rate.toFixed(2)}s/clip | ETA ~${etaMin}m`
        );
      }
    } catch (err) {
      failed += 1;
      console.warn(
        `[WARN] Failed (${item.presetId}) "${item.text.slice(0, 24)}": ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const cacheDir = engine.getVoiSonaCacheDir();
  const totalWavFiles = fs.existsSync(cacheDir)
    ? fs.readdirSync(cacheDir).filter((f) => f.endsWith('.wav')).length
    : 0;
  console.log('------------------------------------------------------------');
  console.log(
    `DONE: baked=${baked}, already_cached=${hits}, failed=${failed}, total_cache_wavs=${totalWavFiles}`
  );
}

main().catch((err) => {
  console.error('Fatal baker error:', err);
  process.exit(1);
});
