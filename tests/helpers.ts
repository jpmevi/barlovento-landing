import { expect, type Page } from "@playwright/test";

/** Generous wait: WebGL runs on the processor in these browsers. */
export async function live(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-kite", "live", { timeout: 15_000 });
}

/** On phones the three groups of the designer are tabs. */
export async function openPanel(page: Page, name: string) {
  const tab = page.locator(".panel-tabs").getByRole("button", { name });
  if (await tab.isVisible()) await tab.click();
}

/** Fails the test if the page logs an error or breaks its own policy. */
export function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  return problems;
}
