# Bloque 2 · Importación desde Excel: notas de revisión

Revisión con `node qa/bloque-2.mjs` sobre la exportación estática (`npm run build`).

## Automático
- Asistente completo con el inventario corto de ejemplo a 390, 768 y 1440 px en claro, y a 390 y 1440 px en oscuro: encabezados en la fila 3, 36 válidos y 8 con error, duplicados visibles, no deja confirmar sin método de conciliación, carga IMP-0001 «En revisión».
- Descargas: plantilla oficial y reporte de la carga.
- El artículo nuevo que trae el archivo queda en el catálogo (421 referencias).
- Catálogo y ficha a 390, 768 y 1440 px, en claro y oscuro. Alta con validación, edición, y Compras sin botón de alta.
- Volumen, a 1440 y 390 px: 10,000 referencias leídas en ~0.2 s y validadas en ~0.06 s; el catálogo con 10,420 dibuja unas 20 filas, sin cuadros de más de 50 ms al desplazar, búsqueda en ~15 ms, y se conserva al recargar.
- Sin scroll horizontal, sin objetivos táctiles menores a 44 px, sin errores de consola.

## Revisión visual
- Revisadas a ojo: columnas (1440 claro), vista previa (390 claro y oscuro), archivo (390 claro), carga registrada (1440 claro), ficha (1440 oscuro) y catálogo con 10,420 (390 claro).
- Corregido tras la revisión: renglones de la vista previa apretados en celular; al cambiar de paso la página no volvía arriba; dos objetivos táctiles pequeños.
- En capturas de página completa a 390 px la barra inferior aparece a media página: es efecto de la captura.

## Pendiente
- La autorización de la carga de existencias y su efecto en el inventario son del bloque 5.
- El interruptor «Mostrar valor» del catálogo es del bloque 3; por ahora el costo solo se ve en la ficha.
- El build deja además una copia del archivo fuente del worker en `out/_next/static/media/` (comportamiento de Turbopack con `new URL`); no se usa y no contiene datos.
