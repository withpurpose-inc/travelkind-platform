// What the browser tests of the Admin's pages share: an Admin who has set the
// second step up, with what the authenticator app was given.
import type { Page } from "@playwright/test";
import { authenticatorCode } from "../../../../tools/authenticator";
import { button, copy, expect } from "./account";
import { takenOver } from "./fixtures";
import { grant, join, type Visitor } from "./people";

const { setUp } = copy.secondStep;

export const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
// The address an authenticator app is given for a key, as the library makes it.
export const addressFor = (secret: string) =>
  `otpauth://totp/test?secret=${secret}&digits=6&period=30`;
// A code that is not the one given.
export const otherThan = (code: string) => `${code.slice(0, -1)}${(Number(code.at(-1)) + 1) % 10}`;

// A settings page the Admin has just opened, with nothing yet in its list.
export async function emptySettingsPage(page: Page, title: string, none: string) {
  await takenOver(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByText(none)).toBeVisible();
}

// An Admin with nothing set up, at the page that sets it up.
export async function newAdmin({ person, mail }: Visitor) {
  const email = await join({ person, mail });
  await grant({ person, mail }, email, "admin");
  return email;
}

// What the page shows once started: the key for an authenticator app, and the
// backup codes.
export async function start(page: Page) {
  await expect(page).toHaveURL(/\/second-step$/);
  await button(page, setUp.start).click();
  // The key to type is set aside under the code to scan.
  await page.getByText(setUp.typeInstead).click();
  const key = page.getByRole("definition");
  await expect(key).toBeVisible();
  const backupCodes = await page.getByRole("main").getByRole("listitem").allTextContents();
  const secret = String(await key.textContent());
  return { secret, uri: addressFor(secret), backupCodes };
}

// Starts it, and sets it up with the code the app shows.
export async function setUpSecondStep(page: Page) {
  const shown = await start(page);
  await field(page, setUp.confirmLabel).fill(authenticatorCode(shown.uri));
  await button(page, setUp.confirmSubmit).click();
  return shown;
}

// Signed in as an Admin who has passed the second step.
export async function enrolledAdmin(page: Page, visitor: Visitor) {
  const email = await newAdmin(visitor);
  const shown = await setUpSecondStep(page);
  await visitor.person.signedIn("admin");
  return { email, ...shown, code: () => authenticatorCode(shown.uri) };
}
