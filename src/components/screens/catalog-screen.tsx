"use client";

import { useMemo } from "react";
import { AREAS, AREA_BY_KEY, CATEGORIES, ITEMS, SUPPLIERS, SUPPLIER_BY_KEY, WAREHOUSES, type Item } from "@/lib/engine";
import { formatMoneyExact, formatNumber, formatPercent } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { DataTable, createColumns } from "@/components/app/data-table";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";

const HELP: HelpItem[] = [
  ["Almacenes", "El central y las 4 unidades, con responsable, días en que cada unidad pide y sus áreas."],
  ["Insumos", "Clave, unidad de manejo, empaque de compra, costo de referencia, proveedor y vida útil."],
  ["Proveedores", "Tiempo de entrega y porcentaje de órdenes que llegaron a tiempo."],
  ["clave_alpha", "En el Excel, cada catálogo trae esta columna vacía para escribir la clave equivalente en ALPHA ERP."],
];

const DAY_NAMES = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const daysText = (days: number[]) => days.map((d) => DAY_NAMES[d]).join(", ");

const columns = createColumns<Item>();
const itemColumns = columns.columns([
  columns.accessor("sku", { header: "Clave", cell: (cell) => <span className="whitespace-nowrap">{cell.getValue()}</span> }),
  columns.accessor("name", { header: "Insumo", sortFn: "text" }),
  columns.accessor((row) => CATEGORIES[row.category].name, { id: "category", header: "Categoría", sortFn: "text", meta: { wideOnly: true } }),
  columns.accessor("unit", { header: "Unidad", enableSorting: false }),
  columns.accessor("pack", { header: "Empaque", meta: { align: "right", wideOnly: true }, cell: (cell) => formatNumber(cell.getValue()) }),
  columns.accessor("cost", { header: "Costo", meta: { align: "right" }, cell: (cell) => formatMoneyExact(cell.getValue()) }),
  columns.accessor((row) => SUPPLIER_BY_KEY[row.supplier].name, { id: "supplier", header: "Proveedor", sortFn: "text", meta: { wideOnly: true } }),
  columns.accessor("shelfLifeMonths", { header: "Vida útil", meta: { align: "right", wideOnly: true }, cell: (cell) => `${cell.getValue()} meses` }),
]);

const headCell = "px-4 py-2.5 text-left font-medium first:pl-5 last:pr-5";
const cell = "px-4 py-3 align-top first:pl-5 last:pr-5";

/** Catálogo: datos maestros de la demo (almacenes, insumos, proveedores y áreas). */
export function CatalogScreen() {
  const { S } = useSnapshot();
  const openKardex = useUi((state) => state.openKardex);
  const suppliers = useMemo(
    () =>
      SUPPLIERS.map((p) => {
        const received = S.purchaseOrders.filter((o) => o.supplier === p.key && o.status === "R");
        return { ...p, received: received.length, onTime: received.filter((o) => (o.receivedDay ?? o.etaDay) <= o.etaDay).length };
      }),
    [S],
  );

  return (
    <>
      <PageHeader
        title="Catálogo"
        help={HELP}
        description={`${WAREHOUSES.length} almacenes, ${ITEMS.length} insumos, ${SUPPLIERS.length} proveedores y ${AREAS.length} áreas · en el Excel cada catálogo lleva la columna vacía clave_alpha`}
      />
      <div className="flex flex-col gap-8 md:gap-10">
        <section aria-labelledby="almacenes" className="flex flex-col gap-3">
          <h2 id="almacenes" className="text-lg font-semibold">
            Almacenes
          </h2>
          <ul aria-label="Almacenes" className="divide-y overflow-hidden rounded-xl border bg-card">
            {WAREHOUSES.map((w) => (
              <li key={w.key} className="flex flex-col gap-1 px-4 py-3 md:grid md:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1.4fr)] md:items-baseline md:gap-4 md:px-5">
                <span className="text-label text-muted-foreground">{w.key}</span>
                <span className="flex flex-col">
                  <span className="font-medium">{w.name}</span>
                  <span className="text-label text-muted-foreground">{w.manager}</span>
                </span>
                <span className="text-label text-pretty text-muted-foreground">
                  {w.kind === "central"
                    ? "Compra a proveedores y surte a las unidades"
                    : `Pide al central ${daysText(w.requestDays)} · ${w.areas.map((k) => AREA_BY_KEY[k].name).join(", ")}`}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="insumos" className="flex flex-col gap-3">
          <h2 id="insumos" className="text-lg font-semibold">
            Insumos
          </h2>
          <DataTable
            caption="Catálogo de insumos"
            columns={itemColumns}
            data={ITEMS}
            getRowId={(row) => row.sku}
            onRowClick={(row) => openKardex(row.sku)}
            rowLabel={(row) => `Ver kardex de ${row.name}`}
            renderMobileRow={(row) => (
              <span className="flex flex-col gap-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{row.name}</span>
                  <span className="whitespace-nowrap">{formatMoneyExact(row.cost)}</span>
                </span>
                <span className="text-label text-muted-foreground">
                  {row.sku} · {row.unit} · {CATEGORIES[row.category].name} · {SUPPLIER_BY_KEY[row.supplier].name}
                </span>
              </span>
            )}
          />
        </section>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <section aria-labelledby="proveedores" className="flex min-w-0 flex-col gap-3">
            <h2 id="proveedores" className="text-lg font-semibold">
              Proveedores
            </h2>
            <div className="overflow-hidden rounded-xl border bg-card">
              <table className="w-full border-collapse">
                <caption className="sr-only">Proveedores, tiempo de entrega y órdenes a tiempo</caption>
                <thead>
                  <tr className="border-b bg-muted text-label text-muted-foreground">
                    <th scope="col" className={headCell}>Proveedor</th>
                    <th scope="col" className={`${headCell} text-right`}>Entrega</th>
                    <th scope="col" className={`${headCell} text-right`}>A tiempo</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {suppliers.map((p) => (
                    <tr key={p.key}>
                      <th scope="row" className={`${cell} text-left font-normal`}>
                        <span className="flex flex-col">
                          <span>{p.name}</span>
                          <span className="text-xs text-muted-foreground">{p.key}</span>
                        </span>
                      </th>
                      <td className={`${cell} text-right whitespace-nowrap`}>{p.leadTime} días</td>
                      <td className={`${cell} text-right whitespace-nowrap`}>
                        {p.received ? formatPercent(p.onTime / p.received) : "—"} <span className="text-xs text-muted-foreground">de {p.received}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="areas" className="flex min-w-0 flex-col gap-3">
            <h2 id="areas" className="text-lg font-semibold">
              Áreas que consumen
            </h2>
            <div className="overflow-hidden rounded-xl border bg-card">
              <table className="w-full border-collapse">
                <caption className="sr-only">Áreas de consumo y días en que mandan vale</caption>
                <thead>
                  <tr className="border-b bg-muted text-label text-muted-foreground">
                    <th scope="col" className={headCell}>Área</th>
                    <th scope="col" className={headCell}>Manda vale</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {AREAS.map((a) => (
                    <tr key={a.key}>
                      <th scope="row" className={`${cell} text-left font-normal`}>
                        <span className="flex flex-col">
                          <span>{a.name}</span>
                          <span className="text-xs text-muted-foreground">{a.key}</span>
                        </span>
                      </th>
                      <td className={`${cell} text-muted-foreground`}>{daysText(a.voucherDays)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
