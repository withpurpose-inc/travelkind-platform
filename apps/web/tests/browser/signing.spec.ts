// The Host conditions: an Admin adds a version, and a Host signs it and becomes
// active (docs/03 §1).
import { conditionsCopy } from "../../src/features/conditions/copy";
import { hostCopy, organisationCopy } from "../../src/features/host/copy";
import { query } from "../../../../tools/test-database";
import { alert, button, expect, test } from "./account";
import { enrolledAdmin, field } from "./admin";
import { completeDetails } from "./host-steps";
import { violations } from "./fixtures";
import { join } from "./people";

const { admin, sign } = conditionsCopy;

// There is one current version for the whole app, which these tests change: they
// run one at a time, on one screen size.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one current version is shared by every test");
});
const database = () => process.env.E2E_DATABASE_URL!;

// Makes a version current by the database, as a release or an operator could.
const publish = (label: string, body: string) =>
  query(
    database(),
    `UPDATE conditions_version SET is_current = false;
     INSERT INTO conditions_version (label, body_markdown, is_current) VALUES ('${label}', '${body}', true)`,
  );

test.describe("the Host conditions", () => {
  test("are added by an Admin, shown as text, and made current", async ({ page, mail, person }) => {
    await enrolledAdmin(page, { person, mail });
    await page.goto("/admin/settings/conditions");
    await page.getByRole("textbox", { name: admin.make.label }).fill("Sign v1");
    await page.getByRole("textbox", { name: admin.make.words }).fill("First <b>words</b>.");
    await page.getByRole("button", { name: admin.make.submit }).click();
    await expect(page.getByRole("status")).toHaveText(admin.make.done("Sign v1"));
    await page.getByRole("textbox", { name: admin.make.label }).fill("Sign v2");
    await page.getByRole("textbox", { name: admin.make.words }).fill("Second words.");
    await page.getByLabel(admin.make.current).check();
    await page.getByRole("button", { name: admin.make.submit }).click();
    await expect(page.getByRole("row", { name: /Sign v2/ })).toContainText(admin.list.current);
    await page.getByRole("button", { name: admin.list.choosing("Sign v1") }).click();
    await expect(page.getByRole("row", { name: /Sign v1/ })).toContainText(admin.list.current);
    await expect(page.getByRole("row", { name: /Sign v2/ })).toContainText(admin.list.other);
    expect(await violations(page)).toEqual([]);
  });

  test("need a label and words", async ({ page, mail, person }) => {
    await enrolledAdmin(page, { person, mail });
    await page.goto("/admin/settings/conditions");
    await page.getByRole("button", { name: admin.make.submit }).click();
    await expect(alert(page)).toHaveText(admin.errors.invalid);
  });
});

test.describe("signing the conditions", () => {
  test("makes the Host active, shows the record, tells them, and is a no-op the second time", async ({
    page,
    mail,
    person,
  }, testInfo) => {
    test.setTimeout(120_000);
    await publish("Sign v1", "Plain <i>words</i> to sign.");
    const email = await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    await completeDetails(page);
    await page.goto("/host/organisation/review");
    await page.getByRole("link", { name: organisationCopy.sign }).click();
    await expect(page).toHaveURL(/\/host\/organisation\/sign$/);
    await expect(page.getByText("Plain <i>words</i> to sign.")).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await testInfo.attach("sign", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
    await page.getByRole("textbox", { name: sign.name }).fill("A. Person, lead");
    await page.getByLabel(sign.acknowledge).check();
    await page.getByRole("button", { name: sign.submit }).click();
    await expect(page).toHaveURL(/\/host$/);
    await expect(page.locator("p", { hasText: hostCopy.statusLabel })).toContainText(
      hostCopy.statuses.active,
    );
    await expect(page.getByRole("heading", { name: hostCopy.agreement.title })).toBeVisible();
    await expect(page.getByText("A. Person, lead")).toBeVisible();
    await expect(page.getByText("Sign v1", { exact: true })).toBeVisible();
    await expect(page.getByText(hostCopy.placements.active)).toBeVisible();
    // The message about the details, then the one about being active.
    await mail.nextText(email);
    expect(await mail.nextText(email)).toContain("/host");
    // Nothing to sign any more.
    await page.goto("/host/organisation/sign");
    await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
    void button;
    void field;
  });

  test("asks again, with the new words, when the version shown is no longer current", async ({
    page,
    mail,
    person,
  }) => {
    await publish("Sign v1", "Old words.");
    await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    await completeDetails(page);
    await page.goto("/host/organisation/sign");
    await page.getByRole("textbox", { name: sign.name }).fill("A. Person");
    await page.getByLabel(sign.acknowledge).check();
    await publish("Sign v3", "Newer words.");
    await page.getByRole("button", { name: sign.submit }).click();
    await expect(alert(page)).toHaveText(sign.errors.not_current);
    await expect(page.getByText("Newer words.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: sign.name })).toHaveValue("A. Person");
  });

  test("needs a name and the acknowledgement", async ({ page, mail, person }) => {
    await publish("Sign v1", "Words.");
    await join({ person, mail }, "host_member");
    await person.open("/host/organisation");
    await completeDetails(page);
    await page.goto("/host/organisation/sign");
    await page.getByRole("button", { name: sign.submit }).click();
    await expect(alert(page)).toHaveText(sign.errors.signatory);
    await page.getByRole("textbox", { name: sign.name }).fill("A. Person");
    await page.getByRole("button", { name: sign.submit }).click();
    await expect(alert(page)).toHaveText(sign.errors.acknowledged);
  });
});
