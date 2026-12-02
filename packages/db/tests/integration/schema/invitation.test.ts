// What the database itself guarantees about invitations to be an Admin.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminInvitation } from "../../../src/schema/invitation";
import type { Session } from "../../../src/transaction";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();
const EXPIRES = new Date("2030-01-01T00:00:00Z");

type Values = Partial<typeof adminInvitation.$inferInsert>;

// An invitation by an Admin who is saved first, apart from what is tried.
async function inviter() {
  const { id: invitedBy } = await database.addUser("boss@example.test");
  return (session: Session, values: Values = {}) =>
    session
      .insert(adminInvitation)
      .values({ email: "guest@example.test", invitedBy, expiresAt: EXPIRES, ...values })
      .returning();
}

describe("admin_invitation", () => {
  it("is made pending, with an ID and a time, and not yet settled", async () => {
    const invite = await inviter();
    const [made] = await database.write((session) => invite(session));
    expect(made).toMatchObject({ status: "pending", settledAt: null, expiresAt: EXPIRES });
    expect(made.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(made.createdAt).toBeInstanceOf(Date);
  });

  it("is refused a status that is not one of the four", async () => {
    const invite = await inviter();
    // Settled, so that the one thing wrong is the status.
    const values = { status: "lost" as "pending", settledAt: new Date() };
    await expect(database.refusal((session) => invite(session, values))).resolves.toBe(
      "admin_invitation_status_known",
    );
  });

  it.each(["Guest@example.test", " guest@example.test", "guést@example.test", ""])(
    "is refused the address %j, which is no spelling the app keeps",
    async (email) => {
      const invite = await inviter();
      await expect(database.refusal((session) => invite(session, { email }))).resolves.toBe(
        "admin_invitation_email_normalised",
      );
    },
  );

  it.each([
    ["pending, but settled", { status: "pending" as const, settledAt: new Date() }],
    ["accepted, but not settled", { status: "accepted" as const }],
    ["withdrawn, but not settled", { status: "withdrawn" as const }],
    ["expired, but not settled", { status: "expired" as const }],
  ])("is refused when it is %s", async (_, values) => {
    const invite = await inviter();
    await expect(database.refusal((session) => invite(session, values))).resolves.toBe(
      "admin_invitation_settled_when_not_pending",
    );
  });

  it("is made again for an address only once the first is settled", async () => {
    const invite = await inviter();
    const [first] = await database.write((session) => invite(session));
    await expect(database.refusal((session) => invite(session))).resolves.toBe(
      "admin_invitation_one_pending",
    );
    await expect(
      database.refusal((session) => invite(session, { email: "x@example.test" })),
    ).resolves.toBe("accepted");
    await database.write((session) =>
      session
        .update(adminInvitation)
        .set({ status: "expired", settledAt: new Date() })
        .where(eq(adminInvitation.id, first.id)),
    );
    await expect(database.refusal((session) => invite(session))).resolves.toBe("accepted");
  });
});
