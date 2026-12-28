"use client";

import { useId, useMemo, useState } from "react";
import { ClipboardList, Info, PackageCheck, PackageSearch, Plus, RotateCcw, TriangleAlert, Truck, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useConfig } from "@/lib/config-store";
import { ITEMS, ITEM_BY_REF, SITES, SITE_BY_KEY, TODAY, type LotRow } from "@/lib/engine";
import { countOf, formatDay, formatDaysLeft, formatNumber, formatPieces } from "@/lib/format";
import { useHydrated, useOperations, useSnapshot } from "@/lib/store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { ErrorScreen } from "@/components/app/error-screen";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { ProcessRail, type ProcessStep } from "@/components/app/process-rail";
import { ProvisionalBadge, StageBadge } from "@/components/app/provisional-badge";
import { QuantityInput } from "@/components/app/quantity-input";
import { STATUS, StatusBadge, type StatusKey } from "@/components/app/status-badge";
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

const SITE = SITE_BY_KEY.MAR;
const TABLE_SITE = SITE_BY_KEY.LEO;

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

const columns = createColumns<LotRow>();

/** Estado de caducidad de un lote: vencido, por vencer (dentro de un rango de aviso) o vigente. */
const expiryStatus = (row: LotRow): { status: StatusKey; label: string } =>
  row.range === 0 ? { status: "vencido", label: "Vencido" } : row.range ? { status: "por-vencer", label: `Vence en ${row.daysLeft} días` } : { status: "al-dia", label: "Vigente" };

const lotColumns = [
  columns.accessor((row) => ITEM_BY_REF[row.ref].description, {
    id: "item",
    header: "Artículo",
    sortFn: "text",
    cell: (cell) => (
      <span className="flex flex-col">
        <span className="text-foreground">{cell.getValue()}</span>
        <span className="text-xs text-muted-foreground">{cell.row.original.ref}</span>
      </span>
    ),
  }),
  columns.accessor("lot", { header: "Lote", sortFn: "alphanumeric" }),
  columns.accessor("expiry", {
    header: "Caducidad",
    meta: { wideOnly: true },
    cell: (cell) => formatDay(cell.getValue(), "medium"),
  }),
  columns.accessor("qty", {
    header: "Piezas",
    meta: { align: "right" },
    cell: (cell) => formatNumber(cell.getValue()),
  }),
  columns.accessor("daysLeft", {
    header: "Estado",
    cell: (cell) => {
      const x = expiryStatus(cell.row.original);
      return <StatusBadge status={x.status} label={x.label} />;
    },
  }),
];

export function DesignShowcase() {
  const hydrated = useHydrated();
  const { S, C } = useSnapshot();
  const remission = useConfig((state) => state.config.sites[SITE.key].flow === "remission");
  const capturedCount = useOperations((state) => state.ops.length);
  const addOps = useOperations((state) => state.addOps);
  const undo = useOperations((state) => state.undo);
  const reset = useOperations((state) => state.reset);

  const options = useMemo(() => ITEMS.filter((i) => S.usable(SITE.key, i.ref, TODAY) >= 2).slice(0, 8), [S]);
  const [procedure, setProcedure] = useState("HD-MAR-00121");
  const [ref, setRef] = useState(options[0].ref);
  const [qty, setQty] = useState(1);
  const [detail, setDetail] = useState<LotRow | null>(null);
  const errorId = useId();

  const available = S.usable(SITE.key, ref, TODAY);
  const overLimit = qty > available;
  const item = ITEM_BY_REF[ref];

  const lotRows = useMemo(() => C.lots.filter((l) => l.site === TABLE_SITE.key).slice(0, 8), [C]);

  const rail = useMemo<ProcessStep[]>(() => {
    const toAuthorize = S.requirements.filter((r) => r.status === "registered").length;
    const toSupply = S.requirements.filter((r) => r.status === "authorized").length + S.issues.filter((i) => i.status === "pending").length;
    const inTransit = S.transfers.filter((t) => t.status === "transit").length;
    const differences = S.differences.filter((d) => d.status === "open").length;
    return [
      { key: "registro", label: "Registro", icon: ClipboardList, caption: `${toAuthorize} por autorizar`, pending: toAuthorize > 0, href: "#riel" },
      { key: "surte", label: "CEDIS surte", shortLabel: "Surte", icon: Truck, caption: `${toSupply} por surtir`, pending: toSupply > 0, href: "#riel" },
      { key: "transito", label: "En tránsito", shortLabel: "Tránsito", icon: Truck, caption: countOf(inTransit, "transferencia", "transferencias"), pending: inTransit > 0 },
      { key: "recepcion", label: "Recepción en sede", shortLabel: "Recepción", icon: PackageCheck, caption: `${S.receptions.filter((r) => r.day > TODAY - 7).length} en 7 días`, href: "#riel" },
      { key: "diferencias", label: "Diferencias", icon: TriangleAlert, caption: `${differences} por aclarar`, pending: differences > 0 },
    ];
  }, [S]);

  const withinRanges = C.expiry.ranges.reduce((t, r) => t + r.lots.length, 0);
  const detailSites = detail ? C.lots.filter((l) => l.ref === detail.ref && l.lot === detail.lot) : [];

  function registerIssue() {
    const { rejected } = addOps([{ kind: "CON", site: SITE.key, remission, procedure, user: SITE.storekeeper, lines: [{ ref, qty }] }]);
    if (rejected) {
      toast.error(procedure.trim() ? `Solo hay ${formatPieces(available)} de ${item.description} en ${SITE.name}.` : "Escribe el folio del procedimiento.");
      return;
    }
    toast.success(`${remission ? "Remisión" : "Salida"} registrada en ${SITE.name}`, {
      description: `${formatPieces(qty)} de ${item.description}`,
      action: { label: "Deshacer", onClick: () => undo() },
    });
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6 lg:px-8">
      <header className="flex items-start justify-between gap-4 py-6 md:py-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Fundaciones</h1>
          <p className="text-pretty text-muted-foreground">
            Tokens y componentes base de la dirección Clínico sobrio, con datos de DIART al {formatDay(TODAY, "medium")}.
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
              Registrar requerimiento
            </Button>
            <Button size="lg" variant="outline">
              <Plus aria-hidden data-icon="inline-start" />
              Agregar artículo
            </Button>
            <Button size="lg" variant="ghost">
              Ver movimientos
            </Button>
            <Button size="lg" variant="destructive">
              Dar de baja
            </Button>
            <Button size="lg" variant="link">
              Ver los 6 lotes por vencer
            </Button>
          </div>
        </Group>
        <Group label="Deshabilitado y con ícono">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" disabled>
              Surtir y enviar
            </Button>
            <Button size="lg" variant="outline" disabled>
              Enviar conteo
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

      <Section title="Etiquetas" note="No son estados: marcan un valor provisional o lo que quedó para la etapa 2. Sin color.">
        <div className="flex flex-wrap items-center gap-2">
          <ProvisionalBadge />
          <ProvisionalBadge label="Ejemplo: por confirmar" />
          <StageBadge />
        </div>
      </Section>

      <Section title="Captura" note="Folio del procedimiento, artículo, cantidad con − y +, y validación en línea.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="demo-procedimiento">Folio del procedimiento</Label>
            <Input
              id="demo-procedimiento"
              name="procedimiento"
              autoComplete="off"
              placeholder="HD-MAR-00121…"
              className="h-11 bg-card md:h-9"
              value={procedure}
              onChange={(event) => setProcedure(event.currentTarget.value)}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="demo-articulo">Artículo</Label>
            <Select
              value={ref}
              onValueChange={(next) => {
                setRef(next);
                setQty(1);
              }}
            >
              <SelectTrigger id="demo-articulo" className="h-11 w-full bg-card data-[size=default]:h-11 md:data-[size=default]:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option.ref} value={option.ref}>
                    {option.description}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Group label={remission ? "Renglón de una remisión" : "Renglón de una salida"}>
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-pretty">{item.description}</span>
              <p id={errorId} className={overLimit ? "text-label text-danger-foreground" : "text-label text-muted-foreground"}>
                {!hydrated ? "Consultando existencia…" : overLimit ? `Solo hay ${formatPieces(available)} en ${SITE.name}.` : `${item.ref} · disponible: ${formatPieces(available)}`}
              </p>
            </div>
            <QuantityInput label={`Cantidad de ${item.description}`} value={qty} onChange={setQty} min={1} invalid={overLimit} describedBy={errorId} />
          </div>
        </Group>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={registerIssue} disabled={!hydrated || overLimit}>
            {remission ? "Registrar remisión" : "Registrar salida"}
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

      <Section title="Tabla" note="Números a la derecha y la fila completa abre el detalle. En móvil es una lista.">
        {hydrated ? (
          <DataTable
            caption={`Lotes de ${TABLE_SITE.name} que caducan primero`}
            columns={lotColumns}
            data={lotRows}
            getRowId={(row) => `${row.ref}|${row.lot}`}
            onRowClick={setDetail}
            rowLabel={(row) => `Ver detalle del lote ${row.lot}`}
            renderMobileRow={(row) => {
              const x = expiryStatus(row);
              return (
                <span className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-foreground">{ITEM_BY_REF[row.ref].description}</span>
                    <span className="text-label text-muted-foreground">
                      Lote {row.lot} · {formatPieces(row.qty)}
                    </span>
                  </span>
                  <StatusBadge status={x.status} label={x.label} />
                </span>
              );
            }}
          />
        ) : (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Cargando lotes">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        )}
      </Section>

      <Section title="Indicadores" note="Sin tarjeta ni ícono de color: etiqueta, cifra y una nota, separados por líneas. Siempre en piezas.">
        {hydrated ? (
          <KpiRow className="border-t-0 pt-0">
            <KpiStat label="Piezas en la red" value={formatNumber(C.kpi.pieces)} note={`${SITES.length} sedes · ${countOf(ITEMS.length, "referencia", "referencias")}`} />
            <KpiStat label="Consumo 30 días" help="Piezas que salieron en remisiones y salidas por procedimiento en los últimos 30 días." value={formatNumber(C.kpi.used30)} note="piezas" />
            <KpiStat label="En tránsito" value={formatNumber(C.kpi.inTransit)} note="piezas que no suman a ninguna sede" />
            <KpiStat label="Por caducar" value={formatNumber(withinRanges)} note={`lotes · ${countOf(C.expiry.expired.length, "vencido", "vencidos")}`} />
          </KpiRow>
        ) : (
          <Skeleton className="h-24 w-full" />
        )}
      </Section>

      <Section title="Riel del proceso" note="El elemento distintivo. Nodo relleno: hay algo por hacer. Nodo hueco: al corriente.">
        <div id="riel" className="scroll-mt-6">
          {hydrated ? <ProcessRail label="Flujo de surtido de la red" steps={rail} /> : <Skeleton className="h-16 w-full" />}
        </div>
      </Section>

      <Section title="Estado vacío" note="Dice qué falta y qué tiene que pasar, con el siguiente paso a la mano.">
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={PackageSearch}
            title="No hay transferencias en camino"
            description="Cuando CEDIS surta tu requerimiento aparecerá aquí para que confirmes por lote lo que llegó."
            action={
              <Button size="lg" variant="outline">
                Registrar requerimiento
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
          <span className="text-lg font-semibold">Recibir transferencias</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Ayuda de esta pantalla" className="text-muted-foreground">
                <Info aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)]">
              <ul className="flex list-disc flex-col gap-1.5 pl-4 text-pretty">
                <li>Aquí confirmas por lote lo que llegó de CEDIS.</li>
                <li>Si llegó menos, baja la cantidad: queda una diferencia por aclarar.</li>
                <li>Al confirmar, la existencia de tu sede sube de inmediato.</li>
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
                <SheetTitle className="pr-8 text-lg font-semibold">{ITEM_BY_REF[detail.ref].description}</SheetTitle>
                <SheetDescription>
                  {detail.ref} · lote {detail.lot}
                </SheetDescription>
                <StatusBadge {...expiryStatus(detail)} className="mt-1.5" />
              </SheetHeader>
              <div className="flex flex-col gap-6 overflow-y-auto p-5">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                  <KpiStat label={`Piezas en ${TABLE_SITE.shortName}`} value={formatNumber(detail.qty)} />
                  <KpiStat label="Caducidad" value={formatDay(detail.expiry, "medium")} note={formatDaysLeft(detail.daysLeft)} />
                </dl>
                <div className="flex flex-col gap-2">
                  <h3 className="font-medium">Dónde está este lote</h3>
                  <ul className="divide-y rounded-lg border">
                    {detailSites.map((row) => (
                      <li key={row.site} className="flex items-center justify-between gap-3 px-3 py-2.5">
                        <span>{SITE_BY_KEY[row.site].name}</span>
                        <span>{formatPieces(row.qty)}</span>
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
