"use client";

import { CloudUpload, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { syncQueue } from "@/lib/capture";
import { useConfig } from "@/lib/config-store";
import { isOffline, useConnection } from "@/lib/connection-store";
import { countOf, formatMinute, formatNumber } from "@/lib/format";
import type { Role } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { CheckToggle } from "@/components/app/check-toggle";
import { ProvisionalBadge } from "@/components/app/provisional-badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const CONNECTIVITY: Record<string, string> = { fixed: "Internet fijo", cellular: "Datos celulares", offline: "Sin internet" };

/**
 * Estado de conexión del espacio. Sin conexión, lo capturado se queda en este dispositivo
 * y se envía al reconectar. «Simular sin conexión» permite probarlo en cualquier sede.
 */
export function ConnectionStatus({ role }: { role: Role }) {
  const config = useConfig((state) => state.config);
  const overrides = useConnection((state) => state.offline);
  const setOffline = useConnection((state) => state.setOffline);
  const all = useConnection((state) => state.queue);
  const queue = all.filter((q) => q.role === role.key);
  const offline = isOffline(role, config, overrides);
  const connectivity = role.site ? config.sites[role.site].connectivity : "fixed";
  const status = offline ? "Sin conexión" : "En línea";
  const waiting = queue.length ? `${countOf(queue.length, "registro", "registros")} por enviar` : "nada por enviar";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="lg" data-slot="connection-status" data-offline={offline || undefined} aria-label={`Conexión: ${status.toLowerCase()}, ${waiting}`} className={cn("min-w-11 gap-1.5 px-2 max-md:px-2!", offline ? "text-warning-foreground" : "text-muted-foreground")}>
          {offline ? <WifiOff aria-hidden /> : <Wifi aria-hidden />}
          {offline && <span className="hidden text-sm font-medium lg:inline">Sin conexión</span>}
          {queue.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-4xl bg-warning-soft px-1.5 text-xs font-medium text-warning-foreground">{formatNumber(queue.length)}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 font-semibold">
            <span aria-hidden className={cn("size-2 rounded-4xl", offline ? "bg-warning" : "bg-success")} />
            {status}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted-foreground">
            {role.title}: {CONNECTIVITY[connectivity].toLowerCase()} <ProvisionalBadge />
          </p>
          <p className="text-label text-pretty text-muted-foreground">{offline ? "Lo que captures se guarda en este dispositivo. Los demás perfiles lo verán cuando se envíe." : "Lo que captures llega al momento a los demás perfiles."}</p>
        </div>

        <div className="flex items-center gap-1">
          <CheckToggle
            label="Simular sin conexión"
            checked={offline}
            onChange={(next) => {
              setOffline(role.key, next);
              if (next) toast("Sin conexión: lo que captures se guardará en este dispositivo");
              else if (queue.length) syncQueue(role.key);
              else toast("En línea de nuevo");
            }}
          />
          <span aria-hidden>Simular sin conexión</span>
        </div>

        <div className="flex flex-col gap-2 border-t pt-3">
          <p className="text-label font-medium text-muted-foreground first-letter:uppercase">{waiting}</p>
          {queue.length > 0 && (
            <ul aria-label="Registros por enviar" className="flex max-h-48 flex-col gap-2 overflow-y-auto">
              {queue.map((item) => (
                <li key={item.group} className="flex flex-col gap-0.5">
                  <span className="text-pretty">{item.label}</span>
                  <span className="text-label text-muted-foreground">Capturado a las {formatMinute(item.minute)}</span>
                </li>
              ))}
            </ul>
          )}
          {queue.length > 0 && (
            <Button size="lg" disabled={offline} onClick={() => syncQueue(role.key)} className="md:h-9">
              <CloudUpload aria-hidden data-icon="inline-start" />
              Sincronizar ahora
            </Button>
          )}
          {queue.length > 0 && offline && <p className="text-label text-pretty text-muted-foreground">Se envía solo al recuperar la conexión: apaga «Simular sin conexión».</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
