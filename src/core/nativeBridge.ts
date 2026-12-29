import type { IntentAction, NativeActionResult } from '../types';

/**
 * Single integration boundary for future Android Capacitor plugins and backend-only APIs.
 * Every unimplemented native/backend action returns an honest failure result.
 */
export async function executeNativeAction(
  action: IntentAction,
  params: Record<string, string> = {}
): Promise<NativeActionResult> {
  switch (action) {
    case 'android.launchApp': {
      const target = params.target || 'target app';
      return {
        ok: false,
        reason: `NOT_IMPLEMENTED: android.launchApp (${target}) — Requires native module`,
      };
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
