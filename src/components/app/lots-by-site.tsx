import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SITES, type LotRow } from "@/lib/engine";
import { formatDay, formatMoney, formatPieces } from "@/lib/format";
import { ExpiryBadge } from "@/components/app/expiry-badge";

interface LotsBySiteProps {
  /** Lotes con existencia de una referencia. */
  lots: LotRow[];
  /** Dirección del rastreo de un lote; sin ella, los lotes no son enlaces. */
  traceHref?(lot: LotRow): string;
  /** Costo unitario para mostrar el valor; sin él, solo piezas. */
  unitCost?: number;
}

/** Existencia de una referencia por sede, con sus lotes del que caduca primero al último. */
export function LotsBySite({ lots, traceHref, unitCost }: LotsBySiteProps) {
  const bySite = SITES.map((site) => ({ site, lots: lots.filter((l) => l.site === site.key).sort((a, b) => a.expiry - b.expiry) })).filter((g) => g.lots.length);
  return (
    <ul className="flex flex-col gap-3">
      {bySite.map(({ site, lots: siteLots }) => {
        const pieces = siteLots.reduce((t, l) => t + l.qty, 0);
        return (
          <li key={site.key} className="overflow-hidden rounded-lg border">
            <div className="flex items-baseline justify-between gap-3 bg-muted px-3 py-2">
              <span className="font-medium">{site.name}</span>
              <span>
                {formatPieces(pieces)}
                {unitCost !== undefined && <span className="text-muted-foreground"> · {formatMoney(pieces * unitCost)}</span>}
              </span>
            </div>
            <ul aria-label={`Lotes en ${site.name}`} className="divide-y">
              {siteLots.map((lot) => {
                const content = (
                  <>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        Lote {lot.lot}
                        <ExpiryBadge daysLeft={lot.daysLeft} range={lot.range} />
                      </span>
                      <span className="text-label text-muted-foreground">Caduca {formatDay(lot.expiry, "medium")}</span>
                    </span>
                    <span className="shrink-0">{formatPieces(lot.qty)}</span>
                  </>
                );
                return (
                  <li key={lot.lot}>
                    {traceHref ? (
                      <Link href={traceHref(lot)} className="flex min-h-11 items-center gap-3 px-3 py-2.5 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted">
                        <span className="sr-only">Rastrear </span>
                        {content}
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 px-3 py-2.5">{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
