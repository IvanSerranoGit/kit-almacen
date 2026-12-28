"use client";

import dynamic from "next/dynamic";
import { useConfig } from "@/lib/config-store";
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
const UpcomingScreen = dynamic(() => import("@/components/screens/upcoming-screen").then((m) => m.UpcomingScreen), { loading: ScreenSkeleton });

/** Elige la pantalla según el perfil y la ruta. */
export function ScreenView({ role: roleKey, slug }: { role: RoleKey; slug: string }) {
  const role = ROLE_BY_KEY[roleKey];
  const config = useConfig((state) => state.config);
  const screen = findScreen(role, slug, config)!;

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
  // Lo demás se entrega en los bloques siguientes.
  return <UpcomingScreen role={role} screen={screen} />;
}
