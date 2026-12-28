// Resúmenes que comparten las pantallas de Inicio.

import { FAMILIES, TODAY, type SimState, type SiteKey } from "@/lib/engine";
import { ITEM_BY_REF } from "@/lib/engine";

/** "León y Pachuca", o "León, Pachuca y 2 más". */
export const namesOf = (names: string[]): string => (names.length <= 2 ? names.join(" y ") : `${names.slice(0, 2).join(", ")} y ${names.length - 2} más`);

/** Piezas consumidas por familia en los últimos `days` días, en una sede o en toda la red. */
export function usedByFamily(S: SimState, site?: SiteKey | null, days = 30): { name: string; value: number }[] {
  const totals = new Map<string, number>();
  for (const m of S.movements) {
    if ((m.type !== "REM" && m.type !== "SAL") || m.day <= TODAY - days || (site && m.site !== site)) continue;
    const family = ITEM_BY_REF[m.ref].family;
    totals.set(family, (totals.get(family) ?? 0) + m.qty);
  }
  return FAMILIES.map((f) => ({ name: f.name, value: totals.get(f.key) ?? 0 })).filter((r) => r.value > 0);
}

/** Procedimientos (remisiones y salidas) de una sede en los últimos `days` días. */
export const proceduresOf = (S: SimState, site: SiteKey, days = 30): number => S.issues.filter((i) => i.site === site && i.day > TODAY - days).length;

/** Piezas de un documento con renglones. */
export const piecesOf = (lines: { qty: number }[]): number => lines.reduce((t, l) => t + l.qty, 0);
