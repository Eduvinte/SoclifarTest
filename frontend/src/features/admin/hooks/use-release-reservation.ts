'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { adminService } from '../services/admin.service';

export function useReleaseReservation() {
  const [releasingId, setReleasingId] = useState<string | null>(null);

  async function release(id: string): Promise<boolean> {
    setReleasingId(id);
    try {
      await adminService.release(id);
      toast.success('Reserva liberada', { description: 'El horario quedó disponible.' });
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo liberar la reserva');
      return false;
    } finally {
      setReleasingId(null);
    }
  }

  return { release, releasingId };
}
