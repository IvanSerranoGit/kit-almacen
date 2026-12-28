import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, SITES, TODAY, build, isoDate, monthDay } from "@/lib/engine";
import { countSchedule, dayOfIso, loadDecision, pendingLoads } from "./counts";
import type { ImportRecord } from "./catalog-store";

const S = build();

describe("calendario de conteos", () => {
  it("el conteo toca el día siguiente al corte, este ciclo y el próximo", () => {
    for (const s of SITES) {
      const cutoff = DEFAULT_CONFIG.sites[s.key].cutoffDay;
      const schedule = countSchedule(S, s.key, cutoff);
      expect(monthDay(schedule.due - 1)).toBe(cutoff);
      expect(monthDay(schedule.next - 1)).toBe(cutoff);
      expect(schedule.due).toBeLessThanOrEqual(TODAY);
      expect(schedule.next).toBeGreaterThan(TODAY);
      if (schedule.done) expect(schedule.done.day).toBeGreaterThanOrEqual(schedule.due);
    }
  });

  it("al cambiar el corte cambia la fecha del conteo", () => {
    const a = countSchedule(S, "LEO", 5);
    const b = countSchedule(S, "LEO", 20);
    expect(a.due).not.toBe(b.due);
  });

  it("convierte fechas AAAA-MM-DD al día de la simulación", () => {
    expect(dayOfIso(isoDate(TODAY))).toBe(TODAY);
    expect(dayOfIso(isoDate(TODAY + 400))).toBe(TODAY + 400);
  });
});

describe("cargas iniciales por autorizar", () => {
  const record: ImportRecord = {
    folio: "IMP-0001",
    target: "stock",
    site: "CED",
    file: "inventario.xlsx",
    day: TODAY,
    minute: 600,
    user: "Almacén",
    inserted: 1,
    updated: 0,
    rejected: 0,
    newItems: 0,
    pieces: 4,
    load: { countDate: isoDate(TODAY - 2), responsible: "R", method: "M", status: "review", lots: [{ ref: "A", lot: "L1", expiry: isoDate(TODAY + 90), qty: 4, cost: null }] },
  };

  it("una carga sigue pendiente hasta que Gerencia la decide", () => {
    expect(pendingLoads([record], S)).toHaveLength(1);
    const op = loadDecision(record, false, "Gerencia");
    expect(op).toMatchObject({ load: "IMP-0001", countDay: TODAY - 2, lots: [{ expiry: TODAY + 90, qty: 4 }] });
    expect(pendingLoads([record], build([op]))).toHaveLength(0);
  });
});
