# Control de almacenes · demo

Demo navegable de un sistema de control de almacenes para una red clínica: un Almacén Central y cuatro unidades (Norte, Sur, Oriente y Poniente), 36 insumos, 6 áreas de consumo y 4 proveedores.

Responde tres preguntas: **cuánto se usa, dónde se usó y cuándo hay que comprar**. Trabaja con datos simulados (13 semanas, día de trabajo: sábado 12 de diciembre de 2026) y permite capturar movimientos en vivo. Exporta a Excel y TXT para cargar en ALPHA ERP.

No hay servidor ni base de datos: lo que se captura se guarda en el navegador y se borra con «Restablecer la demo», en el selector de espacio.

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
| `node qa/fase-6.mjs` | Revisión final con Playwright; requiere `out/` servido en el puerto 4173 |

## Cómo presentarla

Abre la guía con el botón «?» y elige **Iniciar el recorrido guiado**: son 8 pasos, unos 10 minutos.

1. Dirección › Inicio: el estado de la red.
2. Unidad Oriente › Pedir al central: enviar la requisición sugerida.
3. Almacén Central › Surtir requisiciones.
4. Unidad Norte › Recibir envíos, con una diferencia.
5. Unidad Norte › Entregar a áreas.
6. Unidad Poniente › Conteo y bajas.
7. Almacén Central › Compras: generar órdenes y recibir la de hoy.
8. Dirección › Exportar a ALPHA: descargar el Excel de 14 hojas.

Al terminar, restablece la demo. Cada registro se puede deshacer desde su aviso o con ⌘K › «Deshacer».

## Estructura

```
src/lib/engine/        motor determinístico (semilla 7): datos, simulación, cálculos y exportación
src/lib/store.ts       operaciones capturadas (localStorage), deshacer y restablecer
src/app/(app)/[rol]/   rutas por espacio y pantalla
src/components/app/    componentes propios
src/components/screens pantallas
src/components/ui/     shadcn/ui
qa/                    revisiones con Playwright y capturas por fase
docs/                  producto, diseño y plan de fases
referencia/            demo anterior (solo referencia funcional)
```

`/design/` muestra los componentes y tokens del sistema de diseño.

## Publicación

Es un sitio estático: Vercel lo construye con `npm run build` y sirve la carpeta `out/`. No usa variables de entorno.

## Tecnología

Next.js (App Router, exportación estática), TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Table, Recharts, Zustand y SheetJS.
