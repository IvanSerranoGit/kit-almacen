// Borradores de captura: lo que la persona lleva escrito antes de registrar.
// Viven en memoria para que no se pierdan al cambiar de pantalla; no se guardan.

import { create } from "zustand";
import type { AreaKey, QtyLine, WarehouseKey } from "@/lib/engine";

export interface VoucherDraft {
  area: AreaKey;
  /** Nombre de quien recibe en el área (opcional). */
  receiver: string;
  lines: QtyLine[];
}

interface DraftsState {
  /** Requisición en captura por unidad. Sin borrador, la pantalla muestra el sugerido. */
  requests: Partial<Record<WarehouseKey, QtyLine[]>>;
  /** "Llegó" por envío y clave; lo que no está aquí llegó completo. */
  receipts: Record<string, Record<string, number>>;
  vouchers: Partial<Record<WarehouseKey, VoucherDraft>>;
  /** "Surtir" por requisición y clave; lo que no está aquí sale con lo pedido o lo disponible. */
  supplies: Record<string, Record<string, number>>;
  /** Hoja de conteo por almacén: clave → contado (vacío si no se contó). */
  counts: Partial<Record<WarehouseKey, Record<string, string>>>;
  setRequest(warehouse: WarehouseKey, lines: QtyLine[] | undefined): void;
  setReceived(shipment: string, sku: string, qty: number): void;
  clearReceipt(shipment: string): void;
  setSupplied(requisition: string, sku: string, qty: number): void;
  clearSupply(requisition: string): void;
  setVoucher(warehouse: WarehouseKey, voucher: VoucherDraft | undefined): void;
  setCount(warehouse: WarehouseKey, values: Record<string, string>): void;
  clear(): void;
}

export const useDrafts = create<DraftsState>((set) => ({
  requests: {},
  receipts: {},
  vouchers: {},
  supplies: {},
  counts: {},
  setRequest: (warehouse, lines) => set((state) => ({ requests: { ...state.requests, [warehouse]: lines } })),
  setReceived: (shipment, sku, qty) =>
    set((state) => ({ receipts: { ...state.receipts, [shipment]: { ...state.receipts[shipment], [sku]: qty } } })),
  clearReceipt: (shipment) =>
    set((state) => {
      const receipts = { ...state.receipts };
      delete receipts[shipment];
      return { receipts };
    }),
  setSupplied: (requisition, sku, qty) =>
    set((state) => ({ supplies: { ...state.supplies, [requisition]: { ...state.supplies[requisition], [sku]: qty } } })),
  clearSupply: (requisition) =>
    set((state) => {
      const supplies = { ...state.supplies };
      delete supplies[requisition];
      return { supplies };
    }),
  setVoucher: (warehouse, voucher) => set((state) => ({ vouchers: { ...state.vouchers, [warehouse]: voucher } })),
  setCount: (warehouse, values) => set((state) => ({ counts: { ...state.counts, [warehouse]: values } })),
  clear: () => set({ requests: {}, receipts: {}, vouchers: {}, supplies: {}, counts: {} }),
}));
