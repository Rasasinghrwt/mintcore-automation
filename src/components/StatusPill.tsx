import type { AgentStatus, TaskStatus } from '../types';

type PillTone = AgentStatus | TaskStatus;

const PILL_STYLES: Record<PillTone, { label: string; classes: string }> = {
  live: {
    label: 'Live',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  requires_native: {
    label: 'Requires native module',
    classes: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  requires_backend: {
    label: 'Requires backend',
    classes: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  },
  stub: {
    label: 'Stub',
    classes: 'bg-slate-500/15 text-slate-300 border-slate-600/40',
  },
  queued: {
    label: 'Queued',
    classes: 'bg-slate-500/15 text-slate-300 border-slate-600/40',
  },
  running: {
    label: 'Running',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  paused: {
    label: 'Paused',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  completed: {
    label: 'Completed',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  failed: {
    label: 'Failed',
    classes: 'bg-red-500/15 text-red-300 border-red-500/30',
  },
  stopped: {
    label: 'Stopped',
    classes: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

export function StatusPill({ status }: { status: PillTone }) {
  const cfg = PILL_STYLES[status] ?? PILL_STYLES.stub;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-tight ${cfg.classes}`}
    >
      {status === 'live' || status === 'running' ? (
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
      ) : null}
      {cfg.label}
    </span>
  );
}
