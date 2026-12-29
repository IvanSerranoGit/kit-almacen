// Matriz de permisos propuesta a DIART (docs/05-indicaciones-diart.md). Por confirmar:
// falta precisar quién solicita, autoriza, surte y recibe. Es un dato, no una regla fija en las pantallas:
// cada pantalla pregunta aquí, y Configuración permite cambiarla.

import { SCREENS, type ProfileKey } from "@/lib/navigation";

export type Scope = "site" | "network";

export interface Permission {
  key: string;
  action: string;
  /** Pantalla donde se hace. Un perfil solo puede recibir el permiso si tiene esa pantalla. */
  screen: string;
  /** La acción se hace desde una sede: no aplica a los perfiles de toda la red. */
  needsSite?: boolean;
  /** No venía en la matriz de DIART: la propone la demo. */
  proposed?: boolean;
  /** Perfiles que pueden hacerlo. En reportes, el alcance de cada uno. */
  profiles: Partial<Record<ProfileKey, true | Scope>>;
}

export const PERMISSIONS: Permission[] = [
  { key: "requirement", action: "Registrar requerimiento ERP", screen: "requerimientos", needsSite: true, profiles: { almacen: true, servicio: true } },
  { key: "authorize-requirement", action: "Autorizar requerimiento", screen: "requerimientos", profiles: { gerencia: true } },
  { key: "supply", action: "Surtir y enviar", screen: "surtir", profiles: { cedis: true } },
  { key: "receive", action: "Recibir transferencia", screen: "recibir", needsSite: true, profiles: { almacen: true } },
  { key: "remission", action: "Registrar remisión por procedimiento", screen: "salidas", needsSite: true, profiles: { almacen: true, servicio: true } },
  { key: "transfer", action: "Traspaso entre sedes", screen: "traspasos", needsSite: true, proposed: true, profiles: { almacen: true } },
  { key: "count", action: "Conteo físico", screen: "conteo", needsSite: true, profiles: { cedis: true, almacen: true } },
  { key: "writeoff", action: "Pedir baja de lote vencido", screen: "caducidades", needsSite: true, proposed: true, profiles: { cedis: true, almacen: true } },
  { key: "authorize-adjustment", action: "Autorizar ajustes, bajas y carga inicial", screen: "autorizar", profiles: { gerencia: true } },
  { key: "catalog", action: "Alta y edición del catálogo", screen: "catalogo", proposed: true, profiles: { cedis: true, gerencia: true } },
  { key: "purchase-requisition", action: "Requisición de compra", screen: "compras", profiles: { cedis: true, gerencia: true } },
  { key: "purchase-order", action: "Orden de compra", screen: "ordenes", profiles: { compras: true } },
  { key: "purchase-receipt", action: "Recepción de compra", screen: "compras", profiles: { cedis: true } },
  { key: "levels", action: "Fijar mínimos y máximos", screen: "necesidades", proposed: true, profiles: { compras: true, gerencia: true } },
  { key: "reports", action: "Reportes", screen: "reportes", profiles: { cedis: "site", almacen: "site", servicio: "site", compras: "network", gerencia: "network" } },
];
export const PERMISSION_BY_KEY: Record<string, Permission> = Object.fromEntries(PERMISSIONS.map((p) => [p.key, p]));

/** Cambios sobre la matriz propuesta, por `permiso|perfil`. */
export type PermissionOverrides = Record<string, boolean>;
export const permissionId = (key: string, profile: ProfileKey): string => `${key}|${profile}`;

/** Perfiles de toda la red: no trabajan desde una sede. */
const NETWORK_PROFILES: ProfileKey[] = ["gerencia", "compras"];

/** Verdadero si el permiso se puede dar o quitar a ese perfil: tiene la pantalla y, si hace falta, una sede. */
export function isAssignable(profile: ProfileKey, permission: Permission): boolean {
  if (permission.key === "reports") return false;
  if (permission.needsSite && NETWORK_PROFILES.includes(profile)) return false;
  return SCREENS[profile].some((s) => s.slug === permission.screen);
}

export function can(profile: ProfileKey, key: string, overrides: PermissionOverrides = {}): boolean {
  const permission = PERMISSION_BY_KEY[key];
  if (!permission) return false;
  const changed = overrides[permissionId(key, profile)];
  if (changed !== undefined && isAssignable(profile, permission)) return changed;
  return Boolean(permission.profiles[profile]);
}

/** Pantallas de captura que dependen de un solo permiso: sin él, el perfil no las ve. */
export const SCREEN_PERMISSION: Record<string, string> = { surtir: "supply", recibir: "receive", salidas: "remission", traspasos: "transfer", conteo: "count", autorizar: "authorize-adjustment" };
export const canOpen = (profile: ProfileKey, slug: string, overrides: PermissionOverrides = {}): boolean => !SCREEN_PERMISSION[slug] || can(profile, SCREEN_PERMISSION[slug], overrides);
