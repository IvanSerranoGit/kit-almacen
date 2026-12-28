import { cn } from "@/lib/utils";
import type { ApprovalStatus, Issue, RequirementStatus, TransferStatus } from "@/lib/engine";

export type StatusTone = "danger" | "warning" | "info" | "success" | "neutral";

/**
 * Mapa único de estados. Es la única fuente de color de estado de la app:
 * el color nunca va solo, siempre con su texto.
 */
export const STATUS = {
  vencido: { label: "Vencido", tone: "danger" },
  rechazado: { label: "Rechazado", tone: "danger" },
  "con-diferencia": { label: "Con diferencia", tone: "danger" },
  "por-vencer": { label: "Por vencer", tone: "warning" },
  registrado: { label: "Registrado", tone: "warning" },
  "por-autorizar": { label: "Por autorizar", tone: "warning" },
  "en-revision": { label: "En revisión", tone: "warning" },
  "surtido-parcial": { label: "Surtido parcial", tone: "warning" },
  pendiente: { label: "Pendiente de reposición", tone: "warning" },
  autorizado: { label: "Autorizado", tone: "info" },
  "en-surtido": { label: "En surtido", tone: "info" },
  "en-transito": { label: "En tránsito", tone: "info" },
  surtido: { label: "Surtido", tone: "success" },
  recibido: { label: "Recibido", tone: "success" },
  repuesta: { label: "Repuesta", tone: "success" },
  aprobado: { label: "Aprobado", tone: "success" },
  "al-dia": { label: "Al día", tone: "success" },
  cerrado: { label: "Cerrado", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: StatusTone }>;

export type StatusKey = keyof typeof STATUS;

const REQUIREMENT_STATUS: Record<RequirementStatus, StatusKey> = {
  registered: "registrado",
  authorized: "autorizado",
  supplying: "en-surtido",
  partial: "surtido-parcial",
  supplied: "surtido",
  transit: "en-transito",
  received: "recibido",
  closed: "cerrado",
};
const TRANSFER_STATUS: Record<TransferStatus, StatusKey> = { transit: "en-transito", received: "recibido", difference: "con-diferencia" };
const ISSUE_STATUS: Record<NonNullable<Issue["status"]>, StatusKey> = { pending: "pendiente", transit: "en-transito", replenished: "repuesta" };
const APPROVAL_STATUS: Record<ApprovalStatus, StatusKey> = { pending: "por-autorizar", approved: "aprobado", rejected: "rechazado" };

export const requirementStatusKey = (status: RequirementStatus): StatusKey => REQUIREMENT_STATUS[status];
export const transferStatusKey = (status: TransferStatus): StatusKey => TRANSFER_STATUS[status];
export const issueStatusKey = (status: NonNullable<Issue["status"]>): StatusKey => ISSUE_STATUS[status];
export const approvalStatusKey = (status: ApprovalStatus): StatusKey => APPROVAL_STATUS[status];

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
