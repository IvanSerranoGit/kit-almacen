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
  /** Paso actual del recorrido guiado (0 a 7), o null si no está en curso. */
  tourStep: number | null;
  setTourStep(step: number | null): void;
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
  tourStep: null,
  setTourStep: (tourStep) => set({ tourStep }),
  openKardex: (sku) => set({ kardexSku: sku, documentFolio: null, commandOpen: false }),
  openDocument: (folio) => set({ documentFolio: folio, kardexSku: null, commandOpen: false }),
  closeDocument: () => set({ documentFolio: null }),
  closeKardex: () => set({ kardexSku: null }),
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  setResetOpen: (resetOpen) => set({ resetOpen }),
}));
