import type { ScheduleItem } from '../types';

function parseTime(time: string): { hours: number; minutes: number } {
  const [hRaw, mRaw] = time.split(':');
  const hours = Math.min(23, Math.max(0, Number.parseInt(hRaw ?? '0', 10) || 0));
  const minutes = Math.min(59, Math.max(0, Number.parseInt(mRaw ?? '0', 10) || 0));
  return { hours, minutes };
}

export function nextRunTime(schedule: ScheduleItem, fromDate: Date = new Date()): Date | null {
  if (!schedule.enabled) return null;

  const { hours, minutes } = parseTime(schedule.time);
  const candidate = new Date(fromDate);
  candidate.setSeconds(0, 0);
  candidate.setHours(hours, minutes, 0, 0);

  if (schedule.kind === 'once') {
    if (schedule.lastRunAt) return null;
    if (candidate.getTime() <= fromDate.getTime()) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  if (schedule.kind === 'daily') {
    if (candidate.getTime() <= fromDate.getTime()) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  if (schedule.kind === 'weekly') {
    const targetDow =
      typeof schedule.dayOfWeek === 'number' ? Math.min(6, Math.max(0, schedule.dayOfWeek)) : 1;
    const currentDow = candidate.getDay();
    let deltaDays = (targetDow - currentDow + 7) % 7;
    if (deltaDays === 0 && candidate.getTime() <= fromDate.getTime()) {
      deltaDays = 7;
    }
    candidate.setDate(candidate.getDate() + deltaDays);
    return candidate;
  }

  if (schedule.kind === 'monthly') {
    const targetDom =
      typeof schedule.dayOfMonth === 'number' ? Math.min(31, Math.max(1, schedule.dayOfMonth)) : 1;
    const setDomClamped = (year: number, month: number, dom: number) => {
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const clamped = Math.min(dom, daysInMonth);
      return new Date(year, month, clamped, hours, minutes, 0, 0);
    };

    let next = setDomClamped(fromDate.getFullYear(), fromDate.getMonth(), targetDom);
    if (next.getTime() <= fromDate.getTime()) {
      next = setDomClamped(fromDate.getFullYear(), fromDate.getMonth() + 1, targetDom);
    }
    return next;
  }

  return null;
}

function sameMinute(a: number, b: number): boolean {
  return Math.floor(a / 60000) === Math.floor(b / 60000);
}

/**
 * Checks whether a schedule is due right now (within the current minute)
 * and prevents duplicate triggers in the same minute using lastRunAt.
 */
export function isScheduleDue(schedule: ScheduleItem, now: Date = new Date()): boolean {
  if (!schedule.enabled) return false;
  if (schedule.kind === 'once' && schedule.lastRunAt) return false;

  const nowMs = now.getTime();
  if (schedule.lastRunAt && sameMinute(schedule.lastRunAt, nowMs)) {
    return false;
  }

  const { hours, minutes } = parseTime(schedule.time);
  if (now.getHours() !== hours || now.getMinutes() !== minutes) {
    return false;
  }

  if (schedule.kind === 'weekly') {
    const targetDow =
      typeof schedule.dayOfWeek === 'number' ? Math.min(6, Math.max(0, schedule.dayOfWeek)) : 1;
    if (now.getDay() !== targetDow) return false;
  }

  if (schedule.kind === 'monthly') {
    const targetDom =
      typeof schedule.dayOfMonth === 'number' ? Math.min(31, Math.max(1, schedule.dayOfMonth)) : 1;
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const effectiveDom = Math.min(targetDom, daysInMonth);
    if (now.getDate() !== effectiveDom) return false;
  }

  return true;
}
