// Revisión del bloque 4 de DIART: requerimientos ERP, surtir y enviar, recibir, salidas o remisión y traspasos.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-4.mjs`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { BASE, checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-4");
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
/** Agrega el primer artículo que ofrece el buscador. */
const addItem = async (page, text = "") => {
  await page.getByRole("button", { name: /Agregar (otro )?artículo/ }).click();
  if (text) await page.getByPlaceholder("Referencia o descripción…").fill(text);
  await page.getByRole("option").first().click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
};
const WIDTHS = [390, 768, 1440];
const THEMES = ["claro", "oscuro"];
const SITES = ["leon", "texcoco", "tlaxcala", "pachuca", "azura-satelite", "azaura-durango", "marina"];

const browser = await launch();

// Capturas de cada pantalla, sin registrar nada.
for (const width of WIDTHS)
  for (const theme of THEMES) {
    const mobile = width < 768;
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/requerimientos/" });
    const sfx = `${width}-${theme}`;

    // Requerimientos: lista, filtro y seguimiento.
    await seen(page.getByRole("list", { name: "Requerimientos" }).getByRole("listitem"), `${tag}: no hay requerimientos`);
    expect(!(await page.locator("main").innerText()).includes("$"), `${tag}: se ve dinero en requerimientos`);
    await checkLayout(page, tag, mobile);
    await shot(page, `requerimientos-${sfx}`);
    await page.getByRole("list", { name: "Requerimientos" }).getByRole("listitem").first().getByRole("button").click();
    await seen(page.locator("[data-slot=document-timeline]"), `${tag}: el detalle no muestra el seguimiento`);
    await page.waitForTimeout(350);
    await checkLayout(page, `${tag} detalle`, mobile);
    await shot(page, `requerimiento-detalle-${sfx}`);

    // Registro desde la sede, con el archivo de ejemplo de ALPHA.
    await go(page, "/almacen-leon/requerimientos/");
    await page.getByRole("button", { name: "Registrar requerimiento" }).first().click();
    await page.getByRole("button", { name: "Usar el archivo de ejemplo" }).click();
    await seen(page.getByRole("list", { name: "Renglones del requerimiento" }).getByRole("listitem"), `${tag}: el archivo de ALPHA no cargó renglones`);
    expect((await page.getByLabel("Folio de ALPHA").inputValue()) === "RQ-052001", `${tag}: el archivo no trajo el folio`);
    await page.waitForTimeout(350);
    await checkLayout(page, `${tag} registro`, mobile);
    await shot(page, `requerimiento-registro-${sfx}`);

    // Surtir y enviar: lista y elección de lotes.
    await go(page, "/cedis/surtir/");
    await seen(page.getByRole("heading", { name: "Por surtir" }), `${tag}: surtir no carga`);
    await checkLayout(page, `${tag} surtir`, mobile);
    await shot(page, `surtir-${sfx}`, true);
    const supply = page.getByRole("list", { name: "Documentos por surtir" }).getByRole("button", { name: "Surtir" });
    if (await supply.count()) {
      await supply.first().click();
      await seen(page.locator("[data-slot=pick-line]"), `${tag}: no hay renglones por surtir`);
      const lots = page.getByRole("button", { name: "Elegir lotes" });
      if (await lots.count()) await lots.first().click();
      await checkLayout(page, `${tag} surtido`, mobile);
      await shot(page, `surtir-lotes-${sfx}`);
    } else problems.push(`${tag}: no hay nada por surtir en la simulación`);

    // Recibir: la primera sede con algo en camino.
    let received = false;
    for (const site of SITES) {
      await go(page, `/almacen-${site}/recibir/`);
      const receive = page.getByRole("list", { name: "Transferencias por recibir" }).getByRole("button", { name: "Recibir" });
      if (!(await receive.count())) continue;
      await checkLayout(page, `${tag} recibir ${site}`, mobile);
      await shot(page, `recibir-${sfx}`);
      await receive.first().click();
      await seen(page.getByRole("list", { name: "Lotes enviados" }).getByRole("listitem"), `${tag}: la recepción no lista lotes`);
      await page.getByRole("button", { name: "Quitar uno" }).first().click();
      await seen(page.getByText(/queda una diferencia por aclarar/), `${tag}: recibir de menos no avisa de la diferencia`);
      await checkLayout(page, `${tag} recepción`, mobile);
      await shot(page, `recibir-lotes-${sfx}`);
      received = true;
      break;
    }
    expect(received, `${tag}: ninguna sede tiene transferencias en camino`);

    // Remisión por procedimiento (Texcoco) y salida (León).
    await go(page, "/almacen-texcoco/salidas/");
    await seen(page.getByRole("heading", { name: "Remisión por procedimiento", level: 1 }), `${tag}: Texcoco no ve «Remisión por procedimiento»`);
    await addItem(page);
    await seen(page.locator("[data-slot=pick-line]"), `${tag}: no se agregó el artículo a la remisión`);
    await page.getByLabel("Folio del procedimiento").fill("HD-SAT-00999");
    await checkLayout(page, `${tag} remisión`, mobile);
    await shot(page, `remision-${sfx}`);
    await go(page, "/servicio-leon/salidas/");
    await seen(page.getByRole("heading", { name: "Salidas", level: 1 }), `${tag}: León no ve «Salidas»`);

    // Traspasos.
    await go(page, "/almacen-leon/traspasos/");
    await addItem(page);
    await checkLayout(page, `${tag} traspasos`, mobile);
    await shot(page, `traspasos-${sfx}`);
    await context.close();
  }

// Recorrido completo: registrar → autorizar → surtir → recibir con diferencia → aclarar → cerrado.
for (const [width, theme] of [
  [1440, "claro"],
  [390, "oscuro"],
]) {
  const mobile = width < 768;
  const { page, context, tag: base } = await openPage(browser, { width, theme, route: "/almacen-leon/requerimientos/" });
  const tag = `${base} recorrido`;
  const toast = (text) => seen(page.locator("[data-sonner-toast]").filter({ hasText: text }), `${tag}: falta el aviso «${text}»`);

  await page.getByRole("button", { name: "Registrar requerimiento" }).first().click();
  await page.getByRole("button", { name: "Registrar requerimiento" }).last().click();
  await seen(page.getByText("Escribe el folio de ALPHA."), `${tag}: registrar vacío no marca el folio`);
  await page.getByRole("button", { name: "Usar el archivo de ejemplo" }).click();
  await seen(page.getByRole("list", { name: "Renglones del requerimiento" }).getByRole("listitem"), `${tag}: no cargó el archivo`);
  await page.getByRole("button", { name: "Registrar requerimiento" }).last().click();
  await toast("Requerimiento RQ-052001 registrado");

  await go(page, "/gerencia/requerimientos/");
  await page.getByRole("searchbox", { name: "Buscar" }).fill("RQ-052001");
  await page.getByRole("list", { name: "Requerimientos" }).getByRole("listitem").first().getByRole("button").click();
  await page.getByRole("button", { name: "Autorizar requerimiento" }).click();
  await toast("Requerimiento RQ-052001 autorizado");

  await go(page, "/cedis/surtir/");
  const row = page.getByRole("list", { name: "Documentos por surtir" }).getByRole("listitem").filter({ hasText: "RQ-052001" });
  await seen(row, `${tag}: CEDIS no ve el requerimiento autorizado`);
  await row.getByRole("button", { name: "Surtir" }).click();
  await seen(page.locator("[data-slot=pick-line]"), `${tag}: sin renglones por surtir`);
  await page.getByRole("button", { name: "Quitar uno" }).first().click();
  await page.getByRole("button", { name: "Surtir y enviar" }).click();
  await seen(page.getByText("Anota por qué no se surte completo."), `${tag}: el surtido parcial no exige motivo`);
  await page.getByLabel("Motivo del surtido parcial").fill("Una pieza apartada para revisión");
  await page.waitForTimeout(200);
  await checkLayout(page, `${tag} surtido parcial`, mobile);
  await shot(page, `recorrido-surtido-parcial-${width}-${theme}`, true);
  await page.getByRole("button", { name: "Surtir y enviar" }).click();
  await toast("enviada a León");

  await go(page, "/almacen-leon/recibir/");
  await page.getByRole("list", { name: "Transferencias por recibir" }).getByRole("button", { name: "Recibir" }).last().click();
  await page.getByRole("button", { name: "Quitar uno" }).first().click();
  await page.getByRole("button", { name: "Confirmar recepción" }).click();
  await toast("recibida con diferencia");

  await go(page, "/cedis/surtir/");
  const difference = page.getByRole("list", { name: "Diferencias por aclarar" }).getByRole("listitem").filter({ hasText: "León" });
  await seen(difference, `${tag}: CEDIS no ve la diferencia de León`);
  await checkLayout(page, `${tag} diferencias`, mobile);
  await shot(page, `recorrido-diferencias-${width}-${theme}`, true);
  await difference.last().getByRole("button", { name: "Apareció en CEDIS" }).click();
  await toast("apareció en CEDIS");

  await go(page, "/gerencia/requerimientos/");
  await page.getByRole("searchbox", { name: "Buscar" }).fill("RQ-052001");
  await page.getByRole("list", { name: "Requerimientos" }).getByRole("listitem").first().getByRole("button").click();
  await seen(page.locator("[data-slot=document-timeline]").getByText("Cerrado"), `${tag}: el requerimiento no llega a cerrado`);
  await page.waitForTimeout(350);
  await checkLayout(page, `${tag} cerrado`, mobile);
  await shot(page, `recorrido-cerrado-${width}-${theme}`);

  // Remisión en Satélite: descuenta y CEDIS la ve por reponer. (Texcoco arranca sin conexión desde el bloque 8.)
  await go(page, "/almacen-satelite/salidas/");
  await page.getByRole("button", { name: "Registrar remisión" }).click();
  await seen(page.getByText("Escribe el folio del procedimiento."), `${tag}: la remisión vacía no marca errores`);
  await page.getByLabel("Folio del procedimiento").fill("HD-SAT-00999");
  await addItem(page);
  await page.getByRole("button", { name: "Registrar remisión" }).click();
  await toast("Remisión");
  await go(page, "/cedis/surtir/");
  await seen(page.getByRole("list", { name: "Documentos por surtir" }).getByText(/HD-SAT-00999/), `${tag}: CEDIS no ve la remisión por reponer`);

  // Traspaso León → Pachuca: Pachuca lo ve por recibir.
  await go(page, "/almacen-leon/traspasos/");
  await page.getByRole("button", { name: "Enviar traspaso" }).click();
  await seen(page.getByText("Elige la sede de destino."), `${tag}: el traspaso vacío no marca errores`);
  await page.getByRole("combobox", { name: "Sede de destino" }).click();
  await page.getByRole("option", { name: /Pachuca/ }).click();
  await addItem(page);
  await page.getByRole("button", { name: "Enviar traspaso" }).click();
  await toast("Traspaso");
  await page.waitForTimeout(300);
  await shot(page, `recorrido-traspaso-${width}-${theme}`, true);
  await go(page, "/almacen-pachuca/recibir/");
  await seen(page.getByRole("list", { name: "Transferencias por recibir" }).getByText(/de León/), `${tag}: Pachuca no ve el traspaso de León`);
  await context.close();
}

await browser.close();
finish(outDir);
