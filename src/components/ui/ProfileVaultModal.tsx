import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FolderSync,
  History,
  Lock,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import type { PlayerSaveData } from '../../types/kanji';
import type {
  CommitReceipt,
  ProfileProtectionReason,
  RecoverySnapshotMeta,
} from '../../types/lifelongProfile';
import type { LifelongVault } from '../../engine/lifelongIdb';
import {
  applyStagedProfileArchive,
  buildFullProfileArchive,
  inspectProfileArchiveJson,
  isLocalFolderAutoBackupSupported,
  linkLocalBackupFolder,
  writeArchiveToLinkedFolder,
  type ArchiveInspectionResult,
} from '../../engine/profileArchive';
import { CrossProfileMismatchError, mergeProfileArchives } from '../../engine/profileMerge';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import { SpotlightGlowCard } from './SpotlightGlowCard';

interface ProfileVaultModalProps {
  open: boolean;
  onClose: () => void;
  vault: LifelongVault;
  save: PlayerSaveData;
  receipt: CommitReceipt | null;
  protectedReason: ProfileProtectionReason;
  onApplySave: (nextSave: PlayerSaveData) => void;
  onChangeRolloverHour: (hour: number) => void;
  onExternalBackupRecorded: (exportedAtMs: number) => void;
}

function formatShortDate(ms?: number): string {
  if (!ms) return 'Never exported';
  try {
    return new Date(ms).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString().slice(0, 16);
  }
}

function triggerDownloadJson(filename: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ProfileVaultModal: React.FC<ProfileVaultModalProps> = ({
  open,
  onClose,
  vault,
  save,
  receipt,
  protectedReason,
  onApplySave,
  onChangeRolloverHour,
  onExternalBackupRecorded,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [snapshots, setSnapshots] = useState<RecoverySnapshotMeta[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingInspect, setPendingInspect] = useState<
    Extract<ArchiveInspectionResult, { ok: true }> | null
  >(null);
  const [allowCrossProfile, setAllowCrossProfile] = useState(false);
  const [linkedFolderName, setLinkedFolderName] = useState<string | null>(null);

  const rolloverHour = save.profileMeta?.rolloverHour ?? 4;
  const profileId = save.profileMeta?.profileId ?? 'prf_uninitialized';
  const saveRevision = save.profileMeta?.saveRevision ?? 0;

  useEffect(() => {
    if (!open) return;
    let active = true;
    vault
      .listRecoverySnapshots()
      .then((list) => {
        if (active) setSnapshots(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, vault, saveRevision]);

  if (!open) return null;

  const isHalted = receipt?.level === 'PROTECTED_VOLATILE_HALT' || protectedReason === 'storage_halt';
  const isDegraded = receipt?.level === 'DEGRADED_LOCAL_WAL_COMPLETE';

  const handleFullExport = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const archive = await buildFullProfileArchive({ vault, save });
      const day = new Date(archive.manifest.exportedAt).toISOString().slice(0, 10);
      triggerDownloadJson(
        `kurogane-profile-${day}.kurogane-profile.json`,
        JSON.stringify(archive, null, 2)
      );
      onExternalBackupRecorded(archive.manifest.exportedAt);
      setStatusMsg({
        tone: 'ok',
        text: `Exported lossless full profile (${archive.manifest.ledgerEventCount} raw events, ${Object.keys(archive.preferences).length} preference keys, ${archive.manifest.airiNoteCount} AI.RI notes, checksum verified).`,
      });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLinkFolder = async () => {
    setBusy(true);
    try {
      const res = await linkLocalBackupFolder(vault);
      if (res.ok && res.folderName) {
        setLinkedFolderName(res.folderName);
        const archive = await buildFullProfileArchive({ vault, save });
        const writeRes = await writeArchiveToLinkedFolder(vault, archive);
        if (writeRes.ok) {
          onExternalBackupRecorded(archive.manifest.exportedAt);
          setStatusMsg({
            tone: 'ok',
            text: `Linked "${res.folderName}" and wrote ${writeRes.fileName}.`,
          });
        } else {
          setStatusMsg({ tone: 'warn', text: writeRes.error ?? 'Folder linked; click Sync to write.' });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    setPendingInspect(null);
    setAllowCrossProfile(false);
    try {
      const text = await file.text();
      const inspected = await inspectProfileArchiveJson(text);
      if (!inspected.ok) {
        setStatusMsg({ tone: 'err', text: inspected.message });
        return;
      }
      setPendingInspect(inspected);
    } catch {
      setStatusMsg({ tone: 'err', text: 'Unable to read selected file.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCommitImport = async (mode: 'merge' | 'replace') => {
    if (!pendingInspect) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      let target = pendingInspect.archive;
      if (mode === 'merge') {
        const localArchive = await buildFullProfileArchive({ vault, save });
        const { mergedArchive, addedEventsCount, divergedItemsReplayed } = mergeProfileArchives(
          localArchive,
          pendingInspect.archive,
          { allowCrossProfileMerge: allowCrossProfile }
        );
        target = mergedArchive;
        await applyStagedProfileArchive({
          vault,
          targetArchive: target,
          currentSave: save,
          replaceEvents: false,
        });
        onApplySave(target.playerSave);
        setStatusMsg({
          tone: 'ok',
          text: `Merged cleanly: +${addedEventsCount} unique events, ${divergedItemsReplayed} items replayed from common anchor (0 duplicates).`,
        });
      } else {
        await applyStagedProfileArchive({
          vault,
          targetArchive: target,
          currentSave: save,
          replaceEvents: true,
        });
        onApplySave(target.playerSave);
        setStatusMsg({
          tone: 'ok',
          text: 'Replaced local profile cleanly (prior state auto-saved in Recovery Checkpoints).',
        });
      }
      setPendingInspect(null);
      setSnapshots(await vault.listRecoverySnapshots());
    } catch (err) {
      if (err instanceof CrossProfileMismatchError) {
        setStatusMsg({
          tone: 'warn',
          text: 'Different profileId detected — check explicit confirmation below to force cross-profile merge, or choose Replace.',
        });
      } else {
        setStatusMsg({
          tone: 'err',
          text: err instanceof Error ? err.message : 'Import failed; prior profile preserved.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreCheckpoint = async (snapId: string) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const rec = await vault.getRecoverySnapshot(snapId);
      if (!rec) {
        setStatusMsg({ tone: 'err', text: 'Checkpoint failed integrity verification or is missing.' });
        return;
      }
      const inspected = await inspectProfileArchiveJson(rec.payloadJson);
      if (!inspected.ok) {
        setStatusMsg({ tone: 'err', text: inspected.message });
        return;
      }
      await applyStagedProfileArchive({
        vault,
        targetArchive: inspected.archive,
        currentSave: save,
        replaceEvents: true,
      });
      onApplySave(inspected.archive.playerSave);
      setSnapshots(await vault.listRecoverySnapshots());
      setStatusMsg({ tone: 'ok', text: `Restored checkpoint "${rec.label}" cleanly.` });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Checkpoint restore failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const incomingDiffers =
    pendingInspect &&
    pendingInspect.archive.manifest.profileId !== profileId;

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Kurogane Lifelong Profile Vault"
    >
      <SpotlightGlowCard
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#050506] p-6 text-zinc-100 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">
              <Database className="h-3.5 w-3.5" />
              Lifelong Profile Vault · Phase 0
            </div>
            <h2 className="mt-1 text-xl font-bold text-white">Profile Identity, Backups & Recovery</h2>
            <p className="mt-1 font-mono text-xs text-zinc-400">
              ID: {profileId} · rev {saveRevision} · Last Export: {formatShortDate(save.profileMeta?.lastExternalBackupAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close Profile Vault"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Durability & Honest Off-Device Backup Notice */}
        <div
          className={`mt-4 rounded-xl border p-3.5 text-xs leading-relaxed ${
            isHalted
              ? 'border-rose-500/50 bg-rose-950/40 text-rose-100'
              : isDegraded
                ? 'border-amber-500/40 bg-amber-950/30 text-amber-100'
                : 'border-emerald-500/25 bg-emerald-950/20 text-zinc-200'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {isHalted ? (
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            ) : isDegraded ? (
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
            <span>
              Storage Status: {receipt?.level ?? 'DURABLE_LOCAL_TRANSACTIONAL'}
              {receipt?.unarchivedEventCount ? ` (${receipt.unarchivedEventCount} raw events in WAL/RAM)` : ''}
            </span>
          </div>
          <p className="mt-1.5 text-zinc-400">
            Browser-local storage (IndexedDB + localStorage) survives crashes and restarts, but does{' '}
            <strong className="text-zinc-200">not</strong> protect against SSD failure, OS reinstalls, or browser profile deletion. Export a portable{' '}
            <code className="text-sky-300">.kurogane-profile.json</code> archive periodically for true off-device ownership.
          </p>
        </div>

        {statusMsg && (
          <div
            className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
              statusMsg.tone === 'ok'
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                : statusMsg.tone === 'warn'
                  ? 'border-amber-500/40 bg-amber-950/30 text-amber-200'
                  : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Export / Import / Linked Folder Actions */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleFullExport}
            className="flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3.5 py-2.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/25 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export Full Profile
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/10 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            Import / Merge Archive
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.kurogane-profile.json"
            className="hidden"
            onChange={handleFileSelected}
          />

          {isLocalFolderAutoBackupSupported() ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleLinkFolder}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/10 disabled:opacity-50"
            >
              <FolderSync className="h-4 w-4" />
              {linkedFolderName ? `Sync: ${linkedFolderName}` : 'Link Backup Folder'}
            </button>
          ) : (
            <div className="flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[11px] text-zinc-500">
              Folder Sync: Desktop Chromium
            </div>
          )}
        </div>

        {/* Staged Import Preview & Merge / Replace Controls */}
        {pendingInspect && (
          <div className="mt-4 rounded-xl border border-sky-500/35 bg-sky-950/20 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sky-200">
                Archive Verified ({pendingInspect.kind === 'lifelong_v1' ? 'Lifelong v1' : 'Legacy Upgrade'})
              </span>
              <span className="font-mono text-[11px] text-emerald-300">
                {pendingInspect.verifiedSha256 ? 'SHA-256 + FNV-1a OK' : 'FNV-1a OK'}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-zinc-300">
              <div>Profile ID: <code className="text-zinc-100">{pendingInspect.archive.manifest.profileId}</code></div>
              <div>Ledger Events: <strong className="text-white">{pendingInspect.archive.manifest.ledgerEventCount}</strong></div>
              <div>Tracked Kanji: <strong className="text-white">{Object.keys(pendingInspect.archive.playerSave.progress).length}</strong></div>
              <div>Preferences: <strong className="text-white">{Object.keys(pendingInspect.archive.preferences).length} keys</strong></div>
            </div>

            {incomingDiffers && (
              <label className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-950/30 p-2.5 text-amber-200">
                <input
                  type="checkbox"
                  checked={allowCrossProfile}
                  onChange={(e) => setAllowCrossProfile(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Different <code>profileId</code> detected. Confirm explicit cross-profile merge (or use Replace Profile below).
                </span>
              </label>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || Boolean(incomingDiffers && !allowCrossProfile)}
                onClick={() => handleCommitImport('merge')}
                className="rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-40"
              >
                Merge into Active Profile (Recommended)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleCommitImport('replace')}
                className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/25 disabled:opacity-40"
              >
                Replace Local Profile (Auto-Backups First)
              </button>
              <button
                type="button"
                onClick={() => setPendingInspect(null)}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-zinc-300 hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Configurable 04:00 AM Dawn Rollover Slider (FluxVolumeSlider per AGENTS.md) */}
        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-white">Study-Day Dawn Rollover</div>
              <div className="text-zinc-400">
                Late-night study before this hour stays unified in the current study day.
              </div>
            </div>
            <span className="font-mono text-sm font-bold text-sky-300">
              {String(rolloverHour).padStart(2, '0')}:00 Local
            </span>
          </div>
          <div className="mt-2">
            <FluxVolumeSlider
              label="Study-Day Dawn Rollover"
              sublabel="Late-night study before this hour stays unified in the current study day."
              value={rolloverHour}
              min={0}
              max={6}
              step={1}
              size="sm"
              formatValue={(val) => `${String(Math.round(val)).padStart(2, '0')}:00`}
              showScale={true}
              onChange={(val) => onChangeRolloverHour(Math.round(val))}
              fluxFrom="#0ea5e9"
              fluxTo="#38bdf8"
              data-testid="rollover-hour-slider"
            />
          </div>
        </div>

        {/* Automatic Recovery Checkpoints */}
        <div className="mt-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
            <History className="h-3.5 w-3.5" />
            Automatic Recovery Checkpoints ({snapshots.length})
          </div>
          {snapshots.length === 0 ? (
            <p className="mt-2 text-xs text-zinc-500">
              Verified shadow and daily checkpoints appear automatically as you study or import.
            </p>
          ) : (
            <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-1">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-medium text-zinc-200">
                      {snap.pinned && <Lock className="h-3 w-3 text-amber-400" />}
                      {snap.label}
                    </div>
                    <div className="font-mono text-[11px] text-zinc-500">
                      {formatShortDate(snap.createdAt)} · rev {snap.saveRevision} · {Math.round(snap.byteLength / 1024)} KB
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRestoreCheckpoint(snap.id)}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/10 disabled:opacity-40"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </SpotlightGlowCard>
    </div>
  );
};
