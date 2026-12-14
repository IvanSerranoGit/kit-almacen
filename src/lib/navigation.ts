// Roles, pantallas y contadores de pendientes (docs/04-plan.md §2).

import {
  ArrowLeftRight,
  BookOpen,
  Boxes,
  CalendarClock,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  Forward,
  House,
  PackageCheck,
  ShoppingCart,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { WAREHOUSE_BY_KEY, type WarehouseKey } from "@/lib/engine";
import type { Snapshot } from "@/lib/store";

export type RoleKey = "direccion" | "central" | "norte" | "sur" | "oriente" | "poniente";
export type RoleKind = "network" | "central" | "unit";

export interface Role {
  key: RoleKey;
  kind: RoleKind;
  /** Almacén del rol; Dirección ve toda la red y no tiene uno. */
  warehouse: WarehouseKey | null;
  name: string;
  person: string;
  personRole: string;
}

const warehouseRole = (key: RoleKey, kind: RoleKind, warehouse: WarehouseKey): Role => {
  const w = WAREHOUSE_BY_KEY[warehouse];
  return { key, kind, warehouse, name: w.name, person: w.manager, personRole: w.role };
};

export const ROLES: Role[] = [
  { key: "direccion", kind: "network", warehouse: null, name: "Dirección", person: "Dirección de abasto", personRole: "Vista de toda la red" },
  warehouseRole("central", "central", "CEN"),
  warehouseRole("norte", "unit", "NTE"),
  warehouseRole("sur", "unit", "SUR"),
  warehouseRole("oriente", "unit", "ORI"),
  warehouseRole("poniente", "unit", "PTE"),
];

export const ROLE_BY_KEY = Object.fromEntries(ROLES.map((r) => [r.key, r])) as Record<RoleKey, Role>;
export const ROLE_BY_WAREHOUSE = Object.fromEntries(
  ROLES.filter((r) => r.warehouse).map((r) => [r.warehouse, r]),
) as Record<WarehouseKey, Role>;

export const isRoleKey = (value: string): value is RoleKey => value in ROLE_BY_KEY;

export interface Screen {
  slug: string;
  label: string;
  /** Una palabra para la barra inferior en móvil. */
  shortLabel: string;
  icon: LucideIcon;
  group: "Hoy" | "Consultas" | "Integración";
  /** Va en la barra inferior en móvil (las demás quedan en "Más"). */
  tab?: boolean;
  /** Fase del plan en la que se construye la pantalla. */
  phase: number;
}

const INICIO = (phase: number): Screen => ({ slug: "inicio", label: "Inicio", shortLabel: "Inicio", icon: House, group: "Hoy", tab: true, phase });
const EXISTENCIAS = (phase: number, tab = false): Screen => ({ slug: "existencias", label: "Existencias", shortLabel: "Existencias", icon: Boxes, group: "Consultas", tab, phase });
const MOVIMIENTOS = (phase: number): Screen => ({ slug: "movimientos", label: "Movimientos", shortLabel: "Movimientos", icon: ArrowLeftRight, group: "Consultas", phase });
const CADUCIDADES = (phase: number, tab = false): Screen => ({ slug: "caducidades", label: "Caducidades", shortLabel: "Caducidades", icon: CalendarClock, group: "Consultas", tab, phase });

export const SCREENS: Record<RoleKind, Screen[]> = {
  unit: [
    INICIO(2),
    { slug: "pedir", label: "Pedir al central", shortLabel: "Pedir", icon: ClipboardList, group: "Hoy", tab: true, phase: 3 },
    { slug: "recibir", label: "Recibir envíos", shortLabel: "Recibir", icon: PackageCheck, group: "Hoy", tab: true, phase: 3 },
    { slug: "entregar", label: "Entregar a áreas", shortLabel: "Entregar", icon: Forward, group: "Hoy", tab: true, phase: 3 },
    { slug: "conteo", label: "Conteo y bajas", shortLabel: "Conteo", icon: ClipboardCheck, group: "Hoy", phase: 3 },
    EXISTENCIAS(3),
    MOVIMIENTOS(3),
  ],
  central: [
    INICIO(4),
    { slug: "surtir", label: "Surtir requisiciones", shortLabel: "Surtir", icon: Truck, group: "Hoy", tab: true, phase: 4 },
    { slug: "compras", label: "Compras", shortLabel: "Compras", icon: ShoppingCart, group: "Hoy", tab: true, phase: 4 },
    { slug: "conteo", label: "Conteo y bajas", shortLabel: "Conteo", icon: ClipboardCheck, group: "Hoy", tab: true, phase: 4 },
    EXISTENCIAS(4),
    CADUCIDADES(4),
    MOVIMIENTOS(4),
  ],
  network: [
    INICIO(5),
    EXISTENCIAS(5, true),
    { slug: "consumo", label: "¿Dónde se usó?", shortLabel: "Consumo", icon: ChartColumn, group: "Consultas", tab: true, phase: 5 },
    CADUCIDADES(5, true),
    MOVIMIENTOS(5),
    { slug: "catalogo", label: "Catálogo", shortLabel: "Catálogo", icon: BookOpen, group: "Consultas", phase: 5 },
    { slug: "exportar", label: "Exportar a ALPHA", shortLabel: "Exportar", icon: FileSpreadsheet, group: "Integración", phase: 5 },
  ],
};

export const screensOf = (role: Role): Screen[] => SCREENS[role.kind];
export const findScreen = (role: Role, slug: string): Screen | undefined => screensOf(role).find((s) => s.slug === slug);
export const screenHref = (role: RoleKey, slug: string): string => `/${role}/${slug}/`;

/** Todas las combinaciones rol/pantalla, para la exportación estática. */
export const ALL_ROUTES = ROLES.flatMap((role) => screensOf(role).map((screen) => ({ rol: role.key, pantalla: screen.slug })));

/**
 * Pendientes de una pantalla, con las mismas reglas que la demo original:
 * requisiciones por surtir, compras sugeridas, insumos por pedir, envíos en tránsito
 * hacia la unidad, lotes vencidos por dar de baja y lotes a 30 días o menos.
 */
export function pendingCount(role: Role, slug: string, { S, C }: Snapshot): number {
  const w = role.warehouse;
  if (role.kind === "network") return slug === "caducidades" ? C.lots.filter((l) => l.daysLeft <= 30).length : 0;
  if (role.kind === "central") {
    if (slug === "surtir") return S.requisitions.filter((r) => r.status === "P").length;
    if (slug === "compras") return C.purchaseSuggestions.length;
    if (slug === "conteo") return C.lots.filter((l) => l.warehouse === "CEN" && l.daysLeft < 0).length;
    return 0;
  }
  if (slug === "pedir") return C.requestSuggestions[w!]?.length ?? 0;
  if (slug === "recibir") return S.shipments.filter((e) => e.status === "T" && e.dest === w).length;
  if (slug === "conteo") return C.lots.filter((l) => l.warehouse === w && l.daysLeft < 0).length;
  return 0;
}

/** Pendientes de todo el rol, para el selector de espacio. Dirección no lleva contador. */
export function rolePendingCount(role: Role, snapshot: Snapshot): number {
  if (role.kind === "network") return 0;
  return screensOf(role).reduce((total, screen) => total + pendingCount(role, screen.slug, snapshot), 0);
}
