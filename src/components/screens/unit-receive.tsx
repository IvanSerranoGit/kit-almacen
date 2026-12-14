"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { capture } from "@/lib/capture";
import { useDrafts } from "@/lib/drafts";
import { ITEM_BY_SKU, WAREHOUSE_BY_KEY, type Shipment } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatNumber, formatQty, plural, unitOf } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { PageHeader } from "@/components/app/page-header";
import { QuantityInput } from "@/components/app/quantity-input";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Envío en tránsito", "Lo que el central ya mandó a esta unidad, con la requisición de origen y quién lo surtió."],
  ["Lote y caducidad", "Los lotes viajan con su fecha; al recibir entran tal cual a la existencia de la unidad."],
  ["Llegó", "Viene cargado con lo enviado. Si llegó menos, baja la cantidad y la diferencia queda registrada."],
  ["Confirmar recepción", "Crea un folio RE y suma la existencia. Las diferencias quedan como renglón informativo para aclarar con el central."],
];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const differencesOf = (e: Shipment) => e.lines.filter((l) => (l.received ?? l.qty) < l.qty);

const columns = createColumns<Shipment>();
const historyColumns = columns.columns([
  columns.accessor("folio", { header: "Envío", enableSorting: false }),
  columns.accessor("requisition", { header: "Requisición", enableSorting: false, meta: { wideOnly: true } }),
  columns.accessor("day", { header: "Salió", enableSorting: false, cell: (cell) => capitalize(formatDayTime(cell.getValue(), cell.row.original.minute)) }),
  columns.accessor((row) => row.receivedDay ?? 0, {
    id: "received",
    header: "Llegó",
    enableSorting: false,
    cell: (cell) => capitalize(formatDayTime(cell.row.original.receivedDay ?? 0, cell.row.original.receivedMinute ?? 0)),
  }),
  columns.accessor((row) => differencesOf(row).length, {
    id: "differences",
    header: "Diferencias",
    enableSorting: false,
    cell: (cell) => {
      const diffs = differencesOf(cell.row.original);
      if (!diffs.length) return <span className="text-muted-foreground">Sin diferencias</span>;
      return (
        <span className="text-warning-foreground">
          {diffs.length === 1 ? `Faltó ${formatQty(diffs[0].sku, diffs[0].qty - (diffs[0].received ?? 0))}` : `${diffs.length} insumos incompletos`}
        </span>
      );
    },
  }),
  columns.accessor("status", { header: "Estado", enableSorting: false, cell: () => <StatusBadge status="recibido" /> }),
]);

interface ShipmentCardProps {
  shipment: Shipment;
  received(sku: string): number;
  onReceived(sku: string, qty: number): void;
  /** Botón propio de la tarjeta (el primer envío usa el del encabezado). */
  onConfirm?(): void;
}

/** Un envío por confirmar: lo enviado, lo que llegó y la diferencia en vivo. */
function ShipmentCard({ shipment: e, received, onReceived, onConfirm }: ShipmentCardProps) {
  const diffs = e.lines.filter((l) => received(l.sku) < l.qty).length;
  const grid = "md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_6.5rem_8.5rem_7.5rem] md:items-center md:gap-x-4";
  return (
    <article aria-label={`Envío ${e.folio}`} className="overflow-hidden rounded-xl border bg-card">
      <header className="flex flex-col gap-1 px-4 py-3.5 md:px-5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold">{e.folio}</h2>
          <StatusBadge status="en-transito" />
        </div>
        <p className="text-label text-pretty text-muted-foreground">
          De {e.requisition} · salió {formatDayTime(e.day, e.minute)} · surtió {e.user}
        </p>
      </header>
      <div aria-hidden className={cn("hidden border-y bg-muted px-5 py-2.5 text-label font-medium text-muted-foreground", grid)}>
        <span>Insumo</span>
        <span>Lote y caducidad</span>
        <span className="text-right">Enviado</span>
        <span className="text-right">Llegó</span>
        <span className="text-right">Diferencia</span>
      </div>
      <ul aria-label={`Renglones del envío ${e.folio}`} className="divide-y border-t md:border-t-0">
        {e.lines.map((l) => {
          const item = ITEM_BY_SKU[l.sku];
          const arrived = received(l.sku);
          const missing = l.qty - arrived;
          return (
            <li key={l.sku} className={cn("flex flex-col gap-2 px-4 py-3 md:px-5 md:py-2.5", grid)}>
              <ItemButton sku={l.sku} className="font-medium md:font-normal" />
              <ul className="flex flex-col text-label text-muted-foreground">
                {l.lots.map((p) => (
                  <li key={p.lot}>
                    {p.lot} · caduca {formatDay(p.expiry, "medium")}
                  </li>
                ))}
              </ul>
              <span className="hidden text-right md:block">
                {formatNumber(l.qty)} <span className="text-muted-foreground">{unitOf(l.sku, l.qty)}</span>
              </span>
              <div className="flex items-center justify-between gap-3 md:justify-end">
                <span className="text-label text-muted-foreground md:hidden">Enviado {formatQty(l.sku, l.qty)}</span>
                <QuantityInput label={`Llegó: ${item.name}`} value={arrived} max={l.qty} onChange={(qty) => onReceived(l.sku, qty)} />
              </div>
              <span aria-live="polite" className={cn("text-label md:text-right md:text-sm", missing > 0 ? "text-warning-foreground" : "text-muted-foreground max-md:hidden")}>
                {missing > 0 ? `Faltó ${formatQty(l.sku, missing)}` : "—"}
              </span>
            </li>
          );
        })}
      </ul>
      <footer className="flex flex-col gap-3 border-t px-4 py-3 md:flex-row md:items-center md:justify-between md:px-5">
        <p className="text-label text-muted-foreground">
          {countOf(e.lines.length, "renglón", "renglones")} · {diffs ? `${diffs} con diferencia` : "sin diferencias"} · al confirmar entra a la existencia
        </p>
        {onConfirm && (
          <Button size="lg" variant="secondary" onClick={onConfirm}>
            Confirmar recepción de {e.folio}
          </Button>
        )}
      </footer>
    </article>
  );
}

/** Recibir envíos: confirmar lo que llegó, con diferencias, más el historial. */
export function UnitReceive({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const key = role.warehouse!;
  const unit = WAREHOUSE_BY_KEY[key];
  const openDocument = useUi((state) => state.openDocument);
  const receipts = useDrafts((state) => state.receipts);
  const setReceived = useDrafts((state) => state.setReceived);
  const clearReceipt = useDrafts((state) => state.clearReceipt);

  const arriving = useMemo(() => S.shipments.filter((e) => e.status === "T" && e.dest === key), [S, key]);
  const history = useMemo(() => S.shipments.filter((e) => e.status === "R" && e.dest === key).slice(-8).reverse(), [S, key]);
  const toRequest = C.requestSuggestions[key]?.length ?? 0;
  const receivedOf = (e: Shipment) => (sku: string) => receipts[e.folio]?.[sku] ?? e.lines.find((l) => l.sku === sku)!.qty;

  function confirm(e: Shipment) {
    const received = receivedOf(e);
    const lines = e.lines.map((l) => ({ sku: l.sku, qty: Math.min(l.qty, received(l.sku)) }));
    const diffs = lines.filter((l, i) => l.qty < e.lines[i].qty).length;
    const ok = capture([{ kind: "RCU", shipment: e.folio, lines, user: unit.manager }], {
      message: ({ S: next }) => `Recepción ${next.shipments.find((x) => x.folio === e.folio)?.receiptFolio} confirmada`,
      description: diffs ? `${e.folio} con ${countOf(diffs, "diferencia", "diferencias")}` : `${e.folio} llegó completo`,
    });
    if (ok) clearReceipt(e.folio);
  }

  const first = arriving[0];
  const firstDiffs = first ? first.lines.filter((l) => receivedOf(first)(l.sku) < l.qty).length : 0;

  return (
    <>
      <PageHeader
        title="Recibir envíos"
        help={HELP}
        description={
          arriving.length
            ? `${countOf(arriving.length, "envío", "envíos")} del central por confirmar`
            : "No hay envíos en camino"
        }
        action={
          first && (
            <Button size="lg" onClick={() => confirm(first)}>
              {arriving.length > 1 ? `Confirmar recepción de ${first.folio}` : "Confirmar recepción"}
            </Button>
          )
        }
        actionNote={first && `${countOf(first.lines.length, "renglón", "renglones")} · ${firstDiffs ? `${firstDiffs} con diferencia` : "sin diferencias"}`}
      />

      <div className="flex flex-col gap-8 md:gap-10">
        {arriving.length ? (
          <div className="flex flex-col gap-5">
            {arriving.map((e, index) => (
              <ShipmentCard
                key={e.folio}
                shipment={e}
                received={receivedOf(e)}
                onReceived={(sku, qty) => setReceived(e.folio, sku, qty)}
                onConfirm={index > 0 ? () => confirm(e) : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState
              icon={Truck}
              title="No hay envíos en camino"
              description="Cuando el central surta tu pedido aparecerá aquí."
              action={
                toRequest > 0 && (
                  <Button asChild size="lg" variant="outline">
                    <Link href={screenHref(role.key, "pedir")}>
                      Hacer pedido · {toRequest} {plural(toRequest, "insumo", "insumos")}
                    </Link>
                  </Button>
                )
              }
            />
          </div>
        )}

        <section aria-labelledby="recepciones" className="flex flex-col gap-3">
          <h2 id="recepciones" className="text-lg font-semibold">
            Recepciones anteriores
          </h2>
          <DataTable
            caption={`Últimas recepciones de ${unit.name}`}
            columns={historyColumns}
            data={history}
            getRowId={(row) => row.folio}
            onRowClick={(row) => openDocument(row.folio)}
            rowLabel={(row) => `Ver detalle de ${row.folio}`}
            renderMobileRow={(row) => {
              const diffs = differencesOf(row);
              return (
                <span className="flex flex-col gap-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-medium">{row.folio}</span>
                    <StatusBadge status="recibido" />
                  </span>
                  <span className="text-label text-muted-foreground">
                    Llegó {formatDayTime(row.receivedDay ?? 0, row.receivedMinute ?? 0)} · {diffs.length ? `${countOf(diffs.length, "diferencia", "diferencias")}` : "sin diferencias"}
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
