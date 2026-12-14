// Revisión de la Fase 3: pantallas de unidad y los recorridos 2, 4, 5 y 6 de docs/01-producto.md §8, con deshacer.
// Uso: npm run build, servir `out` en el puerto 4173 y `node qa/fase-3.mjs`.
import { join } from "node:path";
import { checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "fase-3");
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);
const visible = async (locator, message, timeout = 4000) => {
  try {
    await locator.filter({ visible: true }).first().waitFor({ state: "visible", timeout });
  } catch {
    problems.push(message);
  }
};
const undo = async (page, tag) => {
  // El aviso de enfrente es el vigente; los anteriores quedan ocultos detrás.
  await page.locator("[data-sonner-toast][data-front=true]").getByRole("button", { name: "Deshacer" }).click();
  await visible(page.getByText("Se deshizo el último registro"), `${tag}: deshacer no avisó`);
};

const browser = await launch();
const SCREENS = [
  ["/norte/pedir/", "norte-pedir"],
  ["/norte/recibir/", "norte-recibir"],
  ["/norte/entregar/", "norte-entregar"],
  ["/poniente/conteo/", "poniente-conteo"],
  ["/norte/existencias/", "norte-existencias"],
  ["/norte/movimientos/", "norte-movimientos"],
];

// 1. Cada pantalla en los tres anchos y los dos temas.
for (const theme of ["claro", "oscuro"])
  for (const width of [390, 768, 1440])
    for (const [route, name] of SCREENS) {
      const { page, context, tag } = await openPage(browser, { width, theme, route });
      await checkLayout(page, tag, width < 768);
      await shot(page, `${width}_${name}_${theme}`, true);
      await context.close();
    }

// 2. Recorridos de punta a punta, en móvil y en escritorio.
for (const width of [390, 1440]) {
  const mobile = width < 768;

  // Recorrido 2 · Oriente › Pedir: enviar la requisición sugerida de 9 insumos.
  {
    const { page, context } = await openPage(browser, { width, route: "/oriente/pedir/" });
    const tag = `${width} recorrido 2`;
    expect((await page.getByRole("list", { name: "Renglones de la requisición" }).getByRole("listitem").count()) === 9, `${tag}: no hay 9 renglones sugeridos`);
    await shot(page, `${width}_r2-oriente-pedir`, true);
    await page.getByRole("button", { name: /Enviar requisición · 9 insumos/ }).click();
    await visible(page.getByText(/Requisición RQ-ORI-\d{4} enviada/), `${tag}: no apareció el aviso de envío`);
    await visible(page.getByText("Nada por pedir hoy").first(), `${tag}: la requisición no quedó vacía tras enviar`);
    await page.waitForTimeout(400);
    await shot(page, `${width}_r2-enviada`);
    await checkLayout(page, tag, mobile);
    await undo(page, tag);
    await visible(page.getByRole("button", { name: /Enviar requisición · 9 insumos/ }), `${tag}: deshacer no devolvió los 9 sugeridos`);
    await context.close();
  }

  // Recorrido 4 · Norte › Recibir: bajar una cantidad y confirmar con diferencia.
  {
    const { page, context } = await openPage(browser, { width, route: "/norte/recibir/" });
    const tag = `${width} recorrido 4`;
    await page.getByRole("button", { name: "Quitar uno" }).nth(1).click();
    await visible(page.getByText(/^Faltó 1 /), `${tag}: no se ve la diferencia en vivo`);
    await visible(page.getByText(/1 con diferencia/), `${tag}: el resumen no cuenta la diferencia`);
    await page.waitForTimeout(200);
    await shot(page, `${width}_r4-diferencia`, true);
    await checkLayout(page, tag, mobile);
    await page.getByRole("button", { name: "Confirmar recepción" }).click();
    await visible(page.getByText(/Recepción RE-NTE-\d{5} confirmada/), `${tag}: no apareció el aviso de recepción`);
    await visible(page.getByText("Cuando el central surta tu pedido aparecerá aquí."), `${tag}: el envío sigue por confirmar`);
    await page.waitForTimeout(400);
    await shot(page, `${width}_r4-confirmada`);
    // El historial abre el detalle con la diferencia registrada.
    await page.locator("[data-slot=data-table] :is(tr, button):visible", { hasText: "EN-00110" }).first().click();
    await visible(page.getByRole("heading", { name: "Envío EN-00110" }), `${tag}: no abrió el detalle del envío`);
    await visible(page.locator("[data-slot=sheet-content]").getByText(/^Faltó 1 /), `${tag}: el detalle no muestra la diferencia`);
    await page.waitForTimeout(350);
    await shot(page, `${width}_r4-detalle`);
    await page.keyboard.press("Escape");
    await undo(page, tag);
    await visible(page.getByRole("button", { name: "Confirmar recepción" }), `${tag}: deshacer no devolvió el envío`);
    await context.close();
  }

  // Recorrido 5 · Norte › Entregar: un vale a Quirófano.
  {
    const { page, context } = await openPage(browser, { width, route: "/norte/entregar/" });
    const tag = `${width} recorrido 5`;
    await page.getByRole("combobox", { name: "Área que recibe" }).click();
    await page.getByRole("option", { name: "Quirófano" }).click();
    await page.getByRole("combobox", { name: "Agregar insumo" }).click();
    await page.getByPlaceholder("Nombre o clave").fill("guante");
    await page.waitForTimeout(250);
    if (width === 1440) await shot(page, `${width}_r5-buscador`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    // El foco queda en la cantidad: se escribe más de lo disponible para ver el error.
    await page.keyboard.type("9999");
    await visible(page.getByText(/^Solo hay .+ en Unidad Norte\.$/), `${tag}: no avisa que excede lo disponible`);
    await page.waitForTimeout(200);
    await shot(page, `${width}_r5-error`, true);
    await page.getByRole("button", { name: /Registrar entrega/ }).click();
    await visible(page.locator("[data-sonner-toast]", { hasText: "Solo hay" }), `${tag}: registrar con exceso no se bloqueó`);
    const qty = page.getByRole("list", { name: "Renglones del vale" }).getByRole("textbox");
    await qty.fill("3");
    await page.getByRole("button", { name: /Registrar entrega · 1 renglón/ }).click();
    await visible(page.getByText(/Entrega VS-NTE-\d{5} registrada/), `${tag}: no apareció el aviso de entrega`);
    await visible(page.locator("[data-slot=data-table] :visible", { hasText: "capturado" }), `${tag}: el vale no aparece en entregas recientes`);
    await page.waitForTimeout(400);
    await shot(page, `${width}_r5-registrada`, true);
    await checkLayout(page, tag, mobile);
    await undo(page, tag);
    await context.close();
  }

  // Recorrido 6 · Poniente › Conteo y bajas: dar de baja el vencido y aplicar un conteo.
  {
    const { page, context } = await openPage(browser, { width, route: "/poniente/conteo/" });
    const tag = `${width} recorrido 6`;
    await page.getByRole("button", { name: /Dar de baja el lote/ }).click();
    await visible(page.getByText(/Lote L\d{4}-\d{4} dado de baja/), `${tag}: no apareció el aviso de baja`);
    expect((await page.getByRole("button", { name: /Dar de baja el lote/ }).count()) === 0, `${tag}: el lote vencido sigue en la lista`);
    await page.getByRole("button", { name: "Llenar con sistema" }).click();
    const first = page.getByRole("list", { name: "Hoja de conteo" }).getByRole("textbox").first();
    const system = Number(await first.inputValue());
    await first.fill(String(system + 2));
    await visible(page.getByText("Sobra 2"), `${tag}: no se ve la diferencia del conteo`);
    await visible(page.getByText(/1 con diferencia/), `${tag}: el resumen del conteo no cuenta la diferencia`);
    await page.waitForTimeout(200);
    await shot(page, `${width}_r6-conteo`, true);
    await checkLayout(page, tag, mobile);
    await page.getByRole("button", { name: /Aplicar conteo/ }).click();
    await visible(page.getByText(/Conteo CF-PTE-\d{4} aplicado/), `${tag}: no apareció el aviso del conteo`);
    await page.waitForTimeout(400);
    await shot(page, `${width}_r6-aplicado`);
    // Deshacer dos veces: el conteo y la baja.
    await undo(page, tag);
    await page.waitForTimeout(300);
    // El aviso de la baja ya se cerró: el segundo deshacer se hace desde la búsqueda.
    await page.keyboard.press("Control+k");
    await page.getByPlaceholder(/Buscar insumo/).fill("deshacer");
    await page.waitForTimeout(250);
    await page.keyboard.press("Enter");
    await visible(page.getByRole("button", { name: /Dar de baja el lote/ }), `${tag}: deshacer no devolvió el lote vencido`);
    await context.close();
  }
}

// 3. Existencias y Movimientos: filtros, kardex y páginas.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/norte/existencias/" });
  await page.getByRole("searchbox", { name: "Buscar insumo" }).fill("guante");
  await page.waitForTimeout(200);
  expect((await page.locator("tbody tr").count()) > 0 && (await page.locator("tbody tr").count()) < 10, "existencias: el buscador no filtra");
  await page.locator("tbody tr").first().focus();
  await page.keyboard.press("Enter");
  await visible(page.getByRole("heading", { name: /Guante/ }), "existencias: Enter en la fila no abre el kardex");
  await page.keyboard.press("Escape");
  await page.getByRole("searchbox", { name: "Buscar insumo" }).fill("zzz");
  await visible(page.getByText("Ningún insumo con esos filtros"), "existencias: falta el estado vacío");
  await shot(page, "1440_existencias-vacio");
  await page.goto(page.url().replace("existencias", "movimientos"));
  await page.waitForSelector("[data-slot=page-header]");
  await page.getByRole("button", { name: "Siguientes" }).click();
  await visible(page.getByText(/Página 2 de/), "movimientos: no cambia de página");
  await page.getByRole("combobox", { name: "Tipo" }).click();
  await page.getByRole("option", { name: "Entrega a área" }).click();
  await visible(page.getByText(/Página 1 de/), "movimientos: el filtro no vuelve a la primera página");
  await page.getByRole("button", { name: "Solo capturados aquí" }).click();
  await visible(page.getByText("Sin movimientos con esos filtros"), "movimientos: falta el estado vacío");
  await shot(page, "1440_movimientos-vacio");
  await context.close();
}

await browser.close();
finish(outDir);
