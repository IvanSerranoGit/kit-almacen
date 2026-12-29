// Revisión del bloque 9 de DIART: la guía con el recorrido de 11 pasos y la prueba de punta a punta,
// siguiendo el recorrido desde la guía, sin recargar la página.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-9.mjs`.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as XLSX from "xlsx";
import { checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-9");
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
const guide = (page) => page.getByRole("dialog", { name: "Guía de la demo" });
const openGuide = async (page) => {
  await page.getByRole("button", { name: "Guía de la demo" }).click();
  await guide(page).getByRole("list", { name: "Recorrido de la demo" }).waitFor();
  await guide(page).evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
};
const WIDTHS = [390, 768, 1440];
const THEMES = ["claro", "oscuro"];
const ROUTES = ["/gerencia/inicio/", "/cedis/importar/", "/almacen-leon/requerimientos/", "/gerencia/requerimientos/", "/cedis/surtir/", "/almacen-leon/recibir/", "/almacen-marina/salidas/", "/gerencia/rastreo/", "/almacen-leon/caducidades/", "/gerencia/autorizar/", "/gerencia/reportes/"];

const browser = await launch();

// La guía y el reporte de movimientos con búsqueda, en los tres anchos y los dos temas.
for (const width of WIDTHS)
  for (const theme of THEMES) {
    const mobile = width < 768;
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/almacen-leon/inicio/" });
    await openGuide(page);
    expect((await guide(page).getByRole("list", { name: "Recorrido de la demo" }).getByRole("listitem").count()) === 11, `${tag}: el recorrido no tiene 11 pasos`);
    await checkLayout(page, `${tag} guía`, mobile);
    await shot(page, `guia-recorrido-${width}-${theme}`);
    for (const tab of ["La demo", "Por confirmar", "Conceptos"]) {
      await guide(page).getByRole("tab", { name: tab }).click();
      await checkLayout(page, `${tag} guía ${tab}`, mobile);
    }
    await page.keyboard.press("Escape");
    await guide(page).waitFor({ state: "hidden" });

    await page.goto(new URL("/gerencia/reportes/?reporte=movimientos", page.url()).href, { waitUntil: "networkidle" });
    await page.getByRole("searchbox", { name: "Referencia o lote" }).fill("slf");
    await seen(page.getByRole("list", { name: /^Reporte de/ }).getByRole("listitem"), `${tag}: el kardex por referencia sale vacío`);
    await checkLayout(page, `${tag} kardex por referencia`, mobile);
    await shot(page, `reporte-kardex-${width}-${theme}`);
    await context.close();
  }

// Recorrido completo, siguiendo la guía.
for (const [width, theme] of [[1440, "claro"], [390, "oscuro"]]) {
  const mobile = width < 768;
  const { page, context, tag: base } = await openPage(browser, { width, theme, route: "/servicio-pachuca/inicio/" });
  const tag = `${base} recorrido`;
  const toast = (text) => seen(page.locator("[data-sonner-toast]").filter({ hasText: text }), `${tag}: falta el aviso «${text}»`);
  const step = async (n) => {
    await openGuide(page);
    await guide(page).getByRole("list", { name: "Recorrido de la demo" }).getByRole("listitem").nth(n - 1).getByRole("link").click();
    await page.waitForURL(`**${ROUTES[n - 1]}`, { waitUntil: "commit" });
    await guide(page).waitFor({ state: "hidden" });
    await page.waitForSelector("[data-slot=page-header]");
    await checkLayout(page, `${tag} paso ${n}`, mobile);
    await shot(page, `paso-${String(n).padStart(2, "0")}-${width}-${theme}`);
  };
  const addItem = async () => {
    await page.getByRole("button", { name: /Agregar (otro )?artículo/ }).click();
    await page.getByRole("option").first().click();
    await page.locator("[cmdk-input]").waitFor({ state: "hidden" });
  };

  // 1. Gerencia: la red de un vistazo.
  await step(1);
  await seen(page.getByRole("heading", { name: "Inicio", level: 1 }), `${tag}: Gerencia no abre en su inicio`);

  // 2. Importar el inventario corto de CEDIS.
  await step(2);
  await page.getByRole("button", { name: "Usar el inventario corto de ejemplo" }).click();
  await page.getByRole("button", { name: "Limpiar y validar" }).click();
  await page.getByRole("button", { name: "Ver los renglones" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel(/Método de conciliación/).fill("Conteo físico contra kardex de ALPHA");
  await page.getByRole("button", { name: "Confirmar la carga" }).click();
  await seen(page.getByRole("heading", { name: /Carga IMP-0001 registrada/ }), `${tag}: no registró la carga inicial`);

  // 3. León registra un requerimiento ERP.
  await step(3);
  await page.getByRole("button", { name: "Registrar requerimiento" }).locator("visible=true").first().click();
  await page.getByRole("button", { name: "Usar el archivo de ejemplo" }).click();
  await page.getByRole("list", { name: "Renglones del requerimiento" }).getByRole("listitem").first().waitFor();
  await page.getByRole("dialog").getByRole("button", { name: "Registrar requerimiento" }).click();
  await toast("Requerimiento RQ-052001 registrado");

  // 4. Gerencia lo autoriza.
  await step(4);
  await page.getByRole("searchbox", { name: "Buscar" }).fill("RQ-052001");
  await page.getByRole("list", { name: "Requerimientos" }).getByRole("listitem").first().getByRole("button").click();
  await page.getByRole("button", { name: "Autorizar requerimiento" }).click();
  await toast("Requerimiento RQ-052001 autorizado");

  // 5. CEDIS lo surte por lote y envía la transferencia.
  await step(5);
  const row = page.getByRole("list", { name: "Documentos por surtir" }).getByRole("listitem").filter({ hasText: "RQ-052001" });
  await row.getByRole("button", { name: "Surtir" }).click();
  await seen(page.locator("[data-slot=pick-line]"), `${tag}: sin lotes sugeridos para surtir`);
  await page.getByRole("button", { name: "Surtir y enviar" }).click();
  await toast("enviada a León");

  // 6. León la recibe con una diferencia.
  await step(6);
  await page.getByRole("list", { name: "Transferencias por recibir" }).getByRole("button", { name: "Recibir" }).last().click();
  await page.getByRole("button", { name: "Quitar uno" }).first().click();
  await page.getByRole("button", { name: "Confirmar recepción" }).click();
  await toast("recibida con diferencia");

  // 7. Marina registra una remisión por procedimiento.
  await step(7);
  await seen(page.getByRole("heading", { name: "Remisión por procedimiento", level: 1 }), `${tag}: Marina no ve «Remisión por procedimiento»`);
  await page.getByLabel("Folio del procedimiento").fill("HD-MAR-00999");
  await addItem();
  await page.getByRole("button", { name: "Registrar remisión" }).click();
  await toast("Remisión");

  // 8. Rastreo de un lote de stent.
  await step(8);
  await page.getByRole("searchbox", { name: "Lote o referencia" }).fill("slf");
  const found = page.getByRole("list", { name: "Lotes encontrados" });
  await seen(found.getByRole("listitem"), `${tag}: el rastreo no encuentra stents`);
  await found.getByRole("button").first().click();
  await seen(page.getByRole("heading", { name: /^Lote /, level: 1 }), `${tag}: no abre el rastreo del lote`);
  await shot(page, `paso-08-lote-${width}-${theme}`);

  // 9. León pide la baja de su lote vencido.
  await step(9);
  await page.getByRole("button", { name: "Pedir baja" }).click();
  await page.getByLabel("Motivo de la baja").fill("Lote vencido, separado para destrucción");
  await page.getByRole("dialog").getByRole("button", { name: "Pedir baja" }).click();
  await seen(page.getByRole("list", { name: "Lotes vencidos", exact: true }).getByText("Baja por autorizar"), `${tag}: el lote no queda con baja por autorizar`);

  // 10. Gerencia autoriza el ajuste de conteo de Pachuca.
  await step(10);
  const pending = page.getByRole("list", { name: "Solicitudes en espera" }).getByRole("listitem");
  expect((await pending.count()) === 3, `${tag}: la bandeja tiene ${await pending.count()} solicitudes; se esperaban 3 (ajuste, baja y carga)`);
  await pending.filter({ hasText: "Pachuca" }).getByRole("button").click();
  await page.getByRole("button", { name: "Aprobar ajuste" }).click();
  await toast("aprobad");

  // 11. Reportes y Excel.
  await step(11);
  await page.getByRole("list", { name: /^Reporte de/ }).getByRole("listitem").first().waitFor();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar a Excel" }).locator("visible=true").first().click()]);
  const path = join(outDir, `descarga_${width}.xlsx`);
  await download.saveAs(path);
  expect(XLSX.read(readFileSync(path)).SheetNames[1] === "Filtros", `${tag}: el Excel del reporte no trae la hoja de filtros`);

  // La guía marca los 11 pasos como abiertos.
  await openGuide(page);
  const done = await guide(page).getByText(/, ya abierto/).count();
  expect(done === 11, `${tag}: la guía marca ${done} de 11 pasos`);
  await shot(page, `guia-completa-${width}-${theme}`);
  await context.close();
}

await browser.close();
finish(outDir);
