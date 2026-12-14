# 01 · Producto: roles, procesos y reglas

Fuente de verdad funcional. Todo lo de aquí ya existe y funciona en `referencia/demo-v3.html` y `referencia/engine.js`.

## 1. Red y datos maestros
| Clave | Almacén | Función | Responsable | Pide al central |
|---|---|---|---|---|
| CEN | Almacén Central | Compra a proveedores y surte a las unidades. No entrega a áreas. | Laura Méndez (jefa de almacén central) | — |
| NTE | Unidad Norte | Pide, recibe, entrega a sus áreas y cuenta | Jorge Ramírez | lun, mié, vie |
| SUR | Unidad Sur | ídem | Ana Torres | mar, vie |
| ORI | Unidad Oriente | ídem | Miguel Ortiz | lun, jue |
| PTE | Unidad Poniente | ídem | Sofía Navarro | mié, sáb |

- **Áreas:** Urgencias, Consulta externa, Hospitalización, Quirófano, Laboratorio y Curaciones. No todas las unidades tienen todas las áreas; ver `ALM[].a` en el motor.
- **Proveedores:** Distribuidora Orión (6 días), Suministros Tláloc (8), Insumos Clínicos Andrómeda (10) y Grupo Cuauhtli Laboratorio (12).
- **Insumos:** 36, en 7 categorías. Cada uno tiene clave, unidad de manejo, empaque de compra, costo, vida útil y proveedor.
- **Compras:** las hace Rosa Gálvez, del área de compras del central.
- **Periodo simulado:** del lunes 14 de septiembre al **sábado 12 de diciembre de 2026**, que es la fecha de trabajo de la demo.

## 2. Roles y pantallas
El rol se elige con un selector tipo "espacio de trabajo". Cada rol ve su propio menú.

**Dirección (toda la red)**
- Inicio: pendientes de la red, flujo de abasto, indicadores, consumo semanal por unidad, estado de cada unidad, dónde se usó y actividad reciente.
- Existencias: matriz de insumo por almacén con existencia y días que alcanza.
- ¿Dónde se usó?: consumo por unidad y área, detalle por área y lo que no se pudo entregar.
- Caducidades, Movimientos (kardex general) y Catálogo.
- Exportar a ALPHA: Excel de 14 hojas, TXT de conteo y preguntas para Castelec.
- Guía de la demo.

**Almacén Central**
- Inicio: requisiciones por surtir, compras por hacer, órdenes en camino, nivel de servicio y actividad.
- Surtir requisiciones: surtir y enviar, con surtido parcial cuando no alcanza.
- Compras: sugeridas, calendario de 14 días, generar órdenes por proveedor y recibir compras.
- Conteo y bajas, Existencias, Caducidades y Movimientos.

**Unidad (Norte, Sur, Oriente o Poniente)**
- Inicio: pendientes de la unidad y los 5 pasos de su proceso, indicadores, consumo por área y bitácora.
- Pedir al central: requisición sugerida y editable, más el historial de mis requisiciones.
- Recibir envíos: confirmar lo que llegó, con diferencias, más el historial de recepciones.
- Entregar a áreas: vale de salida con renglones, más las entregas recientes.
- Conteo y bajas: hoja de conteo, bajas de vencidos e historial.
- Existencias y Movimientos de la unidad.

## 3. Ciclo de abasto
| # | Paso | Quién | Documento | Efecto en el inventario |
|---|---|---|---|---|
| 1 | Comprar | Central | OC-2026-#### | Ninguno; la orden queda en tránsito |
| 2 | Recibir la compra | Central | RC-##### | Suma al central, con lote y caducidad |
| 3 | Pedir | Unidad | RQ-{UNI}-#### | Ninguno; queda pendiente en el central |
| 4 | Surtir y enviar | Central | EN-##### | Resta al central; el envío queda en tránsito |
| 5 | Recibir el envío | Unidad | RE-{UNI}-##### | Suma a la unidad; registra diferencias |
| 6 | Entregar a un área | Unidad | VS-{UNI}-##### | Resta a la unidad y registra dónde se usó |
| 7 | Contar y dar de baja | Central y unidades | CF-{ALM}-#### / AJ-##### | Ajusta diferencias; baja lotes vencidos |
| 8 | Exportar | Dirección | Excel / TXT | Ninguno |

## 4. Reglas de cálculo (no cambiar)
- **Consumo diario:** promedio de los 28 días anteriores de lo que pidieron las áreas, incluido lo que no se pudo entregar. Si hay menos de 28 días de historia, se completa con lo esperado.
- **Existencia utilizable:** existencia sin lotes vencidos. Solo esta se entrega o se envía.
- **Primero en caducar, primero en salir:** entregas, envíos y bajas sin lote toman primero el lote que caduca antes.
- **Unidad:** punto de reorden = consumo × 4 días; máximo = consumo × 12 días.
  - Sugerido para pedir = máximo − existencia utilizable − pendiente (requisiciones pendientes y envíos en tránsito).
  - "Por pedir" si existencia + pendiente ≤ reorden. "En camino" si la existencia está bajo el reorden pero lo pendiente lo cubre.
- **Central (compras de la red):** consumo de la red = suma de las 4 unidades.
  - Posición = existencia utilizable de los 5 almacenes + envíos en tránsito + órdenes de compra en tránsito.
  - Punto de reorden = consumo de la red × (días de entrega del proveedor + 7 de revisión semanal + 10 de seguridad). Máximo = reorden + consumo × 21.
  - Comprar si posición ≤ reorden. Sugerido = máximo − posición, redondeado hacia arriba al empaque de compra.
  - **Calendario de compras:** días hasta tocar el reorden = ⌊(posición − reorden) / consumo⌋, mostrado si es ≤ 14.
- **Surtido:** el central surte de lunes a sábado las requisiciones de días anteriores. Si no alcanza, surte lo que hay y queda "Surtida parcial". El envío llega al día siguiente.
- **Recepción:** por defecto llega lo enviado. Si llega menos, se registra un renglón DIF informativo que no mueve existencia.
- **Bajas:** los lotes vencidos no se entregan; se dan de baja con un ajuste. En la simulación se dan de baja los lunes.
- **Nivel de servicio:** lo surtido entre lo pedido, en las requisiciones de los últimos 30 días que no estén pendientes.
- **Estados:** Agotado, Por pedir, En camino, Comprar, Suficiente, Exceso (más de 30 días en unidades o 60 en el central) y Sin uso. En documentos: Pendiente, Surtida, Surtida parcial, En tránsito y Recibido. En lotes: Vencido.
- **Valor del inventario:** cantidad × costo del lote.

## 5. Operaciones que se capturan
Se guardan como una lista de operaciones que se reproduce sobre la simulación (ver `build(ops)` en el motor): `REQ`, `SURT`, `RCU`, `SAL`, `CONTEO`, `BAJA`, `OC` y `REC`.
- Cada operación lleva la hora de captura.
- Deshacer quita el último grupo de operaciones. Restablecer borra todas.
- Una operación sin existencia suficiente se rechaza y se avisa al usuario.

## 6. Exportación a ALPHA
- **Excel de 14 hojas:** Movimientos, Requisiciones, Envios, Existencias, Resumen_existencias, Compras_sugeridas, Pedidos_sugeridos, Ordenes_compra, Conteos, Catalogo, Almacenes, Areas, Proveedores y Diccionario. Las columnas exactas están en `workbook()` de la demo actual.
- Fechas como fechas reales de Excel. Los catálogos llevan una columna vacía `clave_alpha`.
- Filtros de la exportación: rango de fechas y "solo capturados".
- **TXT de conteo por almacén:** `clave<TAB>cantidad`, una línea por insumo, con fin de línea CRLF.
- **Preguntas para Castelec:** formato de importación de inventario, cómo maneja transferencias y mercancía en tránsito, mapeo de claves y si ALPHA está en servidor propio, en línea o en la nube.

## 7. Guía de la demo (contenido)
Qué es la demo, el diagrama de la red, el ciclo de abasto, para qué sirve cada rol, un recorrido sugerido de 8 pasos, conceptos clave, estados y colores, qué es simulado y qué hay que confirmar con el cliente. El texto está en `pGuia()` y en `HELP` de la demo actual; reescríbelo más corto donde se pueda.

## 8. Recorrido de presentación
1. Dirección › Inicio.
2. Unidad Oriente › Pedir: enviar la requisición sugerida de 9 insumos.
3. Central › Surtir: surtir lo de Oriente y lo de Poniente.
4. Unidad Norte › Recibir: confirmar el envío y bajar una cantidad para mostrar una diferencia.
5. Unidad Norte › Entregar: un vale a Quirófano o Urgencias.
6. Unidad Poniente › Conteo y bajas: dar de baja el vencido y aplicar un conteo.
7. Central › Compras: generar órdenes y recibir la que llega hoy.
8. Dirección › Exportar a ALPHA.

## 9. Escenario esperado al 12 dic 2026 (semilla 7, sin capturas)
Úsalo como pruebas del motor portado:
- Requisición pendiente única: **RQ-PTE-0026** (Poniente).
- Envíos en tránsito: **EN-00110 → NTE** y **EN-00111 → SUR**.
- Unidad Oriente con **9** insumos por pedir y Norte con **1**.
- **9** compras sugeridas en el central.
- Nivel de servicio de 30 días: **97 %**.
- Existe un lote vencido en Poniente (Clorhexidina 2 %).
- La orden con más retraso es **OC-2026-0021** (Andrómeda), que llegó 6 días tarde en noviembre.

Si al portar el motor cambia algún número, el port está mal.
