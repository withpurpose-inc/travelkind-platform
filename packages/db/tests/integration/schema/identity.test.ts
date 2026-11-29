// What the database itself guarantees about people and their roles.
import { ROLES } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { authIdentity, user, userRole } from "../../../src/schema/identity";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();
const NOBODY = "00000000-0000-0000-0000-000000000000";

describe("user", () => {
  it("is given an ID, times, a first version and no verified email", async () => {
    const added = await database.addUser();
    expect(added.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(added.createdAt).toBeInstanceOf(Date);
    expect(added.updatedAt).toEqual(added.createdAt);
    expect(added).toMatchObject({ version: 1, emailVerifiedAt: null, name: null });
  });

  it.each(["o'neil+news@mail.example.test", "a.b_c-d@xn--bcher-kva.test"])(
    "accepts the email %j",
    async (email) => {
      await expect(database.addUser(email)).resolves.toMatchObject({ email });
    },
  );

  it("has an email address no one else has", async () => {
    await database.addUser("one@example.test");
    await database.addUser("two@example.test");
    await expect(
      database.refusal((session) => session.insert(user).values({ email: "one@example.test" })),
    ).resolves.toBe("user_email_unique");
  });

  it.each([
    "One@example.test",
    "one@Example.test",
    " one@example.test",
    "one@example.test ",
    "one@example.test\n",
    "one @example.test",
    "",
    // Invisible when pasted: a non-breaking space and a zero-width one.
    "one@example.test\u00a0",
    "one\u200b@example.test",
    // The email port sends to ASCII addresses only.
    "jos\u00e9@example.test",
  ])("is refused the email %j, another spelling of nothing or of an address", async (email) => {
    await expect(
      database.refusal((session) => session.insert(user).values({ email })),
    ).resolves.toBe("user_email_normalised");
  });

  it("cannot be without an email", async () => {
    await expect(
      database.refusal((session) => session.execute(sql`INSERT INTO "user" DEFAULT VALUES`)),
    ).resolves.toContain('"email"');
  });
});

describe("auth_identity", () => {
  it("links several providers' subjects to a user", async () => {
    const { id: userId } = await database.addUser();
    await expect(
      database.refusal((session) =>
        session.insert(authIdentity).values([
          { userId, provider: "one", subject: "abc" },
          { userId, provider: "two", subject: "abc" },
        ]),
      ),
    ).resolves.toBe("accepted");
  });

  it("gives each provider's subject to one user only", async () => {
    const first = await database.addUser("one@example.test");
    const second = await database.addUser("two@example.test");
    const link = { provider: "one", subject: "abc" };
    await database.write((s) => s.insert(authIdentity).values({ ...link, userId: first.id }));
    await expect(
      database.refusal((s) => s.insert(authIdentity).values({ ...link, userId: second.id })),
    ).resolves.toBe("auth_identity_provider_subject_pk");
  });

  it("needs a user that exists", async () => {
    await expect(
      database.refusal((session) =>
        session.insert(authIdentity).values({ userId: NOBODY, provider: "one", subject: "abc" }),
      ),
    ).resolves.toBe("auth_identity_user_id_user_id_fk");
  });

  it("keeps its user from being removed", async () => {
    const { id: userId } = await database.addUser();
    await database.write((s) =>
      s.insert(authIdentity).values({ userId, provider: "one", subject: "abc" }),
    );
    await expect(database.refusal((session) => session.delete(user))).resolves.toBe(
      "auth_identity_user_id_user_id_fk",
    );
  });
});

describe("user_role", () => {
  it("accepts every role core lists, once each per user", async () => {
    const { id: userId } = await database.addUser();
    const rows = ROLES.map((role) => ({ userId, role }));
    await expect(database.refusal((s) => s.insert(userRole).values(rows))).resolves.toBe(
      "accepted",
    );
    await expect(database.refusal((s) => s.insert(userRole).values(rows[0]))).resolves.toBe(
      "user_role_user_id_role_pk",
    );
  });

  it("belongs to a user who exists", async () => {
    await expect(
      database.refusal((s) => s.insert(userRole).values({ userId: NOBODY, role: "admin" })),
    ).resolves.toBe("user_role_user_id_user_id_fk");
  });

  it("refuses a role core does not list", async () => {
    const { id: userId } = await database.addUser();
    await expect(
      database.refusal((session) =>
        session.execute(sql`INSERT INTO user_role (user_id, role) VALUES (${userId}, 'owner')`),
      ),
    ).resolves.toBe("user_role_known");
  });
});
