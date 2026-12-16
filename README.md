# Sistema de reservas Soclifar

Primera versión de un sistema de reservas de recursos compartidos (salas de reunión, equipos
audiovisuales, estacionamientos de visita) para una organización de ~800 personas.

Ejercicio técnico — MVP funcional con foco en integridad de datos, concurrencia, autorización
y trazabilidad. Ver [`DECISIONS.md`](./DECISIONS.md), [`AI-USAGE.md`](./AI-USAGE.md),
[`TESTING.md`](./TESTING.md) y [`DEPLOYMENT.md`](./DEPLOYMENT.md).

## Stack

| Pieza         | Tecnología                                                                          |
| ------------- | ----------------------------------------------------------------------------------- |
| Frontend      | Next.js 16 (App Router) + Tailwind CSS v4 + shadcn/ui, puerto **3000**              |
| Backend       | NestJS 11 (clean architecture), puerto **4000**                                     |
| Base de datos | PostgreSQL 16 (docker compose) + Prisma ORM                                         |
| Auth          | JWT real: access token (15 min) + refresh token rotatorio (7 días, cookie httpOnly) |

## Requisitos

- Node.js **>= 22** y npm. La aplicación funciona con Node 20, pero el SDK actual de
  infraestructura de Railway requiere Node 22 o superior.
- Docker con Docker Desktop corriendo (para PostgreSQL).

## Levantar el proyecto

```bash
# 1. Instalar dependencias (monorepo npm workspaces)
npm install

# 2. Configurar variables de entorno
cp backend/.env.example backend/.env          # edita JWT_SECRET (ej: openssl rand -hex 32)
cp frontend/.env.example frontend/.env.local  # NEXT_PUBLIC_API_URL (ya apunta a :4000)

# 3. Generar el cliente Prisma
npm run db:generate

# 4. Levantar PostgreSQL
npm run db:up

# 5. Aplicar migraciones y seed (usuarios demo + recursos)
npm run db:migrate
npm run db:seed

# 6. Levantar backend y frontend (2 terminales)
npm run dev:api
npm run dev:web
```

- Frontend: http://localhost:3000
- API: http://localhost:4000

### Usuarios demo (seed)

| Rol           | Email           | Contraseña  |
| ------------- | --------------- | ----------- |
| Administrador | `admin@demo.cl` | `Admin123!` |
| Usuario       | `user@demo.cl`  | `User123!`  |

También puedes registrarte desde la UI (`/registro`), el rol nuevo es `USER`.

## Flujo funcional

1. **Disponibilidad** (`/`): lista de recursos activos, vista diaria o semanal con slots de 15 min
   (08:00–19:00, hora de Santiago), selección de slot → modal de reserva.
2. **Mis reservas** (`/mis-reservas`): próximas e históricas, cancelar reservas futuras propias y
   hacer check-in desde 15 minutos antes hasta 15 minutos después del inicio.
3. **Administración** (`/admin`, solo rol ADMIN): gestionar recursos (crear/editar/activar-desactivar),
   ver las reservas de la más reciente a la más antigua por fecha de creación, filtrar por estado,
   liberar reservas y consultar el dashboard de utilización (horas
   confirmadas, % ocupación, top recursos y desglose por tipo). La pestaña Auditoría muestra quién
   creó, registró, canceló, liberó o marcó como no-show una reserva y cuándo ocurrió.

## Reglas de negocio

- Intervalos semiabiertos `[startAt, endAt)`: terminar a las 10:00 permite empezar a las 10:00.
- Almacenamiento UTC; validación de horario hábil en `America/Santiago` (lunes a viernes, 08:00–19:00).
- Granularidad y duración mínima 15 min · anticipación mínima 15 min · duración máxima 4 horas
  (medida en hora local).
- No se puede reservar en el pasado ni recursos inactivos.
- Estados: `CONFIRMED → CANCELLED` (dueño), `CONFIRMED → CHECKED_IN` (dueño dentro de la ventana),
  `CONFIRMED → NO_SHOW` (sistema) y `CONFIRMED|CHECKED_IN → RELEASED` (admin).
- Un proceso cada minuto marca no-show al vencer 15 minutos de tolerancia. `CONFIRMED` y
  `CHECKED_IN` bloquean; canceladas, liberadas y no-shows no bloquean disponibilidad.
- Cada transición inserta un `ReservationEvent` en la misma transacción. La auditoría es
  append-only por contrato de la aplicación; el MVP no lo refuerza con permisos o triggers en DB.

## No-solapamiento (regla crítica)

La base de datos es la última barrera: restricción `EXCLUDE` de PostgreSQL (`btree_gist`) que
impide que dos reservas bloqueantes (`CONFIRMED` o `CHECKED_IN`) del mismo recurso se solapen. Dos intentos concurrentes por
el mismo recurso/horario terminan en exactamente **un 201 y un 409** (verificado con test e2e).
Detalle completo en `DECISIONS.md`.

## Auth (JWT real)

- `POST /auth/register` · `POST /auth/login` · `POST /auth/refresh` (rotación) · `POST /auth/logout` · `GET /auth/me`.
- Access token: JWT Bearer de 15 min, en memoria del frontend (nunca en localStorage).
- Refresh token: opaco, cookie httpOnly (`SameSite=Lax` local; `SameSite=None; Secure` desplegado,
  `path=/auth`), 7 días, con **rotación**:
  cada refresh revoca el anterior; en DB se guarda solo el hash sha256.
- Contraseñas con bcrypt (cost 12), mínimo 8 caracteres. El guard carga el usuario real desde DB
  y el ownership siempre se valida desde el `sub` del JWT, nunca desde el body.
- Sin rate-limiting (deuda técnica documentada en `DECISIONS.md`).

## Contrato API

- `GET /resources` · `GET /resources/:id/availability?from&to`
- `POST /reservations` · `GET /reservations/me` · `POST /reservations/:id/cancel` · `POST /reservations/:id/check-in`
- `GET /admin/reservations?resourceId&status&from&to` · `POST /admin/reservations/:id/release`
- `GET /admin/reservations/events?eventType` (solo ADMIN, últimos 100 eventos)
- `GET /admin/resources` · `POST /admin/resources` · `PATCH /admin/resources/:id`
- `GET /admin/dashboard?from&to`

Códigos: 400 reglas/validación · 401 no autenticado · 403 rol/ownership · 404 no existe · 409 conflicto/estado/solapamiento.

## Tests

```bash
npm test              # backend: unit (55 tests) — reglas, TimeRange, transiciones, use cases
npm run test:e2e      # backend: e2e contra Postgres real (32 tests) — incluye CONCURRENCIA
npm run lint          # eslint backend + frontend
npm run typecheck     # TypeScript backend + frontend
npm run build         # build ambos proyectos
```

Los e2e requieren `npm run db:up` + migraciones aplicadas y limpian las reservas de usuarios
`@demo.cl` antes de correr. Estrategia completa en [`TESTING.md`](./TESTING.md).

## Despliegue y CI/CD

- **Vercel**: frontend Next.js, root directory `frontend`, producción desde `main`.
- **Railway**: API NestJS + PostgreSQL, migraciones antes de cada despliegue y health check
  público en `GET /health`.
- **GitHub Actions**: lint, typecheck, 55 unit, 32 e2e con PostgreSQL 16 y builds de ambas apps.
- Railway espera el resultado de CI antes del autodeploy; Vercel crea previews por rama.

La configuración, variables, sesión cross-site y pasos iniciales están detallados en
[`DEPLOYMENT.md`](./DEPLOYMENT.md). No se versionan tokens ni secretos.

## Estructura

```
backend/   NestJS — clean architecture por dominio (domain → application → infrastructure → presentation)
frontend/  Next.js — screaming architecture (features/) + capas Component → Hook → Service → http-client
AGENTS.md  Instrucciones y convenciones del proyecto (fuente de verdad de decisiones)
```

## Notas de seguridad (producción)

- `JWT_SECRET` debe ser un secreto fuerte y no commiteado (está en `.env`, ignorado por git).
- Falta por diseño: rate-limiting, lockout de intentos y refresh revocado en cascada. Vercel y
  Railway terminan TLS en el despliegue propuesto; HSTS y dominios propios quedan como hardening.
  Ver "Deuda técnica" en `DECISIONS.md`.
