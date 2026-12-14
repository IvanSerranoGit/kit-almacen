# Fase 6 · Pulido, QA y publicación · notas de revisión

Fecha: 14 dic 2026. Revisión con `node qa/fase-6.mjs` sobre la exportación estática, servida con `node qa/servidor.mjs`.

Publicada en https://almacenes-demo.vercel.app

## Comprobaciones
- `npm run build`: sin errores (53 páginas). `npm test`: 23 pruebas pasan. `tsc --noEmit` y `eslint .`: limpios.
- `impeccable detect`: sin hallazgos.
- Se repitieron `qa/fase-3.mjs`, `qa/fase-4.mjs` y `qa/fase-5.mjs`: sin problemas.
- Lighthouse en móvil sobre el link público: cumple la meta (ver abajo).

## Lighthouse 13.8 en móvil, sobre https://almacenes-demo.vercel.app
Meta: accesibilidad ≥ 95 y rendimiento ≥ 90.

| Pantalla | Rendimiento | Accesibilidad | Buenas prácticas | LCP |
|---|---|---|---|---|
| Dirección › Inicio | 98 | 100 | 100 | 1.0 s |
| Dirección › Existencias | 100 | 100 | 100 | 1.2 s |
| Dirección › Exportar | 100 | 100 | 100 | 0.9 s |
| Norte › Inicio | 99 | 100 | 100 | 1.1 s |
| Norte › Pedir | 99 | 100 | 100 | 1.0 s |
| Norte › Movimientos | 100 | 100 | 100 | 1.1 s |
| Central › Surtir | 99 | 100 | 100 | 1.0 s |
| Central › Compras | 99 | 100 | 100 | 1.2 s |

La primera medición dio 88 a 90 de rendimiento (LCP de 3.4 s). Se corrigió así:
- El HTML estático ya trae el contenido con los datos originales; antes mostraba un esqueleto hasta ejecutar el JavaScript.
- Cada página descarga solo el código de su pantalla; antes descargaba el de todas.
- Si el navegador tiene capturas guardadas, el contenido espera oculto a que se lean, para no mostrar cifras viejas. Comprobado recargando con el JavaScript retrasado.

Lighthouse también marcó botones cuyo nombre accesible no incluía su texto visible (selector de espacio, unidades del Inicio de dirección y filas que abren un detalle). Ahora el nombre empieza con la acción y conserva el contenido de la fila.

## Lista de `02-diseno.md §14`, sobre las 42 rutas
Cada ruta se abrió a 390, 768 y 1440 px, en claro y oscuro (252 cargas).
- Sin scroll horizontal y objetivos de 44 px en móvil: comprobado en todas.
- Estructura para lector de pantalla, comprobada en todas: idioma `es-MX`, título de página, una región principal, un solo `h1`, encabezados sin saltos de nivel, nombre accesible en cada botón, enlace y campo, navegación etiquetada y sin `id` duplicados.
- Sin errores de consola.
- Capturas de Norte, Central y Dirección (21 pantallas × 3 anchos × 2 temas); las otras tres unidades solo cambian de datos.
- No se probó con un lector de pantalla real (VoiceOver): la comprobación es de estructura.

## Recorrido completo, en 390 y 1440 px
Los 8 pasos del recorrido guiado, capturando de verdad en cada uno: Oriente pide, el central surte a Poniente y a Oriente, Norte recibe con una diferencia y entrega a Quirófano, Poniente da de baja el vencido y aplica un conteo, el central genera órdenes y recibe la de hoy, y Dirección descarga el Excel con «Solo capturados aquí» (39 movimientos, todos con fecha real). Al final, el Inicio de dirección cambia y «Restablecer la demo» vuelve al escenario original.

## Teclado
- El primer Tab llega a «Saltar al contenido» y mueve el foco al contenido.
- Se llega con Tab a «Enviar requisición» y Enter la envía; todo lo que recibe foco lo muestra y nada queda tapado.
- ⌘K: deshacer y abrir el kardex de un insumo sin ratón. El panel retiene el foco y Escape lo cierra.
- Con `prefers-reduced-motion` el panel abre sin animación.

## Estados
- Vacío: ya estaban en cada lista y tabla (fases 3 a 5).
- Carga: esqueleto mientras llega el código de una pantalla al navegar.
- Error (nuevo): «No se pudo mostrar esta pantalla», con Reintentar y Restablecer la demo. La navegación sigue disponible. Se ve en `/design/`, porque con datos dañados no se logra provocar: el motor los descarta.
- Página no encontrada (nueva): «Esta página no existe», con enlace al Inicio de Dirección.

## Corregido en esta fase
- Al tabular, el botón principal quedaba debajo de la barra superior fija. Ahora la página deja margen al desplazarse.
- El anillo de foco del botón principal casi no se distinguía junto a su propio color: ahora lleva un aro de separación.
- Si lo guardado en el navegador no es una lista de operaciones, se ignora en lugar de romper la app.
- Se quitó el aviso «Esta pantalla se construye en la fase N», que ya no aplica.

## El link público
Comprobado en https://almacenes-demo.vercel.app a 390 px: la raíz lleva al Inicio de Dirección con las cifras del escenario, se puede capturar una requisición, el Excel se descarga y una ruta inexistente responde 404 con la página propia.

## Pendiente
- Abrir el Excel en Excel y en Google Sheets (viene de la Fase 5).
- Cronometrar el recorrido con una persona presentando.
