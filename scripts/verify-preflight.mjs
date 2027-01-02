#!/usr/bin/env node
/**
 * Cross-platform deterministic verification preflight for Kurogane.
 * Runs:
 *   1. All source regression test suites under src/**\/*.test.ts via tsx --test
 *   2. Application TypeScript check (tsc --noEmit)
 *   3. Production Vite bundle build (vite build)
 *
 * Exits non-zero immediately on any failure so it can be used both locally
 * and as a CI deployment preflight gate.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const isWin = process.platform === 'win32';
const npxBin = isWin ? 'npx.cmd' : 'npx';
const npmBin = isWin ? 'npm.cmd' : 'npm';

function collectTestFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      collectTestFiles(full, out);
    } else if (entry.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out.sort();
}

function runStep(label, command, args) {
  console.log(`\n=== [PREFLIGHT] ${label} ===`);
  const started = Date.now();
  const res = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: isWin,
  });
  const ms = Date.now() - started;
  if (res.status !== 0) {
    console.error(`\n[PREFLIGHT FAILED] ${label} exited with code ${res.status ?? 1} after ${ms}ms`);
    process.exit(res.status ?? 1);
  }
  console.log(`[PREFLIGHT PASS] ${label} (${ms}ms)`);
}

const testFiles = collectTestFiles(join(ROOT, 'src'));
if (testFiles.length === 0) {
  console.error('[PREFLIGHT FAILED] No src/**/*.test.ts files discovered.');
  process.exit(1);
}

console.log(`Discovered ${testFiles.length} regression suites under src/:`);
for (const f of testFiles) {
  console.log(`  - ${f.slice(ROOT.length + 1)}`);
}

runStep(`Regression Test Suites (${testFiles.length} files)`, npxBin, [
  '--no-install',
  'tsx',
  '--test',
  ...testFiles,
]);

runStep('TypeScript App Check (tsc --noEmit)', npmBin, ['run', 'lint']);

runStep('Production Build (vite build)', npmBin, ['run', 'build']);

console.log('\n[PREFLIGHT OK] All regression tests, TypeScript checks, and production build passed.');
