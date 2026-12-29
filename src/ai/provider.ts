export interface AIMessageInput {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AICompleteParams {
  messages: AIMessageInput[];
  system?: string;
  signal?: AbortSignal;
}

export interface AIProvider {
  id: string;
  name: string;
  complete(params: AICompleteParams): Promise<string>;
}
