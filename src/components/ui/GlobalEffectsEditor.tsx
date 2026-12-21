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
  RotateCcw,
  Save,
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
  DEFAULT_FLAME_DARK,
  DEFAULT_FLAME_LIGHT,
  DEFAULT_GLOW_DARK,
  DEFAULT_GLOW_LIGHT,
  DEFAULT_SHADER_LIGHT,
  deleteCustomPreset,
  FLAME_TUNING_PRESETS,
  getEffectiveFlameTuning,
  getEffectiveGlowTuning,
  getEffectsSnapshot,
  GLOWING_TUNING_PRESETS,
  lockBoxFlame,
  lockBoxGlow,
  openEffectsEditor,
  persistEffectsState,
  saveCustomFlamePreset,
  saveCustomGlowPreset,
  saveCustomShaderPreset,
  selectAndInspectBox,
  syncEffectsRevisionAfterBake,
  unlockBoxFlame,
  unlockBoxGlow,
  updateEffectsRuntime,
  updateFlameForTarget,
  updateGlowForTarget,
  updateShaderForTheme,
  useProfile2Effects,
} from '../../engine/profile2EffectsStore';
import { FlameButton } from './FlameButton';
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
}

/**
 * Draggable Floating "In-Editor" Studio + DevTools-Style Element Inspector.
 * Supports:
 * - Selecting & locking ANY outer card OR inner button (`Start Mode 1`, `Play Mode 2`, Mode 1/2 answer buttons, etc.)
 * - Saving unlimited custom color/effect presets per tab (Glow Border, Hover Light, Shader Burst)
 * - Independent Dark & Light theme profiles + Save button
 */
export const GlobalEffectsEditor: React.FC<GlobalEffectsEditorProps> = ({
  screenLabel = 'Main Menu',
}) => {
  const devUnlocked = useDevModeUnlocked();
  const { resolvedTheme, setPreference } = useColorMode();
  const { state, runtime } = useProfile2Effects();
  const [copiedPreset, setCopiedPreset] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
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

  // DevTools-style Element Inspector live hover box + persistent selected box highlight
  const [hoveredBox, setHoveredBox] = useState<InspectedBoxHit | null>(null);
  const [selectedRect, setSelectedRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  const activeTheme = resolvedTheme;
  const glowBucket = state.glow[activeTheme];
  const flameBoxBucket = state.flame.boxes?.[activeTheme] ?? {};
  const selectedBoxId = runtime.selectedBoxId;
  const selectedBoxLabel =
    selectedBoxId
      ? runtime.registeredBoxes[selectedBoxId] ??
        glowBucket.boxes[selectedBoxId]?.label ??
        flameBoxBucket[selectedBoxId]?.label ??
        runtime.selectedBoxLabel ??
        selectedBoxId
      : null;

  const { tuning: activeGlow, isLocked: isSelectedGlowLocked } = getEffectiveGlowTuning(
    state,
    activeTheme,
    selectedBoxId ?? undefined
  );
  const { tuning: activeFlame, isLocked: isSelectedFlameLocked } = getEffectiveFlameTuning(
    state,
    activeTheme,
    selectedBoxId ?? undefined
  );
  const activeShader = state.shader[activeTheme];
  const lockedGlowBoxes = Object.entries(glowBucket.boxes);
  const lockedFlameBoxes = Object.entries(flameBoxBucket);
  const totalLockedCount = lockedGlowBoxes.length + lockedFlameBoxes.length;
  const registeredBoxEntries = Object.entries(runtime.registeredBoxes);
  const isSingleBoxScope = Boolean(selectedBoxId) && runtime.editorTab !== 'shader';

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

  // Track the selected box's screen rect so its crisp selection frame stays pinned while scrolling
  const syncSelectedRect = useCallback(() => {
    if (!runtime.editorOpen || !selectedBoxId) {
      setSelectedRect(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(
      `[data-glow-box-id="${CSS.escape(selectedBoxId)}"]`
    );
    if (!el) {
      setSelectedRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setSelectedRect({ left: r.left, top: r.top, width: r.width, height: r.height });
  }, [runtime.editorOpen, selectedBoxId]);

  useEffect(() => {
    syncSelectedRect();
    if (!runtime.editorOpen || !selectedBoxId) return;
    window.addEventListener('scroll', syncSelectedRect, true);
    window.addEventListener('resize', syncSelectedRect);
    return () => {
      window.removeEventListener('scroll', syncSelectedRect, true);
      window.removeEventListener('resize', syncSelectedRect);
    };
  }, [syncSelectedRect, runtime.editorOpen, selectedBoxId]);

  // Capture-phase DevTools Element Inspector listeners when Pick Mode is active!
  useEffect(() => {
    if (!runtime.pickMode) {
      setHoveredBox(null);
      document.body.style.cursor = '';
      return;
    }

    document.body.style.cursor = 'crosshair';

    const isInsideEditorChrome = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('[data-ui-editor-chrome="true"]'));

    const onPointerMove = (e: PointerEvent) => {
      if (isInsideEditorChrome(e.target)) {
        setHoveredBox(null);
        return;
      }
      setHoveredBox(findDeepestGlowBoxAtPoint(e.clientX, e.clientY));
    };

    const onPointerDownCapture = (e: PointerEvent) => {
      if (isInsideEditorChrome(e.target)) return;
      const hit = findDeepestGlowBoxAtPoint(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      setHoveredBox(null);
      selectAndInspectBox(hit.id, hit.label, hit.kind === 'flame' ? 'flame' : 'glow');
    };

    const onClickCapture = (e: MouseEvent) => {
      if (isInsideEditorChrome(e.target)) return;
      const hit = findDeepestGlowBoxAtPoint(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        updateEffectsRuntime({ pickMode: false });
      }
    };

    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerdown', onPointerDownCapture, true);
    window.addEventListener('click', onClickCapture, true);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerdown', onPointerDownCapture, true);
      window.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [runtime.pickMode]);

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
    // Hard separation: if a specific box is selected via Inspect Element, ONLY edit that single box!
    if (selectedBoxId) {
      updateGlowForTarget(activeTheme, selectedBoxId, selectedBoxLabel, patch);
      return;
    }
    if (globalSyncMode) {
      applyGlowPatchGlobally(activeTheme, patch, syncBothThemes);
    } else {
      updateGlowForTarget(activeTheme, null, null, patch);
    }
  };

  const handleFlameMotionChange = (patch: Partial<import('../../engine/profile2EffectsStore').FlameTuningParams>) => {
    // Hard separation: if a specific button is selected via Inspect Element, ONLY edit that single button!
    if (selectedBoxId) {
      updateFlameForTarget(activeTheme, selectedBoxId, selectedBoxLabel, patch);
      return;
    }
    if (globalSyncMode) {
      applyFlamePatchGlobally(activeTheme, patch, syncBothThemes);
    } else {
      updateFlameForTarget(activeTheme, null, null, patch);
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
    if (runtime.editorTab === 'glow' && selectedBoxId && selectedBoxLabel) {
      lockBoxGlow(activeTheme, selectedBoxId, selectedBoxLabel, activeGlow);
    } else if (runtime.editorTab === 'flame' && selectedBoxId && selectedBoxLabel) {
      lockBoxFlame(activeTheme, selectedBoxId, selectedBoxLabel, activeFlame);
    } else {
      persistEffectsState(true);
    }
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  const handleBakeToDefaultBuild = async () => {
    // First lock/persist any currently active box edit locally
    if (runtime.editorTab === 'glow' && selectedBoxId && selectedBoxLabel) {
      lockBoxGlow(activeTheme, selectedBoxId, selectedBoxLabel, activeGlow);
    } else if (runtime.editorTab === 'flame' && selectedBoxId && selectedBoxLabel) {
      lockBoxFlame(activeTheme, selectedBoxId, selectedBoxLabel, activeFlame);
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
      runtime.editorTab === 'glow'
        ? { theme: activeTheme, target: selectedBoxId ?? 'global', ...activeGlow }
        : runtime.editorTab === 'flame'
          ? { theme: activeTheme, target: selectedBoxId ?? 'global', ...activeFlame }
          : { theme: activeTheme, ...activeShader };
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2)).catch(() => {});
    setCopiedPreset(true);
    window.setTimeout(() => setCopiedPreset(false), 1800);
  };

  const handleResetActiveTab = () => {
    if (runtime.editorTab === 'glow') {
      if (selectedBoxId) {
        unlockBoxGlow(activeTheme, selectedBoxId);
      } else {
        updateGlowForTarget(
          activeTheme,
          null,
          null,
          activeTheme === 'light' ? DEFAULT_GLOW_LIGHT : DEFAULT_GLOW_DARK
        );
      }
    } else if (runtime.editorTab === 'flame') {
      if (selectedBoxId) {
        unlockBoxFlame(activeTheme, selectedBoxId);
      } else {
        updateFlameForTarget(
          activeTheme,
          null,
          null,
          activeTheme === 'light' ? DEFAULT_FLAME_LIGHT : DEFAULT_FLAME_DARK
        );
      }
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

      {/* PERSISTENT SELECTED-BOX OUTLINE WHILE EDITING IN THE STUDIO */}
      {runtime.editorOpen && !runtime.pickMode && selectedBoxId && selectedRect && (
        <div
          aria-hidden="true"
          data-testid="element-inspector-selected-box"
          style={{
            position: 'fixed',
            left: selectedRect.left - 2,
            top: selectedRect.top - 2,
            width: selectedRect.width + 4,
            height: selectedRect.height + 4,
            zIndex: 45,
            pointerEvents: 'none',
            borderRadius: 10,
            border: '2px dashed #0ea5e9',
            boxShadow: '0 0 18px rgba(14, 165, 233, 0.3)',
          }}
        >
          <span
            data-keep-white="true"
            style={{
              position: 'absolute',
              top: selectedRect.top < 32 ? 6 : -24,
              right: 0,
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#0284c7] text-white shadow-md whitespace-nowrap"
          >
            {(isSelectedGlowLocked || isSelectedFlameLocked) && <Lock className="w-2.5 h-2.5" />}
            Editing: {selectedBoxLabel}
          </span>
        </div>
      )}

      {/* Top-Center Floating Inspector Status Bar when Pick Mode is Active */}
      {runtime.pickMode && (
        <div
          data-ui-editor-chrome="true"
          data-testid="glow-pick-mode-banner"
          data-keep-white="true"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] inline-flex items-center gap-3 px-4 py-2 rounded-full bg-[#0284c7] text-white text-xs font-medium shadow-2xl border border-white/25"
        >
          <Crosshair className="w-4 h-4 animate-pulse shrink-0" />
          <span>
            {hoveredBox
              ? `Click to edit "${hoveredBox.label}"`
              : 'Hover & click ANY box or inner button on screen to edit it'}
          </span>
          <button
            type="button"
            onClick={() => updateEffectsRuntime({ pickMode: false })}
            data-keep-white="true"
            className="px-2.5 py-0.5 rounded-full bg-black/25 hover:bg-black/40 text-white text-[11px] font-semibold cursor-pointer"
          >
            Done (Esc)
          </button>
        </div>
      )}

      {/* Always-Available Floating Bottom-Right Quick Dock (Visible ONLY when Dev Only is unlocked with 1101!) */}
      {devUnlocked && !runtime.editorOpen && (
        <div
          data-ui-editor-chrome="true"
          data-testid="global-ui-editor-dock"
          className="fixed bottom-4 right-4 z-[65] flex items-center gap-2"
        >
          <button
            type="button"
            data-testid="quick-inspect-box-btn"
            onClick={() => updateEffectsRuntime({ pickMode: !runtime.pickMode })}
            data-keep-white={runtime.pickMode ? 'true' : undefined}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-semibold shadow-xl backdrop-blur-xl transition-all cursor-pointer ${
              runtime.pickMode
                ? 'bg-[#0284c7] border-[#38bdf8] text-white'
                : isLight
                  ? 'bg-white/95 hover:bg-slate-50 border-slate-300/90 text-slate-900'
                  : 'bg-[#0b0b0f]/95 hover:bg-[#14141b] border-white/20 text-white'
            }`}
            title="Element Inspector: click any box or inner button to customize its glow & colors"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>{runtime.pickMode ? 'Picking…' : 'Inspect Box'}</span>
          </button>

          <button
            type="button"
            data-testid="open-global-ui-editor-btn"
            onClick={() => openEffectsEditor()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold shadow-xl backdrop-blur-xl transition-all cursor-pointer ${
              isLight
                ? 'bg-white/95 hover:bg-slate-50 border-slate-300/90 text-slate-900'
                : 'bg-[#0b0b0f]/95 hover:bg-[#14141b] border-white/20 text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>UI Editor</span>
            {totalLockedCount > 0 && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-[#0284c7]/20 text-[#0284c7] dark:text-[#38bdf8]">
                <Lock className="w-2.5 h-2.5" />
                {totalLockedCount}
              </span>
            )}
          </button>
        </div>
      )}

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
                }
              : undefined
          }
          className={`${
            drawerPos ? '' : 'fixed bottom-4 right-4'
          } z-[75] w-[376px] max-w-[calc(100vw-2rem)] max-h-[84vh] overflow-y-auto rounded-[12px] profile2-outline-box bg-[#08080a]/96 backdrop-blur-xl p-4 shadow-2xl space-y-3.5 border border-white/[0.14] ${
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
            className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.09] cursor-grab active:cursor-grabbing select-none"
          >
            <div className="flex items-center gap-2 min-w-0">
              <GripHorizontal className="w-4 h-4 text-[#8994a9] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  UI Effects Studio · {screenLabel}
                </div>
                <div className="text-[10px] text-[#a1a1aa]">
                  Drag header to move · Editing {isLight ? 'Light' : 'Dark'} profile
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

          {/* Scope Isolation Bar: Strictly Separates Single-Box Inspect Edits vs Global Sync */}
          {isSingleBoxScope ? (
            <div
              data-testid="edit-scope-single"
              className="rounded-[8px] border border-[#38bdf8]/45 bg-[#071320]/95 px-2.5 py-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold text-[#7dd3fc]">
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Single Box: {selectedBoxLabel}</span>
                </div>
                <button
                  type="button"
                  data-testid="switch-to-global-scope-btn"
                  onClick={() => {
                    updateEffectsRuntime({ selectedBoxId: null, selectedBoxLabel: null, pickMode: false });
                  }}
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white whitespace-nowrap cursor-pointer"
                >
                  Back to Global
                </button>
              </div>
              <div className="text-[10px] text-[#9bb0d4] leading-snug">
                Inspect Mode isolated — sliders &amp; colors ONLY edit <strong>{selectedBoxLabel}</strong> (Global &amp; other boxes untouched).
              </div>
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
                {runtime.editorTab === 'shader'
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

          {/* 3-Tab Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-black border border-white/[0.10] text-[11px]">
            {(
              [
                { id: 'glow', label: 'Glow Border', Icon: Sparkles },
                { id: 'flame', label: 'Hover Light', Icon: Flame },
                { id: 'shader', label: 'Shader Burst', Icon: SlidersHorizontal },
              ] as const
            ).map((tab) => {
              const active = runtime.editorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => updateEffectsRuntime({ editorTab: tab.id })}
                  data-keep-white={active && isLight ? 'true' : undefined}
                  className={`py-1.5 px-1.5 rounded-[6px] font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'bg-white text-black font-semibold'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  <tab.Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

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
                  <button
                    type="button"
                    data-testid="toggle-box-picker-btn"
                    onClick={() => updateEffectsRuntime({ pickMode: !runtime.pickMode })}
                    data-keep-white="true"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-colors ${
                      runtime.pickMode
                        ? 'bg-[#e11d48] text-white'
                        : 'bg-[#0284c7] hover:bg-[#0369a1] text-white'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" />
                    {runtime.pickMode ? 'Stop Inspecting' : 'Inspect / Pick Box'}
                  </button>
                </div>

                {/* Target Dropdown */}
                <select
                  aria-label="Select glow border target box"
                  value={selectedBoxId ?? '__global__'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__global__') {
                      updateEffectsRuntime({ selectedBoxId: null, selectedBoxLabel: null });
                    } else {
                      const label =
                        runtime.registeredBoxes[val] ?? glowBucket.boxes[val]?.label ?? val;
                      updateEffectsRuntime({ selectedBoxId: val, selectedBoxLabel: label });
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
                {selectedBoxId && selectedBoxLabel && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      data-testid="lock-selected-box-btn"
                      onClick={() => {
                        lockBoxGlow(activeTheme, selectedBoxId, selectedBoxLabel, activeGlow);
                        setSavedToast(true);
                        window.setTimeout(() => setSavedToast(false), 1800);
                      }}
                      data-keep-white="true"
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[#0284c7] hover:bg-[#0369a1] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      {isSelectedGlowLocked ? 'Update Locked Box' : 'Lock In & Save Box'}
                    </button>

                    {isSelectedGlowLocked && (
                      <button
                        type="button"
                        onClick={() => unlockBoxGlow(activeTheme, selectedBoxId)}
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
                        onClick={() =>
                          updateEffectsRuntime({ selectedBoxId: id, selectedBoxLabel: entry.label })
                        }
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
                      onClick={() =>
                        updateGlowForTarget(activeTheme, selectedBoxId, selectedBoxLabel, preset.params)
                      }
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
                        onClick={() =>
                          updateGlowForTarget(activeTheme, selectedBoxId, selectedBoxLabel, preset.params)
                        }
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
                          updateGlowForTarget(activeTheme, selectedBoxId, selectedBoxLabel, {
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
                  <label key={s.key} className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#d4d4d8]">{s.label}</span>
                      <span className="font-mono tabular-nums text-white">{s.fmt(activeGlow[s.key])}</span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={activeGlow[s.key]}
                      onChange={(e) =>
                        handleGlowMotionChange({
                          [s.key]: Number(e.target.value),
                        })
                      }
                      className="w-full accent-white h-1.5 rounded-lg cursor-pointer"
                    />
                  </label>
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
                  <button
                    type="button"
                    onClick={() => updateEffectsRuntime({ pickMode: !runtime.pickMode })}
                    data-keep-white="true"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer ${
                      runtime.pickMode
                        ? 'bg-[#e11d48] text-white'
                        : 'bg-[#ea580c] hover:bg-[#c2410c] text-white'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" />
                    {runtime.pickMode ? 'Stop Inspecting' : 'Pick Button'}
                  </button>
                </div>

                <select
                  aria-label="Select hover light target button"
                  value={selectedBoxId ?? '__global__'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__global__') {
                      updateEffectsRuntime({ selectedBoxId: null, selectedBoxLabel: null });
                    } else {
                      const label =
                        runtime.registeredBoxes[val] ?? flameBoxBucket[val]?.label ?? val;
                      updateEffectsRuntime({ selectedBoxId: val, selectedBoxLabel: label });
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

                {selectedBoxId && selectedBoxLabel && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        lockBoxFlame(activeTheme, selectedBoxId, selectedBoxLabel, activeFlame);
                        setSavedToast(true);
                        window.setTimeout(() => setSavedToast(false), 1800);
                      }}
                      data-keep-white="true"
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[#ea580c] hover:bg-[#c2410c] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      {isSelectedFlameLocked ? 'Update Locked Button' : 'Lock In This Button'}
                    </button>

                    {isSelectedFlameLocked && (
                      <button
                        type="button"
                        onClick={() => unlockBoxFlame(activeTheme, selectedBoxId)}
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
                      onClick={() =>
                        updateFlameForTarget(activeTheme, selectedBoxId, selectedBoxLabel, preset.params)
                      }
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
                        onClick={() =>
                          updateFlameForTarget(activeTheme, selectedBoxId, selectedBoxLabel, preset.params)
                        }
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
                          updateFlameForTarget(activeTheme, selectedBoxId, selectedBoxLabel, {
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
                  <label key={s.key} className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#d4d4d8]">{s.label}</span>
                      <span className="font-mono tabular-nums text-white">{s.fmt(activeFlame[s.key])}</span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={activeFlame[s.key]}
                      onChange={(e) =>
                        handleFlameMotionChange({
                          [s.key]: Number(e.target.value),
                        })
                      }
                      className="w-full accent-white h-1.5 rounded-lg cursor-pointer"
                    />
                  </label>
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

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'R', key: 'colorR' as const, accent: '#f87171' },
                    { label: 'G', key: 'colorG' as const, accent: '#4ade80' },
                    { label: 'B', key: 'colorB' as const, accent: '#60a5fa' },
                  ].map((ch) => (
                    <label key={ch.key} className="block space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span style={{ color: ch.accent }}>{ch.label}</span>
                        <span className="text-white tabular-nums">{activeShader[ch.key].toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2.0}
                        step={0.05}
                        value={activeShader[ch.key]}
                        onChange={(e) =>
                          updateShaderForTheme(activeTheme, { [ch.key]: Number(e.target.value) })
                        }
                        className="w-full h-1.5 rounded-lg cursor-pointer"
                        style={{ accentColor: ch.accent }}
                      />
                    </label>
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
                  <label key={s.key} className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#d4d4d8]">{s.label}</span>
                      <span className="font-mono tabular-nums text-white">{s.fmt(activeShader[s.key])}</span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={activeShader[s.key]}
                      onChange={(e) =>
                        handleShaderMotionChange({ [s.key]: Number(e.target.value) })
                      }
                      className="w-full accent-white h-1.5 rounded-lg cursor-pointer"
                    />
                  </label>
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
