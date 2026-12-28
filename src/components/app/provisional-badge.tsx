import { cn } from "@/lib/utils";

interface TagProps extends React.ComponentProps<"span"> {
  /** Texto distinto al de la etiqueta, por ejemplo "Ejemplo: por confirmar". */
  label?: string;
}

const tagClass = "inline-flex h-6 w-fit shrink-0 items-center rounded-4xl border px-2 text-xs font-medium whitespace-nowrap text-muted-foreground";

/**
 * Marca un valor provisional que DIART todavía no confirma.
 * Borde punteado y sin color de estado: no es una alerta, es una nota sobre el dato.
 */
export function ProvisionalBadge({ label = "Por confirmar", className, ...props }: TagProps) {
  return (
    <span data-slot="provisional-badge" className={cn(tagClass, "border-dashed border-input", className)} {...props}>
      {label}
    </span>
  );
}

/** Marca lo que DIART dejó para la etapa 2 del producto (Compras). */
export function StageBadge({ label = "Etapa 2", className, ...props }: TagProps) {
  return (
    <span data-slot="stage-badge" className={cn(tagClass, "border-border bg-muted", className)} {...props}>
      {label}
    </span>
  );
}
