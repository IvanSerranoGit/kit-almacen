"use client";

import { TODAY } from "@/lib/engine";
import { formatDay } from "@/lib/format";
import { useUi } from "@/lib/ui-store";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const SECTIONS: { title: string; text: string }[] = [
  {
    title: "Qué es",
    text: "Un sistema de control de almacenes para una red clínica: un Almacén Central y cuatro unidades. Responde cuánto se usa, dónde se usó y cuándo hay que comprar.",
  },
  {
    title: "Espacios de trabajo",
    text: "Dirección ve toda la red. El Almacén Central compra y surte. Cada unidad pide, recibe, entrega a sus áreas y cuenta. Cambia de espacio con el selector de arriba.",
  },
  {
    title: "Qué es simulado",
    text: `Los datos son 13 semanas de operación generadas por un motor, hasta el ${formatDay(TODAY, "medium")}. Lo que captures se guarda solo en este navegador.`,
  },
  {
    title: "Deshacer y restablecer",
    text: "Después de cada registro aparece un aviso con Deshacer. Para volver a los datos originales, usa Restablecer la demo en el selector de espacio.",
  },
  {
    title: "Buscar",
    text: "Con ⌘K o Ctrl+K puedes ir a un insumo, un folio o una pantalla, y cambiar de espacio.",
  },
];

/** Guía de la demo, desde "?" en cualquier pantalla. El contenido completo y el recorrido guiado llegan en la Fase 5. */
export function GuideSheet() {
  const open = useUi((state) => state.guideOpen);
  const setOpen = useUi((state) => state.setGuideOpen);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="gap-1 border-b p-5">
          <SheetTitle className="text-lg font-semibold">Guía de la demo</SheetTitle>
          <SheetDescription>Lo esencial para recorrerla.</SheetDescription>
        </SheetHeader>
        <dl className="flex flex-col gap-5 overflow-y-auto p-5">
          {SECTIONS.map((section) => (
            <div key={section.title} className="flex flex-col gap-1">
              <dt className="font-medium">{section.title}</dt>
              <dd className="text-pretty text-muted-foreground">{section.text}</dd>
            </div>
          ))}
        </dl>
      </SheetContent>
    </Sheet>
  );
}
