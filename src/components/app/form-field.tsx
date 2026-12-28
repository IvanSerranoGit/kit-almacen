"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

interface FormFieldProps {
  label: React.ReactNode;
  /** Ayuda breve bajo el campo. */
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  children(id: string, describedBy: string | undefined): React.ReactNode;
}

/** Campo de formulario: etiqueta visible, ayuda y error ligados al control. */
export function FormField({ label, hint, error, className, children }: FormFieldProps) {
  const id = useId();
  const noteId = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id} className="text-label font-normal text-muted-foreground">
        {label}
      </Label>
      {children(id, error || hint ? noteId : undefined)}
      {error ? (
        <p id={noteId} role="alert" className="text-label text-danger-foreground">
          {error}
        </p>
      ) : (
        hint && (
          <p id={noteId} className="text-label text-pretty text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Clase de los campos de texto de captura: 44 px en móvil. */
export const fieldClass = "h-11 bg-card text-base md:h-9 md:text-sm dark:bg-card";
