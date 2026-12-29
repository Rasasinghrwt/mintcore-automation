import { create } from 'zustand';
import type { ScheduleItem, ScheduleKind } from '../types';
import { readStorage, writeStorage } from '../core/safeStorage';
import { nextRunTime } from '../core/scheduler';
import {
  cancelNativeAlarm,
  isNativeAndroid,
  scheduleNativeAlarm,
} from '../core/nativeBridge';
import { uid } from '../core/taskEngine';

export interface CreateScheduleInput {
  title: string;
  command: string;
  kind: ScheduleKind;
  time: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
}

interface ScheduleState {
  schedules: ScheduleItem[];
  addSchedule: (input: CreateScheduleInput) => ScheduleItem;
  toggleSchedule: (id: string) => void;
  deleteSchedule: (id: string) => void;
  markScheduleRun: (id: string, timestamp?: number) => void;
  reloadFromStorage: () => void;
}

function loadSchedules(): ScheduleItem[] {
  const stored = readStorage<ScheduleItem[]>('mintcore.schedules', []);
  return Array.isArray(stored) ? stored : [];
}

function persistSchedules(schedules: ScheduleItem[]): void {
  writeStorage('mintcore.schedules', schedules);
}

function syncNativeSchedule(sched: ScheduleItem): void {
  if (!isNativeAndroid()) return;
  if (!sched.enabled) {
    void cancelNativeAlarm(sched.id);
    return;
  }
  const next = nextRunTime(sched);
  if (!next) return;
  const [hRaw, mRaw] = sched.time.split(':');
  const hour = Number.parseInt(hRaw ?? '9', 10) || 0;
  const minute = Number.parseInt(mRaw ?? '0', 10) || 0;
  void scheduleNativeAlarm({
    id: sched.id,
    title: sched.title,
    command: sched.command,
    triggerAtMs: next.getTime(),
    repeatDaily: sched.kind === 'daily',
    hour,
    minute,
  });
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  schedules: loadSchedules(),

  addSchedule: (input) => {
    const item: ScheduleItem = {
      id: uid('sched'),
      title: input.title.trim() || 'Scheduled Task',
      command: input.command.trim(),
      kind: input.kind,
      time: input.time,
      dayOfWeek: input.kind === 'weekly' ? (input.dayOfWeek ?? 1) : undefined,
      dayOfMonth: input.kind === 'monthly' ? (input.dayOfMonth ?? 1) : undefined,
      enabled: true,
      createdAt: Date.now(),
    };
    const next = [item, ...get().schedules];
    persistSchedules(next);
    set({ schedules: next });
    syncNativeSchedule(item);
    return item;
  },

  toggleSchedule: (id) => {
    let toggled: ScheduleItem | undefined;
    const next = get().schedules.map((s) => {
      if (s.id !== id) return s;
      toggled = { ...s, enabled: !s.enabled };
      return toggled;
    });
    persistSchedules(next);
    set({ schedules: next });
    if (toggled) syncNativeSchedule(toggled);
  },

  deleteSchedule: (id) => {
    const next = get().schedules.filter((s) => s.id !== id);
    persistSchedules(next);
    set({ schedules: next });
    if (isNativeAndroid()) {
      void cancelNativeAlarm(id);
    }
  },

  markScheduleRun: (id, timestamp = Date.now()) => {
    const next = get().schedules.map((s) => {
      if (s.id !== id) return s;
      return {
        ...s,
        lastRunAt: timestamp,
        enabled: s.kind === 'once' ? false : s.enabled,
      };
    });
    persistSchedules(next);
    set({ schedules: next });
  },

  reloadFromStorage: () => {
    set({ schedules: loadSchedules() });
  },
}));
