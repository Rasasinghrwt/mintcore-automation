import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AudioLines,
  Copy,
  History,
  Paperclip,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatAttachmentMeta } from '../types';
import { runMasterAICompletion } from '../ai/masterAI';
import { useChatStore } from '../store/chatStore';
import { useSettingsStore } from '../store/settingsStore';
import { useUIStore } from '../store/uiStore';
import { Markdown } from '../components/Markdown';
import { VoiceButton } from '../components/VoiceButton';
import { speakText } from '../core/voicePlayer';
import { uid } from '../core/taskEngine';

const STARTER_CHIPS = [
  'Namaste! Tum kya-kya kaam kar sakte ho?',
  'React useEffect cleanup ka example likho',
  'MINTCORE ke honest security rules samjhao',
  'Aaj ke tasks plan karne me madad karo',
];

export function Chat() {
  const sessions = useChatStore((s) => s.sessions);
  const activeChatId = useChatStore((s) => s.activeChatId);
  const createChat = useChatStore((s) => s.createChat);
  const selectChat = useChatStore((s) => s.selectChat);
  const deleteChat = useChatStore((s) => s.deleteChat);
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);

  const providerSettings = useSettingsStore((s) => s.providerSettings);

  const emergencyStop = useUIStore((s) => s.emergencyStop);
  const addToast = useUIStore((s) => s.addToast);
  const openVoiceAgent = useUIStore((s) => s.openVoiceAgent);
  const registerAbortController = useUIStore((s) => s.registerAbortController);
  const unregisterAbortController = useUIStore((s) => s.unregisterAbortController);

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachmentMeta[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [generating, setGenerating] = useState(false);

  const activeControllerRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const activeSession = sessions.find((s) => s.id === activeChatId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, generating]);

  useEffect(() => {
    if (!historyOpen) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHistoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyOpen]);

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const nextMeta: ChatAttachmentMeta[] = files.map((f) => ({
      id: uid('att'),
      name: f.name,
      size: f.size,
      type: f.type || 'unknown',
    }));
    setAttachments((prev) => [...prev, ...nextMeta]);
    e.target.value = '';
  };

  const handleStopGenerating = () => {
    activeControllerRef.current?.abort();
  };

  const sendPrompt = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || generating) return;

    if (emergencyStop) {
      addToast('Emergency Stop is ON — turn it off to chat', 'error');
      return;
    }

    const chatId = activeSession?.id ?? createChat();
    const attached = [...attachments];
    if (!textOverride) setInput('');
    setAttachments([]);

    addMessage(chatId, 'user', text, attached);
    const assistantMsgId = addMessage(chatId, 'assistant', '');

    const controller = new AbortController();
    activeControllerRef.current = controller;
    registerAbortController(controller);
    setGenerating(true);

    try {
      const currentSession = useChatStore.getState().sessions.find((s) => s.id === chatId);
      const history = (currentSession?.messages ?? [])
        .filter((m) => m.id !== assistantMsgId && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content }));

      const reply = await runMasterAICompletion(providerSettings, {
        messages: history,
        signal: controller.signal,
      });

      updateMessage(chatId, assistantMsgId, { content: reply });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        updateMessage(chatId, assistantMsgId, {
          content: '_Generation stopped by user._',
          aborted: true,
        });
      } else {
        const msg = err instanceof Error ? err.message : 'AI provider request failed';
        updateMessage(chatId, assistantMsgId, {
          content: `**Error:** ${msg}`,
          error: msg,
        });
      }
    } finally {
      unregisterAbortController(controller);
      activeControllerRef.current = null;
      setGenerating(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      void sendPrompt();
    }
  };

  const handleCopy = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      addToast('Copied', 'success');
    } catch {
      addToast('Clipboard copy failed', 'error');
    }
  };

  const handleSpeak = async (content: string) => {
    const res = await speakText(content);
    if (!res.ok && res.reason) {
      addToast(res.reason, 'warning');
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-11rem)] space-y-3 animate-fadeUp">
      {/* Chat Header */}
      <div className="relative flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#111C2E] px-3 py-2">
        <button
          type="button"
          onClick={() => {
            createChat();
            setHistoryOpen(false);
          }}
          className="min-h-[44px] inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>

        <h1 className="min-w-0 truncate text-sm font-semibold text-slate-100 px-2">
          {activeSession?.title || 'AI Chat'}
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={openVoiceAgent}
            aria-label="Open Voice AI Agent"
            title="Voice AI Agent (Live Talk)"
            className="min-h-[44px] min-w-[44px] inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition"
          >
            <AudioLines className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen((o) => !o)}
            aria-expanded={historyOpen}
            className="min-h-[44px] inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1120] px-3 text-xs font-medium text-slate-300 hover:border-emerald-500/50 transition"
          >
            <History className="h-4 w-4" />
            History
          </button>
        </div>

        {/* History Dropdown */}
        {historyOpen ? (
          <div className="absolute right-0 top-14 z-30 w-full max-w-sm rounded-2xl border border-slate-700 bg-[#111C2E] p-3 shadow-2xl space-y-2">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800">
              <span className="text-xs font-semibold text-slate-300">
                Chat History ({sessions.length})
              </span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {sessions.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">No saved chats yet.</p>
            ) : (
              <ul className="max-h-64 overflow-y-auto space-y-1.5">
                {sessions.map((s) => (
                  <li
                    key={s.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                      s.id === activeSession?.id
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-[#0B1120]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        selectChat(s.id);
                        setHistoryOpen(false);
                      }}
                      className="min-h-[38px] flex-1 truncate text-left text-xs font-medium text-slate-200"
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteChat(s.id)}
                      aria-label={`Delete ${s.title}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-400 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      {/* Messages Area */}
      <div className="flex-1 space-y-3 pb-4">
        {!activeSession || activeSession.messages.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111C2E] p-5 space-y-4 text-center">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-100">
                MINTCORE AI Chat
              </h2>
              <p className="text-xs text-slate-400">
                Ask in Hindi, Hinglish, or English. Try a starter prompt below:
              </p>
            </div>
            <div className="grid gap-2 text-left">
              {STARTER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendPrompt(chip)}
                  className="min-h-[44px] rounded-xl border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 text-xs text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300 transition"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          activeSession.messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-emerald-500 px-3.5 py-2.5 text-sm font-medium text-slate-950 space-y-1.5">
                    <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                    {msg.attachments && msg.attachments.length > 0 ? (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {msg.attachments.map((att) => (
                          <span
                            key={att.id}
                            className="rounded-md bg-slate-950/15 px-2 py-0.5 text-[11px]"
                          >
                            {att.name} ({Math.max(1, Math.round(att.size / 1024))} KB)
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            }

            const isEmptyPending = generating && !msg.content;

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="w-full max-w-[92%] rounded-2xl rounded-bl-sm border border-slate-800 bg-[#111C2E] p-3.5 space-y-2.5">
                  {isEmptyPending ? (
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-bounce" />
                      <span>Thinking...</span>
                    </div>
                  ) : (
                    <Markdown content={msg.content} />
                  )}

                  {msg.content ? (
                    <div className="flex items-center gap-2 border-t border-slate-800/80 pt-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.content)}
                        className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1120] px-2.5 text-[11px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300 transition"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpeak(msg.content)}
                        className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1120] px-2.5 text-[11px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300 transition"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Speak
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Sticky Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="sticky bottom-16 z-10 rounded-2xl border border-slate-800 bg-[#111C2E]/95 backdrop-blur-md p-2.5 space-y-2"
      >
        {attachments.length > 0 ? (
          <div className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2">
            <div className="text-[11px] text-amber-200">
              File content not processed yet (metadata only)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0B1120] px-2 py-1 text-[11px] text-slate-200"
                >
                  {att.name}
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() =>
                      setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    }
                    className="text-slate-400 hover:text-red-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach file metadata"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-[#0B1120] text-slate-300 hover:border-emerald-500/50 transition shrink-0"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <label htmlFor={inputId} className="sr-only">
            Message
          </label>
          <textarea
            id={inputId}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message MINTCORE..."
            className="min-h-[44px] max-h-32 flex-1 resize-none rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
          />

          <VoiceButton
            showLangToggle
            onTranscript={(text) => setInput((prev) => (prev ? `${prev} ${text}` : text))}
          />

          {generating ? (
            <button
              type="button"
              onClick={handleStopGenerating}
              aria-label="Stop Generating"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-red-500 px-3 text-xs font-semibold text-white hover:bg-red-400 transition shrink-0"
            >
              <Square className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
