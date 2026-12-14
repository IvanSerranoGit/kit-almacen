import { notFound } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { ROLES, isRoleKey } from "@/lib/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return ROLES.map((role) => ({ rol: role.key }));
}

export default async function RoleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ rol: string }> }) {
  const { rol } = await params;
  if (!isRoleKey(rol)) notFound();
  return <AppShell role={rol}>{children}</AppShell>;
}
