"use client";

import { cn } from "@/lib/utils";
import { MOVEMENT_LABEL } from "@/lib/activity";
import {
  AREA_BY_KEY,
  CATEGORIES,
  ITEM_BY_SKU,
  SUPPLIER_BY_KEY,
  WAREHOUSES,
  WAREHOUSE_BY_KEY,
  stockKey,
  type Movement,
} from "@/lib/engine";
import { formatCoverDays, formatDay, formatMinute, formatMoneyExact, formatNumber, unitOf } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { StatusBadge, stockStatusKey } from "@/components/app/status-badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const MOVEMENT_LIMIT = 40;
const OUTGOING: Movement["type"][] = ["SAL", "ENV", "AJS"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="font-medium">{title}</h3>
      {children}
    </section>
  );
}

/** Kardex de un insumo en un panel lateral: existencia por almacén, lotes y últimos movimientos. */
export function KardexSheet({ role }: { role: Role }) {
  const sku = useUi((state) => state.kardexSku);
  const close = useUi((state) => state.closeKardex);
  const { S, C } = useSnapshot();
  const item = sku ? ITEM_BY_SKU[sku] : undefined;
  const here = role.warehouse;

  const lots = item ? C.lots.filter((l) => l.sku === item.sku && (!here || l.warehouse === here)) : [];
  const movements = item
    ? S.movements
        .filter((m) => m.sku === item.sku && (!here || m.warehouse === here || m.dest === here))
        .sort((x, y) => y.day - x.day || y.minute - x.minute || y.id - x.id)
        .slice(0, MOVEMENT_LIMIT)
    : [];

  return (
    <Sheet open={!!item} onOpenChange={(open) => !open && close()}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {item && (
          <>
            <SheetHeader className="gap-1 border-b p-5">
              <SheetTitle className="pr-8 text-lg font-semibold">{item.name}</SheetTitle>
              <SheetDescription>
                {item.sku} · {CATEGORIES[item.category].name} · se maneja por {item.unit}
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-7 overflow-y-auto p-5">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-label sm:grid-cols-3">
                <div>
                  <dt className="text-muted-foreground">Proveedor</dt>
                  <dd>{SUPPLIER_BY_KEY[item.supplier].name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Entrega</dt>
                  <dd>{SUPPLIER_BY_KEY[item.supplier].leadTime} días</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Empaque de compra</dt>
                  <dd>
                    {formatNumber(item.pack)} {unitOf(item.sku, item.pack)} · {formatMoneyExact(item.cost)} por {item.unit}
                  </dd>
                </div>
              </dl>

              <Section title="Existencia por almacén">
                <ul className="divide-y overflow-hidden rounded-lg border">
                  {WAREHOUSES.map((w) => {
                    const row = C.stock[stockKey(w.key, item.sku)];
                    return (
                      <li
                        key={w.key}
                        aria-current={w.key === here ? "true" : undefined}
                        className={cn("flex items-center gap-3 px-3 py-2.5", w.key === here && "bg-primary-soft")}
                      >
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className={cn("truncate", w.key === here && "font-medium")}>{w.name}</span>
                          <span className="text-label text-muted-foreground">
                            {row.total <= 0 ? "Sin existencia" : Number.isFinite(row.coverDays) ? `Alcanza ${formatCoverDays(row.coverDays)}` : "Sin consumo"}
                            {row.pending > 0 ? ` · ${formatNumber(row.pending)} por llegar` : ""}
                          </span>
                        </span>
                        <span className="text-right whitespace-nowrap">
                          {formatNumber(row.total)} <span className="text-muted-foreground">{unitOf(item.sku, row.total)}</span>
                        </span>
                        <StatusBadge status={stockStatusKey(row.status)} />
                      </li>
                    );
                  })}
                </ul>
              </Section>

              <Section title={here ? `Lotes en ${WAREHOUSE_BY_KEY[here].name}` : "Lotes en la red"}>
                {lots.length ? (
                  <ul className="divide-y overflow-hidden rounded-lg border">
                    {lots.map((lot) => (
                      <li key={lot.warehouse + lot.lot} className="flex items-center gap-3 px-3 py-2.5">
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span>
                            {lot.lot}
                            {!here && <span className="text-muted-foreground"> · {WAREHOUSE_BY_KEY[lot.warehouse].shortName}</span>}
                          </span>
                          <span className="text-label text-muted-foreground">Caduca {formatDay(lot.expiry, "medium")}</span>
                        </span>
                        {lot.daysLeft < 0 ? (
                          <StatusBadge status="vencido" />
                        ) : lot.daysLeft <= 30 ? (
                          <StatusBadge status="por-vencer" />
                        ) : null}
                        <span className="text-right whitespace-nowrap">
                          {formatNumber(lot.qty)} <span className="text-muted-foreground">{unitOf(item.sku, lot.qty)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">Sin existencia.</p>
                )}
              </Section>

              <Section title={`Últimos ${movements.length} movimientos`}>
                <ul className="divide-y overflow-hidden rounded-lg border">
                  {movements.map((m) => {
                    const incomingHere = !!here && m.dest === here;
                    const out = OUTGOING.includes(m.type) && !incomingHere;
                    const sign = m.type === "DIF" ? "" : out ? "−" : "+";
                    const where = m.type === "ENV" ? `a ${WAREHOUSE_BY_KEY[m.dest!].shortName}` : m.area ? AREA_BY_KEY[m.area].name : WAREHOUSE_BY_KEY[m.warehouse].shortName;
                    return (
                      <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate">
                            {MOVEMENT_LABEL[m.type]} <span className="text-muted-foreground">· {where}</span>
                          </span>
                          <span className="truncate text-label text-muted-foreground">
                            {formatDay(m.day)} {formatMinute(m.minute)} · {m.folio}
                          </span>
                        </span>
                        <span className="flex flex-col items-end whitespace-nowrap">
                          <span>
                            {sign} {formatNumber(m.qty)}
                          </span>
                          {!(m.type === "ENV" && incomingHere) && (
                            <span className="text-label text-muted-foreground">Saldo {formatNumber(m.balance)}</span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
