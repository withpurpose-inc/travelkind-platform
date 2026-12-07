// Signing in as someone an Admin invited (docs/02, ADR-03).
import { describe, expect, it } from "vitest";
import { askForCode, confirmCode, inviteAdmin, SIGN_IN_CODE } from "../../src";
import { admin, later, LINK, WEEK_MS, withAnAdmin } from "../invitation/support";
import { CLIENT, CODE, DROPPED, NEW_SESSION, NOW, type Memory } from "./memory";

const GUEST = "guest@example.test";
const SIGNED_IN = { outcome: "signed-in", cookies: [DROPPED, NEW_SESSION] };

async function invited() {
  const memory = withAnAdmin();
  await inviteAdmin(memory)(admin(), GUEST, LINK);
  memory.jobs.enqueue.mockClear();
  memory.messages.length = 0;
  memory.events.length = 0;
  memory.auth.addAccount.mockClear();
  return memory;
}

const asked = (memory: Memory, typed = GUEST) => askForCode(memory)(typed, CLIENT);
const entered = (memory: Memory, email = GUEST) =>
  confirmCode(memory)({ email, code: CODE }, { session: "old" }, CLIENT);

describe("asking for a code as someone invited", () => {
  it("sends one, as an Admin's, though the app holds nobody at the address", async () => {
    const memory = await invited();
    await expect(asked(memory)).resolves.toEqual({ outcome: "sent" });
    expect(memory.auth.addAccount).toHaveBeenCalledWith(GUEST);
    expect(memory.messages).toMatchObject([
      { role: "admin", recipientEmail: GUEST, recipientUserId: undefined },
    ]);
    const validUntil = new Date(NOW.getTime() + SIGN_IN_CODE.validSeconds * 1000).toISOString();
    expect(memory.jobs.enqueue.mock.calls.map((call) => call.slice(1))).toEqual([
      ["email.auth", { notificationId: "n1", secret: { code: CODE }, validUntil }],
    ]);
  });

  it("sends one to someone invited who holds a role already, in that role", async () => {
    const memory = withAnAdmin();
    memory.saved.set("u2", { id: "u2", version: 1, createdAt: NOW, email: GUEST });
    memory.roles.set("u2", ["volunteer"]);
    await inviteAdmin(memory)(admin(), GUEST, LINK);
    memory.messages.length = 0;
    await asked(memory);
    expect(memory.messages).toMatchObject([{ role: "volunteer", recipientUserId: "u2" }]);
  });

  it.each([
    ["once its time has passed", (memory: Memory) => ({ ...memory, now: () => later(WEEK_MS) })],
    [
      "once it was taken back",
      (memory: Memory) => {
        memory.invites.set("i1", { ...memory.invites.get("i1")!, status: "withdrawn" });
        return memory;
      },
    ],
  ])("sends nothing %s, and answers as it always does", async (_, change) => {
    const memory = change(await invited());
    await expect(asked(memory)).resolves.toEqual({ outcome: "sent" });
    expect(memory.auth.addAccount).not.toHaveBeenCalled();
    expect(memory.messages).toEqual([]);
    expect(memory.jobs.enqueue).not.toHaveBeenCalled();
  });

  it("sends nothing to another address", async () => {
    const memory = await invited();
    await asked(memory, "other@example.test");
    expect(memory.messages).toEqual([]);
  });
});

describe("a right code from someone invited", () => {
  it("makes the person, verified, an Admin, and ends the invitation", async () => {
    const memory = await invited();
    await expect(entered(memory)).resolves.toEqual(SIGNED_IN);
    const [, guest] = [...memory.saved.values()];
    expect(guest).toMatchObject({ email: GUEST, emailVerifiedAt: NOW });
    expect(memory.roles.get(guest.id)).toEqual(["admin"]);
    expect(memory.invites.get("i1")).toMatchObject({ status: "accepted" });
    expect(memory.events.map(({ action }) => action)).toEqual([
      "user.created",
      "admin_invitation.accepted",
    ]);
    expect(memory.events[0]).toMatchObject({ actorRole: "admin", actorUserId: guest.id });
  });

  it("adds the role to someone the app holds, who keeps theirs", async () => {
    const memory = withAnAdmin();
    memory.saved.set("u2", {
      id: "u2",
      version: 1,
      createdAt: NOW,
      email: GUEST,
      emailVerifiedAt: NOW,
    });
    memory.roles.set("u2", ["volunteer"]);
    memory.links.set("subject-2", "u2");
    memory.accounts.set(GUEST, "subject-2");
    await inviteAdmin(memory)(admin(), GUEST, LINK);
    await expect(entered(memory)).resolves.toEqual(SIGNED_IN);
    expect(memory.roles.get("u2")).toEqual(["volunteer", "admin"]);
  });

  it("is refused, and makes nobody, once the invitation's time has passed", async () => {
    const memory = await invited();
    const afterAWeek = { ...memory, now: () => later(WEEK_MS) };
    await expect(entered(afterAWeek)).resolves.toEqual({ outcome: "refused" });
    expect(memory.saved.size).toBe(1);
    expect(memory.auth.signIn).not.toHaveBeenCalled();
  });

  it("is refused for an invitation taken back", async () => {
    const memory = await invited();
    memory.invites.set("i1", { ...memory.invites.get("i1")!, status: "withdrawn" });
    await expect(entered(memory)).resolves.toEqual({ outcome: "refused" });
    expect(memory.saved.size).toBe(1);
  });

  it("is refused for an address nobody invited", async () => {
    const memory = await invited();
    await expect(entered(memory, "other@example.test")).resolves.toEqual({ outcome: "refused" });
    expect(memory.saved.size).toBe(1);
  });

  it("gives the invitation to the one who proved the address, once", async () => {
    const memory = await invited();
    await entered(memory);
    memory.events.length = 0;
    await expect(entered(memory)).resolves.toEqual(SIGNED_IN);
    expect(memory.events).toEqual([]);
    expect(memory.roles.get("u2")).toEqual(["admin"]);
  });
});
