// Revisión del bloque 3 de DIART: existencias por lote, caducidades, rastreo de lote, movimientos y «Mostrar valor».
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-3.mjs`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-3");
mkdirSync(outDir, { recursive: true });
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);
const seen = async (locator, message, timeout = 10000) => {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
  } catch {
    problems.push(message);
  }
};
const choose = async (page, label, option) => {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};
const WIDTHS = [390, 768, 1440];
const THEMES = ["claro", "oscuro"];
const EXPIRED_LOT = "LE40419";

const browser = await launch();

// Existencias: por referencia, por lote, con valor y con la ficha de lotes.
for (const width of WIDTHS)
  for (const theme of THEMES) {
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/existencias/" });
    const mobile = width < 768;
    const list = page.getByRole("list", { name: "Existencias por referencia" });
    await seen(list.getByRole("listitem"), `${tag}: no hay renglones de existencias`);
    expect(!(await page.locator("main").innerText()).includes("$"), `${tag}: se ve dinero con «Mostrar valor» apagado`);
    const drawn = await list.getByRole("listitem").count();
    expect(drawn < 60, `${tag}: dibuja ${drawn} renglones a la vez`);
    await checkLayout(page, tag, mobile);
    await shot(page, `existencias-${width}-${theme}`);

    await page.getByRole("switch", { name: "Mostrar valor" }).click();
    await seen(page.getByText(/Valor \$/), `${tag}: no aparece el valor al encender el interruptor`);
    await seen(page.locator("[data-slot=provisional-badge]:visible"), `${tag}: el valor no lleva la etiqueta «Por confirmar»`);
    await page.waitForTimeout(300);
    await checkLayout(page, `${tag} con valor`, mobile);
    await shot(page, `existencias-valor-${width}-${theme}`);

    await choose(page, "Ver por", "Lote");
    await seen(page.getByRole("list", { name: "Existencias por lote" }).getByRole("listitem"), `${tag}: la vista por lote está vacía`);
    await checkLayout(page, `${tag} por lote`, mobile);
    await shot(page, `existencias-lote-${width}-${theme}`);

    await page.getByRole("searchbox", { name: "Buscar" }).fill(EXPIRED_LOT);
    await seen(page.getByText("Vencido", { exact: true }), `${tag}: buscar el lote vencido no lo marca como vencido`);
    await page.getByRole("list", { name: "Existencias por lote" }).getByRole("listitem").first().getByRole("button").click();
    await seen(page.getByRole("heading", { name: /Lotes en/ }), `${tag}: no abre la ficha de lotes`);
    await seen(page.getByRole("link", { name: new RegExp(`Rastrear.*${EXPIRED_LOT}`) }), `${tag}: la ficha no enlaza al rastreo del lote`);
    await page.waitForTimeout(350);
    await checkLayout(page, `${tag} ficha`, mobile);
    await shot(page, `existencias-ficha-${width}-${theme}`);
    await context.close();
  }

// Una sede solo ve lo suyo y sin filtro de sede; Compras no tiene contador de caducidades.
{
  const { page, context, tag } = await openPage(browser, { width: 390, route: "/almacen-leon/existencias/" });
  expect((await page.getByRole("combobox", { name: "Sede" }).count()) === 0, `${tag}: el almacenista de sede puede filtrar por sede`);
  await seen(page.getByText(/en León\./), `${tag}: no dice que el alcance es León`);
  await checkLayout(page, tag, true);
  await shot(page, "existencias-sede-390-claro");
  await context.close();
}
{
  const { page, context, tag } = await openPage(browser, { width: 1440, route: "/compras/inicio/" });
  expect((await page.locator("[data-slot=expiry-counter]").count()) === 0, `${tag}: Compras ve el contador de caducidades`);
  await context.close();
}

// Contador de la barra superior y caducidades.
for (const width of WIDTHS)
  for (const theme of THEMES) {
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/inicio/" });
    const mobile = width < 768;
    const counter = page.locator("[data-slot=expiry-counter]");
    const label = (await counter.getAttribute("aria-label")) ?? "";
    expect(label === "Caducidades: 7 por atender, 1 lote vencido y 6 lotes vencen en 30 días o menos", `${tag}: contador inesperado: ${label}`);
    expect((await counter.innerText()).trim() === "7", `${tag}: el contador no dice 7`);
    await checkLayout(page, `${tag} barra`, mobile);
    await counter.click();
    await seen(page.getByRole("heading", { name: "Caducidades" }), `${tag}: el contador no lleva a caducidades`);
    const rows = page.getByRole("list", { name: "Lotes vencidos y por vencer" });
    await seen(rows.getByRole("listitem"), `${tag}: caducidades sin renglones`);
    await seen(page.getByText("65 lotes"), `${tag}: no hay 65 lotes en los rangos de aviso`);
    await seen(page.getByText("Venció hace 6 días"), `${tag}: no aparece el lote vencido`);
    await checkLayout(page, tag, mobile);
    await shot(page, `caducidades-${width}-${theme}`);
    if (width === 1440 || (mobile && theme === "claro")) await shot(page, `caducidades-completa-${width}-${theme}`, true);

    await choose(page, "Rango", "Vencidos");
    await seen(page.getByText(/^1 lote ·/), `${tag}: el rango de vencidos no deja 1 lote`);
    await choose(page, "Sede", "CEDIS DIART");
    await seen(page.getByText("Nada vencido ni por vencer"), `${tag}: CEDIS no debería tener vencidos`);
    await checkLayout(page, `${tag} vacío`, mobile);
    await shot(page, `caducidades-vacio-${width}-${theme}`);
    await page.getByRole("button", { name: "Quitar filtros" }).click();

    // De caducidades al rastreo del lote vencido.
    await choose(page, "Sede", "León");
    await page.getByRole("link", { name: new RegExp(`Rastrear.*${EXPIRED_LOT}`) }).click();
    await seen(page.getByRole("heading", { name: `Lote ${EXPIRED_LOT}`, level: 1 }), `${tag}: caducidades no abre el rastreo del lote`);
    await context.close();
  }

// Sede: caducidades de León; el administrativo de servicio no rastrea.
for (const theme of THEMES) {
  const { page, context, tag } = await openPage(browser, { width: 390, theme, route: "/almacen-leon/caducidades/" });
  await seen(page.getByText("Venció hace 6 días"), `${tag}: León no ve su lote vencido`);
  await checkLayout(page, tag, true);
  await shot(page, `caducidades-sede-390-${theme}`, true);
  await context.close();
}
{
  const { page, context, tag } = await openPage(browser, { width: 390, route: "/servicio-leon/caducidades/" });
  await seen(page.getByText("Venció hace 6 días"), `${tag}: Servicio no ve el lote vencido`);
  expect((await page.getByRole("link", { name: /Rastrear/ }).count()) === 0, `${tag}: Servicio tiene enlaces al rastreo, que no está en su menú`);
  await checkLayout(page, tag, true);
  await context.close();
}

// Los rangos de aviso salen de la configuración, no del código.
{
  const { page, context, tag } = await openPage(browser, { width: 1440, route: "/gerencia/caducidades/" });
  await page.evaluate(() => localStorage.setItem("almacenes-demo:diart:configuracion:v1", JSON.stringify({ state: { config: { expiryRanges: [45, 120] } }, version: 1 })));
  await page.reload({ waitUntil: "networkidle" });
  await seen(page.getByText("Vencen en 45 días o menos"), `${tag}: el primer rango no siguió a la configuración`);
  await seen(page.getByText("Vencen en 46 a 120 días"), `${tag}: el segundo rango no siguió a la configuración`);
  const label = (await page.locator("[data-slot=expiry-counter]").getAttribute("aria-label")) ?? "";
  expect(/en 45 días o menos/.test(label), `${tag}: el contador no siguió a la configuración: ${label}`);
  await shot(page, "caducidades-rangos-45-120-1440-claro");
  await context.close();
}

// Rastreo de lote: búsqueda, lote vencido, historia y paso a movimientos.
for (const width of WIDTHS)
  for (const theme of THEMES) {
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/rastreo/" });
    const mobile = width < 768;
    await seen(page.getByRole("list", { name: "Lotes sugeridos" }).getByRole("listitem"), `${tag}: no hay lotes sugeridos`);
    await checkLayout(page, tag, mobile);
    await shot(page, `rastreo-buscar-${width}-${theme}`);

    await page.getByRole("searchbox", { name: "Lote o referencia" }).fill(EXPIRED_LOT.toLowerCase());
    const found = page.getByRole("list", { name: "Lotes encontrados" });
    await seen(found.getByRole("listitem"), `${tag}: no encuentra el lote ${EXPIRED_LOT}`);
    await found.getByRole("button").first().click();
    await seen(page.getByRole("heading", { name: `Lote ${EXPIRED_LOT}`, level: 1 }), `${tag}: no abre el rastreo`);
    expect(page.url().includes(`lote=${EXPIRED_LOT}`), `${tag}: la dirección no guarda el lote`);
    const text = await page.locator("main").innerText();
    for (const piece of ["Dónde está hoy", "León", "Historia", "Carga inicial en León", "Venció hace 6 días", "Entraron", "Usadas"]) expect(text.includes(piece), `${tag}: falta en el rastreo: ${piece}`);
    await checkLayout(page, `${tag} lote`, mobile);
    await shot(page, `rastreo-lote-${width}-${theme}`, true);

    // La dirección abre el mismo lote al recargar.
    await page.reload({ waitUntil: "networkidle" });
    await seen(page.getByRole("heading", { name: `Lote ${EXPIRED_LOT}`, level: 1 }), `${tag}: al recargar se pierde el lote`);

    await page.getByRole("link", { name: "Ver en movimientos" }).click();
    await seen(page.getByRole("heading", { name: "Movimientos", level: 1 }), `${tag}: no llega a movimientos`);
    expect((await page.getByRole("searchbox", { name: "Buscar" }).inputValue()) === EXPIRED_LOT, `${tag}: movimientos no trae el lote en la búsqueda`);
    await seen(page.getByRole("list", { name: "Movimientos" }).getByRole("listitem"), `${tag}: movimientos del lote sin renglones`);
    await checkLayout(page, `${tag} movimientos del lote`, mobile);
    await shot(page, `movimientos-lote-${width}-${theme}`);
    await context.close();
  }

// Un lote con piezas en tránsito y una referencia con muchos lotes.
{
  const { page, context, tag } = await openPage(browser, { width: 1440, route: "/cedis/rastreo/" });
  const suggested = page.getByRole("list", { name: "Lotes sugeridos" }).getByRole("button");
  await suggested.last().click();
  await seen(page.getByText("En tránsito", { exact: true }).nth(1), `${tag}: el lote sugerido en tránsito no muestra la transferencia`);
  await shot(page, "rastreo-en-transito-1440-claro", true);
  await page.getByRole("button", { name: "Buscar otro lote" }).click();
  await page.getByRole("searchbox", { name: "Lote o referencia" }).fill("stent");
  await seen(page.getByText(/se muestran los primeros 50/), `${tag}: una búsqueda amplia no avisa del límite`);
  await page.getByRole("searchbox", { name: "Lote o referencia" }).fill("zzzz");
  await seen(page.getByText("Ningún lote coincide"), `${tag}: sin estado vacío en la búsqueda`);
  await context.close();
}
{
  const { page, context, tag } = await openPage(browser, { width: 390, route: "/gerencia/rastreo/?ref=NO-EXISTE&lote=X1" });
  await seen(page.getByText("No existe el lote X1"), `${tag}: un lote inexistente no se explica`);
  await context.close();
}

// Movimientos: kardex completo, filtros y desplazamiento.
for (const width of WIDTHS)
  for (const theme of THEMES) {
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/movimientos/" });
    const mobile = width < 768;
    const list = page.getByRole("list", { name: "Movimientos" });
    await seen(list.getByRole("listitem"), `${tag}: movimientos sin renglones`);
    await seen(page.getByText(/17,678 movimientos/).first(), `${tag}: no hay 17,678 movimientos`);
    await checkLayout(page, tag, mobile);
    await shot(page, `movimientos-${width}-${theme}`);
    const drawn = await list.getByRole("listitem").count();
    expect(drawn < 60, `${tag}: dibuja ${drawn} movimientos a la vez`);

    if (theme === "claro") {
      const frames = await page.evaluate(async () => {
        let worst = 0;
        let slow = 0;
        let last = performance.now();
        const height = document.documentElement.scrollHeight;
        for (let i = 0; i < 60; i++) {
          window.scrollTo(0, (height / 60) * i);
          await new Promise((r) => requestAnimationFrame(r));
          const now = performance.now();
          worst = Math.max(worst, now - last);
          if (now - last > 50) slow++;
          last = now;
        }
        window.scrollTo(0, 0);
        return { worst, slow };
      });
      expect(frames.slow <= 2, `${tag}: ${frames.slow} cuadros de más de 50 ms al desplazar (peor: ${Math.round(frames.worst)} ms)`);
      console.log(`${tag}: ${drawn} renglones dibujados · peor cuadro ${Math.round(frames.worst)} ms`);
    }

    await choose(page, "Tipo", "Ajuste de salida");
    await seen(page.getByText(/^21 de 17,678 movimientos/), `${tag}: el filtro de tipo no deja 21 ajustes de salida`);
    await choose(page, "Periodo", "Últimos 7 días");
    await page.getByRole("searchbox", { name: "Buscar" }).fill("zzzz");
    await seen(page.getByText("Ningún movimiento coincide"), `${tag}: sin estado vacío en movimientos`);
    await context.close();
  }
{
  const { page, context, tag } = await openPage(browser, { width: 390, route: "/almacen-leon/movimientos/" });
  expect((await page.getByRole("combobox", { name: "Sede" }).count()) === 0, `${tag}: el almacenista de sede puede filtrar por sede`);
  await checkLayout(page, tag, true);
  await shot(page, "movimientos-sede-390-claro");
  await context.close();
}

// Catálogo con «Mostrar valor».
for (const width of [390, 1440]) {
  const { page, context, tag } = await openPage(browser, { width, route: "/gerencia/catalogo/" });
  await page.getByRole("switch", { name: "Mostrar valor" }).click();
  await seen(page.getByText(/\$\d/).locator("visible=true"), `${tag}: el catálogo no muestra el valor`);
  await checkLayout(page, `${tag} con valor`, width < 768);
  await shot(page, `catalogo-valor-${width}-claro`);
  await page.getByRole("list", { name: "Artículos del catálogo" }).getByRole("button").first().click();
  await seen(page.getByRole("link", { name: /Rastrear/ }), `${tag}: la ficha del catálogo no enlaza al rastreo`);
  await page.waitForTimeout(350);
  await shot(page, `catalogo-ficha-valor-${width}-claro`);
  await context.close();
}

await browser.close();
finish(outDir);
