// Registrar una captura: guarda las operaciones y avisa con la opción de deshacer.

import { toast } from "sonner";
import { plural } from "@/lib/format";
import { snapshotOf, useOperations, type NewOperation, type Snapshot } from "@/lib/store";

interface CaptureOptions {
  /** Mensaje del aviso; recibe el estado ya con la captura para citar el folio creado. */
  message: string | ((snapshot: Snapshot) => string);
  description?: string;
}

/** Deshace el último registro y lo avisa. */
export function undoLast() {
  if (useOperations.getState().undo()) toast("Se deshizo el último registro");
  else toast("No hay registros capturados");
}

/**
 * Registra las operaciones como un solo grupo. Devuelve falso si ninguna
 * procedió (por ejemplo, por falta de existencia).
 */
export function capture(ops: NewOperation[], { message, description }: CaptureOptions): boolean {
  const { rejected } = useOperations.getState().addOps(ops);
  if (rejected >= ops.length) {
    toast.error("No se registró: no hay existencia suficiente.");
    return false;
  }
  const text = typeof message === "string" ? message : message(snapshotOf(useOperations.getState().ops));
  toast.success(text, {
    description: rejected
      ? `${rejected} ${plural(rejected, "registro no procedió", "registros no procedieron")} por falta de existencia.`
      : description,
    action: { label: "Deshacer", onClick: undoLast },
  });
  return true;
}
