// Alcance de las consultas: cada espacio ve su sede; Gerencia y Compras, toda la red (matriz de permisos por confirmar).

import { FAMILIES, SITES, SITE_BY_KEY, type FamilyKey, type SiteKey } from "@/lib/engine";
import { SCREENS, type Role } from "@/lib/navigation";

export type SiteFilter = SiteKey | "all";
export type FamilyFilter = FamilyKey | "all";

export const SITE_OPTIONS: { value: SiteFilter; label: string }[] = [{ value: "all", label: "Todas las sedes" }, ...SITES.map((s) => ({ value: s.key, label: s.name }))];
export const FAMILY_OPTIONS: { value: FamilyFilter; label: string }[] = [{ value: "all", label: "Todas las familias" }, ...FAMILIES.map((f) => ({ value: f.key, label: f.name }))];

/** Verdadero si el espacio consulta toda la red y puede filtrar por sede. */
export const seesNetwork = (role: Role): boolean => role.site === null;
/** Sede que aplica: la del espacio, o la elegida en el filtro. */
export const siteOf = (role: Role, filter: SiteFilter): SiteKey | null => role.site ?? (filter === "all" ? null : filter);
/** Nombre del alcance para los textos: «León» o «toda la red». */
export const scopeName = (site: SiteKey | null): string => (site ? SITE_BY_KEY[site].name : "toda la red");
/** Verdadero si el espacio tiene esa pantalla en su menú. */
export const hasScreen = (role: Role, slug: string): boolean => SCREENS[role.profile].some((s) => s.slug === slug);
