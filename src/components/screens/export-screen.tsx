"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { downloadText, downloadWorkbook } from "@/lib/download";
import { EXPORT_SHEETS, START, TODAY, WAREHOUSES, WAREHOUSE_BY_KEY, buildExport, countTxt, isoDate, type WarehouseKey } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { FilterInput, FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";

const HELP: HelpItem[] = [
  ["Cómo llega a ALPHA", "La app registra, exporta a Excel, una automatización traduce claves y valida, y ALPHA carga la información."],
  ["Excel de 14 hojas", "Movimientos, requisiciones, envíos, existencias por lote, sugeridos, órdenes, conteos, catálogos y un diccionario de campos."],
  ["Filtro de fechas", "Permite exportar solo un periodo o solo lo capturado, como haría una carga diaria."],
  ["TXT de conteo", "Archivo por almacén con clave y cantidad, pensado para la lectura de inventario físico de ALPHA."],
  ["Por confirmar", "Preguntas para Castelec antes de conectar, porque su formato de importación de inventario no es público."],
];

const STEPS: [title: string, text: string][] = [
  ["Registrar", "Cada almacén captura sus movimientos en la app."],
  ["Exportar", "Un Excel de 14 hojas, a mano o programado."],
  ["Traducir", "La automatización cambia las claves con clave_alpha y valida."],
  ["Cargar", "ALPHA recibe el archivo por su importador o por TXT."],
  ["Conciliar", "El TXT de conteo físico cierra el inventario."],
];

const QUESTIONS = [
  "¿ALPHA ERP acepta importar movimientos de inventario (entradas, envíos, entregas, ajustes) desde Excel, CSV o TXT? ¿Con qué formato?",
  "¿Los envíos del central a las unidades se registran en ALPHA como transferencias entre almacenes? ¿Maneja mercancía en tránsito?",
  "¿Las claves de insumos, almacenes, áreas y proveedores serán las mismas de ALPHA, o se mapean con clave_alpha?",
  "¿El cliente tiene ALPHA en su servidor, en línea o en la nube? Define si la automatización deja el archivo en una carpeta, lo manda por correo o escribe directo.",
];

const DAY_MS = 86_400_000;
const dayOf = (iso: string) => Math.round((Date.parse(iso + "T00:00:00Z") - START) / DAY_MS);
const WAREHOUSE_OPTIONS = WAREHOUSES.map((w) => ({ value: w.key, label: w.name }));

/** Exportar a ALPHA: Excel de 14 hojas, TXT de conteo y lo que falta confirmar con Castelec. */
export function ExportScreen() {
  const { S, C } = useSnapshot();
  const [from, setFrom] = useState(isoDate(0));
  const [to, setTo] = useState(isoDate(TODAY));
  const [onlyCaptured, setOnlyCaptured] = useState(false);
  const [warehouse, setWarehouse] = useState<WarehouseKey>("CEN");
  const [busy, setBusy] = useState(false);

  const fromDay = from ? Math.max(0, dayOf(from)) : 0;
  const toDay = to ? Math.min(TODAY, dayOf(to)) : TODAY;
  const movementCount = useMemo(
    () => S.movements.filter((m) => m.day >= fromDay && m.day <= toDay && (!onlyCaptured || m.captured)).length,
    [S, fromDay, toDay, onlyCaptured],
  );
  const txt = useMemo(() => countTxt(S, warehouse), [S, warehouse]);
  const txtLines = txt.split("\r\n").filter(Boolean);

  async function downloadExcel() {
    setBusy(true);
    try {
      const { sheets } = buildExport(S, C, { fromDay, toDay, capturedOnly: onlyCaptured });
      await downloadWorkbook(`almacenes_demo_${isoDate(TODAY)}.xlsx`, sheets);
      toast.success("Excel descargado", { description: `14 hojas · ${formatNumber(movementCount)} movimientos` });
    } catch {
      toast.error("No se pudo generar el Excel", { description: "Inténtalo otra vez." });
    } finally {
      setBusy(false);
    }
  }

  function downloadTxt() {
    downloadText(`conteo_fisico_${warehouse}_${isoDate(TODAY)}.txt`, txt);
    toast.success("TXT descargado", { description: `${WAREHOUSE_BY_KEY[warehouse].name} · ${txtLines.length} insumos` });
  }

  async function copyTxt() {
    try {
      await navigator.clipboard.writeText(txt);
      toast.success("TXT copiado al portapapeles");
    } catch {
      toast.error("No se pudo copiar", { description: "Usa Descargar TXT." });
    }
  }

  return (
    <>
      <PageHeader
        title="Exportar a ALPHA"
        help={HELP}
        description="Un Excel lleva los datos a la automatización que los carga en ALPHA ERP. El formato es neutro, con diccionario de campos."
        action={
          <Button size="lg" disabled={busy} onClick={downloadExcel}>
            {busy ? "Preparando…" : "Descargar Excel"}
          </Button>
        }
        actionNote={`14 hojas · ${formatNumber(movementCount)} movimientos`}
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="camino" className="flex flex-col gap-3">
          <h2 id="camino" className="text-lg font-semibold">
            Cómo llega la información a ALPHA
          </h2>
          <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map(([title, text], index) => (
              <li key={title} className="flex gap-3 lg:flex-col lg:gap-2">
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border bg-card text-label text-muted-foreground">
                  {index + 1}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{title}</span>
                  <span className="text-label text-pretty text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="excel" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="excel" className="text-lg font-semibold">
                Excel completo (.xlsx)
              </h2>
              <p className="text-label text-muted-foreground">Las fechas van como fechas reales de Excel. El filtro aplica a la hoja Movimientos.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FilterInput label="Movimientos desde" type="date" min={isoDate(0)} max={isoDate(TODAY)} value={from} onChange={setFrom} />
              <FilterInput label="Hasta" type="date" min={isoDate(0)} max={isoDate(TODAY)} value={to} onChange={setTo} />
              <Button
                variant={onlyCaptured ? "secondary" : "outline"}
                size="lg"
                aria-pressed={onlyCaptured}
                onClick={() => setOnlyCaptured(!onlyCaptured)}
                className="col-span-2 bg-card aria-pressed:bg-primary-soft aria-pressed:text-primary sm:col-span-1 dark:bg-card"
              >
                Solo capturados aquí
              </Button>
            </div>
            <ol aria-label="Hojas del Excel" className="divide-y overflow-hidden rounded-xl border bg-card">
              {EXPORT_SHEETS.map(([name, description], index) => (
                <li key={name} className="flex items-baseline gap-3 px-4 py-2">
                  <span aria-hidden className="w-5 shrink-0 text-right text-label text-muted-foreground">{index + 1}</span>
                  <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
                    <span className="font-medium">{name}</span>
                    <span className="text-label text-muted-foreground">{description}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <div className="flex min-w-0 flex-col gap-8">
            <section aria-labelledby="txt" className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-col gap-0.5">
                <h2 id="txt" className="text-lg font-semibold">
                  TXT de conteo físico
                </h2>
                <p className="text-label text-pretty text-muted-foreground">
                  ALPHA documenta la lectura de inventario físico por TXT. Formato provisional: clave y cantidad separadas por tabulador.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <FilterSelect label="Almacén" value={warehouse} onChange={setWarehouse} options={WAREHOUSE_OPTIONS} className="w-full sm:w-56" />
                <Button variant="secondary" size="lg" onClick={downloadTxt}>
                  Descargar TXT
                </Button>
                <Button variant="outline" size="lg" onClick={copyTxt} className="bg-card dark:bg-card">
                  Copiar
                </Button>
              </div>
              <pre
                tabIndex={0}
                aria-label={`Vista previa del TXT de ${WAREHOUSE_BY_KEY[warehouse].name}`}
                className="max-h-56 overflow-auto rounded-xl border bg-muted p-4 font-mono text-label outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {txtLines.slice(0, 12).join("\n")}
                {txtLines.length > 12 ? `\n… ${txtLines.length - 12} más` : ""}
              </pre>
            </section>

            <section aria-labelledby="castelec" className="flex min-w-0 flex-col gap-3">
              <h2 id="castelec" className="text-lg font-semibold">
                Por confirmar con Castelec antes de conectar
              </h2>
              <ol className="flex list-decimal flex-col gap-2.5 pl-5 text-pretty marker:text-muted-foreground">
                {QUESTIONS.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
