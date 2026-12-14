"use client";

import { useEffect } from "react";
import { useOperations } from "@/lib/store";

/** Lee las capturas guardadas en el navegador después del primer render. */
export function StoreHydrator() {
  useEffect(() => {
    void useOperations.persist.rehydrate();
  }, []);
  return null;
}
