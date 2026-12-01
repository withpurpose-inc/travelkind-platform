// Moving about the site: links to the open page and to its sections, Back and
// Forward, and the skip link.
import type { Page } from "@playwright/test";
import {
  ACCOUNT_HEADING,
  expect,
  followHeaderLink,
  footerLink,
  heading,
  logo,
  openMenu,
  headerLink,
  takenOver,
  PAGES,
  shown,
  SKIP,
  test,
  visit,
  WIDE,
} from "./fixtures";

const HOME = PAGES[0].heading;

const scrolled = (page: Page) => page.evaluate(() => window.scrollY);

const toBottom = (page: Page) =>
  page.evaluate(() => window.scrollTo({ top: 1e6, behavior: "instant" }));

const toTop = (page: Page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));

// How far the page is from showing a section: at the top of the screen, or as
// near as the page's end allows.
const distance = (page: Page, id: string) =>
  page.evaluate((section) => {
    const top = document.getElementById(section)!.getBoundingClientRect().top + window.scrollY;
    const end = document.documentElement.scrollHeight - window.innerHeight;
    return Math.abs(window.scrollY - Math.min(top, end));
  }, id);

const reaches = (page: Page, id: string) =>
  expect.poll(() => distance(page, id)).toBeLessThanOrEqual(2);

const outline = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => getComputedStyle(element).outlineStyle);

for (const [name, press] of [
  ["the footer's Home", (page: Page) => footerLink(page, "Home").click()],
  ["the footer logo", (page: Page) => logo(page, "footer").click()],
] as const) {
  test(`${name} scrolls the open home page back to its top`, async ({ page }) => {
    await visit(page, "/");
    await toBottom(page);
    expect(await scrolled(page)).toBeGreaterThan(0);
    await press(page);
    await expect.poll(() => scrolled(page)).toBe(0);
  });
}

test("the header logo scrolls the open home page back to its top", async ({ page }) => {
  await visit(page, "/");
  await page.evaluate(() => window.scrollTo({ top: 25, behavior: "instant" }));
  await logo(page, "header").click();
  await expect.poll(() => scrolled(page)).toBe(0);
});

test("Home leaves an address with a query for the home page, at its top", async ({ page }) => {
  await visit(page, "/?ref=newsletter");
  await toBottom(page);
  await footerLink(page, "Home").click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => scrolled(page)).toBe(0);
});

for (const address of ["/", "/?ref=newsletter"]) {
  test(`a section link works again and again from ${address}`, async ({ page }) => {
    await visit(page, address);
    for (const attempt of [1, 2, 3]) {
      await followHeaderLink(page, "How it works");
      await reaches(page, "how-it-works");
      expect(await scrolled(page), `attempt ${attempt}`).toBeGreaterThan(0);
      await toTop(page);
    }
  });
}

test("a section link from another page arrives at the section", async ({ page }) => {
  await visit(page, "/for-hosts");
  await followHeaderLink(page, "How it works");
  await expect(page).toHaveURL(/\/#how-it-works$/);
  await reaches(page, "how-it-works");
});

test("a section link used by keyboard moves the keyboard there, outlined", async ({
  page,
  viewport,
}) => {
  await visit(page, "/");
  if ((viewport?.width ?? WIDE) < WIDE) {
    await shown(page, "header").getByRole("button", { name: "Menu" }).press("Enter");
  }
  await headerLink(page, "How it works").press("Enter");
  await expect(page.locator("#how-it-works")).toBeFocused();
  expect(await outline(page, "#how-it-works")).toBe("solid");
  // The next Tab goes on from the section, not back to the header.
  await page.keyboard.press("Tab");
  const follows = await page.evaluate(() => {
    const section = document.getElementById("how-it-works")!;
    const relation = section.compareDocumentPosition(document.activeElement!);
    return Boolean(relation & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(follows).toBe(true);
});

test("a section link used by pointer moves the keyboard there, with no outline", async ({
  page,
}) => {
  await visit(page, "/");
  await followHeaderLink(page, "How it works");
  await expect(page.locator("#how-it-works")).toBeFocused();
  expect(await outline(page, "#how-it-works")).toBe("none");
});

test("Back and Forward show the right page after the skip link", async ({ page }) => {
  await visit(page, "/for-hosts");
  await page.getByRole("link", { name: SKIP }).press("Enter");
  await expect(page).toHaveURL(/\/for-hosts#main$/);
  await logo(page, "header").click();
  await expect(heading(page)).toHaveText(HOME);
  await page.goBack();
  await expect(page).toHaveURL(/\/for-hosts#main$/);
  await expect(heading(page)).toHaveText("For host organisations");
  await page.goBack();
  await expect(page).toHaveURL(/\/for-hosts$/);
  await expect(heading(page)).toHaveText("For host organisations");
  await page.goForward();
  await page.goForward();
  await expect(heading(page)).toHaveText(HOME);
});

test("Back and Forward show the right page after section links", async ({ page }) => {
  await visit(page, "/for-hosts");
  await followHeaderLink(page, "About");
  await reaches(page, "about");
  // That link loaded the home page afresh.
  await takenOver(page);
  await followHeaderLink(page, "How it works");
  await reaches(page, "how-it-works");
  await page.goBack();
  await expect(page).toHaveURL(/\/#about$/);
  await expect(heading(page)).toHaveText(HOME);
  await page.goBack();
  await expect(page).toHaveURL(/\/for-hosts$/);
  await expect(heading(page)).toHaveText("For host organisations");
  await page.goForward();
  await expect(heading(page)).toHaveText(HOME);
});

test("the skip link reaches the shown page's content after moving between areas", async ({
  page,
}) => {
  await visit(page, "/");
  await followHeaderLink(page, "Sign in");
  await expect(heading(page)).toHaveText(ACCOUNT_HEADING);
  await logo(page, "header").click();
  await expect(heading(page)).toHaveText(HOME);
  await openMenu(page);
  await headerLink(page, "Sign in").click();
  await expect(heading(page)).toHaveText(ACCOUNT_HEADING);
  // The pages left behind are still in the document, which is what makes this hard.
  expect(await page.locator("main").count()).toBeGreaterThan(1);
  await page.getByRole("link", { name: SKIP }).press("Enter");
  const main = shown(page, "main");
  await expect(main).toBeFocused();
  await expect(main.locator("h1")).toHaveText(ACCOUNT_HEADING);
});
