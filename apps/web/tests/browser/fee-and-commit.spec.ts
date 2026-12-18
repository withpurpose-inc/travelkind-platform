// Admin setting the Volunteer fee (docs/03 §3, docs/12 §9): the overview warns
// until one has taken effect, and the page keeps every setting. And what the fee
// is for: the whole of R3, from finding a placement to committing to it. Every
// test here reads or writes the one set of fee settings, so they share this file.
import type { Page } from "@playwright/test";
import { query } from "../../../../tools/test-database";
import { applyCopy } from "../../src/features/apply/copy";
import { adminApplicationsCopy } from "../../src/features/admin-applications/copy";
import { savedCopy } from "../../src/features/saved/copy";
import { feesCopy } from "../../src/features/fees/copy";
import { myApplicationsCopy } from "../../src/features/my-applications/copy";
import { emptySettingsPage, enrolledAdmin } from "./admin";
import { button, expect, test } from "./account";
import {
  emailedPage,
  EXPERIENCE,
  fillsIn,
  hostSelects,
  sendsAndLeaves,
  offered,
  onShow,
  signIn,
  signOut,
} from "./application-steps";
import { drawnWell, violations } from "./fixtures";
import { signUpHere } from "./people";
import { published } from "./placement-published-steps";
import { shot } from "./placement-steps";
import { database, emptied, runAlone } from "./shared-state";

const { admin } = feesCopy;
const { control } = applyCopy;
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

// Fills in the fee form as typed, and sends it.
async function sets(page: Page, amount: string, days: string) {
  await page.getByRole("textbox", { name: admin.set.amount }).fill(amount);
  await page.getByRole("radio", { name: "GBP" }).check();
  await page.getByRole("textbox", { name: admin.set.days }).fill(days);
  await page.getByRole("button", { name: admin.set.submit }).click();
}

// On the fees page of an Admin who has set none yet: the first fee, £99.50 after 14 days.
async function setsFirstFee(page: Page) {
  await emptySettingsPage(page, admin.title, admin.list.none);
  await sets(page, "99.5", "14");
  await expect(page.getByRole("status")).toHaveText(admin.set.done("£99.50"));
}

test("Admin sets the fee, sees it current, and schedules a later one", async ({
  page,
  mail,
  person,
}, testInfo) => {
  await enrolledAdmin(page, { person, mail });
  await expect(page.getByRole("region", { name: admin.missing.title })).toBeVisible();
  await page.getByRole("link", { name: admin.missing.action }).click();
  await setsFirstFee(page);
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

// R3 from end to end (journey D): an Admin has set the fee, a visitor finds a
// placement, signs up to apply, saves it, sends the application, the Host selects
// them, the Volunteer commits at the fee asked, and another Admin follows it.
test("a visitor applies, the Host selects, the Volunteer commits, and Admin follows it", async ({
  page,
  mail,
  person,
}, info) => {
  const visitor = { person, mail };
  const { title, slug, hostEmail } = await published(page, visitor);

  // D12 needs a fee: Admin makes one, as the Admin overview asks.
  await enrolledAdmin(page, visitor);
  await page.goto("/admin/settings/fees");
  await setsFirstFee(page);
  await signOut(visitor);

  // D01 to D03: found by a word of its own, opened, and applied to by someone
  // who has to sign up first.
  const word = title.split(" ").at(-1)!;
  await page.goto(`/placements?q=${encodeURIComponent(word)}`);
  await page
    .getByRole("link", { name: new RegExp(title) })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/placements/${slug}$`));
  await page.getByRole("link", { name: control.apply, exact: true }).click();
  const volunteer = await signUpHere({ page, person, mail });
  await expect(page).toHaveURL(new RegExp(`/placements/${slug}/apply$`));

  await page.goto(`/placements/${slug}`);
  await button(page, `${savedCopy.save}: ${title}`).click();
  await expect(button(page, `${savedCopy.remove}: ${title}`)).toBeVisible();

  // D04 to D07: filled in, looked over and sent.
  await fillsIn(page, slug);
  await sendsAndLeaves(page, visitor);

  // D08: the Host is told, and selects.
  const hostAt = await emailedPage(visitor, hostEmail, "host");
  await hostSelects(page, visitor, hostEmail, hostAt);

  // D10 to D12: the offer shows the fee, and committing keeps it.
  const at = await emailedPage(visitor, volunteer, "volunteer");
  await signIn(visitor, volunteer, "volunteer");
  await page.goto(at);
  await expect(onShow(page, "£99.50")).toBeVisible();
  await expect(onShow(page, fee.after(14))).toBeVisible();
  await button(page, answer.commit).click();
  await expect(onShow(page, status.statuses.committed)).toBeVisible();
  await shot(page, info, "journey-committed");
  await signOut(visitor);

  // D07a: another Admin finds it, committed, with what was answered.
  const id = at.split("/").at(-1)!;
  await enrolledAdmin(page, visitor);
  await page.goto("/admin/applications");
  const row = page
    .getByRole("row")
    .filter({ has: page.locator(`a[href$="/admin/applications/${id}"]`) });
  await expect(row).toContainText(adminApplicationsCopy.status.statuses.committed);
  await row.getByRole("link").click();
  await expect(page.getByText(EXPERIENCE).first()).toBeVisible();
});
