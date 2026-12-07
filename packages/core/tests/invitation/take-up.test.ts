// Taking an invitation up by signing in.
import { describe, expect, it } from "vitest";
import { hasOpenInvitation, inviteAdmin, SYSTEM_ACTOR, takeUpInvitation } from "../../src";
import { NOW, type Memory } from "../account/memory";
import { admin, GUEST, later, LINK, WEEK_MS, withAnAdmin } from "./support";

const GUEST_USER = { id: "u2", version: 1, createdAt: NOW, email: GUEST };

async function invited() {
  const memory = withAnAdmin();
  await inviteAdmin(memory)(admin(), GUEST, LINK);
  memory.saved.set("u2", GUEST_USER);
  memory.events.length = 0;
  return memory;
}

const open = (memory: Memory, email = GUEST, at = NOW) =>
  memory.transaction.run((context) => hasOpenInvitation(memory, context, email, at));
const takeUp = (memory: Memory, at = NOW) =>
  memory.transaction.run((context) => takeUpInvitation(memory, context, GUEST_USER, at));

describe("an invitation that can be taken up", () => {
  it("is one that is pending and has time left", async () => {
    const memory = await invited();
    await expect(open(memory)).resolves.toBe(true);
    await expect(open(memory, GUEST, later(WEEK_MS - 1))).resolves.toBe(true);
  });

  it.each([
    ["at its time", later(WEEK_MS), GUEST],
    ["for another address", NOW, "other@example.test"],
  ])("is none %s", async (_, at, email) => {
    await expect(open(await invited(), email, at)).resolves.toBe(false);
  });

  it("is none once it was settled", async () => {
    const memory = await invited();
    memory.invites.set("i1", { ...memory.invites.get("i1")!, status: "withdrawn" });
    await expect(open(memory)).resolves.toBe(false);
  });
});

describe("taking an invitation up", () => {
  it("gives the Admin role and ends the invitation, recorded as theirs", async () => {
    const memory = await invited();
    await expect(takeUp(memory)).resolves.toBe(true);
    expect(memory.roles.get("u2")).toEqual(["admin"]);
    expect(memory.invites.get("i1")).toMatchObject({ status: "accepted", settledAt: NOW });
    expect(memory.events).toStrictEqual([
      {
        actorRole: "admin",
        actorUserId: "u2",
        action: "admin_invitation.accepted",
        entityType: "admin_invitation",
        entityId: "i1",
      },
    ]);
  });

  it("adds the role to the ones they hold", async () => {
    const memory = await invited();
    memory.roles.set("u2", ["volunteer"]);
    await takeUp(memory);
    expect(memory.roles.get("u2")).toEqual(["volunteer", "admin"]);
  });

  it("gives nothing for no invitation", async () => {
    const memory = withAnAdmin();
    memory.saved.set("u2", GUEST_USER);
    await expect(takeUp(memory)).resolves.toBe(false);
    expect(memory.roles.get("u2")).toBeUndefined();
    expect(memory.events).toEqual([]);
  });

  it("gives nothing once the time has passed, and closes the invitation as run out", async () => {
    const memory = await invited();
    await expect(takeUp(memory, later(WEEK_MS))).resolves.toBe(false);
    expect(memory.roles.get("u2")).toBeUndefined();
    expect(memory.invites.get("i1")).toMatchObject({ status: "expired" });
    expect(memory.events).toStrictEqual([
      {
        actorRole: SYSTEM_ACTOR,
        action: "admin_invitation.expired",
        entityType: "admin_invitation",
        entityId: "i1",
      },
    ]);
  });

  it("gives the role once only", async () => {
    const memory = await invited();
    await takeUp(memory);
    await expect(takeUp(memory)).resolves.toBe(false);
  });
});
