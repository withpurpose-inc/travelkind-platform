// The links between users and a sign-in provider's records, in PostgreSQL.
import type { AuthIdentity, ProviderSubject } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createAuthIdentityRepository } from "../../../src/repositories/auth-identity";
import { authIdentity } from "../../../src/schema/identity";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const identities = createAuthIdentityRepository();

const SUBJECT: ProviderSubject = { provider: "one", subject: "abc" };

const link = (identity: AuthIdentity) =>
  database.run((context) => identities.link(context, identity));
const userIdOf = (subject: ProviderSubject) =>
  database.run((context) => identities.userIdOf(context, subject));
const rows = () => database.write((session) => session.select().from(authIdentity));

const aUser = async (email?: string) => (await database.addUser(email)).id;

describe("linking a provider's subject to a user", () => {
  it("saves the link, and finds the user by it", async () => {
    const userId = await aUser();
    await expect(link({ ...SUBJECT, userId })).resolves.toBe(true);
    await expect(userIdOf(SUBJECT)).resolves.toBe(userId);
  });

  it("changes nothing when the link is saved already", async () => {
    const userId = await aUser();
    await link({ ...SUBJECT, userId });
    await expect(link({ ...SUBJECT, userId })).resolves.toBe(false);
    expect(await rows()).toHaveLength(1);
  });

  it("never moves a subject to another user", async () => {
    const first = await aUser("one@example.test");
    const second = await aUser("two@example.test");
    await link({ ...SUBJECT, userId: first });
    await expect(link({ ...SUBJECT, userId: second })).resolves.toBe(false);
    await expect(userIdOf(SUBJECT)).resolves.toBe(first);
  });

  it("keeps the same subject of two providers apart", async () => {
    const first = await aUser("one@example.test");
    const second = await aUser("two@example.test");
    await link({ ...SUBJECT, userId: first });
    await expect(link({ ...SUBJECT, provider: "two", userId: second })).resolves.toBe(true);
    await expect(userIdOf(SUBJECT)).resolves.toBe(first);
    await expect(userIdOf({ ...SUBJECT, provider: "two" })).resolves.toBe(second);
  });

  it.each([
    ["subject", { ...SUBJECT, subject: "other" }],
    ["provider", { ...SUBJECT, provider: "other" }],
  ])("finds nobody for a %s that is not linked", async (_what, unknown) => {
    await link({ ...SUBJECT, userId: await aUser() });
    await expect(userIdOf(unknown)).resolves.toBeUndefined();
  });

  it("is refused for a user who does not exist", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    await expect(link({ ...SUBJECT, userId })).rejects.toMatchObject({
      cause: { constraint: "auth_identity_user_id_user_id_fk" },
    });
  });
});
