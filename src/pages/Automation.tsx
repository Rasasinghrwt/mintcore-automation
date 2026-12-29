import { useState } from 'react';
import { OctagonAlert } from 'lucide-react';
import { getAllAgents } from '../agents/registry';
import { QuickCommandBar } from '../components/QuickCommandBar';
import { StatusPill } from '../components/StatusPill';
import { TaskCard } from '../components/TaskCard';
import { useTaskStore } from '../store/taskStore';
import { useUIStore } from '../store/uiStore';

type TaskTab = 'all' | 'running' | 'completed' | 'failed';

export function Automation() {
  const [tab, setTab] = useState<TaskTab>('all');
  const tasks = useTaskStore((s) => s.tasks);
  const submitCommand = useTaskStore((s) => s.submitCommand);
  const pauseTask = useTaskStore((s) => s.pauseTask);
  const resumeTask = useTaskStore((s) => s.resumeTask);
  const stopTask = useTaskStore((s) => s.stopTask);
  const retryTask = useTaskStore((s) => s.retryTask);
  const stopAllRunningTasks = useTaskStore((s) => s.stopAllRunningTasks);

  const emergencyStop = useUIStore((s) => s.emergencyStop);
  const triggerEmergencyStop = useUIStore((s) => s.triggerEmergencyStop);
  const clearEmergencyStop = useUIStore((s) => s.clearEmergencyStop);

  const agents = getAllAgents();

  const filteredTasks = tasks.filter((t) => {
    if (tab === 'running') {
      return t.status === 'running' || t.status === 'queued' || t.status === 'paused';
    }
    if (tab === 'completed') return t.status === 'completed';
    if (tab === 'failed') return t.status === 'failed' || t.status === 'stopped';
    return true;
  });

  const handleEmergencyToggle = () => {
    if (emergencyStop) {
      clearEmergencyStop();
    } else {
      triggerEmergencyStop();
      stopAllRunningTasks();
    }
  };

  return (
    <div className="space-y-5 animate-fadeUp">
      {/* Header + Global Emergency Stop */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-100">Automation Center</h1>
          <p className="text-xs text-slate-400">
            Real step execution &amp; honest native capability status
          </p>
        </div>
        <button
          type="button"
          onClick={handleEmergencyToggle}
          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            emergencyStop
              ? 'border border-red-400 bg-red-500/20 text-red-200'
              : 'bg-red-600 text-white hover:bg-red-500'
          }`}
        >
          <OctagonAlert className="h-4 w-4" />
          {emergencyStop ? 'Reset Stop' : 'Emergency Stop'}
        </button>
      </div>

      {/* Quick Command */}
      <QuickCommandBar onSubmitCommand={submitCommand} />

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-800 bg-[#111C2E] p-1.5">
        {(['all', 'running', 'completed', 'failed'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[40px] rounded-xl text-xs font-semibold capitalize transition ${
              tab === key
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {/* Task Queue */}
      <section className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 text-xs text-slate-400">
            No tasks in "{tab}" view.
          </div>
        ) : (
          filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onPause={pauseTask}
              onResume={resumeTask}
              onStop={stopTask}
              onRetry={retryTask}
            />
          ))
        )}
      </section>

      {/* Agent Capability Registry (8 Agents) */}
      <section className="space-y-3 pt-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">
            Multi-Agent Registry ({agents.length} Agents)
          </h2>
          <p className="text-xs text-slate-400">
            Live browser capabilities vs native Android / backend modules
          </p>
        </div>

        <div className="space-y-2.5">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="rounded-2xl border border-slate-800 bg-[#111C2E] p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">{agent.name}</h3>
                  <p className="text-xs text-slate-400">{agent.description}</p>
                </div>
                <StatusPill status={agent.status} />
              </div>

              <div className="flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-2">
                {agent.capabilities.map((cap) => (
                  <div
                    key={cap.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120] px-2.5 py-1 text-[11px] text-slate-300"
                  >
                    <span>{cap.label}</span>
                    <StatusPill status={cap.status} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
