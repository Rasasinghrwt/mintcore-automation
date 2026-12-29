export type AgentStatus = 'live' | 'stub' | 'requires_native' | 'requires_backend';

export type AgentId =
  | 'chat'
  | 'browser'
  | 'android'
  | 'video'
  | 'files'
  | 'coding'
  | 'scheduler'
  | 'voice';

export interface AgentCapability {
  id: string;
  label: string;
  status: AgentStatus;
}

export interface AgentDescriptor {
  id: AgentId;
  name: string;
  description: string;
  status: AgentStatus;
  capabilities: AgentCapability[];
}

export interface ChatAttachmentMeta {
  id: string;
  name: string;
  size: number;
  type: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: number;
  attachments?: ChatAttachmentMeta[];
  aborted?: boolean;
  error?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export type TaskStatus =
  | 'queued'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'stopped';

export type TaskStepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped';

export interface TaskStep {
  id: string;
  label: string;
  action: IntentAction;
  status: TaskStepStatus;
  error?: string;
  params?: Record<string, string>;
}

export interface TaskItem {
  id: string;
  title: string;
  command: string;
  agentId: AgentId;
  status: TaskStatus;
  progress: number;
  steps: TaskStep[];
  createdAt: number;
  updatedAt: number;
  requiresConfirm: boolean;
  confirmed?: boolean;
  error?: string;
  resultSummary?: string;
}

export type ScheduleKind = 'once' | 'daily' | 'weekly' | 'monthly';

export interface ScheduleItem {
  id: string;
  title: string;
  command: string;
  kind: ScheduleKind;
  time: string; // HH:mm
  dayOfWeek?: number; // 0 (Sun) - 6 (Sat)
  dayOfMonth?: number; // 1 - 31
  enabled: boolean;
  createdAt: number;
  lastRunAt?: number;
}

export interface PermissionsState {
  sensitiveActions: boolean;
  notifications: boolean;
  voice: boolean;
  clipboard: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  action: string;
  detail: string;
  approved: boolean;
  reason?: string;
}

export interface ProjectMemoryItem {
  id: string;
  name: string;
  notes: string;
  updatedAt: number;
}

export interface MemoryState {
  preferences: Record<string, string>;
  projects: ProjectMemoryItem[];
}

export type ProviderKind = 'mock' | 'http';

export type VoiceLang = 'hi-IN' | 'en-IN';

export type VoiceEngine = 'gemini' | 'device';

export type GeminiVoiceName = 'Kore' | 'Aoede' | 'Puck' | 'Charon';

export interface ProviderSettings {
  provider: ProviderKind;
  backendUrl: string;
  accessToken: string;
}

export interface NativeActionResult {
  ok: boolean;
  reason?: string;
  data?: unknown;
}

export type IntentAction =
  | 'chat.respond'
  | 'coding.generate'
  | 'scheduler.create'
  | 'voice.speak'
  | 'browser.navigate'
  | 'android.launchApp'
  | 'android.screenTap'
  | 'screen.wait'
  | 'screen.clickText'
  | 'screen.typeText'
  | 'screen.globalAction'
  | 'screen.openUrl'
  | 'files.manage'
  | 'files.pick'
  | 'video.process'
  | 'youtube.api'
  | 'integrations.external';

export interface PlannedStep {
  action: 'launch_app' | 'wait' | 'click_text' | 'type_text' | 'open_url' | 'global_action' | 'speak';
  value?: string;
  ms?: number;
}

export interface ParsedIntent {
  rawSegment: string;
  agentId: AgentId;
  action: IntentAction;
  title: string;
  sensitive: boolean;
  params: Record<string, string>;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  createdAt: number;
}

export interface ConfirmRequest {
  title: string;
  message: string;
  action: string;
  detail: string;
  confirmLabel?: string;
  destructive?: boolean;
}
