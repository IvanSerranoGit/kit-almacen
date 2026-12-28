# Nuevas indicaciones para Claude Code: demo DIART

28 dic 2026 · @Iván

## Resumen de cambios

La demo deja de ser genérica y se ajusta a DIART: una red de 8 sedes con CEDIS DIART como almacén central, insumos de hemodinamia (catéteres, balones, stents, guías e introductores) y lote, caducidad y referencia como datos críticos. La fuente es el Excel “Aplicación de inventarios médicos DIART · Requerimientos”, integrado el 16 de diciembre de 2026 con las respuestas confirmadas del levantamiento inicial.

| Tema | Kit anterior | Ahora con DIART |
| --- | --- | --- |
| Red | Almacén Central y 4 unidades | CEDIS DIART y 7 sedes: León, Texcoco, Tlaxcala, Pachuca, Azura Satélite, Azaura Durango y Marina |
| Artículos | 36 insumos generales | Catéteres, balones, stents, guías e introductores; miles de referencias con importación desde Excel |
| Datos clave | Lote y caducidad | Referencia, lote y caducidad en cada artículo y cada movimiento, con trazabilidad |
| Pedido de la sede | Requisición creada en la app | Requerimiento generado en ALPHA ERP; la app lo registra y le da seguimiento |
| Surtido | Un solo tipo de envío | Transferencia en 4 sedes foráneas; remisión más transferencia en otras 3 |
| Prioridad | Pesos y cantidades por igual | Cantidades primero; el valor económico es una segunda capa |
| Compras | Sugerencias automáticas por punto de reorden | Compras emite la OC; mínimos y máximos por definir; queda para la etapa 2 |
| Ajustes | Directos | Requieren autorización |
| Usuarios | Dirección, central y unidades | Almacenistas, administrativos de servicio y Compras; uso en computadora y celular, con conectividad limitada |

Ocho decisiones siguen pendientes de DIART. Mientras llegan, la demo usa valores provisionales marcados como “Por confirmar” (ver Pendientes de DIART). En este documento, “etapa 1 y 2” son las etapas del producto que pide DIART; “fases” son las de construcción en Claude Code.

## Cómo debe proceder Claude Code

Claude Code ya avanzó con el kit. Antes de tocar código debe medir qué cambia y esperar aprobación. El orden de trabajo es este:

1. Guardar este documento como `docs/05-indicaciones-diart.md`, y el Excel y el Word de DIART en `referencia/diart/`. Leer los tres completos.
2. Escribir `docs/06-impacto-diart.md` con:
   - la fase en la que va;
   - una tabla de lo construido (pantalla, componente o módulo del motor) con la decisión de conservar, adaptar o rehacer, y por qué.
3. Proponer en ese mismo archivo:
   - el modelo de datos nuevo (entidades y relaciones);
   - el plan de fases actualizado.
4. **Detenerse y esperar aprobación.**
5. Implementar por bloques, con un punto de aprobación al cerrar cada uno:
   1. Datos maestros y motor: sedes, catálogo, lotes y datos simulados.
   2. Importación desde Excel.
   3. Existencias, caducidades y trazabilidad por lote.
   4. Requerimientos, surtido, transferencia, remisión y recepción.
   5. Inventarios y ajustes autorizados.
   6. Reportes.
   7. Compras (etapa 2).
   8. Roles, celular y conectividad limitada.

Siguen vigentes todas las reglas de `CLAUDE.md`:

- el sistema de diseño ya aprobado;
- capturas a 390, 768 y 1440 px;
- revisión con `web-design-guidelines`;
- no inventar reglas de negocio.

Lo que este documento marca como “Por confirmar” se construye configurable, con un valor provisional visible, nunca escrito fijo en el código.

## Red de DIART: 8 sedes y dos flujos de surtido

CEDIS DIART es el almacén central y surte a las otras 7 sedes. Cuatro sedes foráneas reciben por transferencia. En otras tres, la reposición se hace con la remisión de cada procedimiento y, al mismo tiempo, se registra la transferencia.

![Diagram: CEDIS DIART compra y surte a 7 sedes por dos flujos (red de DIART · CEDIS y 7 sedes en dos flujos)](images/chart-54ccf7d5b207d6b4.png)

+ Qué sede va en cada flujo está por confirmar con DIART
+ Proveedores · OC de Compras
+ CEDIS DIART · Almacén central · Recibe compras y surte
+ Transferencia · 4 sedes foráneas, asignación provisional
  + León
  + Tlaxcala
  + Pachuca
  + Azaura Durango
+ Remisión + transferencia · 3 sedes, reposición por procedimiento
  + Texcoco
  + Azura Satélite
  + Marina
+ Proveedores → CEDIS DIART: compras
+ CEDIS DIART → Transferencia
+ CEDIS DIART → Remisión + transferencia

DIART todavía no dice qué sedes van en cada flujo. La demo usa esta asignación provisional, editable en el catálogo de sedes:

- **Transferencia:** las sedes fuera del valle de México.
- **Remisión:** las de la zona metropolitana.
- **Atributos configurables de cada sede:**
  - flujo de reposición;
  - conectividad (internet fijo, datos celulares o sin internet);
  - fecha de corte para el conteo cíclico;
  - sus almacenes.
- **Registro de cada transferencia:** origen, destino, fecha, artículos, lotes, caducidades y cantidades.
- **Traspasos entre sedes:** también se permiten, con el mismo registro.
- **Sede sin conexión de ejemplo:** en la demo, Texcoco opera sin conexión para mostrar la cola de sincronización. Es un ejemplo, no un dato de DIART.

## Catálogo de artículos e importación desde Excel

El catálogo debe soportar miles de referencias y cargarse desde Excel, incluso desde un archivo desordenado. DIART va a mandar un inventario corto de CEDIS que puede venir así, y servirá para validar la estructura de importación.

**Campos mínimos de un artículo**, según el documento de requerimientos v1.1:

| Campo | Regla |
| --- | --- |
| Referencia | Identificador operativo y clave única del artículo |
| Descripción | Texto libre; en los datos simulados incluye la medida (por ejemplo, 3.0 × 18 mm o 6 Fr) |
| Familia | Catéteres, Balones, Stents, Guías o Introductores |
| Unidad de medida | Pieza por defecto |
| Costo unitario | Complementario; ver Cantidades primero |
| Proveedor | Proveedor principal |

El lote y la caducidad no van en el catálogo: viven en las existencias y en cada movimiento.

**Pantalla de catálogo**

- Tabla virtualizada que se mantenga fluida con 10,000 referencias.
- Búsqueda por referencia o descripción y filtro por familia.
- Ficha del artículo en panel lateral, con existencia por sede y sus lotes.
- Alta y edición manual de artículos.

**Asistente de importación**, para el catálogo y para existencias iniciales:

1. Subir el archivo y descargar la plantilla oficial.
2. Mapear columnas. Se detectan por nombre del encabezado y se pueden corregir a mano.
3. Limpiar y validar. Debe tolerar:
   - encabezados que no están en la fila 1;
   - filas vacías y celdas combinadas;
   - fechas escritas como texto (31/12/2027);
   - números con comas y espacios sobrantes.
4. Vista previa con errores por renglón:
   - referencia vacía o duplicada;
   - familia desconocida;
   - lote vacío;
   - caducidad inválida o vencida;
   - cantidad no numérica.
5. Confirmar la carga. Queda con folio, fecha y responsable, y un reporte descargable de insertados, actualizados y rechazados.

La importación corre en un Web Worker para no congelar la pantalla con 10,000 renglones.

## Existencias, lotes, caducidad y trazabilidad

La existencia se lleva por sede, almacén, referencia, lote y caducidad. Cada movimiento (entrada, salida, transferencia, recepción y ajuste) guarda esos cinco datos y la cantidad.

- **Almacenes:** el modelo admite varios por sede. La demo usa uno por sede, hasta que DIART diga si hay más.
- **Elección de lote:**
  - En salidas y transferencias, el lote es obligatorio.
  - El sistema sugiere el que caduca primero, pero el almacenista puede elegir otro.
  - Los lotes vencidos no se pueden usar.
- **Alertas de caducidad:** son la primera alerta prioritaria de DIART.
  - Rangos configurables. Provisionalmente: vencido, 30, 60 y 90 días.
  - Contador en la barra superior y vista “Por caducar” filtrable por sede y familia.
- **Rastreo de lote** (pantalla nueva):
  - Se busca por lote o por referencia.
  - Muestra dónde está hoy cada pieza: sede, almacén y cantidad.
  - Muestra su historia completa: entrada de proveedor, transferencias, recepciones, remisiones o salidas, y ajustes.
  - Sirve para atender un retiro de producto del fabricante.
- **Bajas de vencidos:** se registran como ajuste, que pasa por autorización (ver Inventarios).

## Requerimientos ERP, surtido, transferencia, remisión y recepción

La sede ya no crea su pedido en la app. Lo genera en ALPHA ERP, y la app lo registra, lo autoriza y le da seguimiento hasta la recepción. El sistema debe conservar la relación entre requerimiento, surtido, transferencia, remisión y recepción.

![Diagram: Requerimientos y remisiones terminan en la misma transferencia (flujo de surtido · dos entradas, una transferencia)](images/chart-994f8ff45adbbfac.png)

+ Cada documento queda ligado al siguiente, de la solicitud a la recepción
+ Todas las sedes
+ 3 sedes con remisión
+ Requerimiento · generado en ALPHA
+ Registro · folio ERP en la app
+ Autorización · rol que autoriza
+ Procedimiento · consume material
+ Remisión · por procedimiento
+ CEDIS surte (highlighted) · elige lotes
+ Transferencia · en tránsito
+ Recepción en sede · confirma por lote
+ Diferencia · se aclara con CEDIS
+ Requerimiento → Registro
+ Registro → Autorización
+ Autorización → CEDIS surte
+ Procedimiento → Remisión
+ Remisión → CEDIS surte
+ CEDIS surte → Transferencia
+ Transferencia → Recepción en sede
+ Recepción en sede → Diferencia: si falta algo

- **Registro del requerimiento:**
  - Captura manual del folio de ALPHA y sus renglones (referencia y cantidad).
  - O importación desde un archivo exportado de ALPHA, con formato provisional.
  - La pantalla “Pedir al central” del kit se reemplaza por “Registrar requerimiento ERP”.
- **Estados del requerimiento:** Registrado, Autorizado, En surtido, Surtido parcial, Surtido, En tránsito, Recibido y Cerrado.
  - El detalle muestra una línea de tiempo con cada documento ligado.
- **Surtido en CEDIS:**
  - Por lote. Sugiere el que caduca primero.
  - Permite surtido parcial, con motivo.
- **Remisión por procedimiento** (en las 3 sedes de ese flujo):
  - Registra el folio del procedimiento, sin datos de pacientes.
  - Descuenta la existencia de la sede y crea la necesidad de reposición.
  - La transferencia de reposición queda ligada a esa remisión.
- **Recepción en sede:**
  - Se confirma por lote; lo que no llegó queda como diferencia por aclarar.
  - Mientras no se reciba, la mercancía aparece en tránsito y no suma a ninguna sede.

## Inventarios: carga inicial, cíclicos y ajustes autorizados

El arranque real será el inventario de CEDIS que comparta DIART, y después se harán conteos cíclicos mensuales en cada sede.

**Carga inicial**

- Se hace con el asistente de importación.
- La regla de DIART: una existencia inicial no es válida sin archivo fuente, fecha de conteo, responsable y método de conciliación. El formulario exige los cuatro datos y los guarda junto con la carga.
- La carga queda “En revisión” hasta que alguien la autoriza. Después se convierte en el saldo inicial de cada lote.

**Conteos cíclicos**

- DIART los hace cada mes, después del corte de cada servicio.
- Calendario por sede con su fecha de corte configurable.
- El conteo puede ser total o por familia.
- Se captura por referencia, lote, caducidad y cantidad contada, con buscador y pensado para celular.

**Diferencias y ajustes autorizados**

1. El almacenista aplica el conteo. El sistema calcula las diferencias contra el sistema, por lote.
2. Las diferencias se vuelven una solicitud de ajuste, con motivo y evidencia opcional.
3. Un rol autorizador aprueba o rechaza cada solicitud. Mientras tanto, la existencia no cambia.
4. Al aprobarse se aplica el ajuste. Queda en bitácora quién lo pidió, quién lo autorizó y cuándo.

La bandeja “Por autorizar” junta ajustes, bajas de vencidos y cargas iniciales.

## Cantidades primero, valor como segunda capa

DIART necesita cantidad y valor económico, pero la prioridad real son las cantidades. El método de costeo todavía no está definido.

- **Cantidades como protagonistas:** en todas las pantallas operativas los indicadores y las tablas muestran piezas. El inicio de cada rol no abre con pesos.
- **El valor es opcional:**
  - Aparece con un interruptor “Mostrar valor” en existencias y catálogo, apagado por defecto.
  - Siempre está visible en el reporte de valor económico.
- **Método de valuación configurable:** último costo o costo promedio ponderado.
  - Provisional: costo promedio, con la etiqueta “Por confirmar” junto a cada cifra de valor.
- **Costo en cada entrada:** se guarda el costo de cada lote, para poder recalcular con cualquier método cuando DIART decida.

## Compras (etapa 2)

Compras emite las órdenes de compra y el almacén pide material por requisición. Las compras se concentran en CEDIS, aunque las unidades también generan requerimientos que pasan por Compras. DIART dejó esto para la etapa 2: en la demo va completo, pero marcado con la etiqueta “Etapa 2”.

- **Flujo:** requisición del almacén → orden de compra emitida por Compras → recepción en CEDIS, capturando referencia, lote, caducidad, cantidad y costo.
- **Necesidades de compra:**
  - Por ahora la app solo avisa y propone. Puede crear una requisición, pero nunca una orden de compra automática; esa decisión está pendiente.
  - Se calculan solo para los artículos que tengan mínimo y máximo configurados.
- **Mínimos y máximos:**
  - Se configuran por artículo y por sede, en una tabla editable.
  - En la demo se precargan en unos 30 artículos, con la etiqueta “Ejemplo: por confirmar”.
  - Se retiran del motor las reglas fijas de 4 y 12 días y de reorden por proveedor del kit anterior.
- **Orden de compra:** se registra con su folio de ALPHA, porque la emite Compras en el ERP. La app solo la relaciona con la requisición y con la recepción.

## Usuarios, roles, celular y conectividad limitada

Los usuarios son almacenistas, administrativos de los servicios y Compras. Los administrativos trabajan en computadora y los almacenistas en computadora y celular. Las sedes de CDMX no tienen internet fijo y usan datos celulares, y hay un servicio sin internet que DIART está resolviendo.

**Roles y permisos (propuesta, por confirmar con DIART).** El selector de rol de la demo cambia a estos perfiles, y cada uno elige su sede:

| Acción | Almacenista CEDIS | Almacenista de sede | Administrativo de servicio | Compras | Gerencia de almacén |
| --- | --- | --- | --- | --- | --- |
| Registrar requerimiento ERP |  | ✓ | ✓ |  |  |
| Autorizar requerimiento |  |  |  |  | ✓ |
| Surtir y enviar | ✓ |  |  |  |  |
| Recibir transferencia |  | ✓ |  |  |  |
| Registrar remisión por procedimiento |  | ✓ | ✓ |  |  |
| Conteo físico | ✓ | ✓ |  |  |  |
| Autorizar ajustes, bajas y carga inicial |  |  |  |  | ✓ |
| Requisición de compra | ✓ |  |  |  | ✓ |
| Orden de compra |  |  |  | ✓ |  |
| Recepción de compra | ✓ |  |  |  |  |
| Reportes | Su sede | Su sede | Su sede | Toda la red | Toda la red |

“Gerencia de almacén” es el rol que autoriza; DIART no lo nombró y falta confirmar quién solicita, autoriza, surte y recibe.

**Celular primero para el almacenista.** Estas pantallas se diseñan primero para 390 px, con objetivos de 44 px y la acción principal fija abajo:

- recibir transferencia;
- surtir (lista de surtido por lote);
- remisión o salida;
- conteo;
- rastreo de lote.

**Conectividad limitada (simulada en la demo):**

- Indicador de conexión en la barra superior.
- Interruptor “Simular sin conexión”: las capturas se quedan en una cola local con el aviso “3 registros por sincronizar” y un botón “Sincronizar”.
- No se construye sincronización real con servidor. Esa decisión (captura offline o sincronización posterior) está pendiente.

## Reportes

DIART pide seis reportes para la etapa 1. Todos tienen filtros por sede, almacén, familia y periodo, y se exportan a Excel.

| Reporte | Qué muestra |
| --- | --- |
| Existencias | Piezas por sede, almacén, familia, referencia y lote, con caducidad |
| Caducidades | Lotes vencidos y por vencer, por rango configurable y por sede |
| Movimientos | Kardex por referencia o lote, con saldo después de cada movimiento |
| Traspasos | Transferencias por origen y destino, en tránsito, recibidas y con diferencias |
| Consumos | Salidas y remisiones por sede, servicio y periodo, en piezas |
| Valor económico | Valor por sede y familia, con el método de valuación elegido |

La exportación a ALPHA del kit anterior (Excel neutro y TXT de conteo) se conserva. Se agrega el camino contrario: importar los requerimientos exportados desde ALPHA, con un formato provisional, hasta que DIART confirme si el ERP puede exportarlos y en qué formato.

## Datos simulados para la demo

El motor se queda determinístico (con semilla), pero cambia de contenido: ahora tiene un catálogo de hemodinamia, las 8 sedes de DIART y los flujos de este documento. Las descripciones son genéricas, sin marcas reales, y los costos son de ejemplo, no precios reales.

| Familia | Ejemplos de descripción | Referencias simuladas | Costo de ejemplo (MXN) |
| --- | --- | --- | --- |
| Catéteres | Catéter diagnóstico JR4 6 Fr 100 cm; catéter guía EBU 3.5 6 Fr | 90 | 900 a 6,000 |
| Balones | Balón semidistensible 2.5 × 15 mm; balón no distensible 3.0 × 12 mm | 110 | 3,000 a 15,000 |
| Stents | Stent liberador de fármaco 3.0 × 18 mm | 120 | 8,000 a 35,000 |
| Guías | Guía coronaria 0.014" 190 cm; guía hidrofílica 0.035" 150 cm | 60 | 800 a 4,500 |
| Introductores | Introductor radial 6 Fr; introductor femoral 7 Fr 11 cm | 40 | 300 a 1,500 |

- **Volumen:** DIART reportó más de 4,500 artículos en CEDIS y más de 8,000 en León.
  - La demo lo interpreta como piezas: unas 4,600 en CEDIS y 8,100 en León, y las demás sedes con menos.
  - Falta confirmar si son piezas o referencias.
- **Lotes:**
  - Vida útil de 12 a 36 meses.
  - Algunos lotes deben estar por vencer o vencidos, para que las alertas tengan contenido.
- **Historia:** 13 semanas de requerimientos, surtidos, transferencias, remisiones por procedimiento (en las 3 sedes de ese flujo), recepciones con alguna diferencia y conteos cíclicos mensuales.
  - Los procedimientos se identifican con un folio, sin datos de pacientes.
- **Prueba de volumen:** un catálogo sintético de 10,000 referencias, para comprobar el rendimiento de la tabla y de la importación.
- **Archivo de prueba:** un `referencia/diart/inventario-corto-cedis-ejemplo.xlsx` desordenado a propósito, para mostrar el asistente de importación en la presentación. Debe traer encabezados en la fila 3, fechas como texto y dos referencias duplicadas.
- **Fecha de trabajo:** una constante configurable. Se fija en la fecha de la presentación.

**Escenario esperado en la fecha de trabajo.** Sirve como pruebas del motor y como guion de la presentación:

- 2 requerimientos ERP por autorizar y 1 autorizado por surtir.
- 2 transferencias en tránsito y 1 recepción con diferencia.
- 1 remisión por procedimiento pendiente de reposición.
- 6 lotes que vencen en 30 días o menos y 1 vencido.
- 1 conteo cíclico con ajustes por autorizar.
- La carga inicial de CEDIS, ya autorizada.

## Pendientes de DIART y cómo tratarlos en la demo

Hay 14 puntos abiertos: los 8 del Excel, más los que agrega el documento Word v1.1 y tres inconsistencias entre ambos. La demo resuelve cada uno con un valor provisional y lo marca “Por confirmar” donde aparece. Cuando DIART conteste, se cambia el estado aquí y el valor en la configuración.

| Tema | Qué falta | Responsable | Valor provisional en la demo | Dónde se cambia | Estado |
| --- | --- | --- | --- | --- | --- |
| Inventario corto de CEDIS | El archivo fuente para cargar existencias reales | DIART | Inventario simulado y archivo de ejemplo desordenado | Importación | Pendiente |
| Sedes con transferencia | Cuáles son las 4 sedes foráneas | DIART | León, Tlaxcala, Pachuca y Azaura Durango | Sedes | Pendiente |
| Sedes con remisión | Cuáles son las 3 sedes y su procedimiento | DIART | Texcoco, Azura Satélite y Marina | Sedes | Pendiente |
| Nombres oficiales | Si es “Azaura Durango” o “Azura Durango” | DIART | Como vienen en el Excel | Sedes | Pendiente |
| Sedes que surte CEDIS | El Word dice “ocho sedes”, pero la lista de 8 incluye a CEDIS | DIART | 7 sedes más CEDIS | Sedes | Pendiente |
| Volumen reportado | Si 4,500 y 8,000 son piezas o referencias | DIART | Piezas | Datos simulados | Pendiente |
| Catálogo mínimo | Confirmar los campos | DIART | Referencia, descripción, familia, unidad, costo y proveedor | Catálogo | Pendiente |
| Alerta de caducidad | Los rangos de aviso | DIART y diseño | Vencido, 30, 60 y 90 días | Configuración | Pendiente |
| Método de valuación | Último costo, promedio u otro | DIART y Compras | Costo promedio | Configuración | Pendiente |
| Mínimos y máximos | Niveles por artículo y sede | DIART y Compras | Ejemplos en unos 30 artículos | Configuración | Pendiente |
| Órdenes de compra | Si la app solo avisa o también genera OC | DIART y Compras | Solo avisa y crea requisiciones | Compras | Pendiente |
| Roles y permisos | Quién solicita, autoriza, surte y recibe | DIART | Matriz propuesta en este documento | Selector de rol | Pendiente |
| Requerimientos desde ALPHA | Si el ERP los exporta y en qué formato | DIART y Castelec | Captura manual e importación con formato provisional | Requerimientos | Pendiente |
| Operación sin internet | Captura offline o sincronización posterior | DIART y diseño | Cola local simulada | Barra superior | Pendiente |

## Qué se conserva y qué se reemplaza del kit anterior

Se conservan el stack, el sistema de diseño aprobado y la forma de trabajo. Cambian el producto, los datos y las reglas de negocio.

| Parte del kit | Decisión | Qué hacer |
| --- | --- | --- |
| `CLAUDE.md` | Adaptar | Reescribir “Qué estamos construyendo” para DIART. Agregar la regla de que lo “Por confirmar” siempre es configurable |
| `docs/01-producto.md` | Reemplazar | Este documento manda en red, catálogo, flujos, reglas y escenario. Del anterior solo queda la exportación a ALPHA |
| `docs/02-diseno.md` | Conservar | Ajustar: indicadores en piezas y pantallas de almacenista diseñadas primero para celular |
| `docs/03-fases.md` | Reemplazar | Usar el plan por bloques de “Cómo debe proceder Claude Code”, una vez aprobado el análisis de impacto |
| Motor (`lib/engine`) | Adaptar | Conservar el patrón de semilla, operaciones capturadas y deshacer. Cambiar datos, flujos y quitar las reglas fijas de reorden |
| Pruebas del escenario del 12 de diciembre | Reemplazar | Usar el escenario de “Datos simulados para la demo” |
| Shell, navegación, ⌘K y kardex en panel lateral | Conservar | Cambiar los roles y el menú de cada rol |

**Componentes nuevos**

- `ImportWizard` (asistente de importación en 5 pasos).
- `LotPicker` (elegir lote con caducidad y existencia).
- `ApprovalQueue` (bandeja de autorizaciones).
- `TraceTimeline` (historia de un lote).
- `RequirementTimeline` (estados del requerimiento con sus documentos).
- `ConnectionStatus` (indicador y cola sin conexión).
- `ExpiryBadge` (semáforo de caducidad).

**Recorrido nuevo para presentar a DIART:**

1. Gerencia: inicio de la red, con lo pendiente de las 8 sedes.
2. Importar el inventario corto de CEDIS desde el Excel desordenado de ejemplo.
3. Almacenista de León: registrar un requerimiento ERP.
4. Gerencia: autorizarlo.
5. Almacenista CEDIS: surtirlo eligiendo lotes y enviar la transferencia.
6. Almacenista de León: recibirla en celular, con una diferencia.
7. Almacenista de Marina: registrar una remisión por procedimiento y ver la reposición que genera.
8. Rastreo de un lote de stent de punta a punta.
9. Caducidades: ver las alertas y pedir la baja de un lote vencido.
10. Gerencia: autorizar un ajuste de conteo.
11. Reportes y exportación a Excel.

## Prompt para pegar en Claude Code

Antes de pegarlo:

- Exporta este documento a Markdown y guárdalo como `docs/05-indicaciones-diart.md`.
- Copia el Excel y el Word de DIART a `referencia/diart/`.

```text
Hay cambios de fondo: la demo ahora es para DIART, un cliente real.
Lee completos docs/05-indicaciones-diart.md y los archivos de referencia/diart/ (Excel y Word del levantamiento). Ese documento manda sobre docs/01-producto.md y docs/03-fases.md donde se contradigan; el sistema de diseño aprobado y las reglas de CLAUDE.md siguen vigentes.

No cambies código todavía. Escribe docs/06-impacto-diart.md con:
1. En qué fase vas y qué está construido y funcionando.
2. Una tabla de lo construido (pantallas, componentes, módulos del motor, pruebas) con la decisión de conservar, adaptar o rehacer, y por qué.
3. El modelo de datos nuevo: sedes, almacenes, artículos, lotes, existencias, requerimientos ERP, surtidos, transferencias, remisiones, recepciones, conteos, ajustes y autorizaciones, con sus relaciones.
4. El plan por bloques de la sección "Cómo debe proceder Claude Code", con su estimado de esfuerzo y lo que puedes reutilizar.
5. Las dudas que tengas sobre el documento.

Todo lo marcado "Por confirmar" se construye configurable, con su valor provisional visible en la interfaz. Al terminar, resúmelo en 10 líneas y espera mi aprobación.
```

Cuando apruebes el análisis, la siguiente instrucción es: “Aprobado con estos cambios: … Empieza el bloque 1 (datos maestros y motor) y detente al terminarlo con capturas y pruebas.”
