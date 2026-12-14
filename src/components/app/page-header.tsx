import { HelpHint, type HelpItem } from "@/components/app/help-hint";

interface PageHeaderProps {
  /** Título en una sola línea. */
  title: string;
  /** El hallazgo o la instrucción del día, en una línea. */
  description?: React.ReactNode;
  help?: HelpItem[];
  /** Acción principal: en el encabezado en escritorio y fija abajo en móvil. */
  action?: React.ReactNode;
  /** Resumen de la captura junto a la acción: "8 renglones · 1 con diferencia". */
  actionNote?: React.ReactNode;
}

/** Encabezado de pantalla. Las pantallas no colocan la acción principal a mano. */
export function PageHeader({ title, description, help, action, actionNote }: PageHeaderProps) {
  return (
    <>
      <div data-slot="page-header" className="flex items-start justify-between gap-4 pb-6">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-1">
            <h1 className="text-2xl font-semibold">{title}</h1>
            {help && <HelpHint items={help} />}
          </div>
          {description && <p className="text-pretty text-muted-foreground">{description}</p>}
        </div>
        {action && (
          <div className="hidden shrink-0 flex-col items-end gap-1.5 md:flex">
            {action}
            {actionNote && <p className="text-label text-muted-foreground">{actionNote}</p>}
          </div>
        )}
      </div>
      {action && (
        <div
          data-slot="page-action-bar"
          className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 flex flex-col gap-2 border-t bg-background p-3 md:hidden [&>button]:w-full"
        >
          {actionNote && <p className="text-center text-label text-muted-foreground">{actionNote}</p>}
          {action}
        </div>
      )}
    </>
  );
}
