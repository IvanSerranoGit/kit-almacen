// Datos maestros de DIART: sedes, almacenes, familias, proveedores y catálogo simulado.
// Las descripciones son genéricas (sin marcas) y los costos son de ejemplo (docs/05-indicaciones-diart.md).

export type SiteKey = "CED" | "LEO" | "TEX" | "TLA" | "PAC" | "SAT" | "DUR" | "MAR";
export type FamilyKey = "CAT" | "BAL" | "STE" | "GUI" | "INT";
export type SupplierKey = "P01" | "P02" | "P03" | "P04";
/** Cómo se repone una sede: por transferencia, o por remisión de cada procedimiento más transferencia. */
export type FlowKey = "transfer" | "remission";
export type ConnectivityKey = "fixed" | "cellular" | "offline";
/** Clave de almacén: la sede y un consecutivo, por ejemplo `LEO-01`. */
export type WarehouseKey = string;

export interface Warehouse {
  key: WarehouseKey;
  site: SiteKey;
  name: string;
}

export interface Site {
  key: SiteKey;
  name: string;
  shortName: string;
  kind: "cedis" | "site";
  /** Valores provisionales, editables en el catálogo de sedes (CEDIS no tiene flujo de reposición). */
  flow: FlowKey | null;
  connectivity: ConnectivityKey;
  /** Día del mes en que corta el servicio; el conteo cíclico va después. */
  cutoffDay: number;
  /** El modelo admite varios almacenes por sede; la demo usa uno. */
  warehouses: Warehouse[];
  /** Almacenista de la sede. */
  storekeeper: string;
  /** Administrativo del servicio (las sedes; CEDIS no tiene). */
  clerk: string;
  /** Procedimientos por día hábil, para la simulación. */
  procedures: number;
  /** Piezas objetivo al inicio de la simulación. */
  pieces: number;
  /** Fracción del catálogo que maneja la sede. */
  range: number;
  /** Días de traslado desde CEDIS. */
  transitDays: number;
  /** Día de la semana en que registra su requerimiento (0 = domingo). */
  requestDay: number;
}

const site = (
  key: SiteKey,
  name: string,
  shortName: string,
  flow: FlowKey | null,
  connectivity: ConnectivityKey,
  cutoffDay: number,
  storekeeper: string,
  clerk: string,
  procedures: number,
  pieces: number,
  range: number,
  transitDays: number,
  requestDay: number,
): Site => ({
  key,
  name,
  shortName,
  kind: key === "CED" ? "cedis" : "site",
  flow,
  connectivity,
  cutoffDay,
  warehouses: [{ key: `${key}-01`, site: key, name: key === "CED" ? "Almacén central" : "Almacén de hemodinamia" }],
  storekeeper,
  clerk,
  procedures,
  pieces,
  range,
  transitDays,
  requestDay,
});

// Nombres de sede como vienen en el Excel de DIART ("Azura Satélite" y "Azaura Durango": por confirmar).
// Flujo provisional: transferencia fuera del valle de México, remisión en la zona metropolitana.
export const SITES: Site[] = [
  site("CED", "CEDIS DIART", "CEDIS", null, "fixed", 28, "Laura Méndez", "", 0, 5900, 1, 0, 1),
  site("LEO", "León", "León", "transfer", "fixed", 25, "Jorge Ramírez", "Patricia Luna", 6, 9450, 0.96, 2, 2),
  site("TEX", "Texcoco", "Texcoco", "remission", "offline", 20, "Ana Torres", "Raúl Cisneros", 1.2, 1500, 0.5, 1, 4),
  site("TLA", "Tlaxcala", "Tlaxcala", "transfer", "fixed", 15, "Miguel Ortiz", "Elena Vargas", 1.6, 1900, 0.56, 1, 3),
  site("PAC", "Pachuca", "Pachuca", "transfer", "fixed", 25, "Sofía Navarro", "Héctor Salas", 2.2, 2400, 0.64, 1, 4),
  site("SAT", "Azura Satélite", "Satélite", "remission", "cellular", 10, "Daniel Rojas", "Mónica Paredes", 2, 1800, 0.58, 1, 5),
  site("DUR", "Azaura Durango", "Durango", "transfer", "fixed", 5, "Carmen Ibarra", "Luis Zamora", 1.8, 2100, 0.6, 2, 1),
  site("MAR", "Marina", "Marina", "remission", "cellular", 18, "Iván Castillo", "Teresa Aguirre", 1.5, 1600, 0.52, 1, 2),
];

export const SITE_BY_KEY = Object.fromEntries(SITES.map((s) => [s.key, s])) as Record<SiteKey, Site>;
export const BRANCHES = SITES.filter((s) => s.kind === "site");
export const CEDIS: SiteKey = "CED";
export const WAREHOUSES: Warehouse[] = SITES.flatMap((s) => s.warehouses);
export const WAREHOUSE_BY_KEY: Record<WarehouseKey, Warehouse> = Object.fromEntries(WAREHOUSES.map((w) => [w.key, w]));
/** Almacén principal de la sede (el único, mientras DIART no diga si hay más). */
export const mainWarehouse = (key: SiteKey): WarehouseKey => SITE_BY_KEY[key].warehouses[0].key;

/** Rol que autoriza y perfil de Compras. DIART no los nombró: por confirmar. */
export const MANAGER_USER = "Gabriela Fuentes";
export const PURCHASING_USER = "Rosa Gálvez";
/** Servicio único por sede mientras DIART no comparta su catálogo de servicios. */
export const SERVICE = "Hemodinamia";

export interface Family {
  key: FamilyKey;
  name: string;
  singular: string;
  /** Referencias simuladas. */
  count: number;
  /** Costo de ejemplo en MXN (mínimo y máximo). */
  cost: [number, number];
}

export const FAMILIES: Family[] = [
  { key: "CAT", name: "Catéteres", singular: "Catéter", count: 90, cost: [900, 6000] },
  { key: "BAL", name: "Balones", singular: "Balón", count: 110, cost: [3000, 15000] },
  { key: "STE", name: "Stents", singular: "Stent", count: 120, cost: [8000, 35000] },
  { key: "GUI", name: "Guías", singular: "Guía", count: 60, cost: [800, 4500] },
  { key: "INT", name: "Introductores", singular: "Introductor", count: 40, cost: [300, 1500] },
];
export const FAMILY_BY_KEY = Object.fromEntries(FAMILIES.map((f) => [f.key, f])) as Record<FamilyKey, Family>;

export interface Supplier {
  key: SupplierKey;
  name: string;
}

// Nombres inventados para la demo.
export const SUPPLIERS: Supplier[] = [
  { key: "P01", name: "Insumos Cardiovasculares del Centro" },
  { key: "P02", name: "Distribuidora Hemodinámica Nacional" },
  { key: "P03", name: "Suministros Endovasculares del Bajío" },
  { key: "P04", name: "Material Intervencionista de Occidente" },
];
export const SUPPLIER_BY_KEY = Object.fromEntries(SUPPLIERS.map((s) => [s.key, s])) as Record<SupplierKey, Supplier>;

export interface Item {
  /** Identificador operativo y clave única del artículo. */
  ref: string;
  description: string;
  family: FamilyKey;
  /** Unidad de medida. */
  unit: string;
  /** Costo unitario de catálogo. */
  cost: number;
  supplier: SupplierKey;
  /** Peso de uso en la simulación (qué tan seguido se consume). */
  weight: number;
}

/** Generador determinístico (mulberry32). */
export function createRng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Draft = [ref: string, description: string];

/** Número sin punto para armar referencias: 3.0 → "30", 2.25 → "225". */
const code = (n: number): string => (Number.isInteger(n) ? `${n}0` : String(n).replace(".", ""));
const mm = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

function catheters(): Draft[] {
  const out: Draft[] = [];
  const diagnostic = ["JR4", "JL4", "JL3.5", "JR3.5", "AL1", "AR1", "MPA", "JL5", "JR5", "AL2", "AR2"];
  for (const fr of [6, 5])
    for (const curve of diagnostic) out.push([`CDX-${curve.replace(".", "")}-${fr}F`, `Catéter diagnóstico ${curve} ${fr} Fr 100 cm`]);
  for (const fr of [6, 5, 4]) out.push([`CDX-PIG-${fr}F`, `Catéter diagnóstico pigtail ${fr} Fr 110 cm`]);
  const guiding = ["EBU 3.5", "JR4", "EBU 4.0", "JL4", "EBU 3.0", "JL3.5", "AL1", "EBU 3.75", "AL2", "JR3.5", "AR1", "JL4.5", "MPA", "AL0.75", "AR2", "IMA"];
  for (const fr of [6, 7]) for (const curve of guiding) out.push([`CGU-${curve.replace(/[ .]/g, "")}-${fr}F`, `Catéter guía ${curve} ${fr} Fr`]);
  for (const curve of guiding.slice(0, 7)) out.push([`CGU-${curve.replace(/[ .]/g, "")}-5F`, `Catéter guía ${curve} 5 Fr`]);
  for (const length of [130, 150]) out.push([`CMC-18-${length}`, `Microcatéter coronario 1.8 Fr ${length} cm`]);
  for (const fr of [6, 7, 5.5]) out.push([`CEX-${code(fr)}F`, `Catéter de extensión de guía ${fr} Fr`]);
  for (const fr of [6, 7]) out.push([`CAS-${fr}F`, `Catéter de aspiración de trombos ${fr} Fr`]);
  for (const fr of [5, 6]) out.push([`CDX-RAD-${fr}F`, `Catéter diagnóstico radial universal ${fr} Fr 110 cm`]);
  for (const curve of diagnostic.slice(0, 6)) out.push([`CDX-${curve.replace(".", "")}-4F`, `Catéter diagnóstico ${curve} 4 Fr 100 cm`]);
  for (const curve of ["JR4", "JL4", "MPA"]) out.push([`CDX-${curve}-6F-125`, `Catéter diagnóstico ${curve} 6 Fr 125 cm`]);
  for (const curve of guiding.slice(0, 6)) out.push([`CGU-${curve.replace(/[ .]/g, "")}-8F`, `Catéter guía ${curve} 8 Fr`]);
  for (const fr of [5, 6]) out.push([`CDX-MAM-${fr}F`, `Catéter diagnóstico para mamaria ${fr} Fr 100 cm`]);
  return out;
}

function balloons(): Draft[] {
  const out: Draft[] = [];
  for (const length of [15, 20, 10, 30])
    for (const d of [2.5, 3.0, 2.0, 3.5, 2.75, 2.25, 1.5, 4.0, 3.25, 1.25]) out.push([`BSD-${code(d)}-${length}`, `Balón semidistensible ${mm(d)} × ${length} mm`]);
  for (const length of [12, 15, 8, 20])
    for (const d of [3.0, 3.5, 2.5, 4.0, 2.75, 3.25, 4.5, 2.25, 3.75, 2.0, 5.0]) out.push([`BND-${code(d)}-${length}`, `Balón no distensible ${mm(d)} × ${length} mm`]);
  for (const length of [20, 15, 30]) for (const d of [3.0, 2.5, 3.5, 2.0]) out.push([`BLF-${code(d)}-${length}`, `Balón liberador de fármaco ${mm(d)} × ${length} mm`]);
  for (const length of [10, 6, 15]) for (const d of [3.0, 2.5, 3.5]) out.push([`BCO-${code(d)}-${length}`, `Balón de corte ${mm(d)} × ${length} mm`]);
  for (const length of [40, 80]) for (const d of [5, 4, 6]) out.push([`BPE-${code(d)}-${length}`, `Balón periférico ${mm(d)} × ${length} mm`]);
  return out;
}

function stents(): Draft[] {
  const out: Draft[] = [];
  for (const length of [18, 22, 15, 26, 12, 30, 34, 38, 8])
    for (const d of [3.0, 2.75, 3.5, 2.5, 2.25, 4.0]) out.push([`SLF-${code(d)}-${length}`, `Stent liberador de fármaco ${mm(d)} × ${length} mm`]);
  for (const length of [15, 18, 12, 22]) for (const d of [4.5, 5.0]) out.push([`SLF-${code(d)}-${length}`, `Stent liberador de fármaco ${mm(d)} × ${length} mm`]);
  for (const length of [15, 18, 12, 24, 9]) for (const d of [3.0, 3.5, 2.5, 4.0]) out.push([`SME-${code(d)}-${length}`, `Stent metálico ${mm(d)} × ${length} mm`]);
  for (const length of [19, 16, 26]) for (const d of [3.5, 3.0, 4.0, 4.5]) out.push([`SRE-${code(d)}-${length}`, `Stent recubierto ${mm(d)} × ${length} mm`]);
  for (const length of [60, 40, 80, 100]) for (const d of [7, 6, 8, 9, 10]) out.push([`SPA-${code(d)}-${length}`, `Stent periférico autoexpandible ${mm(d)} × ${length} mm`]);
  for (const length of [27, 18, 37]) for (const d of [7, 6, 8]) out.push([`SPB-${code(d)}-${length}`, `Stent periférico expandible con balón ${mm(d)} × ${length} mm`]);
  return out;
}

function wires(): Draft[] {
  const out: Draft[] = [];
  const coronary: [string, string][] = [
    ["TS", "de trabajo punta suave"],
    ["TI", "de trabajo punta intermedia"],
    ["HI", "hidrofílica"],
    ["SE", "de soporte extra"],
    ["AT", "de alto torque"],
    ["OT", "para oclusión total"],
    ["PP", "de punta polimérica"],
  ];
  for (const length of [190, 300, 180]) for (const [c, name] of coronary) out.push([`GCO-14-${c}-${length}`, `Guía coronaria 0.014" ${name} ${length} cm`]);
  for (const length of [150, 180, 260])
    for (const [c, name] of [["R", "recta"], ["A", "angulada"]])
      for (const [s, stiff] of [["", ""], ["X", " rígida"]]) out.push([`GHI-35-${c}${s}-${length}`, `Guía hidrofílica 0.035" ${name}${stiff} ${length} cm`]);
  for (const gauge of [35, 38, 32]) for (const length of [150, 180, 260]) out.push([`GTE-${gauge}-J-${length}`, `Guía teflonada 0.0${gauge}" punta J ${length} cm`]);
  for (const [s, name] of [["R", "rígida"], ["XR", "extra rígida"]]) out.push([`GIN-35-${s}-260`, `Guía de intercambio 0.035" ${name} 260 cm`]);
  for (const length of [150, 200, 300]) for (const [c, name] of [["E", "estándar"], ["H", "hidrofílica"]]) out.push([`GPE-18-${c}-${length}`, `Guía periférica 0.018" ${name} ${length} cm`]);
  out.push(["GPR-14-185", 'Guía de presión 0.014" 185 cm']);
  for (const length of [150, 180, 260]) for (const [c, name] of [["E", "estándar"], ["H", "hidrofílica"]]) out.push([`GPE-25-${c}-${length}`, `Guía periférica 0.025" ${name} ${length} cm`]);
  for (const length of [150, 180, 260]) out.push([`GPE-21-${length}`, `Guía periférica 0.021" ${length} cm`]);
  return out;
}

function sheaths(): Draft[] {
  const out: Draft[] = [];
  for (const length of [10, 7, 16]) for (const fr of [6, 5, 7, 4]) out.push([`IRA-${fr}F-${length}`, `Introductor radial ${fr} Fr ${length} cm`]);
  for (const length of [10, 16]) for (const fr of [6, 5, 7]) out.push([`IRH-${fr}F-${length}`, `Introductor radial hidrofílico ${fr} Fr ${length} cm`]);
  for (const length of [11, 23]) for (const fr of [6, 7, 5, 8, 4, 9]) out.push([`IFE-${fr}F-${length}`, `Introductor femoral ${fr} Fr ${length} cm`]);
  for (const length of [45, 90]) for (const fr of [6, 7, 5, 8]) out.push([`ILT-${fr}F-${length}`, `Introductor largo trenzado ${fr} Fr ${length} cm`]);
  for (const fr of [4, 5]) out.push([`IPE-${fr}F-7`, `Introductor pediátrico ${fr} Fr 7 cm`]);
  return out;
}

const GENERATORS: Record<FamilyKey, () => Draft[]> = { CAT: catheters, BAL: balloons, STE: stents, GUI: wires, INT: sheaths };
/** Proveedor principal más frecuente por familia. */
const MAIN_SUPPLIER: Record<FamilyKey, SupplierKey> = { CAT: "P01", BAL: "P02", STE: "P02", GUI: "P03", INT: "P01" };

function buildCatalog(): Item[] {
  // Semilla propia: el catálogo no cambia aunque cambie la simulación.
  const R = createRng(20261216);
  const items: Item[] = [];
  for (const family of FAMILIES) {
    const drafts = GENERATORS[family.key]().slice(0, family.count);
    drafts.forEach(([ref, description], i) => {
      const [low, high] = family.cost;
      const cost = Math.round((low + (high - low) * Math.pow(R(), 1.4)) / 10) * 10;
      // Las primeras de cada lista son las medidas más usadas.
      const rank = 1 - i / drafts.length;
      const weight = 0.08 + 2.6 * Math.pow(rank, 2.4) * (0.55 + 0.9 * R());
      const supplier = R() < 0.72 ? MAIN_SUPPLIER[family.key] : SUPPLIERS[Math.floor(R() * SUPPLIERS.length)].key;
      items.push({ ref, description, family: family.key, unit: "Pieza", cost, supplier, weight });
    });
  }
  return items;
}

export const ITEMS: Item[] = buildCatalog();
export const ITEM_BY_REF: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.ref, i]));

// Calendario de la simulación.

/**
 * Fecha de trabajo de la demo. Provisional: se fija en la fecha de la presentación a DIART.
 * Toda la historia simulada se acomoda sola alrededor de esta fecha.
 */
export const WORK_DATE = "2026-12-28";
/** 13 semanas de historia antes de la fecha de trabajo. */
export const HISTORY_DAYS = 91;
/** Índice del día de trabajo. Los días 0 a 90 son historia. */
export const TODAY = HISTORY_DAYS;
export const DEFAULT_SEED = 7;

const DAY_MS = 864e5;
const utc = (iso: string): number => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));

/** Primer día de la simulación (UTC) para una fecha de trabajo. */
export const startOf = (workDate: string = WORK_DATE): number => utc(workDate) - HISTORY_DAYS * DAY_MS;
export const START = startOf();

/** Fecha ISO (aaaa-mm-dd) del día `i` de la simulación. */
export const isoDate = (i: number, start: number = START): string => new Date(start + i * DAY_MS).toISOString().slice(0, 10);
/** Día de la semana del día `i` (0 = domingo). */
export const weekday = (i: number, start: number = START): number => new Date(start + i * DAY_MS).getUTCDay();
/** Día del mes del día `i`. */
export const monthDay = (i: number, start: number = START): number => new Date(start + i * DAY_MS).getUTCDate();

export const pad = (n: number, width: number): string => String(n).padStart(width, "0");
