'use client';

import { useCallback, useEffect, useState } from 'react';
import { availabilityService } from '../services/availability.service';
import type { BusyInterval } from '@/shared/types/api';

interface UseAvailabilityArgs {
  resourceId: string | null;
  from: Date | null;
  to: Date | null;
  enabled: boolean;
}

export function useAvailability({ resourceId, from, to, enabled }: UseAvailabilityArgs) {
  const [busyIntervals, setBusyIntervals] = useState<BusyInterval[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !resourceId || !from || !to) {
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    availabilityService
      .get(resourceId, from, to)
      .then((data) => {
        if (active) {
          setBusyIntervals(data.busyIntervals);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'No se pudo consultar la disponibilidad');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [enabled, resourceId, from, to]);

  const reload = useCallback(async () => {
    if (!enabled || !resourceId || !from || !to) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await availabilityService.get(resourceId, from, to);
      setBusyIntervals(data.busyIntervals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar la disponibilidad');
    } finally {
      setLoading(false);
    }
  }, [enabled, resourceId, from, to]);

  function isBusy(slotStart: Date, slotEnd: Date): boolean {
    return busyIntervals.some(
      (interval) =>
        new Date(interval.startAt).getTime() < slotEnd.getTime() &&
        new Date(interval.endAt).getTime() > slotStart.getTime(),
    );
  }

  return { busyIntervals, loading, error, reload, isBusy };
}
