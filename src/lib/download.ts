// Descargas del navegador: el Excel de 14 hojas (SheetJS) y archivos de texto.

import type { ExportSheet } from "@/lib/engine";

function saveBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Convierte las hojas en un .xlsx. SheetJS se carga solo cuando se pide el archivo. */
export async function workbookBytes(sheets: ExportSheet[]): Promise<ArrayBuffer> {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(sheet.rows, { header: sheet.columns, cellDates: true, dateNF: "yyyy-mm-dd" });
    // Ancho de columna según el contenido de los primeros 200 renglones, entre 11 y 44 caracteres.
    ws["!cols"] = sheet.columns.map((column) => ({
      wch: Math.max(11, Math.min(44, Math.max(column.length, ...sheet.rows.slice(0, 200).map((row) => (row[column] instanceof Date ? 10 : String(row[column] ?? "").length))) + 2)),
    }));
    XLSX.utils.book_append_sheet(book, ws, sheet.name);
  }
  return XLSX.write(book, { bookType: "xlsx", type: "array", compression: true }) as ArrayBuffer;
}

export async function downloadWorkbook(filename: string, sheets: ExportSheet[]) {
  const bytes = await workbookBytes(sheets);
  saveBlob(filename, new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
}

export function downloadText(filename: string, text: string) {
  saveBlob(filename, new Blob([text], { type: "text/plain;charset=utf-8" }));
}
