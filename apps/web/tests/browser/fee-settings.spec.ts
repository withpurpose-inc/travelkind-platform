// Admin setting the Volunteer fee (docs/03 §3, docs/12 §9): the overview warns
// until one has taken effect, and the page keeps every setting.
import { query } from "../../../../tools/test-database";
import { feesCopy } from "../../src/features/fees/copy";
import { enrolledAdmin } from "./admin";
import { expect, test } from "./account";
import { takenOver, violations } from "./fixtures";
import { database, runAlone } from "./shared-state";

const { admin } = feesCopy;

// Every setting is kept for good, so the tests' own are removed past the guard.
runAlone("the fee settings");
test.afterEach(() =>
  query(
    database(),
    `ALTER TABLE fee_setting DISABLE TRIGGER fee_setting_append_only;
     DELETE FROM fee_setting;
     ALTER TABLE fee_setting ENABLE TRIGGER fee_setting_append_only;`,
  ),
);

test("Admin sets the fee, sees it current, and schedules a later one", async ({
  page,
  mail,
  person,
}, testInfo) => {
  await enrolledAdmin(page, { person, mail });
  await expect(page.getByRole("region", { name: admin.missing.title })).toBeVisible();
  await page.getByRole("link", { name: admin.missing.action }).click();
  await takenOver(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(admin.title);
  await expect(page.getByText(admin.list.none)).toBeVisible();

  await page.getByRole("textbox", { name: admin.set.amount }).fill("99.5");
  await page.getByRole("radio", { name: "GBP" }).check();
  await page.getByRole("textbox", { name: admin.set.days }).fill("14");
  await page.getByRole("button", { name: admin.set.submit }).click();
  await expect(page.getByRole("status")).toHaveText(admin.set.done("£99.50"));
  const rows = page.getByRole("row");
  await expect(rows.nth(1)).toContainText("£99.50");
  await expect(rows.nth(1)).toContainText(admin.list.afterDays(14));
  await expect(rows.nth(1)).toContainText(admin.list.current);
  expect(await violations(page)).toEqual([]);

  await page.goto("/admin");
  await expect(page.getByRole("region", { name: admin.missing.title })).toHaveCount(0);

  // The form starts from what is asked now, and a later day is only scheduled.
  await page.goto("/admin/settings/fees");
  await expect(page.getByRole("textbox", { name: admin.set.amount })).toHaveValue("99.50");
  await expect(page.getByRole("radio", { name: "GBP" })).toBeChecked();
  await page.getByRole("textbox", { name: admin.set.amount }).fill("120");
  await page.getByLabel(admin.set.from).fill("2999-01-01");
  await page.getByRole("button", { name: admin.set.submit }).click();
  await expect(page.getByRole("status")).toHaveText(admin.set.scheduled("£120.00", "1 Jan 2999"));
  await expect(rows.nth(1)).toContainText(admin.list.scheduled);
  await expect(rows.nth(2)).toContainText(admin.list.current);
  await testInfo.attach("fee-settings", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
});

test("Admin is told what to correct, and nothing is saved", async ({ page, mail, person }) => {
  await enrolledAdmin(page, { person, mail });
  await page.goto("/admin/settings/fees");
  await page.getByRole("textbox", { name: admin.set.amount }).fill("0");
  await page.getByRole("textbox", { name: admin.set.days }).fill("400");
  await page.getByRole("button", { name: admin.set.submit }).click();
  const alerts = page.getByRole("main").getByRole("alert");
  await expect(alerts).toHaveText([
    admin.errors.amount.out_of_range,
    admin.errors.currency.required,
    admin.errors.days.out_of_range,
  ]);
  await expect(page.getByRole("textbox", { name: admin.set.amount })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(await violations(page)).toEqual([]);
  await expect(page.getByRole("row")).toHaveCount(0);
});
