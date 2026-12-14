// Revisión de la Fase 2: shell, navegación con teclado, barra inferior móvil y el Inicio de unidad.
// Uso: npm run build, servir `out` en el puerto 4173 y `node qa/fase-2.mjs`.
import { join } from "node:path";
import { checkLayout, finish, launch, openPage, problems } from "./comun.mjs";

const outDir = join(import.meta.dirname, "fase-2");
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(outDir, `${name}.png`), fullPage });
const expect = (ok, message) => ok || problems.push(message);

const browser = await launch();

// 1. Inicio de Unidad Norte en los tres anchos y los dos temas.
for (const theme of ["claro", "oscuro"])
  for (const width of [390, 768, 1440]) {
    const { page, context, tag } = await openPage(browser, { width, theme, route: "/norte/inicio/" });
    await checkLayout(page, tag, width < 768);
    await shot(page, `${width}_norte-inicio_${theme}`, true);
    await context.close();
  }

// 2. Otras unidades y una pantalla pendiente, en claro.
for (const [route, name] of [["/oriente/inicio/", "oriente-inicio"], ["/poniente/inicio/", "poniente-inicio"], ["/sur/inicio/", "sur-inicio"], ["/direccion/inicio/", "direccion-inicio"], ["/central/surtir/", "central-surtir"]])
  for (const width of [390, 1440]) {
    const { page, context, tag } = await openPage(browser, { width, route });
    await checkLayout(page, tag, width < 768);
    if (name !== "sur-inicio" && name !== "central-surtir") await shot(page, `${width}_${name}_claro`, width === 390);
    await context.close();
  }

// 3. Escritorio: teclado, búsqueda, kardex, selector de rol y barra colapsada.
{
  const { page, context } = await openPage(browser, { width: 1440, route: "/norte/inicio/" });

  // El primer Tab llega a "Saltar al contenido" y después al menú.
  await page.keyboard.press("Tab");
  expect((await page.evaluate(() => document.activeElement?.textContent)) === "Saltar al contenido", "teclado: el primer Tab no llega a «Saltar al contenido»");
  const reached = [];
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Tab");
    reached.push(await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || "").trim().slice(0, 40)));
  }
  for (const label of ["Pedir al central", "Recibir envíos", "Entregar a áreas", "Conteo y bajas", "Existencias", "Movimientos", "Guía de la demo", "Recibir", "Hacer pedido"])
    expect(reached.some((r) => r.startsWith(label)), `teclado: no se llega con Tab a «${label}» (${reached.join(" | ")})`);

  // Navegar con teclado a Recibir envíos desde el menú.
  await page.goto(page.url());
  await page.waitForSelector("[data-slot=page-header]");
  const menu = page.getByRole("navigation", { name: /Menú de/ });
  await menu.getByRole("link", { name: "Recibir envíos" }).focus();
  await shot(page, "1440_foco-menu_claro");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/norte/recibir/");
  expect((await menu.getByRole("link", { name: "Recibir envíos" }).getAttribute("aria-current")) === "page", "teclado: el menú no marca la pantalla actual");
  await page.goBack();
  await page.waitForURL("**/norte/inicio/");

  // Ctrl+K abre la búsqueda; se busca un insumo y Enter abre su kardex.
  await page.keyboard.press("Control+k");
  await page.waitForSelector("[data-slot=command-input]");
  await page.keyboard.type("tubo lila");
  await page.waitForTimeout(250);
  await shot(page, "1440_busqueda_claro");
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-slot=sheet-content]");
  await page.waitForTimeout(350);
  expect(await page.getByRole("heading", { name: /Tubo tapa lila/ }).isVisible(), "búsqueda: Enter no abrió el kardex del insumo");
  await shot(page, "1440_kardex_claro");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  // Buscar un folio.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("EN-00110");
  await page.waitForTimeout(250);
  expect(await page.getByRole("option", { name: /EN-00110/ }).isVisible(), "búsqueda: no aparece el folio EN-00110");
  await page.keyboard.press("Escape");

  // Selector de rol con teclado.
  await page.getByRole("button", { name: /Cambiar de espacio/ }).focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector("[role=menu]");
  await page.waitForTimeout(250);
  await shot(page, "1440_selector-rol_claro");
  await page.getByRole("menuitem", { name: /Unidad Oriente/ }).click();
  await page.waitForURL("**/oriente/inicio/");
  await page.waitForSelector("text=Hola, Miguel");

  // Barra lateral colapsada a íconos.
  await page.getByRole("button", { name: "Mostrar u ocultar el menú" }).click();
  await page.waitForTimeout(350);
  await shot(page, "1440_barra-colapsada_claro");

  // La ayuda ⓘ y la guía.
  await page.getByRole("button", { name: "Ayuda de esta pantalla" }).click();
  await page.waitForTimeout(250);
  await shot(page, "1440_ayuda_claro");
  await context.close();
}

// 4. Móvil: barra inferior, "Más", selector de rol y kardex.
{
  const { page, context, tag } = await openPage(browser, { width: 390, route: "/norte/inicio/" });
  await shot(page, "390_norte-inicio_pliegue_claro");
  await page.getByRole("link", { name: /^Recibir/ }).last().click();
  await page.waitForURL("**/norte/recibir/");
  expect((await page.locator("nav a[aria-current=page]").last().textContent())?.includes("Recibir"), "móvil: la barra inferior no marca Recibir");
  await page.getByRole("button", { name: /Más/ }).click();
  await page.waitForSelector("[data-slot=sheet-content]");
  await page.waitForTimeout(350);
  await checkLayout(page, tag + " (Más)", true);
  await shot(page, "390_mas_claro");
  await page.getByRole("link", { name: "Existencias" }).click();
  await page.waitForURL("**/norte/existencias/");

  await page.getByRole("button", { name: /Cambiar de espacio/ }).click();
  await page.waitForSelector("[data-slot=sheet-content]");
  await page.waitForTimeout(350);
  await checkLayout(page, tag + " (espacios)", true);
  await shot(page, "390_selector-rol_claro");
  await page.getByRole("link", { name: /Unidad Poniente/ }).click();
  await page.waitForURL("**/poniente/inicio/");

  await page.getByRole("button", { name: "Buscar" }).click();
  await page.getByPlaceholder(/Buscar insumo/).fill("clorhex");
  await page.waitForTimeout(250);
  await shot(page, "390_busqueda_claro");
  await page.getByRole("option", { name: /Clorhexidina/ }).click();
  await page.waitForSelector("[data-slot=sheet-content]");
  await page.waitForTimeout(350);
  await checkLayout(page, tag + " (kardex)", true);
  await shot(page, "390_kardex_claro");
  await context.close();
}

await browser.close();
finish(outDir);
