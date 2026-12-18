// A visitor who wants to apply signs up and comes back to the application, saves
// a draft, looks it over and sends it, with or without scripts (docs/06, "Apply").
import type { Page } from "@playwright/test";
import { NARROWEST } from "../../playwright.config";
import { query } from "../../../../tools/test-database";
import { applyCopy } from "../../src/features/apply/copy";
import { formsCopy } from "../../src/features/forms/copy";
import { button, expect, test } from "./account";
import { drawnWell, sideways, violations } from "./fixtures";
import { join, signUpHere } from "./people";
import { published, takeDown } from "./placement-published-steps";
import { ANSWERS, shot } from "./placement-steps";
import { database } from "./shared-state";

const { control, explain, editor, review, sent } = applyCopy;
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const optional = (label: string) => `${label} ${formsCopy.optional}`;
const NEW_QUESTION = "Which registers have you kept?";

// The Host's revision, approved, which asks something else.
const askInstead = (id: string, question: string) =>
  query(
    database(),
    `WITH revised AS (
       INSERT INTO placement_submission
         (placement_id, submitted_by, answers, field_set_version, media_snapshot, decision, decided_by, decided_at)
       SELECT s.placement_id, s.submitted_by,
         jsonb_set(s.answers, '{applicant_question}', to_jsonb('${question}'::text)),
         s.field_set_version, s.media_snapshot, s.decision, s.decided_by, s.decided_at
       FROM placement p JOIN placement_submission s ON s.id = p.published_submission_id
       WHERE p.id = '${id}' RETURNING id, placement_id
     )
     UPDATE placement SET published_submission_id = revised.id FROM revised
     WHERE placement.id = revised.placement_id RETURNING placement.id`,
  );

// The browser tells of an answer that says there is no such page.
test.use({ expected: [/status of 404/] });

for (const scripts of [true, false]) {
  test.describe(`applying to a placement, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("signs a visitor up, comes back, drafts, looks over and sends", async ({
      page,
      mail,
      person,
    }, info) => {
      const { slug, id } = await published(page, { person, mail });
      const at = new RegExp(`/placements/${slug}/apply$`);
      const check = async (name: string) => {
        await shot(page, info, name);
        if (scripts) expect(await violations(page)).toEqual([]);
      };

      await page.goto(`/placements/${slug}`);
      await page.getByRole("link", { name: control.apply, exact: true }).click();
      const volunteer = await signUpHere({ page, person, mail });
      await expect(page).toHaveURL(at);
      // The public header is made ahead of time, and the browser then asks who is
      // applying: with scripts it has no offer to sign in; without them it keeps
      // it. On a phone the links are in a menu that is closed, so they are found,
      // not seen.
      const header = page.getByRole("banner");
      if (scripts) {
        await expect(header.getByText(volunteer)).toBeVisible();
        await expect(header.locator('nav a[href="/volunteer"]')).toHaveCount(1);
        await expect(header.locator('nav form button[type="submit"]')).toHaveCount(1);
        await expect(header.locator('nav a[href^="/sign-in"]')).toHaveCount(0);
      } else {
        await expect(header.locator('nav a[href^="/sign-in"]')).toHaveCount(1);
      }

      await expect(page.getByRole("heading", { name: explain.heading })).toBeVisible();
      await check("apply-explain");
      await button(page, explain.continue).click();

      await field(page, "Your name").fill("Vee Olunteer");
      await field(page, optional(ANSWERS.applicant_question)).fill("I kept a clinic's registers.");
      await button(page, editor.save).click();
      await expect(page.getByText(formsCopy.saved)).toBeVisible();
      // Come back to later: what was saved is there.
      await page.reload();
      await expect(field(page, "Your name")).toHaveValue("Vee Olunteer");
      await expect(page.getByText(editor.progress(1, 3))).toBeVisible();
      await check("apply-draft");

      // Missing answers hold the send back.
      await button(page, editor.review).click();
      await expect(page).toHaveURL(/\/apply\/review$/);
      await expect(page.getByText(review.incomplete)).toBeVisible();
      await expect(button(page, review.submit)).toBeDisabled();
      await page.getByRole("link", { name: review.edit }).click();

      await field(page, "Relevant experience for this placement").fill(
        "Ten years of records work.",
      );
      await field(page, "Your availability").fill("Evenings.");
      // The Host asks something else while this page is open.
      await askInstead(id, NEW_QUESTION);
      await button(page, editor.review).click();
      await expect(page.getByText(editor.notSaved)).toBeVisible();
      await expect(page.getByText(editor.questionChanged)).toBeVisible();
      await expect(page).toHaveURL(at);
      await expect(field(page, "Your availability")).toHaveValue("Evenings.");
      await expect(field(page, optional(NEW_QUESTION))).toBeVisible();
      await check("apply-question-changed");

      await button(page, editor.review).click();
      await expect(page).toHaveURL(/\/apply\/review$/);
      // With scripts, the page left is kept out of sight: only what shows counts.
      const onShow = (text: string) => page.getByText(text).filter({ visible: true }).first();
      await expect(onShow("Ten years of records work.")).toBeVisible();
      await expect(onShow(NEW_QUESTION)).toBeVisible();
      await check("apply-review");
      if (scripts) await drawnWell(page);
      await button(page, review.submit).click();

      await expect(page).toHaveURL(at);
      await expect(page.getByRole("heading", { name: sent.heading })).toBeVisible();
      const reference = await page.getByText(/APP-\d{3,}/).textContent();
      await expect(page.getByRole("textbox")).toHaveCount(0);
      await check("apply-sent");
      await page.setViewportSize({ width: NARROWEST.width, height: 800 });
      expect(await sideways(page)).toBeLessThanOrEqual(0);
      await shot(page, info, "apply-sent-narrow");

      await page.goto(`/placements/${slug}`);
      await expect(page.getByRole("link", { name: control.view, exact: true })).toBeVisible();

      // The email that confirms it leads back to the application, by its number.
      const confirmed = await mail.nextText(volunteer);
      const [number] = /APP-\d{3,}/.exec(reference!)!;
      expect(confirmed).toContain(number);
      expect(confirmed).not.toContain("Ten years of records work.");
      // The stack is told no port of its own: the link's path is what it leads to.
      const [link] = /https?:\/\/\S+/.exec(confirmed)!;
      expect(new URL(link).pathname).toMatch(/^\/volunteer\/applications\/[0-9a-f-]{36}$/);
      await page.goto(new URL(link).pathname);
      await expect(page.getByText(number)).toBeVisible();
    });
  });
}

test("throws a draft away, after which it can be started again", async ({ page, mail, person }) => {
  const { slug } = await published(page, { person, mail });
  await join({ person, mail });
  await page.goto(`/placements/${slug}/apply`);
  await button(page, explain.continue).click();
  await field(page, "Your name").fill("Vee");
  await button(page, editor.save).click();
  await expect(page.getByText(formsCopy.saved)).toBeVisible();
  await page.goto(`/placements/${slug}`);
  await page.getByRole("link", { name: control.resume, exact: true }).click();
  await page.getByText(editor.discard).click();
  await button(page, editor.discardConfirm).click();
  await expect(page).toHaveURL(new RegExp(`/placements/${slug}$`));
  await expect(page.getByRole("link", { name: control.apply, exact: true })).toBeVisible();
});

test("says why nothing was sent when the placement is taken down under the review", async ({
  page,
  mail,
  person,
}) => {
  const { slug, id } = await published(page, { person, mail });
  await join({ person, mail });
  await page.goto(`/placements/${slug}/apply`);
  await button(page, explain.continue).click();
  for (const name of ["Your name", "Relevant experience for this placement", "Your availability"]) {
    await field(page, name).fill("Vee");
  }
  await button(page, editor.review).click();
  await expect(page).toHaveURL(/\/apply\/review$/);
  await takeDown(id);
  await button(page, review.submit).click();
  await expect(page.getByText(review.problems.unavailable)).toBeVisible();
});

test("is no page for a Host, and none once the placement is taken down", async ({
  page,
  mail,
  person,
}) => {
  const { slug, id } = await published(page, { person, mail });
  const missing = page.getByRole("heading", { name: "[Page not found]" });
  await join({ person, mail }, "host_member");
  await page.goto(`/placements/${slug}/apply`);
  await expect(missing).toBeVisible();
  await page.goto(`/placements/${slug}`);
  await expect(page.getByRole("link", { name: control.apply, exact: true })).toHaveCount(0);

  await takeDown(id);
  expect((await page.goto(`/placements/${slug}/apply`))?.status()).toBe(404);
  await expect(missing).toBeVisible();
});
