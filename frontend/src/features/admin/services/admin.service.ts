import { http } from '@/shared/infra/http-client';
import type {
  DashboardData,
  Reservation,
  ReservationAuditEvent,
  ReservationEventType,
  ReservationStatus,
  Resource,
  ResourceType,
} from '@/shared/types/api';

export const adminService = {
  listReservations(filters: { resourceId?: string; status?: ReservationStatus; from?: Date; to?: Date }) {
    const params = new URLSearchParams();
    if (filters.resourceId) {
      params.set('resourceId', filters.resourceId);
    }
    if (filters.status) {
      params.set('status', filters.status);
    }
    if (filters.from) {
      params.set('from', filters.from.toISOString());
    }
    if (filters.to) {
      params.set('to', filters.to.toISOString());
    }
    const query = params.toString();
    return http<Reservation[]>(`/admin/reservations${query ? `?${query}` : ''}`);
  },

  release(id: string) {
    return http<Reservation>(`/admin/reservations/${id}/release`, { method: 'POST' });
  },

  listAuditEvents(eventType?: ReservationEventType) {
    const query = eventType ? `?eventType=${eventType}` : '';
    return http<ReservationAuditEvent[]>(`/admin/reservations/events${query}`);
  },

  createResource(input: { name: string; type: ResourceType; site: string; description?: string }) {
    return http<Resource>('/admin/resources', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateResource(id: string, input: { name?: string; type?: ResourceType; site?: string; description?: string; active?: boolean }) {
    return http<Resource>(`/admin/resources/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  listResources() {
    return http<Resource[]>('/admin/resources');
  },

  getDashboard(from: Date, to: Date) {
    return http<DashboardData>(`/admin/dashboard?from=${from.toISOString()}&to=${to.toISOString()}`);
  },
};
