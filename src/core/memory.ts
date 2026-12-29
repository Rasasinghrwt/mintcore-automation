import type { MemoryState, ProjectMemoryItem } from '../types';
import { readStorage, writeStorage } from './safeStorage';

export const DEFAULT_MEMORY: MemoryState = {
  preferences: {
    language: 'hi-IN / en-IN',
    persona: 'Honest, concise autonomous assistant',
  },
  projects: [],
};

export function loadMemory(): MemoryState {
  const stored = readStorage<Partial<MemoryState>>('mintcore.memory', {});
  return {
    preferences:
      stored.preferences && typeof stored.preferences === 'object'
        ? stored.preferences
        : { ...DEFAULT_MEMORY.preferences },
    projects: Array.isArray(stored.projects) ? stored.projects : [],
  };
}

export function saveMemory(memory: MemoryState): void {
  writeStorage('mintcore.memory', memory);
}

export function createProjectMemory(name: string, notes: string): ProjectMemoryItem {
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    notes: notes.trim(),
    updatedAt: Date.now(),
  };
}
