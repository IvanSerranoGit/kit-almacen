"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Tema claro por defecto (la demo se proyecta); el oscuro queda disponible. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
