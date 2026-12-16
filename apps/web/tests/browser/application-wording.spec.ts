// Admin changing the wording of the application form (docs/03 §4, docs/12 §2).
// A Volunteer's side of it waits for the Apply page.
import { currentForm } from "@travelkind/core";
import { query } from "../../../../tools/test-database";
import { wordingCopy } from "../../src/features/wording/copy";
import { enrolledAdmin } from "./admin";
import { expect, test } from "./account";
import { takenOver, violations } from "./fixtures";
import { database, runAlone } from "./shared-state";

const { parts, audience, forms, done } = wordingCopy;
const [SECTION] = currentForm("application").sections;
const EXPERIENCE = SECTION.fields.find(({ key }) => key === "experience")!;

// The wording of the other forms is other tests', and these touch only this one.
runAlone("the application wording");
test.afterEach(() =>
  query(database(), "DELETE FROM content_override WHERE field_set_key = 'application'"),
);

test("Admin changes the application wording, told that Volunteers type it, and can reset it", async ({
  page,
  mail,
  person,
}, testInfo) => {
  await enrolledAdmin(page, { person, mail });
  await page.goto("/admin/settings/content/application");
  await takenOver(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(forms.application.title);
  await page.locator("details").first().locator("summary").click();

  const field = page.getByRole("group", { name: EXPERIENCE.wording.label });
  // A label shows to the Host and Admin too; the question and help only to a Volunteer typing.
  await expect(field.getByText(audience.shared)).toBeVisible();
  await expect(field.getByText(audience.entry.volunteer)).toHaveCount(2);
  await expect(page.getByText(audience.entry.host)).toHaveCount(0);
  expect(await violations(page)).toEqual([]);

  const question = field.getByRole("textbox", { name: parts.prompt, exact: true });
  await question.fill("Which of your work fits this placement?");
  await field.getByRole("button", { name: wordingCopy.save }).click();
  await expect(field.getByRole("status")).toHaveText(done.saved);
  await testInfo.attach("application-wording", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  await field.getByRole("button", { name: wordingCopy.reset }).click();
  await expect(field.getByRole("status")).toHaveText(done.reset);
  await expect(question).toHaveValue(EXPERIENCE.wording.prompt ?? "");
  expect(
    await query(
      database(),
      `SELECT version FROM content_history
       WHERE subject_id = (SELECT id FROM content_override WHERE field_set_key = 'application') ORDER BY version`,
    ),
  ).toEqual([{ version: 1 }, { version: 2 }]);
});
