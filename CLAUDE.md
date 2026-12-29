# Control de Almacenes · demo para cliente

## Qué estamos construyendo
Una demo navegable, con calidad de producto, de la **aplicación de inventarios médicos de DIART**:
**CEDIS DIART + 7 sedes** (León, Texcoco, Tlaxcala, Pachuca, Azura Satélite, Azaura Durango y Marina), 420 referencias en 5 familias
(catéteres, balones, stents, guías e introductores) y 5 perfiles que eligen su sede.
Funciona con datos simulados (13 semanas generadas por un motor determinístico) y permite capturar movimientos en vivo.
DIART usa **ALPHA ERP (Castelec)**: el requerimiento nace en el ERP y la app lo registra, lo autoriza y lo sigue; además exporta a Excel y TXT.

La demo responde lo que pidió DIART: **cuánto hay y dónde, por lote y caducidad; qué está por vencer; y la historia de cada pieza**,
con el surtido de CEDIS a las sedes por dos flujos (transferencia, y remisión por procedimiento más transferencia).
Las cantidades van primero; el valor económico es una segunda capa. Compras es **etapa 2**.

Nació del kit genérico «Control de almacenes» (fases 0 a 6, publicado desde la rama `desarrollo`). El trabajo de DIART va en la rama `diart`.

## Referencias
- `docs/05-indicaciones-diart.md`: indicaciones de DIART tal como llegaron. Manda sobre lo demás si hay contradicción.
- `docs/06-impacto-diart.md`: análisis de impacto, modelo de datos, plan por bloques y dudas abiertas.
- `docs/01-producto.md`: perfiles, pantallas, procesos y reglas de negocio de DIART. Es la fuente de verdad funcional.
- `docs/02-diseno.md`: brief de diseño, UX, tokens y patrones. Es la fuente de verdad visual.
- `docs/03-fases.md`: plan de trabajo por bloques, con criterios de aceptación.
- `referencia/diart/`: Excel de requerimientos de DIART (el Word v1.1 todavía no llega).
- `referencia/demo-v3.html`, `referencia/engine.js` y `docs/04-plan.md`: el kit anterior. Solo historia; **su diseño fue rechazado**.

## Idioma y formato
- Toda la interfaz en **español de México**: textos, mensajes, errores y estados vacíos.
- Fechas y números con `es-MX`, moneda MXN y zona horaria `America/Mexico_City`.
- Mayúscula solo al inicio (sentence case). Nada en MAYÚSCULAS salvo siglas y folios.
- Los commits también van en español.

## Stack
- Next.js (App Router) + TypeScript estricto, con exportación estática (`output: 'export'`) para publicarla en Vercel.
- Tailwind CSS v4 + shadcn/ui (Radix) + lucide-react.
- Gráficas: componentes de gráficas de shadcn (Recharts).
- Tablas: TanStack Table, a través del patrón Data Table de shadcn.
- Estado: Zustand con `persist` en localStorage para las operaciones capturadas.
- Notificaciones con sonner y paleta de comandos con el componente Command de shadcn (cmdk).
- Excel con SheetJS (instalado desde cdn.sheetjs.com, según su documentación oficial). TXT generado a mano.
- Pruebas: Vitest para el motor y Playwright para recorridos y capturas.

## Estructura sugerida
```
src/
  lib/engine/        motor (puro, sin React): datos maestros, simulación, cálculos, exportación
  lib/store.ts       operaciones capturadas (persist), deshacer y restablecer
  lib/config-store.ts  valores «Por confirmar» editables (persist)
  lib/catalog-store.ts artículos agregados o editados y cargas desde Excel (persist)
  lib/import/        lectura, limpieza y validación de Excel; corre en un Web Worker
  lib/trace.ts       rastreo de lote: dónde está cada pieza y su historia
  lib/picking.ts     elección de lotes (caduca primero) y seguimiento de un requerimiento
  lib/counts.ts      calendario de conteos, cargas iniciales por autorizar y etiquetas de solicitudes
  lib/purchasing.ts  compras (etapa 2): mínimos y máximos, necesidades y seguimiento de la requisición
  lib/reports.ts     los seis reportes: columnas, renglones, indicadores y gráfica
  lib/alpha-export.ts  Excel neutro y TXT de conteo para ALPHA
  lib/download.ts    descarga de Excel y de texto
  lib/scope.ts       alcance de las consultas por espacio (su sede o toda la red)
  lib/navigation.ts  perfiles, sedes, espacios y pantallas de cada uno
  lib/permissions.ts matriz de permisos propuesta, editable en Configuración
  lib/connection-store.ts  estado de conexión por espacio y cola de lo capturado sin conexión (persist)
  lib/tour.ts        recorrido de presentación de 11 pasos
  lib/open-items.ts  pendientes de DIART y su valor provisional
  lib/format.ts      fechas, moneda, plurales y unidades
  app/(app)/[rol]/...   rutas por espacio (perfil + sede) y pantalla
  components/ui/     shadcn (no se editan a mano salvo los tokens)
  components/app/    componentes propios (ver docs/02-diseno.md §8)
qa/bloque-N/         capturas y notas de revisión de cada bloque (qa/fase-N es del kit anterior)
```

## Reglas no negociables
1. **Trabajo por bloques** (`docs/03-fases.md`). Al terminar cada bloque:
   - `npm run build` y `npm test` sin errores ni advertencias de TypeScript.
   - Capturas con Playwright a **390, 768 y 1440 px**, en claro y oscuro, guardadas en `qa/bloque-N/`.
   - Revisión con la skill `web-design-guidelines` sobre lo construido, corrigiendo lo crítico.
   - Un resumen breve: qué hiciste, qué decidiste y qué quedó pendiente.
   - **Detente y espera mi aprobación** antes de seguir.
2. Antes de escribir UI, aplica la skill `frontend-design` y consulta componentes con el MCP de shadcn. No inventes componentes que shadcn ya tiene.
3. Colores, radios, sombras y tipografía **solo desde tokens** (variables CSS de shadcn y `@theme`). Nada de hex sueltos en componentes.
4. El motor es determinístico: el escenario de `docs/01-producto.md §9` debe cumplirse con la semilla 7 y con cualquier fecha de trabajo.
5. No inventes reglas de negocio. Si algo no está en `docs/01-producto.md`, pregúntame.
6. Accesibilidad AA: contraste, foco visible, etiquetas en controles, objetivos táctiles de 44 px en móvil, `prefers-reduced-motion`.
7. Revisa siempre con capturas reales, no supongas cómo se ve.
8. **Lo que DIART no ha confirmado es configurable, nunca fijo en el código.** Cada punto «Por confirmar» vive en `lib/config-store.ts` o en un dato
   (`lib/open-items.ts`, `lib/permissions.ts`), muestra su valor provisional con la etiqueta «Por confirmar» y se puede cambiar desde Sedes o Configuración.
9. **Cantidades primero.** Las pantallas operativas hablan en piezas; el valor económico solo aparece si se pide («Mostrar valor», apagado por defecto).
10. Todos los datos son de ejemplo: descripciones genéricas, costos inventados, proveedores ficticios. Nada de marcas ni datos reales de DIART.
