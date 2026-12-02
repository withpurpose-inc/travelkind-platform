// What the forms on the Admin users page do when they are sent.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitInvitation, submitWithdrawal } from "@/server/admin-users-forms";

const invitations = vi.hoisted(() => ({ invite: vi.fn(), withdraw: vi.fn() }));
const guard = vi.hoisted(() => ({ requireRole: vi.fn() }));
const cache = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock("@/server/guard", () => guard);
vi.mock("next/cache", () => cache);
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("no such page");
  },
}));
vi.mock("@/server/services", () => ({
  getServices: () => ({ app: { url: "https://app.example.test/" }, invitations }),
}));

const ACTOR = { userId: "u1", roles: ["admin"], emailVerified: true };
const LINK = "https://app.example.test/accept-invite";
const form = (fields: Record<string, string>) => {
  const sent = new FormData();
  for (const [name, value] of Object.entries(fields)) sent.set(name, value);
  return sent;
};

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(ACTOR);
});

describe("the form that invites an Admin", () => {
  it("asks as the one signed in, with the link the email carries, and says whom it was sent to", async () => {
    invitations.invite.mockResolvedValue({
      outcome: "invited",
      invitation: { email: "guest@example.test" },
    });
    await expect(submitInvitation(form({ email: " Guest@Example.test " }))).resolves.toEqual({
      invited: "guest@example.test",
    });
    expect(guard.requireRole).toHaveBeenCalledWith("admin", "/admin/users");
    expect(invitations.invite).toHaveBeenCalledWith(ACTOR, " Guest@Example.test ", LINK);
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it.each([
    ["invalid", "email"],
    ["already-admin", "admin"],
    ["already-invited", "invited"],
  ])("says why not when %s, with what was typed, and shows nothing new", async (outcome, error) => {
    invitations.invite.mockResolvedValue({ outcome });
    await expect(submitInvitation(form({ email: "x@example.test" }))).resolves.toEqual({
      error,
      email: "x@example.test",
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("is no page to someone who may not invite, whatever the guard let by", async () => {
    invitations.invite.mockResolvedValue({ outcome: "denied" });
    await expect(submitInvitation(form({ email: "x@example.test" }))).rejects.toThrow(
      "no such page",
    );
  });

  it("asks nothing of core for someone the guard sends away", async () => {
    guard.requireRole.mockRejectedValue(new Error("no such page"));
    await expect(submitInvitation(form({ email: "x@example.test" }))).rejects.toThrow();
    expect(invitations.invite).not.toHaveBeenCalled();
  });

  it("reads a form without an address as empty", async () => {
    invitations.invite.mockResolvedValue({ outcome: "invalid" });
    const nothing = undefined as unknown as FormData;
    await submitInvitation(nothing);
    expect(invitations.invite).toHaveBeenCalledWith(ACTOR, "", LINK);
  });
});

describe("the form that takes an invitation back", () => {
  it("asks as the one signed in, and shows the list afresh", async () => {
    invitations.withdraw.mockResolvedValue({ outcome: "withdrawn" });
    await submitWithdrawal(form({ id: "abc" }));
    expect(invitations.withdraw).toHaveBeenCalledWith(ACTOR, "abc");
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("shows the list afresh when there was nothing to take back", async () => {
    invitations.withdraw.mockResolvedValue({ outcome: "not-pending" });
    await submitWithdrawal(form({ id: "abc" }));
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("asks nothing of core for someone the guard sends away", async () => {
    guard.requireRole.mockRejectedValue(new Error("no such page"));
    await expect(submitWithdrawal(form({ id: "abc" }))).rejects.toThrow();
    expect(invitations.withdraw).not.toHaveBeenCalled();
  });
});
