// Catálogo de artículos editable e historial de cargas desde Excel.
// Los artículos simulados vienen del motor; aquí solo se guarda lo que se agrega o se cambia en este navegador.

import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { FAMILY_BY_KEY, ITEMS, SUPPLIER_BY_KEY, type SiteKey } from "@/lib/engine";
import type { CatalogItem, ImportTarget, ImportedLot } from "@/lib/import/types";

export const CATALOG_STORAGE_KEY = "almacenes-demo:diart:catalogo:v1";

/** Los cuatro datos que DIART exige a una existencia inicial. */
export interface LoadDetails {
  /** Fecha del conteo (AAAA-MM-DD). */
  countDate: string;
  responsible: string;
  /** Método de conciliación, texto libre: DIART todavía no define un catálogo. */
  method: string;
  /** Al cargar queda en revisión; la decisión de Gerencia vive en las operaciones capturadas. */
  status: "review";
  lots: ImportedLot[];
}

export interface ImportRecord {
  folio: string;
  target: ImportTarget;
  /** Sede de las existencias. */
  site?: SiteKey;
  file: string;
  /** Día de trabajo y minuto de la carga. */
  day: number;
  minute: number;
  user: string;
  inserted: number;
  updated: number;
  rejected: number;
  newItems: number;
  pieces: number;
  load?: LoadDetails;
}

interface CatalogState {
  /** Artículos nuevos o modificados, por referencia. */
  items: Record<string, CatalogItem>;
  imports: ImportRecord[];
  saveItems(items: CatalogItem[]): void;
  /** Registra la carga y devuelve su folio. */
  addImport(record: Omit<ImportRecord, "folio">): string;
  reset(): void;
}

const memory = new Map<string, string>();
const memoryStorage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => void memory.set(name, value),
  removeItem: (name) => void memory.delete(name),
};

function browserStorage(): StateStorage {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    // Almacenamiento bloqueado (modo privado o políticas del navegador).
  }
  return memoryStorage;
}

/** Catálogo simulado, con el proveedor como texto. */
export const BASE_ITEMS: CatalogItem[] = ITEMS.map((i) => ({ ref: i.ref, description: i.description, family: i.family, unit: i.unit, cost: i.cost, supplier: SUPPLIER_BY_KEY[i.supplier].name }));
const BASE_BY_REF = new Map(BASE_ITEMS.map((i) => [i.ref, i]));

const isItem = (value: unknown): value is CatalogItem => {
  const item = value as Partial<CatalogItem> | null;
  return !!item && typeof item.ref === "string" && typeof item.description === "string" && typeof item.family === "string" && item.family in FAMILY_BY_KEY && typeof item.cost === "number";
};

function restore(persisted: unknown): Pick<CatalogState, "items" | "imports"> {
  const state = (persisted ?? {}) as { items?: unknown; imports?: unknown };
  const items: Record<string, CatalogItem> = {};
  if (state.items && typeof state.items === "object") for (const [ref, item] of Object.entries(state.items)) if (isItem(item) && item.ref === ref) items[ref] = { ...item, unit: item.unit || "Pieza", supplier: item.supplier || "" };
  const imports = Array.isArray(state.imports) ? (state.imports.filter((r) => r && typeof r.folio === "string" && typeof r.day === "number") as ImportRecord[]) : [];
  return { items, imports };
}

export const useCatalogStore = create<CatalogState>()(
  persist(
    (set, get) => ({
      items: {},
      imports: [],
      saveItems(list) {
        if (!list.length) return;
        const items = { ...get().items };
        for (const item of list) items[item.ref] = item;
        set({ items });
      },
      addImport(record) {
        const folio = `IMP-${String(get().imports.length + 1).padStart(4, "0")}`;
        set({ imports: [{ ...record, folio }, ...get().imports] });
        return folio;
      },
      reset() {
        set({ items: {}, imports: [] });
      },
    }),
    {
      name: CATALOG_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(browserStorage),
      partialize: (state) => ({ items: state.items, imports: state.imports }),
      // Se lee después del primer render (ver StoreHydrator) para que coincida con el HTML estático.
      skipHydration: true,
      merge: (persisted, current) => ({ ...current, ...restore(persisted) }),
    },
  ),
);

export interface Catalog {
  items: CatalogItem[];
  byRef: Map<string, CatalogItem>;
  /** Artículo de una referencia; si no existe, uno vacío con la referencia como descripción. */
  itemOf(ref: string): CatalogItem;
}

let cache: { custom: Record<string, CatalogItem>; catalog: Catalog } | undefined;

/** Une el catálogo simulado con lo agregado o cambiado (con memoria del último resultado). */
export function catalogOf(custom: Record<string, CatalogItem>): Catalog {
  if (cache?.custom === custom) return cache.catalog;
  const byRef = new Map(BASE_BY_REF);
  for (const item of Object.values(custom)) byRef.set(item.ref, item);
  const items = [...byRef.values()];
  const catalog: Catalog = { items, byRef, itemOf: (ref) => byRef.get(ref) ?? { ref, description: ref, family: "CAT", unit: "Pieza", cost: 0, supplier: "" } };
  cache = { custom, catalog };
  return catalog;
}

/** Catálogo vigente: simulado más lo importado o editado en este navegador. */
export function useCatalog(): Catalog {
  const custom = useCatalogStore((state) => state.items);
  return useMemo(() => catalogOf(custom), [custom]);
}

/** Verdadero si hay artículos agregados o cambiados, o cargas registradas. */
export const isCatalogChanged = (state: Pick<CatalogState, "items" | "imports">): boolean => state.imports.length > 0 || Object.keys(state.items).length > 0;
