"use client";

import { useMemo } from "react";
import { useCatalog } from "@/lib/catalog-store";
import { useConfig } from "@/lib/config-store";
import { ITEMS, TODAY, type SiteKey } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { allocated, suggestLots, toPickLines, type Allocation } from "@/lib/picking";
import { useSnapshot } from "@/lib/store";
import { ItemPicker } from "@/components/app/item-picker";
import { PickLine } from "@/components/app/pick-line";

export interface StockLine {
  ref: string;
  allocation: Allocation;
}

/** Renglones por lote listos para una operación. */
export const pickLinesOf = (lines: StockLine[]) => lines.flatMap((l) => toPickLines(l.ref, l.allocation));
export const piecesOfLines = (lines: StockLine[]) => lines.reduce((t, l) => t + allocated(l.allocation), 0);

interface StockLinesProps {
  /** Sede de donde salen las piezas. */
  site: SiteKey;
  lines: StockLine[];
  onChange(lines: StockLine[]): void;
  /** Nombre de la lista para lectores de pantalla. */
  label: string;
}

/** Captura de piezas que salen de una sede: buscador de artículos con existencia y elección de lote por renglón. */
export function StockLines({ site, lines, onChange, label }: StockLinesProps) {
  const { S } = useSnapshot();
  const catalog = useCatalog();
  const ranges = useConfig((state) => state.config.expiryRanges);
  const options = useMemo(
    () =>
      ITEMS.flatMap((item) => {
        const stock = S.usable(site, item.ref, TODAY);
        return stock ? [{ ref: item.ref, description: catalog.itemOf(item.ref).description, note: `${formatNumber(stock)} ${stock === 1 ? "disponible" : "disponibles"}` }] : [];
      }),
    [S, site, catalog],
  );
  const used = useMemo(() => new Set(lines.map((l) => l.ref)), [lines]);

  return (
    <div className="flex flex-col gap-3">
      {lines.length > 0 && (
        <ul aria-label={label} className="divide-y overflow-hidden rounded-xl border bg-card">
          {lines.map((line) => (
            <PickLine
              key={line.ref}
              reference={line.ref}
              description={catalog.itemOf(line.ref).description}
              lots={S.lotsOf(site, line.ref)}
              allocation={line.allocation}
              ranges={ranges}
              onChange={(allocation) => onChange(lines.map((l) => (l.ref === line.ref ? { ...l, allocation } : l)))}
              onRemove={() => onChange(lines.filter((l) => l.ref !== line.ref))}
            />
          ))}
        </ul>
      )}
      <div>
        <ItemPicker
          options={options}
          exclude={used}
          label={lines.length ? "Agregar otro artículo" : "Agregar artículo"}
          empty="Ningún artículo con existencia vigente coincide."
          variant={lines.length ? "outline" : "secondary"}
          onPick={(ref) => onChange([...lines, { ref, allocation: suggestLots(S.lotsOf(site, ref), 1) }])}
        />
      </div>
    </div>
  );
}
