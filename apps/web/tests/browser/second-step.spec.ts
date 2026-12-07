// The Admin's second step (docs/02, ADR-03): set up once, then asked for at each
// sign-in, and a sign-in code alone opens nothing.
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { SECOND_STEP } from "@travelkind/core";
import { authenticatorCode } from "../../../../tools/authenticator";
import { BACKUP_FILE } from "../../src/features/account/second-step-setup";
import { alert, AREAS, button, copy, emailField, expect, test } from "./account";
import { violations } from "./fixtures";
import { addressFor, field, newAdmin, otherThan, setUpSecondStep, start } from "./admin";
import type { Visitor } from "./people";
import { scan } from "./scan";

const { setUp, enter } = copy.secondStep;
// Signs in again with an emailed code, as far as the second step.
async function signInAgain(
  page: Page,
  { person, mail }: Visitor,
  email: string,
  from = "/sign-in",
) {
  await person.open(from);
  await emailField(page).fill(email);
  await button(page, copy.signIn.submit).click();
  await person.enter(await mail.nextCode(email));
  await expect(field(page, enter.label)).toBeVisible();
}

// Sends a code from the authenticator app and waits for it to be refused. The
// words of the try before are still there, so it is the emptied box that shows
// this try has its answer.
async function refused(page: Page, code: string) {
  const box = field(page, enter.label);
  await box.fill(code);
  await button(page, enter.submit).click();
  await expect(box).toHaveValue("");
  await expect(alert(page)).toHaveText(copy.errors.secondStep);
}

// Opens the part set aside for a backup code, and sends the code.
async function useBackup(page: Page, code: string) {
  await page.getByText(enter.backupSummary).click();
  await field(page, enter.backupLabel).fill(code);
  await button(page, enter.backupSubmit).click();
}

for (const scripts of [true, false]) {
  test.describe(`with scripts ${scripts ? "on" : "off"}, an Admin with no second step`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("may do nothing but set it up", async ({ page, mail, person }) => {
      await newAdmin({ person, mail });
      await expect(page).toHaveURL(/\/second-step$/);
      await expect(
        page.getByRole("heading", { level: 1, name: copy.secondStep.title }),
      ).toBeVisible();
      await expect(button(page, setUp.start)).toBeVisible();
      await page.goto(AREAS.admin.home);
      await expect(page).toHaveURL(/\/second-step$/);
      // Where the account begins, they are offered that or the way out.
      await person.open("/sign-in");
      await page.getByRole("main").getByRole("link", { name: copy.signedIn.setUpLink }).click();
      await expect(button(page, setUp.start)).toBeVisible();
      await person.open("/sign-in");
      await page.getByRole("main").getByRole("button", { name: copy.signedIn.leave }).click();
      await person.signedOut();
    });
  });
}

test.describe("with scripts off, a backup code that is refused", () => {
  test.use({ javaScriptEnabled: false });

  test("is told so in the part it was typed into, which stays open", async ({
    page,
    mail,
    person,
  }) => {
    const email = await newAdmin({ person, mail });
    await setUpSecondStep(page);
    await person.signedIn("admin");
    await person.signOut();
    await person.signedOut();
    await signInAgain(page, { person, mail }, email);
    await useBackup(page, "not-a-code");
    await expect(alert(page)).toHaveText(copy.errors.secondStep);
    await expect(field(page, enter.backupLabel)).toBeVisible();
  });
});

test.describe("setting up the second step", () => {
  test("shows the key and the backup codes, and opens the Admin area once confirmed", async ({
    page,
    mail,
    person,
  }) => {
    await newAdmin({ person, mail });
    const { uri, secret, backupCodes } = await start(page);
    expect(await violations(page)).toEqual([]);
    expect(secret).toMatch(/^[A-Z2-7]{16,}$/);
    expect(new Set(backupCodes).size).toBeGreaterThan(1);
    await field(page, setUp.confirmLabel).fill(authenticatorCode(uri));
    await button(page, setUp.confirmSubmit).click();
    await person.signedIn("admin");
  });

  test("shows a code to scan that holds what the app is given", async ({ page, mail, person }) => {
    await newAdmin({ person, mail });
    const { secret } = await start(page);
    const link = page.getByRole("link", { name: setUp.openApp });
    const address = String(await link.getAttribute("href"));
    expect(new URL(address).searchParams.get("secret")).toBe(secret);
    const picture = await page.getByRole("img", { name: setUp.qrLabel }).screenshot();
    expect(await scan(picture)).toEqual([address]);
  });

  test("lets the backup codes be saved as a file, or copied", async ({
    page,
    mail,
    person,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await newAdmin({ person, mail });
    const { secret, backupCodes } = await start(page);
    const held = () => page.evaluate(() => navigator.clipboard.readText());
    const coming = page.waitForEvent("download");
    await page.getByRole("link", { name: setUp.download }).click();
    const download = await coming;
    expect(download.suggestedFilename()).toBe(BACKUP_FILE);
    expect(await readFile(await download.path(), "utf8")).toBe(`${backupCodes.join("\n")}\n`);
    await button(page, setUp.copyCodes).click();
    await expect(page.getByRole("status").filter({ hasText: setUp.copied })).toBeVisible();
    expect(await held()).toBe(backupCodes.join("\n"));
    await button(page, setUp.copyKey).click();
    await expect.poll(held).toBe(secret);
  });

  test("keeps the key in view after a code that was refused", async ({ page, mail, person }) => {
    await newAdmin({ person, mail });
    const { uri, secret: key } = await start(page);
    await field(page, setUp.confirmLabel).fill(otherThan(authenticatorCode(uri)));
    await button(page, setUp.confirmSubmit).click();
    await expect(alert(page)).toHaveText(copy.errors.setupCode);
    await expect(page.getByText(key)).toBeVisible();
    await field(page, setUp.confirmLabel).fill(authenticatorCode(uri));
    await button(page, setUp.confirmSubmit).click();
    await person.signedIn("admin");
  });
});

test.describe("an Admin who has set it up", () => {
  // Signed out, with what the authenticator app was set up with.
  async function enrolled(page: Page, { person, mail }: Visitor) {
    const email = await newAdmin({ person, mail });
    const shown = await setUpSecondStep(page);
    await person.signedIn("admin");
    await person.signOut();
    await person.signedOut();
    return { email, ...shown };
  }

  test("is asked for it after the emailed code, and opens nothing without it", async ({
    page,
    mail,
    person,
  }) => {
    const { email, uri } = await enrolled(page, { person, mail });
    await signInAgain(page, { person, mail }, email);
    await expect(page).toHaveURL(/\/second-step$/);
    expect(await violations(page)).toEqual([]);
    // The code alone opened no session: the area asks for a sign-in, not the step.
    await page.goto(AREAS.admin.home);
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fadmin$/);
    await page.goto("/second-step");
    await field(page, enter.label).fill(authenticatorCode(uri));
    await button(page, enter.submit).click();
    await person.signedIn("admin");
  });

  test("goes on to the page asked for", async ({ page, mail, person }) => {
    const { email, uri } = await enrolled(page, { person, mail });
    await signInAgain(page, { person, mail }, email, "/sign-in?next=%2Fadmin%3Ffrom%3Dmail");
    await field(page, enter.label).fill(authenticatorCode(uri));
    await button(page, enter.submit).click();
    await expect(page).toHaveURL(/\/admin\?from=mail$/);
  });

  test("is refused a wrong code, and after the tries a sign-in gets even the right one", async ({
    page,
    mail,
    person,
  }) => {
    const { email, uri } = await enrolled(page, { person, mail });
    await signInAgain(page, { person, mail }, email);
    const right = authenticatorCode(uri);
    for (let wrong = 0; wrong < SECOND_STEP.tries; wrong += 1) {
      await refused(page, otherThan(right));
    }
    await refused(page, right);
    await expect(page).toHaveURL(/\/second-step$/);
    // A new sign-in has tries of its own.
    await signInAgain(page, { person, mail }, email);
    await field(page, enter.label).fill(authenticatorCode(uri));
    await button(page, enter.submit).click();
    await person.signedIn("admin");
  });

  test("can use each backup code once", async ({ page, mail, person }) => {
    const { email, backupCodes } = await enrolled(page, { person, mail });
    const [first, second] = backupCodes;
    await signInAgain(page, { person, mail }, email);
    await useBackup(page, first);
    await person.signedIn("admin");
    await person.signOut();
    await person.signedOut();
    await signInAgain(page, { person, mail }, email);
    await useBackup(page, first);
    await expect(alert(page).first()).toHaveText(copy.errors.secondStep);
    // It stays open, for the next try.
    await field(page, enter.backupLabel).fill(second);
    await button(page, enter.backupSubmit).click();
    await person.signedIn("admin");
  });
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false });

  test("sets it up, with no button that could not copy", async ({ page, mail, person }) => {
    await newAdmin({ person, mail });
    await expect(page).toHaveURL(/\/second-step$/);
    await button(page, setUp.start).click();
    await expect(page.getByRole("img", { name: setUp.qrLabel })).toBeVisible();
    await expect(page.getByRole("link", { name: setUp.download })).toBeVisible();
    await page.getByText(setUp.typeInstead).click();
    const secret = String(await page.getByRole("definition").textContent());
    await expect(button(page, setUp.copyKey)).toHaveCount(0);
    await expect(button(page, setUp.copyCodes)).toHaveCount(0);
    await field(page, setUp.confirmLabel).fill(authenticatorCode(addressFor(secret)));
    await button(page, setUp.confirmSubmit).click();
    await person.signedIn("admin");
  });
});
