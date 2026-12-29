# Bloque 7 · Compras (etapa 2): notas de revisión

Revisión con `node qa/bloque-7.mjs` sobre la exportación estática (`npm run build`).

## Automático
- Compras de CEDIS, órdenes de Compras y mínimos y máximos a 390, 768 y 1440 px, en claro y oscuro, con sus paneles: requisición nueva, registro de la orden y recepción.
- Recorrido completo (1440 claro y 390 oscuro): CEDIS crea la requisición con la propuesta → Compras relaciona la orden con folio de ALPHA (no deja registrar sin folio) → CEDIS recibe con lote y caducidad (no deja recibir sin lote) → la requisición queda recibida, el detalle muestra el lote, el kardex muestra la recepción de compra y la propuesta siguiente baja.
- Permisos: Compras no crea requisiciones, Gerencia no recibe, CEDIS no ve costos.
- Niveles: unos 30 de ejemplo con «Ejemplo: por confirmar»; rechaza máximo menor que mínimo; editar, quitar, agregar (Pachuca) y restablecer funcionan.
- Sin scroll horizontal, sin objetivos táctiles menores a 44 px, sin errores de consola.
- Detector de `impeccable` sobre las pantallas nuevas: sin hallazgos.

## Revisión visual
- Revisadas a ojo: niveles (1440 claro y 390 oscuro), recepción (390 claro), órdenes (768 claro) y registro de la orden (1440 oscuro).
- Corregido: a 768 px la columna de la orden se partía en tres líneas; ahora solo muestra el folio y el resto queda en el detalle.

## Decisiones
- Se agregó al escenario una requisición abierta de hoy en CEDIS, para que Compras tenga algo que atender.
- Solo se compra lo que falta en CEDIS; lo de las sedes lo repone CEDIS (por confirmar).
- Una recepción cierra la orden, con un lote por renglón (por confirmar).

## Pendiente
- Los campos de fecha muestran el formato del navegador; en la captura automática salen como mm/dd/yyyy.
- Los requerimientos de unidades «que pasan por Compras» siguen fuera, hasta que DIART lo explique.
- La exportación a ALPHA no incluye hojas de compras.
