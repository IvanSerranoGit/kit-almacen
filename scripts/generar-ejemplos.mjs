// Genera los archivos de ejemplo del asistente de importación (bloque 2 de DIART):
//  - inventario-corto-cedis-ejemplo.xlsx: desordenado a propósito (encabezados en la fila 3, fechas como texto,
//    celdas combinadas, filas vacías, números con comas y dos renglones duplicados).
//  - catalogo-10000-referencias.xlsx: catálogo sintético para la prueba de volumen.
// Uso: node scripts/generar-ejemplos.mjs  (Node 24 lee el catálogo del motor directamente del .ts)
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as XLSX from "xlsx";
import { FAMILIES, ITEMS, createRng } from "../src/lib/engine/data.ts";

const root = join(import.meta.dirname, "..");
const outDir = join(root, "public", "ejemplos");
mkdirSync(outDir, { recursive: true });
const rng = createRng(7);
const pick = (list) => list[Math.floor(rng() * list.length)];
const save = (book, name) => writeFileSync(join(outDir, name), XLSX.write(book, { type: "buffer", bookType: "xlsx", compression: true }));

// --- Inventario corto de CEDIS, desordenado ---
{
  const rows = [
    ["INVENTARIO CORTO · CEDIS DIART (EJEMPLO)", null, null, null, null, null, null],
    ["Conteo físico del 21/12/2026 · Capturó: almacén CEDIS · Datos de ejemplo", null, null, null, null, null, null],
    ["Fam.", "Código / Referencia", "Descripción del artículo", "No. de lote", "Fecha cad.", "Cant.", "Costo unit."],
  ];
  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
  ];
  const dates = ["31/12/2027", "30/06/2027", "15-03-2028", "28/02/2028", "31/10/2027", "2028-01-31", "09/2027", "30 abr 2028"];
  let lot = 270100;
  let first;
  for (const family of FAMILIES) {
    const items = ITEMS.filter((i) => i.family === family.key);
    const start = rows.length;
    for (let n = 0; n < 7; n++) {
      const item = items[Math.floor(rng() * items.length)];
      const qty = 2 + Math.floor(rng() * 30);
      // Mezcla a propósito: referencias en minúsculas o con espacios, cantidades como texto y costos con comas.
      const ref = n === 2 ? `  ${item.ref.toLowerCase()} ` : item.ref;
      const quantity = n === 1 ? ` ${qty} ` : n === 4 && family.key === "INT" ? "1,200" : n === 4 ? `${qty} pzas` : qty;
      const row = [n === 0 ? family.name.toUpperCase() : null, ref, item.description, `L-${lot++}`, pick(dates), quantity, `$${item.cost.toLocaleString("en-US")}.00`];
      rows.push(row);
      first ??= row;
    }
    // La familia viene en una celda combinada hacia abajo.
    merges.push({ s: { r: start, c: 0 }, e: { r: rows.length - 1, c: 0 } });
    rows.push([null, null, null, null, null, null, null]);
  }
  const anyItem = ITEMS[40];
  rows.push(
    ["OTROS RENGLONES", null, null, null, null, null, null],
    // Dos renglones duplicados (misma referencia y lote que renglones anteriores).
    [null, first[1], first[2], first[3], first[4], first[5], first[6]],
    [null, rows[4][1], rows[4][2], rows[4][3], rows[4][4], 3, rows[4][6]],
    // Errores típicos de un conteo capturado a mano.
    [null, anyItem.ref, anyItem.description, null, "31/12/2027", 4, null],
    [null, ITEMS[41].ref, ITEMS[41].description, "L-269901", "30/11/2026", 2, null],
    [null, ITEMS[42].ref, ITEMS[42].description, "L-269902", "31/02/2028", 5, null],
    [null, ITEMS[43].ref, ITEMS[43].description, "L-269903", "31/12/2027", "N/D", null],
    [null, null, "Stent sin referencia", "L-269904", "31/12/2027", 1, null],
    // Dos referencias que no están en el catálogo: una trae descripción y familia (se da de alta) y la otra no.
    ["Stents", "SLF-EJ-275-22", "Stent liberador de fármaco 2.75 × 22 mm (referencia nueva)", "L-269905", "31/12/2027", 6, "$18,500.00"],
    [null, "REF-DESCONOCIDA-01", null, "L-269906", "31/12/2027", 2, null],
  );
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!merges"] = merges;
  sheet["!cols"] = [{ wch: 16 }, { wch: 22 }, { wch: 52 }, { wch: 14 }, { wch: 14 }, { wch: 9 }, { wch: 14 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Conteo CEDIS");
  save(book, "inventario-corto-cedis-ejemplo.xlsx");
  mkdirSync(join(root, "referencia", "diart"), { recursive: true });
  copyFileSync(join(outDir, "inventario-corto-cedis-ejemplo.xlsx"), join(root, "referencia", "diart", "inventario-corto-cedis-ejemplo.xlsx"));
  console.log(`inventario-corto-cedis-ejemplo.xlsx: ${rows.length} filas`);
}

// --- Catálogo sintético de 10,000 referencias ---
{
  const names = { CAT: ["Catéter diagnóstico", "Catéter guía", "Microcatéter"], BAL: ["Balón semidistensible", "Balón no distensible", "Balón de corte"], STE: ["Stent liberador de fármaco", "Stent metálico", "Stent periférico"], GUI: ["Guía hidrofílica", "Guía de soporte", "Guía de intercambio"], INT: ["Introductor radial", "Introductor femoral", "Introductor largo"] };
  const written = ["Catéteres", "Balones", "Stents", "Guías", "Introductores"];
  const suppliers = ["Proveedor sintético A", "Proveedor sintético B", "Proveedor sintético C"];
  const rows = [["Referencia", "Descripción", "Familia", "Unidad de medida", "Costo unitario", "Proveedor"]];
  for (let i = 1; i <= 10000; i++) {
    const family = FAMILIES[i % FAMILIES.length];
    const cost = Math.round(family.cost[0] + rng() * (family.cost[1] - family.cost[0]));
    const size = family.key === "BAL" || family.key === "STE" ? `${(2 + Math.floor(rng() * 9) * 0.25).toFixed(2)} × ${8 + Math.floor(rng() * 8) * 4} mm` : `${4 + Math.floor(rng() * 5)} Fr`;
    rows.push([`SIN-${String(i).padStart(5, "0")}`, `${pick(names[family.key])} ${size} · sintético ${i}`, written[i % FAMILIES.length], "Pieza", cost, pick(suppliers)]);
  }
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = [{ wch: 14 }, { wch: 56 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 24 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Catálogo");
  save(book, "catalogo-10000-referencias.xlsx");
  console.log(`catalogo-10000-referencias.xlsx: ${rows.length - 1} referencias`);
}

// --- Requerimiento exportado de ALPHA (formato provisional, por confirmar) ---
{
  const rows = [
    ["ALPHA ERP · Requerimiento de almacén (EJEMPLO)", null, null, null],
    ["Folio", "Referencia", "Descripción", "Cantidad"],
  ];
  const wanted = FAMILIES.flatMap((f) => ITEMS.filter((i) => i.family === f.key).sort((a, b) => b.weight - a.weight).slice(0, 2));
  wanted.forEach((item, index) => rows.push(["RQ-052001", item.ref, item.description, index % 3 === 0 ? "2" : index % 3 === 1 ? 3 : 1]));
  rows.push(["RQ-052001", "REF-DESCONOCIDA-01", "Artículo que no está en el catálogo", 1]);
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
  sheet["!cols"] = [{ wch: 14 }, { wch: 18 }, { wch: 46 }, { wch: 10 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Requerimiento");
  save(book, "requerimiento-alpha-ejemplo.xlsx");
}

