import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, ITEM_BY_REF, TODAY, build, calc } from "@/lib/engine";
import { REPORTS, buildReport, rangeName, type ReportFilters, type ReportKey } from "./reports";

const S = build();
const C = calc(S);
const context = { describe: (ref: string) => ITEM_BY_REF[ref]?.description ?? ref, familyOf: (ref: string) => ITEM_BY_REF[ref]?.family, ranges: DEFAULT_CONFIG.expiryRanges };
const all: ReportFilters = { site: null, family: "all", period: "all" };
const report = (key: ReportKey, filters: Partial<ReportFilters> = {}) => buildReport(key, S, C, { ...all, ...filters }, context);
const column = (data: ReturnType<typeof report>, key: string) => {
  const index = data.columns.findIndex((c) => c.key === key);
  return data.rows.map((row) => row[index]);
};
const sum = (cells: unknown[]) => cells.reduce<number>((t, c) => t + (typeof c === "number" ? c : 0), 0);

describe("reportes", () => {
  it("cada reporte trae renglones del ancho de sus columnas, indicadores, gráfica y resumen angosto válido", () => {
    for (const { key } of REPORTS) {
      const data = report(key);
      expect(data.rows.length).toBeGreaterThan(0);
      for (const row of data.rows.slice(0, 50)) expect(row).toHaveLength(data.columns.length);
      expect(data.kpis.length).toBeGreaterThan(0);
      expect(data.chart.rows.length).toBeGreaterThan(0);
      const keys = data.columns.map((c) => c.key);
      for (const name of [...data.compact.title, ...data.compact.meta, data.compact.value]) expect(keys).toContain(name);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("existencias suma las piezas de la red y respeta sede y familia", () => {
    expect(sum(column(report("existencias"), "piezas"))).toBe(C.kpi.pieces);
    const leon = report("existencias", { site: "LEO" });
    expect(sum(column(leon, "piezas"))).toBe(C.sites.LEO.pieces);
    expect(new Set(column(leon, "sede"))).toEqual(new Set(["León"]));
    const stents = report("existencias", { family: "STE" });
    expect(new Set(column(stents, "familia"))).toEqual(new Set(["Stents"]));
    expect(sum(column(stents, "piezas"))).toBe(C.families.STE);
  });

  it("caducidades lista vencidos y rangos, con el nombre de cada aviso", () => {
    const data = report("caducidades");
    expect(data.rows).toHaveLength(C.expiry.expired.length + C.expiry.ranges.reduce((t, r) => t + r.lots.length, 0));
    expect(column(data, "estado")).toContain("Vencido");
    expect(rangeName(30, [30, 60, 90])).toBe("Vence en 30 días o menos");
    expect(rangeName(60, [30, 60, 90])).toBe("Vence en 31 a 60 días");
  });

  it("movimientos es el kardex completo, con entrada o salida y saldo, y el periodo lo acota", () => {
    const data = report("movimientos");
    expect(data.rows).toHaveLength(S.movements.length);
    const entries = column(data, "entrada");
    const exits = column(data, "salida");
    entries.forEach((entry, i) => expect((entry === null) !== (exits[i] === null)).toBe(true));
    const week = report("movimientos", { period: "7" });
    expect(week.rows).toHaveLength(S.movements.filter((m) => m.day > TODAY - 7).length);
    expect(week.rows.length).toBeLessThan(data.rows.length);
    // Kardex de una referencia o de un lote.
    const sample = S.movements[S.movements.length - 1];
    const byRef = report("movimientos", { query: sample.ref.toLowerCase() });
    expect(byRef.rows).toHaveLength(S.movements.filter((m) => m.ref.includes(sample.ref) || m.lot.includes(sample.ref)).length);
    const byLot = report("movimientos", { query: sample.lot });
    expect(new Set(column(byLot, "lote"))).toEqual(new Set([sample.lot]));
  });

  it("traspasos cuenta en tránsito, recibidas y con diferencia", () => {
    const data = report("traspasos");
    expect(data.rows).toHaveLength(S.transfers.length);
    const count = (label: string) => data.kpis.find((k) => k.label === label)!.value;
    expect(count("En tránsito") + count("Recibidas") + count("Con diferencia")).toBe(S.transfers.length);
    expect(count("En tránsito")).toBe(S.transfers.filter((t) => t.status === "transit").length);
    const leon = report("traspasos", { site: "LEO" });
    expect(leon.rows.length).toBeLessThan(data.rows.length);
  });

  it("consumos suma las piezas de remisiones y salidas por sede y servicio", () => {
    const data = report("consumos");
    const used = S.movements.filter((m) => m.type === "REM" || m.type === "SAL").reduce((t, m) => t + m.qty, 0);
    expect(sum(column(data, "piezas"))).toBe(used);
    expect(data.kpis.find((k) => k.label === "Procedimientos")!.value).toBe(S.issues.length);
    expect(new Set(column(data, "servicio"))).toEqual(new Set(["Hemodinamia"]));
  });

  it("valor económico cuadra con el valor del inventario y cambia con el método de valuación", () => {
    const data = report("valor");
    expect(sum(column(data, "valor"))).toBeCloseTo(C.value(), 0);
    expect(sum(column(report("valor", { site: "CED" }), "valor"))).toBeCloseTo(C.value("CED"), 0);
    const last = calc(S, { ...DEFAULT_CONFIG, valuation: "last" });
    const other = buildReport("valor", S, last, all, context);
    expect(sum(column(other, "valor"))).toBeCloseTo(last.value(), 0);
    expect(sum(column(other, "valor"))).not.toBeCloseTo(C.value(), 0);
  });
});

describe("exportación a ALPHA", () => {
  it("arma las hojas anunciadas, con encabezados y renglones del mismo ancho", async () => {
    const { ALPHA_SHEETS, buildAlphaExport, countTxt } = await import("./alpha-export");
    const sheets = buildAlphaExport(S, C, { period: "all", capturedOnly: false }, context.describe);
    expect(sheets.map((s) => s.name)).toEqual(ALPHA_SHEETS.map(([name]) => name));
    for (const sheet of sheets) for (const row of sheet.rows.slice(0, 30)) expect(row).toHaveLength(sheet.rows[0].length);
    expect(sheets[0].rows).toHaveLength(S.movements.length + 1);
    expect(buildAlphaExport(S, C, { period: "all", capturedOnly: true }, context.describe)[0].rows).toHaveLength(1);
    expect(buildAlphaExport(S, C, { period: "7", capturedOnly: false }, context.describe)[0].rows.length).toBeLessThan(sheets[0].rows.length);

    const txt = countTxt(C, "LEO");
    const lines = txt.trimEnd().split("\r\n");
    expect(lines).toHaveLength(C.lots.filter((l) => l.site === "LEO").length);
    expect(lines[0]).toMatch(/^[^\t]+\t[^\t]+\t\d{4}-\d{2}-\d{2}\t\d+$/);
    expect(lines.reduce((t, line) => t + Number(line.split("\t")[3]), 0)).toBe(C.sites.LEO.pieces);
  });
});
