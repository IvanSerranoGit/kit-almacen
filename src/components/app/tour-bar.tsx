"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { TOUR, tourHref } from "@/lib/tour";
import { useUi } from "@/lib/ui-store";
import { Button } from "@/components/ui/button";

/** Recorrido guiado: franja sobre el contenido con el paso actual y los botones para avanzar. */
export function TourBar() {
  const step = useUi((state) => state.tourStep);
  const setStep = useUi((state) => state.setTourStep);
  const router = useRouter();
  const pathname = usePathname();
  if (step === null) return null;

  const current = TOUR[step];
  const last = step === TOUR.length - 1;
  const here = pathname.replace(/\/?$/, "/") === tourHref(current);
  const go = (index: number) => {
    setStep(index);
    router.push(tourHref(TOUR[index]));
  };

  return (
    <aside data-slot="tour-bar" aria-label="Recorrido guiado" className="mb-5 flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary-soft p-4 md:mb-6 md:flex-row md:items-center md:gap-5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-label font-medium text-primary">
          Recorrido · paso {step + 1} de {TOUR.length}
        </p>
        <p aria-live="polite" className="text-pretty">
          <span className="font-medium">{current.place}.</span> {current.text}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {!here && (
          <Button asChild variant="outline" size="lg" className="bg-card dark:bg-card">
            <Link href={tourHref(current)}>Ir al paso</Link>
          </Button>
        )}
        <Button variant="outline" size="lg" disabled={step === 0} onClick={() => go(step - 1)} className="bg-card dark:bg-card">
          Anterior
        </Button>
        <Button size="lg" onClick={() => (last ? setStep(null) : go(step + 1))}>
          {last ? "Terminar" : "Siguiente"}
        </Button>
        <Button variant="ghost" size="icon-lg" aria-label="Salir del recorrido" onClick={() => setStep(null)} className="ml-auto md:ml-0">
          <X aria-hidden />
        </Button>
      </div>
    </aside>
  );
}
