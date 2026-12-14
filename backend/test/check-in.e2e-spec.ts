import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { MarkNoShowsUseCase } from '../src/modules/reservations/application/use-cases/mark-no-shows.use-case';
import {
  ReservationEventActorType,
  ReservationEventType,
  ReservationStatus,
} from '../src/modules/reservations/domain/reservation.entity';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../src/modules/reservations/domain/reservation-repository.interface';
import { DomainErrorFilter } from '../src/shared/infrastructure/http/domain-error.filter';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';

describe('Check-in y no-show (e2e) — Postgres real', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let reservations: ReservationRepositoryPort;
  let markNoShows: MarkNoShowsUseCase;
  let server: unknown;
  let ownerId: string;
  let ownerToken: string;
  let otherToken: string;

  const userIds: string[] = [];
  const resourceIds: string[] = [];
  const reservationIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(new DomainErrorFilter());
    await app.init();

    server = app.getHttpServer();
    prisma = app.get(PrismaService);
    reservations = app.get(RESERVATION_REPOSITORY);
    markNoShows = app.get(MarkNoShowsUseCase);

    const owner = await registerAndLogin('check-in-owner');
    ownerId = owner.id;
    ownerToken = owner.token;
    otherToken = (await registerAndLogin('check-in-other')).token;
  });

  afterAll(async () => {
    if (reservationIds.length > 0) {
      await prisma.reservationEvent.deleteMany({
        where: { reservationId: { in: reservationIds } },
      });
      await prisma.reservation.deleteMany({
        where: { id: { in: reservationIds } },
      });
    }
    if (resourceIds.length > 0) {
      await prisma.resource.deleteMany({ where: { id: { in: resourceIds } } });
    }
    if (userIds.length > 0) {
      await prisma.refreshToken.deleteMany({
        where: { userId: { in: userIds } },
      });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await app.close();
  });

  const api = () => request(server as never);

  async function registerAndLogin(prefix: string) {
    const email = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@demo.cl`;
    const registration = await api()
      .post('/auth/register')
      .send({ name: prefix, email, password: 'password123' });
    expect(registration.status).toBe(201);
    const id = registration.body.user.id as string;
    userIds.push(id);
    const login = await api()
      .post('/auth/login')
      .send({ email, password: 'password123' });
    expect(login.status).toBe(200);
    return { id, token: login.body.accessToken as string };
  }

  async function createResource(suffix: string) {
    const resource = await prisma.resource.create({
      data: {
        name: `Sala check-in ${suffix}`,
        type: 'MEETING_ROOM',
        site: 'Santiago',
      },
    });
    resourceIds.push(resource.id);
    return resource.id;
  }

  async function createReservation(
    resourceId: string,
    startAt: Date,
    endAt: Date,
  ) {
    const reservation = await prisma.reservation.create({
      data: {
        resourceId,
        userId: ownerId,
        startAt,
        endAt,
        checkInRequired: true,
      },
    });
    reservationIds.push(reservation.id);
    return reservation;
  }

  it('solo el dueño hace check-in y CHECKED_IN continúa bloqueando', async () => {
    const resourceId = await createResource('owner');
    const now = new Date();
    const created = await createReservation(
      resourceId,
      new Date(now.getTime() + 5 * 60_000),
      new Date(now.getTime() + 65 * 60_000),
    );

    const forbidden = await api()
      .post(`/reservations/${created.id}/check-in`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);

    const checkedIn = await api()
      .post(`/reservations/${created.id}/check-in`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(checkedIn.status).toBe(200);
    expect(checkedIn.body.status).toBe('CHECKED_IN');

    const duplicate = await api()
      .post(`/reservations/${created.id}/check-in`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(duplicate.status).toBe(409);

    const availability = await api()
      .get(
        `/resources/${resourceId}/availability?from=${now.toISOString()}&to=${new Date(now.getTime() + 2 * 3600_000).toISOString()}`,
      )
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(availability.status).toBe(200);
    expect(availability.body.busyIntervals).toHaveLength(1);

    const event = await prisma.reservationEvent.findFirstOrThrow({
      where: { reservationId: created.id, eventType: 'CHECKED_IN' },
    });
    expect(event).toMatchObject({
      actorType: 'USER',
      actorUserId: ownerId,
    });
  });

  it('marca no-show con actor Sistema y libera el rango', async () => {
    const resourceId = await createResource('no-show');
    const now = new Date();
    const startAt = new Date(now.getTime() - 20 * 60_000);
    const endAt = new Date(now.getTime() + 40 * 60_000);
    const created = await createReservation(resourceId, startAt, endAt);

    await expect(markNoShows.execute(now)).resolves.toBeGreaterThanOrEqual(1);

    const noShow = await prisma.reservation.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(noShow.status).toBe('NO_SHOW');
    const event = await prisma.reservationEvent.findFirstOrThrow({
      where: { reservationId: created.id, eventType: 'NO_SHOW' },
    });
    expect(event).toMatchObject({ actorType: 'SYSTEM', actorUserId: null });

    const replacement = await prisma.reservation.create({
      data: {
        resourceId,
        userId: ownerId,
        startAt,
        endAt,
        checkInRequired: false,
      },
    });
    reservationIds.push(replacement.id);
    expect(replacement.status).toBe('CONFIRMED');
  });

  it('check-in y no-show concurrentes producen una sola transición y un evento', async () => {
    const resourceId = await createResource('race');
    const now = new Date();
    const created = await createReservation(
      resourceId,
      new Date(now.getTime() - 20 * 60_000),
      new Date(now.getTime() + 40 * 60_000),
    );

    await Promise.allSettled([
      reservations.transitionStatusWithEvent(
        created.id,
        [ReservationStatus.CONFIRMED],
        ReservationStatus.CHECKED_IN,
        {
          actorUserId: ownerId,
          actorType: ReservationEventActorType.USER,
          eventType: ReservationEventType.CHECKED_IN,
        },
      ),
      markNoShows.execute(now),
    ]);

    const final = await prisma.reservation.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(['CHECKED_IN', 'NO_SHOW']).toContain(final.status);
    const events = await prisma.reservationEvent.findMany({
      where: { reservationId: created.id },
    });
    expect(events).toHaveLength(1);
    expect(['CHECKED_IN', 'NO_SHOW']).toContain(events[0].eventType);
  });
});
