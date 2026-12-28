# Bloque 1 · Datos maestros y motor: notas de revisión

Revisión con `node qa/bloque-1.mjs` sobre la exportación estática (`npm run build`).

## Automático
- 9 pantallas a 390, 768 y 1440 px, en claro y oscuro (54 capturas), más los otros 8 espacios revisados sin captura.
- Sin scroll horizontal, sin objetivos táctiles menores a 44 px en celular, sin errores de consola.
- El Inicio de Gerencia muestra el escenario completo (2 por autorizar, 1 ajuste, 1 por surtir, 1 remisión pendiente, 1 diferencia, 1 vencido, 6 por vencer, 2 en tránsito) y no muestra dinero.
- Selector de perfil y sede: submenú en escritorio y cuadrícula de sedes en celular.
- Cambiar León a remisión cambia su menú a «Remisión por procedimiento»; cambiar el primer aviso a 15 días cambia Configuración e Inicio.
- Guía (La demo, Por confirmar) y búsqueda (⌘K) abren y filtran.

## Revisión visual
- Revisadas a ojo: Inicio de Gerencia (1440 claro), Inicio de Marina (390 claro), Sedes (1440 oscuro), Configuración (1440 claro), selector en celular y pantalla «por construir» (390 oscuro).
- En las capturas de página completa a 390 px la barra inferior aparece a media página: es efecto de la captura, en pantalla queda fija abajo.

## Pendiente
- Las pantallas de los bloques 2 a 9 solo anuncian en qué bloque llegan.
- La guía todavía no tiene recorrido (bloque 9).
