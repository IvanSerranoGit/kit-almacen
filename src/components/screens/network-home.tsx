"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight, CircleCheck, ClipboardList, Forward, PackageCheck, PackageX, ShoppingCart, TimerOff, Truck } from "lucide-react";
import { listDocuments } from "@/lib/activity";
import { AREAS, ITEM_BY_SKU, TODAY, UNITS, WAREHOUSE_BY_KEY, type WarehouseKey } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatMoney, formatPercent, plural } from "@/lib/format";
import { ROLE_BY_WAREHOUSE, screenHref, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { ActivityFeed } from "@/components/app/activity-feed";
import { BarListChart } from "@/components/app/bar-list-chart";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { PendingList, type PendingItem } from "@/components/app/pending-list";
import { ProcessRail, type ProcessStep } from "@/components/app/process-rail";
import { StatusBadge, type StatusKey } from "@/components/app/status-badge";
import { WeeklyUseChart, type WeeklyUseRow } from "@/components/app/weekly-use-chart";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Pendientes de la red", "Lo que falta por resolver hoy. Dirección no captura: cada botón lleva al espacio que lo resuelve."],
  ["Flujo de abasto", "Los 5 pasos de la cadena: las unidades piden, el central surte, el envío viaja, la unidad recibe y entrega a sus áreas."],
  ["Indicadores", "Valor de todo el inventario, consumo de 30 días contra los 30 anteriores, compra sugerida y lotes por caducar en 90 días."],
  ["Consumo semanal", "Pesos entregados a las áreas cada semana, apilados por unidad."],
  ["Estado por unidad", "Consumo y pendientes de cada unidad. La fila abre el Inicio de esa unidad."],
];

const namesOf = (names: string[]) => (names.length <= 2 ? names.join(" y ") : `${names.slice(0, 2).join(", ")} y ${names.length - 2} más`);

/** Inicio de dirección: qué falta, cómo va el flujo y cuánto vale. Es la pantalla que se proyecta al cliente. */
export function NetworkHome({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const href = (slug: string) => screenHref(role.key, slug);

  const data = useMemo(() => {
    const waiting = S.requisitions.filter((r) => r.status === "P");
    const inTransit = S.shipments.filter((e) => e.status === "T");
    const outInUnits = Object.values(C.stock).filter((r) => r.status === "ago" && r.warehouse !== "CEN");
    const lots90 = C.lots.filter((l) => l.daysLeft <= 90);
    const expired = lots90.filter((l) => l.daysLeft < 0);
    const use30 = C.deliveredValue(TODAY - 29, TODAY);
    const previous30 = C.deliveredValue(TODAY - 59, TODAY - 30);
    const week = listDocuments(S).filter((d) => d.day > TODAY - 7);
    const unitUse = UNITS.map((unit) => ({ unit, value: C.deliveredValue(TODAY - 29, TODAY, (m) => m.warehouse === unit.key) }));

    // 12 semanas completas: la primera semana de la simulación no se grafica, igual que en la demo original.
    const weekly: WeeklyUseRow[] = Array.from({ length: 12 }, (_, i) => ({ week: formatDay((i + 1) * 7), NTE: 0, SUR: 0, ORI: 0, PTE: 0, CEN: 0 }));
    for (const m of S.movements) if (m.type === "SAL" && m.day >= 7) weekly[Math.floor(m.day / 7) - 1][m.warehouse] += m.qty * m.cost;

    return {
      waiting,
      inTransit,
      outInUnits,
      lots90,
      expired,
      use30,
      change: previous30 ? use30 / previous30 - 1 : 0,
      shippedToday: S.shipments.filter((e) => e.day === TODAY).length,
      receipts7: week.filter((d) => d.type === "RCU").length,
      withDifference7: S.shipments.filter((e) => (e.receivedDay ?? -1) > TODAY - 7 && e.lines.some((l) => (l.received ?? l.qty) < l.qty)).length,
      vouchers7: week.filter((d) => d.type === "SAL").length,
      delivered7: C.deliveredValue(TODAY - 6, TODAY),
      unitUse,
      weekly,
      byArea: AREAS.map((a) => ({ name: a.name, value: C.deliveredValue(TODAY - 29, TODAY, (m) => m.area === a.key) }))
        .filter((r) => r.value > 0)
        .sort((x, y) => y.value - x.value),
      activity: listDocuments(S, null, 6),
    };
  }, [S, C]);

  const suggestions = C.purchaseSuggestions;
  const pending: PendingItem[] = [
    ...(suggestions.length
      ? [
          {
            key: "comprar",
            icon: ShoppingCart,
            title: `${countOf(suggestions.length, "insumo", "insumos")} por comprar`,
            meta: `${formatMoney(C.kpi.suggestedAmount)} con ${countOf(new Set(suggestions.map((r) => r.supplier)).size, "proveedor", "proveedores")} · Central`,
            action: { label: "Ver compras", href: screenHref("central", "compras") },
          },
        ]
      : []),
    ...(data.waiting.length
      ? [
          {
            key: "surtir",
            icon: ClipboardList,
            title: `${countOf(data.waiting.length, "requisición", "requisiciones")} por surtir`,
            meta: `${data.waiting.length === 1 ? `${data.waiting[0].folio} · ${formatDayTime(data.waiting[0].day, data.waiting[0].minute)}` : data.waiting.map((r) => r.folio).join(", ")} · Central`,
            action: { label: "Ver surtido", href: screenHref("central", "surtir") },
          },
        ]
      : []),
    ...(data.outInUnits.length
      ? [
          {
            key: "agotados",
            icon: PackageX,
            title: `${countOf(data.outInUnits.length, "insumo agotado", "insumos agotados")} en unidades`,
            meta: UNITS.map((u) => [u, data.outInUnits.filter((r) => r.warehouse === u.key).length] as const)
              .filter(([, n]) => n)
              .map(([u, n]) => `${n} en ${u.shortName}`)
              .join(" · "),
            action: { label: "Ver existencias", href: href("existencias") },
          },
        ]
      : []),
    ...(data.expired.length
      ? [
          {
            key: "vencidos",
            icon: TimerOff,
            title: `${countOf(data.expired.length, "lote vencido", "lotes vencidos")} por dar de baja`,
            meta: `${namesOf([...new Set(data.expired.map((l) => ITEM_BY_SKU[l.sku].name))])} · ${namesOf([...new Set(data.expired.map((l) => WAREHOUSE_BY_KEY[l.warehouse].shortName))])}`,
            action: { label: "Ver caducidades", href: href("caducidades") },
          },
        ]
      : []),
  ];

  const rail: ProcessStep[] = [
    { key: "piden", label: "Unidades piden", shortLabel: "Piden", icon: ClipboardList, caption: `${data.waiting.length} por surtir`, pending: data.waiting.length > 0, href: screenHref("central", "surtir") },
    { key: "surte", label: "Central surte", shortLabel: "Surte", icon: Truck, caption: `${countOf(data.shippedToday, "envío", "envíos")} hoy` },
    { key: "camino", label: "En camino", icon: Truck, caption: `${data.inTransit.length} en tránsito`, pending: data.inTransit.length > 0 },
    { key: "reciben", label: "Unidades reciben", shortLabel: "Reciben", icon: PackageCheck, caption: `${data.receipts7} en 7 días` },
    { key: "consumen", label: "Áreas consumen", shortLabel: "Consumen", icon: Forward, caption: `${countOf(data.vouchers7, "vale", "vales")} en 7 días` },
  ];

  const top = [...data.unitUse].sort((x, y) => y.value - x.value)[0];
  const topArea = data.byArea[0];

  /** Pendientes de una unidad, como insignias. */
  const unitStatus = (key: WarehouseKey): { status: StatusKey; label: string }[] => {
    const toRequest = C.requestSuggestions[key]?.length ?? 0;
    const waiting = data.waiting.filter((r) => r.warehouse === key).length;
    const toReceive = data.inTransit.filter((e) => e.dest === key).length;
    const out = data.outInUnits.filter((r) => r.warehouse === key).length;
    const list: { status: StatusKey; label: string }[] = [];
    if (out) list.push({ status: "agotado", label: `${out} ${plural(out, "agotado", "agotados")}` });
    if (toRequest) list.push({ status: "por-pedir", label: `${toRequest} por pedir` });
    if (waiting) list.push({ status: "pendiente", label: "Requisición en espera" });
    if (toReceive) list.push({ status: "en-transito", label: `${toReceive} por recibir` });
    return list.length ? list : [{ status: "suficiente", label: "Al día" }];
  };

  return (
    <>
      <PageHeader
        title="Inicio"
        help={HELP}
        description={`${suggestions.length ? `${countOf(suggestions.length, "insumo", "insumos")} por comprar` : "Compras al día"} y ${countOf(data.inTransit.length, "envío", "envíos")} en camino · nivel de servicio de ${formatPercent(C.kpi.serviceLevel)} en 30 días`}
        action={
          <Button asChild size="lg">
            <Link href={href("exportar")}>Exportar a ALPHA</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="pendientes" className="flex flex-col gap-3">
          <h2 id="pendientes" className="text-lg font-semibold">
            Pendientes de la red
          </h2>
          {pending.length ? (
            <PendingList label="Pendientes de la red" items={pending} />
          ) : (
            <div className="rounded-xl border bg-card">
              <EmptyState icon={CircleCheck} title="La red está al corriente" description="No hay compras por hacer, requisiciones por surtir, agotados ni lotes vencidos." />
            </div>
          )}
        </section>

        <section aria-labelledby="flujo" className="flex flex-col gap-4">
          <h2 id="flujo" className="text-lg font-semibold">
            Flujo de abasto
          </h2>
          <ProcessRail label="Flujo de abasto de la red" steps={rail} />
          <p className="text-label text-muted-foreground">
            {data.withDifference7
              ? `${countOf(data.withDifference7, "recepción", "recepciones")} con diferencia en 7 días`
              : "Sin diferencias en las recepciones de 7 días"}{" "}
            · {formatMoney(data.delivered7)} entregados a las áreas en 7 días
          </p>
        </section>

        <section aria-label="Indicadores">
          <KpiRow>
            <KpiStat label="Valor del inventario" value={formatMoney(C.kpi.inventoryValue)} note="Central y 4 unidades" />
            <KpiStat
              label="Consumo 30 días"
              value={formatMoney(data.use30)}
              change={{ direction: data.change >= 0 ? "up" : "down", text: formatPercent(Math.abs(data.change)) }}
              note="contra los 30 días previos"
            />
            <KpiStat label="Compra sugerida" value={formatMoney(C.kpi.suggestedAmount)} note={countOf(suggestions.length, "insumo", "insumos")} />
            <KpiStat
              label="Por caducar en 90 días"
              value={formatMoney(data.lots90.reduce((t, l) => t + l.value, 0))}
              note={`${countOf(data.lots90.length, "lote", "lotes")} · ${countOf(data.expired.length, "vencido", "vencidos")}`}
            />
          </KpiRow>
        </section>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-12">
          <section aria-labelledby="semanal" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="semanal" className="text-lg font-semibold">
                {top && data.use30 ? `${top.unit.shortName} consume el ${formatPercent(top.value / data.use30)} de la red` : "Consumo semanal por unidad"}
              </h2>
              <p className="text-label text-muted-foreground">Consumo semanal por unidad · 12 semanas</p>
            </div>
            <WeeklyUseChart
              label={`Consumo semanal por unidad en las últimas 12 semanas. En 30 días: ${data.unitUse.map((r) => `${r.unit.shortName} ${formatMoney(r.value)}`).join(", ")}`}
              rows={data.weekly}
            />
          </section>

          <section aria-labelledby="unidades" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 id="unidades" className="text-lg font-semibold">
                Estado por unidad
              </h2>
              <p className="text-label text-muted-foreground">Consumo de 30 días y pendientes</p>
            </div>
            <ul aria-label="Estado por unidad" className="divide-y overflow-hidden rounded-xl border bg-card">
              {data.unitUse.map(({ unit, value }) => (
                <li key={unit.key}>
                  <Link
                    href={screenHref(ROLE_BY_WAREHOUSE[unit.key].key, "inicio")}
                    className="flex min-h-11 items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-medium">
                          <span className="sr-only">Entrar a Unidad </span>
                          {unit.shortName}
                        </span>
                        <span>{formatMoney(value)}</span>
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {unitStatus(unit.key).map((s) => (
                          <StatusBadge key={s.label} status={s.status} label={s.label} />
                        ))}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="areas" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="areas" className="text-lg font-semibold">
                {topArea ? `${topArea.name} usa más que ningún área` : "¿Dónde se usó?"}
              </h2>
              <p className="text-label text-muted-foreground">Consumo por área de toda la red · 30 días</p>
            </div>
            {data.byArea.length ? (
              <BarListChart
                label={`Consumo por área en los últimos 30 días: ${data.byArea.map((r) => `${r.name} ${formatMoney(r.value)}`).join(", ")}`}
                measure="Consumo"
                rows={data.byArea}
                format={formatMoney}
              />
            ) : (
              <p className="text-muted-foreground">Sin entregas en 30 días.</p>
            )}
            <Button asChild variant="outline" size="lg" className="self-start">
              <Link href={href("consumo")}>Ver ¿Dónde se usó?</Link>
            </Button>
          </section>

          <section aria-labelledby="actividad" className="flex min-w-0 flex-col gap-4">
            <h2 id="actividad" className="text-lg font-semibold">
              Actividad reciente
            </h2>
            <ActivityFeed label="Actividad reciente de la red" documents={data.activity} showWarehouse />
            <Button asChild variant="outline" size="lg" className="self-start">
              <Link href={href("movimientos")}>Ver movimientos</Link>
            </Button>
          </section>
        </div>
      </div>
    </>
  );
}
