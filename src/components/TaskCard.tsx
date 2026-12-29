import { AlertCircle, Pause, Play, RotateCcw, Square } from 'lucide-react';
import type { TaskItem, TaskStepStatus } from '../types';
import { StatusPill } from './StatusPill';
import { Markdown } from './Markdown';

const STEP_DOT_COLORS: Record<TaskStepStatus, string> = {
  pending: 'bg-slate-600',
  running: 'bg-emerald-400 animate-pulse',
  completed: 'bg-emerald-500',
  failed: 'bg-red-500',
  skipped: 'bg-slate-500',
};

interface TaskCardProps {
  task: TaskItem;
  compact?: boolean;
  onPause?: (id: string) => void;
  onResume?: (id: string) => void;
  onStop?: (id: string) => void;
  onRetry?: (id: string) => void;
}

export function TaskCard({
  task,
  compact = false,
  onPause,
  onResume,
  onStop,
  onRetry,
}: TaskCardProps) {
  const canPause = task.status === 'running';
  const canResume = task.status === 'paused';
  const canStop = task.status === 'running' || task.status === 'paused' || task.status === 'queued';
  const canRetry = task.status === 'failed' || task.status === 'stopped';

  return (
    <article className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-3 animate-fadeUp">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="text-sm font-semibold text-slate-100 truncate">{task.title}</h3>
          <p className="text-xs text-slate-400 truncate">{task.command}</p>
        </div>
        <StatusPill status={task.status} />
      </div>

      {/* Real progress bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Agent: {task.agentId}</span>
          <span>{task.progress}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1120]">
          <div
            className={`h-full transition-all duration-300 ${
              task.status === 'failed'
                ? 'bg-red-500'
                : task.status === 'stopped'
                  ? 'bg-rose-500'
                  : 'bg-emerald-500'
            }`}
            style={{ width: `${task.progress}%` }}
          />
        </div>
      </div>

      {/* Step dots and labels */}
      {!compact && task.steps.length > 0 ? (
        <ul className="space-y-1.5 border-t border-slate-800/80 pt-2.5">
          {task.steps.map((step) => (
            <li key={step.id} className="flex items-start gap-2 text-xs">
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${STEP_DOT_COLORS[step.status]}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="text-slate-200">{step.label}</div>
                {step.error ? (
                  <div className="mt-0.5 text-[11px] text-red-400 break-words">{step.error}</div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Honest error display */}
      {task.error ? (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <span className="break-words">{task.error}</span>
        </div>
      ) : null}

      {/* Result summary for completed live tasks */}
      {!compact && task.status === 'completed' && task.resultSummary ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
          <Markdown content={task.resultSummary} />
        </div>
      ) : null}

      {/* Action buttons — only shown for applicable states */}
      {!compact && (canPause || canResume || canStop || canRetry) ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {canPause && onPause ? (
            <button
              type="button"
              onClick={() => onPause(task.id)}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </button>
          ) : null}
          {canResume && onResume ? (
            <button
              type="button"
              onClick={() => onResume(task.id)}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 transition"
            >
              <Play className="h-3.5 w-3.5" />
              Resume
            </button>
          ) : null}
          {canStop && onStop ? (
            <button
              type="button"
              onClick={() => onStop(task.id)}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </button>
          ) : null}
          {canRetry && onRetry ? (
            <button
              type="button"
              onClick={() => onRetry(task.id)}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
