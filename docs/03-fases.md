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
| 3 · Existencias, caducidades y trazabilidad | Existencias por lote, «Por caducar», contador en la barra superior, rastreo de lote, movimientos, «Mostrar valor» | Terminado |
| 4 · Requerimientos y surtido | Registro del requerimiento ERP, autorización, surtido con elección de lotes, transferencia, remisión, recepción con diferencia, traspasos | Terminado |
| 5 · Inventarios y ajustes | Carga inicial, calendario de conteos, conteo por lote, solicitudes de ajuste, bajas, cola de autorización | Terminado |
| 6 · Reportes | Los 6 reportes con filtros y Excel; exportación a ALPHA adaptada | Terminado |
| 7 · Compras (etapa 2) | Requisición, orden con folio de ALPHA, recepción de compra, mínimos y máximos editables, necesidades de compra | Terminado |
| 8 · Conectividad y permisos | Estado de conexión, «Simular sin conexión», cola y sincronización; matriz de permisos aplicada pantalla por pantalla | Terminado |
| 9 · Recorrido, QA final y publicación | Guía y recorrido de 11 pasos, prueba de punta a punta, Lighthouse, publicación | Terminado, en revisión |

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

## Criterios de aceptación del bloque 4

- La sede registra el requerimiento con el folio de ALPHA, a mano o cargando un archivo exportado del ERP (formato provisional, con archivo de ejemplo); un folio repetido se rechaza.
- Gerencia de almacén autoriza; solo lo autorizado llega a CEDIS.
- CEDIS surte por lote: el sistema sugiere el lote que caduca primero y se puede elegir otro; un lote vencido no se ofrece. Si no alcanza, sale parcial con motivo obligatorio.
- Al enviar, las piezas quedan en tránsito y no suman a ninguna sede hasta la recepción.
- La sede recibe por lote; si llega de menos queda una diferencia por aclarar. CEDIS la aclara: «apareció» (ajuste de entrada que espera autorización) o «se dio por perdida».
- El requerimiento muestra su seguimiento con los documentos ligados (surtido, transferencia, recepción, diferencia) hasta cerrarse.
- Las sedes con remisión registran «Remisión por procedimiento» (descuenta y pide reposición a CEDIS); las de transferencia registran «Salidas». El folio del procedimiento no lleva datos de pacientes.
- Traspaso directo entre sedes, por lote, que el destino recibe igual que una transferencia (quién lo inicia y quién lo autoriza: por confirmar).
- Recorrido de punta a punta sin errores a 1440 y 390 px: registrar → autorizar → surtir parcial → recibir con diferencia → aclarar → cerrado.

## Criterios de aceptación del bloque 5

- Calendario de conteos por sede: el conteo toca el día siguiente al corte del servicio; al cambiar el corte en Sedes cambia la fecha.
- El conteo es total o por familia y se captura por referencia, lote, caducidad y cantidad contada, con buscador y a 390 px; permite registrar un lote que no estaba en el sistema.
- Al aplicar, las diferencias por lote se vuelven una solicitud de ajuste con motivo obligatorio y evidencia opcional. Sin diferencias no se pide ajuste.
- Un lote vencido solo sale por baja: el almacén de la sede la pide con motivo y Gerencia la autoriza.
- Una carga de existencias queda «En revisión»; al autorizarse sus lotes entran como saldo inicial de la sede.
- «Por autorizar» junta ajustes de conteo, bajas, ajustes por diferencias aclaradas y cargas iniciales. Nada cambia la existencia antes de aprobarse; un rechazo no la cambia.
- Bitácora: cada decisión guarda quién pidió, quién decidió y cuándo.
- Recorrido sin errores a 1440 y 390 px: conteo con diferencias → ajuste aprobado; baja pedida y aprobada; carga inicial autorizada; ajuste rechazado.

## Criterios de aceptación del bloque 6

- Seis reportes: existencias, caducidades, movimientos, traspasos, consumos y valor económico, cada uno con indicadores, una gráfica y su tabla.
- Filtros por sede y almacén, familia y periodo. Existencias, caducidades y valor son al corte de hoy; el periodo aplica a movimientos, traspasos y consumos.
- Cada reporte se exporta a Excel con todas sus columnas, las fechas como fecha y una hoja con los filtros usados; el archivo trae los mismos renglones que la pantalla.
- Solo el reporte de valor económico muestra pesos; usa el método de valuación de Configuración, lo dice y lleva «Por confirmar». Al cambiar el método cambia el valor.
- Los totales cuadran con el motor: existencias con las piezas de la red, consumos con remisiones y salidas, movimientos con el kardex (17,678), valor con el valor del inventario.
- Una sede reporta solo lo suyo; Gerencia y Compras, toda la red.
- Exportar a ALPHA: Excel de 11 hojas (con clave_alpha por llenar en catálogo, sedes y proveedores) y TXT de conteo por sede con referencia, lote, caducidad y cantidad.

## Criterios de aceptación del bloque 7

- Todo lo de compras lleva la etiqueta «Etapa 2».
- Flujo completo con captura y deshacer: requisición del almacén (CEDIS o Gerencia) → orden registrada por Compras con su folio de ALPHA → recepción en CEDIS con referencia, lote, caducidad, cantidad y costo.
- La app nunca genera una orden: solo propone la requisición con lo que está bajo mínimo en CEDIS, hasta el máximo y descontando lo ya pedido. Una requisición por proveedor.
- Cada requisición muestra su seguimiento con los documentos ligados (requisición, orden, recepción).
- Lo recibido entra al kardex de CEDIS como recepción de compra, con la orden como documento origen, y queda disponible para surtir.
- Mínimos y máximos por artículo y sede en una tabla editable: unos 30 de ejemplo con «Ejemplo: por confirmar»; se editan, agregan, quitan y restablecen.
- Las necesidades se calculan solo para artículos con nivel: bajo mínimo, cubierto con lo pedido o en nivel.
- CEDIS y Gerencia no ven costos en compras; Compras sí.

## Criterios de aceptación del bloque 8

- La barra superior muestra el estado de conexión de cada espacio. Texcoco (sin internet, por confirmar) arranca sin conexión; los demás, en línea.
- «Simular sin conexión» funciona en cualquier espacio.
- Sin conexión, lo capturado se guarda en ese dispositivo, entra a una cola visible y los demás perfiles no lo ven.
- Al reconectar, la cola se envía sola (o con «Sincronizar ahora») y los demás perfiles ya lo ven. Lo que ya no procede se descarta con aviso.
- Deshacer y restablecer también limpian la cola.
- La matriz de permisos es un dato editable en Configuración; cada pantalla la obedece al momento.
- Sin su permiso, una pantalla de captura sale del menú y, si se abre por su liga, explica por qué no se puede usar.
- Un permiso solo se puede dar a un perfil que tenga la pantalla donde se hace.

## Criterios de aceptación del bloque 9

- La guía abre en el recorrido de 11 pasos, en el orden de `docs/05-indicaciones-diart.md`; cada paso lleva a su perfil y pantalla.
- Prueba de punta a punta (`qa/bloque-9.mjs`) a 1440 y 390 px: sigue los 11 pasos desde la guía, sin recargar, y captura en cada uno.
- El reporte de movimientos filtra por referencia o lote.
- Los QA de los bloques 1 a 8 siguen sin problemas.
- Lighthouse en móvil sobre el link público: rendimiento de 90 o más y accesibilidad de 100.
- Publicado en `desarrollo` y verificado en Vercel.
