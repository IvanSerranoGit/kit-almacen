// Revisión del bloque 5 de DIART: conteo cíclico, solicitudes de ajuste, bajas de vencidos, carga inicial y bandeja Por autorizar.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-5.mjs`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { BASE, checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-5");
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
const WIDTHS = [390, 768, 1440];
const THEMES = ["claro", "oscuro"];

const browser = await launch();

// Capturas de cada pantalla, sin registrar nada.
for (const width of WIDTHS)
  for (const theme of THEMES) {
    const mobile = width < 768;
    const sfx = `${width}-${theme}`;
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/autorizar/" });

    // Por autorizar: bandeja, bitácora y calendario.
    await seen(page.getByRole("list", { name: "Solicitudes en espera" }).getByRole("listitem"), `${tag}: la bandeja está vacía (debe traer el ajuste de Pachuca)`);
    await seen(page.getByRole("list", { name: "Calendario de conteos" }).getByRole("listitem"), `${tag}: falta el calendario de conteos`);
    expect((await page.getByRole("list", { name: "Calendario de conteos" }).getByRole("listitem").count()) === 8, `${tag}: el calendario no lista las 8 sedes`);
    expect(!(await page.locator("main").innerText()).includes("$"), `${tag}: se ve dinero en Por autorizar`);
    await checkLayout(page, tag, mobile);
    await shot(page, `autorizar-${sfx}`, true);
    await page.getByRole("list", { name: "Solicitudes en espera" }).getByRole("button").first().click();
    await seen(page.getByRole("button", { name: /Aprobar/ }), `${tag}: el detalle no ofrece aprobar`);
    await seen(page.getByRole("list", { name: "Lotes de la solicitud" }).getByText(/sistema \d+, contado \d+/), `${tag}: el ajuste no muestra sistema contra contado`);
    await page.waitForTimeout(350);
    await checkLayout(page, `${tag} detalle`, mobile);
    await shot(page, `autorizar-detalle-${sfx}`);

    // Conteo: calendario de la sede y captura.
    await go(page, "/almacen-tlaxcala/conteo/");
    await seen(page.getByRole("heading", { name: "Calendario" }), `${tag}: el conteo no muestra el calendario`);
    await seen(page.getByRole("list", { name: "Conteos anteriores" }).getByRole("listitem"), `${tag}: no hay conteos anteriores`);
    await checkLayout(page, `${tag} conteo`, mobile);
    await shot(page, `conteo-${sfx}`);
    await page.getByRole("button", { name: "Iniciar conteo" }).click();
    const lots = page.getByRole("list", { name: "Lotes por contar" });
    await seen(lots.getByRole("listitem"), `${tag}: el conteo no lista lotes`);
    expect((await lots.getByRole("listitem").count()) < 60, `${tag}: el conteo dibuja demasiados renglones`);
    await lots.getByRole("button", { name: "Quitar uno" }).first().click();
    await seen(page.getByText(/Diferencia de −1/), `${tag}: no marca la diferencia`);
    await checkLayout(page, `${tag} captura`, mobile);
    await shot(page, `conteo-captura-${sfx}`);
    await page.getByRole("button", { name: "Lote que no está en la lista" }).click();
    await seen(page.getByRole("form", { name: "Lote no registrado" }), `${tag}: no abre el alta de lote`);
    await checkLayout(page, `${tag} lote nuevo`, mobile);
    await shot(page, `conteo-lote-nuevo-${sfx}`);
    await page.getByRole("button", { name: "Aplicar conteo" }).click();
    await seen(page.getByRole("dialog").getByLabel("Motivo de las diferencias"), `${tag}: aplicar con diferencias no pide motivo`);
    await page.waitForTimeout(300);
    await checkLayout(page, `${tag} aplicar`, mobile);
    await shot(page, `conteo-aplicar-${sfx}`);

    // Caducidades: baja del lote vencido de León.
    await go(page, "/almacen-leon/caducidades/");
    await seen(page.getByRole("list", { name: "Lotes vencidos", exact: true }).getByRole("button", { name: "Pedir baja" }), `${tag}: León no puede pedir la baja de su lote vencido`);
    await checkLayout(page, `${tag} caducidades`, mobile);
    await shot(page, `baja-${sfx}`);
    await page.getByRole("button", { name: "Pedir baja" }).click();
    await seen(page.getByRole("dialog").getByLabel("Motivo de la baja"), `${tag}: la baja no pide motivo`);
    await page.waitForTimeout(300);
    await checkLayout(page, `${tag} pedir baja`, mobile);
    await shot(page, `baja-pedir-${sfx}`);
    await context.close();
  }

// Recorrido: conteo con diferencias → ajuste → aprobar; baja → aprobar; carga inicial → autorizar; rechazo.
for (const [width, theme] of [
  [1440, "claro"],
  [390, "oscuro"],
]) {
  const mobile = width < 768;
  const { page, context, tag: base } = await openPage(browser, { width, theme, route: "/almacen-tlaxcala/conteo/" });
  const tag = `${base} recorrido`;
  const toast = (text) => seen(page.locator("[data-sonner-toast]").filter({ hasText: text }), `${tag}: falta el aviso «${text}»`);
  const pendingRows = () => page.getByRole("list", { name: "Solicitudes en espera" }).getByRole("listitem");

  // Conteo en Tlaxcala: una pieza de menos y un lote que no estaba.
  await page.getByRole("button", { name: "Iniciar conteo" }).click();
  const lots = page.getByRole("list", { name: "Lotes por contar" });
  await lots.getByRole("listitem").first().waitFor();
  await lots.getByRole("button", { name: "Quitar uno" }).first().click();
  await page.getByRole("button", { name: "Lote que no está en la lista" }).click();
  await page.getByRole("button", { name: "Agregar al conteo" }).click();
  await seen(page.getByText("Elige el artículo."), `${tag}: el lote nuevo vacío no marca errores`);
  await page.getByRole("button", { name: "Elegir artículo" }).click();
  await page.getByRole("option").first().click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByLabel("Lote", { exact: true }).fill("qa55555");
  await page.getByLabel("Caducidad", { exact: true }).fill("2028-06-30");
  await page.getByRole("button", { name: "Agregar al conteo" }).click();
  await seen(page.getByText("No estaba en el sistema"), `${tag}: el lote nuevo no entró a la lista`);
  await page.getByRole("button", { name: "Aplicar conteo" }).click();
  await page.getByRole("button", { name: "Aplicar y pedir ajuste" }).click();
  await seen(page.getByText("Anota el motivo de las diferencias."), `${tag}: aplica sin motivo`);
  await page.getByLabel("Motivo de las diferencias").fill("Salida sin registrar y lote recibido sin capturar");
  await page.getByLabel("Archivo de evidencia").setInputFiles({ name: "anaquel.jpg", mimeType: "image/jpeg", buffer: Buffer.from("qa") });
  await seen(page.getByText("anaquel.jpg"), `${tag}: no muestra la evidencia adjunta`);
  await page.getByRole("button", { name: "Aplicar y pedir ajuste" }).click();
  await toast("aplicado");
  await seen(page.getByRole("list", { name: "Conteos anteriores" }).getByText("Ajuste por autorizar"), `${tag}: el conteo no queda con su ajuste por autorizar`);
  await page.waitForTimeout(300);
  await shot(page, `recorrido-conteo-${width}-${theme}`);

  // Baja del lote vencido de León.
  await go(page, "/almacen-leon/caducidades/");
  await page.getByRole("button", { name: "Pedir baja" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Pedir baja" }).click();
  await seen(page.getByText("Anota el motivo de la baja."), `${tag}: pide la baja sin motivo`);
  await page.getByLabel("Motivo de la baja").fill("Lote vencido, separado para destrucción");
  await page.getByRole("dialog").getByRole("button", { name: "Pedir baja" }).click();
  await toast("pedida");
  await seen(page.getByRole("list", { name: "Lotes vencidos", exact: true }).getByText("Baja por autorizar"), `${tag}: el lote no queda con baja por autorizar`);

  // Carga inicial de CEDIS desde el asistente.
  await go(page, "/cedis/importar/");
  await page.getByRole("button", { name: "Usar el inventario corto de ejemplo" }).click();
  await page.getByRole("button", { name: "Limpiar y validar" }).click();
  await page.getByRole("button", { name: "Ver los renglones" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel(/Método de conciliación/).fill("Conteo físico contra kardex de ALPHA");
  await page.getByRole("button", { name: "Confirmar la carga" }).click();
  await seen(page.getByRole("heading", { name: /Carga IMP-0001 registrada/ }), `${tag}: no registró la carga inicial`);

  // Gerencia: la bandeja trae las tres solicitudes nuevas además del ajuste de Pachuca.
  await go(page, "/gerencia/autorizar/");
  await seen(pendingRows().filter({ hasText: "Carga inicial IMP-0001" }), `${tag}: la carga inicial no llegó a la bandeja`);
  const before = await pendingRows().count();
  expect(before === 4, `${tag}: la bandeja tiene ${before} solicitudes; se esperaban 4`);
  await checkLayout(page, `${tag} bandeja`, mobile);
  await shot(page, `recorrido-bandeja-${width}-${theme}`, true);

  await pendingRows().filter({ hasText: "Tlaxcala" }).getByRole("button").click();
  await seen(page.getByText("anaquel.jpg"), `${tag}: el ajuste no muestra la evidencia`);
  await page.waitForTimeout(350);
  await shot(page, `recorrido-ajuste-${width}-${theme}`);
  await page.getByRole("button", { name: "Aprobar ajuste" }).click();
  await toast("aprobado");

  await pendingRows().filter({ hasText: "Baja de lote vencido" }).getByRole("button").click();
  await page.getByRole("button", { name: "Aprobar baja" }).click();
  await toast("aprobada");

  await pendingRows().filter({ hasText: "Carga inicial IMP-0001" }).getByRole("button").click();
  await seen(page.getByText("Conteo físico contra kardex de ALPHA"), `${tag}: la carga no muestra el método de conciliación`);
  await page.waitForTimeout(350);
  await checkLayout(page, `${tag} carga`, mobile);
  await shot(page, `recorrido-carga-${width}-${theme}`);
  await page.getByRole("button", { name: "Aprobar carga" }).click();
  await toast("autorizada");

  await pendingRows().filter({ hasText: "Pachuca" }).getByRole("button").click();
  await page.getByRole("button", { name: "Rechazar" }).click();
  await toast("rechazado");
  await seen(page.getByText("Todo decidido"), `${tag}: la bandeja no queda vacía`);
  await seen(page.getByRole("list", { name: "Solicitudes decididas" }).getByText("Rechazado"), `${tag}: la bitácora no muestra el rechazo`);
  await page.waitForTimeout(300);
  await shot(page, `recorrido-decididas-${width}-${theme}`, true);

  // Efectos: el vencido ya no está, el lote nuevo se rastrea y la carga aparece autorizada.
  await go(page, "/almacen-leon/caducidades/");
  await page.getByRole("list", { name: "Lotes vencidos y por vencer" }).waitFor();
  expect((await page.getByRole("list", { name: "Lotes vencidos", exact: true }).count()) === 0, `${tag}: el lote vencido sigue después de la baja`);
  await go(page, "/almacen-tlaxcala/rastreo/?lote=QA55555");
  await page.getByRole("searchbox").first().fill("QA55555");
  await seen(page.getByText("QA55555"), `${tag}: el lote que apareció en el conteo no se puede rastrear`);
  await go(page, "/cedis/importar/");
  await seen(page.getByRole("list", { name: "Cargas anteriores" }).getByText("Autorizada"), `${tag}: la carga no aparece autorizada en el historial`);
  await go(page, "/cedis/movimientos/?buscar=IMP-0001");
  await seen(page.getByText(/IMP-0001/).locator("visible=true"), `${tag}: la carga autorizada no dejó movimientos`);
  await context.close();
}

await browser.close();
finish(outDir);
