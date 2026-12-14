"use client";

import { useMemo, useState } from "react";
import { CircleCheck } from "lucide-react";
import { AREAS, AREA_BY_KEY, DAYS, ITEMS, ITEM_BY_SKU, TODAY, UNITS, type AreaKey } from "@/lib/engine";
import { formatMoney, formatNumber, formatQty, pluralUnit } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemButton } from "@/components/app/item-button";
import { PageHeader } from "@/components/app/page-header";

const HELP: HelpItem[] = [
  ["Unidad por área", "Lo entregado a cada área de cada unidad en el periodo. A más consumo, fondo más intenso."],
  ["Pesos o unidades", "Sin insumo elegido se suma en pesos; al elegir un insumo se ve en sus unidades (piezas, cajas, bolsas)."],
  ["Qué consume el área", "Los 10 insumos que más usa el área elegida."],
  ["Lo que no se pudo entregar", "Pedidos de las áreas que no se surtieron porque la unidad no tenía existencia: muestra dónde faltó abasto."],
];

type Period = "7" | "30" | "90";
const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "7", label: "Últimos 7 días" },
  { value: "30", label: "Últimos 30 días" },
  { value: "90", label: "Las 13 semanas" },
];
const ITEM_OPTIONS = [{ value: "all", label: "Todos (en pesos)" }, ...ITEMS.map((item) => ({ value: item.sku, label: item.name }))];
const AREA_OPTIONS = AREAS.map((a) => ({ value: a.key, label: a.name }));

/** Lista de insumos con su barra proporcional; el nombre abre el kardex. */
function ItemBars({ label, rows }: { label: string; rows: { sku: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.sku} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <ItemButton sku={row.sku} />
              {row.note && <span className="text-label text-muted-foreground">{row.note}</span>}
            </span>
            <span className="whitespace-nowrap text-muted-foreground">{formatMoney(row.value)}</span>
          </div>
          <div aria-hidden className="h-1.5 rounded-full bg-muted">
            <div className="h-full rounded-full bg-chart-1" style={{ width: `${Math.max(2, (row.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** ¿Dónde se usó?: consumo por unidad y área, detalle de un área y lo que no se pudo entregar. */
export function ConsumptionScreen() {
  const { S } = useSnapshot();
  const [period, setPeriod] = useState<Period>("30");
  const [sku, setSku] = useState("all");
  const [area, setArea] = useState<AreaKey>("URG");

  const data = useMemo(() => {
    const from = TODAY - Math.min(Number(period), DAYS) + 1;
    const item = sku === "all" ? null : sku;
    const matrix: Record<string, Record<string, number>> = {};
    const byItem: Record<string, number> = {};
    for (const m of S.movements) {
      if (m.type !== "SAL" || m.day < from) continue;
      if (m.area === area) byItem[m.sku] = (byItem[m.sku] ?? 0) + m.qty * m.cost;
      if (item && m.sku !== item) continue;
      const row = (matrix[m.warehouse] ??= {});
      row[m.area!] = (row[m.area!] ?? 0) + (item ? m.qty : m.qty * m.cost);
    }
    const shortages: Record<string, number> = {};
    for (const f of S.shortages) if (f.day >= from && (!item || f.sku === item)) shortages[f.sku] = (shortages[f.sku] ?? 0) + f.qty;
    const value = (unit: string, a: string) => matrix[unit]?.[a] ?? 0;
    return {
      value,
      max: Math.max(1, ...UNITS.flatMap((u) => AREAS.map((a) => value(u.key, a.key)))),
      columnTotals: AREAS.map((a) => UNITS.reduce((t, u) => t + value(u.key, a.key), 0)),
      areaItems: Object.entries(byItem).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([k, v]) => ({ sku: k, value: v })),
      shortages: Object.entries(shortages)
        .map(([k, qty]) => ({ sku: k, value: qty * ITEM_BY_SKU[k].cost, note: formatQty(k, qty) }))
        .sort((x, y) => y.value - x.value)
        .slice(0, 8),
    };
  }, [S, period, sku, area]);

  const item = sku === "all" ? null : ITEM_BY_SKU[sku];
  const format = (n: number) => (item ? formatNumber(n) : formatMoney(n));
  const total = data.columnTotals.reduce((t, n) => t + n, 0);
  const heat = (n: number) => (n ? { backgroundColor: `color-mix(in oklab, var(--primary) ${Math.round(6 + (30 * n) / data.max)}%, transparent)` } : undefined);
  const measure = item ? pluralUnit(item.unit, 2) : "pesos";
  const periodLabel = PERIOD_OPTIONS.find((p) => p.value === period)!.label.toLowerCase();

  return (
    <>
      <PageHeader
        title="¿Dónde se usó?"
        help={HELP}
        description={`Entregas de cada unidad a sus áreas · ${format(total)}${item ? ` ${pluralUnit(item.unit, total)}` : ""} en ${periodLabel}`}
      />
      <FilterBar label="Filtros de consumo">
        <FilterSelect label="Periodo" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
        <FilterSelect label="Área del detalle" value={area} onChange={setArea} options={AREA_OPTIONS} />
        <FilterSelect label="Insumo" value={sku} onChange={setSku} options={ITEM_OPTIONS} className="col-span-2 md:w-80" />
      </FilterBar>

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="matriz" className="flex flex-col gap-3">
          <h2 id="matriz" className="text-lg font-semibold">
            Consumo por unidad y área, en {measure}
          </h2>

          {/* Escritorio: tabla de unidad por área. */}
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <table className="w-full border-collapse">
              <caption className="sr-only">Consumo por unidad y área en {periodLabel}</caption>
              <thead>
                <tr className="border-b bg-muted text-label text-muted-foreground">
                  <th scope="col" className="px-5 py-2.5 text-left font-medium">Unidad</th>
                  {AREAS.map((a) => (
                    <th key={a.key} scope="col" className="px-3 py-2.5 text-right font-medium">
                      {a.name}
                    </th>
                  ))}
                  <th scope="col" className="py-2.5 pr-5 pl-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {UNITS.map((u) => (
                  <tr key={u.key}>
                    <th scope="row" className="px-5 py-3 text-left font-medium">{u.shortName}</th>
                    {AREAS.map((a) => {
                      const n = data.value(u.key, a.key);
                      return (
                        <td key={a.key} className="px-3 py-3 text-right" style={heat(n)}>
                          {n ? format(n) : <span className="text-muted-foreground">—</span>}
                        </td>
                      );
                    })}
                    <td className="py-3 pr-5 pl-3 text-right font-medium">{format(AREAS.reduce((t, a) => t + data.value(u.key, a.key), 0))}</td>
                  </tr>
                ))}
                <tr className="bg-muted/50 font-medium">
                  <th scope="row" className="px-5 py-3 text-left font-medium">Red</th>
                  {data.columnTotals.map((n, i) => (
                    <td key={AREAS[i].key} className="px-3 py-3 text-right">{format(n)}</td>
                  ))}
                  <td className="py-3 pr-5 pl-3 text-right">{format(total)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Móvil: una tarjeta por unidad con sus áreas. */}
          <ul aria-label="Consumo por unidad y área" className="flex flex-col gap-3 md:hidden">
            {UNITS.map((u) => {
              const areas = AREAS.map((a) => ({ a, n: data.value(u.key, a.key) })).filter((r) => r.n);
              return (
                <li key={u.key} className="overflow-hidden rounded-xl border bg-card">
                  <div className="flex items-baseline justify-between gap-3 border-b px-4 py-2.5 font-medium">
                    <span>{u.shortName}</span>
                    <span>{format(areas.reduce((t, r) => t + r.n, 0))}</span>
                  </div>
                  {areas.length ? (
                    <ul className="divide-y">
                      {areas.map(({ a, n }) => (
                        <li key={a.key} className="flex items-baseline justify-between gap-3 px-4 py-2" style={heat(n)}>
                          <span>{a.name}</span>
                          <span>{format(n)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="px-4 py-2.5 text-label text-muted-foreground">Sin entregas en el periodo.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="detalle" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="detalle" className="text-lg font-semibold">
                Qué consume {AREA_BY_KEY[area].name.toLowerCase()}
              </h2>
              <p className="text-label text-muted-foreground">Los 10 insumos con más consumo, a costo · {periodLabel}</p>
            </div>
            {data.areaItems.length ? (
              <ItemBars label={`Insumos que más consume ${AREA_BY_KEY[area].name}`} rows={data.areaItems} />
            ) : (
              <p className="text-muted-foreground">Sin entregas a esta área en el periodo.</p>
            )}
          </section>

          <section aria-labelledby="faltantes" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="faltantes" className="text-lg font-semibold">
                Lo que no se pudo entregar
              </h2>
              <p className="text-label text-muted-foreground">Pedidos de las áreas sin existencia en la unidad · {periodLabel}</p>
            </div>
            {data.shortages.length ? (
              <ItemBars label="Insumos que no se pudieron entregar" rows={data.shortages} />
            ) : (
              <div className="rounded-xl border bg-card">
                <EmptyState icon={CircleCheck} title="Todo se entregó" description="Ninguna área se quedó sin insumo en este periodo." className="py-7" />
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
