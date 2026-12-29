"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronRight, ClipboardList, FileUp, Plus, Stamp, X } from "lucide-react";
import { toast } from "sonner";
import { capture } from "@/lib/capture";
import { useCatalog } from "@/lib/catalog-store";
import { useCan } from "@/lib/config-store";
import { ITEM_BY_REF, SITE_BY_KEY, TODAY, type Requirement, type RequirementStatus } from "@/lib/engine";
import { countOf, formatDayTime, formatNumber, formatPieces } from "@/lib/format";
import { parseRequirement } from "@/lib/import/requirement";
import type { Role } from "@/lib/navigation";
import { requirementTimeline } from "@/lib/picking";
import { SITE_OPTIONS, scopeName, seesNetwork, siteOf, type SiteFilter } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { piecesOf } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { DocumentTimeline } from "@/components/app/document-timeline";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import { FormField, fieldClass } from "@/components/app/form-field";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemPicker } from "@/components/app/item-picker";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { QuantityInput } from "@/components/app/quantity-input";
import { StatusBadge, requirementStatusKey, type StatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const HELP: HelpItem[] = [
  ["Nace en ALPHA", "La sede genera su requerimiento en ALPHA ERP. Aquí se registra con ese folio y se le da seguimiento."],
  ["Autorización", "Gerencia de almacén autoriza cada requerimiento antes de que CEDIS lo surta."],
  ["Seguimiento", "Cada requerimiento queda ligado a su surtido, su transferencia y su recepción, hasta cerrarse."],
  ["Archivo de ALPHA", "Los renglones se pueden cargar de un archivo exportado del ERP. El formato es provisional."],
];

type StatusFilter = "all" | "registered" | "authorized" | "transit" | "received" | "closed";
const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todos los estados" },
  { value: "registered", label: "Por autorizar" },
  { value: "authorized", label: "Autorizados, por surtir" },
  { value: "transit", label: "En tránsito" },
  { value: "received", label: "Recibidos con diferencia" },
  { value: "closed", label: "Cerrados" },
];

/** Un requerimiento recibido sin cerrar tiene una diferencia por aclarar. */
const badgeOf = (status: RequirementStatus): StatusKey => (status === "received" ? "con-diferencia" : requirementStatusKey(status));
const GRID = "md:grid md:grid-cols-[7rem_minmax(0,1fr)_7rem_3.5rem_9.5rem_1rem] md:items-center md:gap-3 lg:gap-4 lg:grid-cols-[9rem_minmax(0,1fr)_10rem_6rem_5rem_12rem_1rem]";

interface Line {
  ref: string;
  qty: number;
}

/** Registro de un requerimiento: folio de ALPHA y renglones, a mano o desde un archivo del ERP. */
function RegisterForm({ role, exists, onDone }: { role: Role; exists(folio: string): boolean; onDone(): void }) {
  const catalog = useCatalog();
  const { S } = useSnapshot();
  const site = role.site!;
  const [folio, setFolio] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [origin, setOrigin] = useState<"manual" | "import">("manual");
  const [tried, setTried] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // El motor solo conoce el catálogo simulado; lo dado de alta a mano todavía no se puede requerir.
  const options = useMemo(
    () =>
      catalog.items
        .filter((item) => ITEM_BY_REF[item.ref])
        .map((item) => {
          const stock = S.usable(site, item.ref, TODAY);
          return { ref: item.ref, description: item.description, note: stock ? `${formatNumber(stock)} en la sede` : "sin existencia" };
        }),
    [catalog, S, site],
  );
  const used = useMemo(() => new Set(lines.map((l) => l.ref)), [lines]);
  const cleanFolio = folio.trim().toUpperCase();
  const errors = {
    folio: !cleanFolio ? "Escribe el folio de ALPHA." : exists(cleanFolio) ? "Ese folio ya está registrado." : undefined,
    lines: lines.some((l) => l.qty > 0) ? undefined : "Agrega al menos un artículo con cantidad.",
  };
  const pieces = piecesOf(lines);

  const loadFile = async (data: ArrayBuffer, name: string) => {
    try {
      const { readSheet } = await import("@/lib/import/read");
      const file = parseRequirement(readSheet(data).rows, (ref) => Boolean(ITEM_BY_REF[ref]));
      if (!file.lines.length) {
        toast.error(`${name} no trae renglones con referencia y cantidad.`);
        return;
      }
      setLines(file.lines);
      if (file.folio) setFolio(file.folio);
      setOrigin("import");
      const skipped = [file.unknown.length ? `${countOf(file.unknown.length, "referencia no está", "referencias no están")} en el catálogo` : null, file.invalid ? `${countOf(file.invalid, "renglón", "renglones")} sin cantidad válida` : null].filter(Boolean);
      toast.success(`${countOf(file.lines.length, "renglón cargado", "renglones cargados")} de ${name}`, { description: skipped.length ? `Se quedaron fuera: ${skipped.join(" y ")}.` : undefined });
    } catch {
      toast.error(`No se pudo leer ${name}. Revisa que sea un archivo de Excel.`);
    }
  };

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (errors.folio || errors.lines) return;
        const ok = capture([{ kind: "REQ", site, folio: cleanFolio, origin, user: role.person, lines: lines.filter((l) => l.qty > 0) }], {
          message: `Requerimiento ${cleanFolio} registrado`,
          description: "Queda por autorizar en Gerencia de almacén.",
        });
        if (ok) onDone();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <FormField label="Folio de ALPHA" hint="El folio con que ALPHA ERP generó el requerimiento." error={tried ? errors.folio : undefined}>
          {(id, describedBy) => (
            <Input id={id} name="folio" autoComplete="off" spellCheck={false} placeholder="RQ-052001…" value={folio} aria-invalid={(tried && !!errors.folio) || undefined} aria-describedby={describedBy} onChange={(event) => setFolio(event.currentTarget.value)} className={fieldClass} />
          )}
        </FormField>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">Renglones</h3>
            <span className="text-label text-muted-foreground">{lines.length ? `${countOf(lines.length, "renglón", "renglones")} · ${formatPieces(pieces)}` : ""}</span>
          </div>
          {lines.length > 0 && (
            <ul aria-label="Renglones del requerimiento" className="divide-y overflow-hidden rounded-lg border">
              {lines.map((line) => (
                <li key={line.ref} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-medium">{line.ref}</span>
                    <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                  </span>
                  <QuantityInput label={`Cantidad de ${line.ref}`} value={line.qty} min={1} max={9999} onChange={(qty) => setLines(lines.map((l) => (l.ref === line.ref ? { ...l, qty } : l)))} className="shrink-0" />
                  <Button type="button" variant="ghost" size="icon-lg" aria-label={`Quitar ${line.ref}`} onClick={() => setLines(lines.filter((l) => l.ref !== line.ref))} className="-mr-2 shrink-0 text-muted-foreground">
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {tried && errors.lines && (
            <p role="alert" className="text-label text-danger-foreground">
              {errors.lines}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <ItemPicker options={options} exclude={used} onPick={(ref) => setLines([...lines, { ref, qty: 1 }])} />
            <Button type="button" size="lg" variant="outline" onClick={() => fileInput.current?.click()}>
              <FileUp aria-hidden data-icon="inline-start" />
              Cargar archivo de ALPHA
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept=".xlsx,.xls,.csv"
              aria-label="Archivo exportado de ALPHA"
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void file.arrayBuffer().then((data) => loadFile(data, file.name));
              }}
            />
          </div>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted-foreground">
            <ProvisionalBadge label="Formato del archivo por confirmar" />
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-0"
              onClick={() =>
                void fetch("/ejemplos/requerimiento-alpha-ejemplo.xlsx")
                  .then((response) => response.arrayBuffer())
                  .then((data) => loadFile(data, "requerimiento-alpha-ejemplo.xlsx"))
              }
            >
              Usar el archivo de ejemplo
            </button>
          </p>
        </section>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-4">
        <Button type="button" size="lg" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" size="lg">
          Registrar requerimiento
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Detalle de un requerimiento: seguimiento con documentos ligados y renglones pedidos y surtidos. */
function RequirementDetail({ r, canAuthorize, person, onDone }: { r: Requirement; canAuthorize: boolean; person: string; onDone(): void }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const steps = useMemo(() => requirementTimeline(S, r), [S, r]);
  const supplied = Boolean(r.supply);
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={badgeOf(r.status)} label={r.status === "registered" ? "Por autorizar" : r.status === "authorized" ? "Autorizado, por surtir" : undefined} />
          {r.partial && <StatusBadge status="surtido-parcial" />}
        </div>
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Seguimiento</h3>
          <DocumentTimeline steps={steps} label={`Seguimiento del requerimiento ${r.folio}`} />
        </section>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">Renglones</h3>
            <span className="text-label text-muted-foreground">
              {countOf(r.lines.length, "renglón", "renglones")} · {formatPieces(piecesOf(r.lines))}
            </span>
          </div>
          <ul aria-label="Renglones del requerimiento" className="divide-y overflow-hidden rounded-lg border">
            {r.lines.map((line) => (
              <li key={line.ref} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium">{line.ref}</span>
                  <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                  <span>{formatPieces(line.qty)}</span>
                  {supplied && <span className={cn("text-label", line.supplied < line.qty ? "text-warning-foreground" : "text-muted-foreground")}>{line.supplied < line.qty ? `se surtieron ${formatNumber(line.supplied)}` : "surtido completo"}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {canAuthorize && r.status === "registered" && (
        <SheetFooter className="flex-row justify-end border-t p-4">
          <Button
            size="lg"
            onClick={() => {
              if (capture([{ kind: "AUT", requirement: r.folio, user: person }], { message: `Requerimiento ${r.folio} autorizado`, description: "CEDIS ya lo puede surtir." })) onDone();
            }}
          >
            <Stamp aria-hidden data-icon="inline-start" />
            Autorizar requerimiento
          </Button>
        </SheetFooter>
      )}
    </>
  );
}

/** Requerimientos ERP: registro con folio de ALPHA, autorización y seguimiento hasta la recepción. */
export function RequirementsScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const network = seesNetwork(role);
  const canRegister = useCan(role.profile, "requirement") && role.site !== null;
  const canAuthorize = useCan(role.profile, "authorize-requirement");

  const [query, setQuery] = useState("");
  const [siteFilter, setSiteFilter] = useState<SiteFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [panel, setPanel] = useState<{ mode: "new" } | { mode: "view"; folio: string } | null>(null);
  const site = siteOf(role, siteFilter);

  const scoped = useMemo(() => S.requirements.filter((r) => !site || r.site === site).sort((a, b) => b.day - a.day || b.minute - a.minute), [S, site]);
  const rows = useMemo(() => {
    const text = query.trim().toUpperCase();
    return scoped.filter((r) => (status === "all" || r.status === status) && (!text || r.folio.includes(text)));
  }, [scoped, status, query]);
  const pending = scoped.filter((r) => r.status === "registered").length;
  const open = scoped.filter((r) => r.status !== "closed").length;
  const selected = panel?.mode === "view" ? S.requirements.find((r) => r.folio === panel.folio) : undefined;

  const action = canRegister ? (
    <Button size="lg" onClick={() => setPanel({ mode: "new" })}>
      <Plus aria-hidden data-icon="inline-start" />
      Registrar requerimiento
    </Button>
  ) : undefined;

  return (
    <>
      <PageHeader
        title="Requerimientos ERP"
        help={HELP}
        description={`${pending ? `${countOf(pending, "requerimiento", "requerimientos")} por autorizar` : "Nada por autorizar"} y ${formatNumber(open)} en seguimiento, en ${scopeName(site)}.`}
        action={action}
      />

      <FilterBar label="Filtros de requerimientos">
        <FilterInput label="Buscar" type="search" placeholder="Folio de ALPHA…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-56" className="h-11 md:h-9" />
        {network && <FilterSelect label="Sede" value={siteFilter} onChange={setSiteFilter} options={SITE_OPTIONS.filter((o) => o.value !== "CED")} className="md:w-48" />}
        <FilterSelect label="Estado" value={status} onChange={setStatus} options={STATUS_OPTIONS} className={network ? "md:w-56" : "col-span-2 md:w-56"} />
      </FilterBar>

      <p aria-live="polite" className="pb-3 text-label text-muted-foreground">
        {rows.length === scoped.length ? countOf(rows.length, "requerimiento", "requerimientos") : `${formatNumber(rows.length)} de ${formatNumber(scoped.length)} requerimientos`} · del más reciente al más antiguo
      </p>

      {rows.length ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div aria-hidden className={cn("hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground", GRID)}>
            <span>Folio de ALPHA</span>
            <span>Sede</span>
            <span>Registrado</span>
            <span className="hidden text-right lg:block">Renglones</span>
            <span className="text-right">Piezas</span>
            <span>Estado</span>
            <span />
          </div>
          <ul aria-label="Requerimientos" className="divide-y">
            {rows.map((r) => (
              <li key={r.folio}>
                <button
                  type="button"
                  onClick={() => setPanel({ mode: "view", folio: r.folio })}
                  className={cn("flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted md:py-2.5", GRID)}
                >
                  <span className="sr-only">Ver seguimiento de </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 md:contents">
                    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 md:contents">
                      <span className="font-medium">{r.folio}</span>
                      <span className="flex flex-wrap gap-1.5 md:order-last">
                        <StatusBadge status={badgeOf(r.status)} label={r.status === "registered" ? "Por autorizar" : undefined} />
                        {r.partial && r.status !== "closed" && <StatusBadge status="surtido-parcial" label="Parcial" />}
                      </span>
                    </span>
                    <span className="md:truncate">{SITE_BY_KEY[r.site].name}</span>
                    <span className="text-label text-muted-foreground md:text-sm md:text-foreground">
                      <span className="md:hidden">
                        {countOf(r.lines.length, "renglón", "renglones")} · {formatPieces(piecesOf(r.lines))} · registrado{" "}
                      </span>
                      {formatDayTime(r.day, r.minute)}
                    </span>
                    <span className="hidden text-right lg:block">{formatNumber(r.lines.length)}</span>
                    <span className="hidden text-right md:block">{formatNumber(piecesOf(r.lines))}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground md:order-last" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ClipboardList}
            title={scoped.length ? "Ningún requerimiento coincide" : "Sin requerimientos"}
            description={scoped.length ? "Prueba con otro folio o cambia el estado." : "Aparecerán cuando la sede registre el folio que generó en ALPHA."}
            action={
              scoped.length ? (
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                  }}
                >
                  Quitar filtros
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      <Sheet open={panel !== null} onOpenChange={(next) => !next && setPanel(null)}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          {panel?.mode === "new" && role.site && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">Registrar requerimiento ERP</SheetTitle>
                <SheetDescription>{SITE_BY_KEY[role.site].name} · con el folio que generó ALPHA</SheetDescription>
              </SheetHeader>
              <RegisterForm role={role} exists={(folio) => S.requirements.some((r) => r.folio === folio)} onDone={() => setPanel(null)} />
            </>
          )}
          {selected && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">Requerimiento {selected.folio}</SheetTitle>
                <SheetDescription>
                  {SITE_BY_KEY[selected.site].name} · registrado {formatDayTime(selected.day, selected.minute)}
                </SheetDescription>
              </SheetHeader>
              <RequirementDetail r={selected} canAuthorize={canAuthorize} person={role.person} onDone={() => setPanel(null)} />
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
