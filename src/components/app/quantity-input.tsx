"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuantityInputProps {
  /** Nombre accesible: "Cantidad de Jeringa 5 ml". */
  label: string;
  value: number;
  onChange(value: number): void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  /** Marca el campo con error (por ejemplo, más de lo disponible). */
  invalid?: boolean;
  /** `id` del texto que explica el error. */
  describedBy?: string;
  id?: string;
  className?: string;
}

const stepButton =
  "grid w-11 shrink-0 place-items-center text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground active:bg-secondary disabled:pointer-events-none disabled:opacity-40 md:w-9";

/** Cantidad con botones − y +, teclado numérico y flechas arriba y abajo. */
export function QuantityInput({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  disabled,
  invalid,
  describedBy,
  id,
  className,
}: QuantityInputProps) {
  // Mientras se escribe se conserva el texto tal cual (puede quedar vacío).
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const commit = (n: number) => {
    const next = clamp(n);
    if (next !== value) onChange(next);
  };

  return (
    <div
      data-slot="quantity-input"
      role="group"
      aria-label={label}
      data-invalid={invalid || undefined}
      className={cn(
        "inline-flex h-11.5 w-fit items-stretch overflow-hidden rounded-lg border border-input bg-card transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-9",
        invalid && "border-destructive focus-within:border-destructive focus-within:ring-destructive/20",
        disabled && "opacity-50",
        className,
      )}
    >
      <button
        type="button"
        aria-label="Quitar uno"
        className={stepButton}
        disabled={disabled || value <= min}
        onClick={() => commit(value - step)}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        value={draft ?? String(value)}
        onFocus={(event) => {
          setDraft(String(value));
          event.currentTarget.select();
        }}
        onChange={(event) => {
          const text = event.currentTarget.value.replace(/[^\d]/g, "");
          setDraft(text);
          if (text !== "") commit(Number(text));
        }}
        onBlur={() => {
          if (draft === "") commit(min);
          setDraft(null);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          const next = clamp(value + (event.key === "ArrowUp" ? step : -step));
          setDraft(String(next));
          commit(next);
        }}
        className="w-14 min-w-0 border-x border-border bg-transparent px-1 text-center text-base font-medium text-foreground outline-none md:w-12 md:text-sm"
      />
      <button
        type="button"
        aria-label="Agregar uno"
        className={stepButton}
        disabled={disabled || value >= max}
        onClick={() => commit(value + step)}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}
