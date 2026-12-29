"use client";

import Link from "next/link";
import { Warehouse } from "lucide-react";
import { TODAY } from "@/lib/engine";
import { formatDay } from "@/lib/format";
import { useConfig } from "@/lib/config-store";
import { pendingCount, screenHref, screensOf, type Role, type ScreenGroup } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { RoleSwitcher } from "@/components/app/role-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

const GROUPS: ScreenGroup[] = ["Hoy", "Consultas", "Administración"];

/** Barra lateral clara, colapsable a íconos, con el menú del rol. */
export function AppSidebar({ role, current }: { role: Role; current?: string }) {
  const snapshot = useSnapshot();
  const config = useConfig((state) => state.config);
  const permissions = useConfig((state) => state.permissions);
  const screens = screensOf(role, config, permissions);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3 p-3">
        <div className="flex h-8 items-center gap-2 px-1.5 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:justify-center">
          <Warehouse aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
          <span className="truncate font-semibold group-data-[collapsible=icon]:hidden">Inventarios DIART</span>
        </div>
        <RoleSwitcher role={role} />
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label={`Menú de ${role.title}`} className="contents">
          {GROUPS.map((group) => {
            const items = screens.filter((screen) => screen.group === group);
            if (!items.length) return null;
            return (
              <SidebarGroup key={group} className="px-3 py-1.5">
                <SidebarGroupLabel className="text-xs text-muted-foreground">{group}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {items.map((screen) => {
                      const count = pendingCount(role, screen.slug, snapshot);
                      const Icon = screen.icon;
                      const active = screen.slug === current;
                      return (
                        <SidebarMenuItem key={screen.slug}>
                          <SidebarMenuButton
                            asChild
                            isActive={active}
                            tooltip={count ? `${screen.label} · ${count} ${count === 1 ? "pendiente" : "pendientes"}` : screen.label}
                            className="h-9"
                          >
                            <Link href={screenHref(role.key, screen.slug)} aria-current={active ? "page" : undefined}>
                              <Icon aria-hidden strokeWidth={1.75} />
                              <span>{screen.label}</span>
                              {screen.stage2 && <span className="sr-only"> (etapa 2)</span>}
                            </Link>
                          </SidebarMenuButton>
                          {count > 0 && (
                            <SidebarMenuBadge className="top-2 text-label font-normal text-muted-foreground peer-data-active/menu-button:text-sidebar-accent-foreground">
                              {count}
                              <span className="sr-only"> {count === 1 ? "pendiente" : "pendientes"}</span>
                            </SidebarMenuBadge>
                          )}
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })}
        </nav>
      </SidebarContent>
      <SidebarFooter className="p-4 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
        <p className="text-foreground">{formatDay(TODAY, "medium")}</p>
        <p>Datos simulados · fecha de trabajo por confirmar</p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
