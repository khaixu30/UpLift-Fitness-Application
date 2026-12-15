// src/hooks/useOfflineQueue.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  readPendingSessions,
  writePendingSessions,
} from '../storage/pendingSessions';
import { createSession } from '../api/sessions';
import type { SessionPayload } from '../types/Schema';

export function useOfflineQueue() {
  const [pendingCount, setPendingCount] = useState(0);
  const [isFlushing, setIsFlushing] = useState(false);
  const flushingRef = useRef(false);

  const refreshQueue = useCallback(async () => {
    const items = await readPendingSessions();
    setPendingCount(items.length);
    return items;
  }, []);

  const flushQueue = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    setIsFlushing(true);

    try {
      let queue = await readPendingSessions();
      while (queue.length > 0) {
        const next = queue[0];
        try {
          await createSession(next);
          queue = (await readPendingSessions()).filter((s) => s.id !== next.id);
          await writePendingSessions(queue);
          setPendingCount(queue.length);
        } catch {
          break;
        }
      }
    } finally {
      flushingRef.current = false;
      setIsFlushing(false);
    }
  }, []);

  const enqueueOrSendSession = useCallback(
    async (payload: SessionPayload): Promise<'synced' | 'queued'> => {
      const existing = await readPendingSessions();
      const deduped = existing.some((s) => s.id === payload.id)
        ? existing
        : [...existing, payload];
      await writePendingSessions(deduped);
      setPendingCount(deduped.length);

      try {
        await createSession(payload);
        const remaining = (await readPendingSessions()).filter(
          (s) => s.id !== payload.id
        );
        await writePendingSessions(remaining);
        setPendingCount(remaining.length);
        return 'synced';
      } catch {
        return 'queued';
      }
    },
    []
  );

  useEffect(() => {
    void refreshQueue();
    void flushQueue();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void flushQueue();
      }
    });

    return () => sub.remove();
  }, [flushQueue, refreshQueue]);

  return {
    pendingCount,
    isFlushing,
    enqueueOrSendSession,
    flushQueue,
    refreshQueue,
  };
}