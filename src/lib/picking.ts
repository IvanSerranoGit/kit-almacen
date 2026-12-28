// Elección de lotes y seguimiento de documentos del surtido (docs/01-producto.md §3). Puro, sin React.

import { SITE_BY_KEY, TODAY, type LotStock, type Requirement, type SimState, type Stamp } from "@/lib/engine";

/** Piezas elegidas por lote. */
export type Allocation = Record<string, number>;

/** Lotes que se pueden usar hoy: con existencia y sin vencer, del que caduca primero al último. */
export const usableLots = (lots: LotStock[], day: number = TODAY): LotStock[] => lots.filter((l) => l.qty > 0 && l.expiry >= day).sort((a, b) => a.expiry - b.expiry);

/** Sugerencia del sistema: tomar primero del lote que caduca antes, hasta completar o agotar. */
export function suggestLots(lots: LotStock[], qty: number, day: number = TODAY): Allocation {
  const out: Allocation = {};
  let rest = Math.max(0, qty);
  for (const l of usableLots(lots, day)) {
    if (rest <= 0) break;
    const taken = Math.min(l.qty, rest);
    out[l.lot] = taken;
    rest -= taken;
  }
  return out;
}

export const allocated = (allocation: Allocation): number => Object.values(allocation).reduce((t, n) => t + n, 0);

/** Verdadero si la elección es exactamente la que sugiere el sistema. */
export function isSuggested(lots: LotStock[], allocation: Allocation, day: number = TODAY): boolean {
  const suggestion = suggestLots(lots, allocated(allocation), day);
  const keys = new Set([...Object.keys(suggestion), ...Object.keys(allocation)]);
  for (const k of keys) if ((suggestion[k] ?? 0) !== (allocation[k] ?? 0)) return false;
  return true;
}

/** Renglones por lote listos para una operación; descarta los que quedaron en cero. */
export const toPickLines = (ref: string, allocation: Allocation): { ref: string; lot: string; qty: number }[] =>
  Object.entries(allocation)
    .filter(([, qty]) => qty > 0)
    .map(([lot, qty]) => ({ ref, lot, qty }));

export type TimelineState = "done" | "current" | "todo";

export interface TimelineStep {
  key: string;
  /** Qué pasó o qué falta: «Autorizado», «Por surtir en CEDIS». */
  title: string;
  /** Documento ligado, si ya existe. */
  folio?: string;
  detail?: string;
  stamp?: Stamp;
  state: TimelineState;
}

/**
 * Línea de tiempo de un requerimiento: cada paso con su documento ligado
 * (registro, autorización, surtido, transferencia, recepción y diferencia) y lo que falta.
 */
export function requirementTimeline(S: SimState, r: Requirement): TimelineStep[] {
  const supply = r.supply ? S.supplies.find((x) => x.folio === r.supply) : undefined;
  const transfer = r.transfer ? S.transfers.find((x) => x.folio === r.transfer) : undefined;
  const reception = transfer?.reception ? S.receptions.find((x) => x.folio === transfer.reception) : undefined;
  const difference = reception?.difference ? S.differences.find((x) => x.folio === reception.difference) : undefined;
  const site = SITE_BY_KEY[r.site].shortName;
  const pieces = (n: number) => `${n} ${n === 1 ? "pieza" : "piezas"}`;

  const steps: TimelineStep[] = [
    { key: "registered", title: "Registrado", folio: r.folio, detail: `Folio de ALPHA, ${r.origin === "import" ? "importado de un archivo" : "capturado a mano"} en ${site}`, stamp: { day: r.day, minute: r.minute, user: r.user }, state: "done" },
  ];
  steps.push(r.authorized ? { key: "authorized", title: "Autorizado", detail: "Gerencia de almacén", stamp: r.authorized, state: "done" } : { key: "authorized", title: "Por autorizar", detail: "Lo autoriza Gerencia de almacén", state: "current" });

  if (supply && transfer) {
    const sent = transfer.lines.reduce((t, l) => t + l.qty, 0);
    steps.push({
      key: "supplied",
      title: r.partial ? "Surtido parcial" : "Surtido",
      folio: supply.folio,
      detail: `${pieces(sent)} por lote${supply.reason ? ` · ${supply.reason}` : ""}`,
      stamp: { day: supply.day, minute: supply.minute, user: supply.user },
      state: "done",
    });
    steps.push({
      key: "transit",
      title: reception ? "Transferencia enviada" : "En tránsito",
      folio: transfer.folio,
      detail: reception ? `De CEDIS a ${site}` : `De CEDIS a ${site}; no suma a ninguna sede hasta recibirse`,
      stamp: { day: transfer.day, minute: transfer.minute, user: transfer.user },
      state: reception ? "done" : "current",
    });
  } else steps.push({ key: "supplied", title: "Por surtir en CEDIS", detail: "CEDIS elige los lotes y envía la transferencia", state: r.authorized ? "current" : "todo" });

  if (reception) {
    steps.push({
      key: "received",
      title: difference ? "Recibido con diferencia" : "Recibido",
      folio: reception.folio,
      detail: difference ? `Faltaron ${pieces(difference.lines.reduce((t, l) => t + l.qty, 0))}` : "Completo, confirmado por lote",
      stamp: { day: reception.day, minute: reception.minute, user: reception.user },
      state: "done",
    });
    if (difference)
      steps.push(
        difference.status === "open"
          ? { key: "difference", title: "Diferencia por aclarar", folio: difference.folio, detail: "CEDIS la aclara: apareció en el origen o se da por perdida", state: "current" }
          : {
              key: "difference",
              title: "Diferencia aclarada",
              folio: difference.folio,
              detail: difference.resolution === "found" ? `Apareció en el origen${difference.adjustment ? ` · ajuste ${difference.adjustment}` : ""}` : "Se dio por perdida",
              stamp: difference.resolved,
              state: "done",
            },
      );
  } else steps.push({ key: "received", title: "Por recibir en la sede", detail: "La sede confirma por lote lo que llegó", state: "todo" });

  steps.push(r.status === "closed" ? { key: "closed", title: "Cerrado", state: "done" } : { key: "closed", title: "Por cerrar", detail: "Se cierra al recibir completo o al aclarar la diferencia", state: "todo" });
  return steps;
}

/** Rango de aviso de caducidad de un lote: 0 vencido, el límite del rango, o null si está fuera de los avisos. */
export const expiryRange = (expiry: number, ranges: number[], day: number = TODAY): number | null => {
  const daysLeft = expiry - day;
  return daysLeft < 0 ? 0 : (ranges.find((limit) => daysLeft <= limit) ?? null);
};
