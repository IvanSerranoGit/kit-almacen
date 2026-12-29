"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CalendarClock, CircleCheck, ClipboardList, PackageCheck, Stamp, Stethoscope, TimerOff, TriangleAlert } from "lucide-react";
import { listActivity } from "@/lib/activity";
import { useCatalog } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { SITE_BY_KEY, type ConnectivityKey, type RequirementStatus } from "@/lib/engine";
import { countOf, formatDayTime, formatNumber, formatPieces, formatRelativeDay } from "@/lib/format";
import { findScreen, screenHref, type Role } from "@/lib/navigation";
import { can } from "@/lib/permissions";
import { useSnapshot } from "@/lib/store";
import { piecesOf, proceduresOf, usedByFamily } from "@/lib/summary";
import { ActivityFeed } from "@/components/app/activity-feed";
import { BarListChart } from "@/components/app/bar-list-chart";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { PendingList, type PendingItem } from "@/components/app/pending-list";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Pendientes", "Lo que la sede tiene que resolver hoy: recibir transferencias, dar seguimiento a requerimientos y remisiones, y atender caducidades."],
  ["Indicadores", "Siempre en piezas: existencia, consumo de 30 días y lo que viene en camino."],
  ["Datos de la sede", "Flujo de reposición, conectividad y corte son provisionales; Gerencia los cambia en Sedes."],
];

export const CONNECTIVITY_LABEL: Record<ConnectivityKey, string> = { fixed: "Internet fijo", cellular: "Datos celulares", offline: "Sin internet" };
const OPEN: RequirementStatus[] = ["registered", "authorized", "transit", "received"];
const REQUIREMENT_STEP: Partial<Record<RequirementStatus, string>> = { registered: "por autorizar", authorized: "autorizado, por surtir", transit: "en tránsito", received: "recibido con diferencia" };

/** Inicio de la sede, para su almacenista y para el administrativo del servicio. */
export function SiteHome({ role }: { role: Role }) {
  const site = role.site!;
  const { S, C } = useSnapshot();
  const catalog = useCatalog();
  const config = useConfig((state) => state.config);
  const settings = config.sites[site];
  const info = SITE_BY_KEY[site];
  const remission = settings.flow === "remission";
  const href = (slug: string) => screenHref(role.key, slug);
  const issueScreen = findScreen(role, "salidas", config)!;

  const data = useMemo(
    () => ({
      toReceive: S.transfers.filter((t) => t.status === "transit" && t.dest === site),
      differences: S.differences.filter((d) => d.status === "open" && d.site === site),
      requirements: S.requirements.filter((r) => r.site === site && OPEN.includes(r.status)),
      remissions: S.issues.filter((i) => i.site === site && (i.status === "pending" || i.status === "transit")),
      adjustments: S.adjustments.filter((a) => a.site === site && a.status === "pending"),
      families: usedByFamily(S, site).sort((x, y) => y.value - x.value),
      procedures: proceduresOf(S, site),
      activity: listActivity(S, site, 6),
    }),
    [S, site],
  );

  const summary = C.sites[site];
  const expired = C.expiry.expired.filter((l) => l.site === site);
  const firstRange = C.expiry.ranges[0];
  const expiring = firstRange?.lots.filter((l) => l.site === site) ?? [];
  const permissions = useConfig((state) => state.permissions);
  const canReceive = can(role.profile, "receive", permissions);
  const arriving = data.toReceive.reduce((t, x) => t + piecesOf(x.lines), 0);

  const pending: PendingItem[] = [
    ...(canReceive
      ? data.toReceive.map((t) => ({
          key: t.folio,
          icon: PackageCheck,
          title: `Transferencia ${t.folio} por recibir`,
          meta: `${countOf(t.lines.length, "lote", "lotes")} · ${formatPieces(piecesOf(t.lines))} · salió ${formatDayTime(t.day, t.minute)} de ${SITE_BY_KEY[t.origin].shortName}`,
          action: { label: "Recibir", href: href("recibir") },
        }))
      : []),
    ...(canReceive
      ? data.differences.map((d) => ({
          key: d.folio,
          icon: TriangleAlert,
          title: `Diferencia por aclarar con CEDIS`,
          meta: `${d.transfer} · ${formatPieces(piecesOf(d.lines))} · recibida ${formatRelativeDay(d.day)}`,
          action: { label: "Ver recepción", href: href("recibir") },
        }))
      : []),
    ...data.remissions.map((i) => ({
      key: i.folio,
      icon: Stethoscope,
      title: i.status === "pending" ? `Remisión ${i.folio} pendiente de reposición` : `Remisión ${i.folio} con reposición en tránsito`,
      meta: `${formatPieces(piecesOf(i.lines))} · procedimiento ${i.procedure}${i.transfer ? ` · ${i.transfer}` : ""}`,
      action: { label: "Ver remisiones", href: href("salidas") },
    })),
    ...data.requirements.map((r) => ({
      key: r.folio,
      icon: ClipboardList,
      title: `Requerimiento ${r.folio} ${REQUIREMENT_STEP[r.status]}`,
      meta: `${countOf(r.lines.length, "renglón", "renglones")} · ${formatPieces(piecesOf(r.lines))} · registrado ${formatRelativeDay(r.day)}`,
      action: { label: "Ver requerimiento", href: href("requerimientos") },
    })),
    ...(can(role.profile, "count", permissions)
      ? data.adjustments.map((a) => ({
          key: a.folio,
          icon: Stamp,
          title: `Ajuste ${a.folio} en espera de autorización`,
          meta: `${countOf(a.lines.length, "lote", "lotes")} · conteo ${a.source} · lo autoriza Gerencia`,
          action: { label: "Ver conteo", href: href("conteo") },
        }))
      : []),
    ...(expired.length
      ? [{ key: "vencidos", icon: TimerOff, title: `${countOf(expired.length, "lote vencido", "lotes vencidos")} por dar de baja`, meta: expired.map((l) => `${catalog.itemOf(l.ref).description} · lote ${l.lot}`).join(" · "), action: { label: "Ver caducidades", href: href("caducidades") } }]
      : []),
    ...(expiring.length
      ? [{ key: "por-vencer", icon: CalendarClock, title: `${countOf(expiring.length, "lote vence", "lotes vencen")} en ${firstRange.limit} días o menos`, meta: expiring.map((l) => catalog.itemOf(l.ref).description).join(" · "), action: { label: "Ver caducidades", href: href("caducidades") } }]
      : []),
  ];

  const facts: [term: string, value: string][] = [
    ["Reposición", remission ? "Remisión por procedimiento, más transferencia" : "Transferencia desde CEDIS"],
    ["Conectividad", CONNECTIVITY_LABEL[settings.connectivity]],
    ["Corte del servicio", `Día ${settings.cutoffDay} de cada mes`],
    ["Almacén", info.warehouses.map((w) => w.name).join(", ")],
  ];

  return (
    <>
      <PageHeader
        title="Inicio"
        help={HELP}
        description={`${canReceive && data.toReceive.length ? `${countOf(data.toReceive.length, "transferencia", "transferencias")} por recibir` : `${formatPieces(summary.pieces)} en existencia`} · ${countOf(data.procedures, "procedimiento", "procedimientos")} en 30 días`}
        action={
          <Button asChild size="lg">
            {canReceive && data.toReceive.length ? <Link href={href("recibir")}>Recibir transferencia</Link> : <Link href={href("salidas")}>{remission ? "Registrar remisión" : "Registrar salida"}</Link>}
          </Button>
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="pendientes" className="flex flex-col gap-3">
          <h2 id="pendientes" className="text-lg font-semibold">
            Pendientes de {info.shortName}
          </h2>
          {pending.length ? (
            <PendingList label={`Pendientes de ${info.shortName}`} items={pending} />
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState
                icon={CircleCheck}
                title={`${info.shortName} está al corriente`}
                description={`No hay transferencias por recibir, documentos en curso ni lotes vencidos o por vencer. Lo siguiente es registrar ${remission ? "la remisión" : "la salida"} del próximo procedimiento.`}
              />
            </div>
          )}
        </section>

        <section aria-label="Indicadores">
          <KpiRow>
            <KpiStat label="Piezas en la sede" value={formatNumber(summary.pieces)} note={`${countOf(summary.refs, "referencia", "referencias")} · ${countOf(summary.lots, "lote", "lotes")}`} />
            <KpiStat label="Consumo 30 días" value={formatNumber(summary.used30)} note={`piezas en ${countOf(data.procedures, "procedimiento", "procedimientos")}`} />
            <KpiStat label="Por recibir" value={formatNumber(arriving)} note={`piezas en ${countOf(data.toReceive.length, "transferencia", "transferencias")}`} />
            <KpiStat label="Vencidos y por vencer" value={formatNumber(expired.length + expiring.length)} note={firstRange ? `lotes · aviso a ${firstRange.limit} días` : "lotes"} />
          </KpiRow>
        </section>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="familias" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="familias" className="text-lg font-semibold">
                {data.families[0] ? `${data.families[0].name}: lo que más usa ${info.shortName}` : "Consumo por familia"}
              </h2>
              <p className="text-label text-muted-foreground">
                Piezas en {issueScreen.label === "Salidas" ? "salidas" : "remisiones"} por procedimiento · 30 días
              </p>
            </div>
            {data.families.length ? (
              <BarListChart label={`Piezas consumidas por familia en 30 días: ${data.families.map((r) => `${r.name} ${formatNumber(r.value)}`).join(", ")}`} measure="Piezas" rows={data.families} format={formatNumber} />
            ) : (
              <p className="text-muted-foreground">Sin consumo en 30 días.</p>
            )}
          </section>

          <section aria-labelledby="actividad" className="flex min-w-0 flex-col gap-4">
            <h2 id="actividad" className="text-lg font-semibold">
              Actividad reciente
            </h2>
            <ActivityFeed label={`Actividad reciente de ${info.shortName}`} entries={data.activity} />
          </section>
        </div>

        <section aria-labelledby="datos" className="flex flex-col gap-3">
          <h2 id="datos" className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            Datos de la sede <ProvisionalBadge />
          </h2>
          <dl className="grid gap-x-6 gap-y-3 border-y py-4 sm:grid-cols-2 lg:grid-cols-4">
            {facts.map(([term, value]) => (
              <div key={term} className="flex flex-col gap-0.5">
                <dt className="text-label text-muted-foreground">{term}</dt>
                <dd className="text-pretty">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
