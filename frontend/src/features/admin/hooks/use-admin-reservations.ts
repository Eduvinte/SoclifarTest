'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../services/admin.service';
import type { Reservation, ReservationStatus } from '@/shared/types/api';

export function useAdminReservations(status?: ReservationStatus | 'ALL') {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const data = await adminService.listReservations({
        ...(status && status !== 'ALL' ? { status } : {}),
      });
      setReservations(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las reservas');
    }
  }, [status]);

  useEffect(() => {
    let active = true;
    void fetchData().finally(() => {
      if (active) {
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const reload = useCallback(async () => {
    setLoading(true);
    await fetchData();
    setLoading(false);
  }, [fetchData]);

  return { reservations, loading, error, reload };
}
