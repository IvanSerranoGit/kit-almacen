"use client";

import { useRef } from "react";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Evidencia opcional de una solicitud. En la demo solo se guarda el nombre del archivo. */
export function EvidenceField({ value, onChange }: { value: string | undefined; onChange(value: string | undefined): void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-label text-muted-foreground">Evidencia (opcional)</span>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="lg" variant="outline" onClick={() => input.current?.click()}>
          <Paperclip aria-hidden data-icon="inline-start" />
          {value ? "Cambiar archivo" : "Adjuntar foto o archivo"}
        </Button>
        {value && (
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate">{value}</span>
            <Button type="button" variant="ghost" size="icon-lg" aria-label={`Quitar ${value}`} onClick={() => onChange(undefined)} className="shrink-0 text-muted-foreground">
              <X aria-hidden />
            </Button>
          </span>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*,.pdf,.xlsx"
          aria-label="Archivo de evidencia"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) onChange(file.name);
          }}
        />
      </div>
      <span className="text-label text-muted-foreground">En la demo solo se guarda el nombre del archivo.</span>
    </div>
  );
}
