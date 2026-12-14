# Fase 3 · Procesos de unidad · notas de revisión

Fecha: 13 dic 2026. Revisión con `node qa/fase-3.mjs` sobre la exportación estática.

## Comprobaciones
- `npm run build`: sin errores. `npm test`: 17 pruebas pasan. `tsc --noEmit` y `eslint .`: limpios.
- `impeccable detect` sobre `src/app`, `src/components/app` y `src/components/screens`: sin hallazgos.
- Las 6 pantallas a 390, 768 y 1440 px, en claro y oscuro: sin scroll horizontal, objetivos táctiles ≥ 44 px en móvil, fuente correcta y sin errores de consola.

## Recorridos de `01-producto.md §8`, en 390 y 1440 px, con deshacer
- **2 · Oriente › Pedir:** 9 sugeridos, enviar, aviso con folio, queda «Pendiente» en Mis requisiciones; deshacer devuelve los 9.
- **4 · Norte › Recibir:** bajar una cantidad muestra «Faltó 1» en vivo, confirmar, el detalle del envío conserva la diferencia; deshacer devuelve el envío.
- **5 · Norte › Entregar:** vale a Quirófano; pedir más de lo disponible muestra el error y bloquea el registro; con 3 se registra y aparece en Entregas recientes; deshacer.
- **6 · Poniente › Conteo y bajas:** baja del lote vencido, «Llenar con sistema», una diferencia, aplicar; se deshacen el conteo y la baja.
- Existencias: buscador, kardex con Enter en la fila y estado vacío. Movimientos: páginas, filtro por tipo y «Solo capturados aquí».

## Corregido durante la revisión
- Nombres de insumo y botón «Deshacer» del aviso medían menos de 44 px en móvil.
- El aviso tapaba la acción fija y la barra inferior en móvil: ahora sale arriba (abajo en escritorio).
- En móvil el vale capturado no se distinguía en Entregas recientes.
- En Movimientos de una unidad, el envío que viene hacia ella decía «a Norte»; ahora dice «salió del central».

## Notas
- Los campos de fecha de Movimientos se ven «mm/dd/yyyy» en las capturas porque el navegador de pruebas está en inglés; siguen el idioma del navegador de quien lo abre.
- La hora de los registros capturados es la hora real del equipo, igual que en la demo original.
- En capturas de página completa a 390 px las barras fijas aparecen a media página; es efecto de la captura.

## Pendiente
- Central (fase 4) y Dirección (fase 5) siguen con el aviso de «se construye en la fase N». Conteo, Existencias y Movimientos ya aceptan cualquier almacén y se reutilizan en el central.
- Un aviso dura unos segundos; después, deshacer se hace desde la búsqueda (⌘K › Deshacer el último registro).
