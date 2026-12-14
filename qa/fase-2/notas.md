# Fase 2 · Shell y navegación · notas de revisión

Fecha: 13 dic 2026. Revisión con `node qa/fase-2.mjs` sobre la exportación estática.

## Comprobaciones
- `npm run build`: sin errores; 53 páginas estáticas (6 roles × sus pantallas).
- `npm test`: 17 pruebas pasan (motor con paridad contra `referencia/engine.js` y store).
- `tsc --noEmit` y `eslint .`: sin errores ni advertencias.
- `impeccable detect` sobre `src/app`, `src/components/app` y `src/components/screens`: sin hallazgos.
- Revisión automática: sin scroll horizontal, objetivos táctiles ≥ 44 px en móvil (incluye los paneles Más, espacios y kardex), fuente IBM Plex Sans y sin errores de consola en 390, 768 y 1440 px, claro y oscuro.

## Recorridos probados
- Teclado (1440): «Saltar al contenido», todo el menú, la guía y los botones de pendientes se alcanzan con Tab; Enter navega y el menú marca la pantalla actual.
- Ctrl/⌘+K: buscar un insumo y Enter abre su kardex; buscar un folio (EN-00110) lo lista; Esc cierra.
- Selector de espacio con teclado y cambio a otra unidad; barra lateral colapsada a íconos.
- Móvil (390): barra inferior, panel «Más», selector de espacio en panel inferior, búsqueda y kardex a pantalla completa.

## Corregido durante la revisión
- La búsqueda no abría: faltaba el contenedor `Command` dentro del diálogo.
- Las migas y el menú tenían el mismo nombre accesible para un enlace; las migas ahora se llaman «Ubicación».
- Fondo de paneles y diálogos sin desenfoque (era demasiado llamativo para la dirección sobria).
- Kardex: el estado ya se ve en móvil, «Sin existencia» en lugar de «Alcanza 0 días», empaque de compra con el costo por unidad.
- Pendientes a 768 px: el detalle baja a una segunda línea en lugar de cortarse.
- Texto en inglés que quedaba en el menú móvil de shadcn.

## Notas sobre las capturas
- En las capturas de página completa a 390 px la barra inferior aparece a media página: es fija y la captura la dibuja en la posición del primer pliegue. `390_norte-inicio_pliegue_claro.png` muestra cómo se ve en realidad.

## Pendiente
- Las pantallas que no son el Inicio de unidad muestran un aviso con la fase en que se construyen.
- Los folios encontrados en la búsqueda llevan a la pantalla de su proceso; el detalle del folio llega con esas pantallas.
- Guía completa y recorrido guiado: fase 5.
