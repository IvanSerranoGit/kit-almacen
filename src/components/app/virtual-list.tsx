"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { cn } from "@/lib/utils";

interface VirtualListProps<T> {
  rows: T[];
  /** Nombre de la lista para lectores de pantalla. */
  label: string;
  getKey(row: T): string | number;
  children(row: T, index: number): React.ReactNode;
  /** Encabezado de columnas (solo decorativo; cada renglón se lee completo). */
  header?: React.ReactNode;
  /** Alto estimado de un renglón, en px. */
  estimate?: number;
  className?: string;
}

/**
 * Lista larga que solo dibuja los renglones visibles. La página es la que se desplaza:
 * se virtualiza contra la ventana, así no hay un scroll dentro de otro.
 */
export function VirtualList<T>({ rows, label, getKey, children, header, estimate = 64, className }: VirtualListProps<T>) {
  const list = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setMargin(Math.round((list.current?.getBoundingClientRect().top ?? 0) + window.scrollY));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // Lo de arriba (filtros, avisos) puede cambiar de alto cuando cambian los renglones.
  }, [rows]);
  const virtualizer = useWindowVirtualizer({ count: rows.length, estimateSize: () => estimate, overscan: 10, scrollMargin: margin });

  return (
    <div data-slot="virtual-list" className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      {header}
      <div ref={list} role="list" aria-label={label} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((virtual) => {
          const row = rows[virtual.index];
          return (
            <div
              key={getKey(row)}
              role="listitem"
              data-index={virtual.index}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 w-full border-b"
              style={{ transform: `translateY(${virtual.start - virtualizer.options.scrollMargin}px)` }}
            >
              {children(row, virtual.index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
