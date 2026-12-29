// Operaciones capturadas en la demo. Se guardan en este navegador y se
// reproducen sobre la simulación en cada cambio (ver `build(ops)` del motor).

import { useCatalogStore } from "@/lib/catalog-store";
import { useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useConnection } from "@/lib/connection-store";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { build, calc, type Calc, type Config, type Operation, type SimState } from "@/lib/engine";
import { useConfig } from "@/lib/config-store";
import { currentMinute } from "@/lib/format";

export const STORAGE_KEY = "almacenes-demo:diart:operaciones:v1";

export interface Snapshot {
  S: SimState;
  C: Calc;
  /** Cargas de existencias que Gerencia todavía no decide (solo en la interfaz). */
  pendingLoads?: number;
}

/** Operación sin los sellos que pone el store (hora y grupo). */
export type NewOperation = Operation extends infer O ? (O extends Operation ? Omit<O, "minute" | "group"> : never) : never;

interface OperationsState {
  ops: Operation[];
  /**
   * Registra una o varias operaciones como un solo grupo (se deshacen juntas).
   * Devuelve cuántas no procedieron, por ejemplo por falta de existencia.
   */
  addOps(ops: NewOperation[]): { rejected: number; group: number };
  /**
   * Envía lo capturado sin conexión: esos grupos pasan al final, como si llegaran ahora,
   * y lo que ya no procede se descarta. Devuelve cuántas operaciones no procedieron.
   */
  sync(groups: number[]): { rejected: number };
  /** Quita el último grupo capturado. Devuelve falso si no había nada. */
  undo(): boolean;
  /** Borra todas las capturas y vuelve a los datos originales. */
  reset(): void;
}

// Sin `localStorage` (pruebas o render en servidor) se usa memoria.
const memory = new Map<string, string>();
const memoryStorage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => void memory.set(name, value),
  removeItem: (name) => void memory.delete(name),
};

function browserStorage(): StateStorage {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    // Almacenamiento bloqueado (modo privado o políticas del navegador).
  }
  return memoryStorage;
}

// La simulación base tarda decenas de milisegundos: se guarda el último resultado por lista de operaciones.
let simulation: { ops: Operation[]; S: SimState } | undefined;
let cache: { S: SimState; config: Config; snapshot: Snapshot } | undefined;

/**
 * Reconstruye la simulación con las operaciones dadas y la calcula con la configuración
 * vigente (con memoria del último resultado). Cambiar la configuración no repite la simulación.
 */
export function snapshotOf(ops: Operation[], config: Config = useConfig.getState().config): Snapshot {
  if (simulation?.ops !== ops) simulation = { ops, S: build(ops) };
  const { S } = simulation;
  if (cache?.S === S && cache.config === config) return cache.snapshot;
  const snapshot = { S, C: calc(S, config) };
  cache = { S, config, snapshot };
  return snapshot;
}

export const useOperations = create<OperationsState>()(
  persist(
    (set, get) => ({
      ops: [],
      addOps(newOps) {
        const group = Date.now();
        const minute = currentMinute();
        const stamped = newOps.map((op) => ({ ...op, group, minute }) as Operation);
        const candidate = [...get().ops, ...stamped];
        const { S } = snapshotOf(candidate);
        // Igual que la demo original: lo que no procede no se guarda.
        const ops = S.rejected.length ? candidate.filter((op) => !S.rejected.includes(op)) : candidate;
        set({ ops });
        return { rejected: S.rejected.length, group };
      },
      sync(groups) {
        const queued = get().ops.filter((op) => groups.includes(op.group!));
        if (!queued.length) return { rejected: 0 };
        const candidate = [...get().ops.filter((op) => !groups.includes(op.group!)), ...queued];
        const { S } = snapshotOf(candidate);
        set({ ops: S.rejected.length ? candidate.filter((op) => !S.rejected.includes(op)) : candidate });
        return { rejected: S.rejected.length };
      },
      undo() {
        const ops = get().ops;
        if (!ops.length) return false;
        const group = ops[ops.length - 1].group;
        let end = ops.length;
        while (end > 0 && ops[end - 1].group === group) end--;
        set({ ops: ops.slice(0, end) });
        return true;
      },
      reset() {
        set({ ops: [] });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(browserStorage),
      partialize: (state) => ({ ops: state.ops }),
      // Se lee después del primer render (ver StoreHydrator) para que coincida con el HTML estático.
      skipHydration: true,
      // Si lo guardado no es una lista de operaciones, se ignora y se parte de los datos originales.
      merge: (persisted, current) => {
        const ops = (persisted as { ops?: unknown } | null)?.ops;
        return { ...current, ops: Array.isArray(ops) ? (ops as Operation[]) : [] };
      },
    },
  ),
);

/** Simulación y cálculos al día de trabajo, con las capturas aplicadas. */
export function useSnapshot(): Snapshot {
  const all = useOperations((state) => state.ops);
  const queue = useConnection((state) => state.queue);
  // Lo que otro espacio capturó sin conexión todavía no llega: este espacio no lo ve.
  const here = usePathname()?.split("/")[1] ?? "";
  const hidden = queue.filter((q) => q.role !== here).map((q) => q.group).join(",");
  const ops = useMemo(() => {
    if (!hidden) return all;
    const groups = new Set(hidden.split(",").map(Number));
    return all.filter((op) => !groups.has(op.group!));
  }, [all, hidden]);
  const config = useConfig((state) => state.config);
  const imports = useCatalogStore((state) => state.imports);
  return useMemo(() => {
    const snapshot = snapshotOf(ops, config);
    return { ...snapshot, pendingLoads: imports.filter((r) => r.load && r.site && !snapshot.S.initialLoads.some((l) => l.folio === r.folio)).length };
  }, [ops, config, imports]);
}

const subscribeHydration = (onChange: () => void) => useOperations.persist.onFinishHydration(onChange);

/**
 * Falso en el servidor y en el primer render del navegador, mientras se leen
 * las capturas guardadas. Úsalo para mostrar un skeleton y evitar parpadeos.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeHydration,
    () => useOperations.persist.hasHydrated(),
    () => false,
  );
}
