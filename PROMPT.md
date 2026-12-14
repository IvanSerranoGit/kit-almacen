# Prompt de arranque (pégalo en Claude Code)

Vas a rehacer desde cero la demo "Control de Almacenes" con calidad de producto terminado: limpia, fácil de usar y responsiva.

Lee primero `CLAUDE.md` y los tres archivos de `docs/`. La referencia funcional está en `referencia/`: `demo-v3.html`, `engine.js` y las capturas.
Úsala para entender los procesos, los datos y los cálculos, pero NO su diseño. El cliente lo rechazó por:
- tipografía pesada;
- colores que no combinan;
- pantallas saturadas y explicaciones demasiado grandes;
- mala experiencia en celular.

Haz solo la **Fase 0** de `docs/03-fases.md`:
1. Abre `referencia/demo-v3.html` con el MCP de Playwright y recórrela como Dirección, Almacén Central y Unidad Norte, a 390 y 1440 px. Guarda las capturas en `qa/fase-0/`.
2. Con la skill `frontend-design`, escribe `docs/04-plan.md` con:
   - los 10 problemas de UX/UI más graves;
   - la navegación por rol en escritorio y en móvil;
   - dos direcciones visuales con tokens completos, partiendo de `docs/02-diseno.md §4`;
   - wireframes ASCII del shell, Inicio de unidad, Pedir al central, Recibir envíos, Surtir requisiciones e Inicio de dirección.
3. No escribas código de la app todavía. Al terminar, resume en 10 líneas y **espera mi aprobación**.

---

## Prompts para las siguientes fases

**Aprobar la Fase 0 y seguir:**
> Apruebo la dirección A [o B] con estos cambios: … Continúa con la Fase 1 de `docs/03-fases.md`. Al terminar, muéstrame las capturas de `/design` y espera mi aprobación.

**Pedir correcciones visuales:**
> Revisa `qa/fase-N/` a 390 px. Corrige: … Vuelve a tomar las capturas y compáralas contra la lista de `docs/02-diseno.md §14` antes de reportar.

**Seguir a la siguiente fase:**
> Aprobada la Fase N. Continúa con la Fase N+1 siguiendo las mismas reglas de `CLAUDE.md`.
