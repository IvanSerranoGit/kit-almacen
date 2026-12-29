"use client";

import { useCan } from "@/lib/config-store";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { capture } from "@/lib/capture";
import { useCatalog } from "@/lib/catalog-store";
import { SITE_BY_KEY, type LotRow } from "@/lib/engine";
import { formatDay, formatPieces } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { EvidenceField } from "@/components/app/evidence-field";
import { FormField } from "@/components/app/form-field";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const keyOf = (l: Pick<LotRow, "site" | "ref" | "lot">) => `${l.site}|${l.ref}|${l.lot}`;

interface WriteOffPanelProps {
  role: Role;
  /** Lotes vencidos a la vista. */
  expired: LotRow[];
  /** Lotes con una baja ya pedida (`sede|referencia|lote`). */
  pending: ReadonlySet<string>;
}

/** Lotes vencidos y su baja: el almacén de la sede la pide con motivo y Gerencia la autoriza. */
export function WriteOffPanel({ role, expired, pending }: WriteOffPanelProps) {
  const catalog = useCatalog();
  const [target, setTarget] = useState<LotRow | null>(null);
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState<string>();
  const [tried, setTried] = useState(false);
  const allowed = useCan(role.profile, "writeoff");
  const error = reason.trim() ? undefined : "Anota el motivo de la baja.";
  const close = () => {
    setTarget(null);
    setReason("");
    setEvidence(undefined);
    setTried(false);
  };

  return (
    <section aria-labelledby="bajas" className="mb-6 flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="bajas" className="text-lg font-semibold">
          Vencidos por dar de baja
        </h2>
        <p className="text-label text-pretty text-muted-foreground">
          Un lote vencido no se puede surtir ni usar. Sale del inventario solo con una baja: {allowed ? "tú la pides y Gerencia la autoriza." : "la pide el almacén de la sede y la autoriza Gerencia."}
        </p>
      </div>
      <ul aria-label="Lotes vencidos" className="divide-y overflow-hidden rounded-xl border bg-card">
        {expired.map((lot) => (
          <li key={keyOf(lot)} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:gap-4 md:px-5 md:py-3.5">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium">
                {lot.ref} · lote {lot.lot}
              </span>
              <span className="text-pretty text-muted-foreground">{catalog.itemOf(lot.ref).description}</span>
              <span className="text-label text-muted-foreground">
                {formatPieces(lot.qty)} en {SITE_BY_KEY[lot.site].shortName} · venció el {formatDay(lot.expiry, "medium")}
              </span>
            </span>
            {pending.has(keyOf(lot)) ? (
              <StatusBadge status="por-autorizar" label="Baja por autorizar" />
            ) : allowed && lot.site === role.site ? (
              <Button size="lg" variant="secondary" onClick={() => setTarget(lot)}>
                <Trash2 aria-hidden data-icon="inline-start" />
                Pedir baja
              </Button>
            ) : (
              <StatusBadge status="vencido" label="Sin baja pedida" />
            )}
          </li>
        ))}
      </ul>

      <Dialog open={target !== null} onOpenChange={(next) => !next && close()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto sm:max-w-lg">
          {target && (
            <>
              <DialogHeader>
                <DialogTitle>Pedir baja del lote {target.lot}</DialogTitle>
                <DialogDescription>
                  {formatPieces(target.qty)} de {target.ref} en {SITE_BY_KEY[target.site].shortName}, vencido el {formatDay(target.expiry, "medium")}. Sigue en el inventario hasta que Gerencia autorice la baja.
                </DialogDescription>
              </DialogHeader>
              <FormField label="Motivo de la baja" error={tried ? error : undefined}>
                {(id, describedBy) => <Textarea id={id} name="motivo" placeholder="Por ejemplo: lote vencido, se separa para destrucción…" value={reason} aria-invalid={(tried && !!error) || undefined} aria-describedby={describedBy} onChange={(event) => setReason(event.currentTarget.value)} />}
              </FormField>
              <EvidenceField value={evidence} onChange={setEvidence} />
              <DialogFooter className="gap-2">
                <Button size="lg" variant="outline" onClick={close}>
                  Cancelar
                </Button>
                <Button
                  size="lg"
                  onClick={() => {
                    setTried(true);
                    if (error) return;
                    const ok = capture([{ kind: "BAJ", site: target.site, ref: target.ref, lot: target.lot, reason: reason.trim(), evidence, user: role.person }], {
                      message: (snapshot) => `Baja ${snapshot.S.adjustments.at(-1)?.folio ?? ""} pedida`,
                      description: "Espera la autorización de Gerencia; la existencia no cambia todavía.",
                    });
                    if (ok) close();
                  }}
                >
                  Pedir baja
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
