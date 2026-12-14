import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScreenView } from "@/components/screens/screen-view";
import { ALL_ROUTES, ROLE_BY_KEY, findScreen, isRoleKey } from "@/lib/navigation";

type Params = Promise<{ rol: string; pantalla: string }>;

export const dynamicParams = false;

// Exportación estática: una página por cada combinación de rol y pantalla.
export function generateStaticParams() {
  return ALL_ROUTES;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { rol, pantalla } = await params;
  if (!isRoleKey(rol)) return {};
  const role = ROLE_BY_KEY[rol];
  const screen = findScreen(role, pantalla);
  return { title: screen ? `${screen.label} · ${role.name}` : role.name };
}

export default async function ScreenPage({ params }: { params: Params }) {
  const { rol, pantalla } = await params;
  if (!isRoleKey(rol) || !findScreen(ROLE_BY_KEY[rol], pantalla)) notFound();
  return <ScreenView role={rol} slug={pantalla} />;
}
