"use client";

import Link from "next/link";
import { BLOCKS, screenHref, type Role, type Screen } from "@/lib/navigation";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StageBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";

/** Pantalla que todavía no se construye: dice en qué bloque llega y qué hará. */
export function UpcomingScreen({ role, screen }: { role: Role; screen: Screen }) {
  const block = screen.block ?? 0;
  return (
    <>
      <PageHeader
        title={screen.label}
        description={
          screen.stage2 ? (
            <span className="flex flex-wrap items-center gap-2">
              {role.title} <StageBadge />
            </span>
          ) : (
            role.title
          )
        }
      />
      <div className="rounded-xl border bg-card">
        <EmptyState
          icon={screen.icon}
          title={`Esta pantalla se construye en el bloque ${block}`}
          description={`${BLOCKS[block]}. ${screen.summary ?? ""}`}
          className="[&>div]:max-w-md"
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
