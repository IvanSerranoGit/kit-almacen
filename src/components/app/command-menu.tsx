"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Package, RotateCcw, Undo2 } from "lucide-react";
import { undoLast } from "@/lib/capture";
import { ITEMS, SUPPLIER_BY_KEY, WAREHOUSE_BY_KEY } from "@/lib/engine";
import { formatDay, initials } from "@/lib/format";
import { ROLES, ROLE_BY_WAREHOUSE, screenHref, screensOf, type Role } from "@/lib/navigation";
import { useOperations, useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";

interface FolioEntry {
  folio: string;
  detail: string;
  href: string;
}

const itemClass = "min-h-11 md:min-h-9";

/** Búsqueda global (⌘K / Ctrl+K): pantallas, espacios, insumos y folios. */
export function CommandMenu({ role }: { role: Role }) {
  const router = useRouter();
  const open = useUi((state) => state.commandOpen);
  const setOpen = useUi((state) => state.setCommandOpen);
  const openKardex = useUi((state) => state.openKardex);
  const openDocument = useUi((state) => state.openDocument);
  const setResetOpen = useUi((state) => state.setResetOpen);
  const captured = useOperations((state) => state.ops.length);
  const { S } = useSnapshot();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen(!useUi.getState().commandOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  // Los folios son cientos: solo se listan cuando ya se escribió algo.
  const folios = useMemo<FolioEntry[]>(() => {
    if (query.trim().length < 2) return [];
    const list: FolioEntry[] = [];
    for (const r of S.requisitions)
      list.push({ folio: r.folio, detail: `Requisición de ${WAREHOUSE_BY_KEY[r.warehouse].name} · ${formatDay(r.day)}`, href: screenHref(ROLE_BY_WAREHOUSE[r.warehouse].key, "pedir") });
    for (const e of S.shipments)
      list.push({ folio: e.folio, detail: `Envío a ${WAREHOUSE_BY_KEY[e.dest].name} · ${formatDay(e.day)}`, href: screenHref(ROLE_BY_WAREHOUSE[e.dest].key, "recibir") });
    for (const o of S.purchaseOrders)
      list.push({ folio: o.folio, detail: `Orden de compra a ${SUPPLIER_BY_KEY[o.supplier].name} · ${formatDay(o.day)}`, href: screenHref("central", "compras") });
    for (const c of S.counts)
      list.push({ folio: c.folio, detail: `Conteo físico en ${WAREHOUSE_BY_KEY[c.warehouse].name} · ${formatDay(c.day)}`, href: screenHref(ROLE_BY_WAREHOUSE[c.warehouse].key, "conteo") });
    return list.reverse();
  }, [S, query]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
      title="Buscar"
      description="Busca un insumo, un folio o una pantalla, o cambia de espacio."
      className="sm:max-w-xl"
    >
      <Command>
      <CommandInput placeholder="Buscar insumo, folio o pantalla…" value={query} onValueChange={setQuery} className="text-base md:text-sm" />
      <CommandList className="max-h-[min(60dvh,26rem)]">
        <CommandEmpty>Nada coincide. Prueba con el nombre o la clave de un insumo, o con un folio como RQ-NTE-0037.</CommandEmpty>
        <CommandGroup heading={`Pantallas de ${role.name}`}>
          {screensOf(role).map((screen) => {
            const Icon = screen.icon;
            return (
              <CommandItem key={screen.slug} value={`pantalla ${screen.label}`} onSelect={() => go(screenHref(role.key, screen.slug))} className={itemClass}>
                <Icon aria-hidden />
                {screen.label}
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandGroup heading="Cambiar de espacio">
          {ROLES.filter((item) => item.key !== role.key).map((item) => (
            <CommandItem key={item.key} value={`espacio ${item.name} ${item.person}`} onSelect={() => go(screenHref(item.key, "inicio"))} className={itemClass}>
              <span aria-hidden className="grid size-5 place-items-center rounded-md bg-secondary text-badge font-medium">
                {initials(item.person)}
              </span>
              {item.name}
              <CommandShortcut className="tracking-normal">{item.person}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Insumos">
          {ITEMS.map((item) => (
            <CommandItem key={item.sku} value={`${item.name} ${item.sku}`} onSelect={() => openKardex(item.sku)} className={itemClass}>
              <Package aria-hidden />
              <span className="truncate">{item.name}</span>
              <CommandShortcut className="tracking-normal">{item.sku}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        {folios.length > 0 && (
          <CommandGroup heading="Folios">
            {folios.map((entry) => (
              <CommandItem key={entry.folio} value={`folio ${entry.folio}`} onSelect={() => openDocument(entry.folio)} className={itemClass}>
                <FileText aria-hidden />
                {entry.folio}
                <CommandShortcut className="truncate tracking-normal">{entry.detail}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="Demo">
          <CommandItem
            value="deshacer el último registro"
            disabled={captured === 0}
            onSelect={() => {
              setOpen(false);
              undoLast();
            }}
            className={itemClass}
          >
            <Undo2 aria-hidden />
            Deshacer el último registro
          </CommandItem>
          <CommandItem
            value="restablecer la demo"
            onSelect={() => {
              setOpen(false);
              setResetOpen(true);
            }}
            className={itemClass}
          >
            <RotateCcw aria-hidden />
            Restablecer la demo…
          </CommandItem>
        </CommandGroup>
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
