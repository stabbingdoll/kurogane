import { useEffect, useId, useRef, useState } from 'react';
import { stopJapaneseSpeech } from '../../utils/japaneseSpeech';

interface LeaveExerciseDialogProps {
  onStay: () => void;
  onLeave: () => void;
  destination: string;
}

export function LeaveExerciseDialog({ onStay, onLeave, destination }: LeaveExerciseDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const description = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      aria-describedby={description}
      data-testid="leave-exercise-dialog"
      className="m-auto w-[calc(100%-2rem)] max-w-[420px] rounded-2xl border border-white/15 bg-[#101013] p-6 text-white shadow-2xl backdrop:bg-[#050506]"
      onCancel={(event) => {
        event.preventDefault();
        onStay();
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <h2 id={title} className="text-lg font-semibold">Leave this exercise?</h2>
      <p id={description} className="mt-2 text-sm leading-relaxed text-[#c0c6d1]">
        Continue to {destination}. Completed work stays recorded. Your current attempt will end.
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" autoFocus onClick={onStay} className="squircle-btn cursor-pointer border border-cyan-300/40 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
          Stay
        </button>
        <button type="button" onClick={onLeave} className="squircle-btn cursor-pointer border border-white/15 bg-white/[0.05] px-3 py-2 text-sm text-[#e4e4e7]">
          Leave
        </button>
      </div>
    </dialog>
  );
}

export function useLeaveExercise(inProgress: boolean, onResume?: (pausedMs: number) => void) {
  const waiting = useRef<Array<(active: boolean) => void> | null>(null);
  const [pending, setPending] = useState<{
    action: () => void;
    destination: string;
    pausedAt: number;
  } | null>(null);

  useEffect(() => {
    if (!inProgress) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [inProgress]);

  function requestLeave(action: () => void, destination: string) {
    if (!inProgress) {
      action();
      return;
    }
    stopJapaneseSpeech();
    waiting.current = [];
    setPending({ action, destination, pausedAt: Date.now() });
  }

  function resumeDeferredWork(active: boolean) {
    const callbacks = waiting.current;
    waiting.current = null;
    callbacks?.forEach((callback) => callback(active));
  }

  return {
    requestLeave,
    waitUntilActive: () => waiting.current
      ? new Promise<boolean>((resolve) => waiting.current?.push(resolve))
      : Promise.resolve(true),
    leavePending: Boolean(pending),
    leaveDialog: pending && (
      <LeaveExerciseDialog
        destination={pending.destination}
        onStay={() => {
          onResume?.(Date.now() - pending.pausedAt);
          setPending(null);
          resumeDeferredWork(true);
        }}
        onLeave={() => {
          resumeDeferredWork(false);
          setPending(null);
          pending.action();
        }}
      />
    ),
  };
}
