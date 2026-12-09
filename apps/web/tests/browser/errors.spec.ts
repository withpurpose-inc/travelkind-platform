// What a reader sees at an address with no page, and when the app fails: the
// brand, a placeholder for TravelKind's words, and a way home.
import {
  breakTheHeaderOnce,
  expect,
  footerLink,
  heading,
  logo,
  PAGES,
  shown,
  test,
  violations,
  visit,
} from "./fixtures";

const HOME = PAGES[0].heading;
const LIGHT = "rgb(247, 250, 250)";

test.describe("an address with no page", () => {
  // The browser notes the 404 as a failed request.
  test.use({ expected: [/status of 404/] });

  // A page made for each request has begun to answer when it finds there is none
  // (docs/02 §3): its words say so, its status does not. #103 makes it 404.
  const MADE_FOR_EACH_REQUEST = "/placements/nothing-here";
  for (const address of ["/nothing-here", MADE_FOR_EACH_REQUEST]) {
    test(`${address} says there is no page, between the header and footer`, async ({ page }) => {
      const answer = await page.goto(address);
      expect(answer?.status()).toBe(address === MADE_FOR_EACH_REQUEST ? 200 : 404);
      await expect(heading(page)).toHaveText("[Page not found]");
      await expect(page).toHaveTitle("[Page not found] — TravelKind");
      await expect(logo(page, "header")).toBeVisible();
      await expect(footerLink(page, "Privacy")).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    });
  }

  test("leads home", async ({ page }) => {
    await visit(page, "/nothing-here");
    await shown(page, "main").getByRole("link", { name: "Back to homepage" }).click();
    await expect(heading(page)).toHaveText(HOME);
  });

  test("stays light for a reader whose system is dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/nothing-here");
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT);
  });

  test("has nothing axe objects to", async ({ page }) => {
    await page.goto("/nothing-here");
    await expect(heading(page)).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
});

test.describe("a failure of the app", () => {
  const MARK = "broken-by-a-browser-test";
  // The error, which the app and the browser both note.
  test.use({ expected: [new RegExp(MARK)] });

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await breakTheHeaderOnce(page, MARK);
    await page.goto("/");
  });

  test("shows a branded page, light, in place of a blank one", async ({ page }) => {
    await expect(heading(page)).toHaveText("[Something went wrong]");
    await expect(page).toHaveTitle("[Something went wrong]");
    await expect(logo(page, "header")).toBeVisible();
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT);
    // The app's own font, which this page sets for itself.
    await expect(page.locator("h1")).toHaveCSS("font-family", /Montserrat/);
  });

  test("has nothing axe objects to", async ({ page }) => {
    await expect(heading(page)).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test("leads home", async ({ page }) => {
    await expect(heading(page)).toHaveText("[Something went wrong]");
    await shown(page, "main").getByRole("link", { name: "Back to homepage" }).click();
    await expect(heading(page)).toHaveText(HOME);
  });
});
