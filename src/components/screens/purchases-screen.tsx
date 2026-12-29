"use client";

import { useMemo, useState } from "react";
import { ChevronRight, PackageCheck, Plus, ShoppingCart, X } from "lucide-react";
import { capture } from "@/lib/capture";
import { useCatalog } from "@/lib/catalog-store";
import { useCan, useConfig } from "@/lib/config-store";
import { dayOfIso } from "@/lib/counts";
import { ITEM_BY_REF, SUPPLIERS, SUPPLIER_BY_KEY, TODAY, isoDate, type PurchaseOrder, type PurchaseRequisition, type SupplierKey } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatMoneyExact, formatNumber, formatPieces, formatRelativeDay } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { bySupplier, mergeLevels, needRows, proposal, purchaseTimeline, receivedOf } from "@/lib/purchasing";
import { hasScreen } from "@/lib/scope";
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
import { ProvisionalBadge, StageBadge } from "@/components/app/provisional-badge";
import { QuantityInput } from "@/components/app/quantity-input";
import { StatusBadge, type StatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import Link from "next/link";

const HELP: HelpItem[] = [
  ["Etapa 2", "DIART dejó las compras para la segunda etapa. En la demo van completas, marcadas con esta etiqueta."],
  ["Flujo", "El almacén pide por requisición, Compras emite la orden en ALPHA y CEDIS la recibe con referencia, lote, caducidad, cantidad y costo."],
  ["Orden de compra", "Se registra con su folio de ALPHA. La app solo la relaciona con la requisición y con la recepción; nunca la genera."],
  ["Propuesta", "La requisición nueva arranca con lo que está bajo mínimo en CEDIS. Se puede cambiar antes de crearla."],
];

type Status = PurchaseRequisition["status"];
type StatusFilter = Status | "all";
type SupplierFilter = SupplierKey | "all";
const STATUS: Record<Status, [badge: StatusKey, label: string]> = { open: ["por-autorizar", "Sin orden"], ordered: ["en-transito", "Con orden, por llegar"], received: ["recibido", "Recibida"] };
const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todos los estados" },
  { value: "open", label: "Sin orden" },
  { value: "ordered", label: "Con orden, por llegar" },
  { value: "received", label: "Recibidas" },
];
const SUPPLIER_OPTIONS: { value: SupplierFilter; label: string }[] = [{ value: "all", label: "Todos los proveedores" }, ...SUPPLIERS.map((s) => ({ value: s.key, label: s.name }))];
const GRID = "md:grid md:grid-cols-[6.5rem_minmax(0,1fr)_8rem_10.5rem_1rem] md:items-center md:gap-3 lg:gap-4 lg:grid-cols-[7rem_minmax(0,1fr)_8rem_5rem_9rem_11rem_1rem]";
const listClass = "divide-y overflow-hidden rounded-lg border";

interface Line {
  ref: string;
  qty: number;
}

/** Requisición nueva: arranca con lo que falta en CEDIS; se separa por proveedor al crearla. */
function RequisitionForm({ role, onDone }: { role: Role; onDone(): void }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const overrides = useConfig((state) => state.levels);
  const proposed = useMemo(() => proposal(needRows(S, mergeLevels(overrides))).flatMap((g) => g.lines), [S, overrides]);
  const [lines, setLines] = useState<Line[]>(proposed);
  const [tried, setTried] = useState(false);
  const options = useMemo(
    () =>
      catalog.items
        .filter((item) => ITEM_BY_REF[item.ref])
        .map((item) => {
          const stock = S.usable("CED", item.ref, TODAY);
          return { ref: item.ref, description: item.description, note: stock ? `${formatNumber(stock)} en CEDIS` : "sin existencia en CEDIS" };
        }),
    [catalog, S],
  );
  const used = useMemo(() => new Set(lines.map((l) => l.ref)), [lines]);
  const groups = bySupplier(lines);
  const error = groups.length ? undefined : "Agrega al menos un artículo con cantidad.";

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (error) return;
        const ok = capture(
          groups.map((g) => ({ kind: "RQC" as const, supplier: g.supplier, lines: g.lines, user: role.person })),
          { message: groups.length === 1 ? "Requisición de compra creada" : `${groups.length} requisiciones de compra creadas, una por proveedor`, description: "Compras emite la orden en ALPHA y registra aquí su folio." },
        );
        if (ok) onDone();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-pretty text-muted-foreground">
          {proposed.length ? `La app propone ${countOf(proposed.length, "artículo", "artículos")} que están bajo mínimo en CEDIS, hasta su máximo.` : "Nada está bajo mínimo en CEDIS. Agrega a mano lo que haga falta."}
          <ProvisionalBadge label="Mínimos de ejemplo: por confirmar" />
        </p>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">Renglones</h3>
            <span className="text-label text-muted-foreground">{lines.length ? `${countOf(lines.length, "renglón", "renglones")} · ${formatPieces(piecesOf(lines))}` : ""}</span>
          </div>
          {lines.length > 0 && (
            <ul aria-label="Renglones de la requisición" className={listClass}>
              {lines.map((line) => (
                <li key={line.ref} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-medium">{line.ref}</span>
                    <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                    <span className="text-label text-muted-foreground">{SUPPLIER_BY_KEY[ITEM_BY_REF[line.ref].supplier].name}</span>
                  </span>
                  <QuantityInput label={`Cantidad de ${line.ref}`} value={line.qty} min={1} max={9999} onChange={(qty) => setLines(lines.map((l) => (l.ref === line.ref ? { ...l, qty } : l)))} className="shrink-0" />
                  <Button type="button" variant="ghost" size="icon-lg" aria-label={`Quitar ${line.ref}`} onClick={() => setLines(lines.filter((l) => l.ref !== line.ref))} className="-mr-2 shrink-0 text-muted-foreground">
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {tried && error && (
            <p role="alert" className="text-label text-danger-foreground">
              {error}
            </p>
          )}
          <div>
            <ItemPicker options={options} exclude={used} onPick={(ref) => setLines([...lines, { ref, qty: 1 }])} />
          </div>
          {groups.length > 1 && <p className="text-label text-pretty text-muted-foreground">Se crearán {groups.length} requisiciones, una por proveedor.</p>}
        </section>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-4">
        <Button type="button" size="lg" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" size="lg">
          Crear requisición
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Compras relaciona la orden que emitió en ALPHA: folio, llegada estimada y costo por renglón. */
function OrderForm({ r, role, exists, onCancel, onDone }: { r: PurchaseRequisition; role: Role; exists(folio: string): boolean; onCancel(): void; onDone(): void }) {
  const catalog = useCatalog();
  const [folio, setFolio] = useState("");
  const [eta, setEta] = useState(isoDate(TODAY + 5));
  const [costs, setCosts] = useState<Record<string, string>>(() => Object.fromEntries(r.lines.map((l) => [l.ref, String(ITEM_BY_REF[l.ref].cost)])));
  const [tried, setTried] = useState(false);
  const cleanFolio = folio.trim().toUpperCase();
  const errors = {
    folio: !cleanFolio ? "Escribe el folio de ALPHA." : exists(cleanFolio) ? "Ese folio ya está registrado." : undefined,
    eta: !eta ? "Indica la fecha estimada de llegada." : dayOfIso(eta) < TODAY ? "La llegada no puede ser anterior a hoy." : undefined,
    costs: r.lines.every((l) => Number(costs[l.ref]) > 0) ? undefined : "Indica el costo de cada renglón.",
  };
  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (errors.folio || errors.eta || errors.costs) return;
        const ok = capture([{ kind: "OCO", requisition: r.folio, folio: cleanFolio, etaDay: dayOfIso(eta), user: role.person, lines: r.lines.map((l) => ({ ref: l.ref, qty: l.qty, cost: Number(costs[l.ref]) })) }], {
          message: `Orden ${cleanFolio} relacionada con la requisición ${r.folio}`,
          description: `CEDIS la espera ${formatRelativeDay(dayOfIso(eta))}.`,
        });
        if (ok) onDone();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Folio de ALPHA" hint="El folio con que ALPHA emitió la orden." error={tried ? errors.folio : undefined}>
            {(id, describedBy) => <Input id={id} name="folio" autoComplete="off" spellCheck={false} placeholder="OC-061001…" value={folio} aria-invalid={(tried && !!errors.folio) || undefined} aria-describedby={describedBy} onChange={(event) => setFolio(event.currentTarget.value)} className={fieldClass} />}
          </FormField>
          <FormField label="Llegada estimada a CEDIS" error={tried ? errors.eta : undefined}>
            {(id, describedBy) => <Input id={id} name="llegada" type="date" min={isoDate(TODAY)} value={eta} aria-invalid={(tried && !!errors.eta) || undefined} aria-describedby={describedBy} onChange={(event) => setEta(event.currentTarget.value)} className={fieldClass} />}
          </FormField>
        </div>
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Renglones y costo por pieza</h3>
          <ul aria-label="Renglones de la orden" className={listClass}>
            {r.lines.map((line) => (
              <li key={line.ref} className="flex items-center gap-3 px-3 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-medium">{line.ref}</span>
                  <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                  <span className="text-label text-muted-foreground">{formatPieces(line.qty)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span aria-hidden className="text-muted-foreground">
                    $
                  </span>
                  <Input type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Costo por pieza de ${line.ref}, en pesos`} value={costs[line.ref]} aria-invalid={(tried && !(Number(costs[line.ref]) > 0)) || undefined} onChange={(event) => setCosts({ ...costs, [line.ref]: event.currentTarget.value })} className={cn(fieldClass, "w-28 text-right")} />
                </span>
              </li>
            ))}
          </ul>
          {tried && errors.costs && (
            <p role="alert" className="text-label text-danger-foreground">
              {errors.costs}
            </p>
          )}
          <p className="text-label text-pretty text-muted-foreground">El costo arranca con el del catálogo. Las cantidades son las de la requisición.</p>
        </section>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-4">
        <Button type="button" size="lg" variant="outline" onClick={onCancel}>
          Volver
        </Button>
        <Button type="submit" size="lg">
          Relacionar orden
        </Button>
      </SheetFooter>
    </form>
  );
}

interface ReceiptLine {
  ref: string;
  ordered: number;
  qty: number;
  lot: string;
  expiry: string;
  cost: string;
}

/** Recepción en CEDIS: cada renglón entra con lote, caducidad, cantidad y costo. */
function ReceiveForm({ o, role, onCancel, onDone }: { o: PurchaseOrder; role: Role; onCancel(): void; onDone(): void }) {
  const catalog = useCatalog();
  const [lines, setLines] = useState<ReceiptLine[]>(() => o.lines.map((l) => ({ ref: l.ref, ordered: l.qty, qty: l.qty, lot: "", expiry: "", cost: String(l.cost) })));
  const [tried, setTried] = useState(false);
  const update = (ref: string, change: Partial<ReceiptLine>) => setLines(lines.map((l) => (l.ref === ref ? { ...l, ...change } : l)));
  const arrived = lines.filter((l) => l.qty > 0);
  const errorOf = (l: ReceiptLine) => (l.qty <= 0 ? undefined : !l.lot.trim() ? "Falta el lote." : !l.expiry ? "Falta la caducidad." : dayOfIso(l.expiry) <= TODAY ? "La caducidad ya pasó: no se puede recibir vencido." : !(Number(l.cost) > 0) ? "Falta el costo." : undefined);
  const invalid = arrived.some(errorOf);
  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (!arrived.length || invalid) return;
        const ok = capture([{ kind: "ENC", order: o.folio, user: role.person, lines: arrived.map((l) => ({ ref: l.ref, lot: l.lot.trim().toUpperCase(), expiry: dayOfIso(l.expiry), qty: l.qty, cost: Number(l.cost) })) }], {
          message: `Compra ${o.folio} recibida en CEDIS`,
          description: `${formatPieces(piecesOf(arrived))} en ${countOf(arrived.length, "lote", "lotes")}, ya disponibles para surtir.`,
        });
        if (ok) onDone();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        <p className="text-pretty text-muted-foreground">Captura lo que llegó de cada renglón. Si un renglón no llegó, deja su cantidad en 0.</p>
        <ul aria-label="Renglones por recibir" className="flex flex-col gap-3">
          {lines.map((line) => {
            const error = tried ? errorOf(line) : undefined;
            return (
              <li key={line.ref} className="flex flex-col gap-3 rounded-lg border p-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium">{line.ref}</span>
                    <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                    <span className="text-label text-muted-foreground">Se pidieron {formatNumber(line.ordered)}</span>
                  </span>
                  <QuantityInput label={`Cantidad recibida de ${line.ref}`} value={line.qty} min={0} max={9999} onChange={(qty) => update(line.ref, { qty })} className="shrink-0" />
                </div>
                {line.qty > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <FormField label="Lote" className="col-span-2 sm:col-span-1">
                      {(id) => <Input id={id} autoComplete="off" spellCheck={false} value={line.lot} aria-invalid={(tried && !line.lot.trim()) || undefined} onChange={(event) => update(line.ref, { lot: event.currentTarget.value })} className={fieldClass} />}
                    </FormField>
                    <FormField label="Caducidad">{(id) => <Input id={id} type="date" min={isoDate(TODAY + 1)} value={line.expiry} aria-invalid={(tried && (!line.expiry || dayOfIso(line.expiry) <= TODAY)) || undefined} onChange={(event) => update(line.ref, { expiry: event.currentTarget.value })} className={fieldClass} />}</FormField>
                    <FormField label="Costo por pieza ($)">
                      {(id) => <Input id={id} type="number" inputMode="decimal" min={0} step="0.01" value={line.cost} aria-invalid={(tried && !(Number(line.cost) > 0)) || undefined} onChange={(event) => update(line.ref, { cost: event.currentTarget.value })} className={cn(fieldClass, "text-right")} />}
                    </FormField>
                  </div>
                )}
                {error && (
                  <p role="alert" className="text-label text-danger-foreground">
                    {error}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        {tried && !arrived.length && (
          <p role="alert" className="text-label text-danger-foreground">
            Indica la cantidad recibida de al menos un renglón.
          </p>
        )}
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-pretty text-muted-foreground">
          Una recepción cierra la orden, con un lote por renglón <ProvisionalBadge />
        </p>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-4">
        <Button type="button" size="lg" variant="outline" onClick={onCancel}>
          Volver
        </Button>
        <Button type="submit" size="lg">
          Recibir compra
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Detalle: seguimiento requisición → orden → recepción, y los renglones pedidos y recibidos. */
function PurchaseDetail({ r, order, showCost, action }: { r: PurchaseRequisition; order?: PurchaseOrder; showCost: boolean; action?: React.ReactNode }) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const steps = useMemo(() => purchaseTimeline(S, r), [S, r]);
  const received = useMemo(() => (order ? receivedOf(S, order) : []), [S, order]);
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={STATUS[r.status][0]} label={STATUS[r.status][1]} />
          <StageBadge />
        </div>
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Seguimiento</h3>
          <DocumentTimeline steps={steps} label={`Seguimiento de la requisición ${r.folio}`} />
          {order?.status === "transit" && <p className="text-label text-muted-foreground">Llegada estimada a CEDIS: {formatDay(order.etaDay, "medium")}.</p>}
        </section>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">Renglones</h3>
            <span className="text-label text-muted-foreground">
              {countOf(r.lines.length, "renglón", "renglones")} · {formatPieces(piecesOf(r.lines))}
            </span>
          </div>
          <ul aria-label="Renglones de la requisición" className={listClass}>
            {r.lines.map((line) => {
              const cost = order?.lines.find((l) => l.ref === line.ref)?.cost;
              const lots = received.filter((x) => x.ref === line.ref);
              const got = piecesOf(lots);
              return (
                <li key={line.ref} className="flex items-start justify-between gap-3 px-3 py-2.5">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium">{line.ref}</span>
                    <span className="text-pretty text-muted-foreground">{catalog.itemOf(line.ref).description}</span>
                    {lots.map((x) => (
                      <span key={x.lot} className="text-label text-muted-foreground">
                        Lote {x.lot} · caduca {formatDay(x.expiry, "medium")}
                        {showCost ? ` · ${formatMoneyExact(x.cost)} por pieza` : ""}
                      </span>
                    ))}
                    {showCost && cost !== undefined && !lots.length && <span className="text-label text-muted-foreground">{formatMoneyExact(cost)} por pieza</span>}
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                    <span>{formatPieces(line.qty)}</span>
                    {order?.status === "received" && <span className={cn("text-label", got < line.qty ? "text-warning-foreground" : "text-muted-foreground")}>{got === line.qty ? "recibido completo" : got ? `se recibieron ${formatNumber(got)}` : "no llegó"}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {action && <SheetFooter className="flex-row justify-end border-t p-4">{action}</SheetFooter>}
    </>
  );
}

/**
 * Compras (etapa 2): requisición del almacén, orden con folio de ALPHA y recepción en CEDIS.
 * CEDIS y Gerencia piden; Compras relaciona la orden; CEDIS recibe.
 */
export function PurchasesScreen({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const canRequest = useCan(role.profile, "purchase-requisition");
  const canOrder = useCan(role.profile, "purchase-order");
  const canReceive = useCan(role.profile, "purchase-receipt");

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [supplier, setSupplier] = useState<SupplierFilter>("all");
  const [panel, setPanel] = useState<{ mode: "new" } | { mode: "view" | "order" | "receive"; folio: string } | null>(null);

  const orderOf = useMemo(() => new Map(S.purchaseOrders.map((o) => [o.folio, o])), [S]);
  const all = useMemo(() => [...S.purchaseRequisitions].sort((a, b) => b.day - a.day || b.minute - a.minute || (a.folio < b.folio ? 1 : -1)), [S]);
  const rows = useMemo(() => {
    const text = query.trim().toUpperCase();
    return all.filter((r) => (status === "all" || r.status === status) && (supplier === "all" || r.supplier === supplier) && (!text || r.folio.includes(text) || (r.order ?? "").includes(text)));
  }, [all, status, supplier, query]);
  const open = all.filter((r) => r.status === "open").length;
  const ordered = all.filter((r) => r.status === "ordered").length;
  const selected = panel && panel.mode !== "new" ? S.purchaseRequisitions.find((r) => r.folio === panel.folio) : undefined;
  const selectedOrder = selected?.order ? orderOf.get(selected.order) : undefined;
  const close = () => setPanel(null);

  return (
    <>
      <PageHeader
        title={role.profile === "compras" ? "Órdenes de compra" : "Compras"}
        help={HELP}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {countOf(open, "requisición", "requisiciones")} sin orden y {countOf(ordered, "orden", "órdenes")} por llegar a CEDIS <StageBadge />
          </span>
        }
        action={
          canRequest ? (
            <Button size="lg" onClick={() => setPanel({ mode: "new" })}>
              <Plus aria-hidden data-icon="inline-start" />
              Nueva requisición
            </Button>
          ) : undefined
        }
      />

      <FilterBar label="Filtros de compras">
        <FilterInput label="Buscar" type="search" placeholder="Requisición u orden…" value={query} onChange={setQuery} wrapperClassName="col-span-2 md:w-56" className="h-11 md:h-9" />
        <FilterSelect label="Estado" value={status} onChange={setStatus} options={STATUS_OPTIONS} className="md:w-52" />
        <FilterSelect label="Proveedor" value={supplier} onChange={setSupplier} options={SUPPLIER_OPTIONS} className="md:w-64" />
      </FilterBar>

      <p aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-3 text-label text-muted-foreground">
        {rows.length === all.length ? countOf(rows.length, "requisición", "requisiciones") : `${formatNumber(rows.length)} de ${formatNumber(all.length)} requisiciones`} · de la más reciente a la más antigua
        {hasScreen(role, "necesidades") && (
          <Link href={screenHref(role.key, "necesidades")} className="inline-flex min-h-11 items-center rounded-md font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-0">
            Ver mínimos y máximos
          </Link>
        )}
      </p>

      {rows.length ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div aria-hidden className={cn("hidden border-b bg-muted px-4 py-2.5 text-label font-medium text-muted-foreground", GRID)}>
            <span>Requisición</span>
            <span>Proveedor</span>
            <span>Orden de ALPHA</span>
            <span className="hidden text-right lg:block">Piezas</span>
            <span className="hidden lg:block">Llegada</span>
            <span>Estado</span>
            <span />
          </div>
          <ul aria-label="Requisiciones de compra" className="divide-y">
            {rows.map((r) => {
              const order = r.order ? orderOf.get(r.order) : undefined;
              const arrival = order ? (order.receivedDay != null ? `recibida ${formatDay(order.receivedDay, "medium")}` : `se espera ${formatRelativeDay(order.etaDay)}`) : "";
              return (
                <li key={r.folio}>
                  <button type="button" onClick={() => setPanel({ mode: "view", folio: r.folio })} className={cn("flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-primary-soft active:bg-muted md:py-2.5", GRID)}>
                    <span className="sr-only">Ver seguimiento de </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1 md:contents">
                      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 md:contents">
                        <span className="font-medium">{r.folio}</span>
                        <span className="md:order-last">
                          <StatusBadge status={STATUS[r.status][0]} label={STATUS[r.status][1]} />
                        </span>
                      </span>
                      <span className="md:truncate">{SUPPLIER_BY_KEY[r.supplier].name}</span>
                      <span className="text-label text-muted-foreground md:text-sm md:text-foreground">
                        <span className="md:hidden">{order ? "Orden " : ""}</span>
                        {order?.folio ?? <span className="text-muted-foreground">Sin orden</span>}
                        <span className="md:hidden">
                          {" "}
                          · {formatPieces(piecesOf(r.lines))}
                          {arrival ? ` · ${arrival}` : ""}
                        </span>
                      </span>
                      <span className="hidden text-right lg:block">{formatNumber(piecesOf(r.lines))}</span>
                      <span className="hidden first-letter:uppercase lg:block">{arrival || `Pedida ${formatDay(r.day, "medium")}`}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground md:order-last" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ShoppingCart}
            title="Ninguna requisición coincide"
            description="Prueba con otro folio, otro estado u otro proveedor."
            action={
              <Button
                size="lg"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setSupplier("all");
                }}
              >
                Quitar filtros
              </Button>
            }
          />
        </div>
      )}

      <Sheet open={panel !== null} onOpenChange={(next) => !next && close()}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          {panel?.mode === "new" && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">Nueva requisición de compra</SheetTitle>
                <SheetDescription>Para CEDIS DIART · la orden la emite Compras en ALPHA</SheetDescription>
              </SheetHeader>
              <RequisitionForm role={role} onDone={close} />
            </>
          )}
          {selected && panel && panel.mode !== "new" && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">{panel.mode === "order" ? `Relacionar orden con ${selected.folio}` : panel.mode === "receive" && selectedOrder ? `Recibir compra ${selectedOrder.folio}` : `Requisición ${selected.folio}`}</SheetTitle>
                <SheetDescription>
                  {SUPPLIER_BY_KEY[selected.supplier].name} · pedida {formatDayTime(selected.day, selected.minute)}
                </SheetDescription>
              </SheetHeader>
              {panel.mode === "order" && selected.status === "open" ? (
                <OrderForm r={selected} role={role} exists={(folio) => orderOf.has(folio)} onCancel={() => setPanel({ mode: "view", folio: selected.folio })} onDone={close} />
              ) : panel.mode === "receive" && selectedOrder?.status === "transit" ? (
                <ReceiveForm o={selectedOrder} role={role} onCancel={() => setPanel({ mode: "view", folio: selected.folio })} onDone={close} />
              ) : (
                <PurchaseDetail
                  r={selected}
                  order={selectedOrder}
                  showCost={role.profile === "compras"}
                  action={
                    canOrder && selected.status === "open" ? (
                      <Button size="lg" onClick={() => setPanel({ mode: "order", folio: selected.folio })}>
                        <ShoppingCart aria-hidden data-icon="inline-start" />
                        Relacionar orden de ALPHA
                      </Button>
                    ) : canReceive && selected.status === "ordered" ? (
                      <Button size="lg" onClick={() => setPanel({ mode: "receive", folio: selected.folio })}>
                        <PackageCheck aria-hidden data-icon="inline-start" />
                        Recibir compra
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
