# Bloque 9 · Recorrido, QA final y publicación

## Qué se revisó

- `node qa/bloque-9.mjs`: la guía en 390, 768 y 1440 px, en claro y oscuro (11 pasos, las cuatro pestañas sin desbordes), y el reporte de movimientos acotado a una referencia.
- Recorrido de punta a punta a 1440 claro y 390 oscuro, siguiendo los 11 pasos desde la guía y sin recargar la página:
  1. Gerencia › Inicio.
  2. CEDIS importa el inventario corto de ejemplo y registra la carga IMP-0001.
  3. León registra el requerimiento RQ-052001 con el archivo de ejemplo de ALPHA.
  4. Gerencia lo autoriza.
  5. CEDIS lo surte con los lotes sugeridos y envía la transferencia.
  6. León la recibe con una pieza menos: queda con diferencia.
  7. Marina registra la remisión HD-MAR-00999.
  8. Rastreo: busca «slf» y abre un lote de stent.
  9. León pide la baja de su lote vencido.
  10. Gerencia ve tres solicitudes (ajuste de Pachuca, baja y carga inicial) y aprueba el ajuste.
  11. Reportes: exporta existencias a Excel, con su hoja de filtros.
  Al final la guía marca los 11 pasos como abiertos.
- QA de los bloques 1 a 8 repetidos sobre la misma compilación.

## Qué cambió

- La guía abre en la pestaña «Recorrido». Se quitó «Avance de la construcción»: ya no hay bloques por construir.
- El reporte de movimientos tiene el filtro «Referencia o lote», que faltaba contra las indicaciones («kardex por referencia o lote»). El filtro se anota en la hoja «Filtros» del Excel.

## Decisiones

- Los pasos marcados viven solo en la visita: al recargar se limpian. No se guardan porque el recorrido se repite en cada presentación.
- El paso 7 usa Marina, como en las indicaciones. Texcoco no aparece en el recorrido porque arranca sin conexión.
- La guía no ejecuta los pasos sola: lleva a la pantalla y dice qué hacer, para que quien presenta capture a su ritmo.

## Capturas

`guia-recorrido-*`, `reporte-kardex-*`, `paso-01` a `paso-11` (1440 claro y 390 oscuro) y `guia-completa-*`.
