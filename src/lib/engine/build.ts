// Simulación de 13 semanas y reproducción de las operaciones capturadas.
// Portado de `build(ops)` en `referencia/engine.js`. El orden de las llamadas
// al generador aleatorio es parte del resultado: no reordenar.

import {
  AREA_BY_KEY,
  DAYS,
  DEFAULT_SEED,
  ITEMS,
  ITEM_BY_SKU,
  PURCHASING_USER,
  SAFETY_DAYS,
  SUPPLIER_BY_KEY,
  TODAY,
  UNITS,
  WAREHOUSES,
  WAREHOUSE_BY_KEY,
  averageDayFactor,
  expectedDailyUse,
  isoDate,
  pad,
  weekday,
  type AreaKey,
  type SupplierKey,
  type WarehouseKey,
} from "./data";
import type {
  BuildOptions,
  Lot,
  Movement,
  Operation,
  PurchaseOrder,
  QtyLine,
  Requisition,
  Shipment,
  SimState,
} from "./types";

/** Generador determinístico (mulberry32). */
function createRng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type NewMovement = Omit<Movement, "id" | "balance"> & { balance?: number };
type AdjustLine = { sku: string; qty: number; lot?: string };
type FolioSeries = "VS" | "RQ" | "CF" | "RE";

class OperationRejected extends Error {}

export function build(ops: Operation[] = [], options: BuildOptions = {}): SimState {
  const safetyDays = options.safetyDays ?? SAFETY_DAYS;
  const R = createRng(options.seed ?? DEFAULT_SEED);
  const rnd = (a: number, b: number) => a + (b - a) * R();
  const randInt = (a: number, b: number) => Math.floor(rnd(a, b + 1));
  const randMinute = (a: number, b: number) => Math.round(a * 60 + (b - a) * 60 * R());

  const movements: Movement[] = [];
  const lots = new Map<string, Lot[]>();
  const purchaseOrders: PurchaseOrder[] = [];
  const requisitions: Requisition[] = [];
  const shipments: Shipment[] = [];
  const counts: SimState["counts"] = [];
  const shortages: SimState["shortages"] = [];
  const rejected: Operation[] = [];
  /** Lo que pidieron las áreas por día, por `almacén|clave`. */
  const demand = new Map<string, Float64Array>();
  const series: Record<FolioSeries, Partial<Record<WarehouseKey, number>>> = { VS: {}, RQ: {}, CF: {}, RE: {} };
  const counters = { EN: 0, RC: 0, AJ: 0, OC: 0, II: 0 };
  let lastId = 0;

  const key = (w: string, sku: string) => w + "|" + sku;
  const lotsOf = (w: WarehouseKey, sku: string): Lot[] => {
    let list = lots.get(key(w, sku));
    if (!list) {
      list = [];
      lots.set(key(w, sku), list);
    }
    return list;
  };
  const total = (w: WarehouseKey, sku: string) => lotsOf(w, sku).reduce((t, l) => t + l.qty, 0);
  const usable = (w: WarehouseKey, sku: string, day: number) =>
    lotsOf(w, sku).reduce((t, l) => t + (l.expiry >= day ? l.qty : 0), 0);

  const push = (m: NewMovement): Movement => {
    const movement = m as Movement;
    movement.id = ++lastId;
    if (movement.balance == null) movement.balance = total(movement.warehouse, movement.sku);
    movements.push(movement);
    return movement;
  };

  const put = (w: WarehouseKey, sku: string, lot: string, expiry: number, qty: number, cost: number) => {
    const list = lotsOf(w, sku);
    const existing = list.find((x) => x.lot === lot);
    if (existing) existing.qty += qty;
    else {
      list.push({ lot, expiry, qty, cost });
      list.sort((x, y) => x.expiry - y.expiry);
    }
  };

  /** Toma existencia por primero en caducar, sin tocar lotes vencidos al día `day`. */
  const take = (w: WarehouseKey, sku: string, qty: number, day: number): Lot[] => {
    const list = lotsOf(w, sku);
    const out: Lot[] = [];
    let rest = qty;
    for (const l of list) {
      if (rest <= 0) break;
      if (l.expiry < day || l.qty <= 0) continue;
      const taken = Math.min(l.qty, rest);
      l.qty -= taken;
      rest -= taken;
      out.push({ lot: l.lot, expiry: l.expiry, qty: taken, cost: l.cost });
    }
    lots.set(key(w, sku), list.filter((l) => l.qty > 0));
    return out;
  };

  const addDemand = (w: WarehouseKey, sku: string, day: number, qty: number) => {
    let x = demand.get(key(w, sku));
    if (!x) {
      x = new Float64Array(DAYS);
      demand.set(key(w, sku), x);
    }
    x[Math.min(day, TODAY)] += qty;
  };

  const dailyUse = (w: WarehouseKey, sku: string, day: number) => {
    const x = demand.get(key(w, sku));
    let t = 0;
    let n = 0;
    for (let i = Math.max(0, day - 28); i < day; i++) {
      t += x ? x[i] : 0;
      n++;
    }
    return (t + expectedDailyUse(WAREHOUSE_BY_KEY[w], ITEM_BY_SKU[sku]) * (28 - n)) / 28;
  };
  const networkDailyUse = (sku: string, day: number) =>
    UNITS.reduce((t, u) => t + dailyUse(u.key, sku, day), 0);

  const sumLines = (lines: QtyLine[], sku: string) =>
    lines.filter((l) => l.sku === sku).reduce((u, l) => u + l.qty, 0);
  const onOrder = (sku: string) =>
    purchaseOrders.reduce((t, o) => t + (o.status === "T" ? sumLines(o.lines, sku) : 0), 0);
  const inTransit = (sku: string, dest?: WarehouseKey) =>
    shipments.reduce(
      (t, e) => t + (e.status === "T" && (!dest || e.dest === dest) ? sumLines(e.lines, sku) : 0),
      0,
    );
  const requested = (sku: string, w: WarehouseKey) =>
    requisitions.reduce(
      (t, r) => t + (r.status === "P" && r.warehouse === w ? sumLines(r.lines, sku) : 0),
      0,
    );

  const lotPrefix = (day: number) => "L" + isoDate(day).slice(2, 7).replace("-", "") + "-";
  const newLot = (day: number) => lotPrefix(day) + pad(randInt(1000, 9999), 4);
  const nextFolio = (prefix: FolioSeries, w: WarehouseKey, width: number) => {
    const n = (series[prefix][w] || 0) + 1;
    series[prefix][w] = n;
    return prefix + "-" + w + "-" + pad(n, width);
  };

  // --- operaciones ---

  /** Vale de salida: entrega a un área. */
  function deliver(day: number, minute: number, w: WarehouseKey, area: AreaKey, lines: QtyLine[], user: string, note?: string, captured?: boolean) {
    const folio = nextFolio("VS", w, 5);
    for (const { sku, qty } of lines) {
      let balance = total(w, sku);
      const parts = take(w, sku, qty, day);
      const got = parts.reduce((t, p) => t + p.qty, 0);
      for (const p of parts) {
        balance -= p.qty;
        push({ day, minute, folio, type: "SAL", concept: "Entrega a área", sku, warehouse: w, area, qty: p.qty, lot: p.lot, expiry: p.expiry, cost: p.cost, user, note, balance, captured });
      }
      addDemand(w, sku, day, qty);
      if (got < qty) shortages.push({ day, warehouse: w, area, sku, qty: qty - got });
    }
  }

  function request(day: number, minute: number, w: WarehouseKey, lines: QtyLine[], user: string, note?: string, captured?: boolean): Requisition {
    const r: Requisition = {
      folio: nextFolio("RQ", w, 4),
      warehouse: w,
      day,
      minute,
      user,
      note,
      lines: lines.map((l) => ({ sku: l.sku, qty: l.qty, supplied: 0 })),
      status: "P",
      captured,
    };
    requisitions.push(r);
    return r;
  }

  /** El central surte una requisición y la envía. */
  function supply(day: number, minute: number, r: Requisition, lines: QtyLine[], user: string, captured?: boolean): Shipment {
    const e: Shipment = {
      folio: "EN-" + pad(++counters.EN, 5),
      requisition: r.folio,
      dest: r.warehouse,
      day,
      minute,
      user,
      lines: [],
      status: "T",
      arrivalDay: day + 1,
      captured,
    };
    for (const l of lines) {
      if (!(l.qty > 0)) continue;
      let balance = total("CEN", l.sku);
      const parts = take("CEN", l.sku, l.qty, day);
      const got = parts.reduce((t, p) => t + p.qty, 0);
      if (!got) continue;
      for (const p of parts) {
        balance -= p.qty;
        push({ day, minute, folio: e.folio, type: "ENV", concept: "Envío a unidad", sku: l.sku, warehouse: "CEN", dest: r.warehouse, qty: p.qty, lot: p.lot, expiry: p.expiry, cost: p.cost, ref: r.folio, user, balance, captured });
      }
      e.lines.push({ sku: l.sku, qty: got, lots: parts });
      const requestLine = r.lines.find((x) => x.sku === l.sku);
      if (requestLine) requestLine.supplied += got;
    }
    r.status = r.lines.every((x) => x.supplied >= x.qty) ? "S" : "X";
    r.shipment = e.folio;
    r.suppliedDay = day;
    r.suppliedMinute = minute;
    r.suppliedBy = user;
    if (e.lines.length) shipments.push(e);
    else r.status = "X";
    return e;
  }

  /** La unidad recibe un envío; lo que llega de menos queda como diferencia informativa. */
  function receiveShipment(day: number, minute: number, e: Shipment, received: QtyLine[] | undefined, user: string, captured?: boolean) {
    e.status = "R";
    e.receivedDay = day;
    e.receivedMinute = minute;
    e.receivedBy = user;
    const folio = nextFolio("RE", e.dest, 5);
    e.receiptFolio = folio;
    for (const l of e.lines) {
      const x = received && received.find((y) => y.sku === l.sku);
      const qty = Math.max(0, Math.min(l.qty, x ? x.qty : l.qty));
      l.received = qty;
      let rest = qty;
      for (const p of l.lots) {
        const t = Math.min(p.qty, rest);
        if (t <= 0) break;
        rest -= t;
        put(e.dest, l.sku, p.lot, p.expiry, t, p.cost);
        push({ day, minute, folio, type: "RCU", concept: "Recepción de envío", sku: l.sku, warehouse: e.dest, qty: t, lot: p.lot, expiry: p.expiry, cost: p.cost, ref: e.folio, user, captured });
      }
      if (qty < l.qty) {
        const p = l.lots[l.lots.length - 1];
        push({ day, minute, folio, type: "DIF", concept: "Diferencia en recepción", sku: l.sku, warehouse: e.dest, qty: l.qty - qty, lot: p.lot, expiry: p.expiry, cost: p.cost, ref: e.folio, user, captured });
      }
    }
  }

  /** Entrada al central por recepción de compra. */
  function enterPurchase(day: number, minute: number, lines: { sku: string; qty: number; cost: number; lot: string; expiry: number }[], supplier: SupplierKey, po: string, user: string, captured?: boolean) {
    const folio = "RC-" + pad(++counters.RC, 5);
    for (const l of lines) {
      put("CEN", l.sku, l.lot, l.expiry, l.qty, l.cost);
      push({ day, minute, folio, type: "ENT", concept: "Recepción de compra", sku: l.sku, warehouse: "CEN", qty: l.qty, lot: l.lot, expiry: l.expiry, cost: l.cost, supplier, purchaseOrder: po, user, captured });
    }
  }

  /** Ajuste: cantidad positiva entra; negativa sale (de un lote o por primero en caducar). */
  function adjust(day: number, minute: number, w: WarehouseKey, lines: AdjustLine[], concept: string, user: string, note?: string, captured?: boolean, givenFolio?: string) {
    const folio = givenFolio || "AJ-" + pad(++counters.AJ, 5);
    for (const l of lines) {
      if (l.qty > 0) {
        const list = lotsOf(w, l.sku);
        const last = list[list.length - 1];
        const lot = last ? last.lot : newLot(day);
        const expiry = last ? last.expiry : day + ITEM_BY_SKU[l.sku].shelfLifeMonths * 25;
        const cost = last ? last.cost : ITEM_BY_SKU[l.sku].cost;
        put(w, l.sku, lot, expiry, l.qty, cost);
        push({ day, minute, folio, type: "AJE", concept, sku: l.sku, warehouse: w, qty: l.qty, lot, expiry, cost, user, note, captured });
      } else if (l.lot) {
        const list = lotsOf(w, l.sku);
        const x = list.find((y) => y.lot === l.lot);
        if (!x) continue;
        const qty = Math.min(x.qty, -l.qty);
        x.qty -= qty;
        lots.set(key(w, l.sku), list.filter((y) => y.qty > 0));
        push({ day, minute, folio, type: "AJS", concept, sku: l.sku, warehouse: w, qty, lot: x.lot, expiry: x.expiry, cost: x.cost, user, note, captured });
      } else {
        let balance = total(w, l.sku);
        for (const p of take(w, l.sku, -l.qty, -1e9)) {
          balance -= p.qty;
          push({ day, minute, folio, type: "AJS", concept, sku: l.sku, warehouse: w, qty: p.qty, lot: p.lot, expiry: p.expiry, cost: p.cost, user, note, balance, captured });
        }
      }
    }
  }

  function count(day: number, minute: number, w: WarehouseKey, lines: QtyLine[], user: string, captured?: boolean) {
    const folio = nextFolio("CF", w, 4);
    const adjustments: AdjustLine[] = [];
    let value = 0;
    for (const l of lines) {
      const diff = l.qty - total(w, l.sku);
      if (diff) {
        adjustments.push({ sku: l.sku, qty: diff });
        value += Math.abs(diff) * ITEM_BY_SKU[l.sku].cost;
      }
    }
    if (adjustments.length) adjust(day, minute, w, adjustments, "Conteo físico", user, "", captured, folio);
    counts.push({ folio, warehouse: w, day, minute, user, counted: lines.length, differences: adjustments.length, value, captured });
  }

  function order(day: number, minute: number, supplier: SupplierKey, lines: { sku: string; qty: number; cost?: number }[], user: string, captured?: boolean): PurchaseOrder {
    const o: PurchaseOrder = {
      folio: "OC-2026-" + pad(++counters.OC, 4),
      day,
      minute,
      supplier,
      etaDay: day + SUPPLIER_BY_KEY[supplier].leadTime,
      lines: lines.map((l) => ({ sku: l.sku, qty: l.qty, cost: l.cost ?? ITEM_BY_SKU[l.sku].cost })),
      status: "T",
      user,
      captured,
    };
    purchaseOrders.push(o);
    return o;
  }

  function receiveOrder(day: number, minute: number, o: PurchaseOrder, orderLots: { lot: string; expiry: number }[], user: string, captured?: boolean) {
    o.status = "R";
    o.receivedDay = day;
    enterPurchase(
      day,
      minute,
      o.lines.map((l, i) => ({ sku: l.sku, qty: l.qty, cost: l.cost, lot: orderLots[i].lot, expiry: orderLots[i].expiry })),
      o.supplier,
      o.folio,
      user,
      captured,
    );
  }

  // --- inventario inicial (lunes 14 sep 2026) ---
  for (const w of WAREHOUSES) {
    const folio = "II-" + pad(++counters.II, 4);
    for (const item of ITEMS) {
      const network = UNITS.reduce((t, u) => t + expectedDailyUse(u, item), 0);
      const qty = w.kind === "central" ? Math.round(network * rnd(24, 34)) : Math.round(expectedDailyUse(w, item) * rnd(9, 16));
      if (qty <= 0) continue;
      const oldQty = Math.round(qty * 0.35);
      const newQty = qty - oldQty;
      const oldExpiry = item.shelfLifeMonths <= 18 ? randInt(40, 150) : randInt(150, 520);
      const newExpiry = Math.max(oldExpiry + 60, Math.round(item.shelfLifeMonths * 30 * rnd(0.55, 0.85)));
      const batches: [number, number, number][] = [
        [oldQty, oldExpiry, randInt(150, 300)],
        [newQty, newExpiry, randInt(20, 90)],
      ];
      for (const [batchQty, expiry, daysBack] of batches) {
        if (batchQty <= 0) continue;
        const lot = lotPrefix(-daysBack) + pad(randInt(1000, 9999), 4);
        const cost = +(item.cost * rnd(0.96, 1.03)).toFixed(2);
        put(w.key, item.sku, lot, expiry, batchQty, cost);
        push({ day: 0, minute: 420, folio, type: "INI", concept: "Inventario inicial", sku: item.sku, warehouse: w.key, qty: batchQty, lot, expiry, cost, user: w.manager });
      }
    }
  }
  // lotes con sobreinventario: compras locales de más que terminan por caducar
  const overstock: [WarehouseKey, string, number, number][] = [
    ["PTE", "DES-003", 14, 86],
    ["SUR", "LAB-002", 30, 107],
    ["ORI", "LAB-003", 16, 112],
    ["CEN", "DES-004", 60, 131],
  ];
  for (const [w, sku, qty, expiry] of overstock) {
    const lot = lotPrefix(-randInt(200, 320)) + pad(randInt(1000, 9999), 4);
    const cost = ITEM_BY_SKU[sku].cost;
    put(w, sku, lot, expiry, qty, cost);
    push({ day: 0, minute: 420, folio: "II-" + pad(WAREHOUSES.findIndex((s) => s.key === w) + 1, 4), type: "INI", concept: "Inventario inicial", sku, warehouse: w, qty, lot, expiry, cost, user: WAREHOUSE_BY_KEY[w].manager });
  }

  // --- simulación día por día ---
  const central = WAREHOUSE_BY_KEY.CEN;
  /** Consumo acumulado pendiente de entregar, por `unidad|área|clave`. */
  const backlog = new Map<string, number>();
  for (const u of UNITS)
    for (const a of u.areas)
      for (const item of ITEMS) {
        const weight = item.weights[a];
        if (weight) backlog.set(u.key + "|" + a + "|" + item.sku, item.rate * u.factor * weight * averageDayFactor(a) * rnd(0, 2.5));
      }

  for (let d = 0; d <= TODAY; d++) {
    const w = weekday(d);

    // llegan las compras
    for (const o of purchaseOrders)
      if (o.status === "T" && o.arrivalDay === d) {
        const minute = randMinute(10, 13);
        const orderLots = o.lines.map((l) => {
          const lot = newLot(d);
          const months = ITEM_BY_SKU[l.sku].shelfLifeMonths;
          const expiry = months <= 24 && d >= 55 && R() < 0.45 ? d + randInt(55, 100) : d + Math.round(months * 30 * rnd(0.75, 0.95));
          return { lot, expiry };
        });
        receiveOrder(d, minute, o, orderLots, central.manager);
      }

    // llegan los envíos a las unidades
    for (const e of shipments)
      if (e.status === "T" && e.arrivalDay === d) {
        const minute = randMinute(8, 10);
        const received = e.lines.map((l) => ({ sku: l.sku, qty: l.qty > 3 && R() < 0.025 ? l.qty - randInt(1, 2) : l.qty }));
        receiveShipment(d, minute, e, received, WAREHOUSE_BY_KEY[e.dest].manager);
      }

    if (w === 1) {
      // bajas de lotes vencidos
      for (const a of WAREHOUSES)
        for (const item of ITEMS) {
          const expired = lotsOf(a.key, item.sku).filter((l) => l.expiry < d);
          if (expired.length)
            adjust(d, randMinute(8, 9), a.key, expired.map((l) => ({ sku: item.sku, qty: -l.qty, lot: l.lot })), "Baja por caducidad", a.manager);
        }
      // compras de la red, por proveedor
      const bySupplier = new Map<SupplierKey, { sku: string; qty: number; cost: number }[]>();
      for (const item of ITEMS) {
        const use = networkDailyUse(item.sku, d);
        const position = WAREHOUSES.reduce((t, a) => t + usable(a.key, item.sku, d), 0) + inTransit(item.sku) + onOrder(item.sku);
        const leadTime = SUPPLIER_BY_KEY[item.supplier].leadTime;
        const reorderPoint = Math.ceil(use * (leadTime + safetyDays));
        const max = reorderPoint + Math.ceil(use * 21);
        if (use > 0 && position <= reorderPoint) {
          let list = bySupplier.get(item.supplier);
          if (!list) {
            list = [];
            bySupplier.set(item.supplier, list);
          }
          list.push({ sku: item.sku, qty: Math.ceil((max - position) / item.pack) * item.pack, cost: +(item.cost * rnd(0.97, 1.04)).toFixed(2) });
        }
      }
      const minute = randMinute(11, 13);
      for (const [supplier, lines] of bySupplier) {
        const o = order(d, minute, supplier, lines, PURCHASING_USER);
        o.arrivalDay = o.etaDay + randInt(-1, 2);
        if (supplier === "P03" && d >= 49 && d < 56) o.arrivalDay += 7;
      }
    }

    // el central surte las requisiciones de días anteriores (lunes a sábado)
    if (w !== 0)
      for (const r of requisitions)
        if (r.status === "P" && r.day < d)
          supply(d, randMinute(9, 12), r, r.lines.map((l) => ({ sku: l.sku, qty: l.qty })), central.manager);

    // consumo de las áreas
    for (const u of UNITS)
      for (const a of u.areas) {
        const f = AREA_BY_KEY[a].dayFactor[w];
        if (!f) continue;
        for (const item of ITEMS) {
          const weight = item.weights[a];
          if (!weight) continue;
          const season = item.seasonal ? 1 + 0.9 * Math.max(0, (d - 45) / 44) : 1;
          const k = u.key + "|" + a + "|" + item.sku;
          backlog.set(k, (backlog.get(k) || 0) + item.rate * u.factor * weight * f * season * rnd(0.55, 1.45));
        }
      }

    // vales de entrega a las áreas
    for (const u of UNITS)
      for (const a of u.areas) {
        if (!AREA_BY_KEY[a].voucherDays.includes(w)) continue;
        const lines: QtyLine[] = [];
        for (const item of ITEMS) {
          const k = u.key + "|" + a + "|" + item.sku;
          const x = backlog.get(k) || 0;
          if (x >= 1) {
            const qty = Math.floor(x);
            backlog.set(k, x - qty);
            lines.push({ sku: item.sku, qty });
          }
        }
        if (lines.length) deliver(d, randMinute(8, 18), u.key, a, lines, u.manager);
      }

    // requisiciones de las unidades al central
    for (const u of UNITS) {
      if (!u.requestDays.includes(w)) continue;
      const lines: QtyLine[] = [];
      for (const item of ITEMS) {
        const use = dailyUse(u.key, item.sku, d + 1);
        if (use <= 0) continue;
        const position = usable(u.key, item.sku, d) + inTransit(item.sku, u.key) + requested(item.sku, u.key);
        const reorderPoint = Math.ceil(use * 4);
        const max = Math.ceil(use * 12);
        if (position <= reorderPoint && max - position >= 1) lines.push({ sku: item.sku, qty: max - position });
      }
      if (lines.length) request(d, randMinute(15, 18), u.key, lines, u.manager);
    }

    // conteo físico a fin de mes
    if (isoDate(d + 1).slice(8) === "01")
      for (const a of WAREHOUSES) {
        const lines: QtyLine[] = [];
        for (let j = 0; j < 5; j++) {
          const item = ITEMS[randInt(0, ITEMS.length - 1)];
          const t = total(a.key, item.sku);
          if (t < 4 || lines.some((l) => l.sku === item.sku)) continue;
          lines.push({ sku: item.sku, qty: t + (j < 3 ? [-3, -2, -1, -1, -1, 1, 2][randInt(0, 6)] : 0) });
        }
        if (lines.length) count(d, randMinute(18, 20), a.key, lines, a.manager);
      }
  }
  const simulatedCount = movements.length;

  // --- operaciones capturadas en la demo ---
  for (const op of ops) {
    try {
      const d = TODAY;
      const minute = op.minute ?? 600;
      const captured = true;
      switch (op.kind) {
        case "REQ":
          if (!op.lines.length) throw new OperationRejected();
          request(d, minute, op.warehouse, op.lines, op.user, op.note, captured);
          break;
        case "SURT": {
          const r = requisitions.find((x) => x.folio === op.requisition && x.status === "P");
          if (!r) throw new OperationRejected();
          for (const l of op.lines) if (l.qty > usable("CEN", l.sku, d)) throw new OperationRejected();
          supply(d, minute, r, op.lines, op.user, captured);
          break;
        }
        case "RCU": {
          const e = shipments.find((x) => x.folio === op.shipment && x.status === "T");
          if (!e) throw new OperationRejected();
          receiveShipment(d, minute, e, op.lines, op.user, captured);
          break;
        }
        case "SAL":
          for (const l of op.lines) if (usable(op.warehouse, l.sku, d) < l.qty) throw new OperationRejected();
          deliver(d, minute, op.warehouse, op.area, op.lines, op.user, op.note, captured);
          break;
        case "CONTEO":
          count(d, minute, op.warehouse, op.lines, op.user, captured);
          break;
        case "BAJA":
          if (!lotsOf(op.warehouse, op.sku).some((l) => l.lot === op.lot)) throw new OperationRejected();
          adjust(d, minute, op.warehouse, [{ sku: op.sku, qty: -1e9, lot: op.lot }], "Baja por caducidad", op.user, "", captured);
          break;
        case "OC":
          order(d, minute, op.supplier, op.lines, op.user, captured);
          break;
        case "REC": {
          const o = purchaseOrders.find((x) => x.folio === op.purchaseOrder && x.status === "T");
          if (!o) throw new OperationRejected();
          receiveOrder(d, minute, o, op.lots, op.user, captured);
          break;
        }
      }
    } catch {
      // Igual que el motor original: cualquier operación que falle se descarta.
      rejected.push(op);
    }
  }

  return {
    movements,
    lots,
    purchaseOrders,
    requisitions,
    shipments,
    counts,
    shortages,
    rejected,
    simulatedCount,
    total,
    usable,
    dailyUse,
    networkDailyUse,
    onOrder,
    inTransit,
    requested,
    lotsOf,
  };
}
