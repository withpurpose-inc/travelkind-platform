// A Host reads who applied to their placement and selects or does not select
// them, with or without scripts (docs/06, "Host candidates").
import type { Page } from "@playwright/test";
import { NARROWEST } from "../../playwright.config";
import { applyCopy } from "../../src/features/apply/copy";
import { candidatesCopy } from "../../src/features/candidates/copy";
import { formsCopy } from "../../src/features/forms/copy";
import { button, expect, test } from "./account";
import { drawnWell, sideways, violations } from "./fixtures";
import { join, type Visitor } from "./people";
import { published } from "./placement-published-steps";
import { activeHost, shot } from "./placement-steps";

const { explain, editor, review, sent } = applyCopy;
const { decision, status } = candidatesCopy;
const APPLICANT = "Vee Olunteer";
const EXPERIENCE = "Ten years of records work.";

// The browser tells of an answer that says there is no such page.
test.use({ expected: [/status of 404/] });

// A Volunteer sends an application to the placement, and leaves.
async function applies(page: Page, visitor: Visitor, slug: string) {
  const email = await join(visitor);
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
  await button(page, review.submit).click();
  await expect(page.getByRole("heading", { name: sent.heading })).toBeVisible();
  // The public pages have no way out; the Volunteer's own do.
  await page.goto("/volunteer");
  await visitor.person.signOut();
  await visitor.person.signedOut();
  return email;
}

// The page of the application, as the Host's email of it links to it.
async function emailedPage(visitor: Visitor, host: string) {
  let path: string | undefined;
  await expect(async () => {
    const text = await visitor.mail.nextText(host);
    path = /https?:\/\/\S+(\/host\/applications\/[0-9a-f-]{36})/.exec(text)?.[1];
    expect(path).toBeDefined();
  }).toPass({ timeout: 20_000 });
  return path!;
}

async function signIn({ person, mail }: Visitor, email: string) {
  await person.askToSignIn(email);
  await person.enter(await mail.nextCode(email));
  await person.signedIn("host_member");
}

const onShow = (page: Page, text: string) => page.getByText(text).filter({ visible: true }).first();
const message = (page: Page) => page.getByRole("textbox", { name: decision.message });

for (const scripts of [true, false]) {
  test.describe(`a Host's candidates, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("reads the application and selects the Volunteer, once", async ({
      page,
      context,
      mail,
      person,
    }, info) => {
      const visitor = { person, mail };
      const { slug, hostEmail } = await published(page, visitor);
      const volunteer = await applies(page, visitor, slug);
      const at = await emailedPage(visitor, hostEmail);
      const check = async (name: string) => {
        await shot(page, info, name);
        if (scripts) await drawnWell(page);
      };

      await signIn(visitor, hostEmail);
      await expect(onShow(page, candidatesCopy.awaitingTitle(1))).toBeVisible();
      await check("candidates-dashboard");
      await page.getByRole("link", { name: candidatesCopy.reviewAll }).first().click();
      await expect(onShow(page, candidatesCopy.awaiting(1, 1))).toBeVisible();
      await check("candidates-list");
      await page.getByRole("link", { name: new RegExp(candidatesCopy.review) }).click();
      await expect(page).toHaveURL(new RegExp(`${at}$`));
      await expect(onShow(page, EXPERIENCE)).toBeVisible();
      // Not before selection.
      await expect(page.getByText(volunteer)).toHaveCount(0);
      await check("candidates-detail");

      // Not selecting takes an explanation.
      await button(page, decision.notSelect).click();
      await expect(onShow(page, formsCopy.problems.required)).toBeVisible();
      await expect(onShow(page, status.statuses.submitted)).toBeVisible();

      // The same page, open a second time, to decide from once more.
      const second = await context.newPage();
      await second.goto(at);

      await message(page).fill("We would like to work with you.");
      await button(page, decision.select).click();
      await expect(onShow(page, status.statuses.selected)).toBeVisible();
      await expect(page.getByRole("link", { name: volunteer })).toBeVisible();
      await expect(onShow(page, "We would like to work with you.")).toBeVisible();
      await expect(button(page, decision.select)).toHaveCount(0);
      await check("candidates-selected");
      await page.setViewportSize({ width: NARROWEST.width, height: 800 });
      expect(await sideways(page)).toBeLessThanOrEqual(0);
      await shot(page, info, "candidates-selected-narrow");

      await message(second).fill("Too late.");
      await button(second, decision.select).click();
      await expect(onShow(second, decision.stale.locked)).toBeVisible();
      if (scripts) expect(await violations(second)).toEqual([]);
    });
  });
}

test("does not select with an explanation, and no other Host reaches it", async ({
  page,
  mail,
  person,
}) => {
  const visitor = { person, mail };
  const { slug, hostEmail } = await published(page, visitor);
  await applies(page, visitor, slug);
  const at = await emailedPage(visitor, hostEmail);
  const missing = page.getByRole("heading", { name: "[Page not found]" });

  // The Host of another organisation, as able as this one to have candidates.
  await activeHost(page, visitor);
  await page.goto(at);
  await expect(missing).toBeVisible();
  await page.goto("/host/applications");
  await expect(page.getByText(APPLICANT)).toHaveCount(0);
  await person.signOut();
  await person.signedOut();

  await signIn(visitor, hostEmail);
  await page.goto(at);
  await message(page).fill("We chose someone with clinic experience.");
  await button(page, decision.notSelect).click();
  await expect(onShow(page, status.statuses.not_selected)).toBeVisible();
  await expect(onShow(page, "We chose someone with clinic experience.")).toBeVisible();
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
});
