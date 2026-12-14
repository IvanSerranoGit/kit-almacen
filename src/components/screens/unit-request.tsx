"use client";

import { useId, useMemo, useState } from "react";
import { CircleCheck, ListX, RotateCcw } from "lucide-react";
import { capture } from "@/lib/capture";
import { useDrafts } from "@/lib/drafts";
import { WAREHOUSE_BY_KEY, pad, stockKey, type Requisition } from "@/lib/engine";
import { countOf, formatDayTime, formatDecimal, formatNumber, formatPercent } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import type { HelpItem } from "@/components/app/help-hint";
import { LineItemsEditor, type LineColumn } from "@/components/app/line-items-editor";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge, stockStatusKey, type StatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const HELP: HelpItem[] = [
  ["Requisición", "Documento RQ que llega al Almacén Central. Ya trae los insumos que bajaron de su punto de reorden."],
  ["Sugerido", "Lo que falta para cubrir 12 días de consumo, descontando la existencia y lo que ya viene en camino."],
  ["Pedir", "La cantidad que se manda. Puedes cambiarla, quitar renglones o agregar insumos."],
  ["Mis requisiciones", "Cada pedido con su porcentaje surtido y si ya se recibió. Toca uno para ver su detalle."],
];

interface HistoryRow {
  requisition: Requisition;
  /** Fracción surtida; indefinida mientras está pendiente. */
  supplied?: number;
  status: StatusKey;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const columns = createColumns<HistoryRow>();
const historyColumns = columns.columns([
  columns.accessor((row) => row.requisition.folio, {
    id: "folio",
    header: "Folio",
    enableSorting: false,
    cell: (cell) => (
      <span>
        {cell.getValue()}
        {cell.row.original.requisition.captured && <span className="text-xs text-muted-foreground"> · capturada</span>}
      </span>
    ),
  }),
  columns.accessor((row) => row.requisition.day * 1440 + row.requisition.minute, {
    id: "day",
    header: "Pedida",
    enableSorting: false,
    cell: (cell) => capitalize(formatDayTime(cell.row.original.requisition.day, cell.row.original.requisition.minute)),
  }),
  columns.accessor((row) => row.requisition.lines.length, {
    id: "lines",
    header: "Insumos",
    enableSorting: false,
    meta: { align: "right" },
    cell: (cell) => formatNumber(cell.getValue()),
  }),
  columns.accessor("supplied", {
    header: "Surtido",
    enableSorting: false,
    meta: { align: "right" },
    cell: (cell) => (cell.getValue() == null ? "—" : formatPercent(cell.getValue()!)),
  }),
  columns.accessor((row) => row.requisition.shipment ?? "—", {
    id: "shipment",
    header: "Envío",
    enableSorting: false,
    meta: { wideOnly: true },
  }),
  columns.accessor("status", {
    header: "Estado",
    enableSorting: false,
    cell: (cell) => <StatusBadge status={cell.getValue()} />,
  }),
]);

/** Pedir al central: requisición sugerida y editable, más el historial de la unidad. */
export function UnitRequest({ role }: { role: Role }) {
  const { S, C } = useSnapshot();
  const key = role.warehouse!;
  const unit = WAREHOUSE_BY_KEY[key];
  const noteId = useId();
  const openDocument = useUi((state) => state.openDocument);
  const draft = useDrafts((state) => state.requests[key]);
  const setRequest = useDrafts((state) => state.setRequest);
  const [note, setNote] = useState("");

  const suggestions = useMemo(() => C.requestSuggestions[key] ?? [], [C, key]);
  const suggested = useMemo(() => suggestions.map((s) => ({ sku: s.sku, qty: s.qty })), [suggestions]);
  const lines = draft ?? suggested;
  const toSend = lines.filter((line) => line.qty > 0);
  const nextFolio = `RQ-${key}-${pad(S.requisitions.filter((r) => r.warehouse === key).length + 1, 4)}`;
  const stock = (sku: string) => C.stock[stockKey(key, sku)];

  const history = useMemo<HistoryRow[]>(
    () =>
      S.requisitions
        .filter((r) => r.warehouse === key)
        .slice(-10)
        .reverse()
        .map((r) => {
          const asked = r.lines.reduce((t, l) => t + l.qty, 0);
          const supplied = r.lines.reduce((t, l) => t + Math.min(l.supplied, l.qty), 0);
          const shipment = S.shipments.find((e) => e.folio === r.shipment);
          return {
            requisition: r,
            supplied: r.status === "P" ? undefined : asked ? supplied / asked : 0,
            status: !shipment ? "pendiente" : shipment.status === "R" ? "recibido" : "en-transito",
          };
        }),
    [S, key],
  );

  const lineColumns: LineColumn[] = [
    { key: "stock", header: "Existencia", render: (sku) => formatNumber(stock(sku).usable) },
    { key: "pending", header: "En camino", render: (sku) => formatNumber(stock(sku).pending) },
    { key: "use", header: "Consumo por día", render: (sku) => formatDecimal(stock(sku).dailyUse) },
    { key: "suggested", header: "Sugerido", render: (sku) => { const s = suggestions.find((x) => x.sku === sku); return s ? formatNumber(s.qty) : "—"; } },
  ];

  function send() {
    if (!toSend.length) return;
    const ok = capture([{ kind: "REQ", warehouse: key, lines: toSend, user: unit.manager, note: note.trim() || undefined }], {
      message: ({ S: next }) => `Requisición ${next.requisitions.filter((r) => r.warehouse === key).at(-1)?.folio} enviada`,
      description: `${countOf(toSend.length, "insumo", "insumos")} al Almacén Central`,
    });
    if (ok) {
      setRequest(key, undefined);
      setNote("");
    }
  }

  return (
    <>
      <PageHeader
        title="Pedir al central"
        help={HELP}
        description={
          lines.length
            ? `${suggestions.length ? "Sugerido para cubrir 12 días" : "Requisición nueva"} · ${nextFolio}`
            : "Nada por pedir hoy"
        }
        action={
          <Button size="lg" disabled={!toSend.length} onClick={send}>
            {toSend.length ? `Enviar requisición · ${countOf(toSend.length, "insumo", "insumos")}` : "Enviar requisición"}
          </Button>
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-label="Requisición nueva" className="flex flex-col gap-4">
          <LineItemsEditor
            label="Renglones de la requisición"
            lines={lines}
            onChange={(next) => setRequest(key, next)}
            columns={lineColumns}
            qtyHeader="Pedir"
            subline={(sku) => <StatusBadge status={stockStatusKey(stock(sku).status)} />}
            defaultQty={(sku) => Math.ceil(stock(sku).max - stock(sku).usable)}
            available={(sku) => stock(sku).usable}
            empty={
              suggestions.length ? (
                <EmptyState
                  icon={ListX}
                  title="La requisición quedó sin renglones"
                  description={`El sistema sugiere pedir ${countOf(suggestions.length, "insumo", "insumos")}.`}
                  action={
                    <Button variant="outline" size="lg" onClick={() => setRequest(key, undefined)}>
                      Volver a sugerir
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={CircleCheck}
                  title="Nada por pedir hoy"
                  description="Tu existencia y lo que viene en camino cubren más de 4 días en todos los insumos. Si necesitas algo, agrégalo abajo."
                />
              )
            }
          />
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-1.5 md:w-96">
              <Label htmlFor={noteId} className="text-label font-normal text-muted-foreground">
                Nota para el central (opcional)
              </Label>
              <Input
                id={noteId}
                value={note}
                onChange={(event) => setNote(event.currentTarget.value)}
                autoComplete="off"
                maxLength={120}
                className="h-9 bg-card text-base md:text-sm dark:bg-card"
              />
            </div>
            {draft && suggestions.length > 0 && (
              <Button variant="ghost" size="lg" onClick={() => setRequest(key, undefined)} className="self-start text-muted-foreground md:self-auto">
                <RotateCcw aria-hidden />
                Volver a sugerir
              </Button>
            )}
          </div>
        </section>

        <section aria-labelledby="mis-requisiciones" className="flex flex-col gap-3">
          <h2 id="mis-requisiciones" className="text-lg font-semibold">
            Mis requisiciones
          </h2>
          <DataTable
            caption={`Últimas requisiciones de ${unit.name}`}
            columns={historyColumns}
            data={history}
            getRowId={(row) => row.requisition.folio}
            onRowClick={(row) => openDocument(row.requisition.folio)}
            rowLabel={(row) => `Ver detalle de ${row.requisition.folio}`}
            renderMobileRow={(row) => (
              <span className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium">{row.requisition.folio}</span>
                  <StatusBadge status={row.status} />
                </span>
                <span className="text-label text-muted-foreground">
                  {capitalize(formatDayTime(row.requisition.day, row.requisition.minute))} · {countOf(row.requisition.lines.length, "insumo", "insumos")}
                  {row.supplied != null ? ` · surtido ${formatPercent(row.supplied)}` : ""}
                </span>
              </span>
            )}
          />
        </section>
      </div>
    </>
  );
}
