"use client";

import { cn } from "@/lib/utils";
import { useUi } from "@/lib/ui-store";

/**
 * Interruptor «Mostrar valor»: apagado por defecto, porque las cantidades van primero.
 * Vale para existencias y catálogo mientras dure la sesión.
 */
export function ValueSwitch({ className }: { className?: string }) {
  const showValue = useUi((state) => state.showValue);
  const setShowValue = useUi((state) => state.setShowValue);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={showValue}
      onClick={() => setShowValue(!showValue)}
      className={cn("group inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-sm outline-none md:min-h-9", className)}
    >
      <span
        aria-hidden
        className={cn(
          "flex h-5 w-9 items-center rounded-4xl border p-0.5 transition-colors group-focus-visible:ring-3 group-focus-visible:ring-ring/50",
          showValue ? "border-primary bg-primary" : "border-input bg-muted",
        )}
      >
        <span className={cn("size-3.5 rounded-4xl transition-transform motion-reduce:transition-none", showValue ? "translate-x-4 bg-primary-foreground" : "bg-muted-foreground")} />
      </span>
      Mostrar valor
    </button>
  );
}
