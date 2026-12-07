// The Host's dashboard, organisation form and review (docs/06).
import type { Page } from "@playwright/test";
import { formsCopy } from "../../src/features/forms/copy";
import { hostCopy, organisationCopy } from "../../src/features/host/copy";
import { recordCopy } from "../../src/features/organisation/copy";
import { expect, test } from "./account";
import { takenOver, violations } from "./fixtures";
import { completeDetails } from "./host-steps";
import { join } from "./people";

const heading = (page: Page) => page.getByRole("heading", { level: 1 });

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
    // Completing it does not close it: the answer to the save stays in view.
    await expect(first.getByText(formsCopy.saved)).toBeVisible();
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
    await expect(page.getByText(recordCopy.statuses.draft)).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "Made-up Trust" })).toBeVisible();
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
  });
});

for (const scripts of [true, false]) {
  test.describe(`what the form refuses, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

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
      // The scanner is itself a script, which such a page refuses to run.
      if (scripts) expect(await violations(page)).toEqual([]);
    });
  });
}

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
    await completeDetails(page);
    await expect(page.getByText(formsCopy.states.complete, { exact: true }).first()).toBeVisible();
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
    await expect(page.getByText(recordCopy.statuses.ready_to_sign)).toBeVisible();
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
});
