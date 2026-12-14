"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface CheckToggleProps {
  /** Nombre accesible: "Incluir Gasa estéril". */
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
  className?: string;
}

/** Casilla de selección con área táctil de 44 px en móvil. */
export function CheckToggle({ label, checked, onChange, className }: CheckToggleProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("group grid size-11 shrink-0 place-items-center rounded-lg outline-none md:size-7", className)}
    >
      <span
        className={cn(
          "grid size-5 place-items-center rounded-sm border transition-colors group-focus-visible:ring-3 group-focus-visible:ring-ring/50 md:size-4.5",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
        )}
      >
        {checked && <Check aria-hidden className="size-3.5" strokeWidth={2.5} />}
      </span>
    </button>
  );
}
