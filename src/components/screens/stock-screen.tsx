"use client";

import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import { CATEGORIES, ITEMS, ITEM_BY_SKU, WAREHOUSE_BY_KEY, stockKey, type CategoryKey, type StockRow, type StockStatus, type WarehouseKey } from "@/lib/engine";
import { countOf, formatCoverDays, formatDecimal, formatMoney, formatNumber, unitOf } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge, stockStatusKey } from "@/components/app/status-badge";
import { Term } from "@/components/app/term";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Existencia", "Lo que hay físicamente en el almacén, incluidos lotes vencidos que aún no se dan de baja."],
  ["Consumo por día", "Promedio de lo que pidieron las áreas en los últimos 28 días, incluido lo que no se pudo entregar."],
  ["Alcanza", "Días que dura la existencia utilizable al ritmo de consumo actual."],
  ["Reorden y máximo", "En unidades se pide al bajar de 4 días de consumo y se rellena hasta 12 días. El central usa los de compras de toda la red."],
  ["Kardex", "Toca un insumo para ver su existencia en cada almacén, sus lotes y sus últimos movimientos."],
];

type CategoryFilter = CategoryKey | "all";
type StatusFilter = StockStatus | "all" | "attention";
const ATTENTION: StockStatus[] = ["ago", "ped", "cam", "com"];
const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  ...(Object.entries(CATEGORIES) as [CategoryKey, { name: string }][]).map(([value, category]) => ({ value, label: category.name })),
];

const columns = createColumns<StockRow>();

/** Existencias de un almacén: una fila por insumo, con su estado. */
export function StockScreen({ warehouse: key }: { warehouse: WarehouseKey }) {
  const { C } = useSnapshot();
  const warehouse = WAREHOUSE_BY_KEY[key];
  const central = key === "CEN";
  const openKardex = useUi((state) => state.openKardex);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "Todos" },
    { value: "attention", label: "Requieren atención" },
    { value: "ago", label: "Agotado" },
    ...(central ? [{ value: "com" as const, label: "Comprar" }] : [{ value: "ped" as const, label: "Por pedir" }, { value: "cam" as const, label: "En camino" }]),
    { value: "ok", label: "Suficiente" },
    { value: "exc", label: "Exceso" },
  ];

  // Los insumos sin uso en este almacén no se listan.
  const all = useMemo(() => ITEMS.map((item) => C.stock[stockKey(key, item.sku)]).filter((row) => row.status !== "na"), [C, key]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((row) => {
      const item = ITEM_BY_SKU[row.sku];
      if (category !== "all" && item.category !== category) return false;
      if (q && !`${item.sku} ${item.name}`.toLowerCase().includes(q)) return false;
      if (status === "attention") return ATTENTION.includes(row.status);
      return status === "all" || row.status === status;
    });
  }, [all, query, category, status]);
  const attention = all.filter((row) => ATTENTION.includes(row.status)).length;

  const stockColumns = useMemo(
    () =>
      columns.columns([
        columns.accessor((row) => ITEM_BY_SKU[row.sku].name, {
          id: "item",
          header: "Insumo",
          sortFn: "text",
          cell: (cell) => (
            <span className="flex flex-col">
              <span>{cell.getValue()}</span>
              <span className="text-xs text-muted-foreground">{cell.row.original.sku}</span>
            </span>
          ),
        }),
        columns.accessor("total", {
          header: "Existencia",
          meta: { align: "right" },
          cell: (cell) => (
            <span className="whitespace-nowrap">
              {formatNumber(cell.getValue())} <span className="text-muted-foreground">{unitOf(cell.row.original.sku, cell.getValue())}</span>
            </span>
          ),
        }),
        columns.accessor("dailyUse", {
          header: () => (central ? "Consumo por día (red)" : "Consumo por día"),
          meta: { align: "right", wideOnly: true },
          cell: (cell) => formatDecimal(cell.getValue()),
        }),
        columns.accessor("coverDays", {
          header: () => <Term help="Días que dura la existencia utilizable al ritmo de consumo actual.">Alcanza</Term>,
          meta: { align: "right" },
          cell: (cell) => formatCoverDays(cell.getValue()),
        }),
        columns.accessor("reorderPoint", {
          header: () => <Term help={central ? "Existencia de la red con la que hay que comprar." : "Se pide al bajar de 4 días de consumo."}>Reorden</Term>,
          meta: { align: "right", wideOnly: true },
          cell: (cell) => formatNumber(cell.getValue()),
        }),
        columns.accessor("max", {
          header: () => <Term help={central ? "Hasta dónde se rellena al comprar." : "Se rellena hasta cubrir 12 días de consumo."}>Máximo</Term>,
          meta: { align: "right", wideOnly: true },
          cell: (cell) => formatNumber(cell.getValue()),
        }),
        columns.accessor("pending", {
          header: () => (central ? "Compra en camino" : "Pedido o en camino"),
          meta: { align: "right", wideOnly: true },
          cell: (cell) => formatNumber(cell.getValue()),
        }),
        columns.accessor("value", { header: "Valor", meta: { align: "right", wideOnly: true }, cell: (cell) => formatMoney(cell.getValue()) }),
        columns.accessor("status", { header: "Estado", enableSorting: false, cell: (cell) => <StatusBadge status={stockStatusKey(cell.getValue())} /> }),
      ]),
    [central],
  );

  return (
    <>
      <PageHeader
        title="Existencias"
        help={HELP}
        description={`${warehouse.name} · ${countOf(all.length, "insumo", "insumos")}, ${attention} ${attention === 1 ? "requiere" : "requieren"} atención · ${formatMoney(all.reduce((t, row) => t + row.value, 0))}`}
      />
      <FilterBar label="Filtros de existencias">
        <FilterInput label="Buscar insumo" type="search" placeholder="Nombre o clave" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-72" />
        <FilterSelect label="Categoría" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} />
        <FilterSelect label="Estado" value={status} onChange={setStatus} options={statusOptions} />
      </FilterBar>
      {rows.length ? (
        <DataTable
          caption={`Existencias de ${warehouse.name}`}
          columns={stockColumns}
          data={rows}
          getRowId={(row) => row.sku}
          onRowClick={(row) => openKardex(row.sku)}
          rowLabel={(row) => `Ver kardex de ${ITEM_BY_SKU[row.sku].name}`}
          renderMobileRow={(row) => (
            <span className="flex flex-col gap-1">
              <span className="font-medium">{ITEM_BY_SKU[row.sku].name}</span>
              <span className="flex items-center justify-between gap-3">
                <span className="text-label text-muted-foreground">
                  {formatNumber(row.total)} {unitOf(row.sku, row.total)} · {Number.isFinite(row.coverDays) ? `alcanza ${formatCoverDays(row.coverDays)}` : "sin consumo"}
                </span>
                <StatusBadge status={stockStatusKey(row.status)} />
              </span>
            </span>
          )}
        />
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={SearchX}
            title="Ningún insumo con esos filtros"
            description="Prueba con otra palabra o quita algún filtro."
            action={
              <Button variant="outline" size="lg" onClick={() => { setQuery(""); setCategory("all"); setStatus("all"); }}>
                Quitar filtros
              </Button>
            }
          />
        </div>
      )}
    </>
  );
}
