import type { ParsedIntent, PlannedStep, ProviderSettings } from '../types';
import { getDefaultBackendUrl } from '../core/nativeBridge';
import { parseCommandIntents } from './intentParser';

function mapPlannedStepToIntent(step: PlannedStep): ParsedIntent | null {
  const val = typeof step.value === 'string' ? step.value.trim() : '';

  switch (step.action) {
    case 'launch_app':
      return {
        rawSegment: val || 'app',
        agentId: 'android',
        action: 'android.launchApp',
        title: `Launch App: ${val}`,
        sensitive: true,
        params: { query: val, target: val },
      };
    case 'wait': {
      const ms = Math.min(30000, Math.max(200, Number(step.ms) || 1500));
      return {
        rawSegment: `wait ${ms}ms`,
        agentId: 'android',
        action: 'screen.wait',
        title: `Wait ${Math.round(ms / 100) / 10}s`,
        sensitive: false,
        params: { ms: String(ms) },
      };
    }
    case 'click_text':
      return {
        rawSegment: val,
        agentId: 'android',
        action: 'screen.clickText',
        title: `Tap "${val}"`,
        sensitive: true,
        params: { text: val },
      };
    case 'type_text':
      return {
        rawSegment: val,
        agentId: 'android',
        action: 'screen.typeText',
        title: `Type "${val}"`,
        sensitive: true,
        params: { text: val },
      };
    case 'open_url':
      return {
        rawSegment: val,
        agentId: 'browser',
        action: 'screen.openUrl',
        title: `Open URL: ${val}`,
        sensitive: true,
        params: { url: val },
      };
    case 'global_action':
      return {
        rawSegment: val,
        agentId: 'android',
        action: 'screen.globalAction',
        title: `System Action: ${val}`,
        sensitive: false,
        params: { action: val },
      };
    case 'speak':
      return {
        rawSegment: val,
        agentId: 'voice',
        action: 'voice.speak',
        title: `Speak: ${val.slice(0, 32)}`,
        sensitive: false,
        params: { text: val },
      };
    default:
      return null;
  }
}

export async function planCommandWithAI(
  command: string,
  settings: ProviderSettings
): Promise<{ understood?: string; intents: ParsedIntent[] }> {
  const clean = command.trim();
  if (!clean) return { intents: [] };

  const baseUrl = (settings.backendUrl.trim() || getDefaultBackendUrl()).replace(/\/+$/, '');
  const canCallPlanner = Boolean(baseUrl) && (typeof navigator === 'undefined' || navigator.onLine);

  if (canCallPlanner) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (settings.accessToken.trim()) {
        headers['x-app-token'] = settings.accessToken.trim();
      }

      const res = await fetch(`${baseUrl}/api/plan`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ command: clean }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        understood?: string;
        steps?: PlannedStep[];
      };

      if (res.ok && data.ok && Array.isArray(data.steps) && data.steps.length > 0) {
        const mapped = data.steps
          .map(mapPlannedStepToIntent)
          .filter((item): item is ParsedIntent => item !== null);
        if (mapped.length > 0) {
          return {
            understood: data.understood,
            intents: mapped,
          };
        }
      }
    } catch {
      // Fall back to local intentParser when /api/plan is unreachable
    }
  }

  return {
    intents: parseCommandIntents(clean),
  };
}
