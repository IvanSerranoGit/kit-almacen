// Revisión del bloque 6 de DIART: los seis reportes con filtros y Excel, y la exportación a ALPHA.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-6.mjs`.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as XLSX from "xlsx";
import { BASE, checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-6");
mkdirSync(outDir, { recursive: true });
const readBook = (path) => XLSX.read(readFileSync(path), { cellDates: true });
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
/** Descarga con el botón indicado y devuelve la ruta del archivo. */
const save = async (page, button) => {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).first().click()]);
  const path = join(outDir, `descarga_${download.suggestedFilename()}`);
  await download.saveAs(path);
  return path;
};
const WIDTHS = [390, 768, 1440];
const THEMES = ["claro", "oscuro"];
const REPORTS = ["existencias", "caducidades", "movimientos", "traspasos", "consumos", "valor"];

const browser = await launch();

for (const width of WIDTHS)
  for (const theme of THEMES) {
    const mobile = width < 768;
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/reportes/" });
    for (const key of REPORTS) {
      await go(page, `/gerencia/reportes/?reporte=${key}`);
      const list = page.getByRole("list", { name: /^Reporte de/ });
      await seen(list.getByRole("listitem"), `${tag}: el reporte de ${key} no trae renglones`);
      const drawn = await list.getByRole("listitem").count();
      expect(drawn < 80, `${tag}: ${key} dibuja ${drawn} renglones a la vez`);
      expect((await page.locator("[data-slot=kpi-stat]").count()) >= 3, `${tag}: ${key} no muestra indicadores`);
      const money = (await page.locator("main").innerText()).includes("$");
      expect(key === "valor" ? money : !money, `${tag}: ${key} ${key === "valor" ? "no muestra pesos" : "muestra pesos"}`);
      if (key === "valor") await seen(page.locator("[data-slot=provisional-badge]:visible"), `${tag}: el valor no lleva «Por confirmar»`);
      expect((await page.getByRole("combobox", { name: "Periodo" }).count()) === (["movimientos", "traspasos", "consumos"].includes(key) ? 1 : 0), `${tag}: ${key} tiene mal el filtro de periodo`);
      await checkLayout(page, `${tag} ${key}`, mobile);
      await shot(page, `reporte-${key}-${width}-${theme}`);
    }
    // Exportar a ALPHA.
    await go(page, "/gerencia/exportar/");
    expect((await page.getByRole("list", { name: "Hojas del Excel" }).getByRole("listitem").count()) === 11, `${tag}: el Excel de ALPHA no anuncia 11 hojas`);
    await checkLayout(page, `${tag} exportar`, mobile);
    await shot(page, `exportar-${width}-${theme}`, true);
    await context.close();
  }

// Filtros, alcance por sede y contenido de los archivos.
{
  const { page, context, tag } = await openPage(browser, { width: 1440, route: "/gerencia/reportes/?reporte=existencias" });
  const total = page.locator("[data-slot=kpi-stat]").first();
  const before = await total.innerText();
  await choose(page, "Sede y almacén", "León");
  await seen(page.getByText(/En León\./), `${tag}: el filtro de sede no cambia el alcance`);
  expect((await total.innerText()) !== before, `${tag}: el filtro de sede no cambia los indicadores`);
  await choose(page, "Familia", "Stents");
  await shot(page, "filtros-existencias-1440-claro");

  // Excel de cada reporte: hoja con el nombre del reporte y hoja de filtros.
  for (const key of REPORTS) {
    await go(page, `/gerencia/reportes/?reporte=${key}`);
    await page.getByRole("list", { name: /^Reporte de/ }).getByRole("listitem").first().waitFor();
    const book = readBook(await save(page, "Exportar a Excel"));
    expect(book.SheetNames.length === 2 && book.SheetNames[1] === "Filtros", `${tag}: el Excel de ${key} no trae la hoja de filtros`);
    const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1 });
    const shownCount = Number((await page.getByText(/^[\d,]+ (lotes?|movimientos?|transferencias?|renglones|renglón) ·/).first().innerText()).split(" ")[0].replace(/,/g, ""));
    expect(rows.length - 1 === shownCount, `${tag}: el Excel de ${key} trae ${rows.length - 1} renglones y la pantalla dice ${shownCount}`);
    if (key === "existencias") expect(rows[0].join("|") === "Sede|Almacén|Familia|Referencia|Descripción|Lote|Caducidad|Días para caducar|Piezas", `${tag}: columnas inesperadas en existencias: ${rows[0].join("|")}`);
    if (key === "existencias") expect(rows[1][6] instanceof Date, `${tag}: la caducidad no va como fecha en el Excel`);
  }

  // Periodo: movimientos de 7 días es menos que 13 semanas.
  await go(page, "/gerencia/reportes/?reporte=movimientos");
  const count = async () => Number((await page.getByText(/^[\d,]+ movimientos? ·/).first().innerText()).split(" ")[0].replace(/,/g, ""));
  const month = await count();
  await choose(page, "Periodo", "13 semanas");
  expect((await count()) === 17678, `${tag}: movimientos de 13 semanas no son 17,678`);
  await choose(page, "Periodo", "Últimos 7 días");
  expect((await count()) < month, `${tag}: el periodo no acota los movimientos`);

  // Valor: cambia con el método de valuación.
  await go(page, "/gerencia/reportes/?reporte=valor");
  const value = await page.locator("[data-slot=kpi-stat]").first().innerText();
  await go(page, "/gerencia/configuracion/");
  await page.getByRole("combobox", { name: "Método", exact: true }).click();
  await page.getByRole("option", { name: "Último costo" }).click();
  await go(page, "/gerencia/reportes/?reporte=valor");
  expect((await page.locator("[data-slot=kpi-stat]").first().innerText()) !== value, `${tag}: el valor no cambia con el método de valuación`);
  await seen(page.getByText(/Con último costo/), `${tag}: el reporte no dice el método de valuación`);

  // ALPHA: Excel de 11 hojas y TXT de conteo.
  await go(page, "/gerencia/exportar/");
  const alpha = readBook(await save(page, "Descargar Excel"));
  expect(alpha.SheetNames.join(",") === "Movimientos,Requerimientos,Transferencias,Consumos,Existencias,Conteos,Ajustes,Catalogo,Sedes,Proveedores,Diccionario", `${tag}: hojas inesperadas en el Excel de ALPHA: ${alpha.SheetNames.join(",")}`);
  expect(XLSX.utils.sheet_to_json(alpha.Sheets.Movimientos).length === 17678, `${tag}: la hoja de movimientos no trae 17,678 renglones`);
  expect(XLSX.utils.sheet_to_json(alpha.Sheets.Catalogo, { header: 1 })[0].includes("clave_alpha"), `${tag}: el catálogo no trae clave_alpha`);
  await choose(page, "Sede", "León");
  const txt = readFileSync(await save(page, "Descargar TXT"), "utf8");
  expect(/^[^\t]+\t[^\t]+\t\d{4}-\d{2}-\d{2}\t\d+\r\n/.test(txt), `${tag}: el TXT de conteo no tiene el formato esperado`);
  await context.close();
}

// Una sede solo ve lo suyo y sin filtro de sede; el administrativo de servicio también tiene reportes.
for (const route of ["/almacen-leon/reportes/?reporte=consumos", "/servicio-texcoco/reportes/?reporte=traspasos"]) {
  const { page, context, tag } = await openPage(browser, { width: 390, theme: "oscuro", route });
  expect((await page.getByRole("combobox", { name: "Sede y almacén" }).count()) === 0, `${tag}: una sede puede filtrar por sede`);
  await seen(page.getByRole("list", { name: /^Reporte de/ }).getByRole("listitem"), `${tag}: el reporte de la sede está vacío`);
  await checkLayout(page, tag, true);
  await shot(page, `sede-${route.split("/")[1]}-390-oscuro`);
  await context.close();
}

await browser.close();
finish(outDir);
