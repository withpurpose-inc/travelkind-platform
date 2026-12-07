// The account pages in each of their states, checked by axe against WCAG 2.2 AA.
// The pages as first opened are among those of accessibility.spec.ts.
import { alert, button, copy, expect, test } from "./account";
import { newAdmin } from "./admin";
import { violations } from "./fixtures";

test("the forms that say what is wrong", async ({ page, person }) => {
  await person.askToRegister("someone@nowhere", "host_member");
  await expect(alert(page)).toHaveText(copy.errors.email);
  expect(await violations(page)).toEqual([]);
  await person.askToSignIn("someone@nowhere");
  await expect(alert(page)).toHaveText(copy.errors.email);
  expect(await violations(page)).toEqual([]);
});

test("entering a code, being refused, asking again and being signed in", async ({
  page,
  mail,
  person,
}) => {
  const email = mail.address();
  await person.askToRegister(email);
  await person.atCodeEntry(email);
  expect(await violations(page)).toEqual([]);
  await person.missCode(await mail.nextCode(email));
  await button(page, copy.code.again).click();
  await expect(page.getByRole("status")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await person.enter(await mail.nextCode(email));
  await person.signedIn();
  expect(await violations(page)).toEqual([]);
});

test("being signed in with the second step still to set up", async ({ page, mail, person }) => {
  await newAdmin({ person, mail });
  // Signed in before leaving, or the sign-in is cut short.
  await expect(page).toHaveURL(/\/second-step$/);
  await person.open("/sign-in");
  await expect(page.getByRole("heading", { name: copy.signedIn.title })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("being told to ask for a code first", async ({ page, person }) => {
  await person.open("/enter-code");
  await expect(page.getByText(copy.code.none)).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
