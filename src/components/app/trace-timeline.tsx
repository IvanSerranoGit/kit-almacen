import { SITE_BY_KEY, type Movement } from "@/lib/engine";
import { MOVEMENT_LABEL } from "@/lib/activity";
import { formatDay, formatMinute, formatNumber, formatPieces } from "@/lib/format";
import { isInbound } from "@/lib/trace";
import { cn } from "@/lib/utils";

/** Qué pasó con las piezas, dicho para quien atiende un retiro de producto. */
function describe(m: Movement): string {
  const site = SITE_BY_KEY[m.site].shortName;
  const other = m.counterpart ? SITE_BY_KEY[m.counterpart].shortName : null;
  switch (m.type) {
    case "INI":
      return `Carga inicial en ${site}`;
    case "ENT":
      return `Entrada de proveedor en ${site}`;
    case "TRS":
      return other ? `Salió de ${site} hacia ${other}` : `Salió de ${site} por transferencia`;
    case "REC":
      return other ? `Se recibió en ${site}, de ${other}` : `Se recibió en ${site}`;
    case "REM":
      return `Remisión por procedimiento en ${site}`;
    case "SAL":
      return `Salida por procedimiento en ${site}`;
    default:
      return `${MOVEMENT_LABEL[m.type]} en ${site}`;
  }
}

/** Historia de un lote: cada movimiento con fecha, sede, documento, cantidad y saldo del lote en esa sede. */
export function TraceTimeline({ history, className }: { history: Movement[]; className?: string }) {
  return (
    <ol data-slot="trace-timeline" aria-label="Historia del lote" className={cn("flex flex-col", className)}>
      {history.map((m, index) => {
        const inbound = isInbound(m.type);
        const newDay = index === 0 || history[index - 1].day !== m.day;
        return (
          <li key={m.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-x-3">
            <span aria-hidden className="relative flex justify-center">
              {index < history.length - 1 && <span className="absolute top-3 bottom-[-0.75rem] w-px bg-border" />}
              <span className={cn("relative mt-1.5 size-2.5 rounded-4xl border-2 bg-card", inbound ? "border-primary" : "border-muted-foreground")} />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5 pb-5">
              <span className="text-pretty">{describe(m)}</span>
              <span className="text-label text-pretty text-muted-foreground">
                {newDay ? formatDay(m.day, "medium") : "Mismo día"} · {formatMinute(m.minute)} · {m.folio}
                {m.source && m.source !== m.folio ? ` (${m.source})` : ""} · {m.user}
              </span>
            </span>
            <span className="flex flex-col items-end gap-0.5 pb-5 text-right">
              <span className="font-medium whitespace-nowrap">
                <span aria-hidden>{inbound ? "+" : "−"}</span>
                <span className="sr-only">{inbound ? "Entraron " : "Salieron "}</span>
                {formatPieces(m.qty)}
              </span>
              <span className="text-label whitespace-nowrap text-muted-foreground">
                quedan {formatNumber(m.lotBalance)} en {SITE_BY_KEY[m.site].shortName}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
