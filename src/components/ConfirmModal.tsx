import { useEffect, useId, useRef } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useUIStore } from '../store/uiStore';

export function ConfirmModal() {
  const pendingConfirm = useUIStore((s) => s.pendingConfirm);
  const resolveConfirm = useUIStore((s) => s.resolveConfirm);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pendingConfirm) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingConfirm]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const approved = dialog.returnValue === 'confirm';
      dialog.returnValue = '';
      if (useUIStore.getState().pendingConfirm) {
        resolveConfirm(approved);
      }
    };

    const handleCancel = (e: Event) => {
      e.preventDefault();
      dialog.returnValue = 'cancel';
      dialog.close();
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
    };
  }, [resolveConfirm]);

  if (!pendingConfirm) {
    return <dialog ref={dialogRef} className="hidden" aria-hidden="true" />;
  }

  const { request } = pendingConfirm;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-700 bg-[#111C2E] p-0 text-slate-100 shadow-2xl"
    >
      <div className="p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-400 shrink-0">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h1 id={titleId} className="text-base font-semibold text-slate-100">
              {request.title}
            </h1>
            <p className="text-sm text-slate-300">{request.message}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3 text-xs space-y-1">
          <div className="text-slate-400">
            Action: <span className="font-mono text-emerald-300">{request.action}</span>
          </div>
          <div className="text-slate-400 break-words">
            Detail: <span className="text-slate-200">{request.detail}</span>
          </div>
        </div>

        <form method="dialog" className="flex gap-2 pt-1">
          <button
            type="submit"
            value="cancel"
            autoFocus
            className="min-h-[44px] flex-1 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            value="confirm"
            className={`min-h-[44px] flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              request.destructive
                ? 'bg-red-500 text-white hover:bg-red-400'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            {request.confirmLabel || 'Approve'}
          </button>
        </form>
      </div>
    </dialog>
  );
}
