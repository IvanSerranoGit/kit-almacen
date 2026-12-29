// Estado de interfaz compartido por el shell: paneles y diálogos globales. No se guarda.

import { create } from "zustand";

interface UiState {
  commandOpen: boolean;
  guideOpen: boolean;
  resetOpen: boolean;
  /** «Mostrar valor» en existencias y catálogo: apagado por defecto, cantidades primero. */
  showValue: boolean;
  /** Pasos del recorrido ya abiertos en esta visita. */
  tourDone: number[];
  markTour(step: number): void;
  setCommandOpen(open: boolean): void;
  setGuideOpen(open: boolean): void;
  setResetOpen(open: boolean): void;
  setShowValue(show: boolean): void;
}

export const useUi = create<UiState>((set, get) => ({
  tourDone: [],
  markTour: (step) => set({ tourDone: get().tourDone.includes(step) ? get().tourDone : [...get().tourDone, step] }),
  commandOpen: false,
  guideOpen: false,
  resetOpen: false,
  showValue: false,
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  setResetOpen: (resetOpen) => set({ resetOpen }),
  setShowValue: (showValue) => set({ showValue }),
}));
