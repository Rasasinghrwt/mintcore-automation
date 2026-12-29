import type { ParsedIntent, TaskItem, TaskStep } from '../types';
import { executeNativeAction } from './nativeBridge';
import { requiresConfirmation } from './security';

export function uid(prefix: string = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createTaskFromIntents(command: string, intents: ParsedIntent[]): TaskItem {
  const primary = intents[0];
  const steps: TaskStep[] = intents.map((intent, index) => ({
    id: uid(`step${index + 1}`),
    label: intent.title,
    action: intent.action,
    status: 'pending',
    params: intent.params,
  }));

  const anySensitive = intents.some((i) => i.sensitive || requiresConfirmation(i.action));

  return {
    id: uid('task'),
    title: primary ? (intents.length > 1 ? `${primary.title} (+${intents.length - 1})` : primary.title) : 'Task',
    command,
    agentId: primary ? primary.agentId : 'chat',
    status: 'queued',
    progress: 0,
    steps,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    requiresConfirm: anySensitive,
    confirmed: !anySensitive,
  };
}

export interface StepRunnerHooks {
  isEmergencyStopped: () => boolean;
  getTaskStatus: (taskId: string) => TaskItem['status'] | undefined;
  onUpdateTask: (taskId: string, updater: (task: TaskItem) => TaskItem) => void;
  executeLiveStep: (step: TaskStep, task: TaskItem) => Promise<{ ok: boolean; reason?: string; summary?: string }>;
}

const LIVE_ACTIONS = new Set([
  'chat.respond',
  'coding.generate',
  'scheduler.create',
  'voice.speak',
  'screen.wait',
]);

export async function runTaskPipeline(task: TaskItem, hooks: StepRunnerHooks): Promise<void> {
  if (hooks.isEmergencyStopped()) {
    hooks.onUpdateTask(task.id, (t) => ({
      ...t,
      status: 'stopped',
      error: 'Emergency Stop is active. Turn off Emergency Stop to run tasks.',
      updatedAt: Date.now(),
    }));
    return;
  }

  if (task.requiresConfirm && !task.confirmed) {
    hooks.onUpdateTask(task.id, (t) => ({
      ...t,
      status: 'failed',
      error: 'User confirmation required before execution.',
      updatedAt: Date.now(),
    }));
    return;
  }

  hooks.onUpdateTask(task.id, (t) => ({
    ...t,
    status: 'running',
    error: undefined,
    updatedAt: Date.now(),
  }));

  const total = Math.max(1, task.steps.length);

  for (let i = 0; i < task.steps.length; i += 1) {
    const currentStatus = hooks.getTaskStatus(task.id);
    if (hooks.isEmergencyStopped() || currentStatus === 'stopped') {
      hooks.onUpdateTask(task.id, (t) => ({
        ...t,
        status: 'stopped',
        error: 'Stopped by user or Emergency Stop.',
        updatedAt: Date.now(),
      }));
      return;
    }

    if (currentStatus === 'paused') {
      return;
    }

    const step = task.steps[i];
    if (step.status === 'completed') {
      continue;
    }

    hooks.onUpdateTask(task.id, (t) => ({
      ...t,
      steps: t.steps.map((s, idx) => (idx === i ? { ...s, status: 'running', error: undefined } : s)),
      updatedAt: Date.now(),
    }));

    let result: { ok: boolean; reason?: string; summary?: string };

    if (LIVE_ACTIONS.has(step.action)) {
      result = await hooks.executeLiveStep(step, task);
    } else {
      const nativeRes = await executeNativeAction(step.action, step.params);
      const data = nativeRes.data as { launchedApp?: string; packageName?: string } | undefined;
      result = {
        ok: nativeRes.ok,
        reason: nativeRes.reason,
        summary:
          nativeRes.ok && data?.launchedApp
            ? `Launched **${data.launchedApp}** (\`${data.packageName}\`)`
            : undefined,
      };
    }

    // Re-check pause/stop after async step
    const postStatus = hooks.getTaskStatus(task.id);
    if (hooks.isEmergencyStopped() || postStatus === 'stopped') {
      hooks.onUpdateTask(task.id, (t) => ({
        ...t,
        status: 'stopped',
        error: 'Stopped mid-execution.',
        updatedAt: Date.now(),
      }));
      return;
    }

    if (!result.ok) {
      const reason = result.reason || `Step failed: ${step.action}`;
      hooks.onUpdateTask(task.id, (t) => ({
        ...t,
        status: 'failed',
        error: reason,
        steps: t.steps.map((s, idx) =>
          idx === i ? { ...s, status: 'failed', error: reason } : s
        ),
        updatedAt: Date.now(),
      }));
      return;
    }

    const completedCount = i + 1;
    const progress = Math.round((completedCount / total) * 100);

    hooks.onUpdateTask(task.id, (t) => ({
      ...t,
      progress,
      resultSummary: result.summary ?? t.resultSummary,
      steps: t.steps.map((s, idx) => (idx === i ? { ...s, status: 'completed' } : s)),
      updatedAt: Date.now(),
    }));

    if (hooks.getTaskStatus(task.id) === 'paused') {
      return;
    }
  }

  hooks.onUpdateTask(task.id, (t) => ({
    ...t,
    status: 'completed',
    progress: 100,
    updatedAt: Date.now(),
  }));
}
