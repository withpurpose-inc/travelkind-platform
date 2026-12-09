// What a Host's placement forms do when they are sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPlacement,
  revisePlacement,
  savePlacementSection,
  sendPlacement,
} from "@/app/host/placements/actions";
import { formWith } from "../form-data";

const placements = vi.hoisted(() => ({
  create: vi.fn(),
  save: vi.fn(),
  submit: vi.fn(),
  startRevision: vi.fn(),
}));
vi.mock("@/server/services", () => ({
  getServices: () => ({ placements, app: { url: "http://localhost:3000" } }),
}));

const HOST = { userId: "u1", roles: ["host_member"], emailVerified: true };
const sent = (more: Record<string, string> = {}) =>
  formWith({
    "tk.section": "overview",
    "tk.form_version": "1",
    "tk.record_version": "4",
    title: "A title",
    ...more,
  });

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(HOST);
});

describe("starting a placement", () => {
  it("makes it as the Host signed in, and goes to develop it", async () => {
    placements.create.mockResolvedValue({ outcome: "saved", placement: { id: "p9" } });
    await expect(createPlacement()).rejects.toThrow("redirected to /host/placements/p9/edit");
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/placements");
    expect(placements.create).toHaveBeenCalledWith(HOST);
  });

  it("is no page to someone who may not", async () => {
    placements.create.mockResolvedValue({ outcome: "denied" });
    await expect(createPlacement()).rejects.toThrow("no such page");
  });
});

describe("saving a section", () => {
  it("saves it to the placement the page is of, as it was shown", async () => {
    placements.save.mockResolvedValue({ outcome: "saved" });
    await expect(savePlacementSection("p1", {}, sent())).resolves.toEqual({ saved: true });
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/placements/p1/edit");
    expect(placements.save).toHaveBeenCalledWith(
      HOST,
      { id: "p1", recordVersion: 4 },
      { version: 1, sections: ["overview"], entries: { title: "A title" }, recordVersion: 4 },
    );
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("names no placement version when the form says none", async () => {
    placements.save.mockResolvedValue({ outcome: "stale" });
    await savePlacementSection("p1", {}, sent({ "tk.record_version": "x" }));
    expect(placements.save.mock.calls[0][1]).toEqual({ id: "p1", recordVersion: 0 });
  });

  it("shows the page afresh with what was typed when it changed meanwhile", async () => {
    placements.save.mockResolvedValue({ outcome: "stale" });
    await expect(savePlacementSection("p1", {}, sent())).resolves.toEqual({
      stale: "stale",
      entries: { title: "A title" },
    });
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  // Showing it afresh would take the form away, and what is typed with it.
  it("leaves the form as it is, saying so, once it can't be changed", async () => {
    placements.save.mockResolvedValue({ outcome: "locked" });
    await expect(savePlacementSection("p1", {}, sent())).resolves.toEqual({
      stale: "locked",
      entries: { title: "A title" },
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("says what is wrong, and shows nothing afresh", async () => {
    placements.save.mockResolvedValue({
      outcome: "refused",
      findings: [{ key: "title", problem: "too_long" }],
    });
    await expect(savePlacementSection("p1", {}, sent())).resolves.toMatchObject({
      problems: { title: "too_long" },
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it.each(["none", "denied"])("is no page when the answer is %s", async (outcome) => {
    placements.save.mockResolvedValue({ outcome });
    await expect(savePlacementSection("p1", {}, sent())).rejects.toThrow("no such page");
  });
});

describe("sending a placement to TravelKind", () => {
  const LINKS = {
    host_member: "http://localhost:3000/host/placements/p1",
    admin: "http://localhost:3000/admin/placements/p1",
  };
  const send = (form = formWith({ "tk.record_version": "4" })) => sendPlacement("p1", {}, form);

  it("sends it as the Host signed in, as it was shown, with where each person is led", async () => {
    placements.submit.mockResolvedValue({ outcome: "submitted" });
    await expect(send()).rejects.toThrow("redirected to /host/placements/p1");
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/placements/p1/preview");
    expect(placements.submit).toHaveBeenCalledWith(HOST, { id: "p1", recordVersion: 4 }, LINKS);
  });

  it("names no version when the form says none", async () => {
    placements.submit.mockResolvedValue({ outcome: "stale" });
    await send(formWith({ "tk.record_version": "x" }));
    expect(placements.submit.mock.calls[0][1]).toEqual({ id: "p1", recordVersion: 0 });
  });

  it("leads to where it stands when it was sent already", async () => {
    placements.submit.mockResolvedValue({ outcome: "locked" });
    await expect(send()).rejects.toThrow("redirected to /host/placements/p1");
  });

  it.each([
    [{ outcome: "incomplete", findings: [] }, "incomplete"],
    [{ outcome: "stale" }, "stale"],
  ])("shows the page afresh and says why it was not sent: %j", async (result, problem) => {
    placements.submit.mockResolvedValue(result);
    await expect(send()).resolves.toEqual({ problem });
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it.each([{ outcome: "none" }, { outcome: "denied" }])("is no page for %j", async (result) => {
    placements.submit.mockResolvedValue(result);
    await expect(send()).rejects.toThrow("no such page");
  });
});

describe("taking a published placement up again", () => {
  const revise = (form = formWith({ "tk.record_version": "4" })) => revisePlacement("p1", form);

  it("starts it as the Host signed in, as it was shown, and goes to change it", async () => {
    placements.startRevision.mockResolvedValue({ outcome: "saved" });
    await expect(revise()).rejects.toThrow("redirected to /host/placements/p1/edit");
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/placements/p1");
    expect(placements.startRevision).toHaveBeenCalledWith(HOST, { id: "p1", recordVersion: 4 });
  });

  it("names no version when the form says none", async () => {
    placements.startRevision.mockResolvedValue({ outcome: "stale" });
    await expect(revise(formWith({}))).rejects.toThrow("redirected");
    expect(placements.startRevision.mock.calls[0][1]).toEqual({ id: "p1", recordVersion: 0 });
  });

  it.each(["locked", "stale"])("leads to where it stands when it is %s", async (outcome) => {
    placements.startRevision.mockResolvedValue({ outcome });
    await expect(revise()).rejects.toThrow("redirected to /host/placements/p1");
    await expect(revise()).rejects.not.toThrow("/edit");
  });

  it.each(["none", "denied"])("is no page when the result is %s", async (outcome) => {
    placements.startRevision.mockResolvedValue({ outcome });
    await expect(revise()).rejects.toThrow("no such page");
  });
});
