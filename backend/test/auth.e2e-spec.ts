import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DomainErrorFilter } from '../src/shared/infrastructure/http/domain-error.filter';

describe('Auth (e2e) — JWT real con refresh rotatorio', () => {
  let app: INestApplication;
  let server: unknown;

  const email = `e2e-auth-${Date.now()}@demo.cl`;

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
  });

  afterAll(async () => {
    await app.close();
  });

  const api = () => request(server as never);

  it('expone un health check público con conexión a PostgreSQL', async () => {
    const res = await api().get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  describe('registro y login', () => {
    it('registra un usuario y devuelve datos sin hash', async () => {
      const res = await api().post('/auth/register').send({
        name: 'E2E User',
        email,
        password: 'password123',
      });
      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({ email, name: 'E2E User' });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rechaza email duplicado con 409', async () => {
      const res = await api().post('/auth/register').send({
        name: 'Otro',
        email,
        password: 'password123',
      });
      expect(res.status).toBe(409);
    });

    it('rechaza contraseña corta con 400', async () => {
      const res = await api()
        .post('/auth/register')
        .send({
          name: 'X',
          email: `corta-${Date.now()}@demo.cl`,
          password: '123',
        });
      expect(res.status).toBe(400);
    });

    it('login correcto devuelve accessToken y setea cookie httpOnly', async () => {
      const res = await api()
        .post('/auth/login')
        .send({ email, password: 'password123' });
      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeTruthy();
      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toMatch(/refresh_token=/);
      expect(cookies[0]).toMatch(/HttpOnly/);
    });

    it('login con contraseña incorrecta → 401', async () => {
      const res = await api()
        .post('/auth/login')
        .send({ email, password: 'wrongpass' });
      expect(res.status).toBe(401);
    });
  });

  describe('sesión y protección', () => {
    let cookie: string;

    beforeAll(async () => {
      const res = await api()
        .post('/auth/login')
        .send({ email, password: 'password123' });
      cookie = (res.headers['set-cookie'] as unknown as string[])[0];
    });

    it('GET /auth/me con token válido devuelve el usuario', async () => {
      const login = await api()
        .post('/auth/login')
        .send({ email, password: 'password123' });
      const token = login.body.accessToken as string;
      const res = await api()
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(email);
    });

    it('ruta protegida sin token → 401', async () => {
      const res = await api().get('/reservations/me');
      expect(res.status).toBe(401);
    });

    it('token inválido → 401', async () => {
      const res = await api()
        .get('/reservations/me')
        .set('Authorization', 'Bearer token-falso');
      expect(res.status).toBe(401);
    });

    it('refresh rota el token: el viejo queda revocado y emite par nuevo', async () => {
      const first = await api().post('/auth/refresh').set('Cookie', cookie);
      expect(first.status).toBe(200);
      expect(first.body.accessToken).toBeTruthy();
      const newCookie = (first.headers['set-cookie'] as unknown as string[])[0];
      expect(newCookie).toBeTruthy();
      expect(newCookie).not.toBe(cookie);

      // el refresh ANTERIOR ya no sirve (rotación)
      const reuse = await api().post('/auth/refresh').set('Cookie', cookie);
      expect(reuse.status).toBe(401);
    });

    it('refresh sin cookie → 401', async () => {
      const res = await api().post('/auth/refresh');
      expect(res.status).toBe(401);
    });

    it('logout revoca el refresh y limpia la cookie', async () => {
      const login = await api()
        .post('/auth/login')
        .send({ email, password: 'password123' });
      const logoutCookie = (
        login.headers['set-cookie'] as unknown as string[]
      )[0];
      const res = await api().post('/auth/logout').set('Cookie', logoutCookie);
      expect(res.status).toBe(200);
      const refresh = await api()
        .post('/auth/refresh')
        .set('Cookie', logoutCookie);
      expect(refresh.status).toBe(401);
    });
  });
});
