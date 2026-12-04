import {
  NewReservationEvent,
  Reservation,
  ReservationStatus,
} from './reservation.entity';

export interface BusyInterval {
  startAt: Date;
  endAt: Date;
}

export interface ConfirmedRangeRow {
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

export interface CreateReservationData {
  resourceId: string;
  userId: string;
  startAt: Date;
  endAt: Date;
}

/**
 * Puerto de repositorio de reservas.
 * Los métodos createWithEvent / updateStatusWithEvent garantizan atomicidad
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
  findConfirmedInRange(from: Date, to: Date): Promise<ConfirmedRangeRow[]>;
  createWithEvent(
    data: CreateReservationData,
    event: NewReservationEvent,
  ): Promise<Reservation>;
  updateStatusWithEvent(
    id: string,
    status: ReservationStatus,
    event: NewReservationEvent,
  ): Promise<Reservation>;
}

export const RESERVATION_REPOSITORY = Symbol('RESERVATION_REPOSITORY');
