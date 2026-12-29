import { useState, type FormEvent } from 'react';
import { Bell, Info, Plus, Trash2 } from 'lucide-react';
import type { ScheduleKind } from '../types';
import { nextRunTime } from '../core/scheduler';
import { useScheduleStore } from '../store/scheduleStore';
import { useSettingsStore } from '../store/settingsStore';
import { useUIStore } from '../store/uiStore';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function Scheduler() {
  const schedules = useScheduleStore((s) => s.schedules);
  const addSchedule = useScheduleStore((s) => s.addSchedule);
  const toggleSchedule = useScheduleStore((s) => s.toggleSchedule);
  const deleteSchedule = useScheduleStore((s) => s.deleteSchedule);

  const setPermission = useSettingsStore((s) => s.setPermission);
  const addToast = useUIStore((s) => s.addToast);

  const [title, setTitle] = useState('');
  const [command, setCommand] = useState('');
  const [kind, setKind] = useState<ScheduleKind>('daily');
  const [time, setTime] = useState('09:00');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [dayOfMonth, setDayOfMonth] = useState(1);

  const notifSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [notifStatus, setNotifStatus] = useState<string>(
    notifSupported ? Notification.permission : 'unsupported'
  );

  const handleRequestNotifications = async () => {
    if (!notifSupported) {
      addToast('Browser Notifications API is not supported', 'warning');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifStatus(res);
      setPermission('notifications', res === 'granted');
      addToast(`Notification permission: ${res}`, res === 'granted' ? 'success' : 'info');
    } catch {
      addToast('Failed to request notification permission', 'error');
    }
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!command.trim()) {
      addToast('Enter a command for the schedule', 'warning');
      return;
    }
    addSchedule({
      title: title.trim() || command.trim().slice(0, 36),
      command: command.trim(),
      kind,
      time,
      dayOfWeek: kind === 'weekly' ? dayOfWeek : undefined,
      dayOfMonth: kind === 'monthly' ? dayOfMonth : undefined,
    });
    setTitle('');
    setCommand('');
    addToast('Schedule saved', 'success');
  };

  return (
    <div className="space-y-5 animate-fadeUp">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-100">Smart Scheduler</h1>
          <p className="text-xs text-slate-400">
            Automate recurring commands while MINTCORE is open
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRequestNotifications()}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#111C2E] px-3 text-xs font-medium text-slate-200 hover:border-emerald-500/50 transition shrink-0"
        >
          <Bell className="h-4 w-4 text-emerald-400" />
          {notifStatus === 'granted' ? 'Notifs ON' : 'Enable Alerts'}
        </button>
      </div>

      {/* Honest PWA limitation note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
        <Info className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
        <span>
          Schedules run only while app is open — no background cron in PWA.
        </span>
      </div>

      {/* Create Schedule Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-3"
      >
        <h2 className="text-sm font-semibold text-slate-100">Create Schedule</h2>

        <div className="space-y-1">
          <label htmlFor="sched-title" className="text-xs text-slate-400">
            Title
          </label>
          <input
            id="sched-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Morning Briefing"
            className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="sched-cmd" className="text-xs text-slate-400">
            Command (Hindi or English)
          </label>
          <input
            id="sched-cmd"
            type="text"
            required
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Aaj ke top 3 goals summarize karo"
            className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="sched-kind" className="text-xs text-slate-400">
              Frequency
            </label>
            <select
              id="sched-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as ScheduleKind)}
              className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
            >
              <option value="once">Once</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="sched-time" className="text-xs text-slate-400">
              Time
            </label>
            <input
              id="sched-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        </div>

        {kind === 'weekly' ? (
          <div className="space-y-1">
            <label htmlFor="sched-dow" className="text-xs text-slate-400">
              Day of Week
            </label>
            <select
              id="sched-dow"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
            >
              {DAYS_OF_WEEK.map((day, idx) => (
                <option key={day} value={idx}>
                  {day}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {kind === 'monthly' ? (
          <div className="space-y-1">
            <label htmlFor="sched-dom" className="text-xs text-slate-400">
              Day of Month (1–31)
            </label>
            <input
              id="sched-dom"
              type="number"
              min={1}
              max={31}
              value={dayOfMonth}
              onChange={(e) => setDayOfMonth(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
              className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        ) : null}

        <button
          type="submit"
          className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
        >
          <Plus className="h-4 w-4" />
          Add Schedule
        </button>
      </form>

      {/* Schedule List */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-200">
          Saved Schedules ({schedules.length})
        </h2>
        {schedules.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 text-xs text-slate-400">
            No schedules configured yet.
          </div>
        ) : (
          schedules.map((sched) => {
            const next = nextRunTime(sched);
            return (
              <div
                key={sched.id}
                className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100 truncate">{sched.title}</h3>
                    <p className="text-xs text-slate-400 break-words">{sched.command}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleSchedule(sched.id)}
                      aria-pressed={sched.enabled}
                      className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition ${
                        sched.enabled
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {sched.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSchedule(sched.id)}
                      aria-label={`Delete ${sched.title}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-800 bg-[#0B1120] text-slate-400 hover:text-red-400 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                  <span className="capitalize">
                    {sched.kind} • {sched.time}
                    {sched.kind === 'weekly' && typeof sched.dayOfWeek === 'number'
                      ? ` (${DAYS_OF_WEEK[sched.dayOfWeek]})`
                      : ''}
                    {sched.kind === 'monthly' && sched.dayOfMonth
                      ? ` (Day ${sched.dayOfMonth})`
                      : ''}
                  </span>
                  <span>
                    Next: {next ? next.toLocaleString() : sched.enabled ? '—' : 'Paused'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
