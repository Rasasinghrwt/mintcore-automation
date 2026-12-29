import { getDefaultBackendUrl } from './nativeBridge';
import { useSettingsStore } from '../store/settingsStore';
import { useUIStore } from '../store/uiStore';

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeFetchController: AbortController | null = null;
let activePlaybackResolve: (() => void) | null = null;

export function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' code block omitted ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*>\s+/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSampleRate(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  const parsed = match ? Number.parseInt(match[1], 10) : 24000;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 24000;
}

function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Prepends a standard 44-byte RIFF/WAVE header to raw 16-bit mono PCM bytes
 * so HTMLAudioElement can play Gemini TTS output reliably on Android Chrome & Capacitor.
 */
export function pcmBase64ToAudioBlob(audioBase64: string, mimeType: string): Blob {
  const pcmBytes = decodeBase64ToBytes(audioBase64);
  const lowerMime = mimeType.toLowerCase();

  if (!lowerMime.includes('l16') && !lowerMime.includes('pcm')) {
    return new Blob([pcmBytes.buffer as ArrayBuffer], { type: mimeType || 'audio/wav' });
  }

  const sampleRate = parseSampleRate(mimeType);
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = pcmBytes.byteLength;

  const wavBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wavBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  new Uint8Array(wavBuffer, 44).set(pcmBytes);
  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export function stopSpeaking(): void {
  if (activeFetchController) {
    try {
      activeFetchController.abort();
    } catch {
      // Ignore abort errors
    }
    activeFetchController = null;
  }

  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = '';
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }

  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }

  if (activePlaybackResolve) {
    const resolve = activePlaybackResolve;
    activePlaybackResolve = null;
    resolve();
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithDeviceSynthesis(cleanText: string, lang: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      activePlaybackResolve = null;
      resolve(ok);
    };

    activePlaybackResolve = () => finish(true);
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);

    window.speechSynthesis.speak(utterance);
  });
}

export async function speakText(
  rawText: string
): Promise<{ ok: boolean; engine: 'gemini' | 'device' | 'none'; reason?: string }> {
  const settings = useSettingsStore.getState();
  const ui = useUIStore.getState();

  if (!settings.permissions.voice) {
    return {
      ok: false,
      engine: 'none',
      reason: 'Voice permission is disabled in Settings.',
    };
  }

  const cleanText = stripMarkdownForSpeech(rawText);
  if (!cleanText) {
    return { ok: false, engine: 'none', reason: 'Nothing to speak.' };
  }

  stopSpeaking();

  const shouldTryGemini = settings.voiceEngine === 'gemini' && ui.online;

  if (shouldTryGemini) {
    const baseUrl = (
      settings.providerSettings.backendUrl.trim() || getDefaultBackendUrl()
    ).replace(/\/+$/, '');

    if (baseUrl) {
      const controller = new AbortController();
      activeFetchController = controller;

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (settings.providerSettings.accessToken.trim()) {
          headers['x-app-token'] = settings.providerSettings.accessToken.trim();
        }

        const res = await fetch(`${baseUrl}/api/tts`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            text: cleanText,
            voice: settings.geminiVoice,
          }),
          signal: controller.signal,
        });

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };

        activeFetchController = null;

        if (res.ok && data.ok && data.audioBase64) {
          const blob = pcmBase64ToAudioBlob(
            data.audioBase64,
            data.mimeType || 'audio/L16;rate=24000'
          );
          const url = URL.createObjectURL(blob);
          activeObjectUrl = url;

          const audio = new Audio(url);
          activeAudio = audio;

          const played = await new Promise<boolean>((resolve) => {
            let settled = false;
            const cleanup = (ok: boolean) => {
              if (settled) return;
              settled = true;
              activePlaybackResolve = null;
              if (activeObjectUrl === url) {
                URL.revokeObjectURL(url);
                activeObjectUrl = null;
              }
              if (activeAudio === audio) {
                activeAudio = null;
              }
              resolve(ok);
            };

            activePlaybackResolve = () => cleanup(true);
            audio.onended = () => cleanup(true);
            audio.onerror = () => cleanup(false);

            audio.play().catch(() => cleanup(false));
          });

          if (played) {
            return { ok: true, engine: 'gemini' };
          }
        }
      } catch (err) {
        activeFetchController = null;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { ok: true, engine: 'none' };
        }
      }

      ui.addToast('Gemini Natural Voice unavailable — using device voice', 'warning');
    }
  }

  const deviceOk = await speakWithDeviceSynthesis(cleanText, settings.voiceLang);
  if (!deviceOk) {
    return {
      ok: false,
      engine: 'none',
      reason: 'SpeechSynthesis is unsupported or failed in this browser.',
    };
  }
  return { ok: true, engine: 'device' };
}
