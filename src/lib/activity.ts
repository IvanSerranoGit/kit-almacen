// Bitácora: un renglón por documento registrado, con quién y cuándo.

import { SITE_BY_KEY, type MovementType, type SimState, type SiteKey } from "@/lib/engine";
import { countOf } from "@/lib/format";

export type ActivityType = "requirement" | "authorization" | "supply" | "reception" | "difference" | "remission" | "issue" | "count" | "adjustment" | "purchase" | "purchase-receipt";

export interface ActivityEntry {
  key: string;
  day: number;
  minute: number;
  type: ActivityType;
  /** Sede donde ocurrió. */
  site: SiteKey;
  user: string;
  text: string;
  captured?: boolean;
}

const pieces = (lines: { qty: number }[]) => countOf(lines.reduce((t, l) => t + l.qty, 0), "pieza", "piezas");

/** Actividad de una sede (o de toda la red), de lo más reciente a lo más antiguo. */
export function listActivity(S: SimState, site?: SiteKey | null, limit = 8): ActivityEntry[] {
  const out: ActivityEntry[] = [];
  const mine = (...sites: SiteKey[]) => !site || sites.includes(site);
  const name = (key: SiteKey) => SITE_BY_KEY[key].shortName;

  for (const r of S.requirements) {
    if (!mine(r.site)) continue;
    out.push({ key: r.folio, day: r.day, minute: r.minute, type: "requirement", site: r.site, user: r.user, captured: r.captured, text: `Registró el requerimiento ${r.folio} de ${name(r.site)} con ${countOf(r.lines.length, "renglón", "renglones")}` });
    if (r.authorized) out.push({ key: `${r.folio}-aut`, day: r.authorized.day, minute: r.authorized.minute, type: "authorization", site: r.site, user: r.authorized.user, captured: r.captured, text: `Autorizó el requerimiento ${r.folio} de ${name(r.site)}` });
  }
  for (const t of S.transfers) {
    if (!mine(t.origin, t.dest)) continue;
    out.push({ key: t.folio, day: t.day, minute: t.minute, type: "supply", site: t.origin, user: t.user, captured: t.captured, text: `${t.kind === "direct" ? "Traspasó" : "Surtió y envió"} ${pieces(t.lines)} a ${name(t.dest)} (${t.folio})` });
  }
  for (const r of S.receptions) {
    if (!mine(r.site)) continue;
    out.push({ key: r.folio, day: r.day, minute: r.minute, type: r.difference ? "difference" : "reception", site: r.site, user: r.user, captured: r.captured, text: r.difference ? `Recibió ${r.transfer} con una diferencia por aclarar` : `Recibió completa la transferencia ${r.transfer}` });
  }
  for (const i of S.issues) {
    if (!mine(i.site)) continue;
    out.push({ key: i.folio, day: i.day, minute: i.minute, type: i.kind, site: i.site, user: i.user, captured: i.captured, text: `${i.kind === "remission" ? "Registró la remisión" : "Registró la salida"} ${i.folio} del procedimiento ${i.procedure}: ${pieces(i.lines)}` });
  }
  for (const c of S.counts) {
    if (!mine(c.site)) continue;
    out.push({ key: c.folio, day: c.day, minute: c.minute, type: "count", site: c.site, user: c.user, captured: c.captured, text: `Aplicó el conteo ${c.folio}: ${countOf(c.counted, "lote", "lotes")}, ${c.differences.length ? countOf(c.differences.length, "diferencia", "diferencias") : "sin diferencias"}` });
  }
  for (const a of S.adjustments) {
    if (!mine(a.site) || !a.decided) continue;
    out.push({ key: `${a.folio}-dec`, day: a.decided.day, minute: a.decided.minute, type: "adjustment", site: a.site, user: a.decided.user, captured: a.captured, text: `${a.status === "approved" ? "Aprobó" : "Rechazó"} el ajuste ${a.folio} de ${name(a.site)}` });
  }
  if (mine("CED"))
    for (const o of S.purchaseOrders) {
      out.push({ key: o.folio, day: o.day, minute: o.minute, type: "purchase", site: "CED", user: o.user, captured: o.captured, text: `Emitió la orden ${o.folio} con ${countOf(o.lines.length, "renglón", "renglones")}` });
      if (o.receivedDay != null) out.push({ key: `${o.folio}-rec`, day: o.receivedDay, minute: 660, type: "purchase-receipt", site: "CED", user: SITE_BY_KEY.CED.storekeeper, captured: o.captured, text: `Recibió la compra ${o.folio} en CEDIS` });
    }
  return out.sort((x, y) => y.day - x.day || y.minute - x.minute).slice(0, limit);
}

/** Nombre de cada tipo de movimiento en el kardex. */
export const MOVEMENT_LABEL: Record<MovementType, string> = {
  INI: "Carga inicial",
  ENT: "Recepción de compra",
  TRS: "Salida por transferencia",
  REC: "Recepción de transferencia",
  REM: "Remisión por procedimiento",
  SAL: "Salida",
  AJE: "Ajuste de entrada",
  AJS: "Ajuste de salida",
  BAJ: "Baja de vencido",
};
