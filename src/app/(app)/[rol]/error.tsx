"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/components/app/error-screen";

// El error se muestra dentro de la app: la navegación sigue disponible.
export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <ErrorScreen retry={retry} />;
}
