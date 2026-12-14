'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { reservationService } from '../services/reservation.service';

export function useCheckInReservation() {
  const [checkingInId, setCheckingInId] = useState<string | null>(null);

  async function checkIn(id: string): Promise<boolean> {
    setCheckingInId(id);
    try {
      await reservationService.checkIn(id);
      toast.success('Check-in realizado', {
        description: 'Tu uso del recurso quedó registrado.',
      });
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo realizar el check-in');
      return false;
    } finally {
      setCheckingInId(null);
    }
  }

  return { checkIn, checkingInId };
}
