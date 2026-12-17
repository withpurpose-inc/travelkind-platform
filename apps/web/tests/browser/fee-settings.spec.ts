// Admin setting the Volunteer fee (docs/03 §3, docs/12 §9): the overview warns
// until one has taken effect, and the page keeps every setting.
import { query } from "../../../../tools/test-database";
import { feesCopy } from "../../src/features/fees/copy";
import { myApplicationsCopy } from "../../src/features/my-applications/copy";
import { emptySettingsPage, enrolledAdmin } from "./admin";
import { button, expect, test } from "./account";
import { offered, onShow, signIn } from "./application-steps";
import { drawnWell, violations } from "./fixtures";
import { shot } from "./placement-steps";
import { database, emptied, runAlone } from "./shared-state";

const { admin } = feesCopy;
const { answer, fee, status } = myApplicationsCopy;

// Every setting is kept for good, so the tests' own are removed past the guard.
runAlone("the fee settings");
// Quotes first: each cites the setting it was made from.
test.afterEach(async () => {
  await emptied("fee_quote", "fee_quote_append_only");
  await emptied("fee_setting", "fee_setting_append_only");
});

// A fee set as though by an Admin, without the pages that set one.
const setFee = (amountMinor: number, days: number) =>
  query(
    database(),
    `INSERT INTO fee_setting
       (amount_minor, currency, days_after_commitment, effective_from, created_by)
     SELECT ${amountMinor}, 'GBP', ${days}, now(), id FROM "user" LIMIT 1`,
  );

test("Admin sets the fee, sees it current, and schedules a later one", async ({
  page,
  mail,
  person,
}, testInfo) => {
  await enrolledAdmin(page, { person, mail });
  await expect(page.getByRole("region", { name: admin.missing.title })).toBeVisible();
  await page.getByRole("link", { name: admin.missing.action }).click();
  await emptySettingsPage(page, admin.title, admin.list.none);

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

for (const scripts of [true, false]) {
  test.describe(`committing, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("commits to the fee as it now is, and keeps that quote", async ({
      page,
      mail,
      person,
    }, info) => {
      const visitor = { person, mail };
      const { volunteer, at } = await offered(page, visitor);
      await signIn(visitor, volunteer, "volunteer");
      await page.goto(at);
      await expect(onShow(page, fee.none)).toBeVisible();
      await expect(button(page, answer.commit)).toHaveCount(0);

      await setFee(12500, 14);
      await page.reload();
      await expect(onShow(page, "£125.00")).toBeVisible();
      await expect(onShow(page, fee.after(14))).toBeVisible();
      await shot(page, info, "volunteer-offer");
      if (scripts) await drawnWell(page);

      // The fee is changed while the page is open: nothing is committed to.
      await setFee(14000, 14);
      await button(page, answer.commit).click();
      await expect(onShow(page, answer.problems.fee_changed)).toBeVisible();
      await expect(onShow(page, "£140.00")).toBeVisible();

      await button(page, answer.commit).click();
      await expect(onShow(page, status.statuses.committed)).toBeVisible();
      await expect(button(page, answer.commit)).toHaveCount(0);
      await setFee(9900, 0);
      await page.reload();
      await expect(onShow(page, "£140.00")).toBeVisible();
      await expect(onShow(page, fee.notYet)).toBeVisible();
      await expect(page.getByText("£99.00")).toHaveCount(0);
      await shot(page, info, "volunteer-committed");
      if (scripts) expect(await violations(page)).toEqual([]);
    });
  });
}
