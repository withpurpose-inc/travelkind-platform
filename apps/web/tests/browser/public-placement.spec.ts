// Anyone reads a placement once TravelKind has approved it, and nothing else
// (docs/06, "Public placement").
import { query } from "../../../../tools/test-database";
import { NARROWEST } from "../../playwright.config";
import { reviewCopy } from "../../src/features/placement-review/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { expect, test } from "./account";
import { sideways, violations } from "./fixtures";
import { shot } from "./placement-steps";
import { decide, submittedForReview } from "./placement-review-steps";
import { database } from "./shared-state";

const { review } = reviewCopy;
const { public: words, preview } = placementsCopy;

// The address a placement was given when it was published.
const slugOf = async (id: string) =>
  (await query<{ slug: string }>(database(), `SELECT slug FROM placement WHERE id = '${id}'`))[0]
    .slug;

// A placement approved by an Admin, who then leaves.
async function published(
  page: Parameters<typeof submittedForReview>[0],
  visitor: Parameters<typeof submittedForReview>[1],
) {
  const made = await submittedForReview(page, visitor);
  await page.goto(`/admin/placements/${made.id}`);
  await page.getByLabel(review.note).fill("Secret internal note.");
  await page.getByLabel(review.message).fill("Secret message to host.");
  await decide(page, review.approve).click();
  await expect(page.getByText(review.decisions.approved)).toBeVisible();
  await visitor.person.signOut();
  await visitor.person.signedOut();
  return { ...made, slug: await slugOf(made.id) };
}

// The browser tells of an answer that says there is no such page.
test.use({ expected: [/status of 404/] });

for (const scripts of [true, false]) {
  test.describe(`a published placement, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("is read by anyone, with only what was approved of it", async ({
      page,
      mail,
      person,
    }, info) => {
      const { title, slug } = await published(page, { person, mail });
      await page.goto(`/placements/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.getByText("Made-up Trust").first()).toBeVisible();
      await expect(page.getByText(words.published)).toBeVisible();
      await expect(page.getByText("Made-up host_need")).toBeVisible();
      // What was said of it in review is for TravelKind and the Host alone.
      await expect(page.getByText("Secret internal note.")).toHaveCount(0);
      await expect(page.getByText("Secret message to host.")).toHaveCount(0);
      // Applying and saving open with applications.
      await expect(page.getByRole("button", { name: preview.apply })).toBeDisabled();
      await expect(page.getByRole("button", { name: preview.save })).toBeDisabled();
      await expect(page.getByRole("link", { name: words.back })).toHaveAttribute(
        "href",
        "/placements",
      );
      await expect(page).toHaveTitle(new RegExp(`^${title}`));
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /summary/);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title);
      if (scripts) expect(await violations(page)).toEqual([]);
      await shot(page, info, "public");
    });
  });
}

test("fits the narrowest screen", async ({ page, mail, person }, info) => {
  const { slug } = await published(page, { person, mail });
  await page.setViewportSize({ width: NARROWEST.width, height: 800 });
  await page.goto(`/placements/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, info, "public-narrow");
});

test("tells the Host who submitted it, with the public link", async ({ page, mail, person }) => {
  const { slug, hostEmail } = await published(page, { person, mail });
  const told = await query<{ purpose: string; link: string }>(
    database(),
    `SELECT purpose, data->>'link' AS link FROM notification
     WHERE event_type = 'placement.published' AND recipient_email = '${hostEmail}'`,
  );
  expect(told).toHaveLength(1);
  expect(told[0].purpose).toBe("information");
  expect(told[0].link).toMatch(new RegExp(`/placements/${slug}$`));
});

test("is no page for what is not published: an address that is none, a draft's, one awaiting review, one taken down", async ({
  page,
  mail,
  person,
}) => {
  const { id, title, slug } = await published(page, { person, mail });
  const missing = ["no-such-placement", "records-1", `${slug}-x`];
  for (const address of missing) {
    expect((await page.goto(`/placements/${address}`))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
  }
  expect((await page.goto(`/placements/${slug}`))?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  // Taken down, the address answers no page, though the record is kept.
  await query(database(), `UPDATE placement SET status = 'archived' WHERE id = '${id}'`);
  expect((await page.goto(`/placements/${slug}`))?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
  await expect(page.getByText(title)).toHaveCount(0);
});
