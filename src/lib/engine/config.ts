// Configuración provisional: lo que DIART todavía no confirma (docs/05-indicaciones-diart.md).
// La interfaz la muestra con la etiqueta "Por confirmar" y permite cambiarla.

import { SITES, type SiteKey } from "./data";
import type { Config, SiteSettings } from "./types";

export const DEFAULT_CONFIG: Config = {
  expiryRanges: [30, 60, 90],
  valuation: "average",
  sites: Object.fromEntries(SITES.map((s) => [s.key, { flow: s.flow, connectivity: s.connectivity, cutoffDay: s.cutoffDay }])) as Record<SiteKey, SiteSettings>,
};

/** Rangos válidos: enteros positivos, sin repetir y de menor a mayor. */
export const normalizeRanges = (ranges: number[]): number[] =>
  [...new Set(ranges.map((n) => Math.round(n)).filter((n) => Number.isFinite(n) && n > 0 && n <= 730))].sort((a, b) => a - b);
