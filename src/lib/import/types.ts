// Tipos de la importación desde Excel (catálogo y existencias iniciales).

import type { FamilyKey } from "@/lib/engine";

/** Qué se carga: el catálogo de artículos o las existencias iniciales de una sede. */
export type ImportTarget = "catalog" | "stock";

export type FieldKey = "ref" | "description" | "family" | "unit" | "cost" | "supplier" | "lot" | "expiry" | "qty";

/** Valor de una celda tal como viene del archivo. */
export type Cell = string | number | boolean | null;

/** Columna del archivo (índice) asignada a cada campo. */
export type Mapping = Partial<Record<FieldKey, number>>;

/** Artículo del catálogo como lo ve la app: el proveedor es texto libre. */
export interface CatalogItem {
  ref: string;
  description: string;
  family: FamilyKey;
  unit: string;
  cost: number;
  supplier: string;
}

/** Lote de una carga de existencias iniciales. */
export interface ImportedLot {
  ref: string;
  lot: string;
  /** Caducidad en formato AAAA-MM-DD. */
  expiry: string;
  qty: number;
  cost: number | null;
}

export type RowStatus = "insert" | "update" | "rejected";

export interface RowResult {
  /** Número de fila en el archivo (como lo muestra Excel). */
  line: number;
  status: RowStatus;
  errors: string[];
  ref: string;
  description: string;
  /** Artículo que se da de alta o se actualiza. */
  item?: CatalogItem;
  lot?: ImportedLot;
}

/** Lo que se limpió sin intervención del usuario. */
export interface CleaningStats {
  blankRows: number;
  mergedCells: number;
  textDates: number;
  cleanedNumbers: number;
  trimmed: number;
}

export interface ImportResult {
  target: ImportTarget;
  rows: RowResult[];
  inserted: number;
  updated: number;
  rejected: number;
  /** Artículos que se dan de alta junto con una carga de existencias. */
  newItems: number;
  /** Piezas de los lotes válidos (solo existencias). */
  pieces: number;
  cleaning: CleaningStats;
}

/** Hoja leída del archivo, antes de mapear columnas. */
export interface ParsedSheet {
  sheetName: string;
  /** Todas las filas de la hoja; la fila 1 de Excel es el índice 0. */
  rows: Cell[][];
  /** Celdas rellenadas por venir combinadas. */
  mergedCells: number;
}
