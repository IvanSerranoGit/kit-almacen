import { describe, expect, it } from "vitest";
import { ITEM_BY_REF, TODAY, build, type Operation } from "@/lib/engine";
import { bySupplier, exampleLevels, levelKey, mergeLevels, needRows, onOrder, proposal, purchaseTimeline, receivedOf } from "./purchasing";

const base = build();

describe("mínimos, máximos y necesidades de compra", () => {
  it("precarga unos 30 niveles de ejemplo, casi todos en CEDIS, con los tres casos", () => {
    const levels = exampleLevels();
    const keys = Object.keys(levels);
    expect(keys.length).toBeGreaterThanOrEqual(28);
    expect(keys.length).toBeLessThanOrEqual(32);
    expect(keys.some((k) => k.startsWith("LEO|"))).toBe(true);
    for (const level of Object.values(levels)) expect(level.max).toBeGreaterThan(level.min);
    const rows = needRows(base, levels);
    expect(rows).toHaveLength(keys.length);
    expect(new Set(rows.map((r) => r.status))).toEqual(new Set(["below", "covered", "ok"]));
  });

  it("solo propone lo que falta en CEDIS, hasta el máximo y descontando lo pedido", () => {
    const rows = needRows(base, exampleLevels());
    const groups = proposal(rows);
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups)
      for (const line of group.lines) {
        const row = rows.find((r) => r.site === "CED" && r.ref === line.ref)!;
        expect(row.status).toBe("below");
        expect(line.qty).toBe(row.max - row.stock - row.incoming);
        expect(ITEM_BY_REF[line.ref].supplier).toBe(group.supplier);
      }
    expect(rows.filter((r) => r.site !== "CED").every((r) => !r.purchasable)).toBe(true);
  });

  it("los cambios editan, agregan y quitan niveles; lo inválido se ignora", () => {
    const [first] = Object.keys(exampleLevels());
    const levels = mergeLevels({ [first]: null, [levelKey("PAC", "X")]: { min: 2, max: 6 }, [levelKey("TLA", "Y")]: { min: 5, max: 5 } });
    expect(levels[first]).toBeUndefined();
    expect(levels["PAC|X"]).toEqual({ min: 2, max: 6 });
    expect(levels["TLA|Y"]).toBeUndefined();
  });
});

describe("requisición, orden de ALPHA y recepción de compra", () => {
  const ref = Object.keys(exampleLevels())[0].split("|")[1];
  const item = ITEM_BY_REF[ref];
  const requisition: Operation = { kind: "RQC", supplier: item.supplier, lines: [{ ref, qty: 6 }], user: "Almacén" };

  it("la requisición queda abierta y cuenta como pedida", () => {
    const S = build([requisition]);
    const r = S.purchaseRequisitions.at(-1)!;
    expect(r).toMatchObject({ status: "open", supplier: item.supplier, captured: true });
    expect(onOrder(S).get(ref)).toBe((onOrder(base).get(ref) ?? 0) + 6);
    expect(purchaseTimeline(S, r).map((s) => s.state)).toEqual(["done", "current", "todo"]);
  });

  it("la orden se registra con folio de ALPHA y la recepción entra con lote, caducidad y costo", () => {
    const folio = build([requisition]).purchaseRequisitions.at(-1)!.folio;
    const order: Operation = { kind: "OCO", requisition: folio, folio: "oc-900001", etaDay: TODAY + 5, lines: [{ ref, qty: 6, cost: 1500 }], user: "Compras" };
    const S1 = build([requisition, order]);
    expect(S1.purchaseOrders.at(-1)).toMatchObject({ folio: "OC-900001", requisition: folio, status: "transit", etaDay: TODAY + 5 });
    expect(S1.purchaseRequisitions.at(-1)).toMatchObject({ status: "ordered", order: "OC-900001" });

    const before = S1.usable("CED", ref, TODAY);
    const S2 = build([requisition, order, { kind: "ENC", order: "OC-900001", lines: [{ ref, lot: "qa-777", expiry: TODAY + 400, qty: 5, cost: 1480 }], user: "Almacén" }]);
    const o = S2.purchaseOrders.at(-1)!;
    expect(o.status).toBe("received");
    expect(S2.purchaseRequisitions.at(-1)!.status).toBe("received");
    expect(S2.usable("CED", ref, TODAY)).toBe(before + 5);
    expect(receivedOf(S2, o)).toEqual([{ ref, lot: "QA-777", expiry: TODAY + 400, qty: 5, cost: 1480 }]);
    expect(S2.movements.at(-1)).toMatchObject({ type: "ENT", site: "CED", source: "OC-900001", lot: "QA-777", captured: true });
    expect(purchaseTimeline(S2, S2.purchaseRequisitions.at(-1)!).every((s) => s.state === "done")).toBe(true);
  });

  it("rechaza folio repetido, requisición ya atendida, fecha pasada y recepción doble", () => {
    const folio = build([requisition]).purchaseRequisitions.at(-1)!.folio;
    const order = (extra: Partial<Extract<Operation, { kind: "OCO" }>> = {}): Operation => ({ kind: "OCO", requisition: folio, folio: "OC-900002", etaDay: TODAY + 3, lines: [{ ref, qty: 6, cost: 1500 }], user: "Compras", ...extra });
    const count = (ops: Operation[]) => build(ops).purchaseOrders.length;
    const n = base.purchaseOrders.length;
    expect(count([requisition, order({ folio: base.purchaseOrders[0].folio })])).toBe(n);
    expect(count([requisition, order({ etaDay: TODAY - 1 })])).toBe(n);
    expect(count([requisition, order({ folio: " " })])).toBe(n);
    expect(count([requisition, order(), order({ folio: "OC-900003" })])).toBe(n + 1);
    const receive: Operation = { kind: "ENC", order: "OC-900002", lines: [{ ref, lot: "L1", expiry: TODAY + 300, qty: 6, cost: 1500 }], user: "Almacén" };
    const S = build([requisition, order(), receive, receive]);
    expect(S.movements.filter((m) => m.source === "OC-900002")).toHaveLength(1);
  });

  it("separa los renglones por proveedor", () => {
    const groups = bySupplier([{ ref, qty: 2 }, { ref: "NO-EXISTE", qty: 1 }]);
    expect(groups).toEqual([{ supplier: item.supplier, lines: [{ ref, qty: 2 }] }]);
  });
});
