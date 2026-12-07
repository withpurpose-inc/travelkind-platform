// Inviting someone to be an Admin.
import { describe, expect, it } from "vitest";
import { inviteAdmin, SYSTEM_ACTOR, type Actor } from "../../src";
import { NOW, type Memory } from "../account/memory";
import { admin, BOSS, GUEST, later, LINK, WEEK_MS, withAnAdmin } from "./support";

// `null` is nobody signed in: leaving the actor out would mean an Admin.
const invite = (memory: Memory, typed = GUEST, actor: Actor | null = admin()) =>
  inviteAdmin(memory)(actor ?? undefined, typed, LINK);

const nothingDone = (memory: Memory) => {
  expect(memory.invites.size).toBe(0);
  expect(memory.messages).toEqual([]);
  expect(memory.jobs.enqueue).not.toHaveBeenCalled();
  expect(memory.onMessageQueued).not.toHaveBeenCalled();
  expect(memory.events).toEqual([]);
};

describe("inviting an Admin", () => {
  it("saves a pending invitation for a week, and records it", async () => {
    const memory = withAnAdmin();
    const done = await invite(memory, ` Guest@Example.test `);
    expect(done).toMatchObject({ outcome: "invited", invitation: { id: "i1" } });
    expect([...memory.invites.values()]).toEqual([
      {
        id: "i1",
        email: GUEST,
        invitedBy: "u1",
        createdAt: NOW,
        expiresAt: later(WEEK_MS),
        status: "pending",
      },
    ]);
    expect(memory.events).toStrictEqual([
      {
        actorRole: "admin",
        actorUserId: "u1",
        action: "admin_invitation.created",
        entityType: "admin_invitation",
        entityId: "i1",
      },
    ]);
  });

  it("queues the email, with the link in its job alone, good until the invitation ends", async () => {
    const memory = withAnAdmin();
    await invite(memory);
    expect(memory.messages).toMatchObject([
      {
        eventType: "admin.invited",
        templateKey: "admin.invited",
        role: "admin",
        recipientEmail: GUEST,
        recipientUserId: undefined,
        purpose: "action",
        data: {},
      },
    ]);
    expect(memory.jobs.enqueue.mock.calls.map((call) => call.slice(1))).toEqual([
      [
        "email.auth",
        {
          notificationId: "n1",
          secret: { link: LINK },
          validUntil: later(WEEK_MS).toISOString(),
        },
      ],
    ]);
    expect(memory.onMessageQueued).toHaveBeenCalledOnce();
  });

  it("invites someone the app holds already, who keeps what they are", async () => {
    const memory = withAnAdmin();
    memory.saved.set("u2", { id: "u2", version: 1, createdAt: NOW, email: GUEST });
    memory.roles.set("u2", ["volunteer"]);
    await expect(invite(memory)).resolves.toMatchObject({ outcome: "invited" });
    expect(memory.messages[0]).toMatchObject({ recipientUserId: "u2" });
    expect(memory.roles.get("u2")).toEqual(["volunteer"]);
  });

  it("refuses someone who is an Admin already, and does nothing", async () => {
    const memory = withAnAdmin();
    await expect(invite(memory, BOSS.toUpperCase())).resolves.toEqual({ outcome: "already-admin" });
    nothingDone(memory);
  });

  it("refuses to invite twice while the first can be taken up", async () => {
    const memory = withAnAdmin();
    await invite(memory);
    memory.jobs.enqueue.mockClear();
    memory.onMessageQueued.mockClear();
    await expect(invite(memory)).resolves.toEqual({ outcome: "already-invited" });
    expect(memory.invites.size).toBe(1);
    expect(memory.jobs.enqueue).not.toHaveBeenCalled();
    expect(memory.onMessageQueued).not.toHaveBeenCalled();
  });

  it("closes an invitation that ran out of time, and makes a new one", async () => {
    const memory = withAnAdmin();
    await invite(memory);
    const afterAWeek = { ...memory, now: () => later(WEEK_MS) };
    await expect(invite(afterAWeek)).resolves.toMatchObject({
      outcome: "invited",
      invitation: { id: "i2", expiresAt: later(2 * WEEK_MS) },
    });
    expect([...memory.invites.values()].map(({ status }) => status)).toEqual([
      "expired",
      "pending",
    ]);
    expect(memory.events.map(({ action }) => action)).toEqual([
      "admin_invitation.created",
      "admin_invitation.expired",
      "admin_invitation.created",
    ]);
    expect(memory.events[1]).toMatchObject({ actorRole: SYSTEM_ACTOR, entityId: "i1" });
  });

  it("takes it as invited already when another invitation was saved at that moment", async () => {
    const memory = withAnAdmin();
    const raced = { ...memory, invitations: { ...memory.invitations, add: async () => undefined } };
    await expect(invite(raced)).resolves.toEqual({ outcome: "already-invited" });
    nothingDone(memory);
  });

  it.each(["", "guest", "guest@", "one@example.test, two@example.test", "gést@example.test"])(
    "refuses what is no address to send to: %j",
    async (typed) => {
      const memory = withAnAdmin();
      await expect(invite(memory, typed)).resolves.toEqual({ outcome: "invalid" });
      nothingDone(memory);
    },
  );

  it.each([
    ["nobody signed in", null],
    ["a Volunteer", { userId: "u9", roles: ["volunteer"], emailVerified: true } as const],
    ["a Host", { userId: "u9", roles: ["host_member"], emailVerified: true } as const],
    ["an Admin who has not shown their address is theirs", { ...admin(), emailVerified: false }],
  ])("refuses %s, and does nothing", async (_, actor) => {
    const memory = withAnAdmin();
    await expect(invite(memory, GUEST, actor)).resolves.toEqual({ outcome: "denied" });
    nothingDone(memory);
  });

  it("is not left half done when the email can't be queued", async () => {
    const memory = withAnAdmin();
    memory.jobs.enqueue.mockRejectedValueOnce(new Error("no queue"));
    await expect(invite(memory)).rejects.toThrow("no queue");
    expect(memory.onMessageQueued).not.toHaveBeenCalled();
  });
});
