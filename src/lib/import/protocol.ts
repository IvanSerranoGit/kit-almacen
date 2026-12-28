// Mensajes entre la pantalla y el Web Worker de importación.

import type { CatalogItem, Cell, ImportResult, ImportTarget, Mapping } from "./types";

export type WorkerRequest =
  | { type: "parse"; id: number; data: ArrayBuffer }
  | { type: "validate"; id: number; headerRow: number; mapping: Mapping; target: ImportTarget; catalog: CatalogItem[]; today: string };

export interface ParsedSummary {
  sheetName: string;
  totalRows: number;
  /** Fila de encabezados detectada (índice desde 0). */
  headerRow: number;
  /** Primeras filas de la hoja, para elegir encabezados y ver ejemplos. */
  preview: Cell[][];
  mergedCells: number;
}

export type WorkerResponse =
  | { type: "parsed"; id: number; summary: ParsedSummary }
  | { type: "validated"; id: number; result: ImportResult }
  | { type: "error"; id: number; message: string };
