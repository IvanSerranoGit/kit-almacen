// Los seis reportes de la etapa 1: una tabla, sus indicadores y una gráfica por reporte.
// Es código puro: la pantalla lo dibuja y la exportación a Excel usa las mismas columnas.

import { FAMILIES, FAMILY_BY_KEY, SITES, SITE_BY_KEY, TODAY, WAREHOUSE_BY_KEY, type Calc, type FamilyKey, type MovementType, type SimState, type SiteKey } from "@/lib/engine";
import { MOVEMENT_LABEL } from "@/lib/activity";
import { formatNumber, formatPieces } from "@/lib/format";

export type ReportKey = "existencias" | "caducidades" | "movimientos" | "traspasos" | "consumos" | "valor";
export type PeriodKey = "all" | "30" | "7";

export const REPORTS: { key: ReportKey; label: string; summary: string; usesPeriod: boolean }[] = [
  { key: "existencias", label: "Existencias", summary: "Piezas por sede, almacén, familia, referencia y lote, con caducidad.", usesPeriod: false },
  { key: "caducidades", label: "Caducidades", summary: "Lotes vencidos y por vencer, por rango de aviso y por sede.", usesPeriod: false },
  { key: "movimientos", label: "Movimientos", summary: "Kardex por referencia y lote, con el saldo después de cada movimiento.", usesPeriod: true },
  { key: "traspasos", label: "Traspasos", summary: "Transferencias por origen y destino: en tránsito, recibidas y con diferencia.", usesPeriod: true },
  { key: "consumos", label: "Consumos", summary: "Salidas y remisiones por sede, servicio y periodo, en piezas.", usesPeriod: true },
  { key: "valor", label: "Valor económico", summary: "Valor por sede y familia, con el método de valuación elegido.", usesPeriod: false },
];
export const isReportKey = (value: string): value is ReportKey => REPORTS.some((r) => r.key === value);

export const PERIOD_OPTIONS: { value: PeriodKey; label: string }[] = [
  { value: "all", label: "13 semanas" },
  { value: "30", label: "Últimos 30 días" },
  { value: "7", label: "Últimos 7 días" },
];

export interface ReportFilters {
  /** Sede (y su almacén); null es toda la red. */
  site: SiteKey | null;
  family: FamilyKey | "all";
  period: PeriodKey;
  /** Solo en movimientos: kardex de una referencia o de un lote. */
  query?: string;
}

/** `date` guarda el día de la simulación; `money`, pesos. */
export type CellKind = "text" | "number" | "date" | "money";
export type Cell = string | number | null;

export interface ReportColumn {
  key: string;
  label: string;
  kind: CellKind;
  /** Ancho relativo en la tabla de escritorio; sin valor, la columna solo va al Excel. */
  width?: number;
}

export interface ReportKpi {
  label: string;
  value: number;
  kind: "number" | "money";
  note?: string;
}

export interface ReportData {
  columns: ReportColumn[];
  rows: Cell[][];
  kpis: ReportKpi[];
  chart: { title: string; measure: string; kind: "number" | "money"; rows: { name: string; value: number }[] };
  /** Cómo se resume un renglón en pantallas angostas: columnas del título, del detalle y de la cifra. */
  compact: { title: string[]; meta: string[]; value: string };
  /** Nombre de lo que cuenta cada renglón. */
  unit: [one: string, many: string];
}

export interface ReportContext {
  describe(ref: string): string;
  familyOf(ref: string): FamilyKey | undefined;
  /** Rangos de aviso de caducidad, en días. */
  ranges: number[];
}

const col = (key: string, label: string, kind: CellKind = "text", width?: number): ReportColumn => ({ key, label, kind, width });
const siteName = (site: SiteKey) => SITE_BY_KEY[site].shortName;
const warehouseName = (key: string) => WAREHOUSE_BY_KEY[key]?.name ?? key;
const sinceOf = (period: PeriodKey) => (period === "all" ? -Infinity : TODAY - Number(period));
const bySite = <T>(rows: T[], siteOf: (row: T) => SiteKey, valueOf: (row: T) => number) => {
  const totals = new Map<SiteKey, number>();
  for (const row of rows) totals.set(siteOf(row), (totals.get(siteOf(row)) ?? 0) + valueOf(row));
  return SITES.filter((s) => totals.get(s.key)).map((s) => ({ name: s.shortName, value: totals.get(s.key)! }));
};
const byFamily = <T>(rows: T[], familyOf: (row: T) => FamilyKey | undefined, valueOf: (row: T) => number) => {
  const totals = new Map<FamilyKey, number>();
  for (const row of rows) {
    const family = familyOf(row);
    if (family) totals.set(family, (totals.get(family) ?? 0) + valueOf(row));
  }
  return FAMILIES.filter((f) => totals.get(f.key)).map((f) => ({ name: f.name, value: totals.get(f.key)! }));
};
const familyName = (key: FamilyKey | undefined) => (key ? FAMILY_BY_KEY[key].name : "Sin familia");

export const rangeName = (range: number | null, ranges: number[]): string => {
  if (range === 0) return "Vencido";
  if (range === null) return "Fuera de aviso";
  const index = ranges.indexOf(range);
  return index <= 0 ? `Vence en ${range} días o menos` : `Vence en ${ranges[index - 1] + 1} a ${range} días`;
};

const TRANSFER_STATUS = { transit: "En tránsito", received: "Recibida", difference: "Con diferencia" } as const;
const INBOUND: MovementType[] = ["INI", "ENT", "REC", "AJE"];

/** Arma el reporte con los filtros. La sede filtra también su almacén (hoy cada sede tiene uno). */
export function buildReport(key: ReportKey, S: SimState, C: Calc, filters: ReportFilters, context: ReportContext): ReportData {
  const { site, family } = filters;
  const since = sinceOf(filters.period);
  const inFamily = (ref: string) => family === "all" || context.familyOf(ref) === family;
  const inSite = (s: SiteKey) => !site || s === site;

  switch (key) {
    case "existencias": {
      const lots = C.lots.filter((l) => inSite(l.site) && inFamily(l.ref)).sort((a, b) => (a.site === b.site ? (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.expiry - b.expiry) : SITES.findIndex((s) => s.key === a.site) - SITES.findIndex((s) => s.key === b.site)));
      return {
        columns: [col("sede", "Sede", "text", 1.1), col("almacen", "Almacén"), col("familia", "Familia", "text", 1.1), col("referencia", "Referencia", "text", 1.4), col("descripcion", "Descripción", "text", 3), col("lote", "Lote", "text", 1.1), col("caducidad", "Caducidad", "date", 1.2), col("dias", "Días para caducar", "number"), col("piezas", "Piezas", "number", 0.8)],
        rows: lots.map((l) => [siteName(l.site), warehouseName(l.warehouse), familyName(context.familyOf(l.ref)), l.ref, context.describe(l.ref), l.lot, l.expiry, l.daysLeft, l.qty]),
        kpis: [
          { label: "Piezas", value: lots.reduce((t, l) => t + l.qty, 0), kind: "number" },
          { label: "Referencias", value: new Set(lots.map((l) => l.ref)).size, kind: "number" },
          { label: "Lotes", value: lots.length, kind: "number" },
          { label: "Sedes con existencia", value: new Set(lots.map((l) => l.site)).size, kind: "number" },
        ],
        chart: site ? { title: "Piezas por familia", measure: "Piezas", kind: "number", rows: byFamily(lots, (l) => context.familyOf(l.ref), (l) => l.qty) } : { title: "Piezas por sede", measure: "Piezas", kind: "number", rows: bySite(lots, (l) => l.site, (l) => l.qty) },
        compact: { title: ["referencia", "lote"], meta: ["descripcion", "sede", "caducidad"], value: "piezas" },
        unit: ["lote", "lotes"],
      };
    }
    case "caducidades": {
      const lots = [...C.expiry.expired, ...C.expiry.ranges.flatMap((r) => r.lots)].filter((l) => inSite(l.site) && inFamily(l.ref));
      const pieces = (range: number) => lots.filter((l) => l.range === range).reduce((t, l) => t + l.qty, 0);
      const groups = [0, ...context.ranges];
      return {
        columns: [col("estado", "Aviso", "text", 2), col("sede", "Sede", "text", 1.1), col("almacen", "Almacén"), col("familia", "Familia"), col("referencia", "Referencia", "text", 1.4), col("descripcion", "Descripción", "text", 3), col("lote", "Lote", "text", 1.1), col("caducidad", "Caducidad", "date", 1.2), col("dias", "Días para caducar", "number", 0.8), col("piezas", "Piezas", "number", 0.8)],
        rows: lots.map((l) => [rangeName(l.range, context.ranges), siteName(l.site), warehouseName(l.warehouse), familyName(context.familyOf(l.ref)), l.ref, context.describe(l.ref), l.lot, l.expiry, l.daysLeft, l.qty]),
        kpis: groups.slice(0, 4).map((range) => ({ label: rangeName(range, context.ranges), value: lots.filter((l) => l.range === range).length, kind: "number" as const, note: formatPieces(pieces(range)) })),
        chart: { title: "Piezas por aviso", measure: "Piezas", kind: "number", rows: groups.map((range) => ({ name: range === 0 ? "Vencido" : `≤ ${range} días`, value: pieces(range) })).filter((r) => r.value) },
        compact: { title: ["referencia", "lote"], meta: ["estado", "descripcion", "sede", "caducidad"], value: "piezas" },
        unit: ["lote", "lotes"],
      };
    }
    case "movimientos": {
      const text = (filters.query ?? "").trim().toUpperCase();
      const movements = S.movements.filter((m) => m.day > since && inSite(m.site) && inFamily(m.ref) && (!text || m.ref.includes(text) || m.lot.includes(text)));
      const rows = [...movements].sort((a, b) => b.day - a.day || b.minute - a.minute || b.id - a.id);
      const inbound = movements.filter((m) => INBOUND.includes(m.type)).reduce((t, m) => t + m.qty, 0);
      const outbound = movements.reduce((t, m) => t + m.qty, 0) - inbound;
      const perType = new Map<MovementType, number>();
      for (const m of movements) perType.set(m.type, (perType.get(m.type) ?? 0) + m.qty);
      return {
        columns: [col("fecha", "Fecha", "date", 1.1), col("hora", "Hora"), col("folio", "Folio", "text", 1.3), col("tipo", "Movimiento", "text", 2.2), col("sede", "Sede", "text", 1), col("almacen", "Almacén"), col("referencia", "Referencia", "text", 1.4), col("descripcion", "Descripción"), col("lote", "Lote", "text", 1.1), col("caducidad", "Caducidad", "date"), col("entrada", "Entrada", "number", 0.8), col("salida", "Salida", "number", 0.8), col("saldo_lote", "Saldo lote", "number", 1), col("saldo_referencia", "Saldo referencia", "number", 1.4), col("origen", "Documento origen"), col("usuario", "Responsable")],
        rows: rows.map((m) => {
          const entry = INBOUND.includes(m.type);
          return [m.day, `${String(Math.floor(m.minute / 60)).padStart(2, "0")}:${String(m.minute % 60).padStart(2, "0")}`, m.folio, MOVEMENT_LABEL[m.type], siteName(m.site), warehouseName(m.warehouse), m.ref, context.describe(m.ref), m.lot, m.expiry, entry ? m.qty : null, entry ? null : m.qty, m.lotBalance, m.balance, m.source ?? null, m.user];
        }),
        kpis: [
          { label: "Movimientos", value: movements.length, kind: "number" },
          { label: "Piezas que entraron", value: inbound, kind: "number" },
          { label: "Piezas que salieron", value: outbound, kind: "number" },
          { label: "Lotes con movimiento", value: new Set(movements.map((m) => `${m.ref}|${m.lot}`)).size, kind: "number" },
        ],
        chart: { title: "Piezas por tipo de movimiento", measure: "Piezas", kind: "number", rows: (Object.keys(MOVEMENT_LABEL) as MovementType[]).filter((t) => perType.get(t)).map((t) => ({ name: MOVEMENT_LABEL[t], value: perType.get(t)! })) },
        compact: { title: ["tipo"], meta: ["referencia", "lote", "folio", "fecha", "sede"], value: "saldo_lote" },
        unit: ["movimiento", "movimientos"],
      };
    }
    case "traspasos": {
      const rows = S.transfers
        .filter((t) => t.day > since && (!site || t.origin === site || t.dest === site))
        .map((t) => {
          const lines = t.lines.filter((l) => inFamily(l.ref));
          const sent = lines.reduce((x, l) => x + l.qty, 0);
          const closed = t.status !== "transit";
          const received = closed ? lines.reduce((x, l) => x + (l.received ?? l.qty), 0) : null;
          return { t, lots: lines.length, sent, received, missing: received === null ? null : sent - received };
        })
        .filter((r) => r.lots > 0)
        .sort((a, b) => b.t.day - a.t.day || b.t.minute - a.t.minute);
      const receptionOf = new Map(S.receptions.map((r) => [r.folio, r]));
      return {
        columns: [col("folio", "Folio", "text", 1.1), col("tipo", "Tipo", "text", 1.5), col("origen", "Origen", "text", 1), col("destino", "Destino", "text", 1), col("salida", "Salida", "date", 1.1), col("estado", "Estado", "text", 1.3), col("lotes", "Lotes", "number"), col("enviadas", "Piezas enviadas", "number", 1), col("recibidas", "Piezas recibidas", "number", 1), col("diferencia", "Diferencia", "number", 0.9), col("recepcion", "Recepción"), col("fecha_recepcion", "Fecha de recepción", "date"), col("envio", "Envió")],
        rows: rows.map(({ t, lots, sent, received, missing }) => {
          const reception = t.reception ? receptionOf.get(t.reception) : undefined;
          return [t.folio, t.kind === "direct" ? "Traspaso entre sedes" : "Surtido de CEDIS", siteName(t.origin), siteName(t.dest), t.day, TRANSFER_STATUS[t.status], lots, sent, received, missing, t.reception ?? null, reception?.day ?? null, t.user];
        }),
        kpis: [
          { label: "Transferencias", value: rows.length, kind: "number", note: `${formatNumber(rows.reduce((x, r) => x + r.sent, 0))} piezas enviadas` },
          { label: "En tránsito", value: rows.filter((r) => r.t.status === "transit").length, kind: "number" },
          { label: "Recibidas", value: rows.filter((r) => r.t.status === "received").length, kind: "number" },
          { label: "Con diferencia", value: rows.filter((r) => r.t.status === "difference").length, kind: "number", note: `${formatNumber(rows.reduce((x, r) => x + (r.missing ?? 0), 0))} piezas de menos` },
        ],
        chart: { title: "Piezas enviadas por destino", measure: "Piezas", kind: "number", rows: bySite(rows, (r) => r.t.dest, (r) => r.sent) },
        compact: { title: ["folio", "destino"], meta: ["tipo", "origen", "salida", "estado"], value: "enviadas" },
        unit: ["transferencia", "transferencias"],
      };
    }
    case "consumos": {
      const issues = S.issues.filter((i) => i.day > since && inSite(i.site));
      interface Group {
        site: SiteKey;
        service: string;
        remission: boolean;
        ref: string;
        qty: number;
        procedures: Set<string>;
      }
      const groups = new Map<string, Group>();
      const procedures = new Set<string>();
      for (const issue of issues)
        for (const line of issue.lines) {
          if (!inFamily(line.ref)) continue;
          const id = `${issue.site}|${issue.service}|${issue.kind}|${line.ref}`;
          let group = groups.get(id);
          if (!group) groups.set(id, (group = { site: issue.site, service: issue.service, remission: issue.kind === "remission", ref: line.ref, qty: 0, procedures: new Set() }));
          group.qty += line.qty;
          group.procedures.add(issue.folio);
          procedures.add(issue.folio);
        }
      const rows = [...groups.values()].sort((a, b) => SITES.findIndex((s) => s.key === a.site) - SITES.findIndex((s) => s.key === b.site) || b.qty - a.qty || (a.ref < b.ref ? -1 : 1));
      const pieces = rows.reduce((t, r) => t + r.qty, 0);
      return {
        columns: [col("sede", "Sede", "text", 1.1), col("servicio", "Servicio", "text", 1.2), col("tipo", "Tipo", "text", 1.2), col("familia", "Familia", "text", 1.1), col("referencia", "Referencia", "text", 1.4), col("descripcion", "Descripción", "text", 3), col("procedimientos", "Procedimientos", "number", 1), col("piezas", "Piezas", "number", 0.8)],
        rows: rows.map((r) => [siteName(r.site), r.service, r.remission ? "Remisión" : "Salida", familyName(context.familyOf(r.ref)), r.ref, context.describe(r.ref), r.procedures.size, r.qty]),
        kpis: [
          { label: "Piezas usadas", value: pieces, kind: "number" },
          { label: "Procedimientos", value: procedures.size, kind: "number" },
          { label: "Referencias usadas", value: new Set(rows.map((r) => r.ref)).size, kind: "number" },
          { label: "En remisiones", value: rows.filter((r) => r.remission).reduce((t, r) => t + r.qty, 0), kind: "number", note: "piezas con reposición de CEDIS" },
        ],
        chart: site ? { title: "Piezas usadas por familia", measure: "Piezas", kind: "number", rows: byFamily(rows, (r) => context.familyOf(r.ref), (r) => r.qty) } : { title: "Piezas usadas por sede", measure: "Piezas", kind: "number", rows: bySite(rows, (r) => r.site, (r) => r.qty) },
        compact: { title: ["referencia"], meta: ["descripcion", "sede", "servicio", "tipo"], value: "piezas" },
        unit: ["renglón", "renglones"],
      };
    }
    case "valor": {
      interface Group {
        site: SiteKey;
        family: FamilyKey | undefined;
        qty: number;
        refs: Set<string>;
        value: number;
      }
      const groups = new Map<string, Group>();
      for (const l of C.lots) {
        if (!inSite(l.site) || !inFamily(l.ref)) continue;
        const f = context.familyOf(l.ref);
        const id = `${l.site}|${f}`;
        let group = groups.get(id);
        if (!group) groups.set(id, (group = { site: l.site, family: f, qty: 0, refs: new Set(), value: 0 }));
        group.qty += l.qty;
        group.refs.add(l.ref);
        group.value += l.qty * C.unitCost(l.ref);
      }
      const order = (g: Group) => SITES.findIndex((s) => s.key === g.site) * 10 + FAMILIES.findIndex((f) => f.key === g.family);
      const rows = [...groups.values()].sort((a, b) => order(a) - order(b));
      const total = rows.reduce((t, r) => t + r.value, 0);
      const pieces = rows.reduce((t, r) => t + r.qty, 0);
      return {
        columns: [col("sede", "Sede", "text", 1.4), col("familia", "Familia", "text", 1.4), col("referencias", "Referencias", "number", 1), col("piezas", "Piezas", "number", 1), col("costo", "Costo promedio por pieza", "money", 1.5), col("valor", "Valor", "money", 1.4), col("participacion", "% del valor", "number")],
        rows: rows.map((r) => [siteName(r.site), familyName(r.family), r.refs.size, r.qty, Math.round((r.value / r.qty) * 100) / 100, Math.round(r.value * 100) / 100, total ? Math.round((r.value / total) * 1000) / 10 : 0]),
        kpis: [
          { label: "Valor del inventario", value: total, kind: "money" },
          { label: "Piezas", value: pieces, kind: "number" },
          { label: "Valor por pieza", value: pieces ? total / pieces : 0, kind: "money" },
          { label: "Referencias", value: new Set(rows.flatMap((r) => [...r.refs])).size, kind: "number" },
        ],
        chart: site ? { title: "Valor por familia", measure: "Valor", kind: "money", rows: byFamily(rows, (r) => r.family, (r) => r.value) } : { title: "Valor por sede", measure: "Valor", kind: "money", rows: bySite(rows, (r) => r.site, (r) => r.value) },
        compact: { title: ["sede", "familia"], meta: ["piezas", "referencias"], value: "valor" },
        unit: ["renglón", "renglones"],
      };
    }
  }
}
