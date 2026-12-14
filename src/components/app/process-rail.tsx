import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ProcessStep {
  key: string;
  label: string;
  /** Etiqueta corta para móvil: "Surte" en lugar de "Central surte". */
  shortLabel?: string;
  icon: LucideIcon;
  /** Dato del paso: "1 por pedir", "Último: 30 nov". */
  caption?: string;
  /** Verdadero si el paso tiene algo por hacer hoy. */
  pending?: boolean;
  /** Pantalla del paso. Sin enlace, el paso es solo informativo. */
  href?: string;
}

interface ProcessRailProps extends Omit<React.ComponentProps<"nav">, "children"> {
  /** Nombre del proceso para lectores de pantalla. */
  label: string;
  steps: ProcessStep[];
}

/**
 * Riel del proceso de abasto: el elemento distintivo de la demo.
 * Paso con pendiente: nodo relleno en primario y su cifra. Paso al corriente: nodo hueco.
 */
export function ProcessRail({ label, steps, className, ...props }: ProcessRailProps) {
  return (
    <nav data-slot="process-rail" aria-label={label} className={cn("@container", className)} {...props}>
      <ol className="flex items-start">
        {steps.map((step, index) => {
          const last = index === steps.length - 1;
          const Icon = step.icon;
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  "relative z-10 grid size-8 shrink-0 place-items-center rounded-4xl border transition-colors",
                  step.pending
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground group-hover/step:border-input group-hover/step:text-foreground",
                )}
              >
                <Icon className="size-4" strokeWidth={1.75} />
              </span>
              <span className="flex min-w-0 flex-col @4xl:pt-px">
                <span className={cn("text-xs @4xl:text-sm", step.pending ? "font-medium text-foreground" : "text-foreground")}>
                  <span className="@4xl:hidden">{step.shortLabel ?? step.label}</span>
                  <span className="hidden @4xl:inline">{step.label}</span>
                </span>
                {step.caption && (
                  <span
                    className={cn(
                      "text-xs",
                      step.pending ? "font-medium text-primary" : "hidden text-muted-foreground @4xl:block",
                    )}
                  >
                    {step.pending && <span className="sr-only">Pendiente: </span>}
                    {step.caption}
                  </span>
                )}
              </span>
            </>
          );
          const stepClass =
            "group/step flex min-w-0 flex-col items-center gap-1.5 rounded-lg text-center outline-none @4xl:flex-row @4xl:items-start @4xl:gap-2.5 @4xl:text-left";
          return (
            <li
              key={step.key}
              className={cn("relative flex min-w-0 flex-1 basis-0 @4xl:basis-auto", last && "@4xl:flex-none")}
            >
              {step.href ? (
                <Link
                  href={step.href}
                  className={cn(stepClass, "w-full focus-visible:ring-3 focus-visible:ring-ring/50 @4xl:w-auto")}
                >
                  {body}
                </Link>
              ) : (
                <div className={cn(stepClass, "w-full @4xl:w-auto")}>{body}</div>
              )}
              {!last && (
                <span
                  aria-hidden
                  className="absolute top-4 right-[calc(-50%+1.25rem)] left-[calc(50%+1.25rem)] h-px bg-input/50 @4xl:static @4xl:mx-3 @4xl:mt-4 @4xl:min-w-4 @4xl:flex-1"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
