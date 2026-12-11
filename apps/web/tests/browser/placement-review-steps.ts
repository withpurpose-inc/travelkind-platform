// What the browser tests of reviewing placements share: a placement submitted for
// review, and the Admin about to review it.
import { randomBytes } from "node:crypto";
import type { Page } from "@playwright/test";
import { placementsCopy } from "../../src/features/placements/copy";
import { button, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import type { Visitor } from "./people";
import { ANSWERS, answerAll, hostWithReadyPlacement } from "./placement-steps";

export const decide = (page: Page, words: string) => button(page, words);

// A Host submits a placement titled as given, and an Admin signs in. A Host's
// whole journey comes first, which takes longer than a test is given by default,
// and much longer on a machine that is busy.
export async function submittedForReview(page: Page, visitor: Visitor) {
  test.slow();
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
