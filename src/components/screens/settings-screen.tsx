"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useConfig } from "@/lib/config-store";
import { DEFAULT_CONFIG, TODAY, normalizeRanges, type ValuationKey } from "@/lib/engine";
import { countOf, formatDay, formatMoney } from "@/lib/format";
import { PROFILES, type Profile } from "@/lib/navigation";
import { OPEN_ITEMS } from "@/lib/open-items";
import { PERMISSIONS, can, isAssignable, type Permission } from "@/lib/permissions";
import { CheckToggle } from "@/components/app/check-toggle";
import { useSnapshot } from "@/lib/store";
import type { HelpItem } from "@/components/app/help-hint";
import { PageHeader } from "@/components/app/page-header";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const HELP: HelpItem[] = [
  ["Por confirmar", "Todo lo de esta pantalla es provisional. Cuando DIART conteste, se cambia aquí y la app se recalcula sola."],
  ["Rangos de caducidad", "Días de aviso antes de que venza un lote. Definen el contador de alertas y la vista de caducidades."],
  ["Valuación", "Las piezas no cambian con el método; solo cambia el valor económico, que es una segunda capa."],
];

const VALUATION: Record<ValuationKey, [label: string, note: string]> = {
  average: ["Costo promedio", "Promedio ponderado de las entradas de cada referencia"],
  last: ["Último costo", "El costo de la entrada más reciente de cada referencia"],
};
const SCOPE = { site: "Su sede", network: "Toda la red" };
const labelClass = "text-label font-normal text-muted-foreground";

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t py-7 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-2">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-label text-pretty text-muted-foreground">{note}</p>
        <ProvisionalBadge />
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

/** Rangos de aviso de caducidad: se editan como texto y se guardan al aplicar. */
function ExpiryRanges() {
  const ranges = useConfig((state) => state.config.expiryRanges);
  const setRanges = useConfig((state) => state.setExpiryRanges);
  const { C } = useSnapshot();
  const [draft, setDraft] = useState<string[] | null>(null);
  const values = draft ?? ranges.map(String);
  const clean = normalizeRanges(values.map(Number));
  const invalid = values.some((v) => !/^\d+$/.test(v.trim()) || Number(v) <= 0 || Number(v) > 730) || clean.length !== values.length;
  const errorId = useId();
  const baseId = useId();

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        {values.map((value, index) => (
          <div key={index} className="flex flex-col gap-1.5">
            <Label htmlFor={`${baseId}-${index}`} className={labelClass}>
              Aviso {index + 1} (días)
            </Label>
            <div className="flex items-center gap-1">
              <Input
                id={`${baseId}-${index}`}
                inputMode="numeric"
                value={value}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? errorId : undefined}
                onChange={(event) => setDraft(values.map((v, i) => (i === index ? event.target.value : v)))}
                className="h-11 w-20 bg-card text-base md:h-9 md:text-sm dark:bg-card"
              />
              {values.length > 1 && (
                <Button variant="ghost" size="icon-lg" aria-label={`Quitar el aviso ${index + 1}`} onClick={() => setDraft(values.filter((_, i) => i !== index))} className="text-muted-foreground">
                  <X aria-hidden />
                </Button>
              )}
            </div>
          </div>
        ))}
        {values.length < 5 && (
          <Button variant="outline" size="lg" onClick={() => setDraft([...values, String((clean.at(-1) ?? 0) + 30)])}>
            <Plus aria-hidden data-icon="inline-start" />
            Agregar aviso
          </Button>
        )}
      </div>
      {invalid && (
        <p id={errorId} role="alert" className="text-label text-danger-foreground">
          Escribe días enteros entre 1 y 730, sin repetir.
        </p>
      )}
      {draft && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="lg"
            disabled={invalid}
            onClick={() => {
              setRanges(clean);
              setDraft(null);
              toast.success(`Avisos de caducidad a ${clean.join(", ")} días`);
            }}
          >
            Aplicar rangos
          </Button>
          <Button size="lg" variant="ghost" onClick={() => setDraft(null)}>
            Cancelar
          </Button>
        </div>
      )}
      <dl className="flex flex-wrap gap-x-8 gap-y-3 border-y py-4">
        <div className="flex flex-col">
          <dt className={labelClass}>Vencidos</dt>
          <dd className="font-medium">{countOf(C.expiry.expired.length, "lote", "lotes")}</dd>
        </div>
        {C.expiry.ranges.map((range, index) => (
          <div key={range.limit} className="flex flex-col">
            <dt className={labelClass}>{index === 0 ? `Hasta ${range.limit} días` : `De ${C.expiry.ranges[index - 1].limit + 1} a ${range.limit} días`}</dt>
            <dd className="font-medium">{countOf(range.lots.length, "lote", "lotes")}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** Configuración: los valores que DIART todavía no confirma y la matriz de permisos propuesta. */
export function SettingsScreen() {
  const config = useConfig((state) => state.config);
  const setValuation = useConfig((state) => state.setValuation);
  const { C } = useSnapshot();
  const valuationId = useId();
  const profiles = PROFILES.filter((p) => PERMISSIONS.some((x) => x.profiles[p.key]));
  const permissions = useConfig((state) => state.permissions);
  const setPermission = useConfig((state) => state.setPermission);
  const resetPermissions = useConfig((state) => state.resetPermissions);
  const toggle = (permission: Permission, profile: Profile, allowed: boolean) => {
    setPermission(permission.key, profile.key, allowed);
    toast.success(`${profile.name} ${allowed ? "ya puede" : "ya no puede"}: ${permission.action.toLowerCase()}`);
  };

  return (
    <>
      <PageHeader title="Configuración" help={HELP} description="Valores provisionales mientras DIART confirma. Se cambian aquí, sin tocar el código." />

      <div className="flex flex-col">
        <Section title="Alertas de caducidad" note="Días de aviso antes de que venza un lote. DIART y diseño deben elegir los rangos.">
          <ExpiryRanges />
        </Section>

        <Section title="Método de valuación" note="DIART y Compras deben elegir el método de costeo. Cada entrada guarda su costo, así que se puede recalcular.">
          <div className="flex max-w-sm flex-col gap-1.5">
            <Label htmlFor={valuationId} className={labelClass}>
              Método
            </Label>
            <Select
              value={config.valuation}
              onValueChange={(v) => {
                setValuation(v as ValuationKey);
                toast.success(`Valuación con ${VALUATION[v as ValuationKey][0].toLowerCase()}`);
              }}
            >
              <SelectTrigger id={valuationId} className="h-11 w-full bg-card data-[size=default]:h-11 md:data-[size=default]:h-9 dark:bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(VALUATION) as ValuationKey[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {VALUATION[key][0]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-label text-muted-foreground">{VALUATION[config.valuation][1]}.</p>
          </div>
          <p className="text-pretty">
            Valor de las existencias de la red con este método: <span className="font-medium">{formatMoney(C.value())}</span>. Los costos son de ejemplo.
          </p>
        </Section>

        <Section title="Perfiles y permisos" note="Matriz propuesta. Falta que DIART confirme quién solicita, autoriza, surte y recibe. Marca o desmarca: cada pantalla la obedece al momento.">
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <table className="w-full text-left">
              <caption className="sr-only">Acciones que puede hacer cada perfil</caption>
              <thead>
                <tr className="border-b text-label text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5 font-normal">
                    Acción
                  </th>
                  {profiles.map((p) => (
                    <th key={p.key} scope="col" className="px-2 py-2.5 text-center font-normal">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {PERMISSIONS.map((permission) => (
                  <tr key={permission.key}>
                    <th scope="row" className="px-4 py-1.5 font-normal">
                      {permission.action}
                      {permission.proposed && <span className="text-label text-muted-foreground"> · propuesta de la demo</span>}
                    </th>
                    {profiles.map((p) => {
                      const scope = permission.profiles[p.key];
                      return (
                        <td key={p.key} className="px-2 py-1.5 text-center">
                          {permission.key === "reports" ? (
                            <span className="text-label">{scope ? SCOPE[scope as keyof typeof SCOPE] : ""}</span>
                          ) : isAssignable(p.key, permission) ? (
                            <CheckToggle label={`${permission.action}: ${p.name}`} checked={can(p.key, permission.key, permissions)} onChange={(allowed) => toggle(permission, p, allowed)} className="mx-auto" />
                          ) : (
                            <span className="text-muted-foreground" title="Este perfil no tiene la pantalla donde se hace">
                              <span aria-hidden>—</span>
                              <span className="sr-only">No aplica</span>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul aria-label="Acciones que puede hacer cada perfil" className="divide-y overflow-hidden rounded-xl border bg-card md:hidden">
            {PERMISSIONS.map((permission) => (
              <li key={permission.key} className="flex flex-col gap-1 px-4 py-3">
                <span className="font-medium">{permission.action}</span>
                {permission.key === "reports" ? (
                  <span className="text-label text-pretty text-muted-foreground">
                    {profiles
                      .filter((p) => permission.profiles[p.key])
                      .map((p) => `${p.name} (${SCOPE[permission.profiles[p.key] as keyof typeof SCOPE].toLowerCase()})`)
                      .join(" · ")}
                  </span>
                ) : (
                  <span className="flex flex-col">
                    {profiles
                      .filter((p) => isAssignable(p.key, permission))
                      .map((p) => (
                        <span key={p.key} className="flex items-center gap-1">
                          <CheckToggle label={`${permission.action}: ${p.name}`} checked={can(p.key, permission.key, permissions)} onChange={(allowed) => toggle(permission, p, allowed)} className="-ml-3" />
                          <span aria-hidden>{p.name}</span>
                        </span>
                      ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-label text-pretty text-muted-foreground">La raya marca los perfiles que no tienen la pantalla donde se hace la acción. El alcance de los reportes no se cambia aquí.</p>
            {Object.keys(permissions).length > 0 && (
              <Button
                variant="ghost"
                size="lg"
                className="-mr-3 text-muted-foreground md:h-9"
                onClick={() => {
                  resetPermissions();
                  toast("Matriz de permisos restablecida a la propuesta");
                }}
              >
                Restablecer la propuesta
              </Button>
            )}
          </div>
        </Section>

        <Section title="Fecha de trabajo" note="Se fija en el día de la presentación a DIART. La historia simulada se acomoda sola alrededor de ella.">
          <p className="text-pretty">
            <span className="font-medium">{formatDay(TODAY, "long")}</span>. Es una constante de la demo: se cambia en un solo lugar y las 13 semanas de historia terminan ese día.
          </p>
        </Section>

        <section aria-labelledby="pendientes-diart" className="flex flex-col gap-3 border-t py-7">
          <h2 id="pendientes-diart" className="text-lg font-semibold">
            Pendientes de DIART
          </h2>
          <p className="text-label text-pretty text-muted-foreground">
            {OPEN_ITEMS.length} puntos abiertos. Cada uno trabaja con un valor provisional{JSON.stringify(config) === JSON.stringify(DEFAULT_CONFIG) ? "" : " (algunos ya los cambiaste en este navegador)"}.
          </p>
          <ul aria-label="Pendientes de DIART" className="divide-y overflow-hidden rounded-xl border bg-card">
            {OPEN_ITEMS.map((item) => (
              <li key={item.topic} className="grid gap-x-6 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_9rem] md:px-5">
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{item.topic}</span>
                  <span className="text-label text-pretty text-muted-foreground">{item.missing}</span>
                </span>
                <span className="text-pretty">
                  <span className="text-label text-muted-foreground">Por ahora: </span>
                  {item.provisional}
                </span>
                <span className="text-label text-muted-foreground">
                  {item.owner}
                  <br className="max-md:hidden" />
                  <span className="md:hidden"> · </span>
                  {item.where}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
