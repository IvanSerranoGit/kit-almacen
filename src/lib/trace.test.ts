import { describe, expect, it } from "vitest";
import { build, calc } from "@/lib/engine";
import { searchLots, signedQty, traceLot } from "@/lib/trace";

const S = build();
const C = calc(S);

describe("rastreo de lote", () => {
  it("cuadra cada lote: lo que entró está en existencia, en tránsito, usado, ajustado o en una diferencia", () => {
    for (const lot of S.lots.values()) {
      const trace = traceLot(S, lot.ref, lot.lot)!;
      const t = trace.totals;
      const found = trace.differences.reduce((sum, d) => sum + (d.status === "found" ? d.qty : 0), 0);
      const gap = t.inTransit + t.unresolved + t.lost + found;
      expect(t.entered + t.adjustedIn - t.adjustedOut - t.writtenOff - t.used - gap, `${lot.ref} ${lot.lot}`).toBe(t.onHand);
    }
  });

  it("la historia va en orden y su saldo por sede termina en la existencia de hoy", () => {
    const row = C.lots.find((l) => l.site !== "CED")!;
    const trace = traceLot(S, row.ref, row.lot)!;
    expect(trace.history.length).toBeGreaterThan(0);
    for (let i = 1; i < trace.history.length; i++) expect(trace.history[i].day).toBeGreaterThanOrEqual(trace.history[i - 1].day);
    for (const location of trace.locations) {
      const net = trace.history.filter((m) => m.warehouse === location.warehouse).reduce((t, m) => t + signedQty(m), 0);
      expect(net).toBe(location.qty);
      const last = trace.history.filter((m) => m.warehouse === location.warehouse).at(-1)!;
      expect(last.lotBalance).toBe(location.qty);
    }
  });

  it("la historia de un lote empieza con su entrada: carga inicial o compra recibida en CEDIS", () => {
    for (const lot of [...S.lots.values()].filter((l) => l.entered).slice(0, 300)) {
      const first = traceLot(S, lot.ref, lot.lot)!.history[0];
      expect(["INI", "ENT"]).toContain(first.type);
      if (first.type === "ENT") expect(first.site).toBe("CED");
    }
  });

  it("incluye lo que va en tránsito sin sumarlo a ninguna sede", () => {
    const transfer = S.transfers.find((t) => t.status === "transit")!;
    const line = transfer.lines[0];
    const trace = traceLot(S, line.ref, line.lot)!;
    expect(trace.inTransit.some((x) => x.transfer === transfer.folio && x.dest === transfer.dest)).toBe(true);
    expect(trace.totals.inTransit).toBeGreaterThan(0);
  });

  it("regresa null si el lote no existe", () => {
    expect(traceLot(S, "NO-EXISTE", "X")).toBeNull();
  });
});

describe("búsqueda de lotes", () => {
  it("encuentra por número de lote, sin importar mayúsculas, y lo pone primero", () => {
    const expired = C.expiry.expired[0];
    const { matches } = searchLots(S, expired.lot.toLowerCase());
    expect(matches[0]).toMatchObject({ ref: expired.ref, lot: expired.lot });
  });

  it("encuentra todos los lotes de una referencia, también los agotados", () => {
    const ref = C.lots[0].ref;
    const all = [...S.lots.values()].filter((l) => l.ref === ref && l.entered).length;
    const { matches, total } = searchLots(S, ref, undefined, 500);
    expect(matches.filter((m) => m.ref === ref).length).toBe(all);
    expect(total).toBeGreaterThanOrEqual(all);
  });

  it("busca por las palabras de la descripción y respeta el límite", () => {
    const { matches, total } = searchLots(S, "xyz", () => "Balón xyz de prueba", 10);
    expect(total).toBe([...S.lots.values()].filter((l) => l.entered).length);
    expect(matches.length).toBe(10);
  });

  it("no regresa nada con la búsqueda vacía", () => {
    expect(searchLots(S, "  ").total).toBe(0);
  });
});
