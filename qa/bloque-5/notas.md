# Bloque 5 · Inventarios y ajustes: notas de revisión

Revisión con `node qa/bloque-5.mjs` sobre la exportación estática (`npm run build`).

## Automático
- A 390, 768 y 1440 px, en claro y oscuro: Por autorizar (bandeja con el ajuste de Pachuca, bitácora y calendario de las 8 sedes), detalle del ajuste con sistema contra contado, Conteo cíclico (calendario e historial), captura del conteo (menos de 60 renglones dibujados de 424 lotes), alta de un lote que no estaba, diálogo para aplicar con motivo, y Caducidades con la baja del lote vencido de León.
- Recorrido a 1440 claro y 390 oscuro: conteo en Tlaxcala con una pieza de menos y un lote nuevo (exige motivo, adjunta evidencia) → queda «Ajuste por autorizar»; baja del lote vencido de León (exige motivo); carga inicial de CEDIS desde el asistente → la bandeja trae 4 solicitudes → Gerencia aprueba el ajuste, la baja y la carga, y rechaza el ajuste de Pachuca → bandeja vacía y bitácora con el rechazo.
- Efectos comprobados: el lote vencido ya no aparece en León, el lote que apareció en el conteo se puede rastrear, la carga figura «Autorizada» en el historial y dejó movimientos con su folio.
- Sin dinero a la vista, sin scroll horizontal, sin objetivos táctiles menores a 44 px, sin errores de consola.
- Detector de `impeccable` sobre las pantallas y componentes nuevos: sin hallazgos.

## Revisión visual
- Revisadas a ojo: captura del conteo (390 claro), calendario (768 oscuro), alta de lote (768 claro), aplicar conteo (390 oscuro), bandeja completa (1440 claro) y baja (390 claro).
- Corregido tras la revisión: un ajuste con neto cero decía «−0 piezas»; el resumen del encabezado ahora une con «y».
- El campo de fecha usa el control del navegador; su formato depende del idioma del equipo.

## Pendiente
- Por confirmar con DIART: si el conteo muestra la cantidad del sistema o es a ciegas; quién pide la baja de un vencido; días de corte por sede. Están en la lista de pendientes.
- La carga inicial autorizada solo suma lotes de artículos del catálogo simulado; los de artículos nuevos se avisan y no entran a la existencia de la demo.
- La evidencia guarda solo el nombre del archivo.
- Si se deshace una carga en el catálogo después de autorizarla, la autorización queda en la bitácora (caso de demo, no de operación).
