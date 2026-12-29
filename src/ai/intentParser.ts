import type { ParsedIntent } from '../types';

const COMPOUND_SPLIT_RE = /\s+(?:aur|and|then|phir)\s+/i;

function parseSingleSegment(segment: string): ParsedIntent {
  const clean = segment.trim();
  const lower = clean.toLowerCase();

  // YouTube API / YouTube specific
  if (lower.includes('youtube') && (lower.includes('api') || lower.includes('upload') || lower.includes('video'))) {
    return {
      rawSegment: clean,
      agentId: 'browser',
      action: 'youtube.api',
      title: `YouTube API: ${clean}`,
      sensitive: true,
      params: { query: clean },
    };
  }

  // Browser navigation
  if (
    lower.includes('browser') ||
    lower.includes('chrome') ||
    lower.includes('website') ||
    lower.includes('url') ||
    lower.includes('http://') ||
    lower.includes('https://') ||
    (lower.includes('youtube') && (lower.includes('kholo') || lower.includes('open')))
  ) {
    const urlMatch = clean.match(/https?:\/\/[^\s]+/i);
    const url = urlMatch ? urlMatch[0] : lower.includes('youtube') ? 'https://youtube.com' : clean;
    return {
      rawSegment: clean,
      agentId: 'browser',
      action: 'browser.navigate',
      title: `Browser Navigate: ${url}`,
      sensitive: true,
      params: { url },
    };
  }

  // File management
  if (
    lower.includes('file') ||
    lower.includes('folder') ||
    lower.includes('directory') ||
    lower.includes('document') ||
    lower.includes('storage')
  ) {
    const isPick = lower.includes('pick') || lower.includes('select') || lower.includes('chuno');
    return {
      rawSegment: clean,
      agentId: 'files',
      action: isPick ? 'files.pick' : 'files.manage',
      title: isPick ? `Pick File: ${clean}` : `File Manage: ${clean}`,
      sensitive: true,
      params: { target: clean },
    };
  }

  // Video editing
  if (
    lower.includes('video') ||
    lower.includes('trim') ||
    lower.includes('render') ||
    lower.includes('ffmpeg') ||
    lower.includes('clip')
  ) {
    return {
      rawSegment: clean,
      agentId: 'video',
      action: 'video.process',
      title: `Video Process: ${clean}`,
      sensitive: true,
      params: { target: clean },
    };
  }

  // Android screen tap / app launch
  if (lower.includes('tap') || lower.includes('click screen') || lower.includes('swipe')) {
    return {
      rawSegment: clean,
      agentId: 'android',
      action: 'android.screenTap',
      title: `Screen Tap: ${clean}`,
      sensitive: true,
      params: { target: clean },
    };
  }

  if (
    lower.includes('whatsapp') ||
    lower.includes('instagram') ||
    lower.includes('telegram') ||
    lower.includes('app kholo') ||
    lower.includes('open app') ||
    lower.includes('launch')
  ) {
    return {
      rawSegment: clean,
      agentId: 'android',
      action: 'android.launchApp',
      title: `Launch App: ${clean}`,
      sensitive: true,
      params: { target: clean },
    };
  }

  // Scheduler (live)
  if (
    lower.includes('schedule') ||
    lower.includes('reminder') ||
    lower.includes('yaad') ||
    lower.includes('alarm') ||
    lower.includes('daily') ||
    lower.includes('weekly') ||
    lower.includes('monthly') ||
    lower.includes('baje')
  ) {
    return {
      rawSegment: clean,
      agentId: 'scheduler',
      action: 'scheduler.create',
      title: `Create Schedule: ${clean}`,
      sensitive: false,
      params: { raw: clean },
    };
  }

  // Voice speak (live)
  if (
    lower.includes('bol ke') ||
    lower.includes('bolo') ||
    lower.includes('speak') ||
    lower.includes('read aloud') ||
    lower.includes('sunao')
  ) {
    return {
      rawSegment: clean,
      agentId: 'voice',
      action: 'voice.speak',
      title: `Voice Speak: ${clean}`,
      sensitive: false,
      params: { text: clean },
    };
  }

  // Coding (live)
  if (
    lower.includes('code') ||
    lower.includes('react') ||
    lower.includes('typescript') ||
    lower.includes('javascript') ||
    lower.includes('python') ||
    lower.includes('function') ||
    lower.includes('script') ||
    lower.includes('likho')
  ) {
    return {
      rawSegment: clean,
      agentId: 'coding',
      action: 'coding.generate',
      title: `Coding Task: ${clean}`,
      sensitive: false,
      params: { prompt: clean },
    };
  }

  // Default: Chat Agent (live)
  return {
    rawSegment: clean,
    agentId: 'chat',
    action: 'chat.respond',
    title: `AI Response: ${clean.slice(0, 40)}`,
    sensitive: false,
    params: { prompt: clean },
  };
}

export function parseCommandIntents(command: string): ParsedIntent[] {
  const trimmed = command.trim();
  if (!trimmed) return [];

  const segments = trimmed
    .split(COMPOUND_SPLIT_RE)
    .map((s) => s.trim())
    .filter(Boolean);

  return segments.map(parseSingleSegment);
}
