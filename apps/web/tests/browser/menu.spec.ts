// The header's links on a phone sit in a menu that works without JavaScript.
import type { Page } from "@playwright/test";
import {
  expect,
  heading,
  headerLink,
  HOSTS_HEADING,
  shown,
  takenOver,
  test,
  visit,
  WIDE,
} from "./fixtures";
import { PHONE } from "../../playwright.config";
import { slowConnection } from "./slow-connection";

// A width where the row of links sits under the brand.
const TABLET = { width: 844, height: 600 };
// Pixels by which the open menu may sit from the row it stands in for.
const NEAR = 8;

const menuButton = (page: Page) => shown(page, "header").getByRole("button", { name: "Menu" });
const openNav = (page: Page) => page.locator("header nav:popover-open");

test.use({ viewport: PHONE });

for (const script of [true, false]) {
  test.describe(`${script ? "with" : "without"} JavaScript`, () => {
    test.use({ javaScriptEnabled: script });

    test("opens with Menu, and closes with Close or Escape", async ({ page }) => {
      await page.goto("/");
      const link = headerLink(page, "Placements");
      await expect(link).toBeHidden();
      await menuButton(page).click();
      await expect(page.locator("header nav a").first()).toBeVisible();
      await page.locator("header nav").getByRole("button", { name: "Close" }).click();
      await expect(openNav(page)).toHaveCount(0);
      await menuButton(page).click();
      await expect(openNav(page)).toHaveCount(1);
      await page.keyboard.press("Escape");
      await expect(openNav(page)).toHaveCount(0);
    });

    test("leads to the page chosen, and is closed there", async ({ page }) => {
      await page.goto("/");
      if (script) await takenOver(page);
      await menuButton(page).click();
      await headerLink(page, "For host organisations").click();
      await expect(heading(page)).toHaveText(HOSTS_HEADING);
      await expect(openNav(page)).toHaveCount(0);
    });
  });
}

test("stays open as the rest of a slowly arriving page comes", async ({ page, baseURL }) => {
  const connection = await slowConnection(baseURL!);
  try {
    await page.goto(connection.url, { waitUntil: "commit" });
    await menuButton(page).click();
    await expect(openNav(page)).toHaveCount(1);
    connection.letThrough();
    await takenOver(page);
    await expect(openNav(page)).toHaveCount(1);
    await expect(headerLink(page, "Placements")).toBeVisible();
  } finally {
    connection.close();
  }
});

test("closes after a link to a section of the open page", async ({ page }) => {
  await visit(page, "/");
  await menuButton(page).click();
  await headerLink(page, "About").click();
  await expect(page.locator("#about")).toBeFocused();
  await expect(openNav(page)).toHaveCount(0);
});

test("closes when the screen becomes wide, leaving the links in a row", async ({ page }) => {
  await visit(page, "/");
  await menuButton(page).click();
  await expect(openNav(page)).toHaveCount(1);
  await page.setViewportSize({ ...PHONE, width: WIDE });
  await expect(openNav(page)).toHaveCount(0);
  await expect(headerLink(page, "Placements")).toBeVisible();
  await page.setViewportSize(PHONE);
  await expect(headerLink(page, "Placements")).toBeHidden();
});

for (const [width, menu] of [
  [WIDE - 1, true],
  [WIDE, false],
] as const) {
  test(`at ${width}px has ${menu ? "the menu button" : "the links in a row"}`, async ({ page }) => {
    await page.setViewportSize({ ...PHONE, width });
    await page.goto("/");
    await expect(menuButton(page)).toBeVisible({ visible: menu });
    await expect(page.locator("header nav a").first()).toBeVisible({ visible: !menu });
  });
}

test.describe("left open without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("sits where the row of links is, once the screen widens", async ({ page }) => {
    const place = async () => (await page.locator("header nav").boundingBox())!;
    await page.setViewportSize(TABLET);
    await page.goto("/");
    const row = await place();
    await page.setViewportSize(PHONE);
    await menuButton(page).click();
    await page.setViewportSize(TABLET);
    await expect(openNav(page)).toHaveCount(1);
    const open = await place();
    expect(Math.abs(open.x - row.x)).toBeLessThanOrEqual(NEAR);
    expect(Math.abs(open.y - row.y)).toBeLessThanOrEqual(NEAR);
  });
});
