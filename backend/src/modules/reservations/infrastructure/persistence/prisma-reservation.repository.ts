import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InvalidStateError } from '../../../../shared/domain/errors';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service';
import {
  NewReservationEvent,
  ReservationStatus,
} from '../../domain/reservation.entity';
import {
  BusyInterval,
  CreateReservationData,
  ReservationFilter,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';
import { mapPrismaError } from './prisma-error.mapper';
import {
  mapReservation,
  toPrismaEventType,
  toPrismaStatus,
} from './reservation.mapper';

const INCLUDE_RESOURCE_USER = {
  resource: { select: { name: true, type: true, site: true } },
  user: { select: { name: true } },
} as const;

const DEFAULT_LIMIT = 1000;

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
        status: 'CONFIRMED',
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
        status: 'CONFIRMED',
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
      orderBy: { startAt: 'asc' },
      take: DEFAULT_LIMIT,
    });
    return rows.map(mapReservation);
  }

  async findConfirmedInRange(from: Date, to: Date) {
    const rows = await this.prisma.reservation.findMany({
      where: {
        status: 'CONFIRMED',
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
          },
          include: INCLUDE_RESOURCE_USER,
        });
        await tx.reservationEvent.create({
          data: {
            reservationId: row.id,
            actorUserId: event.actorUserId,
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

  async updateStatusWithEvent(
    id: string,
    status: ReservationStatus,
    event: NewReservationEvent,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // updateMany garantiza atomicidad de la transición de estado:
      // solo transiciona si aún está CONFIRMED (evita carreras cancel vs release).
      const result = await tx.reservation.updateMany({
        where: { id, status: 'CONFIRMED' },
        data: { status: toPrismaStatus(status) },
      });
      if (result.count === 0) {
        throw new InvalidStateError('La reserva ya no está confirmada');
      }
      const row = await tx.reservation.findUniqueOrThrow({
        where: { id },
        include: INCLUDE_RESOURCE_USER,
      });
      await tx.reservationEvent.create({
        data: {
          reservationId: id,
          actorUserId: event.actorUserId,
          eventType: toPrismaEventType(event.eventType),
          details: (event.details ?? {}) as Prisma.InputJsonValue,
        },
      });
      return mapReservation(row);
    });
  }
}
