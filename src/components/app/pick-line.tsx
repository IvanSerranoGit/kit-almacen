"use client";

import { useId, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import type { LotStock } from "@/lib/engine";
import { formatDay, formatNumber, formatPieces } from "@/lib/format";
import { allocated, expiryRange, isSuggested, suggestLots, usableLots, type Allocation } from "@/lib/picking";
import { cn } from "@/lib/utils";
import { ExpiryBadge } from "@/components/app/expiry-badge";
import { QuantityInput } from "@/components/app/quantity-input";
import { TODAY } from "@/lib/engine";
import { Button } from "@/components/ui/button";

interface PickLineProps {
  reference: string;
  description: string;
  /** Lotes de la referencia en el almacén de donde salen las piezas. */
  lots: LotStock[];
  /** Piezas pedidas (surtido); sin valor, la cantidad es libre hasta lo disponible. */
  requested?: number;
  allocation: Allocation;
  onChange(allocation: Allocation): void;
  onRemove?(): void;
  /** Rangos de aviso de caducidad, para marcar lotes por vencer. */
  ranges: number[];
}

/**
 * Renglón de salida con elección de lote. La cantidad se reparte sola empezando por el lote
 * que caduca primero; «Elegir lotes» deja cambiarlo a mano. Los lotes vencidos no aparecen.
 */
export function PickLine({ reference, description, lots, requested, allocation, onChange, onRemove, ranges }: PickLineProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const usable = usableLots(lots);
  const available = usable.reduce((t, l) => t + l.qty, 0);
  const total = allocated(allocation);
  const max = requested === undefined ? available : Math.min(requested, available);
  const suggested = isSuggested(lots, allocation);
  const chosen = usable.filter((l) => (allocation[l.lot] ?? 0) > 0);
  const short = requested !== undefined && total < requested;

  return (
    <li data-slot="pick-line" className="flex flex-col gap-3 p-4 md:px-5">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-medium">{reference}</span>
          <span className="text-pretty text-muted-foreground">{description}</span>
          <span className={cn("text-label", short ? "text-warning-foreground" : "text-muted-foreground")}>
            {requested !== undefined ? `Pedido: ${formatNumber(requested)} · ` : ""}
            {available ? `${formatNumber(available)} ${available === 1 ? "disponible" : "disponibles"}` : "sin existencia vigente"}
            {short && available > 0 ? (available < requested ? " · no alcanza" : ` · se ${total === 1 ? "surte" : "surten"} ${formatNumber(total)}`) : ""}
          </span>
        </div>
        <QuantityInput label={`Cantidad de ${reference}`} value={total} max={max} disabled={!available} onChange={(qty) => onChange(suggestLots(lots, qty))} className="shrink-0" />
        {onRemove && (
          <Button type="button" variant="ghost" size="icon-lg" aria-label={`Quitar ${reference}`} onClick={onRemove} className="-mr-2 shrink-0 text-muted-foreground">
            <X aria-hidden />
          </Button>
        )}
      </div>

      {available > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-label text-pretty text-muted-foreground">
              {chosen.length
                ? `${chosen.map((l) => `${formatNumber(allocation[l.lot])} del lote ${l.lot}`).join(" · ")} · ${suggested ? "sugerido: caduca primero" : "elegido a mano"}`
                : "Sin piezas elegidas"}
            </p>
            {usable.length > 1 && (
              <Button type="button" variant="ghost" size="lg" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)} className="-mx-2 text-muted-foreground">
                Elegir lotes
                <ChevronDown aria-hidden data-icon="inline-end" className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")} />
              </Button>
            )}
          </div>
          {open && usable.length > 1 && (
            <ul id={panelId} aria-label={`Lotes de ${reference}`} className="divide-y overflow-hidden rounded-lg border bg-background">
              {usable.map((lot, index) => {
                const others = total - (allocation[lot.lot] ?? 0);
                return (
                  <li key={lot.lot} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        Lote {lot.lot}
                        <ExpiryBadge short daysLeft={lot.expiry - TODAY} range={expiryRange(lot.expiry, ranges)} />
                      </span>
                      <span className="text-label text-muted-foreground">
                        Caduca {formatDay(lot.expiry, "medium")} · {formatPieces(lot.qty)}
                        {index === 0 ? " · caduca primero" : ""}
                      </span>
                    </span>
                    <QuantityInput
                      label={`Piezas del lote ${lot.lot}`}
                      value={allocation[lot.lot] ?? 0}
                      max={requested === undefined ? lot.qty : Math.min(lot.qty, Math.max(0, requested - others))}
                      onChange={(qty) => onChange({ ...allocation, [lot.lot]: qty })}
                      className="shrink-0"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
