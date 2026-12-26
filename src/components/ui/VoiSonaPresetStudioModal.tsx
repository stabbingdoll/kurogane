import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BUILTIN_VOISONA_PRESET_ORDER,
  createDefaultVoiSonaPresetStore,
  DEFAULT_VOISONA_PRESETS,
  VOISONA_EVENT_LABELS,
  VOISONA_STYLE_KEYS,
  type VoiSonaEventKey,
  type VoiSonaGlobalParameters,
  type VoiSonaPresetDefinition,
  type VoiSonaPresetStoreData,
  type VoiSonaStyleKey,
} from '../../engine/voisonaPresets';
import { playSound } from '../../engine/soundEngine';
import {
  fetchVoiSonaPresetStore,
  resetVoiSonaPresetStore,
  saveVoiSonaPresetStore,
  speakJapanese,
} from '../../utils/japaneseSpeech';

interface VoiSonaPresetStudioModalProps {
  open: boolean;
  onClose: () => void;
  voiceDisplayName?: string;
  voisonaAvailable?: boolean;
  onSaved?: (store: VoiSonaPresetStoreData) => void;
}

const GLOBAL_PARAM_SPECS: Array<{
  key: keyof VoiSonaGlobalParameters;
  short: string;
  label: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: 'speed', short: 'SPD', label: 'Speed', min: 0.5, max: 1.6, step: 0.02 },
  { key: 'intonation', short: 'INTO', label: 'Intonation', min: 0, max: 2, step: 0.05 },
  { key: 'pitch', short: 'PIT', label: 'Pitch', min: -200, max: 200, step: 5 },
  { key: 'alp', short: 'ALP', label: 'Alpha (Age/Timbre)', min: -1, max: 1, step: 0.05 },
  { key: 'huskiness', short: 'HUS', label: 'Huskiness', min: -5, max: 8, step: 0.1 },
  { key: 'volume', short: 'VOL', label: 'Volume (dB)', min: -6, max: 6, step: 0.5 },
];

const STYLE_COLORS: Record<VoiSonaStyleKey, string> = {
  Normal: 'accent-[#38bdf8]',
  Happy: 'accent-[#eab308]',
  Angry: 'accent-[#fb7185]',
  Sad: 'accent-[#2dd4bf]',
  Sweet: 'accent-[#c084fc]',
};

/**
 * Interactive local-only VoiSona Talk `Ui` Mood Preset Studio.
 * Lets the player customize all 5 Style sliders + 6 Global Parameters, create/duplicate presets,
 * audition unsaved tweaks live against `Ui` on localhost:32766, map events to presets, and
 * persist changes directly to `.kurogane-voisona-presets.json`.
 */
export function VoiSonaPresetStudioModal({
  open,
  onClose,
  voiceDisplayName = '雨衣 (Ui)',
  voisonaAvailable = false,
  onSaved,
}: VoiSonaPresetStudioModalProps) {
  const [store, setStore] = useState<VoiSonaPresetStoreData>(() =>
    createDefaultVoiSonaPresetStore()
  );
  const [selectedId, setSelectedId] = useState<string>('default_deadpan');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showRouting, setShowRouting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetchVoiSonaPresetStore().then((loaded) => {
      if (!alive) return;
      setStore(loaded);
      setDirty(false);
      if (!(selectedId in loaded.presets)) {
        setSelectedId('default_deadpan');
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const presetIds = [
    ...BUILTIN_VOISONA_PRESET_ORDER.filter((id) => id in store.presets),
    ...Object.keys(store.presets).filter(
      (id) => !(BUILTIN_VOISONA_PRESET_ORDER as readonly string[]).includes(id)
    ),
  ];

  const activePreset: VoiSonaPresetDefinition =
    store.presets[selectedId] ??
    store.presets.default_deadpan ??
    DEFAULT_VOISONA_PRESETS.default_deadpan;

  const patchActivePreset = (updater: (p: VoiSonaPresetDefinition) => VoiSonaPresetDefinition) => {
    setStore((prev) => {
      const current = prev.presets[activePreset.id];
      if (!current) return prev;
      return {
        ...prev,
        presets: {
          ...prev.presets,
          [activePreset.id]: updater(current),
        },
      };
    });
    setDirty(true);
    setStatusMsg(null);
  };

  const handleCreatePreset = (cloneFrom?: VoiSonaPresetDefinition) => {
    playSound('uiClick');
    const baseNum = Object.keys(store.presets).length + 1;
    let id = cloneFrom ? `${cloneFrom.id}_custom` : `custom_mood_${baseNum}`;
    let suffix = 2;
    while (id in store.presets) {
      id = `${cloneFrom ? cloneFrom.id : 'custom_mood'}_${suffix++}`;
    }
    const source = cloneFrom ?? DEFAULT_VOISONA_PRESETS.default_deadpan;
    const created: VoiSonaPresetDefinition = {
      ...source,
      id,
      builtin: false,
      label: cloneFrom ? `${cloneFrom.label} Copy` : `Custom Mood ${baseNum}`,
      jpLabel: 'カスタム',
      purpose: cloneFrom ? `Variant of ${cloneFrom.label}` : 'Custom VoiSona Ui mood preset',
      styles: { ...source.styles },
      global_parameters: { ...source.global_parameters },
    };
    setStore((prev) => ({
      ...prev,
      presets: { ...prev.presets, [id]: created },
    }));
    setSelectedId(id);
    setDirty(true);
    setStatusMsg(`Created "${created.label}". Remember to Save.`);
  };

  const handleDeleteCustom = (id: string) => {
    if (store.presets[id]?.builtin) return;
    playSound('uiClick');
    setStore((prev) => {
      const nextPresets = { ...prev.presets };
      delete nextPresets[id];
      const nextEventRouting = { ...prev.eventRouting };
      for (const k of Object.keys(nextEventRouting) as VoiSonaEventKey[]) {
        if (nextEventRouting[k] === id) {
          nextEventRouting[k] = 'default_deadpan';
        }
      }
      return {
        ...prev,
        presets: nextPresets,
        eventRouting: nextEventRouting,
      };
    });
    setSelectedId('default_deadpan');
    setDirty(true);
    setStatusMsg('Deleted custom preset.');
  };

  const handleTestPreset = () => {
    playSound('uiClick');
    const isDict = activePreset.id === 'dictionary_crisp';
    speakJapanese(activePreset.previewText, {
      owner: isDict ? 'kanji' : 'airi',
      speechKind: 'sentence',
      voisonaPresetId: activePreset.id,
      voisonaPresetOverride: activePreset,
      prefsOverride: { engine: 'voisona' },
    });
  };

  const handleSave = async () => {
    playSound('uiClick');
    setSaving(true);
    const saved = await saveVoiSonaPresetStore(store);
    setSaving(false);
    if (saved) {
      setStore(saved);
      setDirty(false);
      setStatusMsg('Saved to .kurogane-voisona-presets.json (cache refreshed).');
      onSaved?.(saved);
    } else {
      setStatusMsg('Could not reach local server to save presets.');
    }
  };

  const handleResetDefaults = async () => {
    playSound('uiClick');
    setSaving(true);
    const reset = await resetVoiSonaPresetStore();
    setSaving(false);
    if (reset) {
      setStore(reset);
      setSelectedId('default_deadpan');
      setDirty(false);
      setStatusMsg('Restored your 9 tuned VoiSona Ui defaults.');
      onSaved?.(reset);
    }
  };

  return createPortal(
    <div
      data-testid="voisona-preset-studio-modal"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[940px] max-h-[90vh] flex flex-col rounded-[22px] bg-[#070a12] border border-[#c084fc]/35 shadow-[0_28px_90px_-18px_rgba(0,0,0,0.95)] overflow-hidden text-white">
        {/* Neon Top Hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#38bdf8] via-[#c084fc] to-[#f472b6]" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.08] bg-[#0a0f1c]/90">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-[#c084fc]/15 border border-[#c084fc]/40 flex items-center justify-center">
              <Sliders className="w-4 h-4 text-[#e9d5ff]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight text-white">
                  VoiSona Talk Mood Preset Studio
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                    voisonaAvailable
                      ? 'bg-[#10b981]/14 border-[#34d399]/40 text-[#a7f3d0]'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      voisonaAvailable ? 'bg-[#34d399]' : 'bg-amber-400'
                    }`}
                  />
                  {voiceDisplayName} · {voisonaAvailable ? 'Lossless WAV Live' : 'Offline Cache Mode'}
                </span>
              </div>
              <p className="text-[11px] text-[#94a3b8] font-mono">
                Tune 5 Style weights + 6 Global Parameters per mood · Saved locally to .kurogane-voisona-presets.json
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRouting((v) => !v)}
              className={`px-2.5 py-1.5 rounded-[9px] text-[11px] font-mono border transition-colors cursor-pointer ${
                showRouting
                  ? 'bg-[#38bdf8]/18 border-[#38bdf8]/50 text-[#bae6fd]'
                  : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-[#cbd5e1]'
              }`}
            >
              {showRouting ? 'Edit Sliders' : 'Event Routing'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close VoiSona Preset Studio"
              className="p-1.5 rounded-full text-[#94a3b8] hover:text-white hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[248px_1fr] overflow-hidden">
          {/* Left Preset Sidebar */}
          <div className="border-b md:border-b-0 md:border-r border-white/[0.08] bg-[#060810] p-3 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#94a3b8]">
                Presets ({presetIds.length})
              </span>
              <button
                type="button"
                data-testid="voisona-add-preset-btn"
                onClick={() => handleCreatePreset()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] text-[10px] font-mono bg-[#c084fc]/16 hover:bg-[#c084fc]/28 border border-[#c084fc]/40 text-[#f3e8ff] cursor-pointer"
              >
                <Plus className="w-2.5 h-2.5" />
                New
              </button>
            </div>

            <div className="space-y-1">
              {presetIds.map((id) => {
                const p = store.presets[id];
                if (!p) return null;
                const selected = id === activePreset.id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`voisona-preset-item-${id}`}
                    onClick={() => {
                      playSound('uiClick');
                      setSelectedId(id);
                      setShowRouting(false);
                    }}
                    className={`w-full text-left rounded-[11px] px-2.5 py-2 border transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#c084fc]/16 border-[#c084fc]/55 text-white shadow-[0_0_20px_-10px_rgba(192,132,252,0.7)]'
                        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.06] text-[#cbd5e1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold truncate">{p.label}</span>
                      <span
                        className="text-[9.5px] font-[var(--font-jp)] text-[#c4b5fd] shrink-0"
                        lang="ja"
                      >
                        {p.jpLabel}
                      </span>
                    </div>
                    <div className="text-[9.5px] font-mono text-[#7c879d] truncate mt-0.5">
                      {id} · SPD {p.global_parameters.speed.toFixed(2)} · HUS{' '}
                      {p.global_parameters.huskiness.toFixed(1)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Editor / Routing Pane */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {showRouting ? (
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                    Gameplay Event → VoiSona Preset Routing
                  </h3>
                  <p className="text-[11px] text-[#94a3b8] mt-0.5">
                    Assign any built-in or custom preset to each Kurogane voice trigger.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.keys(VOISONA_EVENT_LABELS) as VoiSonaEventKey[]).map((evKey) => {
                    const info = VOISONA_EVENT_LABELS[evKey];
                    return (
                      <div
                        key={evKey}
                        className="rounded-[12px] border border-white/[0.08] bg-white/[0.025] p-3 space-y-1.5"
                      >
                        <div className="text-xs font-semibold text-white">{info.label}</div>
                        <div className="text-[10.5px] text-[#94a3b8] leading-snug">
                          {info.description}
                        </div>
                        <select
                          value={store.eventRouting[evKey] ?? 'default_deadpan'}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStore((prev) => ({
                              ...prev,
                              eventRouting: { ...prev.eventRouting, [evKey]: val },
                            }));
                            setDirty(true);
                          }}
                          className="w-full mt-1 px-2.5 py-1.5 rounded-[8px] bg-black/60 border border-[#38bdf8]/35 text-xs text-white focus:outline-none"
                        >
                          {presetIds.map((pid) => (
                            <option key={pid} value={pid} className="bg-[#090d18]">
                              {store.presets[pid]?.label ?? pid} ({pid})
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                {/* Active Preset Identity & Live Test */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={activePreset.label}
                        onChange={(e) =>
                          patchActivePreset((p) => ({ ...p, label: e.target.value }))
                        }
                        className="px-2.5 py-1 rounded-[8px] bg-white/[0.05] border border-white/[0.12] text-sm font-bold text-white focus:outline-none focus:border-[#c084fc]/60"
                      />
                      <span className="text-[10.5px] font-mono text-[#7c879d]">
                        {activePreset.id}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={activePreset.purpose}
                      onChange={(e) =>
                        patchActivePreset((p) => ({ ...p, purpose: e.target.value }))
                      }
                      className="w-full px-2.5 py-1 rounded-[8px] bg-white/[0.03] border border-white/[0.08] text-[11px] text-[#cbd5e1] focus:outline-none focus:border-[#38bdf8]/50"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="voisona-test-preset-btn"
                      onClick={handleTestPreset}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-mono font-semibold bg-[#c084fc]/22 hover:bg-[#c084fc]/35 border border-[#c084fc]/55 text-[#f5d0fe] cursor-pointer shadow-[0_0_20px_-8px_rgba(192,132,252,0.75)]"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Test Live with Ui
                    </button>
                    <button
                      type="button"
                      title="Duplicate preset"
                      onClick={() => handleCreatePreset(activePreset)}
                      className="p-1.5 rounded-[9px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-[#cbd5e1] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {!activePreset.builtin && (
                      <button
                        type="button"
                        title="Delete custom preset"
                        onClick={() => handleDeleteCustom(activePreset.id)}
                        className="p-1.5 rounded-[9px] bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Preview Japanese Line */}
                <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.025] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] text-[#7dd3fc]">
                    <span>Audition Line (Japanese Prosody Ready)</span>
                    <span className="text-[#94a3b8]">Use 、 pauses & 。 endings</span>
                  </div>
                  <textarea
                    rows={2}
                    lang="ja"
                    value={activePreset.previewText}
                    onChange={(e) =>
                      patchActivePreset((p) => ({ ...p, previewText: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-black/50 border border-white/10 text-xs font-[var(--font-jp)] text-white focus:outline-none focus:border-[#38bdf8]/50 resize-none"
                  />
                  {activePreset.previewEn && (
                    <div className="text-[10.5px] text-[#94a3b8] italic">
                      {activePreset.previewEn}
                    </div>
                  )}
                </div>

                {/* Style Weights (Normal / Happy / Angry / Sad / Sweet) */}
                <div className="rounded-[14px] border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#e9d5ff] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3" />
                      Ui Style Weights (0.00 – 1.00)
                    </span>
                    <span className="text-[10px] font-mono text-[#7c879d]">
                      Matches VoiSona Talk Style Panel
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    {VOISONA_STYLE_KEYS.map((styleKey) => {
                      const val = activePreset.styles[styleKey] ?? 0;
                      return (
                        <div
                          key={styleKey}
                          className="rounded-[10px] bg-black/40 border border-white/[0.06] p-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="text-[#e2e8f0] font-semibold">{styleKey}</span>
                            <span className="text-white tabular-nums">{val.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={val}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              patchActivePreset((p) => ({
                                ...p,
                                styles: { ...p.styles, [styleKey]: next },
                              }));
                            }}
                            className={`w-full cursor-pointer ${STYLE_COLORS[styleKey]}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Global Parameters (SPD / INTO / PIT / ALP / HUS / VOL) */}
                <div className="rounded-[14px] border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2.5">
                  <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                    Global Parameters
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {GLOBAL_PARAM_SPECS.map((spec) => {
                      const val = activePreset.global_parameters[spec.key];
                      return (
                        <div
                          key={spec.key}
                          className="rounded-[10px] bg-black/40 border border-white/[0.06] p-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="text-[#cbd5e1]">
                              <span className="text-[#7dd3fc] font-bold">{spec.short}</span>{' '}
                              <span className="text-[10px] text-[#8b96ad]">{spec.label}</span>
                            </span>
                            <span className="text-white tabular-nums">
                              {spec.key === 'pitch' ? val.toFixed(0) : val.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={spec.min}
                            max={spec.max}
                            step={spec.step}
                            value={val}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              patchActivePreset((p) => ({
                                ...p,
                                global_parameters: {
                                  ...p.global_parameters,
                                  [spec.key]: next,
                                },
                              }));
                            }}
                            className="w-full accent-[#38bdf8] cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-white/[0.08] bg-[#060912]">
          <div className="text-[11px] font-mono text-[#94a3b8]">
            {statusMsg ? (
              <span className="text-[#6ee7b7] inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                {statusMsg}
              </span>
            ) : dirty ? (
              <span className="text-amber-300">Unsaved slider changes — click Save to persist.</span>
            ) : (
              <span>Synced with local .kurogane-voisona-presets.json</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleResetDefaults()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-mono bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-[#cbd5e1] cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Tuned Defaults
            </button>
            <button
              type="button"
              data-testid="voisona-save-presets-btn"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[9px] text-xs font-mono font-semibold bg-[#38bdf8]/20 hover:bg-[#38bdf8]/32 border border-[#38bdf8]/55 text-[#e0f2fe] cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Presets'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
