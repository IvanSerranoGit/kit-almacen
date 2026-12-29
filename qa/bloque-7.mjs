// Revisión del bloque 7 de DIART: compras (etapa 2). Requisición, orden con folio de ALPHA,
// recepción de compra, y mínimos y máximos editables con sus necesidades.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-7.mjs`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { BASE, checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-7");
mkdirSync(outDir, { recursive: true });
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);
const seen = async (locator, message, timeout = 10000) => {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch {
    problems.push(message);
    return false;
  }
};
const go = async (page, route) => {
  await page.goto(BASE + route, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-slot=page-header]");
};
const choose = async (page, label, option) => {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};
const list = (page) => page.getByRole("list", { name: "Requisiciones de compra" });
const sheet = (page) => page.getByRole("dialog");
const closeSheet = async (page) => {
  await page.keyboard.press("Escape");
  await sheet(page).waitFor({ state: "hidden" });
};
const WIDTHS = [390, 768, 1440];
const THEMES = ["claro", "oscuro"];

const browser = await launch();

for (const width of WIDTHS)
  for (const theme of THEMES) {
    const mobile = width < 768;
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/cedis/compras/" });
    const name = (screen) => `${screen}-${width}-${theme}`;

    // CEDIS: lista, requisición nueva con la propuesta y recepción de una orden por llegar.
    await seen(list(page).getByRole("listitem"), `${tag}: Compras de CEDIS no lista requisiciones`);
    await seen(page.locator("[data-slot=stage-badge]:visible"), `${tag}: Compras no lleva la etiqueta de etapa 2`);
    expect(!(await page.locator("main").innerText()).includes("$"), `${tag}: la lista de compras de CEDIS muestra pesos`);
    await checkLayout(page, `${tag} compras`, mobile);
    await shot(page, name("cedis-compras"));
    await page.getByRole("button", { name: "Nueva requisición" }).locator("visible=true").first().click();
    await seen(sheet(page).getByRole("list", { name: "Renglones de la requisición" }).getByRole("listitem"), `${tag}: la requisición nueva no arranca con la propuesta`);
    await checkLayout(page, `${tag} requisición nueva`, mobile);
    await shot(page, name("cedis-requisicion-nueva"));
    await closeSheet(page);
    await choose(page, "Estado", "Con orden, por llegar");
    if (await seen(list(page).getByRole("listitem"), `${tag}: no hay órdenes por llegar en la historia`)) {
      await list(page).getByRole("button").first().click();
      await sheet(page).getByRole("button", { name: "Recibir compra" }).click();
      await seen(sheet(page).getByRole("list", { name: "Renglones por recibir" }), `${tag}: no abre la recepción de compra`);
      await checkLayout(page, `${tag} recepción`, mobile);
      await shot(page, name("cedis-recepcion"));
      await closeSheet(page);
    }

    // Compras: órdenes, detalle con costo y registro de la orden de ALPHA.
    await go(page, "/compras/ordenes/");
    expect((await page.getByRole("button", { name: "Nueva requisición" }).count()) === 0, `${tag}: Compras puede crear requisiciones`);
    await checkLayout(page, `${tag} órdenes`, mobile);
    await shot(page, name("compras-ordenes"));
    await choose(page, "Estado", "Sin orden");
    if (await seen(list(page).getByRole("listitem"), `${tag}: no hay requisiciones sin orden en la historia`)) {
      await list(page).getByRole("button").first().click();
      await sheet(page).getByRole("button", { name: "Relacionar orden de ALPHA" }).click();
      await seen(sheet(page).getByLabel("Folio de ALPHA"), `${tag}: no abre el registro de la orden`);
      await checkLayout(page, `${tag} orden`, mobile);
      await shot(page, name("compras-orden"));
      await closeSheet(page);
    }

    // Mínimos y máximos.
    await go(page, "/compras/necesidades/");
    const levels = page.getByRole("list", { name: "Mínimos y máximos" }).getByRole("listitem");
    await seen(levels, `${tag}: no hay niveles precargados`);
    const count = await levels.count();
    expect(count >= 28 && count <= 32, `${tag}: se esperaban unos 30 niveles de ejemplo y hay ${count}`);
    await seen(page.getByText("Ejemplo: por confirmar").locator("visible=true"), `${tag}: los niveles no llevan «Ejemplo: por confirmar»`);
    await checkLayout(page, `${tag} niveles`, mobile);
    await shot(page, name("compras-niveles"));
    if (width === 1440) await shot(page, name("compras-niveles-completa"), true);
    await context.close();
  }

// Recorrido completo: CEDIS pide → Compras relaciona la orden de ALPHA → CEDIS recibe.
for (const [width, theme] of [[1440, "claro"], [390, "oscuro"]]) {
  const { page, context, tag } = await openPage(browser, { width, theme, route: "/cedis/compras/" });
  const folio = `OC-QA7${width}`;
  await page.getByRole("button", { name: "Nueva requisición" }).locator("visible=true").first().click();
  const proposed = await sheet(page).getByRole("list", { name: "Renglones de la requisición" }).getByRole("listitem").count();
  await sheet(page).getByRole("button", { name: "Crear requisición" }).click();
  await seen(page.getByText(/requisici(ón|ones) de compra creadas?/i), `${tag}: no confirma la requisición`);
  await sheet(page).waitFor({ state: "hidden" });

  await go(page, "/compras/ordenes/");
  await choose(page, "Estado", "Sin orden");
  const requisition = (await list(page).getByRole("listitem").first().innerText()).match(/RC-\d+/)?.[0];
  await list(page).getByRole("button").first().click();
  await sheet(page).getByRole("button", { name: "Relacionar orden de ALPHA" }).click();
  await sheet(page).getByRole("button", { name: "Relacionar orden", exact: true }).click();
  await seen(sheet(page).getByText("Escribe el folio de ALPHA."), `${tag}: la orden se puede registrar sin folio`);
  await sheet(page).getByLabel("Folio de ALPHA").fill(folio.toLowerCase());
  await sheet(page).getByRole("button", { name: "Relacionar orden", exact: true }).click();
  await seen(page.getByText(`Orden ${folio} relacionada con la requisición ${requisition}`), `${tag}: no confirma la orden`);
  await sheet(page).waitFor({ state: "hidden" });

  await go(page, "/cedis/compras/");
  await page.getByRole("searchbox", { name: "Buscar" }).fill(folio);
  expect((await list(page).getByRole("listitem").count()) === 1, `${tag}: la orden ${folio} no aparece en CEDIS`);
  await list(page).getByRole("button").first().click();
  await sheet(page).getByRole("button", { name: "Recibir compra" }).click();
  await sheet(page).getByRole("button", { name: "Recibir compra", exact: true }).click();
  await seen(sheet(page).getByText("Falta el lote.").first(), `${tag}: la compra se puede recibir sin lote`);
  const lots = sheet(page).getByLabel("Lote", { exact: true });
  const lines = await lots.count();
  for (let i = 0; i < lines; i++) {
    await lots.nth(i).fill(`qa7${width}-${i}`);
    await sheet(page).getByLabel("Caducidad", { exact: true }).nth(i).fill("2028-06-30");
  }
  if (width === 1440) await shot(page, "recorrido-recepcion-1440-claro");
  await sheet(page).getByRole("button", { name: "Recibir compra", exact: true }).click();
  await seen(page.getByText(`Compra ${folio} recibida en CEDIS`), `${tag}: no confirma la recepción`);
  await sheet(page).waitFor({ state: "hidden" });
  await seen(list(page).getByText("Recibida", { exact: true }), `${tag}: la requisición no queda recibida`);
  await list(page).getByRole("button").first().click();
  await seen(sheet(page).getByText(new RegExp(`Lote QA7${width}-0`)), `${tag}: el detalle no muestra el lote recibido`);
  expect(!(await sheet(page).innerText()).includes("$"), `${tag}: el detalle de CEDIS muestra costos`);
  await shot(page, `recorrido-detalle-${width}-${theme}`);
  await closeSheet(page);

  // El lote entra al kardex de CEDIS como recepción de compra.
  await go(page, `/cedis/rastreo/?lote=QA7${width}-0`);
  await go(page, "/cedis/movimientos/");
  await seen(page.getByText("Recepción de compra").locator("visible=true"), `${tag}: el kardex no muestra la recepción de compra`);

  // Lo recibido ya no se propone: la propuesta baja.
  await go(page, "/gerencia/compras/");
  await page.getByRole("button", { name: "Nueva requisición" }).locator("visible=true").first().click();
  await sheet(page).getByText(/La app propone|Nada está bajo mínimo/).waitFor();
  const after = await sheet(page).getByRole("list", { name: "Renglones de la requisición" }).getByRole("listitem").count();
  expect(after < proposed, `${tag}: después de comprar, la propuesta sigue en ${after} de ${proposed} artículos`);
  await closeSheet(page);
  expect((await page.getByRole("button", { name: "Recibir compra" }).count()) === 0, `${tag}: Gerencia puede recibir compras`);

  // Niveles: editar, validar, quitar, agregar y restablecer.
  await go(page, "/gerencia/necesidades/");
  const levels = page.getByRole("list", { name: "Mínimos y máximos" }).getByRole("listitem");
  const before = await levels.count();
  const first = levels.first();
  const min = first.getByRole("spinbutton").nth(0);
  const max = first.getByRole("spinbutton").nth(1);
  await max.fill("1");
  await max.blur();
  await seen(first.getByText("El máximo debe ser mayor que el mínimo."), `${tag}: acepta un máximo menor que el mínimo`);
  const ref = (await first.innerText()).split("\n")[0].trim();
  await min.fill("1");
  await max.fill("2");
  await max.blur();
  await page.getByRole("searchbox", { name: "Buscar" }).fill(ref);
  await seen(levels.first().getByText("En nivel"), `${tag}: al bajar el mínimo, ${ref} no queda en nivel`);
  await page.getByRole("searchbox", { name: "Buscar" }).fill("");
  await levels.first().getByRole("button", { name: /^Quitar el nivel/ }).click();
  await page.waitForFunction((n) => document.querySelectorAll("ul[aria-label='Mínimos y máximos'] > li").length === n, before - 1);
  await page.getByRole("button", { name: "Agregar nivel" }).locator("visible=true").first().click();
  await choose(page, "Sede", "Pachuca");
  await sheet(page).getByRole("button", { name: "Elegir artículo" }).click();
  await page.locator("[cmdk-input]").fill("stent");
  await page.getByRole("option").first().click();
  await page.locator("[cmdk-input]").waitFor({ state: "hidden" });
  await sheet(page).getByLabel("Mínimo (piezas)").fill("900");
  await sheet(page).getByLabel("Máximo (piezas)").fill("950");
  if (width === 1440) await shot(page, "recorrido-nivel-nuevo-1440-claro");
  await sheet(page).getByRole("button", { name: "Guardar nivel" }).click();
  await sheet(page).waitFor({ state: "hidden" });
  await choose(page, "Sede", "Pachuca");
  expect((await levels.count()) === 1, `${tag}: el nivel nuevo de Pachuca no aparece`);
  await seen(levels.first().getByText("Bajo mínimo"), `${tag}: el nivel de Pachuca no queda bajo mínimo`);
  await shot(page, `recorrido-niveles-${width}-${theme}`);
  await choose(page, "Sede", "Todas las sedes");
  await page.getByRole("button", { name: "Restablecer ejemplos" }).click();
  await page.waitForFunction((n) => document.querySelectorAll("ul[aria-label='Mínimos y máximos'] > li").length === n, before);
  await checkLayout(page, `${tag} recorrido`, width < 768);
  await context.close();
}

await browser.close();
finish(outDir);
