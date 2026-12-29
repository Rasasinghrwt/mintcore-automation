import { useNavigate } from 'react-router-dom';
import { AudioLines, Bot, CalendarClock, MessageSquare, Settings, Zap } from 'lucide-react';
import { QuickCommandBar } from '../components/QuickCommandBar';
import { StatusPill } from '../components/StatusPill';
import { TaskCard } from '../components/TaskCard';
import { resolveProvider } from '../ai/masterAI';
import { useSettingsStore } from '../store/settingsStore';
import { useTaskStore } from '../store/taskStore';
import { useUIStore } from '../store/uiStore';

const QUICK_CHIPS = [
  'Daily 8 AM reminder set karo',
  'React counter code likho',
  'file kholo aur browser me youtube kholo',
  'WhatsApp kholo',
];

export function Home() {
  const navigate = useNavigate();
  const providerSettings = useSettingsStore((s) => s.providerSettings);
  const tasks = useTaskStore((s) => s.tasks);
  const submitCommand = useTaskStore((s) => s.submitCommand);
  const emergencyStop = useUIStore((s) => s.emergencyStop);
  const openVoiceAgent = useUIStore((s) => s.openVoiceAgent);

  const activeProvider = resolveProvider(providerSettings);
  const activeTasks = tasks.filter((t) =>
    t.status === 'queued' || t.status === 'running' || t.status === 'paused'
  );
  const recentTasks = tasks
    .filter((t) => t.status === 'completed' || t.status === 'failed' || t.status === 'stopped')
    .slice(0, 5);

  const handleRunCommand = async (cmd: string) => {
    const task = await submitCommand(cmd);
    if (task) {
      navigate('/automation');
    }
  };

  return (
    <div className="space-y-5 animate-fadeUp">
      {/* Welcome */}
      <section className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
          Namaste • Ready
        </p>
        <h1 className="text-xl font-bold text-slate-100">Aapka personal AI assistant</h1>
        <p className="text-sm text-slate-400">
          Hindi ya English me command dein. Har step par honest execution report milegi.
        </p>
      </section>

      {/* AI Status Card + Live Talk */}
      <section className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 animate-emeraldPulse">
              <Bot className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-100">
                {emergencyStop ? 'Master AI Halted' : 'Master AI Online'}
              </div>
              <div className="text-xs text-slate-400 truncate">
                Provider: {activeProvider.name}
              </div>
            </div>
          </div>
          <StatusPill status={emergencyStop ? 'stopped' : 'live'} />
        </div>

        <button
          type="button"
          onClick={openVoiceAgent}
          className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
        >
          <AudioLines className="h-4 w-4" />
          Voice AI Agent (Live Talk)
        </button>
      </section>

      {/* Quick Command Input */}
      <section className="space-y-2.5">
        <QuickCommandBar onSubmitCommand={handleRunCommand} />
        <div className="flex flex-wrap gap-2">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleRunCommand(chip)}
              className="min-h-[38px] rounded-full border border-slate-800 bg-[#111C2E] px-3 py-1.5 text-xs text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 transition text-left"
            >
              {chip}
            </button>
          ))}
        </div>
      </section>

      {/* Quick Action Cards (2x2) */}
      <section className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate('/chat')}
          className="min-h-[76px] rounded-2xl border border-slate-800 bg-[#111C2E] p-3.5 text-left hover:border-emerald-500/40 transition flex flex-col justify-between"
        >
          <MessageSquare className="h-5 w-5 text-emerald-400" />
          <div>
            <div className="text-sm font-semibold text-slate-100">New Chat</div>
            <div className="text-[11px] text-slate-400">Hindi &amp; English AI</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/scheduler')}
          className="min-h-[76px] rounded-2xl border border-slate-800 bg-[#111C2E] p-3.5 text-left hover:border-emerald-500/40 transition flex flex-col justify-between"
        >
          <CalendarClock className="h-5 w-5 text-emerald-400" />
          <div>
            <div className="text-sm font-semibold text-slate-100">Scheduler</div>
            <div className="text-[11px] text-slate-400">In-app timers</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/automation')}
          className="min-h-[76px] rounded-2xl border border-slate-800 bg-[#111C2E] p-3.5 text-left hover:border-emerald-500/40 transition flex flex-col justify-between"
        >
          <Zap className="h-5 w-5 text-emerald-400" />
          <div>
            <div className="text-sm font-semibold text-slate-100">Automation</div>
            <div className="text-[11px] text-slate-400">Queue &amp; 8 agents</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="min-h-[76px] rounded-2xl border border-slate-800 bg-[#111C2E] p-3.5 text-left hover:border-emerald-500/40 transition flex flex-col justify-between"
        >
          <Settings className="h-5 w-5 text-emerald-400" />
          <div>
            <div className="text-sm font-semibold text-slate-100">Settings</div>
            <div className="text-[11px] text-slate-400">Provider &amp; security</div>
          </div>
        </button>
      </section>

      {/* Active Tasks */}
      {activeTasks.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">Active Tasks</h2>
            <button
              type="button"
              onClick={() => navigate('/automation')}
              className="text-xs text-emerald-400 hover:underline"
            >
              View all
            </button>
          </div>
          <div className="space-y-2.5">
            {activeTasks.map((task) => (
              <TaskCard key={task.id} task={task} compact />
            ))}
          </div>
        </section>
      ) : null}

      {/* Recent Activity */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">Recent Activity</h2>
          {recentTasks.length > 0 ? (
            <button
              type="button"
              onClick={() => navigate('/automation')}
              className="text-xs text-emerald-400 hover:underline"
            >
              History
            </button>
          ) : null}
        </div>
        {recentTasks.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 text-xs text-slate-400">
            No tasks executed yet. Run a command above to see honest step-by-step progress.
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentTasks.map((task) => (
              <TaskCard key={task.id} task={task} compact />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
