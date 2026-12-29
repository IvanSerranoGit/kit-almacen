// Perfiles, espacios de trabajo, pantallas y contadores de pendientes (docs/05-indicaciones-diart.md).

import {
  ArrowLeftRight,
  BookOpen,
  Boxes,
  Building2,
  CalendarClock,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  FileUp,
  House,
  PackageCheck,
  ScanSearch,
  Send,
  Settings2,
  ShoppingCart,
  SlidersHorizontal,
  Stamp,
  Stethoscope,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { BRANCHES, CEDIS, MANAGER_USER, PURCHASING_USER, SITE_BY_KEY, type Config, type FlowKey, type SiteKey } from "@/lib/engine";
import { canOpen, type PermissionOverrides } from "@/lib/permissions";
import type { Snapshot } from "@/lib/store";

/** Los 5 perfiles propuestos a DIART (por confirmar). */
export type ProfileKey = "gerencia" | "compras" | "cedis" | "almacen" | "servicio";
export type RoleKey = string;

export interface Profile {
  key: ProfileKey;
  name: string;
  /** Qué hace el perfil, en una línea. */
  summary: string;
  /** Verdadero si el perfil elige sede. */
  bySite: boolean;
}

export const PROFILES: Profile[] = [
  { key: "gerencia", name: "Gerencia de almacén", summary: "Autoriza y ve toda la red", bySite: false },
  { key: "cedis", name: "Almacenista CEDIS", summary: "Surte, envía y recibe compras", bySite: false },
  { key: "almacen", name: "Almacenista de sede", summary: "Recibe, registra consumo y cuenta", bySite: true },
  { key: "servicio", name: "Administrativo de servicio", summary: "Registra requerimientos y remisiones", bySite: true },
  { key: "compras", name: "Compras", summary: "Emite las órdenes de compra", bySite: false },
];
export const PROFILE_BY_KEY = Object.fromEntries(PROFILES.map((p) => [p.key, p])) as Record<ProfileKey, Profile>;

/** Un espacio de trabajo: un perfil y, si aplica, su sede. */
export interface Role {
  key: RoleKey;
  profile: ProfileKey;
  /** Sede del espacio; Gerencia y Compras ven toda la red. */
  site: SiteKey | null;
  /** Nombre corto: "Gerencia de almacén", "León". */
  name: string;
  /** Nombre completo para migas y menús: "León · Almacén". */
  title: string;
  person: string;
  personRole: string;
}

const SITE_SLUG: Record<SiteKey, string> = { CED: "cedis", LEO: "leon", TEX: "texcoco", TLA: "tlaxcala", PAC: "pachuca", SAT: "satelite", DUR: "durango", MAR: "marina" };

export const ROLES: Role[] = [
  { key: "gerencia", profile: "gerencia", site: null, name: "Gerencia de almacén", title: "Gerencia de almacén", person: MANAGER_USER, personRole: "Gerencia de almacén" },
  { key: "cedis", profile: "cedis", site: CEDIS, name: "CEDIS DIART", title: "CEDIS DIART · Almacén", person: SITE_BY_KEY[CEDIS].storekeeper, personRole: "Almacenista CEDIS" },
  ...BRANCHES.map((s): Role => ({ key: `almacen-${SITE_SLUG[s.key]}`, profile: "almacen", site: s.key, name: s.shortName, title: `${s.shortName} · Almacén`, person: s.storekeeper, personRole: "Almacenista de sede" })),
  ...BRANCHES.map((s): Role => ({ key: `servicio-${SITE_SLUG[s.key]}`, profile: "servicio", site: s.key, name: s.shortName, title: `${s.shortName} · Servicio`, person: s.clerk, personRole: "Administrativo de servicio" })),
  { key: "compras", profile: "compras", site: null, name: "Compras", title: "Compras", person: PURCHASING_USER, personRole: "Compras" },
];

export const ROLE_BY_KEY: Record<RoleKey, Role> = Object.fromEntries(ROLES.map((r) => [r.key, r]));
export const isRoleKey = (value: string): value is RoleKey => value in ROLE_BY_KEY;
/** Espacio de un perfil en una sede (o el único del perfil si no elige sede). */
export const roleOf = (profile: ProfileKey, site?: SiteKey | null): Role =>
  ROLES.find((r) => r.profile === profile && (!PROFILE_BY_KEY[profile].bySite || r.site === site)) ?? ROLES.find((r) => r.profile === profile)!;
/** Espacio del almacenista de una sede (CEDIS incluido), para entrar desde la vista de red. */
export const storekeeperRole = (site: SiteKey): Role => (site === CEDIS ? ROLE_BY_KEY.cedis : roleOf("almacen", site));

export type ScreenGroup = "Hoy" | "Consultas" | "Administración";

export interface Screen {
  slug: string;
  label: string;
  /** Una palabra para la barra inferior en móvil. */
  shortLabel: string;
  icon: LucideIcon;
  group: ScreenGroup;
  /** Va en la barra inferior en móvil (las demás quedan en "Más"). */
  tab?: boolean;
  /** Bloque de construcción en que se entrega; sin valor, ya está construida. */
  block?: number;
  /** Lo que hará la pantalla cuando se construya. */
  summary?: string;
  /** Parte de la etapa 2 del producto (Compras). */
  stage2?: boolean;
}

/** Nombre de cada bloque de construcción (docs/06-impacto-diart.md §4). */
export const BLOCKS: Record<number, string> = {
  2: "Importación desde Excel",
  3: "Existencias, caducidades y trazabilidad",
  4: "Requerimientos y surtido",
  5: "Inventarios y ajustes",
  6: "Reportes",
  7: "Compras (etapa 2)",
  8: "Conectividad y permisos",
};

type ScreenSeed = Omit<Screen, "group" | "tab">;
const at = (seed: ScreenSeed, group: ScreenGroup, tab?: boolean): Screen => ({ ...seed, group, tab });

const INICIO: ScreenSeed = { slug: "inicio", label: "Inicio", shortLabel: "Inicio", icon: House };
const REQUERIMIENTOS: ScreenSeed = { slug: "requerimientos", label: "Requerimientos ERP", shortLabel: "Pedir", icon: ClipboardList, summary: "Registrar el folio de ALPHA y sus renglones, a mano o desde un archivo, y seguir cada requerimiento hasta su recepción." };
const RECIBIR: ScreenSeed = { slug: "recibir", label: "Recibir transferencias", shortLabel: "Recibir", icon: PackageCheck, summary: "Confirmar por lote lo que llegó de cada transferencia; lo que falte queda como diferencia por aclarar." };
const SALIDAS: ScreenSeed = { slug: "salidas", label: "Salidas", shortLabel: "Salidas", icon: Stethoscope, summary: "Registrar el material usado en cada procedimiento, por lote y con su folio, sin datos de pacientes." };
const SURTIR: ScreenSeed = { slug: "surtir", label: "Surtir y enviar", shortLabel: "Surtir", icon: Truck, summary: "Surtir requerimientos y remisiones eligiendo lotes (se sugiere el que caduca primero) y enviar la transferencia." };
const TRASPASOS: ScreenSeed = { slug: "traspasos", label: "Traspasos", shortLabel: "Traspasos", icon: Send, summary: "Enviar material a otra sede, por lote, y seguir los traspasos de la sede." };
const CONTEO: ScreenSeed = { slug: "conteo", label: "Conteo cíclico", shortLabel: "Conteo", icon: ClipboardCheck, summary: "Contar por referencia, lote y caducidad después del corte; las diferencias se vuelven solicitudes de ajuste." };
const AUTORIZAR: ScreenSeed = { slug: "autorizar", label: "Por autorizar", shortLabel: "Autorizar", icon: Stamp, summary: "Bandeja con ajustes de conteo, bajas de vencidos y cargas iniciales por aprobar o rechazar." };
const EXISTENCIAS: ScreenSeed = { slug: "existencias", label: "Existencias", shortLabel: "Existencias", icon: Boxes, summary: "Piezas por sede, almacén, referencia y lote, con su caducidad. El valor se muestra solo si se pide." };
const CADUCIDADES: ScreenSeed = { slug: "caducidades", label: "Caducidades", shortLabel: "Caducidades", icon: CalendarClock, summary: "Lotes vencidos y por vencer según los rangos de aviso, con filtro por sede y familia, y la baja de vencidos." };
const RASTREO: ScreenSeed = { slug: "rastreo", label: "Rastreo de lote", shortLabel: "Rastreo", icon: ScanSearch, summary: "Buscar un lote o una referencia y ver dónde está cada pieza y toda su historia, para atender un retiro de producto." };
const MOVIMIENTOS: ScreenSeed = { slug: "movimientos", label: "Movimientos", shortLabel: "Movimientos", icon: ArrowLeftRight, summary: "Kardex por referencia o por lote, con el saldo después de cada movimiento." };
const CATALOGO: ScreenSeed = { slug: "catalogo", label: "Catálogo", shortLabel: "Catálogo", icon: BookOpen, block: 2, summary: "Catálogo de artículos con búsqueda por referencia o descripción, filtro por familia, ficha, alta y edición." };
const IMPORTAR: ScreenSeed = { slug: "importar", label: "Importar desde Excel", shortLabel: "Importar", icon: FileUp, block: 2, summary: "Asistente de 5 pasos para cargar el catálogo o las existencias desde un Excel, aunque venga desordenado." };
const REPORTES: ScreenSeed = { slug: "reportes", label: "Reportes", shortLabel: "Reportes", icon: ChartColumn, summary: "Existencias, caducidades, movimientos, traspasos, consumos y valor económico, con filtros y exportación a Excel." };
const COMPRAS: ScreenSeed = { slug: "compras", label: "Compras", shortLabel: "Compras", icon: ShoppingCart, stage2: true, summary: "Requisición de compra del almacén y recepción de cada orden, con referencia, lote, caducidad, cantidad y costo." };
const ORDENES: ScreenSeed = { slug: "ordenes", label: "Órdenes de compra", shortLabel: "Órdenes", icon: ShoppingCart, stage2: true, summary: "Relacionar cada orden emitida en ALPHA con su requisición y con su recepción en CEDIS." };
const NECESIDADES: ScreenSeed = { slug: "necesidades", label: "Mínimos y máximos", shortLabel: "Mín. y máx.", icon: SlidersHorizontal, stage2: true, summary: "Niveles por artículo y sede, y las necesidades de compra que salen de ellos. La app avisa y propone; no genera órdenes." };
const SEDES: ScreenSeed = { slug: "sedes", label: "Sedes", shortLabel: "Sedes", icon: Building2 };
const CONFIGURACION: ScreenSeed = { slug: "configuracion", label: "Configuración", shortLabel: "Configuración", icon: Settings2 };
const EXPORTAR: ScreenSeed = { slug: "exportar", label: "Exportar a ALPHA", shortLabel: "Exportar", icon: FileSpreadsheet, summary: "El Excel y el TXT de conteo para cargar en ALPHA, y la importación de los requerimientos exportados del ERP." };

export const SCREENS: Record<ProfileKey, Screen[]> = {
  gerencia: [
    at(INICIO, "Hoy", true),
    at(AUTORIZAR, "Hoy", true),
    at(REQUERIMIENTOS, "Hoy", true),
    at(COMPRAS, "Hoy"),
    at(EXISTENCIAS, "Consultas", true),
    at(CADUCIDADES, "Consultas"),
    at(RASTREO, "Consultas"),
    at(MOVIMIENTOS, "Consultas"),
    at(CATALOGO, "Consultas"),
    at(REPORTES, "Consultas"),
    at(NECESIDADES, "Administración"),
    at(IMPORTAR, "Administración"),
    at(SEDES, "Administración"),
    at(CONFIGURACION, "Administración"),
    at(EXPORTAR, "Administración"),
  ],
  cedis: [
    at(INICIO, "Hoy", true),
    at(SURTIR, "Hoy", true),
    at(CONTEO, "Hoy", true),
    at(COMPRAS, "Hoy"),
    at(EXISTENCIAS, "Consultas", true),
    at(CADUCIDADES, "Consultas"),
    at(RASTREO, "Consultas"),
    at(MOVIMIENTOS, "Consultas"),
    at(CATALOGO, "Consultas"),
    at(REPORTES, "Consultas"),
    at(IMPORTAR, "Administración"),
  ],
  almacen: [
    at(INICIO, "Hoy", true),
    at(RECIBIR, "Hoy", true),
    at(SALIDAS, "Hoy", true),
    at(CONTEO, "Hoy", true),
    at(REQUERIMIENTOS, "Hoy"),
    at(TRASPASOS, "Hoy"),
    at(EXISTENCIAS, "Consultas"),
    at(CADUCIDADES, "Consultas"),
    at(RASTREO, "Consultas"),
    at(MOVIMIENTOS, "Consultas"),
    at(REPORTES, "Consultas"),
  ],
  servicio: [
    at(INICIO, "Hoy", true),
    at(REQUERIMIENTOS, "Hoy", true),
    at(SALIDAS, "Hoy", true),
    at(EXISTENCIAS, "Consultas", true),
    at(CADUCIDADES, "Consultas"),
    at(REPORTES, "Consultas"),
  ],
  compras: [
    at(INICIO, "Hoy", true),
    at(ORDENES, "Hoy", true),
    at(NECESIDADES, "Hoy", true),
    at(EXISTENCIAS, "Consultas", true),
    at(CATALOGO, "Consultas"),
    at(REPORTES, "Consultas"),
  ],
};

/** Flujo de reposición vigente de la sede del espacio (por confirmar con DIART). */
export const flowOf = (role: Role, config: Config): FlowKey | null => (role.site ? config.sites[role.site].flow : null);

/**
 * Pantallas del espacio. La de consumo cambia de nombre con el flujo de la sede:
 * remisión por procedimiento donde la reposición es por remisión, salida donde es por transferencia.
 */
export function screensOf(role: Role, config: Config, permissions?: PermissionOverrides): Screen[] {
  // Con la matriz, las pantallas de captura solo aparecen si el perfil tiene su permiso.
  const screens = permissions ? SCREENS[role.profile].filter((s) => canOpen(role.profile, s.slug, permissions)) : SCREENS[role.profile];
  if (flowOf(role, config) !== "remission") return screens;
  return screens.map((s) =>
    s.slug === "salidas"
      ? { ...s, label: "Remisión por procedimiento", shortLabel: "Remisión", summary: "Registrar la remisión de cada procedimiento, por lote y con su folio, sin datos de pacientes. Cada remisión pide su reposición a CEDIS." }
      : s,
  );
}
/** Busca la pantalla aunque el perfil ya no tenga su permiso: la ruta existe y explica por qué no se puede usar. */
export const findScreen = (role: Role, slug: string, config: Config): Screen | undefined => screensOf(role, config).find((s) => s.slug === slug);
export const screenHref = (role: RoleKey, slug: string): string => `/${role}/${slug}/`;

/** Todas las combinaciones espacio/pantalla, para la exportación estática. */
export const ALL_ROUTES = ROLES.flatMap((role) => SCREENS[role.profile].map((screen) => ({ rol: role.key, pantalla: screen.slug })));

/** Lotes vencidos o dentro del primer rango de aviso, en una sede o en toda la red. */
const expiryAlerts = ({ C }: Snapshot, site: SiteKey | null): number =>
  site ? C.sites[site].expired + C.sites[site].expiring : C.expiry.expired.length + (C.expiry.ranges[0]?.lots.length ?? 0);

/** Pendientes de una pantalla: lo que ese perfil tiene que resolver ahí. */
export function pendingCount(role: Role, slug: string, snapshot: Snapshot): number {
  const { S } = snapshot;
  const site = role.site;
  switch (slug) {
    case "caducidades":
      return role.profile === "compras" ? 0 : expiryAlerts(snapshot, site);
    case "autorizar":
      return S.adjustments.filter((a) => a.status === "pending").length + (snapshot.pendingLoads ?? 0);
    case "requerimientos":
      return role.profile === "gerencia" ? S.requirements.filter((r) => r.status === "registered").length : 0;
    case "surtir":
      return S.requirements.filter((r) => r.status === "authorized").length + S.issues.filter((i) => i.status === "pending").length;
    case "recibir":
      return S.transfers.filter((t) => t.status === "transit" && t.dest === site).length;
    case "ordenes":
      return S.purchaseRequisitions.filter((r) => r.status === "open").length;
    default:
      return 0;
  }
}

/** Pendientes de todo el espacio, para el selector. */
export function rolePendingCount(role: Role, snapshot: Snapshot): number {
  return SCREENS[role.profile].reduce((total, screen) => total + pendingCount(role, screen.slug, snapshot), 0);
}
