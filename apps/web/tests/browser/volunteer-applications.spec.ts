// A Volunteer follows their applications, withdraws or declines them, and throws
// away a draft whose placement was taken down, with or without scripts (docs/06).
import { NARROWEST } from "../../playwright.config";
import { myApplicationsCopy as copy } from "../../src/features/my-applications/copy";
import { volunteerCopy } from "../../src/features/volunteer/copy";
import { button, expect, test } from "./account";
import {
  applies,
  EXPERIENCE,
  fillsIn,
  offered,
  onShow,
  signIn,
  signOut,
} from "./application-steps";
import { drawnWell, sideways, violations } from "./fixtures";
import { join } from "./people";
import { published, takeDown } from "./placement-published-steps";
import { shot } from "./placement-steps";

const { answer, status } = copy;

// The browser tells of an answer that says there is no such page.
test.use({ expected: [/status of 404/] });

for (const scripts of [true, false]) {
  test.describe(`a Volunteer's applications, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("follows one from the dashboard and withdraws it, once", async ({
      page,
      context,
      mail,
      person,
    }, info) => {
      const visitor = { person, mail };
      const { slug } = await published(page, visitor);
      const volunteer = await applies(page, visitor, slug);
      const check = async (name: string) => {
        await shot(page, info, name);
        if (scripts) await drawnWell(page);
      };

      await signIn(visitor, volunteer, "volunteer");
      await expect(page.getByRole("list", { name: volunteerCopy.stats.label })).toBeVisible();
      await check("volunteer-dashboard-applied");
      await page.getByRole("link", { name: new RegExp(`^${copy.view}`) }).click();
      await expect(page).toHaveURL(/\/volunteer\/applications\/[0-9a-f-]{36}$/);
      await expect(onShow(page, status.statuses.submitted)).toBeVisible();
      await expect(onShow(page, EXPERIENCE)).toBeVisible();
      await check("volunteer-submitted");

      // The same page, open a second time, to answer from once more.
      const second = await context.newPage();
      await second.goto(page.url());

      // Asked twice: the first press only opens it.
      await page.getByText(answer.withdraw, { exact: true }).click();
      await button(page, answer.withdrawConfirm).click();
      await expect(onShow(page, status.statuses.withdrawn)).toBeVisible();
      await expect(button(page, answer.withdrawConfirm)).toHaveCount(0);
      await check("volunteer-withdrawn");

      await second.getByText(answer.withdraw, { exact: true }).click();
      await button(second, answer.withdrawConfirm).click();
      await expect(onShow(second, answer.problems.locked)).toBeVisible();
      if (scripts) expect(await violations(second)).toEqual([]);
    });
  });
}

test("declines an offer reached from its email, and no one else reads it", async ({
  page,
  mail,
  person,
}, info) => {
  const visitor = { person, mail };
  const { volunteer, at } = await offered(page, visitor);
  const missing = page.getByRole("heading", { name: "[Page not found]" });

  await join(visitor);
  await page.goto(at);
  await expect(missing).toBeVisible();
  await page.goto("/volunteer/applications");
  await expect(page.getByText(copy.none)).toBeVisible();
  await signOut(visitor);

  await signIn(visitor, volunteer, "volunteer");
  await expect(page.getByRole("link", { name: volunteerCopy.offer.action })).toBeVisible();
  await shot(page, info, "volunteer-dashboard-selected");
  await page.getByRole("link", { name: volunteerCopy.offer.action }).click();
  await expect(page).toHaveURL(new RegExp(`${at}$`));
  await expect(onShow(page, "Glad to have you.")).toBeVisible();
  await page.setViewportSize({ width: NARROWEST.width, height: 800 });
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, info, "volunteer-offer-narrow");
  await page.getByText(answer.decline, { exact: true }).click();
  await button(page, answer.declineConfirm).click();
  await expect(onShow(page, status.statuses.declined)).toBeVisible();
});

test("keeps a draft to a placement taken down, to be thrown away", async ({
  page,
  mail,
  person,
}, info) => {
  const visitor = { person, mail };
  const { slug, id } = await published(page, visitor);
  await join(visitor);
  await fillsIn(page, slug);
  await takeDown(id);

  await page.goto("/volunteer/applications");
  await page.getByRole("link", { name: new RegExp(`^${copy.view}`) }).click();
  await expect(onShow(page, copy.placement.gone)).toBeVisible();
  await shot(page, info, "volunteer-draft-taken-down");
  expect(await violations(page)).toEqual([]);
  await page.getByText(answer.discard, { exact: true }).click();
  await button(page, answer.discardConfirm).click();
  await expect(page).toHaveURL(/\/volunteer\/applications$/);
  await expect(page.getByText(copy.none)).toBeVisible();
});
