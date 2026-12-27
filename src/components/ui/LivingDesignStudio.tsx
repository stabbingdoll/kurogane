import * as React from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Crosshair,
  GripHorizontal,
  Lock,
  Moon,
  Palette,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import {
  applyGlowPatchGlobally,
  getEffectsSnapshot,
  persistEffectsState,
  syncEffectsRevisionAfterBake,
} from '../../engine/profile2EffectsStore';
import {
  loadAura2CardTuning,
  syncAura2TuningRevisionAfterBake,
} from '../../engine/aura2Engine';
import { SpotlightGlowCard } from './SpotlightGlowCard';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import './livingUiPrimitives.css';

export const LIVING_DESIGN_STORAGE_KEY = 'kurogane_living_design_prefs_v1';
export const LIVING_SPOTLIGHT_STORAGE_KEY = 'kurogane_living_spotlight_prefs_v1';

export type LivingDesignAccentId =
  | 'ice'
  | 'silver'
  | 'gold'
  | 'jade'
  | 'crimson'
  | 'violet';

export type LivingDesignPresetId =
  | 'pitch_kurogane'
  | 'smoked_glass'
  | 'stealth_matte'
  | 'luminous_atelier';

export type LivingSpotlightColorPresetId =
  | 'accent'
  | 'blue'
  | 'purple'
  | 'green'
  | 'red'
  | 'orange'
  | 'silver';

export interface LivingDesignPrefs {
  /** 0 (Void #030304) to 100 (Deep Obsidian #0f0f12). Default 15 (#050506). */
  pitchDepth: number;
  /** 0 (Flat Void) to 100 (Elevated Charcoal). Default 35. */
  cardContrast: number;
  /** 0 to 24 px backdrop blur. Default 14. */
  glassBlur: number;
  /** 0 to 100 percent spotlight hover sheen & rim intensity. Default 42. */
  spotlightIntensity: number;
  /** 75 to 165 percent GlassFolder upward hover/open lift multiplier. Default 125. */
  folderHoverLift: number;
  /** 8 to 24 px panel corner radius. Default 16. */
  cornerRadius: number;
  /** Curated Kurogane accent signature. Default "ice". */
  accent: LivingDesignAccentId;
  /** Active preset id or "custom" when fine-tuned manually. */
  presetId: LivingDesignPresetId | 'custom';
}

/**
 * Full parameter set matching 21st.dev @jahed/spotlight-card (spotlight-cards.txt)
 * plus per-panel inspector overrides and global sync preferences.
 */
export interface LivingSpotlightTuning {
  /** Use theme accent RGB/hex vs dynamic HSL hue sweep from spotlight-cards.txt */
  useHslSpectrum: boolean;
  /** Active named preset */
  colorPreset: LivingSpotlightColorPresetId;
  /** --base (0 to 360 deg) */
  hueBase: number;
  /** --spread (0 to 360 deg) */
  hueSpread: number;
  /** --saturation (0 to 100 %) */
  saturation: number;
  /** --lightness (25 to 90 %) */
  lightness: number;
  /** --size (80 to 520 px) */
  spotlightSize: number;
  /** --border (0 to 6 px) */
  borderSize: number;
  /** --bg-spot-opacity (0 to 0.65) */
  bgSpotOpacity: number;
  /** --border-spot-opacity (0 to 1.0) */
  borderSpotOpacity: number;
  /** --border-light-opacity (0 to 1.0) */
  borderLightOpacity: number;
  /** --outer (0 to 1.5 outer bloom glow multiplier) */
  outerGlow: number;
  /** Glass backdrop tint alpha (0 to 0.6) */
  backdropAlpha: number;
}

export interface LockedSpotlightPanel {
  label: string;
  tuning: LivingSpotlightTuning;
}

export interface LivingCustomDesignPreset {
  id: string;
  name: string;
  dot: string;
  design: LivingDesignPrefs;
  spotlight: LivingSpotlightTuning;
}

export interface LivingSpotlightPrefsState {
  dark: LivingSpotlightTuning;
  light: LivingSpotlightTuning;
  panels: {
    dark: Record<string, LockedSpotlightPanel>;
    light: Record<string, LockedSpotlightPanel>;
  };
  syncBothThemes: boolean;
  autoSyncGlobalEffects: boolean;
  customPresets: LivingCustomDesignPreset[];
}

export interface LivingDesignAccentSpec {
  id: LivingDesignAccentId;
  name: string;
  hex: string;
  rgb: string;
  secondaryHex: string;
  secondaryRgb: string;
  lightHex: string;
}

export const LIVING_DESIGN_ACCENTS: ReadonlyArray<LivingDesignAccentSpec> = [
  {
    id: 'ice',
    name: 'Kurogane Ice',
    hex: '#7dd3fc',
    rgb: '125, 211, 252',
    secondaryHex: '#a78bfa',
    secondaryRgb: '167, 139, 250',
    lightHex: '#0284c7',
  },
  {
    id: 'silver',
    name: 'Pure Silver',
    hex: '#e4e4e7',
    rgb: '228, 228, 231',
    secondaryHex: '#a1a1aa',
    secondaryRgb: '161, 161, 170',
    lightHex: '#334155',
  },
  {
    id: 'gold',
    name: 'Ember Gold',
    hex: '#f59e0b',
    rgb: '245, 158, 11',
    secondaryHex: '#fb923c',
    secondaryRgb: '251, 146, 60',
    lightHex: '#b45309',
  },
  {
    id: 'jade',
    name: 'Jade Ink',
    hex: '#34d399',
    rgb: '52, 211, 153',
    secondaryHex: '#2dd4bf',
    secondaryRgb: '45, 212, 191',
    lightHex: '#059669',
  },
  {
    id: 'crimson',
    name: 'Crimson Seal',
    hex: '#fb7185',
    rgb: '251, 113, 133',
    secondaryHex: '#f43f5e',
    secondaryRgb: '244, 63, 94',
    lightHex: '#e11d48',
  },
  {
    id: 'violet',
    name: 'Violet Pulse',
    hex: '#a78bfa',
    rgb: '167, 139, 250',
    secondaryHex: '#c084fc',
    secondaryRgb: '192, 132, 252',
    lightHex: '#7c3aed',
  },
];

export const LIVING_DESIGN_ACCENT_MAP: Record<LivingDesignAccentId, LivingDesignAccentSpec> =
  LIVING_DESIGN_ACCENTS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<LivingDesignAccentId, LivingDesignAccentSpec>
  );

/**
 * Matches @jahed/spotlight-card color map from spotlight-cards.txt plus Accent & Silver.
 */
export const SPOTLIGHT_COLOR_PRESETS: ReadonlyArray<{
  id: LivingSpotlightColorPresetId;
  label: string;
  dot: string;
  useHslSpectrum: boolean;
  hueBase: number;
  hueSpread: number;
  saturation: number;
  lightness: number;
}> = [
  {
    id: 'accent',
    label: 'Accent',
    dot: 'var(--lj-accent, #7dd3fc)',
    useHslSpectrum: false,
    hueBase: 205,
    hueSpread: 60,
    saturation: 95,
    lightness: 70,
  },
  {
    id: 'blue',
    label: 'Blue',
    dot: '#60a5fa',
    useHslSpectrum: true,
    hueBase: 220,
    hueSpread: 200,
    saturation: 100,
    lightness: 68,
  },
  {
    id: 'purple',
    label: 'Purple',
    dot: '#c084fc',
    useHslSpectrum: true,
    hueBase: 280,
    hueSpread: 300,
    saturation: 96,
    lightness: 70,
  },
  {
    id: 'green',
    label: 'Green',
    dot: '#4ade80',
    useHslSpectrum: true,
    hueBase: 120,
    hueSpread: 200,
    saturation: 90,
    lightness: 62,
  },
  {
    id: 'red',
    label: 'Red',
    dot: '#f87171',
    useHslSpectrum: true,
    hueBase: 0,
    hueSpread: 200,
    saturation: 96,
    lightness: 66,
  },
  {
    id: 'orange',
    label: 'Orange',
    dot: '#fb923c',
    useHslSpectrum: true,
    hueBase: 30,
    hueSpread: 200,
    saturation: 100,
    lightness: 64,
  },
  {
    id: 'silver',
    label: 'Silver',
    dot: '#e4e4e7',
    useHslSpectrum: true,
    hueBase: 220,
    hueSpread: 0,
    saturation: 6,
    lightness: 86,
  },
];

export const DEFAULT_SPOTLIGHT_TUNING_DARK: LivingSpotlightTuning = {
  useHslSpectrum: false,
  colorPreset: 'accent',
  hueBase: 220,
  hueSpread: 200,
  saturation: 96,
  lightness: 68,
  spotlightSize: 280,
  borderSize: 1.5,
  bgSpotOpacity: 0.14,
  borderSpotOpacity: 0.9,
  borderLightOpacity: 0.45,
  outerGlow: 0.35,
  backdropAlpha: 0,
};

export const DEFAULT_SPOTLIGHT_TUNING_LIGHT: LivingSpotlightTuning = {
  useHslSpectrum: false,
  colorPreset: 'accent',
  hueBase: 220,
  hueSpread: 160,
  saturation: 88,
  lightness: 52,
  spotlightSize: 260,
  borderSize: 1.5,
  bgSpotOpacity: 0.08,
  borderSpotOpacity: 0.65,
  borderLightOpacity: 0.35,
  outerGlow: 0.18,
  backdropAlpha: 0,
};

export const DEFAULT_SPOTLIGHT_PREFS_STATE: LivingSpotlightPrefsState = {
  dark: { ...DEFAULT_SPOTLIGHT_TUNING_DARK },
  light: { ...DEFAULT_SPOTLIGHT_TUNING_LIGHT },
  panels: { dark: {}, light: {} },
  syncBothThemes: false,
  autoSyncGlobalEffects: true,
  customPresets: [],
};

export const LIVING_SPOTLIGHT_BOUNDS = {
  hueBase: { min: 0, max: 360, step: 1 },
  hueSpread: { min: 0, max: 360, step: 1 },
  saturation: { min: 0, max: 100, step: 1 },
  lightness: { min: 25, max: 90, step: 1 },
  spotlightSize: { min: 80, max: 520, step: 10 },
  borderSize: { min: 0, max: 6, step: 0.5 },
  bgSpotOpacity: { min: 0, max: 0.65, step: 0.01 },
  borderSpotOpacity: { min: 0, max: 1, step: 0.02 },
  borderLightOpacity: { min: 0, max: 1, step: 0.02 },
  outerGlow: { min: 0, max: 1.5, step: 0.05 },
  backdropAlpha: { min: 0, max: 0.6, step: 0.02 },
} as const;

export const DEFAULT_LIVING_DESIGN_PREFS: LivingDesignPrefs = {
  pitchDepth: 15,
  cardContrast: 35,
  glassBlur: 14,
  spotlightIntensity: 42,
  folderHoverLift: 125,
  cornerRadius: 16,
  accent: 'ice',
  presetId: 'pitch_kurogane',
};

export interface LivingDesignPreset {
  id: LivingDesignPresetId;
  name: string;
  tagline: string;
  prefs: Omit<LivingDesignPrefs, 'presetId'>;
}

export const LIVING_DESIGN_PRESETS: ReadonlyArray<LivingDesignPreset> = [
  {
    id: 'pitch_kurogane',
    name: 'Pitch Kurogane',
    tagline: 'True obsidian void & crisp hairlines',
    prefs: {
      pitchDepth: 15,
      cardContrast: 35,
      glassBlur: 14,
      spotlightIntensity: 42,
      folderHoverLift: 125,
      cornerRadius: 16,
      accent: 'ice',
    },
  },
  {
    id: 'smoked_glass',
    name: 'Smoked Glass',
    tagline: 'Elevated charcoal depth & silky frost',
    prefs: {
      pitchDepth: 28,
      cardContrast: 52,
      glassBlur: 22,
      spotlightIntensity: 58,
      folderHoverLift: 138,
      cornerRadius: 20,
      accent: 'silver',
    },
  },
  {
    id: 'stealth_matte',
    name: 'Stealth Matte',
    tagline: 'Pure void zero-glow focus canvas',
    prefs: {
      pitchDepth: 5,
      cardContrast: 18,
      glassBlur: 0,
      spotlightIntensity: 0,
      folderHoverLift: 112,
      cornerRadius: 12,
      accent: 'silver',
    },
  },
  {
    id: 'luminous_atelier',
    name: 'Luminous Atelier',
    tagline: 'Vivid spotlight rims & dramatic lift',
    prefs: {
      pitchDepth: 34,
      cardContrast: 64,
      glassBlur: 18,
      spotlightIntensity: 82,
      folderHoverLift: 150,
      cornerRadius: 20,
      accent: 'violet',
    },
  },
];

export const LIVING_DESIGN_BOUNDS = {
  pitchDepth: { min: 0, max: 100, step: 1 },
  cardContrast: { min: 0, max: 100, step: 1 },
  glassBlur: { min: 0, max: 24, step: 1 },
  spotlightIntensity: { min: 0, max: 100, step: 1 },
  folderHoverLift: { min: 75, max: 165, step: 5 },
  cornerRadius: { min: 8, max: 24, step: 1 },
} as const;

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampNum(val: unknown, min: number, max: number, fallback: number, decimals = 2): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  return Number(clamped.toFixed(decimals));
}

function isValidAccent(val: unknown): val is LivingDesignAccentId {
  return typeof val === 'string' && val in LIVING_DESIGN_ACCENT_MAP;
}

function isValidPresetId(val: unknown): val is LivingDesignPresetId | 'custom' {
  return val === 'custom' || LIVING_DESIGN_PRESETS.some((p) => p.id === val);
}

function isValidSpotlightColorPreset(val: unknown): val is LivingSpotlightColorPresetId {
  return typeof val === 'string' && SPOTLIGHT_COLOR_PRESETS.some((p) => p.id === val);
}

export function sanitizeLivingDesignPrefs(raw: unknown): LivingDesignPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LIVING_DESIGN_PREFS };
  const obj = raw as Record<string, unknown>;
  return {
    pitchDepth: clampInt(
      obj.pitchDepth,
      LIVING_DESIGN_BOUNDS.pitchDepth.min,
      LIVING_DESIGN_BOUNDS.pitchDepth.max,
      DEFAULT_LIVING_DESIGN_PREFS.pitchDepth
    ),
    cardContrast: clampInt(
      obj.cardContrast,
      LIVING_DESIGN_BOUNDS.cardContrast.min,
      LIVING_DESIGN_BOUNDS.cardContrast.max,
      DEFAULT_LIVING_DESIGN_PREFS.cardContrast
    ),
    glassBlur: clampInt(
      obj.glassBlur,
      LIVING_DESIGN_BOUNDS.glassBlur.min,
      LIVING_DESIGN_BOUNDS.glassBlur.max,
      DEFAULT_LIVING_DESIGN_PREFS.glassBlur
    ),
    spotlightIntensity: clampInt(
      obj.spotlightIntensity,
      LIVING_DESIGN_BOUNDS.spotlightIntensity.min,
      LIVING_DESIGN_BOUNDS.spotlightIntensity.max,
      DEFAULT_LIVING_DESIGN_PREFS.spotlightIntensity
    ),
    folderHoverLift: clampInt(
      obj.folderHoverLift,
      LIVING_DESIGN_BOUNDS.folderHoverLift.min,
      LIVING_DESIGN_BOUNDS.folderHoverLift.max,
      DEFAULT_LIVING_DESIGN_PREFS.folderHoverLift
    ),
    cornerRadius: clampInt(
      obj.cornerRadius,
      LIVING_DESIGN_BOUNDS.cornerRadius.min,
      LIVING_DESIGN_BOUNDS.cornerRadius.max,
      DEFAULT_LIVING_DESIGN_PREFS.cornerRadius
    ),
    accent: isValidAccent(obj.accent) ? obj.accent : DEFAULT_LIVING_DESIGN_PREFS.accent,
    presetId: isValidPresetId(obj.presetId) ? obj.presetId : 'custom',
  };
}

export function sanitizeSpotlightTuning(
  raw: unknown,
  fallback: LivingSpotlightTuning = DEFAULT_SPOTLIGHT_TUNING_DARK
): LivingSpotlightTuning {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const o = raw as Record<string, unknown>;
  return {
    useHslSpectrum: typeof o.useHslSpectrum === 'boolean' ? o.useHslSpectrum : fallback.useHslSpectrum,
    colorPreset: isValidSpotlightColorPreset(o.colorPreset) ? o.colorPreset : fallback.colorPreset,
    hueBase: clampInt(o.hueBase, 0, 360, fallback.hueBase),
    hueSpread: clampInt(o.hueSpread, 0, 360, fallback.hueSpread),
    saturation: clampInt(o.saturation, 0, 100, fallback.saturation),
    lightness: clampInt(o.lightness, 25, 90, fallback.lightness),
    spotlightSize: clampInt(o.spotlightSize, 80, 520, fallback.spotlightSize),
    borderSize: clampNum(o.borderSize, 0, 6, fallback.borderSize, 1),
    bgSpotOpacity: clampNum(o.bgSpotOpacity, 0, 0.65, fallback.bgSpotOpacity, 2),
    borderSpotOpacity: clampNum(o.borderSpotOpacity, 0, 1, fallback.borderSpotOpacity, 2),
    borderLightOpacity: clampNum(o.borderLightOpacity, 0, 1, fallback.borderLightOpacity, 2),
    outerGlow: clampNum(o.outerGlow, 0, 1.5, fallback.outerGlow, 2),
    backdropAlpha: clampNum(o.backdropAlpha, 0, 0.6, fallback.backdropAlpha, 2),
  };
}

function sanitizePanelMap(
  raw: unknown,
  fallback: LivingSpotlightTuning
): Record<string, LockedSpotlightPanel> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, LockedSpotlightPanel> = {};
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    out[id] = {
      label: typeof e.label === 'string' && e.label.trim() ? e.label.trim() : id,
      tuning: sanitizeSpotlightTuning(e.tuning, fallback),
    };
  }
  return out;
}

export function sanitizeLivingSpotlightState(raw: unknown): LivingSpotlightPrefsState {
  if (!raw || typeof raw !== 'object') {
    return {
      dark: { ...DEFAULT_SPOTLIGHT_TUNING_DARK },
      light: { ...DEFAULT_SPOTLIGHT_TUNING_LIGHT },
      panels: { dark: {}, light: {} },
      syncBothThemes: false,
      autoSyncGlobalEffects: true,
      customPresets: [],
    };
  }
  const o = raw as Record<string, unknown>;
  const panelsObj = (o.panels && typeof o.panels === 'object' ? o.panels : {}) as Record<
    string,
    unknown
  >;
  const customPresetsRaw = Array.isArray(o.customPresets) ? o.customPresets : [];
  const customPresets: LivingCustomDesignPreset[] = [];
  for (const item of customPresetsRaw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (typeof p.name !== 'string' || !p.name.trim()) continue;
    customPresets.push({
      id: typeof p.id === 'string' ? p.id : `preset_${Date.now()}`,
      name: p.name.trim(),
      dot: typeof p.dot === 'string' ? p.dot : '#7dd3fc',
      design: sanitizeLivingDesignPrefs(p.design),
      spotlight: sanitizeSpotlightTuning(p.spotlight, DEFAULT_SPOTLIGHT_TUNING_DARK),
    });
  }
  return {
    dark: sanitizeSpotlightTuning(o.dark, DEFAULT_SPOTLIGHT_TUNING_DARK),
    light: sanitizeSpotlightTuning(o.light, DEFAULT_SPOTLIGHT_TUNING_LIGHT),
    panels: {
      dark: sanitizePanelMap(panelsObj.dark, DEFAULT_SPOTLIGHT_TUNING_DARK),
      light: sanitizePanelMap(panelsObj.light, DEFAULT_SPOTLIGHT_TUNING_LIGHT),
    },
    syncBothThemes: Boolean(o.syncBothThemes),
    autoSyncGlobalEffects:
      typeof o.autoSyncGlobalEffects === 'boolean' ? o.autoSyncGlobalEffects : true,
    customPresets,
  };
}

export function loadLivingDesignPrefs(): LivingDesignPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_LIVING_DESIGN_PREFS };
    }
    const raw = window.localStorage.getItem(LIVING_DESIGN_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LIVING_DESIGN_PREFS };
    return sanitizeLivingDesignPrefs(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_LIVING_DESIGN_PREFS };
  }
}

export function saveLivingDesignPrefs(prefs: LivingDesignPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LIVING_DESIGN_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadLivingSpotlightState(): LivingSpotlightPrefsState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sanitizeLivingSpotlightState(null);
    }
    const raw = window.localStorage.getItem(LIVING_SPOTLIGHT_STORAGE_KEY);
    if (!raw) return sanitizeLivingSpotlightState(null);
    return sanitizeLivingSpotlightState(JSON.parse(raw));
  } catch {
    return sanitizeLivingSpotlightState(null);
  }
}

export function saveLivingSpotlightState(state: LivingSpotlightPrefsState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LIVING_SPOTLIGHT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');
}

function obsidianHex(lum: number): string {
  // Neutral pitch-black charcoal with zero blue hue cast (+1 tiny neutral cool mineral balance max)
  const r = Math.max(2, Math.min(48, Math.round(lum)));
  const g = r;
  const b = Math.min(50, r + (lum > 3 ? 1 : 0));
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lit = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lit - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lit - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return `#${toHexByte((r + m) * 255)}${toHexByte((g + m) * 255)}${toHexByte((b + m) * 255)}`;
}

function spotlightVarsObject(t: LivingSpotlightTuning): Record<string, string> {
  return {
    '--lj-spot-hsl-mode': t.useHslSpectrum ? '1' : '0',
    '--lj-spot-base': String(t.hueBase),
    '--lj-spot-spread': String(t.hueSpread),
    '--lj-spot-sat': String(t.saturation),
    '--lj-spot-light': String(t.lightness),
    '--lj-spot-size': `${t.spotlightSize}px`,
    '--lj-spot-border-size': `${t.borderSize}px`,
    '--lj-spot-bg-op': t.bgSpotOpacity.toFixed(2),
    '--lj-spot-border-op': t.borderSpotOpacity.toFixed(2),
    '--lj-spot-border-light-op': t.borderLightOpacity.toFixed(2),
    '--lj-spot-outer': t.outerGlow.toFixed(2),
    '--lj-spot-backdrop-alpha': t.backdropAlpha.toFixed(2),
  };
}

/**
 * Computes live CSS variables injected onto `.lj-screen` so every Living Japanese
 * page, GlassFolderCard, SpotlightGlowCard, and Bento widget adapts in real time.
 */
export function computeLivingDesignCssVars(
  prefs: LivingDesignPrefs
): React.CSSProperties {
  const safe = sanitizeLivingDesignPrefs(prefs);
  // Pitch Depth 0..100 => #030304 (lum 3) to #0f0f12 (lum 15); default 15 => #050506 (lum 5)
  const baseLum = 3 + (safe.pitchDepth / 100) * 12;
  // Card Contrast 0..100 => surface elevation steps; default 35 => #0a0a0c / #111114 / #17171b
  const contrastFactor = safe.cardContrast / 35;
  const s1Lum = baseLum + 5 * contrastFactor;
  const s2Lum = baseLum + 12 * contrastFactor;
  const s3Lum = baseLum + 18 * contrastFactor;

  const hairlineAlpha = (0.045 + (safe.cardContrast / 100) * 0.1).toFixed(3);
  const hairlineStrongAlpha = (0.1 + (safe.cardContrast / 100) * 0.17).toFixed(3);
  const accentSpec = LIVING_DESIGN_ACCENT_MAP[safe.accent] ?? LIVING_DESIGN_ACCENT_MAP.ice;

  return {
    ['--lj-custom-pitch-bg' as string]: obsidianHex(baseLum),
    ['--lj-custom-surface-1' as string]: obsidianHex(s1Lum),
    ['--lj-custom-surface-2' as string]: obsidianHex(s2Lum),
    ['--lj-custom-surface-3' as string]: obsidianHex(s3Lum),
    ['--lj-custom-hairline' as string]: `rgba(255, 255, 255, ${hairlineAlpha})`,
    ['--lj-custom-hairline-strong' as string]: `rgba(255, 255, 255, ${hairlineStrongAlpha})`,
    ['--lj-glass-blur' as string]: `${safe.glassBlur}px`,
    ['--lj-spotlight-opacity' as string]: (safe.spotlightIntensity / 100).toFixed(2),
    ['--lj-folder-lift' as string]: (safe.folderHoverLift / 100).toFixed(2),
    ['--lj-radius' as string]: `${safe.cornerRadius}px`,
    ['--lj-accent' as string]: accentSpec.hex,
    ['--lj-accent-rgb' as string]: accentSpec.rgb,
    ['--lj-accent-2' as string]: accentSpec.secondaryHex,
    ['--lj-accent-2-rgb' as string]: accentSpec.secondaryRgb,
    ['--lj-accent-light' as string]: accentSpec.lightHex,
  };
}

export function computeLivingSpotlightCssVars(
  tuning: LivingSpotlightTuning
): React.CSSProperties {
  return spotlightVarsObject(tuning) as React.CSSProperties;
}

function escapeAttrValue(id: string): string {
  return id.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function buildPerPanelOverrideCss(
  darkPanels: Record<string, LockedSpotlightPanel>,
  lightPanels: Record<string, LockedSpotlightPanel>
): string {
  const rules: string[] = [];
  for (const [id, entry] of Object.entries(darkPanels)) {
    const vars = Object.entries(spotlightVarsObject(entry.tuning))
      .map(([k, v]) => `${k}:${v};`)
      .join('');
    rules.push(`.lj-screen .lui-spot-card[data-spotlight-box-id="${escapeAttrValue(id)}"]{${vars}}`);
  }
  for (const [id, entry] of Object.entries(lightPanels)) {
    const vars = Object.entries(spotlightVarsObject(entry.tuning))
      .map(([k, v]) => `${k}:${v};`)
      .join('');
    rules.push(
      `[data-theme="light"] .lj-screen .lui-spot-card[data-spotlight-box-id="${escapeAttrValue(id)}"]{${vars}}`
    );
  }
  return rules.join('\n');
}

export function useLivingDesignPrefs() {
  const [prefs, setPrefsState] = React.useState<LivingDesignPrefs>(() =>
    loadLivingDesignPrefs()
  );

  const setPrefs = React.useCallback((next: LivingDesignPrefs) => {
    const clean = sanitizeLivingDesignPrefs(next);
    setPrefsState(clean);
    saveLivingDesignPrefs(clean);
  }, []);

  const updatePref = React.useCallback(
    <K extends keyof Omit<LivingDesignPrefs, 'presetId'>>(
      key: K,
      value: LivingDesignPrefs[K]
    ) => {
      setPrefsState((prev) => {
        const clean = sanitizeLivingDesignPrefs({
          ...prev,
          [key]: value,
          presetId: 'custom',
        });
        saveLivingDesignPrefs(clean);
        return clean;
      });
    },
    []
  );

  const applyPreset = React.useCallback((presetId: LivingDesignPresetId) => {
    const found = LIVING_DESIGN_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const next: LivingDesignPrefs = { ...found.prefs, presetId: found.id };
    setPrefsState(next);
    saveLivingDesignPrefs(next);
  }, []);

  const resetPrefs = React.useCallback(() => {
    const next = { ...DEFAULT_LIVING_DESIGN_PREFS };
    setPrefsState(next);
    saveLivingDesignPrefs(next);
  }, []);

  const cssVars = React.useMemo(() => computeLivingDesignCssVars(prefs), [prefs]);

  return {
    prefs,
    setPrefs,
    updatePref,
    applyPreset,
    resetPrefs,
    cssVars,
  };
}

interface SpotlightHit {
  id: string;
  label: string;
  rect: { left: number; top: number; width: number; height: number };
}

function findDeepestSpotlightAtPoint(x: number, y: number): SpotlightHit | null {
  const nodes = document.querySelectorAll<HTMLElement>('[data-spotlight-box-id]');
  let best: { el: HTMLElement; rect: DOMRect; area: number } | null = null;
  nodes.forEach((el) => {
    if (el.closest('[data-living-editor-chrome="true"]')) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return;
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      const area = rect.width * rect.height;
      if (!best || area < best.area) best = { el, rect, area };
    }
  });
  if (!best) return null;
  const hit = best as { el: HTMLElement; rect: DOMRect; area: number };
  const id = hit.el.dataset.spotlightBoxId;
  if (!id) return null;
  return {
    id,
    label: hit.el.dataset.spotlightBoxLabel || id,
    rect: {
      left: hit.rect.left,
      top: hit.rect.top,
      width: hit.rect.width,
      height: hit.rect.height,
    },
  };
}

export type LivingDesignTab = 'panels' | 'spotlight' | 'saves';

export interface LivingDesignStudioProps {
  prefs: LivingDesignPrefs;
  onUpdatePref: <K extends keyof Omit<LivingDesignPrefs, 'presetId'>>(
    key: K,
    value: LivingDesignPrefs[K]
  ) => void;
  onApplyPreset: (presetId: LivingDesignPresetId) => void;
  onReset: () => void;
  /** Optional external setter for restoring full custom presets */
  onRestoreDesignPrefs?: (next: LivingDesignPrefs) => void;
  /** Optional callback whenever spotlight CSS vars change so `.lj-screen` updates live */
  onSpotlightCssVarsChange?: (vars: React.CSSProperties) => void;
  className?: string;
}

export function LivingDesignStudio({
  prefs,
  onUpdatePref,
  onApplyPreset,
  onReset,
  onRestoreDesignPrefs,
  onSpotlightCssVarsChange,
  className,
}: LivingDesignStudioProps) {
  const { resolvedTheme, setPreference } = useColorMode();
  const activeTheme = resolvedTheme === 'light' ? 'light' : 'dark';

  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<LivingDesignTab>('panels');
  const [pickMode, setPickMode] = React.useState(false);
  const [selectedPanelId, setSelectedPanelId] = React.useState<string | null>(null);
  const [selectedPanelLabel, setSelectedPanelLabel] = React.useState<string | null>(null);
  const [hoveredHit, setHoveredHit] = React.useState<SpotlightHit | null>(null);
  const [selectedRect, setSelectedRect] = React.useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  const [spotState, setSpotState] = React.useState<LivingSpotlightPrefsState>(() =>
    loadLivingSpotlightState()
  );
  const [presetNameDraft, setPresetNameDraft] = React.useState('');
  const [toast, setToast] = React.useState('');
  const [bakeStatus, setBakeStatus] = React.useState<{
    kind: 'idle' | 'saving' | 'success' | 'fallback' | 'error';
    message: string;
  }>({ kind: 'idle', message: '' });

  // Draggable floating drawer state (null = docked bottom-right)
  const drawerRef = React.useRef<HTMLElement | null>(null);
  const [drawerPos, setDrawerPos] = React.useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const dragRef = React.useRef({ active: false, offsetX: 0, offsetY: 0 });

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2200);
  }, []);

  const persistSpotState = React.useCallback((next: LivingSpotlightPrefsState) => {
    setSpotState(next);
    saveLivingSpotlightState(next);
  }, []);

  // Push active theme spotlight vars to `.lj-screen` live
  const activeGlobalSpot = spotState[activeTheme];
  const activeOverride = selectedPanelId
    ? spotState.panels[activeTheme][selectedPanelId] ?? null
    : null;
  const activeSpot = activeOverride ? activeOverride.tuning : activeGlobalSpot;
  const totalLockedPanels =
    Object.keys(spotState.panels.dark).length + Object.keys(spotState.panels.light).length;

  React.useEffect(() => {
    const vars = computeLivingSpotlightCssVars(activeGlobalSpot);
    onSpotlightCssVarsChange?.(vars);
    // Also mirror variables onto `.lj-screen` directly in case parent didn't pass callback
    const screen = document.querySelector<HTMLElement>('.lj-screen');
    if (screen) {
      for (const [k, v] of Object.entries(vars)) {
        screen.style.setProperty(k, String(v));
      }
    }
  }, [activeGlobalSpot, onSpotlightCssVarsChange]);

  // Inject live per-panel override CSS stylesheet without re-rendering cards
  React.useEffect(() => {
    const styleId = 'kurogane-living-spotlight-overrides';
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    const css = buildPerPanelOverrideCss(spotState.panels.dark, spotState.panels.light);
    if (!css) {
      if (el) el.textContent = '';
      return;
    }
    if (!el) {
      el = document.createElement('style');
      el.id = styleId;
      document.head.appendChild(el);
    }
    el.textContent = css;
  }, [spotState.panels]);

  // Sync to profile2EffectsStore when user triggers global sync
  const syncSpotlightToGlobalEffects = React.useCallback(
    (source: LivingSpotlightTuning, includeBothThemes: boolean) => {
      const accentSpec = LIVING_DESIGN_ACCENT_MAP[prefs.accent] ?? LIVING_DESIGN_ACCENT_MAP.ice;
      const c1 = source.useHslSpectrum
        ? hslToHex(source.hueBase, source.saturation, source.lightness)
        : accentSpec.hex;
      const c2 = source.useHslSpectrum
        ? hslToHex(source.hueBase + source.hueSpread * 0.33, source.saturation, source.lightness)
        : accentSpec.secondaryHex;
      const c3 = source.useHslSpectrum
        ? hslToHex(source.hueBase + source.hueSpread * 0.66, source.saturation, source.lightness)
        : c1;
      const c4 = source.useHslSpectrum
        ? hslToHex(source.hueBase + source.hueSpread, source.saturation, source.lightness)
        : c2;

      const updatedCount = applyGlowPatchGlobally(
        activeTheme,
        {
          enabled: prefs.spotlightIntensity > 0,
          borderWidth: Math.max(1, source.borderSize),
          spread: Math.max(12, Math.min(80, Math.round(source.hueSpread / 4.5))),
          blur: Math.round(source.outerGlow * 8),
          color1: c1,
          color2: c2,
          color3: c3,
          color4: c4,
        },
        includeBothThemes
      );
      persistEffectsState(true);
      return updatedCount;
    },
    [activeTheme, prefs.accent, prefs.spotlightIntensity]
  );

  const updateSpotlightPatch = React.useCallback(
    (patch: Partial<LivingSpotlightTuning>) => {
      setSpotState((prev) => {
        let next: LivingSpotlightPrefsState;
        if (selectedPanelId) {
          const bucket = prev.panels[activeTheme];
          const base = bucket[selectedPanelId]?.tuning ?? prev[activeTheme];
          next = {
            ...prev,
            panels: {
              ...prev.panels,
              [activeTheme]: {
                ...bucket,
                [selectedPanelId]: {
                  label: selectedPanelLabel || bucket[selectedPanelId]?.label || selectedPanelId,
                  tuning: sanitizeSpotlightTuning({ ...base, ...patch }, prev[activeTheme]),
                },
              },
            },
          };
        } else {
          const themes: Array<'dark' | 'light'> = prev.syncBothThemes
            ? ['dark', 'light']
            : [activeTheme];
          next = { ...prev };
          for (const t of themes) {
            next[t] = sanitizeSpotlightTuning({ ...prev[t], ...patch }, prev[t]);
          }
        }
        saveLivingSpotlightState(next);
        return next;
      });
    },
    [activeTheme, selectedPanelId, selectedPanelLabel]
  );

  const applySpotlightColorPreset = React.useCallback(
    (presetId: LivingSpotlightColorPresetId) => {
      const p = SPOTLIGHT_COLOR_PRESETS.find((x) => x.id === presetId);
      if (!p) return;
      updateSpotlightPatch({
        colorPreset: p.id,
        useHslSpectrum: p.useHslSpectrum,
        hueBase: p.hueBase,
        hueSpread: p.hueSpread,
        saturation: p.saturation,
        lightness: p.lightness,
      });
    },
    [updateSpotlightPatch]
  );

  const unlockPanel = React.useCallback(
    (id: string) => {
      const nextBucket = { ...spotState.panels[activeTheme] };
      delete nextBucket[id];
      const next: LivingSpotlightPrefsState = {
        ...spotState,
        panels: { ...spotState.panels, [activeTheme]: nextBucket },
      };
      persistSpotState(next);
      if (selectedPanelId === id) {
        setSelectedPanelId(null);
        setSelectedPanelLabel(null);
      }
      showToast('Panel reset to Global');
    },
    [activeTheme, persistSpotState, selectedPanelId, showToast, spotState]
  );

  const syncActiveSpotlightToAllPanels = React.useCallback(() => {
    const src = activeSpot;
    const themes: Array<'dark' | 'light'> = spotState.syncBothThemes
      ? ['dark', 'light']
      : [activeTheme];
    const next: LivingSpotlightPrefsState = {
      ...spotState,
      panels: { dark: { ...spotState.panels.dark }, light: { ...spotState.panels.light } },
    };
    let cleared = 0;
    for (const t of themes) {
      next[t] = { ...src };
      cleared += Object.keys(next.panels[t]).length;
      next.panels[t] = {};
    }
    persistSpotState(next);
    setSelectedPanelId(null);
    setSelectedPanelLabel(null);
    const globalCount = spotState.autoSyncGlobalEffects
      ? syncSpotlightToGlobalEffects(src, spotState.syncBothThemes)
      : 0;
    showToast(
      `Synced all panels${cleared ? ` (${cleared} unlocked)` : ''}${
        globalCount ? ` + ${globalCount} global boxes` : ''
      }`
    );
  }, [
    activeSpot,
    activeTheme,
    persistSpotState,
    showToast,
    spotState,
    syncSpotlightToGlobalEffects,
  ]);

  const handleSaveAll = React.useCallback(() => {
    saveLivingDesignPrefs(prefs);
    saveLivingSpotlightState(spotState);
    if (spotState.autoSyncGlobalEffects) {
      syncSpotlightToGlobalEffects(spotState[activeTheme], spotState.syncBothThemes);
    } else {
      persistEffectsState(true);
    }
    showToast('Saved Living & Global UI');
  }, [activeTheme, prefs, showToast, spotState, syncSpotlightToGlobalEffects]);

  const handleBakeDefaultBuild = React.useCallback(async () => {
    handleSaveAll();
    setBakeStatus({ kind: 'saving', message: 'Writing src/config/uiStyleDefaults.ts...' });
    try {
      const effectsState = getEffectsSnapshot().state;
      const aura2Tuning = loadAura2CardTuning();
      const response = await fetch('/__kurogane/bake-ui-defaults', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          effectsState,
          aura2Tuning,
          livingDesignPrefs: prefs,
          livingSpotlightPrefs: spotState,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as {
        ok?: boolean;
        revision?: number;
        error?: string;
      };
      if (!data.ok || typeof data.revision !== 'number') {
        throw new Error(data.error || 'Unexpected server response');
      }
      syncEffectsRevisionAfterBake(data.revision);
      syncAura2TuningRevisionAfterBake(data.revision);
      setBakeStatus({
        kind: 'success',
        message: `Baked Rev #${data.revision} to repo defaults (saved locally).`,
      });
    } catch {
      const bundle = JSON.stringify(
        { livingDesignPrefs: prefs, livingSpotlightPrefs: spotState },
        null,
        2
      );
      navigator.clipboard?.writeText(bundle).catch(() => {});
      setBakeStatus({
        kind: 'fallback',
        message: 'Static host: copied Living + Spotlight JSON to clipboard.',
      });
    }
  }, [handleSaveAll, prefs, spotState]);

  const handleSaveCustomPreset = React.useCallback(() => {
    const name =
      presetNameDraft.trim() || `Kurogane Custom ${spotState.customPresets.length + 1}`;
    const accentSpec = LIVING_DESIGN_ACCENT_MAP[prefs.accent] ?? LIVING_DESIGN_ACCENT_MAP.ice;
    const dot = activeSpot.useHslSpectrum
      ? hslToHex(activeSpot.hueBase, activeSpot.saturation, activeSpot.lightness)
      : accentSpec.hex;
    const entry: LivingCustomDesignPreset = {
      id: `lj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      dot,
      design: { ...prefs },
      spotlight: { ...activeSpot },
    };
    persistSpotState({
      ...spotState,
      customPresets: [...spotState.customPresets, entry],
    });
    setPresetNameDraft('');
    showToast(`Saved "${name}"`);
  }, [activeSpot, persistSpotState, prefs, presetNameDraft, showToast, spotState]);

  const handleApplyCustomPreset = React.useCallback(
    (entry: LivingCustomDesignPreset) => {
      if (onRestoreDesignPrefs) {
        onRestoreDesignPrefs(entry.design);
      } else {
        saveLivingDesignPrefs(entry.design);
      }
      updateSpotlightPatch(entry.spotlight);
      showToast(`Applied "${entry.name}"`);
    },
    [onRestoreDesignPrefs, showToast, updateSpotlightPatch]
  );

  const handleDeleteCustomPreset = React.useCallback(
    (id: string) => {
      persistSpotState({
        ...spotState,
        customPresets: spotState.customPresets.filter((p) => p.id !== id),
      });
    },
    [persistSpotState, spotState]
  );

  const handleCopyJson = React.useCallback(() => {
    const payload = {
      theme: activeTheme,
      design: prefs,
      spotlight: spotState,
    };
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2)).catch(() => {});
    showToast('Copied JSON');
  }, [activeTheme, prefs, showToast, spotState]);

  const handleResetAll = React.useCallback(() => {
    onReset();
    const resetSpot: LivingSpotlightPrefsState = {
      dark: { ...DEFAULT_SPOTLIGHT_TUNING_DARK },
      light: { ...DEFAULT_SPOTLIGHT_TUNING_LIGHT },
      panels: { dark: {}, light: {} },
      syncBothThemes: false,
      autoSyncGlobalEffects: true,
      customPresets: spotState.customPresets,
    };
    persistSpotState(resetSpot);
    setSelectedPanelId(null);
    setSelectedPanelLabel(null);
    showToast('Reset to Pitch Kurogane');
  }, [onReset, persistSpotState, showToast, spotState.customPresets]);

  // Keep draggable panel inside viewport on window resize
  React.useEffect(() => {
    const onResize = () => {
      setDrawerPos((prev) => {
        if (!prev || !drawerRef.current) return prev;
        const rect = drawerRef.current.getBoundingClientRect();
        const maxX = Math.max(8, window.innerWidth - rect.width - 8);
        const maxY = Math.max(8, window.innerHeight - 64);
        return {
          x: Math.max(8, Math.min(maxX, prev.x)),
          y: Math.max(8, Math.min(maxY, prev.y)),
        };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Track selected Spotlight card bounding box while editing
  const syncSelectedRect = React.useCallback(() => {
    if (!open || !selectedPanelId) {
      setSelectedRect(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(
      `[data-spotlight-box-id="${CSS.escape(selectedPanelId)}"]`
    );
    if (!el) {
      setSelectedRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setSelectedRect({ left: r.left, top: r.top, width: r.width, height: r.height });
  }, [open, selectedPanelId]);

  React.useEffect(() => {
    syncSelectedRect();
    if (!open || !selectedPanelId) return;
    window.addEventListener('scroll', syncSelectedRect, true);
    window.addEventListener('resize', syncSelectedRect);
    return () => {
      window.removeEventListener('scroll', syncSelectedRect, true);
      window.removeEventListener('resize', syncSelectedRect);
    };
  }, [open, selectedPanelId, syncSelectedRect]);

  // Escape key closes Pick Mode first, then drawer
  React.useEffect(() => {
    if (!open && !pickMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pickMode) setPickMode(false);
        else setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, pickMode]);

  // Capture-phase Element Inspector for picking ANY SpotlightGlowCard on screen
  React.useEffect(() => {
    if (!pickMode) {
      setHoveredHit(null);
      document.body.style.cursor = '';
      return;
    }
    document.body.style.cursor = 'crosshair';
    const onMove = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-living-editor-chrome="true"]')) {
        setHoveredHit(null);
        return;
      }
      setHoveredHit(findDeepestSpotlightAtPoint(e.clientX, e.clientY));
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-living-editor-chrome="true"]')) return;
      const hit = findDeepestSpotlightAtPoint(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      setHoveredHit(null);
      setPickMode(false);
      setSelectedPanelId(hit.id);
      setSelectedPanelLabel(hit.label);
      setOpen(true);
      setTab('spotlight');
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-living-editor-chrome="true"]')) return;
      const hit = findDeepestSpotlightAtPoint(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('click', onClick, true);
    return () => {
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('click', onClick, true);
    };
  }, [pickMode]);

  // Drag handlers for moving the studio anywhere on screen
  const handleDragDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (!drawerRef.current) return;
    const rect = drawerRef.current.getBoundingClientRect();
    dragRef.current = {
      active: true,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    };
    setDrawerPos({ x: rect.left, y: rect.top });
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !drawerRef.current) return;
    const rect = drawerRef.current.getBoundingClientRect();
    const maxX = Math.max(8, window.innerWidth - rect.width - 8);
    const maxY = Math.max(8, window.innerHeight - 64);
    setDrawerPos({
      x: Math.max(8, Math.min(maxX, e.clientX - dragRef.current.offsetX)),
      y: Math.max(8, Math.min(maxY, e.clientY - dragRef.current.offsetY)),
    });
  };

  const handleDragUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const activeAccent =
    LIVING_DESIGN_ACCENT_MAP[prefs.accent] ?? LIVING_DESIGN_ACCENT_MAP.ice;

  const previewStyle = computeLivingSpotlightCssVars(activeSpot);
  const portalStyle: React.CSSProperties = {
    ...computeLivingDesignCssVars(prefs),
    ...computeLivingSpotlightCssVars(activeGlobalSpot),
  };

  return (
    <div
      className={`lui-scope lui-design-wrap${className ? ` ${className}` : ''}`}
      data-living-editor-chrome="true"
    >
      {/* Top-Bar UI Editor Trigger (right next to Voice / T / Sound / Theme) */}
      <button
        type="button"
        className="lui-design-trigger"
        data-testid="living-design-studio-btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open Living Japanese UI Editor"
        onClick={() => setOpen((v) => !v)}
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
        <span>UI Editor</span>
        <span
          className="lui-design-trigger-dot"
          style={{ background: activeAccent.hex }}
          aria-hidden="true"
        />
        {totalLockedPanels > 0 && (
          <span className="lui-design-trigger-badge" aria-hidden="true">
            {totalLockedPanels}
          </span>
        )}
      </button>

      {/* Portal floating dock, inspector overlays & draggable drawer directly to body
          so parent transform animations (.animate-fade-up) never trap position: fixed */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            className="lui-scope lui-design-wrap lui-design-portal"
            data-living-editor-chrome="true"
            style={portalStyle}
          >
            {/* Bottom-Right Floating Quick Dock (Inspect Panel + UI Editor) */}
            {!open && (
        <div
          className="lui-design-dock"
          data-living-editor-chrome="true"
          data-testid="living-ui-editor-dock"
        >
          <button
            type="button"
            className="lui-design-dock-btn"
            data-active={pickMode ? 'true' : undefined}
            data-testid="living-inspect-panel-btn"
            onClick={() => setPickMode((v) => !v)}
            title="Inspect Panel: click any Spotlight card to customize it individually"
          >
            <Crosshair size={14} aria-hidden="true" />
            <span>{pickMode ? 'Picking...' : 'Inspect Panel'}</span>
          </button>
          <button
            type="button"
            className="lui-design-dock-btn lui-design-dock-btn-primary"
            data-testid="living-open-editor-dock-btn"
            onClick={() => setOpen(true)}
            title="Open draggable Living Japanese UI & Spotlight Editor"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>UI Editor</span>
            {totalLockedPanels > 0 && (
              <span className="lui-design-trigger-badge">
                <Lock size={9} aria-hidden="true" />
                {totalLockedPanels}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Element Inspector Hover Overlay */}
      {pickMode && hoveredHit && (
        <div
          aria-hidden="true"
          className="lui-inspector-hover"
          style={{
            left: hoveredHit.rect.left - 2,
            top: hoveredHit.rect.top - 2,
            width: hoveredHit.rect.width + 4,
            height: hoveredHit.rect.height + 4,
          }}
        >
          <span
            className="lui-inspector-tag"
            style={{ top: hoveredHit.rect.top < 36 ? 6 : -26 }}
          >
            Click to edit: {hoveredHit.label}
          </span>
        </div>
      )}

      {/* Persistent Selection Frame */}
      {open && !pickMode && selectedPanelId && selectedRect && (
        <div
          aria-hidden="true"
          className="lui-inspector-selected"
          style={{
            left: selectedRect.left - 2,
            top: selectedRect.top - 2,
            width: selectedRect.width + 4,
            height: selectedRect.height + 4,
          }}
        >
          <span
            className="lui-inspector-tag"
            style={{ top: selectedRect.top < 34 ? 6 : -24, right: 0, left: 'auto' }}
          >
            <Lock size={10} aria-hidden="true" />
            Editing: {selectedPanelLabel}
          </span>
        </div>
      )}

      {/* Pick Mode Status Banner */}
      {pickMode && (
        <div
          className="lui-inspector-banner"
          data-living-editor-chrome="true"
          data-testid="living-pick-mode-banner"
        >
          <Crosshair size={14} aria-hidden="true" />
          <span>
            {hoveredHit
              ? `Click to edit "${hoveredHit.label}"`
              : 'Hover & click any Spotlight card or panel to customize it'}
          </span>
          <button type="button" onClick={() => setPickMode(false)}>
            Done (Esc)
          </button>
        </div>
      )}

      {/* Draggable Floating Living UI & Spotlight Editor Drawer */}
      {open && (
        <aside
          ref={drawerRef}
          role="dialog"
          aria-label="Living Japanese UI & Spotlight Editor"
          className={`lui-design-drawer${isDragging ? ' is-dragging' : ''}`}
          data-living-editor-chrome="true"
          data-testid="living-design-studio-popover"
          style={
            drawerPos
              ? {
                  left: `${drawerPos.x}px`,
                  top: `${drawerPos.y}px`,
                  right: 'auto',
                  bottom: 'auto',
                }
              : undefined
          }
        >
          {/* Draggable Header */}
          <div
            className="lui-design-head lui-design-drag-handle"
            data-testid="ui-editor-drag-handle"
            onPointerDown={handleDragDown}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragUp}
            onPointerCancel={handleDragUp}
            title="Drag header to move the UI Editor anywhere on screen"
          >
            <div className="lui-design-title-group">
              <GripHorizontal size={15} className="lui-design-grip-icon" aria-hidden="true" />
              <Palette size={15} className="lui-design-head-icon" aria-hidden="true" />
              <div>
                <div className="lui-design-kicker">KUROGANE ATELIER</div>
                <strong className="lui-design-title">Living UI & Spotlight Editor</strong>
              </div>
            </div>
            <div className="lui-design-head-actions">
              {drawerPos && (
                <button
                  type="button"
                  className="lui-design-icon-btn"
                  data-testid="living-editor-dock-reset"
                  onClick={() => setDrawerPos(null)}
                  title="Dock back to bottom-right"
                >
                  Dock
                </button>
              )}
              <button
                type="button"
                className="lui-design-icon-btn"
                data-testid="design-reset-btn"
                title="Reset to Pitch Kurogane defaults"
                onClick={handleResetAll}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                className="lui-design-close-btn"
                aria-label="Close UI Editor"
                onClick={() => {
                  setOpen(false);
                  setPickMode(false);
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Theme Profile Bar */}
          <div className="lui-design-theme-bar">
            <span className="lui-design-theme-label">Theme Profile</span>
            <div className="lui-design-theme-btns">
              <button
                type="button"
                data-active={activeTheme === 'dark' ? 'true' : undefined}
                onClick={() => setPreference('dark')}
              >
                <Moon size={11} aria-hidden="true" />
                Dark
              </button>
              <button
                type="button"
                data-active={activeTheme === 'light' ? 'true' : undefined}
                onClick={() => setPreference('light')}
              >
                <Sun size={11} aria-hidden="true" />
                Light
              </button>
              <button
                type="button"
                data-active={pickMode ? 'true' : undefined}
                data-testid="living-editor-pick-btn"
                onClick={() => setPickMode((v) => !v)}
                title="Pick any panel on screen"
              >
                <Crosshair size={11} aria-hidden="true" />
                Inspect
              </button>
            </div>
          </div>

          {/* 3-Tab Switcher */}
          <div className="lui-design-tabs" role="tablist" aria-label="Editor sections">
            {(
              [
                { id: 'panels', label: 'Panels' },
                { id: 'spotlight', label: 'Spotlight Cards' },
                { id: 'saves', label: 'Global & Saves' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                data-active={tab === t.id ? 'true' : undefined}
                data-testid={`living-editor-tab-${t.id}`}
                onClick={() => setTab(t.id)}
              >
                {t.id === 'spotlight' && <Sparkles size={11} aria-hidden="true" />}
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: PANELS (Obsidian Depth, Glass Blur, Folder Lift, Radius, Quick Spotlight) */}
          {tab === 'panels' && (
            <div className="lui-design-tabpanel">
              <div className="lui-design-section">
                <div className="lui-design-section-label">Curated Presets</div>
                <div className="lui-design-presets">
                  {LIVING_DESIGN_PRESETS.map((preset) => {
                    const isSelected = prefs.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className="lui-design-preset-btn"
                        data-active={isSelected ? 'true' : undefined}
                        data-testid={`design-preset-${preset.id}`}
                        aria-pressed={isSelected}
                        onClick={() => onApplyPreset(preset.id)}
                      >
                        <span className="lui-design-preset-name">{preset.name}</span>
                        <span className="lui-design-preset-tag">{preset.tagline}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lui-design-section">
                <div className="lui-design-section-label">Accent Signature</div>
                <div className="lui-design-accents" role="radiogroup" aria-label="Accent signature">
                  {LIVING_DESIGN_ACCENTS.map((acc) => {
                    const isSelected = prefs.accent === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className="lui-design-accent-btn"
                        data-active={isSelected ? 'true' : undefined}
                        data-testid={`design-accent-${acc.id}`}
                        onClick={() => onUpdatePref('accent', acc.id)}
                      >
                        <span
                          className="lui-design-accent-swatch"
                          style={{ background: acc.hex }}
                          aria-hidden="true"
                        >
                          {isSelected ? <Check size={10} strokeWidth={3} /> : null}
                        </span>
                        <span className="lui-design-accent-label">{acc.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lui-design-section lui-design-sliders">
                <FluxVolumeSlider
                  label="Pitch Depth"
                  sublabel="Void #030304 to Deep Obsidian"
                  value={prefs.pitchDepth}
                  min={LIVING_DESIGN_BOUNDS.pitchDepth.min}
                  max={LIVING_DESIGN_BOUNDS.pitchDepth.max}
                  step={LIVING_DESIGN_BOUNDS.pitchDepth.step}
                  size="sm"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => String(Math.round(v))}
                  data-testid="design-slider-pitch"
                  onChange={(next) => onUpdatePref('pitchDepth', next)}
                  onDoubleClickReset={() =>
                    onUpdatePref('pitchDepth', DEFAULT_LIVING_DESIGN_PREFS.pitchDepth)
                  }
                />

                <FluxVolumeSlider
                  label="Card Contrast"
                  value={prefs.cardContrast}
                  min={LIVING_DESIGN_BOUNDS.cardContrast.min}
                  max={LIVING_DESIGN_BOUNDS.cardContrast.max}
                  step={LIVING_DESIGN_BOUNDS.cardContrast.step}
                  size="sm"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => String(Math.round(v))}
                  data-testid="design-slider-contrast"
                  onChange={(next) => onUpdatePref('cardContrast', next)}
                  onDoubleClickReset={() =>
                    onUpdatePref('cardContrast', DEFAULT_LIVING_DESIGN_PREFS.cardContrast)
                  }
                />

                <FluxVolumeSlider
                  label="Glass Blur"
                  value={prefs.glassBlur}
                  min={LIVING_DESIGN_BOUNDS.glassBlur.min}
                  max={LIVING_DESIGN_BOUNDS.glassBlur.max}
                  step={LIVING_DESIGN_BOUNDS.glassBlur.step}
                  size="sm"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => `${Math.round(v)} px`}
                  data-testid="design-slider-blur"
                  onChange={(next) => onUpdatePref('glassBlur', next)}
                  onDoubleClickReset={() =>
                    onUpdatePref('glassBlur', DEFAULT_LIVING_DESIGN_PREFS.glassBlur)
                  }
                />

                <FluxVolumeSlider
                  label="Spotlight Intensity"
                  value={prefs.spotlightIntensity}
                  min={LIVING_DESIGN_BOUNDS.spotlightIntensity.min}
                  max={LIVING_DESIGN_BOUNDS.spotlightIntensity.max}
                  step={LIVING_DESIGN_BOUNDS.spotlightIntensity.step}
                  size="sm"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#6366f1"
                  fluxTo="#74e1ff"
                  formatValue={(v) => `${Math.round(v)}%`}
                  data-testid="design-slider-spotlight"
                  onChange={(next) => onUpdatePref('spotlightIntensity', next)}
                  onDoubleClickReset={() =>
                    onUpdatePref(
                      'spotlightIntensity',
                      DEFAULT_LIVING_DESIGN_PREFS.spotlightIntensity
                    )
                  }
                />

                <FluxVolumeSlider
                  label="Folder Hover Lift"
                  value={prefs.folderHoverLift}
                  min={LIVING_DESIGN_BOUNDS.folderHoverLift.min}
                  max={LIVING_DESIGN_BOUNDS.folderHoverLift.max}
                  step={LIVING_DESIGN_BOUNDS.folderHoverLift.step}
                  unityMark={125}
                  size="sm"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#059669"
                  fluxTo="#68e6b0"
                  formatValue={(v) => `${Math.round(v)}%`}
                  data-testid="design-slider-lift"
                  onChange={(next) => onUpdatePref('folderHoverLift', next)}
                  onDoubleClickReset={() =>
                    onUpdatePref(
                      'folderHoverLift',
                      DEFAULT_LIVING_DESIGN_PREFS.folderHoverLift
                    )
                  }
                />

                <FluxVolumeSlider
                  label="Corner Radius"
                  value={prefs.cornerRadius}
                  min={LIVING_DESIGN_BOUNDS.cornerRadius.min}
                  max={LIVING_DESIGN_BOUNDS.cornerRadius.max}
                  step={LIVING_DESIGN_BOUNDS.cornerRadius.step}
                  size="sm"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#d97706"
                  fluxTo="#fde68a"
                  formatValue={(v) => `${Math.round(v)} px`}
                  data-testid="design-slider-radius"
                  onChange={(next) => onUpdatePref('cornerRadius', next)}
                  onDoubleClickReset={() =>
                    onUpdatePref('cornerRadius', DEFAULT_LIVING_DESIGN_PREFS.cornerRadius)
                  }
                />
              </div>
            </div>
          )}

          {/* TAB 2: SPOTLIGHT CARDS (Full @jahed/spotlight-card Controls + Live Preview) */}
          {tab === 'spotlight' && (
            <div className="lui-design-tabpanel">
              {/* Scope Isolation Bar */}
              <div className="lui-design-scope-bar">
                {selectedPanelId ? (
                  <>
                    <span className="lui-design-scope-text">
                      <Lock size={11} aria-hidden="true" />
                      Panel: <strong>{selectedPanelLabel}</strong>
                    </span>
                    <button
                      type="button"
                      className="lui-design-mini-btn"
                      onClick={() => {
                        setSelectedPanelId(null);
                        setSelectedPanelLabel(null);
                      }}
                    >
                      Global
                    </button>
                  </>
                ) : (
                  <>
                    <span className="lui-design-scope-text">
                      Global Scope ({activeTheme}) · All Spotlight Cards
                    </span>
                    <button
                      type="button"
                      className="lui-design-mini-btn"
                      data-testid="living-sync-all-panels-btn"
                      onClick={syncActiveSpotlightToAllPanels}
                    >
                      Sync All
                    </button>
                  </>
                )}
              </div>

              {/* Interactive Live Preview */}
              <div className="lui-design-preview-wrap">
                <SpotlightGlowCard
                  padding="sm"
                  spotlightId="__preview_card__"
                  spotlightLabel="Live Preview"
                  style={previewStyle}
                  className="lui-design-preview-card"
                >
                  <div className="lui-design-preview-inner">
                    <span className="lui-design-preview-kicker">SPOTLIGHT LIVE PREVIEW</span>
                    <strong lang="ja">生きた日本語 · 黒鉄</strong>
                    <span className="lui-design-preview-sub">
                      Move cursor over this card to feel border, light & bloom live.
                    </span>
                  </div>
                </SpotlightGlowCard>
              </div>

              {/* Color Presets from spotlight-cards.txt */}
              <div className="lui-design-section">
                <div className="lui-design-section-label">Spotlight Color Preset</div>
                <div className="lui-design-color-chips">
                  {SPOTLIGHT_COLOR_PRESETS.map((p) => {
                    const active = activeSpot.colorPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        data-active={active ? 'true' : undefined}
                        data-testid={`spotlight-preset-${p.id}`}
                        onClick={() => applySpotlightColorPreset(p.id)}
                      >
                        <i style={{ background: p.dot }} aria-hidden="true" />
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* All Spotlight Card Sliders */}
              <div className="lui-design-section lui-design-sliders">
                <label className="lui-design-check-row">
                  <input
                    type="checkbox"
                    data-testid="spotlight-hsl-toggle"
                    checked={activeSpot.useHslSpectrum}
                    onChange={(e) =>
                      updateSpotlightPatch({ useHslSpectrum: e.target.checked })
                    }
                  />
                  <span>Enable full HSL spectrum sweep (spotlight-cards.txt)</span>
                </label>

                <FluxVolumeSlider
                  label="Spotlight Intensity"
                  value={prefs.spotlightIntensity}
                  min={0}
                  max={100}
                  step={1}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#6366f1"
                  fluxTo="#74e1ff"
                  formatValue={(v) => `${Math.round(v)}%`}
                  data-testid="spotlight-slider-intensity"
                  onChange={(next) => onUpdatePref('spotlightIntensity', next)}
                />

                <FluxVolumeSlider
                  label="Hue Base"
                  value={activeSpot.hueBase}
                  min={LIVING_SPOTLIGHT_BOUNDS.hueBase.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.hueBase.max}
                  step={1}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => `${Math.round(v)} deg`}
                  data-testid="spotlight-slider-hue-base"
                  onChange={(next) =>
                    updateSpotlightPatch({ useHslSpectrum: true, hueBase: next })
                  }
                />

                <FluxVolumeSlider
                  label="Hue Spread"
                  value={activeSpot.hueSpread}
                  min={LIVING_SPOTLIGHT_BOUNDS.hueSpread.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.hueSpread.max}
                  step={1}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => `${Math.round(v)} deg`}
                  data-testid="spotlight-slider-hue-spread"
                  onChange={(next) =>
                    updateSpotlightPatch({ useHslSpectrum: true, hueSpread: next })
                  }
                />

                <FluxVolumeSlider
                  label="Saturation"
                  value={activeSpot.saturation}
                  min={LIVING_SPOTLIGHT_BOUNDS.saturation.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.saturation.max}
                  step={1}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#be185d"
                  fluxTo="#f9a8d4"
                  formatValue={(v) => `${Math.round(v)}%`}
                  data-testid="spotlight-slider-saturation"
                  onChange={(next) =>
                    updateSpotlightPatch({ useHslSpectrum: true, saturation: next })
                  }
                />

                <FluxVolumeSlider
                  label="Lightness"
                  value={activeSpot.lightness}
                  min={LIVING_SPOTLIGHT_BOUNDS.lightness.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.lightness.max}
                  step={1}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#d97706"
                  fluxTo="#fde68a"
                  formatValue={(v) => `${Math.round(v)}%`}
                  data-testid="spotlight-slider-lightness"
                  onChange={(next) =>
                    updateSpotlightPatch({ useHslSpectrum: true, lightness: next })
                  }
                />

                <FluxVolumeSlider
                  label="Spotlight Size"
                  value={activeSpot.spotlightSize}
                  min={LIVING_SPOTLIGHT_BOUNDS.spotlightSize.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.spotlightSize.max}
                  step={10}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => `${Math.round(v)} px`}
                  data-testid="spotlight-slider-size"
                  onChange={(next) => updateSpotlightPatch({ spotlightSize: next })}
                />

                <FluxVolumeSlider
                  label="Border Width"
                  value={activeSpot.borderSize}
                  min={LIVING_SPOTLIGHT_BOUNDS.borderSize.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.borderSize.max}
                  step={0.5}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => `${v.toFixed(1)} px`}
                  data-testid="spotlight-slider-border"
                  onChange={(next) => updateSpotlightPatch({ borderSize: next })}
                />

                <FluxVolumeSlider
                  label="Surface Glow Opacity"
                  value={activeSpot.bgSpotOpacity}
                  min={LIVING_SPOTLIGHT_BOUNDS.bgSpotOpacity.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.bgSpotOpacity.max}
                  step={0.01}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#059669"
                  fluxTo="#68e6b0"
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  data-testid="spotlight-slider-bg-opacity"
                  onChange={(next) => updateSpotlightPatch({ bgSpotOpacity: next })}
                />

                <FluxVolumeSlider
                  label="Border Glow Opacity"
                  value={activeSpot.borderSpotOpacity}
                  min={LIVING_SPOTLIGHT_BOUNDS.borderSpotOpacity.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.borderSpotOpacity.max}
                  step={0.02}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#059669"
                  fluxTo="#68e6b0"
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  data-testid="spotlight-slider-border-opacity"
                  onChange={(next) => updateSpotlightPatch({ borderSpotOpacity: next })}
                />

                <FluxVolumeSlider
                  label="White Core Rim Light"
                  value={activeSpot.borderLightOpacity}
                  min={LIVING_SPOTLIGHT_BOUNDS.borderLightOpacity.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.borderLightOpacity.max}
                  step={0.02}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#71717a"
                  fluxTo="#ffffff"
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  data-testid="spotlight-slider-border-light"
                  onChange={(next) => updateSpotlightPatch({ borderLightOpacity: next })}
                />

                <FluxVolumeSlider
                  label="Outer Halo Bloom"
                  value={activeSpot.outerGlow}
                  min={LIVING_SPOTLIGHT_BOUNDS.outerGlow.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.outerGlow.max}
                  step={0.05}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  fluxFrom="#7c3aed"
                  fluxTo="#d8b4fe"
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  data-testid="spotlight-slider-outer"
                  onChange={(next) => updateSpotlightPatch({ outerGlow: next })}
                />

                <FluxVolumeSlider
                  label="Glass Backdrop Tint"
                  value={activeSpot.backdropAlpha}
                  min={LIVING_SPOTLIGHT_BOUNDS.backdropAlpha.min}
                  max={LIVING_SPOTLIGHT_BOUNDS.backdropAlpha.max}
                  step={0.02}
                  size="xs"
                  showScale={false}
                  showBoostBadge={false}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  data-testid="spotlight-slider-backdrop"
                  onChange={(next) => updateSpotlightPatch({ backdropAlpha: next })}
                />
              </div>

              {/* Per-Panel Overrides */}
              {Object.keys(spotState.panels[activeTheme]).length > 0 && (
                <div className="lui-design-section">
                  <div className="lui-design-section-label">
                    Locked Panels ({Object.keys(spotState.panels[activeTheme]).length})
                  </div>
                  <div className="lui-design-locked-list">
                    {Object.entries(spotState.panels[activeTheme]).map(([id, entry]) => (
                      <div key={id} className="lui-design-locked-row">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPanelId(id);
                            setSelectedPanelLabel(entry.label);
                          }}
                        >
                          <Lock size={10} aria-hidden="true" />
                          <span>{entry.label}</span>
                        </button>
                        <button
                          type="button"
                          title="Reset panel back to Global"
                          onClick={() => unlockPanel(id)}
                        >
                          <Unlock size={11} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: GLOBAL SYNC, CUSTOM PRESETS & DEFAULT BUILD BAKER */}
          {tab === 'saves' && (
            <div className="lui-design-tabpanel">
              <div className="lui-design-section">
                <div className="lui-design-section-label">Global Sync Options</div>
                <label className="lui-design-check-row">
                  <input
                    type="checkbox"
                    data-testid="living-sync-both-themes"
                    checked={spotState.syncBothThemes}
                    onChange={(e) =>
                      persistSpotState({ ...spotState, syncBothThemes: e.target.checked })
                    }
                  />
                  <span>Sync Spotlight slider edits to both Dark & Light themes</span>
                </label>
                <label className="lui-design-check-row">
                  <input
                    type="checkbox"
                    data-testid="living-auto-sync-global"
                    checked={spotState.autoSyncGlobalEffects}
                    onChange={(e) =>
                      persistSpotState({
                        ...spotState,
                        autoSyncGlobalEffects: e.target.checked,
                      })
                    }
                  />
                  <span>Mirror Save All into Kurogane Global Effects Store</span>
                </label>
              </div>

              <div className="lui-design-section">
                <div className="lui-design-section-label">Save Custom Preset</div>
                <div className="lui-design-preset-save-row">
                  <input
                    type="text"
                    placeholder="Preset name..."
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveCustomPreset();
                    }}
                  />
                  <button
                    type="button"
                    data-testid="living-save-custom-preset-btn"
                    onClick={handleSaveCustomPreset}
                  >
                    <Save size={12} aria-hidden="true" />
                    Save
                  </button>
                </div>
                {spotState.customPresets.length > 0 && (
                  <div className="lui-design-locked-list">
                    {spotState.customPresets.map((p) => (
                      <div key={p.id} className="lui-design-locked-row">
                        <button type="button" onClick={() => handleApplyCustomPreset(p)}>
                          <i
                            style={{
                              width: 9,
                              height: 9,
                              borderRadius: 99,
                              background: p.dot,
                              display: 'inline-block',
                              flex: 'none',
                            }}
                          />
                          <span>{p.name}</span>
                        </button>
                        <button
                          type="button"
                          title="Delete preset"
                          onClick={() => handleDeleteCustomPreset(p.id)}
                        >
                          <Trash2 size={11} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lui-design-section lui-design-actions-grid">
                <button
                  type="button"
                  className="lui-design-action-btn"
                  data-testid="living-sync-global-btn"
                  onClick={() => {
                    const count = syncSpotlightToGlobalEffects(
                      activeSpot,
                      spotState.syncBothThemes
                    );
                    showToast(`Synced to global (${count} locked boxes)`);
                  }}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  Sync Spotlight to Global Store
                </button>
                <button
                  type="button"
                  className="lui-design-action-btn"
                  data-testid="living-copy-json-btn"
                  onClick={handleCopyJson}
                >
                  <Copy size={13} aria-hidden="true" />
                  Copy Config JSON
                </button>
                <button
                  type="button"
                  className="lui-design-action-btn lui-design-action-primary"
                  data-testid="living-bake-defaults-btn"
                  disabled={bakeStatus.kind === 'saving'}
                  onClick={handleBakeDefaultBuild}
                >
                  <Save size={13} aria-hidden="true" />
                  {bakeStatus.kind === 'saving'
                    ? 'Baking...'
                    : 'Bake as Universal Default Build'}
                </button>
                {bakeStatus.message && (
                  <div
                    className="lui-design-bake-status"
                    data-kind={bakeStatus.kind}
                    data-testid="living-bake-defaults-status"
                  >
                    {bakeStatus.message}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Persistent Footer */}
          <div className="lui-design-foot">
            <span className="lui-design-foot-msg">
              {toast ||
                (prefs.presetId === 'custom'
                  ? 'Custom · Auto-saved'
                  : `${
                      LIVING_DESIGN_PRESETS.find((p) => p.id === prefs.presetId)?.name ?? 'Saved'
                    } · Auto-saved`)}
            </span>
            <button
              type="button"
              className="lui-design-save-all-btn"
              data-testid="living-editor-save-all-btn"
              onClick={handleSaveAll}
            >
              <Save size={12} aria-hidden="true" />
              Save All
            </button>
          </div>
        </aside>
      )}
          </div>,
          document.body
        )}
    </div>
  );
}

export default LivingDesignStudio;
