"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CircleCheck, ClipboardCheck, ClipboardList, PackageOpen, ShoppingCart, Truck } from "lucide-react";
import { listDocuments } from "@/lib/activity";
import { ITEMS, ITEM_BY_SKU, SUPPLIER_BY_KEY, TODAY, WAREHOUSE_BY_KEY, stockKey } from "@/lib/engine";
import { countOf, formatCoverDays, formatDay, formatDayTime, formatMoney, formatNumber, formatPercent, plural, unitOf } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { ActivityFeed } from "@/components/app/activity-feed";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { PendingList, type PendingItem } from "@/components/app/pending-list";
import { ProcessRail, type ProcessStep } from "@/components/app/process-rail";
import { StatusBadge, stockStatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Pendientes de hoy", "Requisiciones por surtir, compras por hacer y órdenes que llegan hoy o vienen atrasadas."],
  ["Proceso del central", "Recibir pedidos, surtir, comprar, recibir compras y contar. El nodo relleno marca dónde hay algo por hacer."],
  ["Nivel de servicio", "Porcentaje de lo que pidieron las unidades en 30 días que el central sí pudo surtir."],
  ["Requieren atención", "Insumos agotados en el central o que ya tocaron su punto de reorden de compra."],
];

const nameList = (names: string[]) => (names.length <= 2 ? names.join(" y ") : `${names.slice(0, 2).join(", ")} y ${names.length - 2} más`);

/** Inicio del Almacén Central: lo pendiente, su proceso, los indicadores y la bitácora. */
export function CentralHome({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const central = WAREHOUSE_BY_KEY.CEN;
  const href = (slug: string) => screenHref(role.key, slug);

  const data = useMemo(() => {
    const waiting = S.requisitions.filter((r) => r.status === "P");
    const onOrder = S.purchaseOrders.filter((o) => o.status === "T").sort((a, b) => a.etaDay - b.etaDay);
    const due = onOrder.filter((o) => o.etaDay <= TODAY);
    const rows = ITEMS.map((item) => C.stock[stockKey("CEN", item.sku)]);
    return {
      waiting,
      onOrder,
      due,
      out: rows.filter((r) => r.status === "ago"),
      attention: rows.filter((r) => r.status === "ago" || r.status === "com"),
      value: rows.reduce((t, r) => t + r.value, 0),
      expired: C.lots.filter((l) => l.warehouse === "CEN" && l.daysLeft < 0),
      shippedToday: S.shipments.filter((e) => e.day === TODAY).length,
      lastCount: S.counts.filter((c) => c.warehouse === "CEN").at(-1),
      activity: listDocuments(S, "CEN", 7),
    };
  }, [S, C]);

  const suggestions = C.purchaseSuggestions;
  const pending: PendingItem[] = [
    ...data.waiting.map((r) => ({
      key: r.folio,
      icon: ClipboardList,
      title: `${r.folio} de ${WAREHOUSE_BY_KEY[r.warehouse].name} por surtir`,
      meta: `${countOf(r.lines.length, "insumo", "insumos")} · pidió ${r.user} ${formatDayTime(r.day, r.minute)}`,
      action: { label: "Surtir", href: href("surtir") },
    })),
    ...(suggestions.length
      ? [
          {
            key: "comprar",
            icon: ShoppingCart,
            title: `${countOf(suggestions.length, "insumo", "insumos")} por comprar`,
            meta: `${formatMoney(C.kpi.suggestedAmount)} con ${countOf(new Set(suggestions.map((r) => r.supplier)).size, "proveedor", "proveedores")}`,
            action: { label: "Ver compras", href: href("compras") },
          },
        ]
      : []),
    ...data.due.map((o) => ({
      key: o.folio,
      icon: PackageOpen,
      title: `${o.folio} de ${SUPPLIER_BY_KEY[o.supplier].name} por recibir`,
      meta: o.etaDay === TODAY ? "Llega hoy" : `${TODAY - o.etaDay} ${plural(TODAY - o.etaDay, "día", "días")} de atraso`,
      action: { label: "Recibir compra", href: href("compras") },
    })),
    ...(data.expired.length
      ? [
          {
            key: "bajas",
            icon: ClipboardCheck,
            title: `${countOf(data.expired.length, "lote vencido", "lotes vencidos")} por dar de baja`,
            meta: nameList([...new Set(data.expired.map((l) => ITEM_BY_SKU[l.sku].name))]),
            action: { label: "Dar de baja", href: href("conteo") },
          },
        ]
      : []),
  ];

  const rail: ProcessStep[] = [
    { key: "pedidos", label: "Recibir pedidos", shortLabel: "Pedidos", icon: ClipboardList, caption: `${data.waiting.length} por surtir`, pending: data.waiting.length > 0, href: href("surtir") },
    { key: "surtir", label: "Surtir y enviar", shortLabel: "Surtir", icon: Truck, caption: `${countOf(data.shippedToday, "envío", "envíos")} hoy`, href: href("surtir") },
    { key: "comprar", label: "Comprar", icon: ShoppingCart, caption: `${suggestions.length} por comprar`, pending: suggestions.length > 0, href: href("compras") },
    {
      key: "recibir",
      label: "Recibir compras",
      shortLabel: "Recibir",
      icon: PackageOpen,
      caption: data.due.length ? `${data.due.length} ${plural(data.due.length, "llega hoy", "llegan hoy")}` : `${data.onOrder.length} en camino`,
      pending: data.due.length > 0,
      href: href("compras"),
    },
    {
      key: "contar",
      label: "Contar",
      icon: ClipboardCheck,
      caption: data.expired.length ? countOf(data.expired.length, "lote vencido", "lotes vencidos") : data.lastCount ? `Último: ${formatDay(data.lastCount.day)}` : "Sin conteos",
      pending: data.expired.length > 0,
      href: href("conteo"),
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hola, ${central.manager.split(" ")[0]}`}
        help={HELP}
        description={
          pending.length
            ? `${central.name} · ${pending.length} ${plural(pending.length, "pendiente", "pendientes")} para hoy`
            : `${central.name} · todo al corriente`
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="pendientes" className="flex flex-col gap-3">
          <h2 id="pendientes" className="text-lg font-semibold">
            Pendientes de hoy
          </h2>
          {pending.length ? (
            <PendingList label="Pendientes de hoy" items={pending} />
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState
                icon={CircleCheck}
                title="Todo al corriente"
                description="No hay requisiciones por surtir, compras por hacer ni órdenes por recibir hoy."
                action={
                  <Button asChild size="lg" variant="outline">
                    <Link href={href("existencias")}>Ver existencias</Link>
                  </Button>
                }
              />
            </div>
          )}
        </section>

        <section aria-labelledby="proceso" className="flex flex-col gap-4">
          <h2 id="proceso" className="text-lg font-semibold">
            Proceso del central
          </h2>
          <ProcessRail label="Proceso del Almacén Central" steps={rail} />
        </section>

        <section aria-label="Indicadores">
          <KpiRow>
            <KpiStat label="Existencia del central" value={formatMoney(data.value)} note={countOf(ITEMS.length, "insumo", "insumos")} />
            <KpiStat
              label="Nivel de servicio"
              help="De lo que pidieron las unidades en los últimos 30 días, cuánto pudo surtir el central."
              value={formatPercent(C.kpi.serviceLevel)}
              note="De lo pedido en 30 días"
            />
            <KpiStat label="Compra sugerida" value={formatMoney(C.kpi.suggestedAmount)} note={countOf(suggestions.length, "insumo", "insumos")} />
            <KpiStat
              label="Agotados en el central"
              value={formatNumber(data.out.length)}
              note={data.out.length ? nameList(data.out.map((r) => ITEM_BY_SKU[r.sku].name)) : "Ninguno"}
            />
          </KpiRow>
        </section>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
          <section aria-labelledby="atencion" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 id="atencion" className="text-lg font-semibold">
                Insumos que requieren atención
              </h2>
              <p className="text-label text-muted-foreground">Agotados o en su punto de reorden de compra</p>
            </div>
            {data.attention.length ? (
              <ul aria-label="Insumos que requieren atención" className="divide-y overflow-hidden rounded-xl border bg-card">
                {data.attention.map((row) => (
                  <li key={row.sku} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <ItemButton sku={row.sku} />
                      <span className="text-label text-muted-foreground">
                        {formatNumber(row.total)} {unitOf(row.sku, row.total)}
                        {row.total > 0 && Number.isFinite(row.coverDays) ? ` · alcanza ${formatCoverDays(row.coverDays)}` : ""}
                        {row.pending > 0 ? ` · ${formatNumber(row.pending)} en camino` : ""}
                      </span>
                    </div>
                    <StatusBadge status={stockStatusKey(row.status)} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl border bg-card">
                <EmptyState icon={CircleCheck} title="Todo en orden" description="Ningún insumo del central está agotado ni en punto de reorden." className="py-7" />
              </div>
            )}
          </section>

          <section aria-labelledby="actividad" className="flex min-w-0 flex-col gap-4">
            <h2 id="actividad" className="text-lg font-semibold">
              Bitácora del central
            </h2>
            <ActivityFeed label="Bitácora del Almacén Central" documents={data.activity} />
            <Button asChild variant="outline" size="lg" className="self-start">
              <Link href={href("movimientos")}>Ver movimientos</Link>
            </Button>
          </section>
        </div>
      </div>
    </>
  );
}
