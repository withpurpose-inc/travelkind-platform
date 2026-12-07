// The steps of filling in the organisation form, shared by the Host's tests.
import type { Page } from "@playwright/test";
import { currentForm } from "@travelkind/core";
import { formsCopy } from "../../src/features/forms/copy";
import { organisationCopy } from "../../src/features/host/copy";
import { expect } from "./account";

const form = currentForm("organisation_details");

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

// Fills in and saves every section of the organisation form that asks anything,
// as far as signing needs, and any box there is to tick.
export async function completeDetails(page: Page) {
  await page.goto("/host/organisation");
  for (const [at, section] of form.sections.entries()) {
    if (section.fields.length === 0) continue;
    const label = labelOf(at);
    await fillRequired(page, label);
    await saveSection(page, label);
    await expect(sectionOf(page, label).locator("summary")).toContainText(
      formsCopy.states.complete,
    );
  }
}
