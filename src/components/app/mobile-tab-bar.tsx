"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp, Ellipsis } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfig } from "@/lib/config-store";
import { pendingCount, screenHref, screensOf, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

function CountDot({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="absolute -top-1.5 left-1/2 ml-1.5 grid h-4 min-w-4 place-items-center rounded-4xl bg-primary px-1 text-badge font-medium text-primary-foreground">
      {count}
      <span className="sr-only"> pendientes</span>
    </span>
  );
}

const tabClass =
  "relative flex h-14 min-w-0 flex-col items-center justify-center gap-1 text-xs outline-none focus-visible:bg-accent active:bg-muted";

/** Barra inferior en móvil: las 4 tareas principales del rol y "Más" para el resto. */
export function MobileTabBar({ role, current }: { role: Role; current?: string }) {
  const [open, setOpen] = useState(false);
  const snapshot = useSnapshot();
  const setGuideOpen = useUi((state) => state.setGuideOpen);
  const config = useConfig((state) => state.config);
  const permissions = useConfig((state) => state.permissions);
  const screens = screensOf(role, config, permissions);
  const tabs = screens.filter((screen) => screen.tab);
  const more = screens.filter((screen) => !screen.tab);
  const moreActive = more.some((screen) => screen.slug === current);
  const morePending = more.reduce((total, screen) => total + pendingCount(role, screen.slug, snapshot), 0);

  return (
    <nav
      aria-label={`Menú de ${role.title}`}
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid auto-cols-fr grid-flow-col">
        {tabs.map((screen) => {
          const Icon = screen.icon;
          const active = screen.slug === current;
          return (
            <li key={screen.slug} className="min-w-0">
              <Link
                href={screenHref(role.key, screen.slug)}
                aria-current={active ? "page" : undefined}
                className={cn(tabClass, active ? "font-medium text-primary" : "text-muted-foreground")}
              >
                <span className="relative">
                  <Icon aria-hidden className="size-5" strokeWidth={active ? 2 : 1.75} />
                  <CountDot count={pendingCount(role, screen.slug, snapshot)} />
                </span>
                <span className="max-w-full truncate px-0.5">{screen.shortLabel}</span>
              </Link>
            </li>
          );
        })}
        <li className="min-w-0">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button type="button" className={cn(tabClass, "w-full", moreActive ? "font-medium text-primary" : "text-muted-foreground")}>
                <span className="relative">
                  <Ellipsis aria-hidden className="size-5" strokeWidth={1.75} />
                  {morePending > 0 && (
                    <span className="absolute -top-0.5 -right-1.5 size-2 rounded-4xl bg-primary">
                      <span className="sr-only">Hay pendientes</span>
                    </span>
                  )}
                </span>
                <span>Más</span>
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="gap-0 rounded-t-xl pb-[env(safe-area-inset-bottom)]">
              <SheetHeader className="p-4 pb-2">
                <SheetTitle className="text-lg font-semibold">Más de {role.name}</SheetTitle>
                <SheetDescription className="sr-only">Otras pantallas de este espacio y la guía.</SheetDescription>
              </SheetHeader>
              <ul className="max-h-[70dvh] overflow-y-auto px-2 pb-3">
                {more.map((screen) => {
                  const Icon = screen.icon;
                  const count = pendingCount(role, screen.slug, snapshot);
                  const active = screen.slug === current;
                  return (
                    <li key={screen.slug}>
                      <Link
                        href={screenHref(role.key, screen.slug)}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex min-h-12 items-center gap-3 rounded-lg px-3 outline-none focus-visible:bg-accent active:bg-muted",
                          active && "bg-primary-soft font-medium text-primary",
                        )}
                      >
                        <Icon aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.75} />
                        {screen.label}
                        {count > 0 && (
                          <span className="ml-auto text-label text-muted-foreground">
                            {count}
                            <span className="sr-only"> pendientes</span>
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setGuideOpen(true);
                    }}
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left outline-none focus-visible:bg-accent active:bg-muted"
                  >
                    <CircleHelp aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.75} />
                    Guía de la demo
                  </button>
                </li>
              </ul>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
