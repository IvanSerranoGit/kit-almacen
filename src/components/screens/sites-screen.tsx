"use client";

import { useId } from "react";
import { toast } from "sonner";
import { isConfigChanged, useConfig } from "@/lib/config-store";
import { BRANCHES, SITES, type ConnectivityKey, type FlowKey, type Site, type SiteSettings } from "@/lib/engine";
import { formatPieces } from "@/lib/format";
import { useSnapshot } from "@/lib/store";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { CONNECTIVITY_LABEL } from "@/components/screens/site-home";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const HELP: HelpItem[] = [
  ["Flujo de reposición", "DIART confirmó dos flujos, pero no qué sede va en cada uno. Aquí se cambia la asignación provisional."],
  ["Conectividad", "Internet fijo, datos celulares o sin internet. Sirve para la operación con conectividad limitada."],
  ["Corte", "Día del mes en que corta el servicio; el conteo cíclico de la sede va después."],
  ["Historia", "Cambiar un valor no reescribe la historia simulada: aplica a lo que se capture desde ahora."],
];

const FLOW_LABEL: Record<FlowKey, string> = { transfer: "Transferencia", remission: "Remisión + transferencia" };
const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const labelClass = "text-label font-normal text-muted-foreground";
const triggerClass = "h-11 w-full bg-card data-[size=default]:h-11 md:data-[size=default]:h-9 dark:bg-card";

function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className={labelClass}>
        {label}
      </Label>
      {children(id)}
    </div>
  );
}

function SiteRow({ site, settings, pieces, onChange }: { site: Site; settings: SiteSettings; pieces: number; onChange: (next: Partial<SiteSettings>, message: string) => void }) {
  return (
    <li className="grid gap-x-6 gap-y-4 p-4 md:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:items-center">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="font-medium">{site.name}</h3>
        <p className="text-label text-muted-foreground">
          {formatPieces(pieces)} · {site.warehouses.map((w) => w.name).join(", ")} · {site.storekeeper}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {site.kind === "cedis" ? (
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Flujo de reposición</span>
            <span className="flex min-h-11 items-center md:min-h-9">Almacén central: surte a las demás</span>
          </div>
        ) : (
          <Field label="Flujo de reposición">
            {(id) => (
              <Select value={settings.flow ?? "transfer"} onValueChange={(v) => onChange({ flow: v as FlowKey }, `${site.shortName} ahora se repone por ${v === "remission" ? "remisión y transferencia" : "transferencia"}`)}>
                <SelectTrigger id={id} className={triggerClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(FLOW_LABEL) as FlowKey[]).map((flow) => (
                    <SelectItem key={flow} value={flow}>
                      {FLOW_LABEL[flow]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
        )}
        <Field label="Conectividad">
          {(id) => (
            <Select value={settings.connectivity} onValueChange={(v) => onChange({ connectivity: v as ConnectivityKey }, `${site.shortName}: ${CONNECTIVITY_LABEL[v as ConnectivityKey].toLowerCase()}`)}>
              <SelectTrigger id={id} className={triggerClass}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CONNECTIVITY_LABEL) as ConnectivityKey[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {CONNECTIVITY_LABEL[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label="Corte del servicio">
          {(id) => (
            <Select value={String(settings.cutoffDay)} onValueChange={(v) => onChange({ cutoffDay: Number(v) }, `${site.shortName} corta el día ${v} de cada mes`)}>
              <SelectTrigger id={id} className={triggerClass}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAYS.map((day) => (
                  <SelectItem key={day} value={String(day)}>
                    Día {day}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      </div>
    </li>
  );
}

/** Catálogo de sedes: los atributos que DIART todavía no confirma, editables. */
export function SitesScreen() {
  const config = useConfig((state) => state.config);
  const setSite = useConfig((state) => state.setSite);
  const reset = useConfig((state) => state.reset);
  const { C } = useSnapshot();
  const changed = isConfigChanged(config);
  const names = (flow: FlowKey) => BRANCHES.filter((s) => config.sites[s.key].flow === flow).map((s) => s.shortName);
  const groups: [title: string, note: string, sites: string[]][] = [
    ["Transferencia", "CEDIS surte el requerimiento y envía", names("transfer")],
    ["Remisión + transferencia", "Reposición por cada procedimiento", names("remission")],
  ];

  return (
    <>
      <PageHeader
        title="Sedes"
        help={HELP}
        description="CEDIS DIART surte a 7 sedes por dos flujos. Qué sede va en cada uno está por confirmar."
        action={
          <Button
            size="lg"
            variant="outline"
            disabled={!changed}
            onClick={() => {
              reset();
              toast("Las sedes volvieron a sus valores provisionales");
            }}
          >
            Restablecer valores provisionales
          </Button>
        }
      />

      <div className="flex flex-col gap-8">
        <section aria-labelledby="flujos" className="flex flex-col gap-3">
          <h2 id="flujos" className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            Dos flujos de surtido <ProvisionalBadge />
          </h2>
          <dl className="grid gap-x-6 gap-y-4 border-y py-4 sm:grid-cols-2">
            {groups.map(([title, note, sites]) => (
              <div key={title} className="flex flex-col gap-0.5">
                <dt className="text-label text-muted-foreground">
                  {title} · {note}
                </dt>
                <dd className="text-pretty">
                  <span className="font-medium">{sites.length === 1 ? "1 sede" : `${sites.length} sedes`}</span>
                  {sites.length ? `: ${sites.join(", ")}` : ""}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="catalogo" className="flex flex-col gap-3">
          <h2 id="catalogo" className="text-lg font-semibold">
            Catálogo de sedes
          </h2>
          <ul aria-label="Sedes" className="divide-y overflow-hidden rounded-xl border bg-card">
            {SITES.map((site) => (
              <SiteRow
                key={site.key}
                site={site}
                settings={config.sites[site.key]}
                pieces={C.sites[site.key].pieces}
                onChange={(next, message) => {
                  setSite(site.key, next);
                  toast.success(message);
                }}
              />
            ))}
          </ul>
          <p className="text-label text-pretty text-muted-foreground">
            Los nombres vienen como en el Excel de DIART; falta confirmar si es «Azaura Durango» o «Azura Durango». Texcoco aparece sin internet solo como ejemplo, para mostrar la operación sin conexión.
          </p>
        </section>
      </div>
    </>
  );
}
