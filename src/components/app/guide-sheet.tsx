"use client";

import { ArrowDown } from "lucide-react";
import { useConfig } from "@/lib/config-store";
import { BRANCHES, FAMILIES, ITEMS, SITES, TODAY } from "@/lib/engine";
import { formatDay, formatNumber } from "@/lib/format";
import { BLOCKS, PROFILES } from "@/lib/navigation";
import { OPEN_ITEMS } from "@/lib/open-items";
import { useSnapshot } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { StatusBadge, type StatusKey } from "@/components/app/status-badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const GLOSSARY: [term: string, text: string][] = [
  ["Referencia", "Identificador operativo y clave única de cada artículo."],
  ["Lote y caducidad", "Viven en las existencias y en cada movimiento, no en el catálogo. Un lote vencido no se puede usar."],
  ["Requerimiento ERP", "Pedido que la sede genera en ALPHA. La app lo registra con su folio, lo autoriza y lo sigue hasta la recepción."],
  ["Surtido", "CEDIS elige los lotes (se sugiere el que caduca primero) y manda la transferencia. Puede ser parcial, con motivo."],
  ["Transferencia", "Material que viaja de una sede a otra. Mientras no se reciba está en tránsito y no suma a ninguna sede."],
  ["Remisión por procedimiento", "En las sedes de ese flujo, registra lo que usó cada procedimiento, descuenta la existencia y pide la reposición a CEDIS."],
  ["Recepción", "La sede confirma por lote lo que llegó. Lo que falte queda como diferencia por aclarar con CEDIS."],
  ["Conteo cíclico", "Conteo mensual de cada sede, después del corte de su servicio. Las diferencias se vuelven solicitudes de ajuste."],
  ["Ajuste autorizado", "Ninguna diferencia, baja o carga inicial cambia la existencia hasta que el rol autorizador la aprueba."],
  ["Piezas primero", "Todas las pantallas operativas hablan en piezas. El valor económico es una segunda capa que se muestra solo si se pide."],
];

/** Último bloque terminado. */
const BUILT = 5;

const STATES: [status: StatusKey, text: string][] = [
  ["registrado", "Requerimiento capturado, por autorizar."],
  ["autorizado", "Autorizado; CEDIS lo puede surtir."],
  ["surtido-parcial", "CEDIS no tenía todo; lleva el motivo."],
  ["en-transito", "La transferencia salió y no se ha recibido."],
  ["recibido", "La sede confirmó la recepción."],
  ["con-diferencia", "Llegó menos de lo enviado; falta aclararlo."],
  ["pendiente", "Remisión que todavía no se repone."],
  ["por-autorizar", "Ajuste, baja o carga inicial en espera."],
  ["por-vencer", "Lote dentro de un rango de aviso."],
  ["vencido", "Lote vencido: hay que pedir su baja."],
  ["cerrado", "Proceso terminado, sin nada por aclarar."],
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Guía de la demo, desde "?" en cualquier pantalla: qué es, qué falta confirmar y conceptos. */
export function GuideSheet() {
  const open = useUi((state) => state.guideOpen);
  const setOpen = useUi((state) => state.setGuideOpen);
  const config = useConfig((state) => state.config);
  const { S } = useSnapshot();
  const names = (flow: string) => BRANCHES.filter((s) => config.sites[s.key].flow === flow).map((s) => s.shortName).join(", ") || "Ninguna";

  const network: [title: string, text: string][] = [
    ["Proveedores", "Compras emite la orden en ALPHA; el material llega a CEDIS con lote, caducidad y costo."],
    ["CEDIS DIART", "Almacén central: recibe las compras y surte a las demás sedes."],
    ["Sedes con transferencia", names("transfer")],
    ["Sedes con remisión y transferencia", names("remission")],
  ];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader className="gap-1 border-b p-5">
          <SheetTitle className="text-lg font-semibold">Guía de la demo</SheetTitle>
          <SheetDescription>Qué muestra, qué falta confirmar con DIART y qué significa cada concepto.</SheetDescription>
        </SheetHeader>
        <Tabs defaultValue="demo" className="min-h-0 flex-1 gap-0">
          <div className="border-b px-5 py-3">
            <TabsList className="h-auto! w-full">
              <TabsTrigger value="demo" className="min-h-11 md:min-h-9">La demo</TabsTrigger>
              <TabsTrigger value="confirmar" className="min-h-11 md:min-h-9">Por confirmar</TabsTrigger>
              <TabsTrigger value="conceptos" className="min-h-11 md:min-h-9">Conceptos</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="demo" className="flex min-h-0 flex-col gap-7 overflow-y-auto p-5">
            <Section title="Qué es">
              <p className="text-pretty text-muted-foreground">
                La aplicación de inventarios médicos de DIART, funcionando con datos simulados: existencias por sede, lote y caducidad, con la historia de cada pieza. Lo que captures se guarda solo en este navegador.
              </p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-y py-4">
                {[
                  ["13 semanas", `Hasta el ${formatDay(TODAY, "medium")}, la fecha de trabajo`],
                  [`${SITES.length} sedes`, "CEDIS DIART y 7 sedes"],
                  [`${ITEMS.length} referencias`, FAMILIES.map((f) => f.name.toLowerCase()).join(", ")],
                  [`${formatNumber(S.simulatedCount)} movimientos`, "Cada uno con lote y caducidad"],
                ].map(([value, note]) => (
                  <div key={value} className="flex flex-col">
                    <dt className="font-medium">{value}</dt>
                    <dd className="text-label text-pretty text-muted-foreground">{note}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section title="Cómo está organizada la red">
              <ol className="flex flex-col gap-1.5">
                {network.map(([title, text], index) => (
                  <li key={title} className="flex flex-col gap-1.5">
                    {index > 0 && index < 3 && <ArrowDown aria-hidden className="mx-auto size-4 text-muted-foreground" />}
                    <div className="flex flex-col gap-0.5 rounded-lg border bg-card px-4 py-2.5">
                      <span className="flex flex-wrap items-center gap-2 font-medium">
                        {title}
                        {index >= 2 && <ProvisionalBadge />}
                      </span>
                      <span className="text-label text-pretty text-muted-foreground">{text}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </Section>

            <Section title="Perfiles">
              <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                {PROFILES.map((profile) => (
                  <li key={profile.key} className="flex flex-col gap-0.5 px-4 py-2.5">
                    <span className="font-medium">{profile.name}</span>
                    <span className="text-label text-muted-foreground">
                      {profile.summary}
                      {profile.bySite ? " · elige su sede" : ""}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-label text-pretty text-muted-foreground">Se cambia de perfil y de sede desde el selector de arriba a la izquierda, o con la búsqueda.</p>
            </Section>

            <Section title="Avance de la construcción">
              <ol className="divide-y overflow-hidden rounded-xl border bg-card">
                <li className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span>1 · Datos maestros, motor, perfiles y sedes</span>
                  <StatusBadge status="surtido" label="Listo" />
                </li>
                {Object.entries(BLOCKS).map(([block, name]) => (
                  <li key={block} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span>
                      {block} · {name}
                    </span>
                    {Number(block) <= BUILT ? <StatusBadge status="surtido" label="Listo" /> : <span className="shrink-0 text-label text-muted-foreground">Por construir</span>}
                  </li>
                ))}
              </ol>
            </Section>
          </TabsContent>

          <TabsContent value="confirmar" className="flex min-h-0 flex-col gap-5 overflow-y-auto p-5">
            <p className="text-pretty text-muted-foreground">
              DIART todavía no confirma estos puntos. La demo trabaja con un valor provisional para cada uno y lo marca con la etiqueta <ProvisionalBadge className="align-middle" /> donde aparece.
            </p>
            <ul aria-label="Pendientes de DIART" className="divide-y overflow-hidden rounded-xl border bg-card">
              {OPEN_ITEMS.map((item) => (
                <li key={item.topic} className="flex flex-col gap-0.5 px-4 py-3">
                  <span className="font-medium">{item.topic}</span>
                  <span className="text-label text-pretty text-muted-foreground">Falta: {item.missing}.</span>
                  <span className="text-label text-pretty">Por ahora: {item.provisional}.</span>
                  <span className="text-label text-muted-foreground">
                    Lo define {item.owner} · se cambia en {item.where}
                  </span>
                </li>
              ))}
            </ul>
          </TabsContent>

          <TabsContent value="conceptos" className="flex min-h-0 flex-col gap-7 overflow-y-auto p-5">
            <Section title="Conceptos">
              <dl className="flex flex-col gap-3">
                {GLOSSARY.map(([term, text]) => (
                  <div key={term} className="flex flex-col gap-0.5">
                    <dt className="font-medium">{term}</dt>
                    <dd className="text-label text-pretty text-muted-foreground">{text}</dd>
                  </div>
                ))}
              </dl>
            </Section>
            <Section title="Estados">
              <ul className="flex flex-col gap-2.5">
                {STATES.map(([status, text]) => (
                  <li key={status} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <StatusBadge status={status} />
                    <span className="text-label text-muted-foreground">{text}</span>
                  </li>
                ))}
              </ul>
            </Section>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
