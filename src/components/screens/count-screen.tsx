"use client";

import { useMemo, useState } from "react";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { capture } from "@/lib/capture";
import { useDrafts } from "@/lib/drafts";
import { CATEGORIES, ITEMS, ITEM_BY_SKU, WAREHOUSE_BY_KEY, stockKey, type CategoryKey, type Count, type LotRow, type WarehouseKey } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatMoney, formatNumber, formatQty, plural, unitOf } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Lotes vencidos o por vencer", "Los vencidos se dan de baja; los que caducan en 30 días o menos conviene usarlos primero."],
  ["Hoja de conteo", "Captura lo que hay en el anaquel. «Llenar con sistema» copia la existencia para corregir solo lo distinto."],
  ["Diferencia", "Contado menos sistema: dice si falta o sobra."],
  ["Aplicar conteo", "Genera un folio CF y ajusta solo los insumos con diferencia; los demás quedan como contados."],
];

type CategoryFilter = CategoryKey | "all";
const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  ...(Object.entries(CATEGORIES) as [CategoryKey, { name: string }][]).map(([value, category]) => ({ value, label: category.name })),
];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const columns = createColumns<Count>();
const historyColumns = columns.columns([
  columns.accessor("folio", {
    header: "Folio",
    enableSorting: false,
    cell: (cell) => (
      <span>
        {cell.getValue()}
        {cell.row.original.captured && <span className="text-xs text-muted-foreground"> · capturado</span>}
      </span>
    ),
  }),
  columns.accessor("day", { header: "Fecha", enableSorting: false, cell: (cell) => capitalize(formatDayTime(cell.getValue(), cell.row.original.minute)) }),
  columns.accessor("counted", { header: "Contados", enableSorting: false, meta: { align: "right" }, cell: (cell) => formatNumber(cell.getValue()) }),
  columns.accessor("differences", { header: "Con diferencia", enableSorting: false, meta: { align: "right" }, cell: (cell) => formatNumber(cell.getValue()) }),
  columns.accessor("value", { header: "Valor ajustado", enableSorting: false, meta: { align: "right" }, cell: (cell) => formatMoney(cell.getValue()) }),
  columns.accessor("user", { header: "Contó", enableSorting: false, meta: { wideOnly: true } }),
]);

/** Conteo físico y bajas de un almacén (unidad o central). */
export function CountScreen({ warehouse: key }: { warehouse: WarehouseKey }) {
  const { S, C } = useSnapshot();
  const warehouse = WAREHOUSE_BY_KEY[key];
  const openDocument = useUi((state) => state.openDocument);
  const draft = useDrafts((state) => state.counts[key]);
  const setCount = useDrafts((state) => state.setCount);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const values = useMemo(() => draft ?? {}, [draft]);

  const expiring = useMemo(() => C.lots.filter((l) => l.warehouse === key && l.daysLeft <= 30), [C, key]);
  const expired = expiring.filter((l) => l.daysLeft < 0);
  const history = useMemo(() => S.counts.filter((c) => c.warehouse === key).slice(-6).reverse(), [S, key]);
  // Se cuenta lo que tiene existencia o consumo en este almacén.
  const countable = useMemo(() => ITEMS.filter((item) => S.total(key, item.sku) > 0 || C.stock[stockKey(key, item.sku)].dailyUse > 0), [S, C, key]);
  const rows = countable.filter((item) => category === "all" || item.category === category);

  const captured = Object.keys(values).filter((sku) => values[sku] !== "");
  const lines = captured.map((sku) => ({ sku, qty: Math.max(0, Math.round(Number(values[sku]))) }));
  const different = lines.filter((line) => line.qty !== S.total(key, line.sku));
  const adjusted = different.reduce((t, line) => t + Math.abs(line.qty - S.total(key, line.sku)) * ITEM_BY_SKU[line.sku].cost, 0);
  const summary = `${countOf(captured.length, "capturado", "capturados")} · ${different.length} con diferencia · ${formatMoney(adjusted)}`;

  function apply() {
    if (!lines.length) return;
    const ok = capture([{ kind: "CONTEO", warehouse: key, lines, user: warehouse.manager }], {
      message: ({ S: next }) => `Conteo ${next.counts.findLast((c) => c.warehouse === key)?.folio} aplicado`,
      description: `${countOf(lines.length, "insumo contado", "insumos contados")}, ${different.length} con diferencia`,
    });
    if (ok) setCount(key, {});
  }

  function writeOff(lot: LotRow) {
    capture([{ kind: "BAJA", warehouse: key, sku: lot.sku, lot: lot.lot, user: warehouse.manager }], {
      message: `Lote ${lot.lot} dado de baja`,
      description: `${formatQty(lot.sku, lot.qty)} de ${ITEM_BY_SKU[lot.sku].name}`,
    });
  }

  const grid = "md:grid md:grid-cols-[minmax(0,1fr)_7rem_7rem_8rem] md:items-center md:gap-x-4";

  return (
    <>
      <PageHeader
        title="Conteo y bajas"
        help={HELP}
        description={
          expired.length
            ? `${countOf(expired.length, "lote vencido", "lotes vencidos")} por dar de baja en ${warehouse.name}`
            : `Hoja de conteo de ${warehouse.name}`
        }
        action={
          <Button size="lg" disabled={!lines.length} onClick={apply}>
            {lines.length ? `Aplicar conteo · ${countOf(lines.length, "insumo", "insumos")}` : "Aplicar conteo"}
          </Button>
        }
        actionNote={lines.length > 0 && summary}
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="lotes" className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="lotes" className="text-lg font-semibold">
              Lotes vencidos o por vencer
            </h2>
            <p className="text-label text-muted-foreground">Vencidos y con 30 días o menos de vida</p>
          </div>
          {expiring.length ? (
            <ul aria-label="Lotes vencidos o por vencer" className="divide-y overflow-hidden rounded-xl border bg-card">
              {expiring.map((lot) => (
                <li key={lot.sku + lot.lot} className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:gap-4 md:px-5">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <ItemButton sku={lot.sku} className="font-medium" />
                    <span className="text-label text-muted-foreground">
                      {lot.lot} · {lot.daysLeft < 0 ? "caducó" : "caduca"} {formatDay(lot.expiry, "medium")} · {formatQty(lot.sku, lot.qty)} · {formatMoney(lot.value)}
                    </span>
                  </div>
                  {lot.daysLeft < 0 ? (
                    <>
                      <StatusBadge status="vencido" />
                      <Button size="lg" variant="outline" onClick={() => writeOff(lot)} aria-label={`Dar de baja el lote ${lot.lot} de ${ITEM_BY_SKU[lot.sku].name}`}>
                        Dar de baja
                      </Button>
                    </>
                  ) : (
                    <StatusBadge status="por-vencer" label={`Vence en ${lot.daysLeft} ${plural(lot.daysLeft, "día", "días")} · usar primero`} />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="Sin lotes vencidos" description="Tampoco hay lotes que caduquen en los próximos 30 días." className="py-7" />
            </div>
          )}
        </section>

        <section aria-labelledby="hoja" className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-0.5">
              <h2 id="hoja" className="text-lg font-semibold">
                Hoja de conteo
              </h2>
              <p aria-live="polite" className="text-label text-muted-foreground">
                {captured.length ? summary : "Deja vacío lo que no contaste"}
              </p>
            </div>
            <div className="grid grid-cols-2 items-end gap-3 md:flex">
              <FilterSelect label="Categoría" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} className="col-span-2" />
              <Button
                variant="outline"
                size="lg"
                onClick={() => setCount(key, { ...values, ...Object.fromEntries(rows.map((item) => [item.sku, String(S.total(key, item.sku))])) })}
              >
                Llenar con sistema
              </Button>
              <Button variant="ghost" size="lg" disabled={!captured.length} onClick={() => setCount(key, {})}>
                Limpiar
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border bg-card">
            <div aria-hidden className={cn("hidden border-b bg-muted px-5 py-2.5 text-label font-medium text-muted-foreground", grid)}>
              <span>Insumo</span>
              <span className="text-right">Sistema</span>
              <span className="text-right">Contado</span>
              <span className="text-right">Diferencia</span>
            </div>
            <ul aria-label="Hoja de conteo" className="divide-y">
              {rows.map((item) => {
                const system = S.total(key, item.sku);
                const text = values[item.sku] ?? "";
                const diff = text === "" ? null : Number(text) - system;
                return (
                  <li key={item.sku} className={cn("flex flex-col gap-2 px-4 py-3 md:px-5 md:py-2", grid)}>
                    <div className="flex min-w-0 flex-col">
                      <ItemButton sku={item.sku} className="font-medium md:font-normal" />
                      <span className="text-xs text-muted-foreground">{item.sku}</span>
                    </div>
                    <span className="hidden text-right md:block">
                      {formatNumber(system)} <span className="text-muted-foreground">{unitOf(item.sku, system)}</span>
                    </span>
                    <div className="flex items-center justify-between gap-3 md:justify-end">
                      <span className="text-label text-muted-foreground md:hidden">Sistema {formatQty(item.sku, system)}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={`Contado de ${item.name}`}
                        value={text}
                        onChange={(event) => setCount(key, { ...values, [item.sku]: event.currentTarget.value.replace(/[^\d]/g, "").slice(0, 6) })}
                        className="h-11 w-24 rounded-lg border border-input bg-card px-3 text-right text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm"
                      />
                    </div>
                    <span
                      className={cn(
                        "text-label md:text-right md:text-sm",
                        diff == null || diff === 0 ? "text-muted-foreground max-md:hidden" : diff < 0 ? "text-warning-foreground" : "text-info-foreground",
                      )}
                    >
                      {diff == null ? "—" : diff === 0 ? "Coincide" : diff < 0 ? `Falta ${formatNumber(-diff)}` : `Sobra ${formatNumber(diff)}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section aria-labelledby="conteos" className="flex flex-col gap-3">
          <h2 id="conteos" className="text-lg font-semibold">
            Conteos anteriores
          </h2>
          <DataTable
            caption={`Últimos conteos de ${warehouse.name}`}
            columns={historyColumns}
            data={history}
            getRowId={(row) => row.folio}
            onRowClick={(row) => openDocument(row.folio)}
            rowLabel={(row) => `Ver detalle de ${row.folio}`}
            renderMobileRow={(row) => (
              <span className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium">{row.folio}</span>
                  <span>{formatMoney(row.value)}</span>
                </span>
                <span className="text-label text-muted-foreground">
                  {capitalize(formatDayTime(row.day, row.minute))} · {countOf(row.counted, "contado", "contados")} · {row.differences} con diferencia
                </span>
              </span>
            )}
          />
        </section>
      </div>
    </>
  );
}
