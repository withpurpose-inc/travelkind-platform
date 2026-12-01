import { describe, expect, it, vi } from "vitest";
import { rolesOfAccount, transactionHandles, type Transaction } from "../../src";

const ACCOUNT = { provider: "a-provider", subject: "s1" };

function setUp(userId?: string) {
  const handles = transactionHandles<symbol>();
  const open = Symbol("open");
  const transaction: Transaction = { run: (work) => handles.use(open, work) };
  const userIdOf = vi.fn(async () => userId);
  const rolesOf = vi.fn(async () => ["host_member", "admin"] as const);
  const rolesFor = rolesOfAccount({ transaction, identities: { userIdOf }, users: { rolesOf } });
  return { rolesFor, userIdOf, rolesOf };
}

describe("the roles of a provider's account", () => {
  it("are those of the user it is linked to", async () => {
    const { rolesFor, userIdOf, rolesOf } = setUp("u1");
    await expect(rolesFor(ACCOUNT)).resolves.toEqual(["host_member", "admin"]);
    expect(userIdOf).toHaveBeenCalledWith(expect.anything(), ACCOUNT);
    expect(rolesOf).toHaveBeenCalledWith(expect.anything(), "u1");
  });

  it("are none while it is linked to nobody", async () => {
    const { rolesFor, rolesOf } = setUp();
    await expect(rolesFor(ACCOUNT)).resolves.toEqual([]);
    expect(rolesOf).not.toHaveBeenCalled();
  });
});
