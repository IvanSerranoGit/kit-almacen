import { beforeEach, describe, expect, it } from "vitest";
import { ITEMS } from "@/lib/engine";
import { BASE_ITEMS, catalogOf, isCatalogChanged, useCatalogStore } from "./catalog-store";

beforeEach(() => useCatalogStore.getState().reset());

describe("catálogo editable", () => {
  it("parte del catálogo simulado", () => {
    const catalog = catalogOf(useCatalogStore.getState().items);
    expect(catalog.items).toHaveLength(ITEMS.length);
    expect(isCatalogChanged(useCatalogStore.getState())).toBe(false);
  });

  it("agrega artículos nuevos y sobrescribe los editados sin duplicar", () => {
    const base = BASE_ITEMS[0];
    useCatalogStore.getState().saveItems([
      { ...base, description: "Descripción corregida" },
      { ref: "NUEVA-1", description: "Artículo nuevo", family: "STE", unit: "Pieza", cost: 100, supplier: "" },
    ]);
    const catalog = catalogOf(useCatalogStore.getState().items);
    expect(catalog.items).toHaveLength(ITEMS.length + 1);
    expect(catalog.itemOf(base.ref).description).toBe("Descripción corregida");
    expect(catalog.itemOf("NUEVA-1").family).toBe("STE");
    expect(catalog.itemOf("NO-EXISTE").description).toBe("NO-EXISTE");
  });

  it("da folio consecutivo a cada carga y las ordena de la más reciente a la más antigua", () => {
    const record = { target: "catalog" as const, file: "a.xlsx", day: 91, minute: 600, user: "Gabriela Fuentes", inserted: 1, updated: 0, rejected: 0, newItems: 0, pieces: 0 };
    expect(useCatalogStore.getState().addImport(record)).toBe("IMP-0001");
    expect(useCatalogStore.getState().addImport({ ...record, file: "b.xlsx" })).toBe("IMP-0002");
    expect(useCatalogStore.getState().imports.map((r) => r.file)).toEqual(["b.xlsx", "a.xlsx"]);
  });

  it("restablecer borra lo agregado y las cargas", () => {
    useCatalogStore.getState().saveItems([{ ref: "N", description: "x", family: "CAT", unit: "Pieza", cost: 1, supplier: "" }]);
    useCatalogStore.getState().reset();
    expect(isCatalogChanged(useCatalogStore.getState())).toBe(false);
  });
});
