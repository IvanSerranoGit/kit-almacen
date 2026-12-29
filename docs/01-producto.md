# 01 · Producto: perfiles, procesos y reglas (DIART)

Fuente de verdad funcional de la demo de DIART. Resume `docs/05-indicaciones-diart.md` (lo que pidió DIART) con las decisiones tomadas al construir.
Lo marcado **(por confirmar)** es provisional: DIART no lo ha definido, se puede cambiar en pantalla y nunca va fijo en el código.
Del kit anterior solo queda la exportación a ALPHA (§7).

## 1. Red y datos maestros

- **CEDIS DIART** (almacén central) y **7 sedes**: León, Texcoco, Tlaxcala, Pachuca, Azura Satélite, Azaura Durango y Marina. Nombres como vienen en el Excel **(por confirmar)**.
- **Dos flujos de reposición** **(por confirmar qué sede va en cada uno)**:
  - Transferencia: León, Tlaxcala, Pachuca y Durango. La sede pide por requerimiento y CEDIS surte.
  - Remisión + transferencia: Texcoco, Satélite y Marina. Cada procedimiento genera una remisión y CEDIS repone lo usado.
- Cada sede tiene un almacén, un servicio (Hemodinamia) **(por confirmar)**, conectividad (fija, celular o sin internet) y día de corte mensual **(por confirmar)**.
- **Catálogo:** 420 referencias en 5 familias: catéteres 90, balones 110, stents 120, guías 60 e introductores 40. La **referencia** es la clave única. Campos: referencia, descripción, familia, unidad (pieza), costo y proveedor **(por confirmar el mínimo)**. Descripciones genéricas y costos de ejemplo.
- **Lote y caducidad** no están en el catálogo: viven en la existencia y en cada movimiento. Un lote tiene una sola caducidad.
- Volumen de referencia: unas 4,600 piezas en CEDIS y 8,100 en León **(por confirmar si son piezas o referencias)**.

## 2. Perfiles y pantallas

Cinco perfiles; almacenista de sede y administrativo de servicio eligen sede (17 espacios en total). La matriz es una propuesta **(por confirmar)** y vive en `lib/permissions.ts`.

| Perfil | Qué hace | Alcance |
| --- | --- | --- |
| Gerencia de almacén | Autoriza requerimientos, ajustes, bajas y cargas iniciales; configura sedes y valores provisionales | Toda la red |
| Almacenista CEDIS | Surte y envía, recibe compras, cuenta, hace requisiciones de compra | CEDIS |
| Almacenista de sede | Recibe transferencias, registra requerimientos y consumo por procedimiento, cuenta | Su sede |
| Administrativo de servicio | Registra requerimientos y remisiones o salidas por procedimiento | Su sede |
| Compras (etapa 2) | Relaciona la orden de compra de ALPHA con la requisición | Toda la red |

Las pantallas de cada perfil están en `lib/navigation.ts`, con el bloque en que se construye cada una.

## 3. Procesos

1. **Requerimiento.** Se genera en ALPHA ERP; la app lo **registra** con su folio, Gerencia lo **autoriza** y se le da seguimiento hasta la recepción.
   Estados: registrado, autorizado, en surtido, surtido parcial, surtido, en tránsito, recibido, cerrado. En la demo surtir y enviar son un solo paso.
2. **Surtido y transferencia.** CEDIS elige lotes; se sugiere el que caduca primero (FEFO) y se puede cambiar. Si no alcanza, el surtido es parcial y lleva motivo. Lo enviado queda **en tránsito** y no suma a ninguna sede.
3. **Recepción.** La sede confirma por lote lo que llegó. Si llegó menos, queda una **diferencia** por aclarar con CEDIS: se resuelve como «apareció» (entrada autorizada en el origen) o como pérdida. El requerimiento se cierra solo al recibir completo o al resolver la diferencia.
4. **Consumo por procedimiento.** Con folio de procedimiento. En sedes con remisión es una **remisión**, que descuenta la existencia y pide la reposición a CEDIS; en las demás es una **salida**.
5. **Conteo cíclico.** Mensual, después del corte del servicio. Las diferencias se vuelven una **solicitud de ajuste**.
6. **Ajustes, bajas y carga inicial.** No cambian la existencia hasta que Gerencia las autoriza. Un lote vencido solo sale por baja autorizada.
7. **Compras (etapa 2).** Requisición del almacén, orden de compra emitida en ALPHA, recepción en CEDIS con lote, caducidad y costo. La app avisa y propone; no genera órdenes **(por confirmar)**.

## 4. Reglas

- La existencia se lleva por **sede, almacén, referencia, lote y caducidad**. El kardex siempre cuadra con ella.
- El **lote es obligatorio** en toda entrada y salida. Un lote vencido no se puede surtir, transferir ni consumir.
- **Cantidades primero.** Indicadores y pantallas operativas en piezas. El valor económico es una segunda capa («Mostrar valor», apagado por defecto).
- **Alertas de caducidad:** vencido y avisos a 30, 60 y 90 días **(por confirmar)**.
- **Valuación:** costo promedio o último costo **(por confirmar)**; cada entrada guarda su costo, así que se recalcula sin rehacer la historia.
- Cambiar un valor provisional no reescribe la historia simulada: aplica a los cálculos y a lo que se capture después.

## 4 bis. Catálogo e importación desde Excel

- **Catálogo:** búsqueda por referencia o descripción, filtro por familia, ficha con existencia por sede y sus lotes, alta y edición manual. La referencia no cambia después del alta. Dan de alta y editan Gerencia y almacenista CEDIS; Compras solo consulta **(por confirmar)**.
- **Asistente de importación**, para el catálogo y para existencias iniciales, en 5 pasos: archivo (con plantilla oficial), columnas (se reconocen por encabezado y se corrigen a mano), limpieza, vista previa con errores por renglón y confirmación.
- **Tolera:** encabezados que no están en la fila 1, filas vacías y subtítulos, celdas combinadas, fechas como texto (31/12/2027, 12/2027, 31 dic 2027) y números con comas, espacios o signo de pesos.
- **Errores por renglón:** referencia vacía o duplicada, familia desconocida, lote vacío, caducidad inválida o vencida, cantidad no numérica, referencia que no está en el catálogo. Los renglones con error se quedan fuera; lo demás se carga.
- **Catálogo:** una referencia que ya existe se actualiza; una nueva se inserta.
- **Existencias:** si la referencia es nueva y el renglón trae descripción y familia, el artículo se da de alta con la carga. Duplicado es la misma referencia con el mismo lote.
- **Cada carga** queda con folio (IMP-0001), fecha, responsable y un reporte descargable de insertados, actualizados y rechazados.
- **Existencia inicial:** exige archivo fuente, fecha de conteo, responsable y método de conciliación (texto libre; opciones **por confirmar**). Queda «En revisión» y no cambia el inventario hasta que Gerencia la autoriza en «Por autorizar».
- La importación corre en un Web Worker. El archivo no sale del navegador.

## 4 ter. Existencias, caducidades y trazabilidad

- **Existencias:** por referencia (piezas, lotes y próxima caducidad) o por lote, con búsqueda y filtros de sede y familia. La ficha de una referencia lista sus lotes por sede.
- **Alcance:** cada espacio consulta su sede; Gerencia y Compras, toda la red, con filtro de sede **(por confirmar)**.
- **Mostrar valor:** interruptor apagado al entrar, compartido por existencias y catálogo. El valor usa el método de valuación de Configuración y siempre lleva «Por confirmar».
- **Caducidades:** vencidos y un grupo por cada rango de aviso (cada rango excluye a los anteriores). La barra superior cuenta vencidos más el primer rango. Compras no tiene esta alerta.
- **Lote vencido:** no se surte ni se usa; sale solo por baja autorizada, que se pide desde Caducidades.
- **Rastreo de lote:** búsqueda por lote, referencia o descripción, incluidos lotes agotados. Muestra dónde está hoy cada pieza (sede y almacén, en tránsito, diferencia por aclarar) y la historia completa: entrada, transferencias, recepciones, remisiones o salidas, y ajustes, con folio, fecha y responsable. La dirección de la página guarda el lote, para compartirla.
- **Movimientos:** kardex con el saldo del lote y de la referencia en el almacén después de cada movimiento; búsqueda por referencia, lote o folio, y filtros de sede, tipo y periodo.

## 4 quáter. Requerimientos y surtido

- **Requerimiento ERP:** nace en ALPHA. La sede (almacén o servicio) lo registra con su folio y sus renglones, a mano o desde un archivo del ERP con columnas de folio, referencia y cantidad **(formato por confirmar)**. Gerencia de almacén lo autoriza.
- **Surtir y enviar (CEDIS):** atiende requerimientos autorizados y remisiones por reponer. Se elige lote por renglón: se sugiere el que caduca primero y se puede cambiar; los vencidos no aparecen. Si se manda menos de lo pedido es surtido parcial y exige motivo; lo que falta no queda pendiente.
- **Recibir transferencias (sede):** se confirma por lote lo que llegó. Lo que falte queda como diferencia por aclarar y no suma a ninguna sede.
- **Diferencias:** las aclara CEDIS desde «Surtir y enviar»: apareció en CEDIS (se pide un ajuste de entrada que espera autorización) o se dio por perdida **(quién aclara y cómo se cierra: por confirmar)**.
- **Seguimiento:** cada requerimiento muestra registrado, autorizado, surtido, en tránsito, recibido, diferencia y cerrado, con folio, fecha y responsable de cada documento.
- **Remisión por procedimiento / Salidas:** consumo por lote con el folio del procedimiento, sin datos de pacientes. En sedes con remisión pide la reposición a CEDIS; en sedes con transferencia solo descuenta.
- **Traspasos:** el almacén de una sede envía material a otra, por lote; el destino lo recibe como cualquier transferencia. **Por confirmar:** quién los inicia y si requieren autorización (provisional: el almacén de origen, sin autorización previa).

## 4 quinquies. Inventarios y ajustes

- **Calendario de conteos:** cada sede cuenta una vez al mes, el día siguiente a su corte de servicio (configurable en Sedes, **por confirmar**). Conteo cíclico muestra el calendario de la sede; Por autorizar, el de toda la red.
- **Conteo:** total o por familia. La lista trae cada lote con lo que dice el sistema y se cambia solo lo que no coincide **(mostrar la cantidad del sistema al contar: por confirmar)**. Se puede registrar un lote que no estaba en el sistema, con su caducidad.
- **Solicitud de ajuste:** al aplicar el conteo, las diferencias por lote se piden como ajuste, con motivo obligatorio y evidencia opcional (en la demo se guarda solo el nombre del archivo).
- **Baja de vencidos:** desde Caducidades, el almacén de la sede pide la baja del lote completo con motivo y evidencia opcional **(quién la pide: por confirmar)**. Solo procede con lotes vencidos y una solicitud a la vez por lote.
- **Carga inicial:** la carga de existencias del asistente queda «En revisión» con sus cuatro datos. Al autorizarse, cada lote entra como saldo inicial de la sede.
- **Por autorizar (Gerencia):** ajustes de conteo, bajas, ajustes por diferencias aclaradas y cargas iniciales. La existencia no cambia hasta aprobar; rechazar no la cambia. Queda la bitácora de quién pidió, quién decidió y cuándo.

## 5. Operaciones que se capturan

Registrar requerimiento, autorizarlo, surtir y enviar (requerimiento o remisión), recibir transferencia, registrar consumo por procedimiento, enviar un traspaso entre sedes, aclarar una diferencia, aplicar un conteo, pedir una baja, y aprobar o rechazar ajustes, bajas y cargas iniciales.
Se guardan en el navegador, se pueden deshacer y se borran con «Restablecer la demo». Una operación imposible (sin existencia, lote vencido, folio repetido) se rechaza con su motivo.
Las compras se capturan en su bloque (7).

## 6. Configuración «Por confirmar»

Editable en pantalla y guardada en el navegador: flujo, conectividad y corte de cada sede (Sedes); rangos de caducidad y método de valuación (Configuración).
La lista completa de pendientes, con su valor provisional y quién lo define, está en `lib/open-items.ts` y se ve en Configuración y en la guía.

## 7. Reportes y exportación a ALPHA

- **Reportes (etapa 1):** existencias, caducidades, movimientos, traspasos, consumos y valor económico. Filtros de sede y almacén, familia y periodo (13 semanas, 30 o 7 días); existencias, caducidades y valor son al corte de hoy. Cada uno se exporta a Excel con todas sus columnas y una hoja de filtros.
- **Consumos:** remisiones y salidas agrupadas por sede, servicio, tipo y referencia, en piezas y número de procedimientos. Hoy hay un servicio por sede (Hemodinamia, **por confirmar**).
- **Valor económico:** por sede y familia, con el método de valuación de Configuración (**por confirmar**). Es el único reporte en pesos.
- **Alcance:** una sede reporta lo suyo; Gerencia y Compras, toda la red (**por confirmar**).
- **Exportar a ALPHA (Gerencia):** Excel neutro de 11 hojas (movimientos, requerimientos, transferencias, consumos, existencias, conteos, ajustes, catálogo, sedes, proveedores y diccionario) y TXT de conteo por sede (`referencia`, `lote`, `caducidad`, `cantidad`, con tabuladores). Catálogo, sedes y proveedores llevan `clave_alpha` vacía para que DIART la llene. El formato lo debe confirmar Castelec.
- **Requerimientos desde ALPHA:** el camino contrario; la sede carga el archivo del ERP al registrar el requerimiento (formato provisional).

## 7 bis. Compras (etapa 2)

- **Requisición:** la crean el almacenista de CEDIS o Gerencia. Arranca con la propuesta (lo que está bajo mínimo en CEDIS) y se puede cambiar. Al crearla se separa en una requisición por proveedor.
- **Orden de compra:** Compras la emite en ALPHA y aquí registra su folio, la llegada estimada y el costo por pieza. Las cantidades son las de la requisición. La app nunca genera la orden **(por confirmar)**.
- **Recepción de compra:** el almacenista de CEDIS captura por renglón lote, caducidad, cantidad y costo. No se recibe material vencido. Una recepción cierra la orden, con un lote por renglón **(por confirmar)**.
- **Estados de la requisición:** sin orden → con orden, por llegar → recibida.
- **Mínimos y máximos:** por artículo y sede, editables por Compras y Gerencia **(por confirmar)**. El máximo debe ser mayor que el mínimo. Hay unos 30 de ejemplo.
- **Necesidades:** solo para artículos con nivel. Bajo mínimo: la existencia utilizable más lo que viene en camino no alcanza el mínimo; la propuesta es lo que falta para el máximo. Cubierto: bajo mínimo, pero lo pedido lo cubre.
- **Sedes:** lo que falta en una sede lo repone CEDIS; solo se compra lo que falta en CEDIS **(por confirmar)**.
- **Costos:** en compras solo los ve Compras.

## 7 ter. Conectividad y permisos

- **Dispositivo:** cada espacio (perfil y sede) hace de dispositivo. Su estado de conexión sale de la conectividad de la sede (**por confirmar**): sin internet arranca sin conexión.
- **Sin conexión:** todo se puede capturar; queda guardado en el dispositivo, en una cola, y los demás perfiles no lo ven (**por confirmar**).
- **Sincronización:** al reconectar, la cola se envía en orden, como si llegara en ese momento. Si algo ya no procede (por ejemplo, la existencia cambió o el folio ya existe), se descarta y se avisa (**por confirmar**).
- **Simular sin conexión:** disponible en cualquier espacio desde el estado de conexión.
- **Permisos:** la matriz vive en `lib/permissions.ts` y se edita en Configuración. Las pantallas de captura (surtir, recibir, remisión, traspasos, conteo y por autorizar) dependen de un permiso; las demás lo aplican por acción.
- **Renglones que propone la demo** (no venían en la matriz de DIART): traspaso entre sedes, baja de vencidos, catálogo, y mínimos y máximos.

### Escenario de compras (etapa 2)

Hoy CEDIS tiene una requisición de compra abierta, sin orden, con 4 artículos de su proveedor principal, además de las órdenes que ya vienen en camino.

## 8. Guía y recorrido

La guía («?») abre en el **recorrido de presentación de 11 pasos** (`lib/tour.ts`): cada paso dice qué hacer y qué demuestra, lleva al perfil y a la pantalla donde se hace, y queda marcado al abrirlo. Las otras pestañas explican la demo, la red, los perfiles, los pendientes de DIART y los conceptos.

El reporte de movimientos se puede acotar a una referencia o a un lote (kardex por referencia o lote).

## 9. Escenario esperado en la fecha de trabajo (semilla 7, sin capturas)

Fecha de trabajo provisional: **28 de diciembre de 2026** **(por confirmar: será el día de la presentación)**. El escenario se cumple con cualquier fecha y semilla.

- 2 requerimientos registrados, por autorizar (Tlaxcala y Durango).
- 1 requerimiento autorizado, por surtir (Pachuca).
- 2 transferencias en tránsito (León, por requerimiento; Marina, reposición de remisión).
- 1 recepción con diferencia por aclarar (Durango).
- 1 remisión pendiente de reposición (Satélite).
- 6 lotes que vencen en 30 días o menos y 1 lote vencido (León).
- 1 conteo con ajustes por autorizar (Pachuca).
- Carga inicial de CEDIS autorizada.
- CEDIS entre 4,300 y 4,900 piezas; León entre 7,800 y 8,400.
