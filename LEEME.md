# Kit para rehacer la demo de almacenes en Claude Code

## Qué trae
| Archivo | Para qué |
|---|---|
| `PROMPT.md` | Prompt de arranque y prompts para aprobar cada fase |
| `CLAUDE.md` | Reglas del proyecto; Claude Code lo lee solo en cada sesión |
| `docs/01-producto.md` | Roles, procesos, reglas de cálculo y escenario esperado (pruebas) |
| `docs/02-diseno.md` | Diagnóstico, principios de UX, dirección visual, tokens, layouts y componentes |
| `docs/03-fases.md` | 7 fases con criterios de aceptación y puntos de aprobación |
| `referencia/demo-v3.html` | La demo actual (referencia funcional, no de diseño) |
| `referencia/engine.js` | Motor de simulación y cálculos a portar |
| `referencia/capturas/` | Cómo se ve hoy, en escritorio y celular |

## 1. Prepara el proyecto
```bash
mkdir almacenes-demo && cd almacenes-demo
# descomprime aquí el contenido del kit
git init && git add . && git commit -m "Kit inicial: especificación y referencia"
```

## 2. Instala las herramientas
Dentro de la carpeta, abre `claude` y corre:

**Indispensables**
```
/plugin install frontend-design@claude-plugins-official
/reload-plugins
```
```bash
# en la terminal, fuera de claude
claude mcp add playwright npx @playwright/mcp@latest
npx -y skills add vercel-labs/agent-skills --skill web-design-guidelines --agent claude-code
```
El MCP de shadcn lo configura Claude Code en la Fase 1, después de iniciar shadcn en el proyecto:
`npx shadcn@latest mcp init --client claude`.

**Opcionales**
```bash
# Figma: para leer pantallas que ajustes tú en Figma, o para mandar ahí las de la app
claude plugin install figma@claude-plugins-official
# (alternativa: claude mcp add --transport http figma https://mcp.figma.com/mcp)

# UI UX Pro Max (comunidad): catálogo de paletas, tipografías y reglas UX; útil solo para explorar en la Fase 0
npm install -g uipro-cli && uipro init --ai claude
```
Verifica con `/mcp` y `/plugin` que todo aparezca conectado y habilitado.

## 3. Arranca
1. Abre `claude` en la carpeta del proyecto.
2. Pega el contenido de `PROMPT.md`, la parte de arriba.
3. En cada punto de aprobación, revisa las capturas de `qa/fase-N/` y responde con los prompts de abajo de `PROMPT.md`.

## 4. Publica
Al final de la Fase 6, conecta el repo a Vercel (exportación estática), o pide a Claude Code que lo despliegue y te dé el link.
