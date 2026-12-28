"use client";

import { useSyncExternalStore } from "react";
import { CircleHelp, Search } from "lucide-react";
import { TODAY } from "@/lib/engine";
import { formatDay } from "@/lib/format";
import type { Role, Screen } from "@/lib/navigation";
import { useUi } from "@/lib/ui-store";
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

/** Barra superior: migas, búsqueda, guía y fecha de trabajo. En móvil lleva el selector de espacio. */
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
            <BreadcrumbItem className="truncate">{role.title}</BreadcrumbItem>
            {screen && (
              <>
                <BreadcrumbSeparator />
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
