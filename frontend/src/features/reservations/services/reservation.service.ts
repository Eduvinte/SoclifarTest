import { http } from '@/shared/infra/http-client';
import type { Reservation } from '@/shared/types/api';

export interface CreateReservationInput {
  resourceId: string;
  startAt: string;
  endAt: string;
}

export const reservationService = {
  create(input: CreateReservationInput) {
    return http<Reservation>('/reservations', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getMine() {
    return http<Reservation[]>('/reservations/me');
  },

  cancel(id: string) {
    return http<Reservation>(`/reservations/${id}/cancel`, { method: 'POST' });
  },

  checkIn(id: string) {
    return http<Reservation>(`/reservations/${id}/check-in`, { method: 'POST' });
  },
};
