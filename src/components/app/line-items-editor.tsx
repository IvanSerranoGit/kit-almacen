"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ITEM_BY_SKU, type QtyLine } from "@/lib/engine";
import { ItemButton } from "@/components/app/item-button";
import { ItemCombobox } from "@/components/app/item-combobox";
import { QuantityInput } from "@/components/app/quantity-input";
import { Button } from "@/components/ui/button";

export interface LineColumn {
  key: string;
  header: string;
  /** Valor de solo lectura del renglón: existencia, sugerido, disponible… */
  render(sku: string): React.ReactNode;
}

interface LineItemsEditorProps {
  /** Nombre de la lista para lectores de pantalla: "Renglones de la requisición". */
  label: string;
  lines: QtyLine[];
  onChange(lines: QtyLine[]): void;
  /** Columnas de contexto, entre el insumo y la cantidad. */
  columns: LineColumn[];
  /** Encabezado de la cantidad editable: "Pedir", "Cantidad". */
  qtyHeader: string;
  /** Línea secundaria bajo el nombre (por ejemplo, el estado). */
  subline?(sku: string): React.ReactNode;
  /** Error del renglón: "Solo hay 12 piezas en Unidad Norte." */
  error?(line: QtyLine): string | undefined;
  /** Cantidad con la que entra un insumo agregado. */
  defaultQty?(sku: string): number;
  /** Existencia que se muestra en el buscador. */
  available?(sku: string): number;
  addPlaceholder?: string;
  /** Qué mostrar cuando no hay renglones. */
  empty?: React.ReactNode;
}

/**
 * Renglones de un documento (requisición, vale o surtido): insumo, contexto,
 * cantidad editable y quitar. En móvil cada renglón se apila; nunca hay scroll lateral.
 */
export function LineItemsEditor({
  label,
  lines,
  onChange,
  columns,
  qtyHeader,
  subline,
  error,
  defaultQty,
  available,
  addPlaceholder = "Agregar insumo por nombre o clave",
  empty,
}: LineItemsEditorProps) {
  const baseId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const focusSku = useRef<string | null>(null);

  // Al agregar un insumo, el foco queda en su cantidad.
  useEffect(() => {
    if (!focusSku.current) return;
    const input = listRef.current?.querySelector<HTMLInputElement>(`[data-line="${focusSku.current}"] input`);
    focusSku.current = null;
    input?.focus();
  });

  const template = { "--line-cols": `minmax(0,1fr) repeat(${columns.length}, minmax(5rem, 7rem)) 8.5rem 2.25rem` } as React.CSSProperties;
  const grid = "md:grid md:grid-cols-(--line-cols) md:items-center md:gap-x-4";

  return (
    <div data-slot="line-items-editor" style={template} className="overflow-hidden rounded-xl border bg-card">
      {lines.length > 0 && (
        <div aria-hidden className={cn("hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground md:px-5", grid)}>
          <span>Insumo</span>
          {columns.map((column) => (
            <span key={column.key} className="text-right">
              {column.header}
            </span>
          ))}
          <span className="text-right">{qtyHeader}</span>
          <span />
        </div>
      )}

      {lines.length > 0 ? (
        <ul ref={listRef} aria-label={label} className="divide-y">
          {lines.map((line) => {
            const item = ITEM_BY_SKU[line.sku];
            const message = error?.(line);
            const errorId = `${baseId}-${line.sku}`;
            return (
              <li key={line.sku} data-line={line.sku} className={cn("relative flex flex-col gap-2 px-4 py-3 md:px-5 md:py-2.5", grid)}>
                <div className="flex min-w-0 flex-col gap-1 pr-10 md:pr-0">
                  <ItemButton sku={line.sku} className="font-medium md:font-normal" />
                  {subline?.(line.sku)}
                </div>
                <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-label text-muted-foreground md:contents md:text-sm md:text-foreground">
                  {columns.map((column) => (
                    <div key={column.key} className="flex gap-1.5 md:block md:text-right">
                      <dt className="md:sr-only">{column.header}</dt>
                      <dd className="text-foreground">{column.render(line.sku)}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex items-center justify-between gap-3 md:justify-end">
                  <span className="text-label text-muted-foreground md:hidden">{qtyHeader}</span>
                  <QuantityInput
                    label={`${qtyHeader}: ${item.name}`}
                    value={line.qty}
                    onChange={(qty) => onChange(lines.map((l) => (l.sku === line.sku ? { ...l, qty } : l)))}
                    invalid={!!message}
                    describedBy={message ? errorId : undefined}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Quitar ${item.name}`}
                  onClick={() => onChange(lines.filter((l) => l.sku !== line.sku))}
                  className="absolute top-1 right-1 text-muted-foreground md:static"
                >
                  <X aria-hidden />
                </Button>
                {message && (
                  <p id={errorId} role="alert" className="text-label text-danger-foreground md:col-span-full md:text-right md:pr-13">
                    {message}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        empty
      )}

      <div className="border-t p-3 md:px-5">
        <ItemCombobox
          label="Agregar insumo"
          placeholder={addPlaceholder}
          available={available}
          exclude={lines.map((line) => line.sku)}
          onChange={(sku) => {
            focusSku.current = sku;
            onChange([...lines, { sku, qty: Math.max(1, defaultQty?.(sku) ?? 1) }]);
          }}
          className="md:max-w-md"
        />
      </div>
    </div>
  );
}
