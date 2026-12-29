import { Capacitor, registerPlugin } from '@capacitor/core';
import type { IntentAction, NativeActionResult } from '../types';

export interface InstalledAppInfo {
  name: string;
  packageName: string;
}

interface LaunchAppResponse {
  ok: boolean;
  launchedApp?: string;
  packageName?: string;
  reason?: string;
}

interface AppLauncherPluginInterface {
  listInstalledApps(): Promise<{ apps: InstalledAppInfo[] }>;
  launchApp(options: { query: string }): Promise<LaunchAppResponse>;
}

export interface NativeSpeechResult {
  ok: boolean;
  transcript?: string;
  error?: string;
}

interface NativeSpeechPluginInterface {
  startListening(options: { language: string }): Promise<NativeSpeechResult>;
  stopListening(): Promise<void>;
}

interface ScreenAgentPluginInterface {
  isAccessibilityEnabled(): Promise<{ enabled: boolean }>;
  openAccessibilitySettings(): Promise<NativeActionResult>;
  clickByText(options: { text: string }): Promise<NativeActionResult>;
  typeText(options: { text: string }): Promise<NativeActionResult>;
  globalAction(options: { action: string }): Promise<NativeActionResult>;
  openUrl(options: { url: string }): Promise<NativeActionResult>;
}

interface NativeSchedulerPluginInterface {
  scheduleAlarm(options: {
    id: string;
    title: string;
    command: string;
    triggerAtMs: number;
    repeatDaily: boolean;
    hour: number;
    minute: number;
  }): Promise<NativeActionResult>;
  cancelAlarm(options: { id: string }): Promise<NativeActionResult>;
  getPendingTask(): Promise<{ command: string | null }>;
}

const AppLauncher = registerPlugin<AppLauncherPluginInterface>('AppLauncher');
const NativeSpeech = registerPlugin<NativeSpeechPluginInterface>('NativeSpeech');
const ScreenAgent = registerPlugin<ScreenAgentPluginInterface>('ScreenAgent');
const NativeScheduler = registerPlugin<NativeSchedulerPluginInterface>('NativeScheduler');

export const NATIVE_BACKEND_URL = 'https://mintcore-automation.rasarawat6644.workers.dev';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform();
}

export async function startNativeSpeech(language: string): Promise<NativeSpeechResult> {
  if (!isNativeAndroid()) {
    return { ok: false, error: 'NOT_IMPLEMENTED: NativeSpeech requires Android APK' };
  }
  try {
    return await NativeSpeech.startListening({ language });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'NativeSpeech failed',
    };
  }
}

export async function stopNativeSpeech(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await NativeSpeech.stopListening();
  } catch {
    // Ignore stop errors
  }
}

export async function isAccessibilityEnabled(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await ScreenAgent.isAccessibilityEnabled();
    return Boolean(res.enabled);
  } catch {
    return false;
  }
}

export async function openAccessibilitySettings(): Promise<NativeActionResult> {
  if (!isNativeAndroid()) {
    return {
      ok: false,
      reason: 'NOT_IMPLEMENTED: Accessibility settings require the Android APK',
    };
  }
  try {
    return await ScreenAgent.openAccessibilitySettings();
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Unable to open Accessibility settings',
    };
  }
}

export async function scheduleNativeAlarm(options: {
  id: string;
  title: string;
  command: string;
  triggerAtMs: number;
  repeatDaily: boolean;
  hour: number;
  minute: number;
}): Promise<NativeActionResult> {
  if (!isNativeAndroid()) {
    return {
      ok: false,
      reason: 'NOT_IMPLEMENTED: Background alarms require the Android APK',
    };
  }
  try {
    return await NativeScheduler.scheduleAlarm(options);
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Failed to schedule native alarm',
    };
  }
}

export async function cancelNativeAlarm(id: string): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await NativeScheduler.cancelAlarm({ id });
  } catch {
    // Ignore cancel errors
  }
}

export async function consumePendingNativeTask(): Promise<string | null> {
  if (!isNativeAndroid()) return null;
  try {
    const res = await NativeScheduler.getPendingTask();
    return res.command && res.command.trim() ? res.command.trim() : null;
  } catch {
    return null;
  }
}

export function getDefaultBackendUrl(): string {
  if (isNativeAndroid()) {
    return NATIVE_BACKEND_URL;
  }
  return typeof window !== 'undefined' ? window.location.origin : '';
}

function extractAppQuery(raw: string): string {
  const cleaned = raw
    .replace(/\b(kholo|open|launch|start|chalu|karo|app)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || raw.trim();
}

export async function listInstalledApps(): Promise<NativeActionResult> {
  if (!isNativeAndroid()) {
    return {
      ok: false,
      reason: 'NOT_IMPLEMENTED: android.listInstalledApps — Install the Android APK to list apps',
    };
  }
  try {
    const res = await AppLauncher.listInstalledApps();
    return { ok: true, data: res.apps };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Failed to list installed apps',
    };
  }
}

/**
 * Single integration boundary for Android Capacitor plugins and backend-only APIs.
 * Unimplemented native/backend actions always return an honest failure result.
 */
export async function executeNativeAction(
  action: IntentAction,
  params: Record<string, string> = {}
): Promise<NativeActionResult> {
  switch (action) {
    case 'android.launchApp': {
      const rawTarget = params.query || params.target || '';
      const query = extractAppQuery(rawTarget);

      if (!isNativeAndroid()) {
        return {
          ok: false,
          reason:
            'NOT_IMPLEMENTED: android.launchApp — Install the Android APK to launch apps',
        };
      }

      try {
        const res = await AppLauncher.launchApp({ query });
        if (res.ok) {
          return { ok: true, data: res };
        }
        return {
          ok: false,
          reason: res.reason || `APP_NOT_FOUND: ${query}`,
        };
      } catch (err) {
        return {
          ok: false,
          reason: err instanceof Error ? err.message : `APP_LAUNCH_FAILED: ${query}`,
        };
      }
    }
    case 'screen.clickText': {
      const text = params.text || params.value || '';
      if (!isNativeAndroid()) {
        return {
          ok: false,
          reason: 'NOT_IMPLEMENTED: screen.clickText — Install the Android APK',
        };
      }
      return ScreenAgent.clickByText({ text });
    }
    case 'screen.typeText': {
      const text = params.text || params.value || '';
      if (!isNativeAndroid()) {
        return {
          ok: false,
          reason: 'NOT_IMPLEMENTED: screen.typeText — Install the Android APK',
        };
      }
      return ScreenAgent.typeText({ text });
    }
    case 'screen.globalAction': {
      const act = params.action || params.value || '';
      if (!isNativeAndroid()) {
        return {
          ok: false,
          reason: 'NOT_IMPLEMENTED: screen.globalAction — Install the Android APK',
        };
      }
      return ScreenAgent.globalAction({ action: act });
    }
    case 'screen.openUrl': {
      const url = params.url || params.value || '';
      if (!isNativeAndroid()) {
        return {
          ok: false,
          reason: `NOT_IMPLEMENTED: screen.openUrl (${url}) — Install the Android APK`,
        };
      }
      return ScreenAgent.openUrl({ url });
    }
    case 'android.screenTap':
      return {
        ok: false,
        reason: 'NOT_IMPLEMENTED: android.screenTap — Use Accessibility click_text step',
      };
    case 'browser.navigate': {
      const url = params.url || 'target URL';
      if (isNativeAndroid() && /^https?:\/\//i.test(url)) {
        return ScreenAgent.openUrl({ url });
      }
      return {
        ok: false,
        reason: `NOT_IMPLEMENTED: browser.navigate (${url}) — Requires native module`,
      };
    }
    case 'files.manage':
      return {
        ok: false,
        reason: 'NOT_IMPLEMENTED: files.manage — Requires native module',
      };
    case 'files.pick':
      return {
        ok: false,
        reason: 'NOT_IMPLEMENTED: files.pick — Requires native module',
      };
    case 'video.process':
      return {
        ok: false,
        reason: 'NOT_IMPLEMENTED: video.process — Requires native module',
      };
    case 'youtube.api':
      return {
        ok: false,
        reason: 'REQUIRES_BACKEND: youtube.api — Requires server-side OAuth & API integration',
      };
    case 'integrations.external':
      return {
        ok: false,
        reason: 'NOT_IMPLEMENTED: integrations.external — Requires native module or backend connector',
      };
    default:
      return {
        ok: false,
        reason: `NOT_IMPLEMENTED: ${action}`,
      };
  }
}
