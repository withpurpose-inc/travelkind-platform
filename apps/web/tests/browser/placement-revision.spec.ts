// A Host takes a published placement up again while it stays up, and an Admin
// takes a live one down (docs/03 §2).
import { query } from "../../../../tools/test-database";
import { reviewCopy } from "../../src/features/placement-review/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { button, expect, test } from "./account";
import { decide, submittedForReview } from "./placement-review-steps";
import { database } from "./shared-state";

const { review, queue } = reviewCopy;
const { actions } = placementsCopy;

const slugOf = async (id: string) =>
  (await query<{ slug: string }>(database(), `SELECT slug FROM placement WHERE id = '${id}'`))[0]
    .slug;

// Approved by the Admin signed in, who stays on the review page.
async function approved(
  page: Parameters<typeof submittedForReview>[0],
  visitor: Parameters<typeof submittedForReview>[1],
) {
  const made = await submittedForReview(page, visitor);
  await page.goto(`/admin/placements/${made.id}`);
  await decide(page, review.approve).click();
  await expect(page.getByText(review.decisions.approved)).toBeVisible();
  return { ...made, slug: await slugOf(made.id) };
}

test.use({ expected: [/status of 404/] });

for (const scripts of [true, false]) {
  test.describe(`taking a live placement down, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("hides its public page, and offers nothing more to do", async ({ page, mail, person }) => {
      test.slow();
      const { id, slug, title } = await approved(page, { person, mail });
      await page.goto(`/placements/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

      await page.goto(`/admin/placements/${id}`);
      await button(page, review.takeDown).click();
      await expect(page).toHaveURL(new RegExp(`/admin/placements/${id}$`));
      await expect(button(page, review.takeDown)).toBeHidden();
      await expect(page.getByText(placementsCopy.statuses.archived).first()).toBeVisible();

      // The answer's own status is #103's; what is read is no page.
      await page.goto(`/placements/${slug}`);
      // Without scripts the page of no placement is blank today: #103.
      if (scripts) {
        await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
      }
      await expect(page.getByText(title)).toHaveCount(0);
    });
  });
}

test("a Host changes what is published while the public still reads what was", async ({
  page,
  mail,
  person,
}) => {
  test.slow();
  const { id, slug, title, hostEmail } = await approved(page, { person, mail });
  await person.signOut();
  await person.signedOut();
  await person.askToSignIn(hostEmail);
  // The notices of the placement came first.
  const code = await mail.nextSignInCode(hostEmail);
  await person.enter(code);
  await person.signedIn("host_member");

  await page.goto(`/host/placements/${id}`);
  await button(page, actions.startRevision).click();
  await expect(page).toHaveURL(new RegExp(`/host/placements/${id}/edit$`));

  // Still live, as it was, whatever the Host is now typing.
  await page.goto(`/placements/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  // The Host's status page leads to it, and offers no second revision.
  await page.goto(`/host/placements/${id}`);
  await expect(page.getByRole("link", { name: placementsCopy.progress.publicPage })).toBeVisible();
  await expect(button(page, actions.startRevision)).toBeHidden();
});

test("a live placement its Host is changing as a draft stays in the Admin's queue, to be taken down from it", async ({
  page,
  mail,
  person,
}) => {
  test.slow();
  const { id, slug, title } = await approved(page, { person, mail });
  // What taking it up again leaves: a draft, with the published one still up. The
  // Host's own steps are tried above; this is the Admin's side of them.
  await query(database(), `UPDATE placement SET status = 'draft' WHERE id = '${id}'`);
  await page.goto("/admin/placements");
  const row = page.getByRole("row", { name: new RegExp(title) });
  await expect(row).toContainText(placementsCopy.statuses.draft);
  await expect(row).toContainText(queue.live);

  await row.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/placements/${id}$`));
  await button(page, review.takeDown).click();
  await expect(page.getByText(placementsCopy.statuses.archived).first()).toBeVisible();
  await page.goto(`/placements/${slug}`);
  await expect(page.getByText(title)).toHaveCount(0);
});
