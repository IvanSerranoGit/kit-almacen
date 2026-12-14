import { cn } from "@/lib/utils";
import type { RequisitionStatus, StockStatus, TransitStatus } from "@/lib/engine";

export type StatusTone = "danger" | "warning" | "info" | "success" | "neutral";

/**
 * Mapa único de estados (docs/04-plan.md §3.1). Es la única fuente de color
 * de estado de la app: el color nunca va solo, siempre con su texto.
 */
export const STATUS = {
  agotado: { label: "Agotado", tone: "danger" },
  vencido: { label: "Vencido", tone: "danger" },
  "por-pedir": { label: "Por pedir", tone: "warning" },
  comprar: { label: "Comprar", tone: "warning" },
  pendiente: { label: "Pendiente", tone: "warning" },
  "surtida-parcial": { label: "Surtida parcial", tone: "warning" },
  "por-vencer": { label: "Por vencer", tone: "warning" },
  "en-camino": { label: "En camino", tone: "info" },
  "en-transito": { label: "En tránsito", tone: "info" },
  suficiente: { label: "Suficiente", tone: "success" },
  surtida: { label: "Surtida", tone: "success" },
  recibido: { label: "Recibido", tone: "success" },
  exceso: { label: "Exceso", tone: "neutral" },
  "sin-uso": { label: "Sin uso", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: StatusTone }>;

export type StatusKey = keyof typeof STATUS;

const STOCK_STATUS: Record<StockStatus, StatusKey> = {
  ago: "agotado",
  ped: "por-pedir",
  cam: "en-camino",
  com: "comprar",
  ok: "suficiente",
  exc: "exceso",
  na: "sin-uso",
};
const REQUISITION_STATUS: Record<RequisitionStatus, StatusKey> = {
  P: "pendiente",
  S: "surtida",
  X: "surtida-parcial",
};
const TRANSIT_STATUS: Record<TransitStatus, StatusKey> = {
  T: "en-transito",
  R: "recibido",
};

export const stockStatusKey = (status: StockStatus): StatusKey => STOCK_STATUS[status];
export const requisitionStatusKey = (status: RequisitionStatus): StatusKey => REQUISITION_STATUS[status];
export const transitStatusKey = (status: TransitStatus): StatusKey => TRANSIT_STATUS[status];

const TONE_CLASS: Record<StatusTone, { badge: string; dot: string }> = {
  danger: { badge: "bg-danger-soft text-danger-foreground", dot: "bg-danger" },
  warning: { badge: "bg-warning-soft text-warning-foreground", dot: "bg-warning" },
  info: { badge: "bg-info-soft text-info-foreground", dot: "bg-info" },
  success: { badge: "bg-success-soft text-success-foreground", dot: "bg-success" },
  neutral: { badge: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
};

interface StatusBadgeProps extends React.ComponentProps<"span"> {
  status: StatusKey;
  /** Texto distinto al del mapa, por ejemplo "Vence en 12 días". */
  label?: string;
}

export function StatusBadge({ status, label, className, ...props }: StatusBadgeProps) {
  const { label: defaultLabel, tone } = STATUS[status];
  const tones = TONE_CLASS[tone];
  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-4xl px-2 text-xs font-medium whitespace-nowrap",
        tones.badge,
        className,
      )}
      {...props}
    >
      <span aria-hidden className={cn("size-1.5 rounded-4xl", tones.dot)} />
      {label ?? defaultLabel}
    </span>
  );
}
