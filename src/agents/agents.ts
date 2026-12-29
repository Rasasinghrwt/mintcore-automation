import { isNativeAndroid } from '../core/nativeBridge';
import type { AgentDescriptor } from '../types';

export function buildAgentDescriptors(): AgentDescriptor[] {
  const nativeAndroid = isNativeAndroid();

  return [
    {
      id: 'chat',
      name: 'Chat Agent',
      description: 'Bilingual Hindi + English conversational reasoning via active AI provider.',
      status: 'live',
      capabilities: [
        { id: 'chat.bilingual', label: 'Hindi & English Conversation', status: 'live' },
        { id: 'chat.markdown', label: 'Markdown & Code Formatting', status: 'live' },
      ],
    },
    {
      id: 'coding',
      name: 'Coding Agent',
      description: 'Generates, explains, and structures code snippets and project plans.',
      status: 'live',
      capabilities: [
        { id: 'coding.generate', label: 'Code & Architecture Guidance', status: 'live' },
        { id: 'coding.repoEdit', label: 'Direct Local File Writes', status: 'requires_native' },
      ],
    },
    {
      id: 'scheduler',
      name: 'Scheduler Agent',
      description: 'Creates and manages one-time, daily, weekly, and monthly in-app schedules.',
      status: 'live',
      capabilities: [
        { id: 'scheduler.create', label: 'In-App Schedule Creation', status: 'live' },
        { id: 'scheduler.bgCron', label: 'Background OS Cron', status: 'requires_native' },
      ],
    },
    {
      id: 'voice',
      name: 'Voice Agent',
      description: 'Speech-to-text input (Web Speech API) and speech output (SpeechSynthesis).',
      status: 'live',
      capabilities: [
        { id: 'voice.stt', label: 'Voice Recognition (hi-IN / en-IN)', status: 'live' },
        { id: 'voice.tts', label: 'Speech Synthesis Playback', status: 'live' },
      ],
    },
    {
      id: 'browser',
      name: 'Browser Agent',
      description: 'Automated navigation, tab control, and web scraping.',
      status: 'requires_native',
      capabilities: [
        { id: 'browser.navigate', label: 'Autonomous Browser Navigation', status: 'requires_native' },
        { id: 'youtube.api', label: 'YouTube Data & Upload API', status: 'requires_backend' },
      ],
    },
    {
      id: 'android',
      name: 'Android Automation',
      description: 'Launches installed Android apps and performs accessibility screen taps.',
      status: nativeAndroid ? 'live' : 'requires_native',
      capabilities: [
        {
          id: 'android.launchApp',
          label: 'Launch Android Apps (launchApp)',
          status: nativeAndroid ? 'live' : 'requires_native',
        },
        { id: 'android.screenTap', label: 'Accessibility Screen Tap', status: 'requires_native' },
      ],
    },
    {
      id: 'files',
      name: 'File Management',
      description: 'Reads, moves, and deletes device files via native storage permissions.',
      status: 'requires_native',
      capabilities: [
        { id: 'files.manage', label: 'Device File Operations', status: 'requires_native' },
        { id: 'files.pick', label: 'Native File Picker Bridge', status: 'requires_native' },
      ],
    },
    {
      id: 'video',
      name: 'Video Editing',
      description: 'Trimming, transcoding, and exporting video timelines.',
      status: 'requires_native',
      capabilities: [
        { id: 'video.process', label: 'FFmpeg / MediaCodec Processing', status: 'requires_native' },
        { id: 'integrations.external', label: 'External Cloud Media Export', status: 'requires_backend' },
      ],
    },
  ];
}
