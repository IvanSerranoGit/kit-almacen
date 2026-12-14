"use client";

import { useMemo, useState } from "react";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { capture } from "@/lib/capture";
import { ITEM_BY_SKU, WAREHOUSE_BY_KEY, type LotRow, type WarehouseKey } from "@/lib/engine";
import { countOf, formatDay, formatMoney, formatNumber, formatQty, plural, unitOf } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Lotes por caducar", "Cada lote con su fecha de caducidad y los días que le quedan."],
  ["Primero en caducar, primero en salir", "Las entregas y los envíos toman siempre el lote que caduca antes, para reducir mermas."],
  ["Dar de baja", "Un lote vencido ya no se entrega: el almacén lo saca de la existencia como baja por caducidad, aquí o en Conteo y bajas."],
];

type Range = "0" | "30" | "90" | "180" | "all";
const RANGE_OPTIONS: { value: Range; label: string }[] = [
  { value: "0", label: "Vencidos" },
  { value: "30", label: "Caducan en 30 días o menos" },
  { value: "90", label: "Caducan en 90 días o menos" },
  { value: "180", label: "Caducan en 180 días o menos" },
  { value: "all", label: "Todos los lotes" },
];

/** Caducidades de un almacén, o de toda la red si no se indica uno. */
export function ExpiryScreen({ warehouse: key }: { warehouse?: WarehouseKey }) {
  const { C } = useSnapshot();
  const [range, setRange] = useState<Range>("90");
  const scope = key ? WAREHOUSE_BY_KEY[key].name : "Toda la red";

  const own = useMemo(() => C.lots.filter((l) => !key || l.warehouse === key), [C, key]);
  const rows = own.filter((l) => (range === "all" ? true : range === "0" ? l.daysLeft < 0 : l.daysLeft <= Number(range)));
  const expired = own.filter((l) => l.daysLeft < 0).length;

  function writeOff(lot: LotRow) {
    capture([{ kind: "BAJA", warehouse: lot.warehouse, sku: lot.sku, lot: lot.lot, user: WAREHOUSE_BY_KEY[lot.warehouse].manager }], {
      message: `Lote ${lot.lot} dado de baja`,
      description: `${formatQty(lot.sku, lot.qty)} de ${ITEM_BY_SKU[lot.sku].name}`,
    });
  }

  const grid = "lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_7rem_6rem_9.5rem] lg:items-center lg:gap-x-4";

  return (
    <>
      <PageHeader
        title="Caducidades"
        help={HELP}
        description={`${scope} · ${expired ? countOf(expired, "lote vencido", "lotes vencidos") + " por dar de baja" : "sin lotes vencidos"}`}
      />
      <FilterBar label="Filtro de caducidades">
        <FilterSelect label="Mostrar" value={range} onChange={setRange} options={RANGE_OPTIONS} className="col-span-2 md:w-72" />
        <p aria-live="polite" className="col-span-2 text-label text-muted-foreground md:pb-2">
          {countOf(rows.length, "lote", "lotes")} · {formatMoney(rows.reduce((t, l) => t + l.value, 0))}
        </p>
      </FilterBar>

      {rows.length ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div aria-hidden className={cn("hidden border-b bg-muted px-5 py-2.5 text-label font-medium text-muted-foreground", grid)}>
            <span>Insumo</span>
            <span>Lote y caducidad</span>
            <span className="text-right">Cantidad</span>
            <span className="text-right">Valor</span>
            <span className="text-right">Días</span>
          </div>
          <ul aria-label={`Lotes de ${scope}`} className="divide-y">
            {rows.map((lot) => (
              <li key={lot.warehouse + lot.sku + lot.lot} className={cn("flex flex-col gap-1.5 px-4 py-3 lg:px-5 lg:py-2", grid)}>
                <div className="flex min-w-0 flex-col">
                  <ItemButton sku={lot.sku} className="font-medium lg:font-normal" />
                  {!key && <span className="text-xs text-muted-foreground">{WAREHOUSE_BY_KEY[lot.warehouse].name}</span>}
                </div>
                <span className="text-label text-muted-foreground lg:text-sm">
                  {lot.lot} · {lot.daysLeft < 0 ? "caducó" : "caduca"} {formatDay(lot.expiry, "medium")}
                </span>
                <span className="hidden text-right whitespace-nowrap lg:block">
                  {formatNumber(lot.qty)} <span className="text-muted-foreground">{unitOf(lot.sku, lot.qty)}</span>
                </span>
                <span className="hidden text-right lg:block">{formatMoney(lot.value)}</span>
                <span className="text-label text-muted-foreground lg:hidden">
                  {formatQty(lot.sku, lot.qty)} · {formatMoney(lot.value)}
                </span>
                <div className="flex items-center justify-between gap-3 lg:justify-end">
                  {lot.daysLeft < 0 && !key ? (
                    // Dirección solo consulta: la baja la registra el almacén.
                    <StatusBadge status="vencido" />
                  ) : lot.daysLeft < 0 ? (
                    <>
                      <StatusBadge status="vencido" className="lg:hidden" />
                      <Button size="lg" variant="outline" onClick={() => writeOff(lot)} aria-label={`Dar de baja el lote ${lot.lot} de ${ITEM_BY_SKU[lot.sku].name}`}>
                        Dar de baja
                      </Button>
                    </>
                  ) : lot.daysLeft <= 30 ? (
                    <StatusBadge status="por-vencer" label={`${lot.daysLeft} ${plural(lot.daysLeft, "día", "días")}`} />
                  ) : (
                    <span className="text-label lg:text-sm">
                      {formatNumber(lot.daysLeft)} <span className="text-muted-foreground">días</span>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={CircleCheck}
            title="Sin lotes en este rango"
            description={range === "0" ? "No hay lotes vencidos por dar de baja." : "Ningún lote caduca en ese plazo."}
            action={
              range !== "all" && (
                <Button variant="outline" size="lg" onClick={() => setRange("all")}>
                  Ver todos los lotes
                </Button>
              )
            }
          />
        </div>
      )}
    </>
  );
}
