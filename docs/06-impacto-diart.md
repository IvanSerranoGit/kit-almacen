# 06 · Impacto de las indicaciones de DIART

28 dic 2026 · Análisis previo a cualquier cambio de código. Fuentes: `docs/05-indicaciones-diart.md` y `referencia/diart/Aplicación de inventarios médicos DIART · Requerimientos.xlsx` (4 hojas, leídas completas).

**El Word v1.1 no está en la carpeta.** El Excel solo trae su liga de Google Docs y no pude abrirla (el conector de Drive no se autenticó). Todo lo que este análisis sabe del Word viene de lo que cita `05-indicaciones-diart.md`. Ver duda 1.

## 1. En qué fase va y qué funciona

Las 7 fases del kit (0 a 6) están terminadas y aprobadas. La demo genérica está publicada en https://almacenes-demo.vercel.app desde la rama `desarrollo` (commit `0f992d4`).

Construido y funcionando hoy:

- **Motor** determinístico (semilla 7, día de trabajo 12 dic 2026): 1 central y 4 unidades, 36 insumos, 6 áreas, 4 proveedores, 13 semanas de historia. 23 pruebas en verde.
- **3 espacios de trabajo** (Dirección, Almacén Central, 4 unidades) con 42 rutas estáticas.
- **Procesos con captura en vivo y deshacer:** pedir al central, surtir (con parcial), recibir con diferencia, entregar a áreas, conteo y bajas, compras sugeridas, generar y recibir órdenes.
- **Consultas:** existencias, movimientos con kardex, caducidades, consumo por área, catálogo.
- **Exportación a ALPHA:** Excel de 14 hojas y TXT de conteo.
- **Shell:** barra lateral, barra inferior en móvil, ⌘K, guía, recorrido de 8 pasos, claro y oscuro.
- **Calidad:** Lighthouse móvil 98 a 100 en rendimiento y 100 en accesibilidad; recorrido completo automatizado con Playwright.

## 2. Qué se conserva, se adapta o se rehace

Resumen: el **sistema de diseño, el shell y la mayoría de los componentes propios se conservan**. El **motor se rehace casi completo** (cambia el modelo, no solo los datos). Las **pantallas se adaptan o se rehacen** según cuánto dependan del modelo anterior.

### Fundaciones

| Parte | Decisión | Por qué |
| --- | --- | --- |
| Stack, `globals.css`, tokens, `components/ui/*` | Conservar | Diseño aprobado; nada de DIART lo contradice |
| Exportación estática y carga por pantalla (`screen-view.tsx`) | Conservar | El patrón de un chunk por pantalla sirve igual; cambia la lista de pantallas |
| Rutas `[rol]/[pantalla]` | Adaptar | Ahora hay 5 perfiles y cada uno elige sede: pasa a `[rol]/[sede]/[pantalla]` (o equivalente) |
| `lib/format.ts` | Conservar | Fechas, moneda y plurales es-MX siguen igual; se agregan piezas y días para caducar |
| `lib/store.ts`, `capture.ts`, deshacer y restablecer | Adaptar | El patrón de operaciones capturadas se queda. Crece: catálogo editado, importaciones, configuración y cola sin conexión también persisten |
| `lib/ui-store.ts`, `drafts.ts` | Adaptar | Se agregan “Mostrar valor” y “Simular sin conexión”; los borradores cambian de forma |
| `/design` | Adaptar | Se agregan los 7 componentes nuevos |
| Página de error, 404 y guardia de capturas | Conservar | Independientes del negocio |

### Motor (`lib/engine`)

| Módulo | Decisión | Por qué |
| --- | --- | --- |
| `data.ts` | Rehacer | 8 sedes, 5 familias, unas 420 referencias generadas, sin áreas ni reglas por proveedor |
| `types.ts` | Rehacer | Entidades nuevas (sección 3). El lote pasa de detalle interno a dato obligatorio de cada movimiento |
| `build.ts` | Rehacer, conservando el patrón | Se quedan la semilla, el orden determinístico y la aplicación de operaciones capturadas. Cambian todos los flujos: requerimiento ERP, autorización, surtido por lote, remisión, ajustes con autorización |
| `calc.ts` | Rehacer | Se retiran reorden de 4 y 12 días, compras sugeridas por proveedor y nivel de servicio. Entran rangos de caducidad, mínimos y máximos por artículo y sede, y valuación configurable |
| `export.ts` | Adaptar | Se conserva el armado de hojas y el TXT; cambian columnas (referencia, lote, caducidad) y se agregan los 6 reportes |
| `engine.test.ts`, `store.test.ts` | Rehacer | Escenario nuevo. La prueba de paridad con `referencia/engine.js` deja de aplicar |

### Componentes propios

| Componente | Decisión | Por qué |
| --- | --- | --- |
| `AppShell`, `AppSidebar`, `TopBar`, `MobileTabBar`, `PageHeader`, `ThemeToggle` | Conservar | Solo cambian menús; la barra superior gana `ConnectionStatus` y el contador de caducidades |
| `RoleSwitcher` | Adaptar | 5 perfiles y selección de sede |
| `CommandMenu` | Adaptar | Busca además por referencia, lote y folio ERP |
| `KardexSheet` | Adaptar | Kardex por referencia o por lote, con saldo por lote |
| `DocumentSheet` | Adaptar | Documentos nuevos y sus ligas; base de `RequirementTimeline` |
| `DataTable` | Adaptar | Falta virtualización para 10,000 renglones (duda 9) |
| `ItemCombobox` | Adaptar | Con miles de referencias necesita búsqueda acotada, no la lista completa |
| `LineItemsEditor`, `QuantityInput`, `CheckToggle` | Conservar | Se reutilizan en requerimiento, surtido, recepción y conteo |
| `StatusBadge` | Adaptar | Estados nuevos del requerimiento, la transferencia y el ajuste |
| `KpiStat`, `PendingList`, `ActivityFeed`, `ProcessRail`, `EmptyState`, `Filters`, `HelpHint`, `Term`, `BarListChart`, `WeeklyUseChart` | Conservar | Genéricos; los indicadores pasan de pesos a piezas |
| `GuideSheet`, `TourBar`, `lib/tour.ts` | Rehacer contenido | Recorrido nuevo de 11 pasos |
| `ImportWizard`, `LotPicker`, `ApprovalQueue`, `TraceTimeline`, `RequirementTimeline`, `ConnectionStatus`, `ExpiryBadge` | Nuevo | Los pide el documento |

### Pantallas

| Pantalla actual | Decisión | Qué pasa con ella |
| --- | --- | --- |
| Inicio de Dirección | Adaptar | Inicio de Gerencia: pendientes de 8 sedes, en piezas, con “Por autorizar” |
| Inicio de central e Inicio de unidad | Adaptar | Inicio de almacenista CEDIS y de sede; misma estructura, otros pendientes |
| Pedir al central | Rehacer | “Registrar requerimiento ERP”: folio de ALPHA, renglones e importación |
| Surtir requisiciones | Rehacer | Surtido por lote con `LotPicker`, parcial con motivo, dos orígenes (requerimiento y remisión) |
| Recibir envíos | Adaptar | Recepción por lote; la diferencia queda por aclarar |
| Entregar a áreas | Rehacer | “Remisión por procedimiento” (3 sedes) y “Salida” (duda 3) |
| Conteo y bajas | Rehacer | Conteo por lote, total o por familia; diferencias y bajas van a autorización |
| Compras | Rehacer | Requisición → OC con folio de ALPHA → recepción; etiqueta “Etapa 2”; mínimos y máximos editables |
| Existencias (unidad y matriz de red) | Adaptar | Por sede, almacén, referencia y lote; piezas primero, “Mostrar valor” |
| Caducidades | Adaptar | Rangos configurables, filtro por sede y familia, pedir baja |
| Movimientos | Adaptar | Tipos nuevos y lote en cada renglón |
| ¿Dónde se usó? | Adaptar | Reporte de consumos por sede y servicio, en piezas |
| Catálogo | Rehacer | Tabla virtualizada, ficha lateral, alta, edición e importación |
| Exportar a ALPHA | Adaptar | Se conserva y suma la importación de requerimientos |
| — | Nuevo | Rastreo de lote, Por autorizar, Importación, Sedes, Configuración, Reportes, Traspasos |

### QA y documentación

| Parte | Decisión | Por qué |
| --- | --- | --- |
| `qa/comun.mjs`, `servidor.mjs` | Conservar | Utilerías de captura y servidor estático |
| `qa/fase-2.mjs` a `fase-6.mjs` | Rehacer | Recorren pantallas y folios que dejan de existir; se escribe un guion por bloque (`qa/bloque-N/`) |
| `qa/fase-0` a `fase-6` (capturas) | Conservar | Historia del kit aprobado |
| `CLAUDE.md`, `01-producto.md`, `03-fases.md` | Adaptar o reemplazar | Como indica el documento; se hace al arrancar el bloque 1 |
| `02-diseno.md` | Conservar | Con dos ajustes: indicadores en piezas y celular primero para el almacenista |

## 3. Modelo de datos propuesto

### Maestros

| Entidad | Campos | Notas |
| --- | --- | --- |
| **Sede** | clave, nombre, tipo (CEDIS o sede), flujo de reposición, conectividad, día de corte | Flujo, conectividad y corte son editables y van marcados “Por confirmar” |
| **Almacén** | clave, sede, nombre | Varios por sede en el modelo; uno por sede en la demo |
| **Artículo** | referencia (clave única), descripción, familia, unidad, costo unitario, proveedor | Sin lote ni caducidad |
| **Familia** | Catéteres, Balones, Stents, Guías, Introductores | Lista cerrada; la importación rechaza otras |
| **Proveedor** | clave, nombre | Ya sin días de entrega ni reglas de reorden |
| **Mínimo y máximo** | referencia, sede, mínimo, máximo | Solo unos 30 artículos de ejemplo |
| **Usuario y perfil** | nombre, perfil, sede | 5 perfiles; la matriz de permisos es un dato, no código |
| **Configuración** | rangos de caducidad, método de valuación, fecha de trabajo, permisos | Cada valor provisional lleva su bandera “Por confirmar”, que la interfaz muestra |

### Existencias y movimientos

| Entidad | Campos | Notas |
| --- | --- | --- |
| **Lote** | referencia, lote, caducidad, costo de entrada | Un número de lote de una referencia tiene una sola caducidad; la importación marca el conflicto si no |
| **Existencia** | almacén, referencia, lote → cantidad | Se deriva de los movimientos; nunca se edita directo |
| **Movimiento** | folio, fecha y hora, tipo, sede, almacén, referencia, lote, caducidad, cantidad, costo, saldo del lote, usuario, documento de origen | Tipos: carga inicial, entrada de compra, salida por transferencia, recepción de transferencia, remisión, salida, ajuste de entrada, ajuste de salida, baja |

Lo que va en tránsito no pertenece a ninguna sede: sale del origen al enviar y entra al destino al recibir.

### Documentos y sus ligas

```
Requerimiento ERP ──autoriza──▶ Autorización
        │
        ▼
     Surtido ◀── Remisión por procedimiento (3 sedes)
        │
        ▼
  Transferencia ──▶ Recepción ──▶ Diferencia por aclarar
        ▲
        └── Traspaso entre sedes (sin surtido de CEDIS)

Conteo ──▶ Solicitud de ajuste ──▶ Autorización ──▶ Movimientos de ajuste
Lote vencido ──▶ Solicitud de baja ──▶ Autorización ──▶ Movimiento de baja
Importación de existencias ──▶ Carga inicial ──▶ Autorización ──▶ Saldos iniciales

Requisición de compra ──▶ Orden de compra (folio ALPHA) ──▶ Recepción de compra
```

| Documento | Campos propios | Estados |
| --- | --- | --- |
| **Requerimiento ERP** | folio de ALPHA, sede, origen (manual o importado), renglones (referencia, pedido, surtido) | Registrado, Autorizado, En surtido, Surtido parcial, Surtido, En tránsito, Recibido, Cerrado |
| **Surtido** | folio, origen (requerimiento o remisión), renglones con lotes elegidos, motivo si es parcial | — (genera la transferencia) |
| **Transferencia** | folio, origen, destino, fecha, renglones (referencia, lote, caducidad, enviado, recibido) | En tránsito, Recibida, Con diferencia |
| **Remisión** | folio, sede, folio de procedimiento, renglones (referencia, lote, cantidad) | Pendiente de reposición, En reposición, Repuesta |
| **Recepción** | folio, transferencia, quién y cuándo, cantidades por lote, diferencias | Completa, Con diferencia por aclarar |
| **Conteo** | folio, sede, almacén, alcance (total o familia), fecha de corte, renglones (referencia, lote, caducidad, sistema, contado) | En captura, Aplicado con ajustes por autorizar, Cerrado |
| **Solicitud de ajuste** | folio, tipo (conteo, baja de vencido), documento de origen, renglones por lote, motivo, evidencia | Por autorizar, Aprobado, Rechazado |
| **Carga inicial** | folio, archivo fuente, fecha de conteo, responsable, método de conciliación, insertados, actualizados, rechazados | En revisión, Autorizada, Rechazada |
| **Autorización** | documento, decisión, quién, cuándo, comentario | Bitácora transversal |
| **Requisición de compra** | folio, solicitó, renglones | Abierta, Con orden, Recibida |
| **Orden de compra** | folio de ALPHA, proveedor, requisición | En tránsito, Recibida |
| **Recepción de compra** | orden, renglones (referencia, lote, caducidad, cantidad, costo) | — |
| **Registro en cola** | operación capturada, sede, estado | Por sincronizar, Sincronizado |

### Dos decisiones técnicas que salen del modelo

- **Dónde se guarda lo capturado.** Hoy todo cabe en localStorage. Una importación de 10,000 renglones no cabe con holgura (el límite ronda 5 MB). Propongo guardar catálogo e importaciones en IndexedDB y dejar las operaciones en localStorage. No requiere dependencias.
- **Rendimiento del motor.** Hoy la simulación completa corre en menos de medio segundo y se recalcula con cada captura. Con 420 referencias, 8 sedes y lotes propongo mantener ese mismo tope como prueba.

## 4. Plan por bloques

Tamaño relativo a las fases del kit: **S** como la fase 2, **M** como la fase 3 o 4, **L** como dos de esas. No doy horas porque no tendría con qué sostenerlas.

| Bloque | Contenido | Tamaño | Qué reutiliza |
| --- | --- | --- | --- |
| 1 · Datos maestros y motor | Sedes, catálogo de 420 referencias, lotes, 13 semanas simuladas, escenario de pruebas, configuración “Por confirmar”. Reescritura de `CLAUDE.md`, `01-producto.md` y `03-fases.md`. **Más: selector de perfil y sede, y menús por perfil** | L | Semilla, patrón de operaciones, store, shell |
| 2 · Importación desde Excel | `ImportWizard` de 5 pasos en Web Worker, plantilla, archivo de ejemplo desordenado, catálogo virtualizado con alta y edición, prueba con 10,000 | L | SheetJS ya instalado, `DataTable`, `Sheet` |
| 3 · Existencias, caducidades y trazabilidad | Existencias por lote, `ExpiryBadge`, “Por caducar”, contador en barra superior, rastreo de lote con `TraceTimeline`, “Mostrar valor” | M | Pantallas de existencias, caducidades y kardex |
| 4 · Requerimientos y surtido | Registro de requerimiento ERP, autorización, surtido con `LotPicker`, transferencia, remisión, recepción con diferencia, traspasos, `RequirementTimeline` | L | `LineItemsEditor`, `DocumentSheet`, recepción actual |
| 5 · Inventarios y ajustes | Carga inicial con sus cuatro datos, calendario de conteos, conteo por lote, solicitudes de ajuste, bajas, `ApprovalQueue` | M | Hoja de conteo actual, `ImportWizard` |
| 6 · Reportes | Los 6 reportes con filtros y Excel; exportación a ALPHA adaptada | M | `export.ts`, filtros, gráficas |
| 7 · Compras (etapa 2) | Requisición, OC con folio de ALPHA, recepción de compra, mínimos y máximos editables, necesidades de compra | M | Parte de la pantalla de compras |
| 8 · Conectividad y permisos | `ConnectionStatus`, “Simular sin conexión”, cola y sincronizar; matriz de permisos aplicada pantalla por pantalla | S | Store de operaciones |
| 9 · Recorrido, QA final y publicación | Guía y recorrido de 11 pasos, prueba de Playwright de punta a punta, Lighthouse, publicación | S | Guiones de la fase 6 |

**Tres cambios que propongo al orden del documento**

1. **El selector de perfil y los menús pasan del bloque 8 al 1.** Todas las pantallas cuelgan de un perfil y una sede; sin eso no hay dónde poner lo que se construya en los bloques 2 a 7, ni cómo capturarlo.
2. **“Celular primero” se aplica en cada bloque, no al final.** Recibir, surtir, remisión, conteo y rastreo se diseñan a 390 px en el bloque donde nacen. Rehacerlas en el bloque 8 sería trabajo doble.
3. **Se agrega el bloque 9.** El documento define un recorrido nuevo de 11 pasos pero ningún bloque lo construye ni cierra con QA y publicación.

## 5. Dudas

**Sobre las fuentes**

1. **Falta el Word v1.1.** ¿Puedes copiarlo a `referencia/diart/`? El documento lo cita para los campos mínimos del artículo, la regla de la carga inicial y lo de las “ocho sedes”.
2. **Fecha de trabajo.** “Se fija en la fecha de la presentación”: ¿qué día es? Mientras tanto uso una provisional.

**Reglas de negocio que el documento no define** (no las invento; propongo un provisional “Por confirmar” para cada una)

3. **Salidas en las 4 sedes de transferencia.** Las remisiones son de las 3 sedes de ese flujo, pero el reporte de consumos habla de “salidas y remisiones”. ¿Cómo registra su consumo una sede de transferencia? Propongo una “salida” con el mismo formulario, sin generar reposición.
4. **Servicios.** El reporte de consumos filtra por servicio y hay “administrativos de servicio”, pero no hay catálogo de servicios. ¿Cuáles son? ¿Sustituyen a las 6 áreas del kit? Propongo un solo servicio, Hemodinamia, por sede.
5. **Cierre del requerimiento.** ¿Quién pasa de “Recibido” a “Cerrado” y cuándo? Propongo: se cierra solo al recibir completo, o cuando se aclara la diferencia.
6. **Aclarar una diferencia.** “Se aclara con CEDIS”, pero ¿qué produce? Propongo dos salidas: CEDIS envía el faltante (otra transferencia ligada) o se pide un ajuste, que va a autorización.
7. **Traspasos entre sedes.** La matriz de permisos no tiene renglón para ellos. ¿Quién los inicia y requieren autorización? Propongo: los inicia el almacenista de la sede de origen y los autoriza Gerencia.
8. **Requerimientos de unidades que pasan por Compras.** El texto lo menciona, pero la matriz solo deja la requisición de compra a CEDIS y Gerencia. Propongo dejarlo fuera hasta que DIART lo explique.

**Técnicas y de operación**

9. **Dependencia nueva.** La tabla de 10,000 renglones necesita virtualización. Propongo `@tanstack/react-virtual`, de la misma familia que la tabla ya instalada. Necesito tu visto bueno para instalarla.
10. **Link público.** Cada push a `desarrollo` publica. Si sigo con un commit por bloque ahí, el link mostrará la demo a medio convertir. Propongo trabajar en una rama `diart` y pasar a `desarrollo` cuando tú digas; Vercel da un link de vista previa por rama.
11. **Hojas de la exportación a ALPHA.** Se “conserva”, pero 4 de las 14 hojas dependen de lo que se retira: Resumen de existencias (reorden y máximo), Compras sugeridas, Pedidos sugeridos y Áreas. Propongo conservar las otras 10, con referencia y lote, y quitar o sustituir esas 4.
12. **Skill de revisión.** El documento pide `web-design-guidelines`; sigo con `impeccable` como sustituta, como en las 7 fases.
13. **Nombre en la interfaz.** ¿La demo se presenta con el nombre de DIART? ¿Hay logotipo?
14. **Conectividad por sede.** Texcoco va sin conexión como ejemplo. Para “las sedes de CDMX usan datos celulares” propongo Marina y Azura Satélite, marcadas “Por confirmar”.

Dos detalles del documento que no cambian nada pero conviene corregir: el resumen dice “ocho decisiones pendientes” y la tabla lista 14; y las “Fase 1” y “Fase 2” del Excel son las etapas 1 y 2 del producto.
