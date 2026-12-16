# spa-libreriapuntoaparte

Interfaz React 18 + Vite + TypeScript de Librería Punto Aparte (mostrador de una papelería: clientes con saldo prepago, caja, libro de movimientos, auditoría, importaciones, ajustes y copias, panel). Es una SPA sin estado propio: toda la lógica y los datos viven en el backend.

## Relación con el resto de repositorios

| Repositorio | Papel |
|---|---|
| `libreria-punto-aparte` | Backend Java 21 / Spring / MySQL. Implementa el contrato. |
| `app-hub` | Contrato OpenAPI (`apps/libreria-punto-aparte/openapi.yaml`) y despliegue (compose, Caddy). |
| este repo | SPA. El cliente TypeScript se **genera** desde el contrato; no se edita a mano. |

`api-contract.json` fija repositorio, revisión del contrato y versión de OpenAPI Generator. `npm run api:generate` descarga ese OpenAPI y genera `src/generated/app-hub` (ignorado por git). Si el contrato fijado no cambió y el cliente existe, se omite (`npm run api:generate -- --force` lo regenera). `src/api/client.ts` expone `libreriaApi` con los servicios generados.

Para cambiar el contrato: actualiza primero el OpenAPI en app-hub y fija la nueva revisión en `api-contract.json` y en `backend/pom.xml` del backend.

## Arranque local

Requisitos: Node 22+ y Java 17+ (solo para generar el cliente; el generador es un `.jar`).

```sh
npm ci
npm run dev          # http://localhost:5173, /api se reenvía a http://localhost:8080
npm run typecheck
npm test             # Vitest (importes, idempotencia, gráfico, avisos)
npm run build        # tsc + vite build -> dist/
npm run test:e2e     # Playwright, necesita backend (ver abajo)
```

Con el backend en `localhost:8080` (Spring valida Host/Origin; el proxy de Vite los presenta como el propio backend). El acceso pide usuario y contraseña. La sesión se conserva durante 24 horas mediante cookie HttpOnly; la SPA no almacena credenciales ni tokens en localStorage. En el primer acceso se exige cambiar la contraseña temporal y guardar códigos de recuperación. «Mi cuenta / Cerrar sesión» permite gestionar la contraseña, regenerar códigos o salir. El administrador dispone de la página «Usuarios» para gestionar cuentas y permisos.

### E2E

`E2E_BASE_URL` apunta a un despliegue/servidor ya levantado; sin ella Playwright arranca `npm run dev`. `PW_CHANNEL=msedge` usa el Edge instalado si `playwright install` no puede descargar Chromium. Las pruebas crean datos ficticios: usa una base MySQL **de pruebas** (MySQL 8.4 con `--log-bin-trust-function-creators=1`).

## Docker

```sh
docker build -t spa-libreriapuntoaparte .
docker run --rm -p 8081:8080 --network <red-del-backend> -e API_UPSTREAM=http://app:8080 spa-libreriapuntoaparte
```

Imagen multietapa: `api` (Node + JRE, solo genera el cliente; Java no llega a la imagen final) → `build` (`npm ci`, `npm test`, `npm run build`) → `nginxinc/nginx-unprivileged` (usuario 101, puerto 8080).

- `nginx/default.conf.template` se procesa con envsubst al arrancar. `API_UPSTREAM` (por defecto `http://app:8080`) es el destino de `/api/`. Se resuelve al arrancar: el backend debe ser alcanzable por ese nombre.
- La plantilla se escribe en `/tmp`, así que funciona con `read_only: true` y `tmpfs: /tmp` como en el compose de app-hub.
- `/healthz` responde `200 ok` sin tocar el backend; el `HEALTHCHECK` lo usa.
- Cabeceras (`nginx/security-headers.conf`): CSP `default-src 'self'`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP. HSTS lo pone el borde (Caddy).
- gzip; `/assets/*` con `immutable` a un año; `index.html` y el resto con `no-cache`.

## Diseño

Ver `DESIGN.md` (tokens, tema claro/oscuro, decisiones y guías aplicadas) y `VERIFICACION.md` (qué se ha ejecutado de verdad).


## Contrato y verificación de autenticación

La fuente es `apps/libreria-punto-aparte/openapi.yaml` en App Hub; `api-contract.json` fija el commit compartido con el backend. Para probar cambios coordinados antes de publicar ese commit:

```sh
APPHUB_CONTRACT_FILE=../app-hub/apps/libreria-punto-aparte/openapi.yaml npm run api:generate -- --force
npm test
npm run build
```

Las pruebas E2E requieren una base aislada con `admin` ya activado y los códigos iniciales generados. Configura `E2E_ADMIN_PASSWORD` con su contraseña; el valor por defecto es exclusivamente para pruebas. Permiten usar un backend local alternativo con `API_PROXY_TARGET` y Chromium instalado con `PW_EXECUTABLE_PATH`:

```sh
API_PROXY_TARGET=http://localhost:8188 E2E_ADMIN_PASSWORD='<contraseña de pruebas>' PW_EXECUTABLE_PATH=/usr/bin/chromium npm run test:e2e -- --grep 'recuerda la sesión|usuarios: alta'
```

Las pruebas de autenticación comprueban persistencia tras recargar, logout, alta de usuarios, cambio obligatorio, generación de códigos y denegación de administración a usuarios de consulta en escritorio, tablet y móvil.
