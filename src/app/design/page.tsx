import type { Metadata } from "next";
import { DesignShowcase } from "./design-showcase";

export const metadata: Metadata = {
  title: "Fundaciones",
  robots: { index: false },
};

// Página interna: tokens y componentes base de la Fase 1.
export default function DesignPage() {
  return <DesignShowcase />;
}
