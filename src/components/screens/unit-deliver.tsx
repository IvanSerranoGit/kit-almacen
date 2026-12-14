"use client";

import { useId, useMemo } from "react";
import { PackagePlus } from "lucide-react";
import { toast } from "sonner";
import { listDocuments, type DocumentEntry } from "@/lib/activity";
import { capture } from "@/lib/capture";
import { useDrafts, type VoucherDraft } from "@/lib/drafts";
import { AREA_BY_KEY, ITEM_BY_SKU, TODAY, WAREHOUSE_BY_KEY, type AreaKey, type QtyLine } from "@/lib/engine";
import { countOf, formatDayTime, formatMoney, formatNumber, formatQty, unitOf } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { DataTable, createColumns } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { FilterSelect } from "@/components/app/filters";
import type { HelpItem } from "@/components/app/help-hint";
import { LineItemsEditor, type LineColumn } from "@/components/app/line-items-editor";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const HELP: HelpItem[] = [
  ["Vale de salida", "Documento VS que registra cada entrega: es lo que responde dónde se usó."],
  ["Área que recibe", "Las áreas que atiende esta unidad."],
  ["Renglones", "Insumo y cantidad. Se muestra lo disponible y no deja entregar más de lo que hay."],
  ["Registrar entrega", "Descuenta la existencia tomando primero el lote que caduca antes."],
];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const columns = createColumns<DocumentEntry>();
const recentColumns = columns.columns([
  columns.accessor("folio", {
    header: "Vale",
    enableSorting: false,
    cell: (cell) => (
      <span>
        {cell.getValue()}
        {cell.row.original.captured && <span className="text-xs text-muted-foreground"> · capturado</span>}
      </span>
    ),
  }),
  columns.accessor("day", { header: "Fecha", enableSorting: false, cell: (cell) => capitalize(formatDayTime(cell.getValue(), cell.row.original.minute)) }),
  columns.accessor((row) => AREA_BY_KEY[row.area!].name, { id: "area", header: "Área", enableSorting: false }),
  columns.accessor("lines", { header: "Renglones", enableSorting: false, meta: { align: "right" }, cell: (cell) => formatNumber(cell.getValue()) }),
  columns.accessor("value", { header: "Importe", enableSorting: false, meta: { align: "right" }, cell: (cell) => formatMoney(cell.getValue()) }),
  columns.accessor("user", { header: "Entregó", enableSorting: false, meta: { wideOnly: true } }),
]);

/** Entregar a áreas: vale de salida con renglones, más las entregas recientes. */
export function UnitDeliver({ role }: { role: Role }) {
  const { S } = useSnapshot();
  const key = role.warehouse!;
  const unit = WAREHOUSE_BY_KEY[key];
  const receiverId = useId();
  const openDocument = useUi((state) => state.openDocument);
  const draft = useDrafts((state) => state.vouchers[key]);
  const setVoucher = useDrafts((state) => state.setVoucher);

  const voucher: VoucherDraft = draft ?? { area: unit.areas[0], receiver: "", lines: [] };
  const update = (patch: Partial<VoucherDraft>) => setVoucher(key, { ...voucher, ...patch });
  const usable = (sku: string) => S.usable(key, sku, TODAY);
  const toDeliver = voucher.lines.filter((line) => line.qty > 0);
  const short = toDeliver.find((line) => line.qty > usable(line.sku));
  const shortMessage = (line: QtyLine) => {
    const have = usable(line.sku);
    return have > 0 ? `Solo hay ${formatQty(line.sku, have)} de ${ITEM_BY_SKU[line.sku].name} en ${unit.name}.` : `${ITEM_BY_SKU[line.sku].name} está agotado en ${unit.name}.`;
  };

  const recent = useMemo(() => listDocuments(S, key).filter((doc) => doc.type === "SAL").slice(0, 8), [S, key]);
  const lineColumns: LineColumn[] = [
    {
      key: "available",
      header: "Disponible",
      render: (sku) => (
        <>
          {formatNumber(usable(sku))} <span className="text-muted-foreground">{unitOf(sku, usable(sku))}</span>
        </>
      ),
    },
  ];

  function register() {
    if (!toDeliver.length) return;
    if (short) {
      toast.error(shortMessage(short));
      return;
    }
    const area = voucher.area;
    const ok = capture(
      [{ kind: "SAL", warehouse: key, area, lines: toDeliver, user: unit.manager, note: voucher.receiver.trim() ? `Recibe: ${voucher.receiver.trim()}` : undefined }],
      {
        message: ({ S: next }) => `Entrega ${next.movements.findLast((m) => m.type === "SAL" && m.warehouse === key)?.folio} registrada`,
        description: `${countOf(toDeliver.length, "renglón", "renglones")} a ${AREA_BY_KEY[area].name}`,
      },
    );
    if (ok) setVoucher(key, { area, receiver: "", lines: [] });
  }

  return (
    <>
      <PageHeader
        title="Entregar a áreas"
        help={HELP}
        description={`Vale de salida · entrega ${unit.manager}`}
        action={
          <Button size="lg" disabled={!toDeliver.length} onClick={register}>
            {toDeliver.length ? `Registrar entrega · ${countOf(toDeliver.length, "renglón", "renglones")}` : "Registrar entrega"}
          </Button>
        }
      />

      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-label="Vale de salida" className="flex flex-col gap-4">
          <div className="grid gap-3 md:grid-cols-[14rem_20rem]">
            <FilterSelect<AreaKey>
              label="Área que recibe"
              value={voucher.area}
              onChange={(area) => update({ area })}
              options={unit.areas.map((area) => ({ value: area, label: AREA_BY_KEY[area].name }))}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={receiverId} className="text-label font-normal text-muted-foreground">
                Quién recibe (opcional)
              </Label>
              <Input
                id={receiverId}
                value={voucher.receiver}
                onChange={(event) => update({ receiver: event.currentTarget.value })}
                autoComplete="off"
                maxLength={80}
                className="h-9 bg-card text-base md:text-sm dark:bg-card"
              />
            </div>
          </div>
          <LineItemsEditor
            label="Renglones del vale"
            lines={voucher.lines}
            onChange={(lines) => update({ lines })}
            columns={lineColumns}
            qtyHeader="Cantidad"
            error={(line) => (line.qty > usable(line.sku) ? shortMessage(line) : undefined)}
            available={usable}
            addPlaceholder="Agregar insumo por nombre o clave"
            empty={
              <EmptyState
                icon={PackagePlus}
                title="El vale no tiene renglones"
                description={`Agrega abajo lo que vas a entregar a ${AREA_BY_KEY[voucher.area].name}.`}
              />
            }
          />
        </section>

        <section aria-labelledby="entregas" className="flex flex-col gap-3">
          <h2 id="entregas" className="text-lg font-semibold">
            Entregas recientes
          </h2>
          <DataTable
            caption={`Últimas entregas de ${unit.name}`}
            columns={recentColumns}
            data={recent}
            getRowId={(row) => row.folio}
            onRowClick={(row) => openDocument(row.folio)}
            rowLabel={(row) => `Ver detalle de ${row.folio}`}
            renderMobileRow={(row) => (
              <span className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium">{AREA_BY_KEY[row.area!].name}</span>
                  <span>{formatMoney(row.value)}</span>
                </span>
                <span className="text-label text-muted-foreground">
                  {row.folio} · {formatDayTime(row.day, row.minute)} · {countOf(row.lines, "renglón", "renglones")}
                  {row.captured ? " · capturado" : ""}
                </span>
              </span>
            )}
          />
        </section>
      </div>
    </>
  );
}
