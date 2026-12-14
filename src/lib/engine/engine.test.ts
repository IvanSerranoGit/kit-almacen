import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  ITEMS,
  ITEM_BY_SKU,
  SUPPLIER_BY_KEY,
  TODAY,
  WAREHOUSES,
  EXPORT_SHEETS,
  build,
  buildExport,
  countTxt,
  calc,
  isoDate,
  stockKey,
  type Operation,
} from "./index";

// Escenario de `docs/01-producto.md §9`: 12 dic 2026, semilla 7, sin capturas.
describe("escenario esperado al 12 de diciembre de 2026", () => {
  const S = build();
  const C = calc(S);

  it("el día de trabajo es el sábado 12 de diciembre de 2026", () => {
    expect(isoDate(TODAY)).toBe("2026-12-12");
  });

  it("la única requisición pendiente es RQ-PTE-0026", () => {
    const pending = S.requisitions.filter((r) => r.status === "P");
    expect(pending.map((r) => r.folio)).toEqual(["RQ-PTE-0026"]);
    expect(pending[0].warehouse).toBe("PTE");
  });

  it("hay dos envíos en tránsito: EN-00110 a Norte y EN-00111 a Sur", () => {
    const transit = S.shipments.filter((e) => e.status === "T");
    expect(transit.map((e) => [e.folio, e.dest])).toEqual([
      ["EN-00110", "NTE"],
      ["EN-00111", "SUR"],
    ]);
  });

  it("Oriente tiene 9 insumos por pedir y Norte 1", () => {
    expect(C.requestSuggestions.ORI).toHaveLength(9);
    expect(C.requestSuggestions.NTE).toHaveLength(1);
  });

  it("hay 9 compras sugeridas en el central", () => {
    expect(C.purchaseSuggestions).toHaveLength(9);
  });

  it("el nivel de servicio de 30 días es 97 %", () => {
    expect(Math.round(C.kpi.serviceLevel * 100)).toBe(97);
  });

  it("existe un lote vencido de Clorhexidina 2 % en Poniente", () => {
    const expired = C.lots.filter((l) => l.daysLeft < 0);
    expect(expired.some((l) => l.warehouse === "PTE" && l.sku === "DES-003")).toBe(true);
    expect(ITEM_BY_SKU["DES-003"].name).toContain("Clorhexidina 2 %");
  });

  it("la orden con más retraso es OC-2026-0021 (Andrómeda), 6 días tarde en noviembre", () => {
    const received = S.purchaseOrders.filter((o) => o.receivedDay != null);
    const latest = received.reduce((a, b) => (b.receivedDay! - b.etaDay > a.receivedDay! - a.etaDay ? b : a));
    expect(latest.folio).toBe("OC-2026-0021");
    expect(SUPPLIER_BY_KEY[latest.supplier].name).toContain("Andrómeda");
    expect(latest.receivedDay! - latest.etaDay).toBe(6);
    expect(isoDate(latest.receivedDay!).slice(0, 7)).toBe("2026-11");
  });

  it("no rechaza nada y el kardex cuadra con los lotes", () => {
    expect(S.rejected).toHaveLength(0);
    const sign = { INI: 1, ENT: 1, RCU: 1, AJE: 1, ENV: -1, SAL: -1, AJS: -1, DIF: 0 } as const;
    for (const w of WAREHOUSES)
      for (const item of ITEMS) {
        const fromMovements = S.movements
          .filter((m) => m.warehouse === w.key && m.sku === item.sku)
          .reduce((t, m) => t + sign[m.type] * m.qty, 0);
        expect(fromMovements).toBe(S.total(w.key, item.sku));
      }
  });
});

// --- Paridad con el motor original (`referencia/engine.js`) ---
/* eslint-disable @typescript-eslint/no-explicit-any -- el motor de referencia es JavaScript sin tipos */
const reference = createRequire(import.meta.url)("../../../referencia/engine.js") as {
  build(ops?: any[]): any;
  calc(S: any): any;
};

const movementKeys = (m: any) => ({
  id: m.id, d: m.d, h: m.h, folio: m.folio, t: m.t, con: m.con, sku: m.sku, alm: m.alm, q: m.q,
  lote: m.lote, cad: m.cad, c: m.c, so: m.so, usr: m.usr, area: m.area, dst: m.dst, ref: m.ref,
  prov: m.prov, oc: m.oc, nota: m.nota, u: m.u,
});

function normalize(S: ReturnType<typeof build>, C: ReturnType<typeof calc>) {
  return {
    movs: S.movements.map((m) => ({
      id: m.id, d: m.day, h: m.minute, folio: m.folio, t: m.type, con: m.concept, sku: m.sku, alm: m.warehouse, q: m.qty,
      lote: m.lot, cad: m.expiry, c: m.cost, so: m.balance, usr: m.user, area: m.area, dst: m.dest, ref: m.ref,
      prov: m.supplier, oc: m.purchaseOrder, nota: m.note, u: m.captured,
    })),
    lots: [...S.lots.entries()].map(([k, list]) => [k, list.map((l) => [l.lot, l.expiry, l.qty, l.cost])]),
    reqs: S.requisitions.map((r) => [r.folio, r.warehouse, r.day, r.minute, r.status, r.shipment, r.suppliedDay, r.suppliedMinute, r.lines.map((l) => [l.sku, l.qty, l.supplied])]),
    envs: S.shipments.map((e) => [e.folio, e.requisition, e.dest, e.day, e.minute, e.status, e.arrivalDay, e.receivedDay, e.receivedMinute, e.receiptFolio, e.lines.map((l) => [l.sku, l.qty, l.received, l.lots.map((p) => [p.lot, p.expiry, p.qty, p.cost])])]),
    ocs: S.purchaseOrders.map((o) => [o.folio, o.day, o.minute, o.supplier, o.etaDay, o.arrivalDay, o.status, o.receivedDay, o.lines.map((l) => [l.sku, l.qty, l.cost])]),
    conts: S.counts.map((c) => [c.folio, c.warehouse, c.day, c.minute, c.counted, c.differences, c.value]),
    falt: S.shortages.map((f) => [f.day, f.warehouse, f.area, f.sku, f.qty]),
    bad: S.rejected.length,
    simN: S.simulatedCount,
    sug: C.purchaseSuggestions.map((r) => [r.sku, r.dailyUse, r.position, r.onOrder, r.reorderPoint, r.max, r.suggestedQty, r.amount, r.coverDays]),
    prox: C.upcomingPurchases.map((r) => [r.sku, r.daysToReorder, r.position, r.reorderPoint]),
    pide: Object.entries(C.requestSuggestions).map(([k, list]) => [k, list!.map((l) => [l.sku, l.usable, l.pending, l.dailyUse, l.reorderPoint, l.max, l.qty])]),
    st: WAREHOUSES.flatMap((w) => ITEMS.map((i) => { const r = C.stock[stockKey(w.key, i.sku)]; return [r.warehouse, r.sku, r.total, r.usable, r.dailyUse, r.coverDays, r.reorderPoint, r.max, r.pending, r.value, r.status]; })),
    lotRows: C.lots.map((l) => [l.warehouse, l.sku, l.lot, l.expiry, l.daysLeft, l.qty, l.value]),
    kpi: [C.kpi.inventoryValue, C.kpi.suggestedAmount, C.kpi.serviceLevel],
    week: C.deliveredValue(TODAY - 6, TODAY),
  };
}

function normalizeReference(S: any, C: any) {
  return {
    movs: S.movs.map(movementKeys),
    lots: [...S.lots.entries()].map(([k, list]: [string, any[]]) => [k, list.map((l) => [l.lote, l.cad, l.q, l.c])]),
    reqs: S.reqs.map((r: any) => [r.folio, r.alm, r.d, r.h, r.st, r.env, r.sd, r.sh, r.lines.map((l: any) => [l.sku, l.q, l.s])]),
    envs: S.envs.map((e: any) => [e.folio, e.req, e.dst, e.d, e.h, e.st, e.ar, e.rd, e.rh, e.rf, e.lines.map((l: any) => [l.sku, l.q, l.r, l.lots.map((p: any) => [p.lote, p.cad, p.q, p.c])])]),
    ocs: S.ocs.map((o: any) => [o.folio, o.d, o.h, o.prov, o.eta, o.ar, o.st, o.rd, o.lines.map((l: any) => [l.sku, l.q, l.c])]),
    conts: S.conts.map((c: any) => [c.folio, c.alm, c.d, c.h, c.n, c.dif, c.val]),
    falt: S.falt.map((f: any) => [f.d, f.alm, f.area, f.sku, f.q]),
    bad: S.bad.length,
    simN: S.simN,
    sug: C.sug.map((r: any) => [r.sku, r.c, r.pos, r.tr, r.PR, r.MX, r.q, r.imp, r.dias]),
    prox: C.prox.map((r: any) => [r.sku, r.en, r.pos, r.PR]),
    pide: Object.entries(C.pide).map(([k, list]: [string, any]) => [k, list.map((l: any) => [l.sku, l.us, l.pend, l.c, l.PR, l.MX, l.q])]),
    st: WAREHOUSES.flatMap((w) => ITEMS.map((i) => { const r = C.st[w.key + "|" + i.sku]; return [r.alm, r.sku, r.st, r.us, r.c, r.cov, r.PR, r.MX, r.pend, r.val, r.e]; })),
    lotRows: C.lots.map((l: any) => [l.alm, l.sku, l.lote, l.cad, l.dias, l.q, l.val]),
    kpi: [C.kpi.val, C.kpi.sug, C.kpi.serv],
    week: C.sumW(TODAY - 6, TODAY),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Convierte una operación tipada al formato del motor original. */
function toReferenceOp(op: Operation) {
  const lines = (list: { sku: string; qty: number; cost?: number }[]) => list.map((l) => ({ sku: l.sku, q: l.qty, ...(l.cost != null ? { c: l.cost } : {}) }));
  const base = { o: op.kind, h: op.minute, usr: op.user };
  switch (op.kind) {
    case "REQ": return { ...base, alm: op.warehouse, lines: lines(op.lines), nota: op.note };
    case "SURT": return { ...base, req: op.requisition, lines: lines(op.lines) };
    case "RCU": return { ...base, env: op.shipment, lines: lines(op.lines) };
    case "SAL": return { ...base, alm: op.warehouse, area: op.area, lines: lines(op.lines), nota: op.note };
    case "CONTEO": return { ...base, alm: op.warehouse, lines: lines(op.lines) };
    case "BAJA": return { ...base, alm: op.warehouse, sku: op.sku, lote: op.lot };
    case "OC": return { ...base, prov: op.supplier, lines: lines(op.lines) };
    case "REC": return { ...base, oc: op.purchaseOrder, lots: op.lots.map((l) => ({ lote: l.lot, cad: l.expiry })) };
  }
}

describe("paridad con el motor original", () => {
  it("la simulación sin capturas da exactamente los mismos resultados", () => {
    const S = build();
    const refS = reference.build();
    expect(normalize(S, calc(S))).toEqual(normalizeReference(refS, reference.calc(refS)));
  });

  it("las 8 operaciones capturadas dan los mismos resultados, incluido un rechazo", () => {
    const base = build();
    const baseCalc = calc(base);
    const pending = base.requisitions.find((r) => r.status === "P")!;
    const shipment = base.shipments.find((e) => e.status === "T")!;
    const expired = baseCalc.lots.find((l) => l.daysLeft < 0)!;
    const openOrder = base.purchaseOrders.find((o) => o.status === "T")!;
    const suggestion = baseCalc.purchaseSuggestions[0];
    const ops: Operation[] = [
      { kind: "REQ", warehouse: "ORI", user: "Miguel Ortiz", minute: 601, note: "Urgente", lines: baseCalc.requestSuggestions.ORI!.map((l) => ({ sku: l.sku, qty: l.qty })) },
      { kind: "SURT", requisition: pending.folio, user: "Laura Méndez", minute: 615, lines: pending.lines.map((l) => ({ sku: l.sku, qty: Math.min(l.qty, base.usable("CEN", l.sku, TODAY)) })) },
      { kind: "RCU", shipment: shipment.folio, user: "Jorge Ramírez", minute: 630, lines: shipment.lines.map((l, i) => ({ sku: l.sku, qty: i === 0 ? l.qty - 1 : l.qty })) },
      { kind: "SAL", warehouse: "NTE", area: "QX", user: "Jorge Ramírez", minute: 645, note: "Recibe: Dra. Ruiz", lines: [{ sku: "INY-001", qty: 5 }, { sku: "EPP-001", qty: 1 }] },
      { kind: "SAL", warehouse: "NTE", area: "URG", user: "Jorge Ramírez", minute: 646, lines: [{ sku: "INY-001", qty: 1e6 }] },
      { kind: "CONTEO", warehouse: "PTE", user: "Sofía Navarro", minute: 660, lines: [{ sku: "CUR-001", qty: base.total("PTE", "CUR-001") - 2 }, { sku: "CUR-002", qty: base.total("PTE", "CUR-002") + 3 }, { sku: "CUR-003", qty: base.total("PTE", "CUR-003") }] },
      { kind: "BAJA", warehouse: expired.warehouse, sku: expired.sku, lot: expired.lot, user: "Sofía Navarro", minute: 670 },
      { kind: "OC", supplier: suggestion.supplier, user: "Rosa Gálvez", minute: 680, lines: [{ sku: suggestion.sku, qty: suggestion.suggestedQty }] },
      { kind: "REC", purchaseOrder: openOrder.folio, user: "Laura Méndez", minute: 690, lots: openOrder.lines.map((l, i) => ({ lot: "L2612-" + (1000 + i), expiry: TODAY + Math.round(ITEM_BY_SKU[l.sku].shelfLifeMonths * 30 * 0.85) })) },
    ];
    const S = build(ops);
    const refS = reference.build(ops.map(toReferenceOp));
    expect(S.rejected).toHaveLength(1);
    expect(S.movements.length).toBeGreaterThan(S.simulatedCount);
    expect(normalize(S, calc(S))).toEqual(normalizeReference(refS, reference.calc(refS)));
  });

  it("la simulación completa corre en menos de medio segundo", () => {
    const start = performance.now();
    calc(build());
    expect(performance.now() - start).toBeLessThan(500);
  });
});

// Fase 4: lo que captura el central mueve el inventario exactamente en lo capturado.
describe("capturas del Almacén Central", () => {
  const base = build();
  const centralTotal = (C: ReturnType<typeof calc>, sku: string) => C.stock[stockKey("CEN", sku)].total;

  it("surtir saca del central lo surtido y deja el envío en tránsito", () => {
    const r = base.requisitions.find((x) => x.status === "P")!;
    const lines = r.lines.map((l) => ({ sku: l.sku, qty: Math.min(l.qty, base.usable("CEN", l.sku, TODAY)) })).filter((l) => l.qty > 0);
    const before = calc(base);
    const S = build([{ kind: "SURT", requisition: r.folio, lines, user: "Prueba", minute: 600, group: 1 }]);
    const after = calc(S);

    expect(S.rejected).toHaveLength(0);
    for (const l of lines) expect(centralTotal(after, l.sku)).toBe(centralTotal(before, l.sku) - l.qty);
    const supplied = S.requisitions.find((x) => x.folio === r.folio)!;
    expect(supplied.status).toBe(lines.length === r.lines.length && r.lines.every((l, i) => lines[i].qty >= l.qty) ? "S" : "X");
    const shipment = S.shipments.find((e) => e.folio === supplied.shipment)!;
    expect(shipment.status).toBe("T");
    expect(shipment.dest).toBe(r.warehouse);
    expect(shipment.lines.reduce((t, l) => t + l.qty, 0)).toBe(lines.reduce((t, l) => t + l.qty, 0));
  });

  it("generar órdenes quita las compras sugeridas y recibirlas suma al central", () => {
    const before = calc(base);
    const bySupplier = new Map<string, { sku: string; qty: number }[]>();
    for (const s of before.purchaseSuggestions) bySupplier.set(s.supplier, [...(bySupplier.get(s.supplier) ?? []), { sku: s.sku, qty: s.suggestedQty }]);
    const orders: Operation[] = [...bySupplier].map(([supplier, lines]) => ({
      kind: "OC",
      supplier: supplier as keyof typeof SUPPLIER_BY_KEY,
      lines,
      user: "Prueba",
      minute: 600,
      group: 1,
    }));
    const ordered = build(orders);
    expect(ordered.rejected).toHaveLength(0);
    expect(calc(ordered).purchaseSuggestions).toHaveLength(0);
    expect(ordered.purchaseOrders.filter((o) => o.captured)).toHaveLength(bySupplier.size);

    const arriving = base.purchaseOrders.find((o) => o.status === "T" && o.etaDay === TODAY)!;
    const received = build([
      { kind: "REC", purchaseOrder: arriving.folio, lots: arriving.lines.map((_, i) => ({ lot: `L-PRUEBA-${i}`, expiry: TODAY + 300 })), user: "Prueba", minute: 600, group: 1 },
    ]);
    const after = calc(received);
    expect(received.rejected).toHaveLength(0);
    expect(received.purchaseOrders.find((o) => o.folio === arriving.folio)!.status).toBe("R");
    for (const l of arriving.lines) expect(centralTotal(after, l.sku)).toBe(centralTotal(before, l.sku) + l.qty);
  });
});

// Fase 5: exportación a ALPHA.
describe("exportación a ALPHA", () => {
  const S = build();
  const C = calc(S);

  it("arma las 14 hojas en orden, con las columnas de la demo original", () => {
    const { sheets, movementCount } = buildExport(S, C);
    expect(sheets.map((s) => s.name)).toEqual(EXPORT_SHEETS.map(([name]) => name));
    expect(sheets).toHaveLength(14);
    expect(movementCount).toBe(S.movements.length);
    expect(sheets[0].columns.slice(0, 5)).toEqual(["id", "fecha", "hora", "folio", "tipo_mov"]);
    expect(sheets[0].columns).toHaveLength(24);
    // Cada renglón trae exactamente las columnas de su hoja.
    for (const sheet of sheets) for (const row of sheet.rows.slice(0, 5)) expect(Object.keys(row)).toEqual(sheet.columns);
    for (const catalog of ["Catalogo", "Almacenes", "Areas", "Proveedores"]) expect(sheets.find((s) => s.name === catalog)!.rows.every((r) => r.clave_alpha === "")).toBe(true);
  });

  it("filtra los movimientos por fechas y por capturados", () => {
    expect(buildExport(S, C, { fromDay: TODAY, toDay: TODAY }).movementCount).toBe(S.movements.filter((m) => m.day === TODAY).length);
    expect(buildExport(S, C, { capturedOnly: true }).movementCount).toBe(0);
  });

  it("escribe un Excel con fechas reales", async () => {
    const XLSX = await import("xlsx");
    const { sheets } = buildExport(S, C, { fromDay: TODAY, toDay: TODAY });
    const book = XLSX.utils.book_new();
    for (const sheet of sheets) XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(sheet.rows, { header: sheet.columns, cellDates: true, dateNF: "yyyy-mm-dd" }), sheet.name);
    const read = XLSX.read(XLSX.write(book, { bookType: "xlsx", type: "buffer", compression: true }), { cellDates: true });
    expect(read.SheetNames).toHaveLength(14);
    const cell = read.Sheets.Movimientos.B2;
    expect(cell.t).toBe("d");
    expect((cell.v as Date).getFullYear()).toBe(2026);
    expect((cell.v as Date).getMonth()).toBe(11);
  });

  it("el TXT de conteo lleva clave, tabulador, cantidad y fin de línea CRLF", () => {
    const text = countTxt(S, "CEN");
    const lines = text.split("\r\n");
    expect(text.endsWith("\r\n")).toBe(true);
    expect(lines.at(-1)).toBe("");
    for (const line of lines.slice(0, -1)) expect(line).toMatch(/^[A-Z0-9-]+\t\d+$/);
    expect(lines.length - 1).toBe(ITEMS.filter((it) => S.total("CEN", it.sku) > 0).length);
  });
});
