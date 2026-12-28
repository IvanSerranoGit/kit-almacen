# Bloque 4 · Requerimientos y surtido: notas de revisión

Revisión con `node qa/bloque-4.mjs` sobre la exportación estática (`npm run build`).

## Automático
- A 390, 768 y 1440 px, en claro y oscuro: Requerimientos ERP (lista y seguimiento), registro con el archivo de ejemplo de ALPHA (trae folio y 10 renglones; deja fuera la referencia desconocida), Surtir y enviar (lista y elección de lotes), Recibir (lista y confirmación por lote con aviso de diferencia), Remisión por procedimiento (Texcoco), Salidas (León) y Traspasos.
- Recorrido completo a 1440 claro y 390 oscuro: registrar RQ-052001 en León → autorizar en Gerencia → surtir en CEDIS con una pieza menos (exige motivo) → recibir en León con una pieza menos → CEDIS ve la diferencia y la aclara («apareció en CEDIS») → el requerimiento llega a «Cerrado».
- Remisión en Texcoco: CEDIS la ve por reponer. Traspaso León → Pachuca: Pachuca lo ve por recibir.
- Validaciones: registrar sin folio, remisión sin procedimiento y traspaso sin destino marcan su error.
- Sin dinero a la vista, sin scroll horizontal, sin objetivos táctiles menores a 44 px, sin errores de consola.
- Detector de `impeccable` sobre las pantallas y componentes nuevos: sin hallazgos.

## Revisión visual
- Revisadas a ojo: requerimientos (768 claro), seguimiento (1440 oscuro), elección de lotes (390 claro), surtido parcial (1440 claro), recepción (768 oscuro), remisión (390 oscuro) y diferencias (390 oscuro).
- Corregido tras la revisión: a 768 px la columna de sede de Requerimientos quedaba en una letra (columnas reajustadas); el renglón surtido de menos ahora dice «se surte N»; el contador de caducidades sin número medía 34 px de ancho en móvil.
- En capturas de página completa la barra inferior o superior aparece a media página: es efecto de la captura.

## Pendiente
- Por confirmar con DIART: formato del archivo de ALPHA; quién inicia y autoriza un traspaso; quién aclara una diferencia y cómo se cierra. Los tres están en la lista de pendientes.
- El ajuste de entrada que nace de «apareció en CEDIS» se autoriza en la cola del bloque 5.
- Solo se pueden requerir artículos del catálogo simulado; lo dado de alta a mano o importado aún no entra al motor.
- El buscador de artículos usa el campo de búsqueda de shadcn (32 px de alto), igual que la paleta de comandos.
