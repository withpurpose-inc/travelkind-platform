// What a Host does with the images of a placement, and what is refused.
import { describe, expect, it } from "vitest";
import { MAX_MEDIA_BYTES, variantKey, type ImageTarget } from "../../src";
import { bytes } from "../media/memory";
import { placementsWithImages, SAID, setUp } from "./images-memory";
import { ADMIN, HOST, OTHER_HOST, VOLUNTEER } from "./memory";

describe("a Host adding a photo", () => {
  it("is given a link for their own organisation, and keeps the image they send", async () => {
    const { images, sent, photo, media, files } = await setUp();
    const id = await sent(HOST, photo());
    const added = await images.finish(HOST, photo(), { id, ...SAID });
    expect(added).toMatchObject({
      outcome: "added",
      image: { id, kind: "photo", slot: 1, altText: "A team at work" },
    });
    expect([...media.records.keys()]).toEqual([id]);
    expect(files.keys().some((key) => key === variantKey(id, "thumb", "image/jpeg"))).toBe(true);
  });

  it("records who added it, on the placement", async () => {
    const { images, sent, photo, events, placementId } = await setUp();
    await images.finish(HOST, photo(), { id: await sent(HOST, photo()), ...SAID });
    expect(events.at(-1)).toMatchObject({
      actorRole: "host_member",
      action: "placement.image_added",
      entityType: "placement",
      entityId: placementId,
      after: { kind: "photo", slot: 1 },
    });
  });

  it("trims the alt text it keeps", async () => {
    const { images, sent, photo } = await setUp();
    const added = await images.finish(HOST, photo(), {
      id: await sent(HOST, photo()),
      altText: "  Spaces  ",
      permission: true,
    });
    expect(added).toMatchObject({ image: { altText: "Spaces" } });
  });

  it("puts the second photo in its own place, and a new one in a place that is taken in its place", async () => {
    const { images, sent, photo, media, files } = await setUp();
    const first = await sent(HOST, photo(1));
    await images.finish(HOST, photo(1), { id: first, ...SAID });
    await images.finish(HOST, photo(2), { id: await sent(HOST, photo(2)), ...SAID });
    const replacing = await sent(HOST, photo(1));
    await images.finish(HOST, photo(1), { id: replacing, ...SAID });
    expect([...media.records.keys()]).toContain(replacing);
    expect(media.records.has(first)).toBe(false);
    expect(media.records.size).toBe(2);
    // A draft never shown to Admin keeps nothing of what it replaced.
    expect(files.keys().some((key) => key.includes(first))).toBe(false);
  });

  it.each([
    [
      "alt text that is missing",
      { altText: "  ", permission: true },
      { field: "altText", problem: "missing" },
    ],
    [
      "alt text that is too long",
      { altText: "a".repeat(251), permission: true },
      { field: "altText", problem: "too_long" },
    ],
    [
      "the tick that they may use it, left out",
      { altText: "Fine", permission: false },
      { field: "permission", problem: "unconfirmed" },
    ],
  ])("is told of %s, with the file left to be finished", async (_, said, expected) => {
    const { images, sent, photo, media, files } = await setUp();
    const id = await sent(HOST, photo());
    const before = files.keys();
    expect(await images.finish(HOST, photo(), { id, ...said })).toEqual({
      outcome: "invalid",
      ...expected,
    });
    expect(media.records.size).toBe(0);
    expect(files.keys()).toEqual(before);
    expect(await images.finish(HOST, photo(), { id, ...SAID })).toMatchObject({ outcome: "added" });
  });

  it("is told what is wrong with a file, which is then deleted", async () => {
    const { images, sent, photo, media, files } = await setUp();
    const id = await sent(HOST, photo(), bytes(1, 2, 3, 4), "image/jpeg");
    expect(await images.finish(HOST, photo(), { id, ...SAID })).toEqual({
      outcome: "refused",
      problem: "unsupported_type",
    });
    expect(media.records.size).toBe(0);
    expect(files.keys()).toEqual([]);
  });

  it("finds nothing to finish where nothing was sent, or an ID that is not one", async () => {
    const { images, photo } = await setUp();
    for (const id of ["0b0e6f0c-5d3a-4a64-9a39-ffffffffffff", "nonsense"]) {
      expect(await images.finish(HOST, photo(), { id, ...SAID })).toEqual({ outcome: "missing" });
    }
  });

  it("cannot finish an upload that a person of another organisation sent", async () => {
    const { images, sent, photo, media } = await setUp();
    const theirs = await sent(OTHER_HOST, { kind: "logo" });
    expect(await images.finish(HOST, photo(), { id: theirs, ...SAID })).toEqual({
      outcome: "missing",
    });
    expect(media.records.size).toBe(0);
  });

  it("is refused a limit on the link: a file too big is never signed", async () => {
    const { images, photo } = await setUp();
    const refused = await images.start(HOST, photo(), {
      contentType: "image/jpeg",
      size: MAX_MEDIA_BYTES + 1,
      ...SAID,
    });
    expect(refused).toEqual({ outcome: "refused", problem: "too_large" });
  });

  it("is not given a link for want of a description or the tick, so that no file is sent for nothing", async () => {
    const { images, photo, files } = await setUp();
    const asked = { contentType: "image/png", size: 9 };
    expect(await images.start(HOST, photo(), { ...asked, ...SAID, altText: " " })).toEqual({
      outcome: "invalid",
      field: "altText",
      problem: "missing",
    });
    expect(await images.start(HOST, photo(), { ...asked, ...SAID, permission: false })).toEqual({
      outcome: "invalid",
      field: "permission",
      problem: "unconfirmed",
    });
    expect(files.keys()).toEqual([]);
  });
});

describe("whose images, and when", () => {
  it.each([
    ["nobody signed in", undefined],
    ["an Admin", ADMIN],
    ["a Volunteer", VOLUNTEER],
    ["a person with no organisation", { ...VOLUNTEER, roles: [] }],
  ])("are not changed by %s", async (_, who) => {
    const { images, photo, media } = await setUp();
    const actor = who as Parameters<typeof images.start>[0];
    expect(
      await images.start(actor, photo(), { contentType: "image/png", size: 9, ...SAID }),
    ).toEqual({
      outcome: "denied",
    });
    expect(
      await images.finish(actor, photo(), { id: "0b0e6f0c-5d3a-4a64-9a39-000000000001", ...SAID }),
    ).toEqual({ outcome: "denied" });
    expect(await images.describe(actor, photo(), "Text")).toEqual({ outcome: "denied" });
    expect(await images.remove(actor, photo())).toEqual({ outcome: "denied" });
    expect(media.records.size).toBe(0);
  });

  it("are found for a placement of the Host's own organisation only", async () => {
    const { images, photo } = await setUp();
    expect(
      await images.start(OTHER_HOST, photo(), { contentType: "image/png", size: 9, ...SAID }),
    ).toEqual({
      outcome: "none",
    });
  });

  it.each([
    ["a place that is none of the two", { kind: "photo", placementId: "OWN", slot: 3 }],
    ["a placement that is not one", { kind: "photo", placementId: "nonsense", slot: 1 }],
    [
      "a placement that is not there",
      { kind: "photo", placementId: "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60", slot: 1 },
    ],
  ])("are found nowhere for %s", async (_, target) => {
    const { images, placementId } = await setUp();
    // "OWN" stands for a placement of the Host's own.
    const asked = {
      ...target,
      placementId: target.placementId === "OWN" ? placementId : target.placementId,
    };
    expect(
      await images.start(HOST, asked as ImageTarget, {
        contentType: "image/png",
        size: 9,
        ...SAID,
      }),
    ).toEqual({ outcome: "none" });
  });

  it("are held while Admin has the placement, and open again when changes are asked for", async () => {
    const { images, sent, photo, develop, shown, drafted, review, said, repository } =
      await setUp();
    const id = await drafted();
    const target: ImageTarget = { kind: "photo", placementId: id, slot: 1 };
    await develop.submit(HOST, shown(id));
    expect(
      await images.start(HOST, target, { contentType: "image/png", size: 9, ...SAID }),
    ).toEqual({
      outcome: "locked",
    });
    expect(await images.remove(HOST, target)).toEqual({ outcome: "locked" });
    await review.requestChanges(ADMIN, shown(id), said);
    const open = await sent(HOST, target);
    expect(await images.finish(HOST, target, { id: open, ...SAID })).toMatchObject({
      outcome: "added",
    });
    expect(photo).toBeDefined();
    expect(repository).toBeDefined();
  });

  it("are held for a published placement", async () => {
    const { images, publishedOne } = await setUp();
    const id = await publishedOne();
    expect(
      await images.start(
        HOST,
        { kind: "photo", placementId: id, slot: 1 },
        { contentType: "image/png", size: 9, ...SAID },
      ),
    ).toEqual({ outcome: "locked" });
  });

  it("are held back for a file already sent once Admin has the placement", async () => {
    const { images, sent, photo, placementId, develop, shown, media, files } = await setUp();
    const id = await sent(HOST, photo());
    const upload = files.keys();
    await develop.submit(HOST, shown(placementId));
    expect(await images.finish(HOST, photo(), { id, ...SAID })).toEqual({ outcome: "locked" });
    expect(media.records.size).toBe(0);
    // Nothing was made of it.
    expect(files.keys()).toEqual(upload);
  });

  it("are held back if Admin takes the placement while the file is being made, and nothing is kept", async () => {
    let submit = async () => {};
    const world = await (async () => {
      const made = placementsWithImages({ whileRemaking: () => submit() });
      const placementId = await made.drafted();
      return { ...made, placementId };
    })();
    const { images, sent, develop, shown, placementId, media, files } = world;
    const target: ImageTarget = { kind: "photo", placementId, slot: 1 };
    const id = await sent(HOST, target);
    submit = async () => void (await develop.submit(HOST, shown(placementId)));
    expect(await images.finish(HOST, target, { id, ...SAID })).toEqual({ outcome: "locked" });
    expect(media.records.size).toBe(0);
    expect(files.keys()).toEqual([]);
  });

  it("cannot be taken in where no storage is set up", async () => {
    const { images, photo } = await setUp({ storage: false });
    expect(
      await images.start(HOST, photo(), { contentType: "image/png", size: 9, ...SAID }),
    ).toEqual({
      outcome: "unavailable",
    });
    expect(
      await images.finish(HOST, photo(), { id: "0b0e6f0c-5d3a-4a64-9a39-000000000001", ...SAID }),
    ).toEqual({ outcome: "unavailable" });
  });
});
