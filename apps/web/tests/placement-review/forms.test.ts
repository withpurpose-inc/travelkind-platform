// What Admin's decision form does when it is sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reviewPlacement, takeDownPlacement } from "@/app/admin/placements/actions";
import { formWith } from "../form-data";

const review = vi.hoisted(() => ({
  saveNote: vi.fn(),
  requestChanges: vi.fn(),
  approveAndPublish: vi.fn(),
  archive: vi.fn(),
}));
vi.mock("@/server/services", () => ({
  getServices: () => ({ placements: { review }, app: { url: "http://localhost:3000" } }),
}));

const ADMIN = { userId: "a1", roles: ["admin"], emailVerified: true };
const LINK = "http://localhost:3000/host/placements/p1";
const sent = (more: Record<string, string> = {}) =>
  formWith({
    "tk.intent": "note",
    "tk.record_version": "4",
    note: "Private.",
    message: "Public.",
    ...more,
  });
const decide = (form = sent()) => reviewPlacement("p1", {}, form);

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(ADMIN);
});

describe("deciding on a placement", () => {
  it.each([
    ["note", review.saveNote],
    ["changes", review.requestChanges],
    ["approve", review.approveAndPublish],
  ])(
    "%s asks as the Admin signed in, as the placement was shown, with where the Host reads it",
    async (intent, ask) => {
      ask.mockResolvedValue({ outcome: "reviewed" });
      await decide(sent({ "tk.intent": intent }));
      expect(guard.requireRole).toHaveBeenCalledWith("admin", "/admin/placements/p1");
      expect(ask).toHaveBeenCalledWith(
        ADMIN,
        { id: "p1", recordVersion: 4 },
        { message: "Public.", note: "Private." },
        expect.any(Function),
      );
      const others = [review.saveNote, review.requestChanges, review.approveAndPublish].filter(
        (one) => one !== ask,
      );
      for (const other of others) expect(other).not.toHaveBeenCalled();
    },
  );

  it("tells the Host to read the message on the status page, and where it was published, to the public page", async () => {
    review.requestChanges.mockResolvedValue({ outcome: "reviewed" });
    review.approveAndPublish.mockResolvedValue({ outcome: "reviewed" });
    await decide(sent({ "tk.intent": "changes" }));
    await decide(sent({ "tk.intent": "approve" }));
    const [, , , changes] = review.requestChanges.mock.calls[0];
    const [, , , approved] = review.approveAndPublish.mock.calls[0];
    expect(changes({ slug: "kept-1" })).toBe(LINK);
    expect(approved({ slug: "records-1" })).toBe("http://localhost:3000/placements/records-1");
    // No public page to point to: the status page.
    expect(approved({})).toBe(LINK);
  });

  it("shows the page afresh after a decision, and says a note was kept only of a note", async () => {
    review.saveNote.mockResolvedValue({ outcome: "reviewed" });
    review.approveAndPublish.mockResolvedValue({ outcome: "reviewed" });
    await expect(decide()).resolves.toEqual({ saved: true });
    await expect(decide(sent({ "tk.intent": "approve" }))).resolves.toEqual({ saved: false });
    expect(cache.refresh).toHaveBeenCalledTimes(2);
  });

  it("names no version when the form says none", async () => {
    review.saveNote.mockResolvedValue({ outcome: "stale" });
    await decide(sent({ "tk.record_version": "x" }));
    expect(review.saveNote.mock.calls[0][1]).toEqual({ id: "p1", recordVersion: 0 });
  });

  it("says what is wrong, with what was typed, and shows nothing afresh", async () => {
    review.requestChanges.mockResolvedValue({
      outcome: "refused",
      findings: [{ key: "message", problem: "required" }],
    });
    await expect(decide(sent({ "tk.intent": "changes", message: "" }))).resolves.toEqual({
      problems: { message: "required" },
      typed: { message: "", note: "Private." },
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("shows the page afresh and says it changed meanwhile, keeping what was typed", async () => {
    review.saveNote.mockResolvedValue({ outcome: "stale" });
    await expect(decide()).resolves.toEqual({
      stale: "stale",
      typed: { message: "Public.", note: "Private." },
    });
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("leaves the form as it is when the placement was decided meanwhile", async () => {
    review.saveNote.mockResolvedValue({ outcome: "locked" });
    await expect(decide()).resolves.toEqual({
      stale: "locked",
      typed: { message: "Public.", note: "Private." },
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("says nothing was decided when an image to publish is gone, keeping what was typed", async () => {
    review.approveAndPublish.mockResolvedValue({ outcome: "images_missing" });
    await expect(decide(sent({ "tk.intent": "approve" }))).resolves.toEqual({
      unpublished: "images_missing",
      typed: { message: "Public.", note: "Private." },
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it.each([{ outcome: "none" }, { outcome: "denied" }])("is no page for %j", async (result) => {
    review.saveNote.mockResolvedValue(result);
    await expect(decide()).rejects.toThrow("no such page");
  });

  it.each(["", "archive", "NOTE"])("decides nothing for a button that names %j", async (intent) => {
    await expect(decide(sent({ "tk.intent": intent }))).resolves.toEqual({
      typed: { message: "Public.", note: "Private." },
    });
    for (const ask of Object.values(review)) expect(ask).not.toHaveBeenCalled();
  });
});

describe("taking a placement down", () => {
  const take = (form = formWith({ "tk.record_version": "4" })) => takeDownPlacement("p1", form);

  it("asks as the Admin signed in, as the placement was shown, and shows where it is", async () => {
    review.archive.mockResolvedValue({ outcome: "reviewed" });
    await expect(take()).rejects.toThrow("redirected to /admin/placements/p1");
    expect(guard.requireRole).toHaveBeenCalledWith("admin", "/admin/placements/p1");
    expect(review.archive).toHaveBeenCalledWith(ADMIN, { id: "p1", recordVersion: 4 });
  });

  it("names no version when the form says none", async () => {
    review.archive.mockResolvedValue({ outcome: "stale" });
    await expect(take(formWith({}))).rejects.toThrow("redirected");
    expect(review.archive.mock.calls[0][1]).toEqual({ id: "p1", recordVersion: 0 });
  });

  it.each(["none", "denied"])("is no page when the result is %s", async (outcome) => {
    review.archive.mockResolvedValue({ outcome });
    await expect(take()).rejects.toThrow("no such page");
  });
});
