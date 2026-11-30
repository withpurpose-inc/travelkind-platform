// The home page and the shared header and footer against the wireframe (docs/06,
// "UI alignment"), and every page linked from them.
import type { Page } from "@playwright/test";
import {
  expect,
  footerLink,
  FOOTER_LINKS,
  HEADER_LINKS,
  heading,
  openMenu,
  PAGES,
  shown,
  test,
} from "./fixtures";

// The links of the header's or footer's navigation, whether or not a menu is open.
const links = (page: Page, part: "header" | "footer") =>
  shown(page, part)
    .locator("nav a")
    .evaluateAll((all) => all.map((a) => [a.textContent, a.getAttribute("href")]));

// The names of the fonts the browser drew an element's text with.
async function drawnWith(page: Page, selector: string) {
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
  return fonts.map((font) => ({
    face: `${font.familyName} ${font.postScriptName}`,
    ownFile: font.isCustomFont,
  }));
}

test.describe("the home page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("keeps the wireframe's sections in its order, between header and footer", async ({
    page,
  }) => {
    const parts = await page
      .locator("body > *:is(header, main, footer)")
      .evaluateAll((all) => all.map((part) => part.tagName));
    expect(parts).toEqual(["HEADER", "MAIN", "FOOTER"]);
    await expect(page.locator("main > section :is(h1, h2)")).toHaveText([
      /^Your skills\.\s*A locally defined need\.$/,
      "How volunteering with TravelKind works",
      /^Useful expertise\.\s*Local leadership\.$/,
    ]);
    await expect(page.locator("main ol > li h3")).toHaveText([
      "Explore the need",
      "Apply and find the fit",
      "Decide, then prepare",
    ]);
  });

  test("offers the wireframe's links, in its order", async ({ page }) => {
    expect(await links(page, "header")).toEqual(HEADER_LINKS);
    expect(await links(page, "footer")).toEqual(FOOTER_LINKS);
    await openMenu(page);
    for (const link of await shown(page, "header nav").locator("a").all()) {
      await expect(link).toBeInViewport();
    }
    await expect(shown(page, "header nav").locator("a")).toHaveCount(HEADER_LINKS.length);
    await expect(footerLink(page, "Privacy")).toBeVisible();
  });

  test("draws the wordmark in Bebas Neue, TRAVEL bold and KIND light", async ({ page }) => {
    await page.evaluate(() => document.fonts.ready);
    for (const [selector, weight, face] of [
      ["header a b", "700", /Bebas.*Bold/i],
      ["header a span span", "300", /Bebas.*Book/i],
    ] as const) {
      await expect(page.locator(selector)).toHaveCSS("font-weight", weight);
      expect(await drawnWith(page, selector)).toEqual([
        { face: expect.stringMatching(face), ownFile: true },
      ]);
    }
  });

  test("draws headings and text in the app's own Montserrat", async ({ page }) => {
    await page.evaluate(() => document.fonts.ready);
    for (const selector of ["main h1", "main ol p", "footer p"]) {
      expect(await drawnWith(page, selector), selector).toEqual([
        { face: expect.stringMatching(/Montserrat/), ownFile: true },
      ]);
    }
  });
});

for (const { path, heading: title, current } of PAGES) {
  test(`${path} answers, shows its heading and marks itself in the header`, async ({ page }) => {
    const answer = await page.goto(path);
    expect(answer?.status()).toBe(200);
    await expect(heading(page)).toHaveText(title);
    const marked = shown(page, "header").locator('nav a[aria-current="page"]');
    await expect(marked).toHaveText(current);
  });
}

test("the health endpoint says the app reaches its database", async ({ request }) => {
  expect((await request.get("/api/health")).status()).toBe(200);
});
