// Revisión de la Fase 5: pantallas de Dirección, exportación a ALPHA, guía y recorrido guiado de 8 pasos.
// Uso: npm run build, servir `out` en el puerto 4173 y `node qa/fase-5.mjs`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "fase-5");
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);
const visible = async (locator, message, timeout = 4000) => {
  try {
    await locator.filter({ visible: true }).first().waitFor({ state: "visible", timeout });
  } catch {
    problems.push(message);
  }
};

const browser = await launch();
const SCREENS = ["inicio", "existencias", "consumo", "caducidades", "movimientos", "catalogo", "exportar"];

// 1. Cada pantalla en los tres anchos y los dos temas.
for (const theme of ["claro", "oscuro"])
  for (const width of [390, 768, 1440])
    for (const slug of SCREENS) {
      const { page, context, tag } = await openPage(browser, { width, theme, route: `/direccion/${slug}/` });
      await checkLayout(page, tag, width < 768);
      await shot(page, `${width}_direccion-${slug}_${theme}`, true);
      await context.close();
    }

for (const width of [390, 1440]) {
  const mobile = width < 768;

  // Inicio: cifras del escenario esperado y enlaces a quien resuelve.
  {
    const { page, context } = await openPage(browser, { width, route: "/direccion/inicio/" });
    const tag = `${width} inicio`;
    await visible(page.getByText(/9 insumos por comprar y 2 envíos en camino · nivel de servicio de 97 %/), `${tag}: la línea del día no coincide con el escenario`);
    await visible(page.getByText("$80,498").first(), `${tag}: no aparece la compra sugerida de $80,498`);
    await page.getByRole("link", { name: "Ver compras" }).click();
    await page.waitForURL(/\/central\/compras\//);
    await visible(page.getByRole("heading", { name: "Compras", exact: true }), `${tag}: "Ver compras" no llevó a Compras del central`);
    await context.close();
  }

  // Existencias, ¿Dónde se usó? y Movimientos: filtros.
  {
    const { page, context } = await openPage(browser, { width, route: "/direccion/existencias/" });
    const tag = `${width} existencias`;
    const rows = page.getByRole("list", { name: "Existencias de la red por insumo" }).getByRole("listitem");
    expect((await rows.count()) === 36, `${tag}: la matriz no tiene 36 insumos`);
    await page.getByRole("combobox", { name: "Estado" }).click();
    await page.getByRole("option", { name: "Agotado" }).click();
    const out = await rows.count();
    expect(out > 0 && out < 36, `${tag}: el filtro Agotado no redujo la lista (${out})`);
    await shot(page, `${width}_existencias-agotados`);
    await page.getByRole("searchbox", { name: "Buscar insumo" }).fill("zzzz");
    await visible(page.getByText("Ningún insumo coincide"), `${tag}: no muestra el estado vacío`);
    await context.close();
  }
  {
    const { page, context } = await openPage(browser, { width, route: "/direccion/consumo/" });
    const tag = `${width} consumo`;
    await visible(page.getByRole("heading", { name: "Qué consume urgencias" }), `${tag}: no arranca con el detalle de Urgencias`);
    await page.getByRole("combobox", { name: "Insumo" }).click();
    await page.getByRole("option", { name: /Gasa estéril/ }).click();
    await visible(page.getByRole("heading", { name: /en sobres/ }), `${tag}: al elegir un insumo no cambia a sus unidades`);
    await page.getByRole("combobox", { name: "Área del detalle" }).click();
    await page.getByRole("option", { name: "Laboratorio" }).click();
    await visible(page.getByRole("heading", { name: "Qué consume laboratorio" }), `${tag}: no cambió el área del detalle`);
    await page.waitForTimeout(200);
    await checkLayout(page, tag, mobile);
    await shot(page, `${width}_consumo-insumo`, true);
    await context.close();
  }
  {
    const { page, context } = await openPage(browser, { width, route: "/direccion/movimientos/" });
    const tag = `${width} movimientos`;
    await page.getByRole("combobox", { name: "Almacén" }).click();
    await page.getByRole("option", { name: "Poniente" }).click();
    await visible(page.getByText(/renglones · /), `${tag}: el filtro por almacén no dejó resultados`);
    await checkLayout(page, tag, mobile);
    await context.close();
  }

  // Exportar: el Excel y el TXT se descargan de verdad.
  {
    const { page, context } = await openPage(browser, { width, route: "/direccion/exportar/" });
    const tag = `${width} exportar`;
    const [excel] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar Excel" }).filter({ visible: true }).first().click()]);
    expect(excel.suggestedFilename() === "almacenes_demo_2026-12-12.xlsx", `${tag}: nombre del Excel inesperado: ${excel.suggestedFilename()}`);
    const excelPath = join(outDir, `descarga_${width}.xlsx`);
    await excel.saveAs(excelPath);
    const XLSX = await import("xlsx");
    const book = XLSX.read(readFileSync(excelPath), { cellDates: true });
    expect(book.SheetNames.length === 14, `${tag}: el Excel tiene ${book.SheetNames.length} hojas`);
    expect(book.Sheets.Movimientos?.B2?.t === "d", `${tag}: la fecha de Movimientos no es una fecha real`);
    await visible(page.getByText("Excel descargado"), `${tag}: no avisó de la descarga`);

    const [txt] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar TXT" }).click()]);
    expect(txt.suggestedFilename() === "conteo_fisico_CEN_2026-12-12.txt", `${tag}: nombre del TXT inesperado: ${txt.suggestedFilename()}`);
    const txtPath = join(outDir, `descarga_${width}.txt`);
    await txt.saveAs(txtPath);
    const text = readFileSync(txtPath, "utf8");
    expect(/^[A-Z0-9-]+\t\d+\r\n/.test(text) && text.endsWith("\r\n"), `${tag}: el TXT no lleva clave, tabulador, cantidad y CRLF`);
    await page.waitForTimeout(400);
    await checkLayout(page, tag, mobile);
    await shot(page, `${width}_exportar-descargado`);
    await context.close();
  }

  // Guía y recorrido guiado de 8 pasos, de principio a fin.
  {
    const { page, context } = await openPage(browser, { width, route: "/norte/inicio/" });
    const tag = `${width} guía`;
    await page.getByRole("button", { name: "Guía de la demo" }).filter({ visible: true }).first().click().catch(async () => {
      // En móvil la guía está en "Más".
      await page.getByRole("button", { name: /Más/ }).click();
      await page.getByRole("button", { name: "Guía de la demo" }).click();
    });
    const sheet = page.locator("[data-slot=sheet-content]").filter({ hasText: "Guía de la demo" });
    await visible(sheet.getByRole("button", { name: "Iniciar el recorrido guiado" }), `${tag}: la guía no abrió en Recorrido`);
    await page.waitForTimeout(400);
    await checkLayout(page, tag, mobile);
    await shot(page, `${width}_guia-recorrido`);
    await sheet.getByRole("tab", { name: "La demo" }).click();
    await visible(sheet.getByText("Cómo está organizada la red"), `${tag}: la pestaña "La demo" no cargó`);
    await page.waitForTimeout(200);
    await checkLayout(page, tag, mobile);
    await shot(page, `${width}_guia-la-demo`);
    await sheet.getByRole("tab", { name: "Conceptos" }).click();
    await visible(sheet.getByText("Estados y colores"), `${tag}: la pestaña "Conceptos" no cargó`);
    await page.waitForTimeout(200);
    await shot(page, `${width}_guia-conceptos`);
    await sheet.getByRole("tab", { name: "Recorrido" }).click();
    await sheet.getByRole("button", { name: "Iniciar el recorrido guiado" }).click();

    const STEPS = [/\/direccion\/inicio\//, /\/oriente\/pedir\//, /\/central\/surtir\//, /\/norte\/recibir\//, /\/norte\/entregar\//, /\/poniente\/conteo\//, /\/central\/compras\//, /\/direccion\/exportar\//];
    const bar = page.locator("[data-slot=tour-bar]");
    for (let i = 0; i < STEPS.length; i++) {
      await page.waitForURL(STEPS[i], { timeout: 6000 }).catch(() => problems.push(`${tag}: el paso ${i + 1} no abrió su pantalla`));
      await visible(bar.getByText(`Recorrido · paso ${i + 1} de 8`), `${tag}: la franja no dice paso ${i + 1} de 8`);
      await page.waitForSelector("[data-slot=page-header]");
      if (i === 2) {
        await page.waitForTimeout(300);
        await checkLayout(page, `${tag} paso 3`, mobile);
        await shot(page, `${width}_recorrido-paso-3`);
      }
      await bar.getByRole("button", { name: i === STEPS.length - 1 ? "Terminar" : "Siguiente" }).click();
    }
    expect((await bar.count()) === 0, `${tag}: la franja del recorrido no se cerró al terminar`);
    await context.close();
  }
}

await browser.close();
finish(outDir);
