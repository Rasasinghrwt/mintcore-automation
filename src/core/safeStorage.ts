export const STORAGE_KEYS = [
  'mintcore.chats',
  'mintcore.tasks',
  'mintcore.schedules',
  'mintcore.provider',
  'mintcore.voiceLang',
  'mintcore.voiceSettings',
  'mintcore.perms',
  'mintcore.audit',
  'mintcore.memory',
] as const;

export type StorageKey = (typeof STORAGE_KEYS)[number];

export function readStorage<T>(key: StorageKey, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: StorageKey, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key: StorageKey): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}

export function exportAllStorage(): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    app: 'MINTCORE AUTOMATION',
    version: '1.0.0',
    data: {} as Record<string, unknown>,
  };

  const dataBag: Record<string, unknown> = {};
  for (const key of STORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        dataBag[key] = JSON.parse(raw);
      }
    } catch {
      // Skip corrupted individual key during export
    }
  }
  payload.data = dataBag;
  return payload;
}

export function importAllStorage(rawJson: string): { ok: boolean; error?: string; keysImported: number } {
  try {
    const parsed = JSON.parse(rawJson) as { data?: Record<string, unknown> };
    const source = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
      ? parsed.data
      : (parsed as Record<string, unknown>);

    if (!source || typeof source !== 'object') {
      return { ok: false, error: 'Invalid backup JSON structure', keysImported: 0 };
    }

    let keysImported = 0;
    for (const key of STORAGE_KEYS) {
      if (key in source) {
        const ok = writeStorage(key, source[key]);
        if (ok) keysImported += 1;
      }
    }

    if (keysImported === 0) {
      return { ok: false, error: 'No recognized mintcore.* keys found in backup', keysImported: 0 };
    }

    return { ok: true, keysImported };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse backup JSON',
      keysImported: 0,
    };
  }
}

export function clearAllStorage(): void {
  for (const key of STORAGE_KEYS) {
    removeStorage(key);
  }
}
