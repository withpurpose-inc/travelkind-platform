// A visitor who wants to keep a placement signs up and comes back to it, then
// saves and removes it, with or without scripts (docs/06, "Save a placement").
import { NARROWEST } from "../../playwright.config";
import { query } from "../../../../tools/test-database";
import { placementsCopy } from "../../src/features/placements/copy";
import { savedCopy } from "../../src/features/saved/copy";
import { button, copy, emailField, expect, test } from "./account";
import { drawnWell, sideways, violations } from "./fixtures";
import { published } from "./placement-published-steps";
import { shot } from "./placement-steps";
import { database } from "./shared-state";

for (const scripts of [true, false]) {
  test.describe(`saving a placement, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("signs a visitor up, comes back, saves, lists and removes", async ({
      page,
      mail,
      person,
    }, info) => {
      const { title, slug, id } = await published(page, { person, mail });
      const save = page.getByRole("link", { name: `${savedCopy.save}: ${title}` });
      await page.goto(`/placements/${slug}`);
      await save.click();
      await expect(page).toHaveURL(/\/sign-up\?next=/);

      const volunteer = mail.address();
      const { name, submit } = copy.register.roles.volunteer;
      await page.getByRole("radio", { name }).check();
      await emailField(page).fill(volunteer);
      await button(page, submit).click();
      await person.enter(await mail.nextCode(volunteer));
      await expect(page).toHaveURL(new RegExp(`/placements/${slug}$`));

      const keep = button(page, `${savedCopy.save}: ${title}`);
      const drop = button(page, `${savedCopy.remove}: ${title}`);
      await keep.click();
      await expect(drop).toBeVisible();
      await shot(page, info, "saved-on-page");
      if (scripts) expect(await violations(page)).toEqual([]);

      // The card in the search says so too, and takes it back.
      await page.goto("/placements");
      await drop.click();
      await expect(keep).toBeVisible();
      await keep.click();
      await expect(drop).toBeVisible();

      await page.goto(`/placements/${slug}`);
      await page.getByRole("link", { name: savedCopy.list }).click();
      await expect(page).toHaveURL(/\/volunteer$/);
      const list = page.getByRole("region", { name: savedCopy.section });
      await expect(list.getByRole("heading", { level: 2, name: title })).toBeVisible();
      await expect(
        list.getByRole("link", { name: `${placementsCopy.card.view}: ${title}` }),
      ).toBeVisible();
      await shot(page, info, "saved-list");
      if (scripts) await drawnWell(page);

      // Taken down, it says only that it is gone, and can still be removed.
      await query(database(), `UPDATE placement SET status = 'archived' WHERE id = '${id}'`);
      await page.reload();
      await expect(list.getByText(savedCopy.gone)).toBeVisible();
      await expect(list.getByText(title)).toHaveCount(0);
      await page.setViewportSize({ width: NARROWEST.width, height: 800 });
      expect(await sideways(page)).toBeLessThanOrEqual(0);
      await shot(page, info, "saved-gone-narrow");
      await list.getByRole("button", { name: new RegExp(savedCopy.remove) }).click();
      await expect(list.getByText(savedCopy.none)).toBeVisible();
    });
  });
}
