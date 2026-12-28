"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarCheck, ChevronRight } from "lucide-react";
import { useCatalog } from "@/lib/catalog-store";
import { SITE_BY_KEY, type LotRow } from "@/lib/engine";
import { countOf, formatDay, formatNumber, formatPieces, plural } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { FAMILY_OPTIONS, SITE_OPTIONS, hasScreen, scopeName, seesNetwork, siteOf, type FamilyFilter, type SiteFilter } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { withQuery } from "@/lib/use-query";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/app/empty-state";
import { ExpiryBadge } from "@/components/app/expiry-badge";
import { FilterBar, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge } from "@/components/app/status-badge";
import { VirtualList } from "@/components/app/virtual-list";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Rangos de aviso", "Vencido y los días de aviso que define Configuración. DIART todavía no los confirma."],
  ["Lote vencido", "No se puede surtir ni usar. Solo sale del inventario por una baja que autoriza Gerencia."],
  ["Qué hacer", "Usa primero lo que vence antes: al surtir y al registrar consumo se sugiere ese lote."],
];

/** Rango elegido: todos los avisos, vencidos ("0") o el límite en días de un rango. */
type RangeFilter = "all" | `${number}`;

const piecesOf = (lots: LotRow[]) => lots.reduce((t, l) => t + l.qty, 0);
// En tableta, referencia, descripción y lote comparten celda; las columnas completas llegan a partir de 1024 px.
const GRID = "md:grid md:grid-cols-[9.5rem_minmax(0,1fr)_7rem_4rem_1rem] md:items-center md:gap-4 lg:grid-cols-[10rem_11rem_minmax(0,1fr)_6rem_8rem_7rem_5rem_1rem]";

/** Lotes vencidos y por vencer, según los rangos de aviso configurados. */
export function ExpiryScreen({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const catalog = useCatalog();
  const network = seesNetwork(role);

  const [siteFilter, setSiteFilter] = useState<SiteFilter>("all");
  const [family, setFamily] = useState<FamilyFilter>("all");
  const [range, setRange] = useState<RangeFilter>("all");
  const site = siteOf(role, siteFilter);

  const inScope = useMemo(() => {
    const keep = (l: LotRow) => (!site || l.site === site) && (family === "all" || catalog.itemOf(l.ref).family === family);
    return { expired: C.expiry.expired.filter(keep), ranges: C.expiry.ranges.map((r) => ({ limit: r.limit, lots: r.lots.filter(keep) })) };
  }, [C, site, family, catalog]);

  // Si el rango elegido ya no existe (cambió la configuración), se muestran todos.
  const active: RangeFilter = range === "all" || range === "0" || inScope.ranges.some((r) => String(r.limit) === range) ? range : "all";
  const rows = useMemo(
    () => (active === "all" ? [...inScope.expired, ...inScope.ranges.flatMap((r) => r.lots)] : active === "0" ? inScope.expired : (inScope.ranges.find((r) => String(r.limit) === active)?.lots ?? [])),
    [inScope, active],
  );

  // Lotes con una baja ya solicitada, por autorizar.
  const pendingWriteOff = useMemo(() => {
    const keys = new Set<string>();
    for (const a of S.adjustments) if (a.kind === "writeoff" && a.status === "pending") for (const l of a.lines) keys.add(`${a.site}|${l.ref}|${l.lot}`);
    return keys;
  }, [S]);

  const rangeLabel = (index: number): string => {
    const limit = inScope.ranges[index].limit;
    return index === 0 ? `${limit} días o menos` : `${inScope.ranges[index - 1].limit + 1} a ${limit} días`;
  };
  const first = inScope.ranges[0];
  const canTrace = hasScreen(role, "rastreo");
  const expired = inScope.expired.length;

  const summary = [
    expired ? `${countOf(expired, "lote vencido", "lotes vencidos")}` : null,
    first ? `${formatNumber(first.lots.length)} ${plural(first.lots.length, "vence", "vencen")} en ${first.limit} días o menos` : null,
  ]
    .filter(Boolean)
    .join(" y ");

  return (
    <>
      <PageHeader title="Caducidades" help={HELP} description={`${summary || "Sin lotes vencidos ni por vencer"}, en ${scopeName(site)}.`} />

      <KpiRow aria-label="Lotes por rango de aviso" className="mb-6">
        <KpiStat label="Vencidos" value={formatNumber(expired)} note={expired ? `${formatPieces(piecesOf(inScope.expired))} por dar de baja` : "ningún lote"} />
        {inScope.ranges.map((r, index) => (
          <KpiStat key={r.limit} label={`Vencen en ${rangeLabel(index)}`} value={formatNumber(r.lots.length)} note={r.lots.length ? formatPieces(piecesOf(r.lots)) : "ningún lote"} />
        ))}
      </KpiRow>

      <FilterBar label="Filtros de caducidades">
        {network && <FilterSelect label="Sede" value={siteFilter} onChange={setSiteFilter} options={SITE_OPTIONS} className="col-span-2 md:w-48" />}
        <FilterSelect label="Familia" value={family} onChange={setFamily} options={FAMILY_OPTIONS} className="md:w-48" />
        <FilterSelect
          label="Rango"
          value={active}
          onChange={setRange}
          className="md:w-52"
          options={[
            { value: "all", label: "Todos los avisos" },
            { value: "0", label: "Vencidos" },
            ...inScope.ranges.map((r, index) => ({ value: String(r.limit) as RangeFilter, label: `Vencen en ${rangeLabel(index)}` })),
          ]}
        />
      </FilterBar>

      <p aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-3 text-label text-muted-foreground">
        {countOf(rows.length, "lote", "lotes")} · {formatPieces(piecesOf(rows))}
        <ProvisionalBadge label="Rangos por confirmar" />
        {hasScreen(role, "configuracion") && (
          <Link href={screenHref(role.key, "configuracion")} className="inline-flex min-h-11 items-center rounded-md font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-0">
            Cambiar rangos
          </Link>
        )}
      </p>

      {rows.length ? (
        <VirtualList
          rows={rows}
          label="Lotes vencidos y por vencer"
          getKey={(row) => `${row.warehouse}|${row.ref}|${row.lot}`}
          estimate={92}
          header={
            <div aria-hidden className={cn("hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground", GRID)}>
              <span>Estado</span>
              <span>Referencia</span>
              <span className="hidden lg:block">Descripción</span>
              <span className="hidden lg:block">Lote</span>
              <span className="hidden lg:block">Sede</span>
              <span>Caduca</span>
              <span className="text-right">Piezas</span>
              <span />
            </div>
          }
        >
          {(row) => {
            const item = catalog.itemOf(row.ref);
            const writeOff = pendingWriteOff.has(`${row.site}|${row.ref}|${row.lot}`);
            const content = (
              <>
                <span className="flex min-w-0 flex-1 flex-col gap-1 md:contents">
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 md:contents">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <ExpiryBadge daysLeft={row.daysLeft} range={row.range} />
                      {writeOff && <StatusBadge status="por-autorizar" label="Baja por autorizar" />}
                    </span>
                    <span className="shrink-0 font-medium md:hidden">{formatPieces(row.qty)}</span>
                  </span>
                  <span className="flex min-w-0 flex-col gap-1 md:gap-0.5 lg:contents">
                    <span className="truncate font-medium">{row.ref}</span>
                    <span className="text-pretty text-muted-foreground md:truncate lg:text-foreground">{item.description}</span>
                    <span className="text-label text-muted-foreground lg:hidden">
                      Lote {row.lot}
                      <span className="md:hidden"> · caduca {formatDay(row.expiry, "medium")}</span>
                      {network ? ` · ${SITE_BY_KEY[row.site].shortName}` : ""}
                    </span>
                  </span>
                  <span className="hidden truncate lg:block">{row.lot}</span>
                  <span className="hidden truncate lg:block">{SITE_BY_KEY[row.site].shortName}</span>
                  <span className="hidden md:block">{formatDay(row.expiry, "medium")}</span>
                  <span className="hidden text-right md:block">{formatNumber(row.qty)}</span>
                </span>
                {canTrace ? <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" /> : <span aria-hidden className="hidden md:block" />}
              </>
            );
            return canTrace ? (
              <Link
                href={withQuery(screenHref(role.key, "rastreo"), { ref: row.ref, lote: row.lot })}
                className={cn("flex min-h-14 w-full items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted md:py-2.5", GRID)}
              >
                <span className="sr-only">Rastrear </span>
                {content}
              </Link>
            ) : (
              <div className={cn("flex min-h-14 w-full items-center gap-3 px-4 py-3 md:py-2.5", GRID)}>{content}</div>
            );
          }}
        </VirtualList>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={CalendarCheck}
            title="Nada vencido ni por vencer"
            description={active === "all" && family === "all" ? `Ningún lote de ${scopeName(site)} cae en los rangos de aviso.` : "Ningún lote cae en ese rango con los filtros elegidos."}
            action={
              active !== "all" || family !== "all" ? (
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    setRange("all");
                    setFamily("all");
                  }}
                >
                  Quitar filtros
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {expired > 0 && (
        <p className="pt-3 text-label text-pretty text-muted-foreground">
          Un lote vencido no se puede surtir ni usar. Sale del inventario solo con una baja autorizada por Gerencia; la solicitud de baja llega con el bloque de inventarios y ajustes.
        </p>
      )}
    </>
  );
}
