// An Admin finds a submitted placement in the queue, reviews it, and decides
// (docs/06, "Admin").
import { randomBytes } from "node:crypto";
import type { Page } from "@playwright/test";
import { query } from "../../../../tools/test-database";
import { NARROWEST } from "../../playwright.config";
import { adminCopy } from "../../src/features/admin/copy";
import { reviewCopy } from "../../src/features/placement-review/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { alert, button, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { sideways, violations } from "./fixtures";
import type { Visitor } from "./people";
import { ANSWERS, answerAll, hostWithReadyPlacement, shot } from "./placement-steps";
import { database } from "./shared-state";

const { queue, review, filter } = reviewCopy;

const main = (page: Page) => page.getByRole("main");
const decide = (page: Page, words: string) => button(page, words);

// A Host submits a placement titled as given, and an Admin signs in.
async function submittedForReview(page: Page, visitor: Visitor) {
  const title = `Review ${randomBytes(3).toString("hex")}`;
  const { email, at } = await hostWithReadyPlacement(page, visitor);
  await answerAll(email, { ...ANSWERS, title });
  await page.goto(`${at}/preview`);
  await button(page, placementsCopy.preview.submit).click();
  await expect(page).toHaveURL(at);
  await visitor.person.signOut();
  await visitor.person.signedOut();
  await enrolledAdmin(page, visitor);
  const id = at.split("/").at(-1)!;
  return { title, id, hostEmail: email };
}

for (const scripts of [true, false]) {
  test.describe(`reviewing a placement, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("is found in the queue, refused a request for changes with no message, then decided", async ({
      page,
      mail,
      person,
    }, info) => {
      const { title, id, hostEmail } = await submittedForReview(page, { person, mail });
      await page.goto("/admin/placements");
      await expect(main(page).getByRole("heading", { level: 1 })).toHaveText(queue.title);
      const row = page.getByRole("row", { name: new RegExp(title) });
      await expect(row).toContainText("Made-up Trust");
      await expect(row).toContainText(placementsCopy.statuses.submitted);
      await shot(page, info, "queue");
      if (scripts) expect(await violations(page)).toEqual([]);
      // Narrowed by status, kept in the address.
      await page.getByLabel(filter.label).selectOption("under_review");
      await button(page, filter.apply).click();
      await expect(page).toHaveURL(/\?status=under_review/);
      await expect(page.getByRole("row", { name: new RegExp(title) })).toHaveCount(0);
      await page.getByLabel(filter.label).selectOption("submitted");
      await button(page, filter.apply).click();
      await page.getByRole("link", { name: new RegExp(title) }).click();

      await expect(page).toHaveURL(`/admin/placements/${id}`);
      await expect(main(page).getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.getByRole("heading", { name: placementsCopy.preview.fee })).toHaveCount(0);
      await expect(page.getByText("Made-up host_need")).toBeVisible();
      if (scripts) expect(await violations(page)).toEqual([]);
      await shot(page, info, "review");

      // No message, so not asked for.
      await page.getByLabel(review.note).fill("Weak need.");
      await decide(page, review.requestChanges).click();
      await expect(page.locator("[id$=-problem]")).toBeVisible();
      await expect(page.getByLabel(review.note)).toHaveValue("Weak need.");
      await page.getByLabel(review.message).fill("Say more about the need.");
      await decide(page, review.requestChanges).click();
      await expect(page.getByText(review.decisions.changes_requested).first()).toBeVisible();
      await expect(page.getByText("Say more about the need.")).toBeVisible();
      await expect(page.getByText("Weak need.")).toBeVisible();
      await expect(page.getByText(review.closed)).toBeVisible();
      await expect(page.getByRole("button", { name: review.approve })).toHaveCount(0);
      await shot(page, info, "review-decided");
      // The Host who submitted it is asked to act.
      const told = await query<{ purpose: string; link: string }>(
        database(),
        `SELECT purpose, data->>'link' AS link FROM notification
         WHERE event_type = 'placement.changes_requested' AND recipient_email = '${hostEmail}'`,
      );
      expect(told).toHaveLength(1);
      expect(told[0].purpose).toBe("action");
      expect(told[0].link).toContain(`/host/placements/${id}`);
    });

    test("is approved and published", async ({ page, mail, person }) => {
      const { title } = await submittedForReview(page, { person, mail });
      await page.goto("/admin/placements?status=submitted");
      await page.getByRole("link", { name: new RegExp(title) }).click();
      await page.getByLabel(review.note).fill("Good.");
      await decide(page, review.saveNote).click();
      await expect(page.getByRole("status")).toHaveText(review.saved);
      await expect(page.getByText(placementsCopy.statuses.under_review).first()).toBeVisible();
      await decide(page, review.approve).click();
      await expect(page.getByText(review.decisions.approved)).toBeVisible();
      await expect(page.getByText(placementsCopy.statuses.published).first()).toBeVisible();
      await expect(page.getByText(review.closed)).toBeVisible();
    });

    test("is refused as out of date when the placement was decided meanwhile", async ({
      page,
      mail,
      person,
    }) => {
      const { title, id } = await submittedForReview(page, { person, mail });
      await page.goto("/admin/placements?status=submitted");
      await page.getByRole("link", { name: new RegExp(title) }).click();
      // Another Admin's decision, made after this page was drawn.
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await query(
        database(),
        `UPDATE placement SET status = 'under_review', version = version + 1 WHERE id = '${id}'`,
      );
      await page.getByLabel(review.message).fill("Late words.");
      await decide(page, review.requestChanges).click();
      await expect(alert(page)).toHaveText(review.stale.stale);
      await expect(page.getByLabel(review.message)).toHaveValue("Late words.");
      await decide(page, review.requestChanges).click();
      await expect(page.getByText(review.decisions.changes_requested).first()).toBeVisible();
    });
  });
}

test("the overview and sidebar count what waits, and the queue fits the narrowest screen", async ({
  page,
  mail,
  person,
}, info) => {
  const { title } = await submittedForReview(page, { person, mail });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: reviewCopy.next.title })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(reviewCopy.next.action) })).toBeVisible();
  // Others run meanwhile: at least this one waits.
  const stat = page
    .getByRole("list", { name: adminCopy.counts.label })
    .getByRole("listitem")
    .first();
  expect(Number(await stat.locator("strong").textContent())).toBeGreaterThanOrEqual(1);
  await expect(stat).toContainText(reviewCopy.stat);
  const nav = page
    .getByRole("complementary")
    .getByRole("link", { name: new RegExp(`^${reviewCopy.link}\\s*\\d+`) });
  await expect(nav).toBeVisible();
  await shot(page, info, "overview");
  await page.setViewportSize({ width: NARROWEST.width, height: 800 });
  for (const path of ["/admin/placements", "/admin"]) {
    await page.goto(path);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  }
  await page.goto("/admin/placements?status=submitted");
  await page.getByRole("link", { name: new RegExp(title) }).click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, info, "review-narrow");
});

// The browser tells of an answer that says there is no such page.
test.use({ expected: [/status of 404/] });

test("is no page to a Host", async ({ page, mail, person }) => {
  const { email, at } = await hostWithReadyPlacement(page, { person, mail });
  expect(email).toBeTruthy();
  const id = at.split("/").at(-1)!;
  for (const path of ["/admin/placements", `/admin/placements/${id}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
  }
});

// A placement that is only a draft is not the queue's.
test("holds no draft", async ({ page, mail, person }) => {
  const { email, at } = await hostWithReadyPlacement(page, { person, mail });
  expect(email).toBeTruthy();
  const id = at.split("/").at(-1)!;
  await person.signOut();
  await person.signedOut();
  await enrolledAdmin(page, { person, mail });
  await page.goto(`/admin/placements/${id}`);
  await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
});
