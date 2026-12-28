import { describe, expect, it } from "vitest";
import { build, type LotStock } from "@/lib/engine";
import { allocated, isSuggested, requirementTimeline, suggestLots, toPickLines, usableLots } from "@/lib/picking";

const lots: LotStock[] = [
  { lot: "B", expiry: 200, qty: 3, cost: 1 },
  { lot: "A", expiry: 120, qty: 2, cost: 1 },
  { lot: "V", expiry: 80, qty: 5, cost: 1 },
  { lot: "C", expiry: 300, qty: 0, cost: 1 },
];

describe("elección de lotes", () => {
  it("solo ofrece lotes vigentes con existencia, del que caduca primero al último", () => {
    expect(usableLots(lots, 91).map((l) => l.lot)).toEqual(["A", "B"]);
  });

  it("sugiere primero el lote que caduca antes y nunca uno vencido", () => {
    expect(suggestLots(lots, 4, 91)).toEqual({ A: 2, B: 2 });
    expect(suggestLots(lots, 1, 91)).toEqual({ A: 1 });
  });

  it("si no alcanza, sugiere lo que hay", () => {
    const suggestion = suggestLots(lots, 9, 91);
    expect(suggestion).toEqual({ A: 2, B: 3 });
    expect(allocated(suggestion)).toBe(5);
  });

  it("distingue la sugerencia de una elección a mano", () => {
    expect(isSuggested(lots, { A: 2, B: 1 }, 91)).toBe(true);
    expect(isSuggested(lots, { B: 3 }, 91)).toBe(false);
    expect(isSuggested(lots, { A: 2, B: 0 }, 91)).toBe(true);
  });

  it("arma los renglones por lote sin los que quedaron en cero", () => {
    expect(toPickLines("REF", { A: 2, B: 0 })).toEqual([{ ref: "REF", lot: "A", qty: 2 }]);
  });
});

describe("línea de tiempo del requerimiento", () => {
  const S = build();
  const keys = (folio: string) => requirementTimeline(S, S.requirements.find((r) => r.folio === folio)!);

  it("un requerimiento registrado espera la autorización", () => {
    const r = S.requirements.find((x) => x.status === "registered")!;
    const steps = keys(r.folio);
    expect(steps.map((s) => s.state)).toEqual(["done", "current", "todo", "todo", "todo"]);
    expect(steps[0].folio).toBe(r.folio);
  });

  it("uno autorizado espera el surtido de CEDIS", () => {
    const r = S.requirements.find((x) => x.status === "authorized")!;
    expect(keys(r.folio).find((s) => s.state === "current")?.key).toBe("supplied");
  });

  it("uno en tránsito liga su surtido y su transferencia", () => {
    const r = S.requirements.find((x) => x.status === "transit")!;
    const steps = keys(r.folio);
    expect(steps.find((s) => s.key === "supplied")?.folio).toBe(r.supply);
    expect(steps.find((s) => s.key === "transit")).toMatchObject({ folio: r.transfer, state: "current" });
  });

  it("uno recibido con diferencia la muestra por aclarar y no se cierra", () => {
    const r = S.requirements.find((x) => x.status === "received")!;
    const steps = keys(r.folio);
    expect(steps.find((s) => s.key === "difference")).toMatchObject({ state: "current" });
    expect(steps.at(-1)).toMatchObject({ key: "closed", state: "todo" });
  });

  it("uno cerrado tiene todos sus pasos terminados y ligados", () => {
    const r = S.requirements.find((x) => x.status === "closed")!;
    const steps = keys(r.folio);
    expect(steps.every((s) => s.state === "done")).toBe(true);
    expect(steps.filter((s) => s.folio).length).toBeGreaterThanOrEqual(4);
  });
});
