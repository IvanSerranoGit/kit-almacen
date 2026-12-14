"use client";

import { useMemo, useState } from "react";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { capture } from "@/lib/capture";
import { useDrafts } from "@/lib/drafts";
import { ITEM_BY_SKU, TODAY, WAREHOUSE_BY_KEY, type Requisition } from "@/lib/engine";
import { countOf, formatDayTime, formatNumber, formatPercent, formatQty, unitOf } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { PageHeader } from "@/components/app/page-header";
import { QuantityInput } from "@/components/app/quantity-input";
import { StatusBadge, requisitionStatusKey, transitStatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Requisición pendiente", "Documento RQ que mandó una unidad: quién lo pidió, cuándo y qué insumos."],
  ["Pidió y central", "Lo solicitado contra lo que hay en el central. Si no alcanza, solo se puede surtir una parte."],
  ["Surtir", "La cantidad que sale. Se propone lo pedido o lo disponible y se puede corregir."],
  ["Surtir y enviar", "Crea un envío EN que sale con sus lotes y queda en tránsito hasta que la unidad lo recibe."],
];

/** Surtir requisiciones: lista de pendientes y detalle, con surtido parcial cuando no alcanza. */
export function CentralSupply() {
  const { S } = useSnapshot();
  const central = WAREHOUSE_BY_KEY.CEN;
  const openDocument = useUi((state) => state.openDocument);
  const supplies = useDrafts((state) => state.supplies);
  const setSupplied = useDrafts((state) => state.setSupplied);
  const clearSupply = useDrafts((state) => state.clearSupply);
  const [chosen, setChosen] = useState<string | null>(null);

  const waiting = useMemo(() => S.requisitions.filter((r) => r.status === "P"), [S]);
  const recent = useMemo(() => S.requisitions.filter((r) => r.status !== "P").slice(-8).reverse(), [S]);
  const selected = waiting.find((r) => r.folio === chosen) ?? waiting[0];
  const usable = (sku: string) => S.usable("CEN", sku, TODAY);
  const toSupply = (r: Requisition, sku: string, asked: number) => Math.min(supplies[r.folio]?.[sku] ?? Math.min(asked, usable(sku)), usable(sku));
  const shortOf = (r: Requisition) => r.lines.filter((l) => usable(l.sku) < l.qty).length;

  // Los renglones que no alcanzan van primero.
  const lines = selected ? [...selected.lines].sort((a, b) => Number(usable(b.sku) < b.qty) - Number(usable(a.sku) < a.qty)) : [];
  const complete = selected ? selected.lines.filter((l) => toSupply(selected, l.sku, l.qty) >= l.qty).length : 0;
  const sending = selected ? selected.lines.map((l) => ({ sku: l.sku, qty: toSupply(selected, l.sku, l.qty) })).filter((l) => l.qty > 0) : [];
  const partial = selected ? complete < selected.lines.length : false;
  const outcome = selected ? `Se surten ${complete} de ${selected.lines.length} completos · quedará «${partial ? "Surtida parcial" : "Surtida"}»` : "";

  function supply() {
    if (!selected || !sending.length) return;
    const r = selected;
    const ok = capture([{ kind: "SURT", requisition: r.folio, lines: sending, user: central.manager }], {
      message: `Requisición ${r.folio} surtida y enviada`,
      description: `${sending.length} de ${countOf(r.lines.length, "insumo", "insumos")} a ${WAREHOUSE_BY_KEY[r.warehouse].name}${partial ? " · surtida parcial" : ""}`,
    });
    if (ok) {
      clearSupply(r.folio);
      setChosen(null);
    }
  }

  const totalShort = waiting.reduce((t, r) => t + shortOf(r), 0);
  const grid = "md:grid md:grid-cols-[minmax(0,1fr)_6.5rem_5.5rem_8.5rem] md:items-center md:gap-x-4";

  return (
    <>
      <PageHeader
        title="Surtir requisiciones"
        help={HELP}
        description={
          waiting.length
            ? `${countOf(waiting.length, "requisición", "requisiciones")} por surtir${totalShort ? ` · ${countOf(totalShort, "insumo no alcanza", "insumos no alcanzan")}` : ""}`
            : "No hay requisiciones por surtir"
        }
        action={
          selected && (
            <Button size="lg" disabled={!sending.length} onClick={supply}>
              {waiting.length > 1 ? `Surtir y enviar ${selected.folio}` : "Surtir y enviar"}
            </Button>
          )
        }
        actionNote={selected && `${complete} de ${selected.lines.length} completos`}
      />

      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="flex flex-col gap-6 lg:col-span-2 lg:grid lg:grid-cols-subgrid lg:grid-rows-[auto_1fr] lg:items-start lg:gap-y-8">
          <section aria-labelledby="por-surtir" className={cn("flex flex-col gap-2.5 lg:col-start-1 lg:row-start-1", waiting.length <= 1 && "max-lg:hidden")}>
            <h2 id="por-surtir" className="font-medium">
              Por surtir ({waiting.length})
            </h2>
            {waiting.length ? (
              <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                {waiting.map((r) => {
                  const short = shortOf(r);
                  const active = r.folio === selected?.folio;
                  return (
                    <li key={r.folio}>
                      <button
                        type="button"
                        aria-current={active ? "true" : undefined}
                        onClick={() => setChosen(r.folio)}
                        className={cn(
                          "flex min-h-11 w-full flex-col gap-0.5 px-4 py-3 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                          active && "bg-primary-soft hover:bg-primary-soft",
                        )}
                      >
                        <span className={cn("font-medium", active && "text-primary")}>{r.folio}</span>
                        <span className="text-label text-muted-foreground">
                          {WAREHOUSE_BY_KEY[r.warehouse].shortName} · {formatDayTime(r.day, r.minute)}
                        </span>
                        <span className="text-label text-muted-foreground">
                          {countOf(r.lines.length, "insumo", "insumos")}
                          {short ? ` · ${short} no ${short === 1 ? "alcanza" : "alcanzan"}` : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-label text-muted-foreground">Ninguna pendiente.</p>
            )}
          </section>

          <section aria-labelledby="surtidas" className="order-last flex flex-col gap-2.5 lg:order-none lg:col-start-1 lg:row-start-2">
            <h2 id="surtidas" className="font-medium">
              Surtidas recientes
            </h2>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {recent.map((r) => {
                const asked = r.lines.reduce((t, l) => t + l.qty, 0);
                const supplied = r.lines.reduce((t, l) => t + Math.min(l.supplied, l.qty), 0);
                const shipment = S.shipments.find((e) => e.folio === r.shipment);
                return (
                  <li key={r.folio}>
                    <button
                      type="button"
                      onClick={() => openDocument(r.folio)}
                      className="flex min-h-11 w-full flex-col gap-1 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    >
                      <span className="sr-only">Ver detalle de {r.folio}. </span>
                      <span className="flex items-center justify-between gap-2">
                        <span>{r.folio}</span>
                        <StatusBadge status={shipment ? transitStatusKey(shipment.status) : requisitionStatusKey(r.status)} />
                      </span>
                      <span className="text-label text-muted-foreground">
                        {r.shipment} · surtido {formatPercent(asked ? supplied / asked : 0)}
                        {r.captured ? " · capturada" : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            {selected ? (
              <article aria-label={`Requisición ${selected.folio}`} className="overflow-hidden rounded-xl border bg-card">
                <header className="flex flex-col gap-1 px-4 py-3.5 md:px-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-semibold">
                      {selected.folio} · {WAREHOUSE_BY_KEY[selected.warehouse].name}
                    </h2>
                    <StatusBadge status="pendiente" />
                  </div>
                  <p className="text-label text-pretty text-muted-foreground">
                    Pidió {selected.user} · {formatDayTime(selected.day, selected.minute)} · {countOf(selected.lines.length, "insumo", "insumos")}
                    {selected.note ? ` · ${selected.note}` : ""}
                  </p>
                </header>
                <div aria-hidden className={cn("hidden border-y bg-muted px-5 py-2.5 text-label font-medium text-muted-foreground", grid)}>
                  <span>Insumo</span>
                  <span className="text-right">Pidió</span>
                  <span className="text-right">Central</span>
                  <span className="text-right">Surtir</span>
                </div>
                <ul aria-label={`Renglones de ${selected.folio}`} className="divide-y border-t md:border-t-0">
                  {lines.map((l) => {
                    const have = usable(l.sku);
                    const missing = l.qty - have;
                    return (
                      <li key={l.sku} className={cn("flex flex-col gap-2 px-4 py-3 md:px-5 md:py-2.5", grid)}>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <ItemButton sku={l.sku} className="font-medium md:font-normal" />
                          {missing > 0 && (
                            <span className={cn("text-label", have > 0 ? "text-warning-foreground" : "text-danger-foreground")}>
                              {have > 0 ? `No alcanza: faltan ${formatQty(l.sku, missing)}` : "Agotado en el central"}
                            </span>
                          )}
                        </div>
                        <span className="hidden text-right md:block">
                          {formatNumber(l.qty)} <span className="text-muted-foreground">{unitOf(l.sku, l.qty)}</span>
                        </span>
                        <span className="hidden text-right md:block">{formatNumber(have)}</span>
                        <div className="flex items-center justify-between gap-3 md:justify-end">
                          <span className="text-label text-muted-foreground md:hidden">
                            Pidió {formatQty(l.sku, l.qty)} · hay {formatNumber(have)}
                          </span>
                          <QuantityInput
                            label={`Surtir: ${ITEM_BY_SKU[l.sku].name}`}
                            value={toSupply(selected, l.sku, l.qty)}
                            max={have}
                            disabled={have <= 0}
                            onChange={(qty) => setSupplied(selected.folio, l.sku, qty)}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <footer className="flex flex-col gap-0.5 border-t px-4 py-3 text-label text-muted-foreground md:px-5">
                  <p aria-live="polite" className={cn(partial && "text-warning-foreground")}>
                    {outcome}
                  </p>
                  <p>Sale primero el lote que caduca antes · llega a la unidad mañana</p>
                </footer>
              </article>
            ) : (
              <div className="rounded-xl border bg-card">
                <EmptyState icon={CircleCheck} title="No hay requisiciones por surtir" description="Las unidades piden en sus días de pedido. Cuando llegue una, aparecerá aquí." />
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
