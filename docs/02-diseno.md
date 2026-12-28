# 02 · Diseño: brief de UX/UI

## 1. Por qué se rehace (diagnóstico de la versión actual)
Revisa `referencia/capturas/`. Estos son los problemas a corregir:
1. **Tipografía pesada:** títulos en peso 800 por todas partes, títulos de página de dos líneas y jerarquía gritona.
2. **Demasiados colores compitiendo:** magenta, café, azul cielo y tinta oscura sin una lógica clara. El color de alerta se usa también como decoración.
3. **Barra lateral oscura y pesada**, con el selector de rol truncado y el pie con controles escondido bajo el scroll.
4. **Pantallas larguísimas:** el inicio de cada rol apila 6 o 7 bloques del mismo peso visual; no hay foco en lo que hay que hacer hoy.
5. **Tarjetas por todos lados**, con el mismo radio, la misma sombra y el mismo peso; nada se distingue.
6. **Enlaces subrayados en cada celda** (los nombres de insumo); las tablas se ven ruidosas.
7. **Las explicaciones ("¿Qué ves en esta pantalla?") ocupan un bloque enorme** al inicio de cada pantalla.
8. **Móvil:** menú horizontal con scroll lateral, tablas anchas que obligan a desplazarse de lado, botones de acción que quedan al final de páginas largas y sin barra de navegación inferior.
9. **Captura poco cómoda:** selects enormes para elegir insumo, sin búsqueda, sin botones de más y menos en las cantidades, y sin atajos de teclado.
10. **Sin búsqueda global** ni forma rápida de ir a un insumo, un folio o una pantalla.

## 2. Usuarios y contexto
- **Almacenista de unidad:** captura de pie frente al anaquel, en celular o tableta, con prisa. Necesita botones grandes, poco texto y confirmaciones claras.
- **Jefa del almacén central:** en computadora, con tablas largas. Necesita surtir rápido, ver faltantes y comprar.
- **Dirección:** en laptop o proyectando ante el cliente. Necesita una lectura clara en 10 segundos y un recorrido que se entienda sin explicación.

## 3. Principios de UX
1. **Lo pendiente primero.** El inicio de cada rol es una bandeja de pendientes accionables (recibir, pedir, surtir, comprar, dar de baja), cada uno con su botón. Los indicadores van después.
2. **Una acción principal por pantalla**, en el encabezado y fija abajo en móvil.
3. **Divulgación progresiva:** el detalle vive en paneles laterales (Sheet) o desplegables, no en la página principal.
4. **Captura rápida:** combobox con búsqueda para insumos, cantidad con botones − y +, Enter agrega un renglón, validación en línea y valores sugeridos ya cargados.
5. **Siempre se puede deshacer:** toast con "Deshacer" después de cada registro; nada de diálogos de confirmación salvo al restablecer la demo.
6. **El mismo nombre en todo el flujo:** el botón "Surtir y enviar" produce el toast "Requisición surtida y enviada" y el envío aparece como "En tránsito".
7. **Estados vacíos que invitan a actuar** y errores que dicen qué pasó y cómo resolverlo.
8. **Búsqueda global con ⌘K / Ctrl+K:** insumos, folios, pantallas, cambiar de rol y acciones ("Nueva entrega").

## 4. Dirección visual
Propón dos direcciones en la Fase 0, con estos puntos de partida. La A es la recomendada.

### A · Clínico sobrio (recomendada)
Interfaz silenciosa y precisa, como instrumental médico: lienzo frío casi blanco, superficies blancas definidas por bordes finos, un solo color de marca (verde azulado profundo) y los colores de estado reservados exclusivamente para estados.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--background` | #F6F7F9 | #0D1216 | Lienzo |
| `--card` / `--popover` | #FFFFFF | #141B21 | Superficies |
| `--foreground` | #18212B | #E6EBEF | Texto principal |
| `--muted-foreground` | #5B6675 | #94A1AD | Texto secundario |
| `--border` / `--input` | #E3E7EC | #24303A | Bordes |
| `--primary` | #0B6B74 | #3FB1B9 | Acción principal, selección y enlaces |
| `--primary-soft` | #E7F2F3 | #12313A | Fondos de selección y navegación activa |
| `--danger` | #C8322B | #F0706A | Agotado, vencido, errores |
| `--warning` | #B7650B | #E8A04B | Por pedir, por vencer, surtido parcial |
| `--info` | #2563A8 | #7AAEE8 | En camino, en tránsito |
| `--success` | #1E7B4F | #5BC28F | Recibido, suficiente, completado |

- **Radios:** 8 px en controles, 12 px en superficies grandes y 999 px solo en badges.
- **Sombras:** casi ninguna. Bordes de 1 px; sombra suave solo en popovers, sheets y menús.
- **Gráficas:** tonos de la familia del primario para las 4 unidades (de oscuro a claro) y gris para "otros". Nunca colores de estado en gráficas de volumen.

### B · Operativo neutro (alternativa)
Neutros zinc, primario azul cobalto (#2F5BD3) y tipografía Geist. Más parecido a herramientas como Linear o Vercel. Úsala solo si la A no convence.

## 5. Tipografía
- **Familia (A): IBM Plex Sans** en pesos 400, 500 y 600, con cifras tabulares (`font-variant-numeric: tabular-nums`) en números, cantidades y montos. No uses 700 ni 800.
- **Escala:**
  - 12 px: meta y pies.
  - 13 px: etiquetas y celdas secundarias.
  - 14 px: texto base en escritorio.
  - 16 px: texto base en móvil y todos los inputs, para que iOS no haga zoom.
  - 18 px: títulos de sección (600).
  - 24 px: título de página (600).
  - 30 px: solo para la cifra principal de un indicador.
- **Interlineado:** 1.45 en texto y 1.2 en títulos. Líneas de menos de 75 caracteres.
- **Títulos de página en una sola línea.** El hallazgo del día va en una línea de texto secundario debajo, no en el título.
- **Folios y claves** en la misma sans con cifras tabulares, no en monoespaciada.

## 6. Layout y navegación
### Escritorio (≥ 1024 px)
```
┌───────────────┬────────────────────────────────────────────────────────────┐
│ ▣ Almacenes   │ Unidad Norte › Recibir envíos          [⌘K Buscar]  [?]   │
│ ┌───────────┐ ├────────────────────────────────────────────────────────────┤
│ │JR Unidad  │ │ Recibir envíos  ⓘ                      [Confirmar recepción]│
│ │  Norte  ▾ │ │ 1 envío del central por confirmar                          │
│ └───────────┘ │                                                            │
│ ⌂ Inicio      │ ┌────────────────────────────────────────────────────────┐ │
│ ⊕ Pedir     1 │ │ EN-00110 · salió hoy 11:54 · surtió Laura Méndez       │ │
│ ⇩ Recibir   1 │ │ Insumo              Lote          Enviado  Llegó  Dif. │ │
│ ⇨ Entregar    │ │ Guante nitrilo G    L2612-5400    10 cajas [ 10 ]  —   │ │
│ ☑ Contar      │ │ …                                                      │ │
│ ───────────── │ └────────────────────────────────────────────────────────┘ │
│ ▤ Existencias │                                                            │
│ ⇅ Movimientos │                                                            │
│               │                                                            │
│ sáb 12 dic    │                                                            │
└───────────────┴────────────────────────────────────────────────────────────┘
```
- **Barra lateral clara** (no oscura), de 248 px y colapsable a íconos.
- **Arriba de la barra lateral va el selector de rol** como selector de espacio de trabajo: avatar, nombre y rol, con menú desplegable.
- **Barra superior:** migas de pan, búsqueda ⌘K, botón "?" que abre la guía en un Sheet y fecha de trabajo.
- **Contenido:** máximo 1280 px, alineado a la izquierda, con márgenes de 24 a 32 px.

### Tableta (768 a 1023 px)
Barra lateral colapsada a íconos con tooltips. Las tablas muestran solo las columnas esenciales; el resto va en el Sheet de detalle.

### Móvil (< 768 px)
```
┌──────────────────────────┐
│ Unidad Norte ▾      ⌕  ? │
├──────────────────────────┤
│ Recibir envíos        ⓘ  │
│ EN-00110 · hoy 11:54     │
│ ┌──────────────────────┐ │
│ │ Guante nitrilo G     │ │
│ │ L2612-5400 · jun 29  │ │
│ │ Enviado 10   [− 10 +]│ │
│ └──────────────────────┘ │
│ …                        │
├──────────────────────────┤
│ [  Confirmar recepción ] │  ← acción fija
├──────────────────────────┤
│  ⌂     ⊕     ⇩     ⇨   ⋯ │  ← barra inferior por rol
└──────────────────────────┘
```
- **Barra inferior** con las 4 tareas principales del rol y "Más" para el resto (Sheet).
- **Las tablas se vuelven listas** de renglones apilados; nunca hay scroll horizontal en la página.
- **La acción principal queda fija** sobre la barra inferior.

### Inicio de una unidad
```
Hola, Jorge · Unidad Norte                                   sáb 12 dic
Pendientes de hoy
┌──────────────────────────────────────────────────────────────────────┐
│ ⇩ Envío EN-00110 por recibir · 8 renglones              [Recibir]    │
│ ⊕ 1 insumo bajo su punto de reorden                     [Hacer pedido]│
└──────────────────────────────────────────────────────────────────────┘
Proceso de abasto   Pedir ─── Central surte ─── Recibir ● ─── Entregar ─── Contar
Indicadores (4 compactos en una fila)
[Consumo por área, barras]            [Actividad de la unidad, feed]
```
**El riel del proceso es el elemento distintivo de la demo:** compacto y horizontal, con el paso pendiente marcado. Que todo lo demás se mantenga sobrio.

## 7. Ayuda sutil (reemplaza los bloques grandes)
- **Ícono ⓘ junto al título de cada pantalla:** abre un Popover con 3 a 5 viñetas breves sobre qué es la pantalla y qué hace cada parte.
- **Tooltip en etiquetas técnicas** (reorden, máximo, alcanza, nivel de servicio), con subrayado punteado discreto.
- **Botón "?" en la barra superior:** abre un Sheet con la Guía (secciones de `docs/01-producto.md §7`).
- **"Recorrido guiado":** ejecuta los 8 pasos del §8 como un tour de pasos (popover anclado y "Siguiente"). Es opcional y se activa desde la guía.
- **Nada de ayuda abierta por defecto** que empuje el contenido.

## 8. Componentes
- **De shadcn:** Button, Badge, Card, Table y Data Table, Sheet, Dialog, Popover, Tooltip, Command, Select, Combobox, Input, Tabs, Separator, Skeleton, Sonner, Dropdown Menu, Avatar, Breadcrumb, Sidebar y Chart.
- **Propios** (en `components/app/`):
  - `RoleSwitcher`, `AppSidebar`, `MobileTabBar`, `CommandMenu` y `PageHeader` (título, ⓘ, descripción corta y acción principal).
  - `HelpHint` (ⓘ con Popover) y `StatusBadge` (punto de color + texto; el color nunca va solo).
  - `KpiStat` (etiqueta, cifra y variación, sin íconos de colores) y `ProcessRail`.
  - `PendingList` (bandeja de pendientes) y `ActivityFeed`.
  - `ItemCombobox` (buscar insumo por nombre o clave, mostrando la existencia) y `QuantityInput` (− / + y teclado numérico).
  - `LineItemsEditor` (renglones de requisición, vale y surtido) y `KardexSheet` (detalle del insumo en panel lateral, no en modal).
  - `EmptyState` y `MatrixTable` (existencias por almacén con estado por celda).

## 9. Tablas
- Números alineados a la derecha, con cifras tabulares y unidad en texto gris.
- Encabezado fijo; la fila completa es clicable y abre el Sheet. Nada de subrayados en cada celda.
- Densidad cómoda por defecto (filas de 44 px), con opción compacta en escritorio.
- Estado con `StatusBadge` en la última columna.
- Paginación o virtualización para Movimientos (más de 12 000 renglones).

## 10. Gráficas
- Una sola idea por gráfica, con título que diga el hallazgo ("Norte consume el 45 % de la red").
- Rejilla mínima, etiquetas directas en lugar de leyenda cuando quepan, y tooltip con valores exactos.
- Consumo semanal: barras apiladas por unidad. Dónde se usó: barras horizontales por área.

## 11. Movimiento
- Solo en respuesta a acciones: abrir un Sheet, confirmar (un check breve) o agregar un renglón.
- Nada de animaciones de entrada por sección.
- Respetar `prefers-reduced-motion`.

## 12. Textos
- Verbos claros en botones: "Enviar requisición", "Surtir y enviar", "Confirmar recepción", "Registrar entrega", "Aplicar conteo", "Dar de baja", "Generar órdenes", "Recibir compra".
- Sin relleno ni signos de exclamación. Errores concretos: "Solo hay 12 piezas de Jeringa 5 ml en Unidad Norte."
- Estados vacíos con acción: "No hay envíos en camino. Cuando el central surta tu pedido aparecerá aquí."

## 13. Qué no hacer
- Pesos 700 u 800 en textos y títulos de dos líneas.
- Barra lateral oscura, degradados o fondos crema.
- Etiquetas en mayúsculas con espaciado, numeraciones 01/02/03 que no sean pasos reales, y el colorido rosa/café de la versión actual.
- El mismo componente tarjeta para todo. Agrupa con espacio y separadores; usa tarjeta solo cuando hay un objeto (un envío, una requisición).
- Color como único indicador de estado.
- Modales para ver detalle (usa Sheet) y diálogos de confirmación para acciones que se pueden deshacer.

## 14. Lista de revisión por pantalla
- [ ] Se entiende qué hacer en menos de 5 segundos.
- [ ] Hay una sola acción principal y es visible sin scroll (o está fija en móvil).
- [ ] A 390 px no hay scroll horizontal y los objetivos miden al menos 44 px.
- [ ] Contraste AA en claro y oscuro, y foco visible con teclado.
- [ ] Números tabulares y alineados a la derecha; unidades en gris.
- [ ] Los estados usan texto más color, nunca solo color.
- [ ] Hay estado vacío, de carga (skeleton) y de error.
- [ ] La ayuda está disponible con ⓘ y no estorba.

## 15. Ajustes para DIART

El brief se conserva. Cambia lo siguiente (detalle en `docs/05-indicaciones-diart.md`):

- **Indicadores en piezas.** Ningún Inicio muestra dinero. El valor es una segunda capa («Mostrar valor», apagado por defecto) y vive en reportes y configuración.
- **Celular primero para el almacenista.** Recibir, surtir, remisión, conteo y rastreo de lote se diseñan a 390 px en el bloque donde nacen; el escritorio es la ampliación.
- **Selector de perfil y sede.** Cinco perfiles; almacenista de sede y administrativo de servicio eligen sede (submenú en escritorio, cuadrícula de sedes en celular).
- **Dos etiquetas nuevas, sin color:** «Por confirmar» (borde punteado) junto a todo valor provisional y «Etapa 2» en Compras. No son estados.
- **Estados de DIART** en un solo mapa (`status-badge.tsx`): registrado, autorizado, surtido parcial, en tránsito, recibido, con diferencia, pendiente, por autorizar, por vencer, vencido, cerrado.
- **Pantallas por construir:** dicen en qué bloque llegan y qué harán; nunca una pantalla vacía ni un enlace roto.
