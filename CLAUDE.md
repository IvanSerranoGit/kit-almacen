# Control de Almacenes · demo para cliente

## Qué estamos construyendo
Una demo navegable, con calidad de producto, de un sistema de control de almacenes para una red clínica:
**1 Almacén Central + 4 unidades** (Norte, Sur, Oriente, Poniente), 36 insumos médicos, 6 áreas de consumo y 4 proveedores.
Funciona con datos simulados (13 semanas generadas por un motor determinístico) y permite capturar movimientos en vivo.
Se presentará a un cliente que usa **ALPHA ERP (Castelec)**: la app exporta a Excel y TXT para cargarlos en el ERP mediante una automatización.

La demo responde tres preguntas del cliente: **cuánto se usa, dónde se usó y cuándo hay que comprar**.

## Referencias
- `referencia/demo-v3.html`: versión actual en un solo archivo. Es la referencia **funcional** (procesos, datos, cálculos y textos).
  **Su diseño fue rechazado.** No copies su estilo, colores, tipografía ni distribución.
- `referencia/engine.js`: motor de simulación y cálculos. Se porta a TypeScript sin cambiar resultados.
- `referencia/capturas/`: cómo se ve hoy, para que sepas qué mejorar.
- `docs/01-producto.md`: roles, pantallas, procesos y reglas de negocio. Es la fuente de verdad funcional.
- `docs/02-diseno.md`: brief de diseño, UX, tokens y patrones. Es la fuente de verdad visual.
- `docs/03-fases.md`: plan de trabajo por fases, con criterios de aceptación.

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
  lib/engine/        motor portado (puro, sin React): datos, simulación, cálculos, exportación
  lib/store.ts       operaciones capturadas (persist), deshacer y restablecer
  lib/format.ts      fechas, moneda, plurales y unidades
  app/(app)/[rol]/...   rutas por rol y pantalla
  components/ui/     shadcn (no se editan a mano salvo los tokens)
  components/app/    componentes propios (ver docs/02-diseno.md §8)
qa/fase-N/           capturas y notas de revisión de cada fase
```

## Reglas no negociables
1. **Trabajo por fases** (`docs/03-fases.md`). Al terminar cada fase:
   - `npm run build` y `npm test` sin errores ni advertencias de TypeScript.
   - Capturas con Playwright a **390, 768 y 1440 px**, en claro y oscuro, guardadas en `qa/fase-N/`.
   - Revisión con la skill `web-design-guidelines` sobre lo construido, corrigiendo lo crítico.
   - Un resumen breve: qué hiciste, qué decidiste y qué quedó pendiente.
   - **Detente y espera mi aprobación** antes de seguir.
2. Antes de escribir UI, aplica la skill `frontend-design` y consulta componentes con el MCP de shadcn. No inventes componentes que shadcn ya tiene.
3. Colores, radios, sombras y tipografía **solo desde tokens** (variables CSS de shadcn y `@theme`). Nada de hex sueltos en componentes.
4. El motor no cambia números: las pruebas de `docs/01-producto.md §9` deben pasar con la semilla 7.
5. No inventes reglas de negocio. Si algo no está en `docs/01-producto.md`, pregúntame.
6. Accesibilidad AA: contraste, foco visible, etiquetas en controles, objetivos táctiles de 44 px en móvil, `prefers-reduced-motion`.
7. Revisa siempre con capturas reales, no supongas cómo se ve.
