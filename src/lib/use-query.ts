"use client";

import { useSyncExternalStore } from "react";

const EVENT = "almacenes:query";

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(EVENT, onChange);
  };
};

/**
 * Parámetros de la dirección (`?ref=…&lote=…`), para abrir una consulta desde otra pantalla o compartirla.
 * En el HTML estático no hay parámetros: se leen en el navegador, sin romper la hidratación.
 */
export function useQuery(): URLSearchParams {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  return new URLSearchParams(search);
}

/** Cambia los parámetros sin navegar ni agregar una entrada al historial. */
export function replaceQuery(params: Record<string, string | undefined>): void {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) next.set(key, value);
  const query = next.toString();
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  window.dispatchEvent(new Event(EVENT));
}

/** Dirección de una pantalla con parámetros. */
export const withQuery = (href: string, params: Record<string, string | undefined>): string => {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) next.set(key, value);
  const query = next.toString();
  return query ? `${href}?${query}` : href;
};
