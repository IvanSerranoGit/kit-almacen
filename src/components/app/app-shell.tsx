"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useMediaQuery } from "@/hooks/use-media-query";
import { ROLE_BY_KEY, findScreen, type RoleKey } from "@/lib/navigation";
import { AppSidebar } from "@/components/app/app-sidebar";
import { CommandMenu } from "@/components/app/command-menu";
import { DocumentSheet } from "@/components/app/document-sheet";
import { GuideSheet } from "@/components/app/guide-sheet";
import { KardexSheet } from "@/components/app/kardex-sheet";
import { MobileTabBar } from "@/components/app/mobile-tab-bar";
import { ResetDialog } from "@/components/app/reset-dialog";
import { TourBar } from "@/components/app/tour-bar";
import { TopBar } from "@/components/app/top-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

const SIDEBAR_STYLE = { "--sidebar-width": "15.5rem", "--sidebar-width-icon": "3.5rem" } as React.CSSProperties;

/** Estructura de la app: barra lateral, barra superior, contenido y barra inferior en móvil. */
export function AppShell({ role: roleKey, children }: { role: RoleKey; children: React.ReactNode }) {
  const role = ROLE_BY_KEY[roleKey];
  const slug = usePathname().split("/").filter(Boolean)[1];
  const screen = slug ? findScreen(role, slug) : undefined;

  // En tableta (768 a 1023 px) la barra lateral arranca colapsada a íconos; la elección de la persona manda.
  const wide = useMediaQuery("(min-width: 1024px)", true);
  const [choice, setChoice] = useState<boolean | null>(null);

  return (
    <SidebarProvider open={choice ?? wide} onOpenChange={setChoice} style={SIDEBAR_STYLE}>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>
      <AppSidebar role={role} current={slug} />
      <SidebarInset className="min-w-0">
        <TopBar role={role} screen={screen} />
        <div
          id="contenido"
          tabIndex={-1}
          className="w-full max-w-7xl flex-1 px-4 pt-5 pb-[calc(5rem+env(safe-area-inset-bottom))] outline-none has-data-[slot=page-action-bar]:pb-[calc(11.5rem+env(safe-area-inset-bottom))] md:px-6 md:pt-7 md:pb-12 md:has-data-[slot=page-action-bar]:pb-12 lg:px-8"
        >
          <TourBar />
          {children}
        </div>
      </SidebarInset>
      <MobileTabBar role={role} current={slug} />
      <CommandMenu role={role} />
      <KardexSheet role={role} />
      <DocumentSheet />
      <GuideSheet />
      <ResetDialog />
    </SidebarProvider>
  );
}
