# Guía de defensa técnica — Soclifar Reservas

Este documento transforma las decisiones del proyecto en un relato que se puede explicar en una
entrevista o presentación. La fuente detallada de decisiones sigue siendo
[`DECISIONS.md`](./DECISIONS.md); aquí se prioriza el **por qué**, el trade-off y la forma de
defender cada elección.

## 1. Resumen en 60 segundos

> Construí un MVP de reservas de recursos compartidos con Next.js, NestJS, PostgreSQL y Prisma.
> El riesgo principal no era dibujar un calendario, sino impedir reservas duplicadas cuando dos
> personas actúan al mismo tiempo. Por eso la disponibilidad orienta al usuario, pero PostgreSQL
> es la autoridad final mediante una restricción `EXCLUDE` sobre recurso y rango horario. El
> sistema usa JWT real, valida ownership y roles en backend, registra cada transición de reserva
> en una auditoría transaccional y ofrece vistas distintas para usuario y administrador. Elegí
> solo dos opcionales —dashboard y filtros básicos— y documenté lo que quedó fuera, la deuda y el
> camino de escalamiento.

La idea central que debe quedar clara es:

> **El frontend mejora la experiencia; el backend aplica las reglas; PostgreSQL garantiza el
> invariante crítico de no-solapamiento.**

## 2. Del problema a la solución

| Problema del enunciado         | Decisión implementada                                      | Razón                                                              |
| ------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| Reservas duplicadas            | Restricción PostgreSQL `EXCLUDE` + respuesta 409           | Una consulta previa no protege contra carreras.                    |
| Gestión por correo y planillas | Calendario Día/Semana y flujo de reserva                   | Centraliza disponibilidad y acción en una experiencia única.       |
| Salas bloqueadas               | Cancelación del propietario y liberación del administrador | Devuelve el horario a disponibilidad sin borrar el historial.      |
| Falta de trazabilidad          | `reservation_events` escrito en la misma transacción       | Permite responder qué ocurrió, quién actuó y cuándo.               |
| Permisos diferentes            | Roles `USER` y `ADMIN` validados en backend                | Ocultar botones no constituye autorización.                        |
| Falta de visibilidad de uso    | Dashboard administrativo                                   | Ataca directamente un problema del negocio sin afectar escrituras. |

## 3. Arquitectura de punta a punta

```mermaid
flowchart LR
  U[Usuario / Administrador] --> N[Next.js]
  N -->|Componentes| H[Hooks]
  H --> S[Services]
  S --> C[HTTP client]
  C -->|JWT Bearer + cookie refresh| API[NestJS API]
  API --> G[Guards + DTO validation]
  G --> UC[Casos de uso]
  UC --> D[Dominio]
  UC --> R[Puertos de repositorio]
  R --> P[Prisma]
  P --> DB[(PostgreSQL)]
  DB --> X[EXCLUDE no-overlap]
```

### Decisión: monorepo con dos aplicaciones

- `frontend/`: Next.js para la experiencia web.
- `backend/`: NestJS para reglas, autorización y persistencia.
- npm workspaces para instalar y ejecutar ambos desde la raíz.
- Docker Compose solo para PostgreSQL.

**Justificación:** separa claramente el límite de confianza entre navegador y API, pero mantiene
un repositorio simple para una prueba técnica. No se agregaron microservicios, Redis, colas ni
infraestructura que el volumen o el problema no justifican.

### Decisión: monolito modular en backend

Los módulos son `auth`, `resources`, `reservations` y `dashboard`.

**Justificación:** el dominio tiene límites reconocibles, pero 20.000 reservas mensuales no
justifican distribución. Un monolito modular reduce complejidad operacional y mantiene una
transacción local para reserva + auditoría.

### Decisión: clean architecture pragmática

El backend sigue:

`presentation → application → domain ← infrastructure`

- Presentation conoce HTTP, DTOs y decoradores.
- Application coordina casos de uso.
- Domain contiene entidades, estados y reglas puras.
- Infrastructure implementa Prisma, JWT y bcrypt.

Se crearon puertos para repositorios, hashing y tokens, pero no abstracciones especulativas como
CQRS, event bus o un `TransactionManager` genérico.

**Cómo defenderlo:** la arquitectura protege las reglas que realmente cambian o necesitan tests.
La transacción reserva + evento vive en el repositorio porque ahí está la capacidad concreta de
Prisma; crear otra abstracción transversal no aumentaba la seguridad del invariante.

### Decisión: capas explícitas en frontend

El flujo es:

`Component → Hook → Service → HTTP client → API`

- Los componentes renderizan y comunican acciones.
- Los hooks administran estado de carga, error y datos.
- Los services expresan operaciones de negocio de la API.
- Un único HTTP client maneja fetch, JWT, cookies, errores y refresh.

**Justificación:** evita fetch disperso, mantiene responsabilidades fáciles de explicar y permite
cambiar el transporte o probar servicios sin reescribir componentes.

## 4. Modelo de datos

### `users`

Guarda identidad, email único, hash de contraseña, rol y fecha de creación.

**Decisión:** los usuarios registrados desde la UI siempre nacen como `USER`; no existe un
endpoint público para crear administradores.

### `resources`

Representa salas, equipos audiovisuales y estacionamientos. Incluye tipo, sede informativa,
descripción y flag `active`.

**Decisión:** se desactiva en vez de borrar físicamente.

**Razón:** una reserva histórica debe seguir apuntando a un recurso existente. Un borrado físico
rompería trazabilidad o requeriría cascadas destructivas.

### `reservations`

Una reserva pertenece a un usuario y a un recurso, usa `start_at`/`end_at` con zona temporal y
solo tiene tres estados:

```text
CONFIRMED ── dueño ──> CANCELLED
CONFIRMED ── admin ──> RELEASED
```

**Decisión:** una reserva cubre un solo recurso.

**Razón:** mantiene simple el invariante de solapamiento. Reservar varios recursos como una sola
unidad requeriría atomicidad entre múltiples calendarios y una política de rollback adicional.

**Decisión:** no se implementó edición.

**Razón:** mover una reserva equivale a liberar un intervalo y adquirir otro; hacerlo bien exige
resolver qué pasa si el nuevo horario falla. Crear/cancelar mantiene un modelo de estados pequeño
y auditable.

### `reservation_events`

Registra `CREATED`, `CANCELLED` y `RELEASED`, junto con reserva, actor, detalles y timestamp.

**Decisión:** el evento se escribe en la misma transacción que la reserva o el cambio de estado.

**Razón:** evita una reserva cambiada sin evento o un evento sin cambio real.

**Límite consciente:** append-only se cumple por contrato de aplicación; todavía no hay trigger
ni rol de base de datos que prohíba un `UPDATE`/`DELETE` manual sobre los eventos.

### `refresh_tokens`

Solo almacena SHA-256 del token, expiración y revocación.

**Razón:** si se filtra la base, el valor almacenado no puede usarse directamente para iniciar
una sesión.

## 5. Tiempo y reglas de negocio

El enunciado dejaba estas reglas abiertas, por lo que se eligieron valores explícitos y se
documentaron:

| Regla           | Decisión                     | Justificación                                                                    |
| --------------- | ---------------------------- | -------------------------------------------------------------------------------- |
| Zona horaria    | `America/Santiago`           | El ejercicio se desarrolla para Chile y evita offsets fijos incorrectos por DST. |
| Persistencia    | UTC / `timestamptz`          | Permite comparar instantes sin ambigüedad.                                       |
| Granularidad    | 15 minutos                   | Equilibra flexibilidad y densidad del calendario.                                |
| Duración mínima | 15 minutos                   | Mantiene formulario y grilla consistentes.                                       |
| Anticipación    | 15 minutos                   | Evita reservas inmediatas difíciles de coordinar.                                |
| Duración máxima | 4 horas                      | Previene bloqueos excesivos en un MVP.                                           |
| Jornada         | Lunes a viernes, 08:00–19:00 | Supuesto laboral simple y fácil de comunicar.                                    |
| Intervalos      | Semiabiertos `[inicio, fin)` | Permite que una reserva empiece cuando otra termina.                             |

La validación se realiza con hora local de Santiago, no con un offset fijo, porque Chile cambia
entre UTC-3 y UTC-4.

## 6. Decisión crítica: no-solapamiento

### Por qué una consulta previa no basta

```mermaid
sequenceDiagram
  participant A as Usuario A
  participant B as Usuario B
  participant API as API
  participant DB as PostgreSQL

  A->>API: ¿Está libre 10:00–11:00?
  B->>API: ¿Está libre 10:00–11:00?
  API-->>A: Sí
  API-->>B: Sí
  A->>API: POST reserva
  B->>API: POST reserva
  API->>DB: INSERT A
  DB-->>API: 201
  API->>DB: INSERT B
  DB-->>API: 23P01 por EXCLUDE
  API-->>B: 409 Conflicto
```

Ambas peticiones pueden leer “libre” antes de que exista una fila. Por eso el caso de uso hace una
prevalidación para responder temprano, pero la garantía real es:

```sql
EXCLUDE USING gist (
  resource_id WITH =,
  tstzrange(start_at, end_at) WITH &&
)
WHERE (status = 'CONFIRMED')
```

### Por qué `EXCLUDE`

- Expresa el invariante directamente en PostgreSQL.
- Protege todas las escrituras, no solo un camino feliz de la aplicación.
- Funciona aunque dos transacciones pasen la prevalidación al mismo tiempo.
- Al ser parcial, reservas canceladas o liberadas dejan de bloquear.

La violación SQLSTATE `23P01` se traduce a un error de dominio y finalmente a HTTP 409.

### Cancelación y liberación concurrentes

La actualización usa una condición equivalente a:

```sql
UPDATE reservations
SET status = ...
WHERE id = ... AND status = 'CONFIRMED';
```

Solo una transición puede afectar la fila. Si otra operación intenta cambiarla después, recibe
conflicto de estado. El evento correspondiente se escribe en la misma transacción.

## 7. Autenticación y autorización

### Por qué JWT real si el enunciado permitía auth simulada

Se eligió JWT real para demostrar que ownership y roles se aplican en un límite de confianza real,
no mediante un selector de usuario en el frontend.

### Diseño de sesión

- Access token JWT de 15 minutos.
- Access token guardado solo en memoria del navegador.
- Refresh token opaco de 7 días en cookie `httpOnly`, limitada a `/auth`.
- En local usa `SameSite=Lax`; entre Vercel y Railway usa `SameSite=None; Secure` porque son
  sitios distintos. CORS conserva orígenes exactos y credenciales.
- En base de datos se guarda solo el hash del refresh token.
- Cada refresh revoca el token anterior y emite un par nuevo.
- Al recargar la página, el frontend recupera la sesión mediante la cookie.
- Ante un 401, el HTTP client intenta un refresh y reintenta una sola vez.

**Por qué no `localStorage`:** reduce la exposición del access token ante una lectura directa por
JavaScript inyectado. La cookie de refresh no puede leerse desde JavaScript.

### Autenticación no es autorización

- El JWT prueba una sesión válida.
- El guard vuelve a cargar al usuario desde la base; usa el rol vigente, no confía solo en el rol
  incluido en el token.
- El guard de roles protege endpoints administrativos.
- La cancelación valida que `reservation.userId === currentUser.id`.
- El backend obtiene el usuario desde `sub`; nunca acepta ownership desde el body.

### Qué no cubre la auditoría

La auditoría actual cubre el ciclo de vida de reservas, que es lo solicitado. Login, registro,
refresh y logout no generan eventos persistentes. Una auditoría de seguridad debería usar otra
tabla (`auth_events`) y nunca guardar contraseñas ni tokens.

## 8. Flujo funcional completo

### Inicio y restauración de sesión

1. El `AuthProvider` intenta `/auth/refresh` al montar.
2. Si existe cookie válida, recibe access token y usuario.
3. Si falla, la aplicación queda en estado anónimo.
4. La ruta `/` muestra una presentación y accesos, no el calendario operativo.

**Decisión UX:** no mostrar controles que requieren sesión y luego fallarán al usarse.

### Consultar disponibilidad

1. El frontend solicita recursos activos.
2. Selecciona un recurso y rango semanal.
3. La API devuelve intervalos ocupados confirmados.
4. El cliente construye slots de 15 minutos y marca libres, ocupados o pasados.

**Trade-off:** calcular slots en cliente mantiene la respuesta pequeña y flexible para Día/Semana.
La API sigue siendo autoridad al crear; un slot visualmente libre nunca es una promesa.

### Crear reserva

1. El usuario selecciona un slot libre.
2. El diálogo permite una duración entre 15 minutos y 4 horas, limitada por el cierre.
3. El backend valida recurso activo, rango, anticipación, granularidad, jornada y duración.
4. Se intenta crear reserva + evento `CREATED` en una transacción.
5. La base acepta o rechaza por solapamiento.
6. El frontend muestra éxito o conflicto y recarga disponibilidad.

### Cancelar reserva

1. “Mis reservas” separa futuras e historial usando `startAt`.
2. El botón solo aparece para confirmadas que aún no comenzaron.
3. El backend vuelve a validar ownership, estado y tiempo.
4. Cambia a `CANCELLED` y registra el actor en la misma transacción.

### Liberar como administrador

1. El administrador consulta todas las reservas y filtra por estado.
2. Puede liberar una confirmada.
3. La transición produce `RELEASED` y su evento.
4. El rango deja de participar en la restricción parcial y vuelve a estar disponible.

### Consultar auditoría

La pestaña administrativa muestra los 100 eventos más recientes y permite filtrar por tipo.
Incluye evento, recurso, horario, responsable, propietario y timestamp. Es solo lectura y está
protegida por rol `ADMIN` en backend.

## 9. Decisiones de interfaz

### Calendario semanal como vista inicial

La reserva se decide comparando horarios entre días. Semana laboral ofrece mejor contexto que una
lista o un mes. La vista Día sigue disponible para foco puntual y pantallas estrechas.

### Por qué no hay vista mensual

El dominio opera por bloques horarios. Mes agregaría navegación y densidad, pero no ayudaría a
elegir una hora concreta. Un control sin comportamiento completo sería engañoso.

### Scroll interno y slots legibles

Se aumentó el alto por bloque para que 15 minutos sean seleccionables sin comprimir las horas. La
grilla tiene scroll interno y encabezados fijos, por lo que no alarga toda la página.

### Un único formulario de reserva

Seleccionar un slot abre el mismo diálogo. No existe un segundo formulario lateral con validación
duplicada.

### Datos reales en vez de copiar decorativamente la referencia

No se inventaron fotografía, capacidad o equipamiento. La interfaz solo muestra nombre, tipo,
sede y descripción presentes en la API. La fidelidad visual no debe falsear el modelo de dominio.

### Sistema visual

Se usaron Tailwind y primitivos shadcn con tokens compartidos, estados de carga, vacío, error,
focus y componentes reutilizables. El tema oscuro se descartó porque no aporta al flujo central.

## 10. Opcionales: por qué exactamente dos

El enunciado permitía como máximo dos.

### 1. Dashboard de utilización

**Por qué se eligió:** responde al problema “nadie sabe qué tan ocupados están los espacios” y es
solo lectura, por lo que agrega valor con riesgo bajo sobre el core transaccional.

Muestra reservas confirmadas, horas reservadas, uso por tipo y ranking de recursos.

**Limitación que debe declararse:** el porcentaje por recurso usa correctamente su jornada hábil.
El porcentaje global actual suma minutos de todos los recursos contra una jornada por recurso y
puede superar 100%. Para una ocupación global normalizada, el denominador debe ser:

```text
minutos hábiles del rango × cantidad de recursos activos
```

Esta corrección debe realizarse antes de presentar el porcentaje global como KPI de portafolio.

### 2. Filtros administrativos básicos

**Por qué se eligieron:** reducen ruido operativo sin construir un sistema de búsqueda completo.
La UI filtra por estado; el endpoint soporta además recurso y fechas.

### Opcionales descartados

| Opción                | Motivo del descarte                                                          |
| --------------------- | ---------------------------------------------------------------------------- |
| Recurrentes           | Series, excepciones y conflictos multiplican los casos límite.               |
| Capacidad y atributos | Exigiría asistentes/aforo y nuevas validaciones sin fortalecer concurrencia. |
| Aprobación previa     | Agrega estados, responsables y tiempos de aprobación.                        |
| Check-in/no-show      | Requiere jobs, reloj operativo y política de liberación.                     |
| Lista de espera       | Requiere promoción, prioridad y notificaciones.                              |
| Multi-sede/husos      | Requiere entidad sede, zona y jornada propias; se dejó `site` como etiqueta. |

## 11. Errores y contrato HTTP

Los errores del dominio se convierten de forma consistente:

| Código | Significado en este sistema                       |
| ------ | ------------------------------------------------- |
| 400    | DTO o regla de negocio inválida.                  |
| 401    | Sesión ausente, inválida o expirada.              |
| 403    | Usuario autenticado sin rol u ownership.          |
| 404    | Recurso o reserva inexistente.                    |
| 409    | Solapamiento o transición de estado incompatible. |

**Justificación:** el frontend puede dar mensajes correctos y una integración externa puede
distinguir validación, autorización y conflicto.

## 12. Estrategia de pruebas

La estrategia fue basada en riesgo, no en porcentaje de cobertura.

### 47 pruebas unitarias

- Intervalos y contigüidad.
- Reglas horarias, anticipación, duración y fin de semana.
- DST de Chile en UTC-3 y UTC-4.
- Máquina de estados, ownership y errores.
- Casos de uso con puertos mockeados.

### 29 pruebas e2e con PostgreSQL real

- Registro, login, refresh rotatorio y logout.
- 401, 403, ownership y roles.
- Crear, consultar, cancelar y liberar.
- Solapamiento, contigüidad y recursos distintos.
- Reserva cancelada/liberada deja libre el horario.
- Auditoría con actor y acceso exclusivo de admin.
- Dos POST concurrentes: exactamente un 201 y un 409.

### Frontend

Se validó con lint, TypeScript, build y recorridos manuales en navegador, incluyendo responsive,
estados vacíos, modal, filtros y consola sin errores.

**Deuda consciente:** no hay tests automatizados del frontend. Se priorizaron los invariantes que
solo pueden demostrarse contra el backend y PostgreSQL. El siguiente paso razonable sería
Playwright para login → reservar → cancelar → auditar.

## 13. Escalamiento

### 200 recursos

- Mantener `EXCLUDE`; ya protege por `resource_id`.
- Revisar índices compuestos con `status` y `start_at` usando métricas reales.
- Paginar listados administrativos.
- Cachear catálogo de recursos, nunca confirmación de disponibilidad.

### 10 sedes

- Convertir `site` en entidad.
- Agregar `timezone` y jornada por sede.
- Validar reglas con la zona del recurso.
- Definir permisos administrativos por sede si el negocio lo requiere.

### 20.000 reservas al mes

- PostgreSQL y un monolito modular siguen siendo suficientes.
- Agregar cursores por `(start_at, id)`.
- Medir latencia, conflictos 409 y consultas lentas.
- Backups, restauración y observabilidad.
- Considerar particionado solo con evidencia de crecimiento, no por anticipación.

**Respuesta clave:** escalar no significa crear microservicios automáticamente.

## 14. Despliegue y entrega continua

Se separaron responsabilidades por afinidad tecnológica:

- **Vercel** sirve Next.js y crea previews por rama.
- **Railway** ejecuta NestJS como proceso persistente y PostgreSQL en la misma red privada.
- **GitHub Actions** valida lint, tipos, unit, e2e con PostgreSQL real y ambos builds.
- Railway ejecuta `prisma migrate deploy` antes de arrancar y valida `/health`, que también
  consulta la base de datos.

La infraestructura de Railway está en `.railway/railway.ts`. Un PR muestra el plan de cambios y
el merge lo aplica con un token de proyecto guardado en GitHub. Para código de aplicación,
Railway espera CI antes del autodeploy y Vercel despliega `main` automáticamente.

**Decisión de seguridad:** ningún secreto vive en Git. El frontend recibe solo la URL pública de
la API; `JWT_SECRET` y `DATABASE_URL` permanecen en Railway. Los previews no reciben un wildcard
de CORS: si necesitan autenticación, usan un origen de staging explícito.

**Cómo defenderlo:** CI demuestra que el commit es construible; `preDeploy` protege la evolución
del esquema; el health check evita promover una API sin acceso a su dependencia crítica. Aun así,
esto no sustituye observabilidad, backups ni una estrategia expand/contract.

## 15. Deuda técnica y mejoras antes de producción

Prioridad recomendada:

1. Corregir y testear el porcentaje global del dashboard.
2. Rate limiting y lockout gradual en autenticación.
3. HSTS, dominios propios y políticas de seguridad del borde.
4. Detección de reutilización de refresh token y revocación de la familia.
5. Paginación por cursor en reservas y auditoría.
6. Tests Playwright del flujo crítico.
7. Trigger o rol DB que refuerce append-only en auditoría.
8. Métricas, logs estructurados, backups y prueba de restauración.

Estas deudas no invalidan el MVP; delimitan claramente qué falta para producción.

## 16. Uso responsable de IA

- Codex con Astra 6 se utilizó para planificación y análisis de riesgos.
- Codex con GPT 5.6 se utilizó para implementación, pruebas, correcciones y documentación.
- El usuario definió objetivos, aprobó decisiones y revisó el resultado.
- Las decisiones críticas se verificaron con código, migraciones y pruebas, no por confianza en la
  salida del modelo.
- Se rechazaron o corrigieron aproximaciones que no protegían la concurrencia, supuestos de zona
  horaria incorrectos e inconsistencias entre UI y reglas.

**Cómo defenderlo:** IA aceleró producción y revisión, pero la evidencia final son invariantes en
base de datos, tests reproducibles y documentación de trade-offs.

## 17. Guion de demostración de 7 minutos

### Minuto 0–1: problema y arquitectura

- Explicar reservas duplicadas, liberación y trazabilidad.
- Mostrar el diagrama frontend → API → PostgreSQL.
- Decir que la DB es la autoridad final.

### Minuto 1–3: usuario

- Iniciar sesión como `USER`.
- Mostrar calendario Semana/Día y recurso.
- Crear una reserva de 15 minutos.
- Mostrarla en “Mis reservas” y cancelarla.

### Minuto 3–5: administrador

- Iniciar sesión como `ADMIN`.
- Mostrar filtros, recursos y liberación.
- Mostrar Auditoría y localizar `CREATED`/`CANCELLED`.
- Mostrar el dashboard como opcional.

### Minuto 5–6: concurrencia

- Abrir la migración con `EXCLUDE`.
- Explicar la carrera y el resultado 201/409.
- Mencionar la prueba concurrente contra PostgreSQL real.

### Minuto 6–7: decisiones y deuda

- Nombrar los dos opcionales elegidos y lo descartado.
- Reconocer deuda: rate limiting, paginación, frontend e2e y dashboard global.
- Cerrar con el plan de escalamiento sin microservicios prematuros.

## 18. Preguntas probables y respuestas cortas

### ¿Por qué PostgreSQL y no solo validación de aplicación?

Porque dos solicitudes pueden pasar la validación al mismo tiempo. El `EXCLUDE` es atómico y la
última barrera contra doble reserva.

### ¿Por qué prevalidar si la DB ya protege?

Para devolver un conflicto claro sin depender siempre de una excepción, pero sin confundir esa
mejora de UX con la garantía de concurrencia.

### ¿Por qué no bloquear una fila del recurso?

También era válido, pero `EXCLUDE` expresa directamente el invariante temporal y protege cualquier
escritura compatible con el esquema.

### ¿Por qué intervalos semiabiertos?

Porque `[09:00, 10:00)` y `[10:00, 11:00)` no se solapan; evita inventar segundos de separación.

### ¿Por qué JWT real?

Para demostrar autenticación, roles y ownership desde una identidad verificada por el backend.

### ¿Por qué cargar el usuario desde DB si el JWT contiene rol?

Para usar el rol y existencia vigentes; un token firmado no debe congelar privilegios obsoletos.

### ¿Por qué el access token vive en memoria?

Reduce exposición persistente. La cookie `httpOnly` restaura sesión sin entregar el refresh token
a JavaScript.

### ¿Por qué no se auditan logins?

El requisito pide trazabilidad de reservas. Auditoría de seguridad es otro dominio y debería usar
eventos separados, sin guardar credenciales o tokens.

### ¿Por qué no hay multi-sede real si la empresa tiene varias?

Era opcional. Se prefirió asegurar concurrencia, permisos y auditoría. El camino de evolución está
claro: entidad sede, timezone y jornada por recurso/sede.

### ¿Por qué no hay tests automatizados del frontend?

Se priorizaron riesgos de integridad que un test visual no demuestra. Está declarado como deuda y
el siguiente test sería el flujo Playwright completo.

### ¿Qué harías primero para producción?

Corregir el KPI global, rate limiting, HTTPS, refresh reuse detection, paginación, observabilidad y
backups probados.

### ¿Por qué no microservicios?

El volumen no lo requiere. Distribuir agregaría red, despliegue y consistencia sin resolver mejor
el invariante central.

### ¿Cómo sabes que el código generado con IA es correcto?

No se asumió correcto: se revisó contra requisitos y se validó con 47 unit, 29 e2e, concurrencia
real, lint, typecheck, build y pruebas manuales.

## 19. Afirmaciones que no se deben hacer

- No decir que el sistema está listo para producción.
- No decir que append-only está reforzado en DB; hoy es un contrato de aplicación.
- No decir que el frontend garantiza disponibilidad.
- No decir que se hicieron pruebas de carga con 800 personas.
- No decir que hay multi-sede real; `site` es una etiqueta.
- No presentar el porcentaje global actual del dashboard como KPI normalizado.
- No decir que login y registro están auditados.
- No decir que existen tests frontend automatizados.

La credibilidad de la defensa depende tanto de explicar lo implementado como de reconocer con
precisión sus límites.
