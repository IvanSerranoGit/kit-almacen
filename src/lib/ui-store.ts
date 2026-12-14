// Estado de interfaz compartido por el shell: paneles y diálogos globales. No se guarda.

import { create } from "zustand";

interface UiState {
  /** Insumo abierto en el panel de kardex. */
  kardexSku: string | null;
  /** Folio del documento abierto en el panel de detalle. */
  documentFolio: string | null;
  commandOpen: boolean;
  guideOpen: boolean;
  resetOpen: boolean;
  openKardex(sku: string): void;
  closeKardex(): void;
  openDocument(folio: string): void;
  closeDocument(): void;
  setCommandOpen(open: boolean): void;
  setGuideOpen(open: boolean): void;
  setResetOpen(open: boolean): void;
}

export const useUi = create<UiState>((set) => ({
  kardexSku: null,
  documentFolio: null,
  commandOpen: false,
  guideOpen: false,
  resetOpen: false,
  openKardex: (sku) => set({ kardexSku: sku, documentFolio: null, commandOpen: false }),
  openDocument: (folio) => set({ documentFolio: folio, kardexSku: null, commandOpen: false }),
  closeDocument: () => set({ documentFolio: null }),
  closeKardex: () => set({ kardexSku: null }),
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  setResetOpen: (resetOpen) => set({ resetOpen }),
}));
