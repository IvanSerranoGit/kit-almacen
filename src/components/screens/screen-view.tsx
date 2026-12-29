"use client";

import dynamic from "next/dynamic";
import { useConfig } from "@/lib/config-store";
import { canOpen } from "@/lib/permissions";
import { ROLE_BY_KEY, findScreen, type RoleKey } from "@/lib/navigation";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto mientras llega el código de la pantalla al navegar. */
function ScreenSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-72 max-w-full" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

// Cada pantalla va en su propio archivo de código: una página solo descarga la suya.
const ManagerHome = dynamic(() => import("@/components/screens/manager-home").then((m) => m.ManagerHome), { loading: ScreenSkeleton });
const CedisHome = dynamic(() => import("@/components/screens/cedis-home").then((m) => m.CedisHome), { loading: ScreenSkeleton });
const SiteHome = dynamic(() => import("@/components/screens/site-home").then((m) => m.SiteHome), { loading: ScreenSkeleton });
const PurchasingHome = dynamic(() => import("@/components/screens/purchasing-home").then((m) => m.PurchasingHome), { loading: ScreenSkeleton });
const SitesScreen = dynamic(() => import("@/components/screens/sites-screen").then((m) => m.SitesScreen), { loading: ScreenSkeleton });
const SettingsScreen = dynamic(() => import("@/components/screens/settings-screen").then((m) => m.SettingsScreen), { loading: ScreenSkeleton });
const CatalogScreen = dynamic(() => import("@/components/screens/catalog-screen").then((m) => m.CatalogScreen), { loading: ScreenSkeleton });
const ImportScreen = dynamic(() => import("@/components/screens/import-screen").then((m) => m.ImportScreen), { loading: ScreenSkeleton });
const StockScreen = dynamic(() => import("@/components/screens/stock-screen").then((m) => m.StockScreen), { loading: ScreenSkeleton });
const ExpiryScreen = dynamic(() => import("@/components/screens/expiry-screen").then((m) => m.ExpiryScreen), { loading: ScreenSkeleton });
const TraceScreen = dynamic(() => import("@/components/screens/trace-screen").then((m) => m.TraceScreen), { loading: ScreenSkeleton });
const MovementsScreen = dynamic(() => import("@/components/screens/movements-screen").then((m) => m.MovementsScreen), { loading: ScreenSkeleton });
const RequirementsScreen = dynamic(() => import("@/components/screens/requirements-screen").then((m) => m.RequirementsScreen), { loading: ScreenSkeleton });
const SupplyScreen = dynamic(() => import("@/components/screens/supply-screen").then((m) => m.SupplyScreen), { loading: ScreenSkeleton });
const ReceiveScreen = dynamic(() => import("@/components/screens/receive-screen").then((m) => m.ReceiveScreen), { loading: ScreenSkeleton });
const IssueScreen = dynamic(() => import("@/components/screens/issue-screen").then((m) => m.IssueScreen), { loading: ScreenSkeleton });
const TransfersScreen = dynamic(() => import("@/components/screens/transfers-screen").then((m) => m.TransfersScreen), { loading: ScreenSkeleton });
const CountScreen = dynamic(() => import("@/components/screens/count-screen").then((m) => m.CountScreen), { loading: ScreenSkeleton });
const ApprovalsScreen = dynamic(() => import("@/components/screens/approvals-screen").then((m) => m.ApprovalsScreen), { loading: ScreenSkeleton });
const ReportsScreen = dynamic(() => import("@/components/screens/reports-screen").then((m) => m.ReportsScreen), { loading: ScreenSkeleton });
const ExportScreen = dynamic(() => import("@/components/screens/export-screen").then((m) => m.ExportScreen), { loading: ScreenSkeleton });
const PurchasesScreen = dynamic(() => import("@/components/screens/purchases-screen").then((m) => m.PurchasesScreen), { loading: ScreenSkeleton });
const LevelsScreen = dynamic(() => import("@/components/screens/levels-screen").then((m) => m.LevelsScreen), { loading: ScreenSkeleton });
const RestrictedScreen = dynamic(() => import("@/components/screens/restricted-screen").then((m) => m.RestrictedScreen), { loading: ScreenSkeleton });
const UpcomingScreen = dynamic(() => import("@/components/screens/upcoming-screen").then((m) => m.UpcomingScreen), { loading: ScreenSkeleton });

/** Elige la pantalla según el perfil y la ruta. */
export function ScreenView({ role: roleKey, slug }: { role: RoleKey; slug: string }) {
  const role = ROLE_BY_KEY[roleKey];
  const config = useConfig((state) => state.config);
  const screen = findScreen(role, slug, config)!;
  const permissions = useConfig((state) => state.permissions);

  if (!canOpen(role.profile, slug, permissions)) return <RestrictedScreen role={role} screen={screen} />;

  if (slug === "inicio") {
    if (role.profile === "gerencia") return <ManagerHome role={role} />;
    if (role.profile === "cedis") return <CedisHome role={role} />;
    if (role.profile === "compras") return <PurchasingHome role={role} />;
    return <SiteHome role={role} />;
  }
  if (slug === "sedes") return <SitesScreen />;
  if (slug === "configuracion") return <SettingsScreen />;
  if (slug === "catalogo") return <CatalogScreen role={role} />;
  if (slug === "importar") return <ImportScreen role={role} />;
  if (slug === "existencias") return <StockScreen role={role} />;
  if (slug === "caducidades") return <ExpiryScreen role={role} />;
  if (slug === "rastreo") return <TraceScreen role={role} />;
  if (slug === "movimientos") return <MovementsScreen role={role} />;
  if (slug === "requerimientos") return <RequirementsScreen role={role} />;
  if (slug === "surtir") return <SupplyScreen role={role} />;
  if (slug === "recibir") return <ReceiveScreen role={role} />;
  if (slug === "salidas") return <IssueScreen role={role} />;
  if (slug === "traspasos") return <TransfersScreen role={role} />;
  if (slug === "conteo") return <CountScreen role={role} />;
  if (slug === "autorizar") return <ApprovalsScreen role={role} />;
  if (slug === "reportes") return <ReportsScreen role={role} />;
  if (slug === "exportar") return <ExportScreen role={role} />;
  if (slug === "compras" || slug === "ordenes") return <PurchasesScreen role={role} />;
  if (slug === "necesidades") return <LevelsScreen role={role} />;
  // Lo demás se entrega en los bloques siguientes.
  return <UpcomingScreen role={role} screen={screen} />;
}
