"use client";

import { useMemo, useState } from "react";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { capture } from "@/lib/capture";
import { ITEM_BY_SKU, PURCHASING_USER, SUPPLIER_BY_KEY, TODAY, WAREHOUSE_BY_KEY, type PurchaseOrder, type SupplierKey } from "@/lib/engine";
import { countOf, formatCoverDays, formatDay, formatDecimal, formatMoney, formatNumber, formatQty, plural, unitOf } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { CheckToggle } from "@/components/app/check-toggle";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { PageHeader } from "@/components/app/page-header";
import { Term } from "@/components/app/term";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Compras sugeridas", "Insumos cuya existencia en toda la red, más lo que viene en camino, ya no cubre la entrega del proveedor más 17 días (7 de revisión y 10 de seguridad)."],
  ["Sugerido", "Lo que falta para llegar al máximo (reorden más 21 días de consumo), redondeado al empaque de compra."],
  ["Generar órdenes", "Crea una orden de compra por proveedor con los insumos marcados."],
  ["Cuándo comprar", "El día en que cada insumo tocará su punto de reorden si el consumo sigue igual."],
  ["Recibir compra", "Registra la entrada al central con lote y caducidad."],
];

const amountOf = (o: PurchaseOrder) => o.lines.reduce((t, l) => t + l.qty * l.cost, 0);
const linesText = (o: PurchaseOrder) =>
  o.lines.slice(0, 2).map((l) => `${ITEM_BY_SKU[l.sku].name} (${formatNumber(l.qty)})`).join(", ") + (o.lines.length > 2 ? ` y ${o.lines.length - 2} más` : "");
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const columns = createColumns<PurchaseOrder>();
const receivedColumns = columns.columns([
  columns.accessor("folio", {
    header: "Folio",
    enableSorting: false,
    cell: (cell) => (
      <span className="whitespace-nowrap">
        {cell.getValue()}
        {cell.row.original.captured && <span className="text-xs text-muted-foreground"> · capturada</span>}
      </span>
    ),
  }),
  columns.accessor((row) => SUPPLIER_BY_KEY[row.supplier].name, { id: "supplier", header: "Proveedor", enableSorting: false }),
  columns.accessor("day", { header: "Fecha", enableSorting: false, cell: (cell) => formatDay(cell.getValue()) }),
  columns.accessor((row) => linesText(row), {
    id: "lines",
    header: "Partidas",
    enableSorting: false,
    meta: { wideOnly: true },
    cell: (cell) => <span className="block max-w-72 truncate">{cell.getValue()}</span>,
  }),
  columns.accessor((row) => amountOf(row), { id: "amount", header: "Importe", enableSorting: false, meta: { align: "right" }, cell: (cell) => formatMoney(cell.getValue()) }),
  columns.accessor((row) => row.receivedDay ?? 0, {
    id: "received",
    header: "Llegada",
    enableSorting: false,
    cell: (cell) => {
      const o = cell.row.original;
      const late = (o.receivedDay ?? o.etaDay) - o.etaDay;
      return (
        <span className="flex flex-col">
          <span>Recibida {formatDay(o.receivedDay ?? o.etaDay)}</span>
          {late > 0 && (
            <span className="text-xs text-warning-foreground">
              {late} {plural(late, "día", "días")} tarde
            </span>
          )}
        </span>
      );
    },
  }),
]);

/** Compras: sugeridas, calendario de 14 días, generar órdenes por proveedor y recibir compras. */
export function CentralPurchases() {
  const { S, C } = useSnapshot();
  const central = WAREHOUSE_BY_KEY.CEN;
  const openDocument = useUi((state) => state.openDocument);
  // Todas las sugeridas entran marcadas; aquí se guarda lo que se desmarca.
  const [excluded, setExcluded] = useState<string[]>([]);

  const suggestions = C.purchaseSuggestions;
  const selected = suggestions.filter((r) => !excluded.includes(r.sku));
  const supplierCount = new Set(selected.map((r) => r.supplier)).size;
  const selectedAmount = selected.reduce((t, r) => t + r.amount, 0);

  const calendar = useMemo(() => {
    const byDay = new Map<number, typeof C.upcomingPurchases>();
    for (const row of C.upcomingPurchases) byDay.set(row.daysToReorder, [...(byDay.get(row.daysToReorder) ?? []), row]);
    return [...byDay.entries()].sort((a, b) => a[0] - b[0]);
  }, [C]);
  const onOrder = useMemo(() => S.purchaseOrders.filter((o) => o.status === "T").sort((a, b) => a.etaDay - b.etaDay), [S]);
  const received = useMemo(() => S.purchaseOrders.filter((o) => o.status === "R").sort((a, b) => (b.receivedDay ?? 0) - (a.receivedDay ?? 0) || b.day - a.day).slice(0, 10), [S]);

  function generate() {
    if (!selected.length) return;
    const bySupplier = new Map<SupplierKey, { sku: string; qty: number }[]>();
    for (const r of selected) bySupplier.set(r.supplier, [...(bySupplier.get(r.supplier) ?? []), { sku: r.sku, qty: r.suggestedQty }]);
    const ops = [...bySupplier.entries()].map(([supplier, lines]) => ({ kind: "OC" as const, supplier, lines, user: PURCHASING_USER }));
    const ok = capture(ops, {
      message: `Se ${ops.length === 1 ? "generó 1 orden" : `generaron ${ops.length} órdenes`} de compra`,
      description: `${countOf(selected.length, "insumo", "insumos")} · ${formatMoney(selectedAmount)}`,
    });
    if (ok) setExcluded([]);
  }

  function receive(o: PurchaseOrder) {
    // Igual que la demo original: al recibir se asigna un lote nuevo y su caducidad según la vida útil.
    const lots = o.lines.map((l) => ({
      lot: `L2612-${1000 + Math.floor(Math.random() * 9000)}`,
      expiry: TODAY + Math.round(ITEM_BY_SKU[l.sku].shelfLifeMonths * 30 * 0.85),
    }));
    capture([{ kind: "REC", purchaseOrder: o.folio, lots, user: central.manager }], {
      message: `Compra ${o.folio} recibida`,
      description: `${countOf(o.lines.length, "partida entró", "partidas entraron")} al Almacén Central`,
    });
  }

  const grid = "lg:grid lg:grid-cols-[1.75rem_minmax(0,1.4fr)_minmax(0,1fr)_5rem_5.5rem_5rem_5rem_6.5rem_5.5rem_5rem] lg:items-center lg:gap-x-3";

  return (
    <>
      <PageHeader
        title="Compras"
        help={HELP}
        description={
          suggestions.length
            ? `${countOf(suggestions.length, "insumo tocó", "insumos tocaron")} su punto de reorden · ${countOf(onOrder.length, "orden", "órdenes")} en camino`
            : `Sin compras por hacer hoy · ${countOf(onOrder.length, "orden", "órdenes")} en camino`
        }
        action={
          <Button size="lg" disabled={!selected.length} onClick={generate}>
            {selected.length ? `Generar ${countOf(supplierCount, "orden", "órdenes")} · ${formatMoney(selectedAmount)}` : "Generar órdenes"}
          </Button>
        }
        actionNote={suggestions.length > 0 && `${selected.length} de ${countOf(suggestions.length, "insumo marcado", "insumos marcados")}`}
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="sugeridas" className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="sugeridas" className="text-lg font-semibold">
              Compras sugeridas hoy
            </h2>
            <p className="text-label text-pretty text-muted-foreground">
              <Term help="Consumo de la red × (días de entrega del proveedor + 7 de revisión semanal + 10 de seguridad).">Punto de reorden</Term> de la red: se compra cuando la existencia más lo que viene en camino ya no lo cubre
            </p>
          </div>
          {suggestions.length ? (
            <div className="overflow-hidden rounded-xl border bg-card">
              <div aria-hidden className={cn("hidden border-b bg-muted px-5 py-2.5 text-label font-medium text-muted-foreground", grid)}>
                <span />
                <span>Insumo</span>
                <span>Proveedor</span>
                <span className="text-right">Consumo red</span>
                <span className="text-right">Existencia red</span>
                <span className="text-right">En camino</span>
                <span className="text-right">Reorden</span>
                <span className="text-right">Sugerido</span>
                <span className="text-right">Importe</span>
                <span className="text-right">Alcanza</span>
              </div>
              <ul aria-label="Compras sugeridas" className="divide-y">
                {suggestions.map((r) => {
                  const item = ITEM_BY_SKU[r.sku];
                  const supplier = SUPPLIER_BY_KEY[r.supplier];
                  const checked = !excluded.includes(r.sku);
                  return (
                    <li key={r.sku} className={cn("flex gap-2 px-3 py-3 md:px-4 lg:px-5 lg:py-2", grid)}>
                      <CheckToggle
                        label={`Incluir ${item.name}`}
                        checked={checked}
                        onChange={(next) => setExcluded(next ? excluded.filter((sku) => sku !== r.sku) : [...excluded, r.sku])}
                        className="lg:-ml-1.5"
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-1 lg:contents">
                        <ItemButton sku={r.sku} className="font-medium lg:font-normal" />
                        <span className="flex flex-col text-label lg:text-sm">
                          <span className="max-lg:text-muted-foreground">{supplier.name}</span>
                          <span className="text-xs text-muted-foreground max-lg:hidden">entrega en {r.leadTime} días</span>
                        </span>
                        <span className="hidden text-right lg:block">{formatDecimal(r.dailyUse)}</span>
                        <span className="hidden text-right lg:block">{formatNumber(r.position)}</span>
                        <span className="hidden text-right lg:block">{formatNumber(r.onOrder)}</span>
                        <span className="hidden text-right lg:block">{formatNumber(r.reorderPoint)}</span>
                        <span className="hidden text-right font-medium whitespace-nowrap lg:block">
                          {formatNumber(r.suggestedQty)} <span className="font-normal text-muted-foreground">{unitOf(r.sku, r.suggestedQty)}</span>
                        </span>
                        <span className="hidden text-right lg:block">{formatMoney(r.amount)}</span>
                        <span className="hidden text-right lg:block">{formatCoverDays(r.coverDays)}</span>
                        <span className="text-label lg:hidden">
                          Comprar {formatQty(r.sku, r.suggestedQty)} · {formatMoney(r.amount)}
                        </span>
                        <span className="text-label text-muted-foreground lg:hidden">
                          Hay {formatNumber(r.position)} en la red · alcanza {formatCoverDays(r.coverDays)} · entrega en {r.leadTime} días
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="No hay compras por hacer hoy" description="Ningún insumo ha tocado su punto de reorden. Abajo está cuándo tocará comprar cada uno." className="py-7" />
            </div>
          )}
        </section>

        <section aria-labelledby="por-recibir" className="flex flex-col gap-3">
          <h2 id="por-recibir" className="text-lg font-semibold">
            Órdenes en camino
          </h2>
          {onOrder.length ? (
            <ul aria-label="Órdenes en camino" className="divide-y overflow-hidden rounded-xl border bg-card">
              {onOrder.map((o) => {
                const late = TODAY - o.etaDay;
                return (
                  <li key={o.folio} className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:gap-4 md:px-5">
                    <button
                      type="button"
                      onClick={() => openDocument(o.folio)}
                      className="flex min-h-11 min-w-0 flex-1 flex-col gap-0.5 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="sr-only">Ver detalle de {o.folio}. </span>
                      <span className="font-medium">
                        {o.folio} · {SUPPLIER_BY_KEY[o.supplier].name}
                        {o.captured && <span className="text-xs font-normal text-muted-foreground"> · capturada</span>}
                      </span>
                      <span className="truncate text-label text-muted-foreground">
                        {linesText(o)} · {formatMoney(amountOf(o))}
                      </span>
                    </button>
                    <span className={cn("text-label whitespace-nowrap", late > 0 ? "text-warning-foreground" : late === 0 ? "text-foreground" : "text-muted-foreground")}>
                      {late > 0 ? `Atrasada ${late} ${plural(late, "día", "días")}` : late === 0 ? "Llega hoy" : `Estimada ${formatDay(o.etaDay)}`}
                    </span>
                    <Button size="lg" variant={late >= 0 ? "secondary" : "outline"} onClick={() => receive(o)} aria-label={`Recibir compra ${o.folio}`}>
                      Recibir compra
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="No hay órdenes en camino" description="Cuando generes una orden de compra aparecerá aquí hasta que se reciba." className="py-7" />
            </div>
          )}
        </section>

        <section aria-labelledby="calendario" className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="calendario" className="text-lg font-semibold">
              Cuándo comprar en los próximos 14 días
            </h2>
            <p className="text-label text-muted-foreground">Día en que cada insumo tocará su punto de reorden si el consumo sigue igual</p>
          </div>
          {calendar.length ? (
            <dl className="divide-y overflow-hidden rounded-xl border bg-card">
              {calendar.map(([days, rows]) => (
                <div key={days} className="flex flex-col gap-1 px-4 py-3 md:grid md:grid-cols-[9rem_minmax(0,1fr)] md:gap-4 md:px-5">
                  <dt className="font-medium">{days === 0 ? "Hoy" : days === 1 ? "Mañana" : capitalize(formatDay(TODAY + days, "short"))}</dt>
                  <dd>
                    <ul className="flex flex-col gap-0.5">
                      {rows.map((r) => (
                        <li key={r.sku} className="flex flex-wrap items-baseline gap-x-2">
                          <ItemButton sku={r.sku} />
                          <span className="text-label text-muted-foreground">{SUPPLIER_BY_KEY[r.supplier].name}</span>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="Ninguna compra en 14 días" description="La existencia de la red cubre el punto de reorden de todos los insumos." className="py-7" />
            </div>
          )}
        </section>

        <section aria-labelledby="recibidas" className="flex flex-col gap-3">
          <h2 id="recibidas" className="text-lg font-semibold">
            Órdenes recibidas
          </h2>
          <DataTable
            caption="Últimas órdenes de compra recibidas"
            columns={receivedColumns}
            data={received}
            getRowId={(row) => row.folio}
            onRowClick={(row) => openDocument(row.folio)}
            rowLabel={(row) => `Ver detalle de ${row.folio}`}
            renderMobileRow={(row) => {
              const late = (row.receivedDay ?? row.etaDay) - row.etaDay;
              return (
                <span className="flex flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{row.folio}</span>
                    <span>{formatMoney(amountOf(row))}</span>
                  </span>
                  <span className="text-label text-muted-foreground">
                    {SUPPLIER_BY_KEY[row.supplier].name} · recibida {formatDay(row.receivedDay ?? row.etaDay)}
                    {late > 0 ? ` · ${late} ${plural(late, "día", "días")} tarde` : ""}
                    {row.captured ? " · capturada" : ""}
                  </span>
                </span>
              );
            }}
          />
        </section>
      </div>
    </>
  );
}
