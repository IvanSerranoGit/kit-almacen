"use client";

import { useMemo, useState } from "react";
import { ChevronRight, CircleCheck, FileSpreadsheet, Scale, Stamp, Trash2, X } from "lucide-react";
import { capture } from "@/lib/capture";
import { useCatalog, useCatalogStore, type ImportRecord } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { ITEM_BY_REF, SITES, SITE_BY_KEY, type Adjustment } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatNumber, formatPieces } from "@/lib/format";
import { ADJUSTMENT_LABEL, countSchedule, dayOfIso, loadDecision, pendingLoads, scopeLabel } from "@/lib/counts";
import type { Role } from "@/lib/navigation";
import { SITE_OPTIONS, type SiteFilter } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge, approvalStatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const HELP: HelpItem[] = [
  ["Qué llega aquí", "Ajustes de conteo, bajas de lotes vencidos, ajustes por diferencias aclaradas y cargas iniciales de existencias."],
  ["Mientras tanto", "La existencia no cambia. Solo al aprobar se aplica el movimiento."],
  ["Bitácora", "Queda registrado quién pidió, quién decidió y cuándo."],
  ["Calendario", "El conteo de cada sede toca el día siguiente a su corte, que se configura en Sedes."],
];

type TypeFilter = "all" | Adjustment["kind"] | "load";
const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Todas las solicitudes" },
  { value: "count", label: "Ajustes de conteo" },
  { value: "writeoff", label: "Bajas de vencidos" },
  { value: "difference", label: "Diferencias aclaradas" },
  { value: "load", label: "Cargas iniciales" },
];
const ICON = { count: Scale, writeoff: Trash2, difference: Scale, load: FileSpreadsheet } as const;
const signed = (n: number) => (n === 0 ? "0" : `${n > 0 ? "+" : "−"}${formatNumber(Math.abs(n))}`);
const listOf = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : (parts[0] ?? ""));
const netOf = (a: Adjustment) => a.lines.reduce((t, l) => t + l.delta, 0);
const rowClass = "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted md:px-5";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="text-pretty">{children}</dd>
    </div>
  );
}

/** Botones de decisión de una solicitud. */
function Decision({ onDecide, noun }: { onDecide(approved: boolean): void; noun: string }) {
  return (
    <SheetFooter className="flex-row justify-end gap-2 border-t p-4">
      <Button size="lg" variant="outline" onClick={() => onDecide(false)}>
        <X aria-hidden data-icon="inline-start" />
        Rechazar
      </Button>
      <Button size="lg" onClick={() => onDecide(true)}>
        <Stamp aria-hidden data-icon="inline-start" />
        Aprobar {noun}
      </Button>
    </SheetFooter>
  );
}

function AdjustmentDetail({ a, person, onDone }: { a: Adjustment; person: string; onDone(): void }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const count = a.kind === "count" ? S.counts.find((c) => c.folio === a.source) : undefined;
  const origin = a.kind === "count" ? `Conteo ${a.source}${count ? ` · ${scopeLabel(count.scope).toLowerCase()} · ${countOf(count.counted, "lote contado", "lotes contados")}` : ""}` : a.kind === "writeoff" ? `Lote ${a.source}, vencido` : `Diferencia ${a.source}`;
  const noun = a.kind === "writeoff" ? "baja" : "ajuste";
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={approvalStatusKey(a.status)} />
          {a.status === "pending" && <span className="text-label text-muted-foreground">La existencia no cambia hasta que decidas.</span>}
        </div>
        <dl className="grid gap-4">
          <Field label="Solicitó">
            {a.user} · {formatDayTime(a.day, a.minute)}
          </Field>
          <Field label="Origen">{origin}</Field>
          <Field label="Motivo">{a.reason}</Field>
          <Field label="Evidencia">{a.evidence ?? "Sin evidencia adjunta"}</Field>
          {a.decided && (
            <Field label={a.status === "approved" ? "Aprobó" : "Rechazó"}>
              {a.decided.user} · {formatDayTime(a.decided.day, a.decided.minute)}
            </Field>
          )}
        </dl>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">{a.kind === "writeoff" ? "Lote por dar de baja" : "Lotes por ajustar"}</h3>
            <span className="text-label text-muted-foreground">
              {countOf(a.lines.length, "lote", "lotes")} · neto {signed(netOf(a))}
            </span>
          </div>
          <ul aria-label="Lotes de la solicitud" className="divide-y overflow-hidden rounded-lg border">
            {a.lines.map((line) => {
              const counted = count?.differences.find((d) => d.ref === line.ref && d.lot === line.lot);
              return (
                <li key={`${line.ref}|${line.lot}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium">{line.ref}</span>
                    <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                    <span className="text-label text-muted-foreground">
                      Lote {line.lot} · caduca {formatDay(line.expiry, "medium")}
                      {counted ? ` · sistema ${formatNumber(counted.system)}, contado ${formatNumber(counted.counted)}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium">{signed(line.delta)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {a.status === "pending" && (
        <Decision
          noun={noun}
          onDecide={(approved) => {
            const ok = capture([{ kind: "ADJ", adjustment: a.folio, approved, user: person }], {
              message: `${a.kind === "writeoff" ? "Baja" : "Ajuste"} ${a.folio} ${approved ? (a.kind === "writeoff" ? "aprobada" : "aprobado") : a.kind === "writeoff" ? "rechazada" : "rechazado"}`,
              description: approved ? "La existencia ya refleja el movimiento." : "La existencia no cambió.",
            });
            if (ok) onDone();
          }}
        />
      )}
    </>
  );
}

function LoadDetail({ record, person, onDone }: { record: ImportRecord; person: string; onDone(): void }) {
  const catalog = useCatalog();
  const load = record.load!;
  const outside = load.lots.filter((l) => !ITEM_BY_REF[l.ref]).length;
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="en-revision" />
          <span className="text-label text-muted-foreground">No cambia el inventario hasta que decidas.</span>
        </div>
        <dl className="grid gap-4">
          <Field label="Archivo fuente">{record.file}</Field>
          <Field label="Fecha de conteo">{formatDay(dayOfIso(load.countDate), "medium")}</Field>
          <Field label="Responsable">{load.responsible}</Field>
          <Field label="Método de conciliación">{load.method}</Field>
          <Field label="Cargó">
            {record.user} · {formatDayTime(record.day, record.minute)}
          </Field>
          <Field label="Contenido">
            {countOf(load.lots.length, "lote", "lotes")} · {formatPieces(record.pieces)} · {countOf(record.rejected, "renglón rechazado", "renglones rechazados")} al validar
          </Field>
        </dl>
        {outside > 0 && (
          <p className="text-label text-pretty text-muted-foreground">
            {countOf(outside, "lote es", "lotes son")} de artículos que no están en el catálogo simulado: en la demo no entran a la existencia.
          </p>
        )}
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Lotes de la carga</h3>
          <ul aria-label="Lotes de la carga" className="divide-y overflow-hidden rounded-lg border">
            {load.lots.slice(0, 8).map((lot) => (
              <li key={`${lot.ref}|${lot.lot}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium">{lot.ref}</span>
                  <span className="text-pretty text-muted-foreground">{catalog.itemOf(lot.ref).description}</span>
                  <span className="text-label text-muted-foreground">
                    Lote {lot.lot} · caduca {formatDay(dayOfIso(lot.expiry), "medium")}
                  </span>
                </span>
                <span className="shrink-0 font-medium">{signed(lot.qty)}</span>
              </li>
            ))}
          </ul>
          {load.lots.length > 8 && <p className="text-label text-muted-foreground">Y {countOf(load.lots.length - 8, "lote más", "lotes más")}.</p>}
        </section>
      </div>
      <Decision
        noun="carga"
        onDecide={(approved) => {
          const ok = capture([loadDecision(record, approved, person)], {
            message: `Carga inicial ${record.folio} ${approved ? "autorizada" : "rechazada"}`,
            description: approved ? "Sus lotes ya son saldo inicial de la sede." : "El inventario no cambió.",
          });
          if (ok) onDone();
        }}
      />
    </>
  );
}

/** Por autorizar: bandeja de ajustes, bajas y cargas iniciales; bitácora de decisiones y calendario de conteos. */
export function ApprovalsScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const config = useConfig((state) => state.config);
  const imports = useCatalogStore((state) => state.imports);
  const [type, setType] = useState<TypeFilter>("all");
  const [siteFilter, setSiteFilter] = useState<SiteFilter>("all");
  const [open, setOpen] = useState<string | null>(null);

  const loads = useMemo(() => pendingLoads(imports, S), [imports, S]);
  const pending = S.adjustments.filter((a) => a.status === "pending");
  const inSite = <T extends { site?: string }>(x: T) => siteFilter === "all" || x.site === siteFilter;
  const shownAdjustments = pending.filter((a) => (type === "all" || type === a.kind) && inSite(a));
  const shownLoads = loads.filter((r) => (type === "all" || type === "load") && inSite(r));
  const total = pending.length + loads.length;
  const shown = shownAdjustments.length + shownLoads.length;

  const decided = useMemo(() => {
    const rows = [
      ...S.adjustments.filter((a) => a.decided).map((a) => ({ folio: a.folio, label: ADJUSTMENT_LABEL[a.kind], site: a.site, user: a.user, decided: a.decided!, approved: a.status === "approved", adjustment: true })),
      ...S.initialLoads.filter((l) => l.decided).map((l) => ({ folio: l.folio, label: "Carga inicial", site: l.site, user: l.user, decided: l.decided!, approved: l.status === "authorized", adjustment: false })),
    ];
    return rows.sort((a, b) => b.decided.day - a.decided.day || b.decided.minute - a.decided.minute).slice(0, 12);
  }, [S]);

  const selectedAdjustment = S.adjustments.find((a) => a.folio === open);
  const selectedLoad = loads.find((r) => r.folio === open);
  const parts = [
    pending.filter((a) => a.kind !== "writeoff").length ? countOf(pending.filter((a) => a.kind !== "writeoff").length, "ajuste", "ajustes") : null,
    pending.filter((a) => a.kind === "writeoff").length ? countOf(pending.filter((a) => a.kind === "writeoff").length, "baja", "bajas") : null,
    loads.length ? countOf(loads.length, "carga inicial", "cargas iniciales") : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <>
      <PageHeader title="Por autorizar" help={HELP} description={total ? `${listOf(parts)} en espera. La existencia no cambia hasta que decidas.` : "Nada en espera de autorización."} />

      <FilterBar label="Filtros de solicitudes">
        <FilterSelect label="Tipo" value={type} onChange={setType} options={TYPE_OPTIONS} className="md:w-60" />
        <FilterSelect label="Sede" value={siteFilter} onChange={setSiteFilter} options={SITE_OPTIONS} className="md:w-48" />
      </FilterBar>

      <section className="flex flex-col gap-3 pb-8">
        <h2 className="text-lg font-semibold">En espera</h2>
        {shown ? (
          <ul aria-label="Solicitudes en espera" className="divide-y overflow-hidden rounded-xl border bg-card">
            {shownAdjustments.map((a) => {
              const Icon = ICON[a.kind];
              return (
                <li key={a.folio}>
                  <button type="button" onClick={() => setOpen(a.folio)} className={rowClass}>
                    <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="sr-only">Revisar </span>
                      <span className="font-medium">
                        {ADJUSTMENT_LABEL[a.kind]} {a.folio} · {SITE_BY_KEY[a.site].shortName}
                      </span>
                      <span className="text-label text-pretty text-muted-foreground">
                        {countOf(a.lines.length, "lote", "lotes")} · neto {signed(netOf(a))} {Math.abs(netOf(a)) === 1 ? "pieza" : "piezas"} · {a.user} · {formatDayTime(a.day, a.minute)}
                      </span>
                      <span className="text-label text-pretty text-muted-foreground">{a.reason}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
            {shownLoads.map((r) => (
              <li key={r.folio}>
                <button type="button" onClick={() => setOpen(r.folio)} className={rowClass}>
                  <FileSpreadsheet aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="sr-only">Revisar </span>
                    <span className="font-medium">
                      Carga inicial {r.folio} · {SITE_BY_KEY[r.site!].shortName}
                    </span>
                    <span className="text-label text-pretty text-muted-foreground">
                      {countOf(r.load!.lots.length, "lote", "lotes")} · {formatPieces(r.pieces)} · {r.user} · {formatDayTime(r.day, r.minute)}
                    </span>
                    <span className="text-label text-pretty text-muted-foreground">{r.file}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState
              icon={CircleCheck}
              title={total ? "Ninguna solicitud coincide" : "Todo decidido"}
              description={total ? "Cambia el tipo o la sede para ver las demás." : "Aquí llegan los ajustes de conteo, las bajas de vencidos y las cargas iniciales."}
              action={
                total ? (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => {
                      setType("all");
                      setSiteFilter("all");
                    }}
                  >
                    Quitar filtros
                  </Button>
                ) : undefined
              }
            />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3 pb-8">
        <h2 className="text-lg font-semibold">Decididas recientemente</h2>
        <ul aria-label="Solicitudes decididas" className="divide-y overflow-hidden rounded-xl border bg-card">
          {decided.map((row) => {
            const content = (
              <>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {row.label} {row.folio} · {SITE_BY_KEY[row.site].shortName}
                    <StatusBadge status={row.approved ? "aprobado" : "rechazado"} />
                  </span>
                  <span className="text-label text-pretty text-muted-foreground">
                    Pidió {row.user} · decidió {row.decided.user} · {formatDayTime(row.decided.day, row.decided.minute)}
                  </span>
                </span>
                {row.adjustment && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
              </>
            );
            return (
              <li key={row.folio}>
                {row.adjustment ? (
                  <button type="button" onClick={() => setOpen(row.folio)} className={rowClass}>
                    <span className="sr-only">Ver </span>
                    {content}
                  </button>
                ) : (
                  <div className="flex min-h-14 items-center gap-3 px-4 py-3 md:px-5">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-lg font-semibold">Calendario de conteos</h2>
          <ProvisionalBadge label="Días de corte por confirmar" />
        </div>
        <ul aria-label="Calendario de conteos" className="divide-y overflow-hidden rounded-xl border bg-card">
          {SITES.map((s) => {
            const schedule = countSchedule(S, s.key, config.sites[s.key].cutoffDay);
            return (
              <li key={s.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3 md:px-5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-label text-pretty text-muted-foreground">
                    Corte el día {schedule.cutoffDay} · {schedule.done ? `contó el ${formatDay(schedule.done.day, "medium")} (${schedule.done.folio})` : `toca desde el ${formatDay(schedule.due, "medium")}`} · siguiente {formatDay(schedule.next, "medium")}
                  </span>
                </span>
                <StatusBadge status={schedule.done ? "al-dia" : "por-vencer"} label={schedule.done ? "Al día" : "Pendiente"} />
              </li>
            );
          })}
        </ul>
      </section>

      <Sheet open={Boolean(selectedAdjustment || selectedLoad)} onOpenChange={(next) => !next && setOpen(null)}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          {selectedAdjustment && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">
                  {ADJUSTMENT_LABEL[selectedAdjustment.kind]} {selectedAdjustment.folio}
                </SheetTitle>
                <SheetDescription>{SITE_BY_KEY[selectedAdjustment.site].name}</SheetDescription>
              </SheetHeader>
              <AdjustmentDetail a={selectedAdjustment} person={role.person} onDone={() => setOpen(null)} />
            </>
          )}
          {selectedLoad && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">Carga inicial {selectedLoad.folio}</SheetTitle>
                <SheetDescription>{SITE_BY_KEY[selectedLoad.site!].name}</SheetDescription>
              </SheetHeader>
              <LoadDetail record={selectedLoad} person={role.person} onDone={() => setOpen(null)} />
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
