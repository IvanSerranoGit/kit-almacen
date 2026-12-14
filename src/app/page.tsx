import { redirect } from "next/navigation";
import { screenHref } from "@/lib/navigation";

// La raíz lleva al Inicio de Dirección.
export default function HomePage() {
  redirect(screenHref("direccion", "inicio"));
}
