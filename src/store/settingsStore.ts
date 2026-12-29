import { create } from 'zustand';
import type {
  AuditLogEntry,
  GeminiVoiceName,
  MemoryState,
  PermissionsState,
  ProviderSettings,
  VoiceEngine,
  VoiceLang,
} from '../types';
import { readStorage, writeStorage } from '../core/safeStorage';
import {
  appendAuditLog,
  loadAuditLog,
  loadPermissions,
  savePermissions,
} from '../core/security';
import { createProjectMemory, loadMemory, saveMemory } from '../core/memory';
import { getDefaultBackendUrl } from '../core/nativeBridge';

const DEFAULT_PROVIDER: ProviderSettings = {
  provider: 'mock',
  backendUrl: getDefaultBackendUrl(),
  accessToken: '',
};

interface VoiceSettingsStored {
  voiceEngine: VoiceEngine;
  geminiVoice: GeminiVoiceName;
}

const DEFAULT_VOICE_SETTINGS: VoiceSettingsStored = {
  voiceEngine: 'gemini',
  geminiVoice: 'Kore',
};

interface SettingsState {
  providerSettings: ProviderSettings;
  voiceLang: VoiceLang;
  voiceEngine: VoiceEngine;
  geminiVoice: GeminiVoiceName;
  permissions: PermissionsState;
  auditLog: AuditLogEntry[];
  memory: MemoryState;

  setProviderSettings: (partial: Partial<ProviderSettings>) => void;
  setVoiceLang: (lang: VoiceLang) => void;
  setVoiceEngine: (engine: VoiceEngine) => void;
  setGeminiVoice: (voice: GeminiVoiceName) => void;
  setPermission: (key: keyof PermissionsState, value: boolean) => void;
  recordAudit: (action: string, detail: string, approved: boolean, reason?: string) => void;
  setPreference: (key: string, value: string) => void;
  deletePreference: (key: string) => void;
  addProjectMemory: (name: string, notes: string) => void;
  deleteProjectMemory: (id: string) => void;
  reloadFromStorage: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  const initialVoice = readStorage<VoiceSettingsStored>(
    'mintcore.voiceSettings',
    DEFAULT_VOICE_SETTINGS
  );

  return {
    providerSettings: readStorage<ProviderSettings>('mintcore.provider', DEFAULT_PROVIDER),
    voiceLang: readStorage<VoiceLang>('mintcore.voiceLang', 'hi-IN'),
    voiceEngine: initialVoice.voiceEngine || 'gemini',
    geminiVoice: initialVoice.geminiVoice || 'Kore',
    permissions: loadPermissions(),
    auditLog: loadAuditLog(),
    memory: loadMemory(),

    setProviderSettings: (partial) => {
      const next = { ...get().providerSettings, ...partial };
      writeStorage('mintcore.provider', next);
      set({ providerSettings: next });
    },

    setVoiceLang: (voiceLang) => {
      writeStorage('mintcore.voiceLang', voiceLang);
      set({ voiceLang });
    },

    setVoiceEngine: (voiceEngine) => {
      writeStorage('mintcore.voiceSettings', {
        voiceEngine,
        geminiVoice: get().geminiVoice,
      });
      set({ voiceEngine });
    },

    setGeminiVoice: (geminiVoice) => {
      writeStorage('mintcore.voiceSettings', {
        voiceEngine: get().voiceEngine,
        geminiVoice,
      });
      set({ geminiVoice });
    },

  setPermission: (key, value) => {
    const next = { ...get().permissions, [key]: value };
    savePermissions(next);
    set({ permissions: next });
  },

  recordAudit: (action, detail, approved, reason) => {
    const next = appendAuditLog({ action, detail, approved, reason });
    set({ auditLog: next });
  },

  setPreference: (key, value) => {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    const current = get().memory;
    const next: MemoryState = {
      ...current,
      preferences: { ...current.preferences, [cleanKey]: value },
    };
    saveMemory(next);
    set({ memory: next });
  },

  deletePreference: (key) => {
    const current = get().memory;
    const copy = { ...current.preferences };
    delete copy[key];
    const next: MemoryState = { ...current, preferences: copy };
    saveMemory(next);
    set({ memory: next });
  },

  addProjectMemory: (name, notes) => {
    if (!name.trim()) return;
    const current = get().memory;
    const item = createProjectMemory(name, notes);
    const next: MemoryState = {
      ...current,
      projects: [item, ...current.projects],
    };
    saveMemory(next);
    set({ memory: next });
  },

  deleteProjectMemory: (id) => {
    const current = get().memory;
    const next: MemoryState = {
      ...current,
      projects: current.projects.filter((p) => p.id !== id),
    };
    saveMemory(next);
    set({ memory: next });
  },

    reloadFromStorage: () => {
      const voice = readStorage<VoiceSettingsStored>(
        'mintcore.voiceSettings',
        DEFAULT_VOICE_SETTINGS
      );
      set({
        providerSettings: readStorage<ProviderSettings>('mintcore.provider', DEFAULT_PROVIDER),
        voiceLang: readStorage<VoiceLang>('mintcore.voiceLang', 'hi-IN'),
        voiceEngine: voice.voiceEngine || 'gemini',
        geminiVoice: voice.geminiVoice || 'Kore',
        permissions: loadPermissions(),
        auditLog: loadAuditLog(),
        memory: loadMemory(),
      });
    },
  };
});
