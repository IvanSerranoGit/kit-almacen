"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { capture } from "@/lib/capture";
import { BRANCHES, SITE_BY_KEY, type SiteKey } from "@/lib/engine";
import { countOf, formatDayTime, formatPieces } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { piecesOf } from "@/lib/summary";
import { EmptyState } from "@/components/app/empty-state";
import { FormField } from "@/components/app/form-field";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge, transferStatusKey } from "@/components/app/status-badge";
import { StockLines, pickLinesOf, piecesOfLines, type StockLine } from "@/components/app/stock-lines";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const HELP: HelpItem[] = [
  ["Traspaso", "Una sede le manda material a otra, sin pasar por CEDIS. Guarda el mismo registro que una transferencia."],
  ["Por lote", "El lote es obligatorio. Se sugiere el que caduca primero; los vencidos no se pueden enviar."],
  ["En tránsito", "Lo enviado no suma a ninguna sede hasta que el destino confirma la recepción."],
  ["Por confirmar", "Falta que DIART diga quién inicia un traspaso y si requiere autorización."],
];

/** Traspasos directos entre sedes: envío por lote y seguimiento. */
export function TransfersScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const site = role.site!;
  const [dest, setDest] = useState<SiteKey | "">("");
  const [lines, setLines] = useState<StockLine[]>([]);
  const [tried, setTried] = useState(false);

  const pieces = piecesOfLines(lines);
  const errors = {
    dest: dest ? undefined : "Elige la sede de destino.",
    lines: pieces > 0 ? undefined : "Agrega al menos un artículo.",
  };

  const submit = () => {
    setTried(true);
    if (!dest || errors.lines) return;
    const ok = capture([{ kind: "TRA", origin: site, dest, lines: pickLinesOf(lines), user: role.person }], {
      message: (snapshot) => `Traspaso ${snapshot.S.transfers.at(-1)?.folio ?? ""} enviado a ${SITE_BY_KEY[dest].shortName}`,
      description: `${formatPieces(pieces)} en tránsito hasta que ${SITE_BY_KEY[dest].shortName} las reciba.`,
    });
    if (ok) {
      setDest("");
      setLines([]);
      setTried(false);
    }
  };

  const history = S.transfers
    .filter((t) => t.kind === "direct" && (t.origin === site || t.dest === site))
    .slice(-8)
    .reverse();

  return (
    <>
      <PageHeader
        title="Traspasos"
        help={HELP}
        description={`Envía material de ${SITE_BY_KEY[site].name} a otra sede, por lote.`}
        action={
          <Button size="lg" onClick={submit}>
            <Send aria-hidden data-icon="inline-start" />
            Enviar traspaso
          </Button>
        }
        actionNote={lines.length ? `${countOf(lines.length, "artículo", "artículos")} · ${formatPieces(pieces)}` : undefined}
      />

      <div className="flex flex-col gap-5 pb-8">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <FormField label="Sede de destino" error={tried ? errors.dest : undefined} className="w-full md:w-72">
            {(id, describedBy) => (
              <Select value={dest} onValueChange={(value) => setDest(value as SiteKey)}>
                <SelectTrigger id={id} aria-invalid={(tried && !!errors.dest) || undefined} aria-describedby={describedBy} className="w-full bg-card data-[size=default]:h-9 dark:bg-card">
                  <SelectValue placeholder="Elige la sede" />
                </SelectTrigger>
                <SelectContent>
                  {BRANCHES.filter((s) => s.key !== site).map((s) => (
                    <SelectItem key={s.key} value={s.key} className="min-h-11 md:min-h-8">
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <ProvisionalBadge label="Quién inicia y quién autoriza: por confirmar" className={tried && errors.dest ? "mb-7" : "mb-1.5"} />
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Material por enviar</h2>
          <StockLines site={site} lines={lines} onChange={setLines} label="Material por enviar" />
          {tried && errors.lines && (
            <p role="alert" className="text-label text-danger-foreground">
              {errors.lines}
            </p>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Traspasos de la sede</h2>
        {history.length ? (
          <ul aria-label="Traspasos de la sede" className="divide-y overflow-hidden rounded-xl border bg-card">
            {history.map((t) => (
              <li key={t.folio} className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {t.folio} · {t.origin === site ? `a ${SITE_BY_KEY[t.dest].shortName}` : `de ${SITE_BY_KEY[t.origin].shortName}`}
                    <StatusBadge status={transferStatusKey(t.status)} />
                  </span>
                  <span className="text-label text-muted-foreground">
                    {t.origin === site ? "Enviado" : "Enviado por el origen"} {formatDayTime(t.day, t.minute)} · {t.user}
                  </span>
                </span>
                <span className="shrink-0">{formatPieces(piecesOf(t.lines))}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState icon={Send} title="Sin traspasos" description="Aquí aparecen los traspasos que la sede envía o recibe de otras sedes." />
          </div>
        )}
      </section>
    </>
  );
}
