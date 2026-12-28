"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, FileText, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { ALPHA_SHEETS, buildAlphaExport, countTxt } from "@/lib/alpha-export";
import { useCatalog } from "@/lib/catalog-store";
import { SITES, SITE_BY_KEY, TODAY, isoDate, type SiteKey } from "@/lib/engine";
import { downloadText, downloadWorkbook } from "@/lib/download";
import { countOf, formatNumber } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { PERIOD_OPTIONS, type PeriodKey } from "@/lib/reports";
import { useSnapshot } from "@/lib/store";
import { CheckToggle } from "@/components/app/check-toggle";
import { FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Para qué", "ALPHA ERP no recibe datos directo de la app: una automatización carga estos archivos."],
  ["Excel", "Una hoja por tipo de documento. Catálogo, sedes y proveedores llevan una columna clave_alpha para que DIART ponga la clave equivalente."],
  ["TXT de conteo", "La existencia por lote de una sede, en texto con tabuladores."],
  ["Camino contrario", "Los requerimientos que nacen en ALPHA se registran en la app, a mano o desde un archivo del ERP."],
];
const SITE_CHOICES = SITES.map((s) => ({ value: s.key, label: s.name }));
const linkClass = "inline-flex min-h-11 items-center rounded-md font-medium underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-0";

/** Exportar a ALPHA: Excel neutro, TXT de conteo y el formato provisional de los requerimientos. */
export function ExportScreen({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const catalog = useCatalog();
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [capturedOnly, setCapturedOnly] = useState(false);
  const [site, setSite] = useState<SiteKey>("CED");
  const [busy, setBusy] = useState(false);

  const sheets = useMemo(() => buildAlphaExport(S, C, { period, capturedOnly }, (ref) => catalog.itemOf(ref).description), [S, C, period, capturedOnly, catalog]);
  const txt = useMemo(() => countTxt(C, site), [C, site]);
  const lines = txt.trimEnd().split("\r\n").filter(Boolean);

  const downloadExcel = async () => {
    setBusy(true);
    try {
      const name = `alpha-diart-${isoDate(TODAY)}.xlsx`;
      await downloadWorkbook(name, sheets);
      toast.success(`${name} descargado`, { description: `${countOf(sheets.length, "hoja", "hojas")} · ${formatNumber(sheets[0].rows.length - 1)} movimientos.` });
    } catch {
      toast.error("No se pudo generar el Excel. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Exportar a ALPHA" help={HELP} description="Los archivos que una automatización carga en ALPHA ERP, y el formato con que la app recibe los requerimientos del ERP." />

      <section aria-labelledby="excel" className="mb-6 flex flex-col gap-4 rounded-xl border bg-card p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="excel" className="flex items-center gap-2 text-lg font-semibold">
            <FileSpreadsheet aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.75} />
            Excel para ALPHA
          </h2>
          <ProvisionalBadge label="Formato por confirmar con Castelec" />
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <FilterSelect label="Periodo" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} className="w-full md:w-48" />
          <div className="flex items-center gap-1 md:pb-1">
            <CheckToggle label="Solo los movimientos capturados en la demo" checked={capturedOnly} onChange={setCapturedOnly} />
            <span aria-hidden>Solo los movimientos capturados en la demo</span>
          </div>
        </div>
        <ul aria-label="Hojas del Excel" className="divide-y overflow-hidden rounded-lg border">
          {sheets.map((sheet, index) => (
            <li key={sheet.name} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-medium">{sheet.name}</span>
                <span className="text-label text-pretty text-muted-foreground first-letter:uppercase">{ALPHA_SHEETS[index][1]}</span>
              </span>
              <span className="shrink-0 text-label text-muted-foreground">{countOf(sheet.rows.length - 1, "renglón", "renglones")}</span>
            </li>
          ))}
        </ul>
        <div>
          <Button size="lg" onClick={downloadExcel} disabled={busy}>
            {busy ? <LoaderCircle aria-hidden data-icon="inline-start" className="animate-spin motion-reduce:animate-none" /> : <Download aria-hidden data-icon="inline-start" />}
            Descargar Excel
          </Button>
        </div>
      </section>

      <section aria-labelledby="txt" className="mb-6 flex flex-col gap-4 rounded-xl border bg-card p-4 md:p-5">
        <div className="flex flex-col gap-1">
          <h2 id="txt" className="flex items-center gap-2 text-lg font-semibold">
            <FileText aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.75} />
            TXT de conteo
          </h2>
          <p className="text-label text-pretty text-muted-foreground">Una línea por lote con existencia: referencia, lote, caducidad y cantidad, separados por tabulador.</p>
        </div>
        <FilterSelect label="Sede" value={site} onChange={setSite} options={SITE_CHOICES} className="w-full md:w-60" />
        <pre aria-label="Primeras líneas del archivo" tabIndex={0} className="overflow-x-auto rounded-lg border bg-background p-3 text-label outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {lines.slice(0, 5).join("\n")}
          {lines.length > 5 ? `\n… ${formatNumber(lines.length - 5)} líneas más` : ""}
        </pre>
        <div>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              const name = `conteo-${SITE_BY_KEY[site].shortName.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}-${isoDate(TODAY)}.txt`;
              downloadText(name, txt);
              toast.success(`${name} descargado`, { description: `${countOf(lines.length, "lote", "lotes")} de ${SITE_BY_KEY[site].shortName}.` });
            }}
          >
            <Download aria-hidden data-icon="inline-start" />
            Descargar TXT
          </Button>
        </div>
      </section>

      <section aria-labelledby="requerimientos" className="flex flex-col gap-3 rounded-xl border bg-card p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="requerimientos" className="text-lg font-semibold">
            Requerimientos desde ALPHA
          </h2>
          <ProvisionalBadge label="Formato por confirmar" />
        </div>
        <p className="text-pretty">
          El requerimiento nace en ALPHA. La sede lo registra en «Requerimientos ERP» con su folio, a mano o cargando el archivo que exporte el ERP: una hoja con columnas de folio, referencia y cantidad. Falta que DIART y Castelec confirmen si ALPHA lo exporta y con qué formato.
        </p>
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <a href="/ejemplos/requerimiento-alpha-ejemplo.xlsx" download className={linkClass}>
            Descargar el archivo de ejemplo
          </a>
          <Link href={`/${role.key === "gerencia" ? "almacen-leon" : role.key}/requerimientos/`} className={linkClass}>
            Ver el registro en una sede (León)
          </Link>
        </p>
      </section>
    </>
  );
}
