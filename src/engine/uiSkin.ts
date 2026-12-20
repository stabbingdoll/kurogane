export type UiSkinId = 'profile1' | 'profile2' | 'profile3' | 'reflect';

export interface UiSkinMeta {
  id: UiSkinId;
  name: string;
  shortName: string;
  tagline: string;
}

export const UI_SKINS: Record<UiSkinId, UiSkinMeta> = {
  profile1: {
    id: 'profile1',
    name: 'Profile 1 (OG)',
    shortName: 'Profile 1',
    tagline: 'Original Kurogane anodized slate layout — ready for Profile 1 customization',
  },
  profile2: {
    id: 'profile2',
    name: 'Profile 2 (Noir)',
    shortName: 'Profile 2',
    tagline: 'Pitch-black surfaces, subtle white-gray gradient outlines & stage-click shader animation',
  },
  profile3: {
    id: 'profile3',
    name: 'Profile 3 (OG)',
    shortName: 'Profile 3',
    tagline: 'Original Kurogane anodized slate layout — ready for Profile 3 customization',
  },
  reflect: {
    id: 'reflect',
    name: 'Cosmic Reflect',
    shortName: 'Reflect',
    tagline: 'Deep obsidian canvas, animated black hole horizon & frosted violet glass',
  },
};

export const UI_SKIN_ORDER: UiSkinId[] = ['profile1', 'profile2', 'profile3', 'reflect'];

const UI_SKIN_STORAGE_KEY = 'kurogane_ui_skin_v2';

export function loadSavedUiSkin(): UiSkinId {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'profile1';
    const raw = window.localStorage.getItem(UI_SKIN_STORAGE_KEY);
    if (raw === 'profile1' || raw === 'profile2' || raw === 'profile3' || raw === 'reflect') {
      return raw;
    }
    return 'profile1';
  } catch {
    return 'profile1';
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
