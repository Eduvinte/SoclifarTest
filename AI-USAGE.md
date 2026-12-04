# AI-USAGE.md — Uso real de IA en este ejercicio

Transparencia total: qué se usó, cómo, qué se delegó y qué se corrigió manualmente.
Sin afirmaciones inventadas.

## Herramientas y modelos

- **OpenCode** (CLI) con modelo **deepseek-v4-pro** (`opencode-go/deepseek-v4-pro`), trabajando
  sobre el directorio del proyecto con acceso a shell, archivos, web y sub-agentes.
- Fecha de la sesión de desarrollo: 4 de diciembre de 2026.

## Cómo se entregó contexto

1. El usuario adjuntó el PDF del enunciado (`02 Ejercicio técnico.pdf`). El modelo no soporta
   PDFs, así que **extraje el texto** del PDF por línea de comandos (zlib + CMap ToUnicode) y lo
   cotejé con el `Contexto_Ejercicio_Tecnico_Soclifar.md` del usuario: contenidos equivalentes.
2. El usuario proporcionó ese contexto MD, y **toda decisión de alcance/arquitectura se conversó
   y aprobó explícitamente antes de implementar** (stack NestJS+Next, auth JWT real con refresh
   rotatorio, screaming architecture + capas Component/Hook/Service/Infra, clean architecture,
   design system con Tailwind v4 + shadcn/ui, regla de reutilización de componentes, dashboard
   como opcional elegido, granularidad 15 min).
3. Se creó `AGENTS.md` (escrito por la IA, dictado por las decisiones del usuario) como fuente de
   verdad para esta y futuras sesiones.

## Qué se delegó completamente al agente

- Scaffold del monorepo (workspaces, docker-compose, NestJS 11, Next 16, Prisma, shadcn).
- Implementación íntegra del backend (clean architecture: auth con JWT + refresh rotatorio,
  resources, reservations con auditoría, dashboard, filtro de errores) y del frontend (todas las
  features y rutas), siguiendo el plan aprobado.
- Migración SQL manual del EXCLUDE (`btree_gist`) y verificación en la DB.
- Escritura de los tests unitarios y e2e (incluido el test de concurrencia).
- Redacción de `README.md`, `DECISIONS.md`, `TESTING.md` y este archivo.

## Intervenciones humanas / correcciones manuales relevantes

- **Todas las decisiones de producto/arquitectura fueron del usuario**, no del agente (ver lista
  arriba). El agente solo propuso opciones con recomendaciones.
- Correcciones técnicas detectadas durante la implementación (por la propia IA al verificar):
  - Node 20.11 obligó a bajar Prisma 7→6, `@nestjs/config` 12→4 y `@nestjs/jwt` 12→11 (ESM-only),
    y ESLint 10→9 en el frontend.
  - DTOs: `@IsISO8601` + `@Transform` valida después de transformar; se cambió a
    `@Type(() => Date)` + `@IsDate` (la capa de dominio valida fechas inválidas).
  - Errores de rutas relativas con `moduleResolution: nodenext` y DI: los puertos (interfaces)
    requieren `@Inject(token)` explícito — corregido en todos los módulos.
  - El error de Prisma por violación EXCLUDE es `PrismaClientUnknownRequestError` con `23P01`
    solo en el mensaje; el mapper se ajustó tras **verificarlo empíricamente** con un script.
  - Supuesto erróneo mío de zona horaria (enero = UTC-4) corregido tras fallar los tests:
    Chile estaba en DST (UTC-3) en esas fechas; los tests de borde DST se reescribieron contra
    los offsets reales por temporada (abril UTC-4 / septiembre UTC-3).
  - Test e2e "admin libera": elegía la reserva equivocada (misma hora, otro recurso) — se
    filtró por `resourceId`.
  - Next 16 bloquea `Date.now()` en prerender de client components: se movió la lectura del
    reloj a efectos de montaje en las vistas afectadas.
  - Turbopack en monorepo requiere `turbopack.root: ".."` en `next.config.ts`.
  - El shadcn actual usa `@base-ui/react` + paquete `cn` (no radix/clsx): se respetó el stack
    nuevo y solo se reubicaron los primitivos a `shared/ui/` con aliases actualizados.

## Qué salida del agente fue rechazada

- Nada funcional fue rechazado por el usuario. Se rechazaron internamente (y no se entregaron):
  una primera versión con autenticación simulada (el usuario pidió JWT real), el enfoque
  "solo Next.js full-stack" (el usuario eligió NestJS), y el uso de `Transform` con `IsISO8601`
  que fallaba la validación.

## Pruebas ejecutadas para validar el código generado

- Backend: `npx jest` → **47/47 unit** pasan (TimeRange, reglas con bordes DST, transiciones,
  use cases con ports mockeados, auth).
- Backend: `npm run test:e2e` → **28/28 e2e** pasan contra Postgres real (auth 401/403/rotación,
  flujo completo, 409 solapamiento, contiguas OK, cancelada no bloquea, ownership, transición
  ilegal, auditoría, **concurrencia 1×201 + 1×409**, dashboard, recursos admin).
- Backend: `npm run build`, `npx tsc --noEmit` sin errores.
- Frontend: `npx tsc --noEmit`, `npm run lint`, `npm run build` sin errores; páginas verificadas
  con HTTP 200 en dev server; CORS + cookie httpOnly verificados con curl entre :3000 y :4000.
- Smoke tests manuales vía API (curl/python) durante el desarrollo: login, reglas de negocio
  (granularidad, horario hábil, duración), roles 403, release, dashboard y el race real.
