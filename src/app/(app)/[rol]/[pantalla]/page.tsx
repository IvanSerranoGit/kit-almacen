import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScreenView } from "@/components/screens/screen-view";
import { DEFAULT_CONFIG } from "@/lib/engine";
import { ALL_ROUTES, ROLE_BY_KEY, findScreen, isRoleKey } from "@/lib/navigation";

type Params = Promise<{ rol: string; pantalla: string }>;

export const dynamicParams = false;

// Exportación estática: una página por cada combinación de espacio y pantalla.
export function generateStaticParams() {
  return ALL_ROUTES;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { rol, pantalla } = await params;
  if (!isRoleKey(rol)) return {};
  const role = ROLE_BY_KEY[rol];
  const screen = findScreen(role, pantalla, DEFAULT_CONFIG);
  return { title: screen ? `${screen.label} · ${role.title}` : role.title };
}

export default async function ScreenPage({ params }: { params: Params }) {
  const { rol, pantalla } = await params;
  if (!isRoleKey(rol) || !findScreen(ROLE_BY_KEY[rol], pantalla, DEFAULT_CONFIG)) notFound();
  return <ScreenView role={rol} slug={pantalla} />;
}
