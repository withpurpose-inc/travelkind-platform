// What the browser tests of applications share: sending one, deciding on it, and
// following the emails about it.
import type { Page } from "@playwright/test";
import type { Role } from "@travelkind/core";
import { applyCopy } from "../../src/features/apply/copy";
import { candidatesCopy } from "../../src/features/candidates/copy";
import { button, expect } from "./account";
import { join, type Visitor } from "./people";
import { published } from "./placement-published-steps";

const { explain, editor, review, sent } = applyCopy;

export const APPLICANT = "Vee Olunteer";
export const EXPERIENCE = "Ten years of records work.";

export async function signIn({ person, mail }: Visitor, email: string, role: Role) {
  await person.askToSignIn(email);
  await person.enter(await mail.nextCode(email));
  await person.signedIn(role);
}

export async function signOut({ person }: Visitor) {
  await person.signOut();
  await person.signedOut();
}

// The application filled in, as far as it takes to be sent.
export async function fillsIn(page: Page, slug: string) {
  await page.goto(`/placements/${slug}/apply`);
  await button(page, explain.continue).click();
  const answers = {
    "Your name": APPLICANT,
    "Relevant experience for this placement": EXPERIENCE,
    "Your availability": "Evenings.",
  };
  for (const [name, answer] of Object.entries(answers)) {
    await page.getByRole("textbox", { name, exact: true }).fill(answer);
  }
  await button(page, editor.review).click();
  await expect(page).toHaveURL(/\/apply\/review$/);
}

// The filled-in application sent, and the Volunteer gone.
export async function sendsAndLeaves(page: Page, visitor: Visitor) {
  await button(page, review.submit).click();
  await expect(page.getByRole("heading", { name: sent.heading })).toBeVisible();
  // The public pages have no way out; the Volunteer's own do.
  await page.goto("/volunteer");
  await signOut(visitor);
}

// A Volunteer sends an application to the placement, and leaves.
export async function applies(page: Page, visitor: Visitor, slug: string) {
  const email = await join(visitor);
  await fillsIn(page, slug);
  await sendsAndLeaves(page, visitor);
  return email;
}

// The page an email to this address links to, of those whose path is like this.
// The stack is told no port of its own: the link's path is what it leads to.
export async function emailedPage(visitor: Visitor, to: string, area: "host" | "volunteer") {
  const link = new RegExp(`https?://\\S+(/${area}/applications/[0-9a-f-]{36})`);
  let path: string | undefined;
  await expect(async () => {
    path = link.exec(await visitor.mail.nextText(to))?.[1];
    expect(path).toBeDefined();
  }).toPass({ timeout: 20_000 });
  return path!;
}

// The Host signs in, selects the one who waits at this page, and leaves.
export async function hostSelects(page: Page, visitor: Visitor, host: string, at: string) {
  const { decision, status } = candidatesCopy;
  await signIn(visitor, host, "host_member");
  await page.goto(at);
  await page.getByRole("textbox", { name: decision.message }).fill("Glad to have you.");
  await button(page, decision.select).click();
  await expect(page.getByText(status.statuses.selected).first()).toBeVisible();
  await signOut(visitor);
}

// Text that shows: with scripts, the page left is kept out of sight.
export const onShow = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

// A new placement, an application to it and the Host's selection: the offer, and
// the page its email leads the Volunteer to. Read before they sign in, which
// takes their next email for its code.
export async function offered(page: Page, visitor: Visitor) {
  const { slug, hostEmail } = await published(page, visitor);
  const volunteer = await applies(page, visitor, slug);
  await hostSelects(page, visitor, hostEmail, await emailedPage(visitor, hostEmail, "host"));
  const at = await emailedPage(visitor, volunteer, "volunteer");
  return { volunteer, at };
}
