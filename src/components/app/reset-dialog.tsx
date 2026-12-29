"use client";

import { useConnection } from "@/lib/connection-store";
import { toast } from "sonner";
import { formatNumber } from "@/lib/format";
import { isCatalogChanged, useCatalogStore } from "@/lib/catalog-store";
import { isConfigChanged, useConfig } from "@/lib/config-store";
import { useOperations } from "@/lib/store";
import { useUi } from "@/lib/ui-store";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Único diálogo de confirmación de la app: restablecer no se puede deshacer. */
export function ResetDialog() {
  const open = useUi((state) => state.resetOpen);
  const setOpen = useUi((state) => state.setResetOpen);
  const count = useOperations((state) => state.ops.length);
  const reset = useOperations((state) => state.reset);
  const configChanged = useConfig((state) => isConfigChanged(state.config));
  const catalogChanged = useCatalogStore(isCatalogChanged);
  const changed = configChanged || catalogChanged;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Restablecer la demo</DialogTitle>
          <DialogDescription>
            {count === 0 && !changed
              ? "No hay registros capturados, valores cambiados ni cargas importadas en este navegador. La demo ya está en sus datos originales."
              : `${count === 0 ? "No hay registros capturados" : count === 1 ? "Se borrará 1 registro capturado" : `Se borrarán ${formatNumber(count)} registros capturados`} en este navegador${configChanged ? " y la configuración volverá a sus valores provisionales" : ""}${catalogChanged ? "; también se quitan los artículos y las cargas importadas" : ""}. Esto no se puede deshacer.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancelar</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={count === 0 && !changed}
            onClick={() => {
              reset();
              useConfig.getState().reset();
              useCatalogStore.getState().reset();
              useConnection.getState().reset();
              setOpen(false);
              toast("La demo volvió a sus datos originales");
            }}
          >
            Restablecer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
