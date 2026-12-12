# Verificación

Solo lo que se ejecutó realmente el 12/12/2026 en Windows (Node 24, Java 21, Docker 29, Microsoft Edge).

## Ejecutado

| Comprobación | Resultado |
|---|---|
| `npm run api:generate` (generación real desde el contrato fijado) y segunda ejecución | genera; la segunda se omite por el sello |
| `npm run typecheck` | OK |
| `npm test` (Vitest) | 25 de 25 antes del rediseño del gráfico/avisos; se añadieron tests (`barchart.test.tsx`) y se ejecutaron también dentro de `docker build` (etapa `build` con `npm test`) |
| `npm run build` | OK, JS 430 kB (129 kB gzip), CSS 31,7 kB |
| `modern-web-guidance legacy-scan .` | 0 hallazgos |
| Contraste oklch→WCAG de 18 pares por tema | todos cumplen (texto ≥ 4,5; bordes/gráficos ≥ 3) |
| `docker build` | OK. Contenedor arrancado con `--read-only --tmpfs /tmp --user 101 --cap-drop ALL`: healthy |
| nginx en ese contenedor | `/healthz` 200; cabeceras CSP/nosniff/Referrer/Permissions presentes; `/assets/*` `immutable` y gzip; `index.html` `no-cache`; `/clientes` cae en `index.html`; `/assets/nope.js` 404; `/api/v1/me` llega al backend (`{"operatorRequired":true}`) con `API_UPSTREAM` por variable |
| Playwright E2E (8 flujos × desktop/tablet/mobile = 24) con Edge contra backend real (imagen construida desde `libreria-punto-aparte` + MySQL 8.4 en Docker) | ver nota |

Nota E2E: no hubo una única pasada limpia de las 24. Pasadas: desktop 8/8; tablet+mobile 15/16 tras ajustar el punto de corte del menú (700 px, como antes) y renombrar el botón «Cerrar menú» (chocaba con el selector `Menú`); tras esperar `.workspace` tras `reload` en el primer test (condición de carrera) se repitió la suite completa: 23/24, con un fallo en «ajustes» (desktop) que no se reprodujo al repetirlo en los tres proyectos (3/3). Se considera una intermitencia por tiempo de carga, no investigada más a fondo.

Revisión visual: capturas de Caja y Panel (claro/oscuro) revisadas a mano en escritorio; tablet/móvil solo por las pruebas automáticas de desbordamiento.

## No verificado

- Firefox y Safari (los fallbacks de View Transitions, anchor positioning, `field-sizing` se basan en las guías, no en pruebas).
- Lector de pantalla y herramienta tipo axe; solo foco/teclado por Playwright.
- Impresión real del ticket de 72 mm.
- Los workflows de `.github` (no tocados).
- `npm ci` completo en limpio dentro del host: lo hace `docker build` (OK); el repo no se reinstaló localmente tras `npm uninstall recharts`.
- Tests del backend (fuera de este repo).
