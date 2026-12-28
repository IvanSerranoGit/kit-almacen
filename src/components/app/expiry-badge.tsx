import { formatDaysLeft } from "@/lib/format";
import { StatusBadge } from "@/components/app/status-badge";

interface ExpiryBadgeProps {
  /** Días para caducar (negativo si ya venció). */
  daysLeft: number;
  /** Rango de aviso en que cae el lote: 0 vencido, null fuera de los rangos. */
  range: number | null;
  /** Texto corto («Vencido», «Por vencer») en lugar de los días. */
  short?: boolean;
  className?: string;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Estado de caducidad de un lote. Fuera de los rangos de aviso no pinta nada: no es una alerta. */
export function ExpiryBadge({ daysLeft, range, short, className }: ExpiryBadgeProps) {
  if (range === null) return null;
  return <StatusBadge className={className} status={range === 0 ? "vencido" : "por-vencer"} label={short ? undefined : capitalize(formatDaysLeft(daysLeft))} />;
}
