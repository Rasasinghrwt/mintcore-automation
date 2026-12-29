import type { AICompleteParams, AIProvider } from './provider';

function delayWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export class MockProvider implements AIProvider {
  public readonly id = 'mock';
  public readonly name = 'Mock (Offline)';

  async complete({ messages, signal }: AICompleteParams): Promise<string> {
    await delayWithAbort(350, signal);

    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    const input = lastUser?.content?.trim() || '';

    if (!input) {
      return '### MINTCORE Master AI (Mock Mode)\n\nNo input was provided. Type or speak a command in Hindi or English.';
    }

    const lower = input.toLowerCase();

    if (lower.includes('react') && (lower.includes('counter') || lower.includes('code'))) {
      return [
        '### Coding Agent (Offline Mock Response)',
        '',
        'Here is a clean React counter component:',
        '',
        '```tsx',
        "import { useState } from 'react';",
        '',
        'export function Counter() {',
        '  const [count, setCount] = useState(0);',
        '  return (',
        '    <button type="button" onClick={() => setCount((c) => c + 1)}>',
        '      Count: {count}',
        '    </button>',
        '  );',
        '}',
        '```',
        '',
        '> **Note:** Running in offline `Mock` provider mode. Connect a backend in **Settings** for live AI responses.',
      ].join('\n');
    }

    return [
      '### MINTCORE Master AI (Offline Mock)',
      '',
      `**Received:** \`${input.replace(/`/g, "'")}\``,
      '',
      '- **Language:** Hindi / English supported',
      '- **Mode:** Local Mock Provider (350ms simulated latency, no external API calls)',
      '',
      '> To use a real AI backend, switch to **HTTP Backend** in **Settings** and run `server/`.',
    ].join('\n');
  }
}
