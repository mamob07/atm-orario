import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import type { Passage } from '../types';

interface UseRealtimeOptions {
  stopId: string;
  lineCode: string;
  direction: string;
  enabled?: boolean;
  interval?: number;
}

interface UseRealtimeReturn {
  passages: Passage[];
  waitTime: number | null;
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
}

export function useRealtimeSchedule({
  stopId,
  lineCode,
  direction,
  enabled = true,
  interval = 30000,
}: UseRealtimeOptions): UseRealtimeReturn {
  const [passages, setPassages] = useState<Passage[]>([]);
  const [waitTime, setWaitTime] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isMountedRef = useRef(true);

  const fetchSchedule = useCallback(async () => {
    if (!enabled || !stopId || !lineCode || !direction) return;

    try {
      const [scheduleRes, realtimeRes] = await Promise.all([
        api.getSchedule(stopId, lineCode, direction),
        api.getRealTimeWait(stopId, lineCode, direction),
      ]);

      if (!isMountedRef.current) return;

      setPassages(scheduleRes.schedule.passages);
      setWaitTime(realtimeRes.waitTime);
      setError(null);
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err : new Error('Failed to fetch schedule'));
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [stopId, lineCode, direction, enabled]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    await fetchSchedule();
  }, [fetchSchedule]);

  useEffect(() => {
    isMountedRef.current = true;
    fetchSchedule();

    if (enabled && interval > 0) {
      intervalRef.current = setInterval(fetchSchedule, interval);
    }

    return () => {
      isMountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchSchedule, enabled, interval]);

  return { passages, waitTime, isLoading, error, refresh };
}

export function usePolling(callback: () => Promise<void>, interval: number, enabled = true) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    intervalRef.current = setInterval(callback, interval);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [callback, interval, enabled]);

  return () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
  };
}