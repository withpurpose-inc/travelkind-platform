// What a Host's image forms do when they are sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  describePlacementImage,
  finishPlacementImage,
  removePlacementImage,
  startPlacementImage,
  uploadPlacementImage,
} from "@/app/host/placements/actions";
import { formWith } from "../form-data";

const images = vi.hoisted(() => ({
  start: vi.fn(),
  finish: vi.fn(),
  upload: vi.fn(),
  describe: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/server/services", () => ({ getServices: () => ({ placements: { images } }) }));

const HOST = { userId: "u1", roles: ["host_member"], emailVerified: true };
const PHOTO = { kind: "photo", placementId: "p1", slot: 2 };
const said = (more: Record<string, string | Blob> = {}) =>
  formWith({ altText: " A team ", permission: "on", ...more });
const picture = (type = "image/jpeg", size = 3) =>
  new File([new Uint8Array(size).fill(1)], "a.jpg", { type });

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(HOST);
});

describe("sending an image in a form", () => {
  it("gives core the file and what was said, and shows the page afresh", async () => {
    images.upload.mockResolvedValue({ outcome: "added" });
    await expect(uploadPlacementImage("p1", 2, {}, said({ image: picture() }))).resolves.toEqual({
      saved: true,
    });
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/placements/p1/edit");
    expect(images.upload).toHaveBeenCalledWith(
      HOST,
      PHOTO,
      { contentType: "image/jpeg", bytes: Uint8Array.from([1, 1, 1]) },
      { altText: " A team ", permission: true },
    );
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("takes the logo's place for the slot 'logo'", async () => {
    images.upload.mockResolvedValue({ outcome: "added" });
    await uploadPlacementImage("p1", "logo", {}, said({ image: picture() }));
    expect(images.upload.mock.calls[0][1]).toEqual({ kind: "logo" });
  });

  it("reads an unticked box as no permission", async () => {
    images.upload.mockResolvedValue({
      outcome: "invalid",
      field: "permission",
      problem: "unconfirmed",
    });
    const form = formWith({ altText: "Text", image: picture() });
    await expect(uploadPlacementImage("p1", 1, {}, form)).resolves.toEqual({
      problem: "permission",
      altText: "Text",
    });
    expect(images.upload.mock.calls[0][3].permission).toBe(false);
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it.each([
    ["no file", {}],
    ["an empty file", { image: picture("image/jpeg", 0) }],
    ["text where a file should be", { image: "x" }],
  ])("asks for a file when there is %s, and asks core nothing", async (_, more) => {
    await expect(uploadPlacementImage("p1", 1, {}, said(more))).resolves.toEqual({
      problem: "no_file",
      altText: " A team ",
    });
    expect(images.upload).not.toHaveBeenCalled();
  });

  it("refuses by what the browser says of the file before reading it", async () => {
    await expect(
      uploadPlacementImage("p1", 1, {}, said({ image: picture("image/gif") })),
    ).resolves.toEqual({ problem: "unsupported_type", altText: " A team " });
    expect(images.upload).not.toHaveBeenCalled();
  });

  it.each([
    [{ outcome: "refused", problem: "mismatched_type" }, "mismatched_type"],
    [{ outcome: "missing" }, "missing"],
    [{ outcome: "locked" }, "locked"],
    [{ outcome: "unavailable" }, "unavailable"],
    [{ outcome: "invalid", field: "altText", problem: "missing" }, "altText_missing"],
    [{ outcome: "invalid", field: "altText", problem: "too_long" }, "altText_too_long"],
  ])("tells what came of %j", async (result, problem) => {
    images.upload.mockResolvedValue(result);
    await expect(uploadPlacementImage("p1", 1, {}, said({ image: picture() }))).resolves.toEqual({
      problem,
      altText: " A team ",
    });
  });

  it.each(["denied", "none"])("is no page when core says %s", async (outcome) => {
    images.upload.mockResolvedValue({ outcome });
    await expect(uploadPlacementImage("p1", 1, {}, said({ image: picture() }))).rejects.toThrow(
      "no such page",
    );
  });

  it("does not run for someone who may not", async () => {
    guard.requireRole.mockRejectedValue(new Error("no such page"));
    await expect(uploadPlacementImage("p1", 1, {}, said({ image: picture() }))).rejects.toThrow();
    expect(images.upload).not.toHaveBeenCalled();
  });
});

describe("sending an image by script", () => {
  it("gives the link to send the file to, and nothing else of the start", async () => {
    images.start.mockResolvedValue({
      outcome: "started",
      id: "i1",
      url: "https://s.example.test/k",
      method: "PUT",
      headers: { "content-type": "image/png" },
      expiresAt: new Date(0),
    });
    await expect(
      startPlacementImage("p1", 1, { contentType: "image/png", size: 9 }, said()),
    ).resolves.toEqual({
      ok: true,
      id: "i1",
      url: "https://s.example.test/k",
      method: "PUT",
      headers: { "content-type": "image/png" },
    });
    expect(images.start).toHaveBeenCalledWith(
      HOST,
      { kind: "photo", placementId: "p1", slot: 1 },
      { contentType: "image/png", size: 9, altText: " A team ", permission: true },
    );
  });

  it("says why a file is refused, and when no link can be given", async () => {
    images.start.mockResolvedValue({ outcome: "refused", problem: "too_large" });
    await expect(
      startPlacementImage("p1", 1, { contentType: "image/png", size: 9 }, said()),
    ).resolves.toEqual({ ok: false, problem: "too_large" });
    images.start.mockResolvedValue({ outcome: "locked" });
    await expect(
      startPlacementImage("p1", 1, { contentType: "image/png", size: 9 }, said()),
    ).resolves.toEqual({ ok: false, problem: "locked" });
    images.start.mockResolvedValue({ outcome: "none" });
    await expect(
      startPlacementImage("p1", 1, { contentType: "image/png", size: 9 }, said()),
    ).rejects.toThrow("no such page");
  });

  it("says what is wrong with what was said of the file, before any link is given", async () => {
    images.start.mockResolvedValue({
      outcome: "invalid",
      field: "permission",
      problem: "unconfirmed",
    });
    await expect(
      startPlacementImage(
        "p1",
        1,
        { contentType: "image/png", size: 9 },
        formWith({ altText: "A" }),
      ),
    ).resolves.toEqual({ ok: false, problem: "permission" });
    expect(images.start.mock.calls[0][2]).toMatchObject({ altText: "A", permission: false });
    images.start.mockResolvedValue({ outcome: "invalid", field: "altText", problem: "too_long" });
    await expect(
      startPlacementImage("p1", 1, { contentType: "image/png", size: 9 }, said()),
    ).resolves.toEqual({ ok: false, problem: "altText_too_long" });
  });

  it("finishes the image under its ID, with what was said", async () => {
    images.finish.mockResolvedValue({ outcome: "added" });
    await expect(finishPlacementImage("p1", "logo", "i1", said())).resolves.toEqual({
      saved: true,
    });
    expect(images.finish).toHaveBeenCalledWith(
      HOST,
      { kind: "logo" },
      { id: "i1", altText: " A team ", permission: true },
    );
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("tells when the file is not an image", async () => {
    images.finish.mockResolvedValue({ outcome: "refused", problem: "unreadable" });
    await expect(finishPlacementImage("p1", 1, "i1", said())).resolves.toEqual({
      problem: "unreadable",
      altText: " A team ",
    });
  });
});

describe("describing and removing an image", () => {
  it("rewrites what it shows", async () => {
    images.describe.mockResolvedValue({ outcome: "described" });
    await expect(describePlacementImage("p1", 2, {}, said())).resolves.toEqual({ saved: true });
    expect(images.describe).toHaveBeenCalledWith(HOST, PHOTO, " A team ");
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("says what is wrong with the text, and what is locked", async () => {
    images.describe.mockResolvedValue({ outcome: "invalid", field: "altText", problem: "missing" });
    await expect(describePlacementImage("p1", 2, {}, said({ altText: "" }))).resolves.toEqual({
      problem: "altText_missing",
      altText: "",
    });
    images.describe.mockResolvedValue({ outcome: "locked" });
    await expect(describePlacementImage("p1", 2, {}, said())).resolves.toEqual({
      problem: "locked",
      altText: " A team ",
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("removes it, showing the page afresh", async () => {
    images.remove.mockResolvedValue({ outcome: "removed" });
    await expect(removePlacementImage("p1", 2)).resolves.toEqual({ saved: true });
    expect(images.remove).toHaveBeenCalledWith(HOST, PHOTO);
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("says when it can't, and is no page for another's", async () => {
    images.remove.mockResolvedValue({ outcome: "locked" });
    await expect(removePlacementImage("p1", 2)).resolves.toEqual({ problem: "locked" });
    images.remove.mockResolvedValue({ outcome: "denied" });
    await expect(removePlacementImage("p1", 2)).rejects.toThrow("no such page");
  });
});
