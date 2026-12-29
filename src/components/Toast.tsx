import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useUIStore } from '../store/uiStore';
import type { ToastItem } from '../types';

const TONE_CLASSES: Record<ToastItem['tone'], string> = {
  info: 'border-slate-700 bg-[#111C2E] text-slate-100',
  success: 'border-emerald-500/40 bg-[#111C2E] text-emerald-200',
  warning: 'border-amber-500/40 bg-[#111C2E] text-amber-200',
  error: 'border-red-500/40 bg-[#111C2E] text-red-200',
};

function ToastEntry({ toast }: { toast: ToastItem }) {
  const dismissToast = useUIStore((s) => s.dismissToast);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      dismissToast(toast.id);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [toast.id, paused, dismissToast]);

  return (
    <div
      className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm shadow-lg animate-fadeUp ${TONE_CLASSES[toast.tone]}`}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={() => dismissToast(toast.id)}
        aria-label="Dismiss notification"
        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition shrink-0"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const pendingConfirm = useUIStore((s) => s.pendingConfirm);

  // Suppress toasts while a modal dialog is open so they aren't missed behind inert backdrop
  if (pendingConfirm || toasts.length === 0) {
    return (
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="sr-only"
      />
    );
  }

  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-40 mx-auto flex max-w-md flex-col gap-2 px-4 safe-bottom"
    >
      {toasts.map((t) => (
        <ToastEntry key={t.id} toast={t} />
      ))}
    </div>
  );
}
