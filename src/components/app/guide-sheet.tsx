"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown } from "lucide-react";
import { AREAS, ITEMS, SUPPLIERS, SUPPLIER_BY_KEY, TODAY, UNITS, WAREHOUSES } from "@/lib/engine";
import { dayToDate, formatDay, formatNumber } from "@/lib/format";
import { screenHref, type RoleKey } from "@/lib/navigation";
import { useSnapshot } from "@/lib/store";
import { TOUR, tourHref } from "@/lib/tour";
import { useUi } from "@/lib/ui-store";
import { StatusBadge, type StatusKey } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const CYCLE: [step: string, who: string, document: string, effect: string][] = [
  ["Comprar", "Almacén Central › Compras", "OC", "Ninguno todavía: la orden queda en tránsito."],
  ["Recibir la compra", "Almacén Central › Compras", "RC", "Suma al central, con lote y caducidad."],
  ["Pedir", "Unidad › Pedir al central", "RQ", "Ninguno: queda pendiente en el central."],
  ["Surtir y enviar", "Almacén Central › Surtir requisiciones", "EN", "Resta al central; el envío queda en tránsito."],
  ["Recibir el envío", "Unidad › Recibir envíos", "RE", "Suma a la unidad y registra diferencias."],
  ["Entregar a las áreas", "Unidad › Entregar a áreas", "VS", "Resta a la unidad y registra dónde se usó."],
  ["Contar y dar de baja", "Central y unidades › Conteo y bajas", "CF y AJ", "Ajusta diferencias y saca lotes vencidos."],
  ["Exportar", "Dirección › Exportar a ALPHA", "Excel y TXT", "Ninguno: lleva la información al ERP."],
];

const SPACES: [role: RoleKey, name: string, text: string][] = [
  ["direccion", "Dirección", "Ve toda la red: pendientes, existencias de los 5 almacenes, dónde se usó, caducidades, movimientos, catálogo y exportación."],
  ["central", "Almacén Central", "Surte las requisiciones, genera y recibe compras, cuenta su inventario y da de baja lotes vencidos."],
  ["norte", "Cada unidad", "Pide al central, recibe los envíos, entrega a sus áreas y hace su conteo. Cada paso deja un documento con hora y responsable."],
];

const GLOSSARY: [term: string, text: string][] = [
  ["Existencia utilizable", "Existencia sin lotes vencidos; es lo único que se puede entregar o enviar."],
  ["Consumo diario", "Promedio de lo que pidieron las áreas en 28 días, incluido lo que no se pudo entregar."],
  ["Días que alcanza", "Existencia utilizable entre consumo diario."],
  ["Punto de reorden", "Nivel en el que hay que reabastecer. Unidades: 4 días de consumo. Central: consumo de la red × (días de entrega + 7 + 10)."],
  ["Máximo", "Hasta dónde se rellena. Unidades: 12 días. Central: reorden más 21 días."],
  ["Primero en caducar, primero en salir", "Regla con la que salen los lotes en entregas y envíos."],
  ["Requisición (RQ)", "Pedido de una unidad al central."],
  ["Envío (EN)", "Lo que surte el central; viaja un día y queda en tránsito hasta que la unidad lo recibe."],
  ["Diferencia en recepción", "Lo que salió del central y no llegó a la unidad; se registra para aclararlo."],
  ["Vale de salida (VS)", "Entrega de la unidad a un área; es la base de «¿Dónde se usó?»."],
  ["Nivel de servicio", "Porcentaje de lo pedido por las unidades que el central pudo surtir en 30 días."],
  ["Kardex", "Historial de movimientos de un insumo, con el saldo que queda después de cada uno."],
];

const STATES: [status: StatusKey, text: string][] = [
  ["agotado", "No hay existencia utilizable."],
  ["por-pedir", "La unidad bajó de su punto de reorden y no ha pedido."],
  ["en-camino", "Ya se pidió o ya viene un envío."],
  ["comprar", "El central debe generar una orden de compra."],
  ["suficiente", "Arriba del punto de reorden."],
  ["exceso", "Más de 30 días en unidades o 60 en el central."],
  ["pendiente", "Requisición pendiente de surtir."],
  ["surtida-parcial", "El central no tenía todo."],
  ["en-transito", "Envío u orden en camino."],
  ["vencido", "Lote vencido: hay que darlo de baja."],
];

const TO_CONFIRM = [
  "Si las compras son centralizadas o cada unidad compra.",
  "Los días de reorden y máximo de cada insumo, y si hay insumos críticos con reglas propias.",
  "Quién autoriza las requisiciones y si hay montos o insumos que requieren aprobación.",
  "Cómo registran hoy las entregas a las áreas: vale, receta, paciente o centro de costo.",
  "El formato de importación de ALPHA ERP y las claves equivalentes de insumos y almacenes.",
];

const DAY_NAMES = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const monthName = new Intl.DateTimeFormat("es-MX", { month: "long", timeZone: "UTC" });

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Guía de la demo, desde "?" en cualquier pantalla: recorrido de 8 pasos, cómo funciona y conceptos. */
export function GuideSheet() {
  const open = useUi((state) => state.guideOpen);
  const setOpen = useUi((state) => state.setGuideOpen);
  const setTourStep = useUi((state) => state.setTourStep);
  const router = useRouter();
  const { S } = useSnapshot();

  // La orden simulada con más retraso, si fue de 3 días o más.
  const late = useMemo(() => {
    const worst = S.purchaseOrders
      .filter((o) => o.status === "R" && !o.captured && o.receivedDay != null)
      .sort((x, y) => y.receivedDay! - y.etaDay - (x.receivedDay! - x.etaDay))[0];
    return worst && worst.receivedDay! - worst.etaDay >= 3 ? worst : null;
  }, [S]);

  const simulated = [
    "Insumos, costos, proveedores, unidades, áreas y personas son de ejemplo.",
    "El consumo sigue días y horarios de cada área, con más uso de pruebas respiratorias, cubrebocas y N95 desde finales de octubre.",
    "Las unidades piden en días fijos y el central surte al día siguiente; las compras se revisan los lunes.",
    ...(late
      ? [`La orden ${late.folio} de ${SUPPLIER_BY_KEY[late.supplier].name} llegó ${late.receivedDay! - late.etaDay} días tarde en ${monthName.format(dayToDate(late.receivedDay!))} y provocó faltantes en las unidades.`]
      : []),
    "Hay lotes comprados de más que vencieron, para mostrar bajas y alertas de caducidad.",
  ];

  function startTour(index: number) {
    setTourStep(index);
    setOpen(false);
    router.push(tourHref(TOUR[index]));
  }

  const network: [title: string, text: string][] = [
    [`${SUPPLIERS.length} proveedores`, "Entregan al central en 6 a 12 días."],
    ["Almacén Central", "Compra, guarda y surte. No entrega a áreas."],
    [`${UNITS.length} unidades`, UNITS.map((u) => `${u.shortName} pide ${u.requestDays.map((d) => DAY_NAMES[d]).join(", ")}`).join(" · ")],
    [`${AREAS.length} áreas`, AREAS.map((a) => a.name).join(", ")],
  ];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader className="gap-1 border-b p-5">
          <SheetTitle className="text-lg font-semibold">Guía de la demo</SheetTitle>
          <SheetDescription>Qué muestra, cómo está organizada y cómo presentarla en unos 10 minutos.</SheetDescription>
        </SheetHeader>
        <Tabs defaultValue="recorrido" className="min-h-0 flex-1 gap-0">
          <div className="border-b px-5 py-3">
            <TabsList className="h-auto! w-full">
              <TabsTrigger value="recorrido" className="min-h-11 md:min-h-9">Recorrido</TabsTrigger>
              <TabsTrigger value="demo" className="min-h-11 md:min-h-9">La demo</TabsTrigger>
              <TabsTrigger value="conceptos" className="min-h-11 md:min-h-9">Conceptos</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="recorrido" className="flex min-h-0 flex-col gap-5 overflow-y-auto p-5">
            <div className="flex flex-col gap-3">
              <p className="text-pretty text-muted-foreground">
                Ocho pasos que siguen un insumo desde que la unidad lo pide hasta que sale a ALPHA. El recorrido guiado deja una franja arriba de cada pantalla con lo que hay que mostrar.
              </p>
              <Button size="lg" onClick={() => startTour(0)} className="self-start">
                Iniciar el recorrido guiado
              </Button>
            </div>
            <ol aria-label="Pasos del recorrido" className="divide-y overflow-hidden rounded-xl border bg-card">
              {TOUR.map((step, index) => (
                <li key={step.place} className="flex items-center gap-3 px-4 py-3">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border text-label text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-medium">{step.place}</span>
                    <span className="text-label text-pretty text-muted-foreground">{step.text}</span>
                  </span>
                  <Button variant="outline" size="lg" aria-label={`Ir al paso ${index + 1}: ${step.place}`} onClick={() => startTour(index)} className="min-w-11">
                    Ir
                  </Button>
                </li>
              ))}
            </ol>
            <p className="text-label text-pretty text-muted-foreground">
              Después de cada registro aparece un aviso con Deshacer. Para volver a los datos originales, usa «Restablecer la demo» en el selector de espacio.
            </p>
          </TabsContent>

          <TabsContent value="demo" className="flex min-h-0 flex-col gap-7 overflow-y-auto p-5">
            <Section title="Qué es">
              <p className="text-pretty text-muted-foreground">
                Un sistema de control de almacenes para una red clínica, funcionando con datos simulados. Responde tres preguntas: cuánto se usa, dónde se usó y cuándo hay que comprar. Lo que captures se guarda solo en este navegador.
              </p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-y py-4">
                {[
                  ["13 semanas", `Hasta el ${formatDay(TODAY, "medium")}, el día de trabajo`],
                  [`${WAREHOUSES.length} almacenes`, "Un central y 4 unidades"],
                  [`${ITEMS.length} insumos`, "7 categorías, con lote y caducidad"],
                  [`${formatNumber(S.simulatedCount)} movimientos`, "Simulados día por día"],
                ].map(([value, note]) => (
                  <div key={value} className="flex flex-col">
                    <dt className="font-medium">{value}</dt>
                    <dd className="text-label text-muted-foreground">{note}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section title="Cómo está organizada la red">
              <ol className="flex flex-col gap-1.5">
                {network.map(([title, text], index) => (
                  <li key={title} className="flex flex-col gap-1.5">
                    {index > 0 && <ArrowDown aria-hidden className="mx-auto size-4 text-muted-foreground" />}
                    <div className="flex flex-col gap-0.5 rounded-lg border bg-card px-4 py-2.5">
                      <span className="font-medium">{title}</span>
                      <span className="text-label text-pretty text-muted-foreground">{text}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </Section>

            <Section title="El ciclo de abasto">
              <ol className="divide-y overflow-hidden rounded-xl border bg-card">
                {CYCLE.map(([step, who, document, effect], index) => (
                  <li key={step} className="flex gap-3 px-4 py-2.5">
                    <span aria-hidden className="w-4 shrink-0 text-label text-muted-foreground">{index + 1}</span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span>
                        <span className="font-medium">{step}</span> <span className="text-label text-muted-foreground">· {document}</span>
                      </span>
                      <span className="text-label text-muted-foreground">{who}</span>
                      <span className="text-label text-pretty">{effect}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </Section>

            <Section title="Espacios de trabajo">
              <ul className="flex flex-col gap-3">
                {SPACES.map(([role, name, text]) => (
                  <li key={role} className="flex flex-col gap-1.5">
                    <span className="font-medium">{name}</span>
                    <span className="text-pretty text-muted-foreground">{text}</span>
                    <Button asChild variant="outline" size="lg" className="self-start">
                      <Link href={screenHref(role, "inicio")} onClick={() => setOpen(false)}>
                        Entrar a {role === "norte" ? "Unidad Norte" : name}
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Qué es simulado">
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-pretty text-muted-foreground">
                {simulated.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </Section>

            <Section title="Qué hay que confirmar con el cliente">
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-pretty text-muted-foreground">
                {TO_CONFIRM.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </Section>
          </TabsContent>

          <TabsContent value="conceptos" className="flex min-h-0 flex-col gap-7 overflow-y-auto p-5">
            <Section title="Conceptos clave">
              <dl className="flex flex-col gap-3.5">
                {GLOSSARY.map(([term, text]) => (
                  <div key={term} className="flex flex-col gap-0.5">
                    <dt className="font-medium">{term}</dt>
                    <dd className="text-pretty text-muted-foreground">{text}</dd>
                  </div>
                ))}
              </dl>
            </Section>
            <Section title="Estados y colores">
              <dl className="flex flex-col gap-2.5">
                {STATES.map(([status, text]) => (
                  <div key={status} className="flex items-baseline gap-3">
                    <dt className="w-32 shrink-0">
                      <StatusBadge status={status} />
                    </dt>
                    <dd className="text-pretty text-muted-foreground">{text}</dd>
                  </div>
                ))}
              </dl>
            </Section>
            <Section title="Atajos">
              <p className="text-pretty text-muted-foreground">Con ⌘K o Ctrl+K puedes ir a un insumo, un folio o una pantalla, cambiar de espacio y deshacer el último registro.</p>
            </Section>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
