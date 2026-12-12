# Papelería: sistema visual y decisiones de frontend

Interfaz de trabajo para un mostrador: rapidez, legibilidad de importes y cero ambigüedad al tocar dinero. No es una landing. Identidad: caja densa, importes en céntimos enteros con `tabular-nums`, ticket de 72 mm, fuentes locales (CSP `default-src 'self'`).

## Tokens (`src/styles/global.css`)

- Colores en **oklch**, definidos como pares claro/oscuro (`--x-l` / `--x-d`) y combinados con `light-dark()`; respaldo con `@media (prefers-color-scheme: dark)` si no hay soporte. `color-scheme: light dark` en `:root`, `<meta name="color-scheme">` y `theme-color` por esquema. Tema automático según el sistema, sin conmutador (la guía `dark-mode` indica que la mayoría de sitios no lo necesitan).
- Acento verde azulado, ámbar para consumos, rojo para peligro. Los consumos llevan además **trama** en el gráfico y etiquetas de texto (no solo color).
- Contraste comprobado con un script propio (oklch → sRGB → WCAG): texto ≥ 4,5:1 y bordes de control/gráficos ≥ 3:1 en ambos temas. `prefers-contrast: more` refuerza bordes y texto secundario; `forced-colors` tiene colores de sistema en foco, botones, barras y navegación activa.
- Capas de cascada: `reset, tokens, base, components, layout, motion, print`. CSS nativo con anidamiento; sin librerías de UI. Instrument Sans local (`@fontsource`), `text-wrap: balance` en títulos y `pretty` en párrafos.

## Guías de modern-web-guidance aplicadas

| Guía | Aplicación |
|---|---|
| `dark-mode`, `color` | tokens oklch, `light-dark()`, `color-scheme`, `accent-color`, `scrollbar-color`, forced-colors, prefers-contrast |
| `dialog` | `<dialog>` modal nativo (`showModal`) para nuevo cliente y anulación; `:modal`, `overscroll-behavior: contain` en dialog y `::backdrop`; transición con `@starting-style` |
| Popover API / anchor positioning | panel de atajos con `popover` + `popovertarget`; anclado con `position-area` y `position-try-fallbacks`, con respaldo `position: fixed` |
| `same-document-transitions` | router de datos (`createHashRouter`) y prop `viewTransition` en enlaces; sidebar/topbar con nombre propio para que solo el contenido haga fundido; anulado con `prefers-reduced-motion`. Sin soporte, navegación sin animación |
| container queries / `css-layout` | `.panel` es contenedor (saldo, segmentados y acciones se adaptan a su ancho); tarjetas del panel con `subgrid`; `auto-fit/minmax` |
| `validate-input-after-interaction`, `accessible-error-announcement` | `:user-invalid` (no `:invalid`) y `:has()` para la etiqueta; errores con `aria-invalid` + `role="alert"` |
| `form-fields-automatically-fit-contents` | `field-sizing: content` con mínimo/máximo en `textarea` (notas) |
| `skeleton` | `Skeleton`, `SkeletonCards`, `EmptyState`, `ErrorState` con reintento |
| `persistent-toast-notifications`, `accessibility` | avisos apilables en región `role="status"`, cierre de 44 px, pausa con puntero/foco. Los errores de un diálogo se muestran dentro de él (un modal deja inerte el resto) |
| `motion` | solo `transform`/`opacity`/`translate`, bajo `prefers-reduced-motion: no-preference`, y regla global que lo anula con `reduce` |
| `typography` | `text-wrap`, `clamp()` en títulos y saldo, `tabular-nums` |

No aplicado, con motivo: `scheduler.yield` / `break-up-long-tasks` (listas paginadas en servidor de 25–50 filas, sin tareas largas medidas); transiciones cross-document y scroll-driven (SPA de un solo documento con rutas hash).

`npx modern-web-guidance legacy-scan .` → 0 hallazgos (antes y después).

## Accesibilidad (WCAG 2.2 AA)

Skip link, landmarks, foco visible de 3 px, objetivos de 44 px, foco a `main` y título por vista tras navegar, drawer móvil con `inert`/Escape/foco devuelto, combobox con `aria-activedescendant`, tablas con `scope` y regiones con scroll enfocables, gráfico con elementos enfocables, texto equivalente y tabla de datos, `aria-live` en avisos y saldo.

## Gráfico del panel

`BarChart` (HTML/CSS): barras agrupadas sobre una escala redonda calculada en céntimos (`niceMax`), tooltip por hover/foco, scroll horizontal con muchos días y `<details>` con tabla. Sustituye a `recharts` (dependencia eliminada).

## Decisiones propias de una caja

- El importe se escribe como texto (`12,50`); el estado guarda **céntimos enteros**. Con la coma como único separador siempre es decimal: `1,234` es inválido.
- Botón deshabilitado mientras se envía e `Idempotency-Key` estable entre reintentos, renovada tras éxito.
- Avisos permanentes (sin backup, saldos que no cuadran, sin conexión) arriba con `role="alert"` o `note`.
- Ticket: `@media print` oculta la interfaz, fuerza tema claro y deja 72 mm.
- Rutas con hash: enlaces profundos sin fallback en el servidor.
- Atajos: `Ctrl/⌘ K` (buscar cliente), `?` (ayuda), `Esc`.

## Descartado

Plantillas `innerHTML` (riesgo XSS), librerías de UI/iconos/gráficos, CDN de fuentes, conmutador manual de tema.
