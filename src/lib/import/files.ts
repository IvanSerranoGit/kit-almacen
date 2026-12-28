// Archivos que descarga el asistente de importación: plantilla oficial y reporte de la carga.
// SheetJS se carga hasta que se necesita, para no pesar en las demás pantallas.

import { FAMILIES, FAMILY_BY_KEY } from "@/lib/engine";
import { FIELDS, TARGET_FIELDS } from "./parse";
import type { ImportResult, ImportTarget, RowResult } from "./types";

type Row = (string | number | null)[];

/** Descarga un libro de Excel con las hojas indicadas. */
async function downloadWorkbook(name: string, sheets: { name: string; rows: Row[]; widths?: number[] }[]): Promise<void> {
  const { utils, writeFile } = await import("xlsx");
  const book = utils.book_new();
  for (const sheet of sheets) {
    const ws = utils.aoa_to_sheet(sheet.rows);
    if (sheet.widths) ws["!cols"] = sheet.widths.map((wch) => ({ wch }));
    utils.book_append_sheet(book, ws, sheet.name);
  }
  writeFile(book, name, { compression: true });
}

export const TARGET_LABEL: Record<ImportTarget, string> = { catalog: "Catálogo de artículos", stock: "Existencias iniciales" };

const EXAMPLE: Record<ImportTarget, Row[]> = {
  catalog: [
    ["EJ-STE-30-18", "Stent liberador de fármaco 3.0 × 18 mm", "Stents", "Pieza", 18500, "Proveedor de ejemplo"],
    ["EJ-GUI-014-190", "Guía coronaria 0.014 in × 190 cm", "Guías", "Pieza", 2100, "Proveedor de ejemplo"],
  ],
  stock: [
    ["EJ-STE-30-18", "L-270001", "31/12/2027", 12, "Stent liberador de fármaco 3.0 × 18 mm", "Stents", 18500],
    ["EJ-GUI-014-190", "L-270002", "30/06/2028", 30, "Guía coronaria 0.014 in × 190 cm", "Guías", 2100],
  ],
};

/** Plantilla oficial: los encabezados que el asistente reconoce solo, dos renglones de ejemplo y las reglas. */
export function downloadTemplate(target: ImportTarget): Promise<void> {
  const fields = TARGET_FIELDS[target];
  const rules: Row[] = [
    ["Campo", "Obligatorio", "Regla"],
    ...fields.map(({ key, required }): Row => [
      FIELDS[key].label,
      required ? "Sí" : "No",
      {
        ref: "Clave única del artículo. No se repite.",
        description: target === "stock" ? "Solo hace falta si la referencia todavía no está en el catálogo." : "Texto libre, con la medida.",
        family: `Una de: ${FAMILIES.map((f) => f.name).join(", ")}.${target === "stock" ? " Solo si la referencia es nueva." : ""}`,
        unit: "Si se deja vacía se usa Pieza.",
        cost: "Número. Es un dato complementario.",
        supplier: "Proveedor principal.",
        lot: "Obligatorio en cada renglón.",
        expiry: "Fecha como 31/12/2027. No puede estar vencida.",
        qty: "Entero mayor que cero, en piezas.",
      }[key],
    ]),
  ];
  return downloadWorkbook(target === "catalog" ? "plantilla-catalogo-diart.xlsx" : "plantilla-existencias-diart.xlsx", [
    { name: target === "catalog" ? "Catálogo" : "Existencias", rows: [fields.map((f) => FIELDS[f.key].label), ...EXAMPLE[target]], widths: fields.map((f) => (f.key === "description" ? 48 : 18)) },
    { name: "Reglas", rows: rules, widths: [20, 12, 70] },
  ]);
}

export interface ReportHeader {
  folio: string;
  target: ImportTarget;
  file: string;
  when: string;
  user: string;
  site?: string;
}

const detail = (row: RowResult): Row =>
  row.lot ? [row.line, row.ref, row.description, row.lot.lot, row.lot.expiry, row.lot.qty] : [row.line, row.ref, row.description, row.item ? FAMILY_BY_KEY[row.item.family].name : null, row.item?.unit ?? null, row.item?.cost ?? null];

/** Reporte de la carga: resumen, insertados, actualizados y rechazados con su motivo. */
export function downloadReport(header: ReportHeader, result: ImportResult): Promise<void> {
  const columns = result.target === "stock" ? ["Fila", "Referencia", "Descripción", "Lote", "Caducidad", "Cantidad"] : ["Fila", "Referencia", "Descripción", "Familia", "Unidad", "Costo unitario"];
  const of = (status: RowResult["status"]) => result.rows.filter((r) => r.status === status);
  const summary: Row[] = [
    ["Reporte de carga", header.folio],
    ["Tipo", TARGET_LABEL[header.target]],
    ...(header.site ? [["Sede", header.site] as Row] : []),
    ["Archivo fuente", header.file],
    ["Fecha", header.when],
    ["Responsable", header.user],
    [],
    ["Insertados", result.inserted],
    ["Actualizados", result.updated],
    ["Rechazados", result.rejected],
    ...(result.target === "stock" ? [["Piezas cargadas", result.pieces] as Row, ["Artículos dados de alta", result.newItems] as Row] : []),
  ];
  const widths = [8, 20, 48, 16, 14, 14];
  return downloadWorkbook(`reporte-${header.folio}.xlsx`, [
    { name: "Resumen", rows: summary, widths: [24, 44] },
    { name: "Insertados", rows: [columns, ...of("insert").map(detail)], widths },
    { name: "Actualizados", rows: [columns, ...of("update").map(detail)], widths },
    { name: "Rechazados", rows: [["Fila", "Referencia", "Descripción", "Motivo"], ...of("rejected").map((r): Row => [r.line, r.ref, r.description, r.errors.join("; ")])], widths: [8, 20, 48, 60] },
  ]);
}
