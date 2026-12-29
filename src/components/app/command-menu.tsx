"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Undo2 } from "lucide-react";
import { undoLast } from "@/lib/capture";
import { useConfig } from "@/lib/config-store";
import { initials } from "@/lib/format";
import { ROLES, screenHref, screensOf, type Role } from "@/lib/navigation";
import { useOperations } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";

const itemClass = "min-h-11 md:min-h-9";

/** Búsqueda global (⌘K / Ctrl+K): pantallas del espacio y cambio de perfil o sede. */
export function CommandMenu({ role }: { role: Role }) {
  const router = useRouter();
  const open = useUi((state) => state.commandOpen);
  const setOpen = useUi((state) => state.setCommandOpen);
  const setResetOpen = useUi((state) => state.setResetOpen);
  const captured = useOperations((state) => state.ops.length);
  const config = useConfig((state) => state.config);
  const permissions = useConfig((state) => state.permissions);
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
      description="Busca una pantalla, o cambia de perfil o de sede."
      className="sm:max-w-xl"
    >
      <Command>
        <CommandInput placeholder="Buscar pantalla, perfil o sede…" value={query} onValueChange={setQuery} className="text-base md:text-sm" />
        <CommandList className="max-h-[min(60dvh,26rem)]">
          <CommandEmpty>Nada coincide. Prueba con el nombre de una pantalla, de un perfil o de una sede, como León.</CommandEmpty>
          <CommandGroup heading={`Pantallas de ${role.title}`}>
            {screensOf(role, config, permissions).map((screen) => {
              const Icon = screen.icon;
              return (
                <CommandItem key={screen.slug} value={`pantalla ${screen.label}`} onSelect={() => go(screenHref(role.key, screen.slug))} className={itemClass}>
                  <Icon aria-hidden />
                  {screen.label}
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandGroup heading="Cambiar de perfil o sede">
            {ROLES.filter((item) => item.key !== role.key).map((item) => (
              <CommandItem key={item.key} value={`espacio ${item.title} ${item.personRole} ${item.person}`} onSelect={() => go(screenHref(item.key, "inicio"))} className={itemClass}>
                <span aria-hidden className="grid size-5 place-items-center rounded-md bg-secondary text-badge font-medium">
                  {initials(item.person)}
                </span>
                {item.title}
                <CommandShortcut className="tracking-normal">{item.personRole}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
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
