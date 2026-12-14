# 04 · Plan de la Fase 0: diagnóstico, navegación, dirección visual y wireframes

Estado: **pendiente de aprobación**. No hay código de la app todavía.

## 0. Cómo se hizo el recorrido
- Se recorrió `referencia/demo-v3.html` como Dirección (7 pantallas), Almacén Central (4) y Unidad Norte (6), a **390 × 844** y **1440 × 900**, en tema claro.
- Capturas en `qa/fase-0/`: `{ancho}_{rol}-{pantalla}.png` es la página completa y `…_pliegue.png` es lo que se ve sin desplazarse. Hay una muestra en oscuro (`1440_direccion-panel_oscuro_pliegue.png`).
- Además de mirar las capturas, se midió cada pantalla en el navegador (alto de página, contenedores con scroll lateral, posición del botón principal, pesos de fuente, objetivos táctiles). Las cifras de abajo salen de esa medición.
- Dos desviaciones respecto al prompt, ver §6: el MCP de Playwright y la skill `frontend-design` no están instalados en esta sesión.

## 1. Los 10 problemas más graves, en orden de impacto

| # | Problema | Evidencia medida | Captura | Cómo se corrige |
|---|---|---|---|---|
| 1 | **En celular la acción principal queda enterrada.** Para confirmar una recepción hay que desplazarse más de dos pantallas; para aplicar un conteo, casi seis. | "Confirmar recepción" a 1 838 px del inicio (pantalla de 844 px); "Enviar requisición" a 1 566 px; "Surtir y enviar" a 2 182 px; "Aplicar conteo" a 4 745 px. | `390_norte-recibir.png`, `390_norte-conteo.png` | Acción principal fija sobre la barra inferior; en escritorio, en el encabezado. |
| 2 | **En celular el encabezado se come la pantalla y el menú es una tira con scroll lateral.** | El contenido empieza en el px 300 de 844 (36 % del alto). El menú mide 1 335 px de ancho en un contenedor de 358: solo se ven 2 de 8 opciones. No hay barra inferior. | `390_norte-panel_pliegue.png` | Barra superior de 56 px con el selector de rol, barra inferior con 4 tareas y "Más". |
| 3 | **Las tablas se cortan en celular.** En Recibir, la columna "Llegó" (la única que se edita) queda fuera de la pantalla. | Todas las pantallas con tabla tienen scroll lateral interno a 390 px: de 606 a 1 260 px de contenido en 316–356 px visibles. | `390_norte-recibir.png`, `390_central-surtir.png` | Las tablas se vuelven listas de renglones apilados; cantidad con − / + a la derecha. |
| 4 | **La explicación abierta empuja el trabajo fuera del primer pliegue.** | El bloque "¿Qué ves en esta pantalla?" mide 232–383 px en escritorio y 443–843 px en celular. En el inicio de Dirección en celular ocupa una pantalla completa. | `1440_central-surtir_pliegue.png`, `390_direccion-panel.png` | Ícono ⓘ con Popover de 3 a 5 viñetas; guía en un Sheet desde "?". Nada abierto por defecto. |
| 5 | **Los inicios son muy largos y todo pesa igual.** No se distingue lo que hay que hacer hoy. | Inicio de Dirección: 3,5 pantallas en escritorio y 6,9 en celular, con 18 tarjetas. Inicio de unidad: 2,5 y 5,2 pantallas, 12 tarjetas. | `1440_direccion-panel.png`, `390_norte-panel.png` | Bandeja de pendientes primero; riel de proceso en una línea; indicadores compactos; el resto en dos columnas o en su propia pantalla. |
| 6 | **Tipografía pesada y títulos que ocupan dos y tres líneas.** | Título de página de 40 px en peso 800; en celular, 28 px en 3 líneas. Entre 35 y 60 % de los textos de cada pantalla van en peso 700 u 800 (97 de 163 en el inicio de Dirección). | `1440_direccion-panel_pliegue.png` | IBM Plex Sans 400/500/600; título de 24 px en una línea; el hallazgo del día baja a una línea secundaria. |
| 7 | **Color sin lógica: el magenta de alerta también decora.** | Magenta en badges de menú, pendientes, cifras de indicadores, foco y avatar. Las unidades se pintan en azul, café, tinta y celeste; el café también significa "en tránsito". Hasta 34 colores distintos en una pantalla. | `1440_direccion-panel.png`, `1440_norte-pedir.png` | Un color de marca; cuatro colores de estado usados solo para estados; gráficas en tonos del primario. |
| 8 | **Captura incómoda.** | "Agregar insumo" es un `select` nativo con 36 opciones, sin búsqueda ni existencia visible. Las cantidades son cajas de texto sin − / +. No hay atajos de teclado. | `1440_norte-pedir.png`, `1440_norte-entregar.png` | `ItemCombobox` con búsqueda por nombre o clave y existencia; `QuantityInput`; Enter agrega renglón. |
| 9 | **Barra lateral oscura con el pie escondido y el selector de rol poco claro.** | El pie (fecha, "Mostrar explicaciones", deshacer, restablecer) queda cortado a 900 px de alto. El rol se cambia con un `select` oscuro bajo la etiqueta "Entrar como". | `1440_central-surtir_pliegue.png` | Barra lateral clara de 248 px, colapsable; `RoleSwitcher` arriba como espacio de trabajo; fecha abajo; deshacer en el toast y restablecer en el menú del rol. |
| 10 | **Tablas ruidosas y sin búsqueda global.** | Cada nombre de insumo va subrayado (13 seguidos en Surtir, 36 en Existencias). Badges de estado solo con contorno, difíciles de distinguir. No hay forma de saltar a un insumo o a un folio. | `1440_central-surtir.png`, `1440_direccion-existencias.png` | Fila completa clicable que abre el `KardexSheet`; `StatusBadge` con punto y texto; ⌘K para insumos, folios, pantallas y roles. |

Otros hallazgos menores: en escritorio, entre 30 y 90 % de los controles de las tablas miden menos de 44 px de alto (aceptable con ratón, no en tableta); el foco es un anillo magenta de 3 px que compite con las alertas; Movimientos tiene scroll lateral incluso a 1440 px.

## 2. Navegación por rol

### 2.1 Reglas comunes
- **Rutas:** `/[rol]/[pantalla]`, con `rol` ∈ `direccion`, `central`, `norte`, `sur`, `oriente`, `poniente`. La raíz redirige a `/direccion/inicio`.
- **Selector de rol** (`RoleSwitcher`): arriba de la barra lateral en escritorio; en la barra superior en móvil. Muestra avatar con iniciales, nombre y rol; lista los 6 espacios con sus pendientes. Al cambiar de rol se va al Inicio de ese rol. Al final del menú: tema (claro, oscuro, sistema) y "Restablecer la demo" (único diálogo de confirmación).
- **Barra superior:** migas de pan (Rol › Pantalla), búsqueda ⌘K, "?" (guía en Sheet) y la fecha de trabajo.
- **⌘K / Ctrl+K:** insumos (abre el kardex), folios, pantallas del rol actual, cambiar de rol y acciones ("Nueva entrega", "Hacer pedido").
- **Contadores en el menú:** número neutro a la derecha, sin color de alerta. El color de estado se reserva para el contenido.
- **Guía:** deja de ser una pantalla del menú; se abre con "?" desde cualquier lugar.
- **Kardex de un insumo:** `KardexSheet` lateral desde cualquier fila, en cualquier rol.

### 2.2 Escritorio (≥ 1024 px): barra lateral de 248 px
| Rol | Grupo "Hoy" | Grupo "Consultas" | Grupo "Integración" |
|---|---|---|---|
| **Dirección** | Inicio | Existencias · ¿Dónde se usó? · Caducidades (n) · Movimientos · Catálogo | Exportar a ALPHA |
| **Almacén Central** | Inicio · Surtir requisiciones (n) · Compras (n) · Conteo y bajas (n) | Existencias · Caducidades · Movimientos | — |
| **Unidad** | Inicio · Pedir al central (n) · Recibir envíos (n) · Entregar a áreas · Conteo y bajas (n) | Existencias · Movimientos | — |

(n) = contador de pendientes, con las mismas reglas que la demo actual: requisiciones pendientes, compras sugeridas, insumos por pedir, envíos en tránsito hacia la unidad, lotes vencidos por dar de baja y lotes a 30 días o menos.

Tableta (768–1023 px): la misma barra, colapsada a íconos con tooltip.

### 2.3 Móvil (< 768 px): barra inferior de 5 posiciones
| Rol | 1 | 2 | 3 | 4 | 5 · "Más" (Sheet inferior) |
|---|---|---|---|---|---|
| **Unidad** | Inicio | Pedir | Recibir | Entregar | Conteo y bajas · Existencias · Movimientos · Guía |
| **Almacén Central** | Inicio | Surtir | Compras | Conteo | Existencias · Caducidades · Movimientos · Guía |
| **Dirección** | Inicio | Existencias | Consumo | Caducidades | Movimientos · Catálogo · Exportar a ALPHA · Guía |

- Etiquetas cortas de una palabra bajo cada ícono; el título de la pantalla conserva el nombre completo.
- Los contadores van como punto con número sobre el ícono. Si algo de "Más" tiene pendientes (por ejemplo, un lote vencido en Conteo), "Más" muestra un punto.
- La barra mide 56 px más el área segura inferior; cada objetivo ocupa al menos 64 × 48 px.
- La acción principal de la pantalla va fija justo encima de la barra inferior.
- En la unidad, Conteo queda en "Más" porque se usa menos que pedir, recibir y entregar; se llega también desde la bandeja de pendientes cuando hay algo por dar de baja.

## 3. Dos direcciones visuales

Las dos comparten estructura, componentes, radios y reglas de uso del color. Cambian la temperatura, la tipografía y el carácter. Todos los pares de texto y fondo se verificaron con la fórmula de contraste de WCAG; las razones aparecen en la última columna cuando importan.

### 3.1 Reglas de color comunes
- **Marca (`--primary`):** acción principal, selección, enlaces y navegación activa. Nada más.
- **Estados:** `danger`, `warning`, `info` y `success` solo comunican estado. Cada uno tiene tres tonos: el color base (punto e ícono), `-foreground` (texto sobre el fondo suave) y `-soft` (fondo del badge o de la fila).
- **Mapa de estados** (un solo lugar en el código, `StatusBadge`):

| Tono | Estados de insumo | Estados de documento y lote |
|---|---|---|
| danger | Agotado | Vencido |
| warning | Por pedir · Comprar | Pendiente · Surtida parcial · Por vencer |
| info | En camino | En tránsito |
| success | Suficiente | Surtida · Recibido |
| neutro | Exceso · Sin uso | — |

- **Gráficas de volumen:** nunca colores de estado. Las 4 unidades van en una rampa del primario, de oscuro a claro, con separación de 1 px del color de la superficie y etiqueta directa.

### 3.2 Dirección A · Clínico sobrio (recomendada)

**Qué tiene de específico para este cliente.** El verde azulado es el color de la ropa quirúrgica y del instrumental; el cliente lo reconoce como propio sin que parezca "tema hospital". La interfaz se comporta como una etiqueta de insumo médico: fondo blanco, líneas finas, cifras alineadas y nada decorativo. IBM Plex Sans tiene origen técnico, cifras tabulares bien dibujadas y distingue con claridad 0/O y 1/l, que importa en lotes como `L2612-5400` y folios como `RQ-NTE-0037`. Al proyectarla junto a ALPHA ERP se ve como una herramienta seria, y es lo opuesto al rosa y café que se rechazó. El único gesto distintivo es el riel del proceso de abasto; lo demás calla.

**Color**

| Token | Claro | Oscuro | Uso · contraste |
|---|---|---|---|
| `--background` | #F6F7F9 | #0D1216 | Lienzo |
| `--foreground` | #18212B | #E6EBEF | Texto principal · 15,2 : 1 |
| `--card` / `--popover` | #FFFFFF | #141B21 | Superficies |
| `--card-foreground` / `--popover-foreground` | #18212B | #E6EBEF | |
| `--primary` | #0B6B74 | #3FB1B9 | Acción, selección, enlaces · 6,2 : 1 sobre blanco |
| `--primary-foreground` | #FFFFFF | #06262A | Texto sobre primario · 6,2 : 1 |
| `--primary-soft` | #E7F2F3 | #12313A | Navegación activa, fila seleccionada |
| `--secondary` / `--muted` | #EEF1F4 | #1A232B | Botón secundario, encabezado de tabla |
| `--secondary-foreground` | #18212B | #E6EBEF | |
| `--muted-foreground` | #5B6675 | #94A1AD | Texto secundario, unidades · 5,1 : 1 en el peor caso |
| `--accent` | #E7F2F3 | #12313A | Hover y foco de opciones de menú |
| `--accent-foreground` | #18212B | #E6EBEF | |
| `--border` | #E3E7EC | #24303A | Separadores y bordes de superficie |
| `--input` | #8A95A3 | #5C6B79 | Borde de controles · 3,0 : 1 (ver §6, duda 3) |
| `--ring` | #0B6B74 | #3FB1B9 | Foco: 2 px con separación de 2 px |
| `--destructive` / `--danger` | #C8322B | #F0706A | Agotado, vencido, errores |
| `--danger-foreground` / `--danger-soft` | #A32620 / #FBECEB | #F0706A / #3A1917 | 6,4 : 1 |
| `--warning` | #B7650B | #E8A04B | Punto e ícono (ver §6, duda 2) |
| `--warning-foreground` / `--warning-soft` | #8A4B06 / #FBF1E3 | #E8A04B / #35250F | 6,1 : 1 |
| `--info` | #2563A8 | #7AAEE8 | En camino, en tránsito |
| `--info-foreground` / `--info-soft` | #1F5594 / #E9F1FA | #7AAEE8 / #14283F | 6,6 : 1 |
| `--success` | #1E7B4F | #5BC28F | Recibido, suficiente |
| `--success-foreground` / `--success-soft` | #19663F / #E6F4EC | #5BC28F / #12301F | 6,1 : 1 |
| `--sidebar` | #FFFFFF | #10161B | Barra lateral clara |
| `--sidebar-foreground` | #18212B | #E6EBEF | |
| `--sidebar-accent` / `--sidebar-accent-foreground` | #E7F2F3 / #0B6B74 | #12313A / #3FB1B9 | Opción activa |
| `--sidebar-border` | #E3E7EC | #24303A | |
| `--chart-1` … `--chart-4` | #0B6B74 · #3A929A · #7DBDC2 · #BFDDE0 | #3FB1B9 · #2C8B93 · #1F666D · #17474D | Norte, Sur, Oriente, Poniente |
| `--chart-5` | #C5CCD4 | #3A4652 | "Otros" |

**Tipografía:** IBM Plex Sans 400, 500 y 600 con `next/font`, cifras tabulares en todo número. Escala de `02-diseno.md §5` sin cambios: 12, 13, 14 (base escritorio), 16 (base móvil e inputs), 18 (sección, 600), 24 (página, 600) y 30 (cifra de indicador, 500). Interlineado 1,45 en texto y 1,2 en títulos.

**Radios:** `--radius` 8 px en controles; 12 px en superficies (tarjeta de documento, Sheet, diálogo); 6 px en elementos pequeños (casilla, celda de matriz); 999 px solo en badges.

**Sombras:** ninguna en reposo. `--shadow-overlay: 0 8px 24px -8px rgb(16 24 32 / 0.16), 0 1px 2px rgb(16 24 32 / 0.06)` en popovers, menús, Sheet y toast. En oscuro, sin sombra: borde de 1 px.

**Espaciado y densidad:** retícula de 4 px. Filas de tabla de 44 px (36 px en modo compacto de escritorio). Márgenes de página de 16 px en móvil, 24 en tableta y 32 en escritorio. Contenido a 1280 px como máximo.

### 3.3 Dirección B · Operativo neutro (alternativa)

**Qué tiene de específico para este cliente.** Se lee como software de operación actual (Linear, Vercel): neutros puros, azul cobalto y Geist. Conviene si el cliente quiere que se vea "tecnología" más que "clínica", o si su identidad ya es azul. A cambio, pierde el vínculo con el entorno médico y se parece a muchos otros productos. Como el primario es azul, el estado "en camino" pasa a cian para que no se confunda con la marca.

**Color**

| Token | Claro | Oscuro | Uso · contraste |
|---|---|---|---|
| `--background` | #FAFAFA | #09090B | Lienzo |
| `--foreground` | #18181B | #FAFAFA | 17,0 : 1 |
| `--card` / `--popover` | #FFFFFF | #131316 | Superficies |
| `--card-foreground` / `--popover-foreground` | #18181B | #FAFAFA | |
| `--primary` | #2F5BD3 | #7C9BF5 | 5,9 : 1 sobre blanco |
| `--primary-foreground` | #FFFFFF | #0B1330 | 5,9 : 1 |
| `--primary-soft` | #EBF0FD | #1A2346 | |
| `--secondary` / `--muted` | #F4F4F5 | #1C1C20 | |
| `--secondary-foreground` | #18181B | #FAFAFA | |
| `--muted-foreground` | #5F5F68 | #A1A1AA | 5,8 : 1 en el peor caso |
| `--accent` / `--accent-foreground` | #F4F4F5 / #18181B | #1C1C20 / #FAFAFA | |
| `--border` | #E4E4E7 | #27272A | |
| `--input` | #8E8E97 | #63636E | 3,1 : 1 |
| `--ring` | #2F5BD3 | #7C9BF5 | |
| `--destructive` / `--danger` | #C62B2B | #F27474 | |
| `--danger-foreground` / `--danger-soft` | #A12020 / #FCECEC | #F27474 / #3B1717 | 6,7 : 1 |
| `--warning` | #A85F00 | #E5A54B | 4,9 : 1 |
| `--warning-foreground` / `--warning-soft` | #854A00 / #FBF0DC | #E5A54B / #33250E | 6,3 : 1 |
| `--info` | #0E7490 | #5CC4DD | Cian, para separarlo del primario |
| `--info-foreground` / `--info-soft` | #0C6079 / #E3F4F8 | #5CC4DD / #0F2F38 | 6,3 : 1 |
| `--success` | #16794A | #5CC492 | |
| `--success-foreground` / `--success-soft` | #12643D / #E4F5EB | #5CC492 / #11301F | 6,4 : 1 |
| `--sidebar` | #FFFFFF | #0E0E11 | |
| `--sidebar-foreground` | #18181B | #FAFAFA | |
| `--sidebar-accent` / `--sidebar-accent-foreground` | #F4F4F5 / #18181B | #1C1C20 / #FAFAFA | Activo en neutro, con marca de 2 px en primario |
| `--sidebar-border` | #E4E4E7 | #27272A | |
| `--chart-1` … `--chart-4` | #2F5BD3 · #5C80E3 · #93ABEE · #C9D5F7 | #7C9BF5 · #5672C8 · #3B4F94 · #283563 | Norte, Sur, Oriente, Poniente |
| `--chart-5` | #D4D4D8 | #3F3F46 | "Otros" |

**Tipografía:** Geist Sans 400, 500 y 600, cifras tabulares. La misma escala, con texto base de 14 px y títulos con interletrado de −0,01 em. Folios en la misma sans.

**Radios:** 6 px en controles, 10 px en superficies y 999 px en badges. Algo más rectos que en A.

**Sombras:** `0 1px 2px rgb(0 0 0 / 0.05)` en tarjetas de documento; `0 10px 30px -10px rgb(0 0 0 / 0.2)` en superposiciones.

### 3.4 Comparación rápida
| | A · Clínico sobrio | B · Operativo neutro |
|---|---|---|
| Sensación | Instrumental médico, calma | Herramienta de software, nitidez |
| Marca | Verde azulado #0B6B74 | Cobalto #2F5BD3 |
| Fuente | IBM Plex Sans | Geist Sans |
| "En camino" | Azul | Cian |
| Riesgo | Parecer frío si falta jerarquía | Parecer genérico |
| Recomendación | **Sí** | Solo si A no convence |

## 4. Wireframes

Convenciones: `[Texto]` es un botón; `[− 10 +]` es `QuantityInput`; `●` es el punto de `StatusBadge`; `ⓘ` abre la ayuda en Popover; `▾` abre un menú; `(n)` es un contador. Los datos son los del escenario del 12 de diciembre de 2026.

### 4.1 Shell en escritorio (1440 px)
```
┌────────────────────┬──────────────────────────────────────────────────────────────────────┐
│ ▣ Almacenes     «  │ Unidad Norte › Recibir envíos        [⌕ Buscar…  ⌘K]  [?]  sáb 12 dic │
│ ┌────────────────┐ ├──────────────────────────────────────────────────────────────────────┤
│ │ JR Jorge       │ │                                                                      │
│ │ Unidad Norte ▾ │ │  Título de la pantalla  ⓘ                        [Acción principal]  │
│ └────────────────┘ │  Una línea con el hallazgo o la instrucción                          │
│ Hoy                │                                                                      │
│ ⌂ Inicio           │  ┌────────────────────────────────────────────────────────────────┐  │
│ ⊕ Pedir al central 1│  │                                                                │  │
│ ⇩ Recibir envíos  1│  │  Contenido · máximo 1280 px · margen de 32 px                  │  │
│ ⇨ Entregar a áreas │  │                                                                │  │
│ ☑ Conteo y bajas   │  └────────────────────────────────────────────────────────────────┘  │
│ Consultas          │                                                                      │
│ ▤ Existencias      │                                             ┌──────────────────────┐ │
│ ⇅ Movimientos      │                                             │ ✓ Recepción          │ │
│                    │                                             │   confirmada         │ │
│                    │                                             │           [Deshacer] │ │
│ sáb 12 dic 2026    │                                             └──────────────────────┘ │
│ Datos simulados    │                                                                      │
└────────────────────┴──────────────────────────────────────────────────────────────────────┘
  248 px, clara, « colapsa a íconos                                   toast (sonner) con deshacer
```
Menú del selector de rol:
```
┌──────────────────────────────┐
│ Cambiar de espacio           │
│ DA  Dirección                │
│ LM  Almacén Central      10  │
│ JR  Unidad Norte    ✓     2  │
│ AT  Unidad Sur            1  │
│ MO  Unidad Oriente        9  │
│ SN  Unidad Poniente       1  │
│ ──────────────────────────── │
│ Tema: claro · oscuro · auto  │
│ Restablecer la demo…         │
└──────────────────────────────┘
```

### 4.2 Shell en móvil (390 px)
```
┌────────────────────────────┐
│ JR Unidad Norte ▾     ⌕  ? │  56 px, fija
├────────────────────────────┤
│ Título de la pantalla   ⓘ  │
│ Una línea de contexto      │
│                            │
│ Contenido en una columna,  │
│ margen de 16 px, sin       │
│ scroll lateral             │
│                            │
├────────────────────────────┤
│ [    Acción principal    ] │  fija, 48 px de alto
├────────────────────────────┤
│  ⌂     ⊕¹    ⇩¹    ⇨    ⋯  │  56 px + área segura
│ Inicio Pedir Recibir Entregar Más
└────────────────────────────┘
```
"Más" abre un Sheet inferior con Conteo y bajas, Existencias, Movimientos y Guía. El selector de rol abre el mismo menú de §4.1 como Sheet inferior.

### 4.3 Inicio de unidad
Escritorio:
```
 Hola, Jorge  ⓘ
 Unidad Norte · 2 pendientes para hoy

 Pendientes de hoy
 ┌──────────────────────────────────────────────────────────────────────────────────┐
 │ ⇩  Envío EN-00110 por recibir          8 renglones · salió hoy 11:54   [Recibir] │
 │ ──────────────────────────────────────────────────────────────────────────────── │
 │ ⊕  1 insumo bajo su punto de reorden   Tubo tapa lila EDTA 4 ml   [Hacer pedido] │
 └──────────────────────────────────────────────────────────────────────────────────┘

 Proceso de abasto
   Pedir ◉ ────── Central surte ○ ────── Recibir ◉ ────── Entregar ○ ────── Contar ○
   1 por pedir    0 en espera            1 envío          14 vales en 7 d   Último: 30 nov

 ─────────────────────────────────────────────────────────────────────────────────────
 Valor de la existencia   Consumo 30 días      Insumos agotados     Por caducar en 90 días
 $24,343                  $119,965             0                    $1,818
 36 insumos               6 áreas atendidas    Ninguno              5 lotes
 ─────────────────────────────────────────────────────────────────────────────────────

 Urgencias concentra el consumo · 30 días        Actividad de la unidad
 Urgencias        ████████████████  $…           ⇨ Entregó 23 renglones a Hospitalización
 Hospitalización  █████████         $…             Ayer 17:52 · Jorge Ramírez
 Consulta externa ███████           $…           ⊕ Pidió 9 insumos al central (RQ-NTE-0037)
 Laboratorio      █████             $…             Ayer 17:52 · Jorge Ramírez
 Curaciones       ████              $…           ⇨ Entregó 21 renglones a Consulta externa
 Quirófano        ██                $…             Ayer 17:34 · Jorge Ramírez
                                                 [Ver movimientos]
```
- La primera pantalla (900 px de alto) contiene pendientes, riel e indicadores. La gráfica y la actividad quedan debajo.
- Los pendientes son una sola superficie con separadores, no tarjetas sueltas. El botón del primero es primario; los demás, secundarios.
- Riel: `◉` paso con pendiente (primario relleno, con su cifra), `○` paso al corriente. Cada paso es un enlace a su pantalla.
- Indicadores sin tarjeta ni ícono: etiqueta, cifra de 30 px y una nota, separados por líneas verticales.
- Sin pendientes: "Todo al corriente. No hay envíos por recibir ni insumos por pedir." con [Registrar una entrega].

Móvil:
```
┌────────────────────────────┐
│ JR Unidad Norte ▾     ⌕  ? │
├────────────────────────────┤
│ Hola, Jorge             ⓘ  │
│ 2 pendientes para hoy      │
│                            │
│ ┌────────────────────────┐ │
│ │ ⇩ Envío EN-00110       │ │
│ │ 8 renglones · hoy 11:54│ │
│ │ [       Recibir      ] │ │
│ ├────────────────────────┤ │
│ │ ⊕ 1 insumo por pedir   │ │
│ │ Tubo tapa lila EDTA    │ │
│ │ [    Hacer pedido    ] │ │
│ └────────────────────────┘ │
│                            │
│ Proceso de abasto          │
│ ◉─────○─────◉─────○─────○  │
│ Pedir Surte Recibir Entregar Contar
│                            │
│ Existencia     Consumo 30 d│
│ $24,343        $119,965    │
│ Agotados       Por caducar │
│ 0              $1,818      │
│                            │
│ Consumo por área  ▸        │
│ Actividad         ▸        │
├────────────────────────────┤
│  ⌂     ⊕¹    ⇩¹    ⇨    ⋯  │
└────────────────────────────┘
```
En móvil el Inicio no lleva acción fija: cada pendiente trae la suya. La gráfica y la actividad van debajo, completas, en una columna.

### 4.4 Pedir al central
Escritorio:
```
 Pedir al central  ⓘ                                         [Enviar requisición · 1 insumo]
 Sugerido para cubrir 12 días · RQ-NTE-0038

 ┌──────────────────────────────────────────────────────────────────────────────────────┐
 │ Insumo                          Existencia  En camino  Consumo/día  Sugerido   Pedir │
 │ ──────────────────────────────────────────────────────────────────────────────────── │
 │ Tubo tapa lila EDTA 4 ml             2 cajas        0          0.3         2 [− 2 +] ✕│
 │ caja con 100 · ● Por pedir                                                           │
 │ ──────────────────────────────────────────────────────────────────────────────────── │
 │ [⌕ Agregar insumo por nombre o clave…                    ]                           │
 └──────────────────────────────────────────────────────────────────────────────────────┘
 Nota para el central (opcional) [                                  ]   [Volver a sugerir]

 Mis requisiciones
 Folio          Pedida          Insumos   Surtido   Envío      Estado
 RQ-NTE-0037    Ayer 17:52            9      99 %   EN-00110   ● En tránsito
 RQ-NTE-0036    mié 9 dic 17:22      11      99 %   EN-00107   ● Recibido
 RQ-NTE-0035    lun 7 dic 17:45      10     100 %   EN-00104   ● Recibido
 …                                                             [Ver todas]
```
- El combobox muestra, por cada insumo, nombre, clave, existencia y estado; Enter lo agrega con su cantidad sugerida y deja el foco en la cantidad.
- El botón principal lleva el conteo de renglones y se desactiva en cero, con el motivo en un tooltip.
- Al enviar: toast "Requisición RQ-NTE-0038 enviada" con [Deshacer]; el renglón aparece arriba en "Mis requisiciones" como "Pendiente".
- Sin sugeridos: "Nada por pedir hoy. Tu existencia cubre más de 4 días en todos los insumos." con el combobox disponible.
- En el historial, estado y recepción se unen en una sola columna (hoy son dos).

Móvil:
```
┌────────────────────────────┐
│ JR Unidad Norte ▾     ⌕  ? │
├────────────────────────────┤
│ Pedir al central        ⓘ  │
│ Sugerido para 12 días      │
│                            │
│ ┌────────────────────────┐ │
│ │ Tubo tapa lila EDTA    │ │
│ │ 4 ml (caja con 100)    │ │
│ │ Hay 2 · en camino 0    │ │
│ │ Sugerido 2    [− 2 +]  │ │
│ └────────────────────────┘ │
│ [⌕ Agregar insumo…       ] │
│ [Nota para el central    ] │
│                            │
│ Mis requisiciones          │
│ RQ-NTE-0037  ● En tránsito │
│ Ayer 17:52 · 9 ins. · 99 % │
│ ────────────────────────── │
│ RQ-NTE-0036  ● Recibido    │
│ mié 9 dic · 11 ins. · 99 % │
├────────────────────────────┤
│ [Enviar requisición · 1  ] │
├────────────────────────────┤
│  ⌂     ⊕¹    ⇩¹    ⇨    ⋯  │
└────────────────────────────┘
```
Quitar un renglón: deslizar o bajar la cantidad a cero. "Agregar insumo" abre el combobox a pantalla completa con el teclado listo.

### 4.5 Recibir envíos
Escritorio:
```
 Recibir envíos  ⓘ                                                  [Confirmar recepción]
 1 envío del central por confirmar

 ┌──────────────────────────────────────────────────────────────────────────────────────┐
 │ EN-00110  ● En tránsito                                                              │
 │ De RQ-NTE-0037 · salió hoy 11:54 · surtió Laura Méndez                               │
 │ ──────────────────────────────────────────────────────────────────────────────────── │
 │ Insumo                        Lote · caducidad         Enviado      Llegó   Diferencia│
 │ Guante de nitrilo talla G     L2612-5400 · 18 jun 29   10 cajas   [− 10 +]         — │
 │ Gorro desechable              L2612-1872 · 5 dic 28     4 paq.    [−  3 +]   −1 paq. │
 │ Jeringa 10 ml con aguja 21G   L2611-8883 · 14 abr 29   40 piezas  [− 40 +]         — │
 │ Solución Hartmann 1000 ml     3 lotes ▸                 24 piezas  [− 24 +]         — │
 │ …                                                                                    │
 │ ──────────────────────────────────────────────────────────────────────────────────── │
 │ 8 renglones · 1 con diferencia                                                       │
 └──────────────────────────────────────────────────────────────────────────────────────┘

 Recepciones anteriores
 Envío       Requisición    Salió         Llegó          Diferencias   Estado
 EN-00107    RQ-NTE-0036    jue 10 dic    Ayer 08:57     —             ● Recibido
 …
```
- "Llegó" viene cargado con lo enviado. Al bajarlo, la diferencia aparece en vivo en tono warning, con signo y unidad.
- Con varios envíos, cada uno es una tarjeta con su propio botón "Confirmar recepción"; el del encabezado confirma el primero.
- Al confirmar: toast "Recepción RE-NTE-##### confirmada · 1 diferencia" con [Deshacer].
- Vacío: "No hay envíos en camino. Cuando el central surta tu pedido aparecerá aquí." con [Hacer pedido] si hay insumos por pedir.

Móvil:
```
┌────────────────────────────┐
│ JR Unidad Norte ▾     ⌕  ? │
├────────────────────────────┤
│ Recibir envíos          ⓘ  │
│ EN-00110 · salió hoy 11:54 │
│                            │
│ ┌────────────────────────┐ │
│ │ Guante de nitrilo G    │ │
│ │ L2612-5400 · jun 2029  │ │
│ │ Enviado 10    [− 10 +] │ │
│ ├────────────────────────┤ │
│ │ Gorro desechable       │ │
│ │ L2612-1872 · dic 2028  │ │
│ │ Enviado 4     [−  3 +] │ │
│ │ ● Faltó 1 paquete      │ │
│ ├────────────────────────┤ │
│ │ Jeringa 10 ml 21G      │ │
│ │ L2611-8883 · abr 2029  │ │
│ │ Enviado 40    [− 40 +] │ │
│ └────────────────────────┘ │
│ Recepciones anteriores ▸   │
├────────────────────────────┤
│ 8 renglones · 1 diferencia │
│ [  Confirmar recepción   ] │
├────────────────────────────┤
│  ⌂     ⊕¹    ⇩¹    ⇨    ⋯  │
└────────────────────────────┘
```
El resumen sobre el botón fijo se actualiza al cambiar cantidades. Los botones − y + miden 44 px.

### 4.6 Surtir requisiciones (Almacén Central)
Escritorio, con lista a la izquierda y detalle a la derecha:
```
 Surtir requisiciones  ⓘ                                                [Surtir y enviar]
 1 requisición por surtir · 2 insumos no alcanzan

 ┌─ Por surtir (1) ─────────┐ ┌──────────────────────────────────────────────────────────┐
 │ RQ-PTE-0026            ▸ │ │ RQ-PTE-0026 · Unidad Poniente  ● Pendiente               │
 │ Poniente · hoy 16:08     │ │ Pidió Sofía Navarro · hoy 16:08 · 13 insumos             │
 │ 13 insumos · 2 no alcanzan│ │ ──────────────────────────────────────────────────────── │
 └──────────────────────────┘ │ Insumo                      Pidió   Central     Surtir   │
                              │ Venda elástica 10 cm      6 piezas        5   [− 5 +]    │
 Surtidas recientes           │   ● No alcanza: faltan 1                                 │
 RQ-SUR-0025  ● En tránsito   │ Apósito transparente 6×7  8 piezas      315   [− 8 +]    │
 EN-00111 · 100 %             │ Algodón plisado 300 g     1 paquete      16   [− 1 +]    │
 RQ-NTE-0037  ● En tránsito   │ Tubo tapa lila EDTA 4 ml  2 cajas         0   [− 0 +]    │
 EN-00110 · 99 %              │   ● Agotado en el central                                │
 RQ-ORI-0024  ● Recibido      │ …                                                        │
 EN-00109 · 98 %              │ ──────────────────────────────────────────────────────── │
 [Ver todas]                  │ Se surten 11 de 13 completos · quedará "Surtida parcial" │
                              │ Sale primero el lote que caduca antes · llega mañana     │
                              └──────────────────────────────────────────────────────────┘
```
- "Surtir" viene cargado con lo pedido o lo disponible, y no admite más que la existencia utilizable del central.
- Los renglones con faltante suben al principio y llevan su nota en tono warning o danger; el resto queda en silencio.
- El pie anticipa el resultado ("Surtida" o "Surtida parcial") antes de confirmar.
- Al surtir: toast "Requisición surtida y enviada · EN-00112 a Poniente" con [Deshacer]; el envío aparece como "En tránsito".
- Con una sola requisición pendiente, la lista de la izquierda sigue visible para dar acceso al historial. Entre 768 y 1023 px, la lista se vuelve un selector sobre el detalle.
- Vacío: "No hay requisiciones por surtir. Las unidades piden en sus días de pedido."

Móvil:
```
┌────────────────────────────┐
│ LM Almacén Central ▾  ⌕  ? │
├────────────────────────────┤
│ Surtir requisiciones    ⓘ  │
│ RQ-PTE-0026 · Poniente ▾   │
│ 13 insumos · 2 no alcanzan │
│                            │
│ ┌────────────────────────┐ │
│ │ Venda elástica 10 cm   │ │
│ │ Pidió 6 · hay 5        │ │
│ │ ● Faltan 1    [− 5 +]  │ │
│ ├────────────────────────┤ │
│ │ Tubo tapa lila EDTA    │ │
│ │ Pidió 2 · hay 0        │ │
│ │ ● Agotado     [− 0 +]  │ │
│ ├────────────────────────┤ │
│ │ Apósito transparente   │ │
│ │ Pidió 8 · hay 315      │ │
│ │               [− 8 +]  │ │
│ └────────────────────────┘ │
│ Surtidas recientes ▸       │
├────────────────────────────┤
│ 11 de 13 completos         │
│ [    Surtir y enviar     ] │
├────────────────────────────┤
│  ⌂     ⇨¹    🛒⁹   ☑    ⋯  │
└────────────────────────────┘
```

### 4.7 Inicio de dirección
Escritorio:
```
 Inicio  ⓘ                                                           [Exportar a ALPHA]
 9 insumos por comprar y 2 envíos en camino · nivel de servicio de 97 % en 30 días

 Pendientes de la red
 ┌──────────────────────────────────────────────────────────────────────────────────────┐
 │ ● 9 insumos por comprar      $80,498 con 4 proveedores         Central   [Ver compras]│
 │ ● 1 requisición por surtir   RQ-PTE-0026 · hoy 16:08           Central   [Ver]        │
 │ ● 3 insumos agotados         1 en Oriente · 2 en Poniente      Unidades  [Ver]        │
 │ ● 1 lote vencido             Clorhexidina 2 % · Poniente       Poniente  [Ver]        │
 └──────────────────────────────────────────────────────────────────────────────────────┘

 Flujo de abasto
   Unidades piden ◉ ──── Central surte ○ ──── En camino ◉ ──── Unidades reciben ○ ──── Áreas consumen ○
   1 por surtir          2 envíos hoy         2 en tránsito     9 en 7 días             41 vales en 7 días

 ─────────────────────────────────────────────────────────────────────────────────────
 Valor del inventario    Consumo 30 días        Compra sugerida      Por caducar en 90 días
 $196,043                $264,494               $80,498              $19,569
 Central y 4 unidades    +10 % vs. 30 d previos 9 insumos            20 lotes · 1 vencido
 ─────────────────────────────────────────────────────────────────────────────────────

 Norte consume el 45 % de la red                       Estado por unidad
 Consumo semanal por unidad · 12 semanas               Unidad     Consumo 30 d   Pendientes
 $70 mil ┤                              ░░ Poniente    Norte        $119,965   ● 1 por pedir   ▸
         ┤ ░░ ░░ ░░ ░░ ░░ ░░ ░░ ░░ ▒▒ ▒▒ ▒▒ ▒▒ Oriente                         ● 1 por recibir
 $35 mil ┤ ▒▒ ▒▒ ▒▒ ▒▒ ▒▒ ▒▒ ▒▒ ▒▒ ▓▓ ▓▓ ▓▓ ▓▓ Sur      Sur           $82,203   ● 1 por recibir ▸
         ┤ ▓▓ ▓▓ ▓▓ ▓▓ ▓▓ ▓▓ ▓▓ ▓▓ ██ ██ ██ ██ Norte    Oriente       $46,183   ● 9 por pedir   ▸
       0 ┴ ██ ██ ██ ██ ██ ██ ██ ██ ██ ██ ██ ██                                  ● 1 agotado
           21 sep      19 oct      16 nov   en curso   Poniente      $16,143   ● 2 agotados    ▸
                                                                                ● 1 en espera

 Urgencias usa más que ningún área · 30 días           Actividad reciente
 Urgencias        ████████████████  $99,776            ⊕ Pidió 13 insumos al central (RQ-PTE-0026)
 Hospitalización  ████████          $51,707              Hoy 16:08 · Sofía Navarro · Poniente
 Consulta externa ███████           $44,417            ⇨ Surtió RQ-NTE-0037 y lo envió a Norte
 Laboratorio      █████             $29,225              Hoy 11:54 · Laura Méndez · Central
 Curaciones       ████              $24,883            ⇨ Surtió RQ-SUR-0025 y lo envió a Sur
 Quirófano        ██                $14,485              Hoy 11:11 · Laura Méndez · Central
 [Ver ¿Dónde se usó?]                                  [Ver movimientos]
```
- En 10 segundos se leen tres cosas: qué falta (pendientes), cómo va el flujo (riel) y cuánto vale (indicadores). Es lo que se proyecta al cliente.
- El hallazgo del día, que hoy es el título de 40 px, pasa a la línea secundaria.
- Dirección no captura: los botones de los pendientes llevan a la pantalla del rol que resuelve, cambiando de espacio de trabajo.
- "Estado por unidad" sustituye las 4 tarjetas por una tabla de 4 filas; cada fila entra a esa unidad.
- "Insumos con mayor consumo" sale del Inicio y pasa a ¿Dónde se usó?.
- La acción principal es "Exportar a ALPHA", que cierra el recorrido de presentación.

Móvil: una columna en el mismo orden (pendientes, riel, indicadores en 2 × 2, estado por unidad como lista, gráfica semanal, áreas y actividad). El riel usa etiquetas cortas: Piden, Surte, En camino, Reciben, Consumen.

## 5. Decisiones que se llevan a las siguientes fases
1. `StatusBadge` y el mapa de estados de §3.1 son la única fuente de color de estado.
2. `ProcessRail` es un solo componente con dos juegos de pasos: unidad (5) y red (5). El central usa el suyo (Recibir pedidos, Surtir, Comprar, Recibir compras, Contar).
3. La acción principal vive en `PageHeader` y se dibuja en el encabezado o fija abajo según el ancho; las pantallas no la colocan a mano.
4. En móvil toda tabla de captura es una lista de renglones (`LineItemsEditor`); las tablas de consulta muestran 2 líneas por fila y el resto en el Sheet.
5. El rol vive en la URL, de modo que cada paso del recorrido de presentación se puede abrir con un enlace directo.

## 6. Riesgos y dudas

**Desviaciones de esta fase**
- **MCP de Playwright:** no está conectado en esta sesión. Las capturas se hicieron con la librería de Playwright y el Chromium que ya estaba en caché en el equipo, sin instalar nada en el proyecto. El resultado es equivalente; para las siguientes fases conviene conectar el MCP (`claude mcp add playwright npx @playwright/mcp@latest`).
- **Skill `frontend-design`:** tampoco está instalada, igual que `web-design-guidelines`. Las direcciones visuales se trabajaron a partir de `02-diseno.md` y de las capturas. Antes de la Fase 1 hay que instalarlas (ver `LEEME.md §2`), porque `CLAUDE.md` las exige antes de escribir UI.
- El proyecto todavía no es un repositorio git.

**Dudas de diseño que necesitan tu decisión**
1. **Dirección A o B.**
2. **`--warning` #B7650B no alcanza AA como texto sobre blanco** (4,3 : 1; se piden 4,5). Propuesta: conservarlo para el punto y los íconos (ahí bastan 3 : 1) y usar `--warning-foreground` #8A4B06 para el texto. La alternativa es oscurecer el token base.
3. **`--input` igual a `--border` (#E3E7EC) deja los campos con un borde de 1,3 : 1.** Propuesta: `--input` más oscuro (#8A95A3, 3,0 : 1) solo en controles, y `--border` como está para separadores.
4. **Los dos tonos claros de la rampa de gráficas no llegan a 3 : 1 contra la superficie.** Se compensa con separación de 1 px, etiqueta directa por unidad y tooltip con valores. Si prefieres más contraste, la alternativa es alternar un tono neutro en la rampa.
5. **Barra inferior de la unidad:** Conteo y bajas queda en "Más". Si el cliente cuenta a diario, puede tomar el lugar de Inicio o de Pedir.
6. **Guía fuera del menú** (solo en "?" y en "Más"), como pide `02-diseno.md §7`. En la demo actual es una pantalla.
7. **Surtir con lista y detalle:** hoy la demo apila todas las requisiciones pendientes en una página. El cambio no altera la regla de negocio, solo la disposición.

**Dudas funcionales (no están en `01-producto.md`)**
8. **Contadores del selector de rol:** propongo sumar los mismos contadores del menú de cada rol. ¿Dirección debe mostrar alguno?
9. **Pendientes de la red en el Inicio de dirección:** propongo cuatro tipos (compras, requisiciones por surtir, agotados y vencidos). ¿Falta o sobra alguno?
10. **Tema inicial:** propongo claro por defecto, con oscuro disponible, porque se va a proyectar.

**Riesgos técnicos**
- **Exportación estática con rutas dinámicas:** `/[rol]/[pantalla]` necesita `generateStaticParams` con las 6 × n combinaciones. Es viable, pero el `KardexSheet` y los filtros deben ir en parámetros de búsqueda, no en rutas.
- **Movimientos (más de 12 000 renglones):** requiere virtualización o paginación desde el principio.
- **Motor:** `build(ops)` reconstruye toda la simulación en cada captura. Hay que medirlo al portarlo; si tarda, se memoriza la base sin operaciones.
- **Persistencia e hidratación:** con Zustand `persist` y exportación estática, el primer render no tiene las operaciones guardadas; hace falta un estado de carga (skeleton) para evitar parpadeos.
- **Fuente:** IBM Plex Sans no es variable; se cargan tres pesos. Con `next/font` queda alojada localmente y sin parpadeo.
- **SheetJS desde su CDN** es una dependencia fuera de npm; hay que fijar la versión.
