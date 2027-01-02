import { useEffect, useState } from 'react';
import { type ResolvedTheme } from './colorMode';
import {
  DEFAULT_SHADER_TUNING,
  type ShaderTuningParams,
} from '../components/ui/ShaderAnimation';
import {
  DEFAULT_NEON_KATAKANA_PALETTE,
  type NeonKatakanaPalette,
} from '../components/ui/NeonKatakanaPreloader';
import {
  BAKED_UI_EFFECTS_STATE,
  UI_STYLE_DEFAULTS_REVISION,
} from '../config/uiStyleDefaults';

// ---------------------------------------------------------------------------
// 1. Glow Border Types & Dual-Theme Defaults
// ---------------------------------------------------------------------------
export interface GlowingEffectTuning {
  enabled: boolean;
  variant: 'default' | 'white';
  glow: boolean;
  blur: number;
  inactiveZone: number;
  proximity: number;
  spread: number;
  movementDuration: number;
  borderWidth: number;
  color1: string;
  color2: string;
  color3: string;
  color4: string;
}

export const DEFAULT_GLOW_DARK: GlowingEffectTuning = {
  enabled: false,
  variant: 'default',
  glow: false,
  blur: 0,
  inactiveZone: 0.01,
  proximity: 64,
  spread: 40,
  movementDuration: 1.4,
  borderWidth: 2,
  color1: '#dd7bbb',
  color2: '#d79f1e',
  color3: '#5a922c',
  color4: '#4c7894',
};

export const DEFAULT_GLOW_LIGHT: GlowingEffectTuning = {
  enabled: false,
  variant: 'default',
  glow: false,
  blur: 0,
  inactiveZone: 0.01,
  proximity: 72,
  spread: 44,
  movementDuration: 1.2,
  borderWidth: 2,
  color1: '#6366f1',
  color2: '#e11d48',
  color3: '#0284c7',
  color4: '#d97706',
};

export const GLOWING_TUNING_PRESETS: Record<
  string,
  { label: string; dot: string; params: Partial<GlowingEffectTuning> }
> = {
  original: {
    label: 'Original Prism',
    dot: '#dd7bbb',
    params: {
      variant: 'default',
      color1: '#dd7bbb',
      color2: '#d79f1e',
      color3: '#5a922c',
      color4: '#4c7894',
      spread: 40,
      borderWidth: 2,
      blur: 0,
    },
  },
  editorialInk: {
    label: 'Editorial Indigo',
    dot: '#6366f1',
    params: {
      variant: 'default',
      color1: '#4f46e5',
      color2: '#e11d48',
      color3: '#0284c7',
      color4: '#0f172a',
      spread: 44,
      borderWidth: 2,
      blur: 0,
    },
  },
  kuroganeCrimson: {
    label: 'Kurogane Crimson',
    dot: '#ff3b4e',
    params: {
      variant: 'default',
      color1: '#ff3b4e',
      color2: '#ff8a3d',
      color3: '#f5d076',
      color4: '#b91c1c',
      spread: 44,
      borderWidth: 2,
      blur: 0,
    },
  },
  cosmicViolet: {
    label: 'Cosmic Violet',
    dot: '#a855f7',
    params: {
      variant: 'default',
      color1: '#a855f7',
      color2: '#38bdf8',
      color3: '#e879f9',
      color4: '#6366f1',
      spread: 46,
      borderWidth: 2,
      blur: 0,
    },
  },
  cyberCyan: {
    label: 'Cyber Cyan',
    dot: '#22c8ff',
    params: {
      variant: 'default',
      color1: '#22c8ff',
      color2: '#0284c7',
      color3: '#ff2742',
      color4: '#0ea5e9',
      spread: 42,
      borderWidth: 2,
      blur: 0,
    },
  },
  noirSilver: {
    label: 'Noir Silver',
    dot: '#d4d4d8',
    params: {
      variant: 'default',
      color1: '#ffffff',
      color2: '#a1a1aa',
      color3: '#52525b',
      color4: '#e4e4e7',
      spread: 38,
      borderWidth: 1.5,
      blur: 0,
    },
  },
};

// ---------------------------------------------------------------------------
// 2. Hover Light (FlameButton & Mode 1/2 Tiles) Types & Dual-Theme Defaults
// ---------------------------------------------------------------------------
export interface FlameTuningParams {
  enabled: boolean;
  /** Button surface fill color */
  buttonBg: string;
  /** Button label text color */
  textColor: string;
  /** Hot inner spotlight core */
  coreColor: string;
  /** Mid flame / light color */
  midColor: string;
  /** Outer light halo color */
  outerColor: string;
  /** Outer bleeding edge glow */
  edgeBleedColor: string;
  /** Inner hot core diameter in px */
  coreSize: number;
  /** Soft secondary halo width in px */
  haloWidth: number;
  /** Soft secondary halo height in px */
  haloHeight: number;
  /** Inner hover light intensity (0.1 - 1.0) */
  innerOpacity: number;
  /** Outer bleeding edge glow multiplier (0.0 - 1.5) */
  edgeOpacity: number;
  /** Halo blur in px */
  blurPx: number;
  /** Fade-out duration in ms when mouse leaves (fixes leftover glow cleanly) */
  fadeDurationMs: number;
}

export const DEFAULT_FLAME_DARK: FlameTuningParams = {
  enabled: true,
  buttonBg: '#050505',
  textColor: '#fafafa',
  coreColor: '#fffff5',
  midColor: '#ffaa81',
  outerColor: '#ffda9f',
  edgeBleedColor: '#ff8830',
  coreSize: 121,
  haloWidth: 204,
  haloHeight: 103,
  innerOpacity: 1.0,
  edgeOpacity: 1.0,
  blurPx: 5,
  fadeDurationMs: 220,
};

export const DEFAULT_FLAME_LIGHT: FlameTuningParams = {
  enabled: true,
  buttonBg: '#050505',
  textColor: '#fafafa',
  coreColor: '#fffff5',
  midColor: '#ffaa81',
  outerColor: '#ffda9f',
  edgeBleedColor: '#ff8830',
  coreSize: 121,
  haloWidth: 204,
  haloHeight: 103,
  innerOpacity: 1.0,
  edgeOpacity: 1.0,
  blurPx: 5,
  fadeDurationMs: 220,
};

export const FLAME_TUNING_PRESETS: Record<
  string,
  { label: string; dot: string; params: Partial<FlameTuningParams> }
> = {
  originalBlack: {
    label: 'Original Light (Black)',
    dot: '#ffaa81',
    params: { ...DEFAULT_FLAME_DARK },
  },
  ceramicContrast: {
    label: 'Ceramic Light Contrast',
    dot: '#6366f1',
    params: { ...DEFAULT_FLAME_LIGHT },
  },
  inkFlareLight: {
    label: 'Amber Ink (Light)',
    dot: '#ea580c',
    params: {
      buttonBg: '#ffffff',
      textColor: '#0f172a',
      coreColor: '#ea580c',
      midColor: '#f97316',
      outerColor: '#fbbf24',
      edgeBleedColor: '#dc2626',
      innerOpacity: 0.42,
      edgeOpacity: 0.75,
      blurPx: 9,
    },
  },
  pureWhiteLight: {
    label: 'White Spotlight (Dark)',
    dot: '#ffffff',
    params: {
      buttonBg: '#050505',
      textColor: '#ffffff',
      coreColor: '#ffffff',
      midColor: '#e4e4e7',
      outerColor: '#a1a1aa',
      edgeBleedColor: '#d4d4d8',
      innerOpacity: 0.9,
      edgeOpacity: 0.8,
      blurPx: 6,
    },
  },
  moltenCrimson: {
    label: 'Molten Crimson',
    dot: '#ff3b4e',
    params: {
      buttonBg: '#050505',
      textColor: '#ffffff',
      coreColor: '#fff5f5',
      midColor: '#ff5247',
      outerColor: '#ff944d',
      edgeBleedColor: '#ff2742',
      innerOpacity: 1.0,
      edgeOpacity: 1.05,
      blurPx: 6,
    },
  },
  cyberCyan: {
    label: 'Cyber Cyan',
    dot: '#22c8ff',
    params: {
      buttonBg: '#050505',
      textColor: '#ffffff',
      coreColor: '#ecfeff',
      midColor: '#22c8ff',
      outerColor: '#67e8f9',
      edgeBleedColor: '#06b6d4',
      innerOpacity: 0.95,
      edgeOpacity: 0.95,
      blurPx: 6,
    },
  },
};

// ---------------------------------------------------------------------------
// 3. Neon Katakana Banner Dual-Theme Config
// ---------------------------------------------------------------------------
export interface NeonKatakanaThemeConfig {
  word: string;
  label: string;
  caption: string;
  kicker: string;
  durationMs: number;
  density: number;
  heightPx: number;
  loop: boolean;
  hud: boolean;
  interactive: boolean;
  /** Cycle through the player's actual learned Kanji & Words alongside 黒鉄 */
  cycleLearned: boolean;
  palettes: {
    dark: NeonKatakanaPalette;
    light: NeonKatakanaPalette;
  };
}

export const DEFAULT_NEON_LIGHT_PALETTE: NeonKatakanaPalette = {
  background: '#ffffff',
  glow: '#1d4ed8',
  core: '#09090b',
  accent: '#e11d48',
  haze: '#e0e7ff',
};

export const DEFAULT_NEON_CONFIG: NeonKatakanaThemeConfig = {
  word: '黒鉄',
  label: 'kurogane',
  caption: 'forged',
  kicker: '鉄 / kurogane-os',
  durationMs: 3200,
  density: 1.0,
  heightPx: 290,
  loop: true,
  hud: true,
  interactive: true,
  cycleLearned: true,
  palettes: {
    dark: { ...DEFAULT_NEON_KATAKANA_PALETTE },
    light: { ...DEFAULT_NEON_LIGHT_PALETTE },
  },
};

// ---------------------------------------------------------------------------
// 4. Shader Burst Dual-Theme Config
// ---------------------------------------------------------------------------
export const DEFAULT_SHADER_LIGHT: ShaderTuningParams = {
  ...DEFAULT_SHADER_TUNING,
  colorR: 1.15,
  colorG: 1.05,
  colorB: 1.85,
  brightness: 0.95,
  contrast: 0.72,
  opacity: 0.95,
  blendMode: 'normal',
};

// ---------------------------------------------------------------------------
// 5. Master Store Shape (Persisted Per-Theme + Per-Box Locks!)
// ---------------------------------------------------------------------------
export interface LockedBoxGlowEntry {
  label: string;
  tuning: GlowingEffectTuning;
}

export interface LockedBoxFlameEntry {
  label: string;
  tuning: FlameTuningParams;
}

export interface CustomSavedPreset<T> {
  id: string;
  name: string;
  dot: string;
  params: T;
}

// ---------------------------------------------------------------------------
// 2b. Lumen Alchemy Icon Animation Tuning (Global, Live WebGL + CSS sync)
// ---------------------------------------------------------------------------
export interface LumenOrbTuning {
  /** Keep all Lumen icons animating continuously (bypasses reduced-motion clamp & offscreen pause). */
  alwaysAnimate: boolean;
  /** Global animation tempo multiplier [0.1..8.0]. */
  speed: number;
  /** Global icon opacity / transparency [0.0..1.0]. */
  opacity: number;
  /** Luminous intensity multiplier [0.2..4.0]. */
  intensity: number;
  /** Atmospheric corona halo spread multiplier [0.0..4.0]. */
  coronaStrength: number;
  /** Supersampling anti-aliasing backing multiplier [1.0..4.0] (renders at crisp high-DPI before display). */
  aaScale: number;
  /** GPU mip-filter sharpness & edge crispness [0.0..1.0]. */
  sharpness: number;
  /** Inner seal geometry radius multiplier [0.5..2.0] (sharp vector SDF scaling). */
  sealScale: number;
  /** Scale multiplier for balance header orbs [0.5..3.5]. */
  balanceScale: number;
  /** Scale multiplier for hint-button price orbs [0.5..3.5]. */
  priceScale: number;
  /** 0 = price orbs animate freely like balance orbs; 1 = strongly slowed/restrained idle motion. */
  priceRestraint: number;
  /** Opt-in hover highlight & scale boost on Lumen orbs (defaults OFF). */
  hoverBoost: boolean;
  /** Toggle spend energy arc and earn/spend pulse rings. */
  showRingOverlays: boolean;
}

export const DEFAULT_LUMEN_TUNING: LumenOrbTuning = {
  alwaysAnimate: true,
  speed: 1.0,
  opacity: 1.0,
  intensity: 1.0,
  coronaStrength: 1.0,
  aaScale: 3.0,
  sharpness: 0.65,
  sealScale: 1.0,
  balanceScale: 1.0,
  priceScale: 1.0,
  priceRestraint: 0.0,
  hoverBoost: false,
  showRingOverlays: true,
};

export const LUMEN_TUNING_PRESETS: Record<
  string,
  { label: string; dot: string; params: Partial<LumenOrbTuning> }
> = {
  freeFloat: {
    label: 'Free Float',
    dot: '#7dd3fc',
    params: { ...DEFAULT_LUMEN_TUNING },
  },
  highLuminous: {
    label: 'High Luminous',
    dot: '#fde68a',
    params: {
      alwaysAnimate: true,
      speed: 1.4,
      opacity: 1.0,
      intensity: 1.85,
      coronaStrength: 1.75,
      aaScale: 3.5,
      sharpness: 0.75,
      sealScale: 1.12,
      balanceScale: 1.2,
      priceScale: 1.18,
      priceRestraint: 0.0,
      hoverBoost: false,
      showRingOverlays: true,
    },
  },
  subtleGlass: {
    label: 'Subtle Glass',
    dot: '#a5b4fc',
    params: {
      alwaysAnimate: true,
      speed: 0.75,
      opacity: 0.76,
      intensity: 0.9,
      coronaStrength: 0.7,
      aaScale: 3.0,
      sharpness: 0.55,
      sealScale: 1.0,
      balanceScale: 1.0,
      priceScale: 0.96,
      priceRestraint: 0.25,
      hoverBoost: false,
      showRingOverlays: true,
    },
  },
  ultraCrisp: {
    label: 'Ultra Crisp 4× AA',
    dot: '#34d399',
    params: {
      alwaysAnimate: true,
      speed: 1.15,
      opacity: 1.0,
      intensity: 1.35,
      coronaStrength: 0.65,
      aaScale: 4.0,
      sharpness: 0.9,
      sealScale: 1.15,
      balanceScale: 1.25,
      priceScale: 1.2,
      priceRestraint: 0.0,
      hoverBoost: false,
      showRingOverlays: true,
    },
  },
};

export interface SpotlightCardTuning {
  enabled: boolean;
  alwaysLit: boolean;
  preset: 'blue' | 'purple' | 'green' | 'red' | 'orange' | 'custom';
  baseHue: number;
  hueSpread: number;
  saturation: number;
  lightness: number;
  spotlightSize: number;
  borderWidth: number;
  borderSpotOpacity: number;
  borderLightOpacity: number;
  bgSpotOpacity: number;
  outerOpacity: number;
  /** Fade-out transition duration in ms when mouse leaves the panel (60..1500ms, default 220ms). */
  fadeOutMs?: number;
}

export interface LockedBoxSpotlightEntry {
  label: string;
  tuning: SpotlightCardTuning;
}

export const DEFAULT_SPOTLIGHT_DARK: SpotlightCardTuning = {
  enabled: false,
  alwaysLit: false,
  preset: 'blue',
  baseHue: 220,
  hueSpread: 28,
  saturation: 100,
  lightness: 62,
  spotlightSize: 220,
  borderWidth: 2,
  borderSpotOpacity: 1.0,
  borderLightOpacity: 0.72,
  bgSpotOpacity: 0.18,
  outerOpacity: 0.65,
  fadeOutMs: 220,
};

export const DEFAULT_SPOTLIGHT_LIGHT: SpotlightCardTuning = {
  enabled: false,
  alwaysLit: false,
  preset: 'blue',
  baseHue: 220,
  hueSpread: 28,
  saturation: 95,
  lightness: 52,
  spotlightSize: 220,
  borderWidth: 2,
  borderSpotOpacity: 0.95,
  borderLightOpacity: 0.5,
  bgSpotOpacity: 0.14,
  outerOpacity: 0.45,
  fadeOutMs: 220,
};

export const SPOTLIGHT_COLOR_PRESETS: Record<
  'blue' | 'purple' | 'green' | 'red' | 'orange',
  { label: string; dot: string; baseHue: number; hueSpread: number; saturation: number; lightness: number }
> = {
  blue: { label: 'Blue', dot: '#3b82f6', baseHue: 220, hueSpread: 28, saturation: 100, lightness: 62 },
  purple: { label: 'Purple', dot: '#a855f7', baseHue: 278, hueSpread: 32, saturation: 100, lightness: 64 },
  green: { label: 'Green', dot: '#22c55e', baseHue: 142, hueSpread: 26, saturation: 95, lightness: 54 },
  red: { label: 'Red', dot: '#ef4444', baseHue: 0, hueSpread: 20, saturation: 100, lightness: 58 },
  orange: { label: 'Orange', dot: '#f97316', baseHue: 26, hueSpread: 22, saturation: 100, lightness: 58 },
};

export type InspectableBoxKind = 'glow' | 'flame';

export interface Profile2EffectsState {
  glow: {
    dark: {
      global: GlowingEffectTuning;
      boxes: Record<string, LockedBoxGlowEntry>;
    };
    light: {
      global: GlowingEffectTuning;
      boxes: Record<string, LockedBoxGlowEntry>;
    };
  };
  flame: {
    dark: FlameTuningParams;
    light: FlameTuningParams;
    boxes?: {
      dark: Record<string, LockedBoxFlameEntry>;
      light: Record<string, LockedBoxFlameEntry>;
    };
  };
  spotlight?: {
    dark: {
      global: SpotlightCardTuning;
      boxes: Record<string, LockedBoxSpotlightEntry>;
    };
    light: {
      global: SpotlightCardTuning;
      boxes: Record<string, LockedBoxSpotlightEntry>;
    };
  };
  shader: {
    dark: ShaderTuningParams;
    light: ShaderTuningParams;
  };
  lumen: LumenOrbTuning;
  neon: NeonKatakanaThemeConfig;
  customPresets: {
    glow: CustomSavedPreset<GlowingEffectTuning>[];
    flame: CustomSavedPreset<FlameTuningParams>[];
    shader: CustomSavedPreset<ShaderTuningParams>[];
  };
}

export type EffectsEditorTab = 'elements' | 'glow' | 'flame' | 'spotlight' | 'lumen' | 'shader' | 'banner';

export interface EffectsUiRuntime {
  editorOpen: boolean;
  editorTab: EffectsEditorTab;
  pickMode: boolean;
  multiPickMode: boolean;
  selectedBoxId: string | null;
  selectedBoxLabel: string | null;
  selectedBoxIds: string[];
  selectedBoxLabels: Record<string, string>;
  registeredBoxes: Record<string, string>;
  neonReplayKey: number;
  lastSavedAt: number | null;
}

const EFFECTS_STORAGE_KEY = 'kurogane_profile2_effects_v2';
const EFFECTS_REVISION_KEY = 'kurogane_profile2_effects_rev_v1';

function mergeEffectsState(
  base: Profile2EffectsState,
  override?: Partial<Profile2EffectsState> | null
): Profile2EffectsState {
  if (!override) return base;
  return {
    glow: {
      dark: {
        global: { ...base.glow.dark.global, ...(override.glow?.dark?.global ?? {}) },
        boxes: { ...base.glow.dark.boxes, ...(override.glow?.dark?.boxes ?? {}) },
      },
      light: {
        global: { ...base.glow.light.global, ...(override.glow?.light?.global ?? {}) },
        boxes: { ...base.glow.light.boxes, ...(override.glow?.light?.boxes ?? {}) },
      },
    },
    flame: {
      dark: { ...base.flame.dark, ...(override.flame?.dark ?? {}) },
      light: { ...base.flame.light, ...(override.flame?.light ?? {}) },
      boxes: {
        dark: { ...(base.flame.boxes?.dark ?? {}), ...(override.flame?.boxes?.dark ?? {}) },
        light: { ...(base.flame.boxes?.light ?? {}), ...(override.flame?.boxes?.light ?? {}) },
      },
    },
    spotlight: {
      dark: {
        global: {
          ...(base.spotlight?.dark.global ?? DEFAULT_SPOTLIGHT_DARK),
          ...(override.spotlight?.dark?.global ?? {}),
        },
        boxes: {
          ...(base.spotlight?.dark.boxes ?? {}),
          ...(override.spotlight?.dark?.boxes ?? {}),
        },
      },
      light: {
        global: {
          ...(base.spotlight?.light.global ?? DEFAULT_SPOTLIGHT_LIGHT),
          ...(override.spotlight?.light?.global ?? {}),
        },
        boxes: {
          ...(base.spotlight?.light.boxes ?? {}),
          ...(override.spotlight?.light?.boxes ?? {}),
        },
      },
    },
    shader: {
      dark: { ...base.shader.dark, ...(override.shader?.dark ?? {}) },
      light: { ...base.shader.light, ...(override.shader?.light ?? {}) },
    },
    lumen: {
      ...base.lumen,
      ...(override.lumen ?? {}),
    },
    neon: {
      ...base.neon,
      ...(override.neon ?? {}),
      palettes: {
        dark: { ...base.neon.palettes.dark, ...(override.neon?.palettes?.dark ?? {}) },
        light: { ...base.neon.palettes.light, ...(override.neon?.palettes?.light ?? {}) },
      },
    },
    customPresets: {
      glow: Array.isArray(override.customPresets?.glow)
        ? override.customPresets.glow
        : base.customPresets.glow,
      flame: Array.isArray(override.customPresets?.flame)
        ? override.customPresets.flame
        : base.customPresets.flame,
      shader: Array.isArray(override.customPresets?.shader)
        ? override.customPresets.shader
        : base.customPresets.shader,
    },
  };
}

export function createDefaultEffectsState(): Profile2EffectsState {
  const baseDefaults: Profile2EffectsState = {
    glow: {
      dark: { global: { ...DEFAULT_GLOW_DARK }, boxes: {} },
      light: { global: { ...DEFAULT_GLOW_LIGHT }, boxes: {} },
    },
    flame: {
      dark: { ...DEFAULT_FLAME_DARK },
      light: { ...DEFAULT_FLAME_LIGHT },
      boxes: { dark: {}, light: {} },
    },
    spotlight: {
      dark: { global: { ...DEFAULT_SPOTLIGHT_DARK }, boxes: {} },
      light: { global: { ...DEFAULT_SPOTLIGHT_LIGHT }, boxes: {} },
    },
    shader: {
      dark: { ...DEFAULT_SHADER_TUNING },
      light: { ...DEFAULT_SHADER_LIGHT },
    },
    lumen: { ...DEFAULT_LUMEN_TUNING },
    neon: {
      ...DEFAULT_NEON_CONFIG,
      palettes: {
        dark: { ...DEFAULT_NEON_KATAKANA_PALETTE },
        light: { ...DEFAULT_NEON_LIGHT_PALETTE },
      },
    },
    customPresets: {
      glow: [],
      flame: [],
      shader: [],
    },
  };
  return mergeEffectsState(baseDefaults, BAKED_UI_EFFECTS_STATE);
}

/** Called immediately after baking UI defaults into src/config/uiStyleDefaults.ts so local browser stays synced. */
export function syncEffectsRevisionAfterBake(revision: number): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(EFFECTS_REVISION_KEY, String(revision));
      window.localStorage.setItem(EFFECTS_STORAGE_KEY, JSON.stringify(currentState));
    }
  } catch {
    // ignore storage quota errors
  }
}

function loadInitialState(): Profile2EffectsState {
  const defaults = createDefaultEffectsState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaults;

    // When a newly baked universal default revision is deployed to the live site,
    // automatically adopt it for returning visitors so everyone sees the updated default build.
    const savedRev = Number(window.localStorage.getItem(EFFECTS_REVISION_KEY) ?? '0') || 0;
    if (BAKED_UI_EFFECTS_STATE && UI_STYLE_DEFAULTS_REVISION > savedRev) {
      window.localStorage.setItem(EFFECTS_REVISION_KEY, String(UI_STYLE_DEFAULTS_REVISION));
      window.localStorage.setItem(EFFECTS_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }

    const raw = window.localStorage.getItem(EFFECTS_STORAGE_KEY);
    if (!raw) {
      if (UI_STYLE_DEFAULTS_REVISION > 0) {
        window.localStorage.setItem(EFFECTS_REVISION_KEY, String(UI_STYLE_DEFAULTS_REVISION));
      }
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<Profile2EffectsState>;
    return mergeEffectsState(defaults, parsed);
  } catch {
    return defaults;
  }
}

// Module-level reactive singleton store (zero extra Context boilerplate, instant live sync across all screens!)
let currentState: Profile2EffectsState = loadInitialState();
let currentRuntime: EffectsUiRuntime = {
  editorOpen: false,
  editorTab: 'glow',
  pickMode: false,
  multiPickMode: false,
  selectedBoxId: null,
  selectedBoxLabel: null,
  selectedBoxIds: [],
  selectedBoxLabels: {},
  registeredBoxes: {},
  neonReplayKey: 0,
  lastSavedAt: null,
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function persistEffectsState(markSaved = false): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(EFFECTS_STORAGE_KEY, JSON.stringify(currentState));
    }
  } catch {
    // ignore storage quota errors
  }
  if (markSaved) {
    currentRuntime = { ...currentRuntime, lastSavedAt: Date.now() };
    notify();
  }
}

export function getEffectsSnapshot(): { state: Profile2EffectsState; runtime: EffectsUiRuntime } {
  return { state: currentState, runtime: currentRuntime };
}

export function updateEffectsState(
  updater: (prev: Profile2EffectsState) => Profile2EffectsState,
  autoPersist = true
): void {
  currentState = updater(currentState);
  if (autoPersist) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(EFFECTS_STORAGE_KEY, JSON.stringify(currentState));
      }
    } catch {
      // ignore
    }
  }
  notify();
}

export function updateEffectsRuntime(patch: Partial<EffectsUiRuntime>): void {
  currentRuntime = { ...currentRuntime, ...patch };
  notify();
}

export function registerGlowBox(boxId: string, label: string): void {
  if (currentRuntime.registeredBoxes[boxId] === label) return;
  currentRuntime = {
    ...currentRuntime,
    registeredBoxes: { ...currentRuntime.registeredBoxes, [boxId]: label },
  };
  notify();
}

export function unregisterGlowBox(boxId: string): void {
  if (!(boxId in currentRuntime.registeredBoxes)) return;
  const next = { ...currentRuntime.registeredBoxes };
  delete next[boxId];
  currentRuntime = { ...currentRuntime, registeredBoxes: next };
  notify();
}

export function openEffectsEditor(tab?: EffectsEditorTab): void {
  if (tab && currentRuntime.editorOpen && currentRuntime.editorTab === tab) {
    updateEffectsRuntime({ editorOpen: false, pickMode: false });
  } else {
    updateEffectsRuntime({
      editorOpen: true,
      editorTab: tab ?? currentRuntime.editorTab,
    });
  }
}

export function selectAndInspectBox(
  boxId: string,
  label: string,
  preferredTab: EffectsEditorTab = 'glow'
): void {
  updateEffectsRuntime({
    selectedBoxId: boxId,
    selectedBoxLabel: label,
    selectedBoxIds: [boxId],
    selectedBoxLabels: { [boxId]: label },
    pickMode: false,
    editorOpen: true,
    editorTab: preferredTab,
  });
}

export function toggleBoxSelection(
  boxId: string,
  label: string,
  keepPickOpen = true
): void {
  const exists = currentRuntime.selectedBoxIds.includes(boxId);
  const nextIds = exists
    ? currentRuntime.selectedBoxIds.filter((id) => id !== boxId)
    : [...currentRuntime.selectedBoxIds, boxId];
  const nextLabels = { ...currentRuntime.selectedBoxLabels };
  if (exists) {
    delete nextLabels[boxId];
  } else {
    nextLabels[boxId] = label;
  }
  const primaryId = nextIds[0] ?? null;
  updateEffectsRuntime({
    selectedBoxIds: nextIds,
    selectedBoxLabels: nextLabels,
    selectedBoxId: primaryId,
    selectedBoxLabel: primaryId ? nextLabels[primaryId] ?? primaryId : null,
    pickMode: keepPickOpen ? currentRuntime.pickMode : false,
    editorOpen: true,
  });
}

export function setBoxSelection(
  entries: Array<{ id: string; label: string }>,
  preferredTab?: EffectsEditorTab
): void {
  const nextIds: string[] = [];
  const nextLabels: Record<string, string> = {};
  for (const item of entries) {
    if (!nextLabels[item.id]) {
      nextIds.push(item.id);
      nextLabels[item.id] = item.label;
    }
  }
  const primaryId = nextIds[0] ?? null;
  updateEffectsRuntime({
    selectedBoxIds: nextIds,
    selectedBoxLabels: nextLabels,
    selectedBoxId: primaryId,
    selectedBoxLabel: primaryId ? nextLabels[primaryId] ?? primaryId : null,
    pickMode: false,
    editorOpen: true,
    ...(preferredTab ? { editorTab: preferredTab } : {}),
  });
}

export function clearBoxSelection(): void {
  updateEffectsRuntime({
    selectedBoxId: null,
    selectedBoxLabel: null,
    selectedBoxIds: [],
    selectedBoxLabels: {},
    pickMode: false,
  });
}

export function updateGlowForTargets(
  theme: ResolvedTheme,
  targets: Array<{ id: string; label: string }>,
  patch: Partial<GlowingEffectTuning>
): void {
  if (targets.length === 0) return;
  updateEffectsState((prev) => {
    const bucket = prev.glow[theme];
    const nextBoxes = { ...bucket.boxes };
    for (const t of targets) {
      const base = nextBoxes[t.id]?.tuning ?? bucket.global;
      nextBoxes[t.id] = {
        label: t.label || nextBoxes[t.id]?.label || t.id,
        tuning: { ...base, ...patch },
      };
    }
    return {
      ...prev,
      glow: {
        ...prev.glow,
        [theme]: { ...bucket, boxes: nextBoxes },
      },
    };
  });
}

export function lockBoxesGlow(
  theme: ResolvedTheme,
  targets: Array<{ id: string; label: string }>,
  tuning: GlowingEffectTuning
): void {
  if (targets.length === 0) return;
  updateEffectsState((prev) => {
    const bucket = prev.glow[theme];
    const nextBoxes = { ...bucket.boxes };
    for (const t of targets) {
      nextBoxes[t.id] = { label: t.label, tuning: { ...tuning } };
    }
    return {
      ...prev,
      glow: {
        ...prev.glow,
        [theme]: { ...bucket, boxes: nextBoxes },
      },
    };
  });
  persistEffectsState(true);
}

export function unlockBoxesGlow(theme: ResolvedTheme, ids: string[]): void {
  if (ids.length === 0) return;
  updateEffectsState((prev) => {
    const bucket = prev.glow[theme];
    const nextBoxes = { ...bucket.boxes };
    for (const id of ids) delete nextBoxes[id];
    return {
      ...prev,
      glow: {
        ...prev.glow,
        [theme]: { ...bucket, boxes: nextBoxes },
      },
    };
  });
}

export function updateFlameForTargets(
  theme: ResolvedTheme,
  targets: Array<{ id: string; label: string }>,
  patch: Partial<FlameTuningParams>
): void {
  if (targets.length === 0) return;
  updateEffectsState((prev) => {
    const prevBoxes = prev.flame.boxes ?? { dark: {}, light: {} };
    const bucket = { ...(prevBoxes[theme] ?? {}) };
    for (const t of targets) {
      const base = bucket[t.id]?.tuning ?? prev.flame[theme];
      bucket[t.id] = {
        label: t.label || bucket[t.id]?.label || t.id,
        tuning: { ...base, ...patch },
      };
    }
    return {
      ...prev,
      flame: {
        ...prev.flame,
        boxes: {
          ...prevBoxes,
          [theme]: bucket,
        },
      },
    };
  });
}

export function lockBoxesFlame(
  theme: ResolvedTheme,
  targets: Array<{ id: string; label: string }>,
  tuning: FlameTuningParams
): void {
  if (targets.length === 0) return;
  updateEffectsState((prev) => {
    const prevBoxes = prev.flame.boxes ?? { dark: {}, light: {} };
    const bucket = { ...(prevBoxes[theme] ?? {}) };
    for (const t of targets) {
      bucket[t.id] = { label: t.label, tuning: { ...tuning } };
    }
    return {
      ...prev,
      flame: {
        ...prev.flame,
        boxes: {
          ...prevBoxes,
          [theme]: bucket,
        },
      },
    };
  });
  persistEffectsState(true);
}

export function unlockBoxesFlame(theme: ResolvedTheme, ids: string[]): void {
  if (ids.length === 0) return;
  updateEffectsState((prev) => {
    const prevBoxes = prev.flame.boxes ?? { dark: {}, light: {} };
    const bucket = { ...(prevBoxes[theme] ?? {}) };
    for (const id of ids) delete bucket[id];
    return {
      ...prev,
      flame: {
        ...prev.flame,
        boxes: {
          ...prevBoxes,
          [theme]: bucket,
        },
      },
    };
  });
}

export function getEffectiveSpotlightTuning(
  state: Profile2EffectsState,
  theme: ResolvedTheme,
  boxId?: string
): { tuning: SpotlightCardTuning; isLocked: boolean } {
  const bucket = state.spotlight?.[theme] ?? {
    global: theme === 'light' ? DEFAULT_SPOTLIGHT_LIGHT : DEFAULT_SPOTLIGHT_DARK,
    boxes: {},
  };
  if (boxId && bucket.boxes[boxId]) {
    return { tuning: bucket.boxes[boxId].tuning, isLocked: true };
  }
  return { tuning: bucket.global, isLocked: false };
}

export function updateSpotlightForTarget(
  theme: ResolvedTheme,
  boxId: string | null,
  boxLabel: string | null,
  patch: Partial<SpotlightCardTuning>
): void {
  updateEffectsState((prev) => {
    const prevSpot = prev.spotlight ?? {
      dark: { global: { ...DEFAULT_SPOTLIGHT_DARK }, boxes: {} },
      light: { global: { ...DEFAULT_SPOTLIGHT_LIGHT }, boxes: {} },
    };
    const bucket = prevSpot[theme];
    if (!boxId) {
      return {
        ...prev,
        spotlight: {
          ...prevSpot,
          [theme]: {
            ...bucket,
            global: { ...bucket.global, ...patch },
          },
        },
      };
    }
    const base = bucket.boxes[boxId]?.tuning ?? bucket.global;
    return {
      ...prev,
      spotlight: {
        ...prevSpot,
        [theme]: {
          ...bucket,
          boxes: {
            ...bucket.boxes,
            [boxId]: {
              label: boxLabel || bucket.boxes[boxId]?.label || boxId,
              tuning: { ...base, ...patch },
            },
          },
        },
      },
    };
  });
}

export function updateSpotlightForTargets(
  theme: ResolvedTheme,
  targets: Array<{ id: string; label: string }>,
  patch: Partial<SpotlightCardTuning>
): void {
  if (targets.length === 0) return;
  updateEffectsState((prev) => {
    const prevSpot = prev.spotlight ?? {
      dark: { global: { ...DEFAULT_SPOTLIGHT_DARK }, boxes: {} },
      light: { global: { ...DEFAULT_SPOTLIGHT_LIGHT }, boxes: {} },
    };
    const bucket = prevSpot[theme];
    const nextBoxes = { ...bucket.boxes };
    for (const t of targets) {
      const base = nextBoxes[t.id]?.tuning ?? bucket.global;
      nextBoxes[t.id] = {
        label: t.label || nextBoxes[t.id]?.label || t.id,
        tuning: { ...base, ...patch },
      };
    }
    return {
      ...prev,
      spotlight: {
        ...prevSpot,
        [theme]: { ...bucket, boxes: nextBoxes },
      },
    };
  });
}

export function lockBoxesSpotlight(
  theme: ResolvedTheme,
  targets: Array<{ id: string; label: string }>,
  tuning: SpotlightCardTuning
): void {
  if (targets.length === 0) return;
  updateEffectsState((prev) => {
    const prevSpot = prev.spotlight ?? {
      dark: { global: { ...DEFAULT_SPOTLIGHT_DARK }, boxes: {} },
      light: { global: { ...DEFAULT_SPOTLIGHT_LIGHT }, boxes: {} },
    };
    const bucket = prevSpot[theme];
    const nextBoxes = { ...bucket.boxes };
    for (const t of targets) {
      nextBoxes[t.id] = { label: t.label, tuning: { ...tuning } };
    }
    return {
      ...prev,
      spotlight: {
        ...prevSpot,
        [theme]: { ...bucket, boxes: nextBoxes },
      },
    };
  });
  persistEffectsState(true);
}

export function unlockBoxesSpotlight(theme: ResolvedTheme, ids: string[]): void {
  if (ids.length === 0) return;
  updateEffectsState((prev) => {
    const prevSpot = prev.spotlight ?? {
      dark: { global: { ...DEFAULT_SPOTLIGHT_DARK }, boxes: {} },
      light: { global: { ...DEFAULT_SPOTLIGHT_LIGHT }, boxes: {} },
    };
    const bucket = prevSpot[theme];
    const nextBoxes = { ...bucket.boxes };
    for (const id of ids) delete nextBoxes[id];
    return {
      ...prev,
      spotlight: {
        ...prevSpot,
        [theme]: { ...bucket, boxes: nextBoxes },
      },
    };
  });
}

export function applySpotlightPatchGlobally(
  theme: ResolvedTheme,
  patch: Partial<SpotlightCardTuning>,
  includeBothThemes = false
): number {
  let updatedLocked = 0;
  const targetThemes: ResolvedTheme[] = includeBothThemes ? ['dark', 'light'] : [theme];
  updateEffectsState((prev) => {
    const prevSpot = prev.spotlight ?? {
      dark: { global: { ...DEFAULT_SPOTLIGHT_DARK }, boxes: {} },
      light: { global: { ...DEFAULT_SPOTLIGHT_LIGHT }, boxes: {} },
    };
    const nextSpot = { ...prevSpot };
    for (const t of targetThemes) {
      const bucket = prevSpot[t];
      const nextBoxes: Record<string, LockedBoxSpotlightEntry> = {};
      for (const [id, entry] of Object.entries(bucket.boxes)) {
        updatedLocked += 1;
        nextBoxes[id] = { ...entry, tuning: { ...entry.tuning, ...patch } };
      }
      nextSpot[t] = {
        global: { ...bucket.global, ...patch },
        boxes: nextBoxes,
      };
    }
    return { ...prev, spotlight: nextSpot };
  });
  return updatedLocked;
}

export function getEffectiveFlameTuning(
  state: Profile2EffectsState,
  theme: ResolvedTheme,
  boxId?: string
): { tuning: FlameTuningParams; isLocked: boolean } {
  const boxMap = state.flame.boxes?.[theme];
  if (boxId && boxMap?.[boxId]) {
    return { tuning: boxMap[boxId].tuning, isLocked: true };
  }
  return { tuning: state.flame[theme], isLocked: false };
}

export function updateFlameForTarget(
  theme: ResolvedTheme,
  boxId: string | null,
  boxLabel: string | null,
  patch: Partial<FlameTuningParams>
): void {
  updateEffectsState((prev) => {
    if (!boxId) {
      return {
        ...prev,
        flame: {
          ...prev.flame,
          [theme]: { ...prev.flame[theme], ...patch },
        },
      };
    }
    const prevBoxes = prev.flame.boxes ?? { dark: {}, light: {} };
    const bucket = prevBoxes[theme] ?? {};
    const base = bucket[boxId]?.tuning ?? prev.flame[theme];
    return {
      ...prev,
      flame: {
        ...prev.flame,
        boxes: {
          ...prevBoxes,
          [theme]: {
            ...bucket,
            [boxId]: {
              label: boxLabel || bucket[boxId]?.label || boxId,
              tuning: { ...base, ...patch },
            },
          },
        },
      },
    };
  });
}

export function lockBoxFlame(
  theme: ResolvedTheme,
  boxId: string,
  boxLabel: string,
  tuning: FlameTuningParams
): void {
  updateEffectsState((prev) => {
    const prevBoxes = prev.flame.boxes ?? { dark: {}, light: {} };
    const bucket = prevBoxes[theme] ?? {};
    return {
      ...prev,
      flame: {
        ...prev.flame,
        boxes: {
          ...prevBoxes,
          [theme]: {
            ...bucket,
            [boxId]: { label: boxLabel, tuning: { ...tuning } },
          },
        },
      },
    };
  });
  persistEffectsState(true);
}

export function unlockBoxFlame(theme: ResolvedTheme, boxId: string): void {
  updateEffectsState((prev) => {
    const prevBoxes = prev.flame.boxes ?? { dark: {}, light: {} };
    const bucket = { ...(prevBoxes[theme] ?? {}) };
    delete bucket[boxId];
    return {
      ...prev,
      flame: {
        ...prev.flame,
        boxes: {
          ...prevBoxes,
          [theme]: bucket,
        },
      },
    };
  });
}

export function saveCustomGlowPreset(name: string, tuning: GlowingEffectTuning): void {
  const cleanName = name.trim();
  if (!cleanName) return;
  const entry: CustomSavedPreset<GlowingEffectTuning> = {
    id: `glow_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    dot: tuning.color1,
    params: { ...tuning },
  };
  updateEffectsState((prev) => ({
    ...prev,
    customPresets: {
      ...prev.customPresets,
      glow: [...prev.customPresets.glow, entry],
    },
  }));
}

export function saveCustomFlamePreset(name: string, tuning: FlameTuningParams): void {
  const cleanName = name.trim();
  if (!cleanName) return;
  const entry: CustomSavedPreset<FlameTuningParams> = {
    id: `flame_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    dot: tuning.midColor,
    params: { ...tuning },
  };
  updateEffectsState((prev) => ({
    ...prev,
    customPresets: {
      ...prev.customPresets,
      flame: [...prev.customPresets.flame, entry],
    },
  }));
}

export function saveCustomShaderPreset(name: string, dotHex: string, tuning: ShaderTuningParams): void {
  const cleanName = name.trim();
  if (!cleanName) return;
  const entry: CustomSavedPreset<ShaderTuningParams> = {
    id: `shader_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    dot: dotHex,
    params: { ...tuning },
  };
  updateEffectsState((prev) => ({
    ...prev,
    customPresets: {
      ...prev.customPresets,
      shader: [...prev.customPresets.shader, entry],
    },
  }));
}

export function deleteCustomPreset(category: 'glow' | 'flame' | 'shader', id: string): void {
  updateEffectsState((prev) => ({
    ...prev,
    customPresets: {
      ...prev.customPresets,
      [category]: prev.customPresets[category].filter((p) => p.id !== id),
    },
  }));
}

export function getEffectiveGlowTuning(
  state: Profile2EffectsState,
  theme: ResolvedTheme,
  boxId?: string
): { tuning: GlowingEffectTuning; isLocked: boolean } {
  const bucket = state.glow[theme];
  if (boxId && bucket.boxes[boxId]) {
    return { tuning: bucket.boxes[boxId].tuning, isLocked: true };
  }
  return { tuning: bucket.global, isLocked: false };
}

export function updateGlowForTarget(
  theme: ResolvedTheme,
  boxId: string | null,
  boxLabel: string | null,
  patch: Partial<GlowingEffectTuning>
): void {
  updateEffectsState((prev) => {
    const bucket = prev.glow[theme];
    if (!boxId) {
      return {
        ...prev,
        glow: {
          ...prev.glow,
          [theme]: {
            ...bucket,
            global: { ...bucket.global, ...patch },
          },
        },
      };
    }
    const base = bucket.boxes[boxId]?.tuning ?? bucket.global;
    return {
      ...prev,
      glow: {
        ...prev.glow,
        [theme]: {
          ...bucket,
          boxes: {
            ...bucket.boxes,
            [boxId]: {
              label: boxLabel || bucket.boxes[boxId]?.label || boxId,
              tuning: { ...base, ...patch },
            },
          },
        },
      },
    };
  });
}

export function lockBoxGlow(
  theme: ResolvedTheme,
  boxId: string,
  boxLabel: string,
  tuning: GlowingEffectTuning
): void {
  updateEffectsState((prev) => {
    const bucket = prev.glow[theme];
    return {
      ...prev,
      glow: {
        ...prev.glow,
        [theme]: {
          ...bucket,
          boxes: {
            ...bucket.boxes,
            [boxId]: { label: boxLabel, tuning: { ...tuning } },
          },
        },
      },
    };
  });
  persistEffectsState(true);
}

export function unlockBoxGlow(theme: ResolvedTheme, boxId: string): void {
  updateEffectsState((prev) => {
    const bucket = prev.glow[theme];
    const nextBoxes = { ...bucket.boxes };
    delete nextBoxes[boxId];
    return {
      ...prev,
      glow: {
        ...prev.glow,
        [theme]: { ...bucket, boxes: nextBoxes },
      },
    };
  });
}

export function updateFlameForTheme(theme: ResolvedTheme, patch: Partial<FlameTuningParams>): void {
  updateEffectsState((prev) => ({
    ...prev,
    flame: {
      ...prev.flame,
      [theme]: { ...prev.flame[theme], ...patch },
    },
  }));
}

export function updateShaderForTheme(theme: ResolvedTheme, patch: Partial<ShaderTuningParams>): void {
  updateEffectsState((prev) => ({
    ...prev,
    shader: {
      ...prev.shader,
      [theme]: { ...prev.shader[theme], ...patch },
    },
  }));
}

export function getLumenTuning(): LumenOrbTuning {
  return currentState.lumen;
}

export function updateLumenTuning(patch: Partial<LumenOrbTuning>): void {
  updateEffectsState((prev) => ({
    ...prev,
    lumen: { ...prev.lumen, ...patch },
  }));
}

export function resetLumenTuning(): void {
  updateEffectsState((prev) => ({
    ...prev,
    lumen: { ...DEFAULT_LUMEN_TUNING },
  }));
}

export function subscribeLumenTuning(onUpdate: () => void): () => void {
  listeners.add(onUpdate);
  return () => {
    listeners.delete(onUpdate);
  };
}

// ---------------------------------------------------------------------------
// 6. Global Sync Helpers (Apply motion/speed OR full style across ALL locked
//    boxes/buttons & themes — automatically persisted & baked by Default Build!)
// ---------------------------------------------------------------------------

export function applyGlowPatchGlobally(
  theme: ResolvedTheme,
  patch: Partial<GlowingEffectTuning>,
  includeBothThemes = false
): number {
  let updatedLocked = 0;
  const targetThemes: ResolvedTheme[] = includeBothThemes ? ['dark', 'light'] : [theme];

  updateEffectsState((prev) => {
    const nextGlow = { ...prev.glow };
    for (const t of targetThemes) {
      const bucket = prev.glow[t];
      const nextBoxes: Record<string, LockedBoxGlowEntry> = {};
      for (const [id, entry] of Object.entries(bucket.boxes)) {
        updatedLocked += 1;
        nextBoxes[id] = {
          ...entry,
          tuning: { ...entry.tuning, ...patch },
        };
      }
      nextGlow[t] = {
        global: { ...bucket.global, ...patch },
        boxes: nextBoxes,
      };
    }
    return { ...prev, glow: nextGlow };
  });

  return updatedLocked;
}

export function applyGlowMotionGlobally(
  theme: ResolvedTheme,
  source: GlowingEffectTuning,
  includeBothThemes = false
): number {
  const motionPatch: Partial<GlowingEffectTuning> = {
    enabled: source.enabled,
    glow: source.glow,
    blur: source.blur,
    inactiveZone: source.inactiveZone,
    proximity: source.proximity,
    spread: source.spread,
    movementDuration: source.movementDuration,
    borderWidth: source.borderWidth,
  };
  return applyGlowPatchGlobally(theme, motionPatch, includeBothThemes);
}

export function applyGlowAllGlobally(
  theme: ResolvedTheme,
  source: GlowingEffectTuning,
  includeBothThemes = false
): number {
  return applyGlowPatchGlobally(theme, { ...source }, includeBothThemes);
}

export function applyFlamePatchGlobally(
  theme: ResolvedTheme,
  patch: Partial<FlameTuningParams>,
  includeBothThemes = false
): number {
  let updatedLocked = 0;
  const targetThemes: ResolvedTheme[] = includeBothThemes ? ['dark', 'light'] : [theme];

  updateEffectsState((prev) => {
    const prevBoxes = prev.flame.boxes ?? { dark: {}, light: {} };
    const nextFlame: Profile2EffectsState['flame'] = {
      dark: prev.flame.dark,
      light: prev.flame.light,
      boxes: {
        dark: prevBoxes.dark ?? {},
        light: prevBoxes.light ?? {},
      },
    };

    for (const t of targetThemes) {
      nextFlame[t] = { ...prev.flame[t], ...patch };
      const bucket = prevBoxes[t] ?? {};
      const nextBucket: Record<string, LockedBoxFlameEntry> = {};
      for (const [id, entry] of Object.entries(bucket)) {
        updatedLocked += 1;
        nextBucket[id] = {
          ...entry,
          tuning: { ...entry.tuning, ...patch },
        };
      }
      nextFlame.boxes![t] = nextBucket;
    }

    return { ...prev, flame: nextFlame };
  });

  return updatedLocked;
}

export function applyFlameMotionGlobally(
  theme: ResolvedTheme,
  source: FlameTuningParams,
  includeBothThemes = false
): number {
  const motionPatch: Partial<FlameTuningParams> = {
    enabled: source.enabled,
    coreSize: source.coreSize,
    haloWidth: source.haloWidth,
    haloHeight: source.haloHeight,
    innerOpacity: source.innerOpacity,
    edgeOpacity: source.edgeOpacity,
    blurPx: source.blurPx,
    fadeDurationMs: source.fadeDurationMs,
  };
  return applyFlamePatchGlobally(theme, motionPatch, includeBothThemes);
}

export function applyFlameAllGlobally(
  theme: ResolvedTheme,
  source: FlameTuningParams,
  includeBothThemes = false
): number {
  return applyFlamePatchGlobally(theme, { ...source }, includeBothThemes);
}

export function applyShaderPatchBothThemes(patch: Partial<ShaderTuningParams>): void {
  updateEffectsState((prev) => ({
    ...prev,
    shader: {
      dark: { ...prev.shader.dark, ...patch },
      light: { ...prev.shader.light, ...patch },
    },
  }));
}

export function applyShaderMotionBothThemes(source: ShaderTuningParams): void {
  const motionPatch: Partial<ShaderTuningParams> = {
    zoom: source.zoom,
    cellSize: source.cellSize,
    speed: source.speed,
    brightness: source.brightness,
    lineWidth: source.lineWidth,
    chromaSplit: source.chromaSplit,
    contrast: source.contrast,
    opacity: source.opacity,
    durationMs: source.durationMs,
    continuousLoop: source.continuousLoop,
  };
  applyShaderPatchBothThemes(motionPatch);
}

export function applyShaderAllBothThemes(source: ShaderTuningParams): void {
  applyShaderPatchBothThemes({ ...source });
}

export function updateNeonConfig(patch: Partial<Omit<NeonKatakanaThemeConfig, 'palettes'>>): void {
  updateEffectsState((prev) => ({
    ...prev,
    neon: { ...prev.neon, ...patch },
  }));
}

export function updateNeonPaletteForTheme(
  theme: ResolvedTheme,
  patch: Partial<NeonKatakanaPalette>
): void {
  updateEffectsState((prev) => ({
    ...prev,
    neon: {
      ...prev.neon,
      palettes: {
        ...prev.neon.palettes,
        [theme]: { ...prev.neon.palettes[theme], ...patch },
      },
    },
  }));
}

export function triggerNeonReplay(): void {
  updateEffectsRuntime({ neonReplayKey: currentRuntime.neonReplayKey + 1 });
}

export function useProfile2Effects(): {
  state: Profile2EffectsState;
  runtime: EffectsUiRuntime;
} {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onUpdate = () => setTick((t) => t + 1);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  return { state: currentState, runtime: currentRuntime };
}
