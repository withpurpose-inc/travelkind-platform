// The people the browser tests of the areas begin with.
import type { Page } from "@playwright/test";
import type { Role } from "@travelkind/core";
import { query } from "../../../../tools/test-database";
import { button, copy, emailField, expect, type Fixtures } from "./account";

export type Visitor = Pick<Fixtures, "person" | "mail">;

// Registers a new person and signs them in.
export async function join(
  { person, mail }: Visitor,
  role: "volunteer" | "host_member" = "volunteer",
) {
  const email = mail.address();
  await person.askToRegister(email, role);
  await person.enter(await mail.nextCode(email));
  await person.signedIn(role);
  return email;
}

// Signs up on the sign-up page a visitor was sent to, so as to come back from it.
export async function signUpHere({ page, person, mail }: Visitor & { page: Page }) {
  await expect(page).toHaveURL(/\/sign-up\?next=/);
  const email = mail.address();
  const { name, submit } = copy.register.roles.volunteer;
  await page.getByRole("radio", { name }).check();
  await emailField(page).fill(email);
  await button(page, submit).click();
  await person.enter(await mail.nextCode(email));
  return email;
}

// Gives a role that no page gives yet, and signs the person in again.
export async function grant({ person, mail }: Visitor, email: string, role: Role) {
  await query(
    process.env.E2E_DATABASE_URL!,
    `INSERT INTO user_role (user_id, role) SELECT id, '${role}' FROM "user" WHERE email = '${email}'`,
  );
  await person.signOut();
  await person.signedOut();
  await person.askToSignIn(email);
  await person.enter(await mail.nextCode(email));
}
