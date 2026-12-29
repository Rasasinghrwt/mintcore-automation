import { create } from 'zustand';
import type { ConfirmRequest, ToastItem } from '../types';
import { uid } from '../core/taskEngine';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PendingConfirm {
  request: ConfirmRequest;
  resolve: (approved: boolean) => void;
}

interface UIState {
  emergencyStop: boolean;
  online: boolean;
  toasts: ToastItem[];
  pendingConfirm: PendingConfirm | null;
  installPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  activeControllers: AbortController[];
  voiceAgentOpen: boolean;

  setOnline: (online: boolean) => void;
  setInstallPrompt: (event: BeforeInstallPromptEvent | null) => void;
  setIsInstalled: (installed: boolean) => void;
  openVoiceAgent: () => void;
  closeVoiceAgent: () => void;
  registerAbortController: (controller: AbortController) => void;
  unregisterAbortController: (controller: AbortController) => void;
  triggerEmergencyStop: () => void;
  clearEmergencyStop: () => void;
  addToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  requestConfirm: (request: ConfirmRequest) => Promise<boolean>;
  resolveConfirm: (approved: boolean) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  emergencyStop: false,
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  toasts: [],
  pendingConfirm: null,
  installPrompt: null,
  isInstalled:
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches,
  activeControllers: [],
  voiceAgentOpen: false,

  setOnline: (online) => set({ online }),
  setInstallPrompt: (installPrompt) => set({ installPrompt }),
  setIsInstalled: (isInstalled) => set({ isInstalled }),
  openVoiceAgent: () => set({ voiceAgentOpen: true }),
  closeVoiceAgent: () => set({ voiceAgentOpen: false }),

  registerAbortController: (controller) =>
    set((state) => ({
      activeControllers: [...state.activeControllers, controller],
    })),

  unregisterAbortController: (controller) =>
    set((state) => ({
      activeControllers: state.activeControllers.filter((c) => c !== controller),
    })),

  triggerEmergencyStop: () => {
    const controllers = get().activeControllers;
    for (const ctrl of controllers) {
      try {
        ctrl.abort();
      } catch {
        // Ignore already aborted controllers
      }
    }
    set({ emergencyStop: true, activeControllers: [] });
    get().addToast('Emergency Stop ON — active requests & tasks halted', 'error');
  },

  clearEmergencyStop: () => {
    set({ emergencyStop: false });
    get().addToast('Emergency Stop cleared', 'info');
  },

  addToast: (message, tone = 'info') => {
    const id = uid('toast');
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, message, tone, createdAt: Date.now() }],
    }));
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  requestConfirm: (request) =>
    new Promise<boolean>((resolve) => {
      const existing = get().pendingConfirm;
      if (existing) {
        existing.resolve(false);
      }
      set({ pendingConfirm: { request, resolve } });
    }),

  resolveConfirm: (approved) => {
    const pending = get().pendingConfirm;
    if (pending) {
      set({ pendingConfirm: null });
      pending.resolve(approved);
    }
  },
}));
