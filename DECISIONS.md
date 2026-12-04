# DECISIONS.md — Decisiones de diseño y supuestos

Ejercicio técnico Soclifar. Documenta qué se decidió, por qué, qué quedó fuera y qué deuda
técnica se asumió conscientemente.

## 1. Modelo de datos y por qué

Tablas (snake_case vía `@@map` de Prisma):

- **users**: `id`, `name`, `email` (único), `password_hash`, `role` (USER/ADMIN), `created_at`.
- **resources**: `id`, `name`, `type` (MEETING_ROOM / AV_EQUIPMENT / VISITOR_PARKING), `site`,
  `description`, `active`, timestamps. Sin borrado físico: los recursos se **desactivan**.
- **reservations**: `id`, `resource_id`, `user_id`, `start_at`, `end_at` (`timestamptz`),
  `status` (CONFIRMED / CANCELLED / RELEASED), timestamps.
- **reservation_events** (auditoría append-only): `id`, `reservation_id`, `actor_user_id`,
  `event_type` (CREATED / CANCELLED / RELEASED), `details` (JSON), `created_at`.
- **refresh_tokens**: `id`, `user_id`, `token_hash` (sha256, único), `expires_at`, `revoked_at`.

**Por qué:**
- Una reserva es siempre sobre UN recurso (no "N recursos a la vez"): mantiene la regla de
  solapamiento trivial y el modelo minimal.
- Auditoría como tabla separada append-only (no solo `updatedAt`): permite reconstruir qué pasó,
  quién lo hizo y cuándo, incluso si la reserva cambia de estado varias veces.
- `RefreshToken` guarda solo el hash: si la DB se filtra, no se roban sesiones utilizables.
- Índices en `(resource_id, start_at, end_at)`, `(user_id, start_at)` y `status` cubren las
  consultas del MVP (disponibilidad, mis reservas, filtros admin).

Supuestos registrados: granularidad **15 minutos**, anticipación mínima **15 min**, duración
máxima **4 horas**, horario hábil **lunes a viernes 08:00–19:00 en America/Santiago**, una sede
única (`site` existe pero multi-sede quedó fuera del alcance). Los valores no estaban en el
enunciado; se eligieron conservadores y consistentes con un día laboral típico.

## 2. Cómo se resolvió el no-solapamiento

**La garantía vive en PostgreSQL, no en la aplicación.**

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist (
    "resource_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  )
  WHERE ("status" = 'CONFIRMED');
```

- Restricción `EXCLUDE` (extensión `btree_gist`) con índice GiST: rechaza a nivel de DB cualquier
  par de filas CONFIRMED del mismo recurso cuyos intervalos semiabiertos se solapen.
- `WHERE status = 'CONFIRMED'` (índice parcial): canceladas y liberadas **no bloquean**.
- La app **además** verifica solapamiento en el caso de uso (para dar un 409 claro antes de
  insertar), pero esa verificación NO es la garantía: dos peticiones simultáneas pueden pasarla
  a la vez. Si la carrera ocurre, el INSERT de la segunda viola el EXCLUDE (SQLSTATE `23P01`)
  y la infra lo convierte en `OverlapConflictError` → **HTTP 409**.
- La migración es SQL manual (`prisma migrate dev --create-only`); Prisma la conserva en el
  historial de migraciones (el shadow DB se genera desde las migraciones, así que no hay drift).
- `updateStatusWithEvent` usa `updateMany WHERE status='CONFIRMED'` para que las transiciones de
  estado sean atómicas (una cancelación y una liberación concurrentes no pueden ambas ganar).

### Qué pasa si dos personas reservan el mismo recurso al mismo tiempo

Ambas leen disponibilidad (ambas ven "libre") y ambas hacen POST. La primera INSERT
compromete; la segunda viola el EXCLUDE y recibe 409 con "El recurso ya está reservado en ese
horario". **Nunca dos éxitos.** Verificado con un test e2e que dispara 2 POST simultáneos
(`Promise.all`) contra Postgres real: exactamente un 201 y un 409.

## 3. Alcance opcional elegido y descartado

**Elegido (1 de 2 permitidos): Dashboard de utilización.**
- `GET /admin/dashboard?from&to`: reservas confirmadas, horas reservadas, % ocupación vs horario
  hábil por recurso, top recursos y desglose por tipo.
- Refuerza el problema del enunciado ("nadie sabe qué tan ocupados están los espacios") y
  demuestra una consulta agregada real, con riesgo bajo (solo lectura).

**Descartados, con criterio:**
- *Búsqueda y filtros*: el catálogo del MVP es pequeño (filtro por tipo/sede en cliente es
  suficiente); es cosmético frente al flujo central.
- *Capacidad y atributos*: agregaría validaciones (aforo vs asistentes) sin demostrar nada
  nuevo en integridad de datos.
- *Recurrentes*: el caso límite (series, excepciones, solapamientos entre series) es desproporcionado
  para 4–5 horas.
- *Aprobación previa / check-in con liberación automática*: suman estados y jobs (no-shows) —
  riesgo alto de bugs, beneficio marginal para demostrar el core.
- *Lista de espera*: requiere políticas de promoción y notificaciones; fuera del flujo mínimo.
- *Múltiples sedes/husos*: duplicaría la complejidad de zonas horarias; el modelo ya guarda
  `site` y valida con una zona configurable para crecer luego.

## 4. Qué se rediseñaría para escalar (200 recursos, 10 sedes, 20.000 reservas/mes)

1. **Zonas horarias explícitas por sede**: `site.timezone` + validación de horario hábil por sede
   (hoy es constante `America/Santiago`).
2. **Paginación y filtros server-side** en `/admin/reservations` y `/reservations/me`
   (hoy `take: 1000`, sin cursores). Agregar cursores por `(start_at, id)`.
3. **Índices**: los actuales ya cubren las consultas; con 20k reservas/mes revisar
   `(resource_id, status, start_at)` para disponibilidad y `(user_id, status, start_at)` para
   "mis reservas". El GiST del EXCLUDE escala bien con datos indexados por recurso.
4. **Concurrencia alta**: el EXCLUDE sigue siendo la autoridad; si el ratio de 409 crece, colas de
   reintento por recurso (pero medir antes de añadir infraestructura).
5. **Observabilidad**: métricas de latencia, errores y conflictos (409) para detectar disputas
   de horario y capacidad antes de rediseñar.
6. **Backups/restauración y migraciones versionadas** (ya versionadas con Prisma).
7. **Caché SOLO de lecturas no críticas** (catálogo de recursos); **nunca** usar caché como
   autoridad de disponibilidad: la DB sigue siendo la fuente de verdad.
8. No se necesitan microservicios para este volumen: un monolito modular con la capa de datos
   correcta soporta 20k reservas/mes holgado. Medir antes de dividir.

## 5. Deuda técnica asumida conscientemente

- **Sin rate-limiting** en auth (fuerza bruta posible en producción).
- **Sin HTTPS/HSTS** ni `secure` en la cookie refresh (entorno local; habilitar en prod).
- **Sin invalidación de refresh en cascada** (si un token se roba, sobrevive hasta `expires_at`
  aunque el usuario rote; mitigación: rotación + revocación por reutilización no implementada).
- **Sin paginación** en endpoints de listado (límite 1000 filas).
- **Sin edición de reservas** (PATCH): crear/cancelar/liberar cubren el alcance; editar implicaría
  soltar y recrear con carrera en el intervalo.
- **Sin notificaciones/recordatorios** (mail) — el enunciado no lo exige.
- **Autenticación de "demo": credenciales seed con contraseñas conocidas** en README (documentado
  para el ejercicio).
- **Clean architecture con criterio**: puertos solo donde aportan (repos, hasher, token service).
  La transacción "reserva + evento" vive DENTRO del repositorio (métodos atómicos) en vez de un
  port `TransactionManager` transversal: mismo invariante, menos abstracción. No hay event bus,
  CQRS ni colas.
- **Frontend**: sin tests automatizados (verificación manual + build/lint/typecheck); las reglas
  de negocio del cliente son solo UX y NUNCA sustituyen al backend.
- **ESLint**: se deshabilitaron 2 reglas nuevas del plugin de React
  (`react-hooks/set-state-in-effect`, `react-hooks/purity`) porque chocan con patrones
  fetch-on-mount + reloj del cliente; documentado en `eslint.config.mjs`.
- **Monorepo**: `forwardRef` entre módulos de Nest (`resources` ↔ `reservations`) por la
  dependencia cruzada de availability; aceptable y explícito.
- **Dashboard**: calcula ocupación contra el horario hábil del rango, no por recurso individual
  (los recursos comparten horario en este MVP; si luego difieren, el cálculo debe moverse a DB).

## 6. Supuestos menores

- Reservas simultáneas del MISMO usuario: permitidas (no bloqueadas entre sí); solo el
  solapamiento de horario importa.
- `GET /resources/:id/availability` devuelve los intervalos ocupados (confirmadas) del rango;
  el cliente calcula los slots libres.
- Usuarios registrados desde la UI obtienen rol USER; no hay endpoint para crear admins.
