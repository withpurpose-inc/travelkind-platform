// What sending a person's own name does.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitName } from "@/server/own-account-forms";

const saveName = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const guard = vi.hoisted(() => vi.fn());
vi.mock("@/server/services", () => ({ getServices: () => ({ account: { saveName } }) }));
vi.mock("@/server/guard", () => ({ requireSignedIn: guard }));
vi.mock("next/cache", () => ({ refresh }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("no such page");
  },
}));

const ACTOR = { userId: "one", roles: ["volunteer"], emailVerified: true };

const sent = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return submitName(form);
};

beforeEach(() => {
  vi.resetAllMocks();
  guard.mockResolvedValue(ACTOR);
});

describe("sending a name", () => {
  it("saves it for whoever is signed in, and draws the page again", async () => {
    saveName.mockResolvedValue({ outcome: "saved" });
    await expect(sent({ name: " Ada ", version: "3" })).resolves.toEqual({ saved: true });
    expect(guard).toHaveBeenCalledWith("/account");
    expect(saveName).toHaveBeenCalledExactlyOnceWith(ACTOR, " Ada ", 3);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("keeps what was typed when it can't be used", async () => {
    saveName.mockResolvedValue({ outcome: "invalid" });
    await expect(sent({ name: "x", version: "1" })).resolves.toEqual({
      error: "name",
      typed: "x",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("draws what is saved now when the account moved on", async () => {
    saveName.mockResolvedValue({ outcome: "stale" });
    await expect(sent({ name: "Ada" })).resolves.toEqual({ error: "stale", typed: "Ada" });
    expect(saveName).toHaveBeenCalledWith(ACTOR, "Ada", 0);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("is no page to someone who may not", async () => {
    saveName.mockResolvedValue({ outcome: "denied" });
    await expect(sent({ name: "Ada", version: "1" })).rejects.toThrow("no such page");
  });

  it("saves nothing for someone not signed in", async () => {
    guard.mockRejectedValue(new Error("redirected"));
    await expect(sent({ name: "Ada", version: "1" })).rejects.toThrow("redirected");
    expect(saveName).not.toHaveBeenCalled();
  });
});
