import {
  BusinessRuleViolationError,
  InvalidStateError,
  NotOwnerError,
} from '../../../shared/domain/errors';

export enum ReservationStatus {
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  RELEASED = 'RELEASED',
}

export class Reservation {
  constructor(
    readonly id: string,
    readonly resourceId: string,
    readonly userId: string,
    readonly startAt: Date,
    readonly endAt: Date,
    public status: ReservationStatus,
    readonly createdAt: Date,
    readonly resourceName?: string,
    readonly resourceType?: string,
    readonly resourceSite?: string,
    readonly userName?: string,
  ) {}

  /**
   * Transición CONFIRMED → CANCELLED.
   * Solo el dueño puede cancelar y solo reservas futuras.
   */
  cancel(actorUserId: string, now: Date): void {
    if (this.userId !== actorUserId) {
      throw new NotOwnerError('No puedes cancelar reservas de otro usuario');
    }
    if (this.status !== ReservationStatus.CONFIRMED) {
      throw new InvalidStateError(
        'Solo se pueden cancelar reservas confirmadas',
      );
    }
    if (this.startAt.getTime() <= now.getTime()) {
      throw new BusinessRuleViolationError(
        'Solo se pueden cancelar reservas futuras',
      );
    }
    this.status = ReservationStatus.CANCELLED;
  }

  /**
   * Transición CONFIRMED → RELEASED (acción administrativa).
   */
  release(): void {
    if (this.status !== ReservationStatus.CONFIRMED) {
      throw new InvalidStateError(
        'Solo se pueden liberar reservas confirmadas',
      );
    }
    this.status = ReservationStatus.RELEASED;
  }
}

export enum ReservationEventType {
  CREATED = 'CREATED',
  CANCELLED = 'CANCELLED',
  RELEASED = 'RELEASED',
}

export interface NewReservationEvent {
  actorUserId: string;
  eventType: ReservationEventType;
  details?: Record<string, unknown>;
}
