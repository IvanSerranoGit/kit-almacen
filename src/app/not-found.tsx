import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { screenHref } from "@/lib/navigation";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center p-4">
      <h1 className="sr-only">Página no encontrada</h1>
      <div className="rounded-xl border bg-card">
        <EmptyState
          icon={Compass}
          title="Esta página no existe"
          description="Puede que el enlace esté incompleto. Desde el Inicio de Dirección llegas a toda la red."
          action={
            <Button asChild size="lg">
              <Link href={screenHref("direccion", "inicio")}>Ir al Inicio de Dirección</Link>
            </Button>
          }
        />
      </div>
    </main>
  );
}
