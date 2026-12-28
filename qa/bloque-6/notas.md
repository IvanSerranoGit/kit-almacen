# Bloque 6 · Reportes: notas de revisión

Revisión con `node qa/bloque-6.mjs` sobre la exportación estática (`npm run build`).

## Automático
- Los seis reportes (Gerencia) a 390, 768 y 1440 px, en claro y oscuro: renglones, indicadores, menos de 80 renglones dibujados a la vez, filtro de periodo solo en movimientos, traspasos y consumos, y pesos únicamente en valor económico (con «Por confirmar»).
- Filtros: sede y familia cambian el alcance y los indicadores; el periodo acota movimientos (13 semanas = 17,678).
- Excel de cada reporte, abierto y revisado: dos hojas (reporte y filtros), los mismos renglones que la pantalla, columnas de existencias en el orden pedido y caducidad como fecha.
- El valor cambia al pasar de costo promedio a último costo en Configuración, y el reporte dice el método.
- Exportar a ALPHA: Excel con las 11 hojas anunciadas, 17,678 movimientos y `clave_alpha` en el catálogo; TXT de conteo de León con referencia, lote, caducidad y cantidad separados por tabulador.
- Una sede (almacén de León, servicio de Texcoco) reporta solo lo suyo y no tiene filtro de sede.
- Sin scroll horizontal, sin objetivos táctiles menores a 44 px, sin errores de consola.
- Detector de `impeccable` sobre las pantallas y componentes nuevos: sin hallazgos.

## Revisión visual
- Revisadas a ojo: movimientos (1440 claro), valor (390 oscuro), traspasos (768 claro) y exportar (390 claro).
- Corregido tras la revisión: notas de indicadores sin separador de miles («1881 piezas») y encabezados truncados de los saldos en movimientos.
- Hasta 1024 px la tabla se resume por renglón (título, detalle y cifra); las columnas completas están en escritorio y en el Excel.

## Pendiente
- Por confirmar: hojas y columnas que necesita la automatización de ALPHA (Castelec), catálogo de servicios por sede, alcance de reportes por perfil y si el administrativo de servicio debe ver el valor económico.
- El filtro es «Sede y almacén» en uno solo, porque hoy cada sede tiene un almacén.
- El periodo es por rangos fijos (13 semanas, 30 y 7 días); no hay fechas libres.
