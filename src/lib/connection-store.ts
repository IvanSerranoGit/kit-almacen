// Conectividad de la demo: cada espacio (perfil y sede) es un dispositivo. Sin conexión, lo capturado
// se queda en una cola en ese dispositivo y los demás no lo ven hasta que se sincroniza.

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Config } from "@/lib/engine";
import type { Role } from "@/lib/navigation";

export const CONNECTION_STORAGE_KEY = "almacenes-demo:diart:conexion:v1";

export interface QueueItem {
  /** Grupo de captura en el store de operaciones. */
  group: number;
  /** Espacio (dispositivo) que lo capturó. */
  role: string;
  label: string;
  minute: number;
}

interface ConnectionState {
  /** «Simular sin conexión» por espacio; sin valor, manda la conectividad de la sede. */
  offline: Record<string, boolean>;
  queue: QueueItem[];
  setOffline(role: string, offline: boolean): void;
  enqueue(item: QueueItem): void;
  /** Deja en la cola solo los grupos que siguen capturados. */
  keep(groups: ReadonlySet<number>): void;
  remove(groups: number[]): void;
  reset(): void;
}

/** Un espacio está sin conexión si se simula, o si su sede no tiene internet (por confirmar). */
export const isOffline = (role: Role, config: Config, offline: Record<string, boolean>): boolean => offline[role.key] ?? (role.site ? config.sites[role.site].connectivity === "offline" : false);

const isItem = (value: unknown): value is QueueItem => {
  const item = value as QueueItem | null;
  return !!item && typeof item.group === "number" && typeof item.role === "string" && typeof item.label === "string" && typeof item.minute === "number";
};

export const useConnection = create<ConnectionState>()(
  persist(
    (set, get) => ({
      offline: {},
      queue: [],
      setOffline(role, offline) {
        set({ offline: { ...get().offline, [role]: offline } });
      },
      enqueue(item) {
        set({ queue: [...get().queue, item] });
      },
      keep(groups) {
        const queue = get().queue.filter((q) => groups.has(q.group));
        if (queue.length !== get().queue.length) set({ queue });
      },
      remove(groups) {
        set({ queue: get().queue.filter((q) => !groups.includes(q.group)) });
      },
      reset() {
        set({ offline: {}, queue: [] });
      },
    }),
    {
      name: CONNECTION_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => {
        try {
          if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
        } catch {
          // Almacenamiento bloqueado.
        }
        const memory = new Map<string, string>();
        return { getItem: (name) => memory.get(name) ?? null, setItem: (name, value) => void memory.set(name, value), removeItem: (name) => void memory.delete(name) };
      }),
      partialize: (state) => ({ offline: state.offline, queue: state.queue }),
      skipHydration: true,
      merge: (persisted, current) => {
        const saved = persisted as { offline?: unknown; queue?: unknown } | null;
        const offline: Record<string, boolean> = {};
        if (saved?.offline && typeof saved.offline === "object") for (const [key, value] of Object.entries(saved.offline)) if (typeof value === "boolean") offline[key] = value;
        return { ...current, offline, queue: Array.isArray(saved?.queue) ? saved.queue.filter(isItem) : [] };
      },
    },
  ),
);
