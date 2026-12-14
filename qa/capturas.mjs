// Capturas de revisión con Playwright: 390, 768 y 1440 px, en claro y oscuro.
// Uso: npm run build && npx serve out (o cualquier servidor estático) y luego
//   node qa/capturas.mjs fase-1 /design/
// Variables: BASE_URL (por defecto http://127.0.0.1:4173) y CHROMIUM (ruta a un Chromium ya instalado).
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const [phase = "fase-1", route = "/design/"] = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://127.0.0.1:4173";
const outDir = join(import.meta.dirname, phase);
mkdirSync(outDir, { recursive: true });

// Si la versión de Playwright no tiene su navegador descargado, usa uno que ya esté en caché.
function cachedChromium() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  if (!existsSync(cache)) return undefined;
  const shells = readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().reverse();
  for (const dir of shells) {
    const bin = join(cache, dir, "chrome-headless-shell-mac-arm64", "chrome-headless-shell");
    if (existsSync(bin)) return bin;
  }
  return undefined;
}

const name = route.replace(/^\/|\/$/g, "").replace(/\//g, "-") || "inicio";
const widths = [390, 768, 1440];
const themes = ["claro", "oscuro"];
const problems = [];

const browser = await chromium.launch({ executablePath: cachedChromium() });
for (const theme of themes)
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: width < 768 ? 844 : 900 },
      deviceScaleFactor: 2,
      hasTouch: width < 768,
      locale: "es-MX",
      timezoneId: "America/Mexico_City",
    });
    await context.addInitScript((value) => localStorage.setItem("theme", value), theme === "oscuro" ? "dark" : "light");
    const page = await context.newPage();
    page.on("console", (m) => m.type() === "error" && problems.push(`${width} ${theme}: consola: ${m.text()}`));
    page.on("pageerror", (e) => problems.push(`${width} ${theme}: error: ${e.message}`));
    await page.goto(base + route, { waitUntil: "networkidle" });
    await page.waitForSelector("[data-slot=data-table]");
    await page.evaluate(() => document.fonts.ready);
    const tag = `${width}_${name}_${theme}`;
    await page.screenshot({ path: join(outDir, `${tag}.png`), fullPage: true });

    // Revisiones automáticas: sin scroll horizontal y objetivos táctiles de 44 px en móvil.
    const report = await page.evaluate((mobile) => {
      const doc = document.documentElement;
      const small = [];
      if (mobile)
        for (const el of document.querySelectorAll("button, a[href], input, [role=combobox], [tabindex='0']")) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if (el.closest(".term") || el.classList.contains("term")) continue;
          if (r.height < 44 || r.width < 44) small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
        }
      return { overflow: doc.scrollWidth - doc.clientWidth, small, font: getComputedStyle(document.body).fontFamily.split(",")[0] };
    }, width < 768);
    if (report.overflow > 0) problems.push(`${width} ${theme}: scroll horizontal de ${report.overflow} px`);
    for (const s of report.small) problems.push(`${width} ${theme}: objetivo menor a 44 px: ${s}`);
    if (!/IBM Plex Sans/i.test(report.font)) problems.push(`${width} ${theme}: fuente inesperada: ${report.font}`);

    // Estados con interacción (solo en los extremos, para no multiplicar archivos).
    if (width !== 768) {
      await page.getByRole("combobox", { name: /Insumo/ }).click();
      await page.getByPlaceholder("Nombre o clave").fill("guante");
      await page.waitForTimeout(250);
      await page.screenshot({ path: join(outDir, `${tag}_buscador.png`) });
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Registrar entrega" }).click();
      await page.waitForSelector("[data-sonner-toast]");
      await page.waitForTimeout(450);
      await page.screenshot({ path: join(outDir, `${tag}_aviso.png`) });
      await page.getByRole("button", { name: "Deshacer", exact: true }).click();
      await page.waitForTimeout(300);

      const row = width < 768 ? page.getByRole("button", { name: /Ver detalle de Tubo tapa lila/ }) : page.getByRole("row", { name: /Ver detalle de Tubo tapa lila/ });
      await row.click();
      await page.waitForSelector("[data-slot=sheet-content]");
      await page.waitForTimeout(350);
      await page.screenshot({ path: join(outDir, `${tag}_detalle.png`) });
    }
    await context.close();
  }
await browser.close();

console.log(problems.length ? `Problemas (${problems.length}):\n- ${[...new Set(problems)].join("\n- ")}` : "Sin problemas automáticos.");
console.log(`Capturas en ${outDir}`);
