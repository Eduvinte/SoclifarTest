import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InvalidStateError } from '../../../../shared/domain/errors';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';
import {
  NewReservationEvent,
  NO_SHOW_GRACE_MINUTES,
  ReservationEventActorType,
  ReservationStatus,
} from '../../domain/reservation.entity';
import {
  BusyInterval,
  CreateReservationData,
  ReservationFilter,
  ReservationEventFilter,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';
import { mapPrismaError } from './prisma-error.mapper';
import {
  mapReservation,
  toDomainEventType,
  toDomainStatus,
  toPrismaEventType,
  toPrismaStatus,
} from './reservation.mapper';

const INCLUDE_RESOURCE_USER = {
  resource: { select: { name: true, type: true, site: true } },
  user: { select: { name: true } },
} as const;

const DEFAULT_LIMIT = 1000;
const DEFAULT_AUDIT_LIMIT = 100;
const BLOCKING_STATUSES: ('CONFIRMED' | 'CHECKED_IN')[] = [
  'CONFIRMED',
  'CHECKED_IN',
];

@Injectable()
export class PrismaReservationRepository implements ReservationRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const row = await this.prisma.reservation.findUnique({
      where: { id },
      include: INCLUDE_RESOURCE_USER,
    });
    return row ? mapReservation(row) : null;
  }

  async findMine(userId: string) {
    const rows = await this.prisma.reservation.findMany({
      where: { userId },
      include: INCLUDE_RESOURCE_USER,
      orderBy: { startAt: 'desc' },
    });
    return rows.map(mapReservation);
  }

  async findOverlapping(resourceId: string, startAt: Date, endAt: Date) {
    const rows = await this.prisma.reservation.findMany({
      where: {
        resourceId,
        status: { in: BLOCKING_STATUSES },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      orderBy: { startAt: 'asc' },
    });
    return rows.map(mapReservation);
  }

  async findBusyIntervals(
    resourceId: string,
    from: Date,
    to: Date,
  ): Promise<BusyInterval[]> {
    const rows = await this.prisma.reservation.findMany({
      where: {
        resourceId,
        status: { in: BLOCKING_STATUSES },
        startAt: { lt: to },
        endAt: { gt: from },
      },
      orderBy: { startAt: 'asc' },
      select: { startAt: true, endAt: true },
    });
    return rows.map((row) => ({
      startAt: row.startAt < from ? from : row.startAt,
      endAt: row.endAt > to ? to : row.endAt,
    }));
  }

  async findAll(filter: ReservationFilter) {
    const rows = await this.prisma.reservation.findMany({
      where: {
        ...(filter.resourceId ? { resourceId: filter.resourceId } : {}),
        ...(filter.status ? { status: toPrismaStatus(filter.status) } : {}),
        ...(filter.from ? { startAt: { gte: filter.from } } : {}),
        ...(filter.to ? { endAt: { lte: filter.to } } : {}),
      },
      include: INCLUDE_RESOURCE_USER,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: DEFAULT_LIMIT,
    });
    return rows.map(mapReservation);
  }

  async findEvents(filter: ReservationEventFilter) {
    const rows = await this.prisma.reservationEvent.findMany({
      where: {
        ...(filter.eventType
          ? { eventType: toPrismaEventType(filter.eventType) }
          : {}),
      },
      select: {
        id: true,
        reservationId: true,
        eventType: true,
        details: true,
        createdAt: true,
        actorType: true,
        actor: { select: { id: true, name: true, email: true } },
        reservation: {
          select: {
            id: true,
            startAt: true,
            endAt: true,
            status: true,
            resource: { select: { name: true, site: true } },
            user: { select: { name: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: DEFAULT_AUDIT_LIMIT,
    });

    return rows.map((row) => ({
      id: row.id,
      reservationId: row.reservationId,
      eventType: toDomainEventType(row.eventType),
      actorType: row.actorType as ReservationEventActorType,
      details: row.details,
      createdAt: row.createdAt,
      actor: row.actor,
      reservation: {
        id: row.reservation.id,
        startAt: row.reservation.startAt,
        endAt: row.reservation.endAt,
        status: toDomainStatus(row.reservation.status),
        resourceName: row.reservation.resource.name,
        resourceSite: row.reservation.resource.site,
        userName: row.reservation.user.name,
        userEmail: row.reservation.user.email,
      },
    }));
  }

  async findBlockingInRange(from: Date, to: Date) {
    const rows = await this.prisma.reservation.findMany({
      where: {
        status: { in: BLOCKING_STATUSES },
        startAt: { lt: to },
        endAt: { gt: from },
      },
      select: {
        resourceId: true,
        startAt: true,
        endAt: true,
      },
    });
    return rows;
  }

  async createWithEvent(
    data: CreateReservationData,
    event: NewReservationEvent,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.reservation.create({
          data: {
            resourceId: data.resourceId,
            userId: data.userId,
            startAt: data.startAt,
            endAt: data.endAt,
            status: 'CONFIRMED',
            checkInRequired: data.checkInRequired,
          },
          include: INCLUDE_RESOURCE_USER,
        });
        await tx.reservationEvent.create({
          data: {
            reservationId: row.id,
            actorUserId: event.actorUserId,
            actorType: event.actorType,
            eventType: toPrismaEventType(event.eventType),
            details: (event.details ?? {}) as Prisma.InputJsonValue,
          },
        });
        return mapReservation(row);
      });
    } catch (error) {
      throw mapPrismaError(error);
    }
  }

  async transitionStatusWithEvent(
    id: string,
    fromStatuses: ReservationStatus[],
    status: ReservationStatus,
    event: NewReservationEvent,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // updateMany garantiza atomicidad de la transición de estado:
      // solo transiciona si aún está en un estado de origen permitido.
      const result = await tx.reservation.updateMany({
        where: {
          id,
          status: { in: fromStatuses.map(toPrismaStatus) },
        },
        data: { status: toPrismaStatus(status) },
      });
      if (result.count === 0) {
        throw new InvalidStateError(
          'La reserva ya no está en un estado permitido para esta acción',
        );
      }
      const row = await tx.reservation.findUniqueOrThrow({
        where: { id },
        include: INCLUDE_RESOURCE_USER,
      });
      await tx.reservationEvent.create({
        data: {
          reservationId: id,
          actorUserId: event.actorUserId,
          actorType: event.actorType,
          eventType: toPrismaEventType(event.eventType),
          details: (event.details ?? {}) as Prisma.InputJsonValue,
        },
      });
      return mapReservation(row);
    });
  }

  async markNoShows(cutoff: Date, limit: number): Promise<number> {
    const candidates = await this.prisma.reservation.findMany({
      where: {
        status: 'CONFIRMED',
        checkInRequired: true,
        startAt: { lte: cutoff },
      },
      orderBy: { startAt: 'asc' },
      take: limit,
      select: { id: true, startAt: true },
    });

    let transitioned = 0;
    for (const candidate of candidates) {
      const changed = await this.prisma.$transaction(async (tx) => {
        const result = await tx.reservation.updateMany({
          where: {
            id: candidate.id,
            status: 'CONFIRMED',
            checkInRequired: true,
            startAt: { lte: cutoff },
          },
          data: { status: 'NO_SHOW' },
        });
        if (result.count === 0) {
          return false;
        }
        await tx.reservationEvent.create({
          data: {
            reservationId: candidate.id,
            actorType: 'SYSTEM',
            eventType: 'NO_SHOW',
            details: {
              deadlineAt: new Date(
                candidate.startAt.getTime() + NO_SHOW_GRACE_MINUTES * 60_000,
              ).toISOString(),
            },
          },
        });
        return true;
      });
      if (changed) {
        transitioned += 1;
      }
    }
    return transitioned;
  }
}
