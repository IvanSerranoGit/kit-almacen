// Exportación para ALPHA ERP: un Excel neutro (una hoja por tipo de documento, con columnas de clave_alpha
// por llenar) y el TXT de conteo. El formato es el del kit anterior, adaptado a referencia, lote y caducidad.

import { FAMILY_BY_KEY, ITEMS, SITES, SITE_BY_KEY, SUPPLIERS, SUPPLIER_BY_KEY, TODAY, WAREHOUSE_BY_KEY, isoDate, type Calc, type RequirementStatus, type SimState, type SiteKey } from "@/lib/engine";
import { MOVEMENT_LABEL } from "@/lib/activity";
import { ADJUSTMENT_LABEL, scopeLabel } from "@/lib/counts";
import { dateOfDay, type Sheet, type SheetCell } from "@/lib/download";
import type { PeriodKey } from "@/lib/reports";

export interface AlphaOptions {
  period: PeriodKey;
  /** Solo los movimientos capturados en la demo. */
  capturedOnly: boolean;
}

/** Las hojas, en el orden del archivo, con lo que trae cada una. */
export const ALPHA_SHEETS: [name: string, description: string][] = [
  ["Movimientos", "un renglón por movimiento, con lote, caducidad y saldos"],
  ["Requerimientos", "folio de ALPHA, lo pedido y lo surtido por renglón"],
  ["Transferencias", "de CEDIS a las sedes y entre sedes, con recepción y diferencia"],
  ["Consumos", "remisiones y salidas por procedimiento, por lote"],
  ["Existencias", "por sede, almacén, referencia y lote, al corte"],
  ["Conteos", "conteos cíclicos y sus diferencias"],
  ["Ajustes", "solicitudes de ajuste y baja, con quién pidió y quién decidió"],
  ["Catalogo", "artículos, con clave_alpha por llenar"],
  ["Sedes", "sedes y almacenes, con clave_alpha por llenar"],
  ["Proveedores", "con clave_alpha por llenar"],
  ["Diccionario", "qué significa cada campo"],
];

const REQUIREMENT_LABEL: Record<RequirementStatus, string> = { registered: "Por autorizar", authorized: "Autorizado", supplying: "En surtido", partial: "Surtido parcial", supplied: "Surtido", transit: "En tránsito", received: "Recibido con diferencia", closed: "Cerrado" };
const TRANSFER_LABEL = { transit: "En tránsito", received: "Recibida", difference: "Con diferencia" } as const;
const ISSUE_LABEL = { pending: "Pendiente de reposición", transit: "Reposición en tránsito", replenished: "Repuesta" } as const;
const APPROVAL_LABEL = { pending: "Por autorizar", approved: "Aprobado", rejected: "Rechazado" } as const;

const DICTIONARY: [sheet: string, field: string, description: string, example: string][] = [
  ["Movimientos", "tipo_mov", "INI carga inicial · ENT recepción de compra · TRS salida por transferencia · REC recepción de transferencia · REM remisión por procedimiento · SAL salida · AJE ajuste de entrada · AJS ajuste de salida · BAJ baja de vencido", "TRS"],
  ["Movimientos", "cantidad", "Siempre positiva; el sentido lo da tipo_mov", "3"],
  ["Movimientos", "saldo_lote / saldo_referencia", "Piezas del lote y de la referencia en el almacén después del movimiento", "4 / 12"],
  ["Movimientos", "documento_origen", "Transferencia, conteo, lote o diferencia que originó el movimiento", "TR-00266"],
  ["Movimientos", "origen_dato", "simulado: historia de ejemplo · capturado: registrado en la demo", "capturado"],
  ["Requerimientos", "folio_alpha", "Folio con que ALPHA generó el requerimiento", "RQ-048805"],
  ["Transferencias", "cantidad_recibida / diferencia", "Lo que confirmó el destino y lo que faltó; vacío si sigue en tránsito", "9 / 1"],
  ["Consumos", "procedimiento", "Folio del procedimiento, sin datos de pacientes", "HD-SAT-00140"],
  ["Existencias", "costo_unitario / importe", "Con el método de valuación configurado (por confirmar)", "8400 / 16800"],
  ["Ajustes", "piezas", "Positivo suma a la existencia, negativo resta; solo aplica si el estado es Aprobado", "-1"],
  ["Catalogo / Sedes / Proveedores", "clave_alpha", "Vacía: DIART la llena con la clave equivalente en ALPHA para que la automatización traduzca", ""],
];

const time = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const site = (key: SiteKey) => SITE_BY_KEY[key].shortName;

/** Arma las hojas del Excel para ALPHA. */
export function buildAlphaExport(S: SimState, C: Calc, options: AlphaOptions, describe: (ref: string) => string): Sheet[] {
  const since = options.period === "all" ? -Infinity : TODAY - Number(options.period);
  const inPeriod = (day: number) => day > since;
  const sheet = (name: string, columns: string[], rows: SheetCell[][]): Sheet => ({ name, rows: [columns, ...rows], widths: columns.map((c) => (c === "descripcion" || c === "motivo" || c === "concepto" ? 44 : Math.max(12, c.length + 2))) });
  const receptionDay = new Map(S.receptions.map((r) => [r.folio, r.day]));

  return [
    sheet(
      "Movimientos",
      ["id", "fecha", "hora", "folio", "tipo_mov", "concepto", "referencia", "descripcion", "sede", "almacen", "sede_contraparte", "lote", "caducidad", "cantidad", "costo_unitario", "importe", "documento_origen", "usuario", "saldo_lote", "saldo_referencia", "origen_dato"],
      S.movements
        .filter((m) => inPeriod(m.day) && (!options.capturedOnly || m.captured))
        .map((m) => [m.id, dateOfDay(m.day), time(m.minute), m.folio, m.type, MOVEMENT_LABEL[m.type], m.ref, describe(m.ref), site(m.site), WAREHOUSE_BY_KEY[m.warehouse].name, m.counterpart ? site(m.counterpart) : null, m.lot, dateOfDay(m.expiry), m.qty, m.cost, m.qty * m.cost, m.source ?? null, m.user, m.lotBalance, m.balance, m.captured ? "capturado" : "simulado"]),
    ),
    sheet(
      "Requerimientos",
      ["folio_alpha", "fecha", "hora", "sede", "registro", "origen", "referencia", "descripcion", "cantidad_pedida", "cantidad_surtida", "estado", "autorizo", "transferencia"],
      S.requirements.filter((r) => inPeriod(r.day)).flatMap((r) => r.lines.map((l): SheetCell[] => [r.folio, dateOfDay(r.day), time(r.minute), site(r.site), r.user, r.origin === "import" ? "importado" : "manual", l.ref, describe(l.ref), l.qty, l.supplied, REQUIREMENT_LABEL[r.status], r.authorized?.user ?? null, r.transfer ?? null])),
    ),
    sheet(
      "Transferencias",
      ["folio", "tipo", "fecha_salida", "sede_origen", "sede_destino", "referencia", "descripcion", "lote", "caducidad", "cantidad_enviada", "cantidad_recibida", "diferencia", "estado", "recepcion", "fecha_recepcion"],
      S.transfers
        .filter((t) => inPeriod(t.day))
        .flatMap((t) => {
          const closed = t.status !== "transit";
          const day = t.reception ? receptionDay.get(t.reception) : undefined;
          return t.lines.map((l): SheetCell[] => [t.folio, t.kind === "direct" ? "traspaso" : "surtido", dateOfDay(t.day), site(t.origin), site(t.dest), l.ref, describe(l.ref), l.lot, dateOfDay(l.expiry), l.qty, closed ? (l.received ?? l.qty) : null, closed ? l.qty - (l.received ?? l.qty) : null, TRANSFER_LABEL[t.status], t.reception ?? null, day === undefined ? null : dateOfDay(day)]);
        }),
    ),
    sheet(
      "Consumos",
      ["folio", "tipo", "fecha", "hora", "sede", "servicio", "procedimiento", "referencia", "descripcion", "lote", "caducidad", "cantidad", "estado_reposicion", "transferencia", "registro"],
      S.issues.filter((i) => inPeriod(i.day)).flatMap((i) => i.lines.map((l): SheetCell[] => [i.folio, i.kind === "remission" ? "remisión" : "salida", dateOfDay(i.day), time(i.minute), site(i.site), i.service, i.procedure, l.ref, describe(l.ref), l.lot, dateOfDay(l.expiry), l.qty, i.status ? ISSUE_LABEL[i.status] : null, i.transfer ?? null, i.user])),
    ),
    sheet(
      "Existencias",
      ["fecha_corte", "sede", "almacen", "referencia", "descripcion", "lote", "caducidad", "dias_para_caducar", "cantidad", "costo_unitario", "importe"],
      C.lots.map((l) => [dateOfDay(TODAY), site(l.site), WAREHOUSE_BY_KEY[l.warehouse].name, l.ref, describe(l.ref), l.lot, dateOfDay(l.expiry), l.daysLeft, l.qty, Math.round(C.unitCost(l.ref) * 100) / 100, Math.round(l.qty * C.unitCost(l.ref) * 100) / 100]),
    ),
    sheet(
      "Conteos",
      ["folio", "fecha", "sede", "alcance", "lotes_contados", "conto", "referencia", "lote", "sistema", "contado", "diferencia", "ajuste"],
      S.counts
        .filter((c) => inPeriod(c.day))
        .flatMap((c): SheetCell[][] => {
          const head: SheetCell[] = [c.folio, dateOfDay(c.day), site(c.site), scopeLabel(c.scope), c.counted, c.user];
          return c.differences.length ? c.differences.map((d) => [...head, d.ref, d.lot, d.system, d.counted, d.counted - d.system, c.adjustment ?? null]) : [[...head, null, null, null, null, 0, null]];
        }),
    ),
    sheet(
      "Ajustes",
      ["folio", "tipo", "fecha", "sede", "documento_origen", "referencia", "lote", "piezas", "motivo", "evidencia", "estado", "solicito", "decidio", "fecha_decision"],
      S.adjustments.filter((a) => inPeriod(a.day)).flatMap((a) => a.lines.map((l): SheetCell[] => [a.folio, ADJUSTMENT_LABEL[a.kind], dateOfDay(a.day), site(a.site), a.source, l.ref, l.lot, l.delta, a.reason, a.evidence ?? null, APPROVAL_LABEL[a.status], a.user, a.decided?.user ?? null, a.decided ? dateOfDay(a.decided.day) : null])),
    ),
    sheet("Catalogo", ["referencia", "descripcion", "familia", "unidad", "costo_catalogo", "proveedor", "clave_alpha"], ITEMS.map((i) => [i.ref, describe(i.ref), FAMILY_BY_KEY[i.family].name, i.unit, i.cost, SUPPLIER_BY_KEY[i.supplier].name, null])),
    sheet("Sedes", ["clave", "sede", "tipo", "almacen", "clave_almacen", "clave_alpha"], SITES.flatMap((s) => s.warehouses.map((w): SheetCell[] => [s.key, s.name, s.kind === "cedis" ? "CEDIS" : "Sede", w.name, w.key, null]))),
    sheet("Proveedores", ["clave", "nombre", "clave_alpha"], SUPPLIERS.map((p) => [p.key, p.name, null])),
    { name: "Diccionario", rows: [["hoja", "campo", "descripcion", "ejemplo"], ...DICTIONARY], widths: [30, 30, 110, 16] },
  ];
}

/** TXT de conteo de una sede: `referencia<TAB>lote<TAB>caducidad<TAB>cantidad`, una línea por lote con existencia, fin de línea CRLF. */
export function countTxt(C: Calc, key: SiteKey): string {
  return (
    C.lots
      .filter((l) => l.site === key)
      .sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.expiry - b.expiry))
      .map((l) => [l.ref, l.lot, isoDate(l.expiry), l.qty].join("\t"))
      .join("\r\n") + "\r\n"
  );
}
