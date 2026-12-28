"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Boxes, ChevronRight } from "lucide-react";
import { useCatalog } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { FAMILY_BY_KEY, SITE_BY_KEY, type LotRow } from "@/lib/engine";
import { countOf, formatDay, formatMoney, formatNumber, formatPieces } from "@/lib/format";
import { normalizeText } from "@/lib/import/parse";
import { screenHref, type Role } from "@/lib/navigation";
import { FAMILY_OPTIONS, SITE_OPTIONS, hasScreen, scopeName, seesNetwork, siteOf, type FamilyFilter, type SiteFilter } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { withQuery } from "@/lib/use-query";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/app/empty-state";
import { ExpiryBadge } from "@/components/app/expiry-badge";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { LotsBySite } from "@/components/app/lots-by-site";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { ValueSwitch } from "@/components/app/value-switch";
import { VirtualList } from "@/components/app/virtual-list";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const HELP: HelpItem[] = [
  ["Por lote", "La existencia se lleva por sede, almacén, referencia, lote y caducidad. Cada referencia abre sus lotes."],
  ["Piezas primero", "Todo se cuenta en piezas. El valor aparece solo si enciendes «Mostrar valor»."],
  ["En tránsito", "Lo que va en camino no suma a ninguna sede hasta que se recibe."],
  ["Valor", "Se calcula con el método de valuación de Configuración, que DIART todavía no confirma."],
];

type View = "ref" | "lot";

interface RefRow {
  ref: string;
  pieces: number;
  lots: number;
  sites: number;
  /** El lote que caduca primero. */
  next: LotRow;
}

const VALUATION_LABEL = { average: "costo promedio", last: "último costo" } as const;
const rowClass = "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted";

/** Existencias por referencia o por lote, en piezas; el valor es una segunda capa. */
export function StockScreen({ role }: { role: Role }) {
  const { C } = useSnapshot();
  const catalog = useCatalog();
  const valuation = useConfig((state) => state.config.valuation);
  const showValue = useUi((state) => state.showValue);
  const network = seesNetwork(role);

  const [query, setQuery] = useState("");
  const [siteFilter, setSiteFilter] = useState<SiteFilter>("all");
  const [family, setFamily] = useState<FamilyFilter>("all");
  const [view, setView] = useState<View>("ref");
  const [open, setOpen] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);
  const site = siteOf(role, siteFilter);

  // Lotes del alcance (la sede del espacio o la del filtro), antes de buscar.
  const scoped = useMemo(() => C.lots.filter((l) => !site || l.site === site), [C, site]);
  const lots = useMemo(() => {
    const words = normalizeText(deferredQuery).split(" ").filter(Boolean);
    return scoped.filter((l) => {
      const item = catalog.itemOf(l.ref);
      if (family !== "all" && item.family !== family) return false;
      if (!words.length) return true;
      const text = normalizeText(`${l.ref} ${item.description} ${l.lot}`);
      return words.every((w) => text.includes(w));
    });
  }, [scoped, deferredQuery, family, catalog]);

  const refs = useMemo(() => {
    const byRef = new Map<string, RefRow & { siteSet: Set<string> }>();
    for (const l of lots) {
      const row = byRef.get(l.ref);
      if (!row) byRef.set(l.ref, { ref: l.ref, pieces: l.qty, lots: 1, sites: 1, next: l, siteSet: new Set([l.site]) });
      else {
        row.pieces += l.qty;
        row.lots++;
        row.siteSet.add(l.site);
        row.sites = row.siteSet.size;
        if (l.expiry < row.next.expiry) row.next = l;
      }
    }
    return [...byRef.values()].sort((a, b) => (a.ref < b.ref ? -1 : 1));
  }, [lots]);

  const pieces = lots.reduce((t, l) => t + l.qty, 0);
  const value = showValue ? lots.reduce((t, l) => t + l.qty * C.unitCost(l.ref), 0) : 0;
  const filtered = lots.length !== scoped.length;

  const openItem = open ? catalog.itemOf(open) : null;
  const openLots = useMemo(() => (open ? scoped.filter((l) => l.ref === open) : []), [scoped, open]);
  const traceHref = hasScreen(role, "rastreo") ? (lot: LotRow) => withQuery(screenHref(role.key, "rastreo"), { ref: lot.ref, lote: lot.lot }) : undefined;

  // En tableta, referencia y descripción comparten celda; las columnas completas llegan a partir de 1024 px.
  const refGrid = cn(
    "md:grid md:items-center md:gap-4",
    showValue ? "md:grid-cols-[minmax(0,1fr)_10rem_4.5rem_7rem_1rem] lg:grid-cols-[11rem_minmax(0,1fr)_8rem_4rem_10rem_5rem_7.5rem_1rem]" : "md:grid-cols-[minmax(0,1fr)_10rem_4.5rem_1rem] lg:grid-cols-[11rem_minmax(0,1fr)_9rem_4rem_10rem_6rem_1rem]",
  );
  const lotGrid = cn(
    "md:grid md:items-center md:gap-4",
    showValue ? "md:grid-cols-[minmax(0,1fr)_10rem_4.5rem_7rem_1rem] lg:grid-cols-[11rem_minmax(0,1fr)_6rem_10rem_8rem_5rem_7.5rem_1rem]" : "md:grid-cols-[minmax(0,1fr)_10rem_4.5rem_1rem] lg:grid-cols-[11rem_minmax(0,1fr)_6rem_10rem_9rem_6rem_1rem]",
  );
  const headClass = "hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground";
  const valueHead = showValue && <span className="text-right">Valor</span>;

  return (
    <>
      <PageHeader
        title="Existencias"
        help={HELP}
        description={`${formatPieces(scoped.reduce((t, l) => t + l.qty, 0))} en ${countOf(new Set(scoped.map((l) => l.ref)).size, "referencia", "referencias")} y ${countOf(scoped.length, "lote", "lotes")}, en ${scopeName(site)}.`}
      />

      <FilterBar label="Filtros de existencias">
        <FilterInput label="Buscar" type="search" placeholder="Referencia, descripción o lote…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-72" className="h-11 md:h-9" />
        {network && <FilterSelect label="Sede" value={siteFilter} onChange={setSiteFilter} options={SITE_OPTIONS} className="col-span-2 md:w-48" />}
        <FilterSelect label="Familia" value={family} onChange={setFamily} options={FAMILY_OPTIONS} className={network ? "md:w-48" : "md:w-48"} />
        <FilterSelect
          label="Ver por"
          value={view}
          onChange={setView}
          options={[
            { value: "ref", label: "Referencia" },
            { value: "lot", label: "Lote" },
          ]}
          className="md:w-40"
        />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-3">
        <p aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted-foreground">
          <span>
            {filtered ? `${formatPieces(pieces)} en ` : ""}
            {view === "ref" ? countOf(refs.length, "referencia", "referencias") : countOf(lots.length, "lote", "lotes")}
          </span>
          {showValue && (
            <>
              <span className="text-foreground">· Valor {formatMoney(value)}</span>
              <ProvisionalBadge label={`Con ${VALUATION_LABEL[valuation]} · por confirmar`} />
            </>
          )}
        </p>
        <ValueSwitch />
      </div>

      {!lots.length ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={Boxes}
            title={scoped.length ? "Nada coincide con los filtros" : "Sin existencias"}
            description={scoped.length ? "Prueba con otra referencia, descripción o lote, o quita los filtros." : "Aparecerán cuando se reciba una transferencia o se autorice una carga inicial."}
            action={
              scoped.length ? (
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setFamily("all");
                    setSiteFilter("all");
                  }}
                >
                  Quitar filtros
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : view === "ref" ? (
        <VirtualList
          rows={refs}
          label="Existencias por referencia"
          getKey={(row) => row.ref}
          estimate={72}
          header={
            <div aria-hidden className={cn(headClass, refGrid)}>
              <span>Referencia</span>
              <span className="hidden lg:block">Descripción</span>
              <span className="hidden lg:block">Familia</span>
              <span className="hidden text-right lg:block">Lotes</span>
              <span>Próxima caducidad</span>
              <span className="text-right">Piezas</span>
              {valueHead}
              <span />
            </div>
          }
        >
          {(row) => {
            const item = catalog.itemOf(row.ref);
            return (
              <button type="button" onClick={() => setOpen(row.ref)} className={cn(rowClass, refGrid)}>
                <span className="sr-only">Ver lotes de </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:contents">
                  <span className="flex min-w-0 flex-col gap-0.5 lg:contents">
                    <span className="flex items-baseline justify-between gap-3 lg:contents">
                      <span className="truncate font-medium">{row.ref}</span>
                      <span className="shrink-0 font-medium md:hidden">{formatPieces(row.pieces)}</span>
                    </span>
                    <span className="text-pretty text-muted-foreground md:truncate lg:text-foreground">{item.description}</span>
                  </span>
                  <span className="hidden truncate lg:block">{FAMILY_BY_KEY[item.family].name}</span>
                  <span className="hidden text-right lg:block">{formatNumber(row.lots)}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted-foreground md:text-sm md:text-foreground">
                    <span>
                      <span className="md:hidden">
                        {countOf(row.lots, "lote", "lotes")}
                        {network && !site ? ` en ${countOf(row.sites, "sede", "sedes")}` : ""} · caduca{" "}
                      </span>
                      {formatDay(row.next.expiry, "medium")}
                    </span>
                    <ExpiryBadge short daysLeft={row.next.daysLeft} range={row.next.range} />
                    {showValue && <span className="md:hidden">· {formatMoney(row.pieces * C.unitCost(row.ref))}</span>}
                  </span>
                  <span className="hidden text-right md:block">{formatNumber(row.pieces)}</span>
                  {showValue && <span className="hidden text-right md:block">{formatMoney(row.pieces * C.unitCost(row.ref))}</span>}
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </button>
            );
          }}
        </VirtualList>
      ) : (
        <VirtualList
          rows={lots}
          label="Existencias por lote"
          getKey={(row) => `${row.warehouse}|${row.ref}|${row.lot}`}
          estimate={84}
          header={
            <div aria-hidden className={cn(headClass, lotGrid)}>
              <span>Referencia</span>
              <span className="hidden lg:block">Descripción</span>
              <span className="hidden lg:block">Lote</span>
              <span>Caducidad</span>
              <span className="hidden lg:block">Sede</span>
              <span className="text-right">Piezas</span>
              {valueHead}
              <span />
            </div>
          }
        >
          {(row) => {
            const item = catalog.itemOf(row.ref);
            return (
              <button type="button" onClick={() => setOpen(row.ref)} className={cn(rowClass, lotGrid)}>
                <span className="sr-only">Ver lotes de </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:contents">
                  <span className="flex min-w-0 flex-col gap-0.5 lg:contents">
                    <span className="flex items-baseline justify-between gap-3 lg:contents">
                      <span className="truncate font-medium">{row.ref}</span>
                      <span className="shrink-0 font-medium md:hidden">{formatPieces(row.qty)}</span>
                    </span>
                    <span className="text-pretty text-muted-foreground md:truncate lg:text-foreground">{item.description}</span>
                    <span className="lg:truncate">
                      <span className="text-label text-muted-foreground lg:hidden">Lote </span>
                      {row.lot}
                      <span className="text-label text-muted-foreground lg:hidden">{network ? ` · ${SITE_BY_KEY[row.site].shortName}` : ""}</span>
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted-foreground md:text-sm md:text-foreground">
                    <span>
                      <span className="md:hidden">Caduca </span>
                      {formatDay(row.expiry, "medium")}
                    </span>
                    <ExpiryBadge short daysLeft={row.daysLeft} range={row.range} />
                    {showValue && <span className="md:hidden">· {formatMoney(row.qty * C.unitCost(row.ref))}</span>}
                  </span>
                  <span className="hidden truncate lg:block">{SITE_BY_KEY[row.site].shortName}</span>
                  <span className="hidden text-right md:block">{formatNumber(row.qty)}</span>
                  {showValue && <span className="hidden text-right md:block">{formatMoney(row.qty * C.unitCost(row.ref))}</span>}
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </button>
            );
          }}
        </VirtualList>
      )}

      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {openItem && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold text-pretty">{openItem.description}</SheetTitle>
                <SheetDescription>
                  {openItem.ref} · {FAMILY_BY_KEY[openItem.family].name}
                </SheetDescription>
              </SheetHeader>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-semibold">Lotes en {scopeName(site)}</h3>
                  <span className="text-label text-muted-foreground">
                    {formatPieces(openLots.reduce((t, l) => t + l.qty, 0))} en {countOf(openLots.length, "lote", "lotes")}
                  </span>
                </div>
                <LotsBySite lots={openLots} traceHref={traceHref} unitCost={showValue ? C.unitCost(openItem.ref) : undefined} />
                {showValue && (
                  <p className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
                    Costo unitario {formatMoney(C.unitCost(openItem.ref))}
                    <ProvisionalBadge label={`Con ${VALUATION_LABEL[valuation]} · por confirmar`} />
                  </p>
                )}
                {traceHref && <p className="text-label text-pretty text-muted-foreground">Toca un lote para ver dónde está cada pieza y toda su historia.</p>}
              </div>
              {hasScreen(role, "movimientos") && (
                <SheetFooter className="flex-row justify-end border-t p-4">
                  <Button asChild size="lg" variant="outline">
                    <Link href={withQuery(screenHref(role.key, "movimientos"), { buscar: openItem.ref })}>
                      <ArrowLeftRight aria-hidden data-icon="inline-start" />
                      Ver movimientos
                    </Link>
                  </Button>
                </SheetFooter>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
