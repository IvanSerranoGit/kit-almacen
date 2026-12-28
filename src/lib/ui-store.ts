// Estado de interfaz compartido por el shell: paneles y diálogos globales. No se guarda.

import { create } from "zustand";

interface UiState {
  commandOpen: boolean;
  guideOpen: boolean;
  resetOpen: boolean;
  setCommandOpen(open: boolean): void;
  setGuideOpen(open: boolean): void;
  setResetOpen(open: boolean): void;
}

export const useUi = create<UiState>((set) => ({
  commandOpen: false,
  guideOpen: false,
  resetOpen: false,
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  setResetOpen: (resetOpen) => set({ resetOpen }),
}));
