# Diseño de Librería Punto Aparte

La SPA aplica los tokens de la referencia Steep a las vistas de gestión de saldo. La interfaz usa un tema claro de papel blanco, texto tinta y superficies grises suaves. La tarjeta de saldo en Caja y la métrica de saldo disponible en Panel concentran el acento melocotón. Las etiquetas de movimientos, los signos, la trama del gráfico y los mensajes de error permiten reconocer cada estado.

## Tipografía y componentes

- Source Serif 4 compone los titulares y el saldo principal. Inter Variable se usa en controles, tablas y texto de interfaz. Ambas fuentes se sirven desde la SPA.
- La navegación se sitúa arriba en escritorio y tablet. En móvil se abre como cajón, con foco en el botón de cierre y devolución del foco con Escape. El buscador global conserva Ctrl+K.
- Las tarjetas neutras tienen un radio de 24 px y los campos uno de 16 px. Las acciones principales usan una píldora tinta y las secundarias una píldora de contorno. Los desplegables y diálogos tienen sombras suaves.
- El contenido tiene un ancho máximo de 1200 px. Las tablas anchas se desplazan dentro de su región y el ticket tiene estilos específicos de impresión.

Los valores del tema y sus roles de interfaz están en `src/styles/variables.css`. Los estilos compartidos, las reglas de adaptación, la preferencia de movimiento reducido y los estilos de impresión están en `src/styles/global.css`.
