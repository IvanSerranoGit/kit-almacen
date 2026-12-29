// Revisión del bloque 8 de DIART: estado de conexión, «Simular sin conexión», cola y sincronización,
// y la matriz de permisos editable aplicada pantalla por pantalla.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-8.mjs`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { BASE, checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-8");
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
const status = (page) => page.locator("[data-slot=connection-status]");
const popover = (page) => page.locator("[data-slot=popover-content]");
const openStatus = async (page) => {
  await status(page).click();
  await popover(page).waitFor();
  // El panel abre con una animación de escala: se mide cuando termina.
  await popover(page).evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
};
const closeStatus = async (page) => {
  await page.keyboard.press("Escape");
  await popover(page).waitFor({ state: "hidden" });
};
const box = (page, name) => page.getByRole("checkbox", { name }).locator("visible=true").first();
const WIDTHS = [390, 768, 1440];
const THEMES = ["claro", "oscuro"];

const browser = await launch();

for (const width of WIDTHS)
  for (const theme of THEMES) {
    const mobile = width < 768;
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/almacen-texcoco/inicio/" });
    const name = (screen) => `${screen}-${width}-${theme}`;

    // Texcoco no tiene internet: arranca sin conexión.
    expect((await status(page).getAttribute("data-offline")) === "true", `${tag}: Texcoco no arranca sin conexión`);
    await checkLayout(page, `${tag} inicio`, mobile);
    await openStatus(page);
    await seen(popover(page).getByText("Sin conexión", { exact: true }), `${tag}: el panel no dice «Sin conexión»`);
    await seen(popover(page).getByText("Por confirmar"), `${tag}: la conectividad no lleva «Por confirmar»`);
    await checkLayout(page, `${tag} panel de conexión`, mobile);
    await shot(page, name("conexion-texcoco"));
    await closeStatus(page);

    // León tiene internet fijo: en línea.
    await go(page, "/almacen-leon/inicio/");
    expect((await status(page).getAttribute("data-offline")) === null, `${tag}: León arranca sin conexión`);

    // Matriz de permisos editable.
    await go(page, "/gerencia/configuracion/");
    const toggle = box(page, "Recibir transferencia: Almacenista de sede");
    await toggle.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -120));
    await checkLayout(page, `${tag} configuración`, mobile);
    await shot(page, name("permisos"));
    await toggle.click();
    await go(page, "/almacen-leon/recibir/");
    await seen(page.getByText("Tu perfil no tiene este permiso"), `${tag}: sin permiso, la pantalla de recibir sigue abierta`);
    expect((await page.locator("nav a[href='/almacen-leon/recibir/']:visible").count()) === 0, `${tag}: sin permiso, «Recibir» sigue en el menú`);
    await checkLayout(page, `${tag} sin permiso`, mobile);
    await shot(page, name("sin-permiso"));
    await context.close();
  }

// Recorrido: capturar sin conexión, que nadie más lo vea, sincronizar y que llegue.
for (const [width, theme] of [[1440, "claro"], [390, "oscuro"]]) {
  const { page, context, tag } = await openPage(browser, { width, theme, route: "/servicio-texcoco/requerimientos/" });
  const folio = `RQ-QA8${width}`;
  const rows = page.getByRole("list", { name: "Requerimientos" }).getByRole("listitem");
  const search = page.getByRole("searchbox", { name: "Buscar" });

  await page.getByRole("button", { name: "Registrar requerimiento" }).locator("visible=true").first().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Usar el archivo de ejemplo" }).click();
  await sheet.getByRole("list", { name: "Renglones del requerimiento" }).getByRole("listitem").first().waitFor();
  await sheet.getByLabel("Folio de ALPHA").fill(folio);
  await sheet.getByRole("button", { name: "Registrar requerimiento" }).click();
  await seen(page.getByText(/Sin conexión: quedó guardado en este dispositivo/), `${tag}: el aviso no dice que se guardó sin conexión`);
  await sheet.waitFor({ state: "hidden" });
  await seen(status(page).getByText("1", { exact: true }), `${tag}: el estado de conexión no cuenta el registro en cola`);
  await search.fill(folio);
  expect((await rows.count()) === 1, `${tag}: Texcoco no ve su propio requerimiento en cola`);
  await openStatus(page);
  await seen(popover(page).getByRole("list", { name: "Registros por enviar" }).getByText(new RegExp(folio)), `${tag}: la cola no lista el requerimiento`);
  expect(await popover(page).getByRole("button", { name: "Sincronizar ahora" }).isDisabled(), `${tag}: deja sincronizar sin conexión`);
  await shot(page, `recorrido-cola-${width}-${theme}`);
  await closeStatus(page);

  // Gerencia todavía no lo ve.
  await go(page, "/gerencia/requerimientos/");
  await search.fill(folio);
  await page.getByText("Ningún requerimiento coincide").waitFor();
  expect((await rows.count()) === 0, `${tag}: Gerencia ve un requerimiento que no se ha enviado`);

  // Texcoco recupera la conexión: se envía solo.
  await go(page, "/servicio-texcoco/requerimientos/");
  await openStatus(page);
  await box(page, "Simular sin conexión").click();
  await seen(page.getByText("1 registro sincronizado"), `${tag}: no confirma la sincronización`);
  await closeStatus(page);
  expect((await status(page).getAttribute("data-offline")) === null, `${tag}: Texcoco sigue sin conexión después de reconectar`);

  await go(page, "/gerencia/requerimientos/");
  await search.fill(folio);
  await seen(rows, `${tag}: Gerencia no recibe el requerimiento sincronizado`);
  await shot(page, `recorrido-sincronizado-${width}-${theme}`);

  // Simular sin conexión en León y volver.
  await go(page, "/almacen-leon/inicio/");
  await openStatus(page);
  await box(page, "Simular sin conexión").click();
  await closeStatus(page);
  expect((await status(page).getAttribute("data-offline")) === "true", `${tag}: León no pasa a sin conexión al simular`);
  await openStatus(page);
  await box(page, "Simular sin conexión").click();
  await seen(page.getByText("En línea de nuevo"), `${tag}: León no avisa que volvió la conexión`);
  await closeStatus(page);

  // Permisos: quitar, dar y restablecer.
  await go(page, "/gerencia/configuracion/");
  await box(page, "Recibir transferencia: Almacenista de sede").click();
  await box(page, "Recepción de compra: Gerencia de almacén").click();
  await box(page, "Autorizar requerimiento: Gerencia de almacén").click();
  await go(page, "/almacen-leon/recibir/");
  await seen(page.getByText("Tu perfil no tiene este permiso"), `${tag}: quitar el permiso no cierra la pantalla`);
  await go(page, "/gerencia/compras/");
  await page.getByRole("combobox", { name: "Estado" }).click();
  await page.getByRole("option", { name: "Con orden, por llegar", exact: true }).click();
  await page.getByRole("list", { name: "Requisiciones de compra" }).getByRole("button").first().click();
  await seen(page.getByRole("dialog").getByRole("button", { name: "Recibir compra" }), `${tag}: dar el permiso no deja a Gerencia recibir compras`);
  await page.keyboard.press("Escape");
  await go(page, "/gerencia/requerimientos/");
  await search.fill(folio);
  await rows.getByRole("button").first().click();
  await page.getByRole("dialog").getByText("Seguimiento").waitFor();
  expect((await page.getByRole("dialog").getByRole("button", { name: "Autorizar requerimiento" }).count()) === 0, `${tag}: sin permiso, Gerencia todavía puede autorizar`);
  await page.keyboard.press("Escape");
  await go(page, "/gerencia/configuracion/");
  await page.getByRole("button", { name: "Restablecer la propuesta" }).click();
  await go(page, "/almacen-leon/recibir/");
  expect((await page.getByText("Tu perfil no tiene este permiso").count()) === 0, `${tag}: restablecer no devuelve el permiso`);
  await checkLayout(page, `${tag} recorrido`, width < 768);
  await context.close();
}

await browser.close();
finish(outDir);
