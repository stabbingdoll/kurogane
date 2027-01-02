import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AETHER_SEAL_LOOP_SECONDS,
  buildThermalLut,
  evalAetherSealShape,
  getAetherTierEvolutionProfile,
  getLumenHintSealTier,
  getLumenSealStartingTime,
  getLumenStudioTierPreset,
  LUMEN_HINT_SEAL_TIERS,
  LUMEN_STUDIO_TIER_PHASE_OFFSETS,
} from './lumenAlchemySeal';
import { resolveLumenSealTier } from '../components/ui/LumenIcon';

test('each shop action selects its exact authoritative tier (T1 Sense Map .. T5 Gemini Hint & Balance)', () => {
  assert.deepEqual(LUMEN_HINT_SEAL_TIERS, {
    sense_map: 1,
    scene_clue: 2,
    word_sound: 3,
    rule_out: 4,
    deep_gemini: 5,
  });
  assert.equal(getLumenHintSealTier('sense_map'), 1);
  assert.equal(getLumenHintSealTier('scene_clue'), 2);
  assert.equal(getLumenHintSealTier('word_sound'), 3);
  assert.equal(getLumenHintSealTier('rule_out'), 4);
  assert.equal(getLumenHintSealTier('deep_gemini'), 5);
  assert.equal(resolveLumenSealTier('balance'), 5);
  assert.equal(resolveLumenSealTier('price', 4), 4);
});

test('authoritative Studio tier presets and phase offsets match AetherAlchemyCanvas & globalAuraConfigStore', () => {
  assert.deepEqual(LUMEN_STUDIO_TIER_PHASE_OFFSETS, { 1: 0.0, 2: 1.9, 3: 4.1, 4: 7.4, 5: 9.6 });
  assert.deepEqual(
    ([1, 2, 3, 4, 5] as const).map((t) => getLumenStudioTierPreset(t).sealScale),
    [0.88, 0.96, 1.02, 1.08, 1.04]
  );
  assert.deepEqual(
    ([1, 2, 3, 4, 5] as const).map((t) => getLumenStudioTierPreset(t).thermalRange),
    [0.42, 0.64, 0.88, 1.05, 1.2]
  );
  for (const tier of [1, 2, 3, 4, 5] as const) {
    const preset = getLumenStudioTierPreset(tier);
    assert.equal(preset.intensity, 1.0);
    assert.equal(preset.speed, 1.0);
    assert.equal(preset.tintStrength, 0.0);
  }
  const effCeils = ([1, 2, 3, 4, 5] as const).map((tier) =>
    Number(
      Math.max(
        0.18,
        Math.min(1.0, getAetherTierEvolutionProfile(tier).thermalHeatCeiling * getLumenStudioTierPreset(tier).thermalRange)
      ).toFixed(4)
    )
  );
  assert.deepEqual(effCeils, [0.18, 0.2944, 0.6512, 0.945, 1.0]);
});

test('WebGL2 shader source preserves exact verbatim #version 300 es SEAL_FRAG_SRC equations', () => {
  const shaderPath = path.resolve(process.cwd(), 'src/components/ui/lumenAlchemyShader.ts');
  const src = fs.readFileSync(shaderPath, 'utf8');
  assert.ok(src.includes('#version 300 es'), 'uses WebGL2 GLSL ES 3.00');
  assert.ok(src.includes('exp(-ringD * 220.0)'), 'preserves exact T4 astral ring width');
  assert.ok(src.includes('exp(-outerD * 260.0)'), 'preserves exact T5 sovereign halo width');
  assert.ok(src.includes('exp(-starD * 44.0)'), 'preserves exact T5 cardinal diamond sparks');
  assert.ok(src.includes('fragColor = vec4(finalRgb, finalAlpha);'), 'preserves exact premultiplied alpha output');
  assert.ok(!src.includes('uTransactionPulse'), 'no transaction tint modification inside authoritative shader');
});

test('the native profile geometry, heat ceilings and ornament unlocks are different, not phase offsets', () => {
  const tiers = [1, 2, 3, 4, 5] as const;
  const profiles = tiers.map(getAetherTierEvolutionProfile);
  assert.deepEqual(profiles.map((p) => p.morphStageCount), [1, 2, 4, 6, 6]);
  assert.deepEqual(profiles.map((p) => p.thermalHeatCeiling), [0.24, 0.46, 0.74, 0.9, 1]);
  assert.deepEqual(profiles.map((p) => p.hasAstralRing), [false, false, false, true, true]);
  assert.deepEqual(profiles.map((p) => p.hasSovereignHalo), [false, false, false, false, true]);
  for (const tier of tiers) {
    const p = getAetherTierEvolutionProfile(tier);
    const frames = Array.from({ length: 121 }, (_, i) =>
      evalAetherSealShape((i * AETHER_SEAL_LOOP_SECONDS) / (120 * p.tempoScale), tier)
    );
    const min = Math.min(...frames.map((f) => f.n));
    const max = Math.max(...frames.map((f) => f.n));
    if (tier === 1) {
      assert.ok(min > 0.55 && max < 0.61);
      assert.ok(frames.every((f) => f.clover === 0));
    }
    if (tier === 2) {
      assert.ok(min < 0.6 && max > 1 && max < 1.1);
    }
    if (tier >= 3) {
      assert.ok(max > 4);
      assert.ok(min < 0.6);
    }
    if (tier >= 4) {
      assert.ok(frames.some((f) => f.clover > 0.25));
    }
    const lut = buildThermalLut(p.thermalHeatCeiling);
    assert.equal(lut.length, 1024);
    assert.ok(lut.filter((_, i) => i % 4 === 3).every((a) => a === 255));
  }
  assert.ok(evalAetherSealShape(getLumenSealStartingTime(1), 1).n < 0.7);
  assert.ok(evalAetherSealShape(getLumenSealStartingTime(2), 2).n > 1);
  assert.ok(evalAetherSealShape(getLumenSealStartingTime(3), 3).n >= 2);
  assert.ok(evalAetherSealShape(getLumenSealStartingTime(4), 4).clover > 0.25);
});
