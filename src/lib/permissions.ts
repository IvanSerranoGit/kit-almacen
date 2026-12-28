// Matriz de permisos propuesta a DIART (docs/05-indicaciones-diart.md). Por confirmar:
// falta precisar quién solicita, autoriza, surte y recibe. Es un dato, no una regla fija en las pantallas.

import type { ProfileKey } from "@/lib/navigation";

export type Scope = "site" | "network";

export interface Permission {
  key: string;
  action: string;
  /** Perfiles que pueden hacerlo. En reportes, el alcance de cada uno. */
  profiles: Partial<Record<ProfileKey, true | Scope>>;
}

export const PERMISSIONS: Permission[] = [
  { key: "requirement", action: "Registrar requerimiento ERP", profiles: { almacen: true, servicio: true } },
  { key: "authorize-requirement", action: "Autorizar requerimiento", profiles: { gerencia: true } },
  { key: "supply", action: "Surtir y enviar", profiles: { cedis: true } },
  { key: "receive", action: "Recibir transferencia", profiles: { almacen: true } },
  { key: "remission", action: "Registrar remisión por procedimiento", profiles: { almacen: true, servicio: true } },
  { key: "count", action: "Conteo físico", profiles: { cedis: true, almacen: true } },
  { key: "writeoff", action: "Pedir baja de lote vencido", profiles: { cedis: true, almacen: true } },
  { key: "authorize-adjustment", action: "Autorizar ajustes, bajas y carga inicial", profiles: { gerencia: true } },
  { key: "purchase-requisition", action: "Requisición de compra", profiles: { cedis: true, gerencia: true } },
  { key: "purchase-order", action: "Orden de compra", profiles: { compras: true } },
  { key: "purchase-receipt", action: "Recepción de compra", profiles: { cedis: true } },
  { key: "reports", action: "Reportes", profiles: { cedis: "site", almacen: "site", servicio: "site", compras: "network", gerencia: "network" } },
];

export const can = (profile: ProfileKey, key: string): boolean => Boolean(PERMISSIONS.find((p) => p.key === key)?.profiles[profile]);
