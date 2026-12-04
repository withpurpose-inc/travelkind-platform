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
import { heading, shown, sideways, tooSmall, unstyled, violations } from "./fixtures";
import { database } from "./shared-state";

const workspace = (page: Page) =>
  shown(page, "main").getByRole("navigation", { name: AREAS.admin.eyebrow });

const movement = (page: Page) =>
  shown(page, "main header").evaluate((element) => getComputedStyle(element).animationName);

// Pixels by which the page is too wide for a small phone whose reader has text
// twice the size. The screen and the text are then put back.
async function sidewaysWithLargeText(page: Page) {
  const was = page.viewportSize()!;
  const textSize = (size: string) =>
    page.evaluate((to) => (document.documentElement.style.fontSize = to), size);
  await page.setViewportSize({ width: 320, height: was.height });
  await textSize("200%");
  const over = await sideways(page);
  await textSize("");
  await page.setViewportSize(was);
  return over;
}

// What a page must be, whatever is on it.
async function drawnWell(page: Page) {
  await expect(heading(page)).toBeVisible();
  expect(await violations(page)).toEqual([]);
  expect(await unstyled(page)).toEqual([]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  expect(await sidewaysWithLargeText(page)).toBeLessThanOrEqual(0);
}

test("each page of it is reached by its links, drawn whole and marked as open", async ({
  page,
  mail,
  person,
}) => {
  await enrolledAdmin(page, { person, mail });
  await expect(heading(page)).toHaveText(adminCopy.title);
  expect(await tooSmall(workspace(page).getByRole("link"))).toEqual([]);
  for (const { href, label } of ADMIN_LINKS) {
    await workspace(page).getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(workspace(page).locator('[aria-current="page"]')).toHaveText(label);
    await drawnWell(page);
  }
});

test("its pages are drawn well with records in them", async ({ page, mail, person }) => {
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
