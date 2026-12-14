import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Term } from "@/components/app/term";

interface KpiStatProps extends React.ComponentProps<"div"> {
  label: string;
  /** Explicación del indicador; vuelve la etiqueta un término con ayuda. */
  help?: string;
  value: string;
  /** Nota bajo la cifra: "36 insumos", "5 lotes". */
  note?: string;
  /** Variación contra el periodo anterior, ya con formato: "8 %". */
  change?: { direction: "up" | "down"; text: string };
}

/** Indicador sin tarjeta ni ícono de color: etiqueta, cifra y una nota. */
export function KpiStat({ label, help, value, note, change, className, ...props }: KpiStatProps) {
  const Arrow = change?.direction === "down" ? ArrowDownRight : ArrowUpRight;
  return (
    <div data-slot="kpi-stat" className={cn("flex min-w-0 flex-col gap-1", className)} {...props}>
      <dt className="text-label text-muted-foreground">{help ? <Term help={help}>{label}</Term> : label}</dt>
      <dd className="flex flex-col gap-1">
        <span className="text-2xl font-medium text-foreground @3xl:text-3xl">{value}</span>
        {(note || change) && (
          <span className="flex flex-wrap items-center gap-x-2 text-label text-muted-foreground">
            {change && (
              <span className="inline-flex items-center gap-0.5 text-foreground">
                <Arrow aria-hidden className="size-3.5" />
                <span className="sr-only">{change.direction === "up" ? "Subió" : "Bajó"}</span>
                {change.text}
              </span>
            )}
            {note}
          </span>
        )}
      </dd>
    </div>
  );
}

/** Fila de indicadores separados por líneas, sin tarjetas. Pasa a 4 columnas cuando su contenedor da el ancho. */
export function KpiRow({ className, ...props }: React.ComponentProps<"dl">) {
  return (
    <div data-slot="kpi-row" className="@container">
      <dl
        className={cn(
          "grid grid-cols-2 gap-x-6 gap-y-5 border-y py-5 @3xl:grid-cols-4 @3xl:gap-x-0 @3xl:divide-x @3xl:[&>*]:px-6 @3xl:[&>*:first-child]:pl-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}
