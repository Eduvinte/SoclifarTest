# TESTING.md — Estrategia de calidad

No buscamos cobertura completa: el esfuerzo se concentra donde está el riesgo (integridad de
datos, concurrencia, autorización, trazabilidad) y se declara explícitamente qué NO se probó.

## Qué se probó

### Backend — unit (55 tests, `npm test`)

Sin base de datos. Reglas puras y orquestación con puertos mockeados:

- `TimeRange`: solapamientos (parcial/total), **contiguos NO se solapan**, separados, rango inválido.
- `BusinessRulesPolicy` (en hora local de la sede): granularidad 15 min, anticipación exacta de
  15 min y su violación, duración 4h exactas vs 4h15, horario hábil (antes de 08:00, después de
  19:00, 19:00 exacto válido), fin de semana, cruce de medianoche, y **zona horaria por temporada
  (borde DST de Chile)**: abril UTC-4 y septiembre UTC-3 — una validación con offset fijo fallaría.
- `Reservation` (máquina de estados): cancelar por dueño/ajeno (403), reserva pasada (400),
  estado inválido (409), check-in por dueño dentro de la ventana, rechazo temprano/tardío/ajeno,
  liberar confirmada o con check-in y rechazar estados terminales.
- Use cases con ports mockeados: crear (evento CREATED con actor), reglas → 400, recurso
  inexistente → 404, inactivo → 400, solapamiento → 409, cancelar (ownership/404/evento),
  liberar (404/409/evento), procesamiento del corte de no-shows, register (duplicado → 409),
  login (credenciales → 401).

### Backend — e2e contra Postgres real (32 tests, `npm run test:e2e`)

Requiere `docker compose up -d db` y migraciones aplicadas. Cubre:

- **Operación**: `GET /health` es público y confirma conexión real a PostgreSQL.
- **Auth**: registro, duplicado 409, contraseña corta 400, login + cookie httpOnly, 401 con
  credenciales malas, `/auth/me`, 401 sin token/token inválido, **refresh con rotación** (el
  token viejo queda inservible), refresh sin cookie 401, logout revoca.
- **Flujo completo**: crear 201, ver en `/reservations/me`, solapamiento 409, **contiguas OK**,
  simultáneas en recursos DIFERENTES OK, **cancelada no bloquea el horario**, availability
  devuelve intervalos consistentes, usuario no cancela reserva ajena (403), no ve reservas
  ajenas, transición ilegal (cancelar cancelada) 409, fin de semana rechazado, admin libera y
  **el horario queda libre**, auditoría: cada transición registra `ReservationEvent` con actor,
  endpoint de auditoría visible para ADMIN y denegado a USER, filtro por tipo de evento, admin
  lista reservas por fecha de creación descendente, aplica filtros y consulta el dashboard.
  Admin crea, actualiza y desactiva recursos. Un recurso desactivado no admite reservas. USER sin
  rol admin → 403.
- **CONCURRENCIA (test crítico)**: 2 POST simultáneos (`Promise.all`) del mismo recurso/horario
  → exactamente **un 201 y un 409**. La garantía es la restricción EXCLUDE; el test fallaría si
  alguien la eliminara o si el mapeo `23P01 → 409` se rompiera.
- **Check-in/no-show**: otro usuario recibe 403, el dueño registra check-in, repetirlo devuelve
  409, `CHECKED_IN` sigue apareciendo como ocupado, el job genera `NO_SHOW` con actor `SYSTEM` y
  el intervalo vuelve a aceptar reservas. Una carrera directa check-in vs no-show termina con
  exactamente un estado y un evento.

Nota de aislamiento: los e2e **limpian las reservas de usuarios `@demo.cl`** al iniciar cada
suite (entorno demo). Documentado para no sorprender a quien use datos de prueba.

### Frontend

- `tsc --noEmit` (typecheck), ESLint y `next build` en verde.
- Páginas verificadas con HTTP 200 en dev server y CORS/cookie verificados entre :3000 y :4000.
- **Verificación manual** del flujo (login → disponibilidad → reserva → cancelación → admin) al
  levantar la app. La lógica de negocio en el frontend es solo UX; la autoridad es el backend.
- Disponibilidad verificada en vistas Día/Semana: navegación de fechas, selector de recurso,
  scroll interno 08:00–19:00, encabezados fijos y selección de slot → diálogo con hora correcta
  y duración mínima seleccionable de 15 minutos.
- En Mis reservas, la acción Cancelar se presenta solo en reservas futuras confirmadas; el
  check-in se habilita solo en su ventana y el historial conserva estados terminales sin ofrecer
  una transición que el backend rechazaría.
- En Administración → Auditoría, se verificó la tabla de eventos, los datos de actor y propietario,
  el orden más reciente primero, actor Sistema para automatizaciones y filtros para los cinco tipos.
- Selector de fecha verificado abierto sobre la grilla, incluyendo navegación entre meses; la
  capa flotante permanece por encima del encabezado sticky.
- En Chrome se comprobaron acceso, registro, disponibilidad, mis reservas y administración a
  2560 × 1440, 1920 × 1080 y 390 × 844 CSS px, con scroll horizontal contenido en la grilla o
  en las tablas de móvil. El aviso de confirmación conservó legibilidad con el navegador en
  tema oscuro y un contraste de 4,97:1 para el horario sobre el fondo blanco.

## Qué NO se probó (y por qué)

- **Tests automatizados del frontend** (Playwright/unidad de hooks/services): el riesgo del
  ejercicio está en backend; el tiempo se priorizó en e2e de API. Los servicios usan
  `http-client` (única capa con fetch), lo que los hace trivialmente mockeables después.
- **Carga/estrés** (800 usuarios, 20k reservas/mes): no aporta al flujo central; el cuello
  real (solapamiento) está protegido por índice GiST en DB.
- **Recuperación ante caídas / backups**: fuera de alcance del MVP; documentado como deuda.
- **Bordes de DST en e2e**: cubiertos en unit con fechas reales de cambio de hora de Chile;
  ejecutar lo mismo en e2e no añade garantía distinta.
- **Seguridad de auth en red real** (rate-limiting, HTTPS, robo de cookie): no implementados;
  documentado como deuda técnica en `DECISIONS.md`.

## Cómo correr

```bash
npm run db:generate && npm run db:up                     # cliente Prisma + Postgres
npm run db:migrate && npm run db:seed                    # esquema + datos demo
npm test                                                  # unit backend
npm run test:e2e                                          # e2e backend (Postgres real)
npm run typecheck && npm run lint && npm run build        # ambos proyectos
```

## Automatización en GitHub

`.github/workflows/ci.yml` reproduce la verificación en Ubuntu con Node 22 y un servicio
PostgreSQL 16 aislado: instala con `npm ci`, genera Prisma, aplica migraciones, carga fixtures,
ejecuta lint, tipos, unit, e2e y builds. Corre en pushes a `main`/`feature/**` y en pull requests a
`main`. Railway debe tener **Wait for CI** activado para que este workflow sea una puerta real de
despliegue y no solo una señal informativa.

## Decisiones de la estrategia

- El esfuerzo siguió la regla "poner pruebas donde existe riesgo": las reglas de negocio y la
  máquina de estados se testean puras (rápidas, sin DB); la concurrencia y autorización se
  testean contra la infraestructura real (Postgres), porque un mock no demostraría nada.
- No se desactivó ni ocultó ningún test para lograr verde: todos los comandos pasan tal cual.
