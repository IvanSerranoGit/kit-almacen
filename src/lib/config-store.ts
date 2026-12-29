// Configuración provisional de la demo: lo que DIART todavía no confirma.
// Se guarda en este navegador y se puede regresar a los valores provisionales.

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { DEFAULT_CONFIG, SITES, normalizeRanges, type Config, type SiteKey, type SiteSettings, type ValuationKey } from "@/lib/engine";

import { isLevel, type Level, type LevelOverrides } from "@/lib/purchasing";
import { can, type PermissionOverrides } from "@/lib/permissions";
import type { ProfileKey } from "@/lib/navigation";

export const CONFIG_STORAGE_KEY = "almacenes-demo:diart:configuracion:v1";

interface ConfigState {
  config: Config;
  /** Cambios a los mínimos y máximos de ejemplo, por `sede|referencia`; `null` quita el nivel. */
  levels: LevelOverrides;
  setLevel(site: SiteKey, ref: string, level: Level | null): void;
  /** Cambios a la matriz de permisos propuesta, por `permiso|perfil`. */
  permissions: PermissionOverrides;
  setPermission(key: string, profile: ProfileKey, allowed: boolean): void;
  resetPermissions(): void;
  /** Regresa los mínimos y máximos a los de ejemplo. */
  resetLevels(): void;
  setSite(site: SiteKey, settings: Partial<SiteSettings>): void;
  setExpiryRanges(ranges: number[]): void;
  setValuation(valuation: ValuationKey): void;
  /** Regresa todo a los valores provisionales. */
  reset(): void;
}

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

const FLOWS = ["transfer", "remission"];
const CONNECTIVITY = ["fixed", "cellular", "offline"];

/** Lo guardado se toma campo por campo; lo que no sea válido se queda con el valor provisional. */
function restore(saved: unknown): Config {
  const input = (saved ?? {}) as Partial<Config>;
  const ranges = Array.isArray(input.expiryRanges) ? normalizeRanges(input.expiryRanges.filter((n) => typeof n === "number")) : [];
  const sites = { ...DEFAULT_CONFIG.sites };
  for (const s of SITES) {
    const x = (input.sites as Partial<Record<SiteKey, Partial<SiteSettings>>> | undefined)?.[s.key];
    if (!x) continue;
    const base = DEFAULT_CONFIG.sites[s.key];
    sites[s.key] = {
      flow: s.kind === "cedis" ? null : FLOWS.includes(x.flow as string) ? x.flow! : base.flow,
      connectivity: CONNECTIVITY.includes(x.connectivity as string) ? x.connectivity! : base.connectivity,
      cutoffDay: Number.isInteger(x.cutoffDay) && x.cutoffDay! >= 1 && x.cutoffDay! <= 28 ? x.cutoffDay! : base.cutoffDay,
    };
  }
  return {
    expiryRanges: ranges.length ? ranges : DEFAULT_CONFIG.expiryRanges,
    valuation: input.valuation === "last" || input.valuation === "average" ? input.valuation : DEFAULT_CONFIG.valuation,
    sites,
  };
}

export const useConfig = create<ConfigState>()(
  persist(
    (set, get) => ({
      config: DEFAULT_CONFIG,
      levels: {},
      setLevel(site, ref, level) {
        if (level === null || isLevel(level)) set({ levels: { ...get().levels, [`${site}|${ref}`]: level } });
      },
      permissions: {},
      setPermission(key, profile, allowed) {
        set({ permissions: { ...get().permissions, [`${key}|${profile}`]: allowed } });
      },
      resetPermissions() {
        set({ permissions: {} });
      },
      resetLevels() {
        set({ levels: {} });
      },
      setSite(site, settings) {
        const config = get().config;
        set({ config: restore({ ...config, sites: { ...config.sites, [site]: { ...config.sites[site], ...settings } } }) });
      },
      setExpiryRanges(ranges) {
        const clean = normalizeRanges(ranges);
        if (clean.length) set({ config: { ...get().config, expiryRanges: clean } });
      },
      setValuation(valuation) {
        set({ config: { ...get().config, valuation } });
      },
      reset() {
        set({ config: DEFAULT_CONFIG, levels: {}, permissions: {} });
      },
    }),
    {
      name: CONFIG_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(browserStorage),
      partialize: (state) => ({ config: state.config, levels: state.levels, permissions: state.permissions }),
      // Se lee después del primer render (ver StoreHydrator) para que coincida con el HTML estático.
      skipHydration: true,
      merge: (persisted, current) => {
        const saved = persisted as { config?: unknown; levels?: unknown; permissions?: unknown } | null;
        const permissions: PermissionOverrides = {};
        if (saved?.permissions && typeof saved.permissions === "object") for (const [key, value] of Object.entries(saved.permissions)) if (typeof value === "boolean") permissions[key] = value;
        const levels: LevelOverrides = {};
        if (saved?.levels && typeof saved.levels === "object") for (const [key, level] of Object.entries(saved.levels)) if (level === null || isLevel(level)) levels[key] = level as Level | null;
        return { ...current, config: restore(saved?.config), levels, permissions };
      },
    },
  ),
);

/** Verdadero si algún valor ya no es el provisional. */
export const isConfigChanged = (config: Config): boolean => JSON.stringify(config) !== JSON.stringify(DEFAULT_CONFIG);

/** Verdadero si el perfil tiene el permiso, con los cambios hechos en Configuración. */
export const useCan = (profile: ProfileKey, key: string): boolean => useConfig((state) => can(profile, key, state.permissions));
