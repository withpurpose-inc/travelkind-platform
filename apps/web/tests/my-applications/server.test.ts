// What a Volunteer's answer does when it is sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { answerApplication } from "@/app/volunteer/applications/actions";
import { FORM_CONTROL } from "@/features/forms/state";
import { formWith } from "../form-data";

const services = vi.hoisted(() => ({
  app: { url: "https://travelkind.test" },
  applications: {
    commit: vi.fn(),
    respond: { decline: vi.fn(), withdraw: vi.fn() },
    apply: { discard: vi.fn() },
  },
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));

const { commit, respond, apply } = services.applications;
const actor = { userId: "volunteer" };
const SHOWN = { id: "a1", recordVersion: 3 };
const OTHERS = {
  host_member: "https://travelkind.test/host/applications/a1",
  admin: "https://travelkind.test/admin/applications/a1",
};
const send = (intent: string, fields: Record<string, string> = {}) =>
  answerApplication(
    "a1",
    {},
    formWith({ intent, feeSetting: "f1", [FORM_CONTROL.recordVersion]: "3", ...fields }),
  );
const EVERY = [commit, respond.decline, respond.withdraw, apply.discard];

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(actor);
  commit.mockResolvedValue({ outcome: "committed" });
  respond.decline.mockResolvedValue({ outcome: "responded" });
  respond.withdraw.mockResolvedValue({ outcome: "responded" });
  apply.discard.mockResolvedValue({ outcome: "discarded" });
});

describe("a Volunteer's answer", () => {
  it("asks nothing of core for one who is turned away", async () => {
    guard.requireRole.mockRejectedValue(new Error("turned away"));
    await expect(send("commit")).rejects.toThrow("turned away");
    expect(guard.requireRole).toHaveBeenCalledWith("volunteer", "/volunteer/applications/a1");
    expect(commit).not.toHaveBeenCalled();
  });

  it("commits to the fee shown, saying where each message leads", async () => {
    await expect(send("commit")).resolves.toEqual({});
    expect(commit).toHaveBeenCalledWith(actor, SHOWN, "f1", {
      ...OTHERS,
      volunteer: "https://travelkind.test/volunteer/applications/a1",
    });
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it.each(["decline", "withdraw"] as const)("tells the Host and Admin: %s", async (intent) => {
    await expect(send(intent)).resolves.toEqual({});
    expect(respond[intent]).toHaveBeenCalledWith(actor, SHOWN, OTHERS);
    expect(commit).not.toHaveBeenCalled();
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("goes back to the list once a draft is thrown away", async () => {
    await expect(send("discard")).rejects.toThrow("redirected to /volunteer/applications");
    expect(apply.discard).toHaveBeenCalledWith(actor, SHOWN);
  });

  it("does nothing when no button of the form sent it", async () => {
    await expect(send("select")).resolves.toEqual({});
    for (const use of EVERY) expect(use).not.toHaveBeenCalled();
  });

  it("treats a form that names no version as shown of none", async () => {
    await send("withdraw", { [FORM_CONTROL.recordVersion]: "" });
    expect(respond.withdraw.mock.lastCall![1]).toEqual({ id: "a1", recordVersion: 0 });
  });

  it.each(["stale", "locked", "fee_changed", "no_fee", "unavailable"])(
    "says why nothing was saved, over the page shown afresh: %s",
    async (outcome) => {
      commit.mockResolvedValue({ outcome });
      await expect(send("commit")).resolves.toEqual({ problem: outcome });
      expect(cache.refresh).toHaveBeenCalledOnce();
    },
  );

  it.each(["none", "denied"])("is no page where there is nothing to do: %s", async (outcome) => {
    respond.decline.mockResolvedValue({ outcome });
    await expect(send("decline")).rejects.toThrow("no such page");
  });
});
