"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CircleCheck, ClipboardCheck, ClipboardList, Forward, PackageCheck, Truck } from "lucide-react";
import { listDocuments } from "@/lib/activity";
import { AREA_BY_KEY, ITEMS, ITEM_BY_SKU, TODAY, WAREHOUSE_BY_KEY, stockKey } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatMoney, formatNumber, formatPercent, plural } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { ActivityFeed } from "@/components/app/activity-feed";
import { BarListChart } from "@/components/app/bar-list-chart";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { PendingList, type PendingItem } from "@/components/app/pending-list";
import { ProcessRail, type ProcessStep } from "@/components/app/process-rail";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Pendientes de hoy", "Lo que hay que hacer ahora en la unidad, cada uno con su botón."],
  ["Proceso de abasto", "Los 5 pasos de la unidad. El nodo relleno marca dónde hay algo por hacer."],
  ["Indicadores", "Valor de la existencia, consumo de 30 días, insumos agotados y lotes por caducar."],
  ["Consumo por área", "Lo entregado a cada área en los últimos 30 días: responde dónde se usó."],
  ["Actividad", "Cada documento que registró la unidad, con hora y responsable."],
];

/** Lista corta de nombres: "A", "A y B" o "A, B y 3 más". */
function nameList(names: string[]): string {
  if (names.length <= 2) return names.join(" y ");
  return `${names.slice(0, 2).join(", ")} y ${names.length - 2} más`;
}

/** Inicio de una unidad: lo pendiente primero, después el proceso, los indicadores y el contexto. */
export function UnitHome({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const key = role.warehouse!;
  const unit = WAREHOUSE_BY_KEY[key];
  const firstName = unit.manager.split(" ")[0];
  const href = (slug: string) => screenHref(role.key, slug);

  const data = useMemo(() => {
    const toRequest = C.requestSuggestions[key] ?? [];
    const arriving = S.shipments.filter((e) => e.status === "T" && e.dest === key);
    const waiting = S.requisitions.filter((r) => r.warehouse === key && r.status === "P");
    const rows = ITEMS.map((item) => C.stock[stockKey(key, item.sku)]);
    const out = rows.filter((r) => r.status === "ago");
    const lots90 = C.lots.filter((l) => l.warehouse === key && l.daysLeft <= 90);
    const expired = lots90.filter((l) => l.daysLeft < 0);
    const documents = listDocuments(S, key);
    const vouchers = documents.filter((d) => d.type === "SAL" && d.day > TODAY - 7);
    const lastCount = S.counts.filter((c) => c.warehouse === key).at(-1);
    const used30 = C.deliveredValue(TODAY - 29, TODAY, (m) => m.warehouse === key);
    const byArea = unit.areas
      .map((area) => ({ name: AREA_BY_KEY[area].name, value: C.deliveredValue(TODAY - 29, TODAY, (m) => m.warehouse === key && m.area === area) }))
      .sort((x, y) => y.value - x.value);
    return {
      toRequest,
      arriving,
      waiting,
      out,
      lots90,
      expired,
      vouchers,
      lastCount,
      used30,
      byArea,
      value: rows.reduce((t, r) => t + r.value, 0),
      withStock: rows.filter((r) => r.total > 0).length,
      activity: documents.slice(0, 6),
    };
  }, [S, C, key, unit]);

  const pending: PendingItem[] = [
    ...data.arriving.map((e) => ({
      key: e.folio,
      icon: PackageCheck,
      title: `Envío ${e.folio} por recibir`,
      meta: `${countOf(e.lines.length, "renglón", "renglones")} · salió ${formatDayTime(e.day, e.minute)}`,
      action: { label: "Recibir", href: href("recibir") },
    })),
    ...(data.toRequest.length
      ? [
          {
            key: "pedir",
            icon: ClipboardList,
            title: `${countOf(data.toRequest.length, "insumo", "insumos")} bajo su punto de reorden`,
            meta: nameList(data.toRequest.map((r) => ITEM_BY_SKU[r.sku].name)),
            action: { label: "Hacer pedido", href: href("pedir") },
          },
        ]
      : []),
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
    { key: "pedir", label: "Pedir", icon: ClipboardList, caption: `${data.toRequest.length} por pedir`, pending: data.toRequest.length > 0, href: href("pedir") },
    { key: "surtir", label: "Central surte", shortLabel: "Surte", icon: Truck, caption: `${data.waiting.length} en espera` },
    { key: "recibir", label: "Recibir", icon: PackageCheck, caption: countOf(data.arriving.length, "envío", "envíos"), pending: data.arriving.length > 0, href: href("recibir") },
    { key: "entregar", label: "Entregar", icon: Forward, caption: `${countOf(data.vouchers.length, "vale", "vales")} en 7 días`, href: href("entregar") },
    {
      key: "contar",
      label: "Contar",
      icon: ClipboardCheck,
      caption: data.expired.length
        ? countOf(data.expired.length, "lote vencido", "lotes vencidos")
        : data.lastCount
          ? `Último: ${formatDay(data.lastCount.day)}`
          : "Sin conteos",
      pending: data.expired.length > 0,
      href: href("conteo"),
    },
  ];

  const top = data.byArea[0];
  const chartTitle = top && data.used30 > 0 ? `${top.name} usa el ${formatPercent(top.value / data.used30)} de lo entregado` : "Consumo por área";

  return (
    <>
      <PageHeader
        title={`Hola, ${firstName}`}
        help={HELP}
        description={
          pending.length
            ? `${unit.name} · ${pending.length} ${plural(pending.length, "pendiente", "pendientes")} para hoy`
            : `${unit.name} · todo al corriente`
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
                description="No hay envíos por recibir ni insumos por pedir."
                action={
                  <Button asChild size="lg" variant="outline">
                    <Link href={href("entregar")}>Registrar una entrega</Link>
                  </Button>
                }
              />
            </div>
          )}
        </section>

        <section aria-labelledby="proceso" className="flex flex-col gap-4">
          <h2 id="proceso" className="text-lg font-semibold">
            Proceso de abasto
          </h2>
          <ProcessRail label={`Proceso de abasto de ${unit.name}`} steps={rail} />
        </section>

        <section aria-label="Indicadores">
          <KpiRow>
            <KpiStat label="Valor de la existencia" value={formatMoney(data.value)} note={`${countOf(data.withStock, "insumo", "insumos")} con existencia`} />
            <KpiStat
              label="Consumo de 30 días"
              help="Valor de lo entregado a las áreas de la unidad en los últimos 30 días."
              value={formatMoney(data.used30)}
              note={`${countOf(unit.areas.length, "área atendida", "áreas atendidas")}`}
            />
            <KpiStat
              label="Insumos agotados"
              value={formatNumber(data.out.length)}
              note={data.out.length ? nameList(data.out.map((r) => ITEM_BY_SKU[r.sku].name)) : "Ninguno"}
            />
            <KpiStat
              label="Por caducar en 90 días"
              help="Valor de los lotes que ya vencieron o vencen en 90 días o menos."
              value={formatMoney(data.lots90.reduce((t, l) => t + l.value, 0))}
              note={countOf(data.lots90.length, "lote", "lotes")}
            />
          </KpiRow>
        </section>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
          <section aria-labelledby="consumo-area" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 id="consumo-area" className="text-lg font-semibold">
                {chartTitle}
              </h2>
              <p className="text-label text-muted-foreground">Consumo por área en los últimos 30 días</p>
            </div>
            <BarListChart
              label={`Consumo por área de ${unit.name} en los últimos 30 días: ${data.byArea.map((r) => `${r.name} ${formatMoney(r.value)}`).join(", ")}`}
              measure="Consumo"
              rows={data.byArea}
              format={formatMoney}
            />
          </section>

          <section aria-labelledby="actividad" className="flex min-w-0 flex-col gap-4">
            <h2 id="actividad" className="text-lg font-semibold">
              Actividad de la unidad
            </h2>
            <ActivityFeed label={`Actividad de ${unit.name}`} documents={data.activity} />
            <Button asChild variant="outline" size="lg" className="self-start">
              <Link href={href("movimientos")}>Ver movimientos</Link>
            </Button>
          </section>
        </div>
      </div>
    </>
  );
}
