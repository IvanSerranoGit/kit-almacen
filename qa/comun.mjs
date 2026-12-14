// Utilidades comunes de las revisiones con Playwright.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

export const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4173";

// Si la versión de Playwright no tiene su navegador descargado, usa uno que ya esté en caché.
function cachedChromium() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  if (!existsSync(cache)) return undefined;
  for (const dir of readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().reverse()) {
    const bin = join(cache, dir, "chrome-headless-shell-mac-arm64", "chrome-headless-shell");
    if (existsSync(bin)) return bin;
  }
  return undefined;
}

export const launch = () => chromium.launch({ executablePath: cachedChromium() });

export const problems = [];

/** Abre una página con el ancho y el tema indicados, y registra errores de consola. */
export async function openPage(browser, { width, theme = "claro", route }) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 844 : 900 },
    deviceScaleFactor: 2,
    hasTouch: width < 768,
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
  });
  await context.addInitScript((value) => localStorage.setItem("theme", value), theme === "oscuro" ? "dark" : "light");
  const page = await context.newPage();
  const tag = `${width} ${theme} ${route}`;
  page.on("console", (m) => m.type() === "error" && problems.push(`${tag}: consola: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`${tag}: error: ${e.message}`));
  await page.goto(BASE + route, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-slot=page-header], [data-slot=data-table]");
  await page.evaluate(() => document.fonts.ready);
  return { page, context, tag };
}

/** Sin scroll horizontal, fuente correcta y, en móvil, objetivos táctiles de 44 px. */
export async function checkLayout(page, tag, mobile) {
  const report = await page.evaluate((isMobile) => {
    const doc = document.documentElement;
    const small = [];
    if (isMobile)
      for (const el of document.querySelectorAll("button, a[href], input, [role=combobox], [tabindex='0']")) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || el.classList.contains("term") || el.classList.contains("sr-only")) continue;
        // Un aviso ya tapado por otro sigue en el DOM, pero oculto.
        if (el.closest("[data-sonner-toast][data-visible=false]")) continue;
        if (r.height < 44 || r.width < 44) small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    return { overflow: doc.scrollWidth - doc.clientWidth, small, font: getComputedStyle(document.body).fontFamily.split(",")[0] };
  }, mobile);
  if (report.overflow > 0) problems.push(`${tag}: scroll horizontal de ${report.overflow} px`);
  for (const s of report.small) problems.push(`${tag}: objetivo menor a 44 px: ${s}`);
  if (!/IBM Plex Sans/i.test(report.font)) problems.push(`${tag}: fuente inesperada: ${report.font}`);
}

export function finish(outDir) {
  const unique = [...new Set(problems)];
  console.log(unique.length ? `Problemas (${unique.length}):\n- ${unique.join("\n- ")}` : "Sin problemas automáticos.");
  console.log(`Capturas en ${outDir}`);
}
