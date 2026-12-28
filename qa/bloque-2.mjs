// Revisión del bloque 2 de DIART: catálogo virtualizado e importación desde Excel.
// Uso: npm run build, `node qa/servidor.mjs` y `node qa/bloque-2.mjs`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "bloque-2");
mkdirSync(outDir, { recursive: true });
const shot = (page, name, fullPage = true) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);
const seen = async (locator, message, timeout = 15000) => {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
  } catch {
    problems.push(message);
  }
};

const browser = await launch();

/** Recorre el asistente con el inventario corto de ejemplo. Devuelve con la carga confirmada. */
async function stockWizard(page, tag, capture) {
  const mobile = page.viewportSize().width < 768;
  await capture("importar-1-archivo");
  await page.getByRole("button", { name: "Usar el inventario corto de ejemplo" }).click();
  await seen(page.getByRole("heading", { name: "Encabezados en la fila 3" }), `${tag}: no detectó los encabezados en la fila 3`);
  await checkLayout(page, `${tag} paso 2`, mobile);
  await capture("importar-2-columnas");
  await page.getByRole("button", { name: "Limpiar y validar" }).click();
  await seen(page.getByRole("heading", { name: "36 renglones válidos y 8 con error" }), `${tag}: el resultado de la validación no es 36 válidos y 8 con error`);
  const text = await page.locator("main").innerText();
  for (const fix of ["Los encabezados estaban en la fila 3", "celdas combinadas rellenadas", "fechas escritas como texto convertidas", "números limpiados", "filas vacías ignoradas"]) expect(text.includes(fix), `${tag}: falta en la limpieza: ${fix}`);
  await checkLayout(page, `${tag} paso 3`, mobile);
  await capture("importar-3-limpieza");
  await page.getByRole("button", { name: "Ver los renglones" }).click();
  await page.getByRole("button", { name: /Con error/ }).click();
  await seen(page.getByText("Referencia y lote duplicados en el archivo"), `${tag}: no muestra los duplicados`);
  await checkLayout(page, `${tag} paso 4`, mobile);
  await capture("importar-4-vista-previa");
  await page.getByRole("button", { name: "Continuar" }).click();
  expect(await page.getByRole("button", { name: "Confirmar la carga" }).isDisabled(), `${tag}: se puede confirmar sin método de conciliación`);
  await page.getByLabel(/Método de conciliación/).fill("Conteo físico contra kardex de ALPHA");
  await checkLayout(page, `${tag} paso 5`, mobile);
  await capture("importar-5-confirmar");
  await page.getByRole("button", { name: "Confirmar la carga" }).click();
  await seen(page.getByRole("heading", { name: "Carga IMP-0001 registrada" }), `${tag}: no registró la carga`);
  await seen(page.getByText("En revisión"), `${tag}: la carga no quedó en revisión`);
  await checkLayout(page, `${tag} carga registrada`, mobile);
  await capture("importar-6-registrada");
}

// Asistente completo en los tres anchos (claro) y en celular oscuro.
for (const [width, theme] of [[390, "claro"], [768, "claro"], [1440, "claro"], [390, "oscuro"], [1440, "oscuro"]]) {
  const { page, context, tag } = await openPage(browser, { width, theme, route: "/cedis/importar/" });
  await checkLayout(page, tag, width < 768);
  await stockWizard(page, tag, (name) => shot(page, `${name}-${width}-${theme}`));
  if (width === 1440 && theme === "claro") {
    // Reporte descargable y alta del artículo nuevo en el catálogo.
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar reporte" }).click()]);
    expect(download.suggestedFilename() === "reporte-IMP-0001.xlsx", `reporte con nombre inesperado: ${download.suggestedFilename()}`);
    await page.getByRole("link", { name: "Ver catálogo" }).click();
    await page.getByRole("searchbox", { name: "Buscar" }).fill("SLF-EJ");
    await seen(page.getByRole("button", { name: /SLF-EJ-275-22/ }), "el artículo nuevo de la carga no está en el catálogo");
    await seen(page.getByText("1 de 421 referencias"), "el catálogo no quedó en 421 referencias");
  }
  await context.close();
}

// Plantilla oficial.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/gerencia/importar/" });
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar la plantilla oficial" }).click()]);
  expect(download.suggestedFilename() === "plantilla-existencias-diart.xlsx", `plantilla con nombre inesperado: ${download.suggestedFilename()}`);
  await context.close();
}

// Catálogo en los tres anchos y los dos temas, con ficha.
for (const width of [390, 768, 1440])
  for (const theme of ["claro", "oscuro"]) {
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/gerencia/catalogo/" });
    await page.getByRole("list", { name: "Artículos del catálogo" }).getByRole("listitem").first().waitFor();
    await checkLayout(page, tag, width < 768);
    await shot(page, `catalogo-${width}-${theme}`, false);
    await page.getByRole("searchbox", { name: "Buscar" }).fill("stent 3.0 18");
    await page.waitForTimeout(250);
    await page.getByRole("list", { name: "Artículos del catálogo" }).getByRole("button").first().click();
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(400);
    await checkLayout(page, `${tag} ficha`, width < 768);
    await shot(page, `catalogo-ficha-${width}-${theme}`, false);
    await context.close();
  }

// Alta y edición manual.
{
  const { page, context, tag } = await openPage(browser, { width: 1440, route: "/gerencia/catalogo/" });
  await page.getByRole("button", { name: "Nuevo artículo" }).first().click();
  await page.getByRole("button", { name: "Dar de alta" }).click();
  await seen(page.getByText("Escribe la referencia."), `${tag}: el alta no valida la referencia`);
  await shot(page, "catalogo-alta-errores-1440-claro", false);
  await page.getByLabel("Referencia").fill("qa-nueva-01");
  await page.getByLabel("Descripción").fill("Balón de prueba 2.5 × 15 mm");
  await page.getByRole("combobox", { name: "Familia" }).last().click();
  await page.getByRole("option", { name: "Balones" }).click();
  await page.getByLabel(/Costo unitario/).fill("4,500");
  await page.getByRole("button", { name: "Dar de alta" }).click();
  await seen(page.getByRole("button", { name: /QA-NUEVA-01/ }), `${tag}: el artículo nuevo no aparece`);
  await page.getByRole("button", { name: /QA-NUEVA-01/ }).click();
  await page.getByRole("button", { name: "Editar artículo" }).click();
  await page.getByLabel("Descripción").fill("Balón de prueba 2.5 × 20 mm");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await seen(page.getByRole("heading", { name: "Balón de prueba 2.5 × 20 mm" }), `${tag}: la edición no se guardó`);
  await shot(page, "catalogo-editado-1440-claro", false);
  // Compras solo consulta.
  await page.goto(new URL("/compras/catalogo/", page.url()).href, { waitUntil: "networkidle" });
  await page.getByRole("list", { name: "Artículos del catálogo" }).getByRole("listitem").first().waitFor();
  expect((await page.getByRole("button", { name: "Nuevo artículo" }).count()) === 0, "Compras puede dar de alta artículos");
  await context.close();
}

// Volumen: 10,000 referencias por el asistente y catálogo fluido.
for (const width of [1440, 390]) {
  const { page, context, tag } = await openPage(browser, { width, route: "/gerencia/importar/" });
  await page.getByText("Catálogo de artículos", { exact: true }).click();
  const start = Date.now();
  await page.getByRole("button", { name: "Probar con 10,000 referencias" }).click();
  await seen(page.getByRole("heading", { name: "Encabezados en la fila 1" }), `${tag}: no leyó el archivo de 10,000`, 30000);
  const read = Date.now() - start;
  const startValidate = Date.now();
  await page.getByRole("button", { name: "Limpiar y validar" }).click();
  await seen(page.getByRole("heading", { name: "Los 10,000 renglones son válidos" }), `${tag}: no validó las 10,000`, 30000);
  const validated = Date.now() - startValidate;
  await page.getByRole("button", { name: "Ver los renglones" }).click();
  await page.getByRole("list", { name: "Renglones del archivo" }).waitFor();
  const previewRows = await page.getByRole("list", { name: "Renglones del archivo" }).getByRole("listitem").count();
  expect(previewRows < 60, `${tag}: la vista previa dibuja ${previewRows} renglones a la vez`);
  await shot(page, `volumen-vista-previa-${width}-claro`, false);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Confirmar la carga" }).click();
  await seen(page.getByRole("heading", { name: /Carga IMP-0001 registrada/ }), `${tag}: no registró las 10,000`);
  await page.getByRole("link", { name: "Ver catálogo" }).click();
  await seen(page.getByText("10,420 referencias").first(), `${tag}: el catálogo no tiene 10,420 referencias`);
  await page.getByRole("list", { name: "Artículos del catálogo" }).getByRole("listitem").first().waitFor();
  const drawn = await page.getByRole("list", { name: "Artículos del catálogo" }).getByRole("listitem").count();
  expect(drawn < 80, `${tag}: el catálogo dibuja ${drawn} renglones a la vez`);
  // Desplazamiento: cuadros largos al recorrer la lista.
  const frames = await page.evaluate(async () => {
    const times = [];
    let last = performance.now();
    for (let i = 0; i < 90; i++) {
      window.scrollBy(0, 900);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const now = performance.now();
      times.push(now - last);
      last = now;
    }
    return { worst: Math.max(...times), slow: times.filter((t) => t > 50).length };
  });
  expect(frames.slow <= 2, `${tag}: ${frames.slow} cuadros de más de 50 ms al desplazar (peor: ${Math.round(frames.worst)} ms)`);
  const startSearch = Date.now();
  await page.getByRole("searchbox", { name: "Buscar" }).fill("sintético 9999");
  await seen(page.getByText("1 de 10,420 referencias"), `${tag}: la búsqueda no encontró la referencia 9999`);
  const searched = Date.now() - startSearch;
  await checkLayout(page, `${tag} catálogo 10,420`, width < 768);
  await shot(page, `volumen-catalogo-${width}-claro`, false);
  console.log(`${tag}: leer ${read} ms · validar ${validated} ms · buscar ${searched} ms · ${drawn} renglones dibujados · peor cuadro ${Math.round(frames.worst)} ms`);
  // El catálogo importado sobrevive a recargar la página.
  await page.reload({ waitUntil: "networkidle" });
  await seen(page.getByText("10,420 referencias").first(), `${tag}: el catálogo importado no se conservó al recargar`);
  await context.close();
}

await browser.close();
finish(outDir);
