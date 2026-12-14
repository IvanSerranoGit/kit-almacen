// Bitácora: un renglón por documento registrado (portado de `docs()` y `docTxt()` de la demo original).

import {
  AREA_BY_KEY,
  SUPPLIER_BY_KEY,
  WAREHOUSE_BY_KEY,
  type AreaKey,
  type MovementType,
  type RequisitionStatus,
  type SimState,
  type SupplierKey,
  type WarehouseKey,
} from "@/lib/engine";
import { countOf, formatMoney } from "@/lib/format";

export type DocumentType = MovementType | "REQ" | "OC";

export interface DocumentEntry {
  day: number;
  minute: number;
  folio: string;
  type: DocumentType;
  warehouse: WarehouseKey;
  user: string;
  captured?: boolean;
  /** Renglones del documento. */
  lines: number;
  /** Importe del documento (0 en requisiciones y órdenes). */
  value: number;
  concept?: string;
  dest?: WarehouseKey;
  area?: AreaKey;
  ref?: string;
  purchaseOrder?: string;
  supplier?: SupplierKey;
  status?: RequisitionStatus;
}

/** Documentos de un almacén (o de toda la red), del más reciente al más antiguo. */
export function listDocuments(S: SimState, warehouse?: WarehouseKey | null, limit = Infinity): DocumentEntry[] {
  const byFolio = new Map<string, DocumentEntry>();
  for (const m of S.movements) {
    if (m.type === "INI" || (warehouse && m.warehouse !== warehouse)) continue;
    let doc = byFolio.get(m.folio);
    if (!doc) {
      doc = { day: m.day, minute: m.minute, folio: m.folio, type: m.type, warehouse: m.warehouse, dest: m.dest, area: m.area, ref: m.ref, purchaseOrder: m.purchaseOrder, supplier: m.supplier, concept: m.concept, user: m.user, captured: m.captured, lines: 0, value: 0 };
      byFolio.set(m.folio, doc);
    }
    doc.lines++;
    doc.value += m.qty * m.cost;
  }
  for (const r of S.requisitions)
    if (!warehouse || r.warehouse === warehouse)
      byFolio.set(r.folio, { day: r.day, minute: r.minute, folio: r.folio, type: "REQ", warehouse: r.warehouse, user: r.user, captured: r.captured, lines: r.lines.length, value: 0, status: r.status });
  if (!warehouse || warehouse === "CEN")
    for (const o of S.purchaseOrders)
      byFolio.set(o.folio, { day: o.day, minute: o.minute, folio: o.folio, type: "OC", warehouse: "CEN", supplier: o.supplier, user: o.user, captured: o.captured, lines: o.lines.length, value: 0 });
  const sorted = [...byFolio.values()].sort((x, y) => y.day - x.day || y.minute - x.minute);
  return Number.isFinite(limit) ? sorted.slice(0, limit) : sorted;
}

/** Qué pasó, en una frase: "Entregó 23 renglones a Hospitalización". */
export function describeDocument(doc: DocumentEntry): string {
  switch (doc.type) {
    case "REQ":
      return `Pidió ${countOf(doc.lines, "insumo", "insumos")} al central (${doc.folio})`;
    case "ENV":
      return `Surtió ${doc.ref} y lo envió a ${WAREHOUSE_BY_KEY[doc.dest!].name}`;
    case "RCU":
      return `Recibió el envío ${doc.ref} del central`;
    case "SAL":
      return `Entregó ${countOf(doc.lines, "renglón", "renglones")} a ${AREA_BY_KEY[doc.area!].name} · ${formatMoney(doc.value)}`;
    case "ENT":
      return `Recibió la compra ${doc.purchaseOrder} de ${SUPPLIER_BY_KEY[doc.supplier!].name}`;
    case "OC":
      return `Generó la orden ${doc.folio} a ${SUPPLIER_BY_KEY[doc.supplier!].name}`;
    default:
      if (doc.folio.startsWith("CF")) return `Conteo físico ${doc.folio} con ${countOf(doc.lines, "ajuste", "ajustes")}`;
      return `${doc.concept} (${doc.folio})`;
  }
}

/** Nombre de cada tipo de movimiento en el kardex. */
export const MOVEMENT_LABEL: Record<MovementType, string> = {
  INI: "Inventario inicial",
  ENT: "Recepción de compra",
  ENV: "Envío a unidad",
  RCU: "Recepción de envío",
  SAL: "Entrega a área",
  AJE: "Ajuste de entrada",
  AJS: "Ajuste de salida",
  DIF: "Diferencia",
};
