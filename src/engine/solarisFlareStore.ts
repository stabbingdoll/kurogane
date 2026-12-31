import { useEffect, useState } from 'react';

// =============================================================================
// GLOBAL SOLARIS VGPU FLARE RIM SETTINGS STORE
// Persisted locally across ALL profiles via localStorage + live cross-tab sync.
// =============================================================================

export type SolarisFlareTierKey = 1 | 2 | 3 | 4 | 5;

export const SOLARIS_FLARE_TIERS: readonly SolarisFlareTierKey[] = [1, 2, 3, 4, 5];

export interface SolarisFlareTierSettings {
  hex: string; // #rrggbb custom flare tint
  intensity: number; // 0..3.0 (0%..300%)
  spread: number; // 0..2.0 (0%..200%)
  speed: number; // 0..3.0 (0%..300%; 0 = paused)
  centerClear: number; // 0..1.0 (0%..100%)
}

export interface SolarisFlareGlobalConfig {
  version: 1;
  enabled: boolean; // Applies saved flare rim globally on live Solaris cards across all profiles
  updatedAt: number;
  tiers: Record<SolarisFlareTierKey, SolarisFlareTierSettings>;
}

export const SOLARIS_FLARE_STORAGE_KEY = 'kurogane_solaris_flare_rim_v1';
const SOLARIS_FLARE_EVENT = 'kurogane-solaris-flare-updated';

export const SOLARIS_FLARE_PRESET_SWATCHES: ReadonlyArray<{ label: string; hex: string }> = [
  { label: 'Solar Gold', hex: '#ff8f29' },
  { label: 'Ice Blue', hex: '#b3bfff' },
  { label: 'Crimson', hex: '#ff3b4a' },
  { label: 'Violet', hex: '#a855f7' },
  { label: 'Cyan', hex: '#22d3ee' },
  { label: 'Emerald', hex: '#10b981' },
  { label: 'Sakura', hex: '#ff6fb5' },
  { label: 'White', hex: '#f8fafc' },
];

export const DEFAULT_SOLARIS_FLARE_TIERS: Record<SolarisFlareTierKey, SolarisFlareTierSettings> = {
  1: { hex: '#ff9a3c', intensity: 1.0, spread: 0.65, speed: 0.75, centerClear: 0.7 },
  2: { hex: '#ff9533', intensity: 1.3, spread: 0.8, speed: 0.88, centerClear: 0.65 },
  3: { hex: '#ff902b', intensity: 1.6, spread: 0.92, speed: 1.0, centerClear: 0.62 },
  4: { hex: '#ff8d24', intensity: 1.85, spread: 1.0, speed: 1.0, centerClear: 0.6 },
  5: { hex: '#ff8f29', intensity: 2.0, spread: 1.05, speed: 1.0, centerClear: 0.6 },
};

export function createDefaultSolarisFlareConfig(): SolarisFlareGlobalConfig {
  return {
    version: 1,
    enabled: true,
    updatedAt: 0,
    tiers: {
      1: { ...DEFAULT_SOLARIS_FLARE_TIERS[1] },
      2: { ...DEFAULT_SOLARIS_FLARE_TIERS[2] },
      3: { ...DEFAULT_SOLARIS_FLARE_TIERS[3] },
      4: { ...DEFAULT_SOLARIS_FLARE_TIERS[4] },
      5: { ...DEFAULT_SOLARIS_FLARE_TIERS[5] },
    },
  };
}

function clamp(n: number, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeHex(hex: unknown, fallback = '#ff8f29'): string {
  if (typeof hex !== 'string') return fallback;
  const raw = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toLowerCase();
  }
  return fallback;
}

export function hexToNormalizedRgb(hex: string): readonly [number, number, number] {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) =>
    Math.round(Math.max(0, Math.min(1, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

/** h: 0..360, s: 0..1, v: 0..1 -> #rrggbb */
export function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return rgbToHex(r + m, g + m, b + m);
}

/** #rrggbb -> { h: 0..360, s: 0..1, v: 0..1 } */
export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const [r, g, b] = hexToNormalizedRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 1e-6) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
  }
  const s = max <= 1e-6 ? 0 : d / max;
  return { h, s, v: max };
}

function sanitizeTier(
  tier: SolarisFlareTierKey,
  raw: Partial<SolarisFlareTierSettings> | undefined
): SolarisFlareTierSettings {
  const d = DEFAULT_SOLARIS_FLARE_TIERS[tier];
  return {
    hex: normalizeHex(raw?.hex, d.hex),
    intensity: clamp(raw?.intensity as number, 0, 3.0, d.intensity),
    spread: clamp(raw?.spread as number, 0, 2.0, d.spread),
    speed: clamp(raw?.speed as number, 0, 3.0, d.speed),
    centerClear: clamp(raw?.centerClear as number, 0, 1.0, d.centerClear),
  };
}

export function tierSettingsEqual(
  a: SolarisFlareTierSettings,
  b: SolarisFlareTierSettings
): boolean {
  return (
    normalizeHex(a.hex) === normalizeHex(b.hex) &&
    Math.abs(a.intensity - b.intensity) < 0.001 &&
    Math.abs(a.spread - b.spread) < 0.001 &&
    Math.abs(a.speed - b.speed) < 0.001 &&
    Math.abs(a.centerClear - b.centerClear) < 0.001
  );
}

export function loadSolarisFlareConfig(): SolarisFlareGlobalConfig {
  const fallback = createDefaultSolarisFlareConfig();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(SOLARIS_FLARE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SolarisFlareGlobalConfig> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      version: 1,
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      updatedAt: typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : 0,
      tiers: {
        1: sanitizeTier(1, parsed.tiers?.[1]),
        2: sanitizeTier(2, parsed.tiers?.[2]),
        3: sanitizeTier(3, parsed.tiers?.[3]),
        4: sanitizeTier(4, parsed.tiers?.[4]),
        5: sanitizeTier(5, parsed.tiers?.[5]),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveSolarisFlareConfig(next: SolarisFlareGlobalConfig): SolarisFlareGlobalConfig {
  const clean: SolarisFlareGlobalConfig = {
    version: 1,
    enabled: Boolean(next.enabled),
    updatedAt: Date.now(),
    tiers: {
      1: sanitizeTier(1, next.tiers[1]),
      2: sanitizeTier(2, next.tiers[2]),
      3: sanitizeTier(3, next.tiers[3]),
      4: sanitizeTier(4, next.tiers[4]),
      5: sanitizeTier(5, next.tiers[5]),
    },
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SOLARIS_FLARE_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // ignore storage quota errors cleanly
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<SolarisFlareGlobalConfig>(SOLARIS_FLARE_EVENT, { detail: clean }));
  }
  return clean;
}

export function saveSolarisFlareTier(
  tier: SolarisFlareTierKey,
  settings: SolarisFlareTierSettings
): SolarisFlareGlobalConfig {
  const current = loadSolarisFlareConfig();
  return saveSolarisFlareConfig({
    ...current,
    tiers: {
      ...current.tiers,
      [tier]: sanitizeTier(tier, settings),
    },
  });
}

export function resetSolarisFlareTier(tier: SolarisFlareTierKey): SolarisFlareGlobalConfig {
  return saveSolarisFlareTier(tier, { ...DEFAULT_SOLARIS_FLARE_TIERS[tier] });
}

export function resetAllSolarisFlareTiers(): SolarisFlareGlobalConfig {
  const current = loadSolarisFlareConfig();
  const def = createDefaultSolarisFlareConfig();
  return saveSolarisFlareConfig({
    ...def,
    enabled: current.enabled,
  });
}

export function copyTierToAllTiers(source: SolarisFlareTierSettings): SolarisFlareGlobalConfig {
  const current = loadSolarisFlareConfig();
  const clean = {
    hex: normalizeHex(source.hex),
    intensity: clamp(source.intensity, 0, 3.0, 2.0),
    spread: clamp(source.spread, 0, 2.0, 1.0),
    speed: clamp(source.speed, 0, 3.0, 1.0),
    centerClear: clamp(source.centerClear, 0, 1.0, 0.6),
  };
  return saveSolarisFlareConfig({
    ...current,
    tiers: {
      1: { ...clean },
      2: { ...clean },
      3: { ...clean },
      4: { ...clean },
      5: { ...clean },
    },
  });
}

export function setSolarisFlareGlobalEnabled(enabled: boolean): SolarisFlareGlobalConfig {
  const current = loadSolarisFlareConfig();
  return saveSolarisFlareConfig({
    ...current,
    enabled,
  });
}

export function useSolarisFlareConfig(): SolarisFlareGlobalConfig {
  const [config, setConfig] = useState<SolarisFlareGlobalConfig>(() => loadSolarisFlareConfig());

  useEffect(() => {
    const onCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<SolarisFlareGlobalConfig>).detail;
      setConfig(detail ?? loadSolarisFlareConfig());
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === SOLARIS_FLARE_STORAGE_KEY || ev.key === null) {
        setConfig(loadSolarisFlareConfig());
      }
    };
    window.addEventListener(SOLARIS_FLARE_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SOLARIS_FLARE_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return config;
}
