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
  enabled: true,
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
  enabled: true,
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
  shader: {
    dark: ShaderTuningParams;
    light: ShaderTuningParams;
  };
  neon: NeonKatakanaThemeConfig;
  customPresets: {
    glow: CustomSavedPreset<GlowingEffectTuning>[];
    flame: CustomSavedPreset<FlameTuningParams>[];
    shader: CustomSavedPreset<ShaderTuningParams>[];
  };
}

export type EffectsEditorTab = 'glow' | 'flame' | 'shader' | 'banner';

export interface EffectsUiRuntime {
  editorOpen: boolean;
  editorTab: EffectsEditorTab;
  pickMode: boolean;
  selectedBoxId: string | null;
  selectedBoxLabel: string | null;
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
    shader: {
      dark: { ...base.shader.dark, ...(override.shader?.dark ?? {}) },
      light: { ...base.shader.light, ...(override.shader?.light ?? {}) },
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
    shader: {
      dark: { ...DEFAULT_SHADER_TUNING },
      light: { ...DEFAULT_SHADER_LIGHT },
    },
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
  selectedBoxId: null,
  selectedBoxLabel: null,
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
    pickMode: false,
    editorOpen: true,
    editorTab: preferredTab,
  });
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
