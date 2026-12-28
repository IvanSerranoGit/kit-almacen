"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CircleCheck, ClipboardList, ShoppingCart } from "lucide-react";
import { listActivity } from "@/lib/activity";
import { CEDIS, SUPPLIER_BY_KEY, TODAY } from "@/lib/engine";
import { countOf, formatNumber, formatPieces, formatRelativeDay } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { piecesOf } from "@/lib/summary";
import { ActivityFeed } from "@/components/app/activity-feed";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { PendingList, type PendingItem } from "@/components/app/pending-list";
import { ProvisionalBadge, StageBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Etapa 2", "DIART dejó las compras para la segunda etapa. En la demo van completas, marcadas con esta etiqueta."],
  ["Flujo", "El almacén pide por requisición, Compras emite la orden en ALPHA y CEDIS la recibe con lote, caducidad y costo."],
  ["Órdenes automáticas", "Por ahora la app solo avisa y propone: puede crear una requisición, nunca una orden de compra."],
];

/** Inicio de Compras: requisiciones del almacén sin orden y órdenes por llegar a CEDIS. */
export function PurchasingHome({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const href = (slug: string) => screenHref(role.key, slug);

  const data = useMemo(
    () => ({
      open: S.purchaseRequisitions.filter((r) => r.status === "open"),
      orders: S.purchaseOrders.filter((o) => o.status === "transit"),
      received30: S.purchaseOrders.filter((o) => o.receivedDay != null && o.receivedDay > TODAY - 30),
      activity: listActivity(S, CEDIS, 400).filter((a) => a.type === "purchase" || a.type === "purchase-receipt").slice(0, 6),
    }),
    [S],
  );

  const pending: PendingItem[] = [
    ...data.open.map((r) => ({
      key: r.folio,
      icon: ClipboardList,
      title: `Requisición ${r.folio} sin orden de compra`,
      meta: `${countOf(r.lines.length, "renglón", "renglones")} · ${formatPieces(piecesOf(r.lines))} · ${SUPPLIER_BY_KEY[r.supplier].name}`,
      action: { label: "Relacionar orden", href: href("ordenes") },
    })),
    ...data.orders.map((o) => ({
      key: o.folio,
      icon: ShoppingCart,
      title: `Orden ${o.folio} por llegar a CEDIS`,
      meta: `${formatPieces(piecesOf(o.lines))} · ${SUPPLIER_BY_KEY[o.supplier].name} · se espera ${formatRelativeDay(o.etaDay)}`,
      action: { label: "Ver orden", href: href("ordenes") },
    })),
  ];

  return (
    <>
      <PageHeader
        title="Inicio"
        help={HELP}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {countOf(data.orders.length, "orden", "órdenes")} por llegar a CEDIS · {countOf(data.open.length, "requisición", "requisiciones")} sin orden <StageBadge />
          </span>
        }
        action={
          <Button asChild size="lg">
            <Link href={href("ordenes")}>Ver órdenes de compra</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="pendientes" className="flex flex-col gap-3">
          <h2 id="pendientes" className="text-lg font-semibold">
            Pendientes de Compras
          </h2>
          {pending.length ? (
            <PendingList label="Pendientes de Compras" items={pending} />
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="Compras está al corriente" description="No hay requisiciones sin orden ni órdenes por llegar. Aparecerán cuando el almacén haga una requisición." />
            </div>
          )}
        </section>

        <section aria-label="Indicadores">
          <KpiRow>
            <KpiStat label="Órdenes por llegar" value={formatNumber(data.orders.length)} note={formatPieces(data.orders.reduce((t, o) => t + piecesOf(o.lines), 0))} />
            <KpiStat label="Requisiciones sin orden" value={formatNumber(data.open.length)} note="del almacén de CEDIS" />
            <KpiStat label="Recibidas en 30 días" value={formatNumber(data.received30.length)} note={`órdenes · ${formatPieces(data.received30.reduce((t, o) => t + piecesOf(o.lines), 0))}`} />
            <KpiStat label="Piezas en CEDIS" value={formatNumber(C.sites[CEDIS].pieces)} note={countOf(C.sites[CEDIS].refs, "referencia", "referencias")} />
          </KpiRow>
          <p className="flex flex-wrap items-center gap-2 pt-3 text-label text-pretty text-muted-foreground">
            La app solo avisa y propone; las órdenes las emite Compras en ALPHA <ProvisionalBadge />
          </p>
        </section>

        <section aria-labelledby="actividad" className="flex min-w-0 flex-col gap-4">
          <h2 id="actividad" className="text-lg font-semibold">
            Actividad reciente
          </h2>
          <ActivityFeed label="Actividad reciente de Compras" entries={data.activity} />
        </section>
      </div>
    </>
  );
}
