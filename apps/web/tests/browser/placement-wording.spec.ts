// Admin changing the wording of the placement form, and a Host seeing it in the
// editor (docs/03 §4, docs/11).
import { query } from "../../../../tools/test-database";
import { currentForm } from "@travelkind/core";
import { wordingCopy } from "../../src/features/wording/copy";
import { setUpSecondStep } from "./admin";
import { expect, test } from "./account";
import { takenOver, violations } from "./fixtures";
import { activeHost, startPlacement } from "./placement-steps";
import { grant } from "./people";
import { database, runAlone } from "./shared-state";

const { parts } = wordingCopy;
const [OVERVIEW] = currentForm("placement").sections;
const SUMMARY = OVERVIEW.fields.find(({ key }) => key === "short_summary")!;

// The wording of the other form is another test's, and these touch only this one.
runAlone("the placement wording");
test.afterEach(() =>
  query(database(), "DELETE FROM content_override WHERE field_set_key = 'placement'"),
);

test("Admin changes the placement wording, with who sees each piece and a count, and a Host sees it in the editor", async ({
  page,
  mail,
  person,
}, testInfo) => {
  test.slow();
  const email = await activeHost(page, { person, mail });
  const editor = await startPlacement(page);
  await grant({ person, mail }, email, "admin");
  await setUpSecondStep(page);
  await person.signedIn("admin");

  await page.goto("/admin/settings/content/placement");
  await takenOver(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    wordingCopy.forms.placement.title,
  );
  await page.locator("details").first().locator("summary").click();
  const section = page.getByRole("group", { name: OVERVIEW.wording.label });
  const guidance = section.getByRole("textbox", { name: parts.guidance, exact: true });

  // Who sees each piece, and how much of the limit is used, as it is typed.
  await expect(section.getByText(wordingCopy.audience.shared)).toBeVisible();
  await expect(section.getByText(wordingCopy.audience.entry.host)).toBeVisible();
  await expect(section.getByText(/\[\d+ \/ \d+ characters\]/)).toHaveCount(2);
  await guidance.fill("Tell volunteers the headline.");
  await expect(section.getByText(/\[29 \/ \d+ characters\]/)).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await section.getByRole("button", { name: wordingCopy.save }).click();
  await expect(section.getByRole("status")).toHaveText(wordingCopy.done.saved);

  const field = page.getByRole("group", { name: SUMMARY.wording.label });
  await field.getByRole("textbox", { name: parts.label, exact: true }).fill("Summary line");
  await field.getByRole("button", { name: wordingCopy.save }).click();
  await expect(field.getByRole("status")).toHaveText(wordingCopy.done.saved);
  await testInfo.attach("placement-wording", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  // The Host's editor shows the new help and label.
  await page.goto(`${editor}/edit`);
  await expect(page.getByText("Tell volunteers the headline.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Summary line" })).toBeVisible();

  // Reset puts the default back, and the history keeps both changes.
  await page.goto("/admin/settings/content/placement");
  await takenOver(page);
  await page.locator("details").first().locator("summary").click();
  await section.getByRole("button", { name: wordingCopy.reset }).click();
  await expect(section.getByRole("status")).toHaveText(wordingCopy.done.reset);
  await expect(guidance).toHaveValue(OVERVIEW.wording.guidance!);
  expect(
    await query(
      database(),
      `SELECT version FROM content_history
       WHERE subject_id = (SELECT id FROM content_override WHERE target = 'section') ORDER BY version`,
    ),
  ).toEqual([{ version: 1 }, { version: 2 }]);
});
