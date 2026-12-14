"use client";

import { useMediaQuery } from "@/hooks/use-media-query";
import { Toaster } from "@/components/ui/sonner";

/** Avisos de 8 segundos, para alcanzar a deshacer: abajo en escritorio; arriba en móvil, para no tapar la acción fija ni la barra inferior. */
export function AppToaster() {
  const mobile = useMediaQuery("(max-width: 767px)");
  return (
    <Toaster
      position={mobile ? "top-center" : "bottom-center"}
      duration={8000}
      visibleToasts={mobile ? 1 : 3}
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          actionButton: "bg-primary! text-primary-foreground! h-11! px-4! md:h-8! md:px-3! font-medium!",
        },
      }}
    />
  );
}
