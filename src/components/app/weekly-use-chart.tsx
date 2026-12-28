"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber, formatPieces } from "@/lib/format";

export interface WeeklyUseSeries {
  key: string;
  label: string;
}

export type WeeklyUseRow = { week: string } & Record<string, number | string>;

/** Consumo semanal en piezas, apilado por serie. Las series se separan con una línea de 1 px y llevan leyenda. */
export function WeeklyUseChart({ label, series, rows }: { label: string; series: WeeklyUseSeries[]; rows: WeeklyUseRow[] }) {
  const config = Object.fromEntries(series.map((s, index) => [s.key, { label: s.label, color: `var(--chart-${index * 2 + 1})` }])) satisfies ChartConfig;
  return (
    <ChartContainer config={config} role="img" aria-label={label} className="aspect-auto h-64 w-full md:h-72">
      <BarChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={24} />
        <YAxis width={44} tickLine={false} axisLine={false} tickCount={3} tickFormatter={(value: number) => formatNumber(value)} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={<ChartTooltipContent labelFormatter={(value) => `Semana del ${value}`} formatter={(value, name) => `${config[name as string].label}: ${formatPieces(Number(value))}`} />}
        />
        <ChartLegend itemSorter={(item) => series.findIndex((s) => s.key === item.dataKey)} content={<ChartLegendContent />} />
        {series.map((s, index) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            stackId="red"
            fill={`var(--color-${s.key})`}
            stroke="var(--card)"
            strokeWidth={1}
            radius={index === series.length - 1 ? [3, 3, 0, 0] : 0}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
