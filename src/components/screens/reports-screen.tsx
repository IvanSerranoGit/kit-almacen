"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChartColumn, Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useCatalog } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { TODAY, isoDate } from "@/lib/engine";
import { dateOfDay, downloadWorkbook, type SheetCell } from "@/lib/download";
import { countOf, formatDay, formatMoney, formatNumber } from "@/lib/format";
import { screenHref, type Role } from "@/lib/navigation";
import { PERIOD_OPTIONS, REPORTS, buildReport, isReportKey, type PeriodKey, type ReportData, type ReportKey } from "@/lib/reports";
import { FAMILY_OPTIONS, SITE_OPTIONS, hasScreen, scopeName, seesNetwork, siteOf, type FamilyFilter, type SiteFilter } from "@/lib/scope";
import { useSnapshot } from "@/lib/store";
import { useQuery, withQuery } from "@/lib/use-query";
import { cn } from "@/lib/utils";
import { BarListChart } from "@/components/app/bar-list-chart";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar, FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { KpiRow, KpiStat } from "@/components/app/kpi-stat";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { ReportTable } from "@/components/app/report-table";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Seis reportes", "Existencias, caducidades, movimientos, traspasos, consumos y valor económico."],
  ["Filtros", "Sede y almacén, familia y periodo; en movimientos, también referencia o lote. Existencias, caducidades y valor son al corte de hoy: el periodo no aplica."],
  ["Excel", "Cada reporte se descarga con todas sus columnas y una hoja con los filtros usados."],
  ["Valor", "Solo el reporte de valor económico habla en pesos, con el método de valuación de Configuración."],
];
const VALUATION_LABEL = { average: "costo promedio", last: "último costo" } as const;
const kpiValue = (value: number, kind: "number" | "money") => (kind === "money" ? formatMoney(value) : formatNumber(value));

/** Hojas del Excel de un reporte: la tabla completa y los filtros con que se generó. */
function workbookOf(label: string, data: ReportData, filters: [string, string][]) {
  const rows: SheetCell[][] = [data.columns.map((c) => c.label), ...data.rows.map((row) => row.map((cell, i): SheetCell => (cell !== null && data.columns[i].kind === "date" ? dateOfDay(cell as number) : cell)))];
  return [
    { name: label, rows, widths: data.columns.map((c) => (c.key === "descripcion" ? 46 : c.kind === "text" ? 20 : 16)) },
    { name: "Filtros", rows: [["Reporte", label], ...filters, ["Renglones", data.rows.length]] as SheetCell[][], widths: [24, 44] },
  ];
}

/** Reportes: los seis de la etapa 1, con filtros, indicadores, gráfica, tabla y exportación a Excel. */
export function ReportsScreen({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const catalog = useCatalog();
  const config = useConfig((state) => state.config);
  const network = seesNetwork(role);
  const query = useQuery();
  const requested = query.get("reporte") ?? "";
  const key: ReportKey = isReportKey(requested) ? requested : "existencias";
  const report = REPORTS.find((r) => r.key === key)!;

  const [siteFilter, setSiteFilter] = useState<SiteFilter>("all");
  const [family, setFamily] = useState<FamilyFilter>("all");
  const [period, setPeriod] = useState<PeriodKey>("30");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const site = siteOf(role, siteFilter);

  const data = useMemo(
    () => buildReport(key, S, C, { site, family, period, query: search }, { describe: (ref) => catalog.itemOf(ref).description, familyOf: (ref) => catalog.itemOf(ref).family, ranges: config.expiryRanges }),
    [key, S, C, site, family, period, search, catalog, config],
  );
  const periodLabel = report.usesPeriod ? PERIOD_OPTIONS.find((p) => p.value === period)!.label : `Al corte del ${formatDay(TODAY, "medium")}`;

  const download = async () => {
    setBusy(true);
    try {
      const name = `reporte-${key}-${isoDate(TODAY)}.xlsx`;
      await downloadWorkbook(
        name,
        workbookOf(report.label, data, [
          ["Sede y almacén", scopeName(site)],
          ["Familia", FAMILY_OPTIONS.find((f) => f.value === family)!.label],
          ["Periodo", periodLabel],
          ...(key === "movimientos" && search.trim() ? ([["Referencia o lote", search.trim().toUpperCase()]] as [string, string][]) : []),
          ...(key === "valor" ? ([["Método de valuación", `${VALUATION_LABEL[config.valuation]} (por confirmar)`]] as [string, string][]) : []),
          ["Generado", `${formatDay(TODAY, "long")} · ${role.person}`],
          ["Nota", "Datos de ejemplo de la demo"],
        ]),
      );
      toast.success(`${name} descargado`, { description: `${countOf(data.rows.length, data.unit[0], data.unit[1])} con todas sus columnas.` });
    } catch {
      toast.error("No se pudo generar el Excel. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Reportes"
        help={HELP}
        description={`${report.summary} En ${scopeName(site)}.`}
        action={
          <Button size="lg" onClick={download} disabled={busy || !data.rows.length}>
            {busy ? <LoaderCircle aria-hidden data-icon="inline-start" className="animate-spin motion-reduce:animate-none" /> : <Download aria-hidden data-icon="inline-start" />}
            Exportar a Excel
          </Button>
        }
        actionNote={countOf(data.rows.length, data.unit[0], data.unit[1])}
      />

      <nav aria-label="Reportes" className="-mx-4 mb-5 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex w-max gap-1.5 md:w-auto md:flex-wrap">
          {REPORTS.map((r) => (
            <li key={r.key}>
              <Link
                href={withQuery(screenHref(role.key, "reportes"), { reporte: r.key })}
                aria-current={r.key === key ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-lg border px-3 font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-9",
                  r.key === key ? "border-primary bg-primary-soft text-primary" : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <FilterBar label="Filtros del reporte">
        {key === "movimientos" && <FilterInput label="Referencia o lote" type="search" placeholder="SLF-30-18 o un lote…" value={search} onChange={setSearch} wrapperClassName="col-span-2 md:w-56" className="h-11 md:h-9" />}
        {network && <FilterSelect label="Sede y almacén" value={siteFilter} onChange={setSiteFilter} options={SITE_OPTIONS} className="col-span-2 md:w-52" />}
        <FilterSelect label="Familia" value={family} onChange={setFamily} options={FAMILY_OPTIONS} className={report.usesPeriod ? "md:w-52" : "col-span-2 md:w-52"} />
        {report.usesPeriod && <FilterSelect label="Periodo" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} className="md:w-44" />}
      </FilterBar>

      <p aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-4 text-label text-muted-foreground">
        {countOf(data.rows.length, data.unit[0], data.unit[1])} · {periodLabel.toLowerCase()}
        {key === "valor" && (
          <>
            <ProvisionalBadge label={`Con ${VALUATION_LABEL[config.valuation]} · por confirmar`} />
            {hasScreen(role, "configuracion") && (
              <Link href={screenHref(role.key, "configuracion")} className="inline-flex min-h-11 items-center rounded-md font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring md:min-h-0">
                Cambiar método
              </Link>
            )}
          </>
        )}
        {key === "caducidades" && <ProvisionalBadge label="Rangos por confirmar" />}
        {key === "consumos" && <ProvisionalBadge label="Servicios por confirmar" />}
      </p>

      {data.rows.length ? (
        <>
          <KpiRow className="mb-6">
            {data.kpis.map((kpi) => (
              <KpiStat key={kpi.label} label={kpi.label} value={kpiValue(kpi.value, kpi.kind)} note={kpi.note} />
            ))}
          </KpiRow>
          {data.chart.rows.length > 1 && (
            <section aria-labelledby="grafica" className="mb-6 flex flex-col gap-3 rounded-xl border bg-card p-4 md:p-5">
              <h2 id="grafica" className="font-semibold">
                {data.chart.title}
              </h2>
              <BarListChart label={`${data.chart.title}: ${data.chart.rows.map((r) => `${r.name}, ${kpiValue(r.value, data.chart.kind)}`).join("; ")}`} measure={data.chart.measure} rows={data.chart.rows} format={(value) => kpiValue(value, data.chart.kind)} />
            </section>
          )}
          <ReportTable data={data} label={`Reporte de ${report.label.toLowerCase()}`} />
        </>
      ) : (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={ChartColumn}
            title="Sin datos con estos filtros"
            description="Prueba con otra sede, otra familia o un periodo más amplio."
            action={
              <Button
                size="lg"
                variant="outline"
                onClick={() => {
                  setSiteFilter("all");
                  setFamily("all");
                  setPeriod("all");
                  setSearch("");
                }}
              >
                Quitar filtros
              </Button>
            }
          />
        </div>
      )}
    </>
  );
}
