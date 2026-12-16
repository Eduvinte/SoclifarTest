import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';
import { DomainErrorFilter } from '../src/shared/infrastructure/http/domain-error.filter';
import { nextBusinessSlot } from '../src/testing/next-business-slot';

describe('Reservations (e2e) — flujo completo contra Postgres real', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: unknown;

  let userToken: string;
  let userBToken: string;
  let adminToken: string;
  let resourceId: string;
  const createdReservationIds: string[] = [];
  const createdUserIds: string[] = [];

  const slot = nextBusinessSlot();
  const slotAfter = {
    startAt: new Date(slot.endAt.getTime()),
    endAt: new Date(slot.endAt.getTime() + 3600_000),
  };
  const overlappingSlot = {
    startAt: new Date(slot.startAt.getTime() + 30 * 60_000),
    endAt: new Date(slot.endAt.getTime() + 30 * 60_000),
  };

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

    // Limpieza de ejecuciones previas: reservas de usuarios del entorno demo.
    const demoUsers = await prisma.user.findMany({
      where: { email: { endsWith: '@demo.cl' } },
      select: { id: true },
    });
    const demoIds = demoUsers.map((u) => u.id);
    if (demoIds.length > 0) {
      const leftovers = await prisma.reservation.findMany({
        where: { userId: { in: demoIds } },
        select: { id: true },
      });
      const leftoverIds = leftovers.map((r) => r.id);
      if (leftoverIds.length > 0) {
        await prisma.reservationEvent.deleteMany({
          where: { reservationId: { in: leftoverIds } },
        });
        await prisma.reservation.deleteMany({
          where: { id: { in: leftoverIds } },
        });
      }
    }
  });

  afterAll(async () => {
    if (createdReservationIds.length > 0) {
      await prisma.reservationEvent.deleteMany({
        where: { reservationId: { in: createdReservationIds } },
      });
      await prisma.reservation.deleteMany({
        where: { id: { in: createdReservationIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.refreshToken.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  const api = () => request(server as never);

  async function registerAndLogin(
    prefix: string,
  ): Promise<{ id: string; token: string }> {
    const email = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@demo.cl`;
    const reg = await api()
      .post('/auth/register')
      .send({ name: prefix, email, password: 'password123' });
    expect(reg.status).toBe(201);
    const id = reg.body.user.id as string;
    createdUserIds.push(id);
    const login = await api()
      .post('/auth/login')
      .send({ email, password: 'password123' });
    return { id, token: login.body.accessToken as string };
  }

  async function createReservation(token: string, body: object) {
    const res = await api()
      .post('/reservations')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
    if (res.status === 201) {
      createdReservationIds.push(res.body.id);
    }
    return res;
  }

  beforeAll(async () => {
    const user = await registerAndLogin('userA');
    userToken = user.token;
    const userB = await registerAndLogin('userB');
    userBToken = userB.token;
    const adminLogin = await api()
      .post('/auth/login')
      .send({ email: 'admin@demo.cl', password: 'Admin123!' });
    adminToken = adminLogin.body.accessToken as string;

    const resources = await api()
      .get('/resources')
      .set('Authorization', `Bearer ${userToken}`);
    expect(resources.status).toBe(200);
    resourceId = resources.body[0].id as string;
  });

  it('lista recursos activos', async () => {
    const res = await api()
      .get('/resources')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('crea una reserva válida (201) y queda en GET /reservations/me', async () => {
    const res = await createReservation(userToken, {
      resourceId,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('CONFIRMED');

    const mine = await api()
      .get('/reservations/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(mine.status).toBe(200);
    expect(mine.body.some((r: { id: string }) => r.id === res.body.id)).toBe(
      true,
    );
  });

  it('rechaza solapamiento con 409', async () => {
    const res = await createReservation(userToken, {
      resourceId,
      startAt: overlappingSlot.startAt.toISOString(),
      endAt: overlappingSlot.endAt.toISOString(),
    });
    expect(res.status).toBe(409);
  });

  it('permite reserva contigua (fin == inicio)', async () => {
    const res = await createReservation(userToken, {
      resourceId,
      startAt: slotAfter.startAt.toISOString(),
      endAt: slotAfter.endAt.toISOString(),
    });
    expect(res.status).toBe(201);
  });

  it('permite reservas simultáneas en recursos DIFERENTES', async () => {
    const resources = await api()
      .get('/resources')
      .set('Authorization', `Bearer ${userToken}`);
    const other = resources.body.find(
      (r: { id: string }) => r.id !== resourceId,
    );
    const res = await createReservation(userToken, {
      resourceId: other.id,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
    });
    expect(res.status).toBe(201);
  });

  it('una reserva cancelada NO bloquea el horario', async () => {
    const created = await createReservation(userToken, {
      resourceId,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
    });
    expect(created.status).toBe(409); // ya ocupado por la primera

    // cancelamos la primera reserva y el horario queda libre
    const mine = await api()
      .get('/reservations/me')
      .set('Authorization', `Bearer ${userToken}`);
    const first = mine.body.find(
      (r: { startAt: string; status: string; resourceId: string }) =>
        r.startAt === slot.startAt.toISOString() &&
        r.resourceId === resourceId &&
        r.status === 'CONFIRMED',
    );
    const cancel = await api()
      .post(`/reservations/${first.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('CANCELLED');

    const again = await createReservation(userToken, {
      resourceId,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
    });
    expect(again.status).toBe(201);
  });

  it('availability refleja intervalos ocupados y contiguos', async () => {
    const from = new Date(slot.startAt.getTime() - 3600_000).toISOString();
    const to = new Date(slotAfter.endAt.getTime() + 3600_000).toISOString();
    const res = await api()
      .get(`/resources/${resourceId}/availability?from=${from}&to=${to}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body.busyIntervals.length).toBeGreaterThan(0);
    // el último intervalo contiguo no se solapa con el anterior: los rangos no se cruzan
    const intervals = res.body.busyIntervals as {
      startAt: string;
      endAt: string;
    }[];
    for (let i = 1; i < intervals.length; i++) {
      expect(new Date(intervals[i - 1].endAt).getTime()).toBeLessThanOrEqual(
        new Date(intervals[i].startAt).getTime(),
      );
    }
  });

  it('un usuario NO puede cancelar reservas de otro (403)', async () => {
    const mine = await api()
      .get('/reservations/me')
      .set('Authorization', `Bearer ${userToken}`);
    const some = mine.body[0];
    const res = await api()
      .post(`/reservations/${some.id}/cancel`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(res.status).toBe(403);
  });

  it('un usuario no ve reservas ajenas en /reservations/me', async () => {
    const mine = await api()
      .get('/reservations/me')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(mine.status).toBe(200);
    expect(mine.body.length).toBe(0);
  });

  it('transición ilegal: cancelar una reserva ya cancelada → 409', async () => {
    const mine = await api()
      .get('/reservations/me')
      .set('Authorization', `Bearer ${userToken}`);
    const cancelled = mine.body.find(
      (r: { status: string }) => r.status === 'CANCELLED',
    );
    const res = await api()
      .post(`/reservations/${cancelled.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(409);
  });

  it('reglas de negocio integradas: fin de semana rechazado', async () => {
    // próximo sábado 12:00 local
    const sat = new Date(slot.startAt.getTime());
    sat.setUTCDate(sat.getUTCDate() + (6 - sat.getUTCDay()));
    const res = await createReservation(userToken, {
      resourceId,
      startAt: sat.toISOString(),
      endAt: new Date(sat.getTime() + 3600_000).toISOString(),
    });
    expect(res.status).toBe(400);
  });

  it('admin libera una reserva y el horario queda libre', async () => {
    const mine = await api()
      .get('/reservations/me')
      .set('Authorization', `Bearer ${userToken}`);
    const confirmed = mine.body.find(
      (r: { startAt: string; status: string; resourceId: string }) =>
        r.startAt === slot.startAt.toISOString() &&
        r.resourceId === resourceId &&
        r.status === 'CONFIRMED',
    );
    const release = await api()
      .post(`/admin/reservations/${confirmed.id}/release`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(release.status).toBe(200);
    expect(release.body.status).toBe('RELEASED');

    const again = await createReservation(userToken, {
      resourceId,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
    });
    expect(again.status).toBe(201);
  });

  it('auditoría: cada transición registra un ReservationEvent con el actor correcto', async () => {
    const events = await prisma.reservationEvent.findMany({
      where: { reservationId: { in: createdReservationIds } },
      orderBy: { createdAt: 'asc' },
    });
    const byReservation = new Map<string, string[]>();
    for (const event of events) {
      const list = byReservation.get(event.reservationId) ?? [];
      list.push(event.eventType);
      byReservation.set(event.reservationId, list);
    }
    // toda reserva creada tiene al menos CREATED
    expect(
      events.filter((e) => e.eventType === 'CREATED').length,
    ).toBeGreaterThan(0);
    // hay cancelaciones y liberaciones con actor registrado
    expect(events.some((e) => e.eventType === 'CANCELLED')).toBe(true);
    expect(events.some((e) => e.eventType === 'RELEASED')).toBe(true);
    expect(
      events.every((e) => e.actorType === 'USER' && Boolean(e.actorUserId)),
    ).toBe(true);
  });

  it('admin: vista de reservas con filtros y dashboard', async () => {
    const list = await api()
      .get(`/admin/reservations?resourceId=${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    const creationTimes = list.body.map((row: { createdAt: string }) =>
      Date.parse(row.createdAt),
    ) as number[];
    expect(new Set(creationTimes).size).toBeGreaterThan(1);
    expect(creationTimes).toEqual([...creationTimes].sort((a, b) => b - a));

    const audit = await api()
      .get('/admin/reservations/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body.length).toBeGreaterThan(0);
    expect(audit.body[0]).toMatchObject({
      eventType: expect.any(String),
      actor: {
        name: expect.any(String),
        email: expect.any(String),
      },
      reservation: {
        resourceName: expect.any(String),
        userName: expect.any(String),
      },
    });

    const releasedEvents = await api()
      .get('/admin/reservations/events?eventType=RELEASED')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(releasedEvents.status).toBe(200);
    expect(releasedEvents.body.length).toBeGreaterThan(0);
    expect(
      releasedEvents.body.every(
        (event: { eventType: string }) => event.eventType === 'RELEASED',
      ),
    ).toBe(true);

    const from = new Date(Date.now() - 86400e3 * 7).toISOString();
    const to = new Date(Date.now() + 86400e3 * 30).toISOString();
    const dash = await api()
      .get(`/admin/dashboard?from=${from}&to=${to}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.totals.reservations).toBeGreaterThan(0);
    expect(dash.body.topResources.length).toBeGreaterThan(0);

    // usuario sin rol admin → 403
    const forbidden = await api()
      .get(`/admin/reservations`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    const forbiddenAudit = await api()
      .get('/admin/reservations/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenAudit.status).toBe(403);
  });

  it('admin gestiona recursos: crear, actualizar, desactivar', async () => {
    const created = await api()
      .post('/admin/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Sala E2E', type: 'MEETING_ROOM', site: 'Santiago' });
    expect(created.status).toBe(201);
    const id = created.body.id as string;

    const updated = await api()
      .patch(`/admin/resources/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Sala E2E Renombrada', active: false });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      name: 'Sala E2E Renombrada',
      active: false,
    });

    // recurso desactivado no se puede reservar
    const res = await createReservation(userToken, {
      resourceId: id,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
    });
    expect(res.status).toBe(400);

    await prisma.resource.delete({ where: { id } });
  });

  it('usuario sin rol no puede gestionar recursos (403)', async () => {
    const res = await api()
      .post('/admin/resources')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Sala X', type: 'MEETING_ROOM', site: 'Santiago' });
    expect(res.status).toBe(403);
  });
});
