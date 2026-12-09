// What a Host does with an image sent in a form, and with the ones in place.
import { describe, expect, it } from "vitest";
import { PHOTO_SLOTS, type ImageTarget } from "../../src";
import { picture } from "../media/memory";
import { LOGO, SAID, setUp } from "./images-memory";
import { ADMIN, HOST, OTHER_HOST } from "./memory";

describe("a Host sending a file in a form", () => {
  const FILE = { contentType: "image/jpeg", bytes: picture("image/jpeg") };

  it("is given the same checks, and keeps the image in its place", async () => {
    const { images, photo, media, files } = await setUp();
    const added = await images.upload(HOST, photo(2), FILE, SAID);
    expect(added).toMatchObject({
      outcome: "added",
      image: { kind: "photo", slot: 2, altText: "A team at work" },
    });
    expect(media.records.size).toBe(1);
    expect(files.keys().some((key) => key.endsWith("/upload"))).toBe(false);
  });

  it("is told what is wrong with the alt text or the tick before any file is kept", async () => {
    const { images, photo, files } = await setUp();
    expect(
      await images.upload(HOST, photo(), FILE, { altText: "", permission: true }),
    ).toMatchObject({ field: "altText" });
    expect(
      await images.upload(HOST, photo(), FILE, { altText: "Text", permission: false }),
    ).toMatchObject({ field: "permission" });
    expect(files.keys()).toEqual([]);
  });

  it("is told what is wrong with the file, and nothing is kept", async () => {
    const { images, photo, media, files } = await setUp();
    const bad = await images.upload(
      HOST,
      photo(),
      { contentType: "image/png", bytes: picture("image/jpeg") },
      SAID,
    );
    expect(bad).toEqual({ outcome: "refused", problem: "mismatched_type" });
    expect(media.records.size).toBe(0);
    expect(files.keys()).toEqual([]);
  });

  it("is refused for another's placement, a locked one, and with no storage", async () => {
    const { images, photo, placementId, develop, shown } = await setUp();
    expect(await images.upload(OTHER_HOST, photo(), FILE, SAID)).toEqual({ outcome: "none" });
    expect(await images.upload(undefined, photo(), FILE, SAID)).toEqual({ outcome: "denied" });
    await develop.submit(HOST, shown(placementId));
    expect(await images.upload(HOST, photo(), FILE, SAID)).toEqual({ outcome: "locked" });
    const none = await setUp({ storage: false });
    expect(await none.images.upload(HOST, none.photo(), FILE, SAID)).toEqual({
      outcome: "unavailable",
    });
  });
});

describe("an image that cannot be saved", () => {
  it("is not kept in the files either, and the failure is not hidden", async () => {
    const { images, sent, photo, media, files } = await setUp();
    const id = await sent(HOST, photo());
    media.repository.add = async () => {
      throw new Error("the place was taken meanwhile");
    };
    await expect(images.finish(HOST, photo(), { id, ...SAID })).rejects.toThrow("taken meanwhile");
    expect(files.keys()).toEqual([]);
  });
});

describe("the logo", () => {
  it("is the organisation's, with no placement, and is replaced by a new one", async () => {
    const { images, sent, media, events } = await setUp();
    const first = await sent(HOST, LOGO);
    const added = await images.finish(HOST, LOGO, { id: first, ...SAID });
    expect(added).toMatchObject({ outcome: "added", image: { kind: "logo" } });
    expect(events.at(-1)).toMatchObject({
      entityType: "organisation",
      after: { kind: "logo", slot: null },
    });
    const second = await sent(HOST, LOGO);
    await images.finish(HOST, LOGO, { id: second, ...SAID });
    expect([...media.records.keys()]).toEqual([second]);
  });

  it("can be changed while a placement is with Admin, since it belongs to the organisation", async () => {
    const { images, sent, develop, shown, placementId } = await setUp();
    await develop.submit(HOST, shown(placementId));
    expect(await images.finish(HOST, LOGO, { id: await sent(HOST, LOGO), ...SAID })).toMatchObject({
      outcome: "added",
    });
  });

  it("keeps the files of the logo it replaces, which a submission may show", async () => {
    const { images, sent, files } = await setUp();
    const first = await sent(HOST, LOGO);
    await images.finish(HOST, LOGO, { id: first, ...SAID });
    await images.finish(HOST, LOGO, { id: await sent(HOST, LOGO), ...SAID });
    expect(files.keys().some((key) => key.includes(first))).toBe(true);
  });
});

describe("describing an image", () => {
  it("rewrites the alt text of the image in that place", async () => {
    const { images, sent, photo, media } = await setUp();
    const id = await sent(HOST, photo());
    await images.finish(HOST, photo(), { id, ...SAID });
    expect(await images.describe(HOST, photo(), "  New text ")).toEqual({ outcome: "described" });
    expect(media.records.get(id)).toMatchObject({ altText: "New text" });
  });

  it("is refused empty or too long text, and finds no image where there is none", async () => {
    const { images, sent, photo } = await setUp();
    expect(await images.describe(HOST, photo(), "Text")).toEqual({ outcome: "none" });
    await images.finish(HOST, photo(), { id: await sent(HOST, photo()), ...SAID });
    expect(await images.describe(HOST, photo(), " ")).toEqual({
      outcome: "invalid",
      field: "altText",
      problem: "missing",
    });
    expect(await images.describe(HOST, photo(), "x".repeat(251))).toMatchObject({
      problem: "too_long",
    });
  });
});

describe("removing an image", () => {
  it("takes its record and, for a draft never submitted, its files", async () => {
    const { images, sent, photo, media, files } = await setUp();
    await images.finish(HOST, photo(), { id: await sent(HOST, photo()), ...SAID });
    expect(await images.remove(HOST, photo())).toEqual({ outcome: "removed" });
    expect(media.records.size).toBe(0);
    expect(files.keys()).toEqual([]);
  });

  it("records the removal", async () => {
    const { images, sent, photo, events } = await setUp();
    await images.finish(HOST, photo(), { id: await sent(HOST, photo()), ...SAID });
    await images.remove(HOST, photo());
    expect(events.at(-1)).toMatchObject({
      action: "placement.image_removed",
      after: { kind: "photo", slot: 1 },
    });
  });

  it("finds nothing to remove where there is no image", async () => {
    const { images, photo } = await setUp();
    expect(await images.remove(HOST, photo())).toEqual({ outcome: "none" });
  });

  it("keeps the files of a photo of a placement that was submitted, which Admin may be shown", async () => {
    const { images, sent, develop, shown, review, said, drafted, files, media } = await setUp();
    const id = await drafted();
    const target: ImageTarget = { kind: "photo", placementId: id, slot: 2 };
    const sentId = await sent(HOST, target);
    await images.finish(HOST, target, { id: sentId, ...SAID });
    await develop.submit(HOST, shown(id));
    await review.requestChanges(ADMIN, shown(id), said);
    expect(await images.remove(HOST, target)).toEqual({ outcome: "removed" });
    expect(media.records.size).toBe(0);
    expect(files.keys().some((key) => key.includes(sentId))).toBe(true);
  });
});

describe("every place a photo can take", () => {
  it.each(PHOTO_SLOTS)("takes a photo in place %i", async (slot) => {
    const { images, sent, photo } = await setUp();
    const id = await sent(HOST, photo(slot));
    expect(await images.finish(HOST, photo(slot), { id, ...SAID })).toMatchObject({
      image: { slot },
    });
  });
});
