// An active Host starts a placement, fills it in, and finds it again
// (docs/06, "Host").
import type { Page, TestInfo } from "@playwright/test";
import { currentForm } from "@travelkind/core";
import { NARROWEST } from "../../playwright.config";
import { formsCopy } from "../../src/features/forms/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { alert, button, expect, test } from "./account";
import { sideways, violations } from "./fixtures";
import { activeHost, PLACEMENT_ADDRESS, submitAll } from "./placement-steps";
import { join } from "./people";

const { editor } = placementsCopy;
const { sections } = currentForm("placement");

const visible = (page: Page) => page.getByRole("main").locator("details:visible");
const first = (page: Page) => visible(page).first();
const titleBox = (page: Page) => first(page).getByRole("textbox").first();

const shot = async (page: Page, info: TestInfo, name: string) =>
  info.attach(name, {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

// Starts one from the dashboard's next action.
async function start(page: Page) {
  await page.goto("/host");
  await button(page, placementsCopy.create).click();
  await expect(page).toHaveURL(PLACEMENT_ADDRESS);
  await expect(page.getByRole("heading", { level: 1, name: editor.title })).toBeVisible();
}

for (const scripts of [true, false]) {
  test.describe(`a placement, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("is started, saved, and found again on the list and dashboard", async ({
      page,
      mail,
      person,
    }, info) => {
      await activeHost(page, { person, mail });
      await person.open("/host");
      await shot(page, info, "dashboard-empty");
      await start(page);
      const address = page.url();
      await expect(visible(page)).toHaveCount(sections.length);
      await titleBox(page).fill("Records and training");
      await first(page).getByRole("button", { name: formsCopy.save }).click();
      await expect(page.getByText("PLC-")).toContainText("Records and training");
      await person.open("/host/placements");
      const card = page.getByRole("main").getByRole("listitem").filter({ hasText: "Records" });
      await expect(card).toContainText(placementsCopy.statuses.draft);
      await shot(page, info, "list");
      await card.getByRole("link", { name: placementsCopy.actions.continue }).click();
      await expect(page).toHaveURL(address);
      await expect(titleBox(page)).toHaveValue("Records and training");
      // The scanner is itself a script, which such a page refuses to run.
      if (scripts) expect(await violations(page)).toEqual([]);
      await shot(page, info, "editor");
      await person.open("/host");
      await expect(page.getByRole("heading", { name: /Records and training/ })).toBeVisible();
      if (scripts) expect(await violations(page)).toEqual([]);
      await shot(page, info, "dashboard");
    });

    test("is not saved once submitted meanwhile, and then is only read", async ({
      page,
      mail,
      person,
    }, info) => {
      const email = await activeHost(page, { person, mail });
      await start(page);
      await titleBox(page).fill("Sent in already");
      await first(page).getByRole("button", { name: formsCopy.save }).click();
      await expect(page.getByText("PLC-")).toContainText("Sent in already");
      expect(await submitAll(email)).toHaveLength(1);
      await titleBox(page).fill("Too late");
      await first(page).getByRole("button", { name: formsCopy.save }).click();
      // With scripts the form stays, with what was typed and why it was not
      // saved. Without them the page is made afresh, to read.
      if (scripts) {
        await expect(alert(page)).toHaveText(formsCopy.stale.locked);
        await expect(titleBox(page)).toHaveValue("Too late");
        page.once("dialog", (dialog) => void dialog.accept());
        await page.reload();
      }
      await expect(page.getByText(editor.readOnly)).toBeVisible();
      await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
      await expect(page.getByText("Sent in already").first()).toBeVisible();
      await expect(page.getByText("Too late")).toHaveCount(0);
      await shot(page, info, "read-only");
    });

    test("says what is wrong with an answer and keeps it", async ({ page, mail, person }) => {
      await activeHost(page, { person, mail });
      await start(page);
      const long = "x".repeat(500);
      // Typed past the box's own limit, as a script or an old page could send.
      await titleBox(page).evaluate((box, value) => {
        box.removeAttribute("maxlength");
        (box as HTMLInputElement).value = value;
      }, long);
      await first(page).getByRole("button", { name: formsCopy.save }).click();
      await expect(alert(page).first()).toContainText(formsCopy.summary);
      await expect(titleBox(page)).toHaveValue(long);
    });
  });
}

test("gives a way to each section on a wide screen, and fits the narrowest", async ({
  page,
  mail,
  person,
}, info) => {
  await activeHost(page, { person, mail });
  await start(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const rail = page.getByRole("navigation", { name: editor.sections });
  const last = sections.at(-1)!;
  const part = visible(page).nth(sections.length - 1);
  await expect(part).not.toHaveAttribute("open");
  await rail.getByRole("link", { name: last.wording.label }).click();
  await expect(part).toHaveAttribute("open");
  await expect(part.locator("summary")).toBeFocused();
  await expect(part.locator("summary")).toBeInViewport();
  // The rail stays beside the form.
  await expect(rail).toBeInViewport();
  await shot(page, info, "editor-wide");
  await page.setViewportSize({ width: NARROWEST.width, height: 800 });
  await expect(rail).toBeHidden();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  for (const path of ["/host", "/host/placements"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  }
});

test("is no page to another organisation", async ({ page, mail, person }) => {
  await activeHost(page, { person, mail });
  await start(page);
  const address = new URL(page.url()).pathname;
  await person.signOut();
  await person.signedOut();
  await join({ person, mail }, "host_member");
  await page.goto(address);
  // Told after the page has begun to be sent, so by its words and not its status.
  await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
  await expect(page.getByText(editor.title)).toHaveCount(0);
});
