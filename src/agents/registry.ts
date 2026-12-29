import { AGENT_DESCRIPTORS } from './agents';
import type { AgentDescriptor, AgentId, AgentStatus } from '../types';

export function getAllAgents(): AgentDescriptor[] {
  return AGENT_DESCRIPTORS;
}

export function getAgentById(id: AgentId): AgentDescriptor | undefined {
  return AGENT_DESCRIPTORS.find((agent) => agent.id === id);
}

export function getAgentsByStatus(status: AgentStatus): AgentDescriptor[] {
  return AGENT_DESCRIPTORS.filter((agent) => agent.status === status);
}
