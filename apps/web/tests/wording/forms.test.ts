// What the wording form does when it is sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitWording } from "@/server/wording-forms";
import { formWith } from "../form-data";

const wording = vi.hoisted(() => ({ change: vi.fn(), reset: vi.fn() }));
vi.mock("@/server/services", () => ({ getServices: () => ({ wording }) }));

const ADMIN = { userId: "a1", roles: ["admin"], emailVerified: true };
const TARGET = { formKey: "organisation_details", target: "field", targetKey: "website" };
const PAGE = "/admin/settings/content/organisation";
const sent = (more: Record<string, string> = {}) =>
  formWith({
    "tk.target": "field",
    "tk.key": "website",
    "tk.version": "3",
    "tk.intent": "save",
    label: "Site",
    prompt: "Where is it?",
    guidance: "Help",
    ...more,
  });

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(ADMIN);
});

describe("saving wording", () => {
  it("asks as the Admin signed in, with what was typed and what it was based on", async () => {
    wording.change.mockResolvedValue({ outcome: "changed" });
    await expect(submitWording("organisation_details", PAGE, sent())).resolves.toEqual({
      done: "saved",
    });
    expect(guard.requireRole).toHaveBeenCalledWith("admin", PAGE);
    expect(wording.change).toHaveBeenCalledWith(ADMIN, {
      target: TARGET,
      version: 3,
      typed: { label: "Site", prompt: "Where is it?", guidance: "Help" },
    });
    expect(wording.reset).not.toHaveBeenCalled();
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("says that nothing changed, and shows nothing afresh", async () => {
    wording.change.mockResolvedValue({ outcome: "unchanged" });
    await expect(submitWording("organisation_details", PAGE, sent())).resolves.toEqual({
      done: "unchanged",
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("reads a piece that was not sent as empty", async () => {
    wording.change.mockResolvedValue({ outcome: "changed" });
    await submitWording(
      "organisation_details",
      PAGE,
      formWith({ "tk.target": "field", "tk.key": "website", "tk.version": "0", label: "x" }),
    );
    expect(wording.change.mock.calls[0][1].typed).toEqual({ label: "x", prompt: "", guidance: "" });
  });

  it.each([
    [
      { outcome: "invalid", part: "label", problem: "required" },
      { error: "required", part: "label" },
    ],
    [
      { outcome: "invalid", part: "guidance", problem: "too_long" },
      { error: "too_long", part: "guidance" },
    ],
    [{ outcome: "none" }, { error: "gone" }],
  ])(
    "says what is wrong, with what was typed, and shows nothing afresh: %j",
    async (result, shown) => {
      wording.change.mockResolvedValue(result);
      await expect(submitWording("organisation_details", PAGE, sent())).resolves.toEqual({
        ...shown,
        typed: { label: "Site", prompt: "Where is it?", guidance: "Help" },
      });
      expect(cache.refresh).not.toHaveBeenCalled();
    },
  );

  it("shows the wording afresh, and says it changed meanwhile, keeping what was typed", async () => {
    wording.change.mockResolvedValue({ outcome: "stale" });
    await expect(submitWording("organisation_details", PAGE, sent())).resolves.toEqual({
      error: "stale",
      typed: { label: "Site", prompt: "Where is it?", guidance: "Help" },
    });
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("is no page to someone who may not, whatever the guard let by", async () => {
    wording.change.mockResolvedValue({ outcome: "denied" });
    await expect(submitWording("organisation_details", PAGE, sent())).rejects.toThrow(
      "no such page",
    );
  });

  it.each([
    ["no number", ""],
    ["a word", "x"],
    ["a fraction", "1.5"],
    ["less than none", "-1"],
  ])(
    "is refused as stale when it names %s as its version, and asks nothing",
    async (_, version) => {
      await expect(
        submitWording("organisation_details", PAGE, sent({ "tk.version": version })),
      ).resolves.toMatchObject({ error: "stale" });
      expect(wording.change).not.toHaveBeenCalled();
    },
  );

  it.each(["page", "", "FIELD"])("is refused for what it names as a kind: %j", async (kind) => {
    await expect(
      submitWording("organisation_details", PAGE, sent({ "tk.target": kind })),
    ).resolves.toMatchObject({ error: "gone" });
    expect(wording.change).not.toHaveBeenCalled();
  });
});

describe("resetting wording", () => {
  const resetting = () => sent({ "tk.intent": "reset" });

  it("asks to reset, and not to save what is typed", async () => {
    wording.reset.mockResolvedValue({ outcome: "changed" });
    await expect(submitWording("organisation_details", PAGE, resetting())).resolves.toEqual({
      done: "reset",
    });
    expect(wording.reset).toHaveBeenCalledWith(ADMIN, { target: TARGET, version: 3 });
    expect(wording.change).not.toHaveBeenCalled();
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it.each([
    [{ outcome: "unchanged" }, { done: "unchanged" }],
    [{ outcome: "none" }, { error: "gone" }],
    [{ outcome: "stale" }, { error: "stale" }],
  ])("says what came of it: %j", async (result, shown) => {
    wording.reset.mockResolvedValue(result);
    await expect(submitWording("organisation_details", PAGE, resetting())).resolves.toMatchObject(
      shown,
    );
  });

  it("is no page to someone who may not", async () => {
    wording.reset.mockResolvedValue({ outcome: "denied" });
    await expect(submitWording("organisation_details", PAGE, resetting())).rejects.toThrow(
      "no such page",
    );
  });
});
