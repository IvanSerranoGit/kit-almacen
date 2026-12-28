// Cálculos al día de trabajo sobre el estado de la simulación.
// Todo lo que depende de un valor "Por confirmar" lo recibe por la configuración.

import { FAMILIES, HISTORY_DAYS, ITEM_BY_REF, SITES, TODAY, WAREHOUSE_BY_KEY, type FamilyKey, type SiteKey } from "./data";
import { DEFAULT_CONFIG } from "./config";
import type { Calc, Config, LotRow, SimState, SiteSummary } from "./types";

const WEEKS = HISTORY_DAYS / 7;

export function calc(S: SimState, config: Config = DEFAULT_CONFIG): Calc {
  const ranges = config.expiryRanges;
  const firstRange = ranges[0] ?? 0;
  const bySite = <V>(make: (site: SiteKey) => V) => Object.fromEntries(SITES.map((s) => [s.key, make(s.key)])) as Record<SiteKey, V>;

  const sites = bySite<SiteSummary>((site) => ({ site, pieces: 0, refs: 0, lots: 0, used30: 0, expired: 0, expiring: 0 }));
  const families = Object.fromEntries(FAMILIES.map((f) => [f.key, 0])) as Record<FamilyKey, number>;
  const lots: LotRow[] = [];
  const refs = new Set<string>();

  for (const [stockKey, list] of S.stock) {
    if (!list.length) continue;
    const separator = stockKey.indexOf("|");
    const warehouse = stockKey.slice(0, separator);
    const ref = stockKey.slice(separator + 1);
    const site = WAREHOUSE_BY_KEY[warehouse].site;
    const summary = sites[site];
    summary.refs++;
    refs.add(ref);
    for (const l of list) {
      const daysLeft = l.expiry - TODAY;
      const range = daysLeft < 0 ? 0 : (ranges.find((limit) => daysLeft <= limit) ?? null);
      lots.push({ site, warehouse, ref, lot: l.lot, expiry: l.expiry, daysLeft, qty: l.qty, cost: l.cost, range });
      summary.pieces += l.qty;
      summary.lots++;
      if (daysLeft < 0) summary.expired++;
      else if (daysLeft <= firstRange) summary.expiring++;
      families[ITEM_BY_REF[ref].family] += l.qty;
    }
  }
  lots.sort((x, y) => x.expiry - y.expiry || (x.ref < y.ref ? -1 : x.ref > y.ref ? 1 : 0) || (x.site < y.site ? -1 : 1));

  const weekly = Array.from({ length: WEEKS }, (_, i) => ({ startDay: i * 7, bySite: bySite(() => 0) }));
  let used30 = 0;
  let usedPrevious30 = 0;
  for (const m of S.movements) {
    if (m.type !== "REM" && m.type !== "SAL") continue;
    weekly[Math.min(WEEKS - 1, Math.floor(m.day / 7))].bySite[m.site] += m.qty;
    if (m.day > TODAY - 30) {
      used30 += m.qty;
      sites[m.site].used30 += m.qty;
    } else if (m.day > TODAY - 60) usedPrevious30 += m.qty;
  }

  // Costo por referencia: promedio ponderado de sus entradas, o el de la entrada más reciente.
  const costs = new Map<string, { qty: number; amount: number; lastDay: number; last: number }>();
  for (const lot of S.lots.values()) {
    if (!lot.entered) continue;
    const c = costs.get(lot.ref) ?? { qty: 0, amount: 0, lastDay: -1, last: lot.cost };
    c.qty += lot.entered;
    c.amount += lot.entered * lot.cost;
    if (lot.entryDay >= c.lastDay) {
      c.lastDay = lot.entryDay;
      c.last = lot.cost;
    }
    costs.set(lot.ref, c);
  }
  const unitCost = (ref: string): number => {
    const c = costs.get(ref);
    if (!c) return ITEM_BY_REF[ref]?.cost ?? 0;
    return config.valuation === "last" ? c.last : c.amount / c.qty;
  };
  const value = (site?: SiteKey) => lots.reduce((t, l) => t + (!site || l.site === site ? l.qty * unitCost(l.ref) : 0), 0);

  let inTransit = 0;
  for (const t of S.transfers) if (t.status === "transit") for (const l of t.lines) inTransit += l.qty;

  return {
    lots,
    expiry: {
      expired: lots.filter((l) => l.range === 0),
      ranges: ranges.map((limit) => ({ limit, lots: lots.filter((l) => l.range === limit) })),
    },
    sites,
    families,
    weekly,
    kpi: { pieces: lots.reduce((t, l) => t + l.qty, 0), refs: refs.size, inTransit, used30, usedPrevious30 },
    unitCost,
    value,
  };
}
