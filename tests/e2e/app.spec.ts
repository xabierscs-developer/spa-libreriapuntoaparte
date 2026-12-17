import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";


function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

async function ensureOperator(page: Page) {
  await page.goto("/#/");
  await page.getByLabel("Nombre del operario").fill("Operario E2E");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator(".workspace")).toBeVisible();
}

async function createCustomer(page: Page, name: string) {
  await page.goto("/#/clientes");
  await page.getByRole("button", { name: "Nuevo cliente" }).click();
  // el código lo asigna el servidor: el formulario de alta no lo pide
  await expect(page.getByLabel("Código")).toHaveCount(0);
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Crear cliente" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
  await expect(page.getByText(/^C\d{3,}$/)).toBeVisible(); // código automático
}

test("recuerda el operario y permite cambiarlo en un puesto compartido", async ({ page }, testInfo) => {
  await ensureOperator(page);
  await page.reload();
  await expect(page.locator(".workspace")).toBeVisible();
  const menu = page.getByRole("button", { name: "Menú", exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Cambiar operario" }).click();
  await page.getByLabel("Nombre del operario").fill(`Operaria ${testInfo.project.name}`);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator(".workspace")).toBeVisible();
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByText(`Operaria ${testInfo.project.name}`, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Nombre del operario")).toHaveCount(0);
  await expect(page.locator(".workspace")).toBeVisible();
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByText(`Operaria ${testInfo.project.name}`, { exact: true })).toBeVisible();
});

test("primer arranque, caja, ingreso, gasto, borrado y ticket", async ({
  page,
}, testInfo) => {
  const errors = trackErrors(page);
  await ensureOperator(page);

  const stamp = `${testInfo.project.name}-${Date.now()}`;
  await createCustomer(page, `Cliente ${stamp}`);
  const detailUrl = page.url();

  // Caja: buscar por código, recargar 20 y cobrar 2,50
  await page.goto("/#/");
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.getByRole("combobox").fill(stamp);
  await page
    .getByRole("option", { name: new RegExp(`Cliente ${stamp}`) })
    .click();
  await expect(page.getByTestId("balance")).toContainText("0,00");

  await page.getByRole("radio", { name: "Ingreso" }).click();
  await page.getByLabel("Importe", { exact: true }).fill("20");
  await page.getByRole("button", { name: /^Ingresar/ }).click();
  await expect(page.getByTestId("balance")).toContainText("20,00");

  await page.getByRole("radio", { name: "Gasto" }).click();
  await page.getByLabel("Importe", { exact: true }).fill("2,50");
  await page.getByRole("button", { name: /^Cobrar/ }).dblclick(); // doble clic: solo un cobro
  await expect(page.getByTestId("balance")).toContainText("17,50");
  await page.screenshot({
    path: testInfo.outputPath("caja.png"),
    fullPage: true,
  });

  // El gasto puede dejar deuda; el borrado desde el cliente restaura el saldo.
  await page.getByLabel("Importe", { exact: true }).fill("100");
  await page.getByRole("button", { name: /^Cobrar/ }).click();
  await expect(page.getByTestId("balance")).toContainText("-82,50");
  await expect(page.getByTestId("balance")).toHaveClass(/neg/);
  await page.goto(detailUrl);
  await page.getByRole("row").filter({ hasText: "-100,00" }).getByRole("button", { name: /Borrar movimiento/ }).click();
  await page.getByRole("dialog", { name: "¿Borrar este movimiento?" }).getByRole("button", { name: "Borrar movimiento", exact: true }).click();
  await expect(page.getByTestId("balance")).toContainText("17,50");

  // Borrar el gasto desde la papelera, en lugar de anularlo.
  await page.goto(detailUrl);
  await expect(page.getByTestId("balance")).toContainText("17,50");
  const spendRow = page.getByRole("row").filter({ has: page.locator('select:has(option[value="SPEND"]:checked)') });
  await expect(page.getByRole("button", { name: "Anular", exact: true })).toHaveCount(0);
  await spendRow.getByRole("button", { name: /Borrar movimiento/ }).click();
  await page.getByRole("dialog", { name: "¿Borrar este movimiento?" }).getByRole("button", { name: "Borrar movimiento", exact: true }).click();
  await expect(page.getByTestId("balance")).toContainText("20,00");
  await expect(spendRow).toHaveCount(0);

  // Ticket imprimible
  await page.getByRole("link", { name: "Ticket" }).first().click();
  await expect(page.getByRole("article", { name: "Ticket" })).toContainText(
    "Saldo tras la operación",
  );

  expect(errors).toEqual([]);
});

test("edita el tipo en su columna y permite borrar el cliente por separado", async ({ page }) => {
  const errors = trackErrors(page);
  await ensureOperator(page);
  const name = `Borrado ${Date.now()}`;
  await createCustomer(page, name);
  await page.getByLabel("Importe", { exact: true }).fill("10");
  await page.getByRole("button", { name: /^Ingresar/ }).click();
  const type = page.getByLabel(/Cambiar tipo del movimiento/);
  await expect(type).toHaveValue("TOPUP");
  await expect(type.locator("xpath=ancestor::td/preceding-sibling::td")).toHaveCount(1);
  await type.selectOption("SPEND");
  await page.getByRole("dialog", { name: "Cambiar tipo de movimiento" }).getByRole("button", { name: "Guardar cambio", exact: true }).click();
  await expect(page.getByTestId("balance")).toContainText("-10,00");
  await expect(type).toHaveValue("SPEND");
  await page.getByRole("button", { name: "Borrar cliente", exact: true }).click();
  await page.getByRole("dialog", { name: "¿Borrar este cliente?" }).getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await page.getByRole("button", { name: "Borrar cliente", exact: true }).click();
  await page.getByRole("dialog", { name: "¿Borrar este cliente?" }).getByRole("button", { name: "Borrar cliente", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clientes");
  await expect(page.getByRole("status")).toContainText("Cliente y movimientos eliminados");
  expect(errors).toEqual([]);
});

test("auditoría, movimientos, panel y exportaciones", async ({ page }) => {
  const errors = trackErrors(page);
  await ensureOperator(page);

  await page.goto("/#/auditoria");
  await expect(
    page.getByRole("row").filter({ hasText: "OPERATOR_REGISTERED" }).first(),
  ).toBeVisible();

  await page.goto("/#/movimientos");
  await expect(page.getByText(/movimientos · Entradas/)).toBeVisible();

  await page.goto("/#/panel");
  await expect(page.getByText("Saldo disponible actual")).toBeVisible();

  const csv = await page.request.get("/api/v1/exports/customers.csv");
  expect(csv.ok()).toBeTruthy();
  expect((await csv.text()).startsWith("\uFEFFCódigo;Nombre")).toBeTruthy();
  expect(errors).toEqual([]);
});

test("importación de clientes: vista previa con errores y confirmación", async ({
  page,
}, testInfo) => {
  const errors = trackErrors(page);
  await ensureOperator(page);
  const tag = `${testInfo.project.name.slice(0, 2)}${Date.now() % 1_000_000}`;
  mkdirSync(testInfo.outputDir, { recursive: true });

  const bad = `${testInfo.outputDir}/malo.csv`;
  writeFileSync(
    bad,
    `code;name;initial_balance\n${tag}A;Uno;1,234\n${tag}A;Dos;5\n`,
  );
  await page.goto("/#/importar");
  await page.getByLabel(/Fichero/).setInputFiles(bad);
  await page.getByRole("button", { name: "Subir y validar" }).click();
  await expect(page.getByText("2 con errores")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Confirmar e importar/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Descartar" }).click();

  const good = `${testInfo.outputDir}/bueno.csv`;
  writeFileSync(
    good,
    `code;name;initial_balance\n${tag}A;María Núñez;12,50\n${tag}B;Pedro;\n`,
  );
  await page.getByLabel(/Fichero/).setInputFiles(good);
  await page.getByRole("button", { name: "Subir y validar" }).click();
  await expect(page.getByText("2 correctas")).toBeVisible();
  await page.getByRole("button", { name: /Confirmar e importar/ }).click();
  await expect(page.getByText(/Estado: EXECUTED/)).toBeVisible();

  await page.goto(`/#/clientes?q=${tag}A`);
  await expect(page.getByRole("link", { name: "María Núñez" })).toBeVisible();
  await expect(
    page.getByRole("row").filter({ hasText: tag + "A" }),
  ).toContainText("12,50");
  expect(errors).toEqual([]);
});

test("ajustes y copia descargable", async ({
  page,
}, testInfo) => {
  const errors = trackErrors(page);
  await ensureOperator(page);
  await page.goto("/#/ajustes");
  await expect(
    page.getByText("Sin copia de seguridad configurada").first(),
  ).toBeVisible();

  await page
    .getByLabel("Pie del ticket")
    .fill(`Vuelva pronto (${testInfo.project.name})`);
  await page.getByRole("button", { name: /Guardar ajustes/ }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Ajustes guardados" }),
  ).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Descargar copia ahora/ }).click();
  const dl = await downloadPromise;
  expect(dl.suggestedFilename()).toMatch(/^papeleria-\d{8}-\d{6}-\d+\.sql$/);
  expect(errors).toEqual([]);
});

test("todas las vistas sin desbordamiento horizontal y enlaces profundos", async ({
  page,
}, testInfo) => {
  const errors = trackErrors(page);
  await ensureOperator(page);
  for (const route of [
    "/",
    "/clientes",
    "/movimientos",
    "/panel",
    "/importar",
    "/auditoria",
    "/ajustes",
    "/clientes/999999",
    "/no-existe",
  ]) {
    await page.goto(`/#${route}`);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(
      fits,
      `desbordamiento en ${route} (${testInfo.project.name})`,
    ).toBeTruthy();
  }
  await page.goto("/#/clientes?q=zzzz-no-existe");
  await expect(page.getByText("No hay clientes que coincidan")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("clientes.png"),
    fullPage: true,
  });
  expect(errors.filter((e) => !/404|Failed to load resource/.test(e))).toEqual(
    [],
  );
});

test("teclado: Ctrl+K, saltar al contenido y menú móvil con Escape", async ({
  page,
}, testInfo) => {
  await ensureOperator(page);
  await page.goto("/#/clientes");
  await page.keyboard.press("Control+k");
  await expect(page.getByLabel("Buscar clientes")).toBeFocused();

  await page.keyboard.press("Tab");
  if (testInfo.project.name === "mobile") {
    const open = page.getByRole("button", { name: "Menú" });
    await open.click();
    await expect(
      page.getByRole("navigation", { name: "Principal" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Cerrar navegación" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
    await expect(
      page.getByRole("navigation", { name: "Principal" }),
    ).not.toBeVisible();
    await open.click();
    await page.getByRole("link", { name: "Movimientos" }).click();
    await expect(page).toHaveURL(/#\/movimientos$/);
    await expect(page.locator("#main")).toBeFocused();
  } else {
    await expect(
      page.getByRole("navigation", { name: "Principal" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Movimientos" }).click();
    await expect(page).toHaveURL(/#\/movimientos$/);
    await expect(page.locator("#main")).toBeFocused();
  }
});

test("abrir un cliente con carga pendiente no anima el cambio de vista", async ({
  page,
}, testInfo) => {
  await ensureOperator(page);
  const name = `Navegación ${testInfo.project.name}-${Date.now()}`;
  await createCustomer(page, name);
  const id = page.url().split("/").at(-1);

  await page.goto(`/#/clientes?q=${encodeURIComponent(name)}`);
  await page.reload();
  const customerLink = page.getByRole("link", { name, exact: true });
  await expect(customerLink).toBeVisible();
  await page.evaluate(() => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = (options) => {
      document.documentElement.dataset.transitionStarted = "true";
      return start(options);
    };
  });

  let release = () => {};
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/api/v1/customers/${id}`, async (route) => {
    await pending;
    await route.continue();
  });

  try {
    await customerLink.click();
    await expect(page.getByRole("status").filter({ hasText: "Cargando cliente…" })).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-transition-started");
    await expect(page.locator("#main")).toBeFocused();
  } finally {
    release();
  }
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
});

test("editar cliente: el código es de solo lectura y se conserva", async ({
  page,
}, testInfo) => {
  const errors = trackErrors(page);
  await ensureOperator(page);
  const name = `Editable ${testInfo.project.name}-${Date.now()}`;
  await createCustomer(page, name);
  const code = (await page.getByText(/^C\d{3,}$/).innerText()).trim();

  await page.getByRole("button", { name: "Editar" }).click();
  const codeInput = page.getByLabel(/^Código/);
  await expect(codeInput).toHaveValue(code);
  await expect(codeInput).toHaveAttribute("readonly", "");
  await expect(codeInput).toHaveAttribute("aria-readonly", "true");

  await page.getByLabel("Nombre", { exact: true }).fill(`${name} (editado)`);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "(editado)",
  );
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("guarda la hora actual y edita el día desde la celda del historial", async ({ page }, testInfo) => {
  const errors = trackErrors(page);
  await ensureOperator(page);
  await createCustomer(page, `Fechas ${testInfo.project.name}-${Date.now()}`);
  const customerUrl = page.url();
  await page.getByLabel("Importe", { exact: true }).fill("10");
  const before = Date.now();
  const [incomeResponse] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith("/movements") && r.request().method() === "POST"),
    page.getByRole("button", { name: /^Ingresar/ }).click(),
  ]);
  const income = await incomeResponse.json();
  expect(Date.parse(income.createdAt)).toBeGreaterThanOrEqual(before - 2000);
  expect(Date.parse(income.createdAt)).toBeLessThanOrEqual(Date.now() + 2000);
  await expect(page.getByTestId("balance")).toContainText("10,00");
  await page.getByRole("radio", { name: "Gasto" }).click();
  await page.getByLabel("Importe", { exact: true }).fill("2");
  const [spendResponse] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith("/movements") && r.request().method() === "POST"),
    page.getByRole("button", { name: /^Cobrar/ }).click(),
  ]);
  const spend = await spendResponse.json();
  await expect(page.locator("tbody tr").first().getByRole("button", {
    name: `Cambiar fecha del movimiento ${spend.id}`, exact: true,
  })).toBeVisible();
  await page.getByRole("button", { name: `Cambiar fecha del movimiento ${spend.id}`, exact: true }).click();
  const date = page.getByLabel(`Fecha del movimiento ${spend.id}`, { exact: true });
  await expect(date.locator("xpath=ancestor::td")).toHaveCount(1);
  await date.fill("2025-02-15");
  await date.press("Enter");
  const dateDialog = page.getByRole("dialog", { name: "Cambiar fecha del movimiento" });
  await expect(dateDialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  const [changeResponse] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith(`/ledger/${spend.id}/date`) && r.request().method() === "PATCH"),
    dateDialog.getByRole("button", { name: "Guardar cambio" }).click(),
  ]);
  expect(changeResponse.status()).toBe(200);
  const changed = await changeResponse.json();
  const localTime = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid" });
  expect(localTime(changed.createdAt)).toBe(localTime(spend.createdAt));
  await expect(page.locator("tbody tr").first().getByRole("button", {
    name: `Cambiar fecha del movimiento ${income.id}`, exact: true,
  })).toBeVisible();
  await expect(page.getByTestId("balance")).toContainText("8,00");
  await page.goto(`/#/movimientos?customerId=${income.customerId}&from=2025-02-15&to=2025-02-15`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("15/2/25");
  // La misma celda permite editar también desde el historial global.
  await page.getByRole("button", { name: `Cambiar fecha del movimiento ${spend.id}`, exact: true }).click();
  await page.getByLabel(`Fecha del movimiento ${spend.id}`, { exact: true }).fill("2025-02-16");
  await page.getByLabel(`Fecha del movimiento ${spend.id}`, { exact: true }).press("Enter");
  await dateDialog.getByRole("button", { name: "Guardar cambio" }).click();
  await expect(page.getByText("No hay movimientos", { exact: true })).toBeVisible();
  await page.goto(customerUrl);
  await expect(page.getByTestId("balance")).toContainText("8,00");
  expect(errors).toEqual([]);
});
