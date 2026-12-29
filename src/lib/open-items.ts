// Pendientes de DIART (docs/05-indicaciones-diart.md): qué falta, quién lo debe y con qué valor provisional trabaja la demo.

export interface OpenItem {
  topic: string;
  missing: string;
  owner: string;
  /** Valor provisional con que trabaja la demo. */
  provisional: string;
  /** Dónde se cambia cuando DIART conteste. */
  where: string;
}

export const OPEN_ITEMS: OpenItem[] = [
  { topic: "Inventario corto de CEDIS", missing: "El archivo fuente para cargar existencias reales", owner: "DIART", provisional: "Inventario simulado y archivo de ejemplo desordenado", where: "Importación" },
  { topic: "Sedes con transferencia", missing: "Cuáles son las 4 sedes foráneas", owner: "DIART", provisional: "León, Tlaxcala, Pachuca y Azaura Durango", where: "Sedes" },
  { topic: "Sedes con remisión", missing: "Cuáles son las 3 sedes y su procedimiento", owner: "DIART", provisional: "Texcoco, Azura Satélite y Marina", where: "Sedes" },
  { topic: "Nombres oficiales", missing: "Si es “Azaura Durango” o “Azura Durango”", owner: "DIART", provisional: "Como vienen en el Excel", where: "Sedes" },
  { topic: "Sedes que surte CEDIS", missing: "El Word dice “ocho sedes”, pero la lista de 8 incluye a CEDIS", owner: "DIART", provisional: "7 sedes más CEDIS", where: "Sedes" },
  { topic: "Volumen reportado", missing: "Si 4,500 y 8,000 son piezas o referencias", owner: "DIART", provisional: "Piezas", where: "Datos simulados" },
  { topic: "Catálogo mínimo", missing: "Confirmar los campos", owner: "DIART", provisional: "Referencia, descripción, familia, unidad, costo y proveedor", where: "Catálogo" },
  { topic: "Alerta de caducidad", missing: "Los rangos de aviso", owner: "DIART y diseño", provisional: "Vencido, 30, 60 y 90 días", where: "Configuración" },
  { topic: "Método de valuación", missing: "Último costo, promedio u otro", owner: "DIART y Compras", provisional: "Costo promedio", where: "Configuración" },
  { topic: "Mínimos y máximos", missing: "Niveles por artículo y sede", owner: "DIART y Compras", provisional: "Ejemplos en unos 30 artículos", where: "Mínimos y máximos" },
  { topic: "Órdenes de compra", missing: "Si la app solo avisa o también genera órdenes", owner: "DIART y Compras", provisional: "Solo avisa y crea requisiciones", where: "Compras" },
  { topic: "Roles y permisos", missing: "Quién solicita, autoriza, surte y recibe", owner: "DIART", provisional: "Matriz propuesta de 5 perfiles", where: "Configuración" },
  { topic: "Requerimientos desde ALPHA", missing: "Si el ERP los exporta y en qué formato", owner: "DIART y Castelec", provisional: "Captura manual e importación con formato provisional", where: "Requerimientos" },
  { topic: "Traspasos entre sedes", missing: "Quién los inicia y si requieren autorización", owner: "DIART", provisional: "Los inicia el almacén de la sede de origen, sin autorización previa", where: "Traspasos" },
  { topic: "Diferencias en la recepción", missing: "Quién las aclara y cómo se cierran", owner: "DIART", provisional: "Las aclara CEDIS: apareció (ajuste por autorizar) o se da por perdida", where: "Surtir y enviar" },
  { topic: "Conteo cíclico", missing: "Si al contar se muestra la cantidad del sistema o el conteo es a ciegas", owner: "DIART", provisional: "Se muestra y se cambia solo lo que no coincide", where: "Conteo cíclico" },
  { topic: "Baja de vencidos", missing: "Quién pide la baja de un lote vencido", owner: "DIART", provisional: "El almacén de la sede; la autoriza Gerencia", where: "Caducidades" },
  { topic: "Recepción de compra", missing: "Si una orden puede llegar en varias entregas o con varios lotes por renglón", owner: "DIART y Compras", provisional: "Una recepción cierra la orden, con un lote por renglón", where: "Compras" },
  { topic: "Faltantes de las sedes", missing: "Si lo que baja del mínimo en una sede se compra directo o lo repone CEDIS", owner: "DIART y Compras", provisional: "Lo repone CEDIS; solo se compra lo que falta en CEDIS", where: "Mínimos y máximos" },
  { topic: "Quién fija mínimos y máximos", missing: "Qué perfiles pueden editar los niveles", owner: "DIART", provisional: "Compras y Gerencia de almacén", where: "Mínimos y máximos" },
  { topic: "Trabajo sin conexión", missing: "Qué se puede capturar sin internet y qué pasa si la existencia cambió al reconectar", owner: "DIART", provisional: "Todo se captura en el dispositivo y se envía al reconectar; lo que ya no procede se descarta con aviso", where: "Estado de conexión" },
  { topic: "Exportación a ALPHA", missing: "Qué hojas y columnas necesita la automatización de ALPHA", owner: "DIART y Castelec", provisional: "Excel neutro de 11 hojas y TXT de conteo por lote", where: "Exportar a ALPHA" },
  { topic: "Operación sin internet", missing: "Captura sin conexión o sincronización posterior", owner: "DIART y diseño", provisional: "Cola local simulada", where: "Barra superior" },
  { topic: "Fecha de trabajo", missing: "El día de la presentación", owner: "Equipo", provisional: "28 de diciembre de 2026", where: "Datos simulados" },
  { topic: "Servicios por sede", missing: "El catálogo de servicios de cada sede", owner: "DIART", provisional: "Un servicio por sede: Hemodinamia", where: "Datos simulados" },
];
