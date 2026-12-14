"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { UNITS, type WarehouseKey } from "@/lib/engine";
import { formatMoney } from "@/lib/format";

export type WeeklyUseRow = { week: string } & Record<WarehouseKey, number>;

const config = Object.fromEntries(UNITS.map((unit, index) => [unit.key, { label: unit.shortName, color: `var(--chart-${index + 1})` }])) satisfies ChartConfig;

/** Consumo semanal apilado por unidad. Las unidades se separan con una línea de 1 px y llevan leyenda. */
export function WeeklyUseChart({ label, rows }: { label: string; rows: WeeklyUseRow[] }) {
  return (
    <ChartContainer config={config} role="img" aria-label={label} className="aspect-auto h-64 w-full md:h-72">
      <BarChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={24} />
        <YAxis width={64} tickLine={false} axisLine={false} tickCount={3} tickFormatter={(value: number) => (value ? `$${Math.round(value / 1000)} mil` : "0")} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={<ChartTooltipContent labelFormatter={(value) => `Semana del ${value}`} formatter={(value, name) => `${config[name as WarehouseKey].label}: ${formatMoney(Number(value))}`} />}
        />
        <ChartLegend itemSorter={(item) => UNITS.findIndex((unit) => unit.key === item.dataKey)} content={<ChartLegendContent />} />
        {UNITS.map((unit, index) => (
          <Bar
            key={unit.key}
            dataKey={unit.key}
            stackId="red"
            fill={`var(--color-${unit.key})`}
            stroke="var(--card)"
            strokeWidth={1}
            radius={index === UNITS.length - 1 ? [3, 3, 0, 0] : 0}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
