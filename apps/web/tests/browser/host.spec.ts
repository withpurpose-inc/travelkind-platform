// The Host's dashboard, organisation form and review (docs/06).
import type { Page } from "@playwright/test";
import { currentForm } from "@travelkind/core";
import { formsCopy } from "../../src/features/forms/copy";
import { hostCopy, organisationCopy } from "../../src/features/host/copy";
import { alert, expect, losesMessagesWithout, test } from "./account";
import { takenOver, violations } from "./fixtures";
import { join } from "./people";

const form = currentForm("organisation_details");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

// What a field of this kind accepts.
const GOOD: Record<string, string> = {
  text: "Something",
  email: "host@example.test",
  url: "https://example.test",
};

// Fills every field that signing needs in the sections that are open or opened.
async function fillRequired(page: Page, section: string) {
  const open = sectionOf(page, section);
  // The first section that is not complete opens by itself, once the last one is saved.
  await expect(open.locator("form")).toBeVisible();
  for (const box of await open.locator('[aria-required="true"]').all()) {
    const type = (await box.getAttribute("type")) ?? "text";
    await box.fill(GOOD[type] ?? "Something longer");
  }
  for (const tick of await open.locator('input[type="checkbox"]').all()) await tick.check();
}

async function saveSection(page: Page, section: string) {
  const open = sectionOf(page, section);
  await open.getByRole("button", { name: formsCopy.save }).click();
}

// The section whose summary says this.
const sectionOf = (page: Page, summary: string) =>
  page.locator("details", { has: page.locator("summary", { hasText: summary }) });

const labelOf = (key: number) =>
  organisationCopy.section(key + 1, form.sections[key].wording.label);

test.describe("the Host dashboard", () => {
  test("leads a new Host to start, and then to complete, and then to review", async ({
    page,
    mail,
    person,
  }) => {
    await join({ person, mail }, "host_member");
    await expect(page.getByText(hostCopy.notStarted)).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.getByRole("link", { name: hostCopy.actions.none.link }).click();
    await expect(page).toHaveURL(/\/host\/organisation$/);
    await expect(heading(page)).toHaveText(organisationCopy.title);
  });
});

test.describe("the organisation form", () => {
  test("saves a section, and finds it as it was left", async ({ page, mail, person }, testInfo) => {
    await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    const first = page.locator("details").first();
    await first.getByRole("textbox", { name: "Organisation name" }).fill("Made-up Trust");
    await first.getByRole("textbox", { name: "Country / region" }).fill("Elsewhere");
    await first
      .getByRole("textbox", { name: "Main contact name and role" })
      .fill("A. Person, lead");
    await first.getByRole("textbox", { name: "Contact email" }).fill("lead@example.test");
    await first.getByRole("button", { name: formsCopy.save }).click();
    await expect(first.locator("summary")).toContainText(formsCopy.states.complete);
    await page.reload();
    // The first section that is not complete is the one that is open.
    await page.locator("details").first().locator("summary").click();
    await expect(page.getByRole("textbox", { name: "Organisation name" })).toHaveValue(
      "Made-up Trust",
    );
    expect(await violations(page)).toEqual([]);
    await testInfo.attach("organisation-form", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
    await page.goto("/host");
    await expect(page.getByText(hostCopy.statuses.draft)).toBeVisible();
    await expect(page.getByText("Made-up Trust")).toBeVisible();
  });

  test("says what is wrong, by field and in a summary, and keeps what was typed", async ({
    page,
    mail,
    person,
  }) => {
    await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    const first = page.locator("details").first();
    await first.getByRole("textbox", { name: "Contact email" }).fill("nonsense");
    await first.getByRole("textbox", { name: "Organisation name" }).fill("Kept text");
    await first.getByRole("button", { name: formsCopy.save }).click();
    await expect(first.getByRole("alert").first()).toContainText(formsCopy.summary);
    await expect(first.locator("#field-contact_email-problem")).toHaveText(
      formsCopy.problems.not_an_email_address,
    );
    await expect(first.getByRole("textbox", { name: "Contact email" })).toHaveValue("nonsense");
    await expect(first.getByRole("textbox", { name: "Organisation name" })).toHaveValue(
      "Kept text",
    );
    expect(await violations(page)).toEqual([]);
  });

  test("is shown again, with what was typed, when another page saved first", async ({
    page,
    mail,
    person,
    context,
  }) => {
    await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    const other = await context.newPage();
    await other.goto("/host/organisation");
    await takenOver(other);
    await other
      .locator("details")
      .first()
      .getByRole("textbox", { name: "Organisation name" })
      .fill("First");
    await other.locator("details").first().getByRole("button", { name: formsCopy.save }).click();
    await expect(other.locator("details").first().locator("summary")).toContainText(
      formsCopy.states.in_progress,
    );
    const first = page.locator("details").first();
    await first.getByRole("textbox", { name: "Organisation name" }).fill("Second");
    await first.getByRole("button", { name: formsCopy.save }).click();
    await expect(first.getByText(formsCopy.stale.stale)).toBeVisible();
    await expect(first.getByRole("textbox", { name: "Organisation name" })).toHaveValue("Second");
    // Saved from the fresh copy, it goes through.
    await first.getByRole("button", { name: formsCopy.save }).click();
    await expect(first.getByText(formsCopy.saved)).toBeVisible();
    void alert;
  });
});

test.describe("completing the details", () => {
  test("is told by email, reviewed, and shown on the dashboard as ready to sign", async ({
    page,
    mail,
    person,
  }, testInfo) => {
    // Every section is filled in and saved in turn.
    test.setTimeout(120_000);
    const email = await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    for (const [at, section] of form.sections.entries()) {
      const label = labelOf(at);
      await fillRequired(page, label);
      await saveSection(page, label);
      // A section that nothing in it is needed for stays as it was.
      const needed = section.fields.some(({ requiredFor }) => requiredFor === "signing");
      const state = needed ? formsCopy.states.complete : formsCopy.states.not_started;
      await expect(sectionOf(page, label).locator("summary")).toContainText(state);
    }
    await expect(page.getByText(formsCopy.states.complete).first()).toBeVisible();
    const text = await mail.nextText(email);
    expect(text).toContain("/host/organisation/review");
    await page.goto("/host/organisation/review");
    await expect(heading(page)).toHaveText(organisationCopy.review.title);
    await expect(page.getByRole("link", { name: organisationCopy.review.edit })).toHaveCount(1);
    expect(await violations(page)).toEqual([]);
    await testInfo.attach("review", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
    await page.goto("/host");
    await expect(page.getByText(hostCopy.statuses.ready_to_sign)).toBeVisible();
  });
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false });

  test("a section is saved, and found again", async ({ page, mail, person }) => {
    await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    const first = page.locator("details").first();
    await first.getByRole("textbox", { name: "Organisation name" }).fill("Plain Trust");
    await first.getByRole("button", { name: formsCopy.save }).click();
    await person.open("/host/organisation");
    await expect(page.getByRole("textbox", { name: "Organisation name" })).toHaveValue(
      "Plain Trust",
    );
  });

  test("says what is wrong", async ({ page, mail, person }) => {
    losesMessagesWithout(false);
    await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    const first = page.locator("details").first();
    await first.getByRole("textbox", { name: "Contact email" }).fill("nonsense");
    await first.getByRole("button", { name: formsCopy.save }).click();
    await expect(first.locator("#field-contact_email-problem")).toHaveText(
      formsCopy.problems.not_an_email_address,
    );
  });
});
