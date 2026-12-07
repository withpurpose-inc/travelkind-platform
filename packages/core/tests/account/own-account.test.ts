// What a person is told of their own account.
import { describe, expect, it } from "vitest";
import { entryToAccount, ownAccount, saveName, type Actor } from "../../src";
import { inMemory, NOW } from "./memory";

const actor = (userId: string): Actor => ({ userId, roles: [], emailVerified: true });
const people = () => inMemory({ email: "one@example.test" }, { email: "two@example.test" });

describe("a person's own account", () => {
  it("is the actor's: their address and when they joined", async () => {
    const ask = ownAccount(people());
    await expect(ask(actor("u2"))).resolves.toEqual({
      email: "two@example.test",
      joinedAt: NOW,
      version: 1,
    });
    await expect(ask(actor("u1"))).resolves.toMatchObject({ email: "one@example.test" });
  });

  it("fails for a user the app does not have, rather than answering", async () => {
    await expect(ownAccount(people())(actor("u9"))).rejects.toThrow("was not found");
  });
});

describe("entering the account page", () => {
  it.each([[[]], [["volunteer"]], [["admin", "host_member"]]] as const)(
    "is open to anyone signed in, with the roles %j",
    (roles) => {
      const signedIn = { userId: "u1", roles, emailVerified: true };
      expect(
        entryToAccount({ status: "signed-in", actor: signedIn, email: "one@example.test" }),
      ).toEqual({ to: "open", actor: signedIn });
    },
  );

  it("asks for a sign-in, or for the second step to be set up first", () => {
    expect(entryToAccount({ status: "signed-out", cookies: [] })).toEqual({ to: "sign-in" });
    expect(entryToAccount({ status: "second-step-setup", userId: "u1", named: false })).toEqual({
      to: "second-step",
    });
  });
});

describe("saving one's own name", () => {
  const held = () => inMemory({ email: "one@example.test", roles: ["volunteer", "host_member"] });
  const me: Actor = { userId: "u1", roles: ["volunteer", "host_member"], emailVerified: true };

  it("keeps it, moves the account on and records who, without the name", async () => {
    const memory = held();
    await expect(saveName(memory)(me, " Ada  Obi ", 1)).resolves.toEqual({ outcome: "saved" });
    await expect(ownAccount(memory)(me)).resolves.toMatchObject({ name: "Ada Obi", version: 2 });
    expect(memory.events).toStrictEqual([
      {
        actorRole: "host_member",
        actorUserId: "u1",
        action: "user.name_changed",
        entityType: "user",
        entityId: "u1",
      },
    ]);
  });

  it("removes it when left blank", async () => {
    const memory = held();
    await saveName(memory)(me, "Ada", 1);
    await expect(saveName(memory)(me, "  ", 2)).resolves.toEqual({ outcome: "saved" });
    expect(memory.saved.get("u1")?.name).toBeUndefined();
    expect(memory.events).toHaveLength(2);
  });

  it("changes nothing when it is what is there, even from an old copy", async () => {
    const memory = held();
    await saveName(memory)(me, "Ada", 1);
    await expect(saveName(memory)(me, "Ada", 1)).resolves.toEqual({ outcome: "saved" });
    expect(memory.saved.get("u1")?.version).toBe(2);
    expect(memory.events).toHaveLength(1);
  });

  it("refuses a change made from an old copy", async () => {
    const memory = held();
    await saveName(memory)(me, "Ada", 1);
    await expect(saveName(memory)(me, "Other", 1)).resolves.toEqual({ outcome: "stale" });
    expect(memory.saved.get("u1")?.name).toBe("Ada");
    expect(memory.events).toHaveLength(1);
  });

  it("is stale too when another change lands while saving", async () => {
    const memory = held();
    const { setName } = memory.users;
    memory.users.setName = async (context, read, name) => {
      await setName(context, read, "Elsewhere");
      await setName(context, read, name);
    };
    await expect(saveName(memory)(me, "Ada", 1)).resolves.toEqual({ outcome: "stale" });
  });

  it("passes any other failure on", async () => {
    const memory = held();
    memory.users.setName = async () => {
      throw new Error("the database is away");
    };
    await expect(saveName(memory)(me, "Ada", 1)).rejects.toThrow("the database is away");
  });

  it("refuses what can't be a name, and someone with no role", async () => {
    const memory = held();
    await expect(saveName(memory)(me, "a\u0000", 1)).resolves.toEqual({ outcome: "invalid" });
    await expect(saveName(memory)({ ...me, roles: [] }, "Ada", 1)).resolves.toEqual({
      outcome: "denied",
    });
    expect(memory.saved.get("u1")?.name).toBeUndefined();
    expect(memory.events).toEqual([]);
  });
});
