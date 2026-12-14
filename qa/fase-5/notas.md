# Fase 5 · Dirección, exportación y guía · notas de revisión

Fecha: 14 dic 2026. Revisión con `node qa/fase-5.mjs` sobre la exportación estática.

## Comprobaciones
- `npm run build`: sin errores (53 páginas). `npm test`: 23 pruebas pasan (4 nuevas). `tsc --noEmit` y `eslint .`: limpios.
- `impeccable detect` sobre `src/app`, `src/components/app` y `src/components/screens`: sin hallazgos.
- Las 7 pantallas de Dirección a 390, 768 y 1440 px, en claro y oscuro: sin scroll horizontal, objetivos táctiles ≥ 44 px en móvil, fuente correcta y sin errores de consola.
- Se repitieron `qa/fase-3.mjs` y `qa/fase-4.mjs`: sin problemas.

## Recorridos, en 390 y 1440 px
- **Inicio:** la línea del día coincide con el escenario («9 insumos por comprar y 2 envíos en camino · nivel de servicio de 97 %»), compra sugerida de $80,498, y «Ver compras» lleva a Compras del central.
- **Existencias:** matriz de 36 insumos; filtro «Agotado» y estado vacío.
- **¿Dónde se usó?:** al elegir un insumo cambia de pesos a sus unidades; cambia el área del detalle.
- **Movimientos de la red:** filtro por almacén.
- **Exportar:** el Excel se descarga como `almacenes_demo_2026-12-12.xlsx` con 14 hojas y fechas reales; el TXT como `conteo_fisico_CEN_2026-12-12.txt`, con clave, tabulador, cantidad y CRLF.
- **Guía:** las 3 pestañas (Recorrido, La demo, Conceptos) y el recorrido guiado completo: los 8 pasos abren su pantalla, la franja dice «paso n de 8» y se cierra al terminar.

## El Excel
- Mismas 14 hojas y mismas columnas que `workbook()` de la demo original; las pruebas comparan nombres, orden y columnas.
- Fechas como fechas reales: comprobado al releer el archivo con SheetJS y con un segundo lector (openpyxl), que las entrega como fecha. 12,704 movimientos, 4.1 MB.
- **No lo abrí en Excel ni en Google Sheets**: es la comprobación manual que falta. Hay una copia en `qa/fase-5/descarga_1440.xlsx` (fuera de git).

## Corregido durante la revisión
- Objetivos táctiles chicos en ¿Dónde se usó? (nombres de insumo) y en la guía (pestañas y botones «Ir»).
- Leyenda de la gráfica semanal en el mismo orden que las barras.
- El diagrama de la red en la guía quedaba apretado en horizontal: ahora va apilado.
- El script de la Fase 3 buscaba «Deshacer» en un aviso ya oculto (desde la Fase 4 se ve un aviso a la vez en móvil).

## Notas
- Dirección no captura: en Caducidades de la red el lote vencido se marca «Vencido», sin botón de baja; la baja se hace en el almacén.
- El recorrido guiado vive en memoria: si se recarga la página, hay que iniciarlo otra vez desde la guía.
- Para ver dos requisiciones en el paso 3 hay que enviar la de Oriente en el paso 2.

## Pendiente
- Fase 6: pulido, QA final y publicación en Vercel.
