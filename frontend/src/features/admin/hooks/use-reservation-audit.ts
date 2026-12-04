'use client';

import { useEffect, useState } from 'react';
import { adminService } from '../services/admin.service';
import type { ReservationAuditEvent, ReservationEventType } from '@/shared/types/api';

export function useReservationAudit(eventType: ReservationEventType | undefined, enabled: boolean) {
  const [events, setEvents] = useState<ReservationAuditEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let active = true;
    setLoading(true);
    void adminService
      .listAuditEvents(eventType)
      .then((data) => {
        if (active) {
          setEvents(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar la auditoría');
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
  }, [enabled, eventType]);

  return { events, loading, error };
}
