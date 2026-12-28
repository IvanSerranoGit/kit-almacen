"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { normalizeText } from "@/lib/import/parse";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

export interface ItemOption {
  ref: string;
  description: string;
  /** Dato de apoyo: «6 piezas en León». */
  note?: string;
}

interface ItemPickerProps {
  options: ItemOption[];
  /** Referencias que ya están en la captura. */
  exclude?: ReadonlySet<string>;
  onPick(ref: string): void;
  label?: string;
  /** Texto cuando nada coincide. */
  empty?: string;
  variant?: "outline" | "secondary";
}

const LIMIT = 40;

/** Botón que abre un buscador de artículos por referencia o descripción. */
export function ItemPicker({ options, exclude, onPick, label = "Agregar artículo", empty = "Ningún artículo coincide.", variant = "outline" }: ItemPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const index = useMemo(() => options.map((option) => ({ option, text: normalizeText(`${option.ref} ${option.description}`) })), [options]);
  const matches = useMemo(() => {
    const words = normalizeText(query).split(" ").filter(Boolean);
    const out: ItemOption[] = [];
    for (const { option, text } of index) {
      if (exclude?.has(option.ref) || !words.every((w) => text.includes(w))) continue;
      out.push(option);
      if (out.length >= LIMIT) break;
    }
    return out;
  }, [index, query, exclude]);

  return (
    <>
      <Button type="button" size="lg" variant={variant} onClick={() => setOpen(true)}>
        <Plus aria-hidden data-icon="inline-start" />
        {label}
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
        title={label}
        description="Busca por referencia o por descripción."
        className="sm:max-w-xl"
      >
        <Command shouldFilter={false}>
          <CommandInput placeholder="Referencia o descripción…" value={query} onValueChange={setQuery} className="text-base md:text-sm" />
          <CommandList className="max-h-[min(60dvh,26rem)]">
            <CommandEmpty>{empty}</CommandEmpty>
            {matches.length > 0 && (
              <CommandGroup heading={matches.length >= LIMIT ? `Primeros ${LIMIT}; escribe para afinar` : "Artículos"}>
                {matches.map((option) => (
                  <CommandItem
                    key={option.ref}
                    value={option.ref}
                    onSelect={() => {
                      onPick(option.ref);
                      setOpen(false);
                      setQuery("");
                    }}
                    className="min-h-11 items-start gap-3 py-2"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="font-medium">{option.ref}</span>
                      <span className="text-pretty text-muted-foreground">{option.description}</span>
                    </span>
                    {option.note && <span className="shrink-0 text-label text-muted-foreground">{option.note}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
