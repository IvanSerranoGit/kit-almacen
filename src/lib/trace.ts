// Trazabilidad: dónde está hoy cada pieza de un lote y toda su historia (docs/05-indicaciones-diart.md).
// Puro, sin React: se calcula sobre el estado de la simulación.

import { TODAY, WAREHOUSE_BY_KEY, type Lot, type Movement, type MovementType, type SimState, type SiteKey, type WarehouseKey } from "@/lib/engine";

/** Movimientos que suman piezas a la sede; los demás restan. */
const INBOUND: ReadonlySet<MovementType> = new Set<MovementType>(["INI", "ENT", "REC", "AJE"]);
export const isInbound = (type: MovementType): boolean => INBOUND.has(type);
/** Cantidad con signo: positiva si entra a la sede, negativa si sale. */
export const signedQty = (m: Pick<Movement, "type" | "qty">): number => (isInbound(m.type) ? m.qty : -m.qty);

export const lotKey = (ref: string, lot: string): string => `${ref}|${lot}`;

export interface LotLocation {
  site: SiteKey;
  warehouse: WarehouseKey;
  qty: number;
}

export interface LotInTransit {
  transfer: string;
  origin: SiteKey;
  dest: SiteKey;
  qty: number;
  arrivalDay: number;
}

export interface LotDifference {
  folio: string;
  transfer: string;
  /** Sede que recibió de menos. */
  site: SiteKey;
  qty: number;
  /** Por aclarar · apareció en el origen · se dio por perdida. */
  status: "open" | "found" | "loss";
}

export interface LotTrace {
  lot: Lot;
  /** Días para caducar (negativo si ya venció). */
  daysLeft: number;
  /** Dónde hay piezas hoy. */
  locations: LotLocation[];
  inTransit: LotInTransit[];
  differences: LotDifference[];
  totals: {
    /** Piezas que entraron a la red: carga inicial y compras. */
    entered: number;
    /** En existencia en alguna sede. */
    onHand: number;
    inTransit: number;
    /** Usadas en procedimientos (remisiones y salidas). */
    used: number;
    /** Bajas de vencido. */
    writtenOff: number;
    /** Ajustes autorizados que sumaron y que restaron. */
    adjustedIn: number;
    adjustedOut: number;
    /** Diferencias de recepción todavía por aclarar. */
    unresolved: number;
    /** Diferencias que se dieron por perdidas. */
    lost: number;
  };
  /** Todos los movimientos del lote, del más antiguo al más reciente. */
  history: Movement[];
}

/** Rastreo de un lote; `null` si la referencia no tiene ese lote. */
export function traceLot(S: SimState, ref: string, lot: string): LotTrace | null {
  const record = S.lots.get(lotKey(ref, lot));
  if (!record) return null;

  const history = S.movements.filter((m) => m.ref === ref && m.lot === lot).sort((a, b) => a.day - b.day || a.minute - b.minute || a.id - b.id);
  const sum = (...types: MovementType[]) => history.reduce((t, m) => t + (types.includes(m.type) ? m.qty : 0), 0);

  const locations: LotLocation[] = [];
  for (const [stockKey, list] of S.stock) {
    const separator = stockKey.indexOf("|");
    if (stockKey.slice(separator + 1) !== ref) continue;
    const warehouse = stockKey.slice(0, separator);
    for (const l of list) if (l.lot === lot && l.qty > 0) locations.push({ site: WAREHOUSE_BY_KEY[warehouse].site, warehouse, qty: l.qty });
  }
  locations.sort((a, b) => b.qty - a.qty || (a.site < b.site ? -1 : 1));

  const inTransit: LotInTransit[] = [];
  for (const t of S.transfers) {
    if (t.status !== "transit") continue;
    const qty = t.lines.reduce((total, l) => total + (l.ref === ref && l.lot === lot ? l.qty : 0), 0);
    if (qty) inTransit.push({ transfer: t.folio, origin: t.origin, dest: t.dest, qty, arrivalDay: t.arrivalDay });
  }

  const differences: LotDifference[] = [];
  for (const d of S.differences) {
    const qty = d.lines.reduce((total, l) => total + (l.ref === ref && l.lot === lot ? l.qty : 0), 0);
    if (qty) differences.push({ folio: d.folio, transfer: d.transfer, site: d.site, qty, status: d.status === "open" ? "open" : (d.resolution ?? "loss") });
  }
  const differenceQty = (status: LotDifference["status"]) => differences.reduce((t, d) => t + (d.status === status ? d.qty : 0), 0);

  return {
    lot: record,
    daysLeft: record.expiry - TODAY,
    locations,
    inTransit,
    differences,
    totals: {
      entered: sum("INI", "ENT"),
      onHand: locations.reduce((t, l) => t + l.qty, 0),
      inTransit: inTransit.reduce((t, l) => t + l.qty, 0),
      used: sum("REM", "SAL"),
      writtenOff: sum("BAJ"),
      adjustedIn: sum("AJE"),
      adjustedOut: sum("AJS"),
      unresolved: differenceQty("open"),
      lost: differenceQty("loss"),
    },
    history,
  };
}

export interface LotMatch {
  ref: string;
  lot: string;
  expiry: number;
  /** Piezas en existencia en toda la red (0 si el lote ya se agotó). */
  onHand: number;
}

const normalize = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/**
 * Busca lotes por número de lote, por referencia o por las palabras de `describe` (la descripción del artículo).
 * Incluye los lotes agotados: en un retiro de producto importa también lo que ya se usó.
 */
export function searchLots(S: SimState, query: string, describe: (ref: string) => string = () => "", limit = 50): { matches: LotMatch[]; total: number } {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return { matches: [], total: 0 };

  const onHand = new Map<string, number>();
  for (const [stockKey, list] of S.stock) {
    const ref = stockKey.slice(stockKey.indexOf("|") + 1);
    for (const l of list) onHand.set(lotKey(ref, l.lot), (onHand.get(lotKey(ref, l.lot)) ?? 0) + l.qty);
  }

  const descriptions = new Map<string, string>();
  const matches: LotMatch[] = [];
  for (const [key, lot] of S.lots) {
    // Un lote que nunca entró a la red no tiene nada que rastrear.
    if (!lot.entered && lot.entryDay === 0) continue;
    let description = descriptions.get(lot.ref);
    if (description === undefined) descriptions.set(lot.ref, (description = normalize(describe(lot.ref))));
    const text = `${normalize(lot.lot)} ${normalize(lot.ref)} ${description}`;
    if (words.every((w) => text.includes(w))) matches.push({ ref: lot.ref, lot: lot.lot, expiry: lot.expiry, onHand: onHand.get(key) ?? 0 });
  }
  // Primero el lote exacto, luego lo que tiene existencia y lo que caduca antes.
  const exact = normalize(query);
  matches.sort((a, b) => Number(normalize(b.lot) === exact) - Number(normalize(a.lot) === exact) || Number(b.onHand > 0) - Number(a.onHand > 0) || a.expiry - b.expiry || (a.ref < b.ref ? -1 : 1));
  return { matches: matches.slice(0, limit), total: matches.length };
}
