import { ClipboardCheck, ClipboardList, PackageCheck, ShoppingCart, Stamp, Stethoscope, TriangleAlert, Truck, type LucideIcon } from "lucide-react";
import { SITE_BY_KEY } from "@/lib/engine";
import type { ActivityEntry, ActivityType } from "@/lib/activity";
import { formatDayTime } from "@/lib/format";

const ICON: Record<ActivityType, LucideIcon> = {
  requirement: ClipboardList,
  authorization: Stamp,
  supply: Truck,
  reception: PackageCheck,
  difference: TriangleAlert,
  remission: Stethoscope,
  issue: Stethoscope,
  count: ClipboardCheck,
  adjustment: Stamp,
  purchase: ShoppingCart,
  "purchase-receipt": ShoppingCart,
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface ActivityFeedProps {
  label: string;
  entries: ActivityEntry[];
  /** Muestra la sede de cada registro (vistas de toda la red). */
  showSite?: boolean;
}

/** Bitácora: cada documento registrado, con quién y cuándo. */
export function ActivityFeed({ label, entries, showSite }: ActivityFeedProps) {
  return (
    <ul data-slot="activity-feed" aria-label={label} className="flex flex-col gap-4">
      {entries.map((entry) => {
        const Icon = ICON[entry.type];
        return (
          <li key={entry.key} className="flex gap-3">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-pretty">{entry.text}</span>
              <span className="text-label text-muted-foreground">
                {capitalize(formatDayTime(entry.day, entry.minute))} · {entry.user}
                {showSite ? ` · ${SITE_BY_KEY[entry.site].shortName}` : ""}
                {entry.captured ? " · capturado en la demo" : ""}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
