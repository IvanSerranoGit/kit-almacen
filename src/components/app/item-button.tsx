"use client";

import { cn } from "@/lib/utils";
import { ITEM_BY_SKU } from "@/lib/engine";
import { useUi } from "@/lib/ui-store";

/** Nombre de un insumo que abre su kardex. Sin subrayado: se nota al pasar o enfocar. */
export function ItemButton({ sku, className }: { sku: string; className?: string }) {
  const openKardex = useUi((state) => state.openKardex);
  return (
    <button
      type="button"
      onClick={() => openKardex(sku)}
      aria-label={`Ver kardex de ${ITEM_BY_SKU[sku].name}`}
      className={cn(
        "rounded-sm text-left outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 max-md:flex max-md:min-h-11 max-md:items-center",
        className,
      )}
    >
      {ITEM_BY_SKU[sku].name}
    </button>
  );
}
