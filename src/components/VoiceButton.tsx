import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import {
  isNativeAndroid,
  startNativeSpeech,
  stopNativeSpeech,
} from '../core/nativeBridge';
import { useSettingsStore } from '../store/settingsStore';
import { useUIStore } from '../store/uiStore';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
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

export function VoiceButton({
  onTranscript,
  showLangToggle = true,
}: {
  onTranscript: (text: string) => void;
  showLangToggle?: boolean;
}) {
  const voiceLang = useSettingsStore((s) => s.voiceLang);
  const setVoiceLang = useSettingsStore((s) => s.setVoiceLang);
  const voiceAllowed = useSettingsStore((s) => s.permissions.voice);
  const addToast = useUIStore((s) => s.addToast);

  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const nativeMode = isNativeAndroid();
  const supported = nativeMode || Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      void stopNativeSpeech();
    };
  }, []);

  const toggleListen = () => {
    if (!voiceAllowed) {
      addToast('Voice permission is disabled in Settings', 'warning');
      return;
    }

    if (nativeMode) {
      if (listening) {
        void stopNativeSpeech();
        setListening(false);
        return;
      }
      setListening(true);
      void startNativeSpeech(voiceLang).then((res) => {
        setListening(false);
        if (res.ok && res.transcript) {
          onTranscript(res.transcript);
        } else if (res.error && res.error !== 'aborted') {
          addToast(`Voice recognition error: ${res.error}`, 'error');
        }
      });
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      addToast('Web Speech API is not supported in this browser', 'warning');
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = voiceLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscript(transcript);
        }
      };

      rec.onerror = (event) => {
        setListening(false);
        addToast(`Voice recognition error: ${event.error || 'unknown'}`, 'error');
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      addToast('Failed to start voice recognition', 'error');
    }
  };

  return (
    <div className="inline-flex items-center gap-1">
      {showLangToggle ? (
        <button
          type="button"
          onClick={() => setVoiceLang(voiceLang === 'hi-IN' ? 'en-IN' : 'hi-IN')}
          title="Toggle voice language (Hindi / English)"
          className="min-h-[44px] rounded-xl border border-slate-700 bg-[#0B1120] px-2.5 text-xs font-semibold text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 transition"
        >
          {voiceLang === 'hi-IN' ? 'HI' : 'EN'}
        </button>
      ) : null}
      <button
        type="button"
        onClick={toggleListen}
        aria-label={
          supported
            ? listening
              ? 'Stop voice input'
              : `Start voice input (${voiceLang})`
            : 'Voice input unsupported in this browser'
        }
        title={
          supported
            ? `Voice input (${voiceLang})`
            : 'Web Speech API unsupported in this browser'
        }
        className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border transition ${
          listening
            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 animate-pulse'
            : supported
              ? 'border-slate-700 bg-[#0B1120] text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300'
              : 'border-slate-800 bg-[#0B1120] text-slate-500'
        }`}
      >
        {supported ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
      </button>
    </div>
  );
}
