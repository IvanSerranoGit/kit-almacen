// Revisión del bloque 1 de DIART: perfiles con sede, Inicio por perfil, Sedes y Configuración.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-1.mjs`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-1");
mkdirSync(outDir, { recursive: true });
const shot = (page, name, fullPage = true) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);

// Pantallas que se capturan en los tres anchos y los dos temas.
const SHOTS = [
  ["gerencia", "inicio"],
  ["gerencia", "sedes"],
  ["gerencia", "configuracion"],
  ["cedis", "inicio"],
  ["almacen-leon", "inicio"],
  ["almacen-marina", "inicio"],
  ["servicio-satelite", "inicio"],
  ["compras", "inicio"],
  ["cedis", "surtir"],
];
// El resto de los espacios solo se revisa (sin captura): scroll, objetivos táctiles y consola.
const CHECKED = ["almacen-texcoco", "almacen-tlaxcala", "almacen-pachuca", "almacen-satelite", "almacen-durango", "servicio-leon", "servicio-durango", "servicio-marina"];

const browser = await launch();

for (const width of [390, 768, 1440])
  for (const theme of ["claro", "oscuro"]) {
    for (const [role, slug] of SHOTS) {
      const { page, context, tag } = await openPage(browser, { width, theme, route: `/${role}/${slug}/` });
      await checkLayout(page, tag, width < 768);
      await shot(page, `${role}-${slug}-${width}-${theme}`);
      await context.close();
    }
    if (theme === "claro")
      for (const role of CHECKED) {
        const { page, context, tag } = await openPage(browser, { width, theme, route: `/${role}/inicio/` });
        await checkLayout(page, tag, width < 768);
        await context.close();
      }
  }

// Escenario de la fecha de trabajo, leído de la pantalla de Gerencia.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/gerencia/inicio/" });
  const text = await page.locator("main").innerText();
  for (const expected of ["2 requerimientos por autorizar", "1 ajuste de conteo por autorizar", "1 requerimiento autorizado por surtir", "1 remisión pendiente de reposición", "1 recepción con diferencia por aclarar", "1 lote vencido por dar de baja", "6 lotes vencen en 30 días o menos", "2 transferencias en tránsito"])
    expect(text.includes(expected), `Gerencia no muestra: ${expected}`);
  expect(!/\$\s?\d/.test(text), "El Inicio de Gerencia muestra dinero");
  await context.close();
}

// Selector de perfil y sede: escritorio y celular.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/gerencia/inicio/" });
  await page.getByRole("button", { name: /Cambiar de perfil/i }).first().click();
  await page.getByRole("menuitem", { name: /Almacenista de sede/i }).hover();
  await page.getByRole("menuitem", { name: /Marina/i }).waitFor();
  await shot(page, "selector-perfil-1440-claro", false);
  await page.getByRole("menuitem", { name: /Marina/i }).click();
  await page.waitForURL(/almacen-marina/);
  await context.close();
}
{
  const { page, context, tag } = await openPage(browser, { width: 390, route: "/almacen-leon/inicio/" });
  await page.getByRole("button", { name: /Cambiar de perfil/i }).first().click();
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(400);
  await checkLayout(page, `${tag} selector`, true);
  await shot(page, "selector-perfil-390-claro", false);
  await context.close();
}

// Configuración que cambia la app: flujo de una sede y rangos de caducidad.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/gerencia/sedes/" });
  await page.getByRole("combobox", { name: "Flujo de reposición" }).first().click();
  await page.getByRole("option", { name: "Remisión + transferencia" }).click();
  await page.getByText("León ahora se repone por remisión").waitFor();
  await shot(page, "sedes-leon-en-remision-1440-claro");
  await page.goto(new URL("/almacen-leon/inicio/", page.url()).href, { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Remisión por procedimiento" }).first().waitFor({ timeout: 5000 }).catch(() => problems.push("León no cambió su menú a remisión"));
  await page.goto(new URL("/gerencia/configuracion/", page.url()).href, { waitUntil: "networkidle" });
  await page.getByLabel("Aviso 1 (días)").fill("15");
  await page.getByRole("button", { name: "Aplicar rangos" }).click();
  await page.getByText("Hasta 15 días").waitFor();
  await shot(page, "configuracion-rangos-15-1440-claro");
  await page.goto(new URL("/gerencia/inicio/", page.url()).href, { waitUntil: "networkidle" });
  await page.getByText(/vencen? en 15 días o menos/).first().waitFor({ timeout: 5000 }).catch(() => problems.push("El Inicio no usa el rango de 15 días"));
  await context.close();
}

// Guía y búsqueda.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/gerencia/inicio/" });
  await page.getByRole("button", { name: /Guía/i }).first().click();
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(400);
  await shot(page, "guia-1440-claro", false);
  await page.getByRole("tab", { name: "Por confirmar" }).click();
  await shot(page, "guia-por-confirmar-1440-claro", false);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Buscar pantalla/).fill("marina");
  await page.waitForTimeout(200);
  await shot(page, "busqueda-1440-claro", false);
  await context.close();
}
{
  const { page, context } = await openPage(browser, { width: 1440, theme: "oscuro", route: "/design/" });
  await shot(page, "design-1440-oscuro");
  await context.close();
}

await browser.close();
finish(outDir);
