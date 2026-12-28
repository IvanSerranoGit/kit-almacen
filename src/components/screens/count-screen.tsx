"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardCheck, PackagePlus, X } from "lucide-react";
import { capture } from "@/lib/capture";
import { useCatalog } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { FAMILIES, ITEMS, ITEM_BY_REF, SITE_BY_KEY, TODAY, type Count, type FamilyKey } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatNumber } from "@/lib/format";
import { normalizeText } from "@/lib/import/parse";
import { screenHref, type Role } from "@/lib/navigation";
import { countSchedule, dayOfIso, scopeLabel } from "@/lib/counts";
import { hasScreen } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { EvidenceField } from "@/components/app/evidence-field";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import { FormField, fieldClass } from "@/components/app/form-field";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemPicker } from "@/components/app/item-picker";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { QuantityInput } from "@/components/app/quantity-input";
import { StatusBadge, approvalStatusKey } from "@/components/app/status-badge";
import { VirtualList } from "@/components/app/virtual-list";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const HELP: HelpItem[] = [
  ["Cuándo", "Cada mes, el día siguiente al corte del servicio. El día de corte se configura por sede."],
  ["Qué se cuenta", "Todo el almacén o una sola familia, por referencia, lote y caducidad."],
  ["Diferencias", "Lo que no coincide con el sistema se vuelve una solicitud de ajuste, con motivo y evidencia opcional."],
  ["Autorización", "La existencia no cambia hasta que Gerencia aprueba la solicitud."],
];

type Scope = Count["scope"];
const SCOPE_OPTIONS: { value: Scope; label: string }[] = [{ value: "total", label: "Todo el almacén" }, ...FAMILIES.map((f) => ({ value: f.key as Scope, label: f.name }))];

interface Row {
  ref: string;
  lot: string;
  expiry: number;
  system: number;
  /** Lote que apareció en el conteo y no estaba en el sistema. */
  extra?: boolean;
}
const rowKey = (r: { ref: string; lot: string }) => `${r.ref}|${r.lot}`;
const signed = (n: number) => `${n > 0 ? "+" : "−"}${formatNumber(Math.abs(n))}`;

/** Alta de un lote que se encontró y el sistema no tiene. */
function ExtraLotForm({ scope, taken, onAdd, onCancel }: { scope: Scope; taken: ReadonlySet<string>; onAdd(row: Row & { qty: number }): void; onCancel(): void }) {
  const catalog = useCatalog();
  const [ref, setRef] = useState("");
  const [lot, setLot] = useState("");
  const [expiry, setExpiry] = useState("");
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);
  const options = useMemo(() => ITEMS.filter((i) => scope === "total" || i.family === scope).map((i) => ({ ref: i.ref, description: catalog.itemOf(i.ref).description })), [scope, catalog]);
  const cleanLot = lot.trim().toUpperCase();
  const errors = {
    ref: ref ? undefined : "Elige el artículo.",
    lot: !cleanLot ? "Escribe el lote." : taken.has(rowKey({ ref, lot: cleanLot })) ? "Ese lote ya está en la lista: cambia ahí su cantidad." : undefined,
    expiry: expiry ? undefined : "Indica la caducidad.",
  };
  return (
    <form
      noValidate
      aria-label="Lote no registrado"
      className="mb-4 flex flex-col gap-4 rounded-xl border bg-card p-4 md:px-5"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (errors.ref || errors.lot || errors.expiry) return;
        onAdd({ ref, lot: cleanLot, expiry: dayOfIso(expiry), system: 0, extra: true, qty });
      }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">Lote que no está en el sistema</h2>
        <p className="text-label text-pretty text-muted-foreground">Si encontraste un lote que no aparece en la lista, regístralo aquí. Entra como diferencia del conteo.</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-label text-muted-foreground">Artículo</span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {ref && (
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{ref}</span>
              <span className="text-pretty text-muted-foreground">{catalog.itemOf(ref).description}</span>
            </span>
          )}
          <ItemPicker options={options} onPick={setRef} label={ref ? "Cambiar artículo" : "Elegir artículo"} />
        </div>
        {tried && errors.ref && (
          <p role="alert" className="text-label text-danger-foreground">
            {errors.ref}
          </p>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_12rem_auto] md:items-start">
        <FormField label="Lote" error={tried ? errors.lot : undefined}>
          {(id, describedBy) => <Input id={id} name="lote" autoComplete="off" spellCheck={false} placeholder="AB12345…" value={lot} aria-invalid={(tried && !!errors.lot) || undefined} aria-describedby={describedBy} onChange={(event) => setLot(event.currentTarget.value)} className={fieldClass} />}
        </FormField>
        <FormField label="Caducidad" error={tried ? errors.expiry : undefined}>
          {(id, describedBy) => <Input id={id} name="caducidad" type="date" value={expiry} aria-invalid={(tried && !!errors.expiry) || undefined} aria-describedby={describedBy} onChange={(event) => setExpiry(event.currentTarget.value)} className={fieldClass} />}
        </FormField>
        <div className="flex flex-col gap-1.5">
          <span className="text-label text-muted-foreground">Piezas contadas</span>
          <QuantityInput label="Piezas contadas del lote nuevo" value={qty} min={1} max={9999} onChange={setQty} />
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="lg" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" variant="secondary">
          Agregar al conteo
        </Button>
      </div>
    </form>
  );
}

/** Captura del conteo: cantidad contada por lote, contra lo que dice el sistema. */
function Capture({ role, scope, onBack }: { role: Role; scope: Scope; onBack(): void }) {
  const { C } = useSnapshot();
  const catalog = useCatalog();
  const site = role.site!;
  const [counted, setCounted] = useState<Record<string, number>>({});
  const [extras, setExtras] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<"all" | "diff">("all");
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState<string>();
  const [tried, setTried] = useState(false);

  const system = useMemo<Row[]>(
    () =>
      C.lots
        .filter((l) => l.site === site && (scope === "total" || ITEM_BY_REF[l.ref]?.family === scope))
        .map((l) => ({ ref: l.ref, lot: l.lot, expiry: l.expiry, system: l.qty }))
        .sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : a.expiry - b.expiry)),
    [C, site, scope],
  );
  const all = useMemo(() => [...extras, ...system], [extras, system]);
  const valueOf = (row: Row) => counted[rowKey(row)] ?? row.system;
  const different = all.filter((row) => valueOf(row) !== row.system);
  const taken = useMemo(() => new Set(all.map(rowKey)), [all]);

  const words = normalizeText(query).split(" ").filter(Boolean);
  const rows = all.filter((row) => {
    if (show === "diff" && valueOf(row) === row.system) return false;
    if (!words.length) return true;
    const text = normalizeText(`${row.ref} ${row.lot} ${catalog.itemOf(row.ref).description}`);
    return words.every((w) => text.includes(w));
  });
  const reasonError = different.length && !reason.trim() ? "Anota el motivo de las diferencias." : undefined;

  const apply = () => {
    setTried(true);
    if (reasonError) return;
    const ok = capture(
      [{ kind: "CNT", site, scope, counted: all.length, reason: reason.trim(), evidence, user: role.person, lines: different.map((row) => ({ ref: row.ref, lot: row.lot, counted: valueOf(row), expiry: row.extra ? row.expiry : undefined })) }],
      {
        message: (snapshot) => `Conteo ${snapshot.S.counts.at(-1)?.folio ?? ""} aplicado`,
        description: different.length ? `${countOf(different.length, "lote", "lotes")} con diferencia: la solicitud de ajuste espera a Gerencia.` : "Sin diferencias: la existencia coincide con el sistema.",
      },
    );
    if (ok) onBack();
  };

  return (
    <>
      <PageHeader
        title={`Conteo de ${scopeLabel(scope).toLowerCase()}`}
        description={`${SITE_BY_KEY[site].name} · ${countOf(all.length, "lote", "lotes")} por contar. Cambia solo lo que no coincida con lo que hay en el anaquel.`}
        action={
          <Button size="lg" onClick={() => setConfirm(true)}>
            <ClipboardCheck aria-hidden data-icon="inline-start" />
            Aplicar conteo
          </Button>
        }
        actionNote={different.length ? `${countOf(different.length, "lote", "lotes")} con diferencia` : "Sin diferencias hasta ahora"}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="lg" variant="outline" onClick={onBack}>
          <ArrowLeft aria-hidden data-icon="inline-start" />
          Salir sin aplicar
        </Button>
        {!adding && (
          <Button size="lg" variant="outline" onClick={() => setAdding(true)}>
            <PackagePlus aria-hidden data-icon="inline-start" />
            Lote que no está en la lista
          </Button>
        )}
      </div>

      {adding && (
        <ExtraLotForm
          scope={scope}
          taken={taken}
          onCancel={() => setAdding(false)}
          onAdd={({ qty, ...row }) => {
            setExtras([row, ...extras]);
            setCounted({ ...counted, [rowKey(row)]: qty });
            setAdding(false);
          }}
        />
      )}

      <FilterBar label="Filtros del conteo">
        <FilterInput label="Buscar" type="search" placeholder="Referencia, lote o descripción…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-72" className="h-11 md:h-9" />
        <FilterSelect
          label="Mostrar"
          value={show}
          onChange={setShow}
          className="col-span-2 md:w-52"
          options={[
            { value: "all", label: "Todos los lotes" },
            { value: "diff", label: "Solo con diferencia" },
          ]}
        />
      </FilterBar>
      <p aria-live="polite" className="pb-3 text-label text-muted-foreground">
        {rows.length === all.length ? countOf(all.length, "lote", "lotes") : `${formatNumber(rows.length)} de ${countOf(all.length, "lote", "lotes")}`}
      </p>

      {rows.length ? (
        <VirtualList<Row> rows={rows} label="Lotes por contar" getKey={rowKey} estimate={104}>
          {(row) => {
            const value = valueOf(row);
            const delta = value - row.system;
            return (
              <div className="flex items-center gap-3 px-4 py-3 md:px-5">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {row.ref}
                    {row.extra && <StatusBadge status="registrado" label="No estaba en el sistema" />}
                  </span>
                  <span className="text-pretty text-muted-foreground">{catalog.itemOf(row.ref).description}</span>
                  <span className="text-label text-muted-foreground">
                    Lote {row.lot} · caduca {formatDay(row.expiry, "medium")}
                    {row.expiry < TODAY ? " · vencido" : ""} · en sistema {formatNumber(row.system)}
                  </span>
                  {delta !== 0 && <span className="text-label font-medium text-warning-foreground">Diferencia de {signed(delta)}</span>}
                </span>
                <QuantityInput label={`Contadas de ${row.ref}, lote ${row.lot}`} value={value} max={9999} onChange={(qty) => setCounted({ ...counted, [rowKey(row)]: qty })} className="shrink-0" />
                {row.extra && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label={`Quitar el lote ${row.lot}`}
                    onClick={() => {
                      setExtras(extras.filter((x) => rowKey(x) !== rowKey(row)));
                      setCounted(Object.fromEntries(Object.entries(counted).filter(([k]) => k !== rowKey(row))));
                    }}
                    className="-mr-2 shrink-0 text-muted-foreground"
                  >
                    <X aria-hidden />
                  </Button>
                )}
              </div>
            );
          }}
        </VirtualList>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={ClipboardCheck} title={all.length ? "Ningún lote coincide" : "No hay lotes en este alcance"} description={all.length ? "Prueba con otra búsqueda o muestra todos los lotes." : "La sede no tiene existencia de esta familia."} />
        </div>
      )}

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Aplicar conteo</DialogTitle>
            <DialogDescription>
              {countOf(all.length, "lote contado", "lotes contados")} en {SITE_BY_KEY[site].shortName}.{" "}
              {different.length ? `${countOf(different.length, "lote no coincide", "lotes no coinciden")} con el sistema: se pedirá un ajuste a Gerencia y la existencia no cambia hasta que lo apruebe.` : "Todo coincide con el sistema: no se pide ningún ajuste."}
            </DialogDescription>
          </DialogHeader>
          {different.length > 0 && (
            <>
              <ul aria-label="Diferencias del conteo" className="max-h-48 divide-y overflow-y-auto rounded-lg border">
                {different.map((row) => (
                  <li key={rowKey(row)} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium">{row.ref}</span>
                      <span className="text-label text-muted-foreground">
                        Lote {row.lot} · sistema {formatNumber(row.system)}, contado {formatNumber(valueOf(row))}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium">{signed(valueOf(row) - row.system)}</span>
                  </li>
                ))}
              </ul>
              <FormField label="Motivo de las diferencias" error={tried ? reasonError : undefined}>
                {(id, describedBy) => <Textarea id={id} name="motivo" placeholder="Por ejemplo: pieza usada sin registrar la salida…" value={reason} aria-invalid={(tried && !!reasonError) || undefined} aria-describedby={describedBy} onChange={(event) => setReason(event.currentTarget.value)} />}
              </FormField>
              <EvidenceField value={evidence} onChange={setEvidence} />
            </>
          )}
          <DialogFooter className="gap-2">
            <Button size="lg" variant="outline" onClick={() => setConfirm(false)}>
              Seguir contando
            </Button>
            <Button size="lg" onClick={apply}>
              {different.length ? "Aplicar y pedir ajuste" : "Aplicar conteo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Conteo cíclico: calendario de la sede, captura por lote e historial con el estado de cada ajuste. */
export function CountScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const config = useConfig((state) => state.config);
  const site = role.site!;
  const [scope, setScope] = useState<Scope>("total");
  const [counting, setCounting] = useState(false);

  const schedule = useMemo(() => countSchedule(S, site, config.sites[site].cutoffDay), [S, site, config]);
  const history = S.counts
    .filter((c) => c.site === site)
    .slice(-8)
    .reverse();

  if (counting) return <Capture role={role} scope={scope} onBack={() => setCounting(false)} />;

  const pending = !schedule.done;
  return (
    <>
      <PageHeader
        title="Conteo cíclico"
        help={HELP}
        description={
          pending
            ? `El conteo de este mes está pendiente desde el ${formatDay(schedule.due, "medium")} en ${SITE_BY_KEY[site].name}.`
            : `El conteo de este mes ya se hizo (${schedule.done!.folio}). El siguiente toca el ${formatDay(schedule.next, "medium")}.`
        }
        action={
          <Button size="lg" onClick={() => setCounting(true)}>
            <ClipboardCheck aria-hidden data-icon="inline-start" />
            Iniciar conteo
          </Button>
        }
        actionNote={scopeLabel(scope)}
      />

      <section aria-labelledby="calendario" className="mb-8 flex flex-col gap-4 rounded-xl border bg-card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id="calendario" className="text-lg font-semibold">
            Calendario
          </h2>
          <StatusBadge status={pending ? "por-vencer" : "al-dia"} label={pending ? "Conteo pendiente" : "Conteo al día"} />
        </div>
        <dl className="grid gap-x-6 gap-y-3 md:grid-cols-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-label text-muted-foreground">Corte del servicio</dt>
            <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
              Día {schedule.cutoffDay} de cada mes
              <ProvisionalBadge />
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-label text-muted-foreground">Conteo de este mes</dt>
            <dd>{pending ? `Toca desde el ${formatDay(schedule.due, "medium")}` : `Hecho el ${formatDay(schedule.done!.day, "medium")}`}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-label text-muted-foreground">Siguiente conteo</dt>
            <dd>{formatDay(schedule.next, "medium")}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-t pt-4">
          <FilterSelect label="Qué se cuenta" value={scope} onChange={(value) => setScope(value as FamilyKey | "total")} options={SCOPE_OPTIONS} className="w-full md:w-60" />
          {hasScreen(role, "sedes") && (
            <Link href={screenHref(role.key, "sedes")} className="inline-flex min-h-11 items-center rounded-md font-medium underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-9">
              Cambiar el día de corte
            </Link>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Conteos anteriores</h2>
        {history.length ? (
          <ul aria-label="Conteos anteriores" className="divide-y overflow-hidden rounded-xl border bg-card">
            {history.map((count) => {
              const adjustment = S.adjustments.find((a) => a.folio === count.adjustment);
              return (
                <li key={count.folio} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3 md:px-5">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium">
                      {count.folio} · {scopeLabel(count.scope)}
                    </span>
                    <span className="text-label text-pretty text-muted-foreground">
                      {formatDayTime(count.day, count.minute)} · {count.user} · {countOf(count.counted, "lote contado", "lotes contados")}
                      {adjustment ? ` · ${countOf(count.differences.length, "diferencia", "diferencias")} · ajuste ${adjustment.folio}` : ""}
                    </span>
                  </span>
                  {adjustment ? <StatusBadge status={approvalStatusKey(adjustment.status)} label={adjustment.status === "pending" ? "Ajuste por autorizar" : adjustment.status === "approved" ? "Ajuste aprobado" : "Ajuste rechazado"} /> : <StatusBadge status="cerrado" label="Sin diferencias" />}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState icon={ClipboardCheck} title="Sin conteos todavía" description="Aquí aparece cada conteo de la sede, con el estado de su ajuste." />
          </div>
        )}
      </section>
    </>
  );
}
