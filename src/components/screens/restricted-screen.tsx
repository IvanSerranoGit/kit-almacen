"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { screenHref, type Role, type Screen } from "@/lib/navigation";
import { PERMISSION_BY_KEY, SCREEN_PERMISSION } from "@/lib/permissions";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";

/** La matriz de permisos ya no deja a este perfil usar la pantalla: lo dice y manda al inicio. */
export function RestrictedScreen({ role, screen }: { role: Role; screen: Screen }) {
  const action = PERMISSION_BY_KEY[SCREEN_PERMISSION[screen.slug]]?.action.toLowerCase() ?? screen.label.toLowerCase();
  return (
    <>
      <PageHeader
        title={screen.label}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {role.title} <ProvisionalBadge label="Permisos por confirmar" />
          </span>
        }
      />
      <div className="rounded-xl border bg-card">
        <EmptyState
          icon={Lock}
          title="Tu perfil no tiene este permiso"
          description={`La matriz de permisos no deja a ${role.personRole.toLowerCase()} ${action}. Gerencia de almacén la cambia en Configuración.`}
          action={
            <Button asChild size="lg" variant="outline">
              <Link href={screenHref(role.key, "inicio")}>Ir al inicio</Link>
            </Button>
          }
        />
      </div>
    </>
  );
}
