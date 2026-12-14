# DECISIONS.md — Decisiones de diseño y supuestos

Ejercicio técnico Soclifar. Documenta qué se decidió, por qué, qué quedó fuera y qué deuda
técnica se asumió conscientemente.

## 1. Modelo de datos y por qué

Tablas (snake_case vía `@@map` de Prisma):

- **users**: `id`, `name`, `email` (único), `password_hash`, `role` (USER/ADMIN), `created_at`.
- **resources**: `id`, `name`, `type` (MEETING_ROOM / AV_EQUIPMENT / VISITOR_PARKING), `site`,
  `description`, `active`, timestamps. Sin borrado físico: los recursos se **desactivan**.
- **reservations**: `id`, `resource_id`, `user_id`, `start_at`, `end_at` (`timestamptz`),
  `status` (CONFIRMED / CHECKED_IN / CANCELLED / RELEASED / NO_SHOW), `check_in_required`,
  timestamps.
- **reservation_events** (auditoría append-only): `id`, `reservation_id`, `actor_user_id`
  opcional, `actor_type` (USER / SYSTEM), `event_type` (CREATED / CHECKED_IN / CANCELLED /
  RELEASED / NO_SHOW), `details` (JSON), `created_at`.
- **refresh_tokens**: `id`, `user_id`, `token_hash` (sha256, único), `expires_at`, `revoked_at`.

**Por qué:**

- Una reserva es siempre sobre UN recurso (no "N recursos a la vez"): mantiene la regla de
  solapamiento trivial y el modelo minimal.
- Auditoría como tabla separada y append-only desde la aplicación (no solo `updatedAt`): permite
  reconstruir qué pasó, quién lo hizo y cuándo, incluso si la reserva cambia de estado varias
  veces. La transacción garantiza que estado y evento cambian juntos. El MVP no agrega permisos
  de DB ni triggers que impidan a un operador ejecutar `UPDATE`/`DELETE` directamente sobre los
  eventos; esa protección queda como endurecimiento de producción.
- `RefreshToken` guarda solo el hash: si la DB se filtra, no se roban sesiones utilizables.
- Índices en `(resource_id, start_at, end_at)`, `(user_id, start_at)` y `status` cubren las
  consultas del MVP (disponibilidad, mis reservas, filtros admin).

Supuestos registrados: granularidad y duración mínima de **15 minutos**, anticipación mínima
**15 min**, duración máxima **4 horas**, horario hábil **lunes a viernes 08:00–19:00 en
America/Santiago**, una sede
operativa. El campo `site` es solo una etiqueta informativa: no representa una entidad sede ni
define zona horaria u horario hábil propios. Por eso multi-sede quedó fuera del alcance. Los
valores no estaban en el enunciado; se eligieron conservadores y consistentes con un día laboral
típico.

## 2. Cómo se resolvió el no-solapamiento

**La garantía vive en PostgreSQL, no en la aplicación.**

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist (
    "resource_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  )
  WHERE ("status" IN ('CONFIRMED', 'CHECKED_IN'));
```

- Restricción `EXCLUDE` (extensión `btree_gist`) con índice GiST: rechaza a nivel de DB cualquier
  par de filas en estado bloqueante del mismo recurso cuyos intervalos semiabiertos se solapen.
- `CONFIRMED` y `CHECKED_IN` bloquean. `CANCELLED`, `RELEASED` y `NO_SHOW` no bloquean.
- La app **además** verifica solapamiento en el caso de uso (para dar un 409 claro antes de
  insertar), pero esa verificación NO es la garantía: dos peticiones simultáneas pueden pasarla
  a la vez. Si la carrera ocurre, el INSERT de la segunda viola el EXCLUDE (SQLSTATE `23P01`)
  y la infra lo convierte en `OverlapConflictError` → **HTTP 409**.
- La migración es SQL manual (`prisma migrate dev --create-only`); Prisma la conserva en el
  historial de migraciones (el shadow DB se genera desde las migraciones, así que no hay drift).
- `transitionStatusWithEvent` usa `updateMany` condicionado por el estado de origen para que las
  transiciones sean atómicas. Check-in, cancelación, liberación y no-show no pueden ganar a la vez.

### Qué pasa si dos personas reservan el mismo recurso al mismo tiempo

Ambas leen disponibilidad (ambas ven "libre") y ambas hacen POST. La primera INSERT
compromete; la segunda viola el EXCLUDE y recibe 409 con "El recurso ya está reservado en ese
horario". **Nunca dos éxitos.** Verificado con un test e2e que dispara 2 POST simultáneos
(`Promise.all`) contra Postgres real: exactamente un 201 y un 409.

## 3. Alcance opcional elegido y descartado

**Elegido 1 de 2: Dashboard de utilización.**

- `GET /admin/dashboard?from&to`: reservas confirmadas, horas reservadas, % ocupación vs horario
  hábil por recurso, top recursos y desglose por tipo.
- Refuerza el problema del enunciado ("nadie sabe qué tan ocupados están los espacios") y
  demuestra una consulta agregada real, con riesgo bajo (solo lectura).

**Elegido 2 de 2: Búsqueda y filtros básicos, con alcance acotado.**

- La UI administrativa permite filtrar reservas por estado; el endpoint también acepta recurso
  y rango de fechas para mantener el contrato preparado para la vista administrativa.
- No se implementó búsqueda de texto completo ni una experiencia avanzada de filtros. El objetivo
  fue reducir ruido operativo sin convertir el catálogo en un módulo de búsqueda independiente.

**Ampliación posterior autorizada: check-in y liberación automática de no-shows.**

El MVP original respetó el máximo de dos opcionales. Después de esa entrega se recibió autorización
explícita para ampliar el alcance con check-in/no-show, por lo que se documenta como evolución y no
como una tercera elección oculta del timebox original.

- El propietario puede hacer check-in desde 15 minutos antes del inicio hasta antes de 15 minutos
  después. El endpoint vuelve a validar ownership, estado y ventana; el frontend solo anticipa la UX.
- Un job NestJS ejecutado cada minuto marca `NO_SHOW` las reservas que continúan `CONFIRMED` al
  vencer la tolerancia. La actualización condicional hace el proceso idempotente entre instancias.
- La carrera check-in vs no-show tiene un único ganador: ambos exigen que el estado todavía sea
  `CONFIRMED`; se verificó contra PostgreSQL con una prueba e2e concurrente.
- Los eventos automáticos usan `actor_type=SYSTEM` y `actor_user_id=NULL`, con un `CHECK` de DB que
  impide atribuir una acción automática a un usuario ficticio o dejar un evento USER sin actor.
- Rollout compatible: `check_in_required=false` para filas existentes. `CHECK_IN_ENABLED` controla
  si las reservas nuevas entran en la política, evitando convertir historia previa en no-shows.
- No se agregó QR, geolocalización ni `COMPLETED`: el check-in es una acción autenticada y el fin se
  deriva del horario; el estado conserva el último resultado relevante para trazabilidad.

**Descartados, con criterio:**

- _Capacidad y atributos_: agregaría validaciones (aforo vs asistentes) sin demostrar nada
  nuevo en integridad de datos.
- _Recurrentes_: el caso límite (series, excepciones, solapamientos entre series) es desproporcionado
  para 4–5 horas.
- _Aprobación previa_: requiere políticas por tipo de recurso, responsables y vencimiento de
  solicitudes; sigue fuera del flujo mínimo.
- _Lista de espera_: requiere políticas de promoción y notificaciones; fuera del flujo mínimo.
- _Múltiples sedes/husos_: duplicaría la complejidad de zonas horarias; el modelo ya guarda
  `site` y valida con una zona configurable para crecer luego.

## 4. Qué se rediseñaría para escalar (200 recursos, 10 sedes, 20.000 reservas/mes)

1. **Zonas horarias explícitas por sede**: `site.timezone` + validación de horario hábil por sede
   (hoy es constante `America/Santiago`).
2. **Paginación y filtros server-side** en `/admin/reservations` y `/reservations/me`
   (hoy `take: 1000`, sin cursores). Agregar cursores por `(start_at, id)`.
3. **Índices**: los actuales ya cubren las consultas; con 20k reservas/mes revisar
   `(resource_id, status, start_at)` para disponibilidad y `(user_id, status, start_at)` para
   "mis reservas". El GiST del EXCLUDE escala bien con datos indexados por recurso.
4. **Concurrencia alta**: el EXCLUDE sigue siendo la autoridad. Si aumenta el ratio de 409, primero
   se mediría la contención y se mejoraría el refresco de disponibilidad para que el usuario elija
   otro horario. Solo se evaluaría serialización adicional con una necesidad de producto medida;
   reintentar una reserva realmente conflictiva no la vuelve válida.
5. **Observabilidad**: métricas de latencia, errores y conflictos (409) para detectar disputas
   de horario y capacidad antes de rediseñar.
6. **Backups/restauración y migraciones versionadas** (ya versionadas con Prisma).
7. **Caché SOLO de lecturas no críticas** (catálogo de recursos); **nunca** usar caché como
   autoridad de disponibilidad: la DB sigue siendo la fuente de verdad.
8. No se necesitan microservicios para este volumen: un monolito modular con la capa de datos
   correcta soporta 20k reservas/mes holgado. Medir antes de dividir.
9. **Ejecución de no-shows**: el job embebido y el lote de 100 son suficientes para el MVP. Con
   múltiples réplicas la transición ya es idempotente, pero se mediría el atraso y, si crece, se
   movería a un worker/scheduler durable con reintentos y métrica de último ciclo exitoso.

## 5. Deuda técnica asumida conscientemente

- **Sin rate-limiting** en auth (fuerza bruta posible en producción).
- **Sin HSTS ni dominio propio**: Vercel/Railway terminan TLS. La cookie refresh ya usa
  `Secure; SameSite=None` en producción y `SameSite=Lax` solo en desarrollo local.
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
- **Dashboard**: el porcentaje por recurso se calcula contra su jornada hábil compartida. El
  porcentaje global actual suma minutos de todos los recursos contra una sola jornada y no está
  normalizado por cantidad de recursos, por lo que puede superar 100 %. Antes de usarlo como KPI
  de portafolio, el denominador debe ser jornada hábil × recursos activos y debe cubrirse con una
  prueba de agregación. Si las jornadas difieren por sede/recurso, el cálculo debe modelarlas de
  forma explícita y acercarse a la consulta en DB.
- **Append-only no reforzado por DB**: la aplicación nunca actualiza ni elimina eventos, pero no
  hay trigger ni rol de escritura restringido que bloquee una modificación SQL directa.
- **Job de no-show embebido en la API**: depende de que al menos una instancia esté activa. La
  transición es segura e idempotente, pero no existe todavía alerta por ciclos omitidos.

## 6. Supuestos menores

- Reservas simultáneas del MISMO usuario: permitidas (no bloqueadas entre sí); solo el
  solapamiento de horario importa.
- `GET /resources/:id/availability` devuelve los intervalos ocupados (`CONFIRMED` y `CHECKED_IN`)
  del rango; el cliente calcula los slots libres.
- Usuarios registrados desde la UI obtienen rol USER; no hay endpoint para crear admins.

## 7. Decisiones de interfaz y experiencia

- **La disponibilidad requiere sesión.** La ruta `/` puede comunicar el producto y ofrecer
  acceso, pero el catálogo, el calendario y las acciones de reserva solo se renderizan después
  de confirmar una sesión. Esto evita exponer una interfaz que no puede completar su acción
  principal y mantiene alineados frontend y autorización de la API.
- **Calendario semanal como vista inicial.** La semana laboral de lunes a viernes permite
  comparar disponibilidad más rápido; la vista diaria sigue disponible para una selección
  puntual y para pantallas estrechas. No se agregó vista mensual porque no aporta a la reserva
  por hora del MVP.
- **Slots de 15 minutos con scroll interno.** La grilla conserva la granularidad del dominio,
  pero usa más altura por franja para que las horas sean legibles. El encabezado de días y la
  columna horaria permanecen visibles mientras se recorre 08:00–19:00; el scroll no alarga toda
  la página. La duración mínima reservable también es de 15 minutos para mantener consistente
  el calendario con el formulario de confirmación.
- **Un único flujo de creación.** Seleccionar un slot abre el diálogo existente de reserva. No
  se duplicó un segundo formulario en el panel lateral, evitando dos implementaciones de la
  misma validación y del manejo de conflictos 409.
- **Solo datos reales del recurso.** El panel muestra nombre, tipo, sede y descripción devueltos
  por la API. No se inventaron fotografía, aforo o equipamiento para copiar una referencia visual,
  porque capacidad y atributos fueron descartados explícitamente del alcance opcional.
- **Controles flotantes por encima de la grilla.** El selector de fecha tiene una capa superior
  al encabezado sticky del calendario; la jerarquía visual debe seguir la jerarquía de interacción.
- **Responsive sin otra navegación paralela.** En escritorio se mantiene sidebar; en anchos
  pequeños se conserva el acceso a las áreas mediante navegación compacta y scroll interno del
  calendario, sin agregar rutas o funciones distintas por dispositivo.
- **Auditoría visible solo para administradores.** La pestaña Auditoría consulta los eventos reales
  de `reservation_events` y muestra acción, responsable, propietario, recurso y fecha. El endpoint
  limita la respuesta a los 100 eventos más recientes y permite filtrar por tipo; no expone
  escritura ni depende de información reconstruida en el cliente.
- **Check-in contextual, no permanente.** “Mis reservas” muestra cuándo abrirá la ventana y solo
  habilita la acción durante el periodo válido. El reloj se inicia en un efecto del cliente para no
  introducir HTML dependiente de la hora durante el prerender de Next.js.

## 8. Decisiones de despliegue y entrega continua

- **Vercel para Next.js**: usa la integración nativa con el framework, previews por rama y
  despliegue desde `main`. El proyecto apunta a `frontend/`; el monorepo conserva un solo lockfile.
- **Railway para NestJS + PostgreSQL**: mantiene la API como proceso persistente y la base en la
  misma red privada. `DATABASE_URL` es una referencia al servicio PostgreSQL, no una credencial
  copiada al repositorio.
- **Infraestructura como código actual**: `.railway/railway.ts` declara API, base, build, start,
  migración previa y health check. No se eligió `railway.json`, porque Railway lo considera un
  formato legado para servicios nuevos.
- **Migración antes de promover**: `prisma migrate deploy` corre como `preDeploy`. Un error detiene
  esa versión. El seed queda manual porque las cuentas demo no son una responsabilidad del CD.
- **CI como puerta de calidad**: cada push relevante y PR ejecuta lint, TypeScript, unit, e2e con
  PostgreSQL 16 y ambos builds. Railway debe usar `Wait for CI`; un commit rojo no se despliega.
- **Cookies entre proveedores**: Vercel y Railway son sitios distintos. En producción el refresh
  usa `SameSite=None; Secure`; CORS acepta solo los orígenes exactos de `CORS_ORIGINS` y mantiene
  `credentials: true`. No se usa `*` con credenciales.
- **Secretos fuera de Git**: `JWT_SECRET` vive como Shared Variable de Railway y
  `RAILWAY_TOKEN` como secret de GitHub. Vercel solo recibe la URL pública de la API.
- **Rollback con migraciones compatibles**: los proveedores permiten volver a un artefacto
  anterior, pero una migración destructiva podría impedirlo. En producción se usaría el patrón
  expand/contract y backups con restauración verificada.

La secuencia reproducible y la matriz de variables están en `DEPLOYMENT.md`.

## 9. Matriz de cumplimiento del enunciado

| Requisito                                    | Estado   | Evidencia principal                                                                                                                |
| -------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Ver disponibilidad y reservar un rango       | Cumplido | `GET /resources/:id/availability`, `POST /reservations` y calendario Día/Semana.                                                   |
| Impedir solapamiento del mismo recurso       | Cumplido | Restricción PostgreSQL `EXCLUDE`, mapeo `23P01 → 409` y prueba concurrente.                                                        |
| Ver y cancelar reservas propias              | Cumplido | `GET /reservations/me`, `POST /reservations/:id/cancel` y vista Mis reservas.                                                      |
| Trazabilidad de qué ocurrió y cuándo         | Cumplido | `reservation_events` con actor, tipo y fecha, escrito en la misma transacción, cubierto por e2e y visible en Auditoría para ADMIN. |
| Perfiles USER y ADMIN con permisos distintos | Cumplido | Guard JWT + roles; administración de recursos y liberación solo para ADMIN.                                                        |
| Máximo dos opcionales del MVP                | Cumplido | Dashboard y filtros fueron los dos originales; check-in/no-show se añadió después como ampliación expresamente autorizada.          |
| Repositorio e instrucciones de arranque      | Cumplido | `README.md`, Docker Compose, migraciones, seed y archivos `.env.example`.                                                          |
| Documento de decisiones                      | Cumplido | Este archivo cubre modelo, concurrencia, descartes, escala y deuda.                                                                |
| Transparencia de uso de IA                   | Cumplido | `AI-USAGE.md`.                                                                                                                     |
| Estrategia de calidad                        | Cumplido | `TESTING.md`, unit, e2e y validaciones manuales declaradas por separado.                                                           |

La pantalla administrativa es deliberadamente de solo lectura: la aplicación puede crear eventos
como parte de las transiciones de reserva, pero la UI no permite editarlos ni eliminarlos. La
protección contra modificaciones SQL directas sigue siendo una mejora de endurecimiento para
producción, como se declara en la deuda técnica.
