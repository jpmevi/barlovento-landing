import { expect, test, type Page } from "@playwright/test";
import { live } from "./helpers";

const centre = async (page: Page) => {
  const b = await page.locator(".grab").boundingBox();
  if (!b) throw new Error("no kite");
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test("the kite follows the hand and flies back by itself", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse gesture");
  await page.goto("/");
  await live(page);
  await page.waitForTimeout(800);
  const home = await centre(page);
  await page.mouse.move(home.x, home.y);
  await page.mouse.down();
  await page.mouse.move(home.x - 260, home.y + 90, { steps: 10 });
  await expect.poll(async () => (await centre(page)).x).toBeLessThan(home.x - 200);
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await centre(page)).x - home.x), { timeout: 8000 }).toBeLessThan(90);
});

test("the build buttons move the steps", async ({ page }) => {
  await page.goto("/#armado");
  await live(page);
  const next = page.getByRole("button", { name: "Paso siguiente" });
  await next.click();
  await expect(page.locator(".steps li[data-active=true] h3")).toHaveText("Tensá el contorno");
  await page.getByRole("button", { name: /Ir al paso 6/ }).click();
  await expect(page.locator(".steps li[data-active=true] h3")).toHaveText("Colgá la cola y salí");
  await expect(next).toBeDisabled();
});

test("the wind slider names each strength", async ({ page }) => {
  await page.goto("/#viento");
  await live(page);
  const wind = page.getByRole("slider", { name: /Fuerza del viento/ });
  await wind.fill("55");
  await expect(wind).toHaveAttribute("aria-valuetext", "55 km/h, Ventarrón");
  await expect(page.getByText("Bajalo.")).toBeVisible();
});

test("without WebGL the drawn kite stays and follows the designer", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "OffscreenCanvas");
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...rest: unknown[]) {
      return id === "webgl2" ? null : (get as (...a: unknown[]) => unknown).call(this, id, ...rest);
    } as typeof get;
  });
  await page.goto("/?kit=m-rumbo-4444");
  await expect(page.locator("html")).toHaveAttribute("data-kite", "still");
  await expect(page.locator(".slot-hero .still").first().locator("path[fill='#0c9f7f']").first()).toBeAttached();
  await expect(page.locator(".slot-hero .still:visible")).toBeVisible();
});

test("the kite also flies in browsers that cannot draw from a worker", async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, "OffscreenCanvas"));
  await page.goto("/");
  await live(page);
  expect(page.workers()).toHaveLength(0);
});
