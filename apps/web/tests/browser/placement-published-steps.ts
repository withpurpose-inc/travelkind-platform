// What the browser tests of what the public reads share: a placement that an Admin
// has approved.
import { query } from "../../../../tools/test-database";
import { reviewCopy } from "../../src/features/placement-review/copy";
import { expect } from "./account";
import { decide, submittedForReview } from "./placement-review-steps";
import { database } from "./shared-state";

const { review } = reviewCopy;

// The address a placement was given when it was published.
const slugOf = async (id: string) =>
  (await query<{ slug: string }>(database(), `SELECT slug FROM placement WHERE id = '${id}'`))[0]
    .slug;

// Archived, as a placement that was taken down is: its record is kept.
export const takeDown = (id: string) =>
  query(database(), `UPDATE placement SET status = 'archived' WHERE id = '${id}'`);

// A placement approved by an Admin, who then leaves.
export async function published(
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
