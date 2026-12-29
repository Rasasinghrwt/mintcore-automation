import { buildAgentDescriptors } from './agents';
import type { AgentDescriptor, AgentId, AgentStatus } from '../types';

export function getAllAgents(): AgentDescriptor[] {
  return buildAgentDescriptors();
}

export function getAgentById(id: AgentId): AgentDescriptor | undefined {
  return buildAgentDescriptors().find((agent) => agent.id === id);
}

export function getAgentsByStatus(status: AgentStatus): AgentDescriptor[] {
  return buildAgentDescriptors().filter((agent) => agent.status === status);
}
