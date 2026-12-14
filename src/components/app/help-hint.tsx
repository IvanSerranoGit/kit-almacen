import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Una viñeta de ayuda: qué es y para qué sirve una parte de la pantalla. */
export type HelpItem = [term: string, text: string];

/** Ayuda de la pantalla: ⓘ junto al título, cerrada por defecto. */
export function HelpHint({ items }: { items: HelpItem[] }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Ayuda de esta pantalla" className="text-muted-foreground">
          <Info aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-88 max-w-[calc(100vw-2rem)] p-4">
        <dl className="flex flex-col gap-3">
          {items.map(([term, text]) => (
            <div key={term} className="flex flex-col gap-0.5">
              <dt className="font-medium">{term}</dt>
              <dd className="text-pretty text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
