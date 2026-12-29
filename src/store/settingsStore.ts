import { create } from 'zustand';
import type {
  AuditLogEntry,
  MemoryState,
  PermissionsState,
  ProviderSettings,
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

interface SettingsState {
  providerSettings: ProviderSettings;
  voiceLang: VoiceLang;
  permissions: PermissionsState;
  auditLog: AuditLogEntry[];
  memory: MemoryState;

  setProviderSettings: (partial: Partial<ProviderSettings>) => void;
  setVoiceLang: (lang: VoiceLang) => void;
  setPermission: (key: keyof PermissionsState, value: boolean) => void;
  recordAudit: (action: string, detail: string, approved: boolean, reason?: string) => void;
  setPreference: (key: string, value: string) => void;
  deletePreference: (key: string) => void;
  addProjectMemory: (name: string, notes: string) => void;
  deleteProjectMemory: (id: string) => void;
  reloadFromStorage: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  providerSettings: readStorage<ProviderSettings>('mintcore.provider', DEFAULT_PROVIDER),
  voiceLang: readStorage<VoiceLang>('mintcore.voiceLang', 'hi-IN'),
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
    set({
      providerSettings: readStorage<ProviderSettings>('mintcore.provider', DEFAULT_PROVIDER),
      voiceLang: readStorage<VoiceLang>('mintcore.voiceLang', 'hi-IN'),
      permissions: loadPermissions(),
      auditLog: loadAuditLog(),
      memory: loadMemory(),
    });
  },
}));
