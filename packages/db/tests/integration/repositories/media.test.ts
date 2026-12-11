// Images as the database keeps them.
import type { MediaDraft } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createMediaRepository } from "../../../src/repositories/media";
import { addOrganisation } from "../schema/organisation-rows";
import { migratedDatabase } from "../schema/migrated";
import { addPlacement, addSubmission } from "../schema/placement-rows";

const database = migratedDatabase();
const media = createMediaRepository();

async function setUp() {
  const { id: uploadedBy } = await database.addUser();
  const placement = await database.write(addPlacement);
  const { organisationId } = placement;
  const common = {
    organisationId,
    uploadedBy,
    contentType: "image/webp",
    width: 640,
    height: 480,
    altText: "[Description]",
  } as const;
  const logo: MediaDraft = { ...common, id: crypto.randomUUID(), kind: "logo" };
  const photo = (slot: 1 | 2): MediaDraft => ({
    ...common,
    id: crypto.randomUUID(),
    kind: "photo",
    placementId: placement.id,
    slot,
  });
  return { organisationId, placementId: placement.id, uploadedBy, logo, photo };
}

const photosOf = (placementId: string) =>
  database.run((context) => media.photosOf(context, placementId));
const add = (draft: MediaDraft) => database.run((context) => media.add(context, draft));

describe("adding an image", () => {
  it("gives back a logo with no place, as it was given", async () => {
    const { logo } = await setUp();
    const added = await add(logo);
    expect(added).toEqual({ ...logo, createdAt: expect.any(Date) });
    expect(added).not.toHaveProperty("slot");
  });

  it("gives back a photo with its placement and place", async () => {
    const { photo, placementId } = await setUp();
    expect(await add(photo(2))).toMatchObject({ kind: "photo", placementId, slot: 2 });
  });

  it("is refused for a second logo, and a second photo in a place", async () => {
    const { logo, photo } = await setUp();
    await add(logo);
    await add(photo(1));
    await expect(add({ ...logo, id: crypto.randomUUID() })).rejects.toThrow();
    await expect(add(photo(1))).rejects.toThrow();
  });
});

describe("finding images", () => {
  it("finds an image of the organisation, and none of another", async () => {
    const { logo, organisationId } = await setUp();
    const { id: otherId } = await database.write((session) => addOrganisation(session));
    await add(logo);
    const found = (organisation: string) =>
      database.run((context) => media.find(context, organisation, logo.id));
    expect(await found(organisationId)).toMatchObject({ id: logo.id, kind: "logo" });
    expect(await found(otherId)).toBeUndefined();
  });

  it("finds nothing for an image that is not there", async () => {
    const { organisationId } = await setUp();
    const none = await database.run((context) =>
      media.find(context, organisationId, crypto.randomUUID()),
    );
    expect(none).toBeUndefined();
  });

  it("gives the organisation's logo, and none where it has none", async () => {
    const { logo, organisationId } = await setUp();
    const logoOf = () => database.run((context) => media.logoOf(context, organisationId));
    expect(await logoOf()).toBeUndefined();
    await add(logo);
    expect(await logoOf()).toMatchObject({ id: logo.id });
  });

  it("gives a placement's photos in their places, whichever was added first", async () => {
    const { photo, logo, placementId } = await setUp();
    const second = photo(2);
    const first = photo(1);
    await add(second);
    await add(first);
    await add(logo);
    expect((await photosOf(placementId)).map(({ id }) => id)).toEqual([first.id, second.id]);
  });
});

// A placement with a photo in each place.
async function withTwoPhotos() {
  const given = await setUp();
  const [one, two] = [given.photo(1), given.photo(2)];
  await add(one);
  await add(two);
  return { ...given, one, two };
}

describe("changing and removing an image", () => {
  it("rewrites the alt text of that image alone", async () => {
    const { one, placementId } = await withTwoPhotos();
    await database.run((context) => media.describe(context, one.id, "[New description]"));
    expect((await photosOf(placementId)).map(({ altText }) => altText)).toEqual([
      "[New description]",
      "[Description]",
    ]);
  });

  it("removes one image and leaves the rest, which makes room for another", async () => {
    const { one, two, placementId, photo } = await withTwoPhotos();
    await database.run((context) => media.remove(context, one.id));
    expect((await photosOf(placementId)).map(({ id }) => id)).toEqual([two.id]);
    await expect(add(photo(1))).resolves.toBeDefined();
  });

  it("does not mind an image that is already gone", async () => {
    await expect(
      database.run((context) => media.remove(context, crypto.randomUUID())),
    ).resolves.toBeUndefined();
  });
});

describe("which images are still used", () => {
  const snapshot = (id: string) => ({
    id,
    kind: "photo" as const,
    slot: 1 as const,
    contentType: "image/webp" as const,
    width: 640,
    height: 480,
    altText: "[Description]",
  });
  const inUse = (ids: string[]) => database.run((context) => media.inUse(context, ids));

  it("has an image with a record, and one a submission was sent with, though its record is gone", async () => {
    const { logo, photo, placementId, uploadedBy: submittedBy } = await setUp();
    const kept = photo(1);
    const sent = photo(2);
    await add(logo);
    await add(kept);
    await add(sent);
    await database.write((session) =>
      addSubmission(session, { submittedBy, placementId, images: [snapshot(sent.id)] }),
    );
    await database.run((context) => media.remove(context, sent.id));
    const gone = crypto.randomUUID();
    expect(await inUse([logo.id, kept.id, sent.id, gone])).toEqual(
      new Set([logo.id, kept.id, sent.id]),
    );
  });

  it("has none that nothing uses, and answers for no ids with none", async () => {
    const { photo } = await setUp();
    await add(photo(1));
    expect(await inUse([crypto.randomUUID()])).toEqual(new Set());
    expect(await inUse([])).toEqual(new Set());
  });

  it("finds an image in a submission that holds several, and is not fooled by another's ID", async () => {
    const { placementId, uploadedBy: submittedBy } = await setUp();
    const [first, second, other] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    await database.write((session) =>
      addSubmission(session, {
        submittedBy,
        placementId,
        images: [snapshot(first), snapshot(second)],
      }),
    );
    expect(await inUse([second, other])).toEqual(new Set([second]));
  });
});
