# spa-libreriapuntoaparte

Interfaz React y TypeScript de Librería Punto Aparte. El backend está en `libreria-punto-aparte` y los contratos y el despliegue en `app-hub`.

## Servicio generado desde app-hub

`api-contract.json` fija el repositorio, la revisión del contrato y la versión de OpenAPI Generator. `npm run api:generate` descarga ese OpenAPI y genera los servicios TypeScript Fetch y los modelos en `src/generated/app-hub`. Los componentes utilizan `libreriaApi`, definido en `src/api/client.ts`, que importa esas clases generadas. Las rutas de las peticiones y descargas proceden del contrato.

La construcción, las pruebas y el servidor de desarrollo ejecutan la generación automáticamente. Se necesita Node 22 y Java 17 o posterior para generar el cliente. La imagen Docker incluye estas herramientas durante la construcción.

```sh
npm ci
npm run dev
npm test
npm run build
```

Vite sirve en `http://localhost:5173` y reenvía `/api/` al backend en `http://localhost:8080`. La salida de producción está en `dist`. Nginx sirve esos archivos y reenvía la API al servicio `app:8080` de Compose.

## Despliegue

El Dockerfile genera el cliente desde la revisión fijada, ejecuta las pruebas y construye la SPA. El repositorio app-hub configura los contenedores de SPA, backend y MySQL para PRE y PRO. Al compartir origen se conservan las cookies del operario, las importaciones y las descargas.

El primer acceso pide el nombre del operario. El menú permite cambiarlo en puestos compartidos. El navegador recuerda la selección mediante la cookie del backend.

## Pruebas de navegador

Con un despliegue temporal en marcha, configura `E2E_BASE_URL` y ejecuta `npm run test:e2e`. `PW_CHANNEL=msedge` permite usar el Edge instalado. Sin `E2E_BASE_URL`, Playwright arranca Vite y utiliza el backend local. Las pruebas utilizan datos ficticios y requieren una base MySQL de pruebas.

## Cambios de contrato

Actualiza primero el OpenAPI en app-hub y fija su nueva revisión tanto en `api-contract.json` como en `backend/pom.xml` del backend. Los archivos generados se regeneran durante la construcción.
