import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';
import { DomainErrorFilter } from '../src/shared/infrastructure/http/domain-error.filter';
import { nextBusinessSlot } from '../src/testing/next-business-slot';

/**
 * Prueba CRÍTICA de concurrencia: dos POST simultáneos por el mismo recurso
 * y horario deben terminar con EXACTAMENTE un 201 y un 409.
 * La garantía la da la restricción EXCLUDE de PostgreSQL (btree_gist),
 * no la verificación previa de la app.
 */
describe('Concurrency (e2e) — dos reservas simultáneas del mismo recurso/horario', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: unknown;

  let tokenA: string;
  let tokenB: string;
  let resourceId: string;
  const createdReservationIds: string[] = [];
  const createdUserIds: string[] = [];

  // Slot distinto al del suite de reservas (lunes 11:00-12:00 local)
  // para que ambos suites puedan correr en cualquier orden.
  const base = nextBusinessSlot();
  const slot = {
    startAt: new Date(base.startAt.getTime() + 2 * 3600_000),
    endAt: new Date(base.endAt.getTime() + 2 * 3600_000),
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

  async function registerAndLogin(prefix: string): Promise<string> {
    const email = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@demo.cl`;
    const reg = await api()
      .post('/auth/register')
      .send({ name: prefix, email, password: 'password123' });
    createdUserIds.push(reg.body.user.id);
    const login = await api()
      .post('/auth/login')
      .send({ email, password: 'password123' });
    return login.body.accessToken as string;
  }

  it('solo UNA de las dos solicitudes simultáneas tiene éxito', async () => {
    tokenA = await registerAndLogin('concA');
    tokenB = await registerAndLogin('concB');
    const resources = await api()
      .get('/resources')
      .set('Authorization', `Bearer ${tokenA}`);
    resourceId = resources.body[0].id as string;

    const body = {
      resourceId,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
    };

    const attempt = () =>
      api()
        .post('/reservations')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(body);
    const attempt2 = () =>
      api()
        .post('/reservations')
        .set('Authorization', `Bearer ${tokenB}`)
        .send(body);

    const [res1, res2] = await Promise.all([attempt(), attempt2()]);
    createdReservationIds.push(
      ...[res1.body?.id, res2.body?.id].filter(Boolean),
    );

    const statuses = [res1.status, res2.status].sort((a, b) => b - a);
    expect(statuses).toEqual([409, 201]);
    expect(
      [res1.body?.message, res2.body?.message].filter(Boolean).join(' '),
    ).toMatch(/horario|reservado/);
  });
});
