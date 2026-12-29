import type { ConnectivityKey, FamilyKey, FlowKey, SiteKey, SupplierKey, WarehouseKey } from "./data";

/**
 * Tipos de movimiento del kardex. Todos llevan sede, almacén, referencia, lote, caducidad y cantidad.
 * INI carga inicial · ENT recepción de compra · TRS salida por transferencia ·
 * REC recepción de transferencia · REM remisión por procedimiento · SAL salida ·
 * AJE ajuste de entrada · AJS ajuste de salida · BAJ baja de vencido.
 */
export type MovementType = "INI" | "ENT" | "TRS" | "REC" | "REM" | "SAL" | "AJE" | "AJS" | "BAJ";

/** Un lote de una referencia: una sola caducidad y el costo con que entró. */
export interface Lot {
  ref: string;
  lot: string;
  /** Día de caducidad (índice de día de la simulación). */
  expiry: number;
  /** Costo unitario de entrada, para poder valuar con cualquier método. */
  cost: number;
  /** Día en que entró por primera vez a la red. */
  entryDay: number;
  /** Piezas que entraron con el lote (carga inicial y compras). */
  entered: number;
}

/** Piezas de un lote en un almacén. */
export interface LotStock {
  lot: string;
  expiry: number;
  qty: number;
  cost: number;
}

export interface Movement {
  id: number;
  day: number;
  /** Minutos desde la medianoche. */
  minute: number;
  /** Documento que agrupa los renglones. */
  folio: string;
  type: MovementType;
  site: SiteKey;
  warehouse: WarehouseKey;
  ref: string;
  lot: string;
  expiry: number;
  /** Siempre positiva; el sentido lo da el tipo. */
  qty: number;
  cost: number;
  /** Piezas de la referencia en el almacén después del movimiento. */
  balance: number;
  /** Piezas del lote en el almacén después del movimiento. */
  lotBalance: number;
  user: string;
  /** Documento que lo originó (transferencia, orden de compra, solicitud de ajuste…). */
  source?: string;
  /** Sede de la contraparte en transferencias y recepciones. */
  counterpart?: SiteKey;
  /** Verdadero si se capturó en la demo (no viene de la simulación). */
  captured?: boolean;
}

interface DocumentBase {
  folio: string;
  day: number;
  minute: number;
  user: string;
  captured?: boolean;
}

export interface QtyLine {
  ref: string;
  qty: number;
}

/** Renglón con lote: lo que realmente se movió. */
export interface LotLine extends QtyLine {
  lot: string;
  expiry: number;
  cost: number;
}

/** Sello de un paso del proceso: quién y cuándo. */
export interface Stamp {
  day: number;
  minute: number;
  user: string;
}

/**
 * Estados del requerimiento ERP, en el orden del proceso.
 * Hoy surtir y enviar son un solo paso, así que "supplying" y "supplied" no se detienen.
 */
export type RequirementStatus = "registered" | "authorized" | "supplying" | "partial" | "supplied" | "transit" | "received" | "closed";

export interface RequirementLine extends QtyLine {
  supplied: number;
}

/** Requerimiento generado en ALPHA ERP (el folio es el de ALPHA); la app lo registra y le da seguimiento. */
export interface Requirement extends DocumentBase {
  site: SiteKey;
  origin: "manual" | "import";
  lines: RequirementLine[];
  status: RequirementStatus;
  authorized?: Stamp;
  supply?: string;
  transfer?: string;
  /** Verdadero si CEDIS no pudo surtir todo. */
  partial?: boolean;
  closedDay?: number;
}

export interface DocumentRef {
  type: "requirement" | "issue";
  folio: string;
}

export interface SupplyLine {
  ref: string;
  requested: number;
  supplied: number;
}

/** Surtido en CEDIS: de qué documentos sale y qué transferencia genera. */
export interface Supply extends DocumentBase {
  dest: SiteKey;
  sources: DocumentRef[];
  transfer: string;
  lines: SupplyLine[];
  /** Motivo cuando no se surtió completo. */
  reason?: string;
}

/** En tránsito · recibida · recibida con una diferencia por aclarar. */
export type TransferStatus = "transit" | "received" | "difference";

export interface TransferLine extends LotLine {
  received?: number;
}

export interface Transfer extends DocumentBase {
  origin: SiteKey;
  dest: SiteKey;
  /** Surtido de CEDIS, o traspaso directo entre sedes. */
  kind: "supply" | "direct";
  supply?: string;
  lines: TransferLine[];
  status: TransferStatus;
  /** Día estimado de llegada. */
  arrivalDay: number;
  reception?: string;
}

export interface Reception extends DocumentBase {
  site: SiteKey;
  transfer: string;
  difference?: string;
}

/** Lo que salió del origen y no llegó: no pertenece a ninguna sede hasta que se aclara. */
export interface Difference extends DocumentBase {
  site: SiteKey;
  transfer: string;
  reception: string;
  lines: LotLine[];
  status: "open" | "resolved";
  /** Cómo se aclaró: apareció en el origen (ajuste de entrada) o se dio por perdida. */
  resolution?: "found" | "loss";
  resolved?: Stamp;
  adjustment?: string;
}

/**
 * Consumo en la sede. En las sedes de remisión, cada remisión pide su reposición a CEDIS;
 * en las de transferencia es una salida que no genera reposición.
 */
export interface Issue extends DocumentBase {
  kind: "remission" | "issue";
  site: SiteKey;
  /** Folio del procedimiento, sin datos de pacientes. */
  procedure: string;
  service: string;
  lines: LotLine[];
  /** Solo remisiones: pendiente de reposición · reposición en tránsito · repuesta. */
  status?: "pending" | "transit" | "replenished";
  transfer?: string;
}

export interface CountLine {
  ref: string;
  lot: string;
  expiry: number;
  system: number;
  counted: number;
  cost: number;
}

export interface Count extends DocumentBase {
  site: SiteKey;
  warehouse: WarehouseKey;
  scope: "total" | FamilyKey;
  /** Lotes contados. */
  counted: number;
  /** Solo los renglones con diferencia. */
  differences: CountLine[];
  adjustment?: string;
  /** Capturado en la demo. */
  captured?: boolean;
}

export type AdjustmentKind = "count" | "writeoff" | "difference";
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface AdjustmentLine {
  ref: string;
  lot: string;
  expiry: number;
  cost: number;
  /** Piezas que suma (positivo) o resta (negativo). */
  delta: number;
}

/** Solicitud de ajuste: la existencia no cambia hasta que se aprueba. */
export interface Adjustment extends DocumentBase {
  kind: AdjustmentKind;
  site: SiteKey;
  warehouse: WarehouseKey;
  /** Conteo, lote o diferencia que la originó. */
  source: string;
  lines: AdjustmentLine[];
  reason: string;
  evidence?: string;
  status: ApprovalStatus;
  decided?: Stamp;
}

/** Carga inicial de existencias: no es válida sin archivo, fecha de conteo, responsable y método. */
export interface InitialLoad extends DocumentBase {
  site: SiteKey;
  file: string;
  countDay: number;
  responsible: string;
  method: string;
  inserted: number;
  updated: number;
  rejected: number;
  pieces: number;
  status: "review" | "authorized" | "rejected";
  decided?: Stamp;
  /** Capturada en la demo. */
  captured?: boolean;
}

/** Bitácora de autorizaciones: quién decidió qué y cuándo. */
export interface Authorization extends Stamp {
  document: string;
  type: "requirement" | "adjustment" | "initial-load";
  decision: "approved" | "rejected";
}

/** Requisición de compra del almacén (etapa 2). */
export interface PurchaseRequisition extends DocumentBase {
  supplier: SupplierKey;
  lines: QtyLine[];
  status: "open" | "ordered" | "received";
  order?: string;
}

/** Orden de compra emitida por Compras en ALPHA (el folio es el de ALPHA); la app solo la relaciona (etapa 2). */
export interface PurchaseOrder extends DocumentBase {
  supplier: SupplierKey;
  requisition: string;
  lines: (QtyLine & { cost: number })[];
  status: "transit" | "received";
  etaDay: number;
  receivedDay?: number;
  receipt?: string;
}

interface OperationBase {
  /** Minutos desde la medianoche en que se capturó. */
  minute?: number;
  /** Grupo de captura: deshacer quita el último grupo completo. */
  group?: number;
  user: string;
}

/** Lote elegido a mano; si no se indica, el sistema toma el que caduca primero. */
export type PickLine = QtyLine & { lot?: string };

/**
 * Operaciones capturadas en la demo.
 * REQ registrar requerimiento ERP · AUT autorizarlo · SURT surtir y enviar ·
 * RCP recibir una transferencia · CON remisión o salida por procedimiento ·
 * TRA traspaso directo entre sedes · DIF aclarar una diferencia de recepción.
 * Compras (etapa 2): RQC requisición de compra · OCO orden de compra con folio de ALPHA · ENC recepción de compra en CEDIS.
 */
export type Operation =
  | (OperationBase & { kind: "REQ"; site: SiteKey; folio: string; lines: QtyLine[]; origin?: "manual" | "import" })
  | (OperationBase & { kind: "AUT"; requirement: string })
  | (OperationBase & { kind: "SURT"; source: DocumentRef; lines: PickLine[]; reason?: string })
  | (OperationBase & { kind: "RCP"; transfer: string; lines: (QtyLine & { lot: string })[] })
  | (OperationBase & { kind: "CON"; site: SiteKey; /** Remisión (pide reposición) o salida, según el flujo de la sede al capturar. */ remission: boolean; procedure: string; lines: PickLine[] })
  | (OperationBase & { kind: "TRA"; origin: SiteKey; dest: SiteKey; lines: PickLine[] })
  | (OperationBase & {
      kind: "CNT";
      site: SiteKey;
      scope: "total" | FamilyKey;
      /** Lotes contados en total. */
      counted: number;
      /** Solo los lotes cuya cantidad contada difiere del sistema; con caducidad si el lote no estaba registrado. */
      lines: { ref: string; lot: string; counted: number; expiry?: number }[];
      reason: string;
      evidence?: string;
    })
  | (OperationBase & { kind: "BAJ"; site: SiteKey; ref: string; lot: string; reason: string; evidence?: string })
  | (OperationBase & { kind: "ADJ"; adjustment: string; approved: boolean })
  | (OperationBase & {
      kind: "CIN";
      /** Folio de la carga en el historial de importaciones. */
      load: string;
      site: SiteKey;
      file: string;
      countDay: number;
      responsible: string;
      method: string;
      requestedBy: string;
      requestedDay: number;
      requestedMinute: number;
      rejected: number;
      lots: { ref: string; lot: string; expiry: number; qty: number; cost: number | null }[];
      approved: boolean;
    })
  | (OperationBase & { kind: "RQC"; supplier: SupplierKey; lines: QtyLine[] })
  | (OperationBase & { kind: "OCO"; requisition: string; /** Folio con que ALPHA emitió la orden. */ folio: string; etaDay: number; lines: (QtyLine & { cost: number })[] })
  | (OperationBase & { kind: "ENC"; order: string; lines: { ref: string; lot: string; expiry: number; qty: number; cost: number }[] })
  | (OperationBase & { kind: "DIF"; difference: string; /** Apareció en el origen (pide un ajuste de entrada) o se da por perdida. */ found: boolean });

export type OperationKind = Operation["kind"];

export interface SimState {
  movements: Movement[];
  /** Lotes conocidos, por `referencia|lote`. */
  lots: Map<string, Lot>;
  /** Existencia por `almacén|referencia`, del lote que caduca primero al último. */
  stock: Map<string, LotStock[]>;
  requirements: Requirement[];
  supplies: Supply[];
  transfers: Transfer[];
  receptions: Reception[];
  differences: Difference[];
  issues: Issue[];
  counts: Count[];
  adjustments: Adjustment[];
  initialLoads: InitialLoad[];
  authorizations: Authorization[];
  purchaseRequisitions: PurchaseRequisition[];
  purchaseOrders: PurchaseOrder[];
  /** Operaciones capturadas que no procedieron (por ejemplo, sin existencia). */
  rejected: Operation[];
  /** Cuántos movimientos vienen de la simulación. */
  simulatedCount: number;
  /** Piezas de una referencia en una sede, incluidos lotes vencidos. */
  total(site: SiteKey, ref: string): number;
  /** Piezas utilizables (sin lotes vencidos) al día indicado. */
  usable(site: SiteKey, ref: string, day: number): number;
  /** Lotes con existencia de una referencia en una sede. */
  lotsOf(site: SiteKey, ref: string): LotStock[];
  /** Piezas en tránsito, opcionalmente hacia una sede (no suman a ninguna). */
  inTransit(ref: string, dest?: SiteKey): number;
}

export interface BuildOptions {
  seed?: number;
  /** Fecha de trabajo (aaaa-mm-dd). */
  workDate?: string;
}

export type ValuationKey = "average" | "last";

export interface SiteSettings {
  flow: FlowKey | null;
  connectivity: ConnectivityKey;
  cutoffDay: number;
}

/**
 * Valores que DIART todavía no confirma. Se cambian desde la interfaz,
 * nunca quedan fijos en el código que los usa.
 */
export interface Config {
  /** Días de aviso de caducidad, de menor a mayor. */
  expiryRanges: number[];
  valuation: ValuationKey;
  sites: Record<SiteKey, SiteSettings>;
}

export interface LotRow {
  site: SiteKey;
  warehouse: WarehouseKey;
  ref: string;
  lot: string;
  expiry: number;
  /** Días para caducar (negativo si ya venció). */
  daysLeft: number;
  qty: number;
  cost: number;
  /** Límite del rango de aviso en que cae; 0 si ya venció; null si está fuera de los rangos. */
  range: number | null;
}

export interface SiteSummary {
  site: SiteKey;
  /** Piezas en existencia. */
  pieces: number;
  /** Referencias con existencia. */
  refs: number;
  lots: number;
  /** Piezas consumidas (remisiones y salidas) en los últimos 30 días. */
  used30: number;
  /** Lotes vencidos. */
  expired: number;
  /** Lotes dentro del primer rango de aviso. */
  expiring: number;
}

export interface Calc {
  /** Lotes con existencia, del que caduca antes al que caduca después. */
  lots: LotRow[];
  /** Lotes vencidos y por rango de aviso (cada rango excluye a los anteriores). */
  expiry: { expired: LotRow[]; ranges: { limit: number; lots: LotRow[] }[] };
  sites: Record<SiteKey, SiteSummary>;
  /** Piezas por familia en toda la red. */
  families: Record<FamilyKey, number>;
  /** Consumo semanal en piezas por sede: 13 semanas, de la más antigua a la más reciente. */
  weekly: { startDay: number; bySite: Record<SiteKey, number> }[];
  kpi: {
    pieces: number;
    refs: number;
    /** Piezas en transferencias en tránsito. */
    inTransit: number;
    used30: number;
    /** Consumo de los 30 días anteriores a esos 30. */
    usedPrevious30: number;
  };
  /** Costo unitario de una referencia con el método de valuación elegido. */
  unitCost(ref: string): number;
  /** Valor de las existencias de una sede, o de toda la red. */
  value(site?: SiteKey): number;
}
