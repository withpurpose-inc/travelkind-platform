// Admin's workspace as a browser draws it: its links, its overview, and how it
// moves (docs/06).
import type { Page } from "@playwright/test";
import { adminCopy } from "../../src/features/admin/copy";
import { ADMIN_LINKS } from "../../src/features/admin/links";
import { AREAS, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { heading, shown, sideways, tooSmall, unstyled, violations } from "./fixtures";

const workspace = (page: Page) =>
  shown(page, "main").getByRole("navigation", { name: AREAS.admin.eyebrow });

const movement = (page: Page) =>
  shown(page, "main header").evaluate((element) => getComputedStyle(element).animationName);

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
    await expect(heading(page)).toBeVisible();
    expect(await violations(page)).toEqual([]);
    expect(await unstyled(page)).toEqual([]);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  }
});

test("it moves only for a reader who has not asked for less", async ({ page, mail, person }) => {
  await enrolledAdmin(page, { person, mail });
  await expect(heading(page)).toHaveText(adminCopy.title);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await movement(page)).toBe("rise-in");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await movement(page)).toBe("none");
});
