export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type ResourceType = 'MEETING_ROOM' | 'AV_EQUIPMENT' | 'VISITOR_PARKING';

export interface Resource {
  id: string;
  name: string;
  type: ResourceType;
  site: string;
  description?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ReservationStatus =
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'CANCELLED'
  | 'RELEASED'
  | 'NO_SHOW';
export type ReservationEventType =
  | 'CREATED'
  | 'CHECKED_IN'
  | 'CANCELLED'
  | 'RELEASED'
  | 'NO_SHOW';
export type ReservationEventActorType = 'USER' | 'SYSTEM';

export interface Reservation {
  id: string;
  resourceId: string;
  userId: string;
  startAt: string;
  endAt: string;
  status: ReservationStatus;
  checkInRequired: boolean;
  createdAt: string;
  resourceName?: string;
  resourceType?: ResourceType;
  resourceSite?: string;
  userName?: string;
}

export interface ReservationAuditEvent {
  id: string;
  reservationId: string;
  eventType: ReservationEventType;
  actorType: ReservationEventActorType;
  details: unknown;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    email: string;
  } | null;
  reservation: {
    id: string;
    startAt: string;
    endAt: string;
    status: ReservationStatus;
    resourceName: string;
    resourceSite: string;
    userName: string;
    userEmail: string;
  };
}

export interface BusyInterval {
  startAt: string;
  endAt: string;
}

export interface Availability {
  resource: { id: string; name: string; type: ResourceType; site: string };
  from: string;
  to: string;
  busyIntervals: BusyInterval[];
}

export interface DashboardTotals {
  reservations: number;
  reservedMinutes: number;
  businessMinutes: number;
  utilizationPercent: number;
}

export interface DashboardData {
  from: string;
  to: string;
  totals: DashboardTotals;
  byType: { type: ResourceType; reservations: number; reservedMinutes: number }[];
  topResources: {
    id: string;
    name: string;
    type: ResourceType;
    reservations: number;
    reservedMinutes: number;
    utilizationPercent: number;
  }[];
}
