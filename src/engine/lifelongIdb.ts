/**
 * KUROGANE · Authoritative Transactional IndexedDB Vault, Web Locks Serializer & Lossless WAL
 *
 * Guarantees (Architecture v2.2 §2.2–§2.4):
 *  1. IndexedDB (`kurogane_lifelong_v1`) is the single authoritative ACID transactional store.
 *  2. Multi-tab commits serialize strictly via `navigator.locks` (exclusive FIFO mutex) AND
 *     single multi-store `readwrite` IndexedDB transactions covering `device_authority`,
 *     `profile_authority`, `ledger_events`, `airi_memories_archive`, and `monthly_snapshots`.
 *  3. Command-based transformation executes against the latest committed `profile_authority`
 *     inside the transaction — zero lost updates, zero duplicate `deviceSeq` allocations.
 *  4. 100% lossless raw event retention: unarchived `LedgerEventV2` records are NEVER rotated
 *     or dropped into daily rollups. When IDB is unavailable, events persist in chunked
 *     `localStorage` WAL segments (`kurogane_wal_chunk_*`). When quota headroom drops below
 *     128 KB or writes fail, the vault enters `PROTECTED_VOLATILE_HALT`, holding 100% of
 *     uncommitted raw events in RAM for 1-click zero-disk portable export.
 *  5. Dual-slot alternating shadow backups (`shadow_slot_a`/`shadow_slot_b`), 14-slot
 *     protected checkpoint ring (`pre_migration` pinned, 3 `pre_destructive`, 10 `daily_verified`),
 *     and two-phase `import_staging` recovery journal.
 */

import type { PlayerSaveData, SavedAiriNote } from '../types/kanji';
import type {
  CommitReceipt,
  DeviceInstallationRecord,
  DurabilityLevel,
  ImportStagingRecord,
  LedgerEventV2,
  MonthlyObservatorySnapshotV1,
  RecoverySnapshotKind,
  RecoverySnapshotMeta,
  RecoverySnapshotRecord,
  SyncVector,
  SyncVectorRange,
} from '../types/lifelongProfile';
import { advanceHlc, computeStudyDayKey, getLocalTzOffsetMin } from './hlcClock';

export const LIFELONG_IDB_NAME = 'kurogane_lifelong_v1';
export const LIFELONG_IDB_VERSION = 1;
export const COMMIT_LOCK_NAME = 'kurogane_commit_v1';
export const PROFILE_SYNC_CHANNEL = 'kurogane_profile_sync_v1';

export const DEVICE_INSTALL_KEY = 'kurogane_device_installation_v1';
export const WAL_META_KEY = 'kurogane_wal_meta_v1';
export const WAL_CHUNK_PREFIX = 'kurogane_wal_chunk_';
export const QUARANTINE_RAW_PREFIX = 'kurogane_quarantine_raw_';

export const WAL_CHUNK_SIZE = 64;
export const MIN_LOCALSTORAGE_RESERVE_BYTES = 128 * 1024;
const DEFAULT_LOCALSTORAGE_QUOTA_BYTES = 4_800_000;

export const STORE_DEVICE_AUTHORITY = 'device_authority';
export const STORE_PROFILE_AUTHORITY = 'profile_authority';
export const STORE_LEDGER_EVENTS = 'ledger_events';
export const STORE_AIRI_MEMORIES = 'airi_memories_archive';
export const STORE_MONTHLY_SNAPSHOTS = 'monthly_snapshots';
export const STORE_RECOVERY_SNAPSHOTS = 'recovery_snapshots';
export const STORE_IMPORT_STAGING = 'import_staging';
export const STORE_FS_HANDLES = 'fs_backup_handles';

// =============================================================================
// 1. DETERMINISTIC HASH & UUID UTILITIES (BROWSER + NODE ESM)
// =============================================================================

export function fnv1a32Hex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function generateRandomId(prefix: string): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}_${cryptoObj.randomUUID()}`;
  }
  const bytes = new Uint8Array(16);
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// =============================================================================
// 2. GAP-AWARE SYNC VECTOR ALGEBRA (EXACT SEQUENCE INTERVAL TRACKING & HEALING)
// =============================================================================

function normalizeGaps(
  contiguousSeq: number,
  maxSeenSeq: number,
  gaps?: Array<[number, number]>
): { contiguousSeq: number; maxSeenSeq: number; gaps?: Array<[number, number]> } {
  if (maxSeenSeq <= 0) return { contiguousSeq: 0, maxSeenSeq: 0 };
  const valid = (gaps ?? [])
    .filter(([a, b]) => Number.isInteger(a) && Number.isInteger(b) && a <= b && b < maxSeenSeq && b > contiguousSeq)
    .map(([a, b]): [number, number] => [Math.max(contiguousSeq + 1, a), Math.min(maxSeenSeq - 1, b)])
    .sort((x, y) => x[0] - y[0]);

  const merged: Array<[number, number]> = [];
  for (const [a, b] of valid) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1] + 1) {
      last[1] = Math.max(last[1], b);
    } else {
      merged.push([a, b]);
    }
  }

  let nextContiguous = contiguousSeq;
  if (merged.length === 0) {
    nextContiguous = maxSeenSeq;
  } else if (merged[0][0] > nextContiguous + 1) {
    nextContiguous = merged[0][0] - 1;
  }

  return {
    contiguousSeq: nextContiguous,
    maxSeenSeq,
    ...(merged.length > 0 ? { gaps: merged } : {}),
  };
}

export function isSeqPresentInRange(range: SyncVectorRange | undefined, seq: number): boolean {
  if (!range || seq <= 0) return false;
  if (seq <= range.contiguousSeq) return true;
  if (seq > range.maxSeenSeq) return false;
  if (!range.gaps || range.gaps.length === 0) return true;
  for (const [a, b] of range.gaps) {
    if (seq >= a && seq <= b) return false;
  }
  return true;
}

export function isSeqPresentInSyncVector(
  vector: SyncVector | undefined,
  deviceId: string,
  seq: number
): boolean {
  return isSeqPresentInRange(vector?.[deviceId], seq);
}

export function recordSeqInRange(prev: SyncVectorRange | undefined, seq: number): SyncVectorRange {
  if (!Number.isInteger(seq) || seq <= 0) {
    return prev ? normalizeGaps(prev.contiguousSeq, prev.maxSeenSeq, prev.gaps) : { contiguousSeq: 0, maxSeenSeq: 0 };
  }
  if (!prev || prev.maxSeenSeq === 0) {
    if (seq === 1) return { contiguousSeq: 1, maxSeenSeq: 1 };
    return { contiguousSeq: 0, maxSeenSeq: seq, gaps: [[1, seq - 1]] };
  }
  if (isSeqPresentInRange(prev, seq)) {
    return normalizeGaps(prev.contiguousSeq, prev.maxSeenSeq, prev.gaps);
  }

  const nextGaps: Array<[number, number]> = (prev.gaps ?? []).map(([a, b]) => [a, b]);
  let maxSeen = prev.maxSeenSeq;

  if (seq > maxSeen) {
    if (seq > maxSeen + 1) {
      nextGaps.push([maxSeen + 1, seq - 1]);
    }
    maxSeen = seq;
    return normalizeGaps(prev.contiguousSeq, maxSeen, nextGaps);
  }

  // seq is strictly inside a gap in (contiguousSeq, maxSeenSeq)
  const splitGaps: Array<[number, number]> = [];
  for (const [a, b] of nextGaps) {
    if (seq < a || seq > b) {
      splitGaps.push([a, b]);
    } else {
      if (seq > a) splitGaps.push([a, seq - 1]);
      if (seq < b) splitGaps.push([seq + 1, b]);
    }
  }
  return normalizeGaps(prev.contiguousSeq, maxSeen, splitGaps);
}

export function recordSeqInSyncVector(vector: SyncVector, deviceId: string, seq: number): SyncVector {
  return {
    ...vector,
    [deviceId]: recordSeqInRange(vector[deviceId], seq),
  };
}

/**
 * Exact set-theoretic union of two SyncVectorRanges:
 * An index is missing from the union iff it is missing from BOTH ranges.
 */
export function mergeSyncVectorRanges(
  a?: SyncVectorRange,
  b?: SyncVectorRange
): SyncVectorRange {
  if (!a || a.maxSeenSeq === 0) {
    return b ? normalizeGaps(b.contiguousSeq, b.maxSeenSeq, b.gaps) : { contiguousSeq: 0, maxSeenSeq: 0 };
  }
  if (!b || b.maxSeenSeq === 0) {
    return normalizeGaps(a.contiguousSeq, a.maxSeenSeq, a.gaps);
  }

  const maxSeen = Math.max(a.maxSeenSeq, b.maxSeenSeq);
  const missingOf = (r: SyncVectorRange): Array<[number, number]> => {
    const out: Array<[number, number]> = (r.gaps ?? []).map(([x, y]) => [x, y]);
    if (r.maxSeenSeq < maxSeen) {
      out.push([r.maxSeenSeq + 1, maxSeen]);
    }
    return out;
  };

  const missA = missingOf(a);
  const missB = missingOf(b);
  const commonMissing: Array<[number, number]> = [];
  for (const [a1, a2] of missA) {
    for (const [b1, b2] of missB) {
      const lo = Math.max(a1, b1);
      const hi = Math.min(a2, b2);
      if (lo <= hi) commonMissing.push([lo, hi]);
    }
  }

  return normalizeGaps(Math.max(a.contiguousSeq, b.contiguousSeq), maxSeen, commonMissing);
}

export function mergeSyncVectors(a: SyncVector | undefined, b: SyncVector | undefined): SyncVector {
  const out: SyncVector = {};
  const ids = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const devId of ids) {
    out[devId] = mergeSyncVectorRanges(a?.[devId], b?.[devId]);
  }
  return out;
}

export function hasAnySequenceGaps(vector: SyncVector | undefined): boolean {
  if (!vector) return false;
  return Object.values(vector).some((r) => Boolean(r.gaps && r.gaps.length > 0));
}

// =============================================================================
// 3. STORAGE ADAPTER INTERFACES & TRANSACTIONAL COMMAND CONTRACT
// =============================================================================

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length: number;
  key(index: number): string | null;
}

export interface AuthoritativeProfileRecord {
  id: 'active';
  saveRevision: number;
  lastHlc: string;
  save: PlayerSaveData;
}

export interface CommitCommandContext {
  deviceId: string;
  allocateSeq: () => number;
  advanceHlc: (wallNowMs?: number) => ReturnType<typeof advanceHlc>;
}

export interface CommitCommandResult {
  nextSave: PlayerSaveData;
  events: LedgerEventV2[];
  overflowNotes?: SavedAiriNote[];
  monthlySnapshot?: MonthlyObservatorySnapshotV1;
  skipRevisionBump?: boolean;
}

export type ProfileCommitCommand = (
  currentSave: PlayerSaveData | null,
  ctx: CommitCommandContext
) => CommitCommandResult;

export interface BroadcastCommitMessage {
  type: 'AUTHORITATIVE_COMMIT' | 'IMPORT_COMPLETED';
  saveRevision: number;
  hlc: string;
  senderTabId: string;
  profileId: string;
}

export interface VaultFaultConfig {
  idbUnavailable?: boolean;
  localStorageUnavailable?: boolean;
  localStorageQuotaBytes?: number;
  /** Fault injector: aborts the next IDB transaction after seq allocation / before commit. */
  abortNextTransaction?: boolean;
  /** Fault injector: throws during localStorage mirror write. */
  failNextMirrorWrite?: boolean;
}

interface WalMetaRecord {
  schema: 1;
  chunkCount: number;
  totalEvents: number;
  updatedAt: number;
}

// =============================================================================
// 4. SHARED SERIALIZED LOCK & IN-MEMORY ACID BACKEND (NODE TESTS + FALLBACK)
// =============================================================================

class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const prev = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

export interface BackingMemoryState {
  device: DeviceInstallationRecord | null;
  profile: AuthoritativeProfileRecord | null;
  events: Map<string, LedgerEventV2>;
  airiNotes: Map<string, SavedAiriNote>;
  monthlySnapshots: Map<string, MonthlyObservatorySnapshotV1>;
  recoverySnapshots: Map<string, RecoverySnapshotRecord>;
  importStaging: ImportStagingRecord | null;
  fsHandles: Map<string, unknown>;
  activeShadowSlot: 'shadow_slot_a' | 'shadow_slot_b';
  mutex: AsyncMutex;
  listeners: Set<(msg: BroadcastCommitMessage) => void>;
}

export function createBackingMemoryState(): BackingMemoryState {
  return {
    device: null,
    profile: null,
    events: new Map(),
    airiNotes: new Map(),
    monthlySnapshots: new Map(),
    recoverySnapshots: new Map(),
    importStaging: null,
    fsHandles: new Map(),
    activeShadowSlot: 'shadow_slot_a',
    mutex: new AsyncMutex(),
    listeners: new Set(),
  };
}

function deepClone<T>(val: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(val);
  }
  return JSON.parse(JSON.stringify(val)) as T;
}

function estimateStorageUsedBytes(ls: StorageLike): number {
  let total = 0;
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (!k) continue;
    const v = ls.getItem(k);
    total += (k.length + (v ? v.length : 0)) * 2;
  }
  return total;
}

// =============================================================================
// 5. LIFELONG TRANSACTIONAL VAULT (BROWSER IDB + WEB LOCKS + LOSSLESS WAL)
// =============================================================================

export interface LifelongVaultOptions {
  /** Use real browser IndexedDB when available; default true in browser, false in Node. */
  useBrowserIdb?: boolean;
  /** Shared in-memory ACID state (allows multiple simulated tabs to share one backing store in tests!). */
  sharedMemory?: BackingMemoryState;
  /** Optional injected localStorage implementation for isolated tests. */
  storage?: StorageLike | null;
  /** Optional fault injection config for adversarial tests. */
  faults?: VaultFaultConfig;
  /** Optional localStorage save key (defaults to kurogane_kanji_save_v1). */
  saveStorageKey?: string;
  /** Optional save serializer for localStorage mirror projection. */
  encodeMirror?: (save: PlayerSaveData) => string;
  /** Distinct tab identifier for BroadcastChannel loop avoidance. */
  tabId?: string;
}

export class LifelongVault {
  readonly tabId: string;
  readonly faults: VaultFaultConfig;
  private readonly useBrowserIdb: boolean;
  private readonly mem: BackingMemoryState;
  private readonly storageOverride: StorageLike | null | undefined;
  private readonly saveStorageKey: string;
  private readonly encodeMirror: (save: PlayerSaveData) => string;
  private readonly localMutex = new AsyncMutex();

  private dbPromise: Promise<IDBDatabase> | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private localSubscribers = new Set<(msg: BroadcastCommitMessage) => void>();

  /** Lossless RAM recovery buffer active only in PROTECTED_VOLATILE_HALT. */
  private volatileSave: PlayerSaveData | null = null;
  private volatileDevice: DeviceInstallationRecord | null = null;
  private volatileEvents: LedgerEventV2[] = [];
  private volatileOverflowNotes: SavedAiriNote[] = [];
  private volatileHalted = false;
  private lastReceipt: CommitReceipt | null = null;

  constructor(options: LifelongVaultOptions = {}) {
    this.tabId = options.tabId ?? generateRandomId('tab');
    this.faults = options.faults ?? {};
    this.mem = options.sharedMemory ?? createBackingMemoryState();
    this.storageOverride = options.storage;
    this.saveStorageKey = options.saveStorageKey ?? 'kurogane_kanji_save_v1';
    this.encodeMirror = options.encodeMirror ?? ((s) => JSON.stringify(s));
    const hasBrowserIdb =
      typeof indexedDB !== 'undefined' &&
      typeof window !== 'undefined' &&
      !options.sharedMemory;
    this.useBrowserIdb = options.useBrowserIdb ?? hasBrowserIdb;

    if (this.useBrowserIdb && typeof BroadcastChannel !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel(PROFILE_SYNC_CHANNEL);
        this.broadcastChannel.onmessage = (ev: MessageEvent<BroadcastCommitMessage>) => {
          const msg = ev.data;
          if (!msg || msg.senderTabId === this.tabId) return;
          for (const cb of this.localSubscribers) cb(msg);
        };
      } catch {
        this.broadcastChannel = null;
      }
    } else {
      const forward = (msg: BroadcastCommitMessage) => {
        if (msg.senderTabId === this.tabId) return;
        for (const cb of this.localSubscribers) cb(msg);
      };
      this.mem.listeners.add(forward);
    }
  }

  private getStorage(): StorageLike | null {
    if (this.faults.localStorageUnavailable) return null;
    if (this.storageOverride !== undefined) return this.storageOverride;
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    return null;
  }

  private getQuotaLimitBytes(): number {
    return this.faults.localStorageQuotaBytes ?? DEFAULT_LOCALSTORAGE_QUOTA_BYTES;
  }

  private async withExclusiveLock<T>(fn: () => Promise<T>): Promise<T> {
    if (
      this.useBrowserIdb &&
      typeof navigator !== 'undefined' &&
      navigator.locks &&
      typeof navigator.locks.request === 'function'
    ) {
      return navigator.locks.request(COMMIT_LOCK_NAME, { mode: 'exclusive' }, () =>
        this.localMutex.runExclusive(fn)
      );
    }
    return this.mem.mutex.runExclusive(fn);
  }

  private openBrowserDb(): Promise<IDBDatabase> {
    if (this.faults.idbUnavailable) {
      return Promise.reject(new Error('IndexedDB unavailable (simulated/blocked)'));
    }
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      try {
        const req = indexedDB.open(LIFELONG_IDB_NAME, LIFELONG_IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_DEVICE_AUTHORITY)) {
            db.createObjectStore(STORE_DEVICE_AUTHORITY, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_PROFILE_AUTHORITY)) {
            db.createObjectStore(STORE_PROFILE_AUTHORITY, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_LEDGER_EVENTS)) {
            const store = db.createObjectStore(STORE_LEDGER_EVENTS, { keyPath: 'eventUid' });
            store.createIndex('by_day', 'studyDay', { unique: false });
            store.createIndex('by_arena', 'arena', { unique: false });
            store.createIndex('by_hlc', 'hlc', { unique: false });
            store.createIndex('by_primary_uri', 'primaryUri', { unique: false });
            store.createIndex('by_skill_uri', 'skillUris', { unique: false, multiEntry: true });
          }
          if (!db.objectStoreNames.contains(STORE_AIRI_MEMORIES)) {
            const store = db.createObjectStore(STORE_AIRI_MEMORIES, { keyPath: 'id' });
            store.createIndex('by_saved_at', 'savedAt', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORE_MONTHLY_SNAPSHOTS)) {
            db.createObjectStore(STORE_MONTHLY_SNAPSHOTS, { keyPath: 'month' });
          }
          if (!db.objectStoreNames.contains(STORE_RECOVERY_SNAPSHOTS)) {
            const store = db.createObjectStore(STORE_RECOVERY_SNAPSHOTS, { keyPath: 'id' });
            store.createIndex('by_created', 'createdAt', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORE_IMPORT_STAGING)) {
            db.createObjectStore(STORE_IMPORT_STAGING, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_FS_HANDLES)) {
            db.createObjectStore(STORE_FS_HANDLES, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          this.dbPromise = null;
          reject(req.error ?? new Error('Failed to open IndexedDB'));
        };
        req.onblocked = () => {
          this.dbPromise = null;
          reject(new Error('IndexedDB open blocked'));
        };
      } catch (err) {
        this.dbPromise = null;
        reject(err);
      }
    });
    return this.dbPromise;
  }

  subscribeRemoteCommits(cb: (msg: BroadcastCommitMessage) => void): () => void {
    this.localSubscribers.add(cb);
    return () => {
      this.localSubscribers.delete(cb);
    };
  }

  private emitBroadcast(msg: BroadcastCommitMessage): void {
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(msg);
      } catch {
        // Channel closed
      }
    } else {
      for (const listener of this.mem.listeners) listener(msg);
    }
  }

  getLastReceipt(): CommitReceipt | null {
    return this.lastReceipt;
  }

  isHalted(): boolean {
    return this.volatileHalted;
  }

  getVolatileRecoveryBuffer(): {
    save: PlayerSaveData | null;
    events: LedgerEventV2[];
    overflowNotes: SavedAiriNote[];
  } {
    return {
      save: this.volatileSave,
      events: [...this.volatileEvents],
      overflowNotes: [...this.volatileOverflowNotes],
    };
  }

  clearVolatileHalt(): void {
    this.volatileHalted = false;
  }

  async requestPersistentStorage(): Promise<{ persisted: boolean; supported: boolean }> {
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.storage &&
        typeof navigator.storage.persist === 'function'
      ) {
        const persisted = await navigator.storage.persist();
        return { persisted, supported: true };
      }
    } catch {
      // Ignore permission rejection
    }
    return { persisted: false, supported: false };
  }

  // ---------------------------------------------------------------------------
  // 5A. DEVICE INSTALLATION RECORD (NEVER OVERWRITTEN BY PROFILE IMPORT)
  // ---------------------------------------------------------------------------

  private readLocalStorageDevice(): DeviceInstallationRecord | null {
    const ls = this.getStorage();
    if (!ls) return null;
    try {
      const raw = ls.getItem(DEVICE_INSTALL_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<DeviceInstallationRecord>;
      if (
        parsed &&
        typeof parsed.deviceId === 'string' &&
        parsed.deviceId.length >= 6 &&
        typeof parsed.nextSeq === 'number' &&
        Number.isInteger(parsed.nextSeq) &&
        parsed.nextSeq >= 1
      ) {
        return {
          schema: 1,
          deviceId: parsed.deviceId,
          nextSeq: parsed.nextSeq,
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
        };
      }
    } catch {
      // Ignore malformed device key
    }
    return null;
  }

  private writeLocalStorageDevice(rec: DeviceInstallationRecord): void {
    const ls = this.getStorage();
    if (!ls) return;
    try {
      ls.setItem(DEVICE_INSTALL_KEY, JSON.stringify(rec));
    } catch {
      // Ignore secondary mirror failure
    }
  }

  async getOrCreateDeviceRecord(): Promise<DeviceInstallationRecord> {
    return this.withExclusiveLock(async () => {
      if (!this.faults.idbUnavailable) {
        if (this.useBrowserIdb) {
          try {
            const db = await this.openBrowserDb();
            return await new Promise<DeviceInstallationRecord>((resolve, reject) => {
              const tx = db.transaction([STORE_DEVICE_AUTHORITY], 'readwrite');
              const store = tx.objectStore(STORE_DEVICE_AUTHORITY);
              const req = store.get('local');
              let result!: DeviceInstallationRecord;
              req.onsuccess = () => {
                const existing = req.result as (DeviceInstallationRecord & { id: string }) | undefined;
                if (existing && typeof existing.deviceId === 'string') {
                  result = {
                    schema: 1,
                    deviceId: existing.deviceId,
                    nextSeq: existing.nextSeq,
                    createdAt: existing.createdAt,
                  };
                } else {
                  const fromLs = this.readLocalStorageDevice();
                  result = fromLs ?? {
                    schema: 1,
                    deviceId: generateRandomId('dev'),
                    nextSeq: 1,
                    createdAt: Date.now(),
                  };
                  store.put({ id: 'local', ...result });
                }
              };
              tx.oncomplete = () => {
                this.writeLocalStorageDevice(result);
                resolve(result);
              };
              tx.onerror = () => reject(tx.error ?? new Error('Device read failed'));
              tx.onabort = () => reject(tx.error ?? new Error('Device tx aborted'));
            });
          } catch {
            // Fall through to localStorage fallback
          }
        } else {
          if (!this.mem.device) {
            this.mem.device = this.readLocalStorageDevice() ?? {
              schema: 1,
              deviceId: generateRandomId('dev'),
              nextSeq: 1,
              createdAt: Date.now(),
            };
          }
          this.writeLocalStorageDevice(this.mem.device);
          return deepClone(this.mem.device);
        }
      }

      const fallback = this.readLocalStorageDevice() ?? {
        schema: 1,
        deviceId: generateRandomId('dev'),
        nextSeq: 1,
        createdAt: Date.now(),
      };
      this.writeLocalStorageDevice(fallback);
      return fallback;
    });
  }

  // ---------------------------------------------------------------------------
  // 5B. LOSSLESS SEGMENTED LOCALSTORAGE WAL (ZERO RAW EVENT DROPPING)
  // ---------------------------------------------------------------------------

  readLocalWalEvents(): LedgerEventV2[] {
    const ls = this.getStorage();
    if (!ls) return [...this.volatileEvents];
    const events: LedgerEventV2[] = [];
    const metaRaw = ls.getItem(WAL_META_KEY);
    let chunkCount = 0;
    if (metaRaw) {
      try {
        const meta = JSON.parse(metaRaw) as Partial<WalMetaRecord>;
        chunkCount = typeof meta.chunkCount === 'number' ? meta.chunkCount : 0;
      } catch {
        chunkCount = 0;
      }
    }
    for (let i = 0; i < chunkCount; i++) {
      const raw = ls.getItem(`${WAL_CHUNK_PREFIX}${i}`);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as LedgerEventV2[];
        if (Array.isArray(parsed)) events.push(...parsed);
      } catch {
        // Skip corrupt chunk without crashing boot
      }
    }
    return events;
  }

  private appendEventsToLocalWal(
    events: LedgerEventV2[],
    nextSave: PlayerSaveData,
    deviceRec: DeviceInstallationRecord
  ): { ok: boolean; totalWalEvents: number; errorDetail?: string } {
    const ls = this.getStorage();
    if (!ls) {
      return { ok: false, totalWalEvents: this.volatileEvents.length, errorDetail: 'localStorage unavailable' };
    }

    const encodedSave = this.encodeMirror(nextSave);
    const prevSaveRaw = ls.getItem(this.saveStorageKey) ?? '';
    const existingWal = this.readLocalWalEvents();
    const seen = new Set(existingWal.map((e) => e.eventUid));
    const additions = events.filter((e) => !seen.has(e.eventUid));
    const combined = [...existingWal, ...additions];

    // Preflight quota safety check: ensure >= 128 KB headroom remains AFTER writing
    const currentUsed = estimateStorageUsedBytes(ls);
    const saveDeltaBytes = (encodedSave.length - prevSaveRaw.length) * 2;
    const additionsBytes = JSON.stringify(additions).length * 2 + 256;
    const projectedUsed = currentUsed + Math.max(0, saveDeltaBytes) + additionsBytes;
    const quotaLimit = this.getQuotaLimitBytes();

    if (quotaLimit - projectedUsed < MIN_LOCALSTORAGE_RESERVE_BYTES) {
      return {
        ok: false,
        totalWalEvents: combined.length,
        errorDetail: `Storage reserve below 128 KB (${Math.max(0, Math.round((quotaLimit - projectedUsed) / 1024))} KB remaining)`,
      };
    }

    try {
      // Write new/updated chunks first, then meta, then device, then save mirror
      const totalChunks = Math.ceil(combined.length / WAL_CHUNK_SIZE);
      const startChunk = Math.max(0, Math.floor(existingWal.length / WAL_CHUNK_SIZE));
      for (let c = startChunk; c < totalChunks; c++) {
        const slice = combined.slice(c * WAL_CHUNK_SIZE, (c + 1) * WAL_CHUNK_SIZE);
        ls.setItem(`${WAL_CHUNK_PREFIX}${c}`, JSON.stringify(slice));
      }
      const meta: WalMetaRecord = {
        schema: 1,
        chunkCount: totalChunks,
        totalEvents: combined.length,
        updatedAt: Date.now(),
      };
      ls.setItem(WAL_META_KEY, JSON.stringify(meta));
      ls.setItem(DEVICE_INSTALL_KEY, JSON.stringify(deviceRec));
      ls.setItem(this.saveStorageKey, encodedSave);
      return { ok: true, totalWalEvents: combined.length };
    } catch (err) {
      return {
        ok: false,
        totalWalEvents: combined.length,
        errorDetail: err instanceof Error ? err.message : 'QuotaExceededError',
      };
    }
  }

  private clearLocalWalChunks(): void {
    const ls = this.getStorage();
    if (!ls) return;
    const metaRaw = ls.getItem(WAL_META_KEY);
    let chunkCount = 0;
    if (metaRaw) {
      try {
        chunkCount = (JSON.parse(metaRaw) as WalMetaRecord).chunkCount || 0;
      } catch {
        chunkCount = 0;
      }
    }
    for (let i = 0; i < chunkCount; i++) {
      try {
        ls.removeItem(`${WAL_CHUNK_PREFIX}${i}`);
      } catch {
        // ignore
      }
    }
    try {
      ls.removeItem(WAL_META_KEY);
    } catch {
      // ignore
    }
  }

  /**
   * Drains all lossless WAL chunk events from localStorage into authoritative IndexedDB
   * inside a single transaction; clears WAL chunks ONLY after tx.oncomplete + count match.
   */
  async drainLocalWalToIdb(): Promise<{ drainedCount: number }> {
    return this.withExclusiveLock(() => this.drainLocalWalUnlocked());
  }

  private async drainLocalWalUnlocked(): Promise<{ drainedCount: number }> {
    if (this.faults.idbUnavailable || this.volatileHalted) return { drainedCount: 0 };
    const walEvents = this.readLocalWalEvents();
    if (walEvents.length === 0) return { drainedCount: 0 };

    if (this.useBrowserIdb) {
      const db = await this.openBrowserDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_LEDGER_EVENTS, STORE_DEVICE_AUTHORITY], 'readwrite');
        const evStore = tx.objectStore(STORE_LEDGER_EVENTS);
        for (const ev of walEvents) {
          evStore.put(ev);
        }
        const lsDev = this.readLocalStorageDevice();
        if (lsDev) {
          const devStore = tx.objectStore(STORE_DEVICE_AUTHORITY);
          const req = devStore.get('local');
          req.onsuccess = () => {
            const cur = req.result as (DeviceInstallationRecord & { id: string }) | undefined;
            const mergedSeq = Math.max(cur?.nextSeq ?? 1, lsDev.nextSeq);
            devStore.put({
              id: 'local',
              schema: 1,
              deviceId: cur?.deviceId ?? lsDev.deviceId,
              nextSeq: mergedSeq,
              createdAt: cur?.createdAt ?? lsDev.createdAt,
            });
          };
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('WAL drain failed'));
        tx.onabort = () => reject(tx.error ?? new Error('WAL drain aborted'));
      });
      // Verify all drained eventUids exist before clearing localStorage WAL chunks
      const allInIdb = await this.getAllLedgerEventsUnlocked();
      const idbSet = new Set(allInIdb.map((e) => e.eventUid));
      if (walEvents.every((e) => idbSet.has(e.eventUid))) {
        this.clearLocalWalChunks();
        return { drainedCount: walEvents.length };
      }
      return { drainedCount: 0 };
    }

    // In-memory ACID store drain
    for (const ev of walEvents) {
      this.mem.events.set(ev.eventUid, deepClone(ev));
    }
    const lsDev = this.readLocalStorageDevice();
    if (lsDev) {
      this.mem.device = {
        schema: 1,
        deviceId: this.mem.device?.deviceId ?? lsDev.deviceId,
        nextSeq: Math.max(this.mem.device?.nextSeq ?? 1, lsDev.nextSeq),
        createdAt: this.mem.device?.createdAt ?? lsDev.createdAt,
      };
    }
    this.clearLocalWalChunks();
    return { drainedCount: walEvents.length };
  }

  // ---------------------------------------------------------------------------
  // 5C. AUTHORITATIVE SINGLE-TRANSACTION PROFILE COMMIT
  // ---------------------------------------------------------------------------

  private projectMirrorToLocalStorage(nextSave: PlayerSaveData, deviceRec: DeviceInstallationRecord): void {
    const ls = this.getStorage();
    if (!ls || this.faults.failNextMirrorWrite) {
      if (this.faults.failNextMirrorWrite) this.faults.failNextMirrorWrite = false;
      return;
    }
    try {
      const nextRev = nextSave.profileMeta?.saveRevision ?? 0;
      const existingRaw = ls.getItem(this.saveStorageKey);
      if (existingRaw) {
        try {
          const parsed = JSON.parse(existingRaw) as Partial<PlayerSaveData>;
          const existingRev = parsed?.profileMeta?.saveRevision ?? 0;
          const sameProfile =
            parsed?.profileMeta?.profileId &&
            parsed.profileMeta.profileId === nextSave.profileMeta?.profileId;
          if (sameProfile && existingRev > nextRev) {
            return; // Never overwrite a newer revision in fast-boot cache
          }
        } catch {
          // Overwrite stale/unparseable mirror only when IDB is authoritative
        }
      }
      ls.setItem(this.saveStorageKey, this.encodeMirror(nextSave));
      ls.setItem(DEVICE_INSTALL_KEY, JSON.stringify(deviceRec));
    } catch {
      // Derived fast-boot mirror failure does not invalidate authoritative IDB commit
    }
  }

  /**
   * Executes a deterministic mutation command inside an exclusive serialized ACID transaction:
   *   1. Allocates monotonic `deviceSeq` inside `device_authority`.
   *   2. Reads latest committed `profile_authority['active']` (never stale React closures!).
   *   3. Applies `command(currentSave, ctx)` and bumps `saveRevision` atomically.
   *   4. Inserts brand-new events via strict `.add()` (rejecting any duplicate `eventUid`).
   *   5. Commits all stores on `tx.oncomplete`, then mirrors to `localStorage` & `BroadcastChannel`.
   */
  async commitProfileCommand(
    command: ProfileCommitCommand,
    fallbackBaseSave?: PlayerSaveData
  ): Promise<{ save: PlayerSaveData; events: LedgerEventV2[]; receipt: CommitReceipt }> {
    return this.withExclusiveLock(async () => {
      // A halted profile has unsaved RAM rows. Keep the export buffer and
      // its sequence watermark intact until explicit recovery.
      if (!this.volatileHalted && !this.faults.idbUnavailable) {
        try {
          // Resume the WAL sequence and raw rows under the same writer lock.
          // If IDB is still blocked, the command goes through the WAL again.
          if (this.lastReceipt?.level === 'DEGRADED_LOCAL_WAL_COMPLETE') {
            await this.drainLocalWalUnlocked();
          }
          const res = this.useBrowserIdb
            ? await this.commitViaBrowserIdb(command, fallbackBaseSave)
            : await this.commitViaMemoryAcid(command, fallbackBaseSave);

          this.volatileHalted = false;
          this.volatileSave = null;
          this.volatileDevice = null;
          this.projectMirrorToLocalStorage(res.save, res.deviceRec);

          const receipt: CommitReceipt = {
            level: 'DURABLE_LOCAL_TRANSACTIONAL',
            saveRevision: res.save.profileMeta?.saveRevision ?? 0,
            hlc: res.save.profileMeta?.lastHlc ?? '',
            unarchivedEventCount: 0,
          };
          this.lastReceipt = receipt;

          this.emitBroadcast({
            type: 'AUTHORITATIVE_COMMIT',
            saveRevision: receipt.saveRevision,
            hlc: receipt.hlc,
            senderTabId: this.tabId,
            profileId: res.save.profileMeta?.profileId ?? '',
          });

          return { save: res.save, events: res.events, receipt };
        } catch (err) {
          // If an explicit transaction abort happened, rethrow or fall back cleanly without mutating authority
          if (err instanceof Error && err.message.startsWith('TX_ABORTED:')) {
            throw err;
          }
          // Otherwise IDB became unavailable -> fall through to Lossless Degraded WAL
        }
      }

      // 2. Degraded Fallback Path: Lossless Segmented localStorage WAL (ZERO EVENT DROPPING)
      const baseSave = this.volatileSave ?? fallbackBaseSave ?? null;
      const devRec: DeviceInstallationRecord = this.volatileDevice ?? this.readLocalStorageDevice() ?? {
        schema: 1,
        deviceId: generateRandomId('dev'),
        nextSeq: 1,
        createdAt: Date.now(),
      };
      const workingDev = { ...devRec };
      let currentHlc = baseSave?.profileMeta?.lastHlc ?? '';

      const ctx: CommitCommandContext = {
        deviceId: workingDev.deviceId,
        allocateSeq: () => {
          const seq = workingDev.nextSeq;
          workingDev.nextSeq += 1;
          return seq;
        },
        advanceHlc: (wallNowMs = Date.now()) => {
          const adv = advanceHlc(wallNowMs, currentHlc, workingDev.deviceId);
          currentHlc = adv.hlc;
          return adv;
        },
      };

      const cmdRes = command(baseSave, ctx);
      const nextSave = this.finalizeRevisionAndSyncVector(baseSave, cmdRes, currentHlc);

      const walAttempt = this.volatileHalted
        ? { ok: false, totalWalEvents: 0, errorDetail: 'Export pending recovery data first.' }
        : this.appendEventsToLocalWal(cmdRes.events, nextSave, workingDev);
      if (walAttempt.ok) {
        const receipt: CommitReceipt = {
          level: 'DEGRADED_LOCAL_WAL_COMPLETE',
          saveRevision: nextSave.profileMeta?.saveRevision ?? 0,
          hlc: nextSave.profileMeta?.lastHlc ?? currentHlc,
          unarchivedEventCount: walAttempt.totalWalEvents,
          errorDetail: 'IndexedDB unavailable; all raw events preserved losslessly in Local WAL.',
        };
        this.lastReceipt = receipt;
        return { save: nextSave, events: cmdRes.events, receipt };
      }

      // 3. Protected Volatile Halt: Quota exhausted or storage completely blocked.
      // NEVER drop raw events — preserve 100% in RAM and signal explicit recovery export!
      this.volatileHalted = true;
      this.volatileSave = deepClone(nextSave);
      this.volatileDevice = workingDev;
      const existingUids = new Set(this.volatileEvents.map((e) => e.eventUid));
      for (const ev of cmdRes.events) {
        if (!existingUids.has(ev.eventUid)) {
          this.volatileEvents.push(deepClone(ev));
          existingUids.add(ev.eventUid);
        }
      }
      if (cmdRes.overflowNotes?.length) {
        const existingNotes = new Set(this.volatileOverflowNotes.map((n) => n.id));
        for (const n of cmdRes.overflowNotes) {
          if (!existingNotes.has(n.id)) {
            this.volatileOverflowNotes.push(deepClone(n));
            existingNotes.add(n.id);
          }
        }
      }

      const totalUnarchived = this.readLocalWalEvents().length + this.volatileEvents.length;
      const receipt: CommitReceipt = {
        level: 'PROTECTED_VOLATILE_HALT',
        saveRevision: nextSave.profileMeta?.saveRevision ?? 0,
        hlc: nextSave.profileMeta?.lastHlc ?? currentHlc,
        unarchivedEventCount: totalUnarchived,
        errorDetail: walAttempt.errorDetail ?? 'Browser storage unavailable',
      };
      this.lastReceipt = receipt;
      return { save: nextSave, events: cmdRes.events, receipt };
    });
  }

  private finalizeRevisionAndSyncVector(
    prevSave: PlayerSaveData | null,
    cmdRes: CommitCommandResult,
    lastHlc: string
  ): PlayerSaveData {
    const prevRev = prevSave?.profileMeta?.saveRevision ?? 0;
    const targetRev = cmdRes.skipRevisionBump
      ? Math.max(prevRev, cmdRes.nextSave.profileMeta?.saveRevision ?? prevRev)
      : Math.max(prevRev, cmdRes.nextSave.profileMeta?.saveRevision ?? prevRev) + 1;

    let syncVector: SyncVector = { ...(cmdRes.nextSave.profileMeta?.syncVector ?? prevSave?.profileMeta?.syncVector ?? {}) };
    for (const ev of cmdRes.events) {
      syncVector = recordSeqInSyncVector(syncVector, ev.deviceId, ev.deviceSeq);
    }

    const existingMeta = cmdRes.nextSave.profileMeta ?? prevSave?.profileMeta;
    const resolvedHlc =
      lastHlc ||
      cmdRes.nextSave.profileMeta?.lastHlc ||
      prevSave?.profileMeta?.lastHlc ||
      advanceHlc(Date.now(), null, 'dev_init').hlc;

    return {
      ...cmdRes.nextSave,
      profileMeta: existingMeta
        ? {
            ...existingMeta,
            saveRevision: targetRev,
            lastHlc: resolvedHlc,
            syncVector,
          }
        : {
            schema: 1,
            profileId: generateRandomId('prf'),
            createdAt: Date.now(),
            saveRevision: targetRev,
            lastHlc: resolvedHlc,
            syncVector,
            rolloverHour: 4,
          },
    };
  }

  private async commitViaBrowserIdb(
    command: ProfileCommitCommand,
    fallbackBaseSave?: PlayerSaveData
  ): Promise<{ save: PlayerSaveData; events: LedgerEventV2[]; deviceRec: DeviceInstallationRecord }> {
    const db = await this.openBrowserDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        [
          STORE_DEVICE_AUTHORITY,
          STORE_PROFILE_AUTHORITY,
          STORE_LEDGER_EVENTS,
          STORE_AIRI_MEMORIES,
          STORE_MONTHLY_SNAPSHOTS,
        ],
        'readwrite'
      );
      const devStore = tx.objectStore(STORE_DEVICE_AUTHORITY);
      const profStore = tx.objectStore(STORE_PROFILE_AUTHORITY);
      const evStore = tx.objectStore(STORE_LEDGER_EVENTS);
      const memStore = tx.objectStore(STORE_AIRI_MEMORIES);
      const snapStore = tx.objectStore(STORE_MONTHLY_SNAPSHOTS);

      let committedSave!: PlayerSaveData;
      let committedEvents: LedgerEventV2[] = [];
      let committedDev!: DeviceInstallationRecord;

      const devReq = devStore.get('local');
      devReq.onsuccess = () => {
        const existingDev = devReq.result as (DeviceInstallationRecord & { id: string }) | undefined;
        const devRec: DeviceInstallationRecord = existingDev
          ? {
              schema: 1,
              deviceId: existingDev.deviceId,
              nextSeq: existingDev.nextSeq,
              createdAt: existingDev.createdAt,
            }
          : this.readLocalStorageDevice() ?? {
              schema: 1,
              deviceId: generateRandomId('dev'),
              nextSeq: 1,
              createdAt: Date.now(),
            };

        const profReq = profStore.get('active');
        profReq.onsuccess = () => {
          try {
            const existingProf = profReq.result as AuthoritativeProfileRecord | undefined;
            const currentSave = existingProf?.save ?? fallbackBaseSave ?? null;
            let currentHlc = existingProf?.lastHlc ?? currentSave?.profileMeta?.lastHlc ?? '';

            const ctx: CommitCommandContext = {
              deviceId: devRec.deviceId,
              allocateSeq: () => {
                const seq = devRec.nextSeq;
                devRec.nextSeq += 1;
                return seq;
              },
              advanceHlc: (wallNowMs = Date.now()) => {
                const adv = advanceHlc(wallNowMs, currentHlc, devRec.deviceId);
                currentHlc = adv.hlc;
                return adv;
              },
            };

            const cmdRes = command(currentSave, ctx);
            if (this.faults.abortNextTransaction) {
              this.faults.abortNextTransaction = false;
              tx.abort();
              return;
            }

            const nextSave = this.finalizeRevisionAndSyncVector(currentSave, cmdRes, currentHlc);
            devStore.put({ id: 'local', ...devRec });
            for (const ev of cmdRes.events) {
              // Strict .add() rejects duplicate eventUids inside the ACID transaction
              evStore.add(ev);
            }
            if (cmdRes.overflowNotes?.length) {
              for (const note of cmdRes.overflowNotes) {
                memStore.put(note);
              }
            }
            if (cmdRes.monthlySnapshot) {
              snapStore.put(cmdRes.monthlySnapshot);
            }
            profStore.put({
              id: 'active',
              saveRevision: nextSave.profileMeta!.saveRevision,
              lastHlc: nextSave.profileMeta!.lastHlc,
              save: nextSave,
            } satisfies AuthoritativeProfileRecord);

            committedSave = nextSave;
            committedEvents = cmdRes.events;
            committedDev = devRec;
          } catch (err) {
            try {
              tx.abort();
            } catch {
              // ignore
            }
            reject(err);
          }
        };
      };

      tx.oncomplete = () =>
        resolve({ save: committedSave, events: committedEvents, deviceRec: committedDev });
      tx.onabort = () => reject(new Error(`TX_ABORTED:${tx.error?.message ?? 'Transaction aborted'}`));
      tx.onerror = () => reject(new Error(`TX_ABORTED:${tx.error?.message ?? 'Transaction error'}`));
    });
  }

  /**
   * Faithful ACID multi-store in-memory transaction (copy-on-write staging with full atomic
   * rollback on abort or duplicate `.add()` key violation). Enables true concurrency and
   * fault-injection testing under Node ESM!
   */
  private async commitViaMemoryAcid(
    command: ProfileCommitCommand,
    fallbackBaseSave?: PlayerSaveData
  ): Promise<{ save: PlayerSaveData; events: LedgerEventV2[]; deviceRec: DeviceInstallationRecord }> {
    // Yield a microtask so concurrent callers genuinely interleave on the shared mutex
    await Promise.resolve();

    const stagedDev: DeviceInstallationRecord = this.mem.device
      ? deepClone(this.mem.device)
      : this.readLocalStorageDevice() ?? {
          schema: 1,
          deviceId: generateRandomId('dev'),
          nextSeq: 1,
          createdAt: Date.now(),
        };
    const currentSave = this.mem.profile?.save ? deepClone(this.mem.profile.save) : fallbackBaseSave ? deepClone(fallbackBaseSave) : null;
    let currentHlc = this.mem.profile?.lastHlc ?? currentSave?.profileMeta?.lastHlc ?? '';

    const ctx: CommitCommandContext = {
      deviceId: stagedDev.deviceId,
      allocateSeq: () => {
        const seq = stagedDev.nextSeq;
        stagedDev.nextSeq += 1;
        return seq;
      },
      advanceHlc: (wallNowMs = Date.now()) => {
        const adv = advanceHlc(wallNowMs, currentHlc, stagedDev.deviceId);
        currentHlc = adv.hlc;
        return adv;
      },
    };

    const cmdRes = command(currentSave, ctx);

    // Fault injection: abort mid-transaction AFTER sequence allocation, BEFORE commit!
    if (this.faults.abortNextTransaction) {
      this.faults.abortNextTransaction = false;
      throw new Error('TX_ABORTED:Injected mid-transaction abort');
    }

    // Strict .add() uniqueness constraint check before mutating any shared store
    const stagedBatchUids = new Set<string>();
    for (const ev of cmdRes.events) {
      if (this.mem.events.has(ev.eventUid) || stagedBatchUids.has(ev.eventUid)) {
        throw new Error(`TX_ABORTED:ConstraintError duplicate eventUid ${ev.eventUid}`);
      }
      stagedBatchUids.add(ev.eventUid);
    }

    const nextSave = this.finalizeRevisionAndSyncVector(currentSave, cmdRes, currentHlc);

    // Atomic commit across all stores simultaneously
    this.mem.device = stagedDev;
    for (const ev of cmdRes.events) {
      this.mem.events.set(ev.eventUid, deepClone(ev));
    }
    if (cmdRes.overflowNotes?.length) {
      for (const note of cmdRes.overflowNotes) {
        this.mem.airiNotes.set(note.id, deepClone(note));
      }
    }
    if (cmdRes.monthlySnapshot) {
      this.mem.monthlySnapshots.set(cmdRes.monthlySnapshot.month, deepClone(cmdRes.monthlySnapshot));
    }
    this.mem.profile = {
      id: 'active',
      saveRevision: nextSave.profileMeta!.saveRevision,
      lastHlc: nextSave.profileMeta!.lastHlc,
      save: deepClone(nextSave),
    };

    return { save: nextSave, events: deepClone(cmdRes.events), deviceRec: deepClone(stagedDev) };
  }

  // ---------------------------------------------------------------------------
  // 5D. READ & BULK ARCHIVE OPERATIONS
  // ---------------------------------------------------------------------------

  async readAuthoritativeProfile(): Promise<AuthoritativeProfileRecord | null> {
    if (this.faults.idbUnavailable) return null;
    if (this.useBrowserIdb) {
      try {
        const db = await this.openBrowserDb();
        return await new Promise<AuthoritativeProfileRecord | null>((resolve, reject) => {
          const tx = db.transaction([STORE_PROFILE_AUTHORITY], 'readonly');
          const req = tx.objectStore(STORE_PROFILE_AUTHORITY).get('active');
          req.onsuccess = () => resolve((req.result as AuthoritativeProfileRecord | undefined) ?? null);
          req.onerror = () => reject(req.error);
        });
      } catch {
        return null;
      }
    }
    return this.mem.profile ? deepClone(this.mem.profile) : null;
  }

  private async getAllLedgerEventsUnlocked(): Promise<LedgerEventV2[]> {
    const walEvents = this.readLocalWalEvents();
    const map = new Map<string, LedgerEventV2>();

    if (!this.faults.idbUnavailable) {
      if (this.useBrowserIdb) {
        try {
          const db = await this.openBrowserDb();
          const idbEvents = await new Promise<LedgerEventV2[]>((resolve, reject) => {
            const tx = db.transaction([STORE_LEDGER_EVENTS], 'readonly');
            const req = tx.objectStore(STORE_LEDGER_EVENTS).getAll();
            req.onsuccess = () => resolve((req.result as LedgerEventV2[]) ?? []);
            req.onerror = () => reject(req.error);
          });
          for (const ev of idbEvents) map.set(ev.eventUid, ev);
        } catch {
          // Fall back to WAL + RAM
        }
      } else {
        for (const ev of this.mem.events.values()) map.set(ev.eventUid, deepClone(ev));
      }
    }

    for (const ev of walEvents) map.set(ev.eventUid, ev);
    for (const ev of this.volatileEvents) map.set(ev.eventUid, deepClone(ev));

    return Array.from(map.values()).sort((a, b) =>
      a.hlc === b.hlc ? a.eventUid.localeCompare(b.eventUid) : a.hlc < b.hlc ? -1 : 1
    );
  }

  async getAllLedgerEvents(): Promise<LedgerEventV2[]> {
    return this.getAllLedgerEventsUnlocked();
  }

  async getEventsBySkillUri(canonicalUri: string): Promise<LedgerEventV2[]> {
    if (!this.faults.idbUnavailable && this.useBrowserIdb) {
      try {
        const db = await this.openBrowserDb();
        const rows = await new Promise<LedgerEventV2[]>((resolve, reject) => {
          const tx = db.transaction([STORE_LEDGER_EVENTS], 'readonly');
          const idx = tx.objectStore(STORE_LEDGER_EVENTS).index('by_skill_uri');
          const req = idx.getAll(IDBKeyRange.only(canonicalUri));
          req.onsuccess = () => resolve((req.result as LedgerEventV2[]) ?? []);
          req.onerror = () => reject(req.error);
        });
        const extra = [...this.readLocalWalEvents(), ...this.volatileEvents].filter(
          (e) => e.primaryUri === canonicalUri || e.skillUris.includes(canonicalUri)
        );
        const map = new Map<string, LedgerEventV2>();
        for (const e of [...rows, ...extra]) map.set(e.eventUid, e);
        return Array.from(map.values()).sort((a, b) => (a.hlc < b.hlc ? -1 : a.hlc > b.hlc ? 1 : 0));
      } catch {
        // fallback below
      }
    }
    const all = await this.getAllLedgerEventsUnlocked();
    return all.filter((e) => e.primaryUri === canonicalUri || e.skillUris.includes(canonicalUri));
  }

  async getAllArchivedAiriNotes(): Promise<SavedAiriNote[]> {
    const map = new Map<string, SavedAiriNote>();
    if (!this.faults.idbUnavailable) {
      if (this.useBrowserIdb) {
        try {
          const db = await this.openBrowserDb();
          const notes = await new Promise<SavedAiriNote[]>((resolve, reject) => {
            const tx = db.transaction([STORE_AIRI_MEMORIES], 'readonly');
            const req = tx.objectStore(STORE_AIRI_MEMORIES).getAll();
            req.onsuccess = () => resolve((req.result as SavedAiriNote[]) ?? []);
            req.onerror = () => reject(req.error);
          });
          for (const n of notes) map.set(n.id, n);
        } catch {
          // ignore
        }
      } else {
        for (const n of this.mem.airiNotes.values()) map.set(n.id, deepClone(n));
      }
    }
    for (const n of this.volatileOverflowNotes) map.set(n.id, deepClone(n));
    return Array.from(map.values()).sort((a, b) => b.savedAt - a.savedAt);
  }

  async getAllMonthlySnapshots(): Promise<MonthlyObservatorySnapshotV1[]> {
    if (!this.faults.idbUnavailable) {
      if (this.useBrowserIdb) {
        try {
          const db = await this.openBrowserDb();
          const snaps = await new Promise<MonthlyObservatorySnapshotV1[]>((resolve, reject) => {
            const tx = db.transaction([STORE_MONTHLY_SNAPSHOTS], 'readonly');
            const req = tx.objectStore(STORE_MONTHLY_SNAPSHOTS).getAll();
            req.onsuccess = () => resolve((req.result as MonthlyObservatorySnapshotV1[]) ?? []);
            req.onerror = () => reject(req.error);
          });
          return snaps.sort((a, b) => a.month.localeCompare(b.month));
        } catch {
          return [];
        }
      }
      return Array.from(this.mem.monthlySnapshots.values())
        .map((s) => deepClone(s))
        .sort((a, b) => a.month.localeCompare(b.month));
    }
    return [];
  }

  /**
   * Atomically replaces or upserts authoritative profile + ledger events + archived notes +
   * monthly snapshots during verified Import or Merge, while preserving local `device_authority`.
   */
  async commitImportedProfileState(params: {
    save: PlayerSaveData;
    events: LedgerEventV2[];
    airiNotesOverflow: SavedAiriNote[];
    monthlySnapshots: MonthlyObservatorySnapshotV1[];
    replaceEvents: boolean;
  }): Promise<CommitReceipt> {
    return this.withExclusiveLock(async () => {
      const devRec = this.readLocalStorageDevice() ?? this.mem.device ?? {
        schema: 1,
        deviceId: generateRandomId('dev'),
        nextSeq: 1,
        createdAt: Date.now(),
      };
      // Ensure local device's nextSeq never collides with imported events from the same deviceId
      const localRange = params.save.profileMeta?.syncVector?.[devRec.deviceId];
      if (localRange && localRange.maxSeenSeq >= devRec.nextSeq) {
        devRec.nextSeq = localRange.maxSeenSeq + 1;
      }

      if (!this.faults.idbUnavailable) {
        if (this.useBrowserIdb) {
          const db = await this.openBrowserDb();
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(
              [
                STORE_DEVICE_AUTHORITY,
                STORE_PROFILE_AUTHORITY,
                STORE_LEDGER_EVENTS,
                STORE_AIRI_MEMORIES,
                STORE_MONTHLY_SNAPSHOTS,
              ],
              'readwrite'
            );
            const devStore = tx.objectStore(STORE_DEVICE_AUTHORITY);
            const profStore = tx.objectStore(STORE_PROFILE_AUTHORITY);
            const evStore = tx.objectStore(STORE_LEDGER_EVENTS);
            const memStore = tx.objectStore(STORE_AIRI_MEMORIES);
            const snapStore = tx.objectStore(STORE_MONTHLY_SNAPSHOTS);

            if (params.replaceEvents) {
              evStore.clear();
              memStore.clear();
              snapStore.clear();
            }
            devStore.put({ id: 'local', ...devRec });
            for (const ev of params.events) evStore.put(ev);
            for (const note of params.airiNotesOverflow) memStore.put(note);
            for (const snap of params.monthlySnapshots) snapStore.put(snap);
            profStore.put({
              id: 'active',
              saveRevision: params.save.profileMeta?.saveRevision ?? 1,
              lastHlc: params.save.profileMeta?.lastHlc ?? advanceHlc(Date.now(), null, devRec.deviceId).hlc,
              save: params.save,
            } satisfies AuthoritativeProfileRecord);

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error ?? new Error('Import commit failed'));
            tx.onabort = () => reject(tx.error ?? new Error('Import commit aborted'));
          });
        } else {
          if (params.replaceEvents) {
            this.mem.events.clear();
            this.mem.airiNotes.clear();
            this.mem.monthlySnapshots.clear();
          }
          this.mem.device = deepClone(devRec);
          for (const ev of params.events) this.mem.events.set(ev.eventUid, deepClone(ev));
          for (const note of params.airiNotesOverflow) this.mem.airiNotes.set(note.id, deepClone(note));
          for (const snap of params.monthlySnapshots) this.mem.monthlySnapshots.set(snap.month, deepClone(snap));
          this.mem.profile = {
            id: 'active',
            saveRevision: params.save.profileMeta?.saveRevision ?? 1,
            lastHlc: params.save.profileMeta?.lastHlc ?? advanceHlc(Date.now(), null, devRec.deviceId).hlc,
            save: deepClone(params.save),
          };
        }

        this.clearLocalWalChunks();
        this.volatileHalted = false;
        this.volatileEvents = [];
        this.volatileOverflowNotes = [];
        this.volatileSave = null;
        this.volatileDevice = null;
        this.projectMirrorToLocalStorage(params.save, devRec);

        const receipt: CommitReceipt = {
          level: 'DURABLE_LOCAL_TRANSACTIONAL',
          saveRevision: params.save.profileMeta?.saveRevision ?? 1,
          hlc: params.save.profileMeta?.lastHlc ?? '',
          unarchivedEventCount: 0,
        };
        this.lastReceipt = receipt;
        this.emitBroadcast({
          type: 'IMPORT_COMPLETED',
          saveRevision: receipt.saveRevision,
          hlc: receipt.hlc,
          senderTabId: this.tabId,
          profileId: params.save.profileMeta?.profileId ?? '',
        });
        return receipt;
      }

      // IDB offline: store losslessly in WAL + localStorage
      if (params.replaceEvents) this.clearLocalWalChunks();
      const walRes = this.appendEventsToLocalWal(params.events, params.save, devRec);
      const receipt: CommitReceipt = {
        level: walRes.ok ? 'DEGRADED_LOCAL_WAL_COMPLETE' : 'PROTECTED_VOLATILE_HALT',
        saveRevision: params.save.profileMeta?.saveRevision ?? 1,
        hlc: params.save.profileMeta?.lastHlc ?? '',
        unarchivedEventCount: walRes.totalWalEvents,
        errorDetail: walRes.errorDetail,
      };
      this.lastReceipt = receipt;
      return receipt;
    });
  }

  // ---------------------------------------------------------------------------
  // 5E. DUAL-SLOT SHADOW BACKUPS, 14-CHECKPOINT RING & IMPORT STAGING
  // ---------------------------------------------------------------------------

  async writeRecoverySnapshot(params: {
    kind: RecoverySnapshotKind;
    payloadJson: string;
    profileId: string;
    saveRevision: number;
    label: string;
    rolloverHour?: number;
    preferences?: RecoverySnapshotRecord['preferences'];
    nowMs?: number;
    customId?: string;
  }): Promise<RecoverySnapshotMeta> {
    const now = params.nowMs ?? Date.now();
    const studyDay = computeStudyDayKey(now, getLocalTzOffsetMin(now), params.rolloverHour ?? 4);
    const id =
      params.customId ??
      (params.kind === 'shadow_slot_a' || params.kind === 'shadow_slot_b'
        ? params.kind
        : params.kind === 'daily_verified'
          ? `daily_${studyDay}`
          : `${params.kind}_${now}_${fnv1a32Hex(params.label).slice(0, 4)}`);

    const record: RecoverySnapshotRecord = {
      id,
      kind: params.kind,
      createdAt: now,
      studyDay,
      profileId: params.profileId,
      saveRevision: params.saveRevision,
      fnv1a32: fnv1a32Hex(params.payloadJson),
      byteLength: params.payloadJson.length * 2,
      label: params.label,
      pinned: params.kind === 'pre_migration',
      payloadJson: params.payloadJson,
      ...(params.preferences ? { preferences: params.preferences } : {}),
    };

    if (!this.faults.idbUnavailable) {
      if (this.useBrowserIdb) {
        const db = await this.openBrowserDb();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction([STORE_RECOVERY_SNAPSHOTS], 'readwrite');
          tx.objectStore(STORE_RECOVERY_SNAPSHOTS).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
      } else {
        this.mem.recoverySnapshots.set(record.id, deepClone(record));
      }
      await this.pruneRecoveryRing();
    }

    const { payloadJson: _p, preferences: _pref, ...meta } = record;
    void _p;
    void _pref;
    return meta;
  }

  async writeNextShadowSlot(params: {
    payloadJson: string;
    profileId: string;
    saveRevision: number;
    rolloverHour?: number;
    preferences?: RecoverySnapshotRecord['preferences'];
  }): Promise<RecoverySnapshotMeta> {
    const existing = await this.listRecoverySnapshots();
    const slotA = existing.find((s) => s.id === 'shadow_slot_a');
    const slotB = existing.find((s) => s.id === 'shadow_slot_b');
    const nextKind: 'shadow_slot_a' | 'shadow_slot_b' =
      !slotA || (slotB && slotA.createdAt <= slotB.createdAt)
        ? 'shadow_slot_a'
        : 'shadow_slot_b';
    this.mem.activeShadowSlot = nextKind;
    return this.writeRecoverySnapshot({
      kind: nextKind,
      payloadJson: params.payloadJson,
      profileId: params.profileId,
      saveRevision: params.saveRevision,
      label: `Verified Shadow (${nextKind === 'shadow_slot_a' ? 'Slot A' : 'Slot B'})`,
      rolloverHour: params.rolloverHour,
      preferences: params.preferences,
    });
  }

  async listRecoverySnapshots(): Promise<RecoverySnapshotMeta[]> {
    const all = await this.getAllRecoveryRecords();
    return all
      .map(({ payloadJson: _p, preferences: _pref, ...meta }) => {
        void _p;
        void _pref;
        return meta;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async getRecoverySnapshot(id: string): Promise<RecoverySnapshotRecord | null> {
    if (this.faults.idbUnavailable) return null;
    let rec: RecoverySnapshotRecord | null = null;
    if (this.useBrowserIdb) {
      const db = await this.openBrowserDb();
      rec = await new Promise<RecoverySnapshotRecord | null>((resolve, reject) => {
        const tx = db.transaction([STORE_RECOVERY_SNAPSHOTS], 'readonly');
        const req = tx.objectStore(STORE_RECOVERY_SNAPSHOTS).get(id);
        req.onsuccess = () => resolve((req.result as RecoverySnapshotRecord | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } else {
      rec = this.mem.recoverySnapshots.get(id) ? deepClone(this.mem.recoverySnapshots.get(id)!) : null;
    }
    if (!rec) return null;
    // Integrity check on read-back
    if (fnv1a32Hex(rec.payloadJson) !== rec.fnv1a32) {
      return null;
    }
    return rec;
  }

  async getLatestVerifiedShadowSnapshot(): Promise<RecoverySnapshotRecord | null> {
    const a = await this.getRecoverySnapshot('shadow_slot_a');
    const b = await this.getRecoverySnapshot('shadow_slot_b');
    if (a && b) return a.createdAt >= b.createdAt ? a : b;
    return a ?? b ?? null;
  }

  private async getAllRecoveryRecords(): Promise<RecoverySnapshotRecord[]> {
    if (this.faults.idbUnavailable) return [];
    if (this.useBrowserIdb) {
      try {
        const db = await this.openBrowserDb();
        return await new Promise<RecoverySnapshotRecord[]>((resolve, reject) => {
          const tx = db.transaction([STORE_RECOVERY_SNAPSHOTS], 'readonly');
          const req = tx.objectStore(STORE_RECOVERY_SNAPSHOTS).getAll();
          req.onsuccess = () => resolve((req.result as RecoverySnapshotRecord[]) ?? []);
          req.onerror = () => reject(req.error);
        });
      } catch {
        return [];
      }
    }
    return Array.from(this.mem.recoverySnapshots.values()).map((r) => deepClone(r));
  }

  /**
   * Enforces the 14-slot recovery ring:
   * - Never prunes `pre_migration` (pinned) or `shadow_slot_a/b`
   * - Keeps newest 3 `pre_destructive` snapshots
   * - Keeps newest 10 `daily_verified` snapshots
   */
  private async pruneRecoveryRing(): Promise<void> {
    const all = await this.getAllRecoveryRecords();
    const toDelete: string[] = [];

    const preDestructive = all
      .filter((r) => r.kind === 'pre_destructive')
      .sort((a, b) => b.createdAt - a.createdAt);
    for (const stale of preDestructive.slice(3)) toDelete.push(stale.id);

    const daily = all
      .filter((r) => r.kind === 'daily_verified')
      .sort((a, b) => b.createdAt - a.createdAt);
    for (const stale of daily.slice(10)) toDelete.push(stale.id);

    if (toDelete.length === 0) return;

    if (this.useBrowserIdb) {
      const db = await this.openBrowserDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_RECOVERY_SNAPSHOTS], 'readwrite');
        const store = tx.objectStore(STORE_RECOVERY_SNAPSHOTS);
        for (const id of toDelete) store.delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } else {
      for (const id of toDelete) this.mem.recoverySnapshots.delete(id);
    }
  }

  // Two-phase staged import journal
  async setImportStaging(record: ImportStagingRecord | null): Promise<void> {
    if (this.faults.idbUnavailable) return;
    if (this.useBrowserIdb) {
      const db = await this.openBrowserDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_IMPORT_STAGING], 'readwrite');
        const store = tx.objectStore(STORE_IMPORT_STAGING);
        if (record) store.put(record);
        else store.delete('active_import');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    }
    this.mem.importStaging = record ? deepClone(record) : null;
  }

  async getImportStaging(): Promise<ImportStagingRecord | null> {
    if (this.faults.idbUnavailable) return null;
    if (this.useBrowserIdb) {
      try {
        const db = await this.openBrowserDb();
        return await new Promise<ImportStagingRecord | null>((resolve, reject) => {
          const tx = db.transaction([STORE_IMPORT_STAGING], 'readonly');
          const req = tx.objectStore(STORE_IMPORT_STAGING).get('active_import');
          req.onsuccess = () => resolve((req.result as ImportStagingRecord | undefined) ?? null);
          req.onerror = () => reject(req.error);
        });
      } catch {
        return null;
      }
    }
    return this.mem.importStaging ? deepClone(this.mem.importStaging) : null;
  }

  async saveFsBackupHandle(handle: unknown): Promise<void> {
    if (this.faults.idbUnavailable) return;
    if (this.useBrowserIdb) {
      const db = await this.openBrowserDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_FS_HANDLES], 'readwrite');
        tx.objectStore(STORE_FS_HANDLES).put({ id: 'backup_dir', handle });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    }
    this.mem.fsHandles.set('backup_dir', handle);
  }

  async getFsBackupHandle(): Promise<unknown | null> {
    if (this.faults.idbUnavailable) return null;
    if (this.useBrowserIdb) {
      try {
        const db = await this.openBrowserDb();
        return await new Promise<unknown | null>((resolve, reject) => {
          const tx = db.transaction([STORE_FS_HANDLES], 'readonly');
          const req = tx.objectStore(STORE_FS_HANDLES).get('backup_dir');
          req.onsuccess = () => resolve((req.result as { handle?: unknown } | undefined)?.handle ?? null);
          req.onerror = () => reject(req.error);
        });
      } catch {
        return null;
      }
    }
    return this.mem.fsHandles.get('backup_dir') ?? null;
  }

  quarantineCorruptRaw(raw: string, nowMs = Date.now()): string | null {
    const ls = this.getStorage();
    if (!ls) return null;
    const key = `${QUARANTINE_RAW_PREFIX}${nowMs}`;
    try {
      ls.setItem(key, raw);
      return key;
    } catch {
      return null;
    }
  }
}

let singletonVault: LifelongVault | null = null;

export function getDefaultLifelongVault(options?: LifelongVaultOptions): LifelongVault {
  if (!singletonVault) {
    singletonVault = new LifelongVault(options);
  }
  return singletonVault;
}

export function resetDefaultLifelongVaultForTests(): void {
  singletonVault = null;
}
