// Renglones de un requerimiento exportado de ALPHA ERP. El formato es provisional (por confirmar con DIART):
// una hoja con columnas de folio, referencia y cantidad, con los encabezados en cualquier fila.

import { detectHeaderRow, fieldOfHeader, normalizeText, parseNumber } from "./parse";
import type { Cell } from "./types";

export interface RequirementFile {
  /** Folio de ALPHA, si el archivo lo trae en una columna. */
  folio: string;
  lines: { ref: string; qty: number }[];
  /** Referencias que no están en el catálogo. */
  unknown: string[];
  /** Renglones con cantidad vacía, en cero o no numérica. */
  invalid: number;
}

const text = (cell: Cell | undefined): string => (cell == null ? "" : String(cell).trim());

/** Lee los renglones (referencia y cantidad) y el folio. Suma las referencias repetidas. */
export function parseRequirement(rows: Cell[][], isKnown: (ref: string) => boolean): RequirementFile {
  const headerRow = detectHeaderRow(rows);
  const headers = rows[headerRow] ?? [];
  const refColumn = headers.findIndex((h) => fieldOfHeader(h) === "ref");
  const qtyColumn = headers.findIndex((h) => fieldOfHeader(h) === "qty");
  const folioColumn = headers.findIndex((h) => /\b(folio|requerimiento|requisicion)\b/.test(normalizeText(h)));
  const out: RequirementFile = { folio: "", lines: [], unknown: [], invalid: 0 };
  if (refColumn < 0 || qtyColumn < 0) return out;

  const totals = new Map<string, number>();
  for (const row of rows.slice(headerRow + 1)) {
    const ref = text(row[refColumn]).toUpperCase();
    if (!ref) continue;
    if (!out.folio && folioColumn >= 0) out.folio = text(row[folioColumn]).toUpperCase();
    const qty = parseNumber(row[qtyColumn]);
    if (!qty || !Number.isFinite(qty.value) || qty.value <= 0) {
      out.invalid++;
      continue;
    }
    if (!isKnown(ref)) {
      if (!out.unknown.includes(ref)) out.unknown.push(ref);
      continue;
    }
    totals.set(ref, (totals.get(ref) ?? 0) + Math.round(qty.value));
  }
  out.lines = [...totals].map(([ref, qty]) => ({ ref, qty }));
  return out;
}
