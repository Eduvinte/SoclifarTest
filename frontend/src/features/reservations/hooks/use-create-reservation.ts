'use client';

import { useState } from 'react';
import { reservationService } from '../services/reservation.service';
import type { Reservation } from '@/shared/types/api';

export function useCreateReservation() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(input: {
    resourceId: string;
    startAt: Date;
    endAt: Date;
  }): Promise<Reservation | null> {
    setPending(true);
    setError(null);
    try {
      return await reservationService.create({
        resourceId: input.resourceId,
        startAt: input.startAt.toISOString(),
        endAt: input.endAt.toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la reserva');
      return null;
    } finally {
      setPending(false);
    }
  }

  return { create, pending, error };
}
