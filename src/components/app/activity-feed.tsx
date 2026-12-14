import {
  ClipboardCheck,
  ClipboardList,
  FileText,
  Forward,
  PackageCheck,
  ShoppingCart,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { WAREHOUSE_BY_KEY } from "@/lib/engine";
import { describeDocument, type DocumentEntry, type DocumentType } from "@/lib/activity";
import { formatDayTime } from "@/lib/format";

const ICON: Partial<Record<DocumentType, LucideIcon>> = {
  REQ: ClipboardList,
  ENV: Truck,
  RCU: PackageCheck,
  SAL: Forward,
  ENT: ShoppingCart,
  OC: ShoppingCart,
  AJS: ClipboardCheck,
  AJE: ClipboardCheck,
  DIF: TriangleAlert,
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface ActivityFeedProps {
  label: string;
  documents: DocumentEntry[];
  /** Muestra el almacén de cada documento (vistas de toda la red). */
  showWarehouse?: boolean;
}

/** Bitácora: cada documento registrado, con quién y cuándo. */
export function ActivityFeed({ label, documents, showWarehouse }: ActivityFeedProps) {
  return (
    <ul data-slot="activity-feed" aria-label={label} className="flex flex-col gap-4">
      {documents.map((doc) => {
        const Icon = ICON[doc.type] ?? FileText;
        return (
          <li key={doc.folio} className="flex gap-3">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-pretty">{describeDocument(doc)}</span>
              <span className="text-label text-muted-foreground">
                {capitalize(formatDayTime(doc.day, doc.minute))} · {doc.user}
                {showWarehouse ? ` · ${WAREHOUSE_BY_KEY[doc.warehouse].shortName}` : ""}
                {doc.captured ? " · capturado en la demo" : ""}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
