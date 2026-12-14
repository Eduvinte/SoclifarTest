# Contexto del proyecto — Ejercicio técnico Soclifar

> Documento de contexto de trabajo para Codex, derivado y ampliado desde el PDF original.
> Fecha de preparación: 3 de diciembre de 2026.  
> Deadline comunicado: viernes 4 de diciembre de 2026, 18:00 (Chile).

## 1. Objetivo

Construir una primera versión funcional de un sistema de reservas de recursos compartidos para una organización de aproximadamente 800 personas distribuidas en varias sedes.

Actualmente la organización administra por correo y planillas:
- Salas de reunión.
- Equipos audiovisuales.
- Estacionamientos de visita.

Problemas actuales:
- Reservas duplicadas.
- Salas bloqueadas que nadie utiliza.
- Falta de visibilidad sobre la ocupación real de los espacios.

El objetivo del ejercicio es demostrar criterio de producto, decisiones de arquitectura y delivery, y uso responsable de herramientas de desarrollo asistido por IA. **No se espera un producto terminado ni mucho volumen de código.**

Tiempo sugerido por quien entrega el ejercicio: 4 a 5 horas. Si una tarea excede ese tiempo, priorizar el alcance obligatorio, dejar fuera lo accesorio y documentar el motivo.

## 2. Alcance obligatorio

1. Un usuario puede consultar la disponibilidad de los recursos y reservar uno para un rango de fecha y hora.
2. El sistema impide que dos reservas se solapen para el mismo recurso.
3. Un usuario puede consultar y cancelar sus propias reservas.
4. Debe existir trazabilidad: qué ocurrió con una reserva y cuándo.
5. Deben existir al menos dos perfiles con vistas y permisos distintos:
   - Usuario.
   - Administrador, que gestiona recursos y puede liberar reservas.

## 3. Alcance opcional

Elegir como máximo dos opciones. Descartar explícitamente el resto y explicar el criterio.

- Reservas recurrentes.
- Capacidad y atributos del recurso (aforo, equipamiento).
- Aprobación previa para recursos restringidos.
- Check-in con liberación automática de no-shows.
- Lista de espera.
- Dashboard de utilización.
- Búsqueda y filtros.
- Múltiples sedes o husos horarios.

### Recomendación inicial de priorización

Para un MVP de 4–5 horas, implementar solo funcionalidades opcionales que refuercen el flujo central sin aumentar demasiado el riesgo. Una elección razonable sería:
- **Búsqueda y filtros básicos** por tipo, sede o nombre del recurso, si el tiempo alcanza.
- **Capacidad y atributos básicos** del recurso, solo si se pueden representar de forma sencilla.

No implementar de entrada recurrencias, lista de espera, check-in automático ni aprobaciones: agregan estados, reglas y casos límite. Dashboard también puede quedar fuera porque no es necesario para demostrar el flujo principal. Esta fue una propuesta inicial, no el alcance final: check-in/no-show se incorporó después como ampliación autorizada y la decisión vigente está documentada en `DECISIONS.md`.

## 4. Decisiones que el ejercicio deja al desarrollador

El enunciado permite decidir y documentar:
- Stack.
- Modelo de datos.
- Granularidad del calendario.
- Reglas de negocio: anticipación mínima, duración máxima y horario hábil.
- Autenticación (puede ser simulada).
- Despliegue local o remoto.
- Interfaz funcional y clara.

Si falta una definición, no bloquearse: elegir un supuesto razonable y registrarlo en `DECISIONS.md`.

## 5. Stack propuesto

Mantener el stack familiar y minimizar complejidad:

- **Frontend:** Next.js + TypeScript.
- **Backend:** NestJS + TypeScript.
- **Base de datos:** PostgreSQL.
- **ORM:** Prisma.
- **Validación:** DTOs + `class-validator` / `class-transformer` en NestJS.
- **Testing:** Jest para pruebas unitarias e integración; opcionalmente Playwright si el tiempo lo permite.
- **Entorno local:** Docker Compose para PostgreSQL y servicios necesarios.
- **Autenticación:** autenticación simulada con usuarios y roles predefinidos, si no se requiere un proveedor real.

Evitar microservicios. Para este alcance, un monolito modular o una API NestJS pequeña es suficiente. No agregar Redis, colas, LangChain, RAG ni agentes: no resuelven el problema central del ejercicio.

Si el repositorio ya tiene una estructura o stack iniciado, inspeccionarlo antes de cambiarlo y conservar las decisiones existentes que sean razonables.

## 6. Modelo de dominio sugerido

Entidades mínimas:

### User
- `id`
- `name`
- `email`
- `role` (`USER` o `ADMIN`)
- `createdAt`

### Resource
- `id`
- `name`
- `type` (por ejemplo `MEETING_ROOM`, `AV_EQUIPMENT`, `VISITOR_PARKING`)
- `site` o `siteId`
- `description` opcional
- `active`
- `createdAt`
- `updatedAt`

### Reservation
- `id`
- `resourceId`
- `userId`
- `startAt`
- `endAt`
- `status` (por ejemplo `CONFIRMED`, `CANCELLED`, `RELEASED`)
- `createdAt`
- `updatedAt`

### ReservationEvent (auditoría)
- `id`
- `reservationId`
- `actorUserId`
- `eventType` (por ejemplo `CREATED`, `CANCELLED`, `RELEASED`)
- `details` JSON opcional
- `createdAt`

La auditoría debe ser append-only desde la aplicación: al crear, cancelar o liberar una reserva, insertar el evento correspondiente en la misma transacción que modifica la reserva.

No sobre-diseñar. Si se decide simplificar la auditoría, documentar qué información queda registrada y qué limitación se acepta.

## 7. Regla crítica: impedir solapamientos

La disponibilidad se consulta para orientar al usuario, pero **la consulta previa no garantiza que el recurso siga libre cuando se confirma la reserva**. Dos usuarios pueden intentar reservar el mismo recurso simultáneamente.

### Regla de solapamiento

Dos intervalos `[startAt, endAt)` se solapan si:

`existing.startAt < requested.endAt AND existing.endAt > requested.startAt`

Usar intervalos semiabiertos `[inicio, fin)`: una reserva que termina a las 10:00 permite otra que empieza exactamente a las 10:00.

### Enfoque recomendado en PostgreSQL

La protección más robusta es una restricción de exclusión (`EXCLUDE`) sobre:
- El mismo `resource_id`.
- Rangos de tiempo que se solapen.
- Solo reservas activas/confirmadas (no canceladas ni liberadas).

PostgreSQL puede implementar esto con `tstzrange` y `btree_gist`. Prisma no modela todas las restricciones avanzadas de PostgreSQL directamente; puede ser necesario añadir una migración SQL manual y verificar que Prisma no la elimine.

Alternativa aceptable para un ejercicio pequeño: transacción con bloqueo de fila del recurso (`SELECT ... FOR UPDATE`), comprobar solapamiento e insertar dentro de la misma transacción. Es importante bloquear una fila estable del recurso, no solo las reservas existentes, porque puede no haber ninguna reserva que bloquear todavía.

No confiar únicamente en:
1. Consultar disponibilidad.
2. Si parece libre, insertar.

Eso tiene una condición de carrera.

### Qué ocurre si dos personas reservan al mismo tiempo

- La base de datos serializa o rechaza una de las operaciones conflictivas.
- Una reserva se confirma.
- La otra recibe un error de conflicto controlado (HTTP 409), con un mensaje indicando que el recurso ya no está disponible para ese horario.
- Nunca responder éxito a ambas solicitudes.

Agregar una prueba de integración concurrente si el tiempo lo permite.

## 8. Reglas de negocio iniciales (supuestos a documentar)

Propuesta simple, ajustable si el enunciado o la interfaz sugieren otra cosa:

- Fechas almacenadas en PostgreSQL como `timestamptz` y tratadas en UTC internamente.
- Mostrar horarios en la zona local de la sede; si no se implementan múltiples sedes, fijar una zona horaria y documentarla.
- `startAt` debe ser anterior a `endAt`.
- No permitir reservas en el pasado.
- Anticipación mínima: 15 minutos.
- Duración máxima: 4 horas.
- Horario hábil: lunes a viernes, 08:00–19:00.
- Cancelación permitida al propietario; administrador puede liberar reservas.
- No permitir reservar recursos inactivos.
- Las reservas canceladas/liberadas no bloquean disponibilidad.
- Responder con errores claros y códigos HTTP apropiados.

Estos valores son **supuestos propuestos**, no datos establecidos por el enunciado. Ajustarlos si se detecta una razón mejor y registrarlos en `DECISIONS.md`.

## 9. Autenticación y autorización

La autenticación puede ser simulada según el enunciado.

Implementación simple:
- Usuarios seed: uno `USER` y uno `ADMIN`.
- Selector o mecanismo de sesión de demo claramente identificado como simulado.
- En backend, resolver el usuario actual desde el mecanismo elegido.
- No confiar en `userId` enviado libremente por el frontend para determinar el propietario.

Autorización:
- `USER`: ver recursos, consultar disponibilidad, crear reservas, listar sus propias reservas y cancelar las propias.
- `ADMIN`: gestionar recursos y liberar reservas; puede consultar reservas según la vista administrativa definida.
- Verificar ownership en el backend para cada lectura o mutación.
- No basta con ocultar botones en frontend.

## 10. API sugerida

Ajustar rutas y nombres a la implementación real.

- `GET /resources` — listar recursos activos.
- `GET /resources/:id/availability?from=...&to=...` — consultar disponibilidad.
- `POST /reservations` — crear reserva.
- `GET /reservations/me` — reservas del usuario actual.
- `POST /reservations/:id/cancel` — cancelar reserva propia.
- `GET /admin/reservations` — vista administrativa.
- `POST /admin/reservations/:id/release` — liberar reserva.
- `POST /admin/resources` — crear recurso.
- `PATCH /admin/resources/:id` — actualizar o desactivar recurso.

Validar DTOs, fechas, duración, estado y permisos. La creación debe manejar la colisión de concurrencia en base de datos y convertirla en HTTP 409.

## 11. Interfaz mínima

Priorizar una interfaz clara y funcional sobre el diseño visual complejo.

Vistas recomendadas:
1. **Disponibilidad / recursos:** lista de recursos, selector de fecha y rango horario, indicador de disponibilidad.
2. **Crear reserva:** confirmar recurso, fecha y hora.
3. **Mis reservas:** próximas e históricas, con acción de cancelar cuando corresponda.
4. **Administración:** crear/editar/desactivar recursos y consultar/liberar reservas.

Estados de interfaz:
- Cargando.
- Sin resultados.
- Error de validación.
- Conflicto de reserva (409).
- Reserva creada.
- Reserva cancelada/liberada.

No mostrar disponibilidad como garantizada hasta que la creación se confirme en backend.

## 12. Estrategia de calidad

El objetivo no es cobertura completa; es poner el esfuerzo donde existe mayor riesgo.

### Prioridad alta
- Crear reserva con datos válidos.
- Rechazar `startAt >= endAt`.
- Rechazar reservas pasadas o que incumplan reglas de negocio.
- Rechazar solapamiento en el mismo recurso.
- Permitir reservas contiguas cuando una termina justo cuando otra comienza.
- Permitir reservas simultáneas en recursos diferentes.
- Dos intentos concurrentes por el mismo recurso y horario: solo uno debe tener éxito.
- Usuario no puede ver ni cancelar reservas ajenas.
- Usuario no puede ejecutar acciones administrativas.
- Administrador puede liberar una reserva.
- Cancelar/liberar debe liberar el horario.
- Registrar eventos de auditoría.

### Pruebas recomendadas
- Unitarias: reglas de validación y detección de intervalos.
- Integración: endpoints con PostgreSQL real y transacciones.
- E2E mínimo: usuario consulta, reserva, ve y cancela.
- Concurrencia: dos solicitudes simultáneas para el mismo recurso.

### Qué no probaría en este ejercicio
- Carga de 800 usuarios o pruebas de estrés completas.
- Recuperación ante caída de múltiples regiones.
- Recurrencias, notificaciones y funcionalidades opcionales descartadas.

Explicar estas limitaciones en la estrategia de calidad.

## 13. Entregable `DECISIONS.md`

Debe responder explícitamente:

1. Modelo de datos y por qué se eligió.
2. Cómo se resolvió la regla de no-solapamiento.
3. Qué sucede cuando dos personas reservan el mismo recurso al mismo tiempo.
4. Qué opciones del alcance opcional se eligieron y cuáles se descartaron, con razones.
5. Qué se rompería o rediseñaría para escalar a:
   - 200 recursos.
   - 10 sedes.
   - 20.000 reservas al mes.
6. Qué deuda técnica se asumió conscientemente.

Ideas para la reflexión de escala:
- Índices por `resource_id`, `startAt`, `endAt` y estado.
- Paginación y filtros en consultas administrativas.
- Multi-sede y zonas horarias explícitas.
- Métricas de latencia, errores y conflictos.
- Backups, restauración y migraciones.
- Posible caché solo para lecturas no críticas; nunca usar caché como autoridad para confirmar disponibilidad.
- La base de datos sigue siendo la fuente de verdad para evitar solapamientos.

No afirmar que 20.000 reservas mensuales requieren microservicios automáticamente. Medir antes de dividir el sistema.

## 14. Entregable `AI-USAGE.md`

Ser transparente. Documentar:
- Herramientas de IA utilizadas y modelos.
- Cómo se entregó contexto al agente (este archivo, instrucciones del repositorio, tareas pequeñas).
- Qué tareas se delegaron completamente.
- Qué código o decisiones fueron revisados manualmente.
- Qué salida del agente fue rechazada y por qué.
- Qué pruebas se ejecutaron para validar el código generado.

No inventar usos ni rechazos. Completar el documento con lo que realmente suceda durante el desarrollo.

## 15. Plan de ejecución recomendado (4–5 horas)

### Fase 1 — Inspección y plan (20–30 min)
- Revisar estructura, scripts y dependencias.
- Confirmar stack y arquitectura.
- Crear un plan breve de tareas.
- Registrar supuestos iniciales en `DECISIONS.md`.

### Fase 2 — Backend y datos (90–120 min)
- Crear esquema Prisma y migración.
- Seed de usuarios, roles y recursos.
- Implementar recursos, disponibilidad y reservas.
- Implementar protección de solapamiento en PostgreSQL.
- Implementar cancelación, liberación y auditoría.
- Validar ownership y roles.

### Fase 3 — Frontend (60–90 min)
- Vistas de recursos/disponibilidad.
- Crear reserva.
- Mis reservas y cancelación.
- Vista administrativa mínima.

### Fase 4 — Calidad y documentación (45–60 min)
- Ejecutar lint, typecheck, tests y build.
- Probar el flujo completo.
- Probar concurrencia y permisos.
- Revisar errores de interfaz.
- Completar `DECISIONS.md`, `AI-USAGE.md` y README.
- Verificar instrucciones limpias para levantar el proyecto.

Si el tiempo se agota, priorizar backend correcto, regla de no-solapamiento, permisos, flujo principal y documentación. Reducir adornos de UI antes que sacrificar integridad de datos.

## 16. Instrucciones de trabajo para Codex

Trabaja como ingeniero senior responsable de la calidad del resultado.

1. Primero inspecciona el repositorio y sus convenciones. No sobrescribas archivos ni cambies stack sin justificarlo.
2. Antes de implementar, presenta un plan pequeño con tareas, archivos afectados, riesgos y criterios de aceptación.
3. Mantén el alcance acotado al ejercicio. No agregues funcionalidades no solicitadas.
4. Implementa en pasos pequeños y verificables.
5. No inventes requisitos. Si falta información, elige un supuesto conservador y documenta el motivo en `DECISIONS.md`.
6. Prioriza integridad de datos, concurrencia, autorización y trazabilidad.
7. No resuelvas la prevención de solapamientos solamente con una comprobación previa desde la aplicación.
8. No confíes en validaciones del frontend para seguridad o reglas de negocio.
9. No agregues microservicios, agentes de IA, RAG, Redis o colas sin una necesidad demostrable para este problema.
10. Escribe pruebas para reglas críticas, especialmente concurrencia, ownership y roles.
11. Ejecuta los comandos disponibles de lint, typecheck, tests y build. Informa exactamente cuáles pasaron y cuáles no.
12. No afirmes que algo fue probado si no ejecutaste la prueba.
13. No ocultes errores ni desactives tests para conseguir un build verde.
14. Mantén `README.md`, `DECISIONS.md` y `AI-USAGE.md` actualizados.
15. Antes de terminar, revisa el diff, busca secretos, código muerto, `TODO` importantes y errores de autorización.
16. No hagas commit ni push sin autorización explícita del usuario.

### Criterios de aceptación finales

- El proyecto puede levantarse siguiendo el README.
- Un usuario puede consultar disponibilidad y reservar un recurso.
- Dos reservas solapadas del mismo recurso no pueden confirmarse.
- Dos reservas contiguas sí pueden confirmarse.
- El usuario puede ver y cancelar solamente sus reservas.
- El administrador puede gestionar recursos y liberar reservas.
- Los cambios relevantes quedan auditados.
- Hay pruebas ejecutables para los casos críticos.
- `DECISIONS.md` explica las decisiones y los supuestos.
- `AI-USAGE.md` describe el uso real de IA, sin afirmaciones inventadas.
- La entrega distingue claramente funcionalidades implementadas y limitaciones conocidas.

---

## 17. Nota para la defensa técnica

Debes poder explicar con tus propias palabras:

- Por qué la base de datos es la última barrera contra reservas duplicadas.
- Qué condición de carrera ocurre si dos usuarios consultan disponibilidad simultáneamente.
- Por qué una restricción de exclusión o bloqueo transaccional es más seguro que una consulta seguida de un `INSERT` sin protección.
- Cómo se diferencia autenticación de autorización.
- Cómo se garantiza que un usuario no modifique reservas de otro.
- Qué eventos quedan en la auditoría.
- Por qué elegiste un MVP y qué dejaste fuera.
- Qué revisarías antes de escalar a múltiples sedes.

**Principio rector:** entregar un MVP pequeño, coherente, seguro en sus reglas críticas y fácil de explicar. La calidad de las decisiones importa más que la cantidad de funcionalidades o líneas de código.
