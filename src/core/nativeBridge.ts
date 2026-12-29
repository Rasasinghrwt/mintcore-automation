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

const AppLauncher = registerPlugin<AppLauncherPluginInterface>('AppLauncher');
const NativeSpeech = registerPlugin<NativeSpeechPluginInterface>('NativeSpeech');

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
          return {
            ok: true,
            data: res,
          };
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
    case 'android.screenTap':
      return {
        ok: false,
        reason: 'NOT_IMPLEMENTED: android.screenTap — Requires native module',
      };
    case 'browser.navigate': {
      const url = params.url || 'target URL';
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
