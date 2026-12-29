import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Chat } from './pages/Chat';
import { Automation } from './pages/Automation';
import { Scheduler } from './pages/Scheduler';
import { Settings } from './pages/Settings';
import { isScheduleDue } from './core/scheduler';
import { consumePendingNativeTask } from './core/nativeBridge';
import { useScheduleStore } from './store/scheduleStore';
import { useTaskStore } from './store/taskStore';
import { useSettingsStore } from './store/settingsStore';
import { useUIStore, type BeforeInstallPromptEvent } from './store/uiStore';

function AppShell() {
  const setOnline = useUIStore((s) => s.setOnline);
  const setInstallPrompt = useUIStore((s) => s.setInstallPrompt);
  const setIsInstalled = useUIStore((s) => s.setIsInstalled);

  useEffect(() => {
    const checkPending = async () => {
      const cmd = await consumePendingNativeTask();
      if (cmd) {
        void useTaskStore.getState().submitCommand(cmd);
      }
    };

    void checkPending();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkPending();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [setOnline, setInstallPrompt, setIsInstalled]);

  // Smart Scheduler loop: checks every 30s while app is open, guarded by lastRunAt
  useEffect(() => {
    const tick = () => {
      if (useUIStore.getState().emergencyStop) return;
      const now = new Date();
      const schedules = useScheduleStore.getState().schedules;

      for (const sched of schedules) {
        if (isScheduleDue(sched, now)) {
          useScheduleStore.getState().markScheduleRun(sched.id, now.getTime());
          void useTaskStore.getState().submitCommand(sched.command);

          const notifAllowed = useSettingsStore.getState().permissions.notifications;
          if (
            notifAllowed &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            new Notification(`MINTCORE: ${sched.title}`, {
              body: sched.command,
              icon: '/icon.svg',
            });
          }
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/automation" element={<Automation />} />
        <Route path="/scheduler" element={<Scheduler />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
