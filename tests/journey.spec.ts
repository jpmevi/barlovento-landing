import { expect, test } from "@playwright/test";
import { live, openPanel, watch } from "./helpers";

test("design a kite, share it, open the link and reserve", async ({ page, context, browser }, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const problems = watch(page);
  await page.goto("/");
  await live(page);

  await page.getByRole("link", { name: "Elegir colores primero" }).click();
  await openPanel(page, "Tamaño");
  await page.getByRole("radio", { name: /^Grande/ }).check({ force: true });
  await openPanel(page, "Patrón");
  await page.getByRole("radio", { name: "Lucero" }).check({ force: true });
  await openPanel(page, "Colores");
  await page.getByRole("radio", { name: "Fondo" }).check({ force: true });
  await page.getByRole("radio", { name: "Jade" }).check({ force: true });
  await expect(page).toHaveURL(/kit=l-lucero-8041/);

  await page.locator("#diseno").getByRole("button", { name: "Copiar enlace de este diseño" }).click();
  await expect(page.locator("#diseno").getByRole("status").filter({ hasText: "Enlace copiado" })).toBeAttached();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("kit=l-lucero-8041#diseno");

  // Someone else, on another device, opens the link.
  const { origin } = new URL(page.url());
  await page.close();
  const theirs = await browser.newContext({ ...info.project.use, baseURL: origin });
  const friend = await theirs.newPage();
  problems.push(...watch(friend));
  await friend.goto(link);
  await live(friend);
  await expect(friend.getByText("Este diseño llegó por un enlace.")).toBeVisible();
  await openPanel(friend, "Tamaño");
  await expect(friend.getByRole("radio", { name: /^Grande/ })).toBeChecked();
  await friend.getByRole("link", { name: /Reservar este barrilete/ }).click();

  await friend.getByLabel("Nombre").fill("Ana Lucía Xicará");
  await friend.getByLabel("Correo").fill("ana@example.com");
  await friend.getByRole("radio", { name: /Recoger/ }).check();
  await friend.getByLabel("Cuántos kits").selectOption("2");
  await expect(friend.locator(".bill .total dd")).toHaveText("Q520");

  const sent: string[] = [];
  friend.on("request", (r) => sent.push(r.url()));
  await friend.locator("#reserva form").getByRole("button", { name: "Reservar mi kit" }).click();
  const title = friend.getByRole("heading", { name: /Listo, Ana/ });
  await expect(title).toBeFocused();
  await expect(friend.getByText("No se envió ningún dato, no se cobró nada")).toBeVisible();
  await expect(friend.locator(".done")).toContainText("2 × Grande, patrón Lucero");
  expect(sent).toEqual([]);
  expect(problems).toEqual([]);
  await theirs.close();
});

test("undo and redo walk through the design history", async ({ page }) => {
  await page.goto("/");
  await live(page);
  const designer = page.locator("#diseno");
  await designer.scrollIntoViewIfNeeded();
  await openPanel(page, "Colores");
  await page.getByRole("radio", { name: "Limón" }).check({ force: true });
  await expect(page).toHaveURL(/kit=m-rumbo-8361/);
  await designer.getByRole("button", { name: "Deshacer" }).click();
  await expect(page).not.toHaveURL(/kit=/);
  await designer.getByRole("button", { name: "Rehacer" }).click();
  await expect(page).toHaveURL(/kit=m-rumbo-8361/);
  await page.keyboard.press("Control+z");
  await expect(page).not.toHaveURL(/kit=/);
});

test("a broken share link falls back to the default kite", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/?kit=xl-%3Cscript%3E-9999");
  await live(page);
  await openPanel(page, "Tamaño");
  await expect(page.getByRole("radio", { name: /^Mediano/ })).toBeChecked();
  expect(problems).toEqual([]);
});

test("the form says what is wrong and where", async ({ page }) => {
  await page.goto("/#reserva");
  await live(page);
  const submit = page.locator("#reserva form").getByRole("button", { name: "Reservar mi kit" });
  await submit.click();
  await expect(page.getByRole("alert").filter({ hasText: "Falta corregir 2 datos." })).toBeVisible();
  await expect(page.getByLabel("Nombre")).toBeFocused();
  await expect(page.getByLabel("Nombre")).toHaveAccessibleDescription(/Escribí tu nombre/);
  await page.getByLabel("Nombre").fill("Jo");
  await page.getByLabel("Correo").fill("jo@correo");
  await submit.click();
  await expect(page.getByLabel("Correo")).toHaveAccessibleDescription(/le falta algo/);
  await page.getByLabel("Correo").fill("jo@correo.com");
  await submit.click();
  await expect(page.getByRole("heading", { name: /Listo, Jo/ })).toBeVisible();
});

test("the design survives a change of language", async ({ page }) => {
  await page.goto("/?kit=s-filo-2047");
  await live(page);
  await page.getByRole("link", { name: "EN, English" }).click();
  await expect(page).toHaveURL(/\/en\?kit=s-filo-2047/);
  await live(page);
  await openPanel(page, "Size");
  await expect(page.getByRole("radio", { name: /^Small/ })).toBeChecked();
});
