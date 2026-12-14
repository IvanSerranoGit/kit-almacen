"use client";

import { useEffect } from "react";
import { STORAGE_KEY, useOperations } from "@/lib/store";

/**
 * Lee las capturas guardadas en el navegador después del primer render.
 * El HTML estático trae los datos originales: si hay capturas, el contenido
 * se mantiene oculto hasta leerlas (ver CAPTURES_GUARD), para no mostrar cifras viejas.
 */
export function StoreHydrator() {
  useEffect(() => {
    void Promise.resolve(useOperations.persist.rehydrate()).finally(() => {
      delete document.documentElement.dataset.captures;
    });
  }, []);
  return null;
}

/** Script en línea: marca el documento antes de pintar si este navegador tiene capturas guardadas. */
export const CAPTURES_GUARD = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));if(s&&s.state&&s.state.ops&&s.state.ops.length)document.documentElement.dataset.captures="1"}catch(e){}`;
