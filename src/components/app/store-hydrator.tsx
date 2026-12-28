"use client";

import { useEffect } from "react";
import { CONFIG_STORAGE_KEY, useConfig } from "@/lib/config-store";
import { STORAGE_KEY, useOperations } from "@/lib/store";

/**
 * Lee las capturas y la configuración guardadas en el navegador después del primer render.
 * El HTML estático trae los datos originales: si hay algo guardado, el contenido
 * se mantiene oculto hasta leerlo (ver CAPTURES_GUARD), para no mostrar cifras viejas.
 */
export function StoreHydrator() {
  useEffect(() => {
    void Promise.all([useOperations.persist.rehydrate(), useConfig.persist.rehydrate()]).finally(() => {
      delete document.documentElement.dataset.captures;
    });
  }, []);
  return null;
}

/** Script en línea: marca el documento antes de pintar si este navegador tiene capturas o configuración guardadas. */
export const CAPTURES_GUARD = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));if((s&&s.state&&s.state.ops&&s.state.ops.length)||localStorage.getItem(${JSON.stringify(CONFIG_STORAGE_KEY)}))document.documentElement.dataset.captures="1"}catch(e){}`;
