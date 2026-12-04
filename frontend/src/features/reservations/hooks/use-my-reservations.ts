'use client';

import { useCallback, useEffect, useState } from 'react';
import { reservationService } from '../services/reservation.service';
import type { Reservation } from '@/shared/types/api';

export function useMyReservations() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // El reloj solo se lee en el cliente (Next bloquea Date.now() en prerender).
  const now = typeof window === 'undefined' ? 0 : Date.now();

  const fetchData = useCallback(async () => {
    try {
      const data = await reservationService.getMine();
      setReservations(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus reservas');
    }
  }, []);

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

  const upcoming = reservations
    .filter((r) => r.status === 'CONFIRMED' && new Date(r.startAt).getTime() > now)
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  const history = reservations
    .filter((r) => !(r.status === 'CONFIRMED' && new Date(r.startAt).getTime() > now))
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());

  return { reservations, upcoming, history, loading, error, reload };
}
