import { getDefaultBackendUrl } from '../core/nativeBridge';
import type { AICompleteParams, AIProvider } from './provider';

export interface HttpProviderConfig {
  backendUrl: string;
  accessToken?: string;
  timeoutMs?: number;
}

export class HttpProvider implements AIProvider {
  public readonly id = 'http';
  public readonly name = 'HTTP Backend';
  private readonly backendUrl: string;
  private readonly accessToken?: string;
  private readonly timeoutMs: number;

  constructor(config: HttpProviderConfig) {
    const rawUrl = config.backendUrl?.trim() || getDefaultBackendUrl();
    this.backendUrl = rawUrl.replace(/\/+$/, '');
    this.accessToken = config.accessToken?.trim() || undefined;
    this.timeoutMs = config.timeoutMs ?? 30000;
  }

  async complete({ messages, system, signal }: AICompleteParams): Promise<string> {
    if (!this.backendUrl) {
      throw new Error('Backend URL is not configured in Settings.');
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), this.timeoutMs);

    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.accessToken) {
        headers['x-app-token'] = this.accessToken;
        headers.Authorization = `Bearer ${this.accessToken}`;
      }

      const response = await fetch(`${this.backendUrl}/api/ai`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ messages, system }),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        content?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || `Backend HTTP ${response.status}`);
      }

      const text = data.reply ?? data.content;
      if (typeof text !== 'string' || !text.trim()) {
        throw new Error('Backend returned an empty response.');
      }

      return text;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (signal?.aborted) {
          throw err;
        }
        throw new Error(`Request timed out after ${Math.round(this.timeoutMs / 1000)}s.`);
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }
}
