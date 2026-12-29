import { create } from 'zustand';
import type { TaskItem, TaskStep } from '../types';
import { readStorage, writeStorage } from '../core/safeStorage';
import { createTaskFromIntents, runTaskPipeline } from '../core/taskEngine';
import { planCommandWithAI } from '../ai/planner';
import { parseScheduleTimeHint, runMasterAICompletion } from '../ai/masterAI';
import { speakText } from '../core/voicePlayer';
import { useUIStore } from './uiStore';
import { useSettingsStore } from './settingsStore';
import { useScheduleStore } from './scheduleStore';

interface TaskState {
  tasks: TaskItem[];

  submitCommand: (command: string) => Promise<TaskItem | null>;
  startTask: (taskId: string) => Promise<void>;
  pauseTask: (taskId: string) => void;
  resumeTask: (taskId: string) => Promise<void>;
  stopTask: (taskId: string) => void;
  retryTask: (taskId: string) => Promise<void>;
  stopAllRunningTasks: () => void;
  reloadFromStorage: () => void;
}

function loadTasks(): TaskItem[] {
  const stored = readStorage<TaskItem[]>('mintcore.tasks', []);
  return Array.isArray(stored) ? stored.slice(0, 100) : [];
}

function persistTasks(tasks: TaskItem[]): void {
  writeStorage('mintcore.tasks', tasks.slice(0, 100));
}

export const useTaskStore = create<TaskState>((set, get) => {
  const updateTask = (taskId: string, updater: (t: TaskItem) => TaskItem) => {
    const next = get().tasks.map((t) => (t.id === taskId ? updater(t) : t));
    persistTasks(next);
    set({ tasks: next });
  };

  const executeLiveStep = async (
    step: TaskStep,
    task: TaskItem
  ): Promise<{ ok: boolean; reason?: string; summary?: string }> => {
    const ui = useUIStore.getState();
    const settings = useSettingsStore.getState();

    if (step.action === 'screen.wait') {
      const totalMs = Math.min(30000, Math.max(200, Number(step.params?.ms) || 1500));
      let elapsed = 0;
      while (elapsed < totalMs) {
        if (useUIStore.getState().emergencyStop) {
          return { ok: false, reason: 'Halted by Emergency Stop.' };
        }
        const currStatus = get().tasks.find((t) => t.id === task.id)?.status;
        if (currStatus === 'stopped' || currStatus === 'paused') {
          return { ok: false, reason: `Task ${currStatus}.` };
        }
        const chunk = Math.min(200, totalMs - elapsed);
        await new Promise((r) => window.setTimeout(r, chunk));
        elapsed += chunk;
      }
      return { ok: true, summary: `Waited ${Math.round(totalMs / 100) / 10}s.` };
    }

    if (step.action === 'scheduler.create') {
      const hint = parseScheduleTimeHint(step.params?.raw || task.command);
      const created = useScheduleStore.getState().addSchedule({
        title: task.title.slice(0, 48),
        command: step.params?.raw || task.command,
        kind: hint.kind,
        time: hint.time,
      });
      return {
        ok: true,
        summary: `Schedule created (${created.kind} at ${created.time}).`,
      };
    }

    if (step.action === 'voice.speak') {
      const text = step.params?.text || task.command;
      const res = await speakText(text);
      if (!res.ok) {
        return { ok: false, reason: res.reason || 'Voice playback failed.' };
      }
      return { ok: true, summary: `Spoken via ${res.engine} voice.` };
    }

    // chat.respond or coding.generate -> use active AIProvider
    const controller = new AbortController();
    ui.registerAbortController(controller);
    try {
      const reply = await runMasterAICompletion(settings.providerSettings, {
        messages: [{ role: 'user', content: step.params?.prompt || task.command }],
        signal: controller.signal,
      });
      return { ok: true, summary: reply };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, reason: 'AI request aborted.' };
      }
      return {
        ok: false,
        reason: err instanceof Error ? err.message : 'AI provider failed.',
      };
    } finally {
      ui.unregisterAbortController(controller);
    }
  };

  const runPipelineForTask = async (taskId: string) => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return;

    await runTaskPipeline(task, {
      isEmergencyStopped: () => useUIStore.getState().emergencyStop,
      getTaskStatus: (id) => get().tasks.find((t) => t.id === id)?.status,
      onUpdateTask: updateTask,
      executeLiveStep,
    });
  };

  return {
    tasks: loadTasks(),

    submitCommand: async (command) => {
      const clean = command.trim();
      if (!clean) return null;

      const ui = useUIStore.getState();
      if (ui.emergencyStop) {
        ui.addToast('Emergency Stop is ON — turn it off before starting tasks', 'error');
        return null;
      }

      const { understood, intents } = await planCommandWithAI(
        clean,
        useSettingsStore.getState().providerSettings
      );
      if (intents.length === 0) return null;

      const task = createTaskFromIntents(clean, intents);
      if (understood && understood.trim()) {
        task.title = understood.trim().slice(0, 64);
      }

      if (task.requiresConfirm) {
        const perms = useSettingsStore.getState().permissions;
        if (!perms.sensitiveActions) {
          useSettingsStore
            .getState()
            .recordAudit(
              task.steps.map((s) => s.action).join(', '),
              clean,
              false,
              'Sensitive actions permission disabled in Settings'
            );
          const blockedTask: TaskItem = {
            ...task,
            status: 'failed',
            confirmed: false,
            error: 'Blocked: sensitiveActions permission is OFF in Settings.',
          };
          const next = [blockedTask, ...get().tasks].slice(0, 100);
          persistTasks(next);
          set({ tasks: next });
          return blockedTask;
        }

        const approved = await ui.requestConfirm({
          title: 'Confirm Sensitive Action',
          message: `Allow MINTCORE to attempt: "${clean}"?`,
          action: task.steps.map((s) => s.action).join(', '),
          detail: clean,
          confirmLabel: 'Approve & Run',
        });

        useSettingsStore
          .getState()
          .recordAudit(
            task.steps.map((s) => s.action).join(', '),
            clean,
            approved,
            approved ? 'Approved by user' : 'Rejected by user'
          );

        if (!approved) {
          const rejectedTask: TaskItem = {
            ...task,
            status: 'stopped',
            confirmed: false,
            error: 'Action rejected by user in confirmation modal.',
          };
          const next = [rejectedTask, ...get().tasks].slice(0, 100);
          persistTasks(next);
          set({ tasks: next });
          return rejectedTask;
        }

        task.confirmed = true;
      }

      const next = [task, ...get().tasks].slice(0, 100);
      persistTasks(next);
      set({ tasks: next });

      void runPipelineForTask(task.id);
      return task;
    },

    startTask: async (taskId) => {
      const ui = useUIStore.getState();
      if (ui.emergencyStop) {
        ui.addToast('Emergency Stop is ON — cannot start task', 'error');
        return;
      }
      await runPipelineForTask(taskId);
    },

    pauseTask: (taskId) => {
      updateTask(taskId, (t) =>
        t.status === 'running' ? { ...t, status: 'paused', updatedAt: Date.now() } : t
      );
    },

    resumeTask: async (taskId) => {
      const ui = useUIStore.getState();
      if (ui.emergencyStop) {
        ui.addToast('Emergency Stop is ON — cannot resume task', 'error');
        return;
      }
      const task = get().tasks.find((t) => t.id === taskId);
      if (!task || task.status !== 'paused') return;
      await runPipelineForTask(taskId);
    },

    stopTask: (taskId) => {
      updateTask(taskId, (t) =>
        t.status === 'running' || t.status === 'paused' || t.status === 'queued'
          ? { ...t, status: 'stopped', error: 'Stopped by user.', updatedAt: Date.now() }
          : t
      );
    },

    retryTask: async (taskId) => {
      const ui = useUIStore.getState();
      if (ui.emergencyStop) {
        ui.addToast('Emergency Stop is ON — cannot retry task', 'error');
        return;
      }

      const existing = get().tasks.find((t) => t.id === taskId);
      if (!existing) return;

      if (existing.requiresConfirm && !existing.confirmed) {
        const approved = await ui.requestConfirm({
          title: 'Confirm Sensitive Retry',
          message: `Allow MINTCORE to retry: "${existing.command}"?`,
          action: existing.steps.map((s) => s.action).join(', '),
          detail: existing.command,
          confirmLabel: 'Approve & Retry',
        });
        useSettingsStore
          .getState()
          .recordAudit(
            existing.steps.map((s) => s.action).join(', '),
            `Retry: ${existing.command}`,
            approved
          );
        if (!approved) return;
      }

      updateTask(taskId, (t) => ({
        ...t,
        status: 'queued',
        progress: 0,
        error: undefined,
        resultSummary: undefined,
        confirmed: true,
        steps: t.steps.map((s) => ({ ...s, status: 'pending', error: undefined })),
        updatedAt: Date.now(),
      }));

      await runPipelineForTask(taskId);
    },

    stopAllRunningTasks: () => {
      const next = get().tasks.map((t) =>
        t.status === 'running' || t.status === 'queued' || t.status === 'paused'
          ? { ...t, status: 'stopped' as const, error: 'Halted by Emergency Stop.', updatedAt: Date.now() }
          : t
      );
      persistTasks(next);
      set({ tasks: next });
    },

    reloadFromStorage: () => {
      set({ tasks: loadTasks() });
    },
  };
});
