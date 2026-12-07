// What a person is told of their own account.
import { describe, expect, it } from "vitest";
import { entryToAccount, ownAccount, type Actor } from "../../src";
import { inMemory, NOW } from "./memory";

const actor = (userId: string): Actor => ({ userId, roles: [], emailVerified: true });
const people = () => inMemory({ email: "one@example.test" }, { email: "two@example.test" });

describe("a person's own account", () => {
  it("is the actor's: their address and when they joined", async () => {
    const ask = ownAccount(people());
    await expect(ask(actor("u2"))).resolves.toEqual({ email: "two@example.test", joinedAt: NOW });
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
    expect(entryToAccount({ status: "second-step-setup", userId: "u1" })).toEqual({
      to: "second-step",
    });
  });
});
