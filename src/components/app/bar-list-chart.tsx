"use client";

import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

interface BarListChartProps {
  /** Descripción de la gráfica para lectores de pantalla. */
  label: string;
  /** Nombre de la medida en el tooltip: "Consumo". */
  measure: string;
  rows: { name: string; value: number }[];
  format(value: number): string;
}

const ROW_HEIGHT = 36;

/** Barras horizontales con etiqueta directa: una sola idea por gráfica, sin leyenda. */
export function BarListChart({ label, measure, rows, format }: BarListChartProps) {
  const config = { value: { label: measure, color: "var(--chart-1)" } } satisfies ChartConfig;
  return (
    <ChartContainer
      config={config}
      role="img"
      aria-label={label}
      className="aspect-auto w-full"
      style={{ height: rows.length * ROW_HEIGHT + 8 }}
    >
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 64, bottom: 4, left: 0 }} barCategoryGap={8}>
        <XAxis type="number" dataKey="value" hide />
        <YAxis
          type="category"
          dataKey="name"
          width={116}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tick={{ fill: "var(--foreground)" }}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={<ChartTooltipContent hideLabel formatter={(value, _name, entry) => `${entry.payload.name}: ${format(Number(value))}`} />}
        />
        <Bar dataKey="value" fill="var(--color-value)" radius={4} isAnimationActive={false}>
          <LabelList dataKey="value" position="right" offset={8} formatter={(value: unknown) => format(Number(value))} className="fill-muted-foreground" />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
