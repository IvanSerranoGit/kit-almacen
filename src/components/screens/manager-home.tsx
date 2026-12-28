"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight, CircleCheck, ClipboardList, PackageCheck, Stamp, Stethoscope, TimerOff, TriangleAlert, Truck, CalendarClock } from "lucide-react";
import { listActivity } from "@/lib/activity";
import { useCatalog } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { BRANCHES, ITEMS, SITES, SITE_BY_KEY, TODAY, type SiteKey } from "@/lib/engine";
import { countOf, formatDay, formatNumber, formatPercent, formatPieces } from "@/lib/format";
import { screenHref, storekeeperRole, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { namesOf, piecesOf, usedByFamily } from "@/lib/summary";
import { ActivityFeed } from "@/components/app/activity-feed";
import { BarListChart } from "@/components/app/bar-list-chart";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { PendingList, type PendingItem } from "@/components/app/pending-list";
import { ProcessRail, type ProcessStep } from "@/components/app/process-rail";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge, type StatusKey } from "@/components/app/status-badge";
import { WeeklyUseChart, type WeeklyUseRow } from "@/components/app/weekly-use-chart";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Pendientes de la red", "Lo que falta por resolver hoy en las 8 sedes. Cada botón lleva a la pantalla del perfil que lo resuelve."],
  ["Flujo de surtido", "Del requerimiento registrado a la recepción en la sede. Requerimientos y remisiones terminan en la misma transferencia."],
  ["Indicadores", "Siempre en piezas. El valor económico se consulta aparte, en su reporte."],
  ["Estado por sede", "Piezas y pendientes de cada sede. La fila abre el Inicio de su almacenista."],
];

const siteName = (key: SiteKey) => SITE_BY_KEY[key].shortName;

/** Inicio de Gerencia: lo pendiente de las 8 sedes, en piezas. Es la pantalla que abre la presentación. */
export function ManagerHome({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const catalog = useCatalog();
  const config = useConfig((state) => state.config);
  const href = (slug: string) => screenHref(role.key, slug);

  const data = useMemo(() => {
    const toAuthorize = S.requirements.filter((r) => r.status === "registered");
    const toSupply = S.requirements.filter((r) => r.status === "authorized");
    const remissions = S.issues.filter((i) => i.status === "pending");
    const inTransit = S.transfers.filter((t) => t.status === "transit");
    const differences = S.differences.filter((d) => d.status === "open");
    const adjustments = S.adjustments.filter((a) => a.status === "pending");
    const weekly: WeeklyUseRow[] = C.weekly.map((w) => {
      const row: WeeklyUseRow = { week: formatDay(w.startDay), transfer: 0, remission: 0 };
      for (const s of BRANCHES) (row[SITE_BY_KEY[s.key].flow === "remission" ? "remission" : "transfer"] as number) += w.bySite[s.key];
      return row;
    });
    return {
      toAuthorize,
      toSupply,
      remissions,
      inTransit,
      differences,
      adjustments,
      weekly,
      receptions7: S.receptions.filter((r) => r.day > TODAY - 7).length,
      remissions30: S.issues.filter((i) => i.kind === "remission" && i.day > TODAY - 30).length,
      issues30: S.issues.filter((i) => i.kind === "issue" && i.day > TODAY - 30).length,
      families: usedByFamily(S).sort((x, y) => y.value - x.value),
      activity: listActivity(S, null, 6),
    };
  }, [S, C]);

  const expired = C.expiry.expired;
  const firstRange = C.expiry.ranges[0];
  const lastRange = C.expiry.ranges.at(-1);
  const withinRanges = C.expiry.ranges.reduce((t, r) => t + r.lots.length, 0);
  const sitesOf = (keys: SiteKey[]) => namesOf([...new Set(keys)].map(siteName));

  const pending: PendingItem[] = [
    ...(data.toAuthorize.length
      ? [{ key: "autorizar-req", icon: ClipboardList, title: `${countOf(data.toAuthorize.length, "requerimiento", "requerimientos")} por autorizar`, meta: data.toAuthorize.map((r) => `${r.folio} de ${siteName(r.site)}`).join(" · "), action: { label: "Autorizar", href: href("requerimientos") } }]
      : []),
    ...(data.adjustments.length
      ? [{ key: "autorizar-aj", icon: Stamp, title: `${countOf(data.adjustments.length, "ajuste", "ajustes")} de conteo por autorizar`, meta: data.adjustments.map((a) => `${a.folio} · ${siteName(a.site)} · ${countOf(a.lines.length, "lote", "lotes")}`).join(" · "), action: { label: "Revisar", href: href("autorizar") } }]
      : []),
    ...(data.toSupply.length
      ? [{ key: "surtir", icon: Truck, title: `${countOf(data.toSupply.length, "requerimiento autorizado", "requerimientos autorizados")} por surtir`, meta: `${data.toSupply.map((r) => `${r.folio} de ${siteName(r.site)}`).join(" · ")} · CEDIS`, action: { label: "Ver surtido", href: screenHref("cedis", "surtir") } }]
      : []),
    ...(data.remissions.length
      ? [{ key: "remisiones", icon: Stethoscope, title: `${countOf(data.remissions.length, "remisión pendiente", "remisiones pendientes")} de reposición`, meta: `${data.remissions.map((i) => `${i.folio} · ${formatPieces(piecesOf(i.lines))}`).join(" · ")} · CEDIS`, action: { label: "Ver surtido", href: screenHref("cedis", "surtir") } }]
      : []),
    ...(data.differences.length
      ? [{ key: "diferencias", icon: TriangleAlert, title: `${countOf(data.differences.length, "recepción", "recepciones")} con diferencia por aclarar`, meta: data.differences.map((d) => `${d.transfer} · ${siteName(d.site)} · ${formatPieces(piecesOf(d.lines))}`).join(" · "), action: { label: "Ver recepción", href: screenHref(storekeeperRole(data.differences[0].site).key, "recibir") } }]
      : []),
    ...(expired.length
      ? [{ key: "vencidos", icon: TimerOff, title: `${countOf(expired.length, "lote vencido", "lotes vencidos")} por dar de baja`, meta: `${namesOf([...new Set(expired.map((l) => catalog.itemOf(l.ref).description))])} · ${sitesOf(expired.map((l) => l.site))}`, action: { label: "Ver caducidades", href: href("caducidades") } }]
      : []),
    ...(firstRange?.lots.length
      ? [{ key: "por-vencer", icon: CalendarClock, title: `${countOf(firstRange.lots.length, "lote vence", "lotes vencen")} en ${firstRange.limit} días o menos`, meta: sitesOf(firstRange.lots.map((l) => l.site)), action: { label: "Ver caducidades", href: href("caducidades") } }]
      : []),
  ];

  const toSupplyCount = data.toSupply.length + data.remissions.length;
  const rail: ProcessStep[] = [
    { key: "registro", label: "Registro", icon: ClipboardList, caption: `${data.toAuthorize.length} por autorizar`, pending: data.toAuthorize.length > 0, href: href("requerimientos") },
    { key: "surte", label: "CEDIS surte", shortLabel: "Surte", icon: Truck, caption: `${toSupplyCount} por surtir`, pending: toSupplyCount > 0, href: screenHref("cedis", "surtir") },
    { key: "transito", label: "En tránsito", shortLabel: "Tránsito", icon: Truck, caption: countOf(data.inTransit.length, "transferencia", "transferencias"), pending: data.inTransit.length > 0 },
    { key: "recepcion", label: "Recepción en sede", shortLabel: "Recepción", icon: PackageCheck, caption: `${data.receptions7} en 7 días` },
    { key: "diferencias", label: "Diferencias", icon: TriangleAlert, caption: `${data.differences.length} por aclarar`, pending: data.differences.length > 0 },
  ];

  const change = C.kpi.usedPrevious30 ? C.kpi.used30 / C.kpi.usedPrevious30 - 1 : 0;
  const top = [...BRANCHES].sort((x, y) => C.sites[y.key].used30 - C.sites[x.key].used30)[0];

  /** Pendientes de una sede, como insignias. */
  const siteStatus = (key: SiteKey): { status: StatusKey; label: string }[] => {
    const list: { status: StatusKey; label: string }[] = [];
    const summary = C.sites[key];
    const count = (n: number, status: StatusKey, label: string) => n && list.push({ status, label });
    count(summary.expired, "vencido", countOf(summary.expired, "vencido", "vencidos"));
    count(data.differences.filter((d) => d.site === key).length, "con-diferencia", "Diferencia por aclarar");
    count(summary.expiring, "por-vencer", `${summary.expiring} por vencer`);
    const authorize = data.toAuthorize.filter((r) => r.site === key).length + data.adjustments.filter((a) => a.site === key).length;
    count(authorize, "por-autorizar", `${authorize} por autorizar`);
    count(data.remissions.filter((i) => i.site === key).length, "pendiente", "Remisión pendiente");
    count(data.toSupply.filter((r) => r.site === key).length, "autorizado", "Por surtir");
    const receiving = data.inTransit.filter((t) => t.dest === key).length;
    count(receiving, "en-transito", `${receiving} por recibir`);
    return list.length ? list : [{ status: "al-dia", label: "Al día" }];
  };

  const authorizeCount = data.toAuthorize.length + data.adjustments.length;

  return (
    <>
      <PageHeader
        title="Inicio"
        help={HELP}
        description={`${authorizeCount ? `${authorizeCount} por autorizar` : "Nada por autorizar"} · ${countOf(data.inTransit.length, "transferencia", "transferencias")} en tránsito · ${countOf(expired.length, "lote vencido", "lotes vencidos")}`}
        action={
          <Button asChild size="lg">
            <Link href={href("autorizar")}>Ver por autorizar</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="pendientes" className="flex flex-col gap-3">
          <h2 id="pendientes" className="text-lg font-semibold">
            Pendientes de la red
          </h2>
          {pending.length ? (
            <PendingList label="Pendientes de la red" items={pending} />
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="La red está al corriente" description="No hay nada por autorizar, por surtir ni por aclarar, y ningún lote vencido o por vencer." />
            </div>
          )}
        </section>

        <section aria-labelledby="flujo" className="flex flex-col gap-4">
          <h2 id="flujo" className="text-lg font-semibold">
            Flujo de surtido
          </h2>
          <ProcessRail label="Flujo de surtido de la red" steps={rail} />
          <p className="text-label text-muted-foreground">
            {countOf(data.remissions30, "remisión", "remisiones")} y {countOf(data.issues30, "salida", "salidas")} por procedimiento en 30 días · {formatPieces(C.kpi.inTransit)} en tránsito
          </p>
        </section>

        <section aria-label="Indicadores">
          <KpiRow>
            <KpiStat label="Piezas en la red" value={formatNumber(C.kpi.pieces)} note={`${SITES.length} sedes · ${countOf(ITEMS.length, "referencia", "referencias")}`} />
            <KpiStat
              label="Consumo 30 días"
              value={formatNumber(C.kpi.used30)}
              change={{ direction: change >= 0 ? "up" : "down", text: formatPercent(Math.abs(change)) }}
              note="piezas, contra los 30 días previos"
            />
            <KpiStat label="En tránsito" value={formatNumber(C.kpi.inTransit)} note={`piezas en ${countOf(data.inTransit.length, "transferencia", "transferencias")}`} />
            <KpiStat
              label={lastRange ? `Por caducar en ${lastRange.limit} días` : "Por caducar"}
              value={formatNumber(withinRanges)}
              note={`${withinRanges === 1 ? "lote" : "lotes"} · ${countOf(expired.length, "vencido", "vencidos")}`}
            />
          </KpiRow>
        </section>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-12">
          <section aria-labelledby="semanal" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="semanal" className="text-lg font-semibold">
                {top && C.kpi.used30 ? `${top.shortName} usa el ${formatPercent(C.sites[top.key].used30 / C.kpi.used30)} de las piezas de la red` : "Consumo semanal"}
              </h2>
              <p className="text-label text-muted-foreground">Piezas consumidas por semana, según el flujo de reposición de la sede · 13 semanas</p>
            </div>
            <WeeklyUseChart
              label={`Piezas consumidas por semana en las últimas 13 semanas, por flujo de reposición. En 30 días: ${BRANCHES.map((s) => `${s.shortName} ${formatPieces(C.sites[s.key].used30)}`).join(", ")}`}
              series={[
                { key: "transfer", label: "Sedes con transferencia" },
                { key: "remission", label: "Sedes con remisión" },
              ]}
              rows={data.weekly}
            />
          </section>

          <section aria-labelledby="sedes" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 id="sedes" className="text-lg font-semibold">
                Estado por sede
              </h2>
              <p className="text-label text-muted-foreground">Piezas en existencia y pendientes</p>
            </div>
            <ul aria-label="Estado por sede" className="divide-y overflow-hidden rounded-xl border bg-card">
              {SITES.map((s) => (
                <li key={s.key}>
                  <Link
                    href={screenHref(storekeeperRole(s.key).key, "inicio")}
                    className="flex min-h-11 items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-medium">
                          <span className="sr-only">Entrar a </span>
                          {s.shortName}
                        </span>
                        <span>{formatPieces(C.sites[s.key].pieces)}</span>
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {siteStatus(s.key).map((x) => (
                          <StatusBadge key={x.label} status={x.status} label={x.label} />
                        ))}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
              {BRANCHES.filter((s) => config.sites[s.key].flow === "transfer").length} sedes por transferencia y {BRANCHES.filter((s) => config.sites[s.key].flow === "remission").length} por remisión
              <ProvisionalBadge />
            </p>
          </section>
        </div>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="familias" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="familias" className="text-lg font-semibold">
                {data.families[0] ? `${data.families[0].name}: la familia que más se usa` : "Consumo por familia"}
              </h2>
              <p className="text-label text-muted-foreground">Piezas consumidas por familia en toda la red · 30 días</p>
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
            <ActivityFeed label="Actividad reciente de la red" entries={data.activity} showSite />
          </section>
        </div>
      </div>
    </>
  );
}
