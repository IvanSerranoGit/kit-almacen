"use client";

import { useDeferredValue, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { BookOpen, ChevronRight, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { useCatalog, useCatalogStore } from "@/lib/catalog-store";
import { FAMILIES, FAMILY_BY_KEY, SITES, type FamilyKey, type LotRow } from "@/lib/engine";
import { countOf, formatDay, formatDaysLeft, formatMoney, formatNumber, formatPieces } from "@/lib/format";
import { normalizeText, parseNumber } from "@/lib/import/parse";
import type { CatalogItem } from "@/lib/import/types";
import { screenHref, type Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const HELP: HelpItem[] = [
  ["Referencia", "Es la clave única de cada artículo: con ella se busca, se surte y se rastrea."],
  ["Lote y caducidad", "No están en el catálogo: viven en las existencias. La ficha muestra los lotes de cada sede."],
  ["Miles de referencias", "La lista solo dibuja lo que se ve, así que sigue fluida con 10,000 referencias."],
  ["Altas", "Se dan de alta a mano o en bloque, con Importar desde Excel."],
];

const labelClass = "text-label font-normal text-muted-foreground";
const fieldClass = "h-11 bg-card text-base md:h-9 md:text-sm dark:bg-card";
const GRID = "md:grid md:grid-cols-[11rem_minmax(0,1fr)_8rem_7rem_1rem] md:items-center md:gap-4 lg:grid-cols-[12rem_minmax(0,1fr)_9rem_minmax(0,14rem)_7rem_1rem]";

type FamilyFilter = FamilyKey | "all";
type Panel = { mode: "view"; ref: string } | { mode: "edit"; ref: string } | { mode: "new" } | null;

function FormField({ label, error, children }: { label: React.ReactNode; error?: string; children: (id: string, describedBy: string | undefined) => React.ReactNode }) {
  const id = useId();
  const errorId = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className={labelClass}>
        {label}
      </Label>
      {children(id, error ? errorId : undefined)}
      {error && (
        <p id={errorId} role="alert" className="text-label text-danger-foreground">
          {error}
        </p>
      )}
    </div>
  );
}

/** Alta o edición de un artículo. La referencia no cambia después del alta. */
function ItemForm({ item, exists, onSave, onCancel }: { item: CatalogItem | null; exists(ref: string): boolean; onSave(item: CatalogItem): void; onCancel(): void }) {
  const [ref, setRef] = useState(item?.ref ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [family, setFamily] = useState<FamilyKey | "">(item?.family ?? "");
  const [unit, setUnit] = useState(item?.unit ?? "Pieza");
  const [cost, setCost] = useState(item ? String(item.cost) : "");
  const [supplier, setSupplier] = useState(item?.supplier ?? "");
  const [tried, setTried] = useState(false);

  const cleanRef = ref.trim().toUpperCase();
  const number = cost.trim() ? parseNumber(cost) : { value: 0 };
  const errors = {
    ref: !cleanRef ? "Escribe la referencia." : !item && exists(cleanRef) ? "Esa referencia ya está en el catálogo." : undefined,
    description: description.trim() ? undefined : "Escribe la descripción.",
    family: family ? undefined : "Elige la familia.",
    cost: !number || number.value < 0 ? "Escribe un número, por ejemplo 18500." : undefined,
  };
  const invalid = Object.values(errors).some(Boolean);
  const shownError = (key: keyof typeof errors) => (tried ? errors[key] : undefined);

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (invalid || !family || !number) return;
        onSave({ ref: cleanRef, description: description.trim().replace(/\s+/g, " "), family, unit: unit.trim() || "Pieza", cost: number.value, supplier: supplier.trim() });
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        <FormField label="Referencia" error={shownError("ref")}>
          {(id, describedBy) => (
            <Input id={id} name="referencia" autoComplete="off" spellCheck={false} readOnly={!!item} value={ref} aria-invalid={!!shownError("ref") || undefined} aria-describedby={describedBy} onChange={(event) => setRef(event.currentTarget.value)} className={fieldClass} />
          )}
        </FormField>
        <FormField label="Descripción" error={shownError("description")}>
          {(id, describedBy) => (
            <Input id={id} name="descripcion" autoComplete="off" placeholder="Con la medida, como 3.0 × 18 mm…" value={description} aria-invalid={!!shownError("description") || undefined} aria-describedby={describedBy} onChange={(event) => setDescription(event.currentTarget.value)} className={fieldClass} />
          )}
        </FormField>
        <FormField label="Familia" error={shownError("family")}>
          {(id, describedBy) => (
            <Select value={family} onValueChange={(v) => setFamily(v as FamilyKey)}>
              <SelectTrigger id={id} aria-invalid={!!shownError("family") || undefined} aria-describedby={describedBy} className="h-11 w-full bg-card data-[size=default]:h-11 md:data-[size=default]:h-9 dark:bg-card">
                <SelectValue placeholder="Elige la familia" />
              </SelectTrigger>
              <SelectContent>
                {FAMILIES.map((f) => (
                  <SelectItem key={f.key} value={f.key} className="min-h-11 md:min-h-8">
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Unidad de medida">{(id) => <Input id={id} name="unidad" autoComplete="off" value={unit} onChange={(event) => setUnit(event.currentTarget.value)} className={fieldClass} />}</FormField>
          <FormField label="Costo unitario (MXN)" error={shownError("cost")}>
            {(id, describedBy) => (
              <Input id={id} name="costo" inputMode="decimal" autoComplete="off" value={cost} aria-invalid={!!shownError("cost") || undefined} aria-describedby={describedBy} onChange={(event) => setCost(event.currentTarget.value)} className={fieldClass} />
            )}
          </FormField>
        </div>
        <FormField label="Proveedor principal">{(id) => <Input id={id} name="proveedor" autoComplete="off" value={supplier} onChange={(event) => setSupplier(event.currentTarget.value)} className={fieldClass} />}</FormField>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-4">
        <Button type="button" size="lg" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" size="lg">
          {item ? "Guardar cambios" : "Dar de alta"}
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Ficha del artículo: datos de catálogo y existencia por sede con sus lotes. */
function ItemDetail({ item, lots, canEdit, onEdit }: { item: CatalogItem; lots: LotRow[]; canEdit: boolean; onEdit(): void }) {
  const total = lots.reduce((t, l) => t + l.qty, 0);
  const bySite = SITES.map((site) => ({ site, lots: lots.filter((l) => l.site === site.key).sort((a, b) => a.expiry - b.expiry) })).filter((g) => g.lots.length);
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          {[
            ["Familia", FAMILY_BY_KEY[item.family].name],
            ["Unidad de medida", item.unit],
            ["Proveedor principal", item.supplier || "Sin proveedor"],
            ["Costo unitario", item.cost ? formatMoney(item.cost) : "Sin costo"],
          ].map(([term, value]) => (
            <div key={term} className="flex min-w-0 flex-col gap-0.5">
              <dt className={labelClass}>{term}</dt>
              <dd className="text-pretty">{value}</dd>
            </div>
          ))}
        </dl>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">Existencia por sede</h3>
            <span className="text-label text-muted-foreground">{total ? `${formatPieces(total)} en ${countOf(bySite.length, "sede", "sedes")}` : ""}</span>
          </div>
          {bySite.length ? (
            <ul className="flex flex-col gap-3">
              {bySite.map(({ site, lots: siteLots }) => (
                <li key={site.key} className="overflow-hidden rounded-lg border">
                  <div className="flex items-baseline justify-between gap-3 bg-muted px-3 py-2">
                    <span className="font-medium">{site.name}</span>
                    <span>{formatPieces(siteLots.reduce((t, l) => t + l.qty, 0))}</span>
                  </div>
                  <ul aria-label={`Lotes en ${site.name}`} className="divide-y">
                    {siteLots.map((lot) => (
                      <li key={lot.lot} className="flex items-center justify-between gap-3 px-3 py-2.5">
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span>Lote {lot.lot}</span>
                          <span className="text-label text-muted-foreground">
                            Caduca {formatDay(lot.expiry, "medium")} · {formatDaysLeft(lot.daysLeft)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {lot.range === 0 ? <StatusBadge status="vencido" /> : lot.range ? <StatusBadge status="por-vencer" /> : null}
                          {formatPieces(lot.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-pretty text-muted-foreground">Sin existencia en ninguna sede. Aparecerá cuando se reciba o cuando se autorice una carga inicial.</p>
          )}
        </section>
      </div>
      {canEdit && (
        <SheetFooter className="flex-row justify-end border-t p-4">
          <Button size="lg" variant="outline" onClick={onEdit}>
            <Pencil aria-hidden data-icon="inline-start" />
            Editar artículo
          </Button>
        </SheetFooter>
      )}
    </>
  );
}

/** Catálogo de artículos: búsqueda, filtro por familia, ficha, alta y edición. */
export function CatalogScreen({ role }: { role: Role }) {
  const catalog = useCatalog();
  const saveItems = useCatalogStore((state) => state.saveItems);
  const { C } = useSnapshot();
  // Alta y edición: los perfiles que también importan (Gerencia y CEDIS). Por confirmar con la matriz de permisos.
  const canEdit = role.profile === "gerencia" || role.profile === "cedis";

  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<FamilyFilter>("all");
  const [panel, setPanel] = useState<Panel>(null);
  const deferredQuery = useDeferredValue(query);

  const index = useMemo(() => catalog.items.map((item) => ({ item, text: normalizeText(`${item.ref} ${item.description}`) })), [catalog]);
  const pieces = useMemo(() => {
    const totals = new Map<string, number>();
    for (const lot of C.lots) totals.set(lot.ref, (totals.get(lot.ref) ?? 0) + lot.qty);
    return totals;
  }, [C]);
  const rows = useMemo(() => {
    const words = normalizeText(deferredQuery).split(" ").filter(Boolean);
    return index.filter(({ item, text }) => (family === "all" || item.family === family) && words.every((w) => text.includes(w))).map((x) => x.item);
  }, [index, deferredQuery, family]);
  const counts = useMemo(() => {
    const totals = new Map<FamilyKey, number>();
    for (const item of catalog.items) totals.set(item.family, (totals.get(item.family) ?? 0) + 1);
    return totals;
  }, [catalog]);

  // La página es la que se desplaza: la lista se virtualiza contra la ventana.
  const list = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setMargin((list.current?.getBoundingClientRect().top ?? 0) + window.scrollY);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const virtualizer = useWindowVirtualizer({ count: rows.length, estimateSize: () => 64, overscan: 10, scrollMargin: margin });

  const selected = panel && panel.mode !== "new" ? catalog.byRef.get(panel.ref) : undefined;
  const selectedLots = useMemo(() => (selected ? C.lots.filter((l) => l.ref === selected.ref) : []), [C, selected]);

  const action = canEdit ? (
    <Button size="lg" onClick={() => setPanel({ mode: "new" })}>
      <Plus aria-hidden data-icon="inline-start" />
      Nuevo artículo
    </Button>
  ) : undefined;

  return (
    <>
      <PageHeader
        title="Catálogo"
        help={HELP}
        description={`${countOf(catalog.items.length, "referencia", "referencias")} en ${FAMILIES.length} familias. La referencia es la clave única de cada artículo.`}
        action={action}
      />

      <FilterBar label="Filtros del catálogo">
        <FilterInput label="Buscar" type="search" placeholder="Referencia o descripción…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-80" className="h-11 md:h-9" />
        <FilterSelect
          label="Familia"
          value={family}
          onChange={setFamily}
          className="col-span-2 md:w-56"
          options={[{ value: "all", label: `Todas (${formatNumber(catalog.items.length)})` }, ...FAMILIES.map((f) => ({ value: f.key, label: `${f.name} (${formatNumber(counts.get(f.key) ?? 0)})` }))]}
        />
      </FilterBar>

      <p aria-live="polite" className="flex flex-wrap items-center gap-2 pb-3 text-label text-muted-foreground">
        {rows.length === catalog.items.length ? `${formatNumber(rows.length)} referencias` : `${formatNumber(rows.length)} de ${formatNumber(catalog.items.length)} referencias`}
        <ProvisionalBadge label="Campos por confirmar" />
      </p>

      {rows.length ? (
        <div data-slot="catalog-list" className="overflow-hidden rounded-xl border bg-card">
          <div aria-hidden className={`hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground ${GRID}`}>
            <span>Referencia</span>
            <span>Descripción</span>
            <span>Familia</span>
            <span className="hidden lg:block">Proveedor</span>
            <span className="text-right">En la red</span>
            <span />
          </div>
          <div ref={list} role="list" aria-label="Artículos del catálogo" className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((virtual) => {
              const item = rows[virtual.index];
              const stock = pieces.get(item.ref) ?? 0;
              return (
                <div key={item.ref} role="listitem" data-index={virtual.index} ref={virtualizer.measureElement} className="absolute top-0 left-0 w-full border-b" style={{ transform: `translateY(${virtual.start - virtualizer.options.scrollMargin}px)` }}>
                  <button
                    type="button"
                    onClick={() => setPanel({ mode: "view", ref: item.ref })}
                    className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted ${GRID}`}
                  >
                    <span className="sr-only">Ver ficha de </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:contents">
                      <span className="truncate font-medium">{item.ref}</span>
                      <span className="text-pretty text-muted-foreground md:truncate md:text-foreground">{item.description}</span>
                      <span className="text-label text-muted-foreground md:hidden">
                        {FAMILY_BY_KEY[item.family].name} · {stock ? `${formatPieces(stock)} en la red` : "sin existencia"}
                      </span>
                    </span>
                    <span className="hidden truncate md:block">{FAMILY_BY_KEY[item.family].name}</span>
                    <span className="hidden truncate text-muted-foreground lg:block">{item.supplier || "Sin proveedor"}</span>
                    <span className="hidden text-right md:block">{stock ? formatNumber(stock) : <span className="text-muted-foreground">0</span>}</span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={BookOpen}
            title="Ninguna referencia coincide"
            description="Prueba con otra referencia o descripción, o quita el filtro de familia."
            action={
              <Button
                size="lg"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setFamily("all");
                }}
              >
                Quitar filtros
              </Button>
            }
          />
        </div>
      )}

      {canEdit && (
        <p className="flex flex-wrap items-center gap-x-1.5 pt-3 text-label text-muted-foreground">
          Para cargar muchas referencias a la vez:
          <Link href={screenHref(role.key, "importar")} className="inline-flex min-h-11 items-center rounded-md font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-0">
            Importar desde Excel
          </Link>
        </p>
      )}

      <Sheet open={panel !== null} onOpenChange={(open) => !open && setPanel(null)}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {panel?.mode === "new" && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">Nuevo artículo</SheetTitle>
                <SheetDescription>Lote y caducidad no van aquí: se registran con cada entrada.</SheetDescription>
              </SheetHeader>
              <ItemForm
                item={null}
                exists={(ref) => catalog.byRef.has(ref)}
                onCancel={() => setPanel(null)}
                onSave={(item) => {
                  saveItems([item]);
                  setQuery(item.ref);
                  setFamily("all");
                  setPanel(null);
                  toast.success(`${item.ref} se dio de alta en el catálogo`);
                }}
              />
            </>
          )}
          {panel && panel.mode !== "new" && selected && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold text-pretty">{panel.mode === "edit" ? "Editar artículo" : selected.description}</SheetTitle>
                <SheetDescription>{panel.mode === "edit" ? `${selected.ref} · la referencia no se puede cambiar` : selected.ref}</SheetDescription>
              </SheetHeader>
              {panel.mode === "edit" ? (
                <ItemForm
                  item={selected}
                  exists={(ref) => catalog.byRef.has(ref)}
                  onCancel={() => setPanel({ mode: "view", ref: selected.ref })}
                  onSave={(item) => {
                    saveItems([item]);
                    setPanel({ mode: "view", ref: item.ref });
                    toast.success(`${item.ref} se actualizó`);
                  }}
                />
              ) : (
                <ItemDetail item={selected} lots={selectedLots} canEdit={canEdit} onEdit={() => setPanel({ mode: "edit", ref: selected.ref })} />
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
