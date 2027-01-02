/**
 * KUROGANE · 27-Key Lossless Full-Profile Archive Codec, Checksum Verifier & Staged Two-Phase Importer
 *
 * Packages and restores:
 *  - Unpacked `PlayerSaveData` v6 (including `unknownExtensions` & uncapped `career.history`)
 *  - All 26 auxiliary `localStorage` preference keys + dynamic `kurogane_pref_*` / `kurogane_observatory_*` keys
 *  - 100% of IndexedDB `ledger_events` + Local WAL chunks + RAM `volatileRecoveryBuffer` events
 *  - 100% of uncapped `airi_memories_archive` notes & `monthly_snapshots`
 *  - Canonical sorted-key SHA-256 + synchronous FNV-1a32 tamper verification
 *  - Backward-compatible upgrade of legacy raw `v1–v5` `PlayerSaveData` JSON exports
 *  - Two-phase `import_staging` transaction with automatic rollback on interrupted apply
 */

import type { PlayerSaveData, SavedAiriNote } from '../types/kanji';
import {
  CURRENT_SAVE_VERSION,
  LIFELONG_ARCHIVE_FORMAT,
  MIN_COMPATIBLE_READER_VERSION,
  type CommitReceipt,
  type KuroganeProfileArchiveV1,
  type LedgerEventV2,
  type MonthlyObservatorySnapshotV1,
  type PreferenceArchiveEntry,
} from '../types/lifelongProfile';
import { advanceHlc } from './hlcClock';
import {
  DEVICE_INSTALL_KEY,
  fnv1a32Hex,
  QUARANTINE_RAW_PREFIX,
  WAL_CHUNK_PREFIX,
  WAL_META_KEY,
  type LifelongVault,
  type StorageLike,
} from './lifelongIdb';
import { decodeLocalSave, STORAGE_KEY } from './storage';

/**
 * Exhaustive manifest of all 26 auxiliary user preference & customization keys across Kurogane.
 * Explicitly excludes device installation keys, WAL chunks, quarantine bytes, and sessionStorage.
 */
export const BUNDLED_PREFERENCE_KEYS: readonly string[] = Object.freeze([
  'kurogane_sound_prefs_v2',
  'kurogane_jp_voice_prefs_v1',
  'kurogane_airi_auto_voice_v1',
  'kurogane_airi_response_mode',
  'kurogane_display_prefs_v1',
  'kurogane_color_mode_v1',
  'kurogane_ui_skin_v3',
  'kurogane_kumi_word_zoom',
  'kurogane_living_design_prefs_v1',
  'kurogane_living_spotlight_prefs_v1',
  'kurogane_profile2_effects_v2',
  'kurogane_profile2_effects_rev_v1',
  'kurogane_profile2_bs1_shader_tuning_v1',
  'kurogane_aura_prototype_v4',
  'kurogane_aura_prototype_rev_v1',
  'kurogane_fude_dojo_prefs_v2',
  'kurogane_fude_pron_hide_readings_v1',
  'kurogane_fude_pron_auto_audio_v1',
  'kurogane_stroke_guide_visible_v1',
  'kurogane_mode1_session_prefs_v1',
  'kurogane_mode2_session_prefs_v1',
  'kurogane_mode25_session_prefs_v1',
  'kurogane_specialized_prefs_v2',
  'kurogane_stage_rounds_v1',
  'kurogane_r2_live_keys_v1',
  'kurogane_sound_prefs_v1',
  'kurogane_quicknote_v1',
  'kurogane_gemini_nuance_cache_v1',
]);

const EXCLUDED_STORAGE_KEYS = new Set<string>([
  STORAGE_KEY,
  DEVICE_INSTALL_KEY,
  WAL_META_KEY,
]);

export function isEligiblePreferenceKey(key: string): boolean {
  if (EXCLUDED_STORAGE_KEYS.has(key)) return false;
  if (key.startsWith(WAL_CHUNK_PREFIX) || key.startsWith(QUARANTINE_RAW_PREFIX)) return false;
  if (BUNDLED_PREFERENCE_KEYS.includes(key)) return true;
  return key.startsWith('kurogane_pref_') || key.startsWith('kurogane_observatory_');
}

// =============================================================================
// 1. CANONICAL SORTED-KEY SERIALIZATION & CRYPTOGRAPHIC INTEGRITY DIGESTS
// =============================================================================

export function canonicalStableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => (v === undefined ? 'null' : canonicalStableStringify(v))).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStableStringify(record[k])}`).join(',')}}`;
}

export async function sha256Hex(input: string): Promise<string | undefined> {
  try {
    const subtle = typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined;
    if (!subtle || typeof TextEncoder === 'undefined') return undefined;
    const encoded = new TextEncoder().encode(input);
    const digest = await subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return undefined;
  }
}

function buildIntegrityPayload(archive: Omit<KuroganeProfileArchiveV1, 'manifest'> & {
  manifest: Omit<KuroganeProfileArchiveV1['manifest'], 'integrity'>;
}): string {
  return canonicalStableStringify({
    format: archive.format,
    archiveVersion: archive.archiveVersion,
    manifest: archive.manifest,
    playerSave: archive.playerSave,
    preferences: archive.preferences,
    archives: archive.archives,
  });
}

// =============================================================================
// 2. PREFERENCE HARVESTING & RESTORATION
// =============================================================================

export function harvestPreferencesFromStorage(
  storage: StorageLike | null,
  updatedAtHlc?: string
): Record<string, PreferenceArchiveEntry> {
  const out: Record<string, PreferenceArchiveEntry> = {};
  if (!storage) return out;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key || !isEligiblePreferenceKey(key)) continue;
    const rawValue = storage.getItem(key);
    if (rawValue !== null) {
      out[key] = {
        rawValue,
        ...(updatedAtHlc ? { updatedAtHlc } : {}),
      };
    }
  }
  return out;
}

export function restorePreferencesToStorage(
  storage: StorageLike | null,
  preferences: Record<string, PreferenceArchiveEntry>,
  options?: {
    clearUnlistedBundled?: boolean;
    /** Test fault injector: throws after writing N keys to verify two-phase rollback! */
    faultAfterKeyCount?: number;
  }
): void {
  if (!storage) return;
  if (options?.clearUnlistedBundled) {
    const keysToCheck: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && isEligiblePreferenceKey(k) && !Object.hasOwn(preferences, k)) {
        keysToCheck.push(k);
      }
    }
    for (const k of keysToCheck) storage.removeItem(k);
  }
  const entries = Object.entries(preferences).filter(([k]) => isEligiblePreferenceKey(k));
  let written = 0;
  for (const [key, entry] of entries) {
    if (
      typeof options?.faultAfterKeyCount === 'number' &&
      written >= options.faultAfterKeyCount
    ) {
      throw new Error(`Injected mid-import preference crash after ${written} keys`);
    }
    if (entry && typeof entry.rawValue === 'string') {
      storage.setItem(key, entry.rawValue);
      written += 1;
    }
  }
}

// =============================================================================
// 3. LOSSLESS EXPORT & VERIFIED INSPECTION
// =============================================================================

export async function buildFullProfileArchive(params: {
  vault: LifelongVault;
  save: PlayerSaveData;
  storage?: StorageLike | null;
  nowMs?: number;
}): Promise<KuroganeProfileArchiveV1> {
  const now = params.nowMs ?? Date.now();
  const storage =
    params.storage !== undefined
      ? params.storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : null;

  const devRec = await params.vault.getOrCreateDeviceRecord();
  const authoritative = await params.vault.readAuthoritativeProfile();
  const volatileBuf = params.vault.getVolatileRecoveryBuffer();
  // Prefer RAM volatile save if halted, else authoritative IDB, else in-memory caller save
  const effectiveSave = volatileBuf.save ?? authoritative?.save ?? params.save;

  const [ledgerEvents, archivedNotes, monthlySnapshots] = await Promise.all([
    params.vault.getAllLedgerEvents(),
    params.vault.getAllArchivedAiriNotes(),
    params.vault.getAllMonthlySnapshots(),
  ]);

  // Combine hot notes + archived overflow notes deduplicated cleanly by id
  const noteMap = new Map<string, SavedAiriNote>();
  for (const n of archivedNotes) noteMap.set(n.id, n);
  for (const n of effectiveSave.savedAiriNotes ?? []) noteMap.set(n.id, n);
  const hotIds = new Set((effectiveSave.savedAiriNotes ?? []).map((n) => n.id));
  const airiMemoriesOverflow = Array.from(noteMap.values())
    .filter((n) => !hotIds.has(n.id))
    .sort((a, b) => b.savedAt - a.savedAt);

  const rollupDays = Object.keys(effectiveSave.ledger?.rollups ?? {}).sort();
  const eventDays = ledgerEvents.map((e) => e.studyDay).sort();
  const allDays = [...new Set([...rollupDays, ...eventDays])].sort();

  const hlc = effectiveSave.profileMeta?.lastHlc ?? advanceHlc(now, null, devRec.deviceId).hlc;
  const preferences = harvestPreferencesFromStorage(storage, hlc);

  // Merge monthly snapshots from save + IDB store
  const snapMap = new Map<string, MonthlyObservatorySnapshotV1>();
  for (const s of effectiveSave.ledger?.monthlySnapshots ?? []) snapMap.set(s.month, s);
  for (const s of monthlySnapshots) snapMap.set(s.month, s);
  const mergedSnaps = Array.from(snapMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  const manifestWithoutIntegrity: Omit<KuroganeProfileArchiveV1['manifest'], 'integrity'> = {
    exportedAt: now,
    profileId: effectiveSave.profileMeta?.profileId ?? 'prf_unknown',
    sourceDeviceId: devRec.deviceId,
    schemaVersion: effectiveSave.version,
    minCompatibleReaderVersion:
      effectiveSave.minCompatibleReaderVersion ?? MIN_COMPATIBLE_READER_VERSION,
    syncVector: effectiveSave.profileMeta?.syncVector ?? {},
    ledgerEventCount: ledgerEvents.length,
    airiNoteCount: noteMap.size,
    monthlySnapshotCount: mergedSnaps.length,
    earliestStudyDay: allDays[0] ?? null,
    latestStudyDay: allDays[allDays.length - 1] ?? null,
  };

  const payloadWithoutIntegrity = {
    format: LIFELONG_ARCHIVE_FORMAT,
    archiveVersion: 1 as const,
    manifest: manifestWithoutIntegrity,
    playerSave: effectiveSave,
    preferences,
    archives: {
      ledgerEvents,
      airiMemoriesOverflow,
      monthlySnapshots: mergedSnaps,
    },
  };

  const canonical = buildIntegrityPayload(payloadWithoutIntegrity);
  const fnv1a32 = fnv1a32Hex(canonical);
  const sha = await sha256Hex(canonical);

  return {
    ...payloadWithoutIntegrity,
    manifest: {
      ...manifestWithoutIntegrity,
      integrity: {
        algorithm: sha ? 'sha256+fnv1a32' : 'fnv1a32',
        fnv1a32,
        ...(sha ? { sha256: sha } : {}),
      },
    },
  };
}

export type ArchiveInspectionResult =
  | {
      ok: true;
      kind: 'lifelong_v1' | 'legacy_raw_save';
      archive: KuroganeProfileArchiveV1;
      verifiedSha256: boolean;
      warnings: string[];
    }
  | {
      ok: false;
      errorCode:
        | 'invalid_json'
        | 'checksum_mismatch'
        | 'unsupported_min_reader_version'
        | 'malformed_structure';
      message: string;
    };

/**
 * Parses and validates an imported `.kurogane-profile.json` OR legacy raw `v1-v5` save
 * completely in memory BEFORE touching any storage store.
 */
export async function inspectProfileArchiveJson(jsonText: string): Promise<ArchiveInspectionResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      errorCode: 'invalid_json',
      message: 'File is not valid JSON or appears truncated.',
    };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errorCode: 'malformed_structure',
      message: 'Archive root must be a JSON object.',
    };
  }

  const obj = parsed as Record<string, unknown>;

  // 1. Lifelong v1 Archive Bundle
  if (obj.format === LIFELONG_ARCHIVE_FORMAT) {
    const candidate = obj as unknown as KuroganeProfileArchiveV1;
    if (
      !candidate.manifest ||
      !candidate.manifest.integrity ||
      !candidate.playerSave ||
      typeof candidate.playerSave !== 'object'
    ) {
      return {
        ok: false,
        errorCode: 'malformed_structure',
        message: 'Lifelong archive is missing manifest, integrity block, or playerSave.',
      };
    }

    const minReader =
      candidate.manifest.minCompatibleReaderVersion ??
      candidate.playerSave.minCompatibleReaderVersion ??
      MIN_COMPATIBLE_READER_VERSION;
    if (minReader > CURRENT_SAVE_VERSION) {
      return {
        ok: false,
        errorCode: 'unsupported_min_reader_version',
        message: `This archive requires Kurogane reader schema v${minReader} (current build supports up to v${CURRENT_SAVE_VERSION}).`,
      };
    }

    const { integrity, ...manifestRest } = candidate.manifest;
    const canonical = buildIntegrityPayload({
      format: candidate.format,
      archiveVersion: candidate.archiveVersion,
      manifest: manifestRest,
      playerSave: candidate.playerSave,
      preferences: candidate.preferences ?? {},
      archives: candidate.archives ?? {
        ledgerEvents: [],
        airiMemoriesOverflow: [],
        monthlySnapshots: [],
      },
    });

    const computedFnv = fnv1a32Hex(canonical);
    if (computedFnv !== integrity.fnv1a32) {
      return {
        ok: false,
        errorCode: 'checksum_mismatch',
        message: 'Integrity check failed (FNV-1a32 mismatch): file was modified or corrupted.',
      };
    }

    let verifiedSha256 = false;
    if (integrity.sha256) {
      const computedSha = await sha256Hex(canonical);
      if (computedSha) {
        if (computedSha !== integrity.sha256) {
          return {
            ok: false,
            errorCode: 'checksum_mismatch',
            message: 'Cryptographic integrity check failed (SHA-256 mismatch): file was tampered with or corrupted.',
          };
        }
        verifiedSha256 = true;
      }
    }

    // Re-normalize playerSave via decodeLocalSave to enforce schema invariants + passthrough
    let normalizedSave: PlayerSaveData;
    try {
      normalizedSave = decodeLocalSave(JSON.stringify(candidate.playerSave), true);
    } catch (err) {
      return {
        ok: false,
        errorCode: 'malformed_structure',
        message: err instanceof Error ? err.message : 'Embedded playerSave failed validation.',
      };
    }

    return {
      ok: true,
      kind: 'lifelong_v1',
      verifiedSha256,
      warnings: [],
      archive: {
        ...candidate,
        playerSave: normalizedSave,
        preferences: candidate.preferences ?? {},
        archives: {
          ledgerEvents: Array.isArray(candidate.archives?.ledgerEvents)
            ? (candidate.archives.ledgerEvents as LedgerEventV2[])
            : [],
          airiMemoriesOverflow: Array.isArray(candidate.archives?.airiMemoriesOverflow)
            ? (candidate.archives.airiMemoriesOverflow as SavedAiriNote[])
            : [],
          monthlySnapshots: Array.isArray(candidate.archives?.monthlySnapshots)
            ? (candidate.archives.monthlySnapshots as MonthlyObservatorySnapshotV1[])
            : [],
        },
      },
    };
  }

  // 2. Legacy Raw PlayerSaveData JSON (`v1–v5` or unpacked `v6`)
  try {
    const upgraded = decodeLocalSave(jsonText, true);
    const now = Date.now();
    const syntheticArchive: KuroganeProfileArchiveV1 = {
      format: LIFELONG_ARCHIVE_FORMAT,
      archiveVersion: 1,
      manifest: {
        exportedAt: now,
        profileId: upgraded.profileMeta!.profileId,
        sourceDeviceId: 'legacy_export',
        schemaVersion: upgraded.version,
        minCompatibleReaderVersion:
          upgraded.minCompatibleReaderVersion ?? MIN_COMPATIBLE_READER_VERSION,
        syncVector: upgraded.profileMeta?.syncVector ?? {},
        ledgerEventCount: 0,
        airiNoteCount: upgraded.savedAiriNotes?.length ?? 0,
        monthlySnapshotCount: upgraded.ledger?.monthlySnapshots?.length ?? 0,
        earliestStudyDay: null,
        latestStudyDay: null,
        integrity: { algorithm: 'fnv1a32', fnv1a32: fnv1a32Hex(jsonText) },
      },
      playerSave: upgraded,
      preferences: {},
      archives: {
        ledgerEvents: [],
        airiMemoriesOverflow: [],
        monthlySnapshots: upgraded.ledger?.monthlySnapshots ?? [],
      },
    };
    return {
      ok: true,
      kind: 'legacy_raw_save',
      verifiedSha256: false,
      warnings: ['Legacy raw save format detected — upgraded safely to Lifelong Profile v6.'],
      archive: syntheticArchive,
    };
  } catch (err) {
    const isNewer = err instanceof Error && err.message.includes('newer Kurogane reader');
    return {
      ok: false,
      errorCode: isNewer ? 'unsupported_min_reader_version' : 'malformed_structure',
      message: err instanceof Error ? err.message : 'Unrecognized or damaged save file.',
    };
  }
}

// =============================================================================
// 4. TWO-PHASE ATOMIC IMPORT & INTERRUPTED-IMPORT RECOVERY
// =============================================================================

export async function applyStagedProfileArchive(params: {
  vault: LifelongVault;
  targetArchive: KuroganeProfileArchiveV1;
  currentSave: PlayerSaveData;
  replaceEvents: boolean;
  storage?: StorageLike | null;
  /** Test fault injector: aborts mid preference restore to verify clean rollback. */
  faultAfterKeyCount?: number;
}): Promise<{ receipt: CommitReceipt; preImportSnapshotId: string }> {
  const storage =
    params.storage !== undefined
      ? params.storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : null;

  // Phase 1: Capture locked pre_destructive checkpoint (full current archive + all 26 prefs!)
  const preArchive = await buildFullProfileArchive({
    vault: params.vault,
    save: params.currentSave,
    storage,
  });
  const preJson = JSON.stringify(preArchive);
  const preSnap = await params.vault.writeRecoverySnapshot({
    kind: 'pre_destructive',
    payloadJson: preJson,
    profileId: preArchive.manifest.profileId,
    saveRevision: preArchive.playerSave.profileMeta?.saveRevision ?? 0,
    label: `Pre-Import Safety Backup (${new Date().toISOString().slice(0, 16).replace('T', ' ')})`,
    rolloverHour: preArchive.playerSave.profileMeta?.rolloverHour ?? 4,
    preferences: preArchive.preferences,
  });

  // Phase 2: Persist staging record (`status: 'applying'`) BEFORE mutating localStorage/IDB
  await params.vault.setImportStaging({
    id: 'active_import',
    status: 'applying',
    startedAt: Date.now(),
    preImportSnapshotId: preSnap.id,
    targetArchiveJson: JSON.stringify(params.targetArchive),
  });

  try {
    // Restore preferences first (if fault injected here, IDB & pre_import remain cleanly rollbackable!)
    restorePreferencesToStorage(storage, params.targetArchive.preferences, {
      clearUnlistedBundled: params.replaceEvents,
      faultAfterKeyCount: params.faultAfterKeyCount,
    });

    // Atomically commit target profile + ledger events + overflow notes + snapshots to IDB
    const receipt = await params.vault.commitImportedProfileState({
      save: params.targetArchive.playerSave,
      events: params.targetArchive.archives.ledgerEvents,
      airiNotesOverflow: params.targetArchive.archives.airiMemoriesOverflow,
      monthlySnapshots: params.targetArchive.archives.monthlySnapshots,
      replaceEvents: params.replaceEvents,
    });

    // Mark staging transaction committed
    await params.vault.setImportStaging({
      id: 'active_import',
      status: 'committed',
      startedAt: Date.now(),
      preImportSnapshotId: preSnap.id,
      targetArchiveJson: '',
    });

    return { receipt, preImportSnapshotId: preSnap.id };
  } catch (err) {
    // Leave staging in 'applying' so caller or reboot can deterministically roll back to pre_import
    throw err;
  }
}

/**
 * Checks on boot (or after a failed import catch) whether an earlier import crashed mid-apply.
 * Cleanly rolls back both localStorage preferences and authoritative IDB state to `pre_import`.
 */
export async function recoverInterruptedImport(params: {
  vault: LifelongVault;
  storage?: StorageLike | null;
}): Promise<{ recovered: boolean; restoredSave?: PlayerSaveData; action: 'none' | 'rolled_back' }> {
  const staging = await params.vault.getImportStaging();
  if (!staging || staging.status !== 'applying') {
    return { recovered: false, action: 'none' };
  }

  const storage =
    params.storage !== undefined
      ? params.storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : null;

  const preSnap = await params.vault.getRecoverySnapshot(staging.preImportSnapshotId);
  if (!preSnap) {
    await params.vault.setImportStaging(null);
    return { recovered: false, action: 'none' };
  }

  const inspected = await inspectProfileArchiveJson(preSnap.payloadJson);
  if (!inspected.ok) {
    await params.vault.setImportStaging(null);
    return { recovered: false, action: 'none' };
  }

  restorePreferencesToStorage(storage, inspected.archive.preferences, {
    clearUnlistedBundled: true,
  });
  await params.vault.commitImportedProfileState({
    save: inspected.archive.playerSave,
    events: inspected.archive.archives.ledgerEvents,
    airiNotesOverflow: inspected.archive.archives.airiMemoriesOverflow,
    monthlySnapshots: inspected.archive.archives.monthlySnapshots,
    replaceEvents: true,
  });
  await params.vault.setImportStaging({
    ...staging,
    status: 'aborted',
    targetArchiveJson: '',
  });

  return {
    recovered: true,
    restoredSave: inspected.archive.playerSave,
    action: 'rolled_back',
  };
}

// =============================================================================
// 5. OPTIONAL CHROMIUM LOCAL FOLDER AUTO-BACKUP (FILE SYSTEM ACCESS API)
// =============================================================================

export function isLocalFolderAutoBackupSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  );
}

export async function linkLocalBackupFolder(vault: LifelongVault): Promise<{ ok: boolean; folderName?: string }> {
  if (!isLocalFolderAutoBackupSupported()) return { ok: false };
  try {
    const picker = (window as unknown as {
      showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<{ name: string }>;
    }).showDirectoryPicker;
    const handle = await picker({ mode: 'readwrite' });
    await vault.saveFsBackupHandle(handle);
    return { ok: true, folderName: handle.name };
  } catch {
    return { ok: false };
  }
}

export async function writeArchiveToLinkedFolder(
  vault: LifelongVault,
  archive: KuroganeProfileArchiveV1
): Promise<{ ok: boolean; fileName?: string; error?: string }> {
  try {
    const handle = (await vault.getFsBackupHandle()) as {
      requestPermission?: (opts: { mode: 'readwrite' }) => Promise<string>;
      getFileHandle: (name: string, opts: { create: boolean }) => Promise<{
        createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
      }>;
    } | null;
    if (!handle) return { ok: false, error: 'No backup folder linked' };
    if (handle.requestPermission) {
      const perm = await handle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') return { ok: false, error: 'Folder write permission not granted' };
    }
    const day = new Date(archive.manifest.exportedAt).toISOString().slice(0, 10);
    const fileName = `kurogane-profile-${day}.kurogane-profile.json`;
    const fileHandle = await handle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(archive, null, 2));
    await writable.close();
    return { ok: true, fileName };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Folder backup failed' };
  }
}
