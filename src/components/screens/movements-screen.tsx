"use client";

import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import { MOVEMENT_LABEL } from "@/lib/activity";
import { AREAS, AREA_BY_KEY, ITEM_BY_SKU, START, SUPPLIER_BY_KEY, TODAY, WAREHOUSES, WAREHOUSE_BY_KEY, isoDate, type AreaKey, type Movement, type MovementType, type WarehouseKey } from "@/lib/engine";
import { formatDay, formatMinute, formatMoney, formatMoneyExact, formatNumber, unitOf } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Un renglón por lote", "Si una entrega toma dos lotes distintos, aparece en dos renglones con el mismo folio."],
  ["Folio", "Identifica el documento: RC compra, EN envío, RE recepción, VS vale de entrega, CF conteo, AJ ajuste e II inventario inicial."],
  ["Filtros", "Busca por insumo, folio o lote, y filtra por tipo, área y fechas."],
  ["Capturados", "Lo que se registró en esta demo se marca como capturado; el resto es simulado."],
];

const PAGE_SIZE = 50;
const DAY_MS = 86_400_000;
const dayOf = (iso: string) => Math.round((Date.parse(iso + "T00:00:00Z") - START) / DAY_MS);

type TypeFilter = MovementType | "all";
type AreaFilter = AreaKey | "all";
const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  ...(Object.entries(MOVEMENT_LABEL) as [MovementType, string][]).map(([value, label]) => ({ value, label })),
];

/** De dónde viene o a dónde va el movimiento. */
function counterpart(m: Movement, here?: WarehouseKey): string {
  // En la vista de red cada renglón dice en qué almacén ocurrió.
  if (!here) {
    const place = WAREHOUSE_BY_KEY[m.warehouse].shortName;
    if (m.type === "ENV") return `Central a ${WAREHOUSE_BY_KEY[m.dest!].shortName}`;
    if (m.area) return `${place} · ${AREA_BY_KEY[m.area].name}`;
    if (m.supplier) return `${place} · ${SUPPLIER_BY_KEY[m.supplier].name}`;
    return place;
  }
  if (m.type === "ENV") return m.dest === here ? "salió del central" : `a ${WAREHOUSE_BY_KEY[m.dest!].shortName}`;
  if (m.area) return AREA_BY_KEY[m.area].name;
  if (m.type === "RCU" || m.type === "DIF") return "del central";
  if (m.supplier) return SUPPLIER_BY_KEY[m.supplier].name;
  return m.concept;
}

const columns = createColumns<Movement>();
const columnsFor = (here?: WarehouseKey) => columns.columns([
  columns.accessor("day", {
    header: "Fecha",
    enableSorting: false,
    cell: (cell) => (
      <span className="whitespace-nowrap">
        {formatDay(cell.getValue())} <span className="text-muted-foreground">{formatMinute(cell.row.original.minute)}</span>
      </span>
    ),
  }),
  columns.accessor("folio", {
    header: "Folio",
    enableSorting: false,
    cell: (cell) => (
      <span className="whitespace-nowrap">
        {cell.getValue()}
        {cell.row.original.captured && <span className="text-xs text-primary"> · capturado</span>}
      </span>
    ),
  }),
  columns.accessor((row) => MOVEMENT_LABEL[row.type], {
    id: "type",
    header: "Tipo",
    enableSorting: false,
    cell: (cell) => (
      <span className="flex flex-col">
        <span>{cell.getValue()}</span>
        <span className="text-xs text-muted-foreground">{counterpart(cell.row.original, here)}</span>
      </span>
    ),
  }),
  columns.accessor((row) => ITEM_BY_SKU[row.sku].name, { id: "item", header: "Insumo", enableSorting: false }),
  columns.accessor("qty", {
    header: "Cantidad",
    enableSorting: false,
    meta: { align: "right" },
    cell: (cell) => (
      <span className="whitespace-nowrap">
        {formatNumber(cell.getValue())} <span className="text-muted-foreground">{unitOf(cell.row.original.sku, cell.getValue())}</span>
      </span>
    ),
  }),
  columns.accessor("lot", { header: "Lote", enableSorting: false, meta: { wideOnly: true } }),
  columns.accessor((row) => row.qty * row.cost, { id: "amount", header: "Importe", enableSorting: false, meta: { align: "right", wideOnly: true }, cell: (cell) => formatMoneyExact(cell.getValue()) }),
  columns.accessor("user", { header: "Registró", enableSorting: false, meta: { wideOnly: true } }),
]);

/** Movimientos (kardex) de un almacén: un renglón por lote, con filtros y páginas. */
type WarehouseFilter = WarehouseKey | "all";
const WAREHOUSE_OPTIONS: { value: WarehouseFilter; label: string }[] = [{ value: "all", label: "Todos" }, ...WAREHOUSES.map((w) => ({ value: w.key, label: w.shortName }))];

/** Movimientos de un almacén, o de toda la red si no se indica uno. */
export function MovementsScreen({ warehouse: key }: { warehouse?: WarehouseKey }) {
  const { S } = useSnapshot();
  const warehouse = key ? WAREHOUSE_BY_KEY[key] : null;
  const scope = warehouse?.name ?? "toda la red";
  const [place, setPlace] = useState<WarehouseFilter>("all");
  const openDocument = useUi((state) => state.openDocument);
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [area, setArea] = useState<AreaFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [onlyCaptured, setOnlyCaptured] = useState(false);
  const [page, setPage] = useState(0);
  const movementColumns = useMemo(() => columnsFor(key), [key]);

  const areaOptions: { value: AreaFilter; label: string }[] = [
    { value: "all", label: "Todas" },
    ...AREAS.filter((a) => !warehouse || warehouse.areas.includes(a.key)).map((a) => ({ value: a.key, label: a.name })),
  ];

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const d1 = from ? dayOf(from) : 0;
    const d2 = to ? dayOf(to) : TODAY;
    return S.movements
      .filter(
        (m) =>
          (key ? m.warehouse === key || m.dest === key : place === "all" || m.warehouse === place || m.dest === place) &&
          (type === "all" || m.type === type) &&
          (area === "all" || m.area === area) &&
          m.day >= d1 &&
          m.day <= d2 &&
          (!onlyCaptured || m.captured) &&
          (!q || `${m.sku} ${ITEM_BY_SKU[m.sku].name} ${m.folio} ${m.lot}`.toLowerCase().includes(q)),
      )
      .sort((x, y) => y.day - x.day || y.minute - x.minute || y.id - x.id);
  }, [S, key, place, query, type, area, from, to, onlyCaptured]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const total = useMemo(() => rows.reduce((t, m) => t + m.qty * m.cost, 0), [rows]);
  // Cualquier cambio de filtro vuelve a la primera página.
  const filter = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(0); };
  const filtered = !!query || place !== "all" || type !== "all" || area !== "all" || !!from || !!to || onlyCaptured;
  const clear = () => { setPlace("all"); setQuery(""); setType("all"); setArea("all"); setFrom(""); setTo(""); setOnlyCaptured(false); setPage(0); };

  return (
    <>
      <PageHeader title="Movimientos" help={HELP} description={`Kardex de ${scope}: cada renglón es un movimiento de un lote`} />
      <FilterBar label="Filtros de movimientos">
        <FilterInput label="Buscar" type="search" placeholder="Insumo, folio o lote" value={query} onChange={filter(setQuery)} wrapperClassName="col-span-2 md:w-64" />
        <FilterSelect label="Tipo" value={type} onChange={filter(setType)} options={TYPE_OPTIONS} />
        {!warehouse && <FilterSelect label="Almacén" value={place} onChange={filter(setPlace)} options={WAREHOUSE_OPTIONS} />}
        {warehouse?.kind !== "central" && <FilterSelect label="Área" value={area} onChange={filter(setArea)} options={areaOptions} />}
        <FilterInput label="Desde" type="date" min={isoDate(0)} max={isoDate(TODAY)} value={from} onChange={filter(setFrom)} />
        <FilterInput label="Hasta" type="date" min={isoDate(0)} max={isoDate(TODAY)} value={to} onChange={filter(setTo)} />
        <Button
          variant={onlyCaptured ? "secondary" : "outline"}
          size="lg"
          aria-pressed={onlyCaptured}
          onClick={() => filter(setOnlyCaptured)(!onlyCaptured)}
          className="col-span-2 bg-card aria-pressed:bg-primary-soft aria-pressed:text-primary dark:bg-card"
        >
          Solo capturados aquí
        </Button>
      </FilterBar>

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <p aria-live="polite" className="text-label text-muted-foreground">
          {formatNumber(rows.length)} {rows.length === 1 ? "renglón" : "renglones"} · {formatMoney(total)} a costo
        </p>
        <nav aria-label="Páginas de movimientos" className="flex items-center gap-2">
          <Button variant="outline" size="lg" disabled={current === 0} onClick={() => setPage(current - 1)} className="bg-card dark:bg-card">
            Anteriores
          </Button>
          <span className="text-label whitespace-nowrap text-muted-foreground">
            Página {formatNumber(current + 1)} de {formatNumber(pages)}
          </span>
          <Button variant="outline" size="lg" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="bg-card dark:bg-card">
            Siguientes
          </Button>
        </nav>
      </div>

      {visible.length ? (
        <DataTable
          caption={`Movimientos de ${scope}`}
          columns={movementColumns}
          data={visible}
          getRowId={(row) => String(row.id)}
          onRowClick={(row) => openDocument(row.folio)}
          rowLabel={(row) => `Ver el documento ${row.folio}`}
          renderMobileRow={(row) => (
            <span className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{ITEM_BY_SKU[row.sku].name}</span>
                <span className="whitespace-nowrap">
                  {formatNumber(row.qty)} <span className="text-muted-foreground">{unitOf(row.sku, row.qty)}</span>
                </span>
              </span>
              <span className="text-label text-muted-foreground">
                {MOVEMENT_LABEL[row.type]} · {counterpart(row, key)} · {formatDay(row.day)} {formatMinute(row.minute)} · {row.folio}
                {row.captured ? " · capturado" : ""}
              </span>
            </span>
          )}
        />
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={SearchX}
            title="Sin movimientos con esos filtros"
            description={onlyCaptured && !query ? "Todavía no se captura nada en este almacén. Registra una entrega o un conteo y aparecerá aquí." : "Prueba con otra palabra o amplía las fechas."}
            action={
              filtered && (
                <Button variant="outline" size="lg" onClick={clear}>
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
