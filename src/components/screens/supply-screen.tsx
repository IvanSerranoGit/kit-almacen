"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ClipboardList, PackageCheck, Stethoscope, Truck } from "lucide-react";
import { capture } from "@/lib/capture";
import { useCatalog } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { CEDIS, SITE_BY_KEY, TODAY, type DocumentRef, type SiteKey } from "@/lib/engine";
import { countOf, formatDayTime, formatNumber, formatPieces, formatRelativeDay } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { allocated, suggestLots, toPickLines, type Allocation } from "@/lib/picking";
import { useSnapshot } from "@/lib/store";
import { piecesOf } from "@/lib/summary";
import { EmptyState } from "@/components/app/empty-state";
import { FormField } from "@/components/app/form-field";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { PickLine } from "@/components/app/pick-line";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const HELP: HelpItem[] = [
  ["Qué se surte", "Requerimientos ya autorizados por Gerencia y remisiones por procedimiento que piden su reposición."],
  ["Por lote", "El sistema sugiere el lote que caduca primero; puedes elegir otro. Los lotes vencidos no se pueden surtir."],
  ["Surtido parcial", "Si no alcanza, se manda lo que hay y se anota el motivo."],
  ["Transferencia", "Al enviar, las piezas salen de CEDIS y quedan en tránsito: no suman a ninguna sede hasta que se reciben."],
  ["Diferencias", "Si una sede recibió de menos, aquí se aclara: apareció en CEDIS o se da por perdida."],
];

interface Source {
  ref: DocumentRef;
  dest: SiteKey;
  title: string;
  meta: string;
  /** Piezas pedidas por referencia. */
  requested: { ref: string; qty: number }[];
}

/** Elección de lotes de un documento y envío de la transferencia. */
function Picking({ source, role, onBack }: { source: Source; role: Role; onBack(): void }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const ranges = useConfig((state) => state.config.expiryRanges);
  const [picks, setPicks] = useState<Record<string, Allocation>>(() => Object.fromEntries(source.requested.map((l) => [l.ref, suggestLots(S.lotsOf(CEDIS, l.ref), l.qty)])));
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);

  const requested = piecesOf(source.requested);
  const sent = source.requested.reduce((t, l) => t + allocated(picks[l.ref] ?? {}), 0);
  const partial = sent < requested;
  const dest = SITE_BY_KEY[source.dest];
  const reasonError = partial && !reason.trim() ? "Anota por qué no se surte completo." : undefined;

  const submit = () => {
    setTried(true);
    if (!sent || reasonError) return;
    const lines = source.requested.flatMap((l) => toPickLines(l.ref, picks[l.ref] ?? {}));
    const ok = capture([{ kind: "SURT", source: source.ref, lines, reason: partial ? reason.trim() : undefined, user: role.person }], {
      message: (snapshot) => `Transferencia ${snapshot.S.transfers.at(-1)?.folio ?? ""} enviada a ${dest.shortName}`,
      description: `${formatPieces(sent)} en tránsito${partial ? " · surtido parcial" : ""}.`,
    });
    if (ok) onBack();
  };

  return (
    <>
      <PageHeader
        title={`Surtir ${source.title}`}
        description={`Para ${dest.name} · ${source.meta}`}
        action={
          <Button size="lg" disabled={!sent} onClick={submit}>
            <Truck aria-hidden data-icon="inline-start" />
            Surtir y enviar
          </Button>
        }
        actionNote={`${formatNumber(sent)} de ${formatPieces(requested)}${partial ? " · parcial" : ""}`}
      />
      <Button size="lg" variant="outline" onClick={onBack} className="mb-4">
        <ArrowLeft aria-hidden data-icon="inline-start" />
        Volver a la lista
      </Button>

      <ul aria-label="Renglones por surtir" className="divide-y overflow-hidden rounded-xl border bg-card">
        {source.requested.map((line) => (
          <PickLine
            key={line.ref}
            reference={line.ref}
            description={catalog.itemOf(line.ref).description}
            lots={S.lotsOf(CEDIS, line.ref)}
            requested={line.qty}
            allocation={picks[line.ref] ?? {}}
            ranges={ranges}
            onChange={(allocation) => setPicks({ ...picks, [line.ref]: allocation })}
          />
        ))}
      </ul>

      {partial && (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border bg-card p-4 md:px-5">
          <p className="flex flex-wrap items-center gap-2">
            <StatusBadge status="surtido-parcial" />
            <span className="text-pretty">
              Se envían {formatNumber(sent)} de {formatPieces(requested)}. Lo que falta no queda pendiente: la sede lo vuelve a pedir.
            </span>
          </p>
          <FormField label="Motivo del surtido parcial" error={tried ? reasonError : undefined}>
            {(id, describedBy) => (
              <Textarea id={id} name="motivo" placeholder="Por ejemplo: sin existencia suficiente en CEDIS…" value={reason} aria-invalid={(tried && !!reasonError) || undefined} aria-describedby={describedBy} onChange={(event) => setReason(event.currentTarget.value)} className="bg-card dark:bg-card" />
            )}
          </FormField>
        </div>
      )}
    </>
  );
}

/** Surtir y enviar (CEDIS): requerimientos autorizados y remisiones por reponer, con elección de lotes. */
export function SupplyScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const [selected, setSelected] = useState<string | null>(null);

  const sources = useMemo(() => {
    const out: Source[] = [];
    for (const r of S.requirements)
      if (r.status === "authorized")
        out.push({
          ref: { type: "requirement", folio: r.folio },
          dest: r.site,
          title: `requerimiento ${r.folio}`,
          meta: `${countOf(r.lines.length, "renglón", "renglones")} · ${formatPieces(piecesOf(r.lines))} · autorizado ${r.authorized ? formatDayTime(r.authorized.day, r.authorized.minute) : ""}`,
          requested: r.lines.map((l) => ({ ref: l.ref, qty: l.qty })),
        });
    for (const i of S.issues)
      if (i.status === "pending") {
        const byRef = new Map<string, number>();
        for (const l of i.lines) byRef.set(l.ref, (byRef.get(l.ref) ?? 0) + l.qty);
        out.push({
          ref: { type: "issue", folio: i.folio },
          dest: i.site,
          title: `remisión ${i.folio}`,
          meta: `procedimiento ${i.procedure} · ${formatPieces(piecesOf(i.lines))} · registrada ${formatDayTime(i.day, i.minute)}`,
          requested: [...byRef].map(([ref, qty]) => ({ ref, qty })),
        });
      }
    return out;
  }, [S]);

  const current = sources.find((s) => s.ref.folio === selected);
  const differences = S.differences.filter((d) => d.status === "open");
  const transit = S.transfers.filter((t) => t.status === "transit" && t.origin === CEDIS);
  const requirements = sources.filter((s) => s.ref.type === "requirement").length;
  const remissions = sources.length - requirements;

  if (current) return <Picking key={current.ref.folio} source={current} role={role} onBack={() => setSelected(null)} />;

  const summary = [requirements ? countOf(requirements, "requerimiento autorizado", "requerimientos autorizados") : null, remissions ? countOf(remissions, "remisión por reponer", "remisiones por reponer") : null].filter(Boolean).join(" y ");

  return (
    <>
      <PageHeader title="Surtir y enviar" help={HELP} description={summary ? `${summary}. Elige los lotes y envía la transferencia.` : "Nada por surtir en este momento."} />

      <section className="flex flex-col gap-3 pb-8">
        <h2 className="text-lg font-semibold">Por surtir</h2>
        {sources.length ? (
          <ul aria-label="Documentos por surtir" className="divide-y overflow-hidden rounded-xl border bg-card">
            {sources.map((source, index) => {
              const Icon = source.ref.type === "requirement" ? ClipboardList : Stethoscope;
              const short = source.requested.filter((l) => S.usable(CEDIS, l.ref, TODAY) < l.qty).length;
              return (
                <li key={source.ref.folio} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:gap-4 md:px-5 md:py-3.5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-medium first-letter:uppercase">
                        {source.title} · {SITE_BY_KEY[source.dest].shortName}
                      </span>
                      <span className="text-label text-pretty text-muted-foreground">{source.meta}</span>
                      {short > 0 && <span className="text-label text-warning-foreground">{countOf(short, "renglón no alcanza", "renglones no alcanzan")} en CEDIS: saldrá parcial</span>}
                    </div>
                  </div>
                  <Button size="lg" variant={index === 0 ? "default" : "secondary"} onClick={() => setSelected(source.ref.folio)} className="md:min-w-32">
                    Surtir
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState icon={PackageCheck} title="Todo surtido" description="Aquí aparecen los requerimientos que autoriza Gerencia y las remisiones que piden reposición." />
          </div>
        )}
      </section>

      {differences.length > 0 && (
        <section className="flex flex-col gap-3 pb-8">
          <h2 className="text-lg font-semibold">Diferencias por aclarar</h2>
          <ul aria-label="Diferencias por aclarar" className="divide-y overflow-hidden rounded-xl border bg-card">
            {differences.map((d) => (
              <li key={d.folio} className="flex flex-col gap-3 p-4 md:px-5">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {d.folio} · {SITE_BY_KEY[d.site].shortName} recibió de menos
                    <StatusBadge status="con-diferencia" label="Por aclarar" />
                  </span>
                  <span className="text-label text-pretty text-muted-foreground">
                    Transferencia {d.transfer} · recepción {d.reception} · {formatDayTime(d.day, d.minute)}
                  </span>
                  <span className="text-pretty">{d.lines.map((l) => `${formatPieces(l.qty)} de ${l.ref}, lote ${l.lot} (${catalog.itemOf(l.ref).description})`).join(" · ")}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={() => capture([{ kind: "DIF", difference: d.folio, found: true, user: role.person }], { message: `Diferencia ${d.folio} aclarada: apareció en CEDIS`, description: "Se pidió un ajuste de entrada; no suma hasta que Gerencia lo autorice." })}
                  >
                    Apareció en CEDIS
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => capture([{ kind: "DIF", difference: d.folio, found: false, user: role.person }], { message: `Diferencia ${d.folio} aclarada: se dio por perdida` })}>
                    Se dio por perdida
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {transit.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Enviado, en tránsito</h2>
          <ul aria-label="Transferencias en tránsito" className="divide-y overflow-hidden rounded-xl border bg-card">
            {transit.map((t) => (
              <li key={t.folio} className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {t.folio} · a {SITE_BY_KEY[t.dest].shortName}
                    <StatusBadge status="en-transito" />
                  </span>
                  <span className="text-label text-muted-foreground">
                    Salió {formatDayTime(t.day, t.minute)} · llega {formatRelativeDay(t.arrivalDay)}
                  </span>
                </span>
                <span className="shrink-0">{formatPieces(piecesOf(t.lines))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
