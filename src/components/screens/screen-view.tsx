"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Compass } from "lucide-react";
import { ROLE_BY_KEY, findScreen, screenHref, type RoleKey } from "@/lib/navigation";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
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
const CatalogScreen = dynamic(() => import("@/components/screens/catalog-screen").then((m) => m.CatalogScreen), { loading: ScreenSkeleton });
const CentralHome = dynamic(() => import("@/components/screens/central-home").then((m) => m.CentralHome), { loading: ScreenSkeleton });
const CentralPurchases = dynamic(() => import("@/components/screens/central-purchases").then((m) => m.CentralPurchases), { loading: ScreenSkeleton });
const CentralSupply = dynamic(() => import("@/components/screens/central-supply").then((m) => m.CentralSupply), { loading: ScreenSkeleton });
const ConsumptionScreen = dynamic(() => import("@/components/screens/consumption-screen").then((m) => m.ConsumptionScreen), { loading: ScreenSkeleton });
const CountScreen = dynamic(() => import("@/components/screens/count-screen").then((m) => m.CountScreen), { loading: ScreenSkeleton });
const ExportScreen = dynamic(() => import("@/components/screens/export-screen").then((m) => m.ExportScreen), { loading: ScreenSkeleton });
const ExpiryScreen = dynamic(() => import("@/components/screens/expiry-screen").then((m) => m.ExpiryScreen), { loading: ScreenSkeleton });
const MovementsScreen = dynamic(() => import("@/components/screens/movements-screen").then((m) => m.MovementsScreen), { loading: ScreenSkeleton });
const NetworkHome = dynamic(() => import("@/components/screens/network-home").then((m) => m.NetworkHome), { loading: ScreenSkeleton });
const NetworkStock = dynamic(() => import("@/components/screens/network-stock").then((m) => m.NetworkStock), { loading: ScreenSkeleton });
const StockScreen = dynamic(() => import("@/components/screens/stock-screen").then((m) => m.StockScreen), { loading: ScreenSkeleton });
const UnitDeliver = dynamic(() => import("@/components/screens/unit-deliver").then((m) => m.UnitDeliver), { loading: ScreenSkeleton });
const UnitHome = dynamic(() => import("@/components/screens/unit-home").then((m) => m.UnitHome), { loading: ScreenSkeleton });
const UnitReceive = dynamic(() => import("@/components/screens/unit-receive").then((m) => m.UnitReceive), { loading: ScreenSkeleton });
const UnitRequest = dynamic(() => import("@/components/screens/unit-request").then((m) => m.UnitRequest), { loading: ScreenSkeleton });

/** Elige la pantalla según el rol y la ruta. */
export function ScreenView({ role: roleKey, slug }: { role: RoleKey; slug: string }) {
  const role = ROLE_BY_KEY[roleKey];
  const screen = findScreen(role, slug)!;

  if (role.kind === "unit" && role.warehouse) {
    switch (slug) {
      case "inicio":
        return <UnitHome role={role} />;
      case "pedir":
        return <UnitRequest role={role} />;
      case "recibir":
        return <UnitReceive role={role} />;
      case "entregar":
        return <UnitDeliver role={role} />;
      case "conteo":
        return <CountScreen warehouse={role.warehouse} />;
      case "existencias":
        return <StockScreen warehouse={role.warehouse} />;
      case "movimientos":
        return <MovementsScreen warehouse={role.warehouse} />;
    }
  }
  if (role.kind === "central") {
    switch (slug) {
      case "inicio":
        return <CentralHome role={role} />;
      case "surtir":
        return <CentralSupply />;
      case "compras":
        return <CentralPurchases />;
      case "conteo":
        return <CountScreen warehouse="CEN" />;
      case "existencias":
        return <StockScreen warehouse="CEN" />;
      case "caducidades":
        return <ExpiryScreen warehouse="CEN" />;
      case "movimientos":
        return <MovementsScreen warehouse="CEN" />;
    }
  }
  if (role.kind === "network") {
    switch (slug) {
      case "inicio":
        return <NetworkHome role={role} />;
      case "existencias":
        return <NetworkStock />;
      case "consumo":
        return <ConsumptionScreen />;
      case "caducidades":
        return <ExpiryScreen />;
      case "movimientos":
        return <MovementsScreen />;
      case "catalogo":
        return <CatalogScreen />;
      case "exportar":
        return <ExportScreen />;
    }
  }

  // Ruta sin pantalla: no debería ocurrir, porque las rutas salen de la misma lista.
  return (
    <>
      <PageHeader title={screen.label} description={role.name} />
      <div className="rounded-xl border bg-card">
        <EmptyState
          icon={Compass}
          title="Esta pantalla no está disponible"
          description={`Vuelve al Inicio de ${role.name} para seguir.`}
          action={
            <Button asChild size="lg" variant="outline">
              <Link href={screenHref(role.key, "inicio")}>Ir al Inicio</Link>
            </Button>
          }
        />
      </div>
    </>
  );
}
