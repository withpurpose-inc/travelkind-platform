// What a Host's decision form does when it is sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { decideOnCandidate } from "@/app/host/applications/actions";
import { FORM_CONTROL } from "@/features/forms/state";
import { formWith } from "../form-data";

const services = vi.hoisted(() => ({
  app: { url: "https://travelkind.test" },
  applications: { decide: { select: vi.fn(), notSelect: vi.fn() } },
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));

const { decide } = services.applications;
const actor = { userId: "host" };
const LINKS = {
  volunteer: "https://travelkind.test/volunteer/applications/a1",
  admin: "https://travelkind.test/admin/applications/a1",
};
const send = (fields: Record<string, string> = {}) =>
  decideOnCandidate(
    "a1",
    {},
    formWith({
      "tk.intent": "select",
      [FORM_CONTROL.recordVersion]: "3",
      message: "Made-up message.",
      ...fields,
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(actor);
  decide.select.mockResolvedValue({ outcome: "selected" });
  decide.notSelect.mockResolvedValue({ outcome: "not_selected" });
});

describe("a decision on a candidate", () => {
  it("asks nothing of core for one who is turned away", async () => {
    guard.requireRole.mockRejectedValue(new Error("turned away"));
    await expect(send()).rejects.toThrow("turned away");
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/applications/a1");
    expect(decide.select).not.toHaveBeenCalled();
  });

  it.each(["select", "notSelect"] as const)(
    "hands core the application as shown, the message and the links: %s",
    async (intent) => {
      await expect(send({ "tk.intent": intent })).resolves.toEqual({});
      expect(decide[intent]).toHaveBeenCalledWith(
        actor,
        { id: "a1", recordVersion: 3 },
        "Made-up message.",
        LINKS,
      );
      expect(decide[intent === "select" ? "notSelect" : "select"]).not.toHaveBeenCalled();
      expect(cache.refresh).toHaveBeenCalledOnce();
    },
  );

  it("decides nothing when no button of the form sent it", async () => {
    await expect(send({ "tk.intent": "commit" })).resolves.toEqual({ typed: "Made-up message." });
    expect(decide.select).not.toHaveBeenCalled();
    expect(decide.notSelect).not.toHaveBeenCalled();
  });

  it("treats a form that names no version as shown of none", async () => {
    await send({ [FORM_CONTROL.recordVersion]: "" });
    expect(decide.select.mock.lastCall![1]).toEqual({ id: "a1", recordVersion: 0 });
  });

  it("says what is wrong with the message, and keeps it", async () => {
    decide.notSelect.mockResolvedValue({
      outcome: "refused",
      findings: [{ key: "message", problem: "required" }],
    });
    await expect(send({ "tk.intent": "notSelect", message: "  " })).resolves.toEqual({
      problem: "required",
      typed: "  ",
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it.each([
    ["stale", 1],
    ["locked", 0],
    ["unavailable", 0],
  ])("says nothing was saved, keeping what was typed: %s", async (outcome, shownAfresh) => {
    decide.select.mockResolvedValue({ outcome });
    await expect(send()).resolves.toEqual({ stale: outcome, typed: "Made-up message." });
    expect(cache.refresh).toHaveBeenCalledTimes(shownAfresh);
  });

  it.each(["none", "denied"])(
    "is no page where there is nothing to decide: %s",
    async (outcome) => {
      decide.select.mockResolvedValue({ outcome });
      await expect(send()).rejects.toThrow("no such page");
    },
  );
});
