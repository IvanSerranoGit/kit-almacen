"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowLeftRight, ChevronRight, ScanSearch, Truck } from "lucide-react";
import { useCatalog } from "@/lib/catalog-store";
import { FAMILY_BY_KEY, SITE_BY_KEY } from "@/lib/engine";
import { countOf, formatDay, formatNumber, formatPieces, formatRelativeDay } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { hasScreen } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { searchLots, traceLot, type LotMatch, type LotTrace } from "@/lib/trace";
import { replaceQuery, useQuery, withQuery } from "@/lib/use-query";
import { EmptyState } from "@/components/app/empty-state";
import { ExpiryBadge } from "@/components/app/expiry-badge";
import { FilterBar, FilterInput } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { TraceTimeline } from "@/components/app/trace-timeline";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Para qué sirve", "Para atender un retiro de producto del fabricante: saber dónde está cada pieza de un lote y qué pasó con las demás."],
  ["Cómo buscar", "Por número de lote, por referencia o por palabras de la descripción. Incluye lotes que ya se agotaron."],
  ["Dónde está hoy", "Sede y almacén de cada pieza, y lo que va en tránsito, que todavía no es de ninguna sede."],
  ["Historia", "Entrada de proveedor, transferencias, recepciones, remisiones o salidas, y ajustes, con folio, fecha y responsable."],
];

const MATCH_LIMIT = 50;
const rowClass = "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted";

/** Renglón de un lote en los resultados y en las sugerencias. */
function MatchRow({ match, description, range, onPick }: { match: LotMatch; description: string; range: number | null; onPick(): void }) {
  return (
    <button type="button" onClick={onPick} className={rowClass}>
      <span className="sr-only">Rastrear </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">Lote {match.lot}</span>
          <ExpiryBadge short daysLeft={0} range={range} />
        </span>
        <span className="text-pretty text-muted-foreground">
          {match.ref} · {description}
        </span>
        <span className="text-label text-muted-foreground">
          Caduca {formatDay(match.expiry, "medium")} · {match.onHand ? `${formatPieces(match.onHand)} en existencia` : "agotado"}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

/** Dónde está hoy cada pieza del lote. */
function Whereabouts({ trace }: { trace: LotTrace }) {
  const open = trace.differences.filter((d) => d.status === "open");
  if (!trace.locations.length && !trace.inTransit.length && !open.length) {
    return <p className="rounded-lg border bg-card px-4 py-3 text-pretty text-muted-foreground">Ya no queda ninguna pieza de este lote en la red. La historia dice qué pasó con cada una.</p>;
  }
  return (
    <ul aria-label="Dónde está hoy" className="divide-y overflow-hidden rounded-lg border bg-card">
      {trace.locations.map((l) => (
        <li key={l.warehouse} className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium">{SITE_BY_KEY[l.site].name}</span>
            <span className="text-label text-muted-foreground">Almacén {l.warehouse}</span>
          </span>
          <span className="shrink-0 font-medium">{formatPieces(l.qty)}</span>
        </li>
      ))}
      {trace.inTransit.map((t) => (
        <li key={t.transfer} className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="flex min-w-0 items-start gap-2.5">
            <Truck aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                De {SITE_BY_KEY[t.origin].shortName} a {SITE_BY_KEY[t.dest].shortName}
                <StatusBadge status="en-transito" />
              </span>
              <span className="text-label text-muted-foreground">
                {t.transfer} · llega {formatRelativeDay(t.arrivalDay)}
              </span>
            </span>
          </span>
          <span className="shrink-0 font-medium">{formatPieces(t.qty)}</span>
        </li>
      ))}
      {open.map((d) => (
        <li key={d.folio} className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
              Diferencia por aclarar
              <StatusBadge status="con-diferencia" />
            </span>
            <span className="text-label text-muted-foreground">
              {d.folio} · {SITE_BY_KEY[d.site].shortName} recibió de menos en {d.transfer}
            </span>
          </span>
          <span className="shrink-0 font-medium">{formatPieces(d.qty)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Rastreo de lote: dónde está hoy cada pieza y toda su historia. */
export function TraceScreen({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const catalog = useCatalog();
  const params = useQuery();
  const ref = params.get("ref");
  const lot = params.get("lote");

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const trace = useMemo(() => (ref && lot ? traceLot(S, ref, lot) : null), [S, ref, lot]);
  const results = useMemo(() => searchLots(S, deferredQuery, (r) => catalog.itemOf(r).description, MATCH_LIMIT), [S, deferredQuery, catalog]);

  // Rango de aviso de cada lote con existencia, para marcar vencidos y por vencer en los resultados.
  const rangeOf = useMemo(() => {
    const ranges = new Map<string, number | null>();
    for (const l of C.lots) if (l.range !== null) ranges.set(`${l.ref}|${l.lot}`, l.range);
    return (r: string, l: string) => ranges.get(`${r}|${l}`) ?? null;
  }, [C]);

  // Sugerencias para empezar: el lote vencido, lo que vence primero y algo que va en camino.
  const suggestions = useMemo(() => {
    const picks = new Map<string, LotMatch>();
    const add = (r: string, l: string) => {
      const record = S.lots.get(`${r}|${l}`);
      if (record && picks.size < 4) picks.set(`${r}|${l}`, { ref: r, lot: l, expiry: record.expiry, onHand: C.lots.reduce((t, row) => t + (row.ref === r && row.lot === l ? row.qty : 0), 0) });
    };
    for (const row of C.expiry.expired.slice(0, 1)) add(row.ref, row.lot);
    for (const row of (C.expiry.ranges[0]?.lots ?? []).slice(0, 2)) add(row.ref, row.lot);
    const transit = S.transfers.find((t) => t.status === "transit")?.lines[0];
    if (transit) add(transit.ref, transit.lot);
    return [...picks.values()];
  }, [S, C]);

  const pick = (match: { ref: string; lot: string }) => {
    replaceQuery({ ref: match.ref, lote: match.lot });
    window.scrollTo({ top: 0 });
  };
  const back = () => replaceQuery({});

  if (ref && lot) {
    const item = catalog.itemOf(ref);
    const backButton = (
      <Button size="lg" variant="outline" onClick={back} className="mb-4">
        <ArrowLeft aria-hidden data-icon="inline-start" />
        Buscar otro lote
      </Button>
    );
    if (!trace) {
      return (
        <>
          <PageHeader title="Rastreo de lote" help={HELP} description="Dónde está cada pieza de un lote y toda su historia." />
          {backButton}
          <div className="rounded-xl border bg-card">
            <EmptyState icon={ScanSearch} title={`No existe el lote ${lot}`} description={`La referencia ${ref} no tiene un lote con ese número. Revisa el número o búscalo por referencia.`} />
          </div>
        </>
      );
    }
    const t = trace.totals;
    const range = trace.daysLeft < 0 ? 0 : rangeOf(ref, lot);
    const elsewhere = [
      t.writtenOff ? `${formatPieces(t.writtenOff)} dadas de baja` : null,
      t.adjustedOut ? `${formatPieces(t.adjustedOut)} en ajustes de salida` : null,
      t.adjustedIn ? `${formatPieces(t.adjustedIn)} en ajustes de entrada` : null,
      t.lost ? `${formatPieces(t.lost)} perdidas en traslado` : null,
      t.unresolved ? `${formatPieces(t.unresolved)} por aclarar` : null,
    ].filter(Boolean);
    return (
      <>
        <PageHeader title={`Lote ${lot}`} help={HELP} description={`${item.description} · ${ref} · ${FAMILY_BY_KEY[item.family].name}`} />
        {backButton}

        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-4">
          Caduca {formatDay(trace.lot.expiry, "medium")}
          <ExpiryBadge daysLeft={trace.daysLeft} range={range} />
          <span className="text-muted-foreground">· entró el {formatDay(trace.lot.entryDay, "medium")}</span>
        </p>

        <KpiRow aria-label="Resumen del lote" className="mb-6">
          <KpiStat label="Entraron" value={formatNumber(t.entered)} note="carga inicial y compras" />
          <KpiStat label="En existencia" value={formatNumber(t.onHand)} note={t.onHand ? `en ${countOf(trace.locations.length, "sede", "sedes")}` : "ninguna pieza"} />
          <KpiStat label="En tránsito" value={formatNumber(t.inTransit)} note={t.inTransit ? countOf(trace.inTransit.length, "transferencia", "transferencias") : "nada en camino"} />
          <KpiStat label="Usadas" value={formatNumber(t.used)} note="en procedimientos" />
        </KpiRow>
        {elsewhere.length > 0 && <p className="-mt-2 pb-6 text-label text-pretty text-muted-foreground">Además: {elsewhere.join(" · ")}.</p>}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Dónde está hoy</h2>
            <Whereabouts trace={trace} />
            {hasScreen(role, "movimientos") && (
              <Button asChild size="lg" variant="outline" className="self-start">
                <Link href={withQuery(screenHref(role.key, "movimientos"), { buscar: lot })}>
                  <ArrowLeftRight aria-hidden data-icon="inline-start" />
                  Ver en movimientos
                </Link>
              </Button>
            )}
          </section>
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold">Historia</h2>
              <span className="text-label text-muted-foreground">{countOf(trace.history.length, "movimiento", "movimientos")}</span>
            </div>
            <TraceTimeline history={trace.history} className="rounded-lg border bg-card px-4 pt-4" />
          </section>
        </div>
      </>
    );
  }

  const searching = deferredQuery.trim().length > 0;
  const shown = searching ? results.matches : suggestions;
  return (
    <>
      <PageHeader title="Rastreo de lote" help={HELP} description="Busca un lote o una referencia para ver dónde está cada pieza y toda su historia." />

      <FilterBar label="Buscar un lote">
        <FilterInput label="Lote o referencia" type="search" placeholder="Número de lote, referencia o descripción…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-96" className="h-11 md:h-9" />
      </FilterBar>

      <p aria-live="polite" className="pb-3 text-label text-muted-foreground">
        {searching
          ? results.total > results.matches.length
            ? `${formatNumber(results.total)} lotes; se muestran los primeros ${formatNumber(results.matches.length)}. Escribe más para afinar.`
            : countOf(results.total, "lote", "lotes")
          : "Para empezar, prueba con uno de estos lotes:"}
      </p>

      {shown.length ? (
        <ul aria-label={searching ? "Lotes encontrados" : "Lotes sugeridos"} className="divide-y overflow-hidden rounded-xl border bg-card">
          {shown.map((match) => (
            <li key={`${match.ref}|${match.lot}`}>
              <MatchRow match={match} description={catalog.itemOf(match.ref).description} range={rangeOf(match.ref, match.lot)} onPick={() => pick(match)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={ScanSearch} title="Ningún lote coincide" description="Revisa el número de lote o busca por la referencia del artículo." action={<Button size="lg" variant="outline" onClick={() => setQuery("")}>Borrar la búsqueda</Button>} />
        </div>
      )}
    </>
  );
}
