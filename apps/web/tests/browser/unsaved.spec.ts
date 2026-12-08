// What a form says of text that is not saved, and when the browser warns before
// dropping it.
import type { Page } from "@playwright/test";
import { currentForm } from "@travelkind/core";
import { formsCopy } from "../../src/features/forms/copy";
import { expect, test } from "./account";
import { join } from "./people";

const [section] = currentForm("organisation_details").sections;
const NAME = "Organisation name";

const first = (page: Page) => page.locator("details:visible").first();
const mark = (page: Page) => first(page).locator("summary").getByText(formsCopy.unsaved);
const name = (page: Page) => first(page).getByRole("textbox", { name: NAME });

// Reloads, and says whether the browser asked first.
async function reloadAsking(page: Page) {
  const asked: string[] = [];
  const accept = (dialog: { type: () => string; accept: () => Promise<void> }) => {
    asked.push(dialog.type());
    void dialog.accept();
  };
  page.on("dialog", accept);
  await page.reload();
  page.off("dialog", accept);
  return asked;
}

test("marks a section until it is saved, shut or open, and warns before a reload", async ({
  page,
  mail,
  person,
}) => {
  await join({ person, mail }, "host_member");
  await person.open("/host/organisation");
  await expect(first(page).locator("summary")).toContainText(section.wording.label);
  await expect(mark(page)).toBeHidden();
  await name(page).fill("Made-up Trust");
  await expect(mark(page)).toBeVisible();
  // Shut, it still says so.
  await first(page).locator("summary").click();
  await expect(name(page)).toBeHidden();
  await expect(mark(page)).toBeVisible();
  await first(page).locator("summary").click();
  await first(page).getByRole("button", { name: formsCopy.save }).click();
  await expect(first(page).getByRole("status")).toHaveText(formsCopy.saved);
  await expect(mark(page)).toBeHidden();
  await expect(name(page)).toHaveValue("Made-up Trust");
  expect(await reloadAsking(page)).toEqual([]);
  // Not complete yet, so it is the section open.
  await name(page).fill("Another Trust");
  expect(await reloadAsking(page)).toEqual(["beforeunload"]);
});

test("keeps what was typed, and its mark, through another page and back", async ({
  page,
  mail,
  person,
}) => {
  await join({ person, mail }, "host_member");
  await person.open("/host/organisation");
  await name(page).fill("Typed, not saved");
  await page.locator('main a[href="/host"]:visible').first().click();
  await expect(page).toHaveURL(/\/host$/);
  await page.goBack();
  await expect(name(page)).toHaveValue("Typed, not saved");
  await expect(mark(page)).toBeVisible();
});
