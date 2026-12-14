import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface PendingItem {
  key: string;
  icon: LucideIcon;
  /** Qué hay que hacer: "Envío EN-00110 por recibir". */
  title: string;
  /** Contexto en una línea: "8 renglones · salió hoy 11:54". */
  meta?: string;
  action: { label: string; href: string };
}

/** Bandeja de pendientes: una sola superficie con separadores, cada pendiente con su botón. */
export function PendingList({ label, items }: { label: string; items: PendingItem[] }) {
  return (
    <ul data-slot="pending-list" aria-label={label} className="divide-y overflow-hidden rounded-xl border bg-card">
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <li key={item.key} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:gap-4 md:px-5 md:py-3.5">
            <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground md:mt-0" strokeWidth={1.75} />
              <div className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-baseline lg:justify-between lg:gap-6">
                <span className="font-medium">{item.title}</span>
                {item.meta && <span className="truncate text-label text-muted-foreground">{item.meta}</span>}
              </div>
            </div>
            {/* El primer pendiente lleva el botón primario; los demás, secundario. */}
            <Button asChild size="lg" variant={index === 0 ? "default" : "secondary"} className="md:min-w-32">
              <Link href={item.action.href}>{item.action.label}</Link>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
