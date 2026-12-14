"use client";

import { TriangleAlert } from "lucide-react";
import { useOperations } from "@/lib/store";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";

/** Estado de error de una pantalla: reintentar o volver a los datos originales. */
export function ErrorScreen({ retry }: { retry: () => void }) {
  const captured = useOperations((state) => state.ops.length);
  const reset = () => {
    useOperations.getState().reset();
    retry();
  };

  return (
    <div role="alert" className="rounded-xl border bg-card">
      <EmptyState
        icon={TriangleAlert}
        title="No se pudo mostrar esta pantalla"
        description={
          captured
            ? "Intenta de nuevo. Si sigue igual, restablece la demo: se borran los registros capturados en este navegador y vuelven los datos originales."
            : "Intenta de nuevo. Si sigue igual, recarga la página."
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="lg" onClick={retry}>
              Reintentar
            </Button>
            {captured > 0 && (
              <Button size="lg" variant="outline" onClick={reset}>
                Restablecer la demo
              </Button>
            )}
          </div>
        }
      />
    </div>
  );
}
