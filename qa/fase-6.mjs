// Revisión final (Fase 6): todas las rutas, el recorrido guiado completo capturando de verdad,
// teclado, estructura para lector de pantalla, estados de error y página no encontrada.
// Uso: npm run build, servir `out` en el puerto 4173 y `node qa/fase-6.mjs`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BASE, checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "fase-6");
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);
const visible = async (locator, message, timeout = 5000) => {
  try {
    await locator.filter({ visible: true }).first().waitFor({ state: "visible", timeout });
  } catch {
    problems.push(message);
  }
};

const UNIT = ["inicio", "pedir", "recibir", "entregar", "conteo", "existencias", "movimientos"];
const CENTRAL = ["inicio", "surtir", "compras", "conteo", "existencias", "caducidades", "movimientos"];
const NETWORK = ["inicio", "existencias", "consumo", "caducidades", "movimientos", "catalogo", "exportar"];
const ROUTES = [
  ...["norte", "sur", "oriente", "poniente"].flatMap((role) => UNIT.map((slug) => [role, slug])),
  ...CENTRAL.map((slug) => ["central", slug]),
  ...NETWORK.map((slug) => ["direccion", slug]),
];
// Una pantalla de cada tipo para las capturas; las otras tres unidades solo cambian de datos.
const CAPTURED = new Set(["norte", "central", "direccion"]);

/** Estructura que necesita un lector de pantalla: idioma, título, regiones, encabezados y nombres. */
async function checkStructure(page, tag) {
  const issues = await page.evaluate(() => {
    const found = [];
    const shown = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest("[aria-hidden=true], [inert]");
    };
    const byIds = (ids) => (ids ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ").trim();
    const name = (el) =>
      el.getAttribute("aria-label")?.trim() ||
      byIds(el.getAttribute("aria-labelledby")) ||
      (el.labels && [...el.labels].map((l) => l.textContent).join(" ").trim()) ||
      el.textContent?.trim() ||
      el.getAttribute("title")?.trim() ||
      el.getAttribute("placeholder")?.trim() ||
      [...el.querySelectorAll("img[alt]")].map((i) => i.alt).join(" ").trim();

    if (document.documentElement.lang !== "es-MX") found.push(`idioma del documento: ${document.documentElement.lang}`);
    if (!document.title.includes("Control de almacenes")) found.push(`título de la página: ${document.title}`);
    if (document.querySelectorAll("main").length !== 1) found.push(`regiones main: ${document.querySelectorAll("main").length}`);
    const h1 = [...document.querySelectorAll("h1")].filter(shown);
    if (h1.length !== 1) found.push(`encabezados h1 visibles: ${h1.length}`);
    // Los encabezados no saltan niveles (h1 → h3).
    let last = 0;
    for (const h of [...document.querySelectorAll("h1, h2, h3, h4")].filter(shown)) {
      const level = Number(h.tagName[1]);
      if (last && level > last + 1) found.push(`salto de encabezado h${last} → h${level}: "${h.textContent.trim().slice(0, 30)}"`);
      last = level;
    }
    for (const el of document.querySelectorAll("button, a[href], input, select, textarea, [role=combobox], [role=checkbox], [role=tab], [role=switch]")) {
      if (!shown(el) || el.type === "hidden") continue;
      if (!name(el)) found.push(`sin nombre accesible: ${el.outerHTML.slice(0, 90)}`);
    }
    for (const img of document.querySelectorAll("img:not([alt])")) found.push(`imagen sin alt: ${img.src}`);
    for (const nav of document.querySelectorAll("nav")) if (shown(nav) && !name({ getAttribute: (a) => nav.getAttribute(a) })) found.push("nav sin etiqueta");
    const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
    for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) found.push(`id duplicado: ${id}`);
    return found;
  });
  for (const issue of issues) problems.push(`${tag}: ${issue}`);
}

const browser = await launch();

// 1. Las 42 rutas en los tres anchos y los dos temas: maquetación, estructura y consola.
for (const theme of ["claro", "oscuro"])
  for (const width of [390, 768, 1440])
    for (const [role, slug] of ROUTES) {
      const { page, context, tag } = await openPage(browser, { width, theme, route: `/${role}/${slug}/` });
      await checkLayout(page, tag, width < 768);
      if (theme === "claro") await checkStructure(page, tag);
      if (CAPTURED.has(role)) await shot(page, `${width}_${role}-${slug}_${theme}`, true);
      await context.close();
    }

// 2. Recorrido guiado completo, capturando en cada paso, en móvil y en escritorio.
for (const width of [390, 1440]) {
  const mobile = width < 768;
  const started = Date.now();
  const { page, context } = await openPage(browser, { width, route: "/direccion/inicio/" });
  const tag = `${width} recorrido`;
  const bar = page.locator("[data-slot=tour-bar]");
  const next = async (pattern, step) => {
    // En móvil el aviso de confirmación queda arriba: se cierra para seguir.
    await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
    await bar.getByRole("button", { name: "Siguiente" }).click();
    await page.waitForURL(pattern, { timeout: 15000 }).catch(() => problems.push(`${tag}: el paso ${step} no abrió su pantalla`));
    await visible(bar.getByText(`Recorrido · paso ${step} de 8`), `${tag}: la franja no dice paso ${step} de 8`);
    await page.waitForSelector("[data-slot=page-header]");
  };

  await page.getByRole("button", { name: "Guía de la demo" }).filter({ visible: true }).first().click();
  await page.locator("[data-slot=sheet-content]").getByRole("button", { name: "Iniciar el recorrido guiado" }).click();

  // Paso 1 · Dirección › Inicio.
  await visible(bar.getByText("Recorrido · paso 1 de 8"), `${tag}: el recorrido no arrancó`);
  await visible(page.getByText(/9 insumos por comprar y 2 envíos en camino/), `${tag}: paso 1 sin la línea del día`);
  await page.waitForTimeout(400);
  await checkLayout(page, `${tag} paso 1`, mobile);
  await shot(page, `${width}_recorrido-1-direccion`);

  // Paso 2 · Oriente pide.
  await next(/\/oriente\/pedir\//, 2);
  await page.getByRole("button", { name: /Enviar requisición · 9 insumos/ }).click();
  await visible(page.getByText(/Requisición RQ-ORI-\d{4} enviada/), `${tag}: paso 2, no se envió la requisición`);
  await shot(page, `${width}_recorrido-2-oriente-pide`);

  // Paso 3 · El central surte a Poniente y a Oriente.
  await next(/\/central\/surtir\//, 3);
  await visible(page.getByText(/2 requisiciones por surtir/), `${tag}: paso 3, no hay 2 requisiciones`);
  await page.getByRole("button", { name: /^RQ-PTE-0026/ }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Surtir y enviar RQ-PTE-0026" }).click();
  await visible(page.getByText("Requisición RQ-PTE-0026 surtida y enviada"), `${tag}: paso 3, no se surtió Poniente`);
  await page.getByRole("button", { name: "Surtir y enviar", exact: true }).click();
  await visible(page.getByText(/Requisición RQ-ORI-\d{4} surtida y enviada/), `${tag}: paso 3, no se surtió Oriente`);
  await visible(page.getByText("No hay requisiciones por surtir", { exact: true }), `${tag}: paso 3, quedaron requisiciones`);
  await shot(page, `${width}_recorrido-3-central-surte`);

  // Paso 4 · Norte recibe con una diferencia.
  await next(/\/norte\/recibir\//, 4);
  await page.getByRole("button", { name: "Quitar uno" }).nth(1).click();
  await page.getByRole("button", { name: "Confirmar recepción" }).click();
  await visible(page.getByText(/Recepción RE-NTE-\d{5} confirmada/), `${tag}: paso 4, no se confirmó la recepción`);
  await shot(page, `${width}_recorrido-4-norte-recibe`);

  // Paso 5 · Norte entrega a Quirófano.
  await next(/\/norte\/entregar\//, 5);
  await page.getByRole("combobox", { name: "Área que recibe" }).click();
  await page.getByRole("option", { name: "Quirófano" }).click();
  await page.getByRole("combobox", { name: "Agregar insumo" }).click();
  await page.getByPlaceholder("Nombre o clave").fill("guante");
  await page.waitForTimeout(250);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(250);
  await page.keyboard.type("3");
  await page.getByRole("button", { name: /Registrar entrega · 1 renglón/ }).click();
  await visible(page.getByText(/Entrega VS-NTE-\d{5} registrada/), `${tag}: paso 5, no se registró la entrega`);
  await shot(page, `${width}_recorrido-5-norte-entrega`);

  // Paso 6 · Poniente da de baja el vencido y aplica un conteo.
  await next(/\/poniente\/conteo\//, 6);
  await page.getByRole("button", { name: /Dar de baja el lote/ }).click();
  await visible(page.getByText(/Lote L\d{4}-\d{4} dado de baja/), `${tag}: paso 6, no se dio de baja el lote`);
  await page.getByRole("button", { name: "Llenar con sistema" }).click();
  const first = page.getByRole("list", { name: "Hoja de conteo" }).getByRole("textbox").first();
  await first.fill(String(Number(await first.inputValue()) + 2));
  await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
  await page.getByRole("button", { name: /Aplicar conteo/ }).click();
  await visible(page.getByText(/Conteo CF-PTE-\d{4} aplicado/), `${tag}: paso 6, no se aplicó el conteo`);
  await shot(page, `${width}_recorrido-6-poniente-cuenta`);

  // Paso 7 · El central compra y recibe lo que llega hoy.
  await next(/\/central\/compras\//, 7);
  await page.getByRole("button", { name: /Generar \d+ órdenes/ }).click();
  await visible(page.getByText(/Se generaron \d+ órdenes de compra/), `${tag}: paso 7, no se generaron las órdenes`);
  const today = page.getByRole("list", { name: "Órdenes en camino" }).getByRole("listitem").filter({ hasText: "Llega hoy" }).first();
  await today.getByRole("button", { name: /Recibir compra/ }).click();
  await visible(page.getByText(/Compra OC-[\w-]+ recibida/), `${tag}: paso 7, no se recibió la compra de hoy`);
  await shot(page, `${width}_recorrido-7-central-compra`);

  // Paso 8 · Dirección exporta: el Excel trae lo capturado en el recorrido.
  await next(/\/direccion\/exportar\//, 8);
  await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
  await page.getByRole("button", { name: "Solo capturados aquí" }).click();
  const [excel] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar Excel" }).filter({ visible: true }).first().click()]);
  const excelPath = join(outDir, `descarga_${width}.xlsx`);
  await excel.saveAs(excelPath);
  const XLSX = await import("xlsx");
  const book = XLSX.read(readFileSync(excelPath), { cellDates: true });
  const moves = XLSX.utils.sheet_to_json(book.Sheets.Movimientos);
  expect(book.SheetNames.length === 14, `${tag}: paso 8, el Excel tiene ${book.SheetNames.length} hojas`);
  expect(moves.length > 10 && moves.length < 200, `${tag}: paso 8, «Solo capturados aquí» dejó ${moves.length} movimientos`);
  expect(moves.every((m) => m.fecha instanceof Date), `${tag}: paso 8, hay fechas que no son fecha`);
  await shot(page, `${width}_recorrido-8-direccion-exporta`);
  await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
  await bar.getByRole("button", { name: "Terminar" }).click();
  expect((await bar.count()) === 0, `${tag}: la franja no se cerró al terminar`);

  // El Inicio de dirección refleja lo capturado, y restablecer vuelve al escenario original.
  await page.goto(BASE + "/direccion/inicio/", { waitUntil: "networkidle" });
  await page.waitForSelector("[data-slot=page-header]");
  expect((await page.getByText(/9 insumos por comprar y 2 envíos en camino/).count()) === 0, `${tag}: el Inicio no cambió tras el recorrido`);
  await shot(page, `${width}_recorrido-inicio-despues`, true);
  await page.getByRole("button", { name: /Cambiar de espacio/ }).filter({ visible: true }).first().click();
  await page.getByText("Restablecer la demo…").filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Restablecer", exact: true }).click();
  await visible(page.getByText(/9 insumos por comprar y 2 envíos en camino/), `${tag}: restablecer no volvió al escenario original`);
  console.log(`Recorrido a ${width} px: ${Math.round((Date.now() - started) / 1000)} s de máquina, ${moves.length} movimientos capturados.`);
  await context.close();
}

// 3. Teclado, a 1440 px: saltar al contenido, foco visible, búsqueda y enviar una requisición sin ratón.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/oriente/pedir/" });
  const tag = "teclado";
  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const style = getComputedStyle(el);
      return {
        name: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 60),
        id: el.id,
        covered: (() => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !(top && (el.contains(top) || top.contains(el)));
        })(),
        ring: (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none",
      };
    });
  await page.keyboard.press("Tab");
  expect((await focused()).name === "Saltar al contenido", `${tag}: el primer Tab no llega a «Saltar al contenido»`);
  await shot(page, "1440_teclado-saltar");
  await page.keyboard.press("Enter");
  expect((await focused()).id === "contenido", `${tag}: «Saltar al contenido» no mueve el foco al contenido`);

  // Tab hasta el botón principal: todo lo que recibe foco debe mostrarlo.
  let reached = false;
  const noRing = [];
  for (let i = 0; i < 80 && !reached; i++) {
    await page.keyboard.press("Tab");
    const f = await focused();
    if (!f.ring) noRing.push(f.name);
    if (f.covered) problems.push(`${tag}: el foco queda tapado: "${f.name}"`);
    reached = /^Enviar requisición/.test(f.name);
  }
  expect(reached, `${tag}: no se llega con Tab a «Enviar requisición»`);
  for (const name of new Set(noRing)) problems.push(`${tag}: sin foco visible: "${name}"`);
  await shot(page, "1440_teclado-foco-principal");
  await page.keyboard.press("Enter");
  await visible(page.getByText(/Requisición RQ-ORI-\d{4} enviada/), `${tag}: Enter no envió la requisición`);

  // Búsqueda con ⌘K: ir a otra pantalla y deshacer, todo con teclado.
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Buscar insumo/).waitFor();
  await page.keyboard.type("deshacer");
  await page.waitForTimeout(250);
  await page.keyboard.press("Enter");
  await visible(page.getByRole("button", { name: /Enviar requisición · 9 insumos/ }), `${tag}: deshacer desde la búsqueda no devolvió la requisición`);
  await page.keyboard.press("Control+k");
  await page.keyboard.type("jeringa");
  await page.waitForTimeout(250);
  await page.keyboard.press("Enter");
  const sheet = page.locator("[data-slot=sheet-content]");
  await visible(sheet.getByRole("heading", { name: /Jeringa/ }), `${tag}: la búsqueda no abrió el kardex del insumo`);
  // El panel atrapa el foco y Escape lo cierra.
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement.closest("[data-slot=sheet-content]")), `${tag}: el foco se sale del panel abierto`);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden", timeout: 3000 }).catch(() => problems.push(`${tag}: Escape no cerró el panel`));
  await context.close();
}

// 4. Sin animaciones cuando el sistema lo pide.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", locale: "es-MX" });
  const page = await context.newPage();
  await page.goto(BASE + "/norte/existencias/", { waitUntil: "networkidle" });
  await page.waitForSelector("[data-slot=data-table]");
  await page.locator("tbody tr").first().click();
  const sheet = page.locator("[data-slot=sheet-content]");
  await sheet.waitFor();
  const seconds = await sheet.evaluate((el) => Math.max(...getComputedStyle(el).animationDuration.split(",").map(parseFloat), ...getComputedStyle(el).transitionDuration.split(",").map(parseFloat)));
  expect(seconds < 0.01, `movimiento reducido: el panel aún se anima (${seconds} s)`);
  await context.close();
}

// 5. Página no encontrada, capturas guardadas dañadas y estado de error.
for (const width of [390, 1440])
  for (const theme of ["claro", "oscuro"]) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 }, deviceScaleFactor: 2, locale: "es-MX" });
    await context.addInitScript((value) => localStorage.setItem("theme", value), theme === "oscuro" ? "dark" : "light");
    const page = await context.newPage();
    await page.goto(BASE + "/no-existe/", { waitUntil: "networkidle" });
    await visible(page.getByText("Esta página no existe"), `${width} ${theme}: falta la página no encontrada`);
    await shot(page, `${width}_no-encontrada_${theme}`);
    await page.getByRole("link", { name: "Ir al Inicio de Dirección" }).click();
    await page.waitForURL(/\/direccion\/inicio\//);

    // Lo guardado no es una lista: se ignora y la pantalla carga con los datos originales.
    const save = (ops) => page.evaluate((value) => localStorage.setItem("almacenes-demo:operaciones:v1", JSON.stringify({ state: { ops: value }, version: 1 })), ops);
    await save("dañado");
    await page.goto(BASE + "/norte/inicio/", { waitUntil: "networkidle" });
    await visible(page.locator("[data-slot=page-header]"), `${width} ${theme}: con un guardado que no es lista la pantalla no carga`);

    // Un registro imposible tampoco la rompe: el motor lo descarta.
    await save([null]);
    await page.goto(BASE + "/norte/inicio/", { waitUntil: "networkidle" });
    await visible(page.locator("[data-slot=page-header]"), `${width} ${theme}: un registro imposible deja la pantalla sin cargar`);

    // El estado de error se revisa en la página de diseño, porque con datos no se logra provocar.
    await page.goto(BASE + "/design/", { waitUntil: "networkidle" });
    const demo = page.locator("[data-slot=error-demo]");
    await demo.scrollIntoViewIfNeeded();
    await visible(demo.getByRole("button", { name: "Reintentar" }), `${width} ${theme}: falta el estado de error en la página de diseño`);
    await demo.screenshot({ path: join(outDir, `${width}_error_${theme}.png`) });
    await context.close();
  }

await browser.close();
finish(outDir);
