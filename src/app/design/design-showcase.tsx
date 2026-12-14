"use client";

import { useId, useMemo, useState } from "react";
import {
  ClipboardCheck,
  ClipboardList,
  Forward,
  Info,
  PackageCheck,
  PackageSearch,
  Plus,
  RotateCcw,
  Truck,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import {
  AREA_BY_KEY,
  ITEMS,
  ITEM_BY_SKU,
  TODAY,
  WAREHOUSE_BY_KEY,
  stockKey,
  type AreaKey,
  type StockRow,
} from "@/lib/engine";
import {
  countOf,
  formatCoverDays,
  formatDay,
  formatMoney,
  formatNumber,
  formatPercent,
  formatQty,
  unitOf,
} from "@/lib/format";
import { useHydrated, useOperations, useSnapshot } from "@/lib/store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { ErrorScreen } from "@/components/app/error-screen";
import { ItemCombobox } from "@/components/app/item-combobox";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { ProcessRail, type ProcessStep } from "@/components/app/process-rail";
import { QuantityInput } from "@/components/app/quantity-input";
import { STATUS, StatusBadge, stockStatusKey, type StatusKey } from "@/components/app/status-badge";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

const UNIT = WAREHOUSE_BY_KEY.NTE;

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t py-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-10">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-label text-pretty text-muted-foreground">{note}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
    </section>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <h3 className="text-label font-medium text-muted-foreground">{label}</h3>
      {children}
    </div>
  );
}

// --- Color ---

const SWATCHES: { group: string; items: { name: string; token: string; className: string }[] }[] = [
  {
    group: "Superficies y texto",
    items: [
      { name: "Lienzo", token: "background", className: "bg-background" },
      { name: "Superficie", token: "card", className: "bg-card" },
      { name: "Secundario", token: "muted", className: "bg-muted" },
      { name: "Borde", token: "border", className: "bg-border" },
      { name: "Borde de control", token: "input", className: "bg-input" },
      { name: "Texto secundario", token: "muted-foreground", className: "bg-muted-foreground" },
      { name: "Texto", token: "foreground", className: "bg-foreground" },
    ],
  },
  {
    group: "Marca: acción, selección y enlaces",
    items: [
      { name: "Primario", token: "primary", className: "bg-primary" },
      { name: "Primario suave", token: "primary-soft", className: "bg-primary-soft" },
    ],
  },
  {
    group: "Gráficas: Norte, Sur, Oriente, Poniente y otros",
    items: [
      { name: "Norte", token: "chart-1", className: "bg-chart-1" },
      { name: "Sur", token: "chart-2", className: "bg-chart-2" },
      { name: "Oriente", token: "chart-3", className: "bg-chart-3" },
      { name: "Poniente", token: "chart-4", className: "bg-chart-4" },
      { name: "Otros", token: "chart-5", className: "bg-chart-5" },
    ],
  },
];

const STATE_TONES: { name: string; use: string; base: string; soft: string; text: string }[] = [
  { name: "danger", use: "Agotado, vencido, errores", base: "bg-danger", soft: "bg-danger-soft", text: "text-danger-foreground" },
  { name: "warning", use: "Por pedir, comprar, por vencer", base: "bg-warning", soft: "bg-warning-soft", text: "text-warning-foreground" },
  { name: "info", use: "En camino, en tránsito", base: "bg-info", soft: "bg-info-soft", text: "text-info-foreground" },
  { name: "success", use: "Suficiente, surtida, recibido", base: "bg-success", soft: "bg-success-soft", text: "text-success-foreground" },
];

function Swatch({ name, token, className }: { name: string; token: string; className: string }) {
  return (
    <li className="flex items-center gap-3">
      <span aria-hidden className={`size-10 shrink-0 rounded-lg border ${className}`} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{name}</span>
        <span className="truncate text-xs text-muted-foreground">--{token}</span>
      </span>
    </li>
  );
}

// --- Tipografía ---

const TYPE_SCALE: { size: string; use: string; className: string; sample: string }[] = [
  { size: "30", use: "Cifra de indicador · 500", className: "text-3xl font-medium", sample: "$24,343" },
  { size: "24", use: "Título de página · 600", className: "text-2xl font-semibold", sample: "Recibir envíos" },
  { size: "18", use: "Título de sección · 600", className: "text-lg font-semibold", sample: "Pendientes de hoy" },
  { size: "16", use: "Base en móvil e inputs · 400", className: "text-base", sample: "Envío EN-00110 por recibir, 8 renglones" },
  { size: "14", use: "Base en escritorio · 400", className: "text-sm", sample: "Guante de nitrilo talla G (caja con 100)" },
  { size: "13", use: "Etiquetas y celdas secundarias · 400", className: "text-label text-muted-foreground", sample: "Lote L2612-5400 · caduca 29 jun 2029" },
  { size: "12", use: "Meta y pies · 400", className: "text-xs text-muted-foreground", sample: "RQ-NTE-0037 · ayer 17:52 · Jorge Ramírez" },
];

// --- Tabla ---

const columns = createColumns<StockRow>();
const stockColumns = columns.columns([
  columns.accessor((row) => ITEM_BY_SKU[row.sku].name, {
    id: "item",
    header: "Insumo",
    sortFn: "text",
    cell: (cell) => (
      <span className="flex flex-col">
        <span className="text-foreground">{cell.getValue()}</span>
        <span className="text-xs text-muted-foreground">{cell.row.original.sku}</span>
      </span>
    ),
  }),
  columns.accessor("usable", {
    header: "Existencia",
    meta: { align: "right" },
    cell: (cell) => (
      <span>
        {formatNumber(cell.getValue())}{" "}
        <span className="text-muted-foreground">{unitOf(cell.row.original.sku, cell.getValue())}</span>
      </span>
    ),
  }),
  columns.accessor("coverDays", {
    header: "Alcanza",
    meta: { align: "right" },
    cell: (cell) => formatCoverDays(cell.getValue()),
  }),
  columns.accessor("value", {
    header: "Valor",
    meta: { align: "right", wideOnly: true },
    cell: (cell) => formatMoney(cell.getValue()),
  }),
  columns.accessor("status", {
    header: "Estado",
    enableSorting: false,
    cell: (cell) => <StatusBadge status={stockStatusKey(cell.getValue())} />,
  }),
]);

const TABLE_SKUS = ["LAB-002", "EPP-002", "INY-001", "SOL-001", "CUR-001", "DES-003", "QUI-004", "LAB-005"];

export function DesignShowcase() {
  const hydrated = useHydrated();
  const { S, C } = useSnapshot();
  const capturedCount = useOperations((state) => state.ops.length);
  const addOps = useOperations((state) => state.addOps);
  const undo = useOperations((state) => state.undo);
  const reset = useOperations((state) => state.reset);

  const [name, setName] = useState("");
  const [area, setArea] = useState<AreaKey>("URG");
  const [sku, setSku] = useState("INY-001");
  const [qty, setQty] = useState(5);
  const [detail, setDetail] = useState<StockRow | null>(null);
  const errorId = useId();

  const available = S.usable("NTE", sku, TODAY);
  const overLimit = qty > available;
  const item = ITEM_BY_SKU[sku];

  const stockRows = useMemo(() => TABLE_SKUS.map((key) => C.stock[stockKey("NTE", key)]), [C]);

  const rail = useMemo<ProcessStep[]>(() => {
    const toRequest = C.requestSuggestions.NTE?.length ?? 0;
    const waiting = S.requisitions.filter((r) => r.warehouse === "NTE" && r.status === "P").length;
    const arriving = S.shipments.filter((e) => e.dest === "NTE" && e.status === "T").length;
    const vouchers = new Set(
      S.movements.filter((m) => m.type === "SAL" && m.warehouse === "NTE" && m.day >= TODAY - 6).map((m) => m.folio),
    ).size;
    const lastCount = S.counts.filter((c) => c.warehouse === "NTE").at(-1);
    return [
      { key: "pedir", label: "Pedir", icon: ClipboardList, caption: `${toRequest} por pedir`, pending: toRequest > 0, href: "#riel" },
      { key: "surtir", label: "Central surte", shortLabel: "Surte", icon: Truck, caption: `${waiting} en espera` },
      { key: "recibir", label: "Recibir", icon: PackageCheck, caption: countOf(arriving, "envío", "envíos"), pending: arriving > 0, href: "#riel" },
      { key: "entregar", label: "Entregar", icon: Forward, caption: `${countOf(vouchers, "vale", "vales")} en 7 días`, href: "#riel" },
      { key: "contar", label: "Contar", icon: ClipboardCheck, caption: lastCount ? `Último: ${formatDay(lastCount.day)}` : "Sin conteos", href: "#riel" },
    ];
  }, [S, C]);

  const expiring = C.lots.filter((l) => l.daysLeft >= 0 && l.daysLeft <= 90);
  const detailLots = detail ? S.lotsOf(detail.warehouse, detail.sku) : [];

  function registerDelivery() {
    const { rejected } = addOps([
      { kind: "SAL", warehouse: "NTE", area, user: UNIT.manager, lines: [{ sku, qty }], note: name ? `Recibe: ${name}` : undefined },
    ]);
    if (rejected) {
      toast.error(`Solo hay ${formatQty(sku, available)} de ${item.name} en ${UNIT.name}.`);
      return;
    }
    toast.success(`Entrega registrada a ${AREA_BY_KEY[area].name}`, {
      description: `${formatQty(sku, qty)} de ${item.name}`,
      action: { label: "Deshacer", onClick: () => undo() },
    });
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6 lg:px-8">
      <header className="flex items-start justify-between gap-4 py-6 md:py-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Fundaciones</h1>
          <p className="text-pretty text-muted-foreground">
            Tokens y componentes base de la dirección Clínico sobrio, con datos del {formatDay(TODAY, "medium")}.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <Section title="Color" note="Un solo color de marca. Los colores de estado solo comunican estado.">
        {SWATCHES.map((set) => (
          <Group key={set.group} label={set.group}>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
              {set.items.map((swatch) => (
                <Swatch key={swatch.token} {...swatch} />
              ))}
            </ul>
          </Group>
        ))}
        <Group label="Estados: base para el punto, tono de texto y fondo suave">
          <ul className="grid gap-3 sm:grid-cols-2">
            {STATE_TONES.map((tone) => (
              <li key={tone.name} className="flex items-center gap-3">
                <span aria-hidden className={`size-10 shrink-0 rounded-lg ${tone.base}`} />
                <span className={`grid h-10 min-w-0 flex-1 items-center rounded-lg px-3 text-label font-medium ${tone.soft} ${tone.text}`}>
                  <span className="truncate">{tone.use}</span>
                </span>
              </li>
            ))}
          </ul>
        </Group>
      </Section>

      <Section title="Tipografía" note="IBM Plex Sans en 400, 500 y 600, con cifras tabulares. Sin pesos 700 ni 800.">
        <ul className="flex flex-col divide-y">
          {TYPE_SCALE.map((step) => (
            <li key={step.size} className="grid gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-baseline">
              <span className="text-label text-muted-foreground">
                {step.size} px · {step.use}
              </span>
              <span className={`min-w-0 ${step.className}`}>{step.sample}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Botones" note="Una acción principal por pantalla. El resto, en secundario o contorno.">
        <Group label="Jerarquía">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg">Confirmar recepción</Button>
            <Button size="lg" variant="secondary">
              Hacer pedido
            </Button>
            <Button size="lg" variant="outline">
              <Plus aria-hidden data-icon="inline-start" />
              Agregar insumo
            </Button>
            <Button size="lg" variant="ghost">
              Ver movimientos
            </Button>
            <Button size="lg" variant="destructive">
              Dar de baja
            </Button>
            <Button size="lg" variant="link">
              Ver las 9 compras sugeridas
            </Button>
          </div>
        </Group>
        <Group label="Deshabilitado y con ícono">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" disabled>
              Enviar requisición
            </Button>
            <Button size="lg" variant="outline" disabled>
              Aplicar conteo
            </Button>
            <Button size="icon-lg" variant="outline" aria-label="Deshacer el último registro">
              <Undo2 aria-hidden />
            </Button>
          </div>
        </Group>
      </Section>

      <Section title="Estados" note="Punto de color más texto: el color nunca va solo. Un solo mapa para toda la app.">
        <ul className="flex flex-wrap gap-2">
          {(Object.keys(STATUS) as StatusKey[]).map((key) => (
            <li key={key}>
              <StatusBadge status={key} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Captura" note="Insumo con búsqueda, cantidad con − y +, y validación en línea.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="demo-recibe">Quién recibe</Label>
            <Input
              id="demo-recibe"
              name="recibe"
              autoComplete="off"
              placeholder="Nombre de quien recibe…"
              className="h-11 bg-card md:h-9"
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="demo-area">Área</Label>
            <Select value={area} onValueChange={(value) => setArea(value as AreaKey)}>
              <SelectTrigger id="demo-area" className="h-11 w-full bg-card md:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {UNIT.areas.map((key) => (
                  <SelectItem key={key} value={key}>
                    {AREA_BY_KEY[key].name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Group label="Renglón de un vale">
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <ItemCombobox
                value={sku}
                onChange={(next) => {
                  setSku(next);
                  setQty(1);
                }}
                available={(key) => S.usable("NTE", key, TODAY)}
              />
              <p id={errorId} className={overLimit ? "text-label text-danger-foreground" : "text-label text-muted-foreground"}>
                {!hydrated
                  ? "Consultando existencia…"
                  : overLimit
                    ? `Solo hay ${formatQty(sku, available)} de ${item.name} en ${UNIT.name}.`
                    : `Disponible: ${formatQty(sku, available)}`}
              </p>
            </div>
            <QuantityInput
              label={`Cantidad de ${item.name}`}
              value={qty}
              onChange={setQty}
              min={1}
              invalid={overLimit}
              describedBy={errorId}
            />
          </div>
        </Group>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={registerDelivery} disabled={!hydrated || overLimit}>
            Registrar entrega
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button size="lg" variant="outline" disabled={capturedCount === 0}>
                <RotateCcw aria-hidden data-icon="inline-start" />
                Restablecer demo
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Restablecer la demo</DialogTitle>
                <DialogDescription>
                  Se {capturedCount === 1 ? "borrará 1 registro capturado" : `borrarán ${formatNumber(capturedCount)} registros capturados`} en
                  este navegador y la demo volverá a sus datos originales. Esto no se puede deshacer.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancelar</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      reset();
                      toast("La demo volvió a sus datos originales");
                    }}
                  >
                    Restablecer
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <p className="text-label text-muted-foreground" aria-live="polite">
            {hydrated ? countOf(capturedCount, "registro capturado", "registros capturados") : "Leyendo capturas…"}
          </p>
        </div>
      </Section>

      <Section title="Tabla" note="Números a la derecha, unidad en gris y la fila completa abre el detalle. En móvil es una lista.">
        {hydrated ? (
          <DataTable
            caption={`Existencias de ${UNIT.name}`}
            columns={stockColumns}
            data={stockRows}
            getRowId={(row) => row.sku}
            onRowClick={setDetail}
            rowLabel={(row) => `Ver detalle de ${ITEM_BY_SKU[row.sku].name}`}
            renderMobileRow={(row) => (
              <span className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-foreground">{ITEM_BY_SKU[row.sku].name}</span>
                  <span className="text-label text-muted-foreground">
                    {formatQty(row.sku, row.usable)} · alcanza {formatCoverDays(row.coverDays)}
                  </span>
                </span>
                <StatusBadge status={stockStatusKey(row.status)} />
              </span>
            )}
          />
        ) : (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Cargando existencias">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        )}
      </Section>

      <Section title="Indicadores" note="Sin tarjeta ni ícono de color: etiqueta, cifra y una nota, separados por líneas.">
        {hydrated ? (
          <KpiRow className="border-t-0 pt-0">
            <KpiStat label="Valor del inventario" value={formatMoney(C.kpi.inventoryValue)} note={`${ITEMS.length} insumos en 5 almacenes`} />
            <KpiStat
              label="Nivel de servicio"
              help="Lo surtido entre lo pedido, en las requisiciones de los últimos 30 días que ya no están pendientes."
              value={formatPercent(C.kpi.serviceLevel)}
              note="Últimos 30 días"
            />
            <KpiStat
              label="Compras sugeridas"
              value={formatMoney(C.kpi.suggestedAmount)}
              note={countOf(C.purchaseSuggestions.length, "insumo", "insumos")}
            />
            <KpiStat
              label="Por caducar en 90 días"
              value={formatMoney(expiring.reduce((total, lot) => total + lot.value, 0))}
              note={countOf(expiring.length, "lote", "lotes")}
            />
          </KpiRow>
        ) : (
          <Skeleton className="h-24 w-full" />
        )}
      </Section>

      <Section title="Riel del proceso" note="El elemento distintivo. Nodo relleno: hay algo por hacer. Nodo hueco: al corriente.">
        <div id="riel" className="scroll-mt-6">
          {hydrated ? <ProcessRail label={`Proceso de abasto de ${UNIT.name}`} steps={rail} /> : <Skeleton className="h-16 w-full" />}
        </div>
      </Section>

      <Section title="Estado vacío" note="Dice qué falta y qué tiene que pasar, con el siguiente paso a la mano.">
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={PackageSearch}
            title="No hay envíos en camino"
            description="Cuando el central surta tu pedido aparecerá aquí para que confirmes lo que llegó."
            action={
              <Button size="lg" variant="outline">
                Hacer pedido
              </Button>
            }
          />
        </div>
      </Section>

      <Section title="Estado de error" note="Si una pantalla falla, la navegación sigue a la mano y siempre hay una salida.">
        <div data-slot="error-demo">
          <ErrorScreen retry={() => toast("Reintentar vuelve a dibujar la pantalla")} />
        </div>
      </Section>

      <Section title="Ayuda" note="Disponible con ⓘ, cerrada por defecto. Nunca empuja el contenido.">
        <div className="flex items-center gap-1.5">
          <span className="text-lg font-semibold">Recibir envíos</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Ayuda de esta pantalla" className="text-muted-foreground">
                <Info aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)]">
              <ul className="flex list-disc flex-col gap-1.5 pl-4 text-pretty">
                <li>Aquí confirmas lo que llegó del central.</li>
                <li>Si llegó menos, baja la cantidad: queda registrada la diferencia.</li>
                <li>Al confirmar, la existencia de tu unidad sube de inmediato.</li>
              </ul>
            </PopoverContent>
          </Popover>
        </div>
      </Section>

      <Sheet open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {detail && (
            <>
              <SheetHeader className="gap-1 border-b p-5">
                <SheetTitle className="pr-8 text-lg font-semibold">{ITEM_BY_SKU[detail.sku].name}</SheetTitle>
                <SheetDescription>
                  {detail.sku} · {UNIT.name}
                </SheetDescription>
                <StatusBadge status={stockStatusKey(detail.status)} className="mt-1.5" />
              </SheetHeader>
              <div className="flex flex-col gap-6 overflow-y-auto p-5">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                  <KpiStat label="Existencia" value={formatNumber(detail.usable)} note={unitOf(detail.sku, detail.usable)} />
                  <KpiStat
                    label="Alcanza"
                    help="Días que dura la existencia utilizable al ritmo de consumo de los últimos 28 días."
                    value={formatCoverDays(detail.coverDays)}
                  />
                </dl>
                <div className="flex flex-col gap-2">
                  <h3 className="font-medium">Lotes</h3>
                  <ul className="divide-y rounded-lg border">
                    {detailLots.map((lot) => (
                      <li key={lot.lot} className="flex items-center justify-between gap-3 px-3 py-2.5">
                        <span className="flex flex-col">
                          <span>{lot.lot}</span>
                          <span className="text-label text-muted-foreground">Caduca {formatDay(lot.expiry, "medium")}</span>
                        </span>
                        <span>
                          {formatNumber(lot.qty)} <span className="text-muted-foreground">{unitOf(detail.sku, lot.qty)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </main>
  );
}
