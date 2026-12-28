"use client";

import { formatDay, formatMoney, formatNumber } from "@/lib/format";
import type { Cell, CellKind, ReportData } from "@/lib/reports";
import { cn } from "@/lib/utils";
import { VirtualList } from "@/components/app/virtual-list";

const format = (cell: Cell, kind: CellKind): string => {
  if (cell === null || cell === "") return "";
  if (kind === "date") return formatDay(cell as number, "medium");
  if (kind === "money") return formatMoney(cell as number);
  if (kind === "number") return formatNumber(cell as number);
  return String(cell);
};
const numeric = (kind: CellKind) => kind === "number" || kind === "money";

/**
 * Tabla de un reporte. En escritorio muestra las columnas con ancho; en pantallas angostas,
 * un resumen por renglón (título, detalle y cifra). El Excel lleva todas las columnas.
 */
export function ReportTable({ data, label }: { data: ReportData; label: string }) {
  const shown = data.columns.map((column, index) => ({ column, index })).filter((c) => c.column.width);
  const template = shown.map((c) => `minmax(0, ${c.column.width}fr)`).join(" ");
  const at = (key: string) => data.columns.findIndex((c) => c.key === key);
  const text = (row: Cell[], key: string) => format(row[at(key)], data.columns[at(key)].kind);
  const valueColumn = data.columns[at(data.compact.value)];

  return (
    <VirtualList<{ row: Cell[]; id: number }>
      rows={data.rows.map((row, id) => ({ row, id }))}
      label={label}
      getKey={(r) => r.id}
      estimate={64}
      header={
        <div aria-hidden className="hidden gap-4 border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground lg:grid" style={{ gridTemplateColumns: template }}>
          {shown.map(({ column }) => (
            <span key={column.key} className={cn("truncate", numeric(column.kind) && "text-right")}>
              {column.label}
            </span>
          ))}
        </div>
      }
    >
      {({ row }) => (
        <>
          <div className="flex items-start justify-between gap-3 px-4 py-3 lg:hidden">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium">{data.compact.title.map((key) => text(row, key)).filter(Boolean).join(" · ")}</span>
              <span className="text-label text-pretty text-muted-foreground">{data.compact.meta.map((key) => text(row, key)).filter(Boolean).join(" · ")}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="font-medium">{text(row, data.compact.value) || "—"}</span>
              <span className="text-label text-muted-foreground">{valueColumn.label.toLowerCase()}</span>
            </span>
          </div>
          <div className="hidden min-h-11 items-center gap-4 px-4 py-2.5 lg:grid" style={{ gridTemplateColumns: template }}>
            {shown.map(({ column, index }) => (
              <span key={column.key} className={cn("truncate", numeric(column.kind) && "text-right", index === 0 && "font-medium")}>
                {format(row[index], column.kind)}
              </span>
            ))}
          </div>
        </>
      )}
    </VirtualList>
  );
}
