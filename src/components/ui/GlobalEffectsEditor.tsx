import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  Flame,
  Globe,
  GripHorizontal,
  Layers,
  Lock,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { UI_STYLE_DEFAULTS_REVISION } from '../../config/uiStyleDefaults';
import {
  loadAura2CardTuning,
  syncAura2TuningRevisionAfterBake,
} from '../../engine/aura2Engine';
import { useColorMode } from '../../engine/colorMode';
import { lockDevMode, useDevModeUnlocked } from '../../engine/devAuth';
import { playSound } from '../../engine/soundEngine';
import {
  applyFlameAllGlobally,
  applyFlameMotionGlobally,
  applyFlamePatchGlobally,
  applyGlowAllGlobally,
  applyGlowMotionGlobally,
  applyGlowPatchGlobally,
  applyShaderAllBothThemes,
  applyShaderMotionBothThemes,
  applyShaderPatchBothThemes,
  applySpotlightPatchGlobally,
  clearBoxSelection,
  DEFAULT_FLAME_DARK,
  DEFAULT_FLAME_LIGHT,
  DEFAULT_GLOW_DARK,
  DEFAULT_GLOW_LIGHT,
  DEFAULT_LUMEN_TUNING,
  DEFAULT_SHADER_LIGHT,
  DEFAULT_SPOTLIGHT_DARK,
  DEFAULT_SPOTLIGHT_LIGHT,
  deleteCustomPreset,
  FLAME_TUNING_PRESETS,
  getEffectiveFlameTuning,
  getEffectiveGlowTuning,
  getEffectiveSpotlightTuning,
  getEffectsSnapshot,
  GLOWING_TUNING_PRESETS,
  lockBoxesFlame,
  lockBoxesGlow,
  lockBoxesSpotlight,
  lockBoxFlame,
  lockBoxGlow,
  LUMEN_TUNING_PRESETS,
  openEffectsEditor,
  persistEffectsState,
  resetLumenTuning,
  saveCustomFlamePreset,
  saveCustomGlowPreset,
  saveCustomShaderPreset,
  selectAndInspectBox,
  setBoxSelection,
  SPOTLIGHT_COLOR_PRESETS,
  syncEffectsRevisionAfterBake,
  toggleBoxSelection,
  unlockBoxesFlame,
  unlockBoxesGlow,
  unlockBoxesSpotlight,
  unlockBoxFlame,
  unlockBoxGlow,
  updateEffectsRuntime,
  updateFlameForTarget,
  updateFlameForTargets,
  updateGlowForTarget,
  updateGlowForTargets,
  updateLumenTuning,
  updateShaderForTheme,
  updateSpotlightForTarget,
  updateSpotlightForTargets,
  useProfile2Effects,
} from '../../engine/profile2EffectsStore';
import { FlameButton } from './FlameButton';
import { DevOnlyPinModal } from './DevOnlyPinModal';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import { LumenIcon } from './LumenIcon';
import { SpotlightCard } from './SpotlightCard';
import {
  DEFAULT_SHADER_TUNING,
  SHADER_TUNING_PRESETS,
  ShaderAnimation,
} from './ShaderAnimation';

function rgbMultipliersToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.max(0, Math.min(255, Math.round((v / 1.5) * 255)));
  return (
    '#' +
    [toByte(r), toByte(g), toByte(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function hexToRgbMultipliers(hex: string): { colorR: number; colorG: number; colorB: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return {
    colorR: Number(((r / 255) * 1.5).toFixed(2)),
    colorG: Number(((g / 255) * 1.5).toFixed(2)),
    colorB: Number(((b / 255) * 1.5).toFixed(2)),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0, g = 0, b = 0;
  if (hh < 60) { r = c; g = x; }
  else if (hh < 120) { r = x; g = c; }
  else if (hh < 180) { g = c; b = x; }
  else if (hh < 240) { g = x; b = c; }
  else if (hh < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (v: number) => Math.max(0, Math.min(255, Math.round((v + m) * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return { h: 220, s: 100, l: 62 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function isOptInHoverTarget(id: string): boolean {
  return (
    id.startsWith('airi-shop-') ||
    id === 'airi-study-first-btn' ||
    id === 'airi-trace-charge-btn'
  );
}

interface InspectedBoxHit {
  id: string;
  label: string;
  kind: 'glow' | 'flame';
  rect: { left: number; top: number; width: number; height: number };
}

function findDeepestGlowBoxAtPoint(x: number, y: number): InspectedBoxHit | null {
  const nodes = document.querySelectorAll<HTMLElement>('[data-glow-box-id]');
  let best: { el: HTMLElement; rect: DOMRect; area: number } | null = null;

  nodes.forEach((el) => {
    if (el.closest('[data-ui-editor-chrome="true"]')) return;
    const computed = window.getComputedStyle(el);
    if (computed.display === 'none' || computed.visibility === 'hidden' || computed.opacity === '0') return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      const area = rect.width * rect.height;
      if (!best || area < best.area) {
        best = { el, rect, area };
      }
    }
  });

  if (!best) return null;
  const hit = best as { el: HTMLElement; rect: DOMRect; area: number };
  const id = hit.el.dataset.glowBoxId;
  if (!id) return null;
  const kind: 'glow' | 'flame' = hit.el.dataset.glowBoxKind === 'flame' ? 'flame' : 'glow';
  return {
    id,
    label: hit.el.dataset.glowBoxLabel || id,
    kind,
    rect: {
      left: hit.rect.left,
      top: hit.rect.top,
      width: hit.rect.width,
      height: hit.rect.height,
    },
  };
}

interface GlobalEffectsEditorProps {
  /** Current screen label shown in the draggable studio header */
  screenLabel?: string;
  /** Optional quick launch into the Aura 3.0 Showcase / Gallery */
  onOpenAuraShowcase?: () => void;
}

interface DiscoveredDomElement {
  id: string;
  label: string;
  kind: 'glow' | 'flame';
}

function scanLiveDomElements(): DiscoveredDomElement[] {
  if (typeof document === 'undefined') return [];
  const map = new Map<string, DiscoveredDomElement>();
  document.querySelectorAll<HTMLElement>('[data-glow-box-id]').forEach((el) => {
    const id = el.dataset.glowBoxId?.trim();
    if (!id) return;
    if (el.closest('[data-ui-editor-chrome="true"]')) return;
    const kind: 'glow' | 'flame' = el.dataset.glowBoxKind === 'flame' ? 'flame' : 'glow';
    const label = el.dataset.glowBoxLabel?.trim() || id;
    if (!map.has(id)) {
      map.set(id, { id, label, kind });
    }
  });
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}

const SPECIAL_EFFECT_COMPONENTS: Array<{
  id: string;
  name: string;
  componentFile: string;
  category: 'Interactive FX' | 'Aura 3.0 Shaders' | 'Surface & Audio';
  desc: string;
  targetTab?: 'glow' | 'flame' | 'spotlight' | 'lumen' | 'shader' | 'aura_gallery';
}> = [
  {
    id: 'fx_glow',
    name: 'Glow Border',
    componentFile: 'GlowingEffect.tsx',
    category: 'Interactive FX',
    desc: 'Cursor-reactive chromatic prism borders on cards and panels.',
    targetTab: 'glow',
  },
  {
    id: 'fx_flame',
    name: 'Hover Light',
    componentFile: 'FlameButton.tsx',
    category: 'Interactive FX',
    desc: 'Thermal spotlight & edge bleed glow on buttons, hints, and Mode 1/2 tiles.',
    targetTab: 'flame',
  },
  {
    id: 'fx_spotlight',
    name: 'Spotlight Card (21st.dev)',
    componentFile: 'SpotlightCard.tsx',
    category: 'Interactive FX',
    desc: 'Cursor-tracking HSL border spotlight, white rim core, and surface glow for any card or button.',
    targetTab: 'spotlight',
  },
  {
    id: 'fx_lumen',
    name: 'Lumen Alchemy Icons',
    componentFile: 'LumenIcon.tsx',
    category: 'Interactive FX',
    desc: 'Supersampled WebGL2 balance, hint-price, and reward alchemy seal orbs.',
    targetTab: 'lumen',
  },
  {
    id: 'fx_shader',
    name: 'Shader Burst',
    componentFile: 'ShaderAnimation.tsx',
    category: 'Interactive FX',
    desc: 'Full-canvas stage transition burst and continuous ambient loop.',
    targetTab: 'shader',
  },
  {
    id: 'fx_solaris',
    name: 'Solaris Flare Rim',
    componentFile: 'SolarFlareRimCanvas.tsx',
    category: 'Aura 3.0 Shaders',
    desc: 'GPU solar corona rim with tilt sync and custom color wheel.',
    targetTab: 'aura_gallery',
  },
  {
    id: 'fx_singularity',
    name: 'Singularity Black Hole',
    componentFile: 'SingularityBlackHoleCanvas.tsx',
    category: 'Aura 3.0 Shaders',
    desc: 'VGPU ray-marched black hole accretion ring behind kanji.',
    targetTab: 'aura_gallery',
  },
  {
    id: 'fx_mercury',
    name: 'Mercury Reflective Metal',
    componentFile: 'MercuryReflectivePlateCanvas.tsx',
    category: 'Aura 3.0 Shaders',
    desc: 'WebGL2 metallic plate, anodized bevel, and kanji font reflection engine.',
    targetTab: 'aura_gallery',
  },
  {
    id: 'fx_aether',
    name: 'Aether Crystalline Depth',
    componentFile: 'AetherCrystalCanvas.tsx',
    category: 'Aura 3.0 Shaders',
    desc: 'Faceted optical glass planes with AetherShapeEditor geometry control.',
    targetTab: 'aura_gallery',
  },
  {
    id: 'fx_kintsugi',
    name: 'Eclipse Gold Kintsugi',
    componentFile: 'KintsugiGoldCanvas.tsx',
    category: 'Aura 3.0 Shaders',
    desc: 'Porcelain fracture reconstruction inlaid with Reflective Gold metal.',
    targetTab: 'aura_gallery',
  },
  {
    id: 'fx_hibiki',
    name: 'Hibiki Acoustic Resonance',
    componentFile: 'HibikiWaveformBar.tsx',
    category: 'Aura 3.0 Shaders',
    desc: 'Reactive acoustic waveform feedback for listening-first mastery.',
    targetTab: 'aura_gallery',
  },
  {
    id: 'fx_neon_banner',
    name: 'Neon Katakana Banner',
    componentFile: 'NeonKatakanaPreloader.tsx',
    category: 'Surface & Audio',
    desc: 'Animated neon katakana header preloader with custom palette.',
  },
  {
    id: 'fx_surface_pack',
    name: 'Glass, Flux & Spotlight Pack',
    componentFile: 'LiquidGlass · SpotlightGlowCard · ProgressiveFluxBar · FluxVolumeSlider',
    category: 'Surface & Audio',
    desc: 'Shared obsidian glass, progressive flux bars, stage gauges, and draggable sliders.',
  },
  {
    id: 'fx_display_audio',
    name: 'Display Sizer & VoiSona Audio',
    componentFile: 'DisplayTweakerToggle · SoundToggle · VoiceCastToggle',
    category: 'Surface & Audio',
    desc: 'Global UI zoom, Kanji boost, Mode 1 Answer Size, SFX volume, and AI.RI voice.',
  },
];

/**
 * Bottom-left Global Dock launcher button for the UI Element & Special Effects Editor.
 * Matches SoundToggle & VoiceCastToggle styling and works across EVERY screen and skin.
 */
export const UiElementEditorDockButton: React.FC = () => {
  const devUnlocked = useDevModeUnlocked();
  const { resolvedTheme } = useColorMode();
  const { state, runtime } = useProfile2Effects();
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const isLight = resolvedTheme === 'light';
  const lockedGlowCount = Object.keys(state.glow[resolvedTheme].boxes).length;
  const lockedFlameCount = Object.keys(state.flame.boxes?.[resolvedTheme] ?? {}).length;
  const totalLocked = lockedGlowCount + lockedFlameCount;

  const handleClick = () => {
    playSound('uiClick');
    if (!devUnlocked) {
      setPinModalOpen(true);
      return;
    }
    if (runtime.editorOpen) {
      updateEffectsRuntime({ editorOpen: false, pickMode: false });
    } else {
      openEffectsEditor('elements');
    }
  };

  return (
    <>
      <button
        type="button"
        data-ui-editor-chrome="true"
        data-testid="open-global-ui-editor-btn"
        onClick={handleClick}
        aria-expanded={runtime.editorOpen}
        title={
          devUnlocked
            ? 'Open Global UI Element & Special Effects Editor'
            : 'Unlock & Open Global UI Element & Special Effects Editor (Dev PIN)'
        }
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border backdrop-blur-md text-xs font-mono font-semibold transition-all cursor-pointer shadow-lg ${
          isLight
            ? runtime.editorOpen
              ? 'bg-sky-50 border-sky-400 text-sky-800'
              : 'bg-white/90 hover:bg-white border-slate-300 text-slate-800'
            : runtime.editorOpen
              ? 'bg-[#071525]/92 border-[#38bdf8]/60 text-[#7dd3fc] shadow-[0_0_18px_-6px_rgba(56,189,248,0.65)]'
              : 'bg-black/75 hover:bg-black/90 border-white/18 text-[#cfd6e3] hover:text-white'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
        <span>UI Editor</span>
        {totalLocked > 0 && devUnlocked && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-[#0284c7]/25 text-[#7dd3fc]">
            <Lock className="w-2.5 h-2.5" />
            {totalLocked}
          </span>
        )}
      </button>

      {pinModalOpen && (
        <DevOnlyPinModal
          onClose={() => setPinModalOpen(false)}
          onUnlocked={() => {
            setPinModalOpen(false);
            openEffectsEditor('elements');
          }}
        />
      )}
    </>
  );
};

/**
 * Draggable Floating "In-Editor" Studio + DevTools-Style Element Inspector.
 * Supports:
 * - Browsing ALL live UI elements on the current screen + all special effects components globally
 * - Selecting & locking ANY outer card OR inner button (`Start Mode 1`, `Play Mode 2`, Mode 1/2 answer buttons, etc.)
 * - Saving unlimited custom color/effect presets per tab (Glow Border, Hover Light, Shader Burst)
 * - Independent Dark & Light theme profiles + Save button
 */
export const GlobalEffectsEditor: React.FC<GlobalEffectsEditorProps> = ({
  screenLabel = 'Main Menu',
  onOpenAuraShowcase,
}) => {
  const devUnlocked = useDevModeUnlocked();
  const { resolvedTheme, setPreference } = useColorMode();
  const { state, runtime } = useProfile2Effects();
  const [copiedPreset, setCopiedPreset] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [elementsQuery, setElementsQuery] = useState('');
  const [liveElements, setLiveElements] = useState<DiscoveredDomElement[]>([]);
  // Strictly separated from single-box Inspect Mode: defaults OFF and only applies when on Global scope
  const [globalSyncMode, setGlobalSyncMode] = useState(false);
  const [syncBothThemes, setSyncBothThemes] = useState(false);
  const [globalToast, setGlobalToast] = useState('');
  const [bakeStatus, setBakeStatus] = useState<{
    kind: 'idle' | 'saving' | 'success' | 'fallback' | 'error';
    message: string;
  }>({ kind: 'idle', message: '' });
  const [shaderPreviewSeq, setShaderPreviewSeq] = useState(0);
  const [presetNameDraft, setPresetNameDraft] = useState('');

  // Draggable drawer position (null = default docked bottom-right)
  const drawerRef = useRef<HTMLElement | null>(null);
  const [drawerPos, setDrawerPos] = useState<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  }>({ active: false, pointerId: -1, offsetX: 0, offsetY: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // DevTools-style Element Inspector live hover box + persistent multi-selected box frames
  const [hoveredBox, setHoveredBox] = useState<InspectedBoxHit | null>(null);
  const [selectedRects, setSelectedRects] = useState<
    Array<{ id: string; label: string; left: number; top: number; width: number; height: number }>
  >([]);

  const activeTheme = resolvedTheme;
  const glowBucket = state.glow[activeTheme];
  const flameBoxBucket = state.flame.boxes?.[activeTheme] ?? {};
  const spotlightBucket = state.spotlight?.[activeTheme] ?? {
    global: activeTheme === 'light' ? DEFAULT_SPOTLIGHT_LIGHT : DEFAULT_SPOTLIGHT_DARK,
    boxes: {},
  };
  const selectedIds =
    runtime.selectedBoxIds.length > 0
      ? runtime.selectedBoxIds
      : runtime.selectedBoxId
        ? [runtime.selectedBoxId]
        : [];
  const selectedTargets = selectedIds.map((id) => ({
    id,
    label:
      runtime.selectedBoxLabels[id] ??
      runtime.registeredBoxes[id] ??
      glowBucket.boxes[id]?.label ??
      flameBoxBucket[id]?.label ??
      spotlightBucket.boxes[id]?.label ??
      id,
  }));
  const selectedBoxId = selectedIds[0] ?? null;
  const selectedBoxLabel = selectedTargets[0]?.label ?? null;
  const isMultiSelected = selectedTargets.length > 1;

  const { tuning: activeGlow, isLocked: isSelectedGlowLocked } = getEffectiveGlowTuning(
    state,
    activeTheme,
    selectedBoxId ?? undefined
  );
  const { tuning: rawActiveFlame, isLocked: isSelectedFlameLocked } = getEffectiveFlameTuning(
    state,
    activeTheme,
    selectedBoxId ?? undefined
  );
  const allSelectedOptInUnlocked =
    selectedTargets.length > 0 &&
    selectedTargets.every((t) => isOptInHoverTarget(t.id) && !flameBoxBucket[t.id]);
  const activeFlame = allSelectedOptInUnlocked
    ? { ...rawActiveFlame, enabled: false }
    : rawActiveFlame;
  const { tuning: activeSpotlight, isLocked: isSelectedSpotlightLocked } =
    getEffectiveSpotlightTuning(state, activeTheme, selectedBoxId ?? undefined);
  const activeShader = state.shader[activeTheme];
  const activeLumen = state.lumen ?? DEFAULT_LUMEN_TUNING;
  const lockedGlowBoxes = Object.entries(glowBucket.boxes);
  const lockedFlameBoxes = Object.entries(flameBoxBucket);
  const lockedSpotlightBoxes = Object.entries(spotlightBucket.boxes);
  const totalLockedCount =
    lockedGlowBoxes.length + lockedFlameBoxes.length + lockedSpotlightBoxes.length;
  const registeredBoxEntries = Object.entries(runtime.registeredBoxes);
  const isSingleBoxScope =
    selectedTargets.length > 0 &&
    runtime.editorTab !== 'shader' &&
    runtime.editorTab !== 'lumen' &&
    runtime.editorTab !== 'elements';

  const refreshLiveElements = useCallback(() => {
    setLiveElements(scanLiveDomElements());
  }, []);

  // Auto-discover all live UI elements whenever the editor opens, switches screens, or flips to Elements tab
  useEffect(() => {
    if (!devUnlocked || !runtime.editorOpen) return;
    const timer = window.setTimeout(refreshLiveElements, 80);
    return () => window.clearTimeout(timer);
  }, [devUnlocked, runtime.editorOpen, runtime.editorTab, screenLabel, refreshLiveElements]);

  // Whenever the user inspects or selects a specific box, automatically disengage Global Slider Sync
  // so single-box edits NEVER bleed into Global or other locked boxes!
  useEffect(() => {
    if (selectedBoxId) {
      setGlobalSyncMode(false);
    }
  }, [selectedBoxId]);

  // Keep draggable studio inside viewport on resize
  useEffect(() => {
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

  // Track all selected boxes' screen rects so crisp selection frames stay pinned while scrolling
  const selectedIdsKey = selectedIds.join('|');
  const syncSelectedRects = useCallback(() => {
    if (!runtime.editorOpen || selectedTargets.length === 0) {
      setSelectedRects([]);
      return;
    }
    const nextRects: Array<{
      id: string;
      label: string;
      left: number;
      top: number;
      width: number;
      height: number;
    }> = [];
    for (const target of selectedTargets) {
      const el = document.querySelector<HTMLElement>(
        `[data-glow-box-id="${CSS.escape(target.id)}"]`
      );
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      nextRects.push({
        id: target.id,
        label: target.label,
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
      });
    }
    setSelectedRects(nextRects);
  }, [runtime.editorOpen, selectedIdsKey]);

  useEffect(() => {
    syncSelectedRects();
    if (!runtime.editorOpen || selectedIds.length === 0) return;
    window.addEventListener('scroll', syncSelectedRects, true);
    window.addEventListener('resize', syncSelectedRects);
    return () => {
      window.removeEventListener('scroll', syncSelectedRects, true);
      window.removeEventListener('resize', syncSelectedRects);
    };
  }, [syncSelectedRects, runtime.editorOpen, selectedIdsKey]);

  // Capture-phase DevTools Element Inspector listeners when Pick Mode is active!
  // Swallows ALL pointer/mouse/click events outside editor chrome so buttons NEVER click while picking.
  useEffect(() => {
    if (!runtime.pickMode) {
      setHoveredBox(null);
      document.body.style.cursor = '';
      return;
    }

    document.body.style.cursor = 'crosshair';

    const isInsideEditorChrome = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('[data-ui-editor-chrome="true"]'));

    const swallowOutside = (e: Event) => {
      if (isInsideEditorChrome(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isInsideEditorChrome(e.target)) {
        setHoveredBox(null);
        return;
      }
      setHoveredBox(findDeepestGlowBoxAtPoint(e.clientX, e.clientY));
    };

    const onPointerDownCapture = (e: PointerEvent) => {
      if (isInsideEditorChrome(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      // Arm persistent release/click suppressor so even if pickMode exits immediately
      // or the user holds the mouse button down for >1s, the button NEVER receives a click!
      let cleaned = false;
      const cleanupSwallow = () => {
        if (cleaned) return;
        cleaned = true;
        window.removeEventListener('mousedown', swallowAfterPick, true);
        window.removeEventListener('pointerup', swallowAfterPick, true);
        window.removeEventListener('mouseup', swallowAfterPick, true);
        window.removeEventListener('click', swallowAfterPick, true);
        window.removeEventListener('auxclick', swallowAfterPick, true);
      };
      const swallowAfterPick = (ev: Event) => {
        if (isInsideEditorChrome(ev.target)) return;
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        if (ev.type === 'click') {
          cleanupSwallow();
        }
      };
      window.addEventListener('mousedown', swallowAfterPick, true);
      window.addEventListener('pointerup', swallowAfterPick, true);
      window.addEventListener('mouseup', swallowAfterPick, true);
      window.addEventListener('click', swallowAfterPick, true);
      window.addEventListener('auxclick', swallowAfterPick, true);
      window.setTimeout(cleanupSwallow, 2000);

      const hit = findDeepestGlowBoxAtPoint(e.clientX, e.clientY);
      if (!hit) return;

      if (runtime.multiPickMode || e.shiftKey) {
        toggleBoxSelection(hit.id, hit.label, true);
        return;
      }

      setHoveredBox(null);
      const preferredTab =
        runtime.editorTab === 'spotlight' || runtime.editorTab === 'flame' || runtime.editorTab === 'glow'
          ? runtime.editorTab
          : hit.kind === 'flame'
            ? 'flame'
            : 'glow';
      selectAndInspectBox(hit.id, hit.label, preferredTab);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        updateEffectsRuntime({ pickMode: false });
      }
    };

    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerdown', onPointerDownCapture, true);
    window.addEventListener('mousedown', swallowOutside, true);
    window.addEventListener('pointerup', swallowOutside, true);
    window.addEventListener('mouseup', swallowOutside, true);
    window.addEventListener('click', swallowOutside, true);
    window.addEventListener('auxclick', swallowOutside, true);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerdown', onPointerDownCapture, true);
      window.removeEventListener('mousedown', swallowOutside, true);
      window.removeEventListener('pointerup', swallowOutside, true);
      window.removeEventListener('mouseup', swallowOutside, true);
      window.removeEventListener('click', swallowOutside, true);
      window.removeEventListener('auxclick', swallowOutside, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [runtime.pickMode, runtime.multiPickMode, runtime.editorTab]);

  // Drag handlers for moving the UI Effects Studio anywhere on screen
  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (!drawerRef.current) return;
    const rect = drawerRef.current.getBoundingClientRect();
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    };
    setDrawerPos({ x: rect.left, y: rect.top });
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !drawerRef.current) return;
    const rect = drawerRef.current.getBoundingClientRect();
    const rawX = e.clientX - dragStateRef.current.offsetX;
    const rawY = e.clientY - dragStateRef.current.offsetY;
    const maxX = Math.max(8, window.innerWidth - rect.width - 8);
    const maxY = Math.max(8, window.innerHeight - 64);
    setDrawerPos({
      x: Math.max(8, Math.min(maxX, rawX)),
      y: Math.max(8, Math.min(maxY, rawY)),
    });
  };

  const handleDragPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleSaveCustomPreset = () => {
    const fallbackName =
      runtime.editorTab === 'glow'
        ? `Glow ${state.customPresets.glow.length + 1}`
        : runtime.editorTab === 'flame'
          ? `Light ${state.customPresets.flame.length + 1}`
          : `Shader ${state.customPresets.shader.length + 1}`;
    const name = presetNameDraft.trim() || fallbackName;

    if (runtime.editorTab === 'glow') {
      saveCustomGlowPreset(name, activeGlow);
    } else if (runtime.editorTab === 'flame') {
      saveCustomFlamePreset(name, activeFlame);
    } else {
      const dotHex = rgbMultipliersToHex(activeShader.colorR, activeShader.colorG, activeShader.colorB);
      saveCustomShaderPreset(name, dotHex, activeShader);
    }
    setPresetNameDraft('');
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  const triggerGlobalToast = (msg: string) => {
    setGlobalToast(msg);
    window.setTimeout(() => {
      setGlobalToast((cur) => (cur === msg ? '' : cur));
    }, 2600);
  };

  const handleGlowMotionChange = (patch: Partial<import('../../engine/profile2EffectsStore').GlowingEffectTuning>) => {
    if (selectedTargets.length > 0) {
      updateGlowForTargets(activeTheme, selectedTargets, patch);
      return;
    }
    if (globalSyncMode) {
      applyGlowPatchGlobally(activeTheme, patch, syncBothThemes);
    } else {
      updateGlowForTarget(activeTheme, null, null, patch);
    }
  };

  const handleFlameMotionChange = (patch: Partial<import('../../engine/profile2EffectsStore').FlameTuningParams>) => {
    if (selectedTargets.length > 0) {
      const autoEnable =
        patch.enabled === undefined && allSelectedOptInUnlocked ? { enabled: true } : {};
      updateFlameForTargets(activeTheme, selectedTargets, { ...autoEnable, ...patch });
      return;
    }
    if (globalSyncMode) {
      applyFlamePatchGlobally(activeTheme, patch, syncBothThemes);
    } else {
      updateFlameForTarget(activeTheme, null, null, patch);
    }
  };

  const handleSpotlightChange = (patch: Partial<import('../../engine/profile2EffectsStore').SpotlightCardTuning>) => {
    if (selectedTargets.length > 0) {
      updateSpotlightForTargets(activeTheme, selectedTargets, patch);
      return;
    }
    if (globalSyncMode) {
      applySpotlightPatchGlobally(activeTheme, patch, syncBothThemes);
    } else {
      updateSpotlightForTarget(activeTheme, null, null, patch);
    }
  };

  const handleShaderMotionChange = (patch: Partial<import('./ShaderAnimation').ShaderTuningParams>) => {
    if (syncBothThemes) {
      applyShaderPatchBothThemes(patch);
    } else {
      updateShaderForTheme(activeTheme, patch);
    }
  };

  const handleSaveAll = () => {
    if (runtime.editorTab === 'glow' && selectedTargets.length > 0) {
      lockBoxesGlow(activeTheme, selectedTargets, activeGlow);
    } else if (runtime.editorTab === 'flame' && selectedTargets.length > 0) {
      lockBoxesFlame(activeTheme, selectedTargets, activeFlame);
    } else if (runtime.editorTab === 'spotlight' && selectedTargets.length > 0) {
      lockBoxesSpotlight(activeTheme, selectedTargets, activeSpotlight);
    } else {
      persistEffectsState(true);
    }
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  const handleBakeToDefaultBuild = async () => {
    // First lock/persist any currently active box edit locally
    if (runtime.editorTab === 'glow' && selectedTargets.length > 0) {
      lockBoxesGlow(activeTheme, selectedTargets, activeGlow);
    } else if (runtime.editorTab === 'flame' && selectedTargets.length > 0) {
      lockBoxesFlame(activeTheme, selectedTargets, activeFlame);
    } else if (runtime.editorTab === 'spotlight' && selectedTargets.length > 0) {
      lockBoxesSpotlight(activeTheme, selectedTargets, activeSpotlight);
    } else {
      persistEffectsState(true);
    }

    const latestEffectsState = getEffectsSnapshot().state;
    const latestAura2Tuning = loadAura2CardTuning();

    setBakeStatus({ kind: 'saving', message: 'Writing to src/config/uiStyleDefaults.ts…' });

    try {
      const response = await fetch('/__kurogane/bake-ui-defaults', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          effectsState: latestEffectsState,
          aura2Tuning: latestAura2Tuning,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        ok?: boolean;
        revision?: number;
        path?: string;
        lockedBoxesCount?: number;
        error?: string;
      };

      if (!data.ok || typeof data.revision !== 'number') {
        throw new Error(data.error || 'Unexpected server response');
      }

      syncEffectsRevisionAfterBake(data.revision);
      syncAura2TuningRevisionAfterBake(data.revision);
      playSound('perfect');
      setBakeStatus({
        kind: 'success',
        message: `Baked Rev #${data.revision} to repo (${data.lockedBoxesCount ?? totalLockedCount} locked boxes) — ready to push!`,
      });
    } catch {
      // Production / static hosting has no local Vite middleware: copy full JSON to clipboard cleanly
      const exportBundle = JSON.stringify(
        { effectsState: latestEffectsState, aura2Tuning: latestAura2Tuning },
        null,
        2
      );
      navigator.clipboard?.writeText(exportBundle).catch(() => {});
      setBakeStatus({
        kind: 'fallback',
        message:
          'Live static site: copied full UI config JSON to clipboard. Open localhost:3000 to write directly to repo.',
      });
    }
  };

  const handleCopyJson = () => {
    const payload =
      runtime.editorTab === 'elements'
        ? {
            screen: screenLabel,
            theme: activeTheme,
            elements: liveElements,
            specialEffects: SPECIAL_EFFECT_COMPONENTS.map((fx) => ({
              id: fx.id,
              name: fx.name,
              componentFile: fx.componentFile,
              category: fx.category,
            })),
          }
          : runtime.editorTab === 'glow'
            ? { theme: activeTheme, targets: selectedIds.length > 0 ? selectedIds : 'global', ...activeGlow }
            : runtime.editorTab === 'flame'
              ? { theme: activeTheme, targets: selectedIds.length > 0 ? selectedIds : 'global', ...activeFlame }
              : runtime.editorTab === 'spotlight'
                ? { theme: activeTheme, targets: selectedIds.length > 0 ? selectedIds : 'global', ...activeSpotlight }
                : runtime.editorTab === 'lumen'
                  ? { ...activeLumen }
                  : { theme: activeTheme, ...activeShader };
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2)).catch(() => {});
    setCopiedPreset(true);
    window.setTimeout(() => setCopiedPreset(false), 1800);
  };

  const handleResetActiveTab = () => {
    if (runtime.editorTab === 'elements') {
      setElementsQuery('');
      refreshLiveElements();
      return;
    }
    if (runtime.editorTab === 'glow') {
      if (selectedIds.length > 0) {
        unlockBoxesGlow(activeTheme, selectedIds);
      } else {
        updateGlowForTarget(
          activeTheme,
          null,
          null,
          activeTheme === 'light' ? DEFAULT_GLOW_LIGHT : DEFAULT_GLOW_DARK
        );
      }
    } else if (runtime.editorTab === 'flame') {
      if (selectedIds.length > 0) {
        unlockBoxesFlame(activeTheme, selectedIds);
      } else {
        updateFlameForTarget(
          activeTheme,
          null,
          null,
          activeTheme === 'light' ? DEFAULT_FLAME_LIGHT : DEFAULT_FLAME_DARK
        );
      }
    } else if (runtime.editorTab === 'spotlight') {
      if (selectedIds.length > 0) {
        unlockBoxesSpotlight(activeTheme, selectedIds);
      } else {
        updateSpotlightForTarget(
          activeTheme,
          null,
          null,
          activeTheme === 'light' ? DEFAULT_SPOTLIGHT_LIGHT : DEFAULT_SPOTLIGHT_DARK
        );
      }
    } else if (runtime.editorTab === 'lumen') {
      resetLumenTuning();
    } else {
      updateShaderForTheme(
        activeTheme,
        activeTheme === 'light' ? DEFAULT_SHADER_LIGHT : DEFAULT_SHADER_TUNING
      );
    }
  };

  const isLight = activeTheme === 'light';

  return (
    <>
      {/* DEVTOOLS-STYLE FIXED HOVER HIGHLIGHTER (When Element Inspector / Pick Mode is ON) */}
      {runtime.pickMode && hoveredBox && (
        <div
          aria-hidden="true"
          data-testid="element-inspector-hover-box"
          style={{
            position: 'fixed',
            left: hoveredBox.rect.left - 2,
            top: hoveredBox.rect.top - 2,
            width: hoveredBox.rect.width + 4,
            height: hoveredBox.rect.height + 4,
            zIndex: 9998,
            pointerEvents: 'none',
            borderRadius: 10,
            border: hoveredBox.kind === 'flame' ? '2px solid #f97316' : '2px solid #0ea5e9',
            backgroundColor:
              hoveredBox.kind === 'flame' ? 'rgba(249, 115, 22, 0.16)' : 'rgba(14, 165, 233, 0.14)',
            boxShadow:
              hoveredBox.kind === 'flame'
                ? '0 0 0 1px rgba(255,255,255,0.45) inset, 0 0 24px rgba(249, 115, 22, 0.45)'
                : '0 0 0 1px rgba(255,255,255,0.45) inset, 0 0 24px rgba(14, 165, 233, 0.45)',
            transition: 'left 50ms ease-out, top 50ms ease-out, width 50ms ease-out, height 50ms ease-out',
          }}
        >
          <span
            data-keep-white="true"
            style={{
              position: 'absolute',
              top: hoveredBox.rect.top < 36 ? 6 : -26,
              left: 0,
              backgroundColor: hoveredBox.kind === 'flame' ? '#ea580c' : '#0284c7',
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold text-white shadow-lg whitespace-nowrap"
          >
            {(Boolean(glowBucket.boxes[hoveredBox.id]) || Boolean(flameBoxBucket[hoveredBox.id])) && (
              <Lock className="w-3 h-3" />
            )}
            <span>Click to Edit: {hoveredBox.label}</span>
            <span className="opacity-75 text-[10px]">
              {Math.round(hoveredBox.rect.width)}×{Math.round(hoveredBox.rect.height)}
            </span>
          </span>
        </div>
      )}

      {/* PERSISTENT SELECTED-BOX OUTLINES WHILE EDITING IN THE STUDIO (Single or Multi-Select!) */}
      {runtime.editorOpen &&
        selectedRects.map((sr, idx) => (
          <div
            key={sr.id}
            aria-hidden="true"
            data-testid={
              idx === 0 ? 'element-inspector-selected-box' : `element-inspector-selected-box-${sr.id}`
            }
            style={{
              position: 'fixed',
              left: sr.left - 2,
              top: sr.top - 2,
              width: sr.width + 4,
              height: sr.height + 4,
              zIndex: 45,
              pointerEvents: 'none',
              borderRadius: 10,
              border: isMultiSelected ? '2px dashed #a855f7' : '2px dashed #0ea5e9',
              boxShadow: isMultiSelected
                ? '0 0 18px rgba(168, 85, 247, 0.35)'
                : '0 0 18px rgba(14, 165, 233, 0.3)',
            }}
          >
            <span
              data-keep-white="true"
              style={{
                position: 'absolute',
                top: sr.top < 32 ? 6 : -24,
                right: 0,
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold text-white shadow-md whitespace-nowrap ${
                isMultiSelected ? 'bg-[#7c3aed]' : 'bg-[#0284c7]'
              }`}
            >
              {(Boolean(glowBucket.boxes[sr.id]) ||
                Boolean(flameBoxBucket[sr.id]) ||
                Boolean(spotlightBucket.boxes[sr.id])) && <Lock className="w-2.5 h-2.5" />}
              {isMultiSelected ? `#${idx + 1} ${sr.label}` : `Editing: ${sr.label}`}
            </span>
          </div>
        ))}

      {/* Top-Center Floating Inspector Status Bar when Pick Mode is Active */}
      {runtime.pickMode && (
        <div
          data-ui-editor-chrome="true"
          data-testid="glow-pick-mode-banner"
          data-keep-white="true"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#0284c7] text-white text-xs font-medium shadow-2xl border border-white/25"
        >
          <Crosshair className="w-4 h-4 animate-pulse shrink-0" />
          <span>
            {hoveredBox
              ? runtime.multiPickMode
                ? `Click to toggle "${hoveredBox.label}" (${selectedTargets.length} selected)`
                : `Click to select "${hoveredBox.label}" (Shift+Click for multi)`
              : runtime.multiPickMode
                ? `Multi-Select ON · Click elements to add/remove (${selectedTargets.length} selected)`
                : 'Hover & click ANY box or button to select (never triggers button click)'}
          </span>
          <button
            type="button"
            data-testid="pick-multi-select-toggle"
            onClick={() => updateEffectsRuntime({ multiPickMode: !runtime.multiPickMode })}
            data-keep-white="true"
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer border ${
              runtime.multiPickMode
                ? 'bg-[#7c3aed] border-white/40 text-white'
                : 'bg-black/25 hover:bg-black/40 border-white/20 text-white'
            }`}
          >
            Multi: {runtime.multiPickMode ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => updateEffectsRuntime({ pickMode: false })}
            data-keep-white="true"
            className="px-2.5 py-0.5 rounded-full bg-black/30 hover:bg-black/50 text-white text-[11px] font-semibold cursor-pointer"
          >
            {selectedTargets.length > 0 ? `Done (${selectedTargets.length})` : 'Done (Esc)'}
          </button>
        </div>
      )}

      {/* Bottom-left global dock button lives in App.tsx (UiElementEditorDockButton) so it never collides with QuickNoteOverlay */}

      {/* DRAGGABLE FLOATING UI EFFECTS STUDIO DRAWER */}
      {devUnlocked && runtime.editorOpen && (
        <aside
          ref={drawerRef}
          data-ui-editor-chrome="true"
          data-testid="global-ui-editor-drawer"
          aria-label="Profile 2 UI Effects Studio"
          style={
            drawerPos
              ? {
                  position: 'fixed',
                  left: `${drawerPos.x}px`,
                  top: `${drawerPos.y}px`,
                  right: 'auto',
                  bottom: 'auto',
                  maxHeight: 'calc(100vh - 2rem)',
                }
              : {
                  position: 'fixed',
                  right: '16px',
                  bottom: '64px',
                  left: 'auto',
                  top: 'auto',
                  maxHeight: 'calc(100vh - 88px)',
                }
          }
          className={`z-[88] w-[476px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-[12px] profile2-outline-box bg-[#08080a]/96 backdrop-blur-xl p-4 shadow-2xl space-y-3.5 border border-white/[0.14] ${
            isDragging ? 'select-none ring-2 ring-[#38bdf8]/60' : ''
          }`}
        >
          {/* Draggable Header Bar */}
          <div
            data-testid="ui-editor-drag-handle"
            onPointerDown={handleDragPointerDown}
            onPointerMove={handleDragPointerMove}
            onPointerUp={handleDragPointerUp}
            onPointerCancel={handleDragPointerUp}
            title="Drag header to move the UI Editor anywhere on screen"
            className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/[0.09] cursor-grab active:cursor-grabbing select-none"
          >
            <div className="flex items-start gap-2 min-w-0">
              <GripHorizontal className="w-4 h-4 text-[#8994a9] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white leading-tight">
                  UI Effects Studio
                </div>
                <div className="text-[10px] font-mono text-[#7dd3fc] leading-snug break-words mt-0.5">
                  {screenLabel}
                </div>
                <div className="text-[9.5px] text-[#8a94a6] leading-tight mt-0.5">
                  Drag to move · {isLight ? 'Light' : 'Dark'} profile
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-sfx="custom"
                onClick={() => {
                  playSound('modalClose');
                  updateEffectsRuntime({ editorOpen: false, pickMode: false });
                  lockDevMode();
                }}
                title="Re-lock Dev Mode behind PIN 1101"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] hover:bg-[#f06464]/20 text-[#a1a1aa] hover:text-[#fda4af] cursor-pointer"
              >
                <Lock className="w-2.5 h-2.5" />
                Lock
              </button>
              {drawerPos && (
                <button
                  type="button"
                  onClick={() => setDrawerPos(null)}
                  title="Dock back to bottom-right"
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-[#a1a1aa] hover:text-white cursor-pointer"
                >
                  Dock
                </button>
              )}
              <button
                type="button"
                onClick={() => updateEffectsRuntime({ editorOpen: false, pickMode: false })}
                aria-label="Close UI Effects Studio"
                className="p-1 rounded-lg hover:bg-white/10 text-[#a1a1aa] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Theme Profile Bar: Edit Dark vs Light directly inside the Tuner! */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] bg-black border border-white/[0.10]">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
              Theme Profile
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreference('dark')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[5px] text-[11px] cursor-pointer ${
                  activeTheme === 'dark'
                    ? 'bg-white/18 text-white font-semibold'
                    : 'text-[#8994a9] hover:text-white'
                }`}
              >
                <Moon className="w-3 h-3" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => setPreference('light')}
                data-keep-white={isLight ? 'true' : undefined}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[5px] text-[11px] cursor-pointer ${
                  isLight
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-[#8994a9] hover:text-white'
                }`}
              >
                <Sun className="w-3 h-3" />
                Light
              </button>
            </div>
          </div>

          {/* Scope Isolation Bar: Strictly Separates Single/Multi-Box Inspect Edits vs Global Sync */}
          {isSingleBoxScope ? (
            <div
              data-testid="edit-scope-single"
              className={`rounded-[8px] border px-2.5 py-2 space-y-1.5 ${
                isMultiSelected
                  ? 'border-purple-400/50 bg-[#120b1f]/95'
                  : 'border-[#38bdf8]/45 bg-[#071320]/95'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex items-center gap-1.5 min-w-0 text-[11px] font-semibold ${
                    isMultiSelected ? 'text-purple-200' : 'text-[#7dd3fc]'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isMultiSelected
                      ? `Multi-Select: ${selectedTargets.length} Elements`
                      : `Single Box: ${selectedBoxLabel}`}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="switch-to-global-scope-btn"
                  onClick={() => clearBoxSelection()}
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white whitespace-nowrap cursor-pointer"
                >
                  Back to Global
                </button>
              </div>
              {isMultiSelected ? (
                <div className="flex flex-wrap gap-1">
                  {selectedTargets.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-mono bg-purple-500/20 border border-purple-400/40 text-purple-100"
                    >
                      <span className="truncate max-w-[140px]">{t.label}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${t.label} from selection`}
                        onClick={() => toggleBoxSelection(t.id, t.label, false)}
                        className="text-purple-200 hover:text-white cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-[10px] text-[#9bb0d4] leading-snug">
                  Inspect Mode isolated — sliders &amp; colors ONLY edit <strong>{selectedBoxLabel}</strong> (Global &amp; other boxes untouched).
                </div>
              )}
              {globalToast && (
                <div data-testid="global-sync-toast" className="text-[10px] font-mono text-[#6ee7b7] pt-0.5">
                  ✓ {globalToast}
                </div>
              )}
            </div>
          ) : (
            <div
              data-testid="global-sync-bar"
              className={`rounded-[8px] border px-2.5 py-2 space-y-1.5 ${
                globalSyncMode
                  ? 'border-emerald-400/35 bg-[#06120f]/90'
                  : 'border-white/[0.12] bg-black/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="global-sync-toggle"
                  onClick={() => {
                    updateEffectsRuntime({ selectedBoxId: null, selectedBoxLabel: null, pickMode: false });
                    setGlobalSyncMode((v) => !v);
                  }}
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-white cursor-pointer"
                  title="When ON (in Global Scope), dragging Speed, Spread, Border, Fade, or Motion sliders updates Global + ALL locked boxes live without overwriting their custom colors"
                >
                  <Layers
                    className={`w-3.5 h-3.5 ${globalSyncMode ? 'text-[#34d399]' : 'text-[#71717a]'}`}
                  />
                  <span>Sync Locked Boxes</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono uppercase ${
                      globalSyncMode
                        ? 'bg-[#34d399]/20 border border-[#34d399]/45 text-[#6ee7b7]'
                        : 'bg-white/[0.06] border border-white/15 text-[#a1a1aa]'
                    }`}
                  >
                    {globalSyncMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="sync-both-themes-toggle"
                  onClick={() => setSyncBothThemes((v) => !v)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono border cursor-pointer transition-colors ${
                    syncBothThemes
                      ? 'bg-[#38bdf8]/18 border-[#38bdf8]/45 text-[#7dd3fc] font-semibold'
                      : 'bg-white/[0.04] border-white/12 text-[#a1a1aa] hover:text-white'
                  }`}
                  title="Mirror global edits across both Dark and Light themes"
                >
                  Dark+Light: {syncBothThemes ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="text-[10px] text-[#9aa5ba] leading-snug">
                {runtime.editorTab === 'lumen'
                  ? 'Lumen tab · Live global controls for all Balance, Hint Price & Reward icons (both themes).'
                  : runtime.editorTab === 'shader'
                    ? syncBothThemes
                      ? 'Shader sliders update both Dark & Light themes live.'
                      : `Shader sliders edit ${activeTheme} theme only (use buttons below to sync Dark+Light).`
                    : globalSyncMode
                      ? `Global Mode · Sliders update Global + all ${totalLockedCount} locked boxes live (custom colors kept).`
                      : 'Global Mode · Sliders edit unlocked boxes only. Turn ON "Sync Locked Boxes" to change speed everywhere.'}
              </div>
              {globalToast && (
                <div
                  data-testid="global-sync-toast"
                  className="text-[10px] font-mono text-[#6ee7b7] pt-0.5"
                >
                  ✓ {globalToast}
                </div>
              )}
            </div>
          )}

          {/* Universal Pick & Multi-Select Bar (available across ALL modes & tabs!) */}
          <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-[8px] bg-black border border-white/[0.10] text-[10.5px]">
            <span className="font-mono uppercase tracking-wider text-[9.5px] text-[#94a3b8] shrink-0">
              Select
            </span>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <button
                type="button"
                data-testid="studio-top-pick-btn"
                onClick={() =>
                  updateEffectsRuntime({
                    pickMode: !(runtime.pickMode && !runtime.multiPickMode),
                    multiPickMode: false,
                  })
                }
                data-keep-white="true"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] font-semibold cursor-pointer ${
                  runtime.pickMode && !runtime.multiPickMode
                    ? 'bg-[#e11d48] text-white'
                    : 'bg-[#0284c7] hover:bg-[#0369a1] text-white'
                }`}
              >
                <Crosshair className="w-3 h-3" />
                <span>{runtime.pickMode && !runtime.multiPickMode ? 'Picking…' : 'Pick'}</span>
              </button>
              <button
                type="button"
                data-testid="studio-top-multi-pick-btn"
                onClick={() =>
                  updateEffectsRuntime({
                    pickMode: !(runtime.pickMode && runtime.multiPickMode),
                    multiPickMode: true,
                  })
                }
                data-keep-white="true"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] font-semibold cursor-pointer ${
                  runtime.pickMode && runtime.multiPickMode
                    ? 'bg-[#e11d48] text-white'
                    : 'bg-[#7c3aed] hover:bg-[#6d28d9] text-white'
                }`}
                title="Select multiple buttons, cards, or panels across ALL tabs (Glow, Hover, Spot)"
              >
                <span>
                  {runtime.pickMode && runtime.multiPickMode
                    ? `Multi Picking (${selectedTargets.length})`
                    : `Multi-Select (${selectedTargets.length})`}
                </span>
              </button>
              {selectedTargets.length > 0 && (
                <button
                  type="button"
                  onClick={() => clearBoxSelection()}
                  className="px-2 py-1 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-[#cbd5e1] hover:text-white font-mono text-[10px] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* 6-Tab Switcher: Elements + Glow + Hover + Spot + Lumen + Shader */}
          <div className="grid grid-cols-[1.22fr_0.9fr_0.95fr_0.86fr_0.98fr_1.02fr] gap-1 p-1 rounded-[8px] bg-black border border-white/[0.10] text-[10px]">
            {(
              [
                { id: 'elements', label: 'Elements', Icon: Layers },
                { id: 'glow', label: 'Glow', Icon: Sparkles },
                { id: 'flame', label: 'Hover', Icon: Flame },
                { id: 'spotlight', label: 'Spot', Icon: Sun },
                { id: 'lumen', label: 'Lumen', Icon: Globe },
                { id: 'shader', label: 'Shader', Icon: SlidersHorizontal },
              ] as const
            ).map((tab) => {
              const active = runtime.editorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`ui-editor-tab-${tab.id}`}
                  onClick={() => updateEffectsRuntime({ editorTab: tab.id })}
                  data-keep-white={active && isLight ? 'true' : undefined}
                  className={`py-1.5 px-1.5 rounded-[6px] font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'bg-white text-black font-semibold'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  <tab.Icon className="w-3 h-3 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ================================================================= */}
          {/* TAB 0: ALL UI ELEMENTS & SPECIAL EFFECTS COMPONENTS CATALOG       */}
          {/* ================================================================= */}
          {runtime.editorTab === 'elements' && (() => {
            const q = elementsQuery.trim().toLowerCase();
            const liveById = new Map<string, DiscoveredDomElement>();
            for (const el of liveElements) liveById.set(el.id, el);
            for (const [id, label] of registeredBoxEntries) {
              if (!liveById.has(id)) {
                liveById.set(id, { id, label, kind: 'glow' });
              }
            }
            const combinedLive = Array.from(liveById.values())
              .filter(
                (el) =>
                  !q ||
                  el.label.toLowerCase().includes(q) ||
                  el.id.toLowerCase().includes(q) ||
                  el.kind.includes(q)
              )
              .sort((a, b) => a.label.localeCompare(b.label));

            const otherLockedEntries = [
              ...lockedGlowBoxes
                .filter(([id]) => !liveById.has(id))
                .map(([id, entry]) => ({ id, label: entry.label, kind: 'glow' as const })),
              ...lockedFlameBoxes
                .filter(([id]) => !liveById.has(id))
                .map(([id, entry]) => ({ id, label: entry.label, kind: 'flame' as const })),
            ].filter(
              (el) =>
                !q || el.label.toLowerCase().includes(q) || el.id.toLowerCase().includes(q)
            );

            const filteredFx = SPECIAL_EFFECT_COMPONENTS.filter(
              (fx) =>
                !q ||
                fx.name.toLowerCase().includes(q) ||
                fx.componentFile.toLowerCase().includes(q) ||
                fx.category.toLowerCase().includes(q) ||
                fx.desc.toLowerCase().includes(q)
            );

            return (
              <div data-testid="ui-editor-elements-panel" className="space-y-3">
                {/* Search + Inspect + Rescan */}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#71717a] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      data-testid="ui-editor-elements-search"
                      value={elementsQuery}
                      onChange={(e) => setElementsQuery(e.target.value)}
                      placeholder="Filter elements or FX..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-[7px] bg-black border border-white/[0.14] focus:border-[#38bdf8]/60 focus:outline-none text-xs text-white placeholder:text-[#64748b]"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="ui-editor-rescan-btn"
                    onClick={refreshLiveElements}
                    title="Re-scan current screen for UI elements"
                    className="p-1.5 rounded-[7px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[#cbd5e1] hover:text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="quick-inspect-box-btn"
                    onClick={() =>
                      updateEffectsRuntime({ pickMode: !runtime.pickMode, multiPickMode: false })
                    }
                    data-keep-white="true"
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-[7px] text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      runtime.pickMode && !runtime.multiPickMode
                        ? 'bg-[#e11d48] text-white'
                        : 'bg-[#0284c7] hover:bg-[#0369a1] text-white'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>{runtime.pickMode && !runtime.multiPickMode ? 'Picking…' : 'Pick'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="quick-multi-pick-btn"
                    onClick={() =>
                      updateEffectsRuntime({
                        pickMode: !(runtime.pickMode && runtime.multiPickMode),
                        multiPickMode: true,
                      })
                    }
                    data-keep-white="true"
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-[7px] text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      runtime.pickMode && runtime.multiPickMode
                        ? 'bg-[#e11d48] text-white'
                        : 'bg-[#7c3aed] hover:bg-[#6d28d9] text-white'
                    }`}
                    title="Click multiple buttons/cards on screen without triggering them"
                  >
                    <span>
                      {runtime.pickMode && runtime.multiPickMode
                        ? `Multi (${selectedTargets.length})`
                        : 'Multi-Pick'}
                    </span>
                  </button>
                </div>

                {/* Multi-Select Batch Action Bar */}
                {(() => {
                  const hintElements = combinedLive.filter((el) => el.id.startsWith('airi-shop-'));
                  if (selectedTargets.length === 0 && hintElements.length === 0) return null;
                  return (
                    <div
                      data-testid="ui-editor-multi-bar"
                      className="rounded-[8px] border border-purple-400/35 bg-[#120b1f]/80 px-2.5 py-2 flex flex-wrap items-center justify-between gap-1.5 text-[10px]"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {hintElements.length > 0 && (
                          <button
                            type="button"
                            data-testid="select-all-hints-btn"
                            onClick={() =>
                              setBoxSelection(
                                hintElements.map((h) => ({ id: h.id, label: h.label }))
                              )
                            }
                            className="px-2 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/40 text-purple-100 font-semibold cursor-pointer"
                          >
                            Select All {hintElements.length} Hints
                          </button>
                        )}
                        {selectedTargets.length > 0 && (
                          <span className="font-mono text-purple-200">
                            {selectedTargets.length} selected
                          </span>
                        )}
                      </div>
                      {selectedTargets.length > 0 && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateEffectsRuntime({ editorTab: 'glow', pickMode: false })}
                            className="px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 text-sky-100 font-mono cursor-pointer"
                          >
                            Glow
                          </button>
                          <button
                            type="button"
                            onClick={() => updateEffectsRuntime({ editorTab: 'flame', pickMode: false })}
                            className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-amber-100 font-mono cursor-pointer"
                          >
                            Hover
                          </button>
                          <button
                            type="button"
                            onClick={() => updateEffectsRuntime({ editorTab: 'spotlight', pickMode: false })}
                            className="px-1.5 py-0.5 rounded bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/40 text-purple-100 font-mono cursor-pointer"
                          >
                            Spot
                          </button>
                          <button
                            type="button"
                            onClick={() => clearBoxSelection()}
                            className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[#cbd5e1] font-mono cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Live UI Elements on Current Screen */}
                <div className="rounded-[8px] border border-white/[0.10] bg-black/70 p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#7dd3fc]">
                    <span>UI Elements on {screenLabel} ({combinedLive.length})</span>
                    {totalLockedCount > 0 && (
                      <span className="text-[#fde68a]">{totalLockedCount} locked</span>
                    )}
                  </div>

                  {combinedLive.length === 0 ? (
                    <p className="text-[11px] text-[#7c879c] py-1">
                      {q
                        ? 'No UI elements match your filter.'
                        : 'No tagged glow/flame elements mounted on this view yet. Try Pick or switch to a Studio.'}
                    </p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
                      {combinedLive.map((el) => {
                        const isGlowLocked = Boolean(glowBucket.boxes[el.id]);
                        const isFlameLocked = Boolean(flameBoxBucket[el.id]);
                        const isSpotLocked = Boolean(spotlightBucket.boxes[el.id]);
                        const isSelected = selectedIds.includes(el.id);
                        return (
                          <div
                            key={el.id}
                            data-testid={`ui-el-row-${el.id}`}
                            className={`rounded-[7px] border px-2 py-1.5 flex items-center justify-between gap-1.5 text-[11px] ${
                              isSelected
                                ? 'bg-[#120b24] border-purple-400/55'
                                : 'bg-white/[0.03] border-white/[0.07]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <button
                                type="button"
                                data-testid={`ui-el-check-${el.id}`}
                                aria-label={`Toggle multi-select ${el.label}`}
                                onClick={() => toggleBoxSelection(el.id, el.label, false)}
                                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[#7c3aed] border-purple-300 text-white'
                                    : 'bg-black/60 border-white/25 text-transparent hover:border-white/50'
                                }`}
                              >
                                <Check className="w-2.5 h-2.5" />
                              </button>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`px-1 py-0.2 rounded text-[9px] font-mono uppercase shrink-0 ${
                                      el.kind === 'flame'
                                        ? 'bg-amber-500/18 text-amber-300'
                                        : 'bg-sky-500/18 text-sky-300'
                                    }`}
                                  >
                                    {el.kind}
                                  </span>
                                  <span className="text-white font-medium truncate">
                                    {el.label}
                                  </span>
                                  {(isGlowLocked || isFlameLocked || isSpotLocked) && (
                                    <Lock className="w-2.5 h-2.5 text-[#fde68a] shrink-0" />
                                  )}
                                </div>
                                <div className="text-[9.5px] font-mono text-[#64748b] truncate">
                                  {el.id}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => selectAndInspectBox(el.id, el.label, 'glow')}
                                className="px-1.5 py-0.5 rounded bg-sky-500/18 hover:bg-sky-500/30 border border-sky-400/30 text-[9.5px] font-mono text-sky-200 cursor-pointer"
                              >
                                Glow
                              </button>
                              <button
                                type="button"
                                onClick={() => selectAndInspectBox(el.id, el.label, 'flame')}
                                className="px-1.5 py-0.5 rounded bg-amber-500/18 hover:bg-amber-500/30 border border-amber-400/30 text-[9.5px] font-mono text-amber-200 cursor-pointer"
                              >
                                Hover
                              </button>
                              <button
                                type="button"
                                onClick={() => selectAndInspectBox(el.id, el.label, 'spotlight')}
                                className="px-1.5 py-0.5 rounded bg-purple-500/18 hover:bg-purple-500/30 border border-purple-400/30 text-[9.5px] font-mono text-purple-200 cursor-pointer"
                              >
                                Spot
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {otherLockedEntries.length > 0 && (
                    <div className="pt-2 border-t border-white/[0.08] space-y-1">
                      <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#94a3b8]">
                        Locked on Other Screens ({otherLockedEntries.length})
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {otherLockedEntries.map((el) => (
                          <button
                            key={`${el.kind}-${el.id}`}
                            type="button"
                            onClick={() => selectAndInspectBox(el.id, el.label, el.kind)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-mono bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.12] text-[#cbd5e1] cursor-pointer"
                          >
                            <Lock className="w-2.5 h-2.5 text-[#fde68a]" />
                            {el.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Special Effects Components Inventory */}
                <div className="rounded-[8px] border border-purple-500/28 bg-[#0b0813]/85 p-2.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-purple-300">
                    Special Effects Components ({filteredFx.length})
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                    {filteredFx.map((fx) => {
                      const isEnabled =
                        fx.id === 'fx_glow'
                          ? state.glow[activeTheme].global.enabled
                          : fx.id === 'fx_flame'
                            ? state.flame[activeTheme].enabled
                            : fx.id === 'fx_spotlight'
                              ? spotlightBucket.global.enabled
                              : undefined;
                      return (
                        <div
                          key={fx.id}
                          data-testid={`ui-fx-card-${fx.id}`}
                          className="rounded-[7px] bg-white/[0.03] border border-white/[0.08] px-2.5 py-2 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[11px] font-semibold text-white">
                                {fx.name}
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono bg-purple-500/16 text-purple-200">
                                {fx.category}
                              </span>
                            </div>
                            <div className="text-[9.5px] font-mono text-[#7dd3fc] truncate">
                              {fx.componentFile}
                            </div>
                            <div className="text-[10px] text-[#94a3b8] leading-snug">
                              {fx.desc}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            {typeof isEnabled === 'boolean' && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (fx.id === 'fx_glow') {
                                    updateGlowForTarget(activeTheme, null, null, { enabled: !isEnabled });
                                  } else if (fx.id === 'fx_flame') {
                                    updateFlameForTarget(activeTheme, null, null, { enabled: !isEnabled });
                                  } else if (fx.id === 'fx_spotlight') {
                                    updateSpotlightForTarget(activeTheme, null, null, { enabled: !isEnabled });
                                  }
                                }}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-mono border cursor-pointer ${
                                  isEnabled
                                    ? 'bg-emerald-500/18 border-emerald-400/40 text-emerald-200'
                                    : 'bg-white/[0.05] border-white/15 text-[#94a3b8]'
                                }`}
                              >
                                {isEnabled ? 'ON' : 'OFF'}
                              </button>
                            )}
                            {fx.targetTab === 'aura_gallery' && onOpenAuraShowcase && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateEffectsRuntime({ editorOpen: false, pickMode: false });
                                  onOpenAuraShowcase();
                                }}
                                className="px-2 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/35 text-[9.5px] font-mono text-purple-100 cursor-pointer whitespace-nowrap"
                              >
                                Open
                              </button>
                            )}
                            {fx.targetTab && fx.targetTab !== 'aura_gallery' && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateEffectsRuntime({
                                    editorTab: fx.targetTab as 'glow' | 'flame' | 'spotlight' | 'lumen' | 'shader',
                                  })
                                }
                                className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[9.5px] font-mono text-white cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ================================================================= */}
          {/* TAB 1: GLOW BORDER + DEVTOOLS ELEMENT INSPECTOR & CUSTOM PRESETS  */}
          {/* ================================================================= */}
          {runtime.editorTab === 'glow' && (
            <div className="space-y-3">
              {/* Element Inspector & Lock-In Panel */}
              <div className="rounded-[8px] border border-[#0284c7]/35 bg-[#0b0f17] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#0284c7] dark:text-[#7dd3fc]">
                    Element Inspector
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="toggle-box-picker-btn"
                      onClick={() =>
                        updateEffectsRuntime({
                          pickMode: !(runtime.pickMode && !runtime.multiPickMode),
                          multiPickMode: false,
                        })
                      }
                      data-keep-white="true"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-colors ${
                        runtime.pickMode && !runtime.multiPickMode
                          ? 'bg-[#e11d48] text-white'
                          : 'bg-[#0284c7] hover:bg-[#0369a1] text-white'
                      }`}
                    >
                      <Crosshair className="w-3 h-3" />
                      {runtime.pickMode && !runtime.multiPickMode ? 'Picking…' : 'Pick'}
                    </button>
                    <button
                      type="button"
                      data-testid="glow-multi-pick-btn"
                      onClick={() =>
                        updateEffectsRuntime({
                          pickMode: !(runtime.pickMode && runtime.multiPickMode),
                          multiPickMode: true,
                        })
                      }
                      data-keep-white="true"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-colors ${
                        runtime.pickMode && runtime.multiPickMode
                          ? 'bg-[#e11d48] text-white'
                          : 'bg-[#7c3aed] hover:bg-[#6d28d9] text-white'
                      }`}
                    >
                      Multi ({selectedTargets.length})
                    </button>
                  </div>
                </div>

                {/* Target Dropdown */}
                <select
                  aria-label="Select glow border target box"
                  value={selectedBoxId ?? '__global__'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__global__') {
                      clearBoxSelection();
                    } else {
                      const label =
                        runtime.registeredBoxes[val] ?? glowBucket.boxes[val]?.label ?? val;
                      setBoxSelection([{ id: val, label }], 'glow');
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.15] text-xs text-white cursor-pointer"
                >
                  <option value="__global__">All Boxes (Global Default)</option>
                  {registeredBoxEntries.map(([id, label]) => {
                    const locked = Boolean(glowBucket.boxes[id]);
                    return (
                      <option key={id} value={id}>
                        {locked ? `🔒 ${label} (Locked)` : label}
                      </option>
                    );
                  })}
                  {lockedGlowBoxes
                    .filter(([id]) => !(id in runtime.registeredBoxes))
                    .map(([id, entry]) => (
                      <option key={id} value={id}>
                        🔒 {entry.label} (Other Screen)
                      </option>
                    ))}
                </select>

                {/* Lock / Unlock actions */}
                {selectedTargets.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      data-testid="lock-selected-box-btn"
                      onClick={() => {
                        lockBoxesGlow(activeTheme, selectedTargets, activeGlow);
                        setSavedToast(true);
                        window.setTimeout(() => setSavedToast(false), 1800);
                      }}
                      data-keep-white="true"
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[#0284c7] hover:bg-[#0369a1] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      {isMultiSelected
                        ? `Lock & Save All (${selectedTargets.length})`
                        : isSelectedGlowLocked
                          ? 'Update Locked Box'
                          : 'Lock In & Save Box'}
                    </button>

                    {(isSelectedGlowLocked || isMultiSelected) && (
                      <button
                        type="button"
                        onClick={() => unlockBoxesGlow(activeTheme, selectedIds)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-[#f06464]/20 border border-white/[0.12] text-[11px] text-[#e4e4e7] cursor-pointer"
                        title="Unlock and inherit global glow settings"
                      >
                        <Unlock className="w-3 h-3" />
                        Unlock
                      </button>
                    )}
                  </div>
                )}

                {/* Quick Chips for Locked Boxes */}
                {lockedGlowBoxes.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-white/[0.08]">
                    {lockedGlowBoxes.map(([id, entry]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBoxSelection([{ id, label: entry.label }], 'glow')}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border cursor-pointer ${
                          selectedBoxId === id
                            ? 'bg-[#0284c7]/25 border-[#38bdf8] text-white font-semibold'
                            : 'bg-white/[0.05] border-white/[0.12] text-[#cfd6e3] hover:text-white'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: entry.tuning.color1 }}
                        />
                        {entry.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Glow Toggles */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleGlowMotionChange({ enabled: !activeGlow.enabled })}
                  className={`px-2.5 py-1.5 rounded-[6px] border cursor-pointer ${
                    activeGlow.enabled
                      ? 'bg-white/15 border-white/35 text-white font-medium'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
                  }`}
                >
                  Glow Effect: {activeGlow.enabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => handleGlowMotionChange({ glow: !activeGlow.glow })}
                  className={`px-2.5 py-1.5 rounded-[6px] border cursor-pointer ${
                    activeGlow.glow
                      ? 'bg-white/15 border-white/35 text-white font-medium'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
                  }`}
                >
                  Always Lit: {activeGlow.glow ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* 1-Click Global Apply Actions for Glow Border (Only shown in Global Scope!) */}
              {!isSingleBoxScope && (
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <button
                    type="button"
                    data-testid="glow-apply-motion-all-btn"
                    onClick={() => {
                      const count = applyGlowMotionGlobally(activeTheme, activeGlow, syncBothThemes);
                      playSound('choiceSelect');
                      triggerGlobalToast(
                        `Applied Glow Speed & Motion to Global + ${count} locked box${count === 1 ? '' : 'es'} (colors kept)`
                      );
                    }}
                    className="px-2 py-1.5 rounded-[6px] bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/35 text-[#6ee7b7] font-semibold cursor-pointer text-center"
                  >
                    Apply Speed/Motion to All ({lockedGlowBoxes.length})
                  </button>
                  <button
                    type="button"
                    data-testid="glow-apply-full-all-btn"
                    onClick={() => {
                      const count = applyGlowAllGlobally(activeTheme, activeGlow, syncBothThemes);
                      playSound('choiceSelect');
                      triggerGlobalToast(
                        `Applied Full Glow (incl. colors) to Global + ${count} locked box${count === 1 ? '' : 'es'}`
                      );
                    }}
                    className="px-2 py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-[#e4e4e7] font-medium cursor-pointer text-center"
                  >
                    Apply Full + Colors to All
                  </button>
                </div>
              )}

              {/* Built-In + Custom Saved Presets */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                  Color Presets &amp; Your Saved Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(GLOWING_TUNING_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleGlowMotionChange(preset.params)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-[11px] bg-white/[0.04] hover:bg-white/[0.11] border border-white/[0.10] text-[#e4e4e7] cursor-pointer text-left truncate"
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: preset.dot }} />
                      <span className="truncate">{preset.label}</span>
                    </button>
                  ))}
                  {state.customPresets.glow.map((preset) => (
                    <div
                      key={preset.id}
                      className="flex items-center justify-between gap-1 px-2 py-1 rounded-[6px] text-[11px] bg-[#0284c7]/12 border border-[#38bdf8]/35 text-white"
                    >
                      <button
                        type="button"
                        onClick={() => handleGlowMotionChange(preset.params)}
                        className="flex-1 inline-flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                      >
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: preset.dot }} />
                        <span className="truncate font-medium">{preset.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomPreset('glow', preset.id)}
                        aria-label={`Delete preset ${preset.name}`}
                        className="p-0.5 text-[#a1a1aa] hover:text-[#f06464] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Save Current Settings as New Custom Preset */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveCustomPreset();
                    }}
                    placeholder="Name new glow preset..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.14] text-[11px] text-white"
                  />
                  <button
                    type="button"
                    data-testid="save-custom-glow-preset-btn"
                    onClick={handleSaveCustomPreset}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.16] text-[11px] font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Save Preset
                  </button>
                </div>
              </div>

              {/* 4 Custom Gradient Colors */}
              <div className="space-y-1.5 pt-1 border-t border-white/[0.08]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                  Custom Conic Colors
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { key: 'color1', label: 'C1' },
                      { key: 'color2', label: 'C2' },
                      { key: 'color3', label: 'C3' },
                      { key: 'color4', label: 'C4' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex flex-col items-center gap-1 px-1.5 py-1.5 rounded-[6px] bg-black border border-white/[0.10] cursor-pointer"
                    >
                      <span className="text-[10px] font-mono text-[#a1a1aa]">{item.label}</span>
                      <input
                        type="color"
                        value={activeGlow[item.key]}
                        onChange={(e) =>
                          handleGlowMotionChange({
                            variant: 'default',
                            [item.key]: e.target.value,
                          })
                        }
                        className="w-full h-5 rounded border border-white/20 bg-transparent p-0 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Glow Sliders */}
              <div className="space-y-2 pt-1">
                {[
                  {
                    label: 'Speed (Duration, lower = faster)',
                    key: 'movementDuration' as const,
                    min: 0.1,
                    max: 3.0,
                    step: 0.1,
                    fmt: (v: number) => `${v.toFixed(1)}s`,
                  },
                  {
                    label: 'Beam Spread',
                    key: 'spread' as const,
                    min: 10,
                    max: 90,
                    step: 2,
                    fmt: (v: number) => `${v}°`,
                  },
                  {
                    label: 'Mouse Proximity',
                    key: 'proximity' as const,
                    min: 0,
                    max: 180,
                    step: 4,
                    fmt: (v: number) => `${v}px`,
                  },
                  {
                    label: 'Border Width',
                    key: 'borderWidth' as const,
                    min: 1,
                    max: 6,
                    step: 0.5,
                    fmt: (v: number) => `${v}px`,
                  },
                  {
                    label: 'Glow Blur',
                    key: 'blur' as const,
                    min: 0,
                    max: 12,
                    step: 1,
                    fmt: (v: number) => `${v}px`,
                  },
                  {
                    label: 'Center Dead Zone',
                    key: 'inactiveZone' as const,
                    min: 0,
                    max: 0.9,
                    step: 0.05,
                    fmt: (v: number) => `${Math.round(v * 100)}%`,
                  },
                ].map((s) => (
                  <div key={s.key} className="lui-scope">
                    <FluxVolumeSlider
                      label={s.label}
                      value={activeGlow[s.key]}
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      size="xs"
                      showScale={false}
                      showBoostBadge={false}
                      formatValue={s.fmt}
                      onChange={(next) =>
                        handleGlowMotionChange({ [s.key]: next })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: HOVER LIGHT + PER-BUTTON LOCK-IN + CUSTOM PRESETS          */}
          {/* ================================================================= */}
          {runtime.editorTab === 'flame' && (
            <div className="space-y-3">
              {/* Target / Per-Button Inspector Bar for Hover Light */}
              <div className="rounded-[8px] border border-[#f97316]/35 bg-[#120d0a] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#fb923c]">
                    Button Target
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="hover-pick-btn"
                      onClick={() =>
                        updateEffectsRuntime({
                          pickMode: !(runtime.pickMode && !runtime.multiPickMode),
                          multiPickMode: false,
                        })
                      }
                      data-keep-white="true"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer ${
                        runtime.pickMode && !runtime.multiPickMode
                          ? 'bg-[#e11d48] text-white'
                          : 'bg-[#ea580c] hover:bg-[#c2410c] text-white'
                      }`}
                    >
                      <Crosshair className="w-3 h-3" />
                      {runtime.pickMode && !runtime.multiPickMode ? 'Picking…' : 'Pick'}
                    </button>
                    <button
                      type="button"
                      data-testid="hover-multi-pick-btn"
                      onClick={() =>
                        updateEffectsRuntime({
                          pickMode: !(runtime.pickMode && runtime.multiPickMode),
                          multiPickMode: true,
                        })
                      }
                      data-keep-white="true"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer ${
                        runtime.pickMode && runtime.multiPickMode
                          ? 'bg-[#e11d48] text-white'
                          : 'bg-[#7c3aed] hover:bg-[#6d28d9] text-white'
                      }`}
                    >
                      Multi ({selectedTargets.length})
                    </button>
                  </div>
                </div>

                <select
                  aria-label="Select hover light target button"
                  value={selectedBoxId ?? '__global__'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__global__') {
                      clearBoxSelection();
                    } else {
                      const label =
                        runtime.registeredBoxes[val] ?? flameBoxBucket[val]?.label ?? val;
                      setBoxSelection([{ id: val, label }], 'flame');
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.15] text-xs text-white cursor-pointer"
                >
                  <option value="__global__">All Hover Light Buttons (Global)</option>
                  {registeredBoxEntries.map(([id, label]) => {
                    const locked = Boolean(flameBoxBucket[id]);
                    return (
                      <option key={id} value={id}>
                        {locked ? `🔒 ${label} (Custom Light)` : label}
                      </option>
                    );
                  })}
                </select>

                {selectedTargets.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      data-testid="lock-selected-flame-btn"
                      onClick={() => {
                        lockBoxesFlame(activeTheme, selectedTargets, {
                          ...activeFlame,
                          enabled: allSelectedOptInUnlocked ? true : activeFlame.enabled,
                        });
                        setSavedToast(true);
                        window.setTimeout(() => setSavedToast(false), 1800);
                      }}
                      data-keep-white="true"
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[#ea580c] hover:bg-[#c2410c] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      {isMultiSelected
                        ? `Lock Hover on All (${selectedTargets.length})`
                        : isSelectedFlameLocked
                          ? 'Update Locked Button'
                          : 'Lock In This Button'}
                    </button>

                    {(isSelectedFlameLocked || isMultiSelected) && (
                      <button
                        type="button"
                        onClick={() => unlockBoxesFlame(activeTheme, selectedIds)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-[#f06464]/20 border border-white/[0.12] text-[11px] text-[#e4e4e7] cursor-pointer"
                      >
                        <Unlock className="w-3 h-3" />
                        Unlock
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center py-3 px-2 rounded-[8px] bg-black border border-white/[0.10]">
                <FlameButton text="Hover & Move Away" tuning={activeFlame} />
              </div>

              <button
                type="button"
                onClick={() => handleFlameMotionChange({ enabled: !activeFlame.enabled })}
                className={`w-full px-2.5 py-1.5 rounded-[6px] border text-[11px] cursor-pointer ${
                  activeFlame.enabled
                    ? 'bg-white/15 border-white/35 text-white font-medium'
                    : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
                }`}
              >
                Hover Light Effect: {activeFlame.enabled ? 'ON' : 'OFF'}
              </button>

              {/* 1-Click Global Apply Actions for Hover Light (Only shown in Global Scope!) */}
              {!isSingleBoxScope && (
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <button
                    type="button"
                    data-testid="flame-apply-motion-all-btn"
                    onClick={() => {
                      const count = applyFlameMotionGlobally(activeTheme, activeFlame, syncBothThemes);
                      playSound('choiceSelect');
                      triggerGlobalToast(
                        `Applied Hover Light Speed & Size to Global + ${count} locked button${count === 1 ? '' : 's'} (colors kept)`
                      );
                    }}
                    className="px-2 py-1.5 rounded-[6px] bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/35 text-[#6ee7b7] font-semibold cursor-pointer text-center"
                  >
                    Apply Speed/Size to All ({lockedFlameBoxes.length})
                  </button>
                  <button
                    type="button"
                    data-testid="flame-apply-full-all-btn"
                    onClick={() => {
                      const count = applyFlameAllGlobally(activeTheme, activeFlame, syncBothThemes);
                      playSound('choiceSelect');
                      triggerGlobalToast(
                        `Applied Full Hover Light (incl. colors) to Global + ${count} locked button${count === 1 ? '' : 's'}`
                      );
                    }}
                    className="px-2 py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-[#e4e4e7] font-medium cursor-pointer text-center"
                  >
                    Apply Full + Colors to All
                  </button>
                </div>
              )}

              {/* Built-In + Custom Saved Hover Light Presets */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                  Light Presets &amp; Your Saved Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(FLAME_TUNING_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleFlameMotionChange(preset.params)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-[11px] bg-white/[0.04] hover:bg-white/[0.11] border border-white/[0.10] text-[#e4e4e7] cursor-pointer text-left truncate"
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: preset.dot }} />
                      <span className="truncate">{preset.label}</span>
                    </button>
                  ))}
                  {state.customPresets.flame.map((preset) => (
                    <div
                      key={preset.id}
                      className="flex items-center justify-between gap-1 px-2 py-1 rounded-[6px] text-[11px] bg-[#ea580c]/14 border border-[#fb923c]/40 text-white"
                    >
                      <button
                        type="button"
                        onClick={() => handleFlameMotionChange(preset.params)}
                        className="flex-1 inline-flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                      >
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: preset.dot }} />
                        <span className="truncate font-medium">{preset.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomPreset('flame', preset.id)}
                        aria-label={`Delete preset ${preset.name}`}
                        className="p-0.5 text-[#a1a1aa] hover:text-[#f06464] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveCustomPreset();
                    }}
                    placeholder="Name new hover light preset..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.14] text-[11px] text-white"
                  />
                  <button
                    type="button"
                    data-testid="save-custom-flame-preset-btn"
                    onClick={handleSaveCustomPreset}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.16] text-[11px] font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Save Preset
                  </button>
                </div>
              </div>

              {/* Colors */}
              <div className="space-y-1.5 pt-1 border-t border-white/[0.08]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                  Button, Text &amp; Light Colors ({activeTheme})
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: 'buttonBg', label: 'Button' },
                      { key: 'textColor', label: 'Text' },
                      { key: 'coreColor', label: 'Core' },
                      { key: 'midColor', label: 'Mid' },
                      { key: 'outerColor', label: 'Halo' },
                      { key: 'edgeBleedColor', label: 'Edge' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-[6px] bg-black border border-white/[0.10] cursor-pointer"
                    >
                      <span className="text-[10px] font-mono text-[#a1a1aa]">{item.label}</span>
                      <input
                        type="color"
                        value={activeFlame[item.key]}
                        onChange={(e) =>
                          handleFlameMotionChange({
                            [item.key]: e.target.value,
                          })
                        }
                        className="w-5 h-5 rounded border border-white/20 bg-transparent p-0 cursor-pointer shrink-0"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Flame Light Sliders */}
              <div className="space-y-2 pt-1">
                {[
                  {
                    label: 'Fade Out Duration (Vanish Speed)',
                    key: 'fadeDurationMs' as const,
                    min: 80,
                    max: 1500,
                    step: 20,
                    fmt: (v: number) => `${v}ms`,
                  },
                  {
                    label: 'Core Light Size',
                    key: 'coreSize' as const,
                    min: 50,
                    max: 220,
                    step: 2,
                    fmt: (v: number) => `${v}px`,
                  },
                  {
                    label: 'Soft Halo Width',
                    key: 'haloWidth' as const,
                    min: 80,
                    max: 320,
                    step: 4,
                    fmt: (v: number) => `${v}px`,
                  },
                  {
                    label: 'Soft Halo Height',
                    key: 'haloHeight' as const,
                    min: 40,
                    max: 220,
                    step: 4,
                    fmt: (v: number) => `${v}px`,
                  },
                  {
                    label: 'Inner Light Brightness',
                    key: 'innerOpacity' as const,
                    min: 0.1,
                    max: 1.0,
                    step: 0.05,
                    fmt: (v: number) => `${Math.round(v * 100)}%`,
                  },
                  {
                    label: 'Outer Edge Bleed',
                    key: 'edgeOpacity' as const,
                    min: 0,
                    max: 1.5,
                    step: 0.05,
                    fmt: (v: number) => `${Math.round(v * 100)}%`,
                  },
                  {
                    label: 'Halo Blur',
                    key: 'blurPx' as const,
                    min: 0,
                    max: 20,
                    step: 1,
                    fmt: (v: number) => `${v}px`,
                  },
                ].map((s) => (
                  <div key={s.key} className="lui-scope">
                    <FluxVolumeSlider
                      label={s.label}
                      value={activeFlame[s.key]}
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      size="xs"
                      showScale={false}
                      showBoostBadge={false}
                      fluxFrom="#ea580c"
                      fluxTo="#fde68a"
                      formatValue={s.fmt}
                      onChange={(next) =>
                        handleFlameMotionChange({ [s.key]: next })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2a: SPOTLIGHT CARDS (21st.dev @jahed/spotlight-card)          */}
          {/* ================================================================= */}
          {runtime.editorTab === 'spotlight' && (
            <div data-testid="ui-editor-spotlight-panel" className="space-y-3">
              {/* Target Picker + Multi-Pick + Lock/Unlock */}
              <div className="rounded-[8px] border border-purple-400/35 bg-[#0f0a19] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-purple-300">
                    Spotlight Target
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="spotlight-pick-btn"
                      onClick={() =>
                        updateEffectsRuntime({ pickMode: !runtime.pickMode, multiPickMode: false })
                      }
                      data-keep-white="true"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer ${
                        runtime.pickMode && !runtime.multiPickMode
                          ? 'bg-[#e11d48] text-white'
                          : 'bg-[#7c3aed] hover:bg-[#6d28d9] text-white'
                      }`}
                    >
                      <Crosshair className="w-3 h-3" />
                      {runtime.pickMode && !runtime.multiPickMode ? 'Picking…' : 'Pick'}
                    </button>
                    <button
                      type="button"
                      data-testid="spotlight-multi-pick-btn"
                      onClick={() =>
                        updateEffectsRuntime({
                          pickMode: !(runtime.pickMode && runtime.multiPickMode),
                          multiPickMode: true,
                        })
                      }
                      data-keep-white="true"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer ${
                        runtime.pickMode && runtime.multiPickMode
                          ? 'bg-[#e11d48] text-white'
                          : 'bg-purple-500/30 hover:bg-purple-500/45 border border-purple-400/40 text-purple-100'
                      }`}
                    >
                      Multi ({selectedTargets.length})
                    </button>
                  </div>
                </div>

                {selectedTargets.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      data-testid="lock-selected-spotlight-btn"
                      onClick={() => {
                        lockBoxesSpotlight(activeTheme, selectedTargets, activeSpotlight);
                        setSavedToast(true);
                        window.setTimeout(() => setSavedToast(false), 1800);
                      }}
                      data-keep-white="true"
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      {isMultiSelected
                        ? `Lock Spotlight on All (${selectedTargets.length})`
                        : isSelectedSpotlightLocked
                          ? 'Update Locked Spotlight'
                          : 'Lock Spotlight to Element'}
                    </button>
                    {(isSelectedSpotlightLocked || isMultiSelected) && (
                      <button
                        type="button"
                        onClick={() => unlockBoxesSpotlight(activeTheme, selectedIds)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-[#f06464]/20 border border-white/[0.12] text-[11px] text-[#e4e4e7] cursor-pointer"
                      >
                        <Unlock className="w-3 h-3" />
                        Unlock
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Live Interactive Spotlight Card Preview */}
              <SpotlightCard
                tuning={{ ...activeSpotlight, enabled: true }}
                className="p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">Spotlight Card Live Preview</div>
                    <div className="text-[10px] text-[#94a3b8] mt-0.5">
                      Move cursor across card to see live border &amp; hue sweep
                    </div>
                  </div>
                  <span
                    className="w-5 h-5 rounded-full border border-white/30 shrink-0"
                    style={{
                      backgroundColor: hslToHex(
                        activeSpotlight.baseHue,
                        activeSpotlight.saturation,
                        activeSpotlight.lightness
                      ),
                    }}
                  />
                </div>
              </SpotlightCard>

              {/* Enable & Always Lit Toggles */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  type="button"
                  data-testid="spotlight-enabled-toggle"
                  onClick={() => handleSpotlightChange({ enabled: !activeSpotlight.enabled })}
                  className={`px-2.5 py-1.5 rounded-[6px] border cursor-pointer ${
                    activeSpotlight.enabled
                      ? 'bg-purple-500/25 border-purple-400/50 text-white font-semibold'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
                  }`}
                >
                  Spotlight Card: {activeSpotlight.enabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  data-testid="spotlight-always-lit-toggle"
                  onClick={() => handleSpotlightChange({ alwaysLit: !activeSpotlight.alwaysLit })}
                  className={`px-2.5 py-1.5 rounded-[6px] border cursor-pointer ${
                    activeSpotlight.alwaysLit
                      ? 'bg-white/15 border-white/35 text-white font-medium'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
                  }`}
                >
                  Always Lit: {activeSpotlight.alwaysLit ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* 5 @jahed Color Presets + Direct Custom Color Picker */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                    Spotlight Colors (21st.dev Presets + Custom)
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-black border border-white/15 cursor-pointer text-[10px] font-mono text-[#e2e8f0]">
                    <span>Custom</span>
                    <input
                      type="color"
                      data-testid="spotlight-custom-color-input"
                      value={hslToHex(
                        activeSpotlight.baseHue,
                        activeSpotlight.saturation,
                        activeSpotlight.lightness
                      )}
                      onChange={(e) => {
                        const hsl = hexToHsl(e.target.value);
                        handleSpotlightChange({
                          enabled: true,
                          preset: 'custom',
                          baseHue: hsl.h,
                          saturation: Math.max(25, hsl.s),
                          lightness: Math.max(30, Math.min(82, hsl.l)),
                          hueSpread: 0,
                        });
                      }}
                      className="w-4 h-4 rounded border border-white/25 bg-transparent p-0 cursor-pointer"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    Object.entries(SPOTLIGHT_COLOR_PRESETS) as Array<
                      [
                        'blue' | 'purple' | 'green' | 'red' | 'orange',
                        (typeof SPOTLIGHT_COLOR_PRESETS)['blue'],
                      ]
                    >
                  ).map(([key, preset]) => {
                    const isCurrent = activeSpotlight.preset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-testid={`spotlight-preset-${key}`}
                        onClick={() =>
                          handleSpotlightChange({
                            enabled: true,
                            preset: key,
                            baseHue: preset.baseHue,
                            hueSpread: preset.hueSpread,
                            saturation: preset.saturation,
                            lightness: preset.lightness,
                          })
                        }
                        className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-[7px] border text-[10px] cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-white/15 border-white/45 text-white font-semibold'
                            : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.10] text-[#cbd5e1]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: preset.dot }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Spotlight Sliders */}
              <div className="space-y-2.5 pt-1">
                {(
                  [
                    { label: 'Glow Fade Out Time', key: 'fadeOutMs', min: 0, max: 1500, step: 20, unity: 220, fmt: (v: number) => `${Math.round(v)}ms` },
                    { label: 'Spotlight Size', key: 'spotlightSize', min: 80, max: 500, step: 10, unity: 220, fmt: (v: number) => `${Math.round(v)}px` },
                    { label: 'Base Hue', key: 'baseHue', min: 0, max: 360, step: 2, unity: 220, fmt: (v: number) => `${Math.round(v)}°` },
                    { label: 'Hue Sweep Spread', key: 'hueSpread', min: 0, max: 360, step: 5, unity: 28, fmt: (v: number) => `${Math.round(v)}°` },
                    { label: 'Color Saturation', key: 'saturation', min: 0, max: 100, step: 2, unity: 100, fmt: (v: number) => `${Math.round(v)}%` },
                    { label: 'Color Lightness', key: 'lightness', min: 20, max: 90, step: 2, unity: 62, fmt: (v: number) => `${Math.round(v)}%` },
                    { label: 'Border Width', key: 'borderWidth', min: 1, max: 6, step: 0.5, unity: 2, fmt: (v: number) => `${v.toFixed(1)}px` },
                    { label: 'Border Spot Opacity', key: 'borderSpotOpacity', min: 0, max: 1, step: 0.05, unity: 1, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Border White Core', key: 'borderLightOpacity', min: 0, max: 1, step: 0.05, unity: 0.72, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Surface Spot Opacity', key: 'bgSpotOpacity', min: 0, max: 0.6, step: 0.02, unity: 0.16, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Outer Halo Glow', key: 'outerOpacity', min: 0, max: 1, step: 0.05, unity: 0.65, fmt: (v: number) => `${Math.round(v * 100)}%` },
                  ] as const
                ).map((s) => (
                  <div key={s.key} className="lui-scope">
                    <FluxVolumeSlider
                      label={s.label}
                      value={
                        activeSpotlight[s.key] ??
                        (activeTheme === 'light'
                          ? DEFAULT_SPOTLIGHT_LIGHT
                          : DEFAULT_SPOTLIGHT_DARK)[s.key] ??
                        220
                      }
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      unityMark={s.unity}
                      size="xs"
                      showScale={true}
                      showBoostBadge={false}
                      fluxFrom="#7c3aed"
                      fluxTo="#38bdf8"
                      formatValue={s.fmt}
                      onChange={(next) => handleSpotlightChange({ [s.key]: next })}
                      onDoubleClickReset={() =>
                        handleSpotlightChange({
                          [s.key]:
                            (activeTheme === 'light'
                              ? DEFAULT_SPOTLIGHT_LIGHT
                              : DEFAULT_SPOTLIGHT_DARK)[s.key] ?? 220,
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2b: LUMEN ALCHEMY ICONS STUDIO (SPEED, OPACITY, ALWAYS ON)    */}
          {/* ================================================================= */}
          {runtime.editorTab === 'lumen' && (
            <div data-testid="ui-editor-lumen-panel" className="space-y-3">
              {/* Live Un-Encased Preview Strip */}
              <div className="rounded-[10px] border border-[#38bdf8]/25 bg-[#050811] p-3 space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#7dd3fc]">
                  <span>Live Free-Float Preview</span>
                  <span className="text-[#94a3b8]">
                    AA {(activeLumen.aaScale ?? 3.0).toFixed(2)}× · {(activeLumen.aaScale ?? 3.0) >= 3.5 ? '1024²' : '512²'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1">
                  <div className="flex items-center gap-1.5">
                    <LumenIcon variant="balance" size={34} />
                    <div className="text-[10px] leading-tight">
                      <div className="font-semibold text-white">Balance</div>
                      <div className="text-[#94a3b8] font-mono">T5</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 overflow-visible">
                    {([1, 2, 3, 4, 5] as const).map((tier) => (
                      <div key={tier} className="flex flex-col items-center gap-0.5 overflow-visible">
                        <LumenIcon variant="price" sealTier={tier} size={24} />
                        <span className="text-[9px] font-mono text-[#7c879c]">T{tier}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Core Behavior Toggles */}
              <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                <button
                  type="button"
                  data-testid="lumen-always-animate-toggle"
                  onClick={() => updateLumenTuning({ alwaysAnimate: !activeLumen.alwaysAnimate })}
                  className={`flex items-center justify-between px-3 py-2 rounded-[8px] border cursor-pointer transition-colors ${
                    activeLumen.alwaysAnimate
                      ? 'bg-[#34d399]/16 border-[#34d399]/45 text-[#d1fae5] font-semibold'
                      : 'bg-white/[0.04] border-white/[0.12] text-[#a1a1aa]'
                  }`}
                >
                  <span>Always Animate (ignore reduced-motion &amp; pause)</span>
                  <span className="font-mono text-[10px] uppercase">
                    {activeLumen.alwaysAnimate ? 'ON' : 'OFF'}
                  </span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="lumen-hover-boost-toggle"
                    onClick={() => updateLumenTuning({ hoverBoost: !activeLumen.hoverBoost })}
                    className={`px-2.5 py-1.5 rounded-[7px] border cursor-pointer text-[10.5px] ${
                      activeLumen.hoverBoost
                        ? 'bg-[#38bdf8]/18 border-[#38bdf8]/45 text-[#bae6fd] font-semibold'
                        : 'bg-white/[0.04] border-white/[0.12] text-[#a1a1aa]'
                    }`}
                  >
                    Hover Highlight: {activeLumen.hoverBoost ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    data-testid="lumen-ring-overlays-toggle"
                    onClick={() => updateLumenTuning({ showRingOverlays: !activeLumen.showRingOverlays })}
                    className={`px-2.5 py-1.5 rounded-[7px] border cursor-pointer text-[10.5px] ${
                      activeLumen.showRingOverlays
                        ? 'bg-[#38bdf8]/18 border-[#38bdf8]/45 text-[#bae6fd] font-semibold'
                        : 'bg-white/[0.04] border-white/[0.12] text-[#a1a1aa]'
                    }`}
                  >
                    Pulse Arcs: {activeLumen.showRingOverlays ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#94a3b8]">
                  Quick Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(LUMEN_TUNING_PRESETS).map(([presetId, preset]) => (
                    <button
                      key={presetId}
                      type="button"
                      data-testid={`lumen-preset-${presetId}`}
                      onClick={() => updateLumenTuning(preset.params)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-[7px] bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.10] text-[11px] text-[#e4e4e7] cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: preset.dot }}
                      />
                      <span className="truncate">{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Sliders (FluxVolumeSlider with numeric min / default / max scales) */}
              <div className="space-y-2.5 pt-1">
                {(
                  [
                    { label: 'Anti-Aliasing (Supersample)', key: 'aaScale', min: 1.0, max: 4.0, step: 0.25, unity: 3.0, fmt: (v: number) => `${v.toFixed(2)}×` },
                    { label: 'Edge Sharpness (AA Crisp)', key: 'sharpness', min: 0.0, max: 1.0, step: 0.05, unity: 0.65, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Animation Speed', key: 'speed', min: 0.1, max: 8.0, step: 0.05, unity: 1.0, fmt: (v: number) => `${v.toFixed(2)}×` },
                    { label: 'Transparency (Opacity)', key: 'opacity', min: 0.0, max: 1.0, step: 0.02, unity: 1.0, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Luminosity (Intensity)', key: 'intensity', min: 0.2, max: 4.0, step: 0.05, unity: 1.0, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Corona Glow Spread', key: 'coronaStrength', min: 0.0, max: 4.0, step: 0.05, unity: 1.0, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Seal Geometry Scale', key: 'sealScale', min: 0.5, max: 2.0, step: 0.05, unity: 1.0, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Balance Orb Scale', key: 'balanceScale', min: 0.5, max: 3.5, step: 0.05, unity: 1.0, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Hint Icon Scale', key: 'priceScale', min: 0.5, max: 3.5, step: 0.05, unity: 1.0, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { label: 'Price Motion Restraint', key: 'priceRestraint', min: 0.0, max: 1.0, step: 0.05, unity: undefined, fmt: (v: number) => (v <= 0.02 ? 'Free' : `${Math.round(v * 100)}%`) },
                  ] as const
                ).map((s) => (
                  <div key={s.key} className="lui-scope">
                    <FluxVolumeSlider
                      label={s.label}
                      value={activeLumen[s.key] ?? DEFAULT_LUMEN_TUNING[s.key]}
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      unityMark={s.unity}
                      size="xs"
                      showScale={true}
                      showBoostBadge={false}
                      fluxFrom="#38bdf8"
                      fluxTo="#a855f7"
                      formatValue={s.fmt}
                      onChange={(next) => updateLumenTuning({ [s.key]: next })}
                      onDoubleClickReset={() =>
                        updateLumenTuning({ [s.key]: DEFAULT_LUMEN_TUNING[s.key] })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: STAGE SHADER BURST TUNER + CUSTOM SAVED PRESETS            */}
          {/* ================================================================= */}
          {runtime.editorTab === 'shader' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShaderPreviewSeq((n) => n + 1)}
                data-keep-dark={!isLight ? 'true' : undefined}
                data-keep-white={!isLight ? 'true' : undefined}
                className={`relative h-16 w-full rounded-[8px] overflow-hidden border flex items-center justify-center cursor-pointer ${
                  isLight
                    ? 'border-slate-300/80 bg-white text-slate-900'
                    : 'border-white/15 bg-black text-white'
                }`}
              >
                <span
                  key={`editor-shader-${activeTheme}-${shaderPreviewSeq}`}
                  className={`absolute inset-0 ${
                    !isLight && activeShader.blendMode === 'screen' ? 'mix-blend-screen' : ''
                  }`}
                  style={{ opacity: activeShader.opacity }}
                >
                  <ShaderAnimation
                    variant="explosive"
                    tuning={activeShader}
                    lightMode={isLight}
                    oneShot={shaderPreviewSeq > 0}
                    className="w-full h-full"
                  />
                </span>
                <span
                  className={`relative z-10 text-xs font-semibold ${
                    isLight ? 'text-slate-900' : 'text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.95)]'
                  }`}
                >
                  Click to Replay Burst ({activeTheme})
                </span>
              </button>

              {/* 1-Click Global Apply Actions for Shader Burst (Across Dark & Light Themes) */}
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <button
                  type="button"
                  data-testid="shader-apply-motion-all-btn"
                  onClick={() => {
                    applyShaderMotionBothThemes(activeShader);
                    playSound('choiceSelect');
                    triggerGlobalToast(
                      'Applied Shader Speed, Zoom & Motion globally across Dark + Light themes (RGB tints kept)'
                    );
                  }}
                  className="px-2 py-1.5 rounded-[6px] bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/35 text-[#6ee7b7] font-semibold cursor-pointer text-center"
                >
                  Apply Motion → Dark+Light
                </button>
                <button
                  type="button"
                  data-testid="shader-apply-full-all-btn"
                  onClick={() => {
                    applyShaderAllBothThemes(activeShader);
                    playSound('choiceSelect');
                    triggerGlobalToast('Applied Full Shader Burst (incl. RGB tint) to Dark + Light themes');
                  }}
                  className="px-2 py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-[#e4e4e7] font-medium cursor-pointer text-center"
                >
                  Apply Full + RGB → Both
                </button>
              </div>

              {/* Custom RGB Color Controls */}
              <div className="space-y-2 pt-1 pb-2 border-b border-white/[0.08]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                    Custom RGB Tint
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#d4d4d8] cursor-pointer">
                    <span>Pick</span>
                    <input
                      type="color"
                      value={rgbMultipliersToHex(activeShader.colorR, activeShader.colorG, activeShader.colorB)}
                      onChange={(e) => updateShaderForTheme(activeTheme, hexToRgbMultipliers(e.target.value))}
                      className="w-6 h-5 rounded border border-white/20 bg-transparent p-0 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 lui-scope">
                  {[
                    { label: 'R', key: 'colorR' as const, from: '#b91c1c', to: '#fca5a5' },
                    { label: 'G', key: 'colorG' as const, from: '#15803d', to: '#86efac' },
                    { label: 'B', key: 'colorB' as const, from: '#1d4ed8', to: '#93c5fd' },
                  ].map((ch) => (
                    <FluxVolumeSlider
                      key={ch.key}
                      label={ch.label}
                      value={activeShader[ch.key]}
                      min={0}
                      max={2.0}
                      step={0.05}
                      size="xs"
                      showScale={false}
                      showBoostBadge={false}
                      fluxFrom={ch.from}
                      fluxTo={ch.to}
                      formatValue={(v) => v.toFixed(2)}
                      onChange={(next) =>
                        updateShaderForTheme(activeTheme, { [ch.key]: next })
                      }
                    />
                  ))}
                </div>
              </div>

              {/* Built-In + Custom Saved Shader Presets */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                  Shader Presets &amp; Your Saved Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(SHADER_TUNING_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => updateShaderForTheme(activeTheme, preset.params)}
                      className="px-2.5 py-1.5 rounded-[6px] text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.11] border border-white/[0.10] text-[#e4e4e7] cursor-pointer text-left truncate"
                    >
                      {preset.label}
                    </button>
                  ))}
                  {state.customPresets.shader.map((preset) => (
                    <div
                      key={preset.id}
                      className="flex items-center justify-between gap-1 px-2 py-1 rounded-[6px] text-[11px] bg-[#a855f7]/14 border border-[#c084fc]/40 text-white"
                    >
                      <button
                        type="button"
                        onClick={() => updateShaderForTheme(activeTheme, preset.params)}
                        className="flex-1 inline-flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                      >
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: preset.dot }} />
                        <span className="truncate font-medium">{preset.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomPreset('shader', preset.id)}
                        aria-label={`Delete preset ${preset.name}`}
                        className="p-0.5 text-[#a1a1aa] hover:text-[#f06464] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveCustomPreset();
                    }}
                    placeholder="Name new shader preset..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[6px] bg-black border border-white/[0.14] text-[11px] text-white"
                  />
                  <button
                    type="button"
                    data-testid="save-custom-shader-preset-btn"
                    onClick={handleSaveCustomPreset}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.16] text-[11px] font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Save Preset
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                {[
                  { label: 'Zoom', key: 'zoom' as const, min: 0.2, max: 2.6, step: 0.05, fmt: (v: number) => `${v.toFixed(2)}×` },
                  { label: 'Cell Size', key: 'cellSize' as const, min: 0.1, max: 1.4, step: 0.02, fmt: (v: number) => v.toFixed(2) },
                  { label: 'Speed', key: 'speed' as const, min: 0.1, max: 2.5, step: 0.05, fmt: (v: number) => `${v.toFixed(2)}×` },
                  { label: 'Brightness', key: 'brightness' as const, min: 0.3, max: 3.5, step: 0.05, fmt: (v: number) => `${Math.round(v * 100)}%` },
                  { label: 'Line Thickness', key: 'lineWidth' as const, min: 0.001, max: 0.03, step: 0.0005, fmt: (v: number) => v.toFixed(4) },
                  { label: 'RGB Split', key: 'chromaSplit' as const, min: 0, max: 0.09, step: 0.002, fmt: (v: number) => v.toFixed(3) },
                  { label: 'Contrast', key: 'contrast' as const, min: 0.4, max: 2.2, step: 0.05, fmt: (v: number) => v.toFixed(2) },
                  { label: 'Opacity', key: 'opacity' as const, min: 0.1, max: 1.0, step: 0.05, fmt: (v: number) => `${Math.round(v * 100)}%` },
                  { label: 'Burst Duration', key: 'durationMs' as const, min: 600, max: 5000, step: 100, fmt: (v: number) => `${(v / 1000).toFixed(1)}s` },
                ].map((s) => (
                  <div key={s.key} className="lui-scope">
                    <FluxVolumeSlider
                      label={s.label}
                      value={activeShader[s.key]}
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      size="xs"
                      showScale={false}
                      showBoostBadge={false}
                      fluxFrom="#6366f1"
                      fluxTo="#74e1ff"
                      formatValue={s.fmt}
                      onChange={(next) =>
                        handleShaderMotionChange({ [s.key]: next })
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    updateShaderForTheme(activeTheme, { continuousLoop: !activeShader.continuousLoop })
                  }
                  className={`px-2.5 py-1.5 rounded-[6px] border cursor-pointer ${
                    activeShader.continuousLoop
                      ? 'bg-white/15 border-white/35 text-white font-medium'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa]'
                  }`}
                >
                  Always Loop: {activeShader.continuousLoop ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateShaderForTheme(activeTheme, {
                      blendMode: activeShader.blendMode === 'screen' ? 'normal' : 'screen',
                    })
                  }
                  className="px-2.5 py-1.5 rounded-[6px] border bg-white/[0.04] border-white/[0.10] text-[#e4e4e7] cursor-pointer"
                >
                  Blend: {activeShader.blendMode}
                </button>
              </div>
            </div>
          )}

          {/* Drawer Footer: Local Save, Copy JSON, Reset & 1-Click Universal Default Build Baker */}
          <div className="space-y-2 pt-2.5 border-t border-white/[0.09]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="save-ui-editor-settings-btn"
                onClick={handleSaveAll}
                data-keep-white="true"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[8px] bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold cursor-pointer"
              >
                {savedToast ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{savedToast ? 'Saved Locally!' : 'Save Local'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-[8px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.10] text-xs text-[#e4e4e7] cursor-pointer"
                title="Copy active tab settings as JSON"
              >
                {copiedPreset ? <Check className="w-3.5 h-3.5 text-[#68e6b0]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleResetActiveTab}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-[8px] bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.10] text-xs text-[#d4d4d8] cursor-pointer"
                title="Reset current tab to default"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 1-Click Universal Default Build Baker (writes directly into src/config/uiStyleDefaults.ts) */}
            <button
              type="button"
              data-testid="bake-default-build-btn"
              disabled={bakeStatus.kind === 'saving'}
              onClick={handleBakeToDefaultBuild}
              data-keep-white="true"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-[8px] bg-gradient-to-r from-[#059669] to-[#0d9488] hover:brightness-110 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-emerald-950/40 cursor-pointer transition-all"
              title="Writes all Dark/Light glow borders, locked per-box colors, hover lights, shader bursts, and presets into src/config/uiStyleDefaults.ts for all users"
            >
              {bakeStatus.kind === 'success' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span>
                {bakeStatus.kind === 'saving'
                  ? 'Saving to Default Build…'
                  : 'Save to Default Build (All Users)'}
              </span>
              <span className="ml-auto font-mono text-[10px] opacity-85">
                Rev #{UI_STYLE_DEFAULTS_REVISION}
              </span>
            </button>

            {bakeStatus.message && (
              <div
                data-testid="bake-default-build-status"
                className={`px-2.5 py-1.5 rounded-[6px] text-[10px] leading-snug border ${
                  bakeStatus.kind === 'success'
                    ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                    : bakeStatus.kind === 'fallback'
                      ? 'bg-amber-500/12 border-amber-400/35 text-amber-200'
                      : 'bg-white/[0.05] border-white/15 text-[#cbd5e1]'
                }`}
              >
                {bakeStatus.message}
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
};
