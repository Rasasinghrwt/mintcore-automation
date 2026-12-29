import { create } from 'zustand';
import type { ChatAttachmentMeta, ChatMessage, ChatSession } from '../types';
import { readStorage, writeStorage } from '../core/safeStorage';
import { uid } from '../core/taskEngine';

interface ChatState {
  sessions: ChatSession[];
  activeChatId: string | null;

  createChat: () => string;
  selectChat: (id: string) => void;
  deleteChat: (id: string) => void;
  addMessage: (
    chatId: string,
    role: ChatMessage['role'],
    content: string,
    attachments?: ChatAttachmentMeta[]
  ) => string;
  updateMessage: (chatId: string, messageId: string, patch: Partial<ChatMessage>) => void;
  reloadFromStorage: () => void;
}

function loadSessions(): ChatSession[] {
  const stored = readStorage<ChatSession[]>('mintcore.chats', []);
  return Array.isArray(stored) ? stored : [];
}

function persistSessions(sessions: ChatSession[]): void {
  writeStorage('mintcore.chats', sessions.slice(0, 50));
}

export const useChatStore = create<ChatState>((set, get) => {
  const initial = loadSessions();
  return {
    sessions: initial,
    activeChatId: initial[0]?.id ?? null,

    createChat: () => {
      const id = uid('chat');
      const now = Date.now();
      const newSession: ChatSession = {
        id,
        title: 'New Chat',
        createdAt: now,
        updatedAt: now,
        messages: [],
      };
      const next = [newSession, ...get().sessions].slice(0, 50);
      persistSessions(next);
      set({ sessions: next, activeChatId: id });
      return id;
    },

    selectChat: (id) => set({ activeChatId: id }),

    deleteChat: (id) => {
      const next = get().sessions.filter((s) => s.id !== id);
      persistSessions(next);
      const currentActive = get().activeChatId;
      set({
        sessions: next,
        activeChatId: currentActive === id ? (next[0]?.id ?? null) : currentActive,
      });
    },

    addMessage: (chatId, role, content, attachments) => {
      const msgId = uid('msg');
      const now = Date.now();
      const msg: ChatMessage = {
        id: msgId,
        role,
        content,
        createdAt: now,
        attachments: attachments && attachments.length > 0 ? attachments : undefined,
      };

      const next = get().sessions.map((session) => {
        if (session.id !== chatId) return session;
        const isFirstUserMsg =
          role === 'user' && !session.messages.some((m) => m.role === 'user');
        const nextTitle = isFirstUserMsg
          ? content.trim().slice(0, 32) || 'New Chat'
          : session.title;

        return {
          ...session,
          title: nextTitle,
          updatedAt: now,
          messages: [...session.messages, msg],
        };
      });

      persistSessions(next);
      set({ sessions: next });
      return msgId;
    },

    updateMessage: (chatId, messageId, patch) => {
      const next = get().sessions.map((session) => {
        if (session.id !== chatId) return session;
        return {
          ...session,
          updatedAt: Date.now(),
          messages: session.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
        };
      });
      persistSessions(next);
      set({ sessions: next });
    },

    reloadFromStorage: () => {
      const loaded = loadSessions();
      set({ sessions: loaded, activeChatId: loaded[0]?.id ?? null });
    },
  };
});
