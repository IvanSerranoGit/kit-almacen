"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { CalendarClock, CircleHelp, Search } from "lucide-react";
import { TODAY } from "@/lib/engine";
import { countOf, formatDay, formatNumber } from "@/lib/format";
import { screenHref, type Role, type Screen } from "@/lib/navigation";
import { hasScreen } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { cn } from "@/lib/utils";
import { ConnectionStatus } from "@/components/app/connection-status";
import { MobileRoleSwitcher } from "@/components/app/role-switcher";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const noop = () => () => {};
/** Atajo de búsqueda según el sistema: ⌘K en Mac y Ctrl K en los demás. */
function useShortcutLabel() {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K"),
    () => "⌘K",
  );
}

/**
 * Contador de caducidades, la primera alerta de DIART: lotes vencidos más los que caen
 * en el primer rango de aviso, en la sede del espacio o en toda la red.
 */
function ExpiryCounter({ role }: { role: Role }) {
  const { C } = useSnapshot();
  const first = C.expiry.ranges[0];
  const expired = role.site ? C.sites[role.site].expired : C.expiry.expired.length;
  const expiring = role.site ? C.sites[role.site].expiring : (first?.lots.length ?? 0);
  const total = expired + expiring;
  const detail = total
    ? [expired ? countOf(expired, "lote vencido", "lotes vencidos") : null, expiring && first ? `${countOf(expiring, "lote vence", "lotes vencen")} en ${first.limit} días o menos` : null].filter(Boolean).join(" y ")
    : "nada vencido ni por vencer";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild variant="ghost" size="lg" className="min-w-11 gap-1.5 px-2 text-muted-foreground max-md:px-2!">
          <Link href={screenHref(role.key, "caducidades")} aria-label={total > 0 ? `Caducidades: ${formatNumber(total)} por atender, ${detail}` : `Caducidades: ${detail}`} data-slot="expiry-counter">
            <CalendarClock aria-hidden />
            {total > 0 && (
              <span className={cn("grid h-5 min-w-5 place-items-center rounded-4xl px-1.5 text-xs font-medium", expired ? "bg-danger-soft text-danger-foreground" : "bg-warning-soft text-warning-foreground")}>
                {formatNumber(total)}
              </span>
            )}
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent className="first-letter:uppercase">{detail}</TooltipContent>
    </Tooltip>
  );
}

/** Barra superior: migas, búsqueda, contador de caducidades, guía y fecha de trabajo. En móvil lleva el selector de espacio. */
export function TopBar({ role, screen }: { role: Role; screen?: Screen }) {
  const setCommandOpen = useUi((state) => state.setCommandOpen);
  const setGuideOpen = useUi((state) => state.setGuideOpen);
  const shortcut = useShortcutLabel();

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4 md:px-6 lg:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-2 md:hidden">
        <MobileRoleSwitcher role={role} />
      </div>
      <div className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
        <SidebarTrigger className="-ml-2 text-muted-foreground" />
        <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
        <Breadcrumb aria-label="Ubicación" className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem className="truncate max-lg:hidden">{role.title}</BreadcrumbItem>
            {screen && (
              <>
                <BreadcrumbSeparator className="max-lg:hidden" />
                <BreadcrumbItem>
                  <BreadcrumbPage className="truncate">{screen.label}</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <Button
        variant="outline"
        size="lg"
        onClick={() => setCommandOpen(true)}
        className="hidden w-56 justify-between bg-card font-normal text-muted-foreground md:flex lg:w-64 dark:bg-card"
      >
        <span className="flex items-center gap-2">
          <Search aria-hidden />
          Buscar…
        </span>
        <kbd className="font-sans text-xs" suppressHydrationWarning>
          {shortcut}
        </kbd>
      </Button>
      <Button variant="ghost" size="icon-lg" aria-label="Buscar" onClick={() => setCommandOpen(true)} className="md:hidden">
        <Search aria-hidden />
      </Button>

      <ConnectionStatus role={role} />
      {hasScreen(role, "caducidades") && <ExpiryCounter role={role} />}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-lg" aria-label="Guía de la demo" onClick={() => setGuideOpen(true)} className="text-muted-foreground max-md:-mr-2">
            <CircleHelp aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Guía de la demo</TooltipContent>
      </Tooltip>
      <p className="hidden pl-1 text-label whitespace-nowrap text-muted-foreground lg:block">{formatDay(TODAY, "short")}</p>
    </header>
  );
}
