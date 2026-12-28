import { redirect } from "next/navigation";
import { screenHref, isRoleKey } from "@/lib/navigation";

// `/gerencia/` lleva al Inicio del espacio.
export default async function RoleIndexPage({ params }: { params: Promise<{ rol: string }> }) {
  const { rol } = await params;
  redirect(screenHref(isRoleKey(rol) ? rol : "gerencia", "inicio"));
}
