import { useSyncExternalStore } from 'react';

export type JpFontStyleId = 'noto' | 'ud_gothic' | 'mincho' | 'rounded';

export interface DisplayPrefs {
  /** Global UI zoom via root rem scaling (0.85 to 1.30, default 1.00) */
  uiScale: number;
  /** Extra scale multiplier specifically for Kanji & Japanese text (1.00 to 1.50, default 1.00) */
  kanjiScale: number;
  /** Extra scale multiplier for readable body, hint & meaning text (0.90 to 1.30, default 1.00) */
  textScale: number;
  /** Dedicated font-size multiplier for Mode 1 answer choice tiles (0.85 to 1.80, default 1.00) */
  mode1AnswerScale: number;
  /** Global Chibi Companion size multiplier (0.80 to 1.70, default 1.00) */
  chibiScale: number;
  /** Preferred Japanese font family for Kanji, sentences, readings & hints */
  jpFont: JpFontStyleId;
  /** Slightly stronger font weight for high-DPI / thin displays */
  crispWeight: boolean;
}

export const DISPLAY_PREFS_STORAGE_KEY = 'kurogane_display_prefs_v1';

export const DEFAULT_DISPLAY_PREFS: DisplayPrefs = {
  uiScale: 1.0,
  kanjiScale: 1.0,
  textScale: 1.0,
  mode1AnswerScale: 1.0,
  chibiScale: 1.0,
  jpFont: 'noto',
  crispWeight: false,
};

export interface JpFontMeta {
  id: JpFontStyleId;
  label: string;
  desc: string;
  jpStack: string;
  kanjiStack: string;
}

export const JP_FONT_META: Record<JpFontStyleId, JpFontMeta> = {
  noto: {
    id: 'noto',
    label: 'Noto Sans',
    desc: 'Modern balanced gothic',
    jpStack: '"Noto Sans JP", "Plus Jakarta Sans", sans-serif',
    kanjiStack: '"Shippori Mincho", "Noto Sans JP", serif',
  },
  ud_gothic: {
    id: 'ud_gothic',
    label: 'UD High-Clarity',
    desc: 'Wide-open kanji strokes',
    jpStack: '"BIZ UDPGothic", "Noto Sans JP", sans-serif',
    kanjiStack: '"BIZ UDPGothic", "Noto Sans JP", sans-serif',
  },
  mincho: {
    id: 'mincho',
    label: 'Brush Mincho',
    desc: 'Classic calligraphy serif',
    jpStack: '"Shippori Mincho", "Noto Sans JP", serif',
    kanjiStack: '"Shippori Mincho", "Noto Sans JP", serif',
  },
  rounded: {
    id: 'rounded',
    label: 'Soft Rounded',
    desc: 'Gentle & easy on eyes',
    jpStack: '"M PLUS Rounded 1c", "Noto Sans JP", sans-serif',
    kanjiStack: '"M PLUS Rounded 1c", "Noto Sans JP", sans-serif',
  },
};

export const DISPLAY_PRESETS: Array<{
  id: string;
  label: string;
  prefs: DisplayPrefs;
}> = [
  {
    id: 'compact',
    label: 'Compact',
    prefs: { uiScale: 0.9, kanjiScale: 1.0, textScale: 0.95, mode1AnswerScale: 1.0, chibiScale: 0.9, jpFont: 'noto', crispWeight: false },
  },
  {
    id: 'standard',
    label: 'Default',
    prefs: { ...DEFAULT_DISPLAY_PREFS },
  },
  {
    id: 'comfort',
    label: 'Kanji+',
    prefs: { uiScale: 1.05, kanjiScale: 1.25, textScale: 1.05, mode1AnswerScale: 1.1, chibiScale: 1.15, jpFont: 'ud_gothic', crispWeight: false },
  },
  {
    id: 'large',
    label: 'Large',
    prefs: { uiScale: 1.15, kanjiScale: 1.4, textScale: 1.15, mode1AnswerScale: 1.25, chibiScale: 1.3, jpFont: 'ud_gothic', crispWeight: true },
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
}

function normalizeDisplayPrefs(raw: Partial<DisplayPrefs> | null | undefined): DisplayPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DISPLAY_PREFS };
  const validFonts = new Set<JpFontStyleId>(['noto', 'ud_gothic', 'mincho', 'rounded']);
  return {
    uiScale: typeof raw.uiScale === 'number' ? clamp(raw.uiScale, 0.85, 1.3) : 1.0,
    kanjiScale: typeof raw.kanjiScale === 'number' ? clamp(raw.kanjiScale, 1.0, 1.5) : 1.0,
    textScale: typeof raw.textScale === 'number' ? clamp(raw.textScale, 0.9, 1.3) : 1.0,
    mode1AnswerScale:
      typeof raw.mode1AnswerScale === 'number' ? clamp(raw.mode1AnswerScale, 0.85, 1.8) : 1.0,
    chibiScale: typeof raw.chibiScale === 'number' ? clamp(raw.chibiScale, 0.8, 2.0) : 1.0,
    jpFont:
      typeof raw.jpFont === 'string' && validFonts.has(raw.jpFont as JpFontStyleId)
        ? (raw.jpFont as JpFontStyleId)
        : 'noto',
    crispWeight: Boolean(raw.crispWeight),
  };
}

function loadInitialPrefs(): DisplayPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_DISPLAY_PREFS };
    const raw = window.localStorage.getItem(DISPLAY_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DISPLAY_PREFS };
    return normalizeDisplayPrefs(JSON.parse(raw) as Partial<DisplayPrefs>);
  } catch {
    return { ...DEFAULT_DISPLAY_PREFS };
  }
}

let currentPrefs: DisplayPrefs = loadInitialPrefs();
const listeners = new Set<() => void>();

export function applyDisplayPrefsToDom(prefs: DisplayPrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const fontMeta = JP_FONT_META[prefs.jpFont];

  root.style.fontSize = `${(16 * prefs.uiScale).toFixed(2)}px`;
  root.style.setProperty('--kurogane-ui-scale', String(prefs.uiScale));
  root.style.setProperty('--kurogane-jp-scale', String(prefs.kanjiScale));
  root.style.setProperty('--kurogane-text-scale', String(prefs.textScale));
  root.style.setProperty('--kurogane-mode1-answer-scale', String(prefs.mode1AnswerScale));
  root.style.setProperty('--kurogane-chibi-scale', String(prefs.chibiScale));
  root.style.setProperty('--font-jp', fontMeta.jpStack);
  root.style.setProperty('--font-kanji', fontMeta.kanjiStack);

  if (prefs.kanjiScale > 1.001) {
    root.dataset.jpScaled = 'true';
  } else {
    delete root.dataset.jpScaled;
  }

  if (Math.abs(prefs.textScale - 1.0) > 0.001) {
    root.dataset.textScaled = 'true';
  } else {
    delete root.dataset.textScaled;
  }

  if (prefs.crispWeight) {
    root.dataset.crispWeight = 'true';
  } else {
    delete root.dataset.crispWeight;
  }
}

// Apply immediately on import so saved preferences take effect on first paint
if (typeof document !== 'undefined') {
  applyDisplayPrefsToDom(currentPrefs);
}

function emit() {
  for (const fn of listeners) fn();
}

export function updateDisplayPrefs(patch: Partial<DisplayPrefs>): void {
  currentPrefs = normalizeDisplayPrefs({ ...currentPrefs, ...patch });
  applyDisplayPrefsToDom(currentPrefs);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DISPLAY_PREFS_STORAGE_KEY, JSON.stringify(currentPrefs));
    }
  } catch {
    // Ignore storage quota issues
  }
  emit();
}

export function resetDisplayPrefs(): void {
  updateDisplayPrefs({ ...DEFAULT_DISPLAY_PREFS });
}

export function isDisplayPrefsCustomized(prefs: DisplayPrefs): boolean {
  return (
    Math.abs(prefs.uiScale - DEFAULT_DISPLAY_PREFS.uiScale) > 0.001 ||
    Math.abs(prefs.kanjiScale - DEFAULT_DISPLAY_PREFS.kanjiScale) > 0.001 ||
    Math.abs(prefs.textScale - DEFAULT_DISPLAY_PREFS.textScale) > 0.001 ||
    Math.abs(prefs.mode1AnswerScale - DEFAULT_DISPLAY_PREFS.mode1AnswerScale) > 0.001 ||
    Math.abs(prefs.chibiScale - DEFAULT_DISPLAY_PREFS.chibiScale) > 0.001 ||
    prefs.jpFont !== DEFAULT_DISPLAY_PREFS.jpFont ||
    prefs.crispWeight !== DEFAULT_DISPLAY_PREFS.crispWeight
  );
}

export function useDisplayPrefs(): DisplayPrefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => currentPrefs,
    () => DEFAULT_DISPLAY_PREFS
  );
}
