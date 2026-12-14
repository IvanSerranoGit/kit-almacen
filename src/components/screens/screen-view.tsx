"use client";

import Link from "next/link";
import { Construction } from "lucide-react";
import { ROLE_BY_KEY, findScreen, screenHref, type RoleKey } from "@/lib/navigation";
import { useHydrated } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { CatalogScreen } from "@/components/screens/catalog-screen";
import { CentralHome } from "@/components/screens/central-home";
import { CentralPurchases } from "@/components/screens/central-purchases";
import { CentralSupply } from "@/components/screens/central-supply";
import { ConsumptionScreen } from "@/components/screens/consumption-screen";
import { CountScreen } from "@/components/screens/count-screen";
import { ExportScreen } from "@/components/screens/export-screen";
import { ExpiryScreen } from "@/components/screens/expiry-screen";
import { MovementsScreen } from "@/components/screens/movements-screen";
import { NetworkHome } from "@/components/screens/network-home";
import { NetworkStock } from "@/components/screens/network-stock";
import { StockScreen } from "@/components/screens/stock-screen";
import { UnitDeliver } from "@/components/screens/unit-deliver";
import { UnitHome } from "@/components/screens/unit-home";
import { UnitReceive } from "@/components/screens/unit-receive";
import { UnitRequest } from "@/components/screens/unit-request";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto mientras se leen las capturas guardadas, para evitar parpadeos. */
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

/** Elige la pantalla según el rol y la ruta. */
export function ScreenView({ role: roleKey, slug }: { role: RoleKey; slug: string }) {
  const hydrated = useHydrated();
  const role = ROLE_BY_KEY[roleKey];
  const screen = findScreen(role, slug)!;

  if (!hydrated) return <ScreenSkeleton />;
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

  // Las demás pantallas se construyen en las siguientes fases del plan.
  return (
    <>
      <PageHeader title={screen.label} description={role.name} />
      <div className="rounded-xl border bg-card">
        <EmptyState
          icon={Construction}
          title={`Esta pantalla se construye en la fase ${screen.phase}`}
          description="Ya funcionan el Almacén Central y las cuatro unidades, con búsqueda, kardex y detalle de documentos."
          action={
            <Button asChild size="lg" variant="outline">
              <Link href={screenHref(role.kind === "unit" ? role.key : "central", "inicio")}>
                {role.kind === "unit" ? `Ir al Inicio de ${role.name}` : "Ir al Almacén Central"}
              </Link>
            </Button>
          }
        />
      </div>
    </>
  );
}
