// Every public page checked by axe against WCAG 2.2 AA (docs/08 §1). Keyboard and
// screen reader checks by hand come on top.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, heading, openMenu, PAGES, test, WIDE } from "./fixtures";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// Each thing found, with where: what a failure needs to say.
async function violations(page: Page) {
  const { violations: found } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return found.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`);
}

for (const { path } of PAGES) {
  test(`${path} has nothing axe objects to`, async ({ page }) => {
    await page.goto(path);
    await expect(heading(page)).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

test("the open phone menu has nothing axe objects to", async ({ page, viewport }) => {
  test.skip((viewport?.width ?? WIDE) >= WIDE, "wide screens have no menu");
  await page.goto("/");
  await openMenu(page);
  await expect(page.locator("header nav:popover-open")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
