import { useSyncExternalStore } from 'react';

export const DEV_ONLY_PASSCODE = '1101';
const DEV_AUTH_SESSION_KEY = 'kurogane_dev_only_unlocked_v1';

function readInitialUnlocked(): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return window.sessionStorage.getItem(DEV_AUTH_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

let devUnlocked = readInitialUnlocked();
const listeners = new Set<() => void>();

function notify() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (devUnlocked) {
        window.sessionStorage.setItem(DEV_AUTH_SESSION_KEY, '1');
      } else {
        window.sessionStorage.removeItem(DEV_AUTH_SESSION_KEY);
      }
    }
  } catch {
    // ignore private mode
  }
  listeners.forEach((l) => l());
}

export function verifyAndUnlockDevMode(pin: string): boolean {
  if (pin.trim() === DEV_ONLY_PASSCODE) {
    devUnlocked = true;
    notify();
    return true;
  }
  return false;
}

export function lockDevMode(): void {
  devUnlocked = false;
  notify();
}

export function isDevModeUnlocked(): boolean {
  return devUnlocked;
}

export function useDevModeUnlocked(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => devUnlocked,
    () => devUnlocked
  );
}
