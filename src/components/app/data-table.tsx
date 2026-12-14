"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** Funciones de tabla que usa la app: ordenamiento en el navegador. */
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, text: sortFn_text },
});

export type DataTableFeatures = typeof dataTableFeatures;

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma exigida por la librería
  interface ColumnMeta<TFeatures, TData, TValue> {
    /** Los números van alineados a la derecha. */
    align?: "right";
    /** Columna secundaria: se oculta por debajo de 1024 px (el dato sigue en el detalle). */
    wideOnly?: boolean;
  }
}

/** Ayudante para definir columnas con los tipos de la app. */
export const createColumns = <TData extends RowData>() => createColumnHelper<DataTableFeatures, TData>();

interface DataTableProps<TData extends RowData> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada columna tiene su propio tipo de valor
  columns: ColumnDef<DataTableFeatures, TData, any>[];
  data: TData[];
  /** Nombre de la tabla para lectores de pantalla. */
  caption: string;
  getRowId?(row: TData): string;
  /** La fila completa es clicable: abre el detalle en un panel lateral. */
  onRowClick?(row: TData): void;
  /** Nombre accesible de la acción de la fila: "Ver detalle de Gasa estéril". */
  rowLabel?(row: TData): string;
  /** En móvil la tabla se vuelve lista: contenido de cada renglón apilado. */
  renderMobileRow?(row: TData): React.ReactNode;
  className?: string;
}

/**
 * Tabla de consulta: encabezado fijo, filas de 44 px, números a la derecha
 * y fila completa clicable. En móvil se muestra como lista, sin scroll lateral.
 */
export function DataTable<TData extends RowData>({
  columns,
  data,
  caption,
  getRowId,
  onRowClick,
  rowLabel,
  renderMobileRow,
  className,
}: DataTableProps<TData>) {
  const table = useTable({ features: dataTableFeatures, columns, data, getRowId });
  const rows = table.getRowModel().rows;

  return (
    <div data-slot="data-table" className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      {renderMobileRow && (
        <ul aria-label={caption} className="divide-y md:hidden">
          {rows.map((row) => (
            <li key={row.id}>
              {onRowClick ? (
                <button
                  type="button"
                  onClick={() => onRowClick(row.original)}
                  className="block min-h-11 w-full px-4 py-3 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted"
                >
                  {/* La acción va primero y el contenido de la fila se conserva en el nombre accesible. */}
                  {rowLabel && <span className="sr-only">{rowLabel(row.original)}. </span>}
                  {renderMobileRow(row.original)}
                </button>
              ) : (
                <div className="px-4 py-3">{renderMobileRow(row.original)}</div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className={cn(renderMobileRow && "hidden md:block")}>
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader className="sticky top-0 z-10 bg-muted">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="hover:bg-transparent">
                {group.headers.map((header) => {
                  const right = header.column.columnDef.meta?.align === "right";
                  const sorted = header.column.getIsSorted();
                  const SortIcon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
                  return (
                    <TableHead
                      key={header.id}
                      scope="col"
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                      className={cn("h-10 px-4 text-label font-medium text-muted-foreground", right && "text-right", header.column.columnDef.meta?.wideOnly && "hidden lg:table-cell")}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            "-mx-1.5 inline-flex h-7 items-center gap-1 rounded-md px-1.5 outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                            right && "flex-row-reverse",
                            sorted && "text-foreground",
                          )}
                        >
                          <table.FlexRender header={header} />
                          <SortIcon aria-hidden className={cn("size-3.5", !sorted && "opacity-50")} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                tabIndex={onRowClick ? 0 : undefined}
                aria-label={onRowClick ? rowLabel?.(row.original) : undefined}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                onKeyDown={
                  onRowClick
                    ? (event) => {
                        if (event.target !== event.currentTarget) return;
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onRowClick(row.original);
                        }
                      }
                    : undefined
                }
                className={cn(
                  "h-11",
                  onRowClick && "cursor-pointer outline-none focus-visible:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                )}
              >
                {row.getAllCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn("px-4 py-2", cell.column.columnDef.meta?.align === "right" && "text-right", cell.column.columnDef.meta?.wideOnly && "hidden lg:table-cell")}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
