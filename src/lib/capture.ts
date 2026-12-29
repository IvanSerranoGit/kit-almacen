// Registrar una captura: guarda las operaciones y avisa con la opción de deshacer.

import { toast } from "sonner";
import { plural } from "@/lib/format";
import { useConfig } from "@/lib/config-store";
import { isOffline, useConnection } from "@/lib/connection-store";
import { currentMinute } from "@/lib/format";
import { ROLE_BY_KEY, isRoleKey, type Role } from "@/lib/navigation";
import { snapshotOf, useOperations, type NewOperation, type Snapshot } from "@/lib/store";

/** Espacio abierto en el navegador: cada espacio hace de dispositivo. */
function currentRole(): Role | undefined {
  const key = typeof window === "undefined" ? "" : window.location.pathname.split("/")[1];
  return isRoleKey(key) ? ROLE_BY_KEY[key] : undefined;
}

const pruneQueue = () => useConnection.getState().keep(new Set(useOperations.getState().ops.map((op) => op.group!)));

/** Envía la cola de un espacio. Lo que ya no procede (por ejemplo, la existencia cambió) se descarta y se avisa. */
export function syncQueue(role: string): void {
  const groups = useConnection.getState().queue.filter((q) => q.role === role).map((q) => q.group);
  if (!groups.length) return;
  const { rejected } = useOperations.getState().sync(groups);
  useConnection.getState().remove(groups);
  if (rejected) toast.warning(`${groups.length} ${plural(groups.length, "registro enviado", "registros enviados")}; ${rejected} ${plural(rejected, "operación no procedió", "operaciones no procedieron")}`, { description: "La existencia cambió mientras no había conexión. Revisa y captura de nuevo." });
  else toast.success(`${groups.length} ${plural(groups.length, "registro sincronizado", "registros sincronizados")}`, { description: "Ya lo ven los demás perfiles." });
}

interface CaptureOptions {
  /** Mensaje del aviso; recibe el estado ya con la captura para citar el folio creado. */
  message: string | ((snapshot: Snapshot) => string);
  description?: string;
}

/** Deshace el último registro y lo avisa. */
export function undoLast() {
  if (useOperations.getState().undo()) toast("Se deshizo el último registro");
  else toast("No hay registros capturados");
  pruneQueue();
}

/**
 * Registra las operaciones como un solo grupo. Devuelve falso si ninguna
 * procedió (por ejemplo, por falta de existencia).
 */
export function capture(ops: NewOperation[], { message, description }: CaptureOptions): boolean {
  const { rejected, group } = useOperations.getState().addOps(ops);
  if (rejected >= ops.length) {
    toast.error("No se registró: no hay existencia suficiente.");
    return false;
  }
  const text = typeof message === "string" ? message : message(snapshotOf(useOperations.getState().ops));
  const role = currentRole();
  const offline = role ? isOffline(role, useConfig.getState().config, useConnection.getState().offline) : false;
  if (role && offline) useConnection.getState().enqueue({ group, role: role.key, label: text, minute: currentMinute() });
  toast.success(text, {
    description: rejected
      ? `${rejected} ${plural(rejected, "registro no procedió", "registros no procedieron")} por falta de existencia.`
      : offline
        ? "Sin conexión: quedó guardado en este dispositivo y se enviará al reconectar."
        : description,
    action: { label: "Deshacer", onClick: undoLast },
  });
  return true;
}
