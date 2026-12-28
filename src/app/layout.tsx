import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { AppToaster } from "@/components/app/app-toaster";
import { CAPTURES_GUARD, StoreHydrator } from "@/components/app/store-hydrator";
import { ThemeProvider } from "@/components/app/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// IBM Plex Sans no es variable: se cargan solo los tres pesos que usa el diseño.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Inventarios DIART",
    template: "%s · Inventarios DIART",
  },
  description:
    "Demo de inventarios médicos para DIART: existencias por lote y caducidad en CEDIS y 7 sedes, con trazabilidad de cada movimiento.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1216" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={plex.variable} suppressHydrationWarning>
      <body className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: CAPTURES_GUARD }} />
        <ThemeProvider>
          <StoreHydrator />
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
