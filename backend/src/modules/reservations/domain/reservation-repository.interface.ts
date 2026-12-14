import {
  NewReservationEvent,
  Reservation,
  ReservationEventActorType,
  ReservationEventType,
  ReservationStatus,
} from './reservation.entity';

export interface BusyInterval {
  startAt: Date;
  endAt: Date;
}

export interface BlockingRangeRow {
  resourceId: string;
  startAt: Date;
  endAt: Date;
}

export interface ReservationFilter {
  resourceId?: string;
  status?: ReservationStatus;
  from?: Date;
  to?: Date;
}

export interface ReservationEventFilter {
  eventType?: ReservationEventType;
}

export interface ReservationAuditEvent {
  id: string;
  reservationId: string;
  eventType: ReservationEventType;
  details: unknown;
  createdAt: Date;
  actorType: ReservationEventActorType;
  actor: {
    id: string;
    name: string;
    email: string;
  } | null;
  reservation: {
    id: string;
    startAt: Date;
    endAt: Date;
    status: ReservationStatus;
    resourceName: string;
    resourceSite: string;
    userName: string;
    userEmail: string;
  };
}

export interface CreateReservationData {
  resourceId: string;
  userId: string;
  startAt: Date;
  endAt: Date;
  checkInRequired: boolean;
}

/**
 * Puerto de repositorio de reservas.
 * Los métodos createWithEvent / transitionStatusWithEvent garantizan atomicidad
 * (reserva + evento de auditoría en la MISMA transacción) dentro de infra.
 */
export interface ReservationRepositoryPort {
  findById(id: string): Promise<Reservation | null>;
  findMine(userId: string): Promise<Reservation[]>;
  findOverlapping(
    resourceId: string,
    startAt: Date,
    endAt: Date,
  ): Promise<Reservation[]>;
  findBusyIntervals(
    resourceId: string,
    from: Date,
    to: Date,
  ): Promise<BusyInterval[]>;
  findAll(filter: ReservationFilter): Promise<Reservation[]>;
  findEvents(filter: ReservationEventFilter): Promise<ReservationAuditEvent[]>;
  findBlockingInRange(from: Date, to: Date): Promise<BlockingRangeRow[]>;
  createWithEvent(
    data: CreateReservationData,
    event: NewReservationEvent,
  ): Promise<Reservation>;
  transitionStatusWithEvent(
    id: string,
    fromStatuses: ReservationStatus[],
    status: ReservationStatus,
    event: NewReservationEvent,
  ): Promise<Reservation>;
  markNoShows(cutoff: Date, limit: number): Promise<number>;
}

export const RESERVATION_REPOSITORY = Symbol('RESERVATION_REPOSITORY');
