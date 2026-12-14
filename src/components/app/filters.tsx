"use client";

import { useId } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const labelClass = "text-label font-normal text-muted-foreground";

/** Fila de filtros de una consulta: se acomoda en dos columnas en móvil. */
export function FilterBar({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="search" aria-label={label} className="grid grid-cols-2 items-end gap-3 pb-4 md:flex md:flex-wrap">
      {children}
    </div>
  );
}

interface FilterSelectProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: NoInfer<T>) => void;
  options: { value: NoInfer<T>; label: string }[];
  className?: string;
}

/** Filtro de lista con etiqueta visible. */
export function FilterSelect<T extends string>({ label, value, onChange, options, className }: FilterSelectProps<T>) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id} className={labelClass}>
        {label}
      </Label>
      <Select value={value} onValueChange={(next) => onChange(next as T)}>
        <SelectTrigger id={id} className="w-full bg-card data-[size=default]:h-9 md:min-w-40 dark:bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} className="min-h-11 md:min-h-8">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface FilterInputProps extends Omit<React.ComponentProps<typeof Input>, "onChange" | "value"> {
  label: string;
  value: string;
  onChange(value: string): void;
  wrapperClassName?: string;
}

/** Filtro de texto o fecha con etiqueta visible. */
export function FilterInput({ label, value, onChange, wrapperClassName, className, type = "text", ...props }: FilterInputProps) {
  const id = useId();
  const search = type === "search";
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", wrapperClassName)}>
      <Label htmlFor={id} className={labelClass}>
        {label}
      </Label>
      <div className="relative">
        {search && <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />}
        <Input
          id={id}
          type={type}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          className={cn("h-9 bg-card text-base md:text-sm dark:bg-card", search && "pl-8", className)}
          {...props}
        />
      </div>
    </div>
  );
}
