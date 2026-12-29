import type { AuditLogEntry, IntentAction, PermissionsState } from '../types';
import { readStorage, writeStorage } from './safeStorage';

export const DEFAULT_PERMISSIONS: PermissionsState = {
  sensitiveActions: true,
  notifications: false,
  voice: true,
  clipboard: true,
};

export const SENSITIVE_ACTIONS: ReadonlySet<string> = new Set<string>([
  'browser.navigate',
  'android.launchApp',
  'android.screenTap',
  'files.manage',
  'files.pick',
  'files.delete',
  'video.process',
  'youtube.api',
  'integrations.external',
  'data.clearAll',
]);

export function loadPermissions(): PermissionsState {
  const stored = readStorage<Partial<PermissionsState>>('mintcore.perms', {});
  return {
    sensitiveActions:
      typeof stored.sensitiveActions === 'boolean'
        ? stored.sensitiveActions
        : DEFAULT_PERMISSIONS.sensitiveActions,
    notifications:
      typeof stored.notifications === 'boolean'
        ? stored.notifications
        : DEFAULT_PERMISSIONS.notifications,
    voice: typeof stored.voice === 'boolean' ? stored.voice : DEFAULT_PERMISSIONS.voice,
    clipboard:
      typeof stored.clipboard === 'boolean' ? stored.clipboard : DEFAULT_PERMISSIONS.clipboard,
  };
}

export function savePermissions(perms: PermissionsState): void {
  writeStorage('mintcore.perms', perms);
}

export function requiresConfirmation(action: IntentAction | string): boolean {
  return SENSITIVE_ACTIONS.has(action);
}

export function loadAuditLog(): AuditLogEntry[] {
  const stored = readStorage<AuditLogEntry[]>('mintcore.audit', []);
  return Array.isArray(stored) ? stored.slice(0, 200) : [];
}

export function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry[] {
  const current = loadAuditLog();
  const next: AuditLogEntry[] = [
    {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      ...entry,
    },
    ...current,
  ].slice(0, 200);
  writeStorage('mintcore.audit', next);
  return next;
}
