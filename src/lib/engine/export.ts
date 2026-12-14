// Exportación a ALPHA ERP: las 14 hojas del Excel y el TXT de conteo.
// Portado de `workbook()` y `txt()` de la demo original: mismas hojas y mismas columnas.

import { AREAS, CATEGORIES, ITEMS, ITEM_BY_SKU, START, SUPPLIERS, TODAY, UNITS, WAREHOUSES, type WarehouseKey } from "./data";
import type { Calc, RequisitionStatus, SimState, StockStatus } from "./types";

export type ExportCell = string | number | Date;

export interface ExportSheet {
  name: string;
  columns: string[];
  rows: Record<string, ExportCell>[];
}

export interface ExportOptions {
  /** Primer y último día de movimientos (inclusive). */
  fromDay?: number;
  toDay?: number;
  /** Solo los movimientos capturados en la demo. */
  capturedOnly?: boolean;
}

/** Las 14 hojas, en el orden del archivo, con lo que trae cada una. */
export const EXPORT_SHEETS: [name: string, description: string][] = [
  ["Movimientos", "un renglón por movimiento y lote"],
  ["Requisiciones", "lo que pidió cada unidad y cuánto se surtió"],
  ["Envios", "del central a las unidades, con recepción y diferencias"],
  ["Existencias", "por almacén, insumo y lote"],
  ["Resumen_existencias", "estado, reorden y máximo"],
  ["Compras_sugeridas", "lo que el central debe comprar hoy"],
  ["Pedidos_sugeridos", "lo que cada unidad debe pedir"],
  ["Ordenes_compra", "partidas, estado y llegada"],
  ["Conteos", "conteos físicos y sus ajustes"],
  ["Catalogo", "insumos con clave_alpha"],
  ["Almacenes", "central y unidades con clave_alpha"],
  ["Areas", "áreas de consumo"],
  ["Proveedores", "con tiempo de entrega"],
  ["Diccionario", "qué significa cada campo"],
];

const STOCK_LABEL: Record<StockStatus, string> = { ago: "Agotado", ped: "Por pedir", cam: "En camino", com: "Comprar", ok: "Suficiente", exc: "Exceso", na: "Sin uso" };
const REQUISITION_LABEL: Record<RequisitionStatus, string> = { P: "Pendiente", S: "Surtida", X: "Surtida parcial" };

const DICTIONARY: [sheet: string, field: string, description: string, type: string, example: string][] = [
  ["Movimientos", "tipo_mov", "INI inventario inicial · ENT recepción de compra en el central · ENV envío del central a una unidad · RCU recepción del envío en la unidad · SAL entrega a un área · AJE ajuste que suma · AJS ajuste que resta · DIF diferencia en recepción (informativo, no mueve existencia)", "texto", "ENV"],
  ["Movimientos", "folio", "Documento que agrupa renglones: RC recepción de compra, EN envío, RE recepción en unidad, VS vale de entrega, CF conteo físico, AJ ajuste o baja, II inventario inicial", "texto", "EN-00112"],
  ["Movimientos", "almacen / almacen_destino", "Almacén afectado; en los envíos, almacen es el central y almacen_destino la unidad", "clave", "CEN / NTE"],
  ["Movimientos", "area_consumo", "Solo en entregas: área que usó el insumo", "clave", "URG"],
  ["Movimientos", "cantidad", "Siempre positiva; el sentido lo da tipo_mov", "número", "12"],
  ["Movimientos", "documento_origen", "Requisición que originó el envío, o envío que originó la recepción", "texto", "RQ-NTE-0031"],
  ["Movimientos", "saldo_almacen", "Existencia que quedó en el almacén después del renglón (kardex)", "número", "40"],
  ["Envios", "cantidad_recibida / diferencia", "Lo que confirmó la unidad al recibir y lo que faltó", "número", "10 / 2"],
  ["Requisiciones", "estado", "Pendiente, Surtida o Surtida parcial", "texto", "Surtida"],
  ["Resumen_existencias", "punto_reorden / maximo", "Unidades: 4 y 12 días de su consumo. Central: los de compras de la red", "número", "19 / 56"],
  ["Compras_sugeridas", "punto_reorden", "Consumo de la red × (días de entrega + 7 de revisión semanal + 10 de seguridad)", "número", "420"],
  ["Compras_sugeridas", "cantidad_sugerida", "Lo que falta para el máximo (reorden + 21 días), redondeado al empaque de compra", "número", "400"],
  ["Catalogo / Almacenes / Areas / Proveedores", "clave_alpha", "Vacía: el cliente la llena con la clave equivalente en ALPHA para que la automatización traduzca", "texto", ""],
];

/** Fecha local a medianoche, para que Excel la guarde como fecha real. */
function dateOf(day: number): Date {
  const utc = new Date(START + day * 86_400_000);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}
const timeOf = (minute: number) => String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
const round = (n: number, digits: number) => +n.toFixed(digits);
const name = (sku: string) => ITEM_BY_SKU[sku].name;

/** Arma las 14 hojas. `movementCount` es el número de movimientos que entran con los filtros. */
export function buildExport(S: SimState, C: Calc, options: ExportOptions = {}): { sheets: ExportSheet[]; movementCount: number } {
  const { fromDay = 0, toDay = TODAY, capturedOnly = false } = options;
  const sheets: ExportSheet[] = [];
  const add = (sheet: string, columns: string[], rows: Record<string, ExportCell>[]) => sheets.push({ name: sheet, columns, rows });

  const movements = S.movements.filter((m) => m.day >= fromDay && m.day <= toDay && (!capturedOnly || m.captured));
  add(
    "Movimientos",
    ["id", "fecha", "hora", "folio", "tipo_mov", "concepto", "clave_articulo", "articulo", "unidad", "almacen", "almacen_destino", "area_consumo", "cantidad", "lote", "caducidad", "costo_unitario", "importe", "proveedor", "orden_compra", "documento_origen", "usuario", "nota", "saldo_almacen", "origen_dato"],
    movements.map((m) => ({
      id: m.id,
      fecha: dateOf(m.day),
      hora: timeOf(m.minute),
      folio: m.folio,
      tipo_mov: m.type,
      concepto: m.concept,
      clave_articulo: m.sku,
      articulo: name(m.sku),
      unidad: ITEM_BY_SKU[m.sku].unit,
      almacen: m.warehouse,
      almacen_destino: m.dest ?? "",
      area_consumo: m.area ?? "",
      cantidad: m.qty,
      lote: m.lot ?? "",
      caducidad: m.expiry != null ? dateOf(m.expiry) : "",
      costo_unitario: m.cost,
      importe: round(m.qty * m.cost, 2),
      proveedor: m.supplier ?? "",
      orden_compra: m.purchaseOrder ?? "",
      documento_origen: m.ref ?? "",
      usuario: m.user ?? "",
      nota: m.note ?? "",
      saldo_almacen: m.balance,
      origen_dato: m.captured ? "capturado" : "simulado",
    })),
  );

  add(
    "Requisiciones",
    ["folio", "fecha", "hora", "unidad", "solicito", "clave_articulo", "articulo", "cantidad_pedida", "cantidad_surtida", "estado", "envio", "fecha_surtido"],
    S.requisitions.flatMap((r) =>
      r.lines.map((l) => ({
        folio: r.folio,
        fecha: dateOf(r.day),
        hora: timeOf(r.minute),
        unidad: r.warehouse,
        solicito: r.user,
        clave_articulo: l.sku,
        articulo: name(l.sku),
        cantidad_pedida: l.qty,
        cantidad_surtida: l.supplied,
        estado: REQUISITION_LABEL[r.status],
        envio: r.shipment ?? "",
        fecha_surtido: r.suppliedDay != null ? dateOf(r.suppliedDay) : "",
      })),
    ),
  );

  add(
    "Envios",
    ["folio", "requisicion", "fecha_salida", "hora_salida", "almacen_origen", "almacen_destino", "clave_articulo", "articulo", "cantidad_enviada", "cantidad_recibida", "diferencia", "estado", "fecha_recepcion", "recibio"],
    S.shipments.flatMap((e) => {
      const received = e.status === "R";
      return e.lines.map((l) => ({
        folio: e.folio,
        requisicion: e.requisition,
        fecha_salida: dateOf(e.day),
        hora_salida: timeOf(e.minute),
        almacen_origen: "CEN",
        almacen_destino: e.dest,
        clave_articulo: l.sku,
        articulo: name(l.sku),
        cantidad_enviada: l.qty,
        cantidad_recibida: received ? (l.received ?? l.qty) : "",
        diferencia: received ? l.qty - (l.received ?? l.qty) : "",
        estado: received ? "Recibido" : "En tránsito",
        fecha_recepcion: received && e.receivedDay != null ? dateOf(e.receivedDay) : "",
        recibio: e.receivedBy ?? "",
      }));
    }),
  );

  add(
    "Existencias",
    ["fecha_corte", "almacen", "clave_articulo", "articulo", "unidad", "lote", "caducidad", "dias_para_caducar", "cantidad", "costo_unitario", "importe"],
    C.lots.map((l) => ({
      fecha_corte: dateOf(TODAY),
      almacen: l.warehouse,
      clave_articulo: l.sku,
      articulo: name(l.sku),
      unidad: ITEM_BY_SKU[l.sku].unit,
      lote: l.lot,
      caducidad: dateOf(l.expiry),
      dias_para_caducar: l.daysLeft,
      cantidad: l.qty,
      costo_unitario: S.lotsOf(l.warehouse, l.sku).find((x) => x.lot === l.lot)?.cost ?? ITEM_BY_SKU[l.sku].cost,
      importe: round(l.value, 2),
    })),
  );

  add(
    "Resumen_existencias",
    ["almacen", "clave_articulo", "articulo", "existencia", "existencia_utilizable", "consumo_diario_28d", "dias_de_cobertura", "punto_reorden", "maximo", "pedido_o_en_camino", "estado", "valor"],
    Object.values(C.stock).map((r) => ({
      almacen: r.warehouse,
      clave_articulo: r.sku,
      articulo: name(r.sku),
      existencia: r.total,
      existencia_utilizable: r.usable,
      consumo_diario_28d: round(r.dailyUse, 2),
      dias_de_cobertura: Number.isFinite(r.coverDays) ? round(r.coverDays, 1) : "",
      punto_reorden: r.reorderPoint,
      maximo: r.max,
      pedido_o_en_camino: r.pending,
      estado: STOCK_LABEL[r.status],
      valor: round(r.value, 2),
    })),
  );

  add(
    "Compras_sugeridas",
    ["clave_articulo", "articulo", "proveedor", "consumo_diario_red", "existencia_red", "en_transito", "punto_reorden", "maximo", "empaque_compra", "cantidad_sugerida", "costo_estimado", "dias_de_cobertura"],
    C.purchaseSuggestions.map((r) => ({
      clave_articulo: r.sku,
      articulo: name(r.sku),
      proveedor: r.supplier,
      consumo_diario_red: round(r.dailyUse, 2),
      existencia_red: r.position,
      en_transito: r.onOrder,
      punto_reorden: r.reorderPoint,
      maximo: r.max,
      empaque_compra: ITEM_BY_SKU[r.sku].pack,
      cantidad_sugerida: r.suggestedQty,
      costo_estimado: round(r.amount, 2),
      dias_de_cobertura: round(r.coverDays, 1),
    })),
  );

  add(
    "Pedidos_sugeridos",
    ["unidad", "clave_articulo", "articulo", "existencia", "pedido_o_en_camino", "consumo_diario", "punto_reorden", "maximo", "cantidad_sugerida"],
    UNITS.flatMap((unit) =>
      (C.requestSuggestions[unit.key] ?? []).map((p) => ({
        unidad: unit.key,
        clave_articulo: p.sku,
        articulo: name(p.sku),
        existencia: p.usable,
        pedido_o_en_camino: p.pending,
        consumo_diario: round(p.dailyUse, 2),
        punto_reorden: p.reorderPoint,
        maximo: p.max,
        cantidad_sugerida: p.qty,
      })),
    ),
  );

  add(
    "Ordenes_compra",
    ["folio", "fecha", "proveedor", "clave_articulo", "articulo", "cantidad", "costo_unitario", "importe", "fecha_estimada", "estado", "fecha_recepcion", "dias_retraso"],
    S.purchaseOrders.flatMap((o) => {
      const received = o.status === "R" && o.receivedDay != null;
      return o.lines.map((l) => ({
        folio: o.folio,
        fecha: dateOf(o.day),
        proveedor: o.supplier,
        clave_articulo: l.sku,
        articulo: name(l.sku),
        cantidad: l.qty,
        costo_unitario: l.cost,
        importe: round(l.qty * l.cost, 2),
        fecha_estimada: dateOf(o.etaDay),
        estado: o.status === "R" ? "Recibida" : "En tránsito",
        fecha_recepcion: received ? dateOf(o.receivedDay!) : "",
        dias_retraso: received ? Math.max(0, o.receivedDay! - o.etaDay) : "",
      }));
    }),
  );

  add(
    "Conteos",
    ["folio", "fecha", "hora", "almacen", "conto", "insumos_contados", "con_diferencia", "valor_ajustado"],
    S.counts.map((c) => ({ folio: c.folio, fecha: dateOf(c.day), hora: timeOf(c.minute), almacen: c.warehouse, conto: c.user, insumos_contados: c.counted, con_diferencia: c.differences, valor_ajustado: round(c.value, 2) })),
  );

  add(
    "Catalogo",
    ["clave_articulo", "clave_alpha", "articulo", "categoria", "unidad", "empaque_compra", "costo_referencia", "proveedor", "vida_util_meses"],
    ITEMS.map((it) => ({ clave_articulo: it.sku, clave_alpha: "", articulo: it.name, categoria: CATEGORIES[it.category].name, unidad: it.unit, empaque_compra: it.pack, costo_referencia: it.cost, proveedor: it.supplier, vida_util_meses: it.shelfLifeMonths })),
  );
  add(
    "Almacenes",
    ["almacen", "clave_alpha", "nombre", "tipo", "responsable"],
    WAREHOUSES.map((w) => ({ almacen: w.key, clave_alpha: "", nombre: w.name, tipo: w.kind === "central" ? "Almacén central" : "Unidad", responsable: w.manager })),
  );
  add(
    "Areas",
    ["area", "clave_alpha", "nombre", "unidades"],
    AREAS.map((a) => ({ area: a.key, clave_alpha: "", nombre: a.name, unidades: UNITS.filter((u) => u.areas.includes(a.key)).map((u) => u.key).join(", ") })),
  );
  add(
    "Proveedores",
    ["proveedor", "clave_alpha", "nombre", "tiempo_entrega_dias"],
    SUPPLIERS.map((p) => ({ proveedor: p.key, clave_alpha: "", nombre: p.name, tiempo_entrega_dias: p.leadTime })),
  );
  add(
    "Diccionario",
    ["hoja", "campo", "descripcion", "tipo", "ejemplo"],
    DICTIONARY.map(([hoja, campo, descripcion, tipo, ejemplo]) => ({ hoja, campo, descripcion, tipo, ejemplo })),
  );

  return { sheets, movementCount: movements.length };
}

/** TXT de conteo de un almacén: `clave<TAB>cantidad`, una línea por insumo con existencia, fin de línea CRLF. */
export function countTxt(S: SimState, warehouse: WarehouseKey): string {
  return (
    ITEMS.map((it) => [it.sku, S.total(warehouse, it.sku)] as const)
      .filter(([, qty]) => qty > 0)
      .map(([sku, qty]) => sku + "\t" + qty)
      .join("\r\n") + "\r\n"
  );
}
