// Limpieza y validación de un archivo de Excel. Lógica pura: se usa en el Web Worker y en las pruebas.

import { FAMILIES, type FamilyKey } from "@/lib/engine";
import type { CatalogItem, Cell, CleaningStats, FieldKey, ImportResult, ImportTarget, ImportedLot, Mapping, RowResult } from "./types";

export interface FieldDef {
  key: FieldKey;
  label: string;
  /** Formas en que suele venir el encabezado, ya normalizadas. */
  synonyms: string[];
}

export const FIELDS: Record<FieldKey, FieldDef> = {
  ref: { key: "ref", label: "Referencia", synonyms: ["referencia", "ref", "codigo", "clave", "sku", "codigo referencia", "no de referencia", "numero de referencia", "catalogo"] },
  description: { key: "description", label: "Descripción", synonyms: ["descripcion", "descripcion del articulo", "articulo", "producto", "nombre", "concepto", "material"] },
  family: { key: "family", label: "Familia", synonyms: ["familia", "fam", "categoria", "grupo", "linea", "tipo"] },
  unit: { key: "unit", label: "Unidad de medida", synonyms: ["unidad", "unidad de medida", "um", "udm", "u m", "presentacion"] },
  cost: { key: "cost", label: "Costo unitario", synonyms: ["costo", "costo unitario", "costo unit", "precio", "precio unitario", "importe unitario", "cu"] },
  supplier: { key: "supplier", label: "Proveedor", synonyms: ["proveedor", "proveedor principal", "prov", "fabricante", "marca"] },
  lot: { key: "lot", label: "Lote", synonyms: ["lote", "no de lote", "numero de lote", "num lote", "lot", "batch"] },
  expiry: { key: "expiry", label: "Caducidad", synonyms: ["caducidad", "fecha de caducidad", "fecha cad", "cad", "vencimiento", "fecha de vencimiento", "vence", "expira", "fecha caducidad"] },
  qty: { key: "qty", label: "Cantidad", synonyms: ["cantidad", "cant", "existencia", "existencias", "piezas", "pzas", "stock", "conteo", "fisico", "inventario"] },
};

/** Campos de cada tipo de carga, en el orden de la plantilla oficial. */
export const TARGET_FIELDS: Record<ImportTarget, { key: FieldKey; required: boolean }[]> = {
  catalog: [
    { key: "ref", required: true },
    { key: "description", required: true },
    { key: "family", required: true },
    { key: "unit", required: false },
    { key: "cost", required: false },
    { key: "supplier", required: false },
  ],
  stock: [
    { key: "ref", required: true },
    { key: "lot", required: true },
    { key: "expiry", required: true },
    { key: "qty", required: true },
    { key: "description", required: false },
    { key: "family", required: false },
    { key: "cost", required: false },
  ],
};

/** Minúsculas, sin acentos ni signos: "No. de Lote" → "no de lote". */
export const normalizeText = (value: unknown): string =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const isBlank = (cell: Cell | undefined): boolean => cell == null || (typeof cell === "string" && cell.trim() === "");

/** A qué campo corresponde un encabezado, si se reconoce. */
export function fieldOfHeader(header: unknown): FieldKey | null {
  const text = normalizeText(header);
  if (!text) return null;
  let best: { key: FieldKey; score: number } | null = null;
  for (const field of Object.values(FIELDS))
    for (const synonym of field.synonyms) {
      // Coincidencia exacta, o el sinónimo como palabra completa dentro del encabezado.
      const score = text === synonym ? 100 + synonym.length : ` ${text} `.includes(` ${synonym} `) ? synonym.length : 0;
      if (score && (!best || score > best.score)) best = { key: field.key, score };
    }
  return best?.key ?? null;
}

/** Fila de encabezados: la que más campos reconoce entre las primeras 20 (índice desde 0). */
export function detectHeaderRow(rows: Cell[][]): number {
  let best = { index: -1, score: 0 };
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const score = new Set(rows[i].map(fieldOfHeader).filter(Boolean)).size;
    if (score > best.score) best = { index: i, score };
  }
  if (best.score >= 2) return best.index;
  // Sin encabezados reconocibles: la primera fila con al menos dos celdas de texto.
  const fallback = rows.findIndex((row) => row.filter((c) => typeof c === "string" && c.trim()).length >= 2);
  return Math.max(fallback, 0);
}

/** Propone la columna de cada campo a partir de los encabezados. */
export function guessMapping(headers: Cell[], target: ImportTarget): Mapping {
  const mapping: Mapping = {};
  const wanted = new Set(TARGET_FIELDS[target].map((f) => f.key));
  headers.forEach((header, index) => {
    const field = fieldOfHeader(header);
    if (field && wanted.has(field) && mapping[field] === undefined) mapping[field] = index;
  });
  return mapping;
}

/** "1,200", " 12 " o "$1,234.50" → número. Devuelve null si no es un número. */
export function parseNumber(cell: Cell | undefined): { value: number; cleaned: boolean } | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? { value: cell, cleaned: false } : null;
  if (typeof cell !== "string") return null;
  const text = cell.replace(/[\s$]/g, "").replace(/,/g, "").replace(/(pzas?|piezas?|mxn)$/i, "");
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  return { value: Number(text), cleaned: true };
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const pad2 = (n: number) => String(n).padStart(2, "0");

function isoOf(year: number, month: number, day: number): string | null {
  if (year < 100) year += 2000;
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day > last ? null : `${year}-${pad2(month)}-${pad2(day)}`;
}

const lastDayOf = (year: number, month: number): number => new Date(Date.UTC(year < 100 ? year + 2000 : year, month, 0)).getUTCDate();

/**
 * Fecha de una celda en AAAA-MM-DD. Acepta el número de serie de Excel y texto:
 * 31/12/2027, 31-12-27, 2027-12-31, 12/2027 (último día del mes) y "31 dic 2027".
 */
export function parseDate(cell: Cell | undefined): { iso: string; fromText: boolean } | null {
  if (typeof cell === "number") {
    // Número de serie de Excel (días desde el 30 de diciembre de 1899).
    if (cell < 36526 || cell > 73415) return null;
    return { iso: new Date(Date.UTC(1899, 11, 30) + Math.floor(cell) * 86_400_000).toISOString().slice(0, 10), fromText: false };
  }
  if (typeof cell !== "string") return null;
  const text = cell.trim().toLowerCase();
  let m: RegExpMatchArray | null;
  let iso: string | null = null;
  if ((m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) iso = isoOf(+m[1], +m[2], +m[3]);
  else if ((m = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/))) iso = isoOf(+m[3], +m[2], +m[1]);
  else if ((m = text.match(/^(\d{1,2})[-/.](\d{4})$/))) iso = isoOf(+m[2], +m[1], lastDayOf(+m[2], +m[1]));
  else if ((m = normalizeText(text).match(/^(?:(\d{1,2}) (?:de )?)?([a-z]{3})[a-z]* (?:de )?(\d{2}|\d{4})$/))) {
    const month = MONTHS.indexOf(m[2]) + 1;
    if (month) iso = isoOf(+m[3], month, m[1] ? +m[1] : lastDayOf(+m[3], month));
  }
  return iso ? { iso, fromText: true } : null;
}

const FAMILY_WORDS: [word: string, key: FamilyKey][] = FAMILIES.flatMap((f) => [
  [normalizeText(f.name), f.key] as [string, FamilyKey],
  [normalizeText(f.singular), f.key] as [string, FamilyKey],
  [f.key.toLowerCase(), f.key] as [string, FamilyKey],
]);

/** "CATETERES", "Balón" o "STE" → clave de la familia. */
export function parseFamily(cell: Cell | undefined): FamilyKey | null {
  const text = normalizeText(cell);
  if (!text) return null;
  return FAMILY_WORDS.find(([word]) => text === word || text.startsWith(`${word} `))?.[1] ?? null;
}

export interface ValidateInput {
  rows: Cell[][];
  /** Índice (desde 0) de la fila de encabezados. */
  headerRow: number;
  mapping: Mapping;
  target: ImportTarget;
  /** Artículos que ya están en el catálogo, por referencia. */
  catalog: Map<string, CatalogItem>;
  /** Fecha de trabajo (AAAA-MM-DD): una caducidad anterior ya venció. */
  today: string;
  mergedCells?: number;
}

/** Valida cada renglón del archivo contra el mapeo de columnas. */
export function validateRows({ rows, headerRow, mapping, target, catalog, today, mergedCells = 0 }: ValidateInput): ImportResult {
  const cleaning: CleaningStats = { blankRows: 0, mergedCells, textDates: 0, cleanedNumbers: 0, trimmed: 0 };
  const result: ImportResult = { target, rows: [], inserted: 0, updated: 0, rejected: 0, newItems: 0, pieces: 0, cleaning };
  const seen = new Set<string>();
  const created = new Set<string>();
  // Un renglón sin ningún dato obligatorio es una fila vacía o un subtítulo ("OTROS RENGLONES"): se ignora.
  const columns = TARGET_FIELDS[target].flatMap((f) => (f.required && mapping[f.key] !== undefined ? [mapping[f.key]!] : []));

  const text = (row: Cell[], field: FieldKey): string => {
    const column = mapping[field];
    if (column === undefined) return "";
    const cell = row[column];
    if (cell == null) return "";
    const raw = String(cell);
    const clean = raw.replace(/\s+/g, " ").trim();
    if (clean !== raw) cleaning.trimmed++;
    return clean;
  };
  const number = (row: Cell[], field: FieldKey): number | null => {
    const column = mapping[field];
    if (column === undefined) return null;
    const parsed = parseNumber(row[column]);
    if (parsed?.cleaned) cleaning.cleanedNumbers++;
    return parsed ? parsed.value : null;
  };
  const has = (row: Cell[], field: FieldKey): boolean => mapping[field] !== undefined && !isBlank(row[mapping[field]!]);

  for (let index = headerRow + 1; index < rows.length; index++) {
    const row = rows[index];
    if (!row || columns.every((c) => isBlank(row[c]))) {
      cleaning.blankRows++;
      continue;
    }
    const errors: string[] = [];
    const ref = text(row, "ref").toUpperCase();
    const description = text(row, "description");
    const known = catalog.get(ref);
    const out: RowResult = { line: index + 1, status: "insert", errors, ref, description: description || known?.description || "" };

    if (!ref) errors.push("Referencia vacía");

    // Datos del artículo: obligatorios en el catálogo; en existencias, solo si la referencia es nueva.
    const family = parseFamily(mapping.family === undefined ? null : row[mapping.family]);
    const cost = number(row, "cost");
    if (has(row, "cost") && (cost === null || cost < 0)) errors.push("Costo no numérico");
    const needsItem = target === "catalog" || (!!ref && !known && !created.has(ref));
    if (needsItem && ref) {
      if (target === "stock" && !description && !has(row, "family")) errors.push("La referencia no está en el catálogo");
      else {
        if (!description && !known) errors.push("Descripción vacía");
        if (!family && !(known && !has(row, "family"))) errors.push(has(row, "family") ? `Familia desconocida: ${text(row, "family")}` : "Familia vacía");
      }
    }

    if (target === "catalog") {
      if (ref && seen.has(ref)) errors.push("Referencia duplicada en el archivo");
      seen.add(ref);
      if (!errors.length) {
        out.item = {
          ref,
          description: description || known!.description,
          family: family ?? known!.family,
          unit: text(row, "unit") || known?.unit || "Pieza",
          cost: cost ?? known?.cost ?? 0,
          supplier: text(row, "supplier") || known?.supplier || "",
        };
        out.status = known ? "update" : "insert";
      }
    } else {
      const lot = text(row, "lot").toUpperCase();
      if (!lot) errors.push("Lote vacío");
      const date = parseDate(mapping.expiry === undefined ? null : row[mapping.expiry]);
      if (!date) errors.push(has(row, "expiry") ? `Caducidad inválida: ${text(row, "expiry")}` : "Caducidad vacía");
      else {
        if (date.fromText) cleaning.textDates++;
        if (date.iso < today) errors.push("Caducidad vencida");
      }
      const qty = number(row, "qty");
      if (qty === null) errors.push(has(row, "qty") ? `Cantidad no numérica: ${text(row, "qty")}` : "Cantidad vacía");
      else if (qty <= 0 || !Number.isInteger(qty)) errors.push("La cantidad debe ser un entero mayor que cero");
      const key = `${ref}|${lot}`;
      if (ref && lot && seen.has(key)) errors.push("Referencia y lote duplicados en el archivo");
      seen.add(key);
      if (!errors.length) {
        const item: ImportedLot = { ref, lot, expiry: date!.iso, qty: qty!, cost };
        out.lot = item;
        if (needsItem) {
          out.item = { ref, description, family: family!, unit: "Pieza", cost: cost ?? 0, supplier: "" };
          created.add(ref);
          result.newItems++;
        }
        result.pieces += qty!;
      }
    }

    if (errors.length) {
      out.status = "rejected";
      result.rejected++;
    } else if (out.status === "update") result.updated++;
    else result.inserted++;
    result.rows.push(out);
  }
  return result;
}
