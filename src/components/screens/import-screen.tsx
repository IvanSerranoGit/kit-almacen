"use client";

import { useSnapshot } from "@/lib/store";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowLeft, Check, CircleCheck, Download, FileSpreadsheet, FileUp, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useCatalog, useCatalogStore, type ImportRecord } from "@/lib/catalog-store";
import { CEDIS, FAMILY_BY_KEY, SITES, SITE_BY_KEY, TODAY, WORK_DATE, type SiteKey } from "@/lib/engine";
import { countOf, currentMinute, formatDayTime, formatNumber, formatPieces } from "@/lib/format";
import { TARGET_LABEL, downloadReport, downloadTemplate } from "@/lib/import/files";
import { FIELDS, TARGET_FIELDS, guessMapping } from "@/lib/import/parse";
import type { ParsedSummary } from "@/lib/import/protocol";
import type { Cell, FieldKey, ImportResult, ImportTarget, Mapping, RowResult } from "@/lib/import/types";
import { useImportWorker } from "@/lib/import/use-import-worker";
import { screenHref, type Role } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const HELP: HelpItem[] = [
  ["Para qué sirve", "Carga el catálogo de artículos o las existencias iniciales de una sede desde un Excel, aunque venga desordenado."],
  ["Archivo desordenado", "Tolera encabezados que no están en la fila 1, filas vacías, celdas combinadas, fechas escritas como texto y números con comas."],
  ["Errores", "Los renglones con error se quedan fuera y salen en el reporte con su motivo. Lo demás se carga."],
  ["Existencias", "Una carga de existencias queda en revisión: no cambia el inventario hasta que Gerencia la autoriza."],
];

const STEPS = ["Archivo", "Columnas", "Limpieza", "Vista previa", "Confirmar"];
const EXAMPLE: Record<ImportTarget, { file: string; label: string }> = {
  stock: { file: "inventario-corto-cedis-ejemplo.xlsx", label: "Usar el inventario corto de ejemplo" },
  catalog: { file: "catalogo-10000-referencias.xlsx", label: "Probar con 10,000 referencias" },
};
const TARGET_NOTE: Record<ImportTarget, string> = {
  stock: "Lotes con caducidad y cantidad de una sede. Si trae referencias nuevas con descripción y familia, se dan de alta.",
  catalog: "Referencia, descripción, familia, unidad, costo y proveedor. Las referencias que ya existen se actualizan.",
};
const labelClass = "text-label font-normal text-muted-foreground";
const fieldClass = "h-11 bg-card text-base md:h-9 md:text-sm dark:bg-card";
const triggerClass = "h-11 w-full bg-card data-[size=default]:h-11 md:data-[size=default]:h-9 dark:bg-card";
const columnName = (index: number): string => (index >= 26 ? columnName(Math.floor(index / 26) - 1) : "") + String.fromCharCode(65 + (index % 26));
const show = (cell: Cell | undefined): string => (cell == null ? "" : String(cell).trim());

/** Pasos del asistente: en celular solo el paso actual. */
function Steps({ step }: { step: number }) {
  return (
    <>
      <p className="font-medium md:hidden">
        Paso {step + 1} de {STEPS.length} · {STEPS[step]}
      </p>
      <ol aria-label="Pasos de la importación" className="hidden items-center gap-2 md:flex">
        {STEPS.map((label, index) => (
          <li key={label} aria-current={index === step ? "step" : undefined} className="flex items-center gap-2">
            {index > 0 && <span aria-hidden className={cn("h-px w-6 lg:w-10", index <= step ? "bg-primary" : "bg-border")} />}
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-badge font-medium",
                index < step ? "border-primary bg-primary text-primary-foreground" : index === step ? "border-primary text-primary" : "text-muted-foreground",
              )}
            >
              {index < step ? <Check aria-hidden className="size-3.5" /> : index + 1}
            </span>
            <span className={cn(index === step ? "font-medium" : "text-muted-foreground")}>
              {label}
              {index < step && <span className="sr-only"> (listo)</span>}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

function Field({ label, note, children }: { label: React.ReactNode; note?: React.ReactNode; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className={labelClass}>
        {label}
      </Label>
      {children(id)}
      {note && <p className="truncate text-label text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Renglones del archivo con su resultado. Virtualizada: 10,000 renglones no pesan. */
function PreviewRows({ rows, catalogFamily }: { rows: RowResult[]; catalogFamily: boolean }) {
  const parent = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/incompatible-library -- la virtualización maneja su propia memoria
  const virtualizer = useVirtualizer({ count: rows.length, getScrollElement: () => parent.current, estimateSize: () => 64, overscan: 12 });
  return (
    <div ref={parent} role="list" aria-label="Renglones del archivo" tabIndex={0} className="h-[26rem] overflow-y-auto rounded-xl border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((virtual) => {
          const row = rows[virtual.index];
          const detail = row.lot
            ? `Lote ${row.lot.lot} · caduca ${row.lot.expiry.split("-").reverse().join("/")} · ${formatPieces(row.lot.qty)}`
            : row.item && catalogFamily
              ? `${FAMILY_BY_KEY[row.item.family].name} · ${row.item.unit}`
              : null;
          return (
            <div
              key={virtual.key}
              role="listitem"
              data-index={virtual.index}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 border-b px-4 py-2.5 md:grid-cols-[3.5rem_minmax(0,1fr)_auto]"
              style={{ transform: `translateY(${virtual.start}px)` }}
            >
              <span className="text-label text-muted-foreground md:pt-0.5">Fila {row.line}</span>
              <StatusBadge
                className="md:order-last"
                status={row.status === "rejected" ? "rechazado" : row.status === "update" ? "autorizado" : "aprobado"}
                label={row.status === "rejected" ? "Con error" : row.status === "update" ? "Se actualiza" : row.item && row.lot ? "Alta y carga" : "Válido"}
              />
              <span className="col-span-2 flex min-w-0 flex-col gap-0.5 md:col-span-1">
                <span className="text-pretty">
                  <span className="font-medium">{row.ref || "Sin referencia"}</span>
                  {row.description && <span className="text-muted-foreground"> · {row.description}</span>}
                </span>
                {row.status === "rejected" ? <span className="text-label text-pretty text-danger-foreground">{row.errors.join(" · ")}</span> : detail && <span className="text-label text-muted-foreground">{detail}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function History({ imports }: { imports: ImportRecord[] }) {
  const { S } = useSnapshot();
  const decided = Object.fromEntries(S.initialLoads.map((l) => [l.folio, l.status]));
  if (!imports.length) return null;
  return (
    <section aria-labelledby="cargas" className="flex flex-col gap-3">
      <h2 id="cargas" className="text-lg font-semibold">
        Cargas anteriores
      </h2>
      <ul aria-label="Cargas anteriores" className="divide-y overflow-hidden rounded-xl border bg-card">
        {imports.map((record) => (
          <li key={record.folio} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium">
                {record.folio} · {TARGET_LABEL[record.target]}
                {record.site ? ` de ${SITE_BY_KEY[record.site].shortName}` : ""}
              </span>
              <span className="text-label text-pretty text-muted-foreground">
                {formatDayTime(record.day, record.minute)} · {record.user} · {record.file} · {formatNumber(record.inserted)} insertados, {formatNumber(record.updated)} actualizados y {formatNumber(record.rejected)} rechazados
              </span>
            </span>
            {record.load && <StatusBadge status={decided[record.folio] === "authorized" ? "aprobado" : decided[record.folio] === "rejected" ? "rechazado" : "en-revision"} label={decided[record.folio] === "authorized" ? "Autorizada" : decided[record.folio] === "rejected" ? "Rechazada" : undefined} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

type Filter = "all" | "rejected" | "valid";

/** Asistente de importación desde Excel, en 5 pasos. */
export function ImportScreen({ role }: { role: Role }) {
  const catalog = useCatalog();
  const saveItems = useCatalogStore((state) => state.saveItems);
  const addImport = useCatalogStore((state) => state.addImport);
  const imports = useCatalogStore((state) => state.imports);
  const worker = useImportWorker();
  const fileInput = useRef<HTMLInputElement>(null);
  const targetName = useId();

  const [step, setStep] = useState(0);
  const [target, setTarget] = useState<ImportTarget>("stock");
  const [site, setSite] = useState<SiteKey>(role.site ?? CEDIS);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParsedSummary | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState<Mapping>({});
  const [result, setResult] = useState<ImportResult | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [countDate, setCountDate] = useState(WORK_DATE);
  const [responsible, setResponsible] = useState(role.person);
  const [method, setMethod] = useState("");
  const [done, setDone] = useState<ImportRecord | null>(null);

  // Cada paso empieza arriba: en celular el anterior pudo quedar a media página.
  const top = useRef<HTMLDivElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    top.current?.scrollIntoView({ block: "start" });
  }, [step, done]);

  const fields = TARGET_FIELDS[target];
  const sample = parsed?.preview.slice(headerRow + 1).find((row) => row.some((c) => show(c))) ?? [];
  const columns = useMemo(() => (parsed?.preview[headerRow] ?? []).map((header, index) => ({ index, label: show(header) })).filter((c) => c.label), [parsed, headerRow]);
  const missing = fields.filter((f) => f.required && mapping[f.key] === undefined);
  const shown = useMemo(() => (result ? (filter === "all" ? result.rows : result.rows.filter((r) => (r.status === "rejected") === (filter === "rejected"))) : []), [result, filter]);
  const valid = result ? result.inserted + result.updated : 0;
  const siteName = SITE_BY_KEY[site].name;

  async function loadFile(name: string, data: ArrayBuffer) {
    setError(null);
    setBusy("Leyendo el archivo…");
    try {
      const summary = await worker.parse(data);
      if (!summary.totalRows) throw new Error("El archivo no tiene datos en su primera hoja.");
      setFileName(name);
      setParsed(summary);
      setHeaderRow(summary.headerRow);
      setMapping(guessMapping(summary.preview[summary.headerRow] ?? [], target));
      setResult(null);
      setStep(1);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? `No se pudo leer el archivo. ${cause.message}` : "No se pudo leer el archivo. Revisa que sea un Excel (.xlsx o .xls) o un CSV.");
    } finally {
      setBusy(null);
    }
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) return setError("Ese archivo no es de Excel. Sube un .xlsx, .xls o .csv.");
    await loadFile(file.name, await file.arrayBuffer());
  }

  async function loadExample() {
    setError(null);
    setBusy("Descargando el archivo de ejemplo…");
    try {
      const response = await fetch(`/ejemplos/${EXAMPLE[target].file}`);
      if (!response.ok) throw new Error();
      await loadFile(EXAMPLE[target].file, await response.arrayBuffer());
    } catch {
      setBusy(null);
      setError("No se pudo descargar el archivo de ejemplo. Revisa tu conexión e inténtalo de nuevo.");
    }
  }

  async function validate() {
    setBusy("Limpiando y validando los renglones…");
    setError(null);
    try {
      setResult(await worker.validate({ headerRow, mapping, target, catalog: catalog.items, today: WORK_DATE }));
      setFilter("all");
      setStep(2);
    } catch {
      setError("No se pudo validar el archivo. Vuelve a subirlo.");
    } finally {
      setBusy(null);
    }
  }

  function confirm() {
    if (!result) return;
    const items = result.rows.flatMap((r) => (r.status !== "rejected" && r.item ? [r.item] : []));
    saveItems(items);
    const record: Omit<ImportRecord, "folio"> = {
      target,
      site: target === "stock" ? site : undefined,
      file: fileName,
      day: TODAY,
      minute: currentMinute(),
      user: role.person,
      inserted: result.inserted,
      updated: result.updated,
      rejected: result.rejected,
      newItems: result.newItems,
      pieces: result.pieces,
      load: target === "stock" ? { countDate, responsible: responsible.trim(), method: method.trim(), status: "review", lots: result.rows.flatMap((r) => (r.lot ? [r.lot] : [])) } : undefined,
    };
    const folio = addImport(record);
    setDone({ ...record, folio });
    toast.success(`Carga ${folio} registrada`, { description: target === "stock" ? `${formatPieces(result.pieces)} en revisión para ${siteName}` : `${formatNumber(result.inserted)} altas y ${formatNumber(result.updated)} actualizaciones` });
  }

  function restart() {
    setStep(0);
    setParsed(null);
    setResult(null);
    setDone(null);
    setFileName("");
    setMethod("");
    setError(null);
  }

  const back = (
    <Button size="lg" variant="ghost" onClick={() => setStep(step - 1)} disabled={!!busy}>
      <ArrowLeft aria-hidden data-icon="inline-start" />
      Atrás
    </Button>
  );
  const status = (
    <p aria-live="polite" className="flex min-h-6 items-center gap-2 text-label text-muted-foreground">
      {busy && (
        <>
          <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
          {busy}
        </>
      )}
    </p>
  );

  if (done && result)
    return (
      <>
        <PageHeader title="Importar desde Excel" help={HELP} description={`Carga ${done.folio} registrada`} />
        <div className="flex flex-col gap-8">
          <section aria-labelledby="hecha" className="flex flex-col gap-5 rounded-xl border bg-card p-5 md:p-6">
            <div className="flex items-start gap-3">
              <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-success" strokeWidth={1.5} />
              <div className="flex flex-col gap-1">
                <h2 id="hecha" className="text-lg font-semibold">
                  Carga {done.folio} registrada
                </h2>
                <p className="text-pretty text-muted-foreground">
                  {done.target === "stock"
                    ? `${countOf(done.inserted, "lote", "lotes")} (${formatPieces(done.pieces)}) de ${siteName} quedaron en revisión. No cambian las existencias hasta que Gerencia autorice la carga.`
                    : `El catálogo ya tiene ${formatNumber(catalog.items.length)} referencias.`}
                </p>
              </div>
            </div>
            <dl className="grid gap-x-6 gap-y-3 border-y py-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Fecha", formatDayTime(done.day, done.minute)],
                ["Responsable", done.user],
                ["Archivo fuente", done.file],
                ["Resultado", `${formatNumber(done.inserted)} insertados · ${formatNumber(done.updated)} actualizados · ${formatNumber(done.rejected)} rechazados`],
                ...(done.load
                  ? [
                      ["Fecha de conteo", done.load.countDate.split("-").reverse().join("/")],
                      ["Responsable del conteo", done.load.responsible],
                      ["Método de conciliación", done.load.method],
                      ["Artículos dados de alta", formatNumber(done.newItems)],
                    ]
                  : []),
              ].map(([term, value]) => (
                <div key={term} className="flex min-w-0 flex-col gap-0.5">
                  <dt className={labelClass}>{term}</dt>
                  <dd className="text-pretty break-words">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button
                size="lg"
                onClick={() =>
                  void downloadReport({ folio: done.folio, target: done.target, file: done.file, when: formatDayTime(done.day, done.minute), user: done.user, site: done.site ? SITE_BY_KEY[done.site].name : undefined }, result)
                }
              >
                <Download aria-hidden data-icon="inline-start" />
                Descargar reporte
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href={screenHref(role.key, "catalogo")}>Ver catálogo</Link>
              </Button>
              <Button size="lg" variant="ghost" onClick={restart}>
                Cargar otro archivo
              </Button>
            </div>
          </section>
          <History imports={imports} />
        </div>
      </>
    );

  return (
    <>
      <PageHeader title="Importar desde Excel" help={HELP} description="Carga el catálogo o las existencias iniciales desde un Excel, aunque venga desordenado." />

      <div className="flex flex-col gap-8">
        <div ref={top} className="flex scroll-mt-20 flex-col gap-6">
          <Steps step={step} />

          {step === 0 && (
            <div className="flex flex-col gap-6">
              <fieldset className="flex flex-col gap-3">
                <legend className="pb-3 text-lg font-semibold">Qué vas a cargar</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["stock", "catalog"] as ImportTarget[]).map((key) => (
                    <label
                      key={key}
                      className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/60 has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring"
                    >
                      <input type="radio" name={targetName} value={key} checked={target === key} onChange={() => setTarget(key)} className="peer sr-only" />
                      <span aria-hidden className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border border-input bg-background peer-checked:border-primary peer-checked:[&>span]:bg-primary">
                        <span className="size-2 rounded-full" />
                      </span>
                      <span className="flex flex-col gap-0.5">
                        <span className="font-medium">{TARGET_LABEL[key]}</span>
                        <span className="text-label text-pretty text-muted-foreground">{TARGET_NOTE[key]}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {target === "stock" && (
                <div className="max-w-sm">
                  {role.site ? (
                    <p className="text-pretty">
                      Sede de las existencias: <span className="font-medium">{siteName}</span>
                    </p>
                  ) : (
                    <Field label="Sede de las existencias">
                      {(id) => (
                        <Select value={site} onValueChange={(v) => setSite(v as SiteKey)}>
                          <SelectTrigger id={id} className={triggerClass}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SITES.map((s) => (
                              <SelectItem key={s.key} value={s.key} className="min-h-11 md:min-h-8">
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </Field>
                  )}
                </div>
              )}

              <section aria-labelledby="archivo" className="flex flex-col gap-3">
                <h2 id="archivo" className="text-lg font-semibold">
                  Archivo
                </h2>
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    void pickFile(event.dataTransfer.files[0]);
                  }}
                  className={cn("flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-9 text-center transition-colors", dragging && "border-primary bg-accent")}
                >
                  <FileSpreadsheet aria-hidden className="size-6 text-muted-foreground" strokeWidth={1.5} />
                  <div className="flex max-w-md flex-col gap-1">
                    <p className="font-medium">Sube el Excel como lo tengas</p>
                    <p className="text-pretty text-muted-foreground">Arrástralo aquí o elígelo. Acepta .xlsx, .xls y .csv. El archivo no sale de este navegador.</p>
                  </div>
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    aria-label="Archivo de Excel"
                    className="sr-only"
                    tabIndex={-1}
                    onChange={(event) => {
                      void pickFile(event.currentTarget.files?.[0]);
                      event.currentTarget.value = "";
                    }}
                  />
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button size="lg" disabled={!!busy} onClick={() => fileInput.current?.click()}>
                      <FileUp aria-hidden data-icon="inline-start" />
                      Elegir archivo
                    </Button>
                    <Button size="lg" variant="outline" disabled={!!busy} onClick={() => void loadExample()}>
                      {EXAMPLE[target].label}
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Button variant="ghost" size="lg" onClick={() => void downloadTemplate(target)}>
                    <Download aria-hidden data-icon="inline-start" />
                    Descargar la plantilla oficial
                  </Button>
                  {status}
                </div>
                {error && (
                  <p role="alert" className="text-danger-foreground">
                    {error}
                  </p>
                )}
              </section>
            </div>
          )}

          {step === 1 && parsed && (
            <section aria-labelledby="columnas" className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h2 id="columnas" className="text-lg font-semibold">
                  Encabezados en la fila {headerRow + 1}
                </h2>
                <p className="text-pretty text-muted-foreground">
                  {fileName} · hoja «{parsed.sheetName}» · {formatNumber(parsed.totalRows)} filas. Las columnas se reconocieron por su encabezado; corrige las que no correspondan.
                </p>
              </div>
              <div className="max-w-xs">
                <Field label="Fila de encabezados">
                  {(id) => (
                    <Select
                      value={String(headerRow)}
                      onValueChange={(v) => {
                        setHeaderRow(Number(v));
                        setMapping(guessMapping(parsed.preview[Number(v)] ?? [], target));
                      }}
                    >
                      <SelectTrigger id={id} className={triggerClass}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {parsed.preview.slice(0, 20).map((row, index) => (
                          <SelectItem key={index} value={String(index)} className="min-h-11 md:min-h-8">
                            <span className="max-w-64 truncate">
                              Fila {index + 1}
                              {row.some((c) => show(c)) ? ` · ${row.map(show).filter(Boolean).slice(0, 3).join(", ")}` : " · vacía"}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
              </div>
              <div className="grid gap-x-4 gap-y-4 rounded-xl border bg-card p-4 sm:grid-cols-2 md:p-5 lg:grid-cols-3">
                {fields.map(({ key, required }) => {
                  const column = mapping[key];
                  return (
                    <Field
                      key={key}
                      label={
                        <>
                          {FIELDS[key].label}
                          {required ? " (obligatorio)" : target === "stock" && (key === "description" || key === "family") ? " (para referencias nuevas)" : ""}
                        </>
                      }
                      note={column === undefined ? (required ? "Falta elegir la columna" : "No se cargará") : show(sample[column]) ? `Ejemplo: ${show(sample[column])}` : "Sin dato en el primer renglón"}
                    >
                      {(id) => (
                        <Select value={column === undefined ? "none" : String(column)} onValueChange={(v) => setMapping({ ...mapping, [key as FieldKey]: v === "none" ? undefined : Number(v) })}>
                          <SelectTrigger id={id} aria-invalid={required && column === undefined ? true : undefined} className={triggerClass}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none" className="min-h-11 md:min-h-8">
                              No viene en el archivo
                            </SelectItem>
                            {columns.map((c) => (
                              <SelectItem key={c.index} value={String(c.index)} className="min-h-11 md:min-h-8">
                                {columnName(c.index)} · {c.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </Field>
                  );
                })}
              </div>
              {missing.length > 0 && (
                <p role="alert" className="text-danger-foreground">
                  Falta elegir la columna de {missing.map((f) => FIELDS[f.key].label.toLowerCase()).join(", ")}.
                </p>
              )}
              {error && (
                <p role="alert" className="text-danger-foreground">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {back}
                <Button size="lg" disabled={missing.length > 0 || !!busy} onClick={() => void validate()}>
                  Limpiar y validar
                </Button>
                {status}
              </div>
            </section>
          )}

          {step === 2 && result && (
            <section aria-labelledby="limpieza" className="flex flex-col gap-5">
              <h2 id="limpieza" className="text-lg font-semibold">
                {result.rejected ? `${countOf(valid, "renglón válido", "renglones válidos")} y ${formatNumber(result.rejected)} con error` : `Los ${formatNumber(valid)} renglones son válidos`}
              </h2>
              <KpiRow>
                <KpiStat label="Renglones leídos" value={formatNumber(result.rows.length)} note={`de ${formatNumber(parsed?.totalRows ?? 0)} filas del archivo`} />
                <KpiStat label="Válidos" value={formatNumber(valid)} note={target === "stock" ? formatPieces(result.pieces) : `${formatNumber(result.inserted)} altas · ${formatNumber(result.updated)} actualizaciones`} />
                <KpiStat label="Con error" value={formatNumber(result.rejected)} note="se quedan fuera de la carga" />
                <KpiStat label={target === "stock" ? "Artículos nuevos" : "Catálogo resultante"} value={formatNumber(target === "stock" ? result.newItems : catalog.items.length + result.inserted)} note={target === "stock" ? "se dan de alta con la carga" : "referencias"} />
              </KpiRow>
              <div className="flex flex-col gap-2">
                <h3 className="font-medium">Lo que se corrigió solo</h3>
                {(() => {
                  const c = result.cleaning;
                  const fixes = [
                    headerRow > 0 && `Los encabezados estaban en la fila ${headerRow + 1}, no en la primera`,
                    c.blankRows > 0 && `${countOf(c.blankRows, "fila vacía ignorada", "filas vacías ignoradas")}`,
                    c.mergedCells > 0 && `${countOf(c.mergedCells, "celda combinada rellenada", "celdas combinadas rellenadas")} con el valor de la primera`,
                    c.textDates > 0 && `${countOf(c.textDates, "fecha escrita como texto convertida", "fechas escritas como texto convertidas")}`,
                    c.cleanedNumbers > 0 && `${countOf(c.cleanedNumbers, "número limpiado", "números limpiados")} de comas, espacios o signo de pesos`,
                    c.trimmed > 0 && `${countOf(c.trimmed, "texto", "textos")} con espacios sobrantes`,
                  ].filter(Boolean);
                  return fixes.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {fixes.map((fix) => (
                        <li key={String(fix)} className="flex items-start gap-2">
                          <Check aria-hidden className="mt-1 size-4 shrink-0 text-success" />
                          <span className="text-pretty">{fix}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">El archivo venía limpio: no hubo nada que corregir.</p>
                  );
                })()}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {back}
                <Button size="lg" onClick={() => setStep(3)}>
                  Ver los renglones
                </Button>
              </div>
            </section>
          )}

          {step === 3 && result && (
            <section aria-labelledby="vista" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id="vista" className="text-lg font-semibold">
                  Vista previa
                </h2>
                <div role="group" aria-label="Filtrar renglones" className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["all", "Todos", result.rows.length],
                      ["rejected", "Con error", result.rejected],
                      ["valid", "Válidos", valid],
                    ] as [Filter, string, number][]
                  ).map(([key, label, count]) => (
                    <Button key={key} size="lg" variant={filter === key ? "secondary" : "ghost"} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                      {label} <span className="text-muted-foreground">{formatNumber(count)}</span>
                    </Button>
                  ))}
                </div>
              </div>
              {shown.length ? (
                <PreviewRows key={filter} rows={shown} catalogFamily={target === "catalog"} />
              ) : (
                <div className="rounded-xl border bg-card">
                  <EmptyState icon={CircleCheck} title={filter === "rejected" ? "Ningún renglón con error" : "Ningún renglón válido"} description={filter === "rejected" ? "Todo el archivo se puede cargar." : "Corrige el archivo o el mapeo de columnas y vuelve a validar."} />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {back}
                <Button size="lg" disabled={valid === 0} onClick={() => setStep(4)}>
                  Continuar
                </Button>
              </div>
            </section>
          )}

          {step === 4 && result && (
            <section aria-labelledby="confirmar" className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h2 id="confirmar" className="text-lg font-semibold">
                  {target === "stock" ? `${countOf(result.inserted, "lote", "lotes")} y ${formatPieces(result.pieces)} para ${siteName}` : `${formatNumber(result.inserted)} altas y ${formatNumber(result.updated)} actualizaciones al catálogo`}
                </h2>
                <p className="text-pretty text-muted-foreground">
                  {result.newItems > 0 && `Se ${result.newItems === 1 ? "da de alta 1 artículo nuevo" : `dan de alta ${formatNumber(result.newItems)} artículos nuevos`}. `}
                  {result.rejected > 0 ? `${countOf(result.rejected, "renglón con error se queda", "renglones con error se quedan")} fuera y ${result.rejected === 1 ? "sale" : "salen"} en el reporte.` : "Ningún renglón se queda fuera."}
                </p>
              </div>
              {target === "stock" && (
                <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 md:p-5">
                  <div className="flex flex-col gap-1">
                    <h3 className="font-medium">Datos de la existencia inicial</h3>
                    <p className="text-label text-pretty text-muted-foreground">DIART pide los cuatro para que una existencia inicial sea válida. La carga queda en revisión hasta que Gerencia la autorice.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Archivo fuente">{(id) => <Input id={id} readOnly value={fileName} className={fieldClass} />}</Field>
                    <Field label="Fecha de conteo">{(id) => <Input id={id} type="date" required max={WORK_DATE} value={countDate} onChange={(event) => setCountDate(event.currentTarget.value)} className={fieldClass} />}</Field>
                    <Field label="Responsable del conteo">{(id) => <Input id={id} required autoComplete="off" value={responsible} onChange={(event) => setResponsible(event.currentTarget.value)} className={fieldClass} />}</Field>
                    <Field
                      label={
                        <span className="flex flex-wrap items-center gap-2">
                          Método de conciliación <ProvisionalBadge label="Opciones por confirmar" />
                        </span>
                      }
                    >
                      {(id) => <Input id={id} required autoComplete="off" placeholder="Cómo se concilió el conteo…" value={method} onChange={(event) => setMethod(event.currentTarget.value)} className={fieldClass} />}
                    </Field>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {back}
                <Button size="lg" disabled={valid === 0 || (target === "stock" && (!countDate || !responsible.trim() || !method.trim()))} onClick={confirm}>
                  Confirmar la carga
                </Button>
                {target === "stock" && !method.trim() && <p className="text-label text-muted-foreground">Falta el método de conciliación.</p>}
              </div>
            </section>
          )}
        </div>

        {step === 0 && <History imports={imports} />}
      </div>
    </>
  );
}
