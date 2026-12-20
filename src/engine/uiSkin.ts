export type UiSkinId = 'reflect' | 'classic';

export interface UiSkinMeta {
  id: UiSkinId;
  name: string;
  shortName: string;
  tagline: string;
}

export const UI_SKINS: Record<UiSkinId, UiSkinMeta> = {
  reflect: {
    id: 'reflect',
    name: 'Cosmic Reflect',
    shortName: 'Reflect',
    tagline: 'Deep obsidian canvas, animated black hole horizon & frosted violet glass',
  },
  classic: {
    id: 'classic',
    name: 'Kurogane Classic',
    shortName: 'Classic',
    tagline: 'Anodized dark slate workspace with Liquid Glass pills',
  },
};

export const UI_SKIN_ORDER: UiSkinId[] = ['reflect', 'classic'];

const UI_SKIN_STORAGE_KEY = 'kurogane_ui_skin_v1';

export function loadSavedUiSkin(): UiSkinId {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'reflect';
    const raw = window.localStorage.getItem(UI_SKIN_STORAGE_KEY);
    if (raw === 'classic' || raw === 'reflect') return raw;
    return 'reflect';
  } catch {
    return 'reflect';
  }
}

export function saveUiSkin(skin: UiSkinId): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(UI_SKIN_STORAGE_KEY, skin);
  } catch {
    // Ignore storage errors in private browsing
  }
}
