// Lectura del archivo con SheetJS. Se usa dentro del Web Worker (y en las pruebas).

import { read, utils } from "xlsx";
import type { Cell, ParsedSheet } from "./types";

/** Lee la primera hoja con datos y rellena las celdas combinadas con el valor de la primera. */
export function readSheet(data: ArrayBuffer | Uint8Array): ParsedSheet {
  const workbook = read(data, { type: "array" });
  const sheetName = workbook.SheetNames.find((name) => workbook.Sheets[name]["!ref"]) ?? workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet?.["!ref"]) return { sheetName: sheetName ?? "", rows: [], mergedCells: 0 };

  // `range: 0` conserva la numeración de Excel aunque la hoja empiece con filas vacías.
  const range = utils.decode_range(sheet["!ref"]);
  const rows = utils.sheet_to_json<Cell[]>(sheet, { header: 1, raw: true, defval: null, blankrows: true, range: { s: { r: 0, c: 0 }, e: range.e } });

  let mergedCells = 0;
  for (const merge of sheet["!merges"] ?? []) {
    const value = rows[merge.s.r]?.[merge.s.c] ?? null;
    // Un título combinado a lo ancho no es un dato: solo se rellenan las combinaciones hacia abajo.
    if (value == null || merge.e.r === merge.s.r) continue;
    for (let r = merge.s.r; r <= merge.e.r; r++)
      for (let c = merge.s.c; c <= merge.e.c; c++) {
        if (r === merge.s.r && c === merge.s.c) continue;
        (rows[r] ??= [])[c] = value;
        mergedCells++;
      }
  }
  return { sheetName, rows, mergedCells };
}
