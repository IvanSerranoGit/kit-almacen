# 03 · Fases y criterios de aceptación

Cada fase termina con: build y pruebas en verde, capturas en `qa/fase-N/` (390, 768 y 1440 px, en claro y oscuro), revisión con `web-design-guidelines` y un resumen. **Después espera aprobación.**

## Fase 0 · Diagnóstico y plan (sin código de la app)
1. Abre `referencia/demo-v3.html` con Playwright y recórrela como Dirección, Almacén Central y Unidad Norte. Toma capturas.
2. Escribe `docs/04-plan.md` con:
   - Los 10 problemas de UX/UI más graves que veas, en orden de impacto.
   - La arquitectura de navegación por rol, para escritorio y para móvil (qué va en la barra inferior).
   - Dos direcciones visuales con tokens (color, tipografía, radios y sombras), partiendo de `02-diseno.md §4`. Usa la skill `frontend-design` y explica qué tiene cada una de específico para este cliente.
   - Wireframes ASCII de: el shell (escritorio y móvil), Inicio de unidad, Pedir al central, Recibir envíos, Surtir requisiciones e Inicio de dirección.
   - Riesgos o dudas.
3. **Criterio de aceptación:** yo elijo la dirección y apruebo los wireframes.

## Fase 1 · Fundaciones
- Scaffold de Next.js + TypeScript + Tailwind v4 + shadcn/ui, con el MCP de shadcn configurado (`npx shadcn@latest mcp init --client claude`).
- Tokens de la dirección elegida en `globals.css` (claro y oscuro) y fuente cargada con `next/font`.
- **Motor portado** a `src/lib/engine/` en TypeScript, con pruebas en Vitest del escenario de `01-producto.md §9`.
- Store de Zustand con operaciones capturadas, deshacer y restablecer.
- Página interna `/design` con colores, escala tipográfica, botones, badges de todos los estados, inputs, `QuantityInput`, `ItemCombobox`, una tabla, `EmptyState`, `KpiStat` y `ProcessRail`.
- **Criterio de aceptación:** `/design` se ve limpio en claro y oscuro, y las pruebas del motor pasan.

## Fase 2 · Shell y navegación
- `AppSidebar` con `RoleSwitcher`, barra superior con migas, ⌘K y "?", y `MobileTabBar` por rol.
- Rutas por rol, `PageHeader` y `HelpHint`.
- `KardexSheet` (se abre desde cualquier insumo) y `CommandMenu` (buscar insumo, folio o pantalla, y cambiar de rol).
- Pantalla **Inicio de unidad** completa, con pendientes, `ProcessRail`, indicadores, consumo por área y actividad.
- **Criterio de aceptación:** se navega todo con teclado y en móvil la barra inferior funciona; sin scroll horizontal a 390 px.

## Fase 3 · Procesos de unidad
- **Pedir al central:** sugeridos precargados, `LineItemsEditor`, agregar insumo con combobox, enviar y "Mis requisiciones".
- **Recibir envíos:** tarjeta por envío, "Llegó" editable con diferencia en vivo y confirmar, más el historial.
- **Entregar a áreas:** selector de área, renglones con búsqueda y disponible, registrar y entregas recientes.
- **Conteo y bajas:** hoja de conteo con filtro, "Llenar con sistema", diferencias, aplicar, bajas de vencidos e historial.
- Existencias y Movimientos de la unidad.
- **Criterio de aceptación:** el recorrido 2, 4, 5 y 6 de `01-producto.md §8` funciona de punta a punta en móvil y en escritorio, con deshacer.

## Fase 4 · Almacén Central
- Inicio del central, Surtir requisiciones (con surtido parcial), Compras (sugeridas, calendario, generar órdenes y recibir), Conteo y bajas, Existencias, Caducidades y Movimientos.
- **Criterio de aceptación:** el recorrido 3 y 7 funciona y el inventario cuadra con el motor.

## Fase 5 · Dirección, exportación y guía
- Inicio de dirección: pendientes de la red, flujo de abasto, indicadores, consumo semanal por unidad, estado por unidad y actividad.
- Existencias (matriz), ¿Dónde se usó?, Caducidades, Movimientos y Catálogo.
- **Exportar a ALPHA:** el Excel de 14 hojas con las mismas columnas de la demo actual y el TXT de conteo.
  - Dentro del sandbox de un artifact de Claude no aplica; aquí es una descarga normal del navegador.
- **Guía** en Sheet desde "?", más el recorrido guiado de 8 pasos.
- **Criterio de aceptación:** el Excel abre en Excel y en Google Sheets con fechas reales, y el recorrido completo dura unos 10 minutos.

## Fase 6 · Pulido, QA y publicación
- Revisión completa con `web-design-guidelines` y con la lista de `02-diseno.md §14`, pantalla por pantalla.
- Estados vacíos, de carga y de error; modo oscuro; teclado; lector de pantalla en los flujos principales.
- Prueba de Playwright del recorrido completo.
- Lighthouse ≥ 95 en accesibilidad y ≥ 90 en rendimiento en móvil.
- Publicación en Vercel (exportación estática) y README con cómo correrla.
- **Criterio de aceptación:** link público funcionando y yo apruebo la revisión final.
