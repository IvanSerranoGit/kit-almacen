// Descargas del navegador: libros de Excel (SheetJS, cargado hasta que se necesita) y archivos de texto.

import { START } from "@/lib/engine";

export type SheetCell = string | number | Date | null;
export interface Sheet {
  name: string;
  rows: SheetCell[][];
  /** Ancho de cada columna, en caracteres. */
  widths?: number[];
}

/** Fecha local a medianoche del día de la simulación, para que Excel la guarde como fecha real. */
export function dateOfDay(day: number): Date {
  const utc = new Date(START + day * 864e5);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

/** Descarga un libro de Excel con las hojas indicadas. */
export async function downloadWorkbook(name: string, sheets: Sheet[]): Promise<void> {
  const { utils, writeFile } = await import("xlsx");
  const book = utils.book_new();
  for (const sheet of sheets) {
    const ws = utils.aoa_to_sheet(sheet.rows, { cellDates: true, dateNF: "dd/mm/yyyy" });
    if (sheet.widths) ws["!cols"] = sheet.widths.map((wch) => ({ wch }));
    utils.book_append_sheet(book, ws, sheet.name);
  }
  writeFile(book, name, { compression: true });
}

/** Descarga un archivo de texto. */
export function downloadText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
