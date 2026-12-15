import { apiRequest } from './client';
import type { SessionHistoryItem, SessionPayload } from '../types/Schema';

export function createSession(payload: SessionPayload) {
  return apiRequest<{ id: string }>('/sessions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function listSessions() {
  return apiRequest<SessionHistoryItem[]>('/sessions');
}
