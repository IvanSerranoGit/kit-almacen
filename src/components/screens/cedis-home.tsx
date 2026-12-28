"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CalendarClock, CircleCheck, ShoppingCart, Stethoscope, TimerOff, TriangleAlert, Truck } from "lucide-react";
import { listActivity } from "@/lib/activity";
import { useCatalog } from "@/lib/catalog-store";
import { CEDIS, FAMILIES, ITEM_BY_REF, SITE_BY_KEY, TODAY } from "@/lib/engine";
import { countOf, formatNumber, formatPieces, formatRelativeDay } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { piecesOf } from "@/lib/summary";
import { ActivityFeed } from "@/components/app/activity-feed";
import { BarListChart } from "@/components/app/bar-list-chart";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { PendingList, type PendingItem } from "@/components/app/pending-list";
import { StageBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Pendientes", "Lo que CEDIS tiene que resolver hoy: surtir requerimientos autorizados, reponer remisiones y aclarar diferencias."],
  ["Indicadores", "Piezas de CEDIS, lo enviado en la semana y lo que viaja hacia las sedes."],
  ["Compras", "Las órdenes las emite Compras en ALPHA. Es parte de la etapa 2."],
];

const siteName = (key: keyof typeof SITE_BY_KEY) => SITE_BY_KEY[key].shortName;

/** Inicio del almacenista de CEDIS: qué surtir, qué aclarar y qué está por vencer. */
export function CedisHome({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const catalog = useCatalog();
  const href = (slug: string) => screenHref(role.key, slug);

  const data = useMemo(() => {
    const families = new Map<string, number>();
    for (const l of C.lots) if (l.site === CEDIS) families.set(ITEM_BY_REF[l.ref].family, (families.get(ITEM_BY_REF[l.ref].family) ?? 0) + l.qty);
    let sent7 = 0;
    for (const m of S.movements) if (m.type === "TRS" && m.site === CEDIS && m.day > TODAY - 7) sent7 += m.qty;
    return {
      toSupply: S.requirements.filter((r) => r.status === "authorized"),
      remissions: S.issues.filter((i) => i.status === "pending"),
      differences: S.differences.filter((d) => d.status === "open"),
      inTransit: S.transfers.filter((t) => t.status === "transit" && t.origin === CEDIS),
      orders: S.purchaseOrders.filter((o) => o.status === "transit"),
      families: FAMILIES.map((f) => ({ name: f.name, value: families.get(f.key) ?? 0 })).filter((r) => r.value > 0),
      sent7,
      activity: listActivity(S, CEDIS, 6),
    };
  }, [S, C]);

  const summary = C.sites[CEDIS];
  const expired = C.expiry.expired.filter((l) => l.site === CEDIS);
  const firstRange = C.expiry.ranges[0];
  const expiring = firstRange?.lots.filter((l) => l.site === CEDIS) ?? [];
  const toSupplyCount = data.toSupply.length + data.remissions.length;

  const pending: PendingItem[] = [
    ...data.toSupply.map((r) => ({
      key: r.folio,
      icon: Truck,
      title: `Requerimiento ${r.folio} de ${siteName(r.site)} por surtir`,
      meta: `${countOf(r.lines.length, "renglón", "renglones")} · ${formatPieces(piecesOf(r.lines))} · autorizado ${formatRelativeDay(r.authorized?.day ?? r.day)}`,
      action: { label: "Surtir", href: href("surtir") },
    })),
    ...data.remissions.map((i) => ({
      key: i.folio,
      icon: Stethoscope,
      title: `Remisión ${i.folio} de ${siteName(i.site)} por reponer`,
      meta: `${formatPieces(piecesOf(i.lines))} · procedimiento ${i.procedure}`,
      action: { label: "Reponer", href: href("surtir") },
    })),
    ...data.differences.map((d) => ({
      key: d.folio,
      icon: TriangleAlert,
      title: `Diferencia por aclarar con ${siteName(d.site)}`,
      meta: `${d.transfer} · ${formatPieces(piecesOf(d.lines))} · recibida ${formatRelativeDay(d.day)}`,
      action: { label: "Ver transferencia", href: href("surtir") },
    })),
    ...(expired.length
      ? [{ key: "vencidos", icon: TimerOff, title: `${countOf(expired.length, "lote vencido", "lotes vencidos")} por dar de baja`, meta: formatPieces(piecesOf(expired)), action: { label: "Ver caducidades", href: href("caducidades") } }]
      : []),
    ...(expiring.length
      ? [{ key: "por-vencer", icon: CalendarClock, title: `${countOf(expiring.length, "lote vence", "lotes vencen")} en ${firstRange.limit} días o menos`, meta: expiring.map((l) => catalog.itemOf(l.ref).description).join(" · "), action: { label: "Ver caducidades", href: href("caducidades") } }]
      : []),
    ...(data.orders.length
      ? [{ key: "compras", icon: ShoppingCart, title: `${countOf(data.orders.length, "orden de compra", "órdenes de compra")} por llegar`, meta: `${data.orders.map((o) => o.folio).join(" · ")} · etapa 2`, action: { label: "Ver compras", href: href("compras") } }]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Inicio"
        help={HELP}
        description={`${toSupplyCount ? `${toSupplyCount} por surtir` : "Nada por surtir"} · ${countOf(data.inTransit.length, "transferencia", "transferencias")} en tránsito a las sedes`}
        action={
          <Button asChild size="lg">
            <Link href={href("surtir")}>Surtir y enviar</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="pendientes" className="flex flex-col gap-3">
          <h2 id="pendientes" className="text-lg font-semibold">
            Pendientes de CEDIS
          </h2>
          {pending.length ? (
            <PendingList label="Pendientes de CEDIS" items={pending} />
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="CEDIS está al corriente" description="No hay requerimientos por surtir, remisiones por reponer ni diferencias por aclarar." />
            </div>
          )}
        </section>

        <section aria-label="Indicadores">
          <KpiRow>
            <KpiStat label="Piezas en CEDIS" value={formatNumber(summary.pieces)} note={`${countOf(summary.refs, "referencia", "referencias")} · ${countOf(summary.lots, "lote", "lotes")}`} />
            <KpiStat label="Enviado en 7 días" value={formatNumber(data.sent7)} note="piezas a las sedes" />
            <KpiStat label="En tránsito" value={formatNumber(data.inTransit.reduce((t, x) => t + piecesOf(x.lines), 0))} note={`piezas en ${countOf(data.inTransit.length, "transferencia", "transferencias")}`} />
            <KpiStat label="Por llegar de compras" value={formatNumber(data.orders.reduce((t, o) => t + piecesOf(o.lines), 0))} note={`piezas en ${countOf(data.orders.length, "orden", "órdenes")}`} />
          </KpiRow>
          <p className="flex flex-wrap items-center gap-2 pt-3 text-label text-muted-foreground">
            Las compras son parte de la etapa 2 <StageBadge />
          </p>
        </section>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="familias" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="familias" className="text-lg font-semibold">
                Piezas por familia
              </h2>
              <p className="text-label text-muted-foreground">Existencia de CEDIS hoy</p>
            </div>
            <BarListChart label={`Piezas de CEDIS por familia: ${data.families.map((r) => `${r.name} ${formatNumber(r.value)}`).join(", ")}`} measure="Piezas" rows={data.families} format={formatNumber} />
          </section>

          <section aria-labelledby="actividad" className="flex min-w-0 flex-col gap-4">
            <h2 id="actividad" className="text-lg font-semibold">
              Actividad reciente
            </h2>
            <ActivityFeed label="Actividad reciente de CEDIS" entries={data.activity} />
          </section>
        </div>
      </div>
    </>
  );
}
