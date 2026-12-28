"use client";

import { useState } from "react";
import { Stethoscope } from "lucide-react";
import { capture } from "@/lib/capture";
import { useConfig } from "@/lib/config-store";
import { SITE_BY_KEY } from "@/lib/engine";
import { countOf, formatDayTime, formatNumber, formatPieces } from "@/lib/format";
import { flowOf, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { piecesOf } from "@/lib/summary";
import { EmptyState } from "@/components/app/empty-state";
import { FormField, fieldClass } from "@/components/app/form-field";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge, issueStatusKey } from "@/components/app/status-badge";
import { StockLines, pickLinesOf, piecesOfLines, type StockLine } from "@/components/app/stock-lines";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Consumo por procedimiento: remisión (pide reposición a CEDIS) o salida, según el flujo de la sede. */
export function IssueScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const config = useConfig((state) => state.config);
  const site = role.site!;
  const remission = flowOf(role, config) === "remission";
  const noun = remission ? "remisión" : "salida";

  const [procedure, setProcedure] = useState("");
  const [lines, setLines] = useState<StockLine[]>([]);
  const [tried, setTried] = useState(false);

  const pieces = piecesOfLines(lines);
  const cleanProcedure = procedure.trim().toUpperCase();
  const errors = {
    procedure: cleanProcedure ? undefined : "Escribe el folio del procedimiento.",
    lines: pieces > 0 ? undefined : "Agrega al menos un artículo.",
  };

  const help: HelpItem[] = [
    ["Folio del procedimiento", "Identifica el procedimiento sin datos de pacientes."],
    remission ? ["Remisión", "Descuenta la existencia de la sede y le pide a CEDIS la reposición de lo usado."] : ["Salida", "Descuenta la existencia de la sede. La reposición se pide con un requerimiento ERP."],
    ["Lote", "Es obligatorio. Se sugiere el que caduca primero y puedes elegir otro; los vencidos no se pueden usar."],
    ["Flujo de la sede", "Remisión o salida depende del flujo configurado en Sedes, que DIART todavía no confirma."],
  ];

  const submit = () => {
    setTried(true);
    if (errors.procedure || errors.lines) return;
    const ok = capture([{ kind: "CON", site, remission, procedure: cleanProcedure, lines: pickLinesOf(lines), user: role.person }], {
      message: (snapshot) => `${remission ? "Remisión" : "Salida"} ${snapshot.S.issues.at(-1)?.folio ?? ""} registrada`,
      description: remission ? `${formatPieces(pieces)} descontadas; CEDIS ya ve la reposición por surtir.` : `${formatPieces(pieces)} descontadas de ${SITE_BY_KEY[site].shortName}.`,
    });
    if (ok) {
      setProcedure("");
      setLines([]);
      setTried(false);
    }
  };

  const recent = S.issues
    .filter((i) => i.site === site)
    .slice(-6)
    .reverse();

  return (
    <>
      <PageHeader
        title={remission ? "Remisión por procedimiento" : "Salidas"}
        help={help}
        description={remission ? "Registra el material usado en un procedimiento. Cada remisión pide su reposición a CEDIS." : "Registra el material usado en un procedimiento, por lote."}
        action={
          <Button size="lg" onClick={submit}>
            <Stethoscope aria-hidden data-icon="inline-start" />
            Registrar {noun}
          </Button>
        }
        actionNote={lines.length ? `${countOf(lines.length, "artículo", "artículos")} · ${formatPieces(pieces)}` : undefined}
      />

      <div className="flex flex-col gap-5 pb-8">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <FormField label="Folio del procedimiento" hint="Sin datos de pacientes." error={tried ? errors.procedure : undefined} className="w-full md:w-72">
            {(id, describedBy) => (
              <Input id={id} name="procedimiento" autoComplete="off" spellCheck={false} placeholder={`HD-${site}-00200…`} value={procedure} aria-invalid={(tried && !!errors.procedure) || undefined} aria-describedby={describedBy} onChange={(event) => setProcedure(event.currentTarget.value)} className={fieldClass} />
            )}
          </FormField>
          <ProvisionalBadge label={remission ? "Flujo por remisión · por confirmar" : "Flujo por transferencia · por confirmar"} className="mb-7" />
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Material usado</h2>
          <StockLines site={site} lines={lines} onChange={setLines} label="Material usado" />
          {tried && errors.lines && (
            <p role="alert" className="text-label text-danger-foreground">
              {errors.lines}
            </p>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Registradas recientemente</h2>
        {recent.length ? (
          <ul aria-label="Consumos recientes" className="divide-y overflow-hidden rounded-xl border bg-card">
            {recent.map((i) => (
              <li key={i.folio} className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {i.folio}
                    {i.status && <StatusBadge status={issueStatusKey(i.status)} />}
                  </span>
                  <span className="text-label text-pretty text-muted-foreground">
                    Procedimiento {i.procedure} · {formatDayTime(i.day, i.minute)} · {i.user}
                    {i.transfer ? ` · reposición ${i.transfer}` : ""}
                  </span>
                </span>
                <span className="shrink-0">{formatNumber(piecesOf(i.lines))} pzas</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState icon={Stethoscope} title="Sin consumos registrados" description="Aquí aparece cada remisión o salida que registre la sede." />
          </div>
        )}
      </section>
    </>
  );
}
