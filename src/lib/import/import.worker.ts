// Web Worker de importación: lee y valida el Excel fuera del hilo de la pantalla,
// para que 10,000 renglones no la congelen.

import { detectHeaderRow, validateRows } from "./parse";
import type { WorkerRequest, WorkerResponse } from "./protocol";
import { readSheet } from "./read";
import type { ParsedSheet } from "./types";

let sheet: ParsedSheet | undefined;
const reply = (message: WorkerResponse) => postMessage(message);

addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  try {
    if (request.type === "parse") {
      sheet = readSheet(request.data);
      reply({
        type: "parsed",
        id: request.id,
        summary: { sheetName: sheet.sheetName, totalRows: sheet.rows.length, headerRow: detectHeaderRow(sheet.rows), preview: sheet.rows.slice(0, 30), mergedCells: sheet.mergedCells },
      });
    } else {
      if (!sheet) throw new Error("No hay archivo leído");
      const result = validateRows({
        rows: sheet.rows,
        headerRow: request.headerRow,
        mapping: request.mapping,
        target: request.target,
        catalog: new Map(request.catalog.map((item) => [item.ref, item])),
        today: request.today,
        mergedCells: sheet.mergedCells,
      });
      reply({ type: "validated", id: request.id, result });
    }
  } catch (error) {
    reply({ type: "error", id: request.id, message: error instanceof Error ? error.message : "No se pudo leer el archivo" });
  }
});
