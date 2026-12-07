// The Admin's second step (docs/02, ADR-03): set up once, then asked for at each
// sign-in, and a sign-in code alone opens nothing.
import type { Page } from "@playwright/test";
import { SECOND_STEP } from "@travelkind/core";
import { authenticatorCode } from "../../../../tools/authenticator";
import { alert, AREAS, button, copy, emailField, expect, test } from "./account";
import { violations } from "./fixtures";
import { field, newAdmin, otherThan, setUpSecondStep, start } from "./admin";
import type { Visitor } from "./people";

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
      await field(page, enter.label).fill(otherThan(right));
      await button(page, enter.submit).click();
      await expect(alert(page).first()).toHaveText(copy.errors.secondStep);
    }
    await field(page, enter.label).fill(right);
    await button(page, enter.submit).click();
    await expect(alert(page).first()).toHaveText(copy.errors.secondStep);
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

  test("the key is shown once set up is started", async ({ page, mail, person }) => {
    await newAdmin({ person, mail });
    await start(page);
  });
});
