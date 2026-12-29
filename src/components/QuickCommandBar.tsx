import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';
import { VoiceButton } from './VoiceButton';

interface QuickCommandBarProps {
  onSubmitCommand: (command: string) => void | Promise<unknown>;
  placeholder?: string;
}

export function QuickCommandBar({
  onSubmitCommand,
  placeholder = 'Command likho (Hindi ya English)... e.g. "Daily 8 AM reminder set karo"',
}: QuickCommandBarProps) {
  const [value, setValue] = useState('');
  const inputId = useId();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    setValue('');
    await onSubmitCommand(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      e.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800 bg-[#111C2E] p-3 space-y-2.5"
    >
      <label htmlFor={inputId} className="sr-only">
        Command input
      </label>
      <textarea
        id={inputId}
        rows={2}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full resize-none rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
      />
      <div className="flex items-center justify-between gap-2">
        <VoiceButton
          onTranscript={(text) => setValue((prev) => (prev ? `${prev} ${text}` : text))}
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          <Send className="h-4 w-4" />
          Run
        </button>
      </div>
    </form>
  );
}
