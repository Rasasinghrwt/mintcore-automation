import type { ProviderSettings } from '../types';
import { HttpProvider } from './httpProvider';
import { MockProvider } from './mockProvider';
import type { AICompleteParams, AIProvider } from './provider';

export function resolveProvider(settings: ProviderSettings): AIProvider {
  if (settings.provider === 'http') {
    return new HttpProvider({
      backendUrl: settings.backendUrl,
      accessToken: settings.accessToken,
    });
  }
  return new MockProvider();
}

export const MASTER_SYSTEM_PROMPT = [
  'You are MINTCORE AUTOMATION, an autonomous personal AI assistant.',
  'Understand both Hindi (Devanagari & Hinglish) and English.',
  'Be honest about capabilities: never claim a native Android, browser, file, or external API action succeeded unless it actually executed.',
  'Keep answers concise and format code/steps cleanly in Markdown.',
].join(' ');

export async function runMasterAICompletion(
  settings: ProviderSettings,
  params: Omit<AICompleteParams, 'system'>
): Promise<string> {
  const provider = resolveProvider(settings);
  return provider.complete({
    ...params,
    system: MASTER_SYSTEM_PROMPT,
  });
}

export function parseScheduleTimeHint(text: string): {
  kind: 'once' | 'daily' | 'weekly' | 'monthly';
  time: string;
} {
  const lower = text.toLowerCase();
  let kind: 'once' | 'daily' | 'weekly' | 'monthly' = 'once';
  if (lower.includes('daily') || lower.includes('roz') || lower.includes('har din')) {
    kind = 'daily';
  } else if (lower.includes('weekly') || lower.includes('har hafte')) {
    kind = 'weekly';
  } else if (lower.includes('monthly') || lower.includes('har mahine')) {
    kind = 'monthly';
  }

  let hours = 9;
  let minutes = 0;

  const amPmMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje)/i);
  if (amPmMatch) {
    hours = Number.parseInt(amPmMatch[1], 10);
    minutes = amPmMatch[2] ? Number.parseInt(amPmMatch[2], 10) : 0;
    const meridiem = amPmMatch[3].toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
  } else {
    const hmMatch = lower.match(/\b(\d{1,2}):(\d{2})\b/);
    if (hmMatch) {
      hours = Number.parseInt(hmMatch[1], 10);
      minutes = Number.parseInt(hmMatch[2], 10);
    }
  }

  hours = Math.min(23, Math.max(0, hours));
  minutes = Math.min(59, Math.max(0, minutes));

  return {
    kind,
    time: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
  };
}
