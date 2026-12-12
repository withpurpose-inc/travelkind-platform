// The public copies of images nobody is shown any more are taken back: those a
// revision replaced, and those of a placement taken down (docs/03 §2).
import { describe, expect, it, vi } from "vitest";
import { sharedKeys, unsharePublicly } from "../../src";
import { LOGO, SAID, setUp } from "./images-memory";
import { ADMIN, HOST, idOf } from "./memory";

async function withPublished() {
  const world = await setUp();
  const { images, photo, sent, placementId: id, develop, review, shown, said } = world;
  const add = async (target: typeof LOGO) => {
    const made = await sent(HOST, target);
    await images.finish(HOST, target, { id: made, ...SAID });
    return made;
  };
  const publish = async (placement: string) => {
    await develop.submit(HOST, shown(placement));
    await review.approveAndPublish(ADMIN, shown(placement), said);
  };
  const logo = await add(LOGO);
  const first = await add(photo(1));
  await publish(id);
  // Which images have any public copy.
  const isPublic = () =>
    [...new Set([...world.files.shared].map((key) => key.split("/")[1]))].sort();
  const clear = (placement = id, storage = world.files.storage) =>
    unsharePublicly(
      { transaction: world.transaction, placements: world.repository, storage },
      placement,
    );
  const replacePhoto = async () => {
    await develop.startRevision(HOST, shown(id));
    await images.remove(HOST, photo(1));
    return add(photo(1));
  };
  return { ...world, id, logo, first, add, publish, isPublic, clear, replacePhoto };
}

const sorted = (...ids: string[]) => ids.sort();

describe("publishing a revision", () => {
  it("says the first publication retired nothing, and a later one did", async () => {
    const { onImagesRetired, id, replacePhoto, publish } = await withPublished();
    expect(onImagesRetired).not.toHaveBeenCalled();
    await replacePhoto();
    await publish(id);
    expect(onImagesRetired).toHaveBeenCalledExactlyOnceWith(expect.anything(), id);
  });

  it("takes back the replaced image only, leaving its private files", async () => {
    const { id, logo, first, replacePhoto, publish, isPublic, clear, files } =
      await withPublished();
    const second = await replacePhoto();
    await publish(id);
    expect(isPublic()).toEqual(sorted(logo, first, second));
    const kept = files.keys();
    await clear();
    expect(isPublic()).toEqual(sorted(logo, second));
    expect(files.keys()).toEqual(kept);
    // Done again, it finds nothing more to do.
    await clear();
    expect(isPublic()).toEqual(sorted(logo, second));
  });

  it("keeps what is still published while the revision waits to be decided", async () => {
    const { id, logo, first, replacePhoto, develop, shown, isPublic, clear } =
      await withPublished();
    await replacePhoto();
    await develop.submit(HOST, shown(id));
    await clear();
    expect(isPublic()).toEqual(sorted(logo, first));
  });

  it("tells no one when the decision does not publish", async () => {
    const { id, replacePhoto, develop, shown, review, said, onImagesRetired } =
      await withPublished();
    await replacePhoto();
    await develop.submit(HOST, shown(id));
    await review.saveNote(ADMIN, shown(id), said);
    await review.requestChanges(ADMIN, shown(id), said);
    expect(onImagesRetired).not.toHaveBeenCalled();
  });
});

describe("taking a placement down", () => {
  it("says so, and takes back every image of it", async () => {
    const { id, review, shown, isPublic, clear, onImagesRetired } = await withPublished();
    await review.archive(ADMIN, shown(id));
    expect(onImagesRetired).toHaveBeenCalledExactlyOnceWith(expect.anything(), id);
    await clear();
    expect(isPublic()).toEqual([]);
  });

  it("keeps a logo another live placement is published with", async () => {
    const { id, logo, drafted, publish, review, shown, isPublic, clear } = await withPublished();
    const other = await drafted("Second");
    await publish(other);
    await review.archive(ADMIN, shown(id));
    await clear();
    expect(isPublic()).toEqual([logo]);
    // Until that one is taken down too.
    await review.archive(ADMIN, shown(other));
    await clear(other);
    expect(isPublic()).toEqual([]);
  });

  it("says nothing when the take-down is refused", async () => {
    const { id, review, shown, onImagesRetired } = await withPublished();
    await review.archive(HOST, shown(id));
    await review.archive(ADMIN, { ...shown(id), recordVersion: 1 });
    expect(onImagesRetired).not.toHaveBeenCalled();
  });
});

describe("taking back public copies", () => {
  it("holds the organisation's lock while approving, before anything is copied", async () => {
    const { lockPublicImages, files, id, replacePhoto, publish, current } = await withPublished();
    await replacePhoto();
    lockPublicImages.mockClear();
    const copy = vi.spyOn(files.storage, "copyToPublic");
    await publish(id);
    expect(lockPublicImages).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      current(id).organisationId,
    );
    expect(lockPublicImages.mock.invocationCallOrder[0]).toBeLessThan(
      copy.mock.invocationCallOrder[0],
    );
  });

  it("holds it while removing, before anything is removed", async () => {
    const { lockPublicImages, files, id, review, shown, clear, current } = await withPublished();
    await review.archive(ADMIN, shown(id));
    lockPublicImages.mockClear();
    const remove = vi.spyOn(files.storage, "deletePublic");
    await clear();
    expect(lockPublicImages).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      current(id).organisationId,
    );
    expect(lockPublicImages.mock.invocationCallOrder[0]).toBeLessThan(
      remove.mock.invocationCallOrder[0],
    );
  });

  it("fails when a removal does, and finishes when run again", async () => {
    const { id, review, shown, clear, files, isPublic } = await withPublished();
    await review.archive(ADMIN, shown(id));
    vi.spyOn(files.storage, "deletePublic").mockRejectedValueOnce(new Error("no answer"));
    await expect(clear()).rejects.toThrow("no answer");
    await clear();
    expect(isPublic()).toEqual([]);
  });

  it("does nothing for a placement that is not there", async () => {
    const { clear, lockPublicImages } = await withPublished();
    lockPublicImages.mockClear();
    await clear(idOf(999));
    expect(lockPublicImages).not.toHaveBeenCalled();
  });

  it("removes exactly the sizes that were made public, never the original", async () => {
    const { id, review, shown, clear, files, submitted } = await withPublished();
    await review.archive(ADMIN, shown(id));
    const remove = vi.spyOn(files.storage, "deletePublic");
    await clear();
    expect(remove.mock.calls.map(([key]) => key).sort()).toEqual(
      submitted[0].images.flatMap(sharedKeys).sort(),
    );
  });

  it("fails without storage when something is to be removed, and not otherwise", async () => {
    const { id, review, shown, transaction, repository, clear } = await withPublished();
    const without = () => unsharePublicly({ transaction, placements: repository }, id);
    // Still published: nothing to remove.
    await expect(without()).resolves.toBeUndefined();
    await review.archive(ADMIN, shown(id));
    await expect(without()).rejects.toThrow(/storage/);
    await expect(clear()).resolves.toBeUndefined();
  });
});
