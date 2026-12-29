import type { ReactNode } from 'react';
import { OctagonAlert, WifiOff } from 'lucide-react';
import { useUIStore } from '../store/uiStore';
import { BottomNav } from './BottomNav';
import { ConfirmModal } from './ConfirmModal';
import { ToastContainer } from './Toast';
import { VoiceAgentModal } from './VoiceAgentModal';

export function Layout({ children }: { children: ReactNode }) {
  const online = useUIStore((s) => s.online);
  const emergencyStop = useUIStore((s) => s.emergencyStop);
  const clearEmergencyStop = useUIStore((s) => s.clearEmergencyStop);

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#0B1120]/90 backdrop-blur-md safe-top">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-emeraldPulse" />
            <span className="text-sm font-bold tracking-wider text-slate-100">
              MINTCORE <span className="text-emerald-400">AUTOMATION</span>
            </span>
          </div>
          <span className="rounded-full border border-slate-800 bg-[#111C2E] px-2.5 py-1 text-[11px] font-medium text-slate-400">
            {online ? 'Online' : 'Offline'}
          </span>
        </div>

        {!online ? (
          <div className="border-t border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
            <div className="mx-auto flex max-w-xl items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>Offline mode — local Mock AI, chat history, and schedules remain available.</span>
            </div>
          </div>
        ) : null}

        {emergencyStop ? (
          <div className="border-t border-red-500/40 bg-red-500/15 px-4 py-2 text-xs text-red-200">
            <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <OctagonAlert className="h-4 w-4 shrink-0 text-red-400" />
                <span className="font-medium">Emergency Stop is ON. New tasks are blocked.</span>
              </div>
              <button
                type="button"
                onClick={clearEmergencyStop}
                className="min-h-[32px] rounded-lg border border-red-400/40 bg-red-500/20 px-2.5 py-1 text-[11px] font-semibold text-red-100 hover:bg-red-500/30 transition"
              >
                Reset
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-4 pb-24">
        {children}
      </main>

      <BottomNav />
      <ConfirmModal />
      <VoiceAgentModal />
      <ToastContainer />
    </div>
  );
}
