# Fase 1 · Notas de revisión

## Verificación
- `npm run build`: exportación estática correcta, sin errores ni advertencias de TypeScript.
- `npm test`: 17 pruebas en verde (12 del motor y 5 del store).
- `npx eslint .`: sin errores ni advertencias.
- Capturas de `/design` a 390, 768 y 1440 px, en claro y oscuro, más buscador, aviso con "Deshacer" y panel de detalle.
- Revisión automática del script de capturas: sin scroll horizontal, objetivos táctiles de 44 px en móvil, fuente IBM Plex Sans cargada y consola sin errores.

## Motor
- Portado a `src/lib/engine/` con nombres descriptivos y tipos estrictos.
- Además del escenario de `docs/01-producto.md §9`, una prueba compara el motor nuevo contra `referencia/engine.js` campo por campo: sin capturas y con las 8 operaciones (incluido un rechazo).
- La simulación completa tarda menos de 100 ms; el store guarda el último resultado.

## Corregido durante la revisión
- Los botones dentro de `DialogTrigger` y `PopoverTrigger` no alcanzaban 44 px en móvil.
- A 768 px los indicadores se encimaban, el riel se apretaba y la tabla se cortaba: ahora responden al ancho de su contenedor y la tabla oculta columnas secundarias en tableta.
- El panel de detalle ocupaba solo el 75 % del ancho en móvil.
- Textos en inglés para lector de pantalla en componentes de shadcn ("Close", "More", "Toggle Sidebar"): traducidos.

## Desviaciones
- Skills: se usó `impeccable` (guía y detector, sin hallazgos) en lugar de `frontend-design` y `web-design-guidelines`, que no están instaladas.
- MCP de shadcn: quedó configurado en `.mcp.json`, pero se activa hasta la siguiente sesión; en esta fase los componentes se agregaron con la CLI.
- Playwright: se usa la librería con el Chromium que ya estaba en caché (`qa/capturas.mjs`), sin descargar navegadores.
- `components/ui/`: solo se tocaron los textos en inglés. `src/hooks/use-mobile.ts` se reescribió porque no pasaba el lint de React 19.
