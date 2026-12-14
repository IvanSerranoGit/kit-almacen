import type { AreaKey, SupplierKey, WarehouseKey } from "./data";

/**
 * Tipos de movimiento del kardex.
 * INI inventario inicial · ENT recepción de compra · ENV envío a unidad ·
 * RCU recepción de envío · DIF diferencia en recepción (informativa) ·
 * SAL entrega a área · AJE ajuste de entrada · AJS ajuste de salida.
 */
export type MovementType = "INI" | "ENT" | "ENV" | "RCU" | "DIF" | "SAL" | "AJE" | "AJS";

export interface Lot {
  lot: string;
  /** Día de caducidad (índice de día de la simulación). */
  expiry: number;
  qty: number;
  cost: number;
}

export interface Movement {
  id: number;
  day: number;
  /** Minutos desde la medianoche. */
  minute: number;
  folio: string;
  type: MovementType;
  concept: string;
  sku: string;
  warehouse: WarehouseKey;
  qty: number;
  lot: string;
  expiry: number;
  cost: number;
  /** Existencia del insumo en el almacén después del movimiento. */
  balance: number;
  user: string;
  area?: AreaKey;
  dest?: WarehouseKey;
  ref?: string;
  supplier?: SupplierKey;
  purchaseOrder?: string;
  note?: string;
  /** Verdadero si se capturó en la demo (no viene de la simulación). */
  captured?: boolean;
}

/** P pendiente · S surtida · X surtida parcial. */
export type RequisitionStatus = "P" | "S" | "X";
/** T en tránsito · R recibido. */
export type TransitStatus = "T" | "R";

export interface QtyLine {
  sku: string;
  qty: number;
}

export interface RequisitionLine extends QtyLine {
  supplied: number;
}

export interface Requisition {
  folio: string;
  warehouse: WarehouseKey;
  day: number;
  minute: number;
  user: string;
  note?: string;
  lines: RequisitionLine[];
  status: RequisitionStatus;
  captured?: boolean;
  shipment?: string;
  suppliedDay?: number;
  suppliedMinute?: number;
  suppliedBy?: string;
}

export interface ShipmentLine extends QtyLine {
  lots: Lot[];
  received?: number;
}

export interface Shipment {
  folio: string;
  requisition: string;
  dest: WarehouseKey;
  day: number;
  minute: number;
  user: string;
  lines: ShipmentLine[];
  status: TransitStatus;
  arrivalDay: number;
  captured?: boolean;
  receivedDay?: number;
  receivedMinute?: number;
  receivedBy?: string;
  receiptFolio?: string;
}

export interface PurchaseOrderLine extends QtyLine {
  cost: number;
}

export interface PurchaseOrder {
  folio: string;
  day: number;
  minute: number;
  supplier: SupplierKey;
  /** Día prometido de entrega. */
  etaDay: number;
  /** Día real de llegada (solo órdenes simuladas). */
  arrivalDay?: number;
  lines: PurchaseOrderLine[];
  status: TransitStatus;
  user: string;
  captured?: boolean;
  receivedDay?: number;
}

export interface Count {
  folio: string;
  warehouse: WarehouseKey;
  day: number;
  minute: number;
  user: string;
  counted: number;
  differences: number;
  value: number;
  captured?: boolean;
}

/** Lo que un área pidió y no se pudo entregar. */
export interface Shortage {
  day: number;
  warehouse: WarehouseKey;
  area: AreaKey;
  sku: string;
  qty: number;
}

interface OperationBase {
  /** Minutos desde la medianoche en que se capturó. */
  minute?: number;
  /** Grupo de captura: deshacer quita el último grupo completo. */
  group?: number;
  user: string;
}

export type Operation =
  | (OperationBase & { kind: "REQ"; warehouse: WarehouseKey; lines: QtyLine[]; note?: string })
  | (OperationBase & { kind: "SURT"; requisition: string; lines: QtyLine[] })
  | (OperationBase & { kind: "RCU"; shipment: string; lines: QtyLine[] })
  | (OperationBase & { kind: "SAL"; warehouse: WarehouseKey; area: AreaKey; lines: QtyLine[]; note?: string })
  | (OperationBase & { kind: "CONTEO"; warehouse: WarehouseKey; lines: QtyLine[] })
  | (OperationBase & { kind: "BAJA"; warehouse: WarehouseKey; sku: string; lot: string })
  | (OperationBase & { kind: "OC"; supplier: SupplierKey; lines: { sku: string; qty: number; cost?: number }[] })
  | (OperationBase & { kind: "REC"; purchaseOrder: string; lots: { lot: string; expiry: number }[] });

export type OperationKind = Operation["kind"];

export interface SimState {
  movements: Movement[];
  /** Lotes por `almacén|clave`, ordenados por caducidad. */
  lots: Map<string, Lot[]>;
  purchaseOrders: PurchaseOrder[];
  requisitions: Requisition[];
  shipments: Shipment[];
  counts: Count[];
  shortages: Shortage[];
  /** Operaciones capturadas que no procedieron (por ejemplo, sin existencia). */
  rejected: Operation[];
  /** Cuántos movimientos vienen de la simulación. */
  simulatedCount: number;
  /** Existencia total, incluidos lotes vencidos. */
  total(warehouse: WarehouseKey, sku: string): number;
  /** Existencia utilizable (sin lotes vencidos) al día indicado. */
  usable(warehouse: WarehouseKey, sku: string, day: number): number;
  /** Consumo diario de una unidad (promedio de 28 días anteriores a `day`). */
  dailyUse(warehouse: WarehouseKey, sku: string, day: number): number;
  /** Consumo diario de la red (suma de las 4 unidades). */
  networkDailyUse(sku: string, day: number): number;
  /** Piezas en órdenes de compra en tránsito. */
  onOrder(sku: string): number;
  /** Piezas en envíos en tránsito, opcionalmente hacia un destino. */
  inTransit(sku: string, dest?: WarehouseKey): number;
  /** Piezas en requisiciones pendientes de una unidad. */
  requested(sku: string, warehouse: WarehouseKey): number;
  lotsOf(warehouse: WarehouseKey, sku: string): Lot[];
}

export interface BuildOptions {
  seed?: number;
  safetyDays?: number;
}

/**
 * Estados de un insumo en un almacén.
 * ago agotado · ped por pedir · cam en camino · com comprar ·
 * ok suficiente · exc exceso · na sin uso.
 */
export type StockStatus = "ago" | "ped" | "cam" | "com" | "ok" | "exc" | "na";

export interface NetworkRow {
  sku: string;
  /** Consumo diario de la red. */
  dailyUse: number;
  /** Existencia utilizable de los 5 almacenes + envíos en tránsito. */
  position: number;
  /** Órdenes de compra en tránsito. */
  onOrder: number;
  reorderPoint: number;
  max: number;
  leadTime: number;
  supplier: SupplierKey;
  /** Sugerido de compra (solo si hay que comprar). */
  suggestedQty?: number;
  amount?: number;
  /** Días que alcanza la posición (solo si hay que comprar). */
  coverDays?: number;
  /** Días hasta tocar el reorden (solo próximas compras, ≤ 14). */
  daysToReorder?: number;
}

export interface StockRow {
  warehouse: WarehouseKey;
  sku: string;
  total: number;
  usable: number;
  dailyUse: number;
  /** Días que alcanza la existencia utilizable. */
  coverDays: number;
  reorderPoint: number;
  max: number;
  /** Pendiente por llegar (órdenes, envíos o requisiciones). */
  pending: number;
  value: number;
  status: StockStatus;
}

export interface RequestSuggestion {
  sku: string;
  usable: number;
  pending: number;
  dailyUse: number;
  reorderPoint: number;
  max: number;
  qty: number;
}

export interface LotRow {
  warehouse: WarehouseKey;
  sku: string;
  lot: string;
  expiry: number;
  /** Días para caducar (negativo si ya venció). */
  daysLeft: number;
  qty: number;
  value: number;
}

export interface Calc {
  /** Cálculo de red por insumo. */
  network: Record<string, NetworkRow>;
  /** Estado por `almacén|clave`. */
  stock: Record<string, StockRow>;
  /** Compras sugeridas, de la más urgente a la menos urgente. */
  purchaseSuggestions: (NetworkRow & { suggestedQty: number; amount: number; coverDays: number })[];
  /** Calendario de compras de los próximos 14 días. */
  upcomingPurchases: (NetworkRow & { daysToReorder: number })[];
  /** Lotes con existencia, del que caduca antes al que caduca después. */
  lots: LotRow[];
  /** Sugerido para pedir al central, por unidad. */
  requestSuggestions: Partial<Record<WarehouseKey, RequestSuggestion[]>>;
  kpi: {
    /** Valor del inventario de la red. */
    inventoryValue: number;
    /** Importe de las compras sugeridas. */
    suggestedAmount: number;
    /** Nivel de servicio de los últimos 30 días (0 a 1). */
    serviceLevel: number;
  };
  /** Valor entregado a áreas entre dos días (inclusive), con filtro opcional. */
  deliveredValue(fromDay: number, toDay: number, filter?: (m: Movement) => boolean): number;
}
