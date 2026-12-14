"use client";

import { MOVEMENT_LABEL } from "@/lib/activity";
import { AREA_BY_KEY, SUPPLIER_BY_KEY, WAREHOUSE_BY_KEY, type Movement } from "@/lib/engine";
import { countOf, formatDay, formatDayTime, formatMoney, formatNumber, unitOf } from "@/lib/format";
import { useSnapshot, type Snapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { ItemButton } from "@/components/app/item-button";
import { StatusBadge, requisitionStatusKey, transitStatusKey, type StatusKey } from "@/components/app/status-badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface DocumentLine {
  key: string;
  sku: string;
  /** Lote y caducidad, u otro detalle del renglón. */
  detail?: string;
  /** Cifras del renglón: [etiqueta, valor]. */
  values: [label: string, value: string][];
  /** Aviso del renglón: "Faltó 1 paquete". */
  alert?: string;
}

interface DocumentView {
  title: string;
  description: string;
  status?: StatusKey;
  facts: [label: string, value: string][];
  lines: DocumentLine[];
}

const qty = (sku: string, n: number) => `${formatNumber(n)} ${unitOf(sku, n)}`;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const OUTGOING: Movement["type"][] = ["SAL", "ENV", "AJS"];

/** Arma la vista de un documento a partir de su folio, sea cual sea su tipo. */
function viewOf(folio: string, { S }: Snapshot): DocumentView | undefined {
  const r = S.requisitions.find((x) => x.folio === folio);
  if (r) {
    const e = S.shipments.find((x) => x.folio === r.shipment);
    return {
      title: `Requisición ${r.folio}`,
      description: `${WAREHOUSE_BY_KEY[r.warehouse].name} pidió al Almacén Central`,
      status: e ? transitStatusKey(e.status) : requisitionStatusKey(r.status),
      facts: [
        ["Pedida", `${capitalize(formatDayTime(r.day, r.minute))} · ${r.user}`],
        ["Surtida", r.suppliedDay != null ? `${capitalize(formatDayTime(r.suppliedDay, r.suppliedMinute ?? 0))} · ${r.suppliedBy}` : "Pendiente en el central"],
        ["Envío", e ? e.folio : "—"],
        ...(r.note ? ([["Nota", r.note]] as [string, string][]) : []),
      ],
      lines: r.lines.map((l) => ({
        key: l.sku,
        sku: l.sku,
        values: [
          ["Pedido", qty(l.sku, l.qty)],
          ["Surtido", r.status === "P" ? "—" : qty(l.sku, l.supplied)],
        ],
        alert: r.status !== "P" && l.supplied < l.qty ? `Faltó surtir ${qty(l.sku, l.qty - l.supplied)}` : undefined,
      })),
    };
  }

  const e = S.shipments.find((x) => x.folio === folio || x.receiptFolio === folio);
  if (e) {
    return {
      title: folio === e.folio ? `Envío ${e.folio}` : `Recepción ${folio}`,
      description: `Del Almacén Central a ${WAREHOUSE_BY_KEY[e.dest].name}`,
      status: transitStatusKey(e.status),
      facts: [
        ["Requisición", e.requisition],
        ["Salió", `${capitalize(formatDayTime(e.day, e.minute))} · surtió ${e.user}`],
        ["Llegó", e.status === "R" ? `${capitalize(formatDayTime(e.receivedDay!, e.receivedMinute ?? 0))} · recibió ${e.receivedBy}` : "En tránsito"],
        ...(e.receiptFolio ? ([["Recepción", e.receiptFolio]] as [string, string][]) : []),
      ],
      lines: e.lines.map((l) => {
        const received = l.received ?? l.qty;
        return {
          key: l.sku,
          sku: l.sku,
          detail: l.lots.map((p) => `${p.lot} · caduca ${formatDay(p.expiry, "medium")}`).join(" / "),
          values: [
            ["Enviado", qty(l.sku, l.qty)],
            ["Llegó", e.status === "R" ? qty(l.sku, received) : "—"],
          ],
          alert: e.status === "R" && received < l.qty ? `Faltó ${qty(l.sku, l.qty - received)}` : undefined,
        };
      }),
    };
  }

  const o = S.purchaseOrders.find((x) => x.folio === folio);
  if (o) {
    return {
      title: `Orden de compra ${o.folio}`,
      description: SUPPLIER_BY_KEY[o.supplier].name,
      status: transitStatusKey(o.status),
      facts: [
        ["Generada", `${capitalize(formatDay(o.day, "medium"))} · ${o.user}`],
        ["Entrega estimada", formatDay(o.etaDay, "medium")],
        ["Recibida", o.receivedDay != null ? formatDay(o.receivedDay, "medium") : "En camino"],
        ["Importe", formatMoney(o.lines.reduce((t, l) => t + l.qty * l.cost, 0))],
      ],
      lines: o.lines.map((l) => ({
        key: l.sku,
        sku: l.sku,
        values: [
          ["Cantidad", qty(l.sku, l.qty)],
          ["Importe", formatMoney(l.qty * l.cost)],
        ],
      })),
    };
  }

  const movements = S.movements.filter((m) => m.folio === folio);
  const c = S.counts.find((x) => x.folio === folio);
  const first = movements[0];
  if (!first && !c) return undefined;
  const lines: DocumentLine[] = movements.map((m) => ({
    key: String(m.id),
    sku: m.sku,
    detail: `${m.lot} · caduca ${formatDay(m.expiry, "medium")}`,
    values: [
      ["Cantidad", `${m.type === "DIF" ? "" : OUTGOING.includes(m.type) ? "− " : "+ "}${qty(m.sku, m.qty)}`],
      ["Importe", formatMoney(m.qty * m.cost)],
    ],
  }));
  if (c)
    return {
      title: `Conteo físico ${c.folio}`,
      description: WAREHOUSE_BY_KEY[c.warehouse].name,
      facts: [
        ["Aplicado", `${capitalize(formatDayTime(c.day, c.minute))} · ${c.user}`],
        ["Insumos contados", formatNumber(c.counted)],
        ["Con diferencia", formatNumber(c.differences)],
        ["Valor ajustado", formatMoney(c.value)],
      ],
      lines,
    };
  return {
    title: `${first.type === "SAL" ? "Vale de salida" : first.concept || MOVEMENT_LABEL[first.type]} ${folio}`,
    description: first.area ? `${WAREHOUSE_BY_KEY[first.warehouse].name} entregó a ${AREA_BY_KEY[first.area].name}` : WAREHOUSE_BY_KEY[first.warehouse].name,
    facts: [
      ["Registrado", `${capitalize(formatDayTime(first.day, first.minute))} · ${first.user}`],
      ["Importe", formatMoney(movements.reduce((t, m) => t + m.qty * m.cost, 0))],
      ...(first.note ? ([["Nota", first.note]] as [string, string][]) : []),
    ],
    lines,
  };
}

/** Detalle de un documento (requisición, envío, vale, conteo u orden) en un panel lateral. */
export function DocumentSheet() {
  const folio = useUi((state) => state.documentFolio);
  const close = useUi((state) => state.closeDocument);
  const snapshot = useSnapshot();
  const view = folio ? viewOf(folio, snapshot) : undefined;

  return (
    <Sheet open={!!folio} onOpenChange={(open) => !open && close()}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {view ? (
          <>
            <SheetHeader className="gap-1.5 border-b p-5">
              <SheetTitle className="pr-8 text-lg font-semibold">{view.title}</SheetTitle>
              <SheetDescription>{view.description}</SheetDescription>
              {view.status && <StatusBadge status={view.status} />}
            </SheetHeader>
            <div className="flex flex-col gap-6 overflow-y-auto p-5">
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-label sm:grid-cols-2">
                {view.facts.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-pretty">{value}</dd>
                  </div>
                ))}
              </dl>
              <section className="flex flex-col gap-2.5">
                <h3 className="font-medium">{countOf(view.lines.length, "renglón", "renglones")}</h3>
                {view.lines.length > 0 ? (
                  <ul className="divide-y overflow-hidden rounded-lg border">
                    {view.lines.map((line) => (
                      <li key={line.key} className="flex flex-col gap-1 px-3 py-2.5">
                        <ItemButton sku={line.sku} />
                        {line.detail && <span className="text-label text-muted-foreground">{line.detail}</span>}
                        <dl className="flex flex-wrap gap-x-5 gap-y-0.5 text-label">
                          {line.values.map(([label, value]) => (
                            <div key={label} className="flex gap-1.5">
                              <dt className="text-muted-foreground">{label}</dt>
                              <dd>{value}</dd>
                            </div>
                          ))}
                        </dl>
                        {line.alert && <p className="text-label text-warning-foreground">{line.alert}</p>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">El conteo coincidió con el sistema: no hubo ajustes.</p>
                )}
              </section>
            </div>
          </>
        ) : (
          <SheetHeader className="p-5">
            <SheetTitle className="text-lg font-semibold">Documento no encontrado</SheetTitle>
            <SheetDescription>El folio {folio} ya no existe. Puede haberse deshecho el registro.</SheetDescription>
          </SheetHeader>
        )}
      </SheetContent>
    </Sheet>
  );
}
