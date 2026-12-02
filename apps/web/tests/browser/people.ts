// The people the browser tests of the areas begin with.
import type { Role } from "@travelkind/core";
import { query } from "../../../../tools/test-database";
import type { Fixtures } from "./account";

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
