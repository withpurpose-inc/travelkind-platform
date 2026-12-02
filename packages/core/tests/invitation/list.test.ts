// The invitations an Admin sees.
import { describe, expect, it } from "vitest";
import { inviteAdmin, listInvitations, withdrawInvitation } from "../../src";
import { admin, later, LINK, WEEK_MS, withAnAdmin } from "./support";

describe("listing invitations", () => {
  it("lists them newest first, each as it stands", async () => {
    const memory = withAnAdmin();
    await inviteAdmin(memory)(admin(), "one@example.test", LINK);
    await inviteAdmin(memory)(admin(), "two@example.test", LINK);
    await withdrawInvitation(memory)(admin(), "i1");
    const answer = await listInvitations(memory)(admin());
    expect(answer).toMatchObject({
      outcome: "listed",
      invitations: [
        { id: "i2", email: "two@example.test", shownAs: "pending" },
        { id: "i1", email: "one@example.test", shownAs: "withdrawn" },
      ],
    });
  });

  it("tells a pending invitation whose time has passed as expired", async () => {
    const memory = withAnAdmin();
    await inviteAdmin(memory)(admin(), "one@example.test", LINK);
    const exactly = { ...memory, now: () => later(WEEK_MS) };
    const justBefore = { ...memory, now: () => later(WEEK_MS - 1) };
    await expect(listInvitations(exactly)(admin())).resolves.toMatchObject({
      invitations: [{ status: "pending", shownAs: "expired" }],
    });
    await expect(listInvitations(justBefore)(admin())).resolves.toMatchObject({
      invitations: [{ status: "pending", shownAs: "pending" }],
    });
  });

  it("asks for no more than a page of them", async () => {
    const memory = withAnAdmin();
    const asked = {
      ...memory,
      invitations: {
        ...memory.invitations,
        list: async (_: unknown, limit: number) =>
          limit === 50 ? [] : [...memory.invites.values()],
      },
    };
    await expect(listInvitations(asked)(admin())).resolves.toEqual({
      outcome: "listed",
      invitations: [],
    });
  });

  it.each([
    ["nobody signed in", undefined],
    ["a Host", { userId: "u9", roles: ["host_member"], emailVerified: true } as const],
  ])("shows %s none", async (_, actor) => {
    const memory = withAnAdmin();
    await inviteAdmin(memory)(admin(), "one@example.test", LINK);
    await expect(listInvitations(memory)(actor)).resolves.toEqual({ outcome: "denied" });
  });
});
