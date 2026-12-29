# Bloque 8 · Conectividad y permisos: notas de revisión

Revisión con `node qa/bloque-8.mjs` sobre la exportación estática (`npm run build`).

## Automático
- Estado de conexión, matriz de permisos y pantalla sin permiso a 390, 768 y 1440 px, en claro y oscuro.
- Texcoco arranca sin conexión y León en línea; el panel lleva «Por confirmar».
- Recorrido (1440 claro y 390 oscuro): Texcoco registra un requerimiento sin conexión → el aviso dice que quedó en el dispositivo, el contador marca 1 y la cola lo lista → no deja sincronizar sin conexión → Gerencia no lo ve → Texcoco reconecta y se envía solo → Gerencia ya lo ve.
- «Simular sin conexión» en León: pasa a sin conexión y vuelve.
- Permisos: quitar «Recibir transferencia» al almacenista cierra la pantalla y la saca del menú; dar «Recepción de compra» a Gerencia le muestra el botón; quitar «Autorizar requerimiento» lo oculta; «Restablecer la propuesta» regresa todo.
- Sin scroll horizontal, sin objetivos táctiles menores a 44 px, sin errores de consola.
- Detector de `impeccable` sobre los componentes nuevos: sin hallazgos.

## Revisión visual
- Revisadas a ojo: panel de conexión (390 claro), cola (1440 claro), matriz (1440 oscuro y 390 claro) y pantalla sin permiso (768 claro).
- Corregido: a 768 px la miga del espacio se cortaba al agregar el estado de conexión; ahora solo se muestra la pantalla hasta 1024 px.

## Decisiones
- Cada espacio hace de dispositivo: lo que captura sin conexión no lo ven los demás espacios hasta sincronizar.
- Al sincronizar, lo de la cola entra al final, como si llegara en ese momento; lo que ya no procede se descarta con aviso.
- Un permiso solo se puede dar a un perfil que ya tiene la pantalla donde se hace; el resto se marca con raya.
- Se agregaron cuatro renglones a la matriz que DIART no mandó: traspasos, bajas, catálogo y mínimos y máximos.

## Pendiente
- Es una simulación: no hay servidor. Un dispositivo sin conexión sí ve lo que los demás capturan mientras tanto.
- El alcance de los reportes (su sede o toda la red) no se edita en la matriz.
- Importar desde Excel, Sedes, Configuración y Exportar a ALPHA no tienen renglón en la matriz; siguen por perfil.
