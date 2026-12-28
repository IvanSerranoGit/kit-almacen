import { Check } from "lucide-react";
import { formatDayTime } from "@/lib/format";
import type { TimelineStep } from "@/lib/picking";
import { cn } from "@/lib/utils";

/** Línea de tiempo de un documento: cada paso con su folio ligado, quién y cuándo, y lo que falta. */
export function DocumentTimeline({ steps, label, className }: { steps: TimelineStep[]; label: string; className?: string }) {
  return (
    <ol data-slot="document-timeline" aria-label={label} className={cn("flex flex-col", className)}>
      {steps.map((step, index) => (
        <li key={step.key} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3">
          <span aria-hidden className="relative flex justify-center">
            {index < steps.length - 1 && <span className={cn("absolute top-5 bottom-[-0.125rem] w-px", step.state === "done" ? "bg-primary/40" : "bg-border")} />}
            <span
              className={cn(
                "relative mt-0.5 grid size-5 place-items-center rounded-4xl border",
                step.state === "done" && "border-primary bg-primary text-primary-foreground",
                step.state === "current" && "border-primary bg-card",
                step.state === "todo" && "border-input bg-card",
              )}
            >
              {step.state === "done" && <Check className="size-3" strokeWidth={3} />}
              {step.state === "current" && <span className="size-2 rounded-4xl bg-primary" />}
            </span>
          </span>
          <span className={cn("flex min-w-0 flex-col gap-0.5 pb-5", index === steps.length - 1 && "pb-0")}>
            <span className={cn("flex flex-wrap items-baseline gap-x-2", step.state === "todo" ? "text-muted-foreground" : "font-medium")}>
              <span className="sr-only">{step.state === "done" ? "Hecho: " : step.state === "current" ? "Ahora: " : "Falta: "}</span>
              {step.title}
              {step.folio && <span className="font-normal text-muted-foreground">{step.folio}</span>}
            </span>
            {step.detail && <span className="text-label text-pretty text-muted-foreground">{step.detail}</span>}
            {step.stamp && (
              <span className="text-label text-muted-foreground">
                {formatDayTime(step.stamp.day, step.stamp.minute)} · {step.stamp.user}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
