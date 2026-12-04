'use client';

import { useState } from 'react';
import { reservationService } from '../services/reservation.service';

export function useCancelReservation() {
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function cancel(id: string): Promise<boolean> {
    setCancellingId(id);
    setError(null);
    try {
      await reservationService.cancel(id);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cancelar la reserva');
      return false;
    } finally {
      setCancellingId(null);
    }
  }

  return { cancel, cancellingId, error };
}
