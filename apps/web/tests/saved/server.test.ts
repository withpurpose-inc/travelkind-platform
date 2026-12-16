// What the saved placements forms do, and how the one asking stands to a list.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeSavedPlacement, savePlacement } from "@/features/saved/actions";
import { savingFor } from "@/server/saving";

const services = vi.hoisted(() => ({
  placements: { bookmarks: { save: vi.fn(), remove: vi.fn(), savedAmong: vi.fn() } },
}));
const visitor = vi.hoisted(() => vi.fn());
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("@/server/visitor", () => ({ currentVisitor: visitor }));

const actor = { userId: "volunteer" };
const form = (slug = "records-7") => {
  const data = new FormData();
  data.set("slug", slug);
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(actor);
});

describe.each([
  ["saving", savePlacement, "save"],
  ["removing", removeSavedPlacement, "remove"],
] as const)("%s a placement", (_, action, use) => {
  it("asks core for the one asking, then shows the page afresh", async () => {
    await action(form());
    expect(guard.requireRole).toHaveBeenCalledWith("volunteer", "/placements/records-7");
    expect(services.placements.bookmarks[use]).toHaveBeenCalledWith(actor, "records-7");
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("asks nothing for one who is turned away", async () => {
    guard.requireRole.mockRejectedValue(new Error("redirected"));
    await expect(action(form())).rejects.toThrow("redirected");
    expect(services.placements.bookmarks[use]).not.toHaveBeenCalled();
  });
});

describe("how the one asking stands to a list", () => {
  it("is a visitor where signed out, with nothing asked of the list", async () => {
    visitor.mockResolvedValue({ status: "signed-out" });
    await expect(savingFor(["a-1"])).resolves.toEqual({ as: "visitor" });
    expect(services.placements.bookmarks.savedAmong).not.toHaveBeenCalled();
  });

  it("is a Volunteer with those of the list they saved", async () => {
    guard.actorWith.mockResolvedValue(actor);
    visitor.mockResolvedValue({ status: "signed-in" });
    services.placements.bookmarks.savedAmong.mockResolvedValue(["a-1"]);
    await expect(savingFor(["a-1", "b-2"])).resolves.toEqual({
      as: "volunteer",
      saved: new Set(["a-1"]),
    });
  });

  it("is nothing for someone signed in who is no Volunteer", async () => {
    visitor.mockResolvedValue({ status: "signed-in" });
    await expect(savingFor(["a-1"])).resolves.toBeUndefined();
    expect(guard.actorWith).toHaveBeenCalledWith("volunteer");
    expect(services.placements.bookmarks.savedAmong).not.toHaveBeenCalled();
  });
});
