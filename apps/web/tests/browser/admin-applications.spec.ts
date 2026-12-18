// Admin follows the applications Volunteers send, opens one, and keeps a private
// note on it, with or without scripts (docs/06, D07a).
import { randomUUID } from "node:crypto";
import { adminApplicationsCopy as copy } from "../../src/features/admin-applications/copy";
import { enrolledAdmin } from "./admin";
import { button, expect, test } from "./account";
import { EXPERIENCE, offered } from "./application-steps";
import { drawnWell } from "./fixtures";
import { shot } from "./placement-steps";

for (const scripts of [true, false]) {
  test.describe(`Admin's applications, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("lists what was sent, opens one and keeps a note on it", async ({
      page,
      mail,
      person,
    }, info) => {
      const visitor = { person, mail };
      const note = `Rang the Volunteer about the dates (${randomUUID()}).`;
      const { at } = await offered(page, visitor);
      // The one sent here, among those that others in the run send by the same name.
      const id = at.split("/").at(-1)!;
      await enrolledAdmin(page, visitor);

      await page.goto("/admin/applications");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.title);
      const row = page
        .getByRole("row")
        .filter({ has: page.locator(`a[href$="/admin/applications/${id}"]`) });
      await expect(row).toContainText(copy.status.statuses.selected);
      await shot(page, info, "admin-applications");
      if (scripts) await drawnWell(page);

      // Narrowed to a day that is yet to come, the list says so.
      await page.getByLabel(copy.filter.from).fill("2999-01-01");
      await button(page, copy.filter.apply).click();
      await expect(page).toHaveURL(/from=2999-01-01/);
      await expect(page.getByText(copy.noMatch)).toBeVisible();
      await page.getByRole("link", { name: copy.filter.clear }).click();

      await row.getByRole("link").click();
      await expect(page).toHaveURL(/\/admin\/applications\/[0-9a-f-]{36}$/);
      await expect(page.getByText(EXPERIENCE).first()).toBeVisible();

      await page.getByRole("textbox", { name: copy.notes.label }).fill(note);
      await button(page, copy.notes.save).click();
      await expect(page.getByText(note)).toBeVisible();
      await shot(page, info, "admin-application");
      if (scripts) await drawnWell(page);

      // The note is kept: a fresh visit shows it.
      // Opened afresh: without scripts, a reload would send the form again.
      await page.goto(page.url());
      await expect(page.getByText(note)).toBeVisible();
    });
  });
}
