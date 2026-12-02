// Taking an invitation back.
import { describe, expect, it } from "vitest";
import { inviteAdmin, withdrawInvitation, type Actor } from "../../src";
import { NOW, type Memory } from "../account/memory";
import { admin, GUEST, LINK, WEEK_MS, later, withAnAdmin } from "./support";

const invited = async () => {
  const memory = withAnAdmin();
  await inviteAdmin(memory)(admin(), GUEST, LINK);
  memory.events.length = 0;
  return memory;
};
// `null` is nobody signed in: leaving the actor out would mean an Admin.
const withdraw = (memory: Memory, id = "i1", actor: Actor | null = admin()) =>
  withdrawInvitation(memory)(actor ?? undefined, id);

describe("withdrawing an invitation", () => {
  it("ends a pending one, and records who did", async () => {
    const memory = await invited();
    await expect(withdraw(memory)).resolves.toEqual({ outcome: "withdrawn" });
    expect(memory.invites.get("i1")).toMatchObject({ status: "withdrawn", settledAt: NOW });
    expect(memory.events).toStrictEqual([
      {
        actorRole: "admin",
        actorUserId: "u1",
        action: "admin_invitation.withdrawn",
        entityType: "admin_invitation",
        entityId: "i1",
      },
    ]);
  });

  it("ends one whose time has passed, which was never closed", async () => {
    const memory = await invited();
    const afterAWeek = { ...memory, now: () => later(WEEK_MS) };
    await expect(withdraw(afterAWeek)).resolves.toEqual({ outcome: "withdrawn" });
  });

  it.each(["i9", "", "not an id"])("finds nothing to take back for %j", async (id) => {
    const memory = await invited();
    await expect(withdraw(memory, id)).resolves.toEqual({ outcome: "not-pending" });
    expect(memory.invites.get("i1")?.status).toBe("pending");
    expect(memory.events).toEqual([]);
  });

  it("finds nothing to take back a second time", async () => {
    const memory = await invited();
    await withdraw(memory);
    memory.events.length = 0;
    await expect(withdraw(memory)).resolves.toEqual({ outcome: "not-pending" });
    expect(memory.events).toEqual([]);
  });

  it.each([
    ["nobody signed in", null],
    ["a Volunteer", { userId: "u9", roles: ["volunteer"], emailVerified: true } as const],
  ])("refuses %s, and takes nothing back", async (_, actor) => {
    const memory = await invited();
    await expect(withdraw(memory, "i1", actor)).resolves.toEqual({ outcome: "denied" });
    expect(memory.invites.get("i1")?.status).toBe("pending");
  });
});
