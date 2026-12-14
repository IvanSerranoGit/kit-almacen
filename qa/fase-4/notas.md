# Fase 4 · Almacén Central · notas de revisión

Fecha: 13 dic 2026. Revisión con `node qa/fase-4.mjs` sobre la exportación estática.

## Comprobaciones
- `npm run build`: sin errores. `npm test`: 19 pruebas pasan (2 nuevas). `tsc --noEmit` y `eslint .`: limpios.
- `impeccable detect` sobre `src/app`, `src/components/app` y `src/components/screens`: sin hallazgos.
- Las 7 pantallas del central a 390, 768 y 1440 px, en claro y oscuro: sin scroll horizontal, objetivos táctiles ≥ 44 px en móvil, fuente correcta y sin errores de consola.

## Recorridos de `01-producto.md §8`, en 390 y 1440 px, con deshacer
- **3 · Central › Surtir:** Oriente pide (recorrido 2) y el central ve 2 requisiciones. Poniente marca los renglones que no alcanzan, el pie anticipa «Surtida parcial», se surte y Poniente ve su envío en tránsito. Luego se surte Oriente y la pantalla queda vacía. Se deshacen los dos surtidos.
- **7 · Central › Compras:** 9 sugeridas, «Generar 4 órdenes · $80,498»; desmarcar un insumo cambia el total. Al generar aparecen 4 órdenes en camino; se recibe la que llega hoy y pasa a recibidas, con su detalle. Se deshacen la recepción y las órdenes.
- Caducidades: filtro «Vencidos» (vacío en el central) y «Ver todos los lotes».

## El inventario cuadra con el motor
Dos pruebas nuevas en `engine.test.ts`: surtir baja del central exactamente lo surtido y deja el envío en tránsito; generar órdenes deja en cero las compras sugeridas y recibir una compra suma al central exactamente lo ordenado.

## Corregido durante la revisión
- Nombres de insumo del calendario de compras medían menos de 44 px en móvil.
- La tabla de órdenes recibidas se desbordaba a 1440 px: la columna Partidas ahora se recorta (el detalle completo está al abrir la orden).
- Hueco entre «Por surtir» y «Surtidas recientes» en escritorio.
- Caducidades quedaba apretada a 768 px: usa el formato apilado hasta 1024 px.
- En móvil se muestra un solo aviso a la vez.

## Notas
- Al recibir una compra, el lote y la caducidad se asignan solos (lote nuevo y caducidad según la vida útil del insumo), igual que en la demo original.
- «Recibir compra» está disponible en todas las órdenes en camino, no solo en la que llega hoy, igual que en la demo original.
- El script de revisión ya no mide avisos ocultos detrás de otro aviso.

## Pendiente
- Dirección (fase 5) sigue con el aviso de «se construye en la fase 5»: Inicio, Existencias de la red, ¿Dónde se usó?, Caducidades de la red, Catálogo, Exportar a ALPHA y la guía.
