import {
  ReservationStatus as PrismaReservationStatus,
  ReservationEventType as PrismaEventType,
} from '@prisma/client';
import {
  Reservation,
  ReservationEventType,
  ReservationStatus,
} from '../../domain/reservation.entity';

export type ReservationRow = {
  id: string;
  resourceId: string;
  userId: string;
  startAt: Date;
  endAt: Date;
  status: PrismaReservationStatus;
  checkInRequired: boolean;
  createdAt: Date;
  resource?: { name: string; type: string; site: string } | null;
  user?: { name: string } | null;
};

export function toDomainStatus(
  status: PrismaReservationStatus,
): ReservationStatus {
  return status as unknown as ReservationStatus;
}

export function toPrismaStatus(
  status: ReservationStatus,
): PrismaReservationStatus {
  return status;
}

export function toPrismaEventType(
  eventType: ReservationEventType,
): PrismaEventType {
  return eventType;
}

export function toDomainEventType(
  eventType: PrismaEventType,
): ReservationEventType {
  return eventType as unknown as ReservationEventType;
}

export function mapReservation(row: ReservationRow): Reservation {
  return new Reservation(
    row.id,
    row.resourceId,
    row.userId,
    row.startAt,
    row.endAt,
    toDomainStatus(row.status),
    row.checkInRequired,
    row.createdAt,
    row.resource?.name,
    row.resource?.type,
    row.resource?.site,
    row.user?.name,
  );
}
