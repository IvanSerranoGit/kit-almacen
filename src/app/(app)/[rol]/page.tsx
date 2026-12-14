import { redirect } from "next/navigation";
import { screenHref, isRoleKey } from "@/lib/navigation";

// `/norte/` lleva al Inicio del rol.
export default async function RoleIndexPage({ params }: { params: Promise<{ rol: string }> }) {
  const { rol } = await params;
  redirect(screenHref(isRoleKey(rol) ? rol : "direccion", "inicio"));
}
