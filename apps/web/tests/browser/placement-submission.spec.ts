// A Host checks a placement, submits it, follows where it stands, and sends it
// again once changes were asked for (docs/06, "Host").
import type { Page } from "@playwright/test";
import { NARROWEST } from "../../playwright.config";
import { formsCopy } from "../../src/features/forms/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { alert, button, expect, test } from "./account";
import { sideways, violations } from "./fixtures";
import { join } from "./people";
import {
  activeHost,
  ANSWERS,
  answerAll,
  askForChanges,
  hostWithReadyPlacement,
  shot,
  startPlacement,
  submissionMessages,
} from "./placement-steps";

const { editor, preview, progress } = placementsCopy;
const main = (page: Page) => page.getByRole("main");
const submit = (page: Page) => button(page, preview.submit);
const link = (page: Page, name: string) =>
  page.getByRole("link", { name }).filter({ visible: true });

for (const scripts of [true, false]) {
  test.describe(`submitting a placement, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("is checked, refused while answers are missing, then sent and followed", async ({
      page,
      mail,
      person,
    }, info) => {
      const email = await activeHost(page, { person, mail });
      const at = await startPlacement(page);
      // From the editor, always in reach.
      await link(page, editor.preview).click();
      await expect(page).toHaveURL(`${at}/preview`);
      await expect(main(page).getByRole("heading", { level: 1 })).toHaveText("Untitled draft");
      await expect(page.getByText(preview.intro)).toBeVisible();
      await expect(submit(page)).toBeDisabled();
      const missing = page.getByRole("note");
      await expect(missing).toContainText(preview.missing);
      await shot(page, info, "preview-missing");
      // A missing answer leads to its place in the editor, with the section open.
      await missing.getByRole("link").first().click();
      await expect(page).toHaveURL(new RegExp(`${at}/edit#section-`));
      if (scripts) await expect(page.locator("details[open]:visible").first()).toBeVisible();

      await answerAll(email, ANSWERS);
      await page.goto(`${at}/preview`);
      await expect(main(page).getByRole("heading", { level: 1 })).toHaveText(ANSWERS.title);
      await expect(page.locator("header p").filter({ hasText: "PLC-" })).toContainText(
        "Made-up Trust",
      );
      await expect(page.getByRole("note")).toHaveCount(0);
      await expect(button(page, preview.apply)).toBeDisabled();
      await expect(button(page, preview.save)).toBeDisabled();
      if (scripts) expect(await violations(page)).toEqual([]);
      await shot(page, info, "preview");
      await expect(submit(page)).toBeEnabled();

      await submit(page).click();
      await expect(page).toHaveURL(at);
      await expect(main(page).getByRole("heading", { level: 1 })).toHaveText(progress.title);
      await expect(page.getByText(progress.nextStep.submitted)).toBeVisible();
      await expect(page.locator('[aria-current="step"]')).toContainText(progress.steps[1]);
      await expect(page.getByText(progress.events.submitted)).toBeVisible();
      await expect(link(page, placementsCopy.actions.viewSubmitted)).toBeVisible();
      if (scripts) expect(await violations(page)).toEqual([]);
      await shot(page, info, "status-submitted");
      // The Host is told, and the page of a sent placement offers no editing.
      expect(await submissionMessages(email)).toEqual([
        { role: "host_member", recipient_email: email },
      ]);
      await page.goto(`${at}/preview`);
      await expect(submit(page)).toHaveCount(0);
      await expect(link(page, preview.edit)).toHaveCount(0);
    });

    test("is sent again after changes were asked for, with what was said on show", async ({
      page,
      mail,
      person,
    }, info) => {
      const { email, at } = await hostWithReadyPlacement(page, { person, mail });
      await page.goto(`${at}/preview`);
      await submit(page).click();
      await expect(page).toHaveURL(at);
      expect(await askForChanges(email, "Say more about the need.")).toHaveLength(1);
      await page.goto(at);
      const said = page.getByRole("note");
      await expect(said).toContainText(progress.message);
      await expect(said).toContainText("Say more about the need.");
      await expect(page.locator('[aria-current="step"]')).toContainText(progress.steps[0]);
      await shot(page, info, "status-changes-requested");
      await link(page, placementsCopy.actions.revise).click();
      await expect(page).toHaveURL(`${at}/edit`);
      await expect(page.getByText(editor.requested)).toBeVisible();
      await link(page, editor.preview).click();
      await submit(page).click();
      await expect(page).toHaveURL(at);
      const shown = (words: string) =>
        page.getByText(words, { exact: true }).filter({ visible: true });
      await expect(shown(progress.events.submitted)).toHaveCount(2);
      await expect(shown(progress.events.changes_requested)).toHaveCount(1);
      await expect(page.getByText(progress.nextStep.submitted)).toBeVisible();
    });
  });
}

test("is refused as out of date when it changed after the preview was drawn", async ({
  page,
  mail,
  person,
}) => {
  const { email, at } = await hostWithReadyPlacement(page, { person, mail });
  await page.goto(`${at}/preview`);
  // Changed elsewhere meanwhile: what is shown is no longer what would be sent.
  await answerAll(email, { title: "Changed elsewhere" });
  await submit(page).click();
  await expect(alert(page)).toHaveText(preview.problems.stale);
  await expect(page).toHaveURL(`${at}/preview`);
  await expect(main(page).getByRole("heading", { level: 1 })).toHaveText("Changed elsewhere");
  await submit(page).click();
  await expect(page).toHaveURL(at);
});

test("warns that unsaved typing is not in the preview, until it is saved", async ({
  page,
  mail,
  person,
}) => {
  await activeHost(page, { person, mail });
  await startPlacement(page);
  const box = page
    .getByRole("main")
    .locator("details:visible")
    .first()
    .getByRole("textbox")
    .first();
  await expect(page.getByText(editor.previewUnsaved)).toBeHidden();
  await box.fill("Typed, not saved");
  await expect(page.getByText(editor.previewUnsaved)).toBeVisible();
  await expect(page.getByText(formsCopy.unsaved).first()).toBeVisible();
  // Saved, it is in the preview and the warning is gone.
  await page
    .getByRole("button", { name: formsCopy.save })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page.getByText(editor.previewUnsaved)).toBeHidden();
});

test("fits the narrowest screen and keeps the fee panel beside the placement when wide", async ({
  page,
  mail,
  person,
}, info) => {
  const { at } = await hostWithReadyPlacement(page, { person, mail });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${at}/preview`);
  const panel = page.getByRole("region", { name: preview.fee });
  await expect(panel).toBeInViewport();
  await shot(page, info, "preview-wide");
  await page.setViewportSize({ width: NARROWEST.width, height: 800 });
  for (const path of [`${at}/preview`, at, `${at}/edit`]) {
    await page.goto(path);
    await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  }
  await page.goto(`${at}/preview`);
  await shot(page, info, "preview-narrow");
});

test("are no page to another organisation", async ({ page, mail, person }) => {
  await activeHost(page, { person, mail });
  const at = await startPlacement(page);
  await person.signOut();
  await person.signedOut();
  await join({ person, mail }, "host_member");
  for (const path of [at, `${at}/preview`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
  }
});
