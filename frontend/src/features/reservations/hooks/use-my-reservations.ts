'use client';

import { useCallback, useEffect, useState } from 'react';
import { reservationService } from '../services/reservation.service';
import type { Reservation } from '@/shared/types/api';

export function useMyReservations() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);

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

  useEffect(() => {
    // Next no permite leer el reloj durante prerender; se actualiza solo en cliente.
    const updateClock = () => setNow(Date.now());
    updateClock();
    const interval = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    await fetchData();
    setLoading(false);
  }, [fetchData]);

  const upcoming = reservations
    .filter(
      (r) =>
        (r.status === 'CONFIRMED' || r.status === 'CHECKED_IN') &&
        new Date(r.endAt).getTime() > now,
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  const history = reservations
    .filter(
      (r) =>
        !(
          (r.status === 'CONFIRMED' || r.status === 'CHECKED_IN') &&
          new Date(r.endAt).getTime() > now
        ),
    )
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());

  return { reservations, upcoming, history, loading, error, reload, now };
}
