// The first Admin, made by whoever runs the deployment.
import { describe, expect, it } from "vitest";
import { makeFirstAdmin, SYSTEM_ACTOR } from "../../src";
import { inMemory } from "../account/memory";

const EMAIL = "first@example.test";

describe("making the first Admin", () => {
  it("saves the person and gives them the role, and records it", async () => {
    const memory = inMemory();
    await expect(makeFirstAdmin(memory)(" First@Example.test ")).resolves.toEqual({
      outcome: "made",
      isNew: true,
    });
    const [saved] = memory.saved.values();
    expect(saved.email).toBe(EMAIL);
    expect(memory.roles.get(saved.id)).toEqual(["admin"]);
    expect(memory.events).toEqual([
      {
        actorRole: SYSTEM_ACTOR,
        action: "user.first_admin_made",
        entityType: "user",
        entityId: saved.id,
        after: { role: "admin" },
      },
    ]);
  });

  it("gives the role to someone the app holds already, keeping the roles they have", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["volunteer"] });
    await expect(makeFirstAdmin(memory)(EMAIL)).resolves.toEqual({ outcome: "made", isNew: false });
    expect(memory.saved.size).toBe(1);
    expect(memory.roles.get("u1")).toEqual(["volunteer", "admin"]);
  });

  it("is refused, and changes nothing, once anyone is an Admin", async () => {
    const memory = inMemory({ email: "boss@example.test", roles: ["admin"] });
    await expect(makeFirstAdmin(memory)(EMAIL)).resolves.toEqual({ outcome: "exists" });
    expect(memory.saved.size).toBe(1);
    expect(memory.events).toEqual([]);
  });

  it.each(["", "not an address", "two@example.test, three@example.test", "kate@exämple.test"])(
    "is refused, and changes nothing, for %j",
    async (typed) => {
      const memory = inMemory();
      await expect(makeFirstAdmin(memory)(typed)).resolves.toEqual({ outcome: "invalid" });
      expect(memory.saved.size).toBe(0);
      expect(memory.events).toEqual([]);
    },
  );

  it("asks to be run again when the person was saved by someone else just now", async () => {
    const memory = inMemory();
    const raced = { ...memory, users: { ...memory.users, add: async () => undefined } };
    await expect(makeFirstAdmin(raced)(EMAIL)).rejects.toThrow("run it again");
    expect(memory.events).toEqual([]);
  });

  it("fails, rather than going on, when the record of it can't be saved", async () => {
    const memory = inMemory();
    const failing = { ...memory, audit: { record: async () => Promise.reject(new Error("full")) } };
    await expect(makeFirstAdmin(failing)(EMAIL)).rejects.toThrow("full");
  });
});
