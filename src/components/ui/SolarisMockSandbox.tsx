import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Layers,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Upload,
} from 'lucide-react';
import {
  CONDENSED_ESSENCE_ORDER,
  CONDENSED_ESSENCES,
  createEmptyTierMap,
  createTierMap,
  DEFAULT_PROTOTYPE_TUNING,
  type EssenceId,
  type EssenceTierMap,
  EVOLUTION_TIERS,
  type EvolutionTier,
  getActiveEssences,
  type PrototypeCardTuning,
} from '../../engine/auraEssencePrototype';
import { useColorMode } from '../../engine/colorMode';
import {
  AETHER_SHADER_PRESETS,
  type AetherShaderParams,
  type AetherShardSpec,
  type AetherStarFlare,
  AURA_TIER_KEYS,
  type AuraTierCustomSettings,
  type AuraTierKey,
  auraLayerOrderEqual,
  auraTierSettingsEqual,
  cloneGlobalAuraConfig,
  cloneTierSettings,
  copyAuraTierToAllTiers,
  copyAuraTierToSelectedTiers,
  createDefaultAetherShaderParams,
  createDefaultKintsugiShaderParams,
  createDefaultMercuryFontParams,
  createKintsugiFromMercuryFont,
  DEFAULT_AETHER_SHADER_PARAMS,
  DEFAULT_AETHER_STATIC_SHARDS,
  DEFAULT_AURA_LAYER_ORDER,
  DEFAULT_MERCURY_SHADER_PARAMS,
  DEFAULT_SINGULARITY_SHADER_PARAMS,
  type EclipseVisualVariant,
  exportGlobalAuraConfigJson,
  getDefaultKintsugiPaths,
  getKintsugiDefaultGeometry,
  type GlobalAuraConfig,
  importGlobalAuraConfigJson,
  KINTSUGI_MATERIAL_PRESETS,
  KINTSUGI_PATTERN_STYLES,
  type KintsugiFracturePath,
  type KintsugiPatternStyle,
  type KintsugiShaderParams,
  MERCURY_FONT_PRESETS,
  MERCURY_MATERIAL_PRESETS,
  type MercuryFontParams,
  type MercuryMaterialMode,
  type MercuryShaderParams,
  normalizeAuraLayerOrder,
  perAuraConfigEqual,
  resetAuraLayerOrder,
  resetEntireGlobalAuraConfig,
  resetGlobalMixerTuning,
  resetSingleAura,
  resetSingleAuraTier,
  saveAuraLayerOrder,
  saveEclipseVisualVariant,
  saveGlobalAuraConfig,
  saveGlobalMixerTuning,
  saveSingleAuraAllTiers,
  saveSingleAuraTier,
  setGlobalAuraApplyEnabled,
  type SingularityShaderParams,
  tuningEqual,
  useGlobalAuraConfig,
  GLOBAL_AURA_CONFIG_KEY,
} from '../../engine/globalAuraConfigStore';
import { playSound } from '../../engine/soundEngine';
import { AuraEvolutionCard } from './AuraEvolutionCard';
import {
  AetherFlareInspector,
  AetherShapeInspector,
  AetherShapeOverlay,
} from './AetherShapeEditor';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import {
  KintsugiPathInspector,
  KintsugiPathOverlay,
} from './KintsugiPathEditor';
import { SolarisColorWheel } from './SolarisColorWheel';

// =============================================================================
// GLOBAL 14-AURA & VGPU FLARE STUDIO
// Admin designer for ALL 14 Auras with per-tier (T1-T5) color wheel presets,
// Aura Superimposer visual hierarchy, optional VGPU Flare Rim on any card,
// full manual Global Mixer sliders, and cross-profile localStorage persistence.
// =============================================================================

type InspectorTab = 'aura' | 'superimposer' | 'mixer';

const KANJI_SAMPLES: Array<{ char: string; meaning: string; reading: string }> = [
  { char: '父', meaning: 'father', reading: 'ちち' },
  { char: '炎', meaning: 'blaze', reading: 'ほのお' },
  { char: '日', meaning: 'sun / day', reading: 'ひ' },
  { char: '鉄', meaning: 'iron', reading: 'てつ' },
  { char: '星', meaning: 'star', reading: 'ほし' },
  { char: '極', meaning: 'zenith', reading: 'きわみ' },
];

const MIXER_SLIDERS: ReadonlyArray<{
  key: keyof Pick<
    PrototypeCardTuning,
    | 'vibrancy'
    | 'blendSpread'
    | 'neonGlow'
    | 'metallicReflection'
    | 'chromaticAberration'
    | 'lensFlareIntensity'
    | 'rainbowSpeed'
    | 'voidContrast'
    | 'foilAndMotes'
    | 'contourOpacity'
    | 'hollowStroke'
    | 'breathSpeed'
  >;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}> = [
  { key: 'vibrancy', label: 'Vibrancy', min: 20, max: 160, step: 5, format: (v) => `${v}%` },
  { key: 'blendSpread', label: 'Blend Spread', min: 0, max: 100, step: 5, format: (v) => `${v}%` },
  { key: 'neonGlow', label: 'Neon Glow', min: 0, max: 180, step: 5, format: (v) => `${v}%` },
  {
    key: 'metallicReflection',
    label: 'Metallic Reflection',
    min: 0,
    max: 180,
    step: 5,
    format: (v) => `${v}%`,
  },
  {
    key: 'chromaticAberration',
    label: 'Chromatic Aberration',
    min: 0,
    max: 180,
    step: 5,
    format: (v) => `${v}%`,
  },
  {
    key: 'lensFlareIntensity',
    label: 'Lens Flare Intensity',
    min: 0,
    max: 180,
    step: 5,
    format: (v) => `${v}%`,
  },
  {
    key: 'rainbowSpeed',
    label: 'Rainbow Speed',
    min: 0,
    max: 250,
    step: 5,
    format: (v) => `${(v / 100).toFixed(2)}×`,
  },
  { key: 'voidContrast', label: 'Void Contrast', min: 0, max: 100, step: 5, format: (v) => `${v}%` },
  { key: 'foilAndMotes', label: 'Foil & Motes', min: 0, max: 150, step: 5, format: (v) => `${v}%` },
  {
    key: 'contourOpacity',
    label: 'Contour Opacity',
    min: 0,
    max: 100,
    step: 5,
    format: (v) => `${v}%`,
  },
  {
    key: 'hollowStroke',
    label: 'Hollow Stroke',
    min: 80,
    max: 320,
    step: 5,
    format: (v) => `${(v / 100).toFixed(2)}px`,
  },
  {
    key: 'breathSpeed',
    label: 'Breath Speed',
    min: 0,
    max: 250,
    step: 5,
    format: (v) => `${(v / 100).toFixed(2)}×`,
  },
];

interface StudioPreviewCardProps {
  char: string;
  meaning: string;
  reading: string;
  width: number;
  height: number;
  borderRadius: number;
  selectedAura: EssenceId;
  tier: AuraTierKey;
  extraTiers: EssenceTierMap;
  draftConfig: GlobalAuraConfig;
  compact?: boolean;
  disableTilt?: boolean;
  overlay?: React.ReactNode;
  onClick?: () => void;
}

const StudioPreviewCard: React.FC<StudioPreviewCardProps> = ({
  char,
  meaning,
  reading,
  width,
  height,
  borderRadius,
  selectedAura,
  tier,
  extraTiers,
  draftConfig,
  compact = false,
  disableTilt = false,
  overlay,
  onClick,
}) => {
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: -0.2,
    active: false,
  });
  const wrapRef = useRef<HTMLDivElement>(null);

  const effectiveTiers = useMemo(() => {
    // On compact T1-T5 strip thumbnails, keep secondary stacked WebGL2-heavy Auras
    // off so simultaneous WebGL2 contexts stay well under Chromium's ~16-context ceiling
    // (Hero card ALWAYS renders every stacked WebGL2 layer at full fidelity!).
    if (compact) {
      const stripTiers = { ...extraTiers };
      const heavy: ReadonlyArray<EssenceId> = ['singularity', 'mercury', 'kotodama', 'eclipse'];
      for (const id of heavy) {
        if (id !== selectedAura) {
          stripTiers[id] = 0;
        }
      }
      return createTierMap({
        ...stripTiers,
        [selectedAura]: tier,
      });
    }
    return createTierMap({
      ...extraTiers,
      [selectedAura]: tier,
    });
  }, [compact, extraTiers, selectedAura, tier]);

  const applyTilt = (el: HTMLDivElement, nx: number, ny: number, active: boolean) => {
    const tiltDeg = draftConfig.globalTuning.tilt3D
      ? (draftConfig.applyGlobally ? draftConfig.tiltStrengthDeg : 10)
      : 0;
    if (compact || disableTilt || tiltDeg <= 0.01) {
      el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
      return;
    }
    el.style.transition = active
      ? 'transform 90ms ease-out'
      : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)';
    el.style.transform = active
      ? `perspective(900px) rotateX(${(-ny * tiltDeg).toFixed(2)}deg) rotateY(${(nx * tiltDeg).toFixed(2)}deg) scale(1.015)`
      : 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
  };

  const activeMercuryRadius = (() => {
    if (
      !draftConfig.applyGlobally ||
      effectiveTiers.mercury < 1 ||
      !draftConfig.auras.mercury.enabled
    ) {
      return borderRadius;
    }
    const mKey = Math.min(5, Math.max(1, Math.round(effectiveTiers.mercury))) as AuraTierKey;
    const rawR = draftConfig.auras.mercury.tiers[mKey].mercury?.radiusPx;
    if (typeof rawR !== 'number') return borderRadius;
    const clamped = Math.max(0, Math.min(48, rawR));
    return compact ? Math.round(clamped * (width / 264)) : clamped;
  })();

  return (
    <div
      ref={wrapRef}
      onClick={onClick}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
        const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
        pointerRef.current = { x: nx, y: ny, active: true };
        applyTilt(e.currentTarget, nx, ny, true);
      }}
      onPointerLeave={(e) => {
        pointerRef.current = { x: 0, y: -0.2, active: false };
        applyTilt(e.currentTarget, 0, 0, false);
      }}
      style={{
        position: 'relative',
        width,
        height,
        borderRadius: activeMercuryRadius,
        overflow: 'visible',
        transform: compact ? undefined : 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)',
        transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: compact ? undefined : 'transform',
        cursor: onClick ? 'pointer' : 'default',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'visible',
          pointerEvents: 'none',
          backfaceVisibility: 'hidden',
          outline: '1px solid transparent',
        }}
      >
        <AuraEvolutionCard
          char={char}
          meaning={meaning}
          reading={reading}
          tiers={effectiveTiers}
          tuning={draftConfig.applyGlobally ? draftConfig.globalTuning : DEFAULT_PROTOTYPE_TUNING}
          width={width}
          height={height}
          compact={compact}
          detailLevel={compact ? 'compact' : 'inspect'}
          bypassBhPoolLimit={!compact || selectedAura === 'singularity'}
          bypassMercuryPoolLimit={!compact || selectedAura === 'mercury'}
          bypassAetherPoolLimit={!compact || selectedAura === 'kotodama'}
          bypassKintsugiPoolLimit={!compact || selectedAura === 'eclipse'}
          bypassSolarisPoolLimit
          externalPointerRef={pointerRef}
          overrideGlobalAuraConfig={draftConfig}
        />
      </div>

      {overlay}
    </div>
  );
};

export const SolarisMockSandbox: React.FC = () => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const savedConfig = useGlobalAuraConfig();

  const [selectedAura, setSelectedAura] = useState<EssenceId>('solaris');
  const [tier, setTier] = useState<AuraTierKey>(5);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('aura');
  const [mercurySubTab, setMercurySubTab] = useState<'bevel' | 'font'>('bevel');
  const [aetherSubTab, setAetherSubTab] = useState<'optics' | 'shapes' | 'flares'>('optics');
  const [selectedShardIdx, setSelectedShardIdx] = useState(0);
  const [selectedFlareIdx, setSelectedFlareIdx] = useState(0);
  const [aetherEditOverlay, setAetherEditOverlay] = useState(false);
  const [eclipseSubTab, setEclipseSubTab] = useState<'material' | 'fractures'>('material');
  const [selectedCrackIdx, setSelectedCrackIdx] = useState(0);
  const [kintsugiEditOverlay, setKintsugiEditOverlay] = useState(false);
  const [kintsugiWeldSnap, setKintsugiWeldSnap] = useState(true);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [sampleIdx, setSampleIdx] = useState(0);
  const [customChar, setCustomChar] = useState('');
  const [extraTiers, setExtraTiers] = useState<EssenceTierMap>(() => createEmptyTierMap());
  const [draftConfig, setDraftConfig] = useState<GlobalAuraConfig>(() =>
    cloneGlobalAuraConfig(savedConfig)
  );
  const [autoCycle, setAutoCycle] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showTierSavePicker, setShowTierSavePicker] = useState(false);
  const [saveTargetTiers, setSaveTargetTiers] = useState<AuraTierKey[]>([5]);
  const [superimposerActiveOnly, setSuperimposerActiveOnly] = useState(false);
  const [draggedLayerId, setDraggedLayerId] = useState<EssenceId | null>(null);
  const [compactNarrowPreview, setCompactNarrowPreview] = useState(false);

  React.useEffect(() => {
    if (!autoCycle) return;
    const id = window.setInterval(() => {
      setTier((prev) => (prev >= 5 ? 1 : ((prev + 1) as AuraTierKey)));
    }, 1500);
    return () => window.clearInterval(id);
  }, [autoCycle]);

  // Pressing Escape while Aether shape or Kintsugi fracture handles are active exits edit mode first
  React.useEffect(() => {
    const aetherActive = selectedAura === 'kotodama' && aetherEditOverlay;
    const kintsugiActive = selectedAura === 'eclipse' && kintsugiEditOverlay;
    if (!aetherActive && !kintsugiActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        playSound('uiClick');
        if (aetherActive) setAetherEditOverlay(false);
        if (kintsugiActive) setKintsugiEditOverlay(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [selectedAura, aetherEditOverlay, kintsugiEditOverlay]);

  const sample = KANJI_SAMPLES[sampleIdx];
  const activeChar = customChar.trim().slice(0, 1) || sample.char;
  const activeDef = CONDENSED_ESSENCES[selectedAura];
  const activeAuraDraft = draftConfig.auras[selectedAura];
  const activeTierDraft = activeAuraDraft.tiers[tier];
  const activeTierSaved = savedConfig.auras[selectedAura].tiers[tier];
  const isSolaris = selectedAura === 'solaris';
  const isSingularity = selectedAura === 'singularity';
  const isMercury = selectedAura === 'mercury';
  const isAether = selectedAura === 'kotodama';
  const isEclipse = selectedAura === 'eclipse';
  const isKintsugiSelected = isEclipse && draftConfig.eclipseVisualVariant === 'kintsugi';
  const activeSingularityParams: SingularityShaderParams =
    activeTierDraft.singularity ?? DEFAULT_SINGULARITY_SHADER_PARAMS;
  const activeMercuryParams: MercuryShaderParams =
    activeTierDraft.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS;
  const activeMercuryFontParams: MercuryFontParams =
    activeTierDraft.mercuryFont ?? createDefaultMercuryFontParams(tier);
  const activeAetherParams: AetherShaderParams =
    activeTierDraft.aether ?? createDefaultAetherShaderParams(tier);
  const activeAetherShards: ReadonlyArray<AetherShardSpec> =
    activeAetherParams.customShards ?? DEFAULT_AETHER_STATIC_SHARDS[tier];
  const activeAetherFlares: ReadonlyArray<AetherStarFlare> =
    activeAetherParams.customFlares ?? [];
  const activeKintsugiParams: KintsugiShaderParams =
    activeTierDraft.kintsugi ?? createDefaultKintsugiShaderParams(tier);
  const activeKintsugiPatternMeta =
    KINTSUGI_PATTERN_STYLES.find((m) => m.id === activeKintsugiParams.patternStyle) ??
    KINTSUGI_PATTERN_STYLES[0];
  const activeKintsugiPaths: ReadonlyArray<KintsugiFracturePath> =
    activeKintsugiParams.customPaths ??
    getDefaultKintsugiPaths(activeKintsugiParams.patternStyle, tier);

  const setKintsugiPatternStyle = (style: KintsugiPatternStyle) => {
    playSound('uiClick');
    setSelectedCrackIdx(0);
    const geom = getKintsugiDefaultGeometry(style, tier);
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      const curK = cur.kintsugi ?? createDefaultKintsugiShaderParams(tier);
      const nextK: KintsugiShaderParams = {
        ...curK,
        patternStyle: style,
        seamWidth: geom.seamWidth,
        branching: geom.branching,
        jaggedness: geom.jaggedness,
        junctionPools: geom.junctionPools,
      };
      delete nextK.customPaths;
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                kintsugi: nextK,
              },
            },
          },
        },
      };
    });
  };

  const applyKintsugiPatternToAllTiers = (style: KintsugiPatternStyle) => {
    playSound('uiClick');
    setSelectedCrackIdx(0);
    const meta =
      KINTSUGI_PATTERN_STYLES.find((m) => m.id === style) ?? KINTSUGI_PATTERN_STYLES[0];
    setDraftConfig((prev) => {
      const nextTiers = { ...prev.auras.eclipse.tiers };
      for (const t of AURA_TIER_KEYS) {
        const curE = nextTiers[t];
        const curK = curE.kintsugi ?? createDefaultKintsugiShaderParams(t);
        const geom = meta.defaultGeometry[t];
        const nextK: KintsugiShaderParams = {
          ...curK,
          patternStyle: style,
          seamWidth: geom.seamWidth,
          branching: geom.branching,
          jaggedness: geom.jaggedness,
          junctionPools: geom.junctionPools,
        };
        delete nextK.customPaths;
        nextTiers[t] = {
          ...curE,
          kintsugi: nextK,
        };
      }
      return {
        ...prev,
        auras: {
          ...prev.auras,
          eclipse: {
            ...prev.auras.eclipse,
            tiers: nextTiers,
          },
        },
      };
    });
    flashNotice(`Applied ${meta.label} pattern across T1-T5 (gold material preserved; click Save to persist)`);
  };

  const updateKintsugiParams = (patch: Partial<KintsugiShaderParams>) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                kintsugi: {
                  ...(cur.kintsugi ?? createDefaultKintsugiShaderParams(tier)),
                  ...patch,
                },
              },
            },
          },
        },
      };
    });
  };

  const updateKintsugiPaths = (nextPaths: KintsugiFracturePath[] | undefined) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      const curK = cur.kintsugi ?? createDefaultKintsugiShaderParams(tier);
      const nextK: KintsugiShaderParams = { ...curK };
      if (nextPaths === undefined) {
        delete nextK.customPaths;
      } else {
        nextK.customPaths = nextPaths;
      }
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                kintsugi: nextK,
              },
            },
          },
        },
      };
    });
  };

  const setEclipseVariant = (variant: EclipseVisualVariant) => {
    playSound('uiClick');
    if (variant !== 'kintsugi') {
      setKintsugiEditOverlay(false);
    }
    setDraftConfig((prev) => ({
      ...prev,
      eclipseVisualVariant: variant,
    }));
  };

  const handleExportJson = () => {
    playSound('uiClick');
    try {
      const json = exportGlobalAuraConfigJson(draftConfig);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kurogane-aura-config-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      flashNotice('Exported global Aura preset configuration JSON');
    } catch {
      flashNotice('Failed to export Aura configuration JSON');
    }
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = importGlobalAuraConfigJson(text);
      if (res.ok) {
        playSound('uiClick');
        setDraftConfig(cloneGlobalAuraConfig(res.config));
        flashNotice('Imported & saved global Aura configuration JSON');
      } else {
        flashNotice(`Import failed: ${res.error}`);
      }
    };
    reader.readAsText(file);
  };

  const updateAetherFlares = (nextFlares: AetherStarFlare[]) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      const curAether = cur.aether ?? createDefaultAetherShaderParams(tier);
      const nextAether: AetherShaderParams = { ...curAether };
      if (nextFlares.length === 0) {
        delete nextAether.customFlares;
      } else {
        nextAether.customFlares = nextFlares;
      }
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                aether: nextAether,
              },
            },
          },
        },
      };
    });
  };

  const updateAetherShards = (nextShards: AetherShardSpec[] | undefined) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      const curAether = cur.aether ?? createDefaultAetherShaderParams(tier);
      const nextAether: AetherShaderParams = { ...curAether };
      if (nextShards === undefined) {
        delete nextAether.customShards;
      } else {
        nextAether.customShards = nextShards;
      }
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                aether: nextAether,
              },
            },
          },
        },
      };
    });
  };

  const updateAetherParams = (patch: Partial<AetherShaderParams>) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                aether: {
                  ...(cur.aether ?? createDefaultAetherShaderParams(tier)),
                  ...patch,
                },
              },
            },
          },
        },
      };
    });
  };

  const updateSingularityParams = (patch: Partial<SingularityShaderParams>) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                singularity: {
                  ...(cur.singularity ?? DEFAULT_SINGULARITY_SHADER_PARAMS),
                  ...patch,
                },
              },
            },
          },
        },
      };
    });
  };

  const updateMercuryParams = (patch: Partial<MercuryShaderParams>) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                mercury: {
                  ...(cur.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS),
                  ...patch,
                },
              },
            },
          },
        },
      };
    });
  };

  const updateMercuryFontParams = (patch: Partial<MercuryFontParams>) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: {
                ...cur,
                mercuryFont: {
                  ...(cur.mercuryFont ?? createDefaultMercuryFontParams(tier)),
                  ...patch,
                },
              },
            },
          },
        },
      };
    });
  };

  // Transfers the active tier's Plate & Bevel settings cleanly onto the SAME tier's Kanji Font
  const handleTransferBevelToFont = () => {
    if (!isMercury) return;
    playSound('uiClick');
    setDraftConfig((prev) => {
      const cur = prev.auras.mercury.tiers[tier];
      const mp = cur.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS;
      const curFont = cur.mercuryFont ?? createDefaultMercuryFontParams(tier);
      const hasCustomBevelTint = cur.colorTintStrength > 0.01;
      const nextFont: MercuryFontParams = {
        ...curFont,
        enabled: true,
        intensity: cur.intensity,
        metalness: mp.metalness,
        roughness: mp.roughness,
        blurStrength: mp.blurStrength,
        // Preserve vivid Aura fusion colors unless the bevel explicitly carries a tinted grayscale look
        grayscale: hasCustomBevelTint ? mp.grayscale : 0,
        warp: mp.warp,
        warpScale: mp.warpScale,
        bevel: mp.bevel,
        shine: mp.shine,
        glare: mp.glare,
        antialiasing: mp.antialiasing,
        speed: cur.speed,
        // Never overwrite an existing Font tint with blank white/silver when the bevel has no custom tint
        tintHex: hasCustomBevelTint ? cur.hex : curFont.tintHex,
        tintStrength: hasCustomBevelTint ? cur.colorTintStrength : curFont.tintStrength,
        auraBlend: Math.max(curFont.auraBlend ?? 0.75, hasCustomBevelTint ? 0.5 : 0.75),
      };
      return {
        ...prev,
        auras: {
          ...prev.auras,
          mercury: {
            ...prev.auras.mercury,
            tiers: {
              ...prev.auras.mercury.tiers,
              [tier]: {
                ...cur,
                mercuryFont: nextFont,
              },
            },
          },
        },
      };
    });
    flashNotice(`Transferred Mercury T${tier} Bevel → Kanji Font (click Save to persist)`);
  };

  const isTierDirty =
    !auraTierSettingsEqual(activeTierDraft, activeTierSaved) ||
    activeAuraDraft.enabled !== savedConfig.auras[selectedAura].enabled;
  const isLayerOrderDirty = !auraLayerOrderEqual(
    draftConfig.layerOrder,
    savedConfig.layerOrder
  );
  const isMixerDirty =
    !tuningEqual(draftConfig.globalTuning, savedConfig.globalTuning) ||
    Math.abs(draftConfig.tiltStrengthDeg - savedConfig.tiltStrengthDeg) > 0.01 ||
    draftConfig.mercuryMaterialMode !== savedConfig.mercuryMaterialMode ||
    draftConfig.eclipseVisualVariant !== savedConfig.eclipseVisualVariant;
  const dirtyAuras = CONDENSED_ESSENCE_ORDER.filter(
    (id) => !perAuraConfigEqual(draftConfig.auras[id], savedConfig.auras[id])
  );
  const totalDirtyCount =
    dirtyAuras.length + (isMixerDirty ? 1 : 0) + (isLayerOrderDirty ? 1 : 0);

  // Normalized back-to-front order (index 0 = backmost, index 13 = frontmost)
  const normalizedDraftOrder = useMemo(
    () => normalizeAuraLayerOrder(draftConfig.layerOrder),
    [draftConfig.layerOrder]
  );
  // Display order in Superimposer inspector: Front (top) -> Back (bottom)
  const frontToBackOrder = useMemo(
    () => [...normalizedDraftOrder].reverse(),
    [normalizedDraftOrder]
  );

  const reorderDraftLayer = (id: EssenceId, direction: 'forward' | 'backward' | 'front' | 'back') => {
    playSound('uiClick');
    setDraftConfig((prev) => {
      const order = normalizeAuraLayerOrder(prev.layerOrder);
      const idx = order.indexOf(id);
      if (idx === -1) return prev;
      const next = [...order];
      if (direction === 'forward') {
        if (idx >= next.length - 1) return prev;
        [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      } else if (direction === 'backward') {
        if (idx <= 0) return prev;
        [next[idx], next[idx - 1]] = [next[idx - 1], next[idx]];
      } else if (direction === 'front') {
        next.splice(idx, 1);
        next.push(id);
      } else {
        next.splice(idx, 1);
        next.unshift(id);
      }
      return { ...prev, layerOrder: next };
    });
  };

  const reorderDraftLayerToTarget = (sourceId: EssenceId, targetId: EssenceId) => {
    if (sourceId === targetId) return;
    playSound('uiClick');
    setDraftConfig((prev) => {
      const order = normalizeAuraLayerOrder(prev.layerOrder);
      const fromIdx = order.indexOf(sourceId);
      const toIdx = order.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...order];
      next.splice(fromIdx, 1);
      next.splice(toIdx, 0, sourceId);
      return { ...prev, layerOrder: next };
    });
  };

  const handleSaveLayerOrder = () => {
    playSound('uiClick');
    const saved = saveAuraLayerOrder(draftConfig.layerOrder);
    setDraftConfig((prev) => ({
      ...prev,
      layerOrder: normalizeAuraLayerOrder(saved.layerOrder),
    }));
    flashNotice('Saved Aura Superimposer visual hierarchy globally across all profiles');
  };

  const handleResetLayerOrder = () => {
    playSound('uiClick');
    const saved = resetAuraLayerOrder();
    setDraftConfig((prev) => ({
      ...prev,
      layerOrder: normalizeAuraLayerOrder(saved.layerOrder),
    }));
    flashNotice('Reset Aura Superimposer hierarchy to default order');
  };

  const handleApplyReferenceStack = () => {
    playSound('uiClick');
    setSelectedAura('mercury');
    setTier(1);
    setExtraTiers(
      createTierMap({
        solaris: 3,
        tsukiyomi: 3,
        eclipse: 4,
        singularity: 3,
        kotodama: 5,
      })
    );
    flashNotice('Loaded reference preview stack (Mercury T1 + Solaris T3 + Tsukiyomi T3 + Eclipse T4 + Singularity T3 + Aether T5)');
  };

  const flashNotice = (msg: string) => {
    setSaveNotice(msg);
    window.setTimeout(() => {
      setSaveNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const updateActiveTier = (patch: Partial<AuraTierCustomSettings>) => {
    setDraftConfig((prev) => {
      const cur = prev.auras[selectedAura].tiers[tier];
      const nextIntensity = patch.intensity ?? cur.intensity;
      const updated: AuraTierCustomSettings = {
        ...cur,
        ...patch,
        ...(isSolaris
          ? {
              intensity: nextIntensity,
              rimIntensity: patch.rimIntensity ?? nextIntensity,
              colorTintStrength: 1.0,
            }
          : {}),
      };
      return {
        ...prev,
        auras: {
          ...prev.auras,
          [selectedAura]: {
            ...prev.auras[selectedAura],
            tiers: {
              ...prev.auras[selectedAura].tiers,
              [tier]: updated,
            },
          },
        },
      };
    });
  };

  const updateMixer = (patch: Partial<PrototypeCardTuning>) => {
    setDraftConfig((prev) => ({
      ...prev,
      globalTuning: { ...prev.globalTuning, ...patch },
    }));
  };

  const handleToggleAuraEnabled = () => {
    playSound('uiClick');
    setDraftConfig((prev) => ({
      ...prev,
      auras: {
        ...prev.auras,
        [selectedAura]: {
          ...prev.auras[selectedAura],
          enabled: !prev.auras[selectedAura].enabled,
        },
      },
    }));
  };

  const setMercuryMode = (mode: MercuryMaterialMode) => {
    playSound('uiClick');
    setDraftConfig((prev) => ({
      ...prev,
      mercuryMaterialMode: mode,
    }));
  };

  const isMercuryVisibleInPreview = isMercury || (extraTiers.mercury ?? 0) >= 1;

  const buildPanelGlobalOverrides = () => ({
    ...(isMercury ? { mercuryMaterialMode: draftConfig.mercuryMaterialMode } : {}),
    ...(isEclipse ? { eclipseVisualVariant: draftConfig.eclipseVisualVariant } : {}),
    tiltStrengthDeg: draftConfig.tiltStrengthDeg,
    tilt3D: draftConfig.globalTuning.tilt3D,
  });

  const handleSaveTier = () => {
    playSound('uiClick');
    const saved = saveSingleAuraTier(
      selectedAura,
      tier,
      activeTierDraft,
      activeAuraDraft.enabled,
      buildPanelGlobalOverrides()
    );
    setDraftConfig((prev) => ({
      ...prev,
      tiltStrengthDeg: saved.tiltStrengthDeg,
      mercuryMaterialMode: saved.mercuryMaterialMode,
      eclipseVisualVariant: saved.eclipseVisualVariant,
      globalTuning: { ...prev.globalTuning, tilt3D: saved.globalTuning.tilt3D },
      auras: {
        ...prev.auras,
        [selectedAura]: {
          ...prev.auras[selectedAura],
          enabled: saved.auras[selectedAura].enabled,
          tiers: {
            ...prev.auras[selectedAura].tiers,
            [tier]: cloneTierSettings(saved.auras[selectedAura].tiers[tier]),
          },
        },
      },
    }));
    flashNotice(`Saved ${activeDef.name} T${tier} globally across all profiles`);
  };

  // Save Selected Tiers: copies active tier's complete preset (ALL settings & effects) to chosen tiers only
  const handleSaveSelectedTiers = () => {
    const targets = [...saveTargetTiers].sort((a, b) => a - b);
    if (targets.length === 0) return;
    playSound('uiClick');
    const saved = copyAuraTierToSelectedTiers(
      selectedAura,
      targets,
      activeTierDraft,
      activeAuraDraft.enabled,
      buildPanelGlobalOverrides()
    );
    setDraftConfig((prev) => {
      const nextTiers = { ...prev.auras[selectedAura].tiers };
      for (const t of targets) {
        nextTiers[t] = cloneTierSettings(saved.auras[selectedAura].tiers[t]);
      }
      return {
        ...prev,
        tiltStrengthDeg: saved.tiltStrengthDeg,
        mercuryMaterialMode: saved.mercuryMaterialMode,
        eclipseVisualVariant: saved.eclipseVisualVariant,
        globalTuning: { ...prev.globalTuning, tilt3D: saved.globalTuning.tilt3D },
        auras: {
          ...prev.auras,
          [selectedAura]: {
            enabled: saved.auras[selectedAura].enabled,
            tiers: nextTiers,
          },
        },
      };
    });
    setShowTierSavePicker(false);
    flashNotice(
      `Applied ${activeDef.name} T${tier} preset (all settings) → ${targets.map((t) => `T${t}`).join(', ')} globally`
    );
  };

  // Save T1-T5: applies the currently edited tier's sliders & effects to ALL tiers T1-T5 and persists globally
  const handleSaveSelectedAuraAllTiers = () => {
    playSound('uiClick');
    const saved = copyAuraTierToAllTiers(
      selectedAura,
      activeTierDraft,
      activeAuraDraft.enabled,
      buildPanelGlobalOverrides()
    );
    setDraftConfig((prev) => ({
      ...prev,
      tiltStrengthDeg: saved.tiltStrengthDeg,
      mercuryMaterialMode: saved.mercuryMaterialMode,
      eclipseVisualVariant: saved.eclipseVisualVariant,
      globalTuning: { ...prev.globalTuning, tilt3D: saved.globalTuning.tilt3D },
      auras: {
        ...prev.auras,
        [selectedAura]: {
          enabled: saved.auras[selectedAura].enabled,
          tiers: {
            1: cloneTierSettings(saved.auras[selectedAura].tiers[1]),
            2: cloneTierSettings(saved.auras[selectedAura].tiers[2]),
            3: cloneTierSettings(saved.auras[selectedAura].tiers[3]),
            4: cloneTierSettings(saved.auras[selectedAura].tiers[4]),
            5: cloneTierSettings(saved.auras[selectedAura].tiers[5]),
          },
        },
      },
    }));
    flashNotice(`Applied ${activeDef.name} T${tier} & saved across T1–T5 globally`);
  };

  // Save All Drafts (Keep Per-Tier): saves all 5 individually customized tiers without overwriting one with another
  const handleSaveDistinctDraftsAllTiers = () => {
    playSound('uiClick');
    const saved = saveSingleAuraAllTiers(
      selectedAura,
      activeAuraDraft,
      buildPanelGlobalOverrides()
    );
    setDraftConfig((prev) => ({
      ...prev,
      tiltStrengthDeg: saved.tiltStrengthDeg,
      mercuryMaterialMode: saved.mercuryMaterialMode,
      eclipseVisualVariant: saved.eclipseVisualVariant,
      globalTuning: { ...prev.globalTuning, tilt3D: saved.globalTuning.tilt3D },
      auras: {
        ...prev.auras,
        [selectedAura]: {
          enabled: saved.auras[selectedAura].enabled,
          tiers: {
            1: cloneTierSettings(saved.auras[selectedAura].tiers[1]),
            2: cloneTierSettings(saved.auras[selectedAura].tiers[2]),
            3: cloneTierSettings(saved.auras[selectedAura].tiers[3]),
            4: cloneTierSettings(saved.auras[selectedAura].tiers[4]),
            5: cloneTierSettings(saved.auras[selectedAura].tiers[5]),
          },
        },
      },
    }));
    flashNotice(`Saved all 5 distinct ${activeDef.name} tier drafts (T1–T5) globally`);
  };

  // Mercury-only partial copy: apply Plate & Bevel across T1-T5 while preserving distinct Kanji Fonts
  const handleCopyMercuryBevelToAll = () => {
    if (!isMercury) return;
    playSound('uiClick');
    const src = activeTierDraft;
    const nextAura = {
      enabled: activeAuraDraft.enabled,
      tiers: {
        1: {
          ...cloneTierSettings(activeAuraDraft.tiers[1]),
          hex: src.hex,
          colorTintStrength: src.colorTintStrength,
          intensity: src.intensity,
          rimIntensity: src.rimIntensity,
          spread: src.spread,
          speed: src.speed,
          centerClear: src.centerClear,
          mercury: { ...(src.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS) },
        },
        2: {
          ...cloneTierSettings(activeAuraDraft.tiers[2]),
          hex: src.hex,
          colorTintStrength: src.colorTintStrength,
          intensity: src.intensity,
          rimIntensity: src.rimIntensity,
          spread: src.spread,
          speed: src.speed,
          centerClear: src.centerClear,
          mercury: { ...(src.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS) },
        },
        3: {
          ...cloneTierSettings(activeAuraDraft.tiers[3]),
          hex: src.hex,
          colorTintStrength: src.colorTintStrength,
          intensity: src.intensity,
          rimIntensity: src.rimIntensity,
          spread: src.spread,
          speed: src.speed,
          centerClear: src.centerClear,
          mercury: { ...(src.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS) },
        },
        4: {
          ...cloneTierSettings(activeAuraDraft.tiers[4]),
          hex: src.hex,
          colorTintStrength: src.colorTintStrength,
          intensity: src.intensity,
          rimIntensity: src.rimIntensity,
          spread: src.spread,
          speed: src.speed,
          centerClear: src.centerClear,
          mercury: { ...(src.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS) },
        },
        5: {
          ...cloneTierSettings(activeAuraDraft.tiers[5]),
          hex: src.hex,
          colorTintStrength: src.colorTintStrength,
          intensity: src.intensity,
          rimIntensity: src.rimIntensity,
          spread: src.spread,
          speed: src.speed,
          centerClear: src.centerClear,
          mercury: { ...(src.mercury ?? DEFAULT_MERCURY_SHADER_PARAMS) },
        },
      },
    };
    const saved = saveSingleAuraAllTiers('mercury', nextAura, buildPanelGlobalOverrides());
    setDraftConfig((prev) => ({
      ...prev,
      tiltStrengthDeg: saved.tiltStrengthDeg,
      mercuryMaterialMode: saved.mercuryMaterialMode,
      globalTuning: { ...prev.globalTuning, tilt3D: saved.globalTuning.tilt3D },
      auras: {
        ...prev.auras,
        mercury: {
          enabled: saved.auras.mercury.enabled,
          tiers: {
            1: cloneTierSettings(saved.auras.mercury.tiers[1]),
            2: cloneTierSettings(saved.auras.mercury.tiers[2]),
            3: cloneTierSettings(saved.auras.mercury.tiers[3]),
            4: cloneTierSettings(saved.auras.mercury.tiers[4]),
            5: cloneTierSettings(saved.auras.mercury.tiers[5]),
          },
        },
      },
    }));
    flashNotice(`Applied T${tier} Plate & Bevel → T1–T5 (Kanji Fonts kept separate)`);
  };

  // Mercury-only partial copy: apply Kanji Font across T1-T5 while preserving distinct Plate & Bevels
  const handleCopyMercuryFontToAll = () => {
    if (!isMercury) return;
    playSound('uiClick');
    const srcFont = activeTierDraft.mercuryFont ?? createDefaultMercuryFontParams(tier);
    const nextAura = {
      enabled: activeAuraDraft.enabled,
      tiers: {
        1: { ...cloneTierSettings(activeAuraDraft.tiers[1]), mercuryFont: { ...srcFont } },
        2: { ...cloneTierSettings(activeAuraDraft.tiers[2]), mercuryFont: { ...srcFont } },
        3: { ...cloneTierSettings(activeAuraDraft.tiers[3]), mercuryFont: { ...srcFont } },
        4: { ...cloneTierSettings(activeAuraDraft.tiers[4]), mercuryFont: { ...srcFont } },
        5: { ...cloneTierSettings(activeAuraDraft.tiers[5]), mercuryFont: { ...srcFont } },
      },
    };
    const saved = saveSingleAuraAllTiers('mercury', nextAura, buildPanelGlobalOverrides());
    setDraftConfig((prev) => ({
      ...prev,
      tiltStrengthDeg: saved.tiltStrengthDeg,
      mercuryMaterialMode: saved.mercuryMaterialMode,
      globalTuning: { ...prev.globalTuning, tilt3D: saved.globalTuning.tilt3D },
      auras: {
        ...prev.auras,
        mercury: {
          enabled: saved.auras.mercury.enabled,
          tiers: {
            1: cloneTierSettings(saved.auras.mercury.tiers[1]),
            2: cloneTierSettings(saved.auras.mercury.tiers[2]),
            3: cloneTierSettings(saved.auras.mercury.tiers[3]),
            4: cloneTierSettings(saved.auras.mercury.tiers[4]),
            5: cloneTierSettings(saved.auras.mercury.tiers[5]),
          },
        },
      },
    }));
    flashNotice(`Applied T${tier} Kanji Font → T1–T5 (Plate & Bevels kept separate)`);
  };

  const handleResetTier = () => {
    playSound('uiClick');
    const saved = resetSingleAuraTier(selectedAura, tier);
    setDraftConfig((prev) => ({
      ...prev,
      auras: {
        ...prev.auras,
        [selectedAura]: {
          ...prev.auras[selectedAura],
          tiers: {
            ...prev.auras[selectedAura].tiers,
            [tier]: cloneTierSettings(saved.auras[selectedAura].tiers[tier]),
          },
        },
      },
    }));
    flashNotice(`Reset ${activeDef.name} T${tier} to default`);
  };

  const handleResetSelectedAura = () => {
    playSound('uiClick');
    const saved = resetSingleAura(selectedAura);
    setDraftConfig((prev) => ({
      ...prev,
      auras: {
        ...prev.auras,
        [selectedAura]: {
          enabled: saved.auras[selectedAura].enabled,
          tiers: {
            1: cloneTierSettings(saved.auras[selectedAura].tiers[1]),
            2: cloneTierSettings(saved.auras[selectedAura].tiers[2]),
            3: cloneTierSettings(saved.auras[selectedAura].tiers[3]),
            4: cloneTierSettings(saved.auras[selectedAura].tiers[4]),
            5: cloneTierSettings(saved.auras[selectedAura].tiers[5]),
          },
        },
      },
    }));
    flashNotice(`Reset all ${activeDef.name} tiers to defaults`);
  };

  const handleSaveMixer = () => {
    playSound('uiClick');
    const saved = saveGlobalAuraConfig({
      ...savedConfig,
      tiltStrengthDeg: draftConfig.tiltStrengthDeg,
      mercuryMaterialMode: draftConfig.mercuryMaterialMode,
      globalTuning: draftConfig.globalTuning,
    });
    setDraftConfig((prev) => ({
      ...prev,
      tiltStrengthDeg: saved.tiltStrengthDeg,
      mercuryMaterialMode: saved.mercuryMaterialMode,
      globalTuning: { ...saved.globalTuning },
    }));
    flashNotice('Saved Global Mixer & Tilt Strength across all profiles');
  };

  const handleResetMixer = () => {
    playSound('uiClick');
    const saved = saveGlobalAuraConfig({
      ...resetGlobalMixerTuning(),
      tiltStrengthDeg: 10,
    });
    setDraftConfig((prev) => ({
      ...prev,
      tiltStrengthDeg: saved.tiltStrengthDeg,
      globalTuning: { ...saved.globalTuning },
    }));
    flashNotice('Reset Global Mixer & Tilt Strength to defaults');
  };

  const handleSaveEverything = () => {
    playSound('uiClick');
    const saved = saveGlobalAuraConfig(draftConfig);
    setDraftConfig(cloneGlobalAuraConfig(saved));
    flashNotice('Saved ALL 14 Auras + Global Mixer across all profiles');
  };

  const handleResetEverything = () => {
    playSound('uiClick');
    const saved = resetEntireGlobalAuraConfig();
    setDraftConfig(cloneGlobalAuraConfig(saved));
    flashNotice('Reset ALL 14 Auras & Global Mixer to defaults');
  };

  const otherAuras = useMemo(
    () => CONDENSED_ESSENCE_ORDER.filter((id) => id !== selectedAura),
    [selectedAura]
  );
  const activeOtherCount = getActiveEssences(extraTiers).filter(
    (x) => x.id !== selectedAura
  ).length;

  const panelCls = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#08080b] border-white/[0.09] text-white';

  return (
    <div className="space-y-4 pb-28" data-testid="global-aura-studio">
      {/* Header Banner */}
      <div
        className={`rounded-[10px] border p-3.5 flex flex-wrap items-center justify-between gap-3 ${panelCls}`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg border flex items-center justify-center"
            style={{
              backgroundColor: `${activeTierDraft.hex}22`,
              borderColor: `${activeTierDraft.hex}66`,
              color: activeTierDraft.hex,
            }}
          >
            <Sun className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight">
                Global Aura &amp; Flare Studio (All 14 Auras)
              </h3>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] font-mono uppercase tracking-[0.14em] text-emerald-200">
                Admin Editor
              </span>
              {totalDirtyCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-[9px] font-mono uppercase tracking-[0.12em] text-amber-200">
                  {totalDirtyCount} Unsaved
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/12 border border-sky-400/30 text-[9px] font-mono uppercase tracking-[0.12em] text-sky-200">
                  All Synced
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#9aa5ba] mt-0.5">
              Customize every Aura card&apos;s color wheel tint, T1–T5 presets, optional VGPU flare rim &amp; Global Mixer. Saves locally across all profiles via{' '}
              <code className="text-[10px] text-[#cbd5e1]">{GLOBAL_AURA_CONFIG_KEY}</code>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="global-aura-apply-toggle"
            aria-pressed={draftConfig.applyGlobally}
            onClick={() => {
              playSound('uiClick');
              const saved = setGlobalAuraApplyEnabled(!savedConfig.applyGlobally);
              setDraftConfig((prev) => ({ ...prev, applyGlobally: saved.applyGlobally }));
              flashNotice(
                saved.applyGlobally
                  ? 'Global Aura presets active across all profiles'
                  : 'Global Aura presets paused (using built-in defaults)'
              );
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${
              draftConfig.applyGlobally
                ? 'bg-emerald-500/18 border-emerald-400/50 text-emerald-100'
                : 'bg-white/[0.04] border-white/[0.12] text-[#a1a1aa]'
            }`}
          >
            <Globe className="w-3 h-3" />
            <span>Global Live: {draftConfig.applyGlobally ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            data-testid="studio-export-json-btn"
            onClick={handleExportJson}
            title="Export all 14 Aura presets, Kintsugi fractures & Global Mixer as JSON"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-medium text-[#cbd5e1] cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            data-testid="studio-import-json-btn"
            onClick={() => importInputRef.current?.click()}
            title="Import a saved GlobalAuraConfig JSON file"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-medium text-[#cbd5e1] cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            <span>Import JSON</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportJsonFile}
          />
          <button
            type="button"
            data-testid="global-aura-save-everything"
            onClick={handleSaveEverything}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/22 hover:bg-emerald-500/32 border border-emerald-400/55 text-[11px] font-semibold text-emerald-100 cursor-pointer"
          >
            <Save className="w-3 h-3" />
            <span>Save Everything</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('uiClick');
              setAutoCycle((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-medium text-white cursor-pointer"
          >
            {autoCycle ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{autoCycle ? 'Stop Cycle' : 'Auto T1→T5'}</span>
          </button>
        </div>
      </div>

      {/* Save Toast */}
      {saveNotice && (
        <div
          data-testid="global-aura-save-notice"
          className="rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-2 text-xs font-mono text-emerald-200 flex items-center gap-2"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* ALL 14 AURAS SELECTOR BAR */}
      <div className={`rounded-[12px] border p-3 ${panelCls}`}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
            Select Aura to Edit ({CONDENSED_ESSENCE_ORDER.length} Total)
          </span>
          <span className="text-[10px] font-mono text-[#7c869b]">
            Rank {activeDef.rank} · {activeDef.name} {activeDef.jpName}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CONDENSED_ESSENCE_ORDER.map((id) => {
            const def = CONDENSED_ESSENCES[id];
            const aDraft = draftConfig.auras[id];
            const isSel = selectedAura === id;
            const isDirty = !perAuraConfigEqual(aDraft, savedConfig.auras[id]);
            const dotColor = aDraft.tiers[tier].hex;
            return (
              <button
                key={id}
                type="button"
                data-testid={`studio-select-aura-${id}`}
                onClick={() => {
                  playSound('uiClick');
                  setSelectedAura(id);
                  if (id !== 'kotodama') {
                    setAetherEditOverlay(false);
                  }
                  if (id !== 'eclipse') {
                    setKintsugiEditOverlay(false);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-mono cursor-pointer transition-colors ${
                  isSel
                    ? 'bg-white/[0.14] text-white font-semibold'
                    : 'bg-[#040406] text-[#a9b3c6] border-white/[0.09] hover:border-white/[0.22] hover:text-white'
                } ${!aDraft.enabled ? 'opacity-55' : ''}`}
                style={isSel ? { borderColor: dotColor } : undefined}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                  style={{ backgroundColor: dotColor }}
                />
                <span>{def.name}</span>
                {!aDraft.enabled && <span className="text-[9px] text-rose-300">OFF</span>}
                {isDirty && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Unsaved changes" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Viewport-Aware Split Workspace: Pinned Live Hero Card (left) + Scrollable Inspector (right) */}
      <div
        data-testid="studio-editor-workspace"
        className="grid grid-cols-1 lg:grid-cols-[minmax(340px,430px)_minmax(0,1fr)] gap-4 items-start"
      >
        {/* LEFT: Pinned Live Hero Card & Tier Controls (stays visible throughout all slider edits!) */}
        <div
          data-testid="studio-hero-sticky-pane"
          className="sticky top-2 lg:top-3 z-30 lg:self-start space-y-2.5"
        >
          <div className={`rounded-[12px] border p-3.5 sm:p-4 ${panelCls} shadow-xl shadow-black/40`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#9aa5ba] min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: activeTierDraft.hex }}
                />
                <span className="font-semibold text-white truncate">
                  {activeDef.name} · T{tier} ({EVOLUTION_TIERS[tier]?.name ?? 'Apex'})
                </span>
                {activeOtherCount > 0 && (
                  <span className="text-sky-300 shrink-0">+{activeOtherCount}</span>
                )}
              </div>

              <div className="flex items-center gap-1">
                {KANJI_SAMPLES.map((k, idx) => (
                  <button
                    key={k.char}
                    type="button"
                    onClick={() => {
                      setSampleIdx(idx);
                      setCustomChar('');
                    }}
                    className={`w-6 h-6 rounded-md text-xs font-serif border cursor-pointer ${
                      !customChar && sampleIdx === idx
                        ? 'bg-white text-black border-white font-bold'
                        : 'bg-white/[0.04] text-[#cbd5e1] border-white/[0.12] hover:bg-white/[0.1]'
                    }`}
                    lang="ja"
                  >
                    {k.char}
                  </button>
                ))}
                <input
                  type="text"
                  maxLength={1}
                  value={customChar}
                  onChange={(e) => setCustomChar(e.target.value)}
                  placeholder="字"
                  aria-label="Custom kanji"
                  className="w-7 h-6 text-center rounded-md bg-[#040406] border border-white/[0.15] text-xs font-serif text-white placeholder:text-[#52525b] outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  data-testid="studio-narrow-preview-toggle"
                  onClick={() => setCompactNarrowPreview((v) => !v)}
                  className="lg:hidden px-2 py-0.5 rounded border border-white/[0.15] bg-white/[0.05] text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
                >
                  {compactNarrowPreview ? 'Full' : 'Compact'}
                </button>
              </div>
            </div>

            {/* Mercury Before / After A/B Comparison Bar */}
            {isMercuryVisibleInPreview && !compactNarrowPreview && (
              <div className="mb-2.5 p-2 rounded-lg bg-[#040406] border border-white/[0.1] flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#94a3b8]">
                  Mercury
                </span>
                <div
                  className="inline-flex rounded-md border border-white/[0.14] bg-black p-0.5"
                  role="group"
                  aria-label="Mercury shader before and after comparison"
                >
                  <button
                    type="button"
                    data-testid="mercury-mode-legacy"
                    onClick={() => setMercuryMode('legacy_overlay')}
                    className={`px-2 py-0.5 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                      draftConfig.mercuryMaterialMode === 'legacy_overlay'
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40 font-semibold'
                        : 'text-[#8994a9] hover:text-white border border-transparent'
                    }`}
                  >
                    Before
                  </button>
                  <button
                    type="button"
                    data-testid="mercury-mode-anodized"
                    onClick={() => setMercuryMode('anodized')}
                    className={`px-2 py-0.5 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                      draftConfig.mercuryMaterialMode === 'anodized'
                        ? 'bg-sky-400/20 text-sky-100 border border-sky-400/45 font-semibold'
                        : 'text-[#8994a9] hover:text-white border border-transparent'
                    }`}
                  >
                    Anodized
                  </button>
                  <button
                    type="button"
                    data-testid="mercury-mode-bevel"
                    onClick={() => setMercuryMode('bevel_only')}
                    className={`px-2 py-0.5 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                      draftConfig.mercuryMaterialMode === 'bevel_only'
                        ? 'bg-slate-200/20 text-white border border-slate-300/50 font-semibold'
                        : 'text-[#8994a9] hover:text-white border border-transparent'
                    }`}
                  >
                    Bevel Only
                  </button>
                </div>
              </div>
            )}

            {/* Quick Aether Shape Edit Bar */}
            {isAether && !compactNarrowPreview && (
              <div className="mb-2.5 p-2 rounded-lg bg-[#040406] border border-sky-400/20 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[9.5px] font-mono uppercase tracking-[0.12em] text-sky-300">
                  Aether · Optical Crystal
                </span>
                <button
                  type="button"
                  data-testid="aether-quick-edit-shapes-btn"
                  onClick={() => {
                    playSound('uiClick');
                    const turningOn = !aetherEditOverlay;
                    setAetherEditOverlay(turningOn);
                    if (turningOn) {
                      setInspectorTab('aura');
                      setAetherSubTab('shapes');
                    }
                  }}
                  className={`px-2 py-0.5 rounded-md border text-[9.5px] font-mono cursor-pointer transition-colors ${
                    aetherEditOverlay
                      ? 'bg-sky-500/25 border-sky-400/60 text-sky-100 font-semibold'
                      : 'bg-white/[0.05] border-white/[0.15] text-sky-200 hover:bg-sky-400/15'
                  }`}
                >
                  {aetherEditOverlay
                    ? `Editing Shapes (${activeAetherShards.length}) · Done`
                    : `Edit Shapes (${activeAetherShards.length})`}
                </button>
              </div>
            )}

            {/* Quick Eclipse Variant Switcher */}
            {isEclipse && !compactNarrowPreview && (
              <div className="mb-2.5 p-2 rounded-lg bg-[#040406] border border-amber-400/25 flex flex-wrap items-center justify-between gap-1.5">
                <div
                  className="inline-flex rounded-md border border-white/[0.14] bg-black p-0.5"
                  role="group"
                  aria-label="Eclipse visual variant switcher"
                >
                  <button
                    type="button"
                    data-testid="eclipse-variant-classic"
                    onClick={() => setEclipseVariant('classic')}
                    className={`px-2 py-0.5 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                      !isKintsugiSelected
                        ? 'bg-white/15 text-white border border-white/30 font-semibold'
                        : 'text-[#8994a9] hover:text-white border border-transparent'
                    }`}
                  >
                    Original
                  </button>
                  <button
                    type="button"
                    data-testid="eclipse-variant-kintsugi"
                    onClick={() => setEclipseVariant('kintsugi')}
                    className={`px-2 py-0.5 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                      isKintsugiSelected
                        ? 'bg-amber-400/25 text-amber-100 border border-amber-400/55 font-semibold'
                        : 'text-[#8994a9] hover:text-amber-200 border border-transparent'
                    }`}
                  >
                    Kintsugi Gold
                  </button>
                </div>
                {isKintsugiSelected && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="kintsugi-quick-save-variant-btn"
                      onClick={() => {
                        playSound('uiClick');
                        const saved = saveEclipseVisualVariant(draftConfig.eclipseVisualVariant);
                        setDraftConfig((prev) => ({
                          ...prev,
                          eclipseVisualVariant: saved.eclipseVisualVariant,
                        }));
                        flashNotice(
                          `Set global Eclipse variant to ${saved.eclipseVisualVariant === 'kintsugi' ? 'Kintsugi (Reflective Gold)' : 'Original Eclipse'}`
                        );
                      }}
                      className="px-2 py-0.5 rounded-md border border-emerald-400/40 bg-emerald-500/14 hover:bg-emerald-500/24 text-[9.5px] font-mono text-emerald-100 cursor-pointer"
                    >
                      Use Globally
                    </button>
                    <button
                      type="button"
                      data-testid="kintsugi-quick-edit-paths-btn"
                      onClick={() => {
                        playSound('uiClick');
                        const turningOn = !kintsugiEditOverlay;
                        setKintsugiEditOverlay(turningOn);
                        if (turningOn) {
                          setInspectorTab('aura');
                          setEclipseSubTab('fractures');
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md border text-[9.5px] font-mono cursor-pointer transition-colors ${
                        kintsugiEditOverlay
                          ? 'bg-amber-400/25 border-amber-400/65 text-amber-100 font-semibold'
                          : 'bg-white/[0.05] border-white/[0.15] text-amber-200 hover:bg-amber-400/15'
                      }`}
                    >
                      {kintsugiEditOverlay
                        ? `Fractures (${activeKintsugiPaths.length}) · Done`
                        : `Edit Fractures`}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Live Hero Stage (sized cleanly so full card + flare + tier controls stay 100% in viewport) */}
            <div
              data-testid="studio-hero-card-stage"
              className={`flex items-center justify-center rounded-[10px] bg-black border border-white/[0.06] overflow-visible ${
                compactNarrowPreview ? 'py-3 px-4' : 'py-5 lg:py-8 px-6'
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <StudioPreviewCard
                  char={activeChar}
                  meaning={sample.meaning}
                  reading={sample.reading}
                  width={compactNarrowPreview ? 156 : 248}
                  height={compactNarrowPreview ? 206 : 328}
                  borderRadius={compactNarrowPreview ? 11 : 14}
                  selectedAura={selectedAura}
                  tier={tier}
                  extraTiers={extraTiers}
                  draftConfig={draftConfig}
                  disableTilt={(isAether && aetherEditOverlay) || (isKintsugiSelected && kintsugiEditOverlay)}
                  overlay={
                    isAether && aetherEditOverlay ? (
                      <AetherShapeOverlay
                        width={compactNarrowPreview ? 156 : 248}
                        height={compactNarrowPreview ? 206 : 328}
                        shards={activeAetherShards}
                        selectedIdx={Math.max(0, Math.min(activeAetherShards.length - 1, selectedShardIdx))}
                        onSelect={setSelectedShardIdx}
                        onChangeShards={(next) => updateAetherShards(next)}
                        editTarget={aetherSubTab === 'flares' ? 'flares' : 'shapes'}
                        flares={activeAetherFlares}
                        selectedFlareIdx={Math.max(0, Math.min(activeAetherFlares.length - 1, selectedFlareIdx))}
                        onSelectFlare={setSelectedFlareIdx}
                        onChangeFlares={updateAetherFlares}
                      />
                    ) : isKintsugiSelected && kintsugiEditOverlay ? (
                      <KintsugiPathOverlay
                        width={compactNarrowPreview ? 156 : 248}
                        height={compactNarrowPreview ? 206 : 328}
                        paths={activeKintsugiPaths}
                        selectedIdx={Math.max(0, Math.min(activeKintsugiPaths.length - 1, selectedCrackIdx))}
                        weldAndSnap={kintsugiWeldSnap}
                        onSelect={setSelectedCrackIdx}
                        onChangePaths={(next) => updateKintsugiPaths(next)}
                      />
                    ) : undefined
                  }
                />
                <div className="text-center">
                  <div
                    className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold"
                    style={{ color: isKintsugiSelected ? activeKintsugiParams.tintHex : activeTierDraft.hex }}
                  >
                    {isKintsugiSelected
                      ? `Kintsugi · ${activeKintsugiPatternMeta.shortLabel} · T${tier}`
                      : `${activeDef.name} ${activeDef.jpName} · T${tier} ${EVOLUTION_TIERS[tier]?.name}`}
                  </div>
                  {!compactNarrowPreview && (
                    <div className="text-[10px] text-[#9aa5ba]">
                      {isAether && aetherEditOverlay
                        ? aetherSubTab === 'flares'
                          ? 'Click card to place starflare or drag handles'
                          : 'Drag numbered vertices or diamond flare to edit'
                        : isKintsugiSelected && kintsugiEditOverlay
                          ? 'Drag junctions or knees to sculpt porcelain shards'
                          : 'Live pinned preview · hover to inspect 3D tilt'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Tier Selector directly pinned beneath the Hero Card */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                Tier
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {AURA_TIER_KEYS.map((lv) => {
                  const tDraft = activeAuraDraft.tiers[lv];
                  const tDirty = !auraTierSettingsEqual(
                    tDraft,
                    savedConfig.auras[selectedAura].tiers[lv]
                  );
                  return (
                    <button
                      key={lv}
                      type="button"
                      data-testid={`studio-tier-btn-${lv}`}
                      onClick={() => {
                        playSound('uiClick');
                        setTier(lv);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-mono cursor-pointer transition-colors ${
                        tier === lv
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-white/[0.04] text-[#cbd5e1] border-white/[0.12] hover:bg-white/[0.09]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full border border-black/30"
                        style={{ backgroundColor: tDraft.hex }}
                      />
                      <span>T{lv}</span>
                      {tDirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Independently Scrollable Tabbed Inspector starting at exact same top edge */}
        <div
          data-testid="studio-inspector-pane"
          className="space-y-4 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1.5"
        >
          <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1.5 p-1 rounded-[10px] bg-[#040406]/95 backdrop-blur border border-white/[0.1]">
            <button
              type="button"
              data-testid="studio-inspector-aura-tab"
              onClick={() => {
                playSound('uiClick');
                setInspectorTab('aura');
              }}
              className={`flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                inspectorTab === 'aura'
                  ? 'bg-white/[0.14] text-white'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="truncate">
                {activeDef.name} (T{tier})
              </span>
              {isTierDirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
            </button>
            <button
              type="button"
              data-testid="studio-inspector-superimposer-tab"
              onClick={() => {
                playSound('uiClick');
                setInspectorTab('superimposer');
                setAetherEditOverlay(false);
                setKintsugiEditOverlay(false);
              }}
              className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                inspectorTab === 'superimposer'
                  ? 'bg-sky-500/20 text-sky-100 border border-sky-400/35'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Superimposer</span>
              {isLayerOrderDirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
            </button>
            <button
              type="button"
              data-testid="studio-inspector-mixer-tab"
              onClick={() => {
                playSound('uiClick');
                setInspectorTab('mixer');
                setAetherEditOverlay(false);
                setKintsugiEditOverlay(false);
              }}
              className={`flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                inspectorTab === 'mixer'
                  ? 'bg-white/[0.14] text-white'
                  : 'text-[#8994a9] hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Global Mixer</span>
              {isMixerDirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
            </button>
          </div>

          {inspectorTab === 'superimposer' ? (
            <div
              data-testid="aura-superimposer-panel"
              className={`rounded-[12px] border p-4 space-y-3.5 ${panelCls}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-sky-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" /> Aura Superimposer · Visual Layer Hierarchy
                  </div>
                  <p className="text-[11px] text-[#9aa5ba] mt-0.5">
                    Top rows render <strong className="text-white">in front</strong>; bottom rows render <strong className="text-white">behind</strong>. Reordering updates the live composite &amp; refraction inputs immediately.
                  </p>
                </div>
                <span
                  data-testid="superimposer-dirty-status"
                  className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                    isLayerOrderDirty
                      ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                      : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                  }`}
                >
                  {isLayerOrderDirty ? 'Unsaved Order' : 'Order Saved'}
                </span>
              </div>

              {/* Quick Stack Presets + Filter */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-[#040406] border border-white/[0.08]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="superimposer-load-reference-mix"
                    onClick={handleApplyReferenceStack}
                    className="px-2.5 py-1 rounded-md border border-sky-400/35 bg-sky-500/12 hover:bg-sky-500/22 text-[10px] font-mono text-sky-100 cursor-pointer"
                  >
                    Load 6-Aura Reference Mix
                  </button>
                  {activeOtherCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playSound('uiClick');
                        setExtraTiers(createEmptyTierMap());
                      }}
                      className="px-2 py-1 rounded-md border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-[10px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
                    >
                      Clear Stack
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="superimposer-filter-active"
                  onClick={() => setSuperimposerActiveOnly((v) => !v)}
                  className={`px-2 py-1 rounded-md border text-[10px] font-mono cursor-pointer ${
                    superimposerActiveOnly
                      ? 'bg-white/15 border-white/35 text-white'
                      : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                  }`}
                >
                  {superimposerActiveOnly ? 'Showing Active Stack' : 'Showing All 14'}
                </button>
              </div>

              {/* Explicit Front -> Back Header */}
              <div className="flex items-center justify-between px-2 text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#7c869b]">
                <span>▲ Front (Topmost Overlay)</span>
                <span>Preview Tier · Reorder</span>
              </div>

              {/* Reorderable Layer List (Front at Top -> Back at Bottom) */}
              <div className="space-y-1.5" data-testid="superimposer-layer-list">
                {frontToBackOrder
                  .filter((id) => {
                    if (!superimposerActiveOnly) return true;
                    return id === selectedAura || (extraTiers[id] ?? 0) > 0;
                  })
                  .map((id) => {
                    const def = CONDENSED_ESSENCES[id];
                    const isEditing = id === selectedAura;
                    const effectiveLv = isEditing ? tier : (extraTiers[id] ?? 0);
                    const isActiveInStack = effectiveLv > 0;
                    const backToFrontIdx = normalizedDraftOrder.indexOf(id);
                    const isFrontmost = backToFrontIdx === normalizedDraftOrder.length - 1;
                    const isBackmost = backToFrontIdx === 0;
                    const dotHex =
                      draftConfig.auras[id].tiers[Math.max(1, effectiveLv) as AuraTierKey].hex;
                    const isEnabled = draftConfig.auras[id].enabled;

                    return (
                      <div
                        key={id}
                        draggable
                        data-testid={`superimposer-row-${id}`}
                        data-layer-rank={backToFrontIdx}
                        onDragStart={() => setDraggedLayerId(id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedLayerId) {
                            reorderDraftLayerToTarget(draggedLayerId, id);
                            setDraggedLayerId(null);
                          }
                        }}
                        onDragEnd={() => setDraggedLayerId(null)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                          isEditing
                            ? 'bg-sky-500/12 border-sky-400/45'
                            : isActiveInStack
                              ? 'bg-white/[0.06] border-white/[0.16]'
                              : 'bg-[#040406] border-white/[0.07] opacity-65 hover:opacity-95'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <GripVertical className="w-3.5 h-3.5 text-[#64748b] shrink-0 cursor-grab" />
                          <span className="text-[10px] font-mono text-[#64748b] w-5 text-right shrink-0">
                            #{backToFrontIdx + 1}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: dotHex }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              playSound('uiClick');
                              setSelectedAura(id);
                            }}
                            className="text-left min-w-0 cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-white truncate">
                                {def.name}
                              </span>
                              <span className="text-[10px] font-serif text-[#8994a9]">
                                {def.jpName}
                              </span>
                              {isEditing && (
                                <span className="px-1.5 py-0.2 rounded bg-sky-500/25 border border-sky-400/45 text-[9px] font-mono text-sky-100">
                                  Editing
                                </span>
                              )}
                              {!isEnabled && (
                                <span className="px-1 rounded bg-rose-500/20 text-[9px] font-mono text-rose-200">
                                  Hidden
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {/* Preview Tier Cycle Toggle */}
                          {isEditing ? (
                            <span
                              className="px-2 py-0.5 rounded border border-white/25 bg-white/10 text-[10px] font-mono font-bold text-white"
                              title="Currently edited Aura tier"
                            >
                              T{tier}
                            </span>
                          ) : (
                            <button
                              type="button"
                              data-testid={`superimposer-tier-${id}`}
                              onClick={() => {
                                playSound('uiClick');
                                setExtraTiers((prev) => ({
                                  ...prev,
                                  [id]: (prev[id] >= 5 ? 0 : prev[id] + 1) as EvolutionTier,
                                }));
                              }}
                              title="Click to cycle preview tier (T0–T5)"
                              className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer transition-colors ${
                                effectiveLv > 0
                                  ? 'bg-white/[0.12] border-white/30 text-white font-bold'
                                  : 'bg-black border-white/[0.1] text-[#64748b] hover:text-white'
                              }`}
                            >
                              {effectiveLv > 0 ? `T${effectiveLv}` : 'off'}
                            </button>
                          )}

                          {/* Bring to Front / Move Forward / Move Backward / Send to Back */}
                          <button
                            type="button"
                            disabled={isFrontmost}
                            data-testid={`superimposer-front-${id}`}
                            title="Bring to Front"
                            onClick={() => reorderDraftLayer(id, 'front')}
                            className="p-1 rounded border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.12] disabled:opacity-25 text-[#cbd5e1] cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowUpToLine className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isFrontmost}
                            data-testid={`superimposer-up-${id}`}
                            title="Move Forward"
                            onClick={() => reorderDraftLayer(id, 'forward')}
                            className="p-1 rounded border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.12] disabled:opacity-25 text-[#cbd5e1] cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isBackmost}
                            data-testid={`superimposer-down-${id}`}
                            title="Move Backward"
                            onClick={() => reorderDraftLayer(id, 'backward')}
                            className="p-1 rounded border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.12] disabled:opacity-25 text-[#cbd5e1] cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isBackmost}
                            data-testid={`superimposer-back-${id}`}
                            title="Send to Back"
                            onClick={() => reorderDraftLayer(id, 'back')}
                            className="p-1 rounded border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.12] disabled:opacity-25 text-[#cbd5e1] cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowDownToLine className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="flex items-center justify-between px-2 text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#7c869b]">
                <span>▼ Back (Base Layer)</span>
                <span>Kanji always stays legible above surface layers</span>
              </div>

              {/* Explicit Save Order / Reset Default Order Controls */}
              <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="superimposer-save-order-btn"
                  onClick={handleSaveLayerOrder}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-emerald-500/22 hover:bg-emerald-500/32 border border-emerald-400/55 text-xs font-semibold text-emerald-100 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Order Globally</span>
                </button>
                <button
                  type="button"
                  data-testid="superimposer-reset-order-btn"
                  onClick={handleResetLayerOrder}
                  disabled={auraLayerOrderEqual(draftConfig.layerOrder, DEFAULT_AURA_LAYER_ORDER)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-40 text-xs text-[#cbd5e1] cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Default</span>
                </button>
              </div>
            </div>
          ) : inspectorTab === 'aura' ? (
            <>
              {/* Color Wheel Card */}
              <div className={`rounded-[12px] border p-4 space-y-3 ${panelCls}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                    {activeDef.name} · T{tier} Color Wheel
                  </span>
                  <button
                    type="button"
                    data-testid="studio-aura-enabled-toggle"
                    onClick={handleToggleAuraEnabled}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                      activeAuraDraft.enabled
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    }`}
                  >
                    {activeAuraDraft.enabled ? (
                      <Eye className="w-3 h-3" />
                    ) : (
                      <EyeOff className="w-3 h-3" />
                    )}
                    <span>{activeAuraDraft.enabled ? 'Visible' : 'Hidden'}</span>
                  </button>
                </div>

                <SolarisColorWheel
                  hex={activeTierDraft.hex}
                  onChange={(nextHex) =>
                    updateActiveTier({
                      hex: nextHex,
                      // Auto-nudge tint strength above 0 on non-Solaris Auras when user picks a color!
                      ...(!isSolaris && activeTierDraft.colorTintStrength < 0.05
                        ? { colorTintStrength: 0.75 }
                        : {}),
                    })
                  }
                />

                {!isSolaris && (
                  <FluxVolumeSlider
                    label="Color Tint Strength"
                    value={Math.round(activeTierDraft.colorTintStrength * 100)}
                    min={0}
                    max={100}
                    step={5}
                    size="xs"
                    showScale={false}
                    formatValue={(v) => (v === 0 ? 'Original' : `${v}%`)}
                    onChange={(v) => updateActiveTier({ colorTintStrength: v / 100 })}
                  />
                )}
              </div>

              {/* Per-Tier Optical Sliders & Saver */}
              <div className={`rounded-[12px] border p-4 space-y-3 ${panelCls}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9] flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-amber-300" /> {activeDef.name} · T{tier} Sliders
                  </span>
                  <span
                    className={`text-[10px] font-mono ${
                      isTierDirty ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {isTierDirty ? 'Unsaved changes' : 'Saved globally'}
                  </span>
                </div>

                {isSingularity ? (
                  <div className="space-y-3" data-testid="singularity-custom-sliders">
                    <FluxVolumeSlider
                      label={`T${tier} · Disk Brightness`}
                      value={Math.round(activeTierDraft.intensity * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateActiveTier({ intensity: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · HDR Bloom & Glow`}
                      value={Math.round(activeTierDraft.spread * 100)}
                      min={0}
                      max={200}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateActiveTier({ spread: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Accretion Swirl Speed`}
                      value={Math.round(activeTierDraft.speed * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => (v === 0 ? 'Paused' : `${(v / 100).toFixed(2)}×`)}
                      onChange={(v) => updateActiveTier({ speed: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Disk Plasma Density`}
                      value={Math.round(activeSingularityParams.density * 100)}
                      min={20}
                      max={250}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateSingularityParams({ density: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Disk Turbulence`}
                      value={Math.round(activeSingularityParams.turbulence * 100)}
                      min={0}
                      max={200}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateSingularityParams({ turbulence: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Doppler Beaming`}
                      value={Math.round(activeSingularityParams.doppler * 100)}
                      min={0}
                      max={200}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateSingularityParams({ doppler: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Lensed Starfield`}
                      value={Math.round(activeSingularityParams.starBrightness * 100)}
                      min={0}
                      max={250}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => (v === 0 ? 'Void' : `${v}%`)}
                      onChange={(v) => updateSingularityParams({ starBrightness: v / 100 })}
                    />

                    <div className="pt-2 border-t border-white/[0.08] space-y-3">
                      <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c869b]">
                        Geodesic Camera Framing (Live GPU Re-Bake)
                      </div>
                      <FluxVolumeSlider
                        label={`T${tier} · Disk Tilt (Roll)`}
                        value={Math.round(activeSingularityParams.cameraRollDeg)}
                        min={-45}
                        max={45}
                        step={1}
                        size="xs"
                        showScale={false}
                        formatValue={(v) => `${v > 0 ? '+' : ''}${v}°`}
                        onChange={(v) => updateSingularityParams({ cameraRollDeg: v })}
                      />
                      <FluxVolumeSlider
                        label={`T${tier} · Camera Elevation`}
                        value={Math.round(activeSingularityParams.cameraPitchDeg)}
                        min={2}
                        max={35}
                        step={1}
                        size="xs"
                        showScale={false}
                        formatValue={(v) => `${v}°`}
                        onChange={(v) => updateSingularityParams({ cameraPitchDeg: v })}
                      />
                      <FluxVolumeSlider
                        label={`T${tier} · Black Hole Zoom`}
                        value={Math.round(activeSingularityParams.cameraZoom * 100)}
                        min={60}
                        max={150}
                        step={2}
                        size="xs"
                        showScale={false}
                        formatValue={(v) => `${v}%`}
                        onChange={(v) => updateSingularityParams({ cameraZoom: v / 100 })}
                      />
                    </div>
                  </div>
                ) : isMercury ? (
                  <div className="space-y-3" data-testid="mercury-custom-sliders">
                    {/* Before / After / Bevel-Only Shader Mode Toggle */}
                    <div className="p-2 rounded-lg bg-[#040406] border border-white/[0.09] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-sky-300">
                          Shader Mode (A/B/C)
                        </span>
                        <span className="text-[9px] font-mono text-[#7c869b]">
                          {draftConfig.mercuryMaterialMode === 'legacy_overlay'
                            ? 'Screen Silver Wash'
                            : draftConfig.mercuryMaterialMode === 'bevel_only'
                              ? 'Frame Bevel Only'
                              : 'Anodized Material Modifier'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => setMercuryMode('legacy_overlay')}
                          className={`px-1.5 py-1.5 rounded-md border text-[9.5px] font-mono cursor-pointer transition-colors ${
                            draftConfig.mercuryMaterialMode === 'legacy_overlay'
                              ? 'bg-amber-400/20 border-amber-400/45 text-amber-100 font-semibold'
                              : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                          }`}
                        >
                          Before
                        </button>
                        <button
                          type="button"
                          onClick={() => setMercuryMode('anodized')}
                          className={`px-1.5 py-1.5 rounded-md border text-[9.5px] font-mono cursor-pointer transition-colors ${
                            draftConfig.mercuryMaterialMode === 'anodized'
                              ? 'bg-sky-400/20 border-sky-400/45 text-sky-100 font-semibold'
                              : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                          }`}
                        >
                          Anodized
                        </button>
                        <button
                          type="button"
                          onClick={() => setMercuryMode('bevel_only')}
                          className={`px-1.5 py-1.5 rounded-md border text-[9.5px] font-mono cursor-pointer transition-colors ${
                            draftConfig.mercuryMaterialMode === 'bevel_only'
                              ? 'bg-slate-200/20 border-slate-300/55 text-white font-semibold'
                              : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                          }`}
                        >
                          Bevel Only
                        </button>
                      </div>
                    </div>

                    {/* Separate Editor Tabs: Plate & Bevel vs Kanji Font (per-tier T1-T5) */}
                    <div
                      className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#040406] border border-white/[0.1]"
                      role="tablist"
                      aria-label="Mercury editor target"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mercurySubTab === 'bevel'}
                        data-testid="mercury-subtab-bevel"
                        onClick={() => {
                          playSound('uiClick');
                          setMercurySubTab('bevel');
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-[10px] font-mono cursor-pointer transition-colors ${
                          mercurySubTab === 'bevel'
                            ? 'bg-white text-black font-bold'
                            : 'text-[#9aa5ba] hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        Plate &amp; Bevel (T{tier})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mercurySubTab === 'font'}
                        data-testid="mercury-subtab-font"
                        onClick={() => {
                          playSound('uiClick');
                          setMercurySubTab('font');
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-[10px] font-mono cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                          mercurySubTab === 'font'
                            ? 'bg-white text-black font-bold'
                            : 'text-[#9aa5ba] hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>Kanji Font (T{tier})</span>
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            activeMercuryFontParams.enabled ? 'bg-emerald-400' : 'bg-zinc-500'
                          }`}
                        />
                      </button>
                    </div>

                    {mercurySubTab === 'font' ? (
                      <div className="space-y-3" data-testid="mercury-font-sliders">
                        {/* Independent Metallic Kanji Font Toggle */}
                        <div className="flex items-center justify-between p-2 rounded-lg bg-[#040406] border border-white/[0.09]">
                          <div>
                            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-200">
                              T{tier} · Metallic Kanji Font
                            </div>
                            <div className="text-[9.5px] text-[#7c869b]">
                              Independent per-tier (T1–T5) metallic glyph finish
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              data-testid="mercury-pull-bevel-to-font-btn"
                              title={`Copy Mercury T${tier} Plate & Bevel settings into T${tier} Kanji Font`}
                              onClick={handleTransferBevelToFont}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 text-[10px] font-mono text-sky-100 cursor-pointer transition-colors"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Pull T{tier} Bevel</span>
                            </button>
                            <button
                              type="button"
                              data-testid="mercury-font-enabled-toggle"
                              onClick={() => {
                                playSound('uiClick');
                                updateMercuryFontParams({
                                  enabled: !activeMercuryFontParams.enabled,
                                });
                              }}
                              className={`px-2.5 py-1 rounded-md border text-[10px] font-mono cursor-pointer ${
                                activeMercuryFontParams.enabled
                                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100 font-semibold'
                                  : 'bg-black border-white/[0.12] text-[#8994a9]'
                              }`}
                            >
                              {activeMercuryFontParams.enabled ? 'ON' : 'OFF'}
                            </button>
                          </div>
                        </div>

                        {/* Kanji Font Shader Variant: Neon Metal vs Reflective Metal (React Bits) */}
                        <div className="p-2 rounded-lg bg-[#040406] border border-white/[0.09] space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-sky-300">
                              Font Shader Variant (T{tier})
                            </span>
                            <span className="text-[9px] font-mono text-[#7c869b]">
                              {(activeMercuryFontParams.fontEngine ?? 'neon_metal') === 'reflective_card'
                                ? 'React Bits ReflectiveCard SDF'
                                : 'Unified Studio Anodized Chrome'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              data-testid="mercury-font-engine-neon-metal"
                              onClick={() => {
                                playSound('uiClick');
                                updateMercuryFontParams({ fontEngine: 'neon_metal' });
                              }}
                              className={`px-2 py-1.5 rounded-md border text-[10px] font-mono cursor-pointer transition-colors ${
                                (activeMercuryFontParams.fontEngine ?? 'neon_metal') === 'neon_metal'
                                  ? 'bg-sky-400/20 border-sky-400/50 text-sky-100 font-semibold'
                                  : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                              }`}
                            >
                              Neon Metal
                            </button>
                            <button
                              type="button"
                              data-testid="mercury-font-engine-reflective-card"
                              onClick={() => {
                                playSound('uiClick');
                                updateMercuryFontParams({ fontEngine: 'reflective_card' });
                              }}
                              className={`px-2 py-1.5 rounded-md border text-[10px] font-mono cursor-pointer transition-colors ${
                                activeMercuryFontParams.fontEngine === 'reflective_card'
                                  ? 'bg-white/15 border-white/45 text-white font-semibold'
                                  : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                              }`}
                            >
                              Reflective Metal
                            </button>
                          </div>
                          {activeMercuryFontParams.fontEngine === 'reflective_card' && (
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                              <span className="text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#8994a9]">
                                React Bits Finish
                              </span>
                              <div className="grid grid-cols-2 gap-1 w-44">
                                <button
                                  type="button"
                                  data-testid="mercury-font-rc-theme-dark"
                                  onClick={() => {
                                    playSound('uiClick');
                                    updateMercuryFontParams({ reflectiveTheme: 'dark' });
                                  }}
                                  className={`px-2 py-1 rounded border text-[9.5px] font-mono cursor-pointer transition-colors ${
                                    (activeMercuryFontParams.reflectiveTheme ?? 'dark') === 'dark'
                                      ? 'bg-zinc-800 border-white/35 text-white font-semibold'
                                      : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                                  }`}
                                >
                                  Obsidian Dark
                                </button>
                                <button
                                  type="button"
                                  data-testid="mercury-font-rc-theme-light"
                                  onClick={() => {
                                    playSound('uiClick');
                                    updateMercuryFontParams({ reflectiveTheme: 'light' });
                                  }}
                                  className={`px-2 py-1 rounded border text-[9.5px] font-mono cursor-pointer transition-colors ${
                                    activeMercuryFontParams.reflectiveTheme === 'light'
                                      ? 'bg-slate-200/20 border-slate-200/50 text-white font-semibold'
                                      : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                                  }`}
                                >
                                  Platinum Light
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 1-Click Kanji Metal Presets */}
                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c869b] mb-1.5">
                            Kanji Metal Preset (T{tier})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {MERCURY_FONT_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`mercury-font-preset-${preset.id}`}
                                onClick={() => {
                                  playSound('uiClick');
                                  const keepEngine = preset.id !== 'reactbits';
                                  updateMercuryFontParams({
                                    ...preset.params,
                                    ...(keepEngine
                                      ? {
                                          fontEngine:
                                            activeMercuryFontParams.fontEngine ?? 'neon_metal',
                                          reflectiveTheme:
                                            activeMercuryFontParams.reflectiveTheme ?? 'dark',
                                        }
                                      : {}),
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-white/[0.1] hover:border-white/30 text-[10px] font-mono text-[#e2e8f0] cursor-pointer transition-colors"
                              >
                                <span
                                  className="w-2 h-2 rounded-full border border-white/25"
                                  style={{ backgroundColor: preset.swatch }}
                                />
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <FluxVolumeSlider
                          label={`T${tier} · Font Intensity`}
                          value={Math.round(activeMercuryFontParams.intensity * 100)}
                          min={0}
                          max={300}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v}%`}
                          onChange={(v) => updateMercuryFontParams({ intensity: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Metalness`}
                          value={Math.round(activeMercuryFontParams.metalness * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateMercuryFontParams({ metalness: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Roughness`}
                          value={Math.round(activeMercuryFontParams.roughness * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateMercuryFontParams({ roughness: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Blur`}
                          value={Math.round(activeMercuryFontParams.blurStrength)}
                          min={0}
                          max={40}
                          step={1}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v}px`}
                          onChange={(v) => updateMercuryFontParams({ blurStrength: v })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Grayscale`}
                          value={Math.round(activeMercuryFontParams.grayscale * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateMercuryFontParams({ grayscale: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Shine`}
                          value={Math.round(activeMercuryFontParams.shine * 100)}
                          min={0}
                          max={300}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateMercuryFontParams({ shine: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Glare`}
                          value={Math.round(activeMercuryFontParams.glare * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateMercuryFontParams({ glare: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Warp`}
                          value={Math.round(activeMercuryFontParams.warp * 100)}
                          min={0}
                          max={200}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateMercuryFontParams({ warp: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Warp Scale`}
                          value={Math.round(activeMercuryFontParams.warpScale * 100)}
                          min={20}
                          max={400}
                          step={10}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(1)}`}
                          onChange={(v) => updateMercuryFontParams({ warpScale: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Bevel (3D Emboss)`}
                          value={Math.round(activeMercuryFontParams.bevel * 10) / 10}
                          min={0}
                          max={16}
                          step={0.5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v.toFixed(1)}px`}
                          onChange={(v) => updateMercuryFontParams({ bevel: v })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Antialiasing`}
                          value={Math.round(activeMercuryFontParams.antialiasing * 100)}
                          min={50}
                          max={400}
                          step={10}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}×`}
                          onChange={(v) => updateMercuryFontParams({ antialiasing: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Drift Speed`}
                          value={Math.round(activeMercuryFontParams.speed * 100)}
                          min={0}
                          max={300}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => (v === 0 ? 'Paused' : `${(v / 100).toFixed(2)}×`)}
                          onChange={(v) => updateMercuryFontParams({ speed: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Font Shadow Depth`}
                          value={Math.round(activeMercuryFontParams.shadowDepth * 100)}
                          min={0}
                          max={200}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateMercuryFontParams({ shadowDepth: v / 100 })}
                        />

                        {/* Independent Kanji Font Tint Picker */}
                        <div className="pt-2 border-t border-white/[0.08] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9aa5ba]">
                              T{tier} · Font Metal Tint
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={activeMercuryFontParams.tintHex}
                                onChange={(e) =>
                                  updateMercuryFontParams({
                                    tintHex: e.target.value,
                                    tintStrength: Math.max(0.65, activeMercuryFontParams.tintStrength),
                                  })
                                }
                                aria-label="Kanji font metal tint"
                                className="w-6 h-5 rounded border border-white/20 bg-transparent cursor-pointer"
                              />
                              <span className="text-[10px] font-mono text-[#cbd5e1]">
                                {activeMercuryFontParams.tintHex}
                              </span>
                            </div>
                          </div>
                          <FluxVolumeSlider
                            label={`T${tier} · Font Tint Strength`}
                            value={Math.round(activeMercuryFontParams.tintStrength * 100)}
                            min={0}
                            max={100}
                            step={5}
                            size="xs"
                            showScale={false}
                            formatValue={(v) => (v === 0 ? 'Pure Silver' : `${v}%`)}
                            onChange={(v) => updateMercuryFontParams({ tintStrength: v / 100 })}
                          />
                          <FluxVolumeSlider
                            label={`T${tier} · Font Aura Blend`}
                            value={Math.round((activeMercuryFontParams.auraBlend ?? 0.75) * 100)}
                            min={0}
                            max={100}
                            step={5}
                            size="xs"
                            showScale={false}
                            formatValue={(v) => (v === 0 ? 'Pure Metal' : `${v}%`)}
                            onChange={(v) => updateMercuryFontParams({ auraBlend: v / 100 })}
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* 1-Click Transfer from Bevel -> Kanji Font for this exact tier */}
                        <button
                          type="button"
                          data-testid="mercury-transfer-bevel-to-font-btn"
                          onClick={handleTransferBevelToFont}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/22 text-[11px] font-mono text-sky-100 cursor-pointer transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy T{tier} Bevel → T{tier} Kanji Font</span>
                        </button>

                        {/* 1-Click Reflective Material Presets */}
                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c869b] mb-1.5">
                            Material Preset
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {MERCURY_MATERIAL_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`mercury-preset-${preset.id}`}
                                onClick={() => {
                                  playSound('uiClick');
                                  updateActiveTier({
                                    hex: preset.hex,
                                    colorTintStrength: preset.hex === '#ffffff' ? 0 : 0.65,
                                    mercury: { ...preset.params },
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-white/[0.1] hover:border-white/30 text-[10px] font-mono text-[#e2e8f0] cursor-pointer transition-colors"
                              >
                                <span
                                  className="w-2 h-2 rounded-full border border-white/25"
                                  style={{ backgroundColor: preset.hex }}
                                />
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <FluxVolumeSlider
                          label={`T${tier} · Plate Intensity`}
                      value={Math.round(activeTierDraft.intensity * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateActiveTier({ intensity: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Metalness`}
                      value={Math.round(activeMercuryParams.metalness * 100)}
                      min={0}
                      max={100}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateMercuryParams({ metalness: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Roughness`}
                      value={Math.round(activeMercuryParams.roughness * 100)}
                      min={0}
                      max={100}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateMercuryParams({ roughness: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Blur`}
                      value={Math.round(activeMercuryParams.blurStrength)}
                      min={0}
                      max={40}
                      step={1}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}px`}
                      onChange={(v) => updateMercuryParams({ blurStrength: v })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Grayscale`}
                      value={Math.round(activeMercuryParams.grayscale * 100)}
                      min={0}
                      max={100}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateMercuryParams({ grayscale: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Shine`}
                      value={Math.round(activeMercuryParams.shine * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateMercuryParams({ shine: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Glare`}
                      value={Math.round(activeMercuryParams.glare * 100)}
                      min={0}
                      max={100}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateMercuryParams({ glare: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Warp`}
                      value={Math.round(activeMercuryParams.warp * 100)}
                      min={0}
                      max={200}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateMercuryParams({ warp: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Warp Scale`}
                      value={Math.round(activeMercuryParams.warpScale * 100)}
                      min={20}
                      max={400}
                      step={10}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(1)}`}
                      onChange={(v) => updateMercuryParams({ warpScale: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Bevel`}
                      value={Math.round(activeMercuryParams.bevel * 10) / 10}
                      min={0}
                      max={16}
                      step={0.5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v.toFixed(1)}px`}
                      onChange={(v) => updateMercuryParams({ bevel: v })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Radius`}
                      value={Math.round(activeMercuryParams.radiusPx)}
                      min={0}
                      max={48}
                      step={1}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}px`}
                      onChange={(v) => updateMercuryParams({ radiusPx: v })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Antialiasing`}
                      value={Math.round(activeMercuryParams.antialiasing * 100)}
                      min={50}
                      max={400}
                      step={10}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}×`}
                      onChange={(v) => updateMercuryParams({ antialiasing: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Ambient Drift Speed`}
                      value={Math.round(activeTierDraft.speed * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => (v === 0 ? 'Paused' : `${(v / 100).toFixed(2)}×`)}
                      onChange={(v) => updateActiveTier({ speed: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Add VGPU Flare Rim`}
                      value={Math.round(activeTierDraft.rimIntensity * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => (v === 0 ? 'Off' : `${v}%`)}
                      onChange={(v) => updateActiveTier({ rimIntensity: v / 100 })}
                    />
                      </>
                    )}

                    {/* Shared Global Tilt Mirror (syncs with Global Mixer!) */}
                    <div className="pt-2 border-t border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-sky-300">
                          Global Tilt (All Auras)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playSound('uiClick');
                            updateMixer({ tilt3D: !draftConfig.globalTuning.tilt3D });
                          }}
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                            draftConfig.globalTuning.tilt3D
                              ? 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                              : 'bg-[#040406] border-white/[0.12] text-[#8994a9]'
                          }`}
                        >
                          Tilt: {draftConfig.globalTuning.tilt3D ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <FluxVolumeSlider
                        label="Tilt Strength"
                        value={Math.round(draftConfig.tiltStrengthDeg * 2) / 2}
                        min={0}
                        max={25}
                        step={0.5}
                        size="xs"
                        showScale={false}
                        formatValue={(v) => (v === 0 ? 'Flat (0°)' : `${v.toFixed(1)}°`)}
                        onChange={(v) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            tiltStrengthDeg: Math.max(0, Math.min(25, v)),
                          }))
                        }
                      />
                    </div>
                  </div>
                ) : isAether ? (
                  <div className="space-y-3" data-testid="aether-custom-sliders">
                    {/* Sub-tabs: Optics vs Shape Editor vs Starflares (per-tier T1-T5) */}
                    <div
                      className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#040406] border border-white/[0.1]"
                      role="tablist"
                      aria-label="Aether editor mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={aetherSubTab === 'optics'}
                        data-testid="aether-subtab-optics"
                        onClick={() => {
                          playSound('uiClick');
                          setAetherSubTab('optics');
                          setAetherEditOverlay(false);
                        }}
                        className={`px-2 py-1.5 rounded-md text-[10px] font-mono cursor-pointer transition-colors ${
                          aetherSubTab === 'optics'
                            ? 'bg-white text-black font-bold'
                            : 'text-[#9aa5ba] hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        Optics (T{tier})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={aetherSubTab === 'shapes'}
                        data-testid="aether-subtab-shapes"
                        onClick={() => {
                          playSound('uiClick');
                          setAetherSubTab('shapes');
                          setAetherEditOverlay(true);
                        }}
                        className={`px-2 py-1.5 rounded-md text-[10px] font-mono cursor-pointer transition-colors ${
                          aetherSubTab === 'shapes'
                            ? 'bg-white text-black font-bold'
                            : 'text-[#9aa5ba] hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        Shapes ({activeAetherShards.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={aetherSubTab === 'flares'}
                        data-testid="aether-subtab-flares"
                        onClick={() => {
                          playSound('uiClick');
                          setAetherSubTab('flares');
                          setAetherEditOverlay(true);
                        }}
                        className={`px-2 py-1.5 rounded-md text-[10px] font-mono cursor-pointer transition-colors ${
                          aetherSubTab === 'flares'
                            ? 'bg-amber-300 text-black font-bold'
                            : 'text-[#9aa5ba] hover:text-amber-200 hover:bg-white/[0.06]'
                        }`}
                      >
                        Flares ({activeAetherFlares.length})
                      </button>
                    </div>

                    {aetherSubTab === 'flares' ? (
                      <AetherFlareInspector
                        tier={tier}
                        flares={activeAetherFlares}
                        selectedIdx={selectedFlareIdx}
                        editOverlay={aetherEditOverlay}
                        onToggleEditOverlay={() => setAetherEditOverlay((v) => !v)}
                        onSelect={setSelectedFlareIdx}
                        onChangeFlares={updateAetherFlares}
                      />
                    ) : aetherSubTab === 'shapes' ? (
                      <AetherShapeInspector
                        tier={tier}
                        shards={activeAetherShards}
                        isCustom={activeAetherParams.customShards !== undefined}
                        selectedIdx={selectedShardIdx}
                        editOverlay={aetherEditOverlay}
                        onToggleEditOverlay={() => setAetherEditOverlay((v) => !v)}
                        onSelect={setSelectedShardIdx}
                        onChangeShards={(next) => updateAetherShards(next)}
                        onResetShardsToDefault={() => updateAetherShards(undefined)}
                      />
                    ) : (
                      <>
                    {/* 1-Click Optical Crystal Presets */}
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c869b] mb-1.5">
                        Crystal Preset (T{tier})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {AETHER_SHADER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            data-testid={`aether-preset-${preset.id}`}
                            onClick={() => {
                              playSound('uiClick');
                              updateAetherParams({ ...preset.params });
                            }}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-white/[0.1] hover:border-sky-300/40 text-[10px] font-mono text-[#e2e8f0] cursor-pointer transition-colors"
                          >
                            <span
                              className="w-2 h-2 rounded-full border border-white/25"
                              style={{ backgroundColor: preset.swatch }}
                            />
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <FluxVolumeSlider
                      label={`T${tier} · Optical Intensity`}
                      value={Math.round(activeTierDraft.intensity * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateActiveTier({ intensity: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Bevel Depth (Snell Rim)`}
                      value={Math.round(activeAetherParams.facetDepth * 100)}
                      min={10}
                      max={100}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateAetherParams({ facetDepth: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Refraction Scale`}
                      value={Math.round(activeAetherParams.refraction * 100)}
                      min={0}
                      max={100}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateAetherParams({ refraction: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Spectral Dispersion (RGB)`}
                      value={Math.round(activeAetherParams.dispersion * 100)}
                      min={0}
                      max={150}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateAetherParams({ dispersion: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Crystal Clarity`}
                      value={Math.round(activeAetherParams.crystalClarity * 100)}
                      min={10}
                      max={100}
                      step={2}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateAetherParams({ crystalClarity: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Edge Gleam & Apex Flares`}
                      value={Math.round(activeAetherParams.edgeGleam * 100)}
                      min={0}
                      max={200}
                      step={4}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}`}
                      onChange={(v) => updateAetherParams({ edgeGleam: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Slab Sheen & Thickness`}
                      value={Math.round(activeAetherParams.parallax * 100)}
                      min={0}
                      max={200}
                      step={4}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${(v / 100).toFixed(2)}×`}
                      onChange={(v) => updateAetherParams({ parallax: v / 100 })}
                    />
                    <div className="px-2.5 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-[10px] font-mono text-[#94a3b8]">
                      Static geometry: cut crystal planes remain fixed in place while refracting layers behind them.
                    </div>
                    <FluxVolumeSlider
                      label={`T${tier} · Add VGPU Flare Rim`}
                      value={Math.round(activeTierDraft.rimIntensity * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => (v === 0 ? 'Off' : `${v}%`)}
                      onChange={(v) => updateActiveTier({ rimIntensity: v / 100 })}
                    />

                    {/* Shared Global Tilt Mirror for testing Parallax Depth live */}
                    <div className="pt-2 border-t border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-sky-300">
                          Global Tilt (All Auras)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playSound('uiClick');
                            updateMixer({ tilt3D: !draftConfig.globalTuning.tilt3D });
                          }}
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                            draftConfig.globalTuning.tilt3D
                              ? 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                              : 'bg-[#040406] border-white/[0.12] text-[#8994a9]'
                          }`}
                        >
                          Tilt: {draftConfig.globalTuning.tilt3D ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <FluxVolumeSlider
                        label="Tilt Strength"
                        value={Math.round(draftConfig.tiltStrengthDeg * 2) / 2}
                        min={0}
                        max={25}
                        step={0.5}
                        size="xs"
                        showScale={false}
                        formatValue={(v) => (v === 0 ? 'Flat (0°)' : `${v.toFixed(1)}°`)}
                        onChange={(v) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            tiltStrengthDeg: Math.max(0, Math.min(25, v)),
                          }))
                        }
                      />
                    </div>
                      </>
                    )}
                  </div>
                ) : isKintsugiSelected ? (
                  <div className="space-y-3" data-testid="kintsugi-custom-sliders">
                    {/* Sub-tabs: Gold Material vs Fracture Paths */}
                    <div
                      className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#040406] border border-white/[0.1]"
                      role="tablist"
                      aria-label="Kintsugi editor mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={eclipseSubTab === 'material'}
                        data-testid="kintsugi-subtab-material"
                        onClick={() => {
                          playSound('uiClick');
                          setEclipseSubTab('material');
                          setKintsugiEditOverlay(false);
                        }}
                        className={`px-2 py-1.5 rounded-md text-[10px] font-mono cursor-pointer ${
                          eclipseSubTab === 'material'
                            ? 'bg-amber-400 font-bold'
                            : 'text-[#9aa5ba] hover:text-white hover:bg-white/[0.06]'
                        }`}
                        style={eclipseSubTab === 'material' ? { color: '#050507' } : undefined}
                      >
                        Gold Material (T{tier})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={eclipseSubTab === 'fractures'}
                        data-testid="kintsugi-subtab-fractures"
                        onClick={() => {
                          playSound('uiClick');
                          setEclipseSubTab('fractures');
                          setKintsugiEditOverlay(true);
                        }}
                        className={`px-2 py-1.5 rounded-md text-[10px] font-mono cursor-pointer ${
                          eclipseSubTab === 'fractures'
                            ? 'bg-amber-400 font-bold'
                            : 'text-[#9aa5ba] hover:text-white hover:bg-white/[0.06]'
                        }`}
                        style={eclipseSubTab === 'fractures' ? { color: '#050507' } : undefined}
                      >
                        Fractures ({activeKintsugiPaths.length})
                      </button>
                    </div>

                    {/* 5-Pattern Kintsugi Fracture Architecture Picker */}
                    <div
                      className="p-2 rounded-lg bg-[#040406] border border-amber-400/20 space-y-1.5"
                      data-testid="kintsugi-pattern-picker"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300">
                          Pattern Style (T{tier})
                        </span>
                        <button
                          type="button"
                          data-testid="kintsugi-apply-pattern-all-tiers-btn"
                          onClick={() =>
                            applyKintsugiPatternToAllTiers(activeKintsugiParams.patternStyle)
                          }
                          title="Apply this fracture architecture across T1-T5 while keeping every tier's gold material sliders"
                          className="px-1.5 py-0.5 rounded border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/22 text-[9px] font-mono text-amber-100 cursor-pointer"
                        >
                          Apply to T1-T5
                        </button>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {KINTSUGI_PATTERN_STYLES.map((style) => {
                          const isActive = activeKintsugiParams.patternStyle === style.id;
                          return (
                            <button
                              key={style.id}
                              type="button"
                              data-testid={`kintsugi-pattern-${style.id}`}
                              aria-pressed={isActive}
                              title={`${style.label}: ${style.tagline}`}
                              onClick={() => setKintsugiPatternStyle(style.id)}
                              className={`flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-md border text-[9px] font-mono leading-tight cursor-pointer ${
                                isActive
                                  ? 'bg-amber-400 border-amber-300 font-bold'
                                  : 'bg-white/[0.03] border-white/[0.1] text-[#b4bece] hover:text-white hover:bg-white/[0.08]'
                              }`}
                              style={isActive ? { color: '#050507' } : undefined}
                            >
                              <span
                                className="w-2 h-2 rounded-full border border-black/35"
                                style={{ backgroundColor: style.swatch }}
                              />
                              <span className="truncate max-w-full">{style.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[9.5px] font-mono text-[#8b95aa]">
                        <span className="text-amber-100/90 font-semibold">
                          {activeKintsugiPatternMeta.label}:
                        </span>{' '}
                        {activeKintsugiPatternMeta.tagline}
                      </div>
                    </div>

                    {eclipseSubTab === 'fractures' ? (
                      <KintsugiPathInspector
                        tier={tier}
                        patternStyle={activeKintsugiParams.patternStyle}
                        paths={activeKintsugiPaths}
                        isCustom={activeKintsugiParams.customPaths !== undefined}
                        selectedIdx={selectedCrackIdx}
                        editOverlay={kintsugiEditOverlay}
                        weldAndSnap={kintsugiWeldSnap}
                        onToggleWeldAndSnap={() => setKintsugiWeldSnap((v) => !v)}
                        onToggleEditOverlay={() => setKintsugiEditOverlay((v) => !v)}
                        onSelect={setSelectedCrackIdx}
                        onChangePaths={(next) => updateKintsugiPaths(next)}
                        onResetPathsToDefault={() => updateKintsugiPaths(undefined)}
                      />
                    ) : (
                      <>
                        {/* 1-Click Sync from Current Mercury Reflective Metal Font Settings */}
                        <div className="p-2 rounded-lg bg-[#040406] border border-amber-400/25 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300">
                              Mercury Reflective Metal Twin
                            </span>
                            <span className="text-[9px] font-mono text-[#7c869b]">
                              REFLECTIVE_FONT_FRAG
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              data-testid="kintsugi-sync-mercury-font-btn"
                              onClick={() => {
                                playSound('uiClick');
                                const mercFont =
                                  draftConfig.auras.mercury.tiers[tier].mercuryFont ??
                                  createDefaultMercuryFontParams(tier);
                                updateKintsugiParams(
                                  createKintsugiFromMercuryFont(
                                    tier,
                                    mercFont,
                                    activeKintsugiParams.customPaths,
                                    {
                                      seamWidth: activeKintsugiParams.seamWidth,
                                      branching: activeKintsugiParams.branching,
                                      jaggedness: activeKintsugiParams.jaggedness,
                                      junctionPools: activeKintsugiParams.junctionPools,
                                    },
                                    activeKintsugiParams.patternStyle
                                  )
                                );
                                flashNotice(`Synced Kintsugi T${tier} material from Mercury T${tier} Font (gold, Obsidian Dark)`);
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md border border-amber-400/45 bg-amber-500/14 hover:bg-amber-500/24 text-[10px] font-mono text-amber-100 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Sync T{tier} from Mercury</span>
                            </button>
                            <button
                              type="button"
                              data-testid="kintsugi-sync-all-mercury-font-btn"
                              onClick={() => {
                                playSound('uiClick');
                                setDraftConfig((prev) => {
                                  const nextTiers = { ...prev.auras.eclipse.tiers };
                                  for (const t of AURA_TIER_KEYS) {
                                    const curE = nextTiers[t];
                                    const curK = curE.kintsugi ?? createDefaultKintsugiShaderParams(t);
                                    const mercFont =
                                      prev.auras.mercury.tiers[t].mercuryFont ??
                                      createDefaultMercuryFontParams(t);
                                    nextTiers[t] = {
                                      ...curE,
                                      kintsugi: createKintsugiFromMercuryFont(
                                        t,
                                        mercFont,
                                        curK.customPaths,
                                        {
                                          seamWidth: curK.seamWidth,
                                          branching: curK.branching,
                                          jaggedness: curK.jaggedness,
                                          junctionPools: curK.junctionPools,
                                        },
                                        curK.patternStyle
                                      ),
                                    };
                                  }
                                  return {
                                    ...prev,
                                    auras: {
                                      ...prev.auras,
                                      eclipse: {
                                        ...prev.auras.eclipse,
                                        tiers: nextTiers,
                                      },
                                    },
                                  };
                                });
                                flashNotice('Synced Kintsugi T1–T5 materials from Mercury T1–T5 Fonts (click Save to persist)');
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md border border-white/[0.15] bg-white/[0.04] hover:bg-white/[0.1] text-[10px] font-mono text-[#e2e8f0] cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Sync T1–T5</span>
                            </button>
                          </div>
                        </div>

                        {/* 1-Click Gold Material Presets (All Obsidian Dark REFLECTIVE_FONT_FRAG) */}
                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#7c869b] mb-1.5">
                            Inlay Preset (T{tier})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {KINTSUGI_MATERIAL_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`kintsugi-preset-${preset.id}`}
                                onClick={() => {
                                  playSound('uiClick');
                                  updateKintsugiParams({ ...preset.patch });
                                }}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-white/[0.12] bg-[#040406] hover:bg-white/[0.1] hover:border-amber-300/45 text-[10px] font-mono text-[#e2e8f0] cursor-pointer transition-colors"
                              >
                                <span
                                  className="w-2 h-2 rounded-full border border-white/25"
                                  style={{ backgroundColor: preset.swatch }}
                                />
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Exact Mercury React Bits Theme Toggle (Obsidian Dark vs Platinum Light) */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#9aa5ba]">
                            React Bits Finish
                          </span>
                          <div className="grid grid-cols-2 gap-1 w-44">
                            <button
                              type="button"
                              data-testid="kintsugi-rc-theme-dark"
                              onClick={() => {
                                playSound('uiClick');
                                updateKintsugiParams({ reflectiveTheme: 'dark' });
                              }}
                              className={`px-2 py-1 rounded border text-[9.5px] font-mono cursor-pointer ${
                                activeKintsugiParams.reflectiveTheme === 'dark'
                                  ? 'bg-zinc-800 border-amber-400/55 text-amber-100 font-semibold'
                                  : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                              }`}
                            >
                              Obsidian Dark
                            </button>
                            <button
                              type="button"
                              data-testid="kintsugi-rc-theme-light"
                              onClick={() => {
                                playSound('uiClick');
                                updateKintsugiParams({ reflectiveTheme: 'light' });
                              }}
                              className={`px-2 py-1 rounded border text-[9.5px] font-mono cursor-pointer ${
                                activeKintsugiParams.reflectiveTheme === 'light'
                                  ? 'bg-slate-200/20 border-slate-200/50 text-white font-semibold'
                                  : 'bg-black border-white/[0.1] text-[#8994a9] hover:text-white'
                              }`}
                            >
                              Platinum Light
                            </button>
                          </div>
                        </div>

                        <FluxVolumeSlider
                          label={`T${tier} · Gold Intensity`}
                          value={Math.round(activeKintsugiParams.intensity * 100)}
                          min={0}
                          max={300}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v}%`}
                          onChange={(v) => updateKintsugiParams({ intensity: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Seam Width`}
                          value={Math.round(activeKintsugiParams.seamWidth * 10) / 10}
                          min={1.0}
                          max={10.0}
                          step={0.1}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v.toFixed(1)}px`}
                          onChange={(v) => updateKintsugiParams({ seamWidth: v })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Angularity (Cleavage)`}
                          value={Math.round(activeKintsugiParams.jaggedness * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v}%`}
                          onChange={(v) => updateKintsugiParams({ jaggedness: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Chipped Junctions`}
                          value={Math.round(activeKintsugiParams.junctionPools * 100)}
                          min={0}
                          max={150}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v}%`}
                          onChange={(v) => updateKintsugiParams({ junctionPools: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Edge Flake Chips`}
                          value={Math.round(activeKintsugiParams.branching * 100)}
                          min={0}
                          max={150}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v}%`}
                          onChange={(v) => updateKintsugiParams({ branching: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Metalness`}
                          value={Math.round(activeKintsugiParams.metalness * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateKintsugiParams({ metalness: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Roughness`}
                          value={Math.round(activeKintsugiParams.roughness * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateKintsugiParams({ roughness: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Blur`}
                          value={Math.round(activeKintsugiParams.blurStrength)}
                          min={0}
                          max={40}
                          step={1}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v}px`}
                          onChange={(v) => updateKintsugiParams({ blurStrength: v })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Grayscale`}
                          value={Math.round(activeKintsugiParams.grayscale * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateKintsugiParams({ grayscale: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Shine`}
                          value={Math.round(activeKintsugiParams.shine * 100)}
                          min={0}
                          max={300}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateKintsugiParams({ shine: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Glare`}
                          value={Math.round(activeKintsugiParams.glare * 100)}
                          min={0}
                          max={100}
                          step={2}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateKintsugiParams({ glare: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Warp`}
                          value={Math.round(activeKintsugiParams.warp * 100)}
                          min={0}
                          max={200}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateKintsugiParams({ warp: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Warp Scale`}
                          value={Math.round(activeKintsugiParams.warpScale * 100)}
                          min={20}
                          max={400}
                          step={10}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(1)}`}
                          onChange={(v) => updateKintsugiParams({ warpScale: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Bevel (3D Emboss)`}
                          value={Math.round(activeKintsugiParams.bevel * 10) / 10}
                          min={0}
                          max={16}
                          step={0.5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${v.toFixed(1)}px`}
                          onChange={(v) => updateKintsugiParams({ bevel: v })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Antialiasing`}
                          value={Math.round(activeKintsugiParams.antialiasing * 100)}
                          min={50}
                          max={400}
                          step={10}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}×`}
                          onChange={(v) => updateKintsugiParams({ antialiasing: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Drift Speed`}
                          value={Math.round(activeKintsugiParams.speed * 100)}
                          min={0}
                          max={300}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => (v === 0 ? 'Paused' : `${(v / 100).toFixed(2)}×`)}
                          onChange={(v) => updateKintsugiParams({ speed: v / 100 })}
                        />
                        <FluxVolumeSlider
                          label={`T${tier} · Shadow Depth`}
                          value={Math.round(activeKintsugiParams.shadowDepth * 100)}
                          min={0}
                          max={200}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => `${(v / 100).toFixed(2)}`}
                          onChange={(v) => updateKintsugiParams({ shadowDepth: v / 100 })}
                        />

                        {/* Gold Metal Tint, Strength & Aura Blend (matches Mercury Font 1:1) */}
                        <div className="pt-2 border-t border-white/[0.08] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9aa5ba]">
                              T{tier} · Gold Metal Tint
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={activeKintsugiParams.tintHex}
                                onChange={(e) => updateKintsugiParams({ tintHex: e.target.value })}
                                aria-label="Kintsugi gold metal tint"
                                className="w-6 h-5 rounded border border-white/20 bg-transparent cursor-pointer"
                              />
                              <input
                                type="text"
                                value={activeKintsugiParams.tintHex}
                                onChange={(e) => {
                                  const v = e.target.value.trim();
                                  if (/^#?[0-9a-f]{6}$/i.test(v)) {
                                    updateKintsugiParams({
                                      tintHex: v.startsWith('#') ? v : `#${v}`,
                                    });
                                  }
                                }}
                                aria-label="Kintsugi gold metal tint hex"
                                className="w-18 bg-black/70 border border-white/[0.12] rounded px-1.5 py-0.5 text-[10px] font-mono text-amber-100 text-center"
                              />
                            </div>
                          </div>
                          <FluxVolumeSlider
                            label={`T${tier} · Tint Strength`}
                            value={Math.round(activeKintsugiParams.tintStrength * 100)}
                            min={0}
                            max={100}
                            step={5}
                            size="xs"
                            showScale={false}
                            formatValue={(v) => (v === 0 ? 'Pure Silver' : `${v}%`)}
                            onChange={(v) => updateKintsugiParams({ tintStrength: v / 100 })}
                          />
                          <FluxVolumeSlider
                            label={`T${tier} · Aura Blend`}
                            value={Math.round(activeKintsugiParams.auraBlend * 100)}
                            min={0}
                            max={100}
                            step={5}
                            size="xs"
                            showScale={false}
                            formatValue={(v) => (v === 0 ? 'Pure Metal' : `${v}%`)}
                            onChange={(v) => updateKintsugiParams({ auraBlend: v / 100 })}
                          />
                        </div>

                        <FluxVolumeSlider
                          label={`T${tier} · Add VGPU Flare Rim`}
                          value={Math.round(activeTierDraft.rimIntensity * 100)}
                          min={0}
                          max={300}
                          step={5}
                          size="xs"
                          showScale={false}
                          formatValue={(v) => (v === 0 ? 'Off' : `${v}%`)}
                          onChange={(v) => updateActiveTier({ rimIntensity: v / 100 })}
                        />

                        {/* Shared Global Tilt Mirror */}
                        <div className="pt-2 border-t border-white/[0.08] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300">
                              Global Tilt (All Auras)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                playSound('uiClick');
                                updateMixer({ tilt3D: !draftConfig.globalTuning.tilt3D });
                              }}
                              className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                                draftConfig.globalTuning.tilt3D
                                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-100'
                                  : 'bg-[#040406] border-white/[0.12] text-[#8994a9]'
                              }`}
                            >
                              Tilt: {draftConfig.globalTuning.tilt3D ? 'ON' : 'OFF'}
                            </button>
                          </div>
                          <FluxVolumeSlider
                            label="Tilt Strength"
                            value={Math.round(draftConfig.tiltStrengthDeg * 2) / 2}
                            min={0}
                            max={25}
                            step={0.5}
                            size="xs"
                            showScale={false}
                            formatValue={(v) => (v === 0 ? 'Flat (0°)' : `${v.toFixed(1)}°`)}
                            onChange={(v) =>
                              setDraftConfig((prev) => ({
                                ...prev,
                                tiltStrengthDeg: Math.max(0, Math.min(25, v)),
                              }))
                            }
                          />
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    <FluxVolumeSlider
                      label={isSolaris ? `T${tier} · Rim Intensity` : `T${tier} · Aura FX Intensity`}
                      value={Math.round(activeTierDraft.intensity * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateActiveTier({ intensity: v / 100 })}
                    />

                    {!isSolaris && (
                      <FluxVolumeSlider
                        label={`T${tier} · Add VGPU Flare Rim`}
                        value={Math.round(activeTierDraft.rimIntensity * 100)}
                        min={0}
                        max={300}
                        step={5}
                        size="xs"
                        showScale={false}
                        formatValue={(v) => (v === 0 ? 'Off' : `${v}%`)}
                        onChange={(v) => updateActiveTier({ rimIntensity: v / 100 })}
                      />
                    )}

                    <FluxVolumeSlider
                      label={`T${tier} · Spread / Reach`}
                      value={Math.round(activeTierDraft.spread * 100)}
                      min={0}
                      max={200}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateActiveTier({ spread: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Speed`}
                      value={Math.round(activeTierDraft.speed * 100)}
                      min={0}
                      max={300}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => (v === 0 ? 'Paused' : `${(v / 100).toFixed(2)}×`)}
                      onChange={(v) => updateActiveTier({ speed: v / 100 })}
                    />
                    <FluxVolumeSlider
                      label={`T${tier} · Center Clear`}
                      value={Math.round(activeTierDraft.centerClear * 100)}
                      min={0}
                      max={100}
                      step={5}
                      size="xs"
                      showScale={false}
                      formatValue={(v) => `${v}%`}
                      onChange={(v) => updateActiveTier({ centerClear: v / 100 })}
                    />
                  </>
                )}

                {/* Per-Tier Saver Actions */}
                <div className="pt-2 border-t border-white/[0.08] space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      data-testid="studio-save-tier-btn"
                      onClick={handleSaveTier}
                      className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/55 text-xs font-semibold text-emerald-100 cursor-pointer transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        Save {activeDef.name} T{tier}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="studio-save-selected-open-btn"
                      aria-expanded={showTierSavePicker}
                      onClick={() => {
                        playSound('uiClick');
                        setShowTierSavePicker((prev) => {
                          const nextOpen = !prev;
                          if (nextOpen) setSaveTargetTiers([tier]);
                          return nextOpen;
                        });
                      }}
                      title={`Choose exactly which tiers receive T${tier}'s complete preset`}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                        showTierSavePicker
                          ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                          : 'bg-amber-500/12 hover:bg-amber-500/22 border-amber-400/38 text-amber-100'
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Save To Tiers...</span>
                    </button>
                    <button
                      type="button"
                      data-testid="studio-save-aura-all-btn"
                      onClick={handleSaveSelectedAuraAllTiers}
                      title={`Apply T${tier} sliders & effects to all tiers T1–T5 and save globally`}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/45 text-xs font-medium text-sky-100 cursor-pointer transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save T1–T5</span>
                    </button>
                  </div>

                  {/* Inline Multi-Tier Selective Preset Saver */}
                  {showTierSavePicker && (
                    <div
                      data-testid="studio-save-selected-panel"
                      className="rounded-lg border border-amber-400/35 bg-[#040406] p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-amber-200">
                          Copy &amp; Save {activeDef.name} T{tier} (ALL settings) to:
                        </span>
                        <div className="flex items-center gap-1 text-[9.5px] font-mono">
                          <button
                            type="button"
                            onClick={() => setSaveTargetTiers([...AURA_TIER_KEYS])}
                            className="px-1.5 py-0.5 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-[#cbd5e1] cursor-pointer"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={() => setSaveTargetTiers([tier])}
                            className="px-1.5 py-0.5 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-[#cbd5e1] cursor-pointer"
                          >
                            T{tier}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSaveTargetTiers([])}
                            className="px-1.5 py-0.5 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-[#9aa5ba] cursor-pointer"
                          >
                            None
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5">
                        {AURA_TIER_KEYS.map((lv) => {
                          const checked = saveTargetTiers.includes(lv);
                          const isSrc = lv === tier;
                          return (
                            <button
                              key={`pick-${lv}`}
                              type="button"
                              aria-pressed={checked}
                              data-testid={`studio-save-pick-t${lv}`}
                              onClick={() => {
                                playSound('uiClick');
                                setSaveTargetTiers((prev) =>
                                  prev.includes(lv)
                                    ? prev.filter((x) => x !== lv)
                                    : [...prev, lv].sort((a, b) => a - b)
                                );
                              }}
                              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-md border text-[11px] font-mono cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-emerald-500/22 border-emerald-400/65 text-emerald-100 font-bold'
                                  : 'bg-white/[0.03] border-white/[0.1] text-[#8994a9] hover:border-white/[0.22] hover:text-white'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: activeAuraDraft.tiers[lv].hex }}
                                />
                                <span>T{lv}</span>
                                {checked && <Check className="w-3 h-3 text-emerald-300" />}
                              </span>
                              <span className="text-[8.5px] uppercase tracking-[0.06em] opacity-75">
                                {isSrc ? 'source' : checked ? 'apply' : 'keep'}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid="studio-save-selected-confirm-btn"
                          disabled={saveTargetTiers.length === 0}
                          onClick={handleSaveSelectedTiers}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/25 hover:bg-emerald-500/35 disabled:opacity-40 disabled:cursor-not-allowed border border-emerald-400/55 text-xs font-semibold text-emerald-100 cursor-pointer transition-colors"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>
                            {saveTargetTiers.length === 0
                              ? 'Select at least 1 tier'
                              : `Save to ${[...saveTargetTiers]
                                  .sort((a, b) => a - b)
                                  .map((t) => `T${t}`)
                                  .join(', ')}`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowTierSavePicker(false)}
                          className="px-2.5 py-1.5 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-xs font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      data-testid="studio-save-drafts-per-tier-btn"
                      onClick={handleSaveDistinctDraftsAllTiers}
                      title="Save each tier's separate draft without overwriting other tiers"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-mono text-[#cbd5e1] cursor-pointer"
                    >
                      <Save className="w-3 h-3" />
                      <span>Save Per-Tier Drafts</span>
                    </button>
                    {isMercury && (
                      <>
                        <button
                          type="button"
                          data-testid="mercury-copy-bevel-all-btn"
                          onClick={handleCopyMercuryBevelToAll}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-mono text-sky-200 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Bevel → T1–T5</span>
                        </button>
                        <button
                          type="button"
                          data-testid="mercury-copy-font-all-btn"
                          onClick={handleCopyMercuryFontToAll}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-mono text-amber-200 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Font → T1–T5</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      data-testid="studio-reset-tier-btn"
                      onClick={handleResetTier}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset T{tier}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="studio-reset-aura-btn"
                      onClick={handleResetSelectedAura}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset {activeDef.name}</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className={`rounded-[12px] border p-4 space-y-3 ${panelCls}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9] flex items-center gap-1.5">
                  <Sliders className="w-3 h-3 text-sky-300" /> Global Mixer (All Cards &amp; Profiles)
                </span>
                <span
                  className={`text-[10px] font-mono ${
                    isMixerDirty ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  {isMixerDirty ? 'Unsaved changes' : 'Saved globally'}
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="p-2.5 rounded-lg bg-sky-500/8 border border-sky-400/25">
                  <FluxVolumeSlider
                    label="Global Tilt Strength (All Auras)"
                    data-testid="global-tilt-strength-slider"
                    value={Math.round(draftConfig.tiltStrengthDeg * 2) / 2}
                    min={0}
                    max={25}
                    step={0.5}
                    size="xs"
                    showScale={false}
                    formatValue={(v) => (v === 0 ? 'Flat (0°)' : `${v.toFixed(1)}°`)}
                    onChange={(v) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        tiltStrengthDeg: Math.max(0, Math.min(25, v)),
                      }))
                    }
                  />
                </div>

                {MIXER_SLIDERS.map((s) => (
                  <FluxVolumeSlider
                    key={s.key}
                    label={s.label}
                    value={Math.round(draftConfig.globalTuning[s.key] * 100)}
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    size="xs"
                    showScale={false}
                    formatValue={s.format}
                    onChange={(v) => updateMixer({ [s.key]: v / 100 })}
                  />
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/[0.08]">
                {(
                  [
                    { key: 'tilt3D', label: '3D Hover Tilt' },
                    { key: 'minimalCard', label: 'Minimal Card' },
                    { key: 'soundEnabled', label: 'Sound FX' },
                  ] as const
                ).map((tg) => {
                  const on = draftConfig.globalTuning[tg.key];
                  return (
                    <button
                      key={tg.key}
                      type="button"
                      onClick={() => {
                        playSound('uiClick');
                        updateMixer({ [tg.key]: !on });
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[10px] font-mono cursor-pointer ${
                        on
                          ? 'bg-sky-500/18 border-sky-400/50 text-sky-100'
                          : 'bg-[#040406] border-white/[0.12] text-[#8994a9]'
                      }`}
                    >
                      {tg.label}: {on ? 'ON' : 'OFF'}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/[0.08] space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="studio-save-mixer-btn"
                    onClick={handleSaveMixer}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/55 text-xs font-semibold text-emerald-100 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Global Mixer</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetMixer}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-xs text-[#9aa5ba] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Mixer</span>
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="studio-reset-everything-btn"
                  onClick={handleResetEverything}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-mono text-rose-200 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset ALL 14 Auras &amp; Global Mixer</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* LOWER FULL-WIDTH DOCK: T1-T5 Progression Strip + Quick Preview Stack Toggles */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* T1..T5 Progression Strip */}
        <div className={`rounded-[12px] border p-4 ${panelCls}`}>
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9] mb-3">
            {activeDef.name} Progression Strip · T1 → T5
          </div>
          <div className="grid grid-cols-5 gap-2">
            {AURA_TIER_KEYS.map((lv) => {
              const tDraft = activeAuraDraft.tiers[lv];
              const tDirty = !auraTierSettingsEqual(
                tDraft,
                savedConfig.auras[selectedAura].tiers[lv]
              );
              return (
                <button
                  key={lv}
                  type="button"
                  onClick={() => {
                    playSound('uiClick');
                    setTier(lv);
                  }}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                    tier === lv
                      ? 'border-white/55 bg-white/[0.07]'
                      : 'border-white/[0.07] bg-[#040406] hover:border-white/[0.18]'
                  }`}
                >
                  <StudioPreviewCard
                    char={activeChar}
                    meaning={sample.meaning}
                    reading={sample.reading}
                    width={88}
                    height={118}
                    borderRadius={11}
                    selectedAura={selectedAura}
                    tier={lv}
                    extraTiers={extraTiers}
                    draftConfig={draftConfig}
                    compact
                  />
                  <span className="text-[10px] font-mono text-[#cbd5e1] whitespace-nowrap inline-flex items-center gap-1">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: tDraft.hex }}
                    />
                    T{lv} {EVOLUTION_TIERS[lv].name.split('·')[0].trim()}
                    {tDirty ? '*' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Stack Mixer (Layer Other Auras + Jump to Superimposer) */}
        <div className={`rounded-[12px] border p-4 space-y-2.5 ${panelCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8994a9] flex items-center gap-1.5">
              <Layers className="w-3 h-3 text-sky-300" /> Quick Stack Toggles (Layer Other Auras)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playSound('uiClick');
                  setInspectorTab('superimposer');
                }}
                className="text-[10px] font-mono text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                Reorder in Superimposer →
              </button>
              {activeOtherCount > 0 && (
                <button
                  type="button"
                  onClick={() => setExtraTiers(createEmptyTierMap())}
                  className="text-[10px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
                >
                  Clear Stack
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
            {otherAuras.map((id) => {
              const def = CONDENSED_ESSENCES[id];
              const lv = extraTiers[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playSound('uiClick');
                    setExtraTiers((prev) => ({
                      ...prev,
                      [id]: (prev[id] >= 5 ? 0 : prev[id] + 1) as EvolutionTier,
                    }));
                  }}
                  className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-md border text-[10px] font-mono cursor-pointer transition-colors ${
                    lv > 0
                      ? 'bg-white/[0.08] text-white'
                      : 'bg-[#040406] text-[#8994a9] border-white/[0.08] hover:border-white/[0.18]'
                  }`}
                  style={
                    lv > 0 ? { borderColor: draftConfig.auras[id].tiers[lv as AuraTierKey].hex } : undefined
                  }
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: draftConfig.auras[id].tiers[Math.max(1, lv) as AuraTierKey].hex,
                        opacity: lv > 0 ? 1 : 0.45,
                      }}
                    />
                    <span className="truncate">{def.name}</span>
                  </span>
                  <span className={lv > 0 ? 'font-bold text-white' : 'opacity-50'}>
                    {lv > 0 ? `T${lv}` : 'off'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
