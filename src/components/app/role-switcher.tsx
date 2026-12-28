"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronsUpDown, RotateCcw } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { BRANCHES } from "@/lib/engine";
import { PROFILES, roleOf, rolePendingCount, screenHref, type Profile, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

const THEMES = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
  { value: "system", label: "Como el sistema" },
];

function RoleAvatar({ role, active }: { role: Role; active?: boolean }) {
  return (
    <Avatar className="size-8 rounded-lg after:rounded-lg">
      <AvatarFallback
        className={cn(
          "rounded-lg text-xs font-medium",
          active ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
        )}
      >
        {initials(role.person)}
      </AvatarFallback>
    </Avatar>
  );
}

/** Contador neutro de pendientes de un espacio. */
function Pending({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="ml-auto text-label text-muted-foreground">
      {count}
      <span className="sr-only"> pendientes</span>
    </span>
  );
}

/** Espacios de un perfil: uno solo, o uno por sede. */
const rolesOf = (profile: Profile): Role[] => (profile.bySite ? BRANCHES.map((s) => roleOf(profile.key, s.key)) : [roleOf(profile.key)]);

/** Selector de perfil y sede en la barra lateral (escritorio y tableta). */
export function RoleSwitcher({ role }: { role: Role }) {
  const snapshot = useSnapshot();
  const { theme, setTheme } = useTheme();
  const setResetOpen = useUi((state) => state.setResetOpen);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="border bg-card data-open:bg-sidebar-accent group-data-[collapsible=icon]:border-0"
            >
              <span className="sr-only">Espacio de trabajo:</span>
              <RoleAvatar role={role} active />
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate font-medium text-foreground">{role.title}</span>
                <span className="truncate text-xs text-muted-foreground">{role.person}</span>
              </span>
              <span className="sr-only">. Cambiar de perfil o sede</span>
              <ChevronsUpDown aria-hidden className="ml-auto text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-72">
            <DropdownMenuLabel>Cambiar de perfil</DropdownMenuLabel>
            <DropdownMenuGroup>
              {PROFILES.map((profile) => {
                const current = profile.key === role.profile;
                if (!profile.bySite) {
                  const item = roleOf(profile.key);
                  return (
                    <DropdownMenuItem key={profile.key} asChild className="gap-2.5 py-1.5">
                      <Link href={screenHref(item.key, "inicio")} aria-current={current ? "true" : undefined}>
                        <RoleAvatar role={item} active={current} />
                        <span className="flex min-w-0 flex-col leading-tight">
                          <span className="truncate">{profile.name}</span>
                          <span className="truncate text-xs text-muted-foreground">{profile.summary}</span>
                        </span>
                        {current ? <Check aria-hidden className="ml-auto text-primary" /> : <Pending count={rolePendingCount(item, snapshot)} />}
                      </Link>
                    </DropdownMenuItem>
                  );
                }
                return (
                  <DropdownMenuSub key={profile.key}>
                    <DropdownMenuSubTrigger className="gap-2.5 py-1.5">
                      <RoleAvatar role={current ? role : roleOf(profile.key, role.site ?? "LEO")} active={current} />
                      <span className="flex min-w-0 flex-col leading-tight">
                        <span className="truncate">{profile.name}</span>
                        <span className="truncate text-xs text-muted-foreground">{current ? `${role.name} · elegir otra sede` : "Elegir sede"}</span>
                      </span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="min-w-52">
                      <DropdownMenuLabel>{profile.name}</DropdownMenuLabel>
                      {rolesOf(profile).map((item) => (
                        <DropdownMenuItem key={item.key} asChild>
                          <Link href={screenHref(item.key, "inicio")} aria-current={item.key === role.key ? "true" : undefined}>
                            <span className="flex min-w-0 flex-col leading-tight">
                              <span className="truncate">{item.name}</span>
                              <span className="truncate text-xs text-muted-foreground">{item.person}</span>
                            </span>
                            {item.key === role.key ? <Check aria-hidden className="ml-auto text-primary" /> : <Pending count={rolePendingCount(item, snapshot)} />}
                          </Link>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                );
              })}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Tema</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
              {THEMES.map((option) => (
                <DropdownMenuRadioItem key={option.value} value={option.value}>
                  {option.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setResetOpen(true)}>
              <RotateCcw aria-hidden />
              Restablecer la demo…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Selector de perfil y sede en la barra superior en móvil: abre un panel inferior. */
export function MobileRoleSwitcher({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const snapshot = useSnapshot();
  const { theme, setTheme } = useTheme();
  const setResetOpen = useUi((state) => state.setResetOpen);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="-ml-1.5 flex h-11 min-w-0 items-center gap-2 rounded-lg px-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted"
        >
          <span className="sr-only">Espacio de trabajo:</span>
          <RoleAvatar role={role} active />
          <span className="truncate font-medium">{role.title}</span>
          <span className="sr-only">. Cambiar de perfil o sede</span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-xl pb-[env(safe-area-inset-bottom)]">
        <SheetHeader className="p-4 pb-2">
          <SheetTitle className="text-lg font-semibold">Cambiar de perfil</SheetTitle>
          <SheetDescription className="sr-only">Elige un perfil y su sede, el tema o restablece la demo.</SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto px-2 pb-3">
          <ul className="flex flex-col gap-1">
            {PROFILES.map((profile) => {
              const current = profile.key === role.profile;
              if (!profile.bySite) {
                const item = roleOf(profile.key);
                return (
                  <li key={profile.key}>
                    <Link
                      href={screenHref(item.key, "inicio")}
                      aria-current={current ? "true" : undefined}
                      onClick={() => setOpen(false)}
                      className="flex min-h-13 items-center gap-3 rounded-lg px-2 outline-none focus-visible:bg-accent active:bg-muted"
                    >
                      <RoleAvatar role={item} active={current} />
                      <span className="flex min-w-0 flex-col leading-tight">
                        <span className="truncate">{profile.name}</span>
                        <span className="truncate text-label text-muted-foreground">{profile.summary}</span>
                      </span>
                      {current ? <Check aria-hidden className="ml-auto size-4 text-primary" /> : <Pending count={rolePendingCount(item, snapshot)} />}
                    </Link>
                  </li>
                );
              }
              return (
                <li key={profile.key} className="flex flex-col gap-2 px-2 py-2">
                  <span className="flex flex-col leading-tight">
                    <span className={cn(current && "font-medium")}>{profile.name}</span>
                    <span className="text-label text-muted-foreground">{profile.summary} · elige la sede</span>
                  </span>
                  <ul aria-label={`Sedes de ${profile.name}`} className="grid grid-cols-2 gap-1.5">
                    {rolesOf(profile).map((item) => {
                      const active = item.key === role.key;
                      return (
                        <li key={item.key}>
                          <Link
                            href={screenHref(item.key, "inicio")}
                            aria-current={active ? "true" : undefined}
                            onClick={() => setOpen(false)}
                            className={cn(
                              "flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted",
                              active ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card",
                            )}
                          >
                            <span className="truncate">{item.name}</span>
                            {active ? <Check aria-hidden className="size-4 shrink-0" /> : <Pending count={rolePendingCount(item, snapshot)} />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-col gap-2 border-t px-2 pt-3">
            <fieldset className="flex flex-col gap-2">
              <legend className="text-label text-muted-foreground">Tema</legend>
              <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                {THEMES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={theme === option.value}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      "h-11 rounded-md px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      theme === option.value ? "bg-card font-medium text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {option.value === "system" ? "Sistema" : option.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setResetOpen(true);
              }}
              className="flex min-h-12 items-center gap-3 rounded-lg px-2 text-left outline-none focus-visible:bg-accent active:bg-muted"
            >
              <RotateCcw aria-hidden className="size-4 text-muted-foreground" />
              Restablecer la demo…
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
