# AI-USAGE.md — Uso real de IA en este ejercicio

Transparencia sobre qué se usó, cómo se estructuró el trabajo, qué se delegó y qué se revisó.

## Herramientas y modelos

- **Codex con Astra 6** para la planificación: análisis del enunciado, priorización del alcance,
  comparación de alternativas, identificación de riesgos y definición de criterios de aceptación.
- **Codex con GPT 5.6** para el desarrollo: scaffold, implementación, pruebas, correcciones y
  documentación del proyecto.
- Fecha principal de la sesión de desarrollo: 4 de diciembre de 2026; ampliación de check-in/no-show:
  14 de diciembre de 2026.

## Cómo se entregó y estructuró el contexto

1. El PDF original del ejercicio se mantuvo como fuente de verdad para requisitos, alcance y
   entregables.
2. `docs/Contexto_Ejercicio_Tecnico_Soclifar.md` se utilizó como guía de trabajo ampliada. No es
   una copia equivalente del PDF: agrega propuestas, supuestos, riesgos, criterios de aceptación
   y un plan de ejecución para Codex.
3. Astra 6 organizó la planificación alrededor de los riesgos principales: no-solapamiento,
   concurrencia, ownership, roles y trazabilidad. El usuario revisó y aprobó las decisiones antes
   de pasar a implementación.
4. `AGENTS.md` consolidó las reglas del proyecto para que la implementación y las revisiones
   posteriores mantuvieran el mismo contexto.

## Decisiones tomadas durante la planificación

- Stack: monorepo con NestJS, Next.js, PostgreSQL y Prisma.
- Arquitectura: monolito modular; clean architecture en backend y capas
  Component → Hook → Service → HTTP client en frontend.
- Autenticación: JWT real con access token y refresh token rotatorio, en lugar de autenticación
  simulada, para demostrar autorización y ownership en un límite de confianza real.
- Regla crítica: prevalidación en la aplicación para una respuesta clara y restricción `EXCLUDE`
  en PostgreSQL como garantía final ante carreras.
- Opcionales iniciales: dashboard de utilización y filtros administrativos básicos. Check-in y
  no-show se planificaron e implementaron después, con autorización expresa para ampliar el alcance.
- Reglas de negocio: slots de 15 minutos, 15 minutos de anticipación, duración máxima de 4 horas
  y horario laboral de Santiago.

## Qué se delegó a Codex con GPT 5.6

- Scaffold del monorepo, workspaces y Docker Compose.
- Backend: autenticación, recursos, reservas, auditoría, dashboard, manejo de errores y migración
  SQL manual para la restricción de exclusión.
- Frontend: disponibilidad, creación y cancelación de reservas, administración, dashboard y
  estados de carga/error/resultado vacío.
- Pruebas unitarias y e2e, incluido el caso concurrente de dos reservas para el mismo intervalo.
- Primera redacción de `README.md`, `DECISIONS.md`, `TESTING.md`, `AGENTS.md` y este documento.

## Intervenciones y revisión humana

- El usuario definió el objetivo, eligió entre las alternativas propuestas y aprobó el alcance y
  las decisiones arquitectónicas antes del desarrollo.
- Las decisiones sensibles —JWT real, dashboard, reglas horarias y separación frontend/backend—
  se discutieron como trade-offs, no se adoptaron automáticamente por una salida del modelo.
- El resultado se revisó contra el enunciado original y se corrigieron inconsistencias entre la
  documentación, los scripts de arranque y la implementación.

## Alternativas y salidas descartadas

- Autenticación simulada: era válida para el enunciado, pero se descartó para demostrar roles y
  ownership desde una identidad autenticada en backend.
- Implementación solo con Next.js full-stack: se descartó porque se eligió separar explícitamente
  la API NestJS del frontend.
- Recurrencias, aprobaciones y lista de espera se descartaron porque agregan políticas y casos
  límite que no fortalecen la regla central del ejercicio. Check-in se reconsideró posteriormente
  al recibir autorización para una evolución funcional del MVP.
- Aproximaciones que confiaban únicamente en consultar disponibilidad antes del `INSERT`: se
  descartaron por la condición de carrera.

## Correcciones realizadas durante la implementación

- Se ajustaron versiones de Prisma, NestJS y ESLint para la versión de Node del proyecto.
- Los DTO de fechas pasaron a `@Type(() => Date)` + `@IsDate` para validar el valor transformado.
- Se corrigió la inyección de puertos TypeScript con tokens explícitos de NestJS.
- El mapeo de la violación `EXCLUDE` se adaptó al error real emitido por Prisma (`23P01`).
- La migración de check-in se dividió en dos porque PostgreSQL exige confirmar valores nuevos de
  un enum antes de utilizarlos en una restricción parcial.
- Se corrigieron supuestos de offset de `America/Santiago` y se probaron UTC-3/UTC-4.
- Se corrigió un e2e de liberación administrativa que seleccionaba una reserva de otro recurso.
- Las lecturas del reloj se movieron al ciclo de vida del cliente para evitar fallos de prerender.
- La raíz de Turbopack se configuró con una ruta absoluta para desarrollo en el monorepo; el build
  de producción usa Webpack explícitamente para mantener un comando reproducible en entornos que
  restringen los procesos auxiliares de Turbopack.

## Pruebas ejecutadas para validar el código generado

- Backend unitario: **55/55** pruebas.
- Backend e2e contra PostgreSQL real: **32/32** pruebas, incluyendo concurrencia
  (**un 201 y un 409**), auth, roles, ownership, auditoría y dashboard.
- Backend y frontend: typecheck, lint y build.
- Verificación manual del flujo principal y smoke tests de API para login, reglas de negocio,
  permisos, liberación y dashboard.

Las cantidades anteriores describen la validación realizada durante el desarrollo. Los comandos
reproducibles están documentados en `TESTING.md`.
