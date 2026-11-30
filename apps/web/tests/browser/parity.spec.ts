// The wireframe's layout values, which the app keeps (docs/06, "UI alignment").
// Measured on the wireframe itself (handoff dist/index.html), which is outside
// this repository. Where a listed change makes a value differ, it isn't here.
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { WIREFRAME } from "./wireframe";

// Each property of the first element found. Sizes are in pixels.
const measure = (page: Page, selector: string, properties: ReadonlyArray<string>) =>
  page
    .locator(selector)
    .first()
    .evaluate((element, asked) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return Object.fromEntries(
        asked.map((name) => [
          name,
          name === "width" || name === "height"
            ? `${Math.round(box[name])}px`
            : style.getPropertyValue(name),
        ]),
      );
    }, properties);

for (const { width, parts } of WIREFRAME) {
  test(`matches the wireframe's layout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const found: Record<string, Record<string, string>> = {};
    for (const [selector, expected] of Object.entries(parts)) {
      found[selector] = await measure(page, selector, Object.keys(expected));
    }
    expect(found).toEqual(parts);
  });
}
