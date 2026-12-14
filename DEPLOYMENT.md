# Despliegue y CI/CD

La solución propuesta usa **Railway** para la API NestJS y PostgreSQL, **Vercel** para el frontend
Next.js y **GitHub Actions** como puerta de calidad. La infraestructura de Railway queda declarada
en [`.railway/railway.ts`](./.railway/railway.ts), no en el formato legado `railway.json`.

## Flujo automatizado

```text
Pull request -> GitHub Actions (lint + tipos + unit + e2e + builds)
             -> revisión y merge a main
             -> Vercel despliega frontend
             -> Railway espera CI, ejecuta migraciones y despliega API
             -> Railway valida GET /health antes de promover la versión
```

- Vercel genera previews para ramas y despliega producción desde `main`.
- Railway se conecta a `main` y debe tener **Wait for CI** activado.
- `prisma migrate deploy` corre como `preDeploy`; si falla, la nueva versión no arranca.
- El seed no corre automáticamente: contiene credenciales demo y debe ejecutarse solo cuando se
  quiera preparar este ejercicio técnico.
- Los cambios a `.railway/**` se planifican en el PR y se aplican al fusionarlo mediante
  `.github/workflows/railway-config.yml`.

## Preparación única

### 1. Railway

1. Crear un proyecto vacío llamado `soclifar` y enlazarlo con el repositorio.
2. Crear en el ambiente `production` estas **Shared Variables**:

   ```dotenv
   JWT_SECRET=<salida de openssl rand -hex 32>
   FRONTEND_ORIGIN=https://URL-REAL-DE-VERCEL
   ```

   Para el primer despliegue se puede usar temporalmente `https://placeholder.invalid` como
   `FRONTEND_ORIGIN`; se reemplaza al conocer el dominio final de Vercel.

3. Instalar Railway CLI, autenticar y enlazar el directorio:

   ```bash
   railway login
   railway link
   railway config plan
   railway config apply
   ```

4. En `backend-api > Settings`, generar un dominio público y activar **Wait for CI**.
5. Crear un Project Token para `production` y guardarlo en GitHub como el secret
   `RAILWAY_TOKEN`. Nunca se escribe el token en el repositorio.
6. Mantener `CHECK_IN_ENABLED=false` durante el primer despliegue que introduce check-in/no-show.
   Cuando backend y frontend estén promovidos, cambiarlo a `true` y redeployar la API. Las reservas
   anteriores permanecen exentas mediante `check_in_required=false`.

La configuración crea PostgreSQL y conecta `DATABASE_URL` por la red privada. Railway inyecta
`PORT`; la API ya escucha esa variable.

### 2. Vercel

1. Importar `Eduvinte/SoclifarTest` como proyecto.
2. Elegir `frontend` como **Root Directory** y `main` como **Production Branch**.
3. Configurar en Production y Preview:

   ```dotenv
   NEXT_PUBLIC_API_URL=https://DOMINIO-DEL-BACKEND.up.railway.app
   ```

4. Desplegar y copiar el dominio definitivo.
5. Reemplazar `FRONTEND_ORIGIN` en Railway por ese origen exacto, con esquema `https://`, y
   redeployar `backend-api`.

Los previews de Vercel tienen dominios diferentes. Como CORS usa una lista exacta, un preview que
necesite login debe tener su origen agregado explícitamente a `CORS_ORIGINS` o usar un dominio
estable de staging. No se permite `*` porque la sesión usa cookies con credenciales.

### 3. Datos de demostración (opcional, una vez)

Con el proyecto Railway enlazado al servicio `backend-api`:

```bash
railway run npm run db:seed
```

El seed es idempotente para usuarios y recursos base, pero no forma parte del CD de producción.

## Variables por plataforma

| Variable               | Plataforma              | Secreto | Propósito                                     |
| ---------------------- | ----------------------- | ------: | --------------------------------------------- |
| `DATABASE_URL`         | Railway                 |      Sí | Referencia privada al PostgreSQL del proyecto |
| `JWT_SECRET`           | Railway Shared Variable |      Sí | Firma de access tokens                        |
| `JWT_ACCESS_TTL`       | Railway IaC             |      No | 900 segundos                                  |
| `JWT_REFRESH_TTL_DAYS` | Railway IaC             |      No | 7 días                                        |
| `CORS_ORIGINS`         | Railway                 |      No | Orígenes frontend exactos separados por coma  |
| `NODE_ENV`             | Railway IaC             |      No | Activa cookie `Secure; SameSite=None`         |
| `CHECK_IN_ENABLED`     | Railway servicio API    |      No | Activa check-in para reservas nuevas          |
| `NEXT_PUBLIC_API_URL`  | Vercel                  |      No | URL pública HTTPS de la API                   |
| `RAILWAY_TOKEN`        | GitHub Actions          |      Sí | Plan/aplicación de infraestructura            |

## Sesión entre Vercel y Railway

En local la cookie de refresh usa `SameSite=Lax` sin `Secure`. En producción usa
`SameSite=None; Secure`, necesario porque frontend y API están en sitios distintos. Se mantiene
`httpOnly`, `path=/auth`, CORS con orígenes exactos y `credentials: true`.

Con dominios propios se recomienda `app.dominio.cl` y `api.dominio.cl`; reduce dependencia de los
dominios de proveedor, aunque la política de cookie anterior sigue siendo válida.

## Rollback y operación

- Vercel permite promover un deployment anterior sin cambiar la base de datos.
- Railway conserva deployments anteriores para redeploy, pero las migraciones deben ser
  compatibles hacia atrás durante un rollback.
- `/health` consulta PostgreSQL, por lo que Railway no promueve una API que arrancó sin poder usar
  su dependencia crítica.
- Para esta prueba basta una instancia. Antes de producción real faltan alertas, backups probados,
  rate limiting y una estrategia formal de migraciones expand/contract.
- El job de no-shows corre cada minuto dentro de NestJS. Su transición condicional es idempotente
  si Railway escala a más de una instancia; para mayor criticidad se movería a un scheduler durable
  con alerta sobre el último ciclo exitoso.
