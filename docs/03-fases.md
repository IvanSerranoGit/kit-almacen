# 03 · Plan de trabajo por bloques (DIART)

Sustituye al plan de fases 0 a 6 del kit genérico (terminado y publicado desde `desarrollo`; su detalle está en `docs/04-plan.md` y en el historial de git).
El origen de este plan es `docs/05-indicaciones-diart.md`; el análisis, en `docs/06-impacto-diart.md §4`.

## Cómo se cierra cada bloque

1. `npm run build`, `npm test`, `npm run typecheck` y `npm run lint` sin errores ni advertencias.
2. Capturas con Playwright a 390, 768 y 1440 px, en claro y oscuro, en `qa/bloque-N/`, con `notas.md`.
3. Revisión de diseño (skill `impeccable`) y corrección de lo crítico.
4. Resumen breve: qué se hizo, qué se decidió y qué quedó pendiente.
5. Un commit en la rama `diart`. **Alto y aprobación** antes del siguiente bloque.

En todos los bloques: lo «Por confirmar» es configurable; las pantallas del almacenista se diseñan primero a 390 px; cantidades antes que valor.

## Bloques

| Bloque | Contenido | Estado |
| --- | --- | --- |
| 1 · Datos maestros y motor | Sedes, catálogo de 420 referencias, lotes, 13 semanas simuladas, escenario de pruebas, configuración «Por confirmar», selector de perfil y sede, menús por perfil, Inicio de cada perfil, Sedes y Configuración | Terminado |
| 2 · Importación desde Excel | Asistente de 5 pasos en Web Worker, plantilla, archivo de ejemplo desordenado, catálogo virtualizado con alta y edición, prueba con 10,000 referencias | Terminado |
| 3 · Existencias, caducidades y trazabilidad | Existencias por lote, «Por caducar», contador en la barra superior, rastreo de lote, movimientos, «Mostrar valor» | Terminado, en revisión |
| 4 · Requerimientos y surtido | Registro del requerimiento ERP, autorización, surtido con elección de lotes, transferencia, remisión, recepción con diferencia, traspasos | Por construir |
| 5 · Inventarios y ajustes | Carga inicial, calendario de conteos, conteo por lote, solicitudes de ajuste, bajas, cola de autorización | Por construir |
| 6 · Reportes | Los 6 reportes con filtros y Excel; exportación a ALPHA adaptada | Por construir |
| 7 · Compras (etapa 2) | Requisición, orden con folio de ALPHA, recepción de compra, mínimos y máximos editables, necesidades de compra | Por construir |
| 8 · Conectividad y permisos | Estado de conexión, «Simular sin conexión», cola y sincronización; matriz de permisos aplicada pantalla por pantalla | Por construir |
| 9 · Recorrido, QA final y publicación | Guía y recorrido de 11 pasos, prueba de punta a punta, Lighthouse, publicación | Por construir |

## Criterios de aceptación del bloque 1

- Datos maestros: 8 sedes (CEDIS + 7), 420 referencias únicas en 5 familias (90, 110, 120, 60 y 40), 4 proveedores ficticios.
- Motor determinístico: misma semilla y fecha, mismo resultado; construye en menos de 500 ms.
- El escenario de `docs/01-producto.md §9` se cumple con la semilla 7, con otra semilla y con otras fechas de trabajo.
- El kardex cuadra con la existencia por lote; ningún lote vencido sale; lo que está en tránsito no suma a ninguna sede.
- Un ajuste no mueve existencia hasta que se autoriza.
- Flujo, conectividad y corte de cada sede, rangos de caducidad y método de valuación se cambian en pantalla y la app se recalcula.
- Los 17 espacios (perfil + sede) navegan; toda pantalla existe, aunque sea para decir en qué bloque llega.
- Sin scroll horizontal a 390 px y objetivos táctiles de 44 px.

## Criterios de aceptación del bloque 2

- El asistente lee `inventario-corto-cedis-ejemplo.xlsx` sin tocar nada: encuentra los encabezados en la fila 3, reconoce las siete columnas y deja 36 renglones válidos y 8 con error (2 duplicados y uno de cada tipo de error).
- Tolera encabezados fuera de la fila 1, filas vacías, celdas combinadas, fechas como texto y números con comas, y dice qué corrigió.
- La lectura y la validación corren en un Web Worker; 10,000 referencias se validan en menos de un segundo.
- La carga queda con folio, fecha y responsable, y un reporte de Excel con insertados, actualizados y rechazados.
- Una carga de existencias pide archivo fuente, fecha de conteo, responsable y método de conciliación, y queda «En revisión» (la autorización es del bloque 5).
- El catálogo busca por referencia o descripción, filtra por familia, abre la ficha con existencia por sede y lotes, y permite alta y edición.
- Con 10,420 referencias el catálogo dibuja solo las filas visibles y se desplaza sin cuadros largos.

## Criterios de aceptación del bloque 3

- Existencias por sede, almacén, referencia, lote y caducidad, con vista por referencia y por lote, búsqueda y filtros de sede y familia.
- Las cantidades van primero: ninguna cifra en pesos con «Mostrar valor» apagado (así arranca). Encendido, cada valor sale del método de valuación configurado y lleva «Por confirmar». El interruptor vale para existencias y catálogo.
- Caducidades muestra vencidos y cada rango de aviso; los rangos salen de Configuración, y al cambiarlos cambian indicadores, filtro y contador.
- La barra superior lleva el contador de caducidades (vencidos más primer rango) de la sede del espacio o de toda la red.
- Rastreo de lote: se busca por lote, referencia o descripción (también lotes agotados); muestra dónde está hoy cada pieza (sede, almacén, tránsito, diferencias por aclarar) y toda su historia con folio, fecha y responsable.
- Cada lote cuadra: lo que entró es igual a existencia más tránsito, uso, bajas, ajustes y diferencias (prueba sobre todos los lotes).
- Movimientos: kardex de 17,678 movimientos con saldo del lote y de la referencia después de cada uno; solo se dibujan los renglones visibles.
- Una sede consulta solo lo suyo; Gerencia y Compras, toda la red (por confirmar).
