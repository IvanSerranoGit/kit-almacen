# Bloque 3 · Existencias, caducidades y trazabilidad: notas de revisión

Revisión con `node qa/bloque-3.mjs` sobre la exportación estática (`npm run build`).

## Automático
- Existencias (Gerencia) a 390, 768 y 1440 px, en claro y oscuro: por referencia y por lote, sin dinero a la vista con «Mostrar valor» apagado; al encenderlo aparece el valor con la etiqueta «Por confirmar»; la ficha de una referencia enlaza al rastreo de cada lote. Dibuja menos de 60 renglones a la vez.
- Una sede ve solo lo suyo y no tiene filtro de sede (León, existencias y movimientos).
- Contador de la barra superior: «1 lote vencido y 6 lotes vencen en 30 días o menos» (7) para Gerencia; lleva a Caducidades; Compras no lo tiene.
- Caducidades a los tres anchos y dos temas: 65 lotes en los rangos de aviso, el vencido de León, filtro por rango, sede y familia, estado vacío, y paso al rastreo del lote. El administrativo de servicio ve las alertas, pero sin enlaces al rastreo (no está en su menú).
- Los rangos salen de la configuración: con 45 y 120 días cambian los indicadores, el filtro y el contador.
- Rastreo de lote a los tres anchos y dos temas: sugerencias, búsqueda sin importar mayúsculas, lote vencido con «Dónde está hoy» e «Historia», la dirección conserva el lote al recargar, paso a Movimientos con el lote en la búsqueda. Además: lote con piezas en tránsito, aviso del límite de 50 resultados, búsqueda sin resultados y lote inexistente.
- Movimientos a los tres anchos y dos temas: 17,678 movimientos, unos 13 a 20 renglones dibujados, peor cuadro al desplazar ~25 ms, filtro por tipo (21 ajustes de salida), periodo y estado vacío.
- Catálogo con «Mostrar valor» a 390 y 1440 px, y su ficha con enlace al rastreo.
- Sin scroll horizontal, sin objetivos táctiles menores a 44 px, sin errores de consola.
- Detector de `impeccable` sobre las pantallas y componentes nuevos: sin hallazgos.

## Revisión visual
- Revisadas a ojo: existencias (390 claro, 768 claro con valor, 768 por lote), caducidades (1440 claro, 768 oscuro, sede a 390 oscuro), rastreo (390 oscuro, lote en tránsito a 1440), movimientos (768 claro, lote a 390) y ficha de lotes (390 oscuro).
- Corregido tras la revisión: a 768 px las tablas de existencias, caducidades y movimientos encimaban columnas; ahora referencia, descripción y lote comparten celda en tableta y las columnas completas aparecen desde 1024 px. En la historia del lote, «quedan N» ahora dice en qué sede.
- En capturas de página completa a 390 px la barra inferior aparece a media página: es efecto de la captura.

## Pendiente
- La solicitud de baja de un lote vencido (y su autorización) es del bloque 5; Caducidades ya marca «Baja por autorizar» cuando exista una.
- La exportación a Excel de existencias, caducidades y movimientos es del bloque 6 (Reportes).
- Alcance por perfil (una sede ve solo lo suyo; Gerencia y Compras, toda la red) es propuesta, por confirmar con la matriz de permisos (bloque 8).
