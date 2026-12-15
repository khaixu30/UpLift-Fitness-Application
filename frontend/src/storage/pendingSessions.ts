import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SessionPayload } from '../types/Schema';

const PENDING_KEY = 'uplift_pending_sessions';

export async function readPendingSessions(): Promise<SessionPayload[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SessionPayload[]) : [];
  } catch {
    return [];
  }
}

export async function writePendingSessions(sessions: SessionPayload[]): Promise<void> {
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(sessions));
}
