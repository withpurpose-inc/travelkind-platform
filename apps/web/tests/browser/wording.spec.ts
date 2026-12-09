// Admin changing the wording of the organisation form, and Hosts seeing it
// (docs/03 §4).
import type { Page } from "@playwright/test";
import { WORDING_LIMITS } from "@travelkind/core";
import { query } from "../../../../tools/test-database";
import { formsCopy } from "../../src/features/forms/copy";
import { wordingCopy } from "../../src/features/wording/copy";
import { setUpSecondStep } from "./admin";
import { expect, test } from "./account";
import { takenOver, violations } from "./fixtures";
import { grant, join, type Visitor } from "./people";
import { database, runAlone } from "./shared-state";

const { parts, errors } = wordingCopy;

// The wording is the same for every test, and these change it: they run one at a
// time, on one screen size, and leave none behind. No other test names this field.
runAlone("the wording");
test.afterEach(() =>
  query(database(), "DELETE FROM content_override WHERE field_set_key = 'organisation_details'"),
);

const FIELD = { label: "Mission / focus", prompt: "Mission and areas of focus" };

// Someone who is both a Host and an Admin, signed in as such, so that one window
// can change the wording and look at it.
async function hostAndAdmin(page: Page, visitor: Visitor) {
  const email = await join(visitor, "host_member");
  await grant(visitor, email, "admin");
  await setUpSecondStep(page);
  await visitor.person.signedIn("admin");
}

// The wording form of the field, among the many on the page.
async function formOfField(page: Page) {
  await page.goto("/admin/settings/content/organisation");
  // Sent before the page is ready, a form goes to the server as a page does.
  await takenOver(page);
  await page.locator("details").first().locator("summary").click();
  return page.getByRole("group", { name: FIELD.label });
}

const piece = (form: ReturnType<Page["getByRole"]>, name: string) =>
  form.getByRole("textbox", { name, exact: true });

test.describe("the wording of the organisation form", () => {
  test("is changed by an Admin, and seen by a Host in the form and in the review", async ({
    page,
    mail,
    person,
  }, testInfo) => {
    await hostAndAdmin(page, { person, mail });
    const form = await formOfField(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      wordingCopy.forms.organisation_details.title,
    );
    expect(await violations(page)).toEqual([]);
    await piece(form, parts.label).fill("Our focus");
    await piece(form, parts.prompt).fill("What do you focus on?");
    await piece(form, parts.guidance).fill("Keep it short.");
    await form.getByRole("button", { name: wordingCopy.save }).click();
    await expect(form.getByRole("status")).toHaveText(wordingCopy.done.saved);
    await expect(form.getByText(wordingCopy.changed)).toBeVisible();
    await testInfo.attach("wording-editor", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });

    // The entry shows the question and the help, and not the label.
    await page.goto("/host/organisation");
    // The first section that is not complete is open.
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
    const box = page.getByRole("textbox", { name: `What do you focus on? ${formsCopy.optional}` });
    await expect(box).toBeVisible();
    await expect(box).toHaveAccessibleDescription("Keep it short.");
    await box.fill("Clean water");
    await box.locator("xpath=ancestor::form").getByRole("button", { name: formsCopy.save }).click();
    await expect(page.getByText(formsCopy.saved).first()).toBeVisible();
    await expect(page.getByText(FIELD.prompt)).toHaveCount(0);

    // The review shows the label, and neither the question nor the help.
    await page.goto("/host/organisation/review");
    await expect(page.getByText("Our focus", { exact: true })).toBeVisible();
    await expect(page.getByText("What do you focus on?")).toHaveCount(0);
    await expect(page.getByText("Keep it short.")).toHaveCount(0);
    await expect(page.getByText("Clean water")).toBeVisible();
  });

  test("is put back to the default by a reset, and the answers are kept", async ({
    page,
    mail,
    person,
  }) => {
    await hostAndAdmin(page, { person, mail });
    let form = await formOfField(page);
    await piece(form, parts.prompt).fill("Changed question");
    await form.getByRole("button", { name: wordingCopy.save }).click();
    await expect(form.getByRole("status")).toHaveText(wordingCopy.done.saved);
    await form.getByRole("button", { name: wordingCopy.reset }).click();
    await expect(form.getByRole("status")).toHaveText(wordingCopy.done.reset);
    // Drawn again with the default, and with nothing left to reset.
    await expect(piece(form, parts.prompt)).toHaveValue(FIELD.prompt);
    await expect(form.getByRole("button", { name: wordingCopy.reset })).toHaveCount(0);
    form = await formOfField(page);
    await expect(piece(form, parts.prompt)).toHaveValue(FIELD.prompt);
    await page.goto("/host/organisation");
    // The first section that is not complete is open.
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
    await expect(
      page.getByRole("textbox", { name: `${FIELD.prompt} ${formsCopy.optional}` }),
    ).toBeVisible();
    // Kept: the history of both changes.
    expect(
      await query(
        database(),
        "SELECT version FROM content_history WHERE subject_id = (SELECT id FROM content_override) ORDER BY version",
      ),
    ).toEqual([{ version: 1 }, { version: 2 }]);
  });

  test("is refused when there is no label, or too much, and nothing changes", async ({
    page,
    mail,
    person,
  }) => {
    await hostAndAdmin(page, { person, mail });
    const form = await formOfField(page);
    await piece(form, parts.label).fill("");
    await form.getByRole("button", { name: wordingCopy.save }).click();
    await expect(form.getByRole("alert")).toHaveText(errors.required);
    await expect(piece(form, parts.label)).toHaveAttribute("aria-invalid", "true");
    // The boxes stop typing at the limit. Past it, as a request made another way.
    await piece(form, parts.label).fill("x".repeat(500));
    await expect(piece(form, parts.label)).toHaveValue("x".repeat(WORDING_LIMITS.label ?? 0));
    await form
      .locator("[maxlength]")
      .evaluateAll((boxes) => boxes.forEach((one) => one.removeAttribute("maxlength")));
    await piece(form, parts.label).fill("x".repeat(500));
    await form.getByRole("button", { name: wordingCopy.save }).click();
    await expect(form.getByRole("alert")).toHaveText(errors.too_long);
    await piece(form, parts.label).fill("Fine");
    await piece(form, parts.guidance).fill("y".repeat(5000));
    await form.getByRole("button", { name: wordingCopy.save }).click();
    await expect(form.getByRole("alert")).toHaveText(errors.too_long);
    await expect(piece(form, parts.guidance)).toHaveAttribute("aria-invalid", "true");
    expect(await query(database(), "SELECT 1 FROM content_override")).toEqual([]);
    expect(await violations(page)).toEqual([]);
  });

  test("is refused, and shown as it is now, when another page changed it first", async ({
    page,
    mail,
    person,
    context,
  }) => {
    await hostAndAdmin(page, { person, mail });
    const form = await formOfField(page);
    const other = await context.newPage();
    await other.goto("/admin/settings/content/organisation");
    await takenOver(other);
    await other.locator("details").first().locator("summary").click();
    const there = other.getByRole("group", { name: FIELD.label });
    await piece(there, parts.label).fill("First");
    await there.getByRole("button", { name: wordingCopy.save }).click();
    await expect(there.getByRole("status")).toHaveText(wordingCopy.done.saved);

    await piece(form, parts.label).fill("Second");
    await form.getByRole("button", { name: wordingCopy.save }).click();
    await expect(form.getByRole("alert")).toHaveText(errors.stale);
    // What was typed is kept, and the version it is now based on is the new one.
    await expect(piece(form, parts.label)).toHaveValue("Second");
    await form.getByRole("button", { name: wordingCopy.save }).click();
    await expect(form.getByRole("status")).toHaveText(wordingCopy.done.saved);
    expect(await query(database(), "SELECT label, version FROM content_override")).toEqual([
      { label: "Second", version: 2 },
    ]);
  });
});
