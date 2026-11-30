// Every public page checked by axe against WCAG 2.2 AA (docs/08 §1). Keyboard and
// screen reader checks by hand come on top.
import { expect, heading, openMenu, PAGES, test, violations, WIDE } from "./fixtures";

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
