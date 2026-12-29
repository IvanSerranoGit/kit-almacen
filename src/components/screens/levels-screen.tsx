"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCatalog } from "@/lib/catalog-store";
import { useCan, useConfig } from "@/lib/config-store";
import { ITEM_BY_REF, SITES, SITE_BY_KEY, type SiteKey } from "@/lib/engine";
import { countOf, formatNumber } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { isLevel, levelKey, mergeLevels, needRows, type NeedRow, type NeedStatus } from "@/lib/purchasing";
import { SITE_OPTIONS, hasScreen, type SiteFilter } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import { FormField, fieldClass } from "@/components/app/form-field";
import type { HelpItem } from "@/components/app/help-hint";
import { ItemPicker } from "@/components/app/item-picker";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge, StageBadge } from "@/components/app/provisional-badge";
import { StatusBadge, type StatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const HELP: HelpItem[] = [
  ["Niveles", "El mínimo y el máximo se fijan por artículo y por sede. Los precargados son ejemplos: DIART y Compras definen los reales."],
  ["Necesidades", "Solo se calculan para los artículos con nivel. Bajo mínimo: la existencia utilizable, más lo que ya viene en camino, no alcanza el mínimo."],
  ["Propuesta", "Lo que falta en CEDIS se propone hasta el máximo al crear una requisición. La app nunca genera la orden de compra."],
  ["Sedes", "Lo que falta en una sede lo repone CEDIS con un requerimiento; no se compra directo."],
];

type StatusFilter = NeedStatus | "all";
const STATUS: Record<NeedStatus, [badge: StatusKey, label: string]> = { below: ["vencido", "Bajo mínimo"], covered: ["en-transito", "Cubierto con lo pedido"], ok: ["al-dia", "En nivel"] };
const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todos los estados" },
  { value: "below", label: "Bajo mínimo" },
  { value: "covered", label: "Cubierto con lo pedido" },
  { value: "ok", label: "En nivel" },
];
const SITE_CHOICES = SITES.map((s) => ({ value: s.key, label: s.name }));
const GRID = "lg:grid lg:grid-cols-[minmax(0,1fr)_7rem_5.5rem_5.5rem_5.5rem_5.5rem_11rem_5.5rem_2.75rem] lg:items-center lg:gap-4";
const numberClass = cn(fieldClass, "w-full text-right lg:w-20");

/** Un renglón editable: el nivel se guarda al salir del campo, si el máximo es mayor que el mínimo. */
function LevelRow({ row, description, editable }: { row: NeedRow; description: string; editable: boolean }) {
  const setLevel = useConfig((state) => state.setLevel);
  const [min, setMin] = useState(String(row.min));
  const [max, setMax] = useState(String(row.max));
  const draft = { min: Number(min), max: Number(max) };
  const valid = isLevel(draft);
  const commit = () => {
    if (valid && (draft.min !== row.min || draft.max !== row.max)) setLevel(row.site, row.ref, draft);
  };
  const errorId = `error-${row.key}`;
  const name = `${row.ref} en ${SITE_BY_KEY[row.site].shortName}`;
  return (
    <li className={cn("flex flex-col gap-3 px-4 py-3 lg:py-2", GRID)}>
      <span className="flex min-w-0 items-start justify-between gap-3 lg:contents">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium">{row.ref}</span>
          <span className="text-pretty text-muted-foreground lg:truncate">{description}</span>
        </span>
        <span className="shrink-0 text-right lg:text-left">{SITE_BY_KEY[row.site].shortName}</span>
      </span>
      <span className="grid grid-cols-4 gap-3 lg:contents">
        <span className="flex flex-col lg:block lg:text-right">
          <span className="text-label text-muted-foreground lg:hidden">Existencia</span>
          {formatNumber(row.stock)}
        </span>
        <span className="flex flex-col lg:block lg:text-right">
          <span className="text-label text-muted-foreground lg:hidden">Por llegar</span>
          {formatNumber(row.incoming)}
        </span>
        <label className="flex flex-col gap-1 lg:block">
          <span className="text-label text-muted-foreground lg:sr-only">Mínimo</span>
          <span className="sr-only"> de {name}</span>
          <Input type="number" inputMode="numeric" min={1} disabled={!editable} value={min} aria-invalid={!valid || undefined} aria-describedby={valid ? undefined : errorId} onChange={(event) => setMin(event.currentTarget.value)} onBlur={commit} className={numberClass} />
        </label>
        <label className="flex flex-col gap-1 lg:block">
          <span className="text-label text-muted-foreground lg:sr-only">Máximo</span>
          <span className="sr-only"> de {name}</span>
          <Input type="number" inputMode="numeric" min={2} disabled={!editable} value={max} aria-invalid={!valid || undefined} aria-describedby={valid ? undefined : errorId} onChange={(event) => setMax(event.currentTarget.value)} onBlur={commit} className={numberClass} />
        </label>
      </span>
      <span className="flex items-center justify-between gap-3 lg:contents">
        <span className="flex flex-col gap-1">
          <StatusBadge status={STATUS[row.status][0]} label={STATUS[row.status][1]} />
          {!valid && (
            <span id={errorId} role="alert" className="text-label text-danger-foreground">
              El máximo debe ser mayor que el mínimo.
            </span>
          )}
        </span>
        <span className="flex items-center gap-3 lg:contents">
          <span className="text-right">
            {row.suggested ? (
              <>
                <span className="lg:hidden">{row.purchasable ? "Pedir " : "Faltan "}</span>
                {formatNumber(row.suggested)}
              </>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </span>
          <Button
            variant="ghost"
            size="icon-lg"
            disabled={!editable}
            aria-label={`Quitar el nivel de ${name}`}
            className="-mr-2 text-muted-foreground"
            onClick={() => {
              setLevel(row.site, row.ref, null);
              toast(`Se quitó el nivel de ${name}`, { action: { label: "Deshacer", onClick: () => setLevel(row.site, row.ref, { min: row.min, max: row.max }) } });
            }}
          >
            <Trash2 aria-hidden />
          </Button>
        </span>
      </span>
    </li>
  );
}

/** Alta de un nivel: sede, artículo, mínimo y máximo. */
function LevelForm({ existing, onDone }: { existing: ReadonlySet<string>; onDone(): void }) {
  const catalog = useCatalog();
  const setLevel = useConfig((state) => state.setLevel);
  const [site, setSite] = useState<SiteKey>("CED");
  const [ref, setRef] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [tried, setTried] = useState(false);
  const options = useMemo(() => catalog.items.filter((item) => ITEM_BY_REF[item.ref]).map((item) => ({ ref: item.ref, description: item.description })), [catalog]);
  const taken = useMemo(() => new Set(options.filter((o) => existing.has(levelKey(site, o.ref))).map((o) => o.ref)), [options, existing, site]);
  const level = { min: Number(min), max: Number(max) };
  const errors = {
    ref: !ref ? "Elige un artículo." : taken.has(ref) ? "Ese artículo ya tiene nivel en esta sede." : undefined,
    level: isLevel(level) ? undefined : "Escribe enteros: el mínimo desde 1 y el máximo mayor que el mínimo.",
  };
  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (errors.ref || errors.level) return;
        setLevel(site, ref, level);
        toast.success(`Nivel de ${ref} en ${SITE_BY_KEY[site].shortName}: mínimo ${level.min}, máximo ${level.max}`);
        onDone();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <FilterSelect label="Sede" value={site} onChange={setSite} options={SITE_CHOICES} className="w-full" />
        <div className="flex flex-col gap-2">
          <span className="text-label text-muted-foreground">Artículo</span>
          {ref && (
            <p className="flex flex-col gap-0.5 rounded-lg border px-3 py-2.5">
              <span className="font-medium">{ref}</span>
              <span className="text-pretty text-muted-foreground">{catalog.itemOf(ref).description}</span>
            </p>
          )}
          <div>
            <ItemPicker options={options} exclude={taken} onPick={setRef} label={ref ? "Cambiar artículo" : "Elegir artículo"} />
          </div>
          {tried && errors.ref && (
            <p role="alert" className="text-label text-danger-foreground">
              {errors.ref}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Mínimo (piezas)">{(id) => <Input id={id} type="number" inputMode="numeric" min={1} value={min} aria-invalid={(tried && !!errors.level) || undefined} onChange={(event) => setMin(event.currentTarget.value)} className={fieldClass} />}</FormField>
          <FormField label="Máximo (piezas)">{(id) => <Input id={id} type="number" inputMode="numeric" min={2} value={max} aria-invalid={(tried && !!errors.level) || undefined} onChange={(event) => setMax(event.currentTarget.value)} className={fieldClass} />}</FormField>
        </div>
        {tried && errors.level && (
          <p role="alert" className="text-label text-danger-foreground">
            {errors.level}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-4">
        <Button type="button" size="lg" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" size="lg">
          Guardar nivel
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Mínimos y máximos (etapa 2): tabla editable por artículo y sede, y las necesidades que salen de ella. */
export function LevelsScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const overrides = useConfig((state) => state.levels);
  const resetLevels = useConfig((state) => state.resetLevels);
  const [query, setQuery] = useState("");
  const [siteFilter, setSiteFilter] = useState<SiteFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [adding, setAdding] = useState(false);
  const editable = useCan(role.profile, "levels");

  const levels = useMemo(() => mergeLevels(overrides), [overrides]);
  const all = useMemo(() => needRows(S, levels), [S, levels]);
  const rows = useMemo(() => {
    const text = query.trim().toUpperCase();
    return all.filter((r) => (siteFilter === "all" || r.site === siteFilter) && (status === "all" || r.status === status) && (!text || r.ref.includes(text) || catalog.itemOf(r.ref).description.toUpperCase().includes(text)));
  }, [all, siteFilter, status, query, catalog]);
  const below = all.filter((r) => r.status === "below");
  const toBuy = below.filter((r) => r.purchasable);
  const changed = Object.keys(overrides).length > 0;
  const existing = useMemo(() => new Set(Object.keys(levels)), [levels]);

  return (
    <>
      <PageHeader
        title="Mínimos y máximos"
        help={HELP}
        description={
          <span className="flex flex-wrap items-center gap-2">
            Niveles por artículo y sede, y las necesidades de compra que salen de ellos <StageBadge /> <ProvisionalBadge label="Ejemplo: por confirmar" />
          </span>
        }
        action={
          editable ? (
            <Button size="lg" onClick={() => setAdding(true)}>
              <Plus aria-hidden data-icon="inline-start" />
              Agregar nivel
            </Button>
          ) : undefined
        }
      />

      <KpiRow className="mb-4">
        <KpiStat label="Artículos con nivel" value={formatNumber(all.length)} note={`en ${countOf(new Set(all.map((r) => r.site)).size, "sede", "sedes")}`} />
        <KpiStat label="Bajo mínimo" value={formatNumber(below.length)} note={below.length ? `${formatNumber(toBuy.length)} en CEDIS, por comprar` : "nada por pedir"} />
        <KpiStat label="Cubiertos con lo pedido" value={formatNumber(all.filter((r) => r.status === "covered").length)} note="bajo mínimo, pero ya viene en camino" />
        <KpiStat label="Propuesta de compra" value={formatNumber(toBuy.reduce((t, r) => t + r.suggested, 0))} note="piezas para llegar al máximo en CEDIS" />
      </KpiRow>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-6 text-label text-pretty text-muted-foreground">
        La app avisa y propone; puede crear una requisición, nunca una orden de compra <ProvisionalBadge />
        {hasScreen(role, "compras") ? (
          <Link href={screenHref(role.key, "compras")} className="inline-flex min-h-11 items-center rounded-md font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-0">
            Crear requisición con la propuesta
          </Link>
        ) : (
          <span>La requisición la crean CEDIS o Gerencia de almacén.</span>
        )}
      </p>

      <FilterBar label="Filtros de niveles">
        <FilterInput label="Buscar" type="search" placeholder="Referencia o descripción…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-64" className="h-11 md:h-9" />
        <FilterSelect label="Sede" value={siteFilter} onChange={setSiteFilter} options={SITE_OPTIONS} className="md:w-48" />
        <FilterSelect label="Estado" value={status} onChange={setStatus} options={STATUS_OPTIONS} className="md:w-56" />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-between gap-x-3 pb-3">
        <p aria-live="polite" className="text-label text-muted-foreground">
          {rows.length === all.length ? countOf(rows.length, "nivel", "niveles") : `${formatNumber(rows.length)} de ${formatNumber(all.length)} niveles`} · primero lo que está bajo mínimo
        </p>
        {changed && editable && (
          <Button
            variant="ghost"
            size="lg"
            className="-mr-3 text-muted-foreground md:h-9"
            onClick={() => {
              resetLevels();
              toast("Niveles de ejemplo restablecidos");
            }}
          >
            <RotateCcw aria-hidden data-icon="inline-start" />
            Restablecer ejemplos
          </Button>
        )}
      </div>

      {rows.length ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div aria-hidden className={cn("hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground", GRID)}>
            <span>Artículo</span>
            <span>Sede</span>
            <span className="text-right">Existencia</span>
            <span className="text-right">Por llegar</span>
            <span className="text-right">Mínimo</span>
            <span className="text-right">Máximo</span>
            <span>Estado</span>
            <span className="text-right">Propuesta</span>
            <span />
          </div>
          <ul aria-label="Mínimos y máximos" className="divide-y">
            {rows.map((row) => (
              <LevelRow key={`${row.key}|${row.min}|${row.max}`} row={row} description={catalog.itemOf(row.ref).description} editable={editable} />
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={SlidersHorizontal}
            title={all.length ? "Ningún nivel coincide" : "Sin niveles configurados"}
            description={all.length ? "Prueba con otra referencia, otra sede u otro estado." : "Agrega el mínimo y el máximo de un artículo para que la app avise cuando haga falta."}
            action={
              all.length ? (
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setSiteFilter("all");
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
      <p className="pt-3 text-label text-pretty text-muted-foreground">Existencia utilizable, sin vencidos. Por llegar: lo pedido a proveedores en CEDIS, o lo que viene en tránsito a la sede.</p>

      <Sheet open={adding} onOpenChange={setAdding}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <SheetHeader className="gap-1 border-b p-5">
            <SheetTitle className="pr-8 text-lg font-semibold">Agregar nivel</SheetTitle>
            <SheetDescription>Mínimo y máximo de un artículo en una sede</SheetDescription>
          </SheetHeader>
          {adding && <LevelForm existing={existing} onDone={() => setAdding(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}
