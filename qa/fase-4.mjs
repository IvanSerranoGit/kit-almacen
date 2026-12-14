// Revisión de la Fase 4: pantallas del Almacén Central y los recorridos 3 y 7 de docs/01-producto.md §8, con deshacer.
// Uso: npm run build, servir `out` en el puerto 4173 y `node qa/fase-4.mjs`.
import { join } from "node:path";
import { BASE, checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "fase-4");
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);
const visible = async (locator, message, timeout = 4000) => {
  try {
    await locator.filter({ visible: true }).first().waitFor({ state: "visible", timeout });
  } catch {
    problems.push(message);
  }
};
const go = async (page, route) => {
  await page.goto(BASE + route, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-slot=page-header]");
};
const undoFromSearch = async (page) => {
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Buscar insumo/).fill("deshacer");
  await page.getByRole("option", { name: /Deshacer el último registro/ }).click();
  await page.waitForTimeout(300);
};

const browser = await launch();
const SCREENS = ["inicio", "surtir", "compras", "conteo", "existencias", "caducidades", "movimientos"];

// 1. Cada pantalla en los tres anchos y los dos temas.
for (const theme of ["claro", "oscuro"])
  for (const width of [390, 768, 1440])
    for (const slug of SCREENS) {
      const { page, context, tag } = await openPage(browser, { width, theme, route: `/central/${slug}/` });
      await checkLayout(page, tag, width < 768);
      await shot(page, `${width}_central-${slug}_${theme}`, true);
      await context.close();
    }

for (const width of [390, 1440]) {
  const mobile = width < 768;

  // Recorrido 3 · Central › Surtir: lo de Oriente (se pide antes, recorrido 2) y lo de Poniente.
  {
    const { page, context } = await openPage(browser, { width, route: "/oriente/pedir/" });
    const tag = `${width} recorrido 3`;
    await page.getByRole("button", { name: /Enviar requisición · 9 insumos/ }).click();
    await visible(page.getByText(/Requisición RQ-ORI-\d{4} enviada/), `${tag}: Oriente no pudo pedir`);
    await go(page, "/central/surtir/");
    await visible(page.getByText(/2 requisiciones por surtir/), `${tag}: no hay 2 requisiciones por surtir`);
    await checkLayout(page, tag, mobile);
    await shot(page, `${width}_r3-dos-por-surtir`, true);

    // Poniente primero: es la que tiene insumos que no alcanzan.
    await page.getByRole("button", { name: /^RQ-PTE-0026/ }).filter({ visible: true }).first().click();
    await visible(page.getByRole("heading", { name: /RQ-PTE-0026 · Unidad Poniente/ }), `${tag}: no se seleccionó RQ-PTE-0026`);
    await visible(page.getByText(/quedará «Surtida parcial»/), `${tag}: el pie no anticipa el surtido parcial`);
    await visible(page.getByText(/No alcanza: faltan|Agotado en el central/), `${tag}: no marca los renglones que no alcanzan`);
    await shot(page, `${width}_r3-poniente-parcial`, true);
    await page.getByRole("button", { name: "Surtir y enviar RQ-PTE-0026" }).click();
    await visible(page.getByText("Requisición RQ-PTE-0026 surtida y enviada"), `${tag}: no avisó del surtido de Poniente`);
    await visible(page.getByText(/1 requisición por surtir/), `${tag}: Poniente sigue pendiente`);
    await page.waitForTimeout(300);
    await shot(page, `${width}_r3-poniente-surtida`);

    await page.getByRole("button", { name: "Surtir y enviar", exact: true }).click();
    await visible(page.getByText(/Requisición RQ-ORI-\d{4} surtida y enviada/), `${tag}: no avisó del surtido de Oriente`);
    await visible(page.getByText("No hay requisiciones por surtir", { exact: true }), `${tag}: no quedó vacío tras surtir todo`);
    await page.waitForTimeout(500);
    await checkLayout(page, tag, mobile);
    await shot(page, `${width}_r3-todo-surtido`, true);

    // El envío aparece en tránsito en la unidad y el detalle de la requisición se abre.
    await page.getByRole("button", { name: "Ver detalle de RQ-PTE-0026" }).click();
    await visible(page.locator("[data-slot=sheet-content]").getByText(/RQ-PTE-0026/), `${tag}: no abrió el detalle de la requisición`);
    await page.keyboard.press("Escape");
    await go(page, "/poniente/recibir/");
    await visible(page.getByRole("button", { name: "Confirmar recepción" }), `${tag}: Poniente no ve su envío en tránsito`);

    // Deshacer: primero el surtido de Oriente y luego el de Poniente.
    await go(page, "/central/surtir/");
    await undoFromSearch(page);
    await visible(page.getByText(/1 requisición por surtir/), `${tag}: deshacer no devolvió la requisición de Oriente`);
    await undoFromSearch(page);
    await visible(page.getByText(/2 requisiciones por surtir/), `${tag}: deshacer no devolvió la requisición de Poniente`);
    await context.close();
  }

  // Recorrido 7 · Central › Compras: generar órdenes y recibir la que llega hoy.
  {
    const { page, context } = await openPage(browser, { width, route: "/central/compras/" });
    const tag = `${width} recorrido 7`;
    const suggested = page.getByRole("list", { name: "Compras sugeridas" }).getByRole("listitem");
    expect((await suggested.count()) === 9, `${tag}: no hay 9 compras sugeridas`);
    await visible(page.getByRole("button", { name: /Generar 4 órdenes · \$80,498/ }), `${tag}: el botón no dice 4 órdenes por $80,498`);

    // Desmarcar un insumo cambia el total; volver a marcarlo lo regresa.
    await page.getByRole("checkbox").first().click();
    await visible(page.getByText(/8 de 9 insumos marcados/), `${tag}: desmarcar no actualizó el resumen`);
    await shot(page, `${width}_r7-uno-desmarcado`, true);
    await page.getByRole("checkbox").first().click();
    await visible(page.getByRole("button", { name: /Generar 4 órdenes · \$80,498/ }), `${tag}: volver a marcar no regresó el total`);

    const onOrder = page.getByRole("list", { name: "Órdenes en camino" }).getByRole("listitem");
    const before = await onOrder.count();
    await page.getByRole("button", { name: /Generar 4 órdenes/ }).click();
    await visible(page.getByText("Se generaron 4 órdenes de compra"), `${tag}: no avisó de las órdenes generadas`);
    await visible(page.getByText("No hay compras por hacer hoy", { exact: true }), `${tag}: siguen las compras sugeridas`);
    expect((await onOrder.count()) === before + 4, `${tag}: no aparecieron las 4 órdenes en camino`);
    await page.waitForTimeout(500);
    await checkLayout(page, tag, mobile);
    await shot(page, `${width}_r7-ordenes-generadas`, true);

    // Recibir la que llega hoy.
    const today = onOrder.filter({ hasText: "Llega hoy" }).first();
    const folio = (await today.getByRole("button", { name: /Ver detalle de/ }).getAttribute("aria-label")).replace("Ver detalle de ", "");
    await today.getByRole("button", { name: /Recibir compra/ }).click();
    await visible(page.getByText(`Compra ${folio} recibida`), `${tag}: no avisó de la compra recibida`);
    expect((await onOrder.count()) === before + 3, `${tag}: la orden recibida sigue en camino`);
    await visible(page.locator("[data-slot=data-table]").getByText(folio), `${tag}: la orden no pasó a recibidas`);
    await page.waitForTimeout(300);
    await shot(page, `${width}_r7-compra-recibida`, true);
    await page.locator("[data-slot=data-table] :is(tr, button):visible", { hasText: folio }).first().click();
    await visible(page.locator("[data-slot=sheet-content]").getByText(folio), `${tag}: no abrió el detalle de la orden`);
    await shot(page, `${width}_r7-detalle-orden`);
    await page.keyboard.press("Escape");

    // Deshacer la recepción y las órdenes.
    await undoFromSearch(page);
    expect((await onOrder.count()) === before + 4, `${tag}: deshacer no devolvió la orden a en camino`);
    await undoFromSearch(page);
    await visible(page.getByRole("button", { name: /Generar 4 órdenes · \$80,498/ }), `${tag}: deshacer no devolvió las compras sugeridas`);
    await context.close();
  }

  // Caducidades: filtro y estado vacío. Conteo y movimientos del central cargan con datos.
  {
    const { page, context } = await openPage(browser, { width, route: "/central/caducidades/" });
    const tag = `${width} caducidades`;
    await page.getByRole("combobox", { name: "Mostrar" }).click();
    await page.getByRole("option", { name: "Vencidos" }).click();
    await visible(page.getByText("Sin lotes en este rango", { exact: true }), `${tag}: no muestra el vacío de vencidos`);
    await shot(page, `${width}_caducidades-vacio`);
    await page.getByRole("button", { name: "Ver todos los lotes" }).click();
    await visible(page.getByRole("list", { name: /Lotes de/ }), `${tag}: "Ver todos los lotes" no mostró la lista`);
    await checkLayout(page, tag, mobile);
    await context.close();
  }
}

await browser.close();
finish(outDir);
