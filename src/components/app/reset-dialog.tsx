"use client";

import { toast } from "sonner";
import { formatNumber } from "@/lib/format";
import { useDrafts } from "@/lib/drafts";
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

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Restablecer la demo</DialogTitle>
          <DialogDescription>
            {count === 0
              ? "No hay registros capturados en este navegador. La demo ya está en sus datos originales."
              : `Se ${count === 1 ? "borrará 1 registro capturado" : `borrarán ${formatNumber(count)} registros capturados`} en este navegador y la demo volverá a sus datos originales. Esto no se puede deshacer.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancelar</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={count === 0}
            onClick={() => {
              reset();
              useDrafts.getState().clear();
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
