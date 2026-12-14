"use client";

import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORIES, ITEMS, WAREHOUSES, stockKey, type CategoryKey, type StockRow, type StockStatus } from "@/lib/engine";
import { countOf, formatDecimal, formatNumber } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { PageHeader } from "@/components/app/page-header";
import { STATUS, stockStatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Matriz de la red", "Cada fila es un insumo y cada columna un almacén: arriba la existencia, abajo los días que alcanza."],
  ["Marcas", "Fondo rojo: agotado. Punto ámbar: hay que pedir o comprar. Punto azul: viene en camino. Fondo gris: exceso."],
  ["Red y consumo", "Suma de los 5 almacenes y consumo diario de las 4 unidades juntas."],
  ["Kardex", "Toca el nombre del insumo para ver lotes y movimientos."],
];

type CategoryFilter = CategoryKey | "all";
type StatusFilter = StockStatus | "all" | "attention";
const ATTENTION: StockStatus[] = ["ago", "ped", "cam", "com"];
const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  ...(Object.entries(CATEGORIES) as [CategoryKey, { name: string }][]).map(([value, category]) => ({ value, label: category.name })),
];
const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "attention", label: "Requieren atención" },
  { value: "ago", label: "Agotado" },
  { value: "ped", label: "Por pedir" },
  { value: "cam", label: "En camino" },
  { value: "com", label: "Comprar" },
  { value: "exc", label: "Exceso" },
];

const DOT: Partial<Record<StockStatus, string>> = { ped: "bg-warning", com: "bg-warning", cam: "bg-info" };

function Cell({ row, label }: { row: StockRow; label: string }) {
  const status = STATUS[stockStatusKey(row.status)].label;
  const cover = row.status === "na" ? "sin uso" : Number.isFinite(row.coverDays) ? `${formatDecimal(row.coverDays)} d` : "—";
  return (
    <div
      className={cn(
        "flex flex-col rounded-md px-1.5 py-1 text-center lg:rounded-none lg:px-3 lg:py-2 lg:text-right",
        row.status === "ago" && "bg-danger-soft",
        row.status === "exc" && "bg-muted",
      )}
    >
      <span className="text-xs text-muted-foreground lg:hidden">{label}</span>
      <span className={cn("flex items-center justify-center gap-1 lg:justify-end", row.status === "ago" && "font-medium text-danger-foreground")}>
        {DOT[row.status] && <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[row.status])} />}
        {formatNumber(row.total)}
      </span>
      <span className="text-xs text-muted-foreground">{cover}</span>
      <span className="sr-only">{status}</span>
    </div>
  );
}

/** Existencias de la red: matriz de insumo por almacén, con existencia y días que alcanza. */
export function NetworkStock() {
  const { C } = useSnapshot();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (row: StockRow) => status === "all" || (status === "attention" ? ATTENTION.includes(row.status) : row.status === status);
    return ITEMS.filter((item) => (category === "all" || item.category === category) && (!q || `${item.sku} ${item.name}`.toLowerCase().includes(q)))
      .map((item) => ({ item, cells: WAREHOUSES.map((w) => C.stock[stockKey(w.key, item.sku)]) }))
      .filter((row) => row.cells.some(match));
  }, [C, query, category, status]);

  const out = Object.values(C.stock).filter((r) => r.status === "ago").length;
  const filtered = !!query || category !== "all" || status !== "all";
  const grid = "lg:grid lg:grid-cols-[minmax(0,1fr)_repeat(5,5.75rem)_5rem_6rem] lg:items-stretch";

  return (
    <>
      <PageHeader
        title="Existencias"
        help={HELP}
        description={`Central y 4 unidades · ${countOf(ITEMS.length, "insumo", "insumos")} · ${out ? `${out} ${out === 1 ? "agotado" : "agotados"} en algún almacén` : "sin agotados"}`}
      />
      <FilterBar label="Filtros de existencias">
        <FilterInput label="Buscar insumo" type="search" placeholder="Nombre o clave" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-72" />
        <FilterSelect label="Categoría" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} />
        <FilterSelect label="Estado" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
      </FilterBar>

      {rows.length ? (
        <>
          <div className="overflow-hidden rounded-xl border bg-card">
            <div aria-hidden className={cn("hidden border-b bg-muted text-label font-medium text-muted-foreground", grid)}>
              <span className="px-5 py-2.5">Insumo</span>
              {WAREHOUSES.map((w) => (
                <span key={w.key} className="px-3 py-2.5 text-right">
                  {w.shortName}
                </span>
              ))}
              <span className="px-3 py-2.5 text-right">Red</span>
              <span className="py-2.5 pr-5 pl-3 text-right">Consumo/día</span>
            </div>
            <ul aria-label="Existencias de la red por insumo" className="divide-y">
              {rows.map(({ item, cells }) => {
                const total = cells.reduce((t, r) => t + r.total, 0);
                const use = C.network[item.sku].dailyUse;
                return (
                  <li key={item.sku} className={cn("flex flex-col gap-2 px-4 py-3 lg:gap-0 lg:p-0", grid)}>
                    <div className="flex min-w-0 flex-col lg:justify-center lg:px-5 lg:py-2">
                      <ItemButton sku={item.sku} className="font-medium lg:font-normal" />
                      <span className="text-xs text-muted-foreground">
                        {item.sku} · {item.unit}
                        <span className="lg:hidden">
                          {" "}
                          · {formatNumber(total)} en la red · {formatDecimal(use)} por día
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1 lg:contents">
                      {cells.map((row) => (
                        <Cell key={row.warehouse} row={row} label={WAREHOUSES.find((w) => w.key === row.warehouse)!.shortName} />
                      ))}
                    </div>
                    <span className="hidden items-center justify-end px-3 font-medium lg:flex">{formatNumber(total)}</span>
                    <span className="hidden items-center justify-end pr-5 pl-3 lg:flex">{formatDecimal(use)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-label text-muted-foreground">
            <span>{countOf(rows.length, "insumo", "insumos")}</span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-sm bg-danger-soft ring-1 ring-border" /> Agotado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-1.5 rounded-full bg-warning" /> Por pedir o comprar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-1.5 rounded-full bg-info" /> En camino
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-sm bg-muted ring-1 ring-border" /> Exceso
            </span>
          </p>
        </>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={SearchX}
            title="Ningún insumo coincide"
            description="Prueba con otro nombre o quita los filtros."
            action={
              filtered && (
                <Button variant="outline" size="lg" onClick={() => { setQuery(""); setCategory("all"); setStatus("all"); }}>
                  Quitar filtros
                </Button>
              )
            }
          />
        </div>
      )}
    </>
  );
}
