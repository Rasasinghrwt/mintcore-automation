import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Accessibility,
  CheckCircle2,
  Download,
  OctagonAlert,
  Plus,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import type {
  GeminiVoiceName,
  PermissionsState,
  ProviderKind,
  VoiceEngine,
  VoiceLang,
} from '../types';
import {
  clearAllStorage,
  exportAllStorage,
  importAllStorage,
} from '../core/safeStorage';
import {
  getDefaultBackendUrl,
  isAccessibilityEnabled,
  isNativeAndroid,
  openAccessibilitySettings,
} from '../core/nativeBridge';
import { useChatStore } from '../store/chatStore';
import { useScheduleStore } from '../store/scheduleStore';
import { useSettingsStore } from '../store/settingsStore';
import { useTaskStore } from '../store/taskStore';
import { useUIStore } from '../store/uiStore';

const PERM_LABELS: Array<{ key: keyof PermissionsState; label: string; desc: string }> = [
  {
    key: 'sensitiveActions',
    label: 'Sensitive Actions',
    desc: 'Allow confirmable browser, file, and native action attempts',
  },
  {
    key: 'notifications',
    label: 'Notifications',
    desc: 'Allow schedule alert notifications when granted by browser',
  },
  {
    key: 'voice',
    label: 'Voice Input & Speech',
    desc: 'Allow Web Speech API microphone and SpeechSynthesis playback',
  },
  {
    key: 'clipboard',
    label: 'Clipboard Access',
    desc: 'Allow copying assistant replies and code blocks',
  },
];

export function Settings() {
  const providerSettings = useSettingsStore((s) => s.providerSettings);
  const setProviderSettings = useSettingsStore((s) => s.setProviderSettings);
  const voiceLang = useSettingsStore((s) => s.voiceLang);
  const setVoiceLang = useSettingsStore((s) => s.setVoiceLang);
  const voiceEngine = useSettingsStore((s) => s.voiceEngine);
  const setVoiceEngine = useSettingsStore((s) => s.setVoiceEngine);
  const geminiVoice = useSettingsStore((s) => s.geminiVoice);
  const setGeminiVoice = useSettingsStore((s) => s.setGeminiVoice);
  const permissions = useSettingsStore((s) => s.permissions);
  const setPermission = useSettingsStore((s) => s.setPermission);
  const auditLog = useSettingsStore((s) => s.auditLog);
  const recordAudit = useSettingsStore((s) => s.recordAudit);
  const memory = useSettingsStore((s) => s.memory);
  const setPreference = useSettingsStore((s) => s.setPreference);
  const deletePreference = useSettingsStore((s) => s.deletePreference);
  const addProjectMemory = useSettingsStore((s) => s.addProjectMemory);
  const deleteProjectMemory = useSettingsStore((s) => s.deleteProjectMemory);
  const reloadSettings = useSettingsStore((s) => s.reloadFromStorage);

  const reloadChats = useChatStore((s) => s.reloadFromStorage);
  const reloadTasks = useTaskStore((s) => s.reloadFromStorage);
  const reloadSchedules = useScheduleStore((s) => s.reloadFromStorage);
  const stopAllRunningTasks = useTaskStore((s) => s.stopAllRunningTasks);

  const emergencyStop = useUIStore((s) => s.emergencyStop);
  const triggerEmergencyStop = useUIStore((s) => s.triggerEmergencyStop);
  const clearEmergencyStop = useUIStore((s) => s.clearEmergencyStop);
  const installPrompt = useUIStore((s) => s.installPrompt);
  const setInstallPrompt = useUIStore((s) => s.setInstallPrompt);
  const isInstalled = useUIStore((s) => s.isInstalled);
  const requestConfirm = useUIStore((s) => s.requestConfirm);
  const addToast = useUIStore((s) => s.addToast);

  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);

  const [prefKey, setPrefKey] = useState('');
  const [prefVal, setPrefVal] = useState('');
  const [projName, setProjName] = useState('');
  const [projNotes, setProjNotes] = useState('');

  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const refreshA11y = async () => {
      setAccessibilityEnabled(await isAccessibilityEnabled());
    };
    void refreshA11y();
    window.addEventListener('focus', refreshA11y);
    return () => window.removeEventListener('focus', refreshA11y);
  }, []);

  const handleTestConnection = async () => {
    const rawUrl = providerSettings.backendUrl.trim() || getDefaultBackendUrl();
    const url = rawUrl.replace(/\/+$/, '');
    if (!url) {
      addToast('Enter a backend URL first', 'warning');
      return;
    }
    setTestingConn(true);
    setHealthStatus(null);
    try {
      const headers: Record<string, string> = {};
      if (providerSettings.accessToken.trim()) {
        headers['x-app-token'] = providerSettings.accessToken.trim();
        headers.Authorization = `Bearer ${providerSettings.accessToken.trim()}`;
      }
      const res = await fetch(`${url}/api/health`, { headers });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        configured?: boolean;
        provider?: string;
        error?: string;
      };
      if (!res.ok) {
        setHealthStatus(`Failed: HTTP ${res.status}${data.error ? ` (${data.error})` : ''}`);
        addToast('Connection failed', 'error');
      } else {
        const providerLabel = data.provider || 'unconfigured';
        const keyLabel =
          typeof data.configured === 'boolean'
            ? data.configured
              ? 'AI_API_KEY configured'
              : 'AI_API_KEY missing on server'
            : data.status || 'ok';
        setHealthStatus(`Connected • ${providerLabel} • ${keyLabel}`);
        addToast(
          data.configured === false ? 'Connected (AI_API_KEY missing)' : 'Backend connected',
          data.configured === false ? 'warning' : 'success'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      setHealthStatus(`Failed: ${msg}`);
      addToast('Connection failed', 'error');
    } finally {
      setTestingConn(false);
    }
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
      addToast('App install accepted', 'success');
    }
  };

  const handleExportBackup = () => {
    const payload = exportAllStorage();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mintcore-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Backup exported', 'success');
  };

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const result = importAllStorage(text);
    if (!result.ok) {
      addToast(result.error || 'Import failed', 'error');
      return;
    }
    reloadSettings();
    reloadChats();
    reloadTasks();
    reloadSchedules();
    addToast(`Imported ${result.keysImported} storage sections`, 'success');
  };

  const handleClearAllData = async () => {
    const approved = await requestConfirm({
      title: 'Clear All Data',
      message: 'This will permanently delete all chats, tasks, schedules, memory, and audit logs.',
      action: 'data.clearAll',
      detail: 'All mintcore.* localStorage keys',
      confirmLabel: 'Clear Everything',
      destructive: true,
    });

    if (!approved) {
      recordAudit('data.clearAll', 'Clear All Data cancelled', false);
      return;
    }

    clearAllStorage();
    reloadSettings();
    reloadChats();
    reloadTasks();
    reloadSchedules();
    addToast('All local data cleared', 'info');
  };

  return (
    <div className="space-y-5 animate-fadeUp">
      <div>
        <h1 className="text-lg font-bold text-slate-100">Settings</h1>
        <p className="text-xs text-slate-400">
          AI Provider, voice, permissions, memory backup, and security controls
        </p>
      </div>

      {/* 1. AI Provider */}
      <section className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">1. AI Provider</h2>
          <span className="text-[11px] text-emerald-400">API keys server-side only</span>
        </div>

        <div className="space-y-1">
          <label htmlFor="provider-select" className="text-xs text-slate-400">
            Active Provider
          </label>
          <select
            id="provider-select"
            value={providerSettings.provider}
            onChange={(e) => setProviderSettings({ provider: e.target.value as ProviderKind })}
            className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
          >
            <option value="mock">Mock (Offline Default)</option>
            <option value="http">HTTP Backend (POST /api/ai)</option>
            <option value="ext1" disabled>
              External Cloud AI A (requires backend)
            </option>
            <option value="ext2" disabled>
              External Cloud AI B (requires backend)
            </option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="backend-url" className="text-xs text-slate-400">
            Backend URL
          </label>
          <input
            id="backend-url"
            type="url"
            value={providerSettings.backendUrl}
            onChange={(e) => setProviderSettings({ backendUrl: e.target.value })}
            placeholder={getDefaultBackendUrl() || 'Same-origin'}
            className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="backend-token" className="text-xs text-slate-400">
            Optional App Access Token
          </label>
          <input
            id="backend-token"
            type="password"
            value={providerSettings.accessToken}
            onChange={(e) => setProviderSettings({ accessToken: e.target.value })}
            placeholder="Optional APP_ACCESS_TOKEN"
            className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={testingConn}
            onClick={() => void handleTestConnection()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1120] px-4 text-xs font-semibold text-slate-200 hover:border-emerald-500/50 transition"
          >
            <Wifi className="h-4 w-4 text-emerald-400" />
            {testingConn ? 'Testing...' : 'Test Connection'}
          </button>
          {healthStatus ? (
            <span className="text-xs text-slate-300 truncate">{healthStatus}</span>
          ) : null}
        </div>
      </section>

      {/* 2. Voice & App */}
      <section className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-100">2. Voice &amp; App</h2>

        <div className="space-y-1">
          <label htmlFor="voice-lang" className="text-xs text-slate-400">
            Default Voice Language
          </label>
          <select
            id="voice-lang"
            value={voiceLang}
            onChange={(e) => setVoiceLang(e.target.value as VoiceLang)}
            className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
          >
            <option value="hi-IN">Hindi (hi-IN)</option>
            <option value="en-IN">English India (en-IN)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs text-slate-400">Voice Engine</span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'gemini', label: 'Gemini Natural Voice (Cloud)' },
                { id: 'device', label: 'Device Offline Voice' },
              ] as Array<{ id: VoiceEngine; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={voiceEngine === opt.id}
                onClick={() => setVoiceEngine(opt.id)}
                className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                  voiceEngine === opt.id
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-800 bg-[#0B1120] text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="gemini-voice" className="text-xs text-slate-400">
            Gemini Voice
          </label>
          <select
            id="gemini-voice"
            value={geminiVoice}
            onChange={(e) => setGeminiVoice(e.target.value as GeminiVoiceName)}
            className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
          >
            <option value="Kore">Kore (Balanced)</option>
            <option value="Aoede">Aoede (Warm)</option>
            <option value="Puck">Puck (Energetic)</option>
            <option value="Charon">Charon (Deep)</option>
          </select>
        </div>

        {!isInstalled && installPrompt ? (
          <button
            type="button"
            onClick={() => void handleInstallPwa()}
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            <Smartphone className="h-4 w-4" />
            Install App
          </button>
        ) : (
          <p className="text-xs text-slate-400">
            {isInstalled
              ? 'App is already running in installed standalone mode.'
              : 'PWA install prompt not offered by this browser right now.'}
          </p>
        )}
      </section>

      {/* 3. Permissions & Accessibility */}
      <section className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-100">3. Permissions &amp; Accessibility</h2>

        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Accessibility className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-semibold text-slate-100">
                Accessibility Full Control
              </span>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                accessibilityEnabled
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-purple-500/30 bg-purple-500/15 text-purple-300'
              }`}
            >
              {isNativeAndroid()
                ? accessibilityEnabled
                  ? 'Enabled'
                  : 'Disabled'
                : 'Requires APK'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Allows MINTCORE to click buttons, type text, and automate multi-step flows inside other Android apps.
          </p>
          <button
            type="button"
            onClick={async () => {
              const res = await openAccessibilitySettings();
              if (!res.ok && res.reason) {
                addToast(res.reason, 'warning');
              }
            }}
            className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-[#111C2E] px-3 text-xs font-semibold text-slate-200 hover:border-emerald-500/50 transition"
          >
            Open Android Accessibility Settings
          </button>
        </div>

        <div className="space-y-2.5">
          {PERM_LABELS.map(({ key, label, desc }) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1120] p-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">{label}</div>
                <div className="text-[11px] text-slate-400">{desc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={permissions[key]}
                onClick={() => setPermission(key, !permissions[key])}
                className={`min-h-[36px] min-w-[54px] rounded-full px-2.5 text-xs font-semibold transition ${
                  permissions[key]
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {permissions[key] ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Memory & Data Backup */}
      <section className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-4">
        <h2 className="text-sm font-semibold text-slate-100">4. Memory &amp; Data</h2>

        {/* Preferences key-value */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-300">Preferences</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={prefKey}
              onChange={(e) => setPrefKey(e.target.value)}
              placeholder="Key"
              className="min-h-[40px] w-1/3 rounded-xl border border-slate-800 bg-[#0B1120] px-2.5 text-xs text-slate-100"
            />
            <input
              type="text"
              value={prefVal}
              onChange={(e) => setPrefVal(e.target.value)}
              placeholder="Value"
              className="min-h-[40px] flex-1 rounded-xl border border-slate-800 bg-[#0B1120] px-2.5 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                if (!prefKey.trim()) return;
                setPreference(prefKey, prefVal);
                setPrefKey('');
                setPrefVal('');
                addToast('Preference saved', 'success');
              }}
              aria-label="Add preference"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-emerald-500 text-slate-950"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            {Object.entries(memory.preferences).map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-emerald-300">{k}:</span>{' '}
                  <span className="text-slate-200">{v}</span>
                </div>
                <button
                  type="button"
                  onClick={() => deletePreference(k)}
                  aria-label={`Delete preference ${k}`}
                  className="text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Project Memory */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-300">Project Memory</h3>
          <div className="space-y-2">
            <input
              type="text"
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              placeholder="Project name"
              className="min-h-[40px] w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-xs text-slate-100"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={projNotes}
                onChange={(e) => setProjNotes(e.target.value)}
                placeholder="Notes / context"
                className="min-h-[40px] flex-1 rounded-xl border border-slate-800 bg-[#0B1120] px-3 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (!projName.trim()) return;
                  addProjectMemory(projName, projNotes);
                  setProjName('');
                  setProjNotes('');
                  addToast('Project memory added', 'success');
                }}
                className="min-h-[40px] rounded-xl bg-emerald-500 px-3 text-xs font-semibold text-slate-950"
              >
                Add
              </button>
            </div>
          </div>

          {memory.projects.map((p) => (
            <div
              key={p.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] p-2.5 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-slate-100">{p.name}</div>
                <div className="text-slate-400 break-words">{p.notes}</div>
              </div>
              <button
                type="button"
                onClick={() => deleteProjectMemory(p.id)}
                aria-label={`Delete project ${p.name}`}
                className="text-slate-400 hover:text-red-400 shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Backup / Restore / Clear */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleExportBackup}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1120] px-3 text-xs font-semibold text-slate-200 hover:border-emerald-500/50 transition"
          >
            <Download className="h-4 w-4 text-emerald-400" />
            Export JSON
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportBackup(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1120] px-3 text-xs font-semibold text-slate-200 hover:border-emerald-500/50 transition"
          >
            <Upload className="h-4 w-4 text-emerald-400" />
            Import JSON
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleClearAllData()}
          className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 text-xs font-semibold text-red-300 hover:bg-red-500/20 transition"
        >
          <Trash2 className="h-4 w-4" />
          Clear All Data
        </button>
      </section>

      {/* 5. Security */}
      <section className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-100">5. Security &amp; Audit Log</h2>
        </div>

        <button
          type="button"
          onClick={() => {
            if (emergencyStop) {
              clearEmergencyStop();
            } else {
              triggerEmergencyStop();
              stopAllRunningTasks();
            }
          }}
          className={`min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
            emergencyStop
              ? 'border border-red-400 bg-red-500/20 text-red-200'
              : 'bg-red-600 text-white hover:bg-red-500'
          }`}
        >
          <OctagonAlert className="h-5 w-5" />
          {emergencyStop ? 'Reset Emergency Stop' : 'EMERGENCY STOP'}
        </button>

        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-400">
            Audit Log (last {Math.min(50, auditLog.length)} of {auditLog.length})
          </div>
          {auditLog.length === 0 ? (
            <p className="text-xs text-slate-500">No sensitive actions recorded yet.</p>
          ) : (
            <ul className="max-h-56 overflow-y-auto space-y-1.5">
              {auditLog.slice(0, 50).map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-slate-800 bg-[#0B1120] p-2.5 text-[11px] space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-200">{entry.action}</span>
                    <span
                      className={
                        entry.approved ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'
                      }
                    >
                      {entry.approved ? 'APPROVED' : 'REJECTED'}
                    </span>
                  </div>
                  <div className="text-slate-400 truncate">{entry.detail}</div>
                  <div className="text-slate-500">
                    {new Date(entry.timestamp).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 6. About */}
      <section className="rounded-2xl border border-slate-800 bg-[#111C2E] p-4 space-y-2.5 text-xs text-slate-300">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">6. About</h2>
          <span className="font-mono text-emerald-400">v1.0.0</span>
        </div>
        <p className="text-slate-400">
          MINTCORE AUTOMATION — Android-first PWA with strict separation between frontend UI, AI orchestration, backend proxy, and native bridge.
        </p>
        <ul className="space-y-1 text-slate-300">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            Live: Bilingual Chat, Coding, In-App Scheduler, Web Speech Voice
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-purple-400 shrink-0" />
            Honest Stubs: Android App Launch, Screen Tap, File Manager, Browser, Video
          </li>
        </ul>
      </section>
    </div>
  );
}
