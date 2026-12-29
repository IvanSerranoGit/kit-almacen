# Inventarios DIART · demo

Demo navegable de la aplicación de inventarios médicos de DIART: CEDIS DIART y siete sedes (León, Texcoco, Tlaxcala, Pachuca, Azura Satélite, Azaura Durango y Marina), 420 referencias de hemodinamia en 5 familias y 5 perfiles que eligen su sede.

Muestra **existencias por sede, lote y caducidad**, lo que está por vencer y la historia de cada pieza, con el surtido de CEDIS a las sedes. Trabaja con datos simulados (13 semanas; fecha de trabajo provisional: lunes 28 de diciembre de 2026) y permite capturar movimientos en vivo.

No hay servidor ni base de datos: lo que se captura y lo que se configura se guarda en el navegador y se borra con «Restablecer la demo».

Se construye por bloques (`docs/03-fases.md`) en la rama `diart`. Van terminados el bloque 1 (datos maestros, motor, perfiles con sede, Inicio de cada perfil, Sedes y Configuración) el bloque 2 (catálogo e importación desde Excel), el bloque 3 (existencias por lote, caducidades, rastreo de lote, movimientos y «Mostrar valor»), el bloque 4 (requerimientos ERP, surtido por lote, recepción con diferencia, remisión o salida por procedimiento y traspasos), el bloque 5 (conteo cíclico con calendario, solicitudes de ajuste, bajas de vencidos, carga inicial y bandeja «Por autorizar»), el bloque 6 (los seis reportes con filtros y Excel, y la exportación a ALPHA), el bloque 7 (compras de etapa 2: requisición, orden con folio de ALPHA, recepción, y mínimos y máximos) y el bloque 8 (estado de conexión con cola y sincronización, y matriz de permisos editable). Las demás pantallas dicen en qué bloque llegan. El kit genérico anterior sigue publicado desde la rama `desarrollo`.

## Cómo correrla

Necesitas Node.js 22 o más reciente.

```bash
npm install
npm run dev        # http://localhost:3000
```

Para verla como queda publicada (exportación estática en `out/`):

```bash
npm run build
node qa/servidor.mjs   # http://127.0.0.1:4173
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Exportación estática en `out/` |
| `npm test` | Pruebas del motor, del almacenamiento y de la exportación (Vitest) |
| `npm run typecheck` | Revisión de tipos |
| `npm run lint` | ESLint |
| `node qa/bloque-N.mjs` | Revisión de un bloque con Playwright; requiere `out/` servido en el puerto 4173 |
| `node scripts/generar-ejemplos.mjs` | Regenera los Excel de ejemplo de `public/ejemplos/` |

## Cómo presentarla

Abre la guía con «?» en cualquier pantalla: la pestaña «Recorrido» trae los 11 pasos de la presentación y cada uno lleva al perfil y a la pantalla donde se hace. `node qa/bloque-9.mjs` lo recorre completo de forma automática.

## Estructura

```
src/lib/engine/        motor determinístico (semilla 7): datos maestros, simulación y cálculos
src/lib/store.ts       operaciones capturadas (localStorage), deshacer y restablecer
src/lib/config-store.ts valores «Por confirmar» editables
src/app/(app)/[rol]/   rutas por espacio (perfil + sede) y pantalla
src/components/app/    componentes propios
src/components/screens pantallas
src/components/ui/     shadcn/ui
qa/                    revisiones con Playwright y capturas por bloque
docs/                  producto, diseño, plan por bloques e indicaciones de DIART
referencia/            Excel de DIART y demo anterior
```

`/design/` muestra los componentes y tokens del sistema de diseño.

## Publicación

Es un sitio estático: Vercel lo construye con `npm run build` y sirve la carpeta `out/`. No usa variables de entorno.

## Tecnología

Next.js (App Router, exportación estática), TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Table, Recharts, Zustand y SheetJS.
