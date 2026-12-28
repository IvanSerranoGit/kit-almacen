import { describe, expect, it } from "vitest";
import {
  BRANCHES,
  CEDIS,
  DEFAULT_CONFIG,
  FAMILIES,
  ITEMS,
  ITEM_BY_REF,
  SITES,
  TODAY,
  WORK_DATE,
  build,
  calc,
  isoDate,
  type Movement,
  type Operation,
  type SimState,
} from "./index";

const S = build();
const C = calc(S);

const SIGN: Record<Movement["type"], 1 | -1> = { INI: 1, ENT: 1, REC: 1, AJE: 1, TRS: -1, REM: -1, SAL: -1, AJS: -1, BAJ: -1 };

/** Las piezas de cada lote según el kardex deben ser las que hay en existencia. */
function expectKardexMatchesStock(state: SimState) {
  const fromMovements = new Map<string, number>();
  for (const m of state.movements) {
    const k = `${m.warehouse}|${m.ref}|${m.lot}`;
    const qty = (fromMovements.get(k) ?? 0) + SIGN[m.type] * m.qty;
    expect(qty).toBeGreaterThanOrEqual(0);
    fromMovements.set(k, qty);
  }
  const fromStock = new Map<string, number>();
  for (const [k, list] of state.stock) for (const l of list) fromStock.set(`${k}|${l.lot}`, l.qty);
  for (const [k, qty] of fromMovements) expect(fromStock.get(k) ?? 0, k).toBe(qty);
  for (const [k, qty] of fromStock) expect(fromMovements.get(k), k).toBe(qty);
}

/** Lo que el documento de DIART pide ver en la fecha de trabajo. */
function expectScenario(state: SimState) {
  const c = calc(state);
  expect(state.requirements.filter((r) => r.status === "registered")).toHaveLength(2);
  expect(state.requirements.filter((r) => r.status === "authorized")).toHaveLength(1);
  expect(state.transfers.filter((t) => t.status === "transit")).toHaveLength(2);
  expect(state.differences.filter((d) => d.status === "open")).toHaveLength(1);
  expect(state.issues.filter((i) => i.status === "pending")).toHaveLength(1);
  expect(c.lots.filter((l) => l.daysLeft >= 0 && l.daysLeft <= 30)).toHaveLength(6);
  expect(c.lots.filter((l) => l.daysLeft < 0)).toHaveLength(1);
  const pending = state.adjustments.filter((a) => a.status === "pending");
  expect(pending).toHaveLength(1);
  expect(pending[0].kind).toBe("count");
  expect(state.initialLoads.find((l) => l.site === CEDIS)?.status).toBe("authorized");
}

describe("datos maestros de DIART", () => {
  it("la red tiene CEDIS y 7 sedes, con un almacén cada una", () => {
    expect(SITES.map((s) => s.name)).toEqual(["CEDIS DIART", "León", "Texcoco", "Tlaxcala", "Pachuca", "Azura Satélite", "Azaura Durango", "Marina"]);
    expect(SITES.every((s) => s.warehouses.length === 1)).toBe(true);
  });

  it("por ahora 4 sedes reciben por transferencia y 3 por remisión", () => {
    const names = (flow: string) => BRANCHES.filter((s) => DEFAULT_CONFIG.sites[s.key].flow === flow).map((s) => s.shortName);
    expect(names("transfer")).toEqual(["León", "Tlaxcala", "Pachuca", "Durango"]);
    expect(names("remission")).toEqual(["Texcoco", "Satélite", "Marina"]);
    expect(DEFAULT_CONFIG.sites.CED.flow).toBeNull();
  });

  it("el catálogo simulado tiene 420 referencias únicas en 5 familias", () => {
    expect(ITEMS).toHaveLength(420);
    expect(new Set(ITEMS.map((i) => i.ref)).size).toBe(420);
    expect(new Set(ITEMS.map((i) => i.description)).size).toBe(420);
    expect(FAMILIES.map((f) => [f.name, ITEMS.filter((i) => i.family === f.key).length])).toEqual([
      ["Catéteres", 90],
      ["Balones", 110],
      ["Stents", 120],
      ["Guías", 60],
      ["Introductores", 40],
    ]);
  });

  it("cada artículo trae sus campos mínimos y un costo de ejemplo dentro del rango de su familia", () => {
    for (const item of ITEMS) {
      const [low, high] = FAMILIES.find((f) => f.key === item.family)!.cost;
      expect(item.ref && item.description && item.supplier).toBeTruthy();
      expect(item.unit).toBe("Pieza");
      expect(item.cost).toBeGreaterThanOrEqual(low);
      expect(item.cost).toBeLessThanOrEqual(high);
    }
  });

  it("los ejemplos del documento existen en el catálogo", () => {
    const descriptions = new Set(ITEMS.map((i) => i.description));
    for (const example of ["Catéter diagnóstico JR4 6 Fr 100 cm", "Catéter guía EBU 3.5 6 Fr", "Balón semidistensible 2.5 × 15 mm", "Balón no distensible 3.0 × 12 mm", "Stent liberador de fármaco 3.0 × 18 mm", "Introductor radial 6 Fr 10 cm"])
      expect(descriptions.has(example), example).toBe(true);
  });
});

describe("escenario esperado en la fecha de trabajo", () => {
  it("la fecha de trabajo es el día 91: 13 semanas de historia", () => {
    expect(isoDate(TODAY)).toBe(WORK_DATE);
    expect(Math.max(...S.movements.map((m) => m.day))).toBe(TODAY);
    expect(Math.min(...S.movements.map((m) => m.day))).toBe(0);
  });

  it("hay 2 requerimientos por autorizar, 1 por surtir, 2 transferencias en tránsito, 1 diferencia, 1 remisión pendiente, 6 lotes por vencer, 1 vencido y 1 conteo por autorizar", () => {
    expectScenario(S);
  });

  it("el escenario no depende de la fecha de trabajo ni de la semilla", () => {
    expectScenario(build([], { workDate: "2027-01-13" }));
    expectScenario(build([], { workDate: "2027-02-06" }));
    expectScenario(build([], { seed: 11 }));
  });

  it("los pendientes están donde los usa el recorrido", () => {
    expect(S.requirements.filter((r) => r.status === "registered").map((r) => r.site).sort()).toEqual(["DUR", "TLA"]);
    expect(S.requirements.find((r) => r.status === "authorized")?.site).toBe("PAC");
    expect(S.transfers.filter((t) => t.status === "transit").map((t) => t.dest).sort()).toEqual(["LEO", "MAR"]);
    expect(S.differences.find((d) => d.status === "open")?.site).toBe("DUR");
    expect(S.issues.find((i) => i.status === "pending")?.site).toBe("SAT");
    expect(S.adjustments.find((a) => a.status === "pending")?.site).toBe("PAC");
    expect(C.expiry.expired[0].site).toBe("LEO");
    expect(ITEM_BY_REF[C.expiry.expired[0].ref].family).toBe("STE");
  });

  it("CEDIS tiene unas 4,600 piezas y León unas 8,100; las demás sedes, menos", () => {
    expect(C.sites.CED.pieces).toBeGreaterThan(4300);
    expect(C.sites.CED.pieces).toBeLessThan(4900);
    expect(C.sites.LEO.pieces).toBeGreaterThan(7800);
    expect(C.sites.LEO.pieces).toBeLessThan(8400);
    for (const s of BRANCHES) if (s.key !== "LEO") expect(C.sites[s.key].pieces).toBeLessThan(C.sites.CED.pieces);
  });

  it("la historia trae todos los procesos: requerimientos, remisiones, salidas, traspasos, conteos y compras", () => {
    expect(S.requirements.length).toBeGreaterThan(40);
    expect(S.issues.filter((i) => i.kind === "remission").length).toBeGreaterThan(200);
    expect(S.issues.filter((i) => i.kind === "issue").length).toBeGreaterThan(500);
    expect(S.transfers.filter((t) => t.kind === "direct")).toHaveLength(3);
    expect(S.differences.filter((d) => d.status === "resolved").length).toBeGreaterThan(3);
    expect(S.counts.length).toBeGreaterThanOrEqual(20);
    expect(S.purchaseOrders.length).toBeGreaterThan(20);
    expect(S.initialLoads).toHaveLength(8);
    expect(S.rejected).toHaveLength(0);
  });
});

describe("reglas de existencias y trazabilidad", () => {
  it("cada movimiento lleva sede, almacén, referencia, lote, caducidad y cantidad", () => {
    for (const m of S.movements) {
      expect(m.site && m.warehouse && ITEM_BY_REF[m.ref] && m.lot).toBeTruthy();
      expect(Number.isInteger(m.expiry)).toBe(true);
      expect(m.qty).toBeGreaterThan(0);
    }
  });

  it("el kardex cuadra con las existencias, lote por lote", () => {
    expectKardexMatchesStock(S);
  });

  it("nunca sale un lote vencido en remisiones, salidas ni transferencias", () => {
    for (const m of S.movements) if (m.type === "REM" || m.type === "SAL" || m.type === "TRS") expect(m.expiry).toBeGreaterThanOrEqual(m.day);
  });

  it("un lote de una referencia tiene una sola caducidad en toda la red", () => {
    const expiry = new Map<string, number>();
    for (const m of S.movements) {
      const k = `${m.ref}|${m.lot}`;
      if (expiry.has(k)) expect(m.expiry).toBe(expiry.get(k));
      else expiry.set(k, m.expiry);
    }
  });

  it("lo que va en tránsito no suma a ninguna sede", () => {
    const sent = S.movements.filter((m) => m.type === "TRS").reduce((t, m) => t + m.qty, 0);
    const received = S.movements.filter((m) => m.type === "REC").reduce((t, m) => t + m.qty, 0);
    const missing = S.differences.reduce((t, d) => t + d.lines.reduce((x, l) => x + l.qty, 0), 0);
    expect(sent - received).toBe(C.kpi.inTransit + missing);
    expect(C.kpi.inTransit).toBeGreaterThan(0);
  });

  it("una solicitud de ajuste no mueve existencia hasta que se aprueba", () => {
    for (const a of S.adjustments) {
      const moved = S.movements.some((m) => m.folio === a.folio);
      if (a.status === "approved") expect(moved, a.folio).toBe(true);
      else expect(moved, a.folio).toBe(false);
      if (a.status !== "pending") expect(a.decided?.user).toBeTruthy();
    }
  });

  it("cada documento queda ligado al siguiente, del requerimiento a la recepción", () => {
    for (const r of S.requirements.filter((x) => x.status === "closed" && x.transfer)) {
      const supply = S.supplies.find((s) => s.folio === r.supply)!;
      const transfer = S.transfers.find((t) => t.folio === r.transfer)!;
      expect(supply.sources).toContainEqual({ type: "requirement", folio: r.folio });
      expect(supply.transfer).toBe(transfer.folio);
      expect(S.receptions.find((x) => x.folio === transfer.reception)?.transfer).toBe(transfer.folio);
      expect(r.authorized?.user).toBeTruthy();
    }
    for (const i of S.issues.filter((x) => x.status === "replenished" && x.transfer)) expect(S.transfers.find((t) => t.folio === i.transfer)?.dest).toBe(i.site);
    for (const o of S.purchaseOrders) expect(S.purchaseRequisitions.find((r) => r.folio === o.requisition)?.order).toBe(o.folio);
  });

  it("los procedimientos se identifican con un folio, sin datos de pacientes", () => {
    for (const i of S.issues) expect(i.procedure).toMatch(/^HD-[A-Z]{3}-\d{5}$/);
  });
});

describe("motor", () => {
  it("es determinístico: la misma semilla da lo mismo y otra semilla, otra historia", () => {
    const again = build();
    expect(again.movements).toEqual(S.movements);
    expect(build([], { seed: 8 }).movements.length).not.toBe(S.movements.length);
  });

  it("la simulación completa corre en menos de medio segundo", () => {
    const start = performance.now();
    calc(build());
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("valores por confirmar", () => {
  it("los rangos de caducidad se pueden cambiar", () => {
    expect(C.expiry.ranges.map((r) => r.limit)).toEqual([30, 60, 90]);
    expect(C.expiry.ranges[0].lots).toHaveLength(6);
    const wide = calc(S, { ...DEFAULT_CONFIG, expiryRanges: [45, 120] });
    expect(wide.expiry.ranges.map((r) => r.limit)).toEqual([45, 120]);
    expect(wide.expiry.ranges[0].lots.length).toBeGreaterThan(6);
    expect(wide.expiry.expired).toHaveLength(1);
  });

  it("el valor cambia con el método de valuación; las piezas no", () => {
    const last = calc(S, { ...DEFAULT_CONFIG, valuation: "last" });
    expect(C.value()).toBeGreaterThan(0);
    expect(last.value()).not.toBe(C.value());
    expect(last.kpi.pieces).toBe(C.kpi.pieces);
    expect(SITES.reduce((t, s) => t + C.value(s.key), 0)).toBeCloseTo(C.value(), 0);
  });
});

describe("capturas", () => {
  const user = "Prueba";
  const cedisRef = (state: SimState) => ITEMS.find((i) => state.usable(CEDIS, i.ref, TODAY) >= 4)!.ref;

  it("un requerimiento se registra, se autoriza, se surte por lote y se recibe con una diferencia", () => {
    const ref = cedisRef(S);
    const ops: Operation[] = [{ kind: "REQ", site: "LEO", folio: "RQ-900001", lines: [{ ref, qty: 3 }], user }];
    let state = build(ops);
    expect(state.requirements.at(-1)).toMatchObject({ folio: "RQ-900001", status: "registered", captured: true });

    ops.push({ kind: "AUT", requirement: "RQ-900001", user });
    const lot = S.lotsOf(CEDIS, ref).find((l) => l.expiry >= TODAY)!.lot;
    ops.push({ kind: "SURT", source: { type: "requirement", folio: "RQ-900001" }, lines: [{ ref, qty: 3, lot }], user });
    state = build(ops);
    const transfer = state.transfers.at(-1)!;
    expect(transfer).toMatchObject({ dest: "LEO", status: "transit", captured: true });
    expect(transfer.lines).toEqual([expect.objectContaining({ ref, lot, qty: 3 })]);
    expect(state.total(CEDIS, ref)).toBe(S.total(CEDIS, ref) - 3);
    expect(state.total("LEO", ref)).toBe(S.total("LEO", ref));
    expect(state.requirements.at(-1)?.status).toBe("transit");

    ops.push({ kind: "RCP", transfer: transfer.folio, lines: [{ ref, lot, qty: 2 }], user });
    state = build(ops);
    expect(state.total("LEO", ref)).toBe(S.total("LEO", ref) + 2);
    expect(state.differences.at(-1)).toMatchObject({ transfer: transfer.folio, status: "open" });
    expect(state.requirements.at(-1)?.status).toBe("received");
    expect(state.rejected).toHaveLength(0);
    expectKardexMatchesStock(state);
  });

  it("una remisión descuenta de la sede y queda pendiente de reposición; una salida no pide reposición", () => {
    const ref = ITEMS.find((i) => S.usable("MAR", i.ref, TODAY) >= 2)!.ref;
    const remission = build([{ kind: "CON", site: "MAR", remission: true, procedure: "HD-MAR-90001", lines: [{ ref, qty: 1 }], user }]);
    expect(remission.issues.at(-1)).toMatchObject({ kind: "remission", status: "pending", site: "MAR" });
    expect(remission.total("MAR", ref)).toBe(S.total("MAR", ref) - 1);
    const issue = build([{ kind: "CON", site: "MAR", remission: false, procedure: "HD-MAR-90001", lines: [{ ref, qty: 1 }], user }]);
    expect(issue.issues.at(-1)?.status).toBeUndefined();
    expect(issue.movements.at(-1)?.type).toBe("SAL");
  });

  it("un traspaso entre sedes sale del origen por lote y queda en tránsito hasta que el destino lo recibe", () => {
    const ref = ITEMS.find((i) => S.usable("LEO", i.ref, TODAY) >= 3)!.ref;
    const lot = S.lotsOf("LEO", ref).find((l) => l.expiry >= TODAY && l.qty >= 2)!.lot;
    const ops: Operation[] = [{ kind: "TRA", origin: "LEO", dest: "PAC", lines: [{ ref, qty: 2, lot }], user }];
    let state = build(ops);
    const transfer = state.transfers.at(-1)!;
    expect(transfer).toMatchObject({ kind: "direct", origin: "LEO", dest: "PAC", status: "transit", captured: true });
    expect(transfer.lines).toEqual([expect.objectContaining({ ref, lot, qty: 2 })]);
    expect(state.total("LEO", ref)).toBe(S.total("LEO", ref) - 2);
    expect(state.total("PAC", ref)).toBe(S.total("PAC", ref));
    expect(state.inTransit(ref, "PAC")).toBe(S.inTransit(ref, "PAC") + 2);

    ops.push({ kind: "RCP", transfer: transfer.folio, lines: [{ ref, lot, qty: 2 }], user });
    state = build(ops);
    expect(state.total("PAC", ref)).toBe(S.total("PAC", ref) + 2);
    expect(state.transfers.at(-1)?.status).toBe("received");
    expect(state.rejected).toHaveLength(0);
    expectKardexMatchesStock(state);
  });

  it("aclarar una diferencia cierra el requerimiento; si apareció, pide un ajuste que no mueve existencia hasta autorizarse", () => {
    const open = S.differences.find((d) => d.status === "open")!;
    const line = open.lines[0];
    const found = build([{ kind: "DIF", difference: open.folio, found: true, user }]);
    const resolved = found.differences.find((d) => d.folio === open.folio)!;
    expect(resolved).toMatchObject({ status: "resolved", resolution: "found" });
    const adjustment = found.adjustments.find((a) => a.folio === resolved.adjustment)!;
    expect(adjustment).toMatchObject({ kind: "difference", site: CEDIS, status: "pending", source: open.folio });
    expect(found.total(CEDIS, line.ref)).toBe(S.total(CEDIS, line.ref));
    expect(found.transfers.find((t) => t.folio === open.transfer)?.status).toBe("received");
    expect(found.requirements.filter((r) => r.transfer === open.transfer).every((r) => r.status === "closed")).toBe(true);

    const loss = build([{ kind: "DIF", difference: open.folio, found: false, user }]);
    expect(loss.differences.find((d) => d.folio === open.folio)).toMatchObject({ status: "resolved", resolution: "loss" });
    expect(loss.adjustments).toHaveLength(S.adjustments.length);
    // Una diferencia ya aclarada no se aclara dos veces.
    expect(build([{ kind: "DIF", difference: open.folio, found: false, user }, { kind: "DIF", difference: open.folio, found: true, user }]).rejected).toHaveLength(1);
  });

  it("rechaza un traspaso a la misma sede, sin existencia o de un lote vencido", () => {
    const expired = C.expiry.expired[0];
    const state = build([
      { kind: "TRA", origin: "LEO", dest: "LEO", lines: [{ ref: ITEMS[0].ref, qty: 1 }], user },
      { kind: "TRA", origin: "LEO", dest: "PAC", lines: [{ ref: ITEMS[0].ref, qty: 1e6 }], user },
      { kind: "TRA", origin: expired.site, dest: "PAC", lines: [{ ref: expired.ref, qty: 1, lot: expired.lot }], user },
    ]);
    expect(state.rejected).toHaveLength(3);
    expect(state.movements).toHaveLength(S.simulatedCount);
  });

  it("rechaza lo que no procede: sin existencia, folio repetido, lote vencido o documento en otro estado", () => {
    const expired = C.expiry.expired[0];
    const existing = S.requirements[0].folio;
    const state = build([
      { kind: "CON", site: "MAR", remission: true, procedure: "HD-MAR-90002", lines: [{ ref: ITEMS[0].ref, qty: 1e6 }], user },
      { kind: "REQ", site: "LEO", folio: existing, lines: [{ ref: ITEMS[0].ref, qty: 1 }], user },
      { kind: "CON", site: expired.site, remission: false, procedure: "HD-LEO-90003", lines: [{ ref: expired.ref, qty: 1, lot: expired.lot }], user },
      { kind: "AUT", requirement: existing, user },
      { kind: "SURT", source: { type: "requirement", folio: existing }, lines: [{ ref: ITEMS[0].ref, qty: 1 }], user },
    ]);
    expect(state.rejected).toHaveLength(5);
    expect(state.movements).toHaveLength(S.simulatedCount);
  });

  it("un conteo capturado vuelve sus diferencias una solicitud de ajuste; la existencia no cambia hasta que se autoriza", () => {
    const stock = S.lotsOf("TLA", ITEMS.find((i) => S.lotsOf("TLA", i.ref).length)!.ref);
    const ref = ITEMS.find((i) => S.lotsOf("TLA", i.ref).length)!.ref;
    const lot = stock[0];
    const ops: Operation[] = [
      {
        kind: "CNT",
        site: "TLA",
        scope: "total",
        counted: 40,
        reason: "Conteo de prueba",
        evidence: "foto.jpg",
        lines: [
          { ref, lot: lot.lot, counted: lot.qty + 2 },
          { ref, lot: "NUEVO01", counted: 3, expiry: TODAY + 200 },
          { ref, lot: "SINFECHA", counted: 1 },
        ],
        user,
      },
    ];
    let state = build(ops);
    const count = state.counts.at(-1)!;
    expect(count).toMatchObject({ site: "TLA", counted: 40, captured: true });
    expect(count.differences).toHaveLength(2);
    const adjustment = state.adjustments.find((a) => a.folio === count.adjustment)!;
    expect(adjustment).toMatchObject({ kind: "count", status: "pending", reason: "Conteo de prueba", evidence: "foto.jpg", source: count.folio });
    expect(state.total("TLA", ref)).toBe(S.total("TLA", ref));
    expect(state.movements).toHaveLength(S.simulatedCount);

    ops.push({ kind: "ADJ", adjustment: adjustment.folio, approved: true, user: "Gerencia" });
    state = build(ops);
    expect(state.total("TLA", ref)).toBe(S.total("TLA", ref) + 5);
    expect(state.adjustments.find((a) => a.folio === adjustment.folio)).toMatchObject({ status: "approved", decided: expect.objectContaining({ user: "Gerencia" }) });
    expect(state.authorizations.at(-1)).toMatchObject({ document: adjustment.folio, decision: "approved" });
    expect(state.lots.get(`${ref}|NUEVO01`)).toBeDefined();
    expectKardexMatchesStock(state);

    const rejected = build([ops[0], { kind: "ADJ", adjustment: adjustment.folio, approved: false, user: "Gerencia" }, { kind: "ADJ", adjustment: adjustment.folio, approved: true, user: "Gerencia" }]);
    expect(rejected.total("TLA", ref)).toBe(S.total("TLA", ref));
    expect(rejected.rejected).toHaveLength(1);
  });

  it("un conteo sin diferencias no pide ajuste, y con diferencias exige motivo", () => {
    const state = build([
      { kind: "CNT", site: "TLA", scope: FAMILIES[2].key, counted: 12, reason: "", lines: [], user },
      { kind: "CNT", site: "TLA", scope: "total", counted: 12, reason: " ", lines: [{ ref: ITEMS[0].ref, lot: "X1", counted: 1, expiry: TODAY + 30 }], user },
    ]);
    expect(state.counts.at(-1)).toMatchObject({ scope: FAMILIES[2].key, differences: [] });
    expect(state.counts.at(-1)?.adjustment).toBeUndefined();
    expect(state.adjustments).toHaveLength(S.adjustments.length);
    expect(state.rejected).toHaveLength(1);
  });

  it("la baja de un lote vencido es una solicitud; al autorizarse sale todo el lote como baja", () => {
    const expired = C.expiry.expired[0];
    const ops: Operation[] = [
      { kind: "BAJ", site: expired.site, ref: expired.ref, lot: expired.lot, reason: "Lote vencido", user },
      { kind: "BAJ", site: expired.site, ref: expired.ref, lot: expired.lot, reason: "Otra vez", user },
    ];
    let state = build(ops);
    expect(state.rejected).toHaveLength(1);
    const request = state.adjustments.at(-1)!;
    expect(request).toMatchObject({ kind: "writeoff", status: "pending", captured: true });
    expect(state.total(expired.site, expired.ref)).toBe(S.total(expired.site, expired.ref));
    state = build([ops[0], { kind: "ADJ", adjustment: request.folio, approved: true, user: "Gerencia" }]);
    expect(state.total(expired.site, expired.ref)).toBe(S.total(expired.site, expired.ref) - expired.qty);
    expect(state.movements.at(-1)).toMatchObject({ type: "BAJ", lot: expired.lot, qty: expired.qty });
    expect(calc(state).expiry.expired).toHaveLength(C.expiry.expired.length - 1);
    expectKardexMatchesStock(state);

    const vigente = S.lotsOf("LEO", ITEMS.find((i) => S.usable("LEO", i.ref, TODAY) > 0)!.ref).find((l) => l.expiry >= TODAY)!;
    const no = build([{ kind: "BAJ", site: "LEO", ref: ITEMS.find((i) => S.usable("LEO", i.ref, TODAY) > 0)!.ref, lot: vigente.lot, reason: "No vencido", user }]);
    expect(no.rejected).toHaveLength(1);
  });

  it("una carga inicial solo entra a la existencia cuando se autoriza, y queda en la bitácora", () => {
    const ref = ITEMS[0].ref;
    const load = {
      kind: "CIN" as const,
      load: "IMP-0001",
      site: "CED" as const,
      file: "inventario.xlsx",
      countDay: TODAY - 3,
      responsible: "Responsable",
      method: "Conteo físico",
      requestedBy: "Almacén",
      requestedDay: TODAY,
      requestedMinute: 600,
      rejected: 2,
      lots: [
        { ref, lot: "ci0001", expiry: TODAY + 400, qty: 10, cost: null },
        { ref: "NO-EXISTE", lot: "CI0002", expiry: TODAY + 400, qty: 5, cost: 100 },
      ],
      user: "Gerencia",
    };
    const approved = build([{ ...load, approved: true }, { ...load, approved: true }]);
    expect(approved.rejected).toHaveLength(1);
    expect(approved.total("CED", ref)).toBe(S.total("CED", ref) + 10);
    expect(approved.initialLoads.at(-1)).toMatchObject({ folio: "IMP-0001", status: "authorized", inserted: 1, rejected: 3, pieces: 10, captured: true });
    expect(approved.movements.at(-1)).toMatchObject({ type: "INI", folio: "IMP-0001", lot: "CI0001", qty: 10 });
    expect(approved.authorizations.at(-1)).toMatchObject({ document: "IMP-0001", type: "initial-load", decision: "approved" });
    expectKardexMatchesStock(approved);

    const declined = build([{ ...load, approved: false }]);
    expect(declined.total("CED", ref)).toBe(S.total("CED", ref));
    expect(declined.initialLoads.at(-1)?.status).toBe("rejected");
    expect(declined.movements).toHaveLength(S.simulatedCount);
  });
});
