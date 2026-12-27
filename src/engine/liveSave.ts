import type { PlayerSaveData, SavedAiriNote } from '../types/kanji';
import type { LedgerEventDraft } from '../types/lifelongProfile';
import { generateRandomId, type LifelongVault } from './lifelongIdb';
import {
  attachLedgerDrafts, attachOverflowAiriNotes, consumeAttachedLedgerDrafts, consumeOverflowAiriNotes,
} from './learningLedger';
import { commitSaveMutation } from './profileMerge';
import { decodeLocalSave, encodeLocalSave } from './storage';

type Save = PlayerSaveData;
type Update = Save | ((prev: Save) => Save);
type Commit = Awaited<ReturnType<typeof commitSaveMutation>>;
type Change = {
  update: Update;
  next: Save;
  drafts: LedgerEventDraft[];
  notes: SavedAiriNote[];
};

const revision = (s: Save) => s.profileMeta?.saveRevision ?? 0;

// A functional update may be followed immediately by telemetry, another answer,
// or a session summary. Read each reducer's transient attachments before the next
// immutable copy. This runs at dispatch, never in a React render/updater/effect.
function prepare(prev: Save, update: Update, original?: Change): Change {
  const next = typeof update === 'function' ? update(prev) : update;
  const drafts = consumeAttachedLedgerDrafts(next).map((d, i) => ({
    ...d, dedupNonce: d.dedupNonce ?? original?.drafts[i]?.dedupNonce ?? generateRandomId('attempt'),
  }));
  return { update, next, drafts, notes: consumeOverflowAiriNotes(next) };
}

function withEvidence(next: Save, drafts: LedgerEventDraft[], notes: SavedAiriNote[]) {
  const copy = { ...next };
  attachLedgerDrafts(copy, drafts);
  attachOverflowAiriNotes(copy, notes);
  return copy;
}

/** A single writer per mounted app. Immediate feedback, one ordered transaction
 * per turn, no dependence on whether the arena or summary is still mounted. */
export class LiveSaveWriter {
  private confirmed: Save;
  private visible: Save;
  private pending: Change[] = [];
  private running?: Promise<void>;
  private paused = false;
  private generation = 0;
  private remote?: Save;

  constructor(
    private vault: LifelongVault,
    initial: Save,
    private publish: (save: Save) => void,
    private committed: (result: Commit) => void,
    private failed: () => void,
  ) {
    this.confirmed = this.visible = initial;
  }

  get busy() { return this.pending.length > 0; }

  // Boot and staged imports already have an authoritative save. Never feed
  // them (or a transaction acknowledgement) back through the mutation path.
  hydrate(save: Save, protectedSave = false) {
    this.generation++;
    this.pending = [];
    this.remote = undefined;
    this.paused = protectedSave;
    this.confirmed = this.visible = save;
    this.publish(save);
  }

  receive(save: Save) {
    if (this.paused || revision(save) <= revision(this.confirmed)) return;
    if (this.busy) {
      if (!this.remote || revision(save) > revision(this.remote)) this.remote = save;
    } else {
      this.confirmed = this.visible = save;
      this.publish(save);
    }
  }

  dispatch = (update: Update) => {
    const change = prepare(this.visible, update);
    if (change.next === this.visible && !change.drafts.length && !change.notes.length) return;
    this.visible = change.next;
    this.publish(this.visible);
    if (this.paused) return;
    this.pending.push(change);
    void this.flush().catch(() => this.failed());
  };

  flush(): Promise<void> {
    if (!this.running && this.busy) {
      // Let synchronous dispatches join this transaction, including React batches.
      this.running = Promise.resolve().then(() => this.drain()).then(
        () => {
          this.running = undefined;
          // A dispatch can land between drain's last iteration and this callback.
          if (this.busy) return this.flush();
        },
        error => {
          this.running = undefined;
          throw error;
        },
      );
    }
    return this.running ?? Promise.resolve();
  }

  private async drain() {
    while (this.pending.length) {
      const generation = this.generation;
      const base = this.confirmed;
      const batch = this.pending.slice();
      let replay = false;
      const mutate = (current: Save) => {
        replay = revision(current) > revision(base) ||
          current.profileMeta?.profileId !== base.profileMeta?.profileId;
        let next = replay ? current : base;
        const drafts: LedgerEventDraft[] = [];
        const notes: SavedAiriNote[] = [];
        for (const op of batch) {
          // A sibling tab committed while waiting for the lock. Re-evaluate
          // against its save instead of replacing its progress or sync vector.
          const change = replay && typeof op.update === 'function' ? prepare(next, op.update, op) : op;
          next = change.next;
          drafts.push(...change.drafts);
          notes.push(...change.notes);
        }
        return withEvidence(next, drafts, notes);
      };
      let result: Commit;
      try {
        result = await commitSaveMutation(this.vault, mutate, base);
      } catch (err) {
        // A transaction abort wrote neither the profile nor events. Retry the
        // same captured attempts, without allocating a second logical attempt.
        if (!(err instanceof Error && err.message.startsWith('TX_ABORTED:'))) throw err;
        result = await commitSaveMutation(this.vault, mutate, base);
      }
      if (generation !== this.generation) continue;
      this.pending.splice(0, batch.length);
      this.confirmed = result.save;
      if (this.remote && revision(this.remote) > revision(this.confirmed)) {
        this.confirmed = this.remote;
        replay = true;
      }
      this.remote = undefined;
      this.visible = this.confirmed;
      // Actions received during IDB latency must inherit the committed ledger.
      this.pending = this.pending.map(op => {
        let change = op;
        if (typeof op.update === 'function') {
          // The optimistic result already contains every local reducer effect.
          // Only a concurrent edit should require evaluating a reducer again.
          if (replay) change = prepare(this.visible, op.update, op);
          else {
            const meta = this.visible.profileMeta;
            const profileMeta = meta && op.next.profileMeta ? {
              ...op.next.profileMeta, saveRevision: meta.saveRevision,
              lastHlc: meta.lastHlc, syncVector: meta.syncVector,
            } : meta;
            change = { ...op, next: { ...op.next, profileMeta, ledger: this.visible.ledger } };
          }
        }
        this.visible = change.next;
        return change;
      });
      this.publish(this.visible);
      this.committed(result);
    }
  }

  // A navigation can terminate the document before IDB fires oncomplete.
  // Keep a tab-local recovery record only while unloading with pending work.
  checkpoint(): string | undefined {
    if (!this.busy || this.paused) return;
    return JSON.stringify({
      baseRevision: revision(this.confirmed),
      save: encodeLocalSave(this.visible),
      drafts: this.pending.flatMap(op => op.drafts),
      notes: this.pending.flatMap(op => op.notes),
    });
  }
}

export async function resumeInterruptedSave(vault: LifelongVault, base: Save, checkpoint: string) {
  const { baseRevision, save, drafts, notes } = JSON.parse(checkpoint) as {
    baseRevision: number; save: string; drafts: LedgerEventDraft[]; notes: SavedAiriNote[];
  };
  const proposed = decodeLocalSave(save, true);
  if (!base.profileMeta || proposed.profileMeta?.profileId !== base.profileMeta.profileId ||
      !Number.isSafeInteger(baseRevision) || !Array.isArray(drafts) || !Array.isArray(notes) ||
      drafts.some(d => !d.dedupNonce)) throw new Error('Incompatible pending profile');
  const pending = (s: Save) => drafts.filter(d => !s.ledger?.recentDedupNonces.includes(d.dedupNonce!));
  if (revision(base) > baseRevision && !pending(base).length) return base;
  const result = await commitSaveMutation(vault, current => {
    const missing = pending(current);
    if (revision(current) > baseRevision && !missing.length) return current;
    // Retain authoritative clocks even if the first half of the queue made
    // it to IDB immediately before the previous page was discarded.
    const sameWriter = revision(current) === baseRevision ||
      (revision(current) === baseRevision + 1 && missing.length < drafts.length);
    const next = sameWriter ? { ...proposed, profileMeta: current.profileMeta, ledger: current.ledger } : current;
    return withEvidence(next, missing, notes);
  }, base);
  return result.save;
}
