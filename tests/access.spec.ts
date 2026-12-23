import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { live, openPanel } from "./helpers";

const overflow = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;

for (const path of ["/", "/en", "/nope"]) {
  test(`${path} has no detectable accessibility issues`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
  });

  test(`${path} never scrolls sideways at 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path);
    expect(await page.evaluate(overflow)).toBe(0);
    if (path !== "/nope") {
      await live(page);
      await page.locator("#reserva button[type=submit]").click();
      expect(await page.evaluate(overflow)).toBe(0);
    }
  });
}

test("offer, price and reservation are visible without scrolling", async ({ page }) => {
  for (const [width, height] of [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 640], [320, 568]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const target of [
      page.getByRole("heading", { level: 1 }),
      page.getByText("Un kit de papel de china y bambú"),
      page.getByText("Desde Q145"),
      page.locator(".hero").getByRole("link", { name: "Reservar mi kit" }),
    ])
      await expect(target, `${width}x${height}`).toBeInViewport({ ratio: 0.99 });
  }
});

test("everything can be done from the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "hardware keyboard");
  await page.goto("/");
  await live(page);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeFocused();

  await page.getByRole("radio", { name: /^Mediano/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: /^Grande/ })).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Rumbo" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Corazón" })).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/kit=l-molinete-7061/);

  await page.getByLabel("Nombre").focus();
  await page.keyboard.type("Tomás");
  await page.keyboard.press("Tab");
  await page.keyboard.type("tomas@example.com");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /Listo, Tomás/ })).toBeFocused();
});

test("reduced motion keeps the kite still in every stage", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await live(page);
  for (const id of ["#inicio", "#armado", "#diseno", "#viento", "#reserva"]) {
    await page.locator(id).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await page.waitForTimeout(250);
    const a = await page.screenshot({ animations: "disabled" });
    await page.waitForTimeout(400);
    const b = await page.screenshot({ animations: "disabled" });
    expect(a.equals(b), id).toBe(true);
  }
});

test("without JavaScript every word is still there", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".slot-hero .still:visible")).toBeVisible();
  for (const text of ["Cruzá las varillas", "Colgá la cola y salí", "Q260", "Rodea las puntas", "Nunca cerca de cables eléctricos"])
    await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
  // The text engine skips <noscript>, so these are checked by selector.
  for (const section of ["#diseno", "#viento", "#reserva"]) await expect(page.locator(`${section} .noscript`)).toBeVisible();
  await context.close();
});

test("the phone keeps the controls inside the first screen of the designer", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone layout");
  await page.goto("/#diseno");
  await live(page);
  await page.locator("#diseno").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await openPanel(page, "Colores");
  await expect(page.locator(".papers")).toBeInViewport({ ratio: 1 });
});
