"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { MOVEMENT_LABEL } from "@/lib/activity";
import { useCatalog } from "@/lib/catalog-store";
import { SITE_BY_KEY, TODAY, type Movement, type MovementType } from "@/lib/engine";
import { countOf, formatDay, formatMinute, formatNumber } from "@/lib/format";
import { normalizeText } from "@/lib/import/parse";
import type { Role } from "@/lib/navigation";
import { SITE_OPTIONS, scopeName, seesNetwork, siteOf, type SiteFilter } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { isInbound } from "@/lib/trace";
import { replaceQuery, useQuery } from "@/lib/use-query";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { VirtualList } from "@/components/app/virtual-list";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Kardex", "Cada entrada y salida, con sede, almacén, referencia, lote, caducidad y cantidad."],
  ["Saldos", "Después de cada movimiento se ve cuánto quedó del lote y de la referencia en ese almacén."],
  ["Buscar", "Por referencia, lote, folio o descripción. Con un lote se ve su kardex completo."],
  ["En tránsito", "Una transferencia sale del origen y entra al destino hasta que se recibe."],
];

type TypeFilter = MovementType | "all";
type Period = "7" | "30" | "all";

const TYPES = Object.keys(MOVEMENT_LABEL) as MovementType[];
const GRID =
  "md:grid md:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)_4.5rem_4.5rem] md:items-center md:gap-4 lg:grid-cols-[7rem_minmax(0,13rem)_minmax(0,1fr)_6rem_7rem_4.5rem_4.5rem_4.5rem]";

/** Kardex: movimientos por referencia o por lote, con el saldo después de cada uno. */
export function MovementsScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const network = seesNetwork(role);
  const params = useQuery();
  const fromLink = params.get("buscar") ?? "";

  // La búsqueda sigue a la dirección (cuando se llega desde existencias o rastreo) hasta que se escribe algo.
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? fromLink;
  const [siteFilter, setSiteFilter] = useState<SiteFilter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [period, setPeriod] = useState<Period>("all");
  const deferredQuery = useDeferredValue(query);
  const site = siteOf(role, siteFilter);

  const setQuery = (value: string) => {
    setTyped(value);
    if (fromLink) replaceQuery({});
  };

  // Índice de texto por movimiento, del más reciente al más antiguo.
  const index = useMemo(() => {
    const rows: { m: Movement; text: string }[] = [];
    for (let i = S.movements.length - 1; i >= 0; i--) {
      const m = S.movements[i];
      rows.push({ m, text: normalizeText(`${m.ref} ${m.lot} ${m.folio} ${m.source ?? ""} ${catalog.itemOf(m.ref).description}`) });
    }
    return rows.sort((a, b) => b.m.day - a.m.day || b.m.minute - a.m.minute || b.m.id - a.m.id);
  }, [S, catalog]);

  const scoped = useMemo(() => index.filter(({ m }) => !site || m.site === site), [index, site]);
  const rows = useMemo(() => {
    const words = normalizeText(deferredQuery).split(" ").filter(Boolean);
    const since = period === "all" ? -Infinity : TODAY - Number(period);
    return scoped.filter(({ m, text }) => (type === "all" || m.type === type) && m.day > since && words.every((w) => text.includes(w))).map((x) => x.m);
  }, [scoped, deferredQuery, type, period]);

  const filtered = rows.length !== scoped.length;
  const clear = () => {
    setQuery("");
    setType("all");
    setPeriod("all");
  };

  return (
    <>
      <PageHeader title="Movimientos" help={HELP} description={`${countOf(scoped.length, "movimiento", "movimientos")} en 13 semanas, en ${scopeName(site)}. Cada uno guarda lote, caducidad y saldo.`} />

      <FilterBar label="Filtros de movimientos">
        <FilterInput label="Buscar" type="search" placeholder="Referencia, lote o folio…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-72" className="h-11 md:h-9" />
        {network && <FilterSelect label="Sede" value={siteFilter} onChange={setSiteFilter} options={SITE_OPTIONS} className="col-span-2 md:w-48" />}
        <FilterSelect label="Tipo" value={type} onChange={setType} className="md:w-56" options={[{ value: "all", label: "Todos los tipos" }, ...TYPES.map((t) => ({ value: t, label: MOVEMENT_LABEL[t] }))]} />
        <FilterSelect
          label="Periodo"
          value={period}
          onChange={setPeriod}
          className="md:w-44"
          options={[
            { value: "all", label: "13 semanas" },
            { value: "30", label: "Últimos 30 días" },
            { value: "7", label: "Últimos 7 días" },
          ]}
        />
      </FilterBar>

      <p aria-live="polite" className="pb-3 text-label text-muted-foreground">
        {filtered ? `${formatNumber(rows.length)} de ${formatNumber(scoped.length)} movimientos` : countOf(rows.length, "movimiento", "movimientos")} · del más reciente al más antiguo
      </p>

      {rows.length ? (
        <VirtualList
          rows={rows}
          label="Movimientos"
          getKey={(m) => m.id}
          estimate={96}
          header={
            <div aria-hidden className={cn("hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground", GRID)}>
              <span>Fecha</span>
              <span>Movimiento</span>
              <span>
                Referencia<span className="lg:hidden"> y lote</span>
              </span>
              <span className="hidden lg:block">Lote</span>
              <span className="hidden lg:block">Sede</span>
              <span className="text-right">Cantidad</span>
              <span className="text-right">Saldo lote</span>
              <span className="hidden text-right lg:block">Saldo ref.</span>
            </div>
          }
        >
          {(m) => {
            const inbound = isInbound(m.type);
            const qty = (
              <>
                <span aria-hidden>{inbound ? "+" : "−"}</span>
                <span className="sr-only">{inbound ? "Entraron " : "Salieron "}</span>
                {formatNumber(m.qty)}
              </>
            );
            return (
              <div className={cn("flex flex-col gap-0.5 px-4 py-3 md:py-2.5", GRID)}>
                <span className="flex items-baseline justify-between gap-3 md:contents">
                  <span className="order-2 text-label whitespace-nowrap text-muted-foreground md:order-none md:flex md:flex-col md:text-sm md:text-foreground">
                    {formatDay(m.day, "compact")}
                    <span className="md:text-label md:text-muted-foreground"> {formatMinute(m.minute)}</span>
                  </span>
                  <span className="flex min-w-0 flex-col md:gap-0.5">
                    <span className="font-medium md:truncate md:font-normal">{MOVEMENT_LABEL[m.type]}</span>
                    <span className="hidden truncate text-label text-muted-foreground md:block">{m.folio}</span>
                  </span>
                </span>
                <span className="flex min-w-0 flex-col md:gap-0.5">
                  <span className="truncate md:font-medium">{m.ref}</span>
                  <span className="text-pretty text-muted-foreground md:hidden lg:block lg:truncate lg:text-label">{catalog.itemOf(m.ref).description}</span>
                  <span className="hidden truncate text-label text-muted-foreground md:block lg:hidden">
                    Lote {m.lot}
                    {network ? ` · ${SITE_BY_KEY[m.site].shortName}` : ""}
                  </span>
                </span>
                <span className="hidden truncate lg:block">{m.lot}</span>
                <span className="hidden truncate lg:block">{SITE_BY_KEY[m.site].shortName}</span>
                <span className="hidden text-right font-medium whitespace-nowrap md:block">{qty}</span>
                <span className="hidden text-right md:block">{formatNumber(m.lotBalance)}</span>
                <span className="hidden text-right lg:block">{formatNumber(m.balance)}</span>
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 pt-0.5 text-label text-muted-foreground md:hidden">
                  <span>
                    Lote {m.lot} · {m.folio}
                    {network ? ` · ${SITE_BY_KEY[m.site].shortName}` : ""}
                  </span>
                  <span>
                    <span className="font-medium text-foreground">{qty}</span> · quedan {formatNumber(m.lotBalance)} del lote
                  </span>
                </span>
              </div>
            );
          }}
        </VirtualList>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ArrowLeftRight}
            title="Ningún movimiento coincide"
            description="Prueba con otra referencia, lote o folio, o amplía el periodo."
            action={
              <Button size="lg" variant="outline" onClick={clear}>
                Quitar filtros
              </Button>
            }
          />
        </div>
      )}
    </>
  );
}
