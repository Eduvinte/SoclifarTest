import {
  BusinessRuleViolationError,
  InvalidStateError,
  NotOwnerError,
} from '../../../shared/domain/errors';

export enum ReservationStatus {
  CONFIRMED = 'CONFIRMED',
  CHECKED_IN = 'CHECKED_IN',
  CANCELLED = 'CANCELLED',
  RELEASED = 'RELEASED',
  NO_SHOW = 'NO_SHOW',
}

export const CHECK_IN_EARLY_MINUTES = 15;
export const NO_SHOW_GRACE_MINUTES = 15;

export class Reservation {
  constructor(
    readonly id: string,
    readonly resourceId: string,
    readonly userId: string,
    readonly startAt: Date,
    readonly endAt: Date,
    public status: ReservationStatus,
    readonly checkInRequired: boolean,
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
   * Transición CONFIRMED → CHECKED_IN dentro de la ventana autorizada.
   * La ventana es [startAt - 15 min, startAt + 15 min).
   */
  checkIn(actorUserId: string, now: Date): void {
    if (this.userId !== actorUserId) {
      throw new NotOwnerError(
        'No puedes hacer check-in en reservas de otro usuario',
      );
    }
    if (this.status !== ReservationStatus.CONFIRMED) {
      throw new InvalidStateError(
        'Solo se puede hacer check-in en reservas confirmadas',
      );
    }
    if (!this.checkInRequired) {
      throw new BusinessRuleViolationError('Esta reserva no requiere check-in');
    }

    const opensAt = this.startAt.getTime() - CHECK_IN_EARLY_MINUTES * 60_000;
    const closesAt = this.startAt.getTime() + NO_SHOW_GRACE_MINUTES * 60_000;
    if (now.getTime() < opensAt) {
      throw new BusinessRuleViolationError(
        `El check-in se habilita ${CHECK_IN_EARLY_MINUTES} minutos antes del inicio`,
      );
    }
    if (now.getTime() >= closesAt) {
      throw new BusinessRuleViolationError(
        'La ventana de check-in ya finalizó',
      );
    }
    this.status = ReservationStatus.CHECKED_IN;
  }

  /**
   * Transición CONFIRMED/CHECKED_IN → RELEASED (acción administrativa).
   */
  release(): void {
    if (
      this.status !== ReservationStatus.CONFIRMED &&
      this.status !== ReservationStatus.CHECKED_IN
    ) {
      throw new InvalidStateError(
        'Solo se pueden liberar reservas confirmadas o con check-in',
      );
    }
    this.status = ReservationStatus.RELEASED;
  }
}

export enum ReservationEventType {
  CREATED = 'CREATED',
  CHECKED_IN = 'CHECKED_IN',
  CANCELLED = 'CANCELLED',
  RELEASED = 'RELEASED',
  NO_SHOW = 'NO_SHOW',
}

export enum ReservationEventActorType {
  USER = 'USER',
  SYSTEM = 'SYSTEM',
}

export interface NewReservationEvent {
  actorUserId?: string;
  actorType: ReservationEventActorType;
  eventType: ReservationEventType;
  details?: Record<string, unknown>;
}
