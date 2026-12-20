import { useEffect, useState } from 'react';

export type ColorModePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const COLOR_MODE_STORAGE_KEY = 'kurogane_color_mode_v1';
const COLOR_MODE_EVENT = 'kurogane-color-mode-updated';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveColorMode(pref: ColorModePreference): ResolvedTheme {
  return pref === 'system' ? getSystemTheme() : pref;
}

export function loadColorModePreference(): ColorModePreference {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'dark';
    const raw = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    if (raw === 'system' || raw === 'light' || raw === 'dark') return raw;
    return 'dark';
  } catch {
    return 'dark';
  }
}

export function applyResolvedThemeToDom(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

export function setColorModePreference(pref: ColorModePreference): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, pref);
    }
  } catch {
    // ignore storage errors
  }
  applyResolvedThemeToDom(resolveColorMode(pref));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ColorModePreference>(COLOR_MODE_EVENT, { detail: pref }));
  }
}

export function useColorMode(): {
  preference: ColorModePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (pref: ColorModePreference) => void;
} {
  const [preference, setPrefState] = useState<ColorModePreference>(() => loadColorModePreference());
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());

  const resolvedTheme: ResolvedTheme = preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    applyResolvedThemeToDom(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    const onCustom = (ev: Event) => {
      const next = (ev as CustomEvent<ColorModePreference>).detail ?? loadColorModePreference();
      setPrefState(next);
    };
    window.addEventListener(COLOR_MODE_EVENT, onCustom);

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMedia = () => setSystemTheme(getSystemTheme());
    mq?.addEventListener?.('change', onMedia);

    return () => {
      window.removeEventListener(COLOR_MODE_EVENT, onCustom);
      mq?.removeEventListener?.('change', onMedia);
    };
  }, []);

  return {
    preference,
    resolvedTheme,
    setPreference: setColorModePreference,
  };
}
