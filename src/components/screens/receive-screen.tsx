"use client";

import { useState } from "react";
import { ArrowLeft, PackageCheck, Truck } from "lucide-react";
import { capture } from "@/lib/capture";
import { useCatalog } from "@/lib/catalog-store";
import { SITE_BY_KEY, type Transfer } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatNumber, formatPieces, formatRelativeDay } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { piecesOf } from "@/lib/summary";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { QuantityInput } from "@/components/app/quantity-input";
import { StatusBadge, transferStatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["En tránsito", "Lo que CEDIS u otra sede ya envió. No suma a tu existencia hasta que confirmas la recepción."],
  ["Por lote", "Confirma cuántas piezas llegaron de cada lote. Por defecto, todo lo enviado."],
  ["Diferencia", "Si llegó menos, lo que falta queda como diferencia por aclarar con el origen. No se pierde de vista."],
];

const lineKey = (l: { ref: string; lot: string }) => `${l.ref}|${l.lot}`;

/** Confirmación por lote de una transferencia. */
function Confirm({ transfer, role, onBack }: { transfer: Transfer; role: Role; onBack(): void }) {
  const catalog = useCatalog();
  const [received, setReceived] = useState<Record<string, number>>(() => Object.fromEntries(transfer.lines.map((l) => [lineKey(l), l.qty])));
  const sent = piecesOf(transfer.lines);
  const got = transfer.lines.reduce((t, l) => t + (received[lineKey(l)] ?? 0), 0);
  const missing = sent - got;

  const submit = () => {
    const ok = capture([{ kind: "RCP", transfer: transfer.folio, user: role.person, lines: transfer.lines.map((l) => ({ ref: l.ref, lot: l.lot, qty: received[lineKey(l)] ?? 0 })) }], {
      message: missing ? `Transferencia ${transfer.folio} recibida con diferencia` : `Transferencia ${transfer.folio} recibida completa`,
      description: missing ? `Faltaron ${formatPieces(missing)}: queda por aclarar con ${SITE_BY_KEY[transfer.origin].shortName}.` : `${formatPieces(got)} ya suman a tu existencia.`,
    });
    if (ok) onBack();
  };

  return (
    <>
      <PageHeader
        title={`Recibir ${transfer.folio}`}
        description={`De ${SITE_BY_KEY[transfer.origin].name} · salió ${formatDayTime(transfer.day, transfer.minute)} · ${countOf(transfer.lines.length, "lote", "lotes")}`}
        action={
          <Button size="lg" onClick={submit}>
            <PackageCheck aria-hidden data-icon="inline-start" />
            Confirmar recepción
          </Button>
        }
        actionNote={missing ? `${formatNumber(got)} de ${formatPieces(sent)} · faltan ${formatNumber(missing)}` : `${formatPieces(sent)} · completo`}
      />
      <Button size="lg" variant="outline" onClick={onBack} className="mb-4">
        <ArrowLeft aria-hidden data-icon="inline-start" />
        Volver a la lista
      </Button>

      <ul aria-label="Lotes enviados" className="divide-y overflow-hidden rounded-xl border bg-card">
        {transfer.lines.map((line) => {
          const value = received[lineKey(line)] ?? 0;
          return (
            <li key={lineKey(line)} className="flex items-center gap-3 p-4 md:px-5">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium">{line.ref}</span>
                <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                <span className="text-label text-muted-foreground">
                  Lote {line.lot} · caduca {formatDay(line.expiry, "medium")} · enviadas {formatNumber(line.qty)}
                </span>
                {value < line.qty && <span className="text-label text-warning-foreground">Faltan {formatNumber(line.qty - value)}</span>}
              </span>
              <QuantityInput label={`Recibidas de ${line.ref}, lote ${line.lot}`} value={value} max={line.qty} onChange={(qty) => setReceived({ ...received, [lineKey(line)]: qty })} className="shrink-0" />
            </li>
          );
        })}
      </ul>

      {missing > 0 && (
        <p className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-4 md:px-5">
          <StatusBadge status="con-diferencia" />
          <span className="text-pretty">
            Faltan {formatPieces(missing)}. Al confirmar queda una diferencia por aclarar con {SITE_BY_KEY[transfer.origin].shortName}; esas piezas no suman a ninguna sede mientras tanto.
          </span>
        </p>
      )}
    </>
  );
}

/** Recibir transferencias: lo que viene en camino a la sede y su confirmación por lote. */
export function ReceiveScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const site = role.site!;
  const [selected, setSelected] = useState<string | null>(null);

  const incoming = S.transfers.filter((t) => t.status === "transit" && t.dest === site);
  const current = incoming.find((t) => t.folio === selected);
  const recent = S.transfers
    .filter((t) => t.dest === site && t.status !== "transit")
    .slice(-6)
    .reverse();

  if (current) return <Confirm key={current.folio} transfer={current} role={role} onBack={() => setSelected(null)} />;

  return (
    <>
      <PageHeader
        title="Recibir transferencias"
        help={HELP}
        description={incoming.length ? `${countOf(incoming.length, "transferencia viene", "transferencias vienen")} en camino a ${SITE_BY_KEY[site].name}. Confirma por lote lo que llegó.` : `Nada en camino a ${SITE_BY_KEY[site].name}.`}
      />

      <section className="flex flex-col gap-3 pb-8">
        <h2 className="text-lg font-semibold">En camino</h2>
        {incoming.length ? (
          <ul aria-label="Transferencias por recibir" className="divide-y overflow-hidden rounded-xl border bg-card">
            {incoming.map((t, index) => (
              <li key={t.folio} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:gap-4 md:px-5 md:py-3.5">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Truck aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium">
                      {t.folio} · de {SITE_BY_KEY[t.origin].shortName}
                    </span>
                    <span className="text-label text-pretty text-muted-foreground">
                      {formatPieces(piecesOf(t.lines))} en {countOf(t.lines.length, "lote", "lotes")} · {t.kind === "direct" ? "traspaso entre sedes" : "surtido de CEDIS"} · salió {formatDayTime(t.day, t.minute)} · llega {formatRelativeDay(t.arrivalDay)}
                    </span>
                  </div>
                </div>
                <Button size="lg" variant={index === 0 ? "default" : "secondary"} onClick={() => setSelected(t.folio)} className="md:min-w-32">
                  Recibir
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState icon={PackageCheck} title="Nada por recibir" description="Aquí aparece cada transferencia en cuanto el origen la envía." />
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Recibidas recientemente</h2>
          <ul aria-label="Transferencias recibidas" className="divide-y overflow-hidden rounded-xl border bg-card">
            {recent.map((t) => {
              const reception = S.receptions.find((r) => r.folio === t.reception);
              return (
                <li key={t.folio} className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                      {t.folio} · de {SITE_BY_KEY[t.origin].shortName}
                      <StatusBadge status={transferStatusKey(t.status)} />
                    </span>
                    <span className="text-label text-muted-foreground">
                      {reception ? `${reception.folio} · ${formatDayTime(reception.day, reception.minute)} · ${reception.user}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0">{formatPieces(t.lines.reduce((total, l) => total + (l.received ?? l.qty), 0))}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
