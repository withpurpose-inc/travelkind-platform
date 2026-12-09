// Admin's workspace as a browser draws it: its links, its overview, and how it
// moves (docs/06).
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { query } from "../../../../tools/test-database";
import { conditionsCopy } from "../../src/features/conditions/copy";
import { invitationsCopy } from "../../src/features/invitations/copy";
import { adminCopy } from "../../src/features/admin/copy";
import { ADMIN_LINKS } from "../../src/features/admin/links";
import { AREAS, button, emailField, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { drawnWell, heading, shown, tooSmall } from "./fixtures";
import { database } from "./shared-state";

const workspace = (page: Page) =>
  shown(page, "main").getByRole("navigation", { name: AREAS.admin.eyebrow });

const movement = (page: Page) =>
  shown(page, "main header").evaluate((element) => getComputedStyle(element).animationName);

test("each page of it is reached by its links, drawn whole and marked as open", async ({
  page,
  mail,
  person,
}) => {
  // Each page is checked whole, which takes longer than a test's usual time.
  test.slow();
  await enrolledAdmin(page, { person, mail });
  await expect(heading(page)).toHaveText(adminCopy.title);
  expect(await tooSmall(workspace(page).getByRole("link"))).toEqual([]);
  for (const { href, label } of ADMIN_LINKS) {
    // A link may carry a count after its name, such as of what waits.
    const named = new RegExp(`^${label}(\\s*\\d+)?$`);
    await workspace(page).getByRole("link", { name: named }).click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(workspace(page).locator('[aria-current="page"]')).toHaveText(named);
    await drawnWell(page);
  }
});

test("its pages are drawn well with records in them", async ({ page, mail, person }) => {
  test.slow();
  await enrolledAdmin(page, { person, mail });
  const id = randomUUID();
  await query(
    database(),
    `INSERT INTO organisation (id, status, details, details_field_set_version)
     VALUES ('${id}', 'ready_to_sign', '{"organisation_name": "A Trust with a rather long name",
       "country_or_region": "Somewhere"}', 1)`,
  );
  // An invitation, which also puts a message in the log.
  const guest = mail.address();
  await page.goto("/admin/users");
  await emailField(page).fill(guest);
  await button(page, invitationsCopy.invite.submit).click();
  await expect(page.getByRole("row", { name: guest })).toBeVisible();
  await drawnWell(page);
  expect(await tooSmall(shown(page, "tbody").getByRole("button"))).toEqual([]);
  // A shadow at each side that more can be scrolled to: its cover moves with the
  // records, and the shadow stays at the edge.
  const edges = shown(page, "main [role=region]");
  await expect(edges).toHaveCSS("background-attachment", "local, local, scroll, scroll");

  const { make, list } = conditionsCopy.admin;
  const label = `Drawn ${id.slice(0, 8)}`;
  await page.goto("/admin/settings/conditions");
  await page.getByRole("textbox", { name: make.label }).fill(label);
  await page.getByRole("textbox", { name: make.words }).fill("[Made-up conditions.]");
  await button(page, make.submit).click();
  await expect(page.getByRole("status")).toHaveText(make.done(label));
  await expect(page.getByRole("row", { name: label })).toContainText(list.other);
  await drawnWell(page);

  await page.goto("/admin/settings/content/organisation");
  await shown(page, "main").locator("summary").first().click();
  await drawnWell(page);

  for (const address of ["/admin", "/admin/organisations", `/admin/organisations/${id}`]) {
    await page.goto(address);
    await drawnWell(page);
  }
  await page.goto("/admin/notifications");
  await expect(page.getByRole("row").nth(1)).toBeVisible();
  await drawnWell(page);
});

// One that failed, say: it is made for the whole width.
test("a page made for the whole width fills the column beside the links", async ({
  page,
  mail,
  person,
}) => {
  await enrolledAdmin(page, { person, mail });
  await expect(heading(page)).toHaveText(AREAS.admin.heading);
  const [inner, outer] = await shown(page, "main aside + div").evaluate((column) => {
    const wide = column.appendChild(document.createElement("section"));
    wide.className = "page-column";
    return [wide.getBoundingClientRect().width, column.getBoundingClientRect().width];
  });
  expect(inner).toBe(outer);
});

test("it moves only for a reader who has not asked for less", async ({ page, mail, person }) => {
  await enrolledAdmin(page, { person, mail });
  await expect(heading(page)).toHaveText(adminCopy.title);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await movement(page)).toBe("rise-in");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await movement(page)).toBe("none");
});

test.describe("the links down the side of a long page", () => {
  // The page's own column made far longer than any screen, then scrolled to its
  // end.
  const toTheEndOfALongPage = async (page: Page) => {
    await shown(page, "main aside + div").evaluate((column) => {
      column.appendChild(document.createElement("div")).style.height = "3000px";
    });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  };

  test.beforeEach(async ({ page, mail, person }) => {
    await enrolledAdmin(page, { person, mail });
    await expect(heading(page)).toHaveText(adminCopy.title);
  });

  test("stay in view on a wide screen", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await toTheEndOfALongPage(page);
    for (const link of await workspace(page).getByRole("link").all()) {
      await expect(link).toBeInViewport({ ratio: 1 });
    }
  });

  test("scroll by themselves where the screen is too short for them", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 260 });
    await toTheEndOfALongPage(page);
    const last = workspace(page).getByRole("link").last();
    await expect(last).not.toBeInViewport();
    const scrolled = await page.evaluate(() => window.scrollY);
    // As a keyboard reaches it: the links move, the page does not.
    await last.focus();
    await expect(last).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  });

  test("scroll away with the page on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await toTheEndOfALongPage(page);
    await expect(workspace(page).getByRole("link").first()).not.toBeInViewport();
  });
});
