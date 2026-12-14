"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { ITEMS, ITEM_BY_SKU } from "@/lib/engine";
import { formatQty } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface ItemComboboxProps {
  /** Clave del insumo elegido. */
  value?: string;
  onChange(sku: string): void;
  /** Existencia utilizable por clave, para mostrarla junto a cada insumo. */
  available?(sku: string): number;
  /** Claves que no se pueden elegir (ya están en el documento). */
  exclude?: string[];
  placeholder?: string;
  /** Nombre accesible del control. */
  label?: string;
  id?: string;
  className?: string;
}

/** Buscador de insumos por nombre o clave, con la existencia de cada uno. */
export function ItemCombobox({
  value,
  onChange,
  available,
  exclude,
  placeholder = "Buscar insumo",
  label = "Insumo",
  id,
  className,
}: ItemComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = value ? ITEM_BY_SKU[value] : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={selected ? `${label}: ${selected.name}` : label}
          className={cn(
            "h-11 w-full justify-between border-input bg-card px-3 font-normal md:h-9 dark:bg-card",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{selected ? selected.name : placeholder}</span>
          <ChevronsUpDown aria-hidden className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-72 p-0">
        <Command>
          <CommandInput placeholder="Nombre o clave" className="text-base md:text-sm" />
          <CommandList>
            <CommandEmpty>Ningún insumo coincide. Prueba con otra palabra o con la clave.</CommandEmpty>
            {ITEMS.map((item) => {
              const stock = available?.(item.sku);
              const taken = exclude?.includes(item.sku) && item.sku !== value;
              return (
                <CommandItem
                  key={item.sku}
                  value={item.sku}
                  keywords={[item.name]}
                  disabled={taken}
                  onSelect={() => {
                    onChange(item.sku);
                    setOpen(false);
                  }}
                  className="min-h-11 items-start gap-2 py-2 md:min-h-9"
                >
                  <Check aria-hidden className={cn("mt-0.5 size-4 text-primary", item.sku === value ? "opacity-100" : "opacity-0")} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{item.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.sku}
                      {taken ? " · ya está en la lista" : ""}
                    </span>
                  </span>
                  {stock != null && (
                    <span className={cn("shrink-0 text-xs", stock > 0 ? "text-muted-foreground" : "text-danger-foreground")}>
                      {stock > 0 ? formatQty(item.sku, stock) : "Agotado"}
                    </span>
                  )}
                </CommandItem>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
