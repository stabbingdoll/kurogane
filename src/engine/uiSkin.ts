export type UiSkinId =
  | 'profile1'
  | 'profile2'
  | 'profile3'
  | 'reflect'
  | 'profile2_bs1'
  | 'profile2_bs2'
  | 'profile2_bs3'
  | 'profile2_bs4'
  | 'profile2_bs5';

export interface UiSkinMeta {
  id: UiSkinId;
  name: string;
  shortName: string;
  tagline: string;
  isCheckpoint?: boolean;
}

export const UI_SKINS: Record<UiSkinId, UiSkinMeta> = {
  profile1: {
    id: 'profile1',
    name: 'Profile 1 (Classic OG)',
    shortName: 'Profile 1',
    tagline: 'Original Kurogane anodized slate layout (Classic Archive)',
  },
  profile2: {
    id: 'profile2',
    name: 'Profile 2 (Noir · Default)',
    shortName: 'Profile 2',
    tagline: 'Default Kurogane Cyberpunk Noir UI — Learned Neon Banner, Telemetry Command Center, Light/Dark & Sound FX',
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
  profile2_bs1: {
    id: 'profile2_bs1',
    name: 'Profile 2 Black Shader #1 (Classic)',
    shortName: 'Black Shader 1',
    tagline: 'Original saved checkpoint #1 of Profile 2 Black Shader (pre-edge-change squircle snapshot)',
    isCheckpoint: true,
  },
  profile2_bs2: {
    id: 'profile2_bs2',
    name: 'Profile 2 Black Shader #2 (Snapshot)',
    shortName: 'Black Shader 2',
    tagline: 'Saved snapshot #2 of upgraded Profile 2 (Learned Neon Banner, Light/Dark, Glow Borders & Dev Only)',
    isCheckpoint: true,
  },
  profile2_bs3: {
    id: 'profile2_bs3',
    name: 'Profile 2 Black Shader #3 (Snapshot)',
    shortName: 'Black Shader 3',
    tagline: 'Saved snapshot #3 of upgraded Profile 2 (Learned Neon Banner, Light/Dark, Glow Borders & Dev Only)',
    isCheckpoint: true,
  },
  profile2_bs4: {
    id: 'profile2_bs4',
    name: 'Profile 2 Black Shader #4 (Snapshot)',
    shortName: 'Black Shader 4',
    tagline: 'Saved snapshot #4 of upgraded Profile 2 (Learned Neon Banner, Light/Dark, Glow Borders & Dev Only)',
    isCheckpoint: true,
  },
  profile2_bs5: {
    id: 'profile2_bs5',
    name: 'Profile 2 Black Shader #5 (Snapshot)',
    shortName: 'Black Shader 5',
    tagline: 'Saved snapshot #5 of upgraded Profile 2 (Learned Neon Banner, Light/Dark, Glow Borders & Dev Only)',
    isCheckpoint: true,
  },
};

export const PRIMARY_UI_SKIN_ORDER: UiSkinId[] = ['profile1', 'profile2', 'profile3', 'reflect'];

export const BLACK_SHADER_CHECKPOINT_IDS: UiSkinId[] = [
  'profile2_bs1',
  'profile2_bs2',
  'profile2_bs3',
  'profile2_bs4',
  'profile2_bs5',
];

export const UI_SKIN_ORDER: UiSkinId[] = [
  ...PRIMARY_UI_SKIN_ORDER,
  ...BLACK_SHADER_CHECKPOINT_IDS,
];

const UI_SKIN_STORAGE_KEY = 'kurogane_ui_skin_v3';

export function loadSavedUiSkin(): UiSkinId {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'profile2';
    const raw = window.localStorage.getItem(UI_SKIN_STORAGE_KEY) as UiSkinId | null;
    if (raw && raw in UI_SKINS) {
      return raw;
    }
    return 'profile2';
  } catch {
    return 'profile2';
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
