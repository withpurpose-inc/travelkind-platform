// What Admin's support note does when it is sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addSupportNote } from "@/app/admin/applications/actions";
import { formWith } from "../form-data";

const add = vi.hoisted(() => vi.fn());
vi.mock("@/server/services", () => ({
  getServices: () => ({ applications: { notes: { add } } }),
}));

const actor = { userId: "admin" };
const send = (note = "Made-up note.") => addSupportNote("a1", {}, formWith({ note }));

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(actor);
  add.mockResolvedValue({ outcome: "added" });
});

describe("a support note", () => {
  it("asks nothing of core for one who is turned away", async () => {
    guard.requireRole.mockRejectedValue(new Error("turned away"));
    await expect(send()).rejects.toThrow("turned away");
    expect(guard.requireRole).toHaveBeenCalledWith("admin", "/admin/applications/a1");
    expect(add).not.toHaveBeenCalled();
  });

  it("is added as typed, and the page shown afresh", async () => {
    await expect(send()).resolves.toEqual({ saved: true });
    expect(add).toHaveBeenCalledWith(actor, "a1", "Made-up note.");
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("is refused with what is wrong, keeping what was typed", async () => {
    add.mockResolvedValue({ outcome: "refused", findings: [{ key: "note", problem: "required" }] });
    await expect(send("  ")).resolves.toEqual({ problem: "required", typed: "  " });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it.each(["none", "denied"])(
    "is no page where there is nothing to note on: %s",
    async (outcome) => {
      add.mockResolvedValue({ outcome });
      await expect(send()).rejects.toThrow("no such page");
    },
  );
});
