# AGENTS.md — Sistema de reservas Soclifar

Instrucciones de trabajo para Codex y convenciones del proyecto.
Este archivo es la fuente de verdad de las decisiones conversadas y aprobadas.

## 1. Contexto del ejercicio

Ejercicio técnico: primera versión de un sistema de reservas de recursos compartidos
(salas de reunión, equipos audiovisuales, estacionamientos de visita) para ~800 personas.

Entregables obligatorios:
- Repositorio con código e instrucciones para levantarlo (`README.md`).
- `DECISIONS.md` — modelo de datos, no-solapamiento, concurrencia, opcionales descartados, escala, deuda técnica.
- `AI-USAGE.md` — uso real de IA (honesto, sin afirmaciones inventadas).
- `TESTING.md` — estrategia de calidad: qué se probó, qué no y por qué.

## 2. Stack

- Monorepo npm workspaces: `backend/` (NestJS, puerto 4000) y `frontend/` (Next.js, puerto 3000).
- PostgreSQL 16 (docker compose), Prisma ORM.
- Auth: JWT real (ver sección 8).
- Node >= 22 (requerido por el SDK actual de Railway IaC).
- Deploy: Vercel (frontend) + Railway (API/PostgreSQL), CI en GitHub Actions.

## 3. Arquitectura backend — Clean architecture

Por dominio, 4 capas con dependencia hacia adentro:
`presentation → application → domain ← infrastructure`

```
modules/<dominio>/
├── domain/            # entidades, value objects, políticas de negocio, interfaces de repositorio, errores de dominio
├── application/       # use cases + ports (interfaces que la infra implementa) + DTOs de entrada
├── infrastructure/    # implementaciones concretas: Prisma, bcrypt, JWT, mappers
├── presentation/      # controllers HTTP + DTOs con class-validator
└── <dominio>.module.ts  # binding puerto → implementación (useClass)
```

Reglas:
- `domain/` no importa de ninguna otra capa ni de frameworks.
- Prisma NO se filtra a application: usar ports (repositorios, `PasswordHasher`, `TokenService`).
- Mappers Prisma ↔ entidades solo en `infrastructure/persistence/`.
- Errores de dominio (`shared/domain/errors.ts`) → filtro global → códigos HTTP (400/403/404/409).
- Clean architecture aplicada con criterio: puertos solo donde aportan (repos, hasher, token).
  La transacción "reserva + evento de auditoría" vive DENTRO del repositorio (métodos atómicos
  `createWithEvent` / `updateStatusWithEvent`), sin port `TransactionManager` transversal:
  mismo invariante, menos abstracción (documentado en DECISIONS.md).
  Nada de event bus, CQRS ni abstracciones especulativas.
- Los puertos son interfaces: en NestJS se inyectan con `@Inject(TOKEN)` (los tipos se borran
  en runtime).
- Dependencia cruzada `resources ↔ reservations` resuelta con `forwardRef` (documentado).

Módulos: `auth`, `resources`, `reservations`, `dashboard`.

## 4. Arquitectura frontend — Screaming + capas de responsabilidad

```
frontend/src/
├── app/               # SOLO routing/composición (páginas de ~5 líneas que importan de features)
├── features/<dominio>/ # auth, availability, reservations, admin
│   ├── components/    # renderizan props y comunican acciones (cero lógica de negocio)
│   ├── hooks/         # estado UI (data/loading/error), ejecutan acciones llamando a services
│   ├── services/      # operaciones de API tipadas + parámetros; usan http-client
│   └── types.ts
└── shared/
    ├── ui/            # primitivos (shadcn/ui + custom)
    ├── infra/         # http-client.ts, token-store.ts
    ├── lib/           # utils (cn), dates, constants
    ├── types/         # entidades compartidas de la API
    └── design-system/ # documentación de tokens
```

Flujo unidireccional: `Component → Hook → Service → http-client → API` (y de vuelta invertido).
Nunca se salta una capa:

| Capa | Responsabilidad | Prohibido |
|---|---|---|
| Component | Renderiza props, comunica acciones del hook | Importar services/http-client, fetch |
| Hook | Estado UI, ejecuta acción vía service | Conocer fetch/headers/cookies |
| Service | Operaciones API tipadas, DTOs, usa http-client | Estado UI, fetch directo |
| http-client | ÚNICA capa que toca fetch, cookies, headers, JSON, errores HTTP; retry con refresh ante 401 | Lógica de dominio |

- Excepción de composición: una feature PUEDE importar COMPONENTES de otra feature para componer
  páginas (ej. availability usa `ReservationFormDialog` de reservations). La lógica (hooks/services)
  permanece siempre dentro de su feature de origen.

## 5. Regla de componentes reutilizables (CRÍTICA)

1. Antes de crear cualquier componente: verificar si ya existe uno equivalente en `shared/ui/` o en los features.
2. Si existe: reutilizar o extender (props/variantes). NUNCA duplicar.
3. Si se necesita un componente nuevo: PREGUNTAR al usuario antes de crearlo.
4. Primitivos genéricos solo en `shared/ui/`; componentes específicos de dominio, en su feature.

Componentes custom ya aprobados en `shared/ui/`: `EmptyState`, `ReservationStatusBadge`.

## 6. Design system

- Tailwind CSS v4 + shadcn/ui como base de componentes.
- Tokens (ver `frontend/src/app/globals.css`):

| Categoría | Decisión |
|---|---|
| Typography | Inter (next/font) |
| Spacing | Escala 4px (default Tailwind) |
| Border radius | 8px (default), 12px (cards/modales) |
| Shadows | Suaves y discretas |
| Buttons | primary (default), secondary, ghost, danger (destructive) |
| Inputs | Consistentes, con focus (ring primary) y error (aria-invalid + mensaje) |
| Cards | Fondo blanco, borde sutil |
| Badges | Estados de reserva |
| Tables | Administración de recursos/reservas |
| Calendar | Vista diaria (default) y semanal (7 columnas), slots de 15 min |
| Modal | Crear y cancelar reservas (Dialog shadcn) |
| Toast | sonner para feedback de acciones |

Reglas:
- NINGÚN componente usa colores/radios hardcodeados: siempre `var(--...)` / tokens del tema.
- Solo tema light en el MVP (dark mode descartado).
- Accesibilidad básica: focus-visible, aria-live en Alert/Spinner, contraste AA.
- Componentes shadcn instalados: button, input, select, card, alert, badge, dialog, label,
  table, skeleton, spinner, sonner, calendar.
- Nota de stack: la versión actual de shadcn usa `@base-ui/react` y el paquete `cn`
  (no radix/clsx+tailwind-merge). Los primitivos viven en `shared/ui/` y `components.json`
  tiene los aliases apuntando ahí.
- ESLint: deshabilitadas `react-hooks/set-state-in-effect` y `react-hooks/purity` (chocan con
  fetch-on-mount y reloj del cliente); documentado en `eslint.config.mjs` y `DECISIONS.md`.
- Next 16 bloquea `Date.now()` en prerender de client components: la lectura del reloj va en
  efectos de montaje, nunca en inicializadores de estado ni durante el render.

## 7. Reglas de negocio

- Intervalos semiabiertos `[startAt, endAt)`: fin a las 10:00 permite inicio a las 10:00.
- Almacenamiento UTC (`timestamptz`); validación de horario hábil en zona `America/Santiago`.
- Granularidad: 15 minutos (startAt/endAt deben caer en slot de 15 min en hora local).
- Anticipación mínima: 15 minutos.
- Duración máxima: 4 horas (medida en hora local, no UTC — ojo DST).
- Horario hábil: lunes a viernes, 08:00–19:00 (ambos extremos dentro; sin cruce de medianoche).
- No reservar en el pasado ni recursos inactivos.
- Estados: `CONFIRMED → CANCELLED` (dueño, solo futuras), `CONFIRMED → CHECKED_IN` (dueño,
  ventana -15/+15 min), `CONFIRMED → NO_SHOW` (sistema) y `CONFIRMED|CHECKED_IN → RELEASED`
  (admin). Transición inválida → 409.
- `CONFIRMED` y `CHECKED_IN` bloquean; `CANCELLED`, `RELEASED` y `NO_SHOW` no bloquean.
- `CHECK_IN_ENABLED` decide si reservas nuevas requieren check-in. Las anteriores conservan
  `check_in_required=false` para no aplicar la política retroactivamente.
- Auditoría append-only desde la aplicación: cada transición inserta `ReservationEvent` en la
  MISMA transacción. El MVP no impide `UPDATE`/`DELETE` directos a la tabla a nivel de DB.

## 8. Auth JWT (real)

- `POST /auth/register` (rol USER), `POST /auth/login`, `POST /auth/refresh` (rotación),
  `POST /auth/logout` (revoca), `GET /auth/me`.
- Access token: JWT Bearer, 15 min, en memoria del frontend.
- Refresh token: opaco (random), cookie httpOnly (`SameSite=Lax` en local;
  `SameSite=None; Secure` en producción, `path=/auth`), 7 días,
  con ROTACIÓN: cada refresh revoca el anterior y emite un par nuevo.
  En DB se guarda SOLO el hash sha256 (`RefreshToken`).
- bcrypt (bcryptjs) cost 12; contraseña mínima 8 caracteres.
- `JWT_SECRET` en `.env` (nunca commiteado). `.env.example` documenta las variables.
- CORS: `credentials: true`, lista exacta `CORS_ORIGINS` separada por comas; nunca wildcard.
- Ownership SIEMPRE desde el `sub` del JWT (nunca del body); el guard carga el usuario real de DB.
- Frontend: http-client ante 401 intenta refresh silencioso y reintenta UNA vez; si falla,
  `UnauthorizedError` → AuthProvider cierra sesión → `/login`.
- Sin rate-limiting (deuda técnica documentada).

## 9. Contrato API

- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- `GET /resources` — recursos activos
- `GET /resources/:id/availability?from&to` — intervalos ocupados en el rango
- `POST /reservations` — crear reserva (201; 409 solapamiento; 400 reglas)
- `GET /reservations/me` — reservas propias (próximas + históricas)
- `POST /reservations/:id/cancel` — dueño cancela reserva futura
- `POST /reservations/:id/check-in` — dueño registra uso dentro de la ventana
- `GET /admin/reservations?resourceId&status&from&to` — vista administrativa
- `GET /admin/reservations/events?eventType` — auditoría de reservas (solo ADMIN, últimos 100 eventos)
- `POST /admin/reservations/:id/release` — admin libera
- `GET /admin/resources` — todos (incluye inactivos) · `POST /admin/resources` · `PATCH /admin/resources/:id`
- `GET /admin/dashboard?from&to` — utilización (horas confirmadas, % ocupación vs horario hábil, top recursos)

Códigos: 400 validación/reglas · 401 no autenticado · 403 rol/ownership · 404 no existe · 409 conflicto/estado.

## 10. No-solapamiento (regla crítica)

- Protección en DB: restricción `EXCLUDE` (Postgres, extensión `btree_gist`) en migración SQL manual:

```sql
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist ("resource_id" WITH =, tstzrange("start_at", "end_at") WITH &&)
  WHERE ("status" IN ('CONFIRMED', 'CHECKED_IN'));
```

- La app además verifica solapamiento en la transacción y mapea errores `23P01` → `OverlapConflictError` → HTTP 409.
- NUNCA confiar en una consulta previa seguida de INSERT sin protección (condición de carrera).
- Dos intentos concurrentes por el mismo recurso/horario: exactamente uno tiene éxito; el otro recibe 409.
- Migración manual creada con `prisma migrate dev --create-only`; verificar que Prisma no la elimine.

## 11. Testing

- Backend (Jest):
  - Unit: `TimeRange` (overlaps, contiguos), `BusinessRulesPolicy` (granularidad, anticipación,
    duración, horario hábil, borde DST de Chile), use cases con ports mockeados (ownership, estados).
  - e2e (Postgres real vía docker): auth 401/403, flujo completo, solapamiento 409, contiguas OK,
    cancelada no bloquea, ownership, transición ilegal, CONCURRENCIA (2 POST simultáneos → 1×201 + 1×409),
    check-in/no-show y su carrera atómica, auditoría (eventos correctos con actor USER/SYSTEM).
- Frontend: build/lint/typecheck + verificación manual. Tests de http-client/services solo si sobra tiempo.
- e2e requiere `docker compose up -d db` y migraciones aplicadas (documentado en README/TESTING).

## 12. Convenciones

- Idioma: código e identificadores en inglés; UI en español; documentación en español.
- Nombres de tablas/columnas en snake_case (`@@map`/`@map` en Prisma).
- Commits pequeños; NO hacer commit ni push sin autorización explícita del usuario.
- Ejecutar lint/typecheck/build/tests de ambos proyectos antes de cerrar; reportar exactamente qué pasó.
- No ocultar errores ni desactivar tests para un build verde.

## 13. Workflow del agente

1. Pasos pequeños y verificables; no inventar requisitos: ante ambigüedad, supuesto conservador documentado en `DECISIONS.md`.
2. Integridad de datos, concurrencia, autorización y trazabilidad son prioridad.
3. No confiar en validaciones del frontend para seguridad o reglas de negocio.
4. Mantener `README.md`, `DECISIONS.md`, `AI-USAGE.md`, `TESTING.md` y este archivo actualizados.
5. Antes de terminar: revisar diff, secretos, código muerto, TODOs y errores de autorización.
