import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { utils, write } from "xlsx";
import { ITEMS, SUPPLIER_BY_KEY, WORK_DATE } from "@/lib/engine";
import { detectHeaderRow, fieldOfHeader, guessMapping, parseDate, parseFamily, parseNumber, validateRows } from "./parse";
import { readSheet } from "./read";
import type { CatalogItem, Cell } from "./types";

const catalog = new Map<string, CatalogItem>(ITEMS.map((i) => [i.ref, { ref: i.ref, description: i.description, family: i.family, unit: i.unit, cost: i.cost, supplier: SUPPLIER_BY_KEY[i.supplier].name }]));
const [A, B] = ITEMS;

describe("limpieza de celdas", () => {
  it("reconoce encabezados aunque vengan con acentos, puntos o mayúsculas", () => {
    expect(fieldOfHeader("Código / Referencia")).toBe("ref");
    expect(fieldOfHeader("No. de LOTE")).toBe("lot");
    expect(fieldOfHeader("Fecha cad.")).toBe("expiry");
    expect(fieldOfHeader("Cant.")).toBe("qty");
    expect(fieldOfHeader("Descripción del artículo")).toBe("description");
    expect(fieldOfHeader("Observaciones")).toBeNull();
  });

  it("convierte números con comas, espacios y signo de pesos", () => {
    expect(parseNumber("1,200")?.value).toBe(1200);
    expect(parseNumber("  12 ")?.value).toBe(12);
    expect(parseNumber("$1,234.50")?.value).toBe(1234.5);
    expect(parseNumber(7)).toEqual({ value: 7, cleaned: false });
    expect(parseNumber("N/D")).toBeNull();
    expect(parseNumber("")).toBeNull();
  });

  it("convierte fechas escritas como texto y números de serie de Excel", () => {
    expect(parseDate("31/12/2027")?.iso).toBe("2027-12-31");
    expect(parseDate("1-3-28")?.iso).toBe("2028-03-01");
    expect(parseDate("2027-06-30")?.iso).toBe("2027-06-30");
    expect(parseDate("02/2028")?.iso).toBe("2028-02-29");
    expect(parseDate("15 dic 2027")?.iso).toBe("2027-12-15");
    expect(parseDate("Marzo 2028")?.iso).toBe("2028-03-31");
    expect(parseDate(46752)).toEqual({ iso: "2027-12-31", fromText: false });
    expect(parseDate("31/02/2027")).toBeNull();
    expect(parseDate("pendiente")).toBeNull();
  });

  it("reconoce la familia en singular, plural, mayúsculas o clave", () => {
    expect(parseFamily("CATETERES")).toBe("CAT");
    expect(parseFamily("Balón")).toBe("BAL");
    expect(parseFamily("ste")).toBe("STE");
    expect(parseFamily("Guías hidrofílicas")).toBe("GUI");
    expect(parseFamily("Otros")).toBeNull();
  });
});

describe("encabezados y mapeo", () => {
  const rows: Cell[][] = [["Inventario corto CEDIS", null, null], [null, null, null], ["Fam.", "Código", "No. de lote", "Fecha cad.", "Cant."], ["Stents", A.ref, "L1", "31/12/2027", 4]];

  it("encuentra los encabezados aunque no estén en la fila 1", () => {
    expect(detectHeaderRow(rows)).toBe(2);
  });

  it("propone la columna de cada campo", () => {
    expect(guessMapping(rows[2], "stock")).toEqual({ family: 0, ref: 1, lot: 2, expiry: 3, qty: 4 });
  });
});

describe("validación de existencias", () => {
  const header: Cell[] = ["Referencia", "Descripción", "Familia", "Lote", "Caducidad", "Cantidad"];
  const mapping = guessMapping(header, "stock");
  const run = (rows: Cell[][]) => validateRows({ rows: [header, ...rows], headerRow: 0, mapping, target: "stock", catalog, today: WORK_DATE });

  it("acepta un renglón válido y limpia fecha, cantidad y espacios", () => {
    const result = run([[` ${A.ref.toLowerCase()} `, null, null, "l-01", "31/12/2027", " 1,200 "]]);
    expect(result.rows[0]).toMatchObject({ status: "insert", line: 2, lot: { ref: A.ref, lot: "L-01", expiry: "2027-12-31", qty: 1200 } });
    expect(result).toMatchObject({ inserted: 1, rejected: 0, pieces: 1200, newItems: 0 });
    expect(result.cleaning).toMatchObject({ textDates: 1, cleanedNumbers: 1 });
  });

  it("marca cada error del renglón", () => {
    const result = run([
      [null, "Sin referencia", "Stents", "L1", "31/12/2027", 2],
      [A.ref, null, null, null, "31/12/2027", 2],
      [A.ref, null, null, "L2", "31/02/2027", 2],
      [A.ref, null, null, "L3", "01/01/2026", 2],
      [A.ref, null, null, "L4", "31/12/2027", "N/D"],
      [B.ref, null, null, "L5", "31/12/2027", 3],
      [B.ref, null, null, "L5", "31/12/2027", 3],
      ["NUEVA-1", "Artículo nuevo", "Otros", "L6", "31/12/2027", 1],
      ["NUEVA-2", null, null, "L7", "31/12/2027", 1],
    ]);
    const errors = result.rows.map((r) => r.errors.join("; "));
    expect(errors[0]).toContain("Referencia vacía");
    expect(errors[1]).toContain("Lote vacío");
    expect(errors[2]).toContain("Caducidad inválida");
    expect(errors[3]).toContain("Caducidad vencida");
    expect(errors[4]).toContain("Cantidad no numérica");
    expect(errors[5]).toBe("");
    expect(errors[6]).toContain("duplicados");
    expect(errors[7]).toContain("Familia desconocida");
    expect(errors[8]).toContain("no está en el catálogo");
    expect(result).toMatchObject({ inserted: 1, rejected: 8 });
  });

  it("da de alta el artículo si la referencia es nueva y trae descripción y familia", () => {
    const result = run([
      ["NUEVA-1", "Stent de prueba 3.0 × 12 mm", "Stents", "L1", "31/12/2027", 2],
      ["NUEVA-1", "Stent de prueba 3.0 × 12 mm", "Stents", "L2", "31/12/2028", 3],
    ]);
    expect(result).toMatchObject({ inserted: 2, newItems: 1, pieces: 5 });
    expect(result.rows[0].item).toMatchObject({ ref: "NUEVA-1", family: "STE" });
    expect(result.rows[1].item).toBeUndefined();
  });

  it("ignora las filas vacías", () => {
    const result = run([[null, null, null, null, null, null], [A.ref, null, null, "L1", "31/12/2027", 1], ["", " ", null, null, null, null]]);
    expect(result.rows).toHaveLength(1);
    expect(result.cleaning.blankRows).toBe(2);
    expect(result.rows[0].line).toBe(3);
  });
});

describe("validación del catálogo", () => {
  const header: Cell[] = ["Referencia", "Descripción", "Familia", "Unidad", "Costo unitario", "Proveedor"];
  const mapping = guessMapping(header, "catalog");
  const run = (rows: Cell[][]) => validateRows({ rows: [header, ...rows], headerRow: 0, mapping, target: "catalog", catalog, today: WORK_DATE });

  it("distingue altas, actualizaciones y rechazos", () => {
    const result = run([
      ["N-1", "Balón nuevo", "Balones", "Pieza", "$4,500.00", "Proveedor de prueba"],
      [A.ref, "Descripción corregida", null, null, null, null],
      ["N-1", "Repetido", "Balones", null, null, null],
      ["N-2", "Sin familia", null, null, null, null],
      [null, "Sin referencia", "Guías", null, null, null],
    ]);
    expect(result.rows.map((r) => r.status)).toEqual(["insert", "update", "rejected", "rejected", "rejected"]);
    expect(result.rows[0].item).toEqual({ ref: "N-1", description: "Balón nuevo", family: "BAL", unit: "Pieza", cost: 4500, supplier: "Proveedor de prueba" });
    expect(result.rows[1].item).toMatchObject({ description: "Descripción corregida", family: A.family, cost: A.cost });
    expect(result.rows[2].errors).toContain("Referencia duplicada en el archivo");
    expect(result).toMatchObject({ inserted: 1, updated: 1, rejected: 3 });
  });

  it("valida 10,000 referencias en menos de un segundo", () => {
    const families = ["Catéteres", "BALONES", "stent", "Guía", "Introductores"];
    const rows: Cell[][] = Array.from({ length: 10_000 }, (_, i) => [`SIN-${String(i + 1).padStart(5, "0")}`, `Artículo sintético ${i + 1}`, families[i % 5], "Pieza", `${(1000 + i).toLocaleString("en-US")}.50`, "Proveedor sintético"]);
    const start = performance.now();
    const result = run(rows);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(result).toMatchObject({ inserted: 10_000, rejected: 0 });
  });
});

describe("lectura del archivo", () => {
  it("conserva la numeración de filas y rellena las celdas combinadas hacia abajo", () => {
    const sheet = utils.aoa_to_sheet([
      ["Inventario corto", null, null],
      [],
      ["Familia", "Referencia", "Lote"],
      ["Stents", "R-1", "L1"],
      [null, "R-2", "L2"],
    ]);
    sheet["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
      { s: { r: 3, c: 0 }, e: { r: 4, c: 0 } },
    ];
    const book = utils.book_new();
    utils.book_append_sheet(book, sheet, "Conteo");
    const parsed = readSheet(write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
    expect(parsed.sheetName).toBe("Conteo");
    expect(parsed.rows[2]).toEqual(["Familia", "Referencia", "Lote"]);
    expect(parsed.rows[4][0]).toBe("Stents");
    expect(parsed.rows[0][1]).toBeNull();
    expect(parsed.mergedCells).toBe(1);
  });
});

describe("archivo de ejemplo desordenado", () => {
  const parsed = readSheet(readFileSync(join(process.cwd(), "public/ejemplos/inventario-corto-cedis-ejemplo.xlsx")));
  const headerRow = detectHeaderRow(parsed.rows);
  const mapping = guessMapping(parsed.rows[headerRow], "stock");
  const result = validateRows({ rows: parsed.rows, headerRow, mapping, target: "stock", catalog, today: WORK_DATE, mergedCells: parsed.mergedCells });
  const count = (text: string) => result.rows.filter((r) => r.errors.some((e) => e.includes(text))).length;

  it("trae los encabezados en la fila 3 y todas las columnas se reconocen solas", () => {
    expect(headerRow).toBe(2);
    expect(Object.keys(mapping).sort()).toEqual(["cost", "description", "expiry", "family", "lot", "qty", "ref"]);
  });

  it("limpia fechas en texto, números con comas, celdas combinadas y filas vacías", () => {
    expect(result.cleaning.textDates).toBeGreaterThan(30);
    expect(result.cleaning.cleanedNumbers).toBeGreaterThan(30);
    expect(result.cleaning.mergedCells).toBe(30);
    expect(result.cleaning.blankRows).toBeGreaterThanOrEqual(5);
  });

  it("marca los dos duplicados y un caso de cada error", () => {
    expect(count("duplicados")).toBe(2);
    expect(count("Lote vacío")).toBe(1);
    expect(count("Caducidad vencida")).toBe(1);
    expect(count("Caducidad inválida")).toBe(1);
    expect(count("Cantidad no numérica")).toBe(1);
    expect(count("Referencia vacía")).toBe(1);
    expect(count("no está en el catálogo")).toBe(1);
    expect(result).toMatchObject({ inserted: 36, rejected: 8, newItems: 1 });
  });
});

describe("requerimiento exportado de ALPHA (formato provisional)", () => {
  it("lee folio, referencia y cantidad con los encabezados fuera de la primera fila, y suma repetidos", async () => {
    const { parseRequirement } = await import("./requirement");
    const rows = [
      ["ALPHA ERP · Requerimiento de almacén", null, null, null],
      ["Folio", "Referencia", "Descripción", "Cantidad"],
      ["RQ-052001", "a-1", "Uno", "2"],
      ["RQ-052001", "A-2", "Dos", " 1,200 "],
      ["RQ-052001", "A-1", "Uno otra vez", 3],
      [null, null, null, null],
      ["RQ-052001", "X-9", "No está en el catálogo", 1],
      ["RQ-052001", "A-2", "Sin cantidad", "N/D"],
    ];
    const file = parseRequirement(rows, (ref) => ref.startsWith("A-"));
    expect(file.folio).toBe("RQ-052001");
    expect(file.lines).toEqual([
      { ref: "A-1", qty: 5 },
      { ref: "A-2", qty: 1200 },
    ]);
    expect(file.unknown).toEqual(["X-9"]);
    expect(file.invalid).toBe(1);
  });

  it("sin columnas de referencia y cantidad no regresa renglones", async () => {
    const { parseRequirement } = await import("./requirement");
    expect(parseRequirement([["Nombre", "Notas"], ["a", "b"]], () => true).lines).toEqual([]);
  });
});
