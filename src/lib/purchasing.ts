// Compras (etapa 2): mínimos y máximos por artículo y sede, las necesidades que salen de ellos
// y el seguimiento de una requisición hasta su recepción. Código puro.

import { ITEMS, ITEM_BY_REF, SITES, SUPPLIERS, TODAY, build, type PurchaseOrder, type PurchaseRequisition, type QtyLine, type SimState, type SiteKey, type SupplierKey } from "@/lib/engine";
import type { TimelineStep } from "@/lib/picking";

export interface Level {
  min: number;
  max: number;
}
/** Niveles por `sede|referencia`. */
export type Levels = Record<string, Level>;
/** Cambios sobre los niveles de ejemplo; `null` quita el nivel. */
export type LevelOverrides = Record<string, Level | null>;

export const levelKey = (site: SiteKey, ref: string): string => `${site}|${ref}`;
/** Un nivel es válido si son enteros, el mínimo es al menos 1 y el máximo es mayor. */
export const isLevel = (value: unknown): value is Level => {
  const level = value as Level | null;
  return !!level && Number.isInteger(level.min) && Number.isInteger(level.max) && level.min >= 1 && level.max > level.min && level.max <= 99999;
};

/** Piezas pedidas que todavía no llegan a CEDIS: requisiciones abiertas y órdenes en tránsito. */
export function onOrder(S: Pick<SimState, "purchaseRequisitions" | "purchaseOrders">): Map<string, number> {
  const totals = new Map<string, number>();
  const add = (lines: QtyLine[]) => lines.forEach((l) => totals.set(l.ref, (totals.get(l.ref) ?? 0) + l.qty));
  for (const r of S.purchaseRequisitions) if (r.status === "open") add(r.lines);
  for (const o of S.purchaseOrders) if (o.status === "transit") add(o.lines);
  return totals;
}

let examples: Levels | undefined;
/**
 * Niveles de ejemplo (por confirmar): unos 30 artículos, casi todos en CEDIS y unos cuantos en León.
 * Salen de la existencia de la historia simulada para que la demo muestre los tres casos:
 * bajo mínimo, cubierto con lo pedido y en nivel.
 */
export function exampleLevels(): Levels {
  if (examples) return examples;
  const S = build();
  const ordered = onOrder(S);
  const levels: Levels = {};
  const add = (site: SiteKey, ref: string, turn: number) => {
    const stock = S.usable(site, ref, TODAY);
    const incoming = site === "CED" ? (ordered.get(ref) ?? 0) : S.inTransit(ref, site);
    const min = turn % 4 === 0 ? stock + incoming + 2 + (turn % 3) : turn % 4 === 1 && incoming > 0 ? stock + 1 : Math.max(1, Math.floor(stock * 0.6));
    levels[levelKey(site, ref)] = { min, max: min + Math.max(4, Math.round(min * 0.8)) };
  };
  ITEMS.filter((_, i) => i % 16 === 3).forEach((item, turn) => add("CED", item.ref, turn));
  ITEMS.filter((_, i) => i % 105 === 10).forEach((item, turn) => add("LEO", item.ref, turn));
  return (examples = levels);
}

/** Niveles vigentes: los de ejemplo con los cambios hechos en la demo. */
export function mergeLevels(overrides: LevelOverrides, base: Levels = exampleLevels()): Levels {
  const levels: Levels = { ...base };
  for (const [key, level] of Object.entries(overrides)) {
    if (level === null) delete levels[key];
    else if (isLevel(level)) levels[key] = level;
  }
  return levels;
}

/** below: bajo mínimo · covered: bajo mínimo pero lo pedido o en camino lo cubre · ok: en nivel. */
export type NeedStatus = "below" | "covered" | "ok";
export interface NeedRow {
  key: string;
  site: SiteKey;
  ref: string;
  supplier: SupplierKey;
  min: number;
  max: number;
  /** Existencia utilizable (sin vencidos). */
  stock: number;
  /** Por llegar: pedido a proveedores (CEDIS) o en tránsito desde CEDIS (sedes). */
  incoming: number;
  status: NeedStatus;
  /** Piezas para llegar al máximo; 0 si no hace falta. */
  suggested: number;
  /** Solo lo que falta en CEDIS se compra; a las sedes las surte CEDIS (por confirmar). */
  purchasable: boolean;
}

/** Necesidades: solo de los artículos con mínimo y máximo configurados. */
export function needRows(S: SimState, levels: Levels): NeedRow[] {
  const ordered = onOrder(S);
  const siteOrder = new Map(SITES.map((s, i) => [s.key, i]));
  const rows: NeedRow[] = [];
  for (const [key, level] of Object.entries(levels)) {
    const [site, ref] = key.split("|") as [SiteKey, string];
    const item = ITEM_BY_REF[ref];
    if (!item || !siteOrder.has(site)) continue;
    const stock = S.usable(site, ref, TODAY);
    const incoming = site === "CED" ? (ordered.get(ref) ?? 0) : S.inTransit(ref, site);
    const status: NeedStatus = stock >= level.min ? "ok" : stock + incoming >= level.min ? "covered" : "below";
    rows.push({ key, site, ref, supplier: item.supplier, min: level.min, max: level.max, stock, incoming, status, suggested: status === "below" ? Math.max(0, level.max - stock - incoming) : 0, purchasable: site === "CED" });
  }
  const rank: Record<NeedStatus, number> = { below: 0, covered: 1, ok: 2 };
  return rows.sort((a, b) => rank[a.status] - rank[b.status] || siteOrder.get(a.site)! - siteOrder.get(b.site)! || (a.ref < b.ref ? -1 : 1));
}

/** Lo que la app propone pedir: lo que falta en CEDIS, agrupado por proveedor. Nunca crea la orden. */
export function proposal(rows: NeedRow[]): { supplier: SupplierKey; lines: QtyLine[] }[] {
  return SUPPLIERS.map((s) => ({ supplier: s.key, lines: rows.filter((r) => r.purchasable && r.status === "below" && r.supplier === s.key && r.suggested > 0).map((r) => ({ ref: r.ref, qty: r.suggested })) })).filter((g) => g.lines.length);
}

/** Separa renglones por el proveedor de cada artículo: una requisición por proveedor. */
export function bySupplier(lines: QtyLine[]): { supplier: SupplierKey; lines: QtyLine[] }[] {
  return SUPPLIERS.map((s) => ({ supplier: s.key, lines: lines.filter((l) => l.qty > 0 && ITEM_BY_REF[l.ref]?.supplier === s.key) })).filter((g) => g.lines.length);
}

/** Lo que entró con la recepción de una orden, por referencia. */
export function receivedOf(S: Pick<SimState, "movements">, order: PurchaseOrder): { ref: string; lot: string; expiry: number; qty: number; cost: number }[] {
  if (!order.receipt) return [];
  return S.movements.filter((m) => m.type === "ENT" && m.folio === order.receipt).map((m) => ({ ref: m.ref, lot: m.lot, expiry: m.expiry, qty: m.qty, cost: m.cost }));
}

/** Seguimiento: requisición del almacén → orden emitida en ALPHA → recepción en CEDIS. */
export function purchaseTimeline(S: Pick<SimState, "purchaseOrders" | "movements">, r: PurchaseRequisition): TimelineStep[] {
  const order = r.order ? S.purchaseOrders.find((o) => o.folio === r.order) : undefined;
  const receipt = order?.receipt ? S.movements.find((m) => m.folio === order.receipt) : undefined;
  return [
    { key: "requisition", title: "Requisición del almacén", folio: r.folio, stamp: { day: r.day, minute: r.minute, user: r.user }, state: "done" },
    order
      ? { key: "order", title: "Orden de compra emitida en ALPHA", folio: order.folio, stamp: { day: order.day, minute: order.minute, user: order.user }, state: "done" }
      : { key: "order", title: "Compras emite la orden en ALPHA", detail: "La app solo registra el folio y la relaciona; no genera la orden.", state: "current" },
    order?.status === "received" && receipt
      ? { key: "receipt", title: "Recibida en CEDIS", folio: order.receipt, stamp: { day: receipt.day, minute: receipt.minute, user: receipt.user }, state: "done" }
      : { key: "receipt", title: "Recepción en CEDIS", detail: order ? "Con referencia, lote, caducidad, cantidad y costo." : undefined, state: order ? "current" : "todo" },
  ];
}
