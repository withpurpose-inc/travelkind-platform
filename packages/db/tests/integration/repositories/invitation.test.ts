// Invitations to be an Admin in PostgreSQL.
import { describe, expect, it } from "vitest";
import { createInvitationRepository } from "../../../src/repositories/invitation";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const invitations = createInvitationRepository();

const GUEST = "guest@example.test";
const EXPIRES = new Date("2030-01-01T00:00:00Z");
const NOW = new Date("2029-12-25T00:00:00Z");
const UNKNOWN = "00000000-0000-4000-8000-000000000001";

// Each by an Admin of its own.
let admins = 0;

async function invite(email = GUEST, expiresAt = EXPIRES) {
  admins += 1;
  const { id: invitedBy } = await database.addUser(`boss-${admins}@example.test`);
  const added = await database.run((context) =>
    invitations.add(context, { email, invitedBy, expiresAt }),
  );
  if (!added) throw new Error("not saved");
  return added;
}
const pending = (email = GUEST) =>
  database.run((context) => invitations.findPending(context, email));
const settle = (id: string, status: "accepted" | "withdrawn" | "expired" = "accepted") =>
  database.run((context) => invitations.settle(context, id, status, NOW));

describe("adding an invitation", () => {
  it("saves it pending, as the one who invited, for the time given", async () => {
    const added = await invite();
    expect(added).toMatchObject({ email: GUEST, status: "pending", expiresAt: EXPIRES });
    expect(added.settledAt).toBeUndefined();
    expect(added.invitedBy).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps the address in small letters", async () => {
    await expect(invite("Guest@Example.test")).resolves.toMatchObject({ email: GUEST });
  });

  it("answers with nothing while one is pending for the address, in any capitals", async () => {
    await invite();
    const { id: invitedBy } = await database.addUser("another@example.test");
    const again = await database.run((context) =>
      invitations.add(context, { email: "GUEST@example.test", invitedBy, expiresAt: EXPIRES }),
    );
    expect(again).toBeUndefined();
  });

  it("saves another once the first is settled", async () => {
    const first = await invite();
    await settle(first.id, "withdrawn");
    await expect(invite()).resolves.toMatchObject({ status: "pending" });
  });
});

describe("finding the pending invitation", () => {
  it("is by the address, however typed", async () => {
    const added = await invite();
    await expect(pending("GUEST@example.test")).resolves.toEqual(added);
  });

  it("gives nothing for another address, or one that was settled", async () => {
    const added = await invite();
    await expect(pending("other@example.test")).resolves.toBeUndefined();
    await settle(added.id);
    await expect(pending()).resolves.toBeUndefined();
  });

  it("gives one whose time has passed, which it is for the rules to refuse", async () => {
    await invite(GUEST, new Date("2020-01-01T00:00:00Z"));
    await expect(pending()).resolves.toMatchObject({ status: "pending" });
  });
});

describe("settling an invitation", () => {
  it.each(["accepted", "withdrawn", "expired"] as const)(
    "ends a pending one as %s",
    async (status) => {
      const added = await invite();
      await expect(settle(added.id, status)).resolves.toBe(true);
      const [listed] = await database.run((context) => invitations.list(context, 5));
      expect(listed).toMatchObject({ id: added.id, status, settledAt: NOW });
    },
  );

  it("does nothing the second time, and leaves how it ended", async () => {
    const added = await invite();
    await settle(added.id, "withdrawn");
    await expect(settle(added.id, "accepted")).resolves.toBe(false);
    const [listed] = await database.run((context) => invitations.list(context, 5));
    expect(listed.status).toBe("withdrawn");
  });

  it.each([UNKNOWN, "", "not an id", "1; DROP TABLE admin_invitation"])(
    "finds nothing to settle for %j",
    async (id) => {
      await invite();
      await expect(settle(id)).resolves.toBe(false);
      await expect(pending()).resolves.toBeDefined();
    },
  );
});

describe("listing invitations", () => {
  it("is newest first, and no more than asked for", async () => {
    await invite("one@example.test");
    await invite("two@example.test");
    await invite("three@example.test");
    const all = await database.run((context) => invitations.list(context, 10));
    expect(all.map(({ email }) => email)).toEqual([
      "three@example.test",
      "two@example.test",
      "one@example.test",
    ]);
    const two = await database.run((context) => invitations.list(context, 2));
    expect(two.map(({ email }) => email)).toEqual(["three@example.test", "two@example.test"]);
  });
});
