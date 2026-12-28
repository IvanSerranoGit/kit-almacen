// Inventarios: calendario de conteos cíclicos, cargas iniciales por autorizar y etiquetas de las solicitudes.

import { FAMILY_BY_KEY, START, TODAY, monthDay, type Adjustment, type Count, type Operation, type SimState, type SiteKey } from "@/lib/engine";
import type { ImportRecord } from "@/lib/catalog-store";

const DAY_MS = 864e5;

/** Día de la simulación de una fecha AAAA-MM-DD. */
export const dayOfIso = (iso: string): number => Math.round((Date.parse(`${iso}T00:00:00Z`) - START) / DAY_MS);

export interface CountSchedule {
  site: SiteKey;
  cutoffDay: number;
  /** Día en que toca el conteo de este ciclo: el siguiente al corte más reciente. */
  due: number;
  /** Día en que toca el siguiente conteo. */
  next: number;
  /** Conteo de este ciclo, si ya se hizo. */
  done?: Count;
  /** Último conteo de la sede, de cualquier ciclo. */
  last?: Count;
}

/** Calendario del conteo mensual de una sede: toca el día siguiente a su corte. */
export function countSchedule(S: Pick<SimState, "counts">, site: SiteKey, cutoffDay: number, today: number = TODAY): CountSchedule {
  let due = today;
  while (monthDay(due - 1) !== cutoffDay && due > today - 32) due--;
  let next = today + 1;
  while (monthDay(next - 1) !== cutoffDay && next < today + 33) next++;
  const own = S.counts.filter((c) => c.site === site);
  return { site, cutoffDay, due, next, done: own.findLast((c) => c.day >= due), last: own.at(-1) };
}

export const scopeLabel = (scope: Count["scope"]): string => (scope === "total" ? "Todo el almacén" : FAMILY_BY_KEY[scope].name);

export const ADJUSTMENT_LABEL: Record<Adjustment["kind"], string> = { count: "Ajuste de conteo", writeoff: "Baja de lote vencido", difference: "Ajuste por diferencia aclarada" };

/** Cargas de existencias que siguen en revisión: las que Gerencia todavía no decide. */
export const pendingLoads = (imports: ImportRecord[], S: Pick<SimState, "initialLoads">): ImportRecord[] =>
  imports.filter((r) => r.load && r.site && !S.initialLoads.some((l) => l.folio === r.folio));

type LoadDecision = Extract<Operation, { kind: "CIN" }>;

/** Operación con que Gerencia autoriza o rechaza una carga inicial. */
export function loadDecision(record: ImportRecord, approved: boolean, user: string): Omit<LoadDecision, "minute"> {
  const load = record.load!;
  return {
    kind: "CIN",
    load: record.folio,
    site: record.site!,
    file: record.file,
    countDay: dayOfIso(load.countDate),
    responsible: load.responsible,
    method: load.method,
    requestedBy: record.user,
    requestedDay: record.day,
    requestedMinute: record.minute,
    rejected: record.rejected,
    lots: load.lots.map((l) => ({ ref: l.ref, lot: l.lot, expiry: dayOfIso(l.expiry), qty: l.qty, cost: l.cost })),
    approved,
    user,
  };
}
