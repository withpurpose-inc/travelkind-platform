// Large text, narrow screens, targets large enough to tap and a keyboard's way
// through every control (docs/06, "UI alignment").
import type { Page } from "@playwright/test";
import {
  BRAND,
  expect,
  FOOTER_LINKS,
  HEADER_LINKS,
  openMenu,
  PAGES,
  shown,
  SKIP,
  test,
  visit,
  WIDE,
} from "./fixtures";
import { DESKTOP, PHONE } from "../../playwright.config";

const HEIGHT = 800;
const TAP = 44;

// Pixels by which the page is wider than the screen.
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const sizes = (page: Page) =>
  page.evaluate(() => ({
    text: parseFloat(getComputedStyle(document.querySelector("main p")!).fontSize),
    logo: document.querySelector("header img")!.getBoundingClientRect().width,
  }));

for (const width of [320, 360, 390, 430]) {
  for (const { path } of PAGES) {
    test(`${path} at ${width}px with text twice the size`, async ({ page }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await page.goto(path);
      const before = await sizes(page);
      await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      await expect.poll(() => sizes(page).then(({ text }) => text)).toBe(before.text * 2);
      expect((await sizes(page)).logo).toBe(before.logo);
      expect(await sideways(page)).toBeLessThanOrEqual(0);
    });
  }
}

for (const { path } of PAGES) {
  test(`${path} fits a screen 280px wide`, async ({ page }) => {
    await page.setViewportSize({ width: 280, height: HEIGHT });
    await page.goto(path);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

for (const width of [280, 320, 390, 700, 701, 900, 1280]) {
  for (const path of ["/", "/for-hosts"]) {
    test(`header and footer controls at ${width}px on ${path} are large enough`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await page.goto(path);
      await openMenu(page);
      const controls = shown(page, ":is(header, footer) :is(a, button)");
      // Logo and five links above, logo and six below; on a phone, Menu and Close.
      await expect(controls).toHaveCount(width < WIDE ? 15 : 13);
      const small = await controls.evaluateAll(
        (all, least) =>
          all
            .map((control) => ({ name: control.textContent, box: control.getBoundingClientRect() }))
            .filter(({ box }) => Math.min(box.width, box.height) < least - 0.01)
            .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
        TAP,
      );
      expect(small).toEqual([]);
    });
  }
}

const IN_HEADER = HEADER_LINKS.map(([name]) => name);
// The page's own action, then the footer.
const AFTER = ["Find a placement→", BRAND, ...FOOTER_LINKS.map(([name]) => name)];

// What has the keyboard, and whether that can be seen.
const focused = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement!;
    const style = getComputedStyle(element);
    return {
      name: element.getAttribute("aria-label") ?? element.textContent,
      outline: `${style.outlineStyle} ${parseFloat(style.outlineWidth) >= 2}`,
    };
  });

async function expectStops(page: Page, names: ReadonlyArray<string>) {
  for (const name of names) {
    await page.keyboard.press("Tab");
    expect(await focused(page)).toEqual({ name, outline: "solid true" });
  }
}

test("Tab reaches every control of a wide screen in order, each outlined", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  // A link replaced while it has the keyboard would lose it.
  await visit(page, "/");
  await expectStops(page, [SKIP, BRAND, ...IN_HEADER, ...AFTER]);
});

test("Tab and Enter reach every control of a phone, the menu's too", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await visit(page, "/");
  await expectStops(page, [SKIP, BRAND, "Menu"]);
  await page.keyboard.press("Enter");
  await expectStops(page, ["Close", ...IN_HEADER]);
  await page.keyboard.press("Escape");
  await expect.poll(() => focused(page).then(({ name }) => name)).toBe("Menu");
  await expectStops(page, AFTER);
});
