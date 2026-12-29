import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Radio, Volume2 } from 'lucide-react';
import { parseCommandIntents } from '../ai/intentParser';
import { resolveProvider } from '../ai/masterAI';
import type { AIMessageInput } from '../ai/provider';
import { speakText, stopSpeaking } from '../core/voicePlayer';
import {
  isNativeAndroid,
  startNativeSpeech,
  stopNativeSpeech,
} from '../core/nativeBridge';
import { useSettingsStore } from '../store/settingsStore';
import { useTaskStore } from '../store/taskStore';
import { useUIStore } from '../store/uiStore';

type VoiceAgentState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const VOICE_AGENT_SYSTEM_PROMPT =
  "You are MINTCORE Voice AI Agent. Reply naturally in 1-3 short spoken sentences in the user's language (Hindi, Hinglish, or English) without markdown bullets or code blocks.";

async function waitForTaskTerminal(taskId: string, timeoutMs = 15000): Promise<string> {
  const existing = useTaskStore.getState().tasks.find((t) => t.id === taskId);
  if (
    existing &&
    (existing.status === 'completed' || existing.status === 'failed' || existing.status === 'stopped')
  ) {
    return existing.status === 'completed'
      ? existing.resultSummary || `${existing.title} completed.`
      : existing.error || `${existing.title} ${existing.status}.`;
  }

  return new Promise<string>((resolve) => {
    let settled = false;
    const finish = (text: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      unsub();
      resolve(text);
    };

    const unsub = useTaskStore.subscribe((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (task.status === 'completed') {
        finish(task.resultSummary || `${task.title} completed.`);
      } else if (task.status === 'failed' || task.status === 'stopped') {
        finish(task.error || `${task.title} ${task.status}.`);
      }
    });

    const timer = window.setTimeout(() => {
      finish('Task is running in Automation Center.');
    }, timeoutMs);
  });
}

export function VoiceAgentModal() {
  const open = useUIStore((s) => s.voiceAgentOpen);
  const closeVoiceAgent = useUIStore((s) => s.closeVoiceAgent);
  const emergencyStop = useUIStore((s) => s.emergencyStop);
  const addToast = useUIStore((s) => s.addToast);

  const voiceLang = useSettingsStore((s) => s.voiceLang);
  const setVoiceLang = useSettingsStore((s) => s.setVoiceLang);
  const voicePerm = useSettingsStore((s) => s.permissions.voice);

  const [agentState, setAgentState] = useState<VoiceAgentState>('idle');
  const [muted, setMuted] = useState(false);
  const [userText, setUserText] = useState('');
  const [assistantText, setAssistantText] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<AIMessageInput[]>([]);
  const activeSessionRef = useRef(false);
  const mutedRef = useRef(false);

  const cleanupAudioAndSpeech = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore cleanup errors
    }
    recognitionRef.current = null;
    void stopNativeSpeech();

    try {
      abortRef.current?.abort();
    } catch {
      // Ignore abort errors
    }
    abortRef.current = null;

    stopSpeaking();
  }, []);

  const endCall = useCallback(() => {
    activeSessionRef.current = false;
    cleanupAudioAndSpeech();
    setAgentState('idle');
    setMuted(false);
    mutedRef.current = false;
    closeVoiceAgent();
  }, [cleanupAudioAndSpeech, closeVoiceAgent]);

  const startListeningTurn = useCallback(() => {
    if (!activeSessionRef.current || mutedRef.current) {
      setAgentState('idle');
      return;
    }

    if (useUIStore.getState().emergencyStop) {
      setStatusNote('Emergency Stop is ON.');
      setAgentState('idle');
      return;
    }

    if (!useSettingsStore.getState().permissions.voice) {
      setStatusNote('Voice permission is disabled in Settings.');
      setAgentState('idle');
      return;
    }

    if (isNativeAndroid()) {
      setStatusNote('');
      setAgentState('listening');
      void startNativeSpeech(useSettingsStore.getState().voiceLang).then((res) => {
        if (!activeSessionRef.current || mutedRef.current) {
          setAgentState('idle');
          return;
        }
        if (res.ok && res.transcript) {
          void handleUserUtterance(res.transcript);
          return;
        }
        const errText = res.error || 'unknown';
        if (errText.includes('no-speech')) {
          setStatusNote('No speech detected. Listening again...');
          window.setTimeout(() => startListeningTurn(), 300);
          return;
        }
        if (errText.includes('aborted')) {
          setAgentState('idle');
          return;
        }
        setStatusNote(errText);
        setAgentState('idle');
      });
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatusNote('Web Speech API is not supported in this browser.');
      setAgentState('idle');
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }

    try {
      const rec = new Ctor();
      rec.lang = useSettingsStore.getState().voiceLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      let receivedResult = false;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (!transcript || !activeSessionRef.current) return;
        receivedResult = true;
        void handleUserUtterance(transcript);
      };

      rec.onerror = (event) => {
        if (!activeSessionRef.current) return;
        if (event.error === 'no-speech' && !mutedRef.current) {
          setStatusNote('No speech detected. Listening again...');
          window.setTimeout(() => startListeningTurn(), 300);
          return;
        }
        setStatusNote(`Mic error: ${event.error || 'unknown'}`);
        setAgentState('idle');
      };

      rec.onend = () => {
        if (!receivedResult && activeSessionRef.current && !mutedRef.current) {
          setAgentState((curr) => (curr === 'listening' ? 'idle' : curr));
        }
      };

      recognitionRef.current = rec;
      setStatusNote('');
      setAgentState('listening');
      rec.start();
    } catch {
      setStatusNote('Could not start microphone.');
      setAgentState('idle');
    }
  }, []);

  const handleUserUtterance = async (transcript: string) => {
    if (!activeSessionRef.current) return;
    setUserText(transcript);
    setAgentState('thinking');
    setStatusNote('');

    let replyText = '';

    try {
      const intents = parseCommandIntents(transcript);
      const isActionCommand = intents.some((i) => i.action !== 'chat.respond');

      if (isActionCommand) {
        const task = await useTaskStore.getState().submitCommand(transcript);
        if (!task) {
          replyText = 'Task could not be started.';
        } else {
          replyText = await waitForTaskTerminal(task.id);
        }
      } else {
        const controller = new AbortController();
        abortRef.current = controller;
        const provider = resolveProvider(useSettingsStore.getState().providerSettings);
        const messages: AIMessageInput[] = [
          ...historyRef.current.slice(-8),
          { role: 'user', content: transcript },
        ];

        replyText = await provider.complete({
          messages,
          system: VOICE_AGENT_SYSTEM_PROMPT,
          signal: controller.signal,
        });

        abortRef.current = null;
        historyRef.current = [
          ...historyRef.current.slice(-6),
          { role: 'user', content: transcript },
          { role: 'assistant', content: replyText },
        ];
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setAgentState('idle');
        return;
      }
      replyText = err instanceof Error ? err.message : 'Failed to get AI response.';
    }

    if (!activeSessionRef.current) return;
    setAssistantText(replyText);
    setAgentState('speaking');

    const speakRes = await speakText(replyText);
    if (!speakRes.ok && speakRes.reason) {
      setStatusNote(speakRes.reason);
    }

    if (activeSessionRef.current && !mutedRef.current) {
      startListeningTurn();
    } else {
      setAgentState('idle');
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      activeSessionRef.current = true;
      mutedRef.current = false;
      setMuted(false);
      setUserText('');
      setAssistantText('');
      setStatusNote('');
      if (!dialog.open) {
        dialog.showModal();
      }
      if (voicePerm && !emergencyStop) {
        startListeningTurn();
      } else if (!voicePerm) {
        setStatusNote('Voice permission is disabled in Settings.');
      } else {
        setStatusNote('Emergency Stop is ON.');
      }
    } else if (dialog.open) {
      activeSessionRef.current = false;
      cleanupAudioAndSpeech();
      dialog.close();
    }
  }, [open, voicePerm, emergencyStop, startListeningTurn, cleanupAudioAndSpeech]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      e.preventDefault();
      endCall();
    };

    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [endCall]);

  const handleMuteOrInterrupt = () => {
    if (agentState === 'speaking' || agentState === 'thinking') {
      cleanupAudioAndSpeech();
      mutedRef.current = true;
      setMuted(true);
      setAgentState('idle');
      addToast('Interrupted', 'info');
      return;
    }

    if (mutedRef.current) {
      mutedRef.current = false;
      setMuted(false);
      startListeningTurn();
    } else {
      mutedRef.current = true;
      setMuted(true);
      cleanupAudioAndSpeech();
      setAgentState('idle');
    }
  };

  const stateLabel =
    agentState === 'listening'
      ? 'Listening...'
      : agentState === 'thinking'
        ? 'Thinking...'
        : agentState === 'speaking'
          ? 'Speaking...'
          : muted
            ? 'Muted'
            : 'Idle';

  const orbClasses =
    agentState === 'listening'
      ? 'border-emerald-400 bg-emerald-500/20 shadow-[0_0_50px_rgba(16,185,129,0.45)] animate-pulse'
      : agentState === 'thinking'
        ? 'border-cyan-400 bg-cyan-500/20 shadow-[0_0_45px_rgba(34,211,238,0.35)] animate-pulse'
        : agentState === 'speaking'
          ? 'border-emerald-300 bg-emerald-400/25 shadow-[0_0_60px_rgba(16,185,129,0.6)] scale-105'
          : 'border-slate-700 bg-[#111C2E] shadow-none';

  if (!open) {
    return <dialog ref={dialogRef} className="hidden" aria-hidden="true" />;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-0 h-full max-h-none w-full max-w-none bg-[#0B1120] p-0 text-slate-100"
    >
      <div className="mx-auto flex h-full max-w-md flex-col justify-between px-5 py-6 safe-top safe-bottom">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div>
            <h1 id={titleId} className="text-base font-bold tracking-wide text-slate-100">
              Voice AI Agent
            </h1>
            <p className="text-xs text-slate-400">Hands-Free Live Talk</p>
          </div>
          <button
            type="button"
            onClick={() => setVoiceLang(voiceLang === 'hi-IN' ? 'en-IN' : 'hi-IN')}
            className="min-h-[44px] rounded-xl border border-slate-700 bg-[#111C2E] px-3 text-xs font-semibold text-emerald-300 hover:border-emerald-500/50 transition"
          >
            {voiceLang === 'hi-IN' ? 'HI (hi-IN)' : 'EN (en-IN)'}
          </button>
        </div>

        {/* Glowing Orb & Live Transcript */}
        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
          <button
            type="button"
            onClick={() => {
              if (agentState === 'idle' && !muted) {
                startListeningTurn();
              } else {
                handleMuteOrInterrupt();
              }
            }}
            aria-label={`Voice orb status: ${stateLabel}`}
            className={`relative flex h-40 w-40 items-center justify-center rounded-full border-2 transition-all duration-300 ${orbClasses}`}
          >
            {agentState === 'speaking' ? (
              <Volume2 className="h-12 w-12 text-emerald-300" />
            ) : agentState === 'thinking' ? (
              <Radio className="h-12 w-12 text-cyan-300 animate-spin" />
            ) : muted ? (
              <MicOff className="h-12 w-12 text-slate-400" />
            ) : (
              <Mic className="h-12 w-12 text-emerald-300" />
            )}
          </button>

          <div className="text-center space-y-1">
            <div className="text-sm font-semibold text-emerald-400">{stateLabel}</div>
            {statusNote ? <div className="text-xs text-amber-300">{statusNote}</div> : null}
          </div>

          <div className="w-full space-y-2.5">
            {userText ? (
              <div className="rounded-2xl border border-slate-800 bg-[#111C2E] p-3 text-xs">
                <div className="text-[11px] font-semibold text-slate-400 mb-0.5">You</div>
                <div className="text-slate-100">{userText}</div>
              </div>
            ) : null}
            {assistantText ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-[#111C2E] p-3 text-xs">
                <div className="text-[11px] font-semibold text-emerald-400 mb-0.5">
                  MINTCORE
                </div>
                <div className="text-slate-100">{assistantText}</div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleMuteOrInterrupt}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-[#111C2E] px-4 text-sm font-semibold text-slate-100 hover:border-emerald-500/50 transition"
          >
            {muted ? <Mic className="h-5 w-5 text-emerald-400" /> : <MicOff className="h-5 w-5 text-amber-400" />}
            {agentState === 'speaking' || agentState === 'thinking'
              ? 'Interrupt'
              : muted
                ? 'Unmute'
                : 'Mute'}
          </button>

          <button
            type="button"
            onClick={endCall}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-500 transition"
          >
            <PhoneOff className="h-5 w-5" />
            End Call
          </button>
        </div>
      </div>
    </dialog>
  );
}
