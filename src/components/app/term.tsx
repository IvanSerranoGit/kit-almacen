import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface TermProps {
  /** Explicación breve del término. */
  help: string;
  children: React.ReactNode;
}

/** Término técnico (reorden, máximo, alcanza…) con su explicación al pasar o enfocar. */
export function Term({ help, children }: TermProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="term rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 text-pretty">{help}</TooltipContent>
    </Tooltip>
  );
}
