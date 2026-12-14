// Datos maestros de la red: almacenes, áreas, proveedores e insumos.
// Portado de `referencia/engine.js` sin cambiar valores.

export type WarehouseKey = "CEN" | "NTE" | "SUR" | "ORI" | "PTE";
export type AreaKey = "URG" | "CEX" | "HOS" | "QX" | "LAB" | "CUR";
export type SupplierKey = "P01" | "P02" | "P03" | "P04";
export type CategoryKey = "CUR" | "EPP" | "INY" | "SOL" | "DES" | "LAB" | "QUI";

export type AreaWeights = Partial<Record<AreaKey, number>>;

export interface Warehouse {
  key: WarehouseKey;
  name: string;
  shortName: string;
  kind: "central" | "unit";
  manager: string;
  role: string;
  /** Factor de tamaño de la unidad (solo unidades). */
  factor: number;
  /** Áreas de consumo de la unidad. */
  areas: AreaKey[];
  /** Días de la semana en que la unidad pide al central (0 = domingo). */
  requestDays: number[];
}

export interface Area {
  key: AreaKey;
  name: string;
  /** Factor de actividad por día de la semana (0 = domingo). */
  dayFactor: number[];
  /** Días de la semana en que el área recibe vales de entrega. */
  voucherDays: number[];
}

export interface Supplier {
  key: SupplierKey;
  name: string;
  /** Días de entrega. */
  leadTime: number;
}

export interface Category {
  key: CategoryKey;
  name: string;
  supplier: SupplierKey;
  weights: AreaWeights;
}

export interface Item {
  sku: string;
  name: string;
  /** Unidad de manejo. */
  unit: string;
  /** Piezas por empaque de compra. */
  pack: number;
  cost: number;
  /** Vida útil en meses. */
  shelfLifeMonths: number;
  /** Consumo diario base. */
  rate: number;
  /** Insumo con demanda estacional (temporada respiratoria). */
  seasonal: boolean;
  category: CategoryKey;
  supplier: SupplierKey;
  weights: AreaWeights;
}

/** Lunes 14 de septiembre de 2026 (UTC). */
export const START = Date.UTC(2026, 8, 14);
export const DAYS = 90;
/** Índice del día de trabajo de la demo: sábado 12 de diciembre de 2026. */
export const TODAY = DAYS - 1;
/** 7 días de revisión semanal + 10 de seguridad. */
export const SAFETY_DAYS = 17;
export const DEFAULT_SEED = 7;
export const PURCHASING_USER = "Rosa Gálvez";

const DAY_MS = 864e5;

/** Fecha ISO (aaaa-mm-dd) del día `i` de la simulación. */
export const isoDate = (i: number): string =>
  new Date(START + i * DAY_MS).toISOString().slice(0, 10);

/** Día de la semana del día `i` (0 = domingo). */
export const weekday = (i: number): number => (1 + i) % 7;

export const pad = (n: number, width: number): string =>
  String(n).padStart(width, "0");

export const WAREHOUSES: Warehouse[] = [
  { key: "CEN", name: "Almacén Central", shortName: "Central", kind: "central", manager: "Laura Méndez", role: "Jefa de almacén central", factor: 0, areas: [], requestDays: [] },
  { key: "NTE", name: "Unidad Norte", shortName: "Norte", kind: "unit", manager: "Jorge Ramírez", role: "Almacenista", factor: 1.3, areas: ["URG", "CEX", "HOS", "QX", "LAB", "CUR"], requestDays: [1, 3, 5] },
  { key: "SUR", name: "Unidad Sur", shortName: "Sur", kind: "unit", manager: "Ana Torres", role: "Almacenista", factor: 1, areas: ["URG", "CEX", "HOS", "LAB", "CUR"], requestDays: [2, 5] },
  { key: "ORI", name: "Unidad Oriente", shortName: "Oriente", kind: "unit", manager: "Miguel Ortiz", role: "Almacenista", factor: 0.8, areas: ["URG", "CEX", "LAB", "CUR"], requestDays: [1, 4] },
  { key: "PTE", name: "Unidad Poniente", shortName: "Poniente", kind: "unit", manager: "Sofía Navarro", role: "Almacenista", factor: 0.6, areas: ["CEX", "LAB", "CUR"], requestDays: [3, 6] },
];

export const UNITS: Warehouse[] = WAREHOUSES.filter((w) => w.kind === "unit");

export const AREAS: Area[] = [
  { key: "URG", name: "Urgencias", dayFactor: [0.8, 1, 1, 1, 1, 1, 0.8], voucherDays: [1, 3, 5] },
  { key: "CEX", name: "Consulta externa", dayFactor: [0, 1, 1, 1, 1, 1, 0.5], voucherDays: [2, 5] },
  { key: "HOS", name: "Hospitalización", dayFactor: [1, 1, 1, 1, 1, 1, 1], voucherDays: [1, 3, 5] },
  { key: "QX", name: "Quirófano", dayFactor: [0, 1, 1, 1, 1, 1, 0.3], voucherDays: [1, 4] },
  { key: "LAB", name: "Laboratorio", dayFactor: [0, 1, 1, 1, 1, 1, 0.6], voucherDays: [2, 5] },
  { key: "CUR", name: "Curaciones", dayFactor: [0, 1, 1, 1, 1, 1, 0.6], voucherDays: [2, 5] },
];

export const SUPPLIERS: Supplier[] = [
  { key: "P01", name: "Distribuidora Orión", leadTime: 6 },
  { key: "P02", name: "Suministros Tláloc", leadTime: 8 },
  { key: "P03", name: "Insumos Clínicos Andrómeda", leadTime: 10 },
  { key: "P04", name: "Grupo Cuauhtli Laboratorio", leadTime: 12 },
];

export const CATEGORIES: Record<CategoryKey, Category> = {
  CUR: { key: "CUR", name: "Curación", supplier: "P01", weights: { URG: 0.3, CEX: 0.1, HOS: 0.2, QX: 0.1, CUR: 0.3 } },
  EPP: { key: "EPP", name: "Protección personal", supplier: "P02", weights: { URG: 0.25, CEX: 0.15, HOS: 0.2, QX: 0.2, LAB: 0.1, CUR: 0.1 } },
  INY: { key: "INY", name: "Aplicación e infusión", supplier: "P03", weights: { URG: 0.35, CEX: 0.1, HOS: 0.35, QX: 0.1, CUR: 0.1 } },
  SOL: { key: "SOL", name: "Soluciones", supplier: "P03", weights: { URG: 0.4, HOS: 0.45, QX: 0.15 } },
  DES: { key: "DES", name: "Antisepsia y limpieza", supplier: "P02", weights: { URG: 0.2, CEX: 0.15, HOS: 0.2, QX: 0.15, LAB: 0.15, CUR: 0.15 } },
  LAB: { key: "LAB", name: "Laboratorio y diagnóstico", supplier: "P04", weights: { LAB: 0.85, URG: 0.1, CEX: 0.05 } },
  QUI: { key: "QUI", name: "Quirúrgico", supplier: "P01", weights: { QX: 0.6, URG: 0.3, CUR: 0.1 } },
};

const GLUCOSE: AreaWeights = { URG: 0.3, HOS: 0.3, CEX: 0.3, LAB: 0.1 };
const RESPIRATORY: AreaWeights = { URG: 0.6, CEX: 0.4 };

// [clave, nombre, unidad, empaque, costo, vida útil (meses), consumo base, estacional, pesos propios]
type ItemRow = [string, string, string, number, number, number, number, number?, AreaWeights?];

const ITEM_ROWS: ItemRow[] = [
  ["CUR-001", "Gasa estéril 10 × 10 cm (sobre con 2)", "sobre", 100, 2.8, 36, 18],
  ["CUR-002", "Venda elástica 10 cm", "pieza", 12, 14.5, 60, 2.5],
  ["CUR-003", "Cinta microporosa 2.5 cm", "rollo", 12, 18.9, 36, 2],
  ["CUR-004", "Apósito transparente 6 × 7 cm", "pieza", 50, 9.6, 36, 5],
  ["CUR-005", "Algodón plisado 300 g", "paquete", 10, 62, 60, 0.6],
  ["EPP-001", "Guante de nitrilo talla M (caja con 100)", "caja", 10, 185, 36, 1.6],
  ["EPP-002", "Guante de nitrilo talla G (caja con 100)", "caja", 10, 185, 36, 1],
  ["EPP-003", "Cubrebocas tricapa (caja con 50)", "caja", 20, 45, 36, 1.2, 1],
  ["EPP-004", "Respirador N95", "pieza", 20, 28, 36, 3, 1],
  ["EPP-005", "Bata desechable", "pieza", 50, 22, 60, 6],
  ["EPP-006", "Gorro desechable (paquete con 100)", "paquete", 10, 75, 60, 0.4],
  ["INY-001", "Jeringa 5 ml con aguja 21G", "pieza", 100, 3.2, 60, 30],
  ["INY-002", "Jeringa 10 ml con aguja 21G", "pieza", 100, 4.1, 60, 14],
  ["INY-003", "Jeringa para insulina 1 ml", "pieza", 100, 2.9, 60, 10],
  ["INY-004", "Catéter intravenoso 22G", "pieza", 50, 16.8, 48, 6],
  ["INY-005", "Equipo de venoclisis", "pieza", 50, 19.5, 48, 6],
  ["INY-006", "Llave de tres vías", "pieza", 50, 11.2, 48, 3],
  ["SOL-001", "Solución salina 0.9 % 1000 ml", "bolsa", 12, 38, 24, 8],
  ["SOL-002", "Solución Hartmann 1000 ml", "bolsa", 12, 41, 24, 4],
  ["SOL-003", "Solución glucosada 5 % 500 ml", "bolsa", 24, 29.5, 24, 3],
  ["SOL-004", "Agua inyectable 10 ml", "ampolleta", 100, 3.5, 36, 12],
  ["DES-001", "Alcohol etílico 70 % 1 l", "frasco", 12, 54, 24, 1.2],
  ["DES-002", "Gel antibacterial 1 l", "frasco", 12, 69, 24, 1.5],
  ["DES-003", "Clorhexidina 2 % 500 ml", "frasco", 12, 96, 18, 0.5],
  ["DES-004", "Yodopovidona 10 % 120 ml", "frasco", 24, 38, 18, 0.7],
  ["DES-005", "Toallitas desinfectantes (bote con 100)", "bote", 12, 115, 24, 0.8],
  ["LAB-001", "Tubo tapa roja 6 ml (caja con 100)", "caja", 10, 320, 18, 0.35],
  ["LAB-002", "Tubo tapa lila EDTA 4 ml (caja con 100)", "caja", 10, 340, 18, 0.3],
  ["LAB-003", "Tira reactiva de glucosa (frasco con 50)", "frasco", 10, 210, 12, 0.6, 0, GLUCOSE],
  ["LAB-004", "Lanceta estéril (caja con 100)", "caja", 10, 98, 36, 0.4, 0, GLUCOSE],
  ["LAB-005", "Prueba rápida de antígeno respiratorio", "pieza", 25, 95, 12, 3, 1, RESPIRATORY],
  ["QUI-001", "Sutura nylon 3-0", "sobre", 12, 32, 60, 2],
  ["QUI-002", "Sutura absorbible 2-0", "sobre", 12, 58, 48, 1.2],
  ["QUI-003", "Hoja de bisturí #15", "pieza", 100, 4.8, 60, 3],
  ["QUI-004", "Campo quirúrgico estéril", "pieza", 50, 26, 60, 2.5],
  ["QUI-005", "Sonda Foley 16 Fr", "pieza", 10, 34, 48, 0.6],
];

export const ITEMS: Item[] = ITEM_ROWS.map(
  ([sku, name, unit, pack, cost, shelfLifeMonths, rate, seasonal, weights]) => {
    const category = sku.slice(0, 3) as CategoryKey;
    return {
      sku,
      name,
      unit,
      pack,
      cost,
      shelfLifeMonths,
      rate,
      seasonal: !!seasonal,
      category,
      supplier: CATEGORIES[category].supplier,
      weights: weights ?? CATEGORIES[category].weights,
    };
  },
);

export const ITEM_BY_SKU: Record<string, Item> = Object.fromEntries(
  ITEMS.map((item) => [item.sku, item]),
);
export const WAREHOUSE_BY_KEY = Object.fromEntries(
  WAREHOUSES.map((w) => [w.key, w]),
) as Record<WarehouseKey, Warehouse>;
export const AREA_BY_KEY = Object.fromEntries(
  AREAS.map((a) => [a.key, a]),
) as Record<AreaKey, Area>;
export const SUPPLIER_BY_KEY = Object.fromEntries(
  SUPPLIERS.map((s) => [s.key, s]),
) as Record<SupplierKey, Supplier>;

/** Factor de actividad promedio del área en la semana. */
export const averageDayFactor = (area: AreaKey): number =>
  AREA_BY_KEY[area].dayFactor.reduce((x, y) => x + y, 0) / 7;

/** Consumo diario esperado de un insumo en un almacén (0 en el central). */
export const expectedDailyUse = (warehouse: Warehouse, item: Item): number =>
  warehouse.kind === "unit"
    ? item.rate *
      warehouse.factor *
      warehouse.areas.reduce(
        (total, area) => total + (item.weights[area] || 0) * averageDayFactor(area),
        0,
      )
    : 0;
